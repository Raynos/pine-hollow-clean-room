// Happenings: timed world events that pop up near the player (one at a time, with cooldowns), and
// the wave runner for every `defend` objective (happening quests and story quests alike).
// The world layer spawns enemies through a HappeningHost; this file never touches three.js.
import type { LocId, Vec3 } from './types';
import { bus as defaultBus, type EventBus } from './events';
import { HAPPENINGS, QUESTS, ZONES } from './data';
import type { PlayerState } from './player';
import type { DefendRef, LocLookup, QuestLog } from './quests';
import type { Rng } from './combat';

export interface HappeningHost {
  /** Spawn `count` enemies of `enemyDef` at `level` around `loc`; returns their runtime enemy ids. */
  spawnWave(loc: LocId, enemyDef: string, count: number, level: number): number[];
  /** How many of `ids` are still alive. */
  alive(ids: number[]): number;
  /** Remove what is left of a wave (the defence was abandoned or lost). */
  despawn?(ids: number[]): void;
}

export interface ActiveHappening { id: string; name: string; loc: LocId; timeLeft: number; duration: number; wave: number; waves: number; alive: number }
export interface DefenseStatus { running: boolean; quest: string; wave: number; waves: number; alive: number }
export interface HappeningsJSON { cooldowns: Record<string, number>; gap: number }

/** Seconds after (re)loading before the first happening may start. */
export const FIRST_GAP = 45;
/** Random quiet time between two happenings. */
export const GAP: [number, number] = [70, 140];
/** A happening starts when the player is within its radius + this many metres. */
export const SCHEDULE_RANGE = 80;
/** Defend waves start when the player is this close to the defend location. */
export const DEFEND_TRIGGER = 30;
/** Pause before the first wave and between waves. */
export const WAVE_GAP = 4;
/** Happenings stop popping up once the player is this many levels past their zone (they'd give ~0 xp). */
export const OUTGROWN = 4;

const NONE: number[] = [];

export class Happenings {
  host: HappeningHost | null = null;
  private away = 0; private gone = 0;
  readonly defense: DefenseStatus = { running: false, quest: '', wave: 0, waves: 0, alive: 0 };

  private cooldowns = new Float64Array(HAPPENINGS.length);
  private gap = FIRST_GAP;
  private scan = 0;
  private cur = -1;
  private timeLeft = 0;
  private doneAtStart = 0;
  private readonly info: ActiveHappening = { id: '', name: '', loc: '', timeLeft: 0, duration: 0, wave: 0, waves: 0, alive: 0 };

  private readonly ref: DefendRef = { quest: '', objective: -1, loc: '', waves: [] };
  private dObj = -1;
  private dLoc: LocId = '';
  private dWaves: DefendRef['waves'] = [];
  private ids: number[] = NONE;
  private pause = 0;

  private readonly bus: EventBus;
  private readonly rng: Rng;

  private inBoss = false;
  private readonly offs: (() => void)[] = [];

  constructor(private readonly player: PlayerState, private readonly quests: QuestLog, o: { bus?: EventBus; rng?: Rng } = {}) {
    this.bus = o.bus ?? defaultBus;
    this.rng = o.rng ?? Math.random;
    this.offs.push(
      this.bus.on('bossStart', () => { this.inBoss = true; }),
      this.bus.on('bossEnd', () => { this.inBoss = false; }),
    );
  }

  dispose(): void { for (const f of this.offs) f(); this.offs.length = 0; }

  setHost(h: HappeningHost | null): void { this.host = h; }

  reset(): void {
    this.cooldowns.fill(0);
    this.gap = FIRST_GAP;
    this.cur = -1;
    this.inBoss = false;
    this.stopDefense();
  }

  /** The running happening (a reused object; copy what you keep), or null. */
  get active(): ActiveHappening | null {
    if (this.cur < 0) return null;
    const d = HAPPENINGS[this.cur], a = this.info;
    a.id = d.id; a.name = d.name; a.loc = d.loc; a.timeLeft = Math.max(0, this.timeLeft); a.duration = d.duration;
    const mine = this.defense.running && this.defense.quest === d.quest;
    a.wave = mine ? this.defense.wave : 0; a.waves = mine ? this.defense.waves : 0; a.alive = mine ? this.defense.alive : 0;
    return a;
  }

  cooldown(id: string): number {
    const i = HAPPENINGS.findIndex((h) => h.id === id);
    return i < 0 ? 0 : this.cooldowns[i];
  }

  /** Per frame. Allocation-free except when a wave spawns. */
  update(dt: number, pos: Vec3, look: LocLookup): void {
    for (let i = 0; i < this.cooldowns.length; i++) if (this.cooldowns[i] > 0) this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dt);
    if (this.cur >= 0) {
      // left far behind (another level, the far side of the zone): the happening passes without the hunter
      const lp = look(HAPPENINGS[this.cur].loc);
      if (lp && (Math.abs(lp.y - pos.y) > 45 || (lp.x - pos.x) ** 2 + (lp.z - pos.z) ** 2 > 150 * 150)) { if ((this.gone += dt) > 10) { this.gone = 0; this.quests.abandon(HAPPENINGS[this.cur].quest); this.end(false); return; } } else this.gone = 0;
      this.tickActive(dt);
    }
    else if ((this.gap -= dt) <= 0 && (this.scan -= dt) <= 0 && !this.inBoss && !this.defense.running && !this.player.dead) {
      this.scan = 1;
      this.trySchedule(pos, look);
    }
    this.tickDefense(dt, pos, look);
  }

  /** Start a specific happening now (debug / scripted). */
  begin(i: number): boolean {
    const d = HAPPENINGS[i];
    if (!d || this.cur >= 0 || !QUESTS[d.quest]) return false;
    this.doneAtStart = this.quests.timesDone(d.quest);
    if (!this.quests.start(d.quest, true)) return false;
    this.cur = i;
    this.timeLeft = d.duration;
    this.bus.emit('happeningStart', { id: d.id });
    this.bus.emit('toast', { text: d.announce, kind: 'area' });
    return true;
  }

  private trySchedule(pos: Vec3, look: LocLookup): void {
    let best = -1, bestD = Infinity;
    for (let i = 0; i < HAPPENINGS.length; i++) {
      const d = HAPPENINGS[i];
      if (this.cooldowns[i] > 0 || this.player.level < d.minLevel) continue;
      const z = ZONES[d.zone];
      if (z && (this.player.level < z.levels[0] || this.player.level > z.levels[1] + OUTGROWN)) continue;
      if (this.quests.status(d.quest) === 'active') continue;
      const p = look(d.loc);
      if (!p) continue;
      const dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z, r = d.radius + SCHEDULE_RANGE;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (Math.abs(dy) < 30 && d2 <= r * r && d2 < bestD) { best = i; bestD = d2; }
    }
    if (best >= 0) this.begin(best);
  }

  private tickActive(dt: number): void {
    const d = HAPPENINGS[this.cur];
    this.timeLeft -= dt;
    if (this.quests.timesDone(d.quest) > this.doneAtStart) this.end(true);
    else if (this.timeLeft <= 0) { this.quests.abandon(d.quest); this.end(false); }
  }

  private end(success: boolean): void {
    const d = HAPPENINGS[this.cur];
    this.cooldowns[this.cur] = d.cooldown;
    this.cur = -1;
    this.gap = GAP[0] + this.rng() * (GAP[1] - GAP[0]);
    if (this.defense.quest === d.quest) this.stopDefense();
    this.bus.emit('happeningEnd', { id: d.id, success });
    this.bus.emit('toast', { text: success ? `${d.name}: success!` : `${d.name}: failed`, kind: success ? 'good' : 'warn' });
  }

  // ---------------------------------------------------------------------------------------------
  // Defend runner: waits for the player at the defend location, then spawns the waves one by one.
  private tickDefense(dt: number, pos: Vec3, look: LocLookup): void {
    const host = this.host, s = this.defense;
    if (!host) return;
    if (!s.running) {
      if (this.player.dead || !this.quests.activeDefend(this.ref)) return;
      const p = look(this.ref.loc);
      if (!p) return;
      const dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z;
      if (dx * dx + dy * dy + dz * dz > DEFEND_TRIGGER * DEFEND_TRIGGER) return;
      s.running = true; s.quest = this.ref.quest; s.wave = 0; s.waves = this.ref.waves.length; s.alive = 0;
      this.dObj = this.ref.objective; this.dLoc = this.ref.loc; this.dWaves = this.ref.waves;
      this.ids = NONE; this.pause = WAVE_GAP;
      this.bus.emit('toast', { text: 'Hold your ground!', kind: 'warn' });
      return;
    }
    // Abort (and re-arm on return) if the player died or the objective went away.
    if (this.player.dead || !this.quests.objectiveOpen(s.quest, this.dObj)) {
      this.stopDefense();
      return;
    }
    // Walking away gives the fight up: a happening fails, a story defence re-arms for the return.
    const lp = look(this.dLoc);
    if (lp) {
      const dx = lp.x - pos.x, dz = lp.z - pos.z;
      if (dx * dx + dz * dz > 75 * 75) {
        if ((this.away += dt) > 6) {
          this.away = 0;
          if (this.cur >= 0 && HAPPENINGS[this.cur].quest === s.quest) { this.quests.abandon(s.quest); this.end(false); } else this.stopDefense();
          return;
        }
      } else this.away = 0;
    }
    if (this.ids.length) {
      s.alive = host.alive(this.ids);
      if (s.alive > 0) return;
      this.ids = NONE;
      this.pause = WAVE_GAP;
    }
    if ((this.pause -= dt) > 0) return;
    if (s.wave >= this.dWaves.length) {
      const q = s.quest, o = this.dObj;
      this.stopDefense();
      this.bus.emit('toast', { text: 'The line held.', kind: 'good' });
      this.quests.completeObjective(q, o);
      return;
    }
    const w = this.dWaves[s.wave++];
    this.ids = host.spawnWave(this.dLoc, w.enemy, w.count, w.level);
    s.alive = this.ids.length;
    if (s.waves > 1) this.bus.emit('toast', { text: `Wave ${s.wave} of ${s.waves}`, kind: 'warn' });
  }

  private stopDefense(): void {
    const s = this.defense;
    s.running = false; s.quest = ''; s.wave = 0; s.waves = 0; s.alive = 0;
    if (this.ids.length) this.host?.despawn?.(this.ids);
    this.ids = NONE; this.dObj = -1;
  }

  // ---------------------------------------------------------------------------------------------
  toJSON(): HappeningsJSON {
    const cooldowns: Record<string, number> = {};
    for (let i = 0; i < HAPPENINGS.length; i++) if (this.cooldowns[i] > 0) cooldowns[HAPPENINGS[i].id] = Math.round(this.cooldowns[i]);
    return { cooldowns, gap: Math.round(Math.max(this.gap, 0)) };
  }

  fromJSON(raw: unknown): void {
    this.reset();
    if (!raw || typeof raw !== 'object') return;
    const j = raw as { cooldowns?: unknown; gap?: unknown };
    if (j.cooldowns && typeof j.cooldowns === 'object') {
      const c = j.cooldowns as Record<string, unknown>;
      for (let i = 0; i < HAPPENINGS.length; i++) {
        const v = c[HAPPENINGS[i].id];
        if (typeof v === 'number' && Number.isFinite(v)) this.cooldowns[i] = Math.max(0, Math.min(v, HAPPENINGS[i].cooldown));
      }
    }
    if (typeof j.gap === 'number' && Number.isFinite(j.gap)) this.gap = Math.max(FIRST_GAP, Math.min(j.gap, GAP[1]));
  }
}
