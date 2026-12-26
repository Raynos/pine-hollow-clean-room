// Versioned localStorage save (docs/SAVES.md). Survives storage that throws (private mode, quota,
// sandboxed iframes): the game simply runs unsaved. A save of an older version (or not JSON) is
// dropped, its key removed: never half-loaded. A newer build's save is left alone: not loaded, not
// removed, never written over (several builds share one origin).
//
// v2 (ph.save.v2): the hunter's place is written with the stamp of the world round it
// (src/game/unstuck.ts); a place whose world has changed since is not trusted on load.
// Change the save's schema: bump SAVE_VERSION and migrate or drop. Change the world: nothing to
// bump, the stamp changes by itself.
export const SAVE_KEY = 'ph.save.v2';
export const SAVE_VERSION = 2;
/**
 * Keys the builds before v2 wrote with progress or places in them, removed on every read or write of
 * the slot so no old place is ever trusted (ph.save.v1 held raw positions, with no world stamp, and
 * the fog of the maps). The preferences stay: ph.hints, ph.hold, ph.input, ph.audio.
 */
export const LEGACY_KEYS: readonly string[] = ['ph.save.v1'];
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
  /** where the hunter stood (feet) and faced when this was written, always open ground; Continue uses it on safe ground */
  at?: SavedPlace | null;
  /** the stamp of the world round `at` when it was written (src/game/unstuck.ts stampAt); `at` is trusted only while it matches */
  world?: string | null;
  /** lane V: gathering, recipes, loads, upgrades, caches, puzzles, buy-back (Hobby.toJSON; validated by Hobby.fromJSON) */
  hobby?: unknown;
  /** lane Y: the lodge as a home: stash, Rested, trophies, the daily board, deeds, tallies (Home.toJSON; validated by Home.fromJSON) */
  home?: unknown;
  /** Optional additive history. Old v2 saves derive careers from their own milestones. */
  expeditions?: unknown;
}

export interface Journey {
  weapon: string | null;
  ride?: { id: string; seconds: number };
  /** where the mount waits, with the stamp of the world round it (dropped when that changed) */
  mount?: SavedPlace & { id: string; aboard: boolean; world?: string };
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

/** Parsed JSON that a newer build wrote (its version is higher than this build's). */
export function isNewer(raw: unknown): boolean {
  return isObj(raw) && typeof raw.v === 'number' && raw.v > SAVE_VERSION;
}

/** Turn untrusted parsed JSON into SaveData, or null if it is not a save of this version at all. */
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
    at: parsePlace(raw.at), world: typeof raw.world === 'string' ? raw.world : null, beaten: strs(raw.beaten ?? Object.keys(defeated)),
    journey: parseJourney(raw.journey),
    hobby: raw.hobby,
    home: raw.home,
    expeditions: raw.expeditions,
  };
}

function parseJourney(value: unknown): Journey | undefined {
  if (!isObj(value)) return undefined;
  const out: Journey = { weapon: typeof value.weapon === 'string' ? value.weapon : null };
  const r = value.ride, m = value.mount, spot = parsePlace(m);
  if (isObj(r) && typeof r.id === 'string' && typeof r.seconds === 'number'
    && Number.isFinite(r.seconds) && r.seconds >= 0) out.ride = { id: r.id, seconds: r.seconds };
  if (spot && isObj(m) && typeof m.id === 'string')
    out.mount = { ...spot, id: m.id, aboard: m.aboard === true, ...(typeof m.world === 'string' ? { world: m.world } : {}) };
  return out;
}

export class SaveManager {
  private src: Savable | null = null;
  private dirty = false;
  private last = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listening = false;

  constructor(readonly key = SAVE_KEY, readonly legacy: readonly string[] = LEGACY_KEYS) {}

  /** The slot, with the old builds' keys removed first (every read and write: a missing key costs nothing). */
  private store(): Storage | null {
    const s = storage();
    if (s) for (const k of this.legacy) { try { s.removeItem(k); } catch { /* storage unavailable */ } }
    return s;
  }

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

  /** Write now. Returns false when there is nothing bound or storage refused, or the slot holds a newer build's save (never written over). */
  save(): boolean {
    this.cancel();
    const s = this.store();
    if (!this.src || !s) return false;
    if (this.newer(s)) return false;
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

  /**
   * Read the save without applying it. A save that is not JSON or an older version is dropped (its key
   * removed). A newer build's save (several builds share one origin: an older one cached there) is left
   * alone: not read, not removed (docs/SAVES.md).
   */
  peek(): SaveData | null {
    const s = this.store();
    if (!s) return null;
    let txt: string | null;
    try { txt = s.getItem(this.key); } catch { return null; }
    if (!txt) return null;
    let raw: unknown = null, d: SaveData | null = null;
    try { raw = JSON.parse(txt); d = parseSave(raw); } catch { d = null; }
    if (isNewer(raw)) return null;
    if (!d) { try { s.removeItem(this.key); } catch { /* storage unavailable */ } }
    return d;
  }

  /** The slot holds a save a newer build wrote (a higher version): this build leaves it alone. */
  private newer(s: Storage): boolean {
    try { const txt = s.getItem(this.key); return !!txt && isNewer(JSON.parse(txt)); } catch { return false; }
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

  /** Delete the save (never a newer build's: that one is left alone). */
  reset(): void {
    this.cancel();
    this.dirty = false;
    try { const s = this.store(); if (s && !this.newer(s)) s.removeItem(this.key); } catch { /* storage unavailable: nothing to delete */ }
  }

  private cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }
}

/** The game's save slot. */
export const Save = new SaveManager();
