// Versioned localStorage save. Survives corrupt JSON, missing fields and storage that throws
// (private mode, quota, sandboxed iframes): in those cases the game simply runs unsaved.
export const SAVE_KEY = 'ph.save.v1';
export const SAVE_VERSION = 1;
/** Autosave writes at most this often (ms). */
export const SAVE_INTERVAL = 5000;

export type Settings = Record<string, number | string | boolean>;

export interface SaveData {
  v: typeof SAVE_VERSION;
  savedAt: number;
  playTime: number;
  /** PlayerState.toJSON(); validated by PlayerState.fromJSON */
  player: unknown;
  /** QuestLog.toJSON() */
  quests: unknown;
  /** Happenings.toJSON() (cooldowns) */
  happenings: unknown;
  collected: string[];
  /** the caches on the walk opened (src/game/life/findsview.ts); older saves kept them in collected as 'find:...' */
  finds?: string[];
  /** the sights and hidden paths on the walk come upon (their xp is paid once) */
  sights?: string[];
  mounts?: string[];
  beaten?: string[];
  journey?: Journey;
  /** elite/boss id -> epoch ms when it is back */
  defeated: Record<string, number>;
  safeLoc: string;
  settings: Settings;
  /** per-layer map data kept by the UI (the fog of discovery, src/ui/atlas.ts); opaque strings */
  charts?: Record<string, string>;
  /** where the hunter stood (feet) and faced when this was written; Continue uses it on safe ground */
  at?: SavedPlace | null;
  /** lane V: gathering, recipes, loads, upgrades, caches, puzzles, buy-back (Hobby.toJSON; validated by Hobby.fromJSON) */
  hobby?: unknown;
  /** lane Y: the lodge as a home: stash, Rested, trophies, the daily board, deeds, tallies (Home.toJSON; validated by Home.fromJSON) */
  home?: unknown;
}

export interface Journey {
  weapon: string | null;
  ride?: { id: string; seconds: number };
  mount?: SavedPlace & { id: string; aboard: boolean };
}

/** A spot in the world and the way the camera faced (CameraRig yaw). */
export interface SavedPlace { x: number; y: number; z: number; yaw: number }

/** Whatever owns the game state (Game). `wantsSave`: write on page hide even with nothing marked changed (the hunter has moved). */
export interface Savable { snapshot(): SaveData; restore(d: SaveData): void; onSaved?(): void; wantsSave?(): boolean }

/** A saved place, or null when it is not four finite numbers. */
export function parsePlace(raw: unknown): SavedPlace | null {
  if (!isObj(raw)) return null;
  const { x, y, z, yaw } = raw;
  const ok = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  return ok(x) && ok(y) && ok(z) && ok(yaw) ? { x, y, z, yaw } : null;
}

function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const finite = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);

/** Turn untrusted parsed JSON into SaveData, or null if it is not a v1 save at all. */
export function parseSave(raw: unknown): SaveData | null {
  if (!isObj(raw) || raw.v !== SAVE_VERSION) return null;
  const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  // an older save kept the opened caches among the collectibles, as 'find:...': they move to finds
  const all = strs(raw.collected), collected = all.filter((x) => !x.startsWith('find:'));
  const finds = [...new Set([...strs(raw.finds), ...all.filter((x) => x.startsWith('find:'))])];
  const defeated: Record<string, number> = {};
  if (isObj(raw.defeated)) for (const [k, v] of Object.entries(raw.defeated)) if (typeof v === 'number' && Number.isFinite(v)) defeated[k] = v;
  const settings: Settings = {};
  if (isObj(raw.settings)) {
    for (const [k, v] of Object.entries(raw.settings)) {
      if (typeof v === 'string' || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) settings[k] = v;
    }
  }
  return {
    v: SAVE_VERSION,
    savedAt: finite(raw.savedAt, 0),
    playTime: Math.max(0, finite(raw.playTime, 0)),
    player: raw.player, quests: raw.quests, happenings: raw.happenings,
    collected, finds, sights: strs(raw.sights), defeated,
    mounts: Array.isArray(raw.mounts) ? raw.mounts.filter((x): x is string => typeof x === 'string') : [],
    safeLoc: typeof raw.safeLoc === 'string' ? raw.safeLoc : '',
    settings,
    charts: isObj(raw.charts) ? Object.fromEntries(Object.entries(raw.charts).filter((e): e is [string, string] => typeof e[1] === 'string')) : {},
    at: parsePlace(raw.at), beaten: strs(raw.beaten ?? Object.keys(defeated)),
    journey: parseJourney(raw.journey),
    hobby: raw.hobby,
    home: raw.home,
  };
}

function parseJourney(value: unknown): Journey | undefined {
  if (!isObj(value)) return undefined;
  const out: Journey = { weapon: typeof value.weapon === 'string' ? value.weapon : null };
  const r = value.ride, m = value.mount, spot = parsePlace(m);
  if (isObj(r) && typeof r.id === 'string' && typeof r.seconds === 'number'
    && Number.isFinite(r.seconds) && r.seconds >= 0) out.ride = { id: r.id, seconds: r.seconds };
  if (spot && isObj(m) && typeof m.id === 'string')
    out.mount = { ...spot, id: m.id, aboard: m.aboard === true };
  return out;
}

export class SaveManager {
  private src: Savable | null = null;
  private dirty = false;
  private last = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listening = false;

  constructor(readonly key = SAVE_KEY) {}

  /** Bind the state owner and hook page-lifecycle flushes (once). */
  attach(src: Savable): void {
    this.src = src;
    if (this.listening || typeof window === 'undefined' || typeof document === 'undefined') return;
    this.listening = true;
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.hide(); });
    window.addEventListener('pagehide', () => this.hide());
  }

  /** The page is going away (hidden, closed, reloaded): write what changed, and where the hunter stands. */
  hide(): void { if (this.dirty || this.src?.wantsSave?.()) this.save(); }

  detach(): void { this.src = null; this.cancel(); }

  /** Something changed: save soon (at most every SAVE_INTERVAL ms). */
  touch(): void {
    this.dirty = true;
    if (this.timer !== null) return;
    const wait = Math.max(0, this.last + SAVE_INTERVAL - Date.now());
    this.timer = setTimeout(() => { this.timer = null; this.flush(); }, wait);
  }

  /** Write now if anything changed since the last write. */
  flush(): void { if (this.dirty) this.save(); }

  /** Write now. Returns false when there is nothing bound or storage refused. */
  save(): boolean {
    this.cancel();
    const s = storage();
    if (!this.src || !s) return false;
    try {
      const data = this.src.snapshot();
      data.savedAt = Date.now();
      s.setItem(this.key, JSON.stringify(data));
      this.dirty = false;
      this.last = data.savedAt;
      this.src.onSaved?.();
      return true;
    } catch {
      return false;
    }
  }

  /** Read the save without applying it. */
  peek(): SaveData | null {
    const s = storage();
    if (!s) return null;
    try {
      const txt = s.getItem(this.key);
      return txt ? parseSave(JSON.parse(txt)) : null;
    } catch {
      return null;
    }
  }

  exists(): boolean { return this.peek() !== null; }

  /** Apply the stored save to the bound source. False if missing, corrupt or unbound. */
  load(): boolean {
    const d = this.peek();
    if (!d || !this.src) return false;
    try {
      this.src.restore(d);
      this.dirty = false;
      return true;
    } catch {
      return false;
    }
  }

  /** Delete the save. */
  reset(): void {
    this.cancel();
    this.dirty = false;
    try { storage()?.removeItem(this.key); } catch { /* storage unavailable: nothing to delete */ }
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}

/** The game's save slot. */
export const Save = new SaveManager();
