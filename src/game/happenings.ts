import { restored } from './stillwater';
// Happenings: timed world events that pop up near the player (one at a time, with cooldowns), and
// the wave runner for every `defend` objective (happening quests and story quests alike).
// The world layer spawns enemies through a HappeningHost; this file never touches three.js.
import {cartPoint,cartRoadLength} from './roadcart';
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
export interface HappeningsJSON {
  cooldowns: Record<string, number>; gap: number; scars?: string[];
  active?: { id: string; remaining: number; metres?:number };
}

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
/** lane F: a happening is heralded this long before it starts (a horn, smoke, a HUD line, a map mark). */
export const HERALD = 30;

const NONE: number[] = [];

/**
 * Where the hunter is, for the world's events (src/main.ts fills it each frame). A happening, its
 * herald and its toasts wait while the hunter is in another realm than its place (a surface horn
 * 222 m under it in the Taproot Engine's arena, docs/REVIEW-R3-INTERIM.md, W11 and "Anything
 * broken" 5), indoors, on a ride or in a boss fight: nothing starts, counts down or fails then.
 */
export interface Whereabouts { realm: string; indoors: boolean; riding: boolean; boss: boolean; learning?: boolean; speaking?: boolean }

/** True when the world's events near `realm` must wait for a hunter at `w` (null: free). */
export function eventsWait(w: Whereabouts | null, realm: string | undefined): boolean {
  if (!w) return false;
  if (w.boss || w.riding || w.indoors || w.speaking) return true;
  return realm !== undefined && realm !== w.realm;
}

export class Happenings {
  host: HappeningHost | null = null;
  /** where the hunter is (null: out and free, as in most tests) */
  where: Whereabouts | null = null;
  /** the realm of a place (src/main.ts: the world's locations); unset, every place counts as the hunter's realm */
  realmOf: ((loc: LocId) => string | undefined) | null = null;
  /** while true, no happening is picked by chance (src/game/life/herald.ts: until the first pack is down) */
  quiet: (() => boolean) | null = null;
  private away = 0; private gone = 0;
  readonly defense: DefenseStatus = { running: false, quest: '', wave: 0, waves: 0, alive: 0 };

  private cooldowns = new Float64Array(HAPPENINGS.length);
  private gap = FIRST_GAP;
  private scan = 0;
  private cur = -1;
  private timeLeft = 0;
  private nearby = false;
  private acceptedHerald = false;

  get visibleQuest(): string | null {
    const d = HAPPENINGS[this.cur];
    return d && this.nearby && !this.held && this.quests.status(d.quest) === 'active' ? d.quest : null;
  }

  get invitation(): string | null {
    const d = HAPPENINGS[this.cur];
    return d && this.nearby && !this.held && this.quests.status(d.quest) !== 'active' ? d.name : null;
  }

  join(): boolean {
    return !!this.invitation && this.quests.start(HAPPENINGS[this.cur].quest, true);
  }

  private doneAtStart = 0;
  private readonly info: ActiveHappening = { id: '', name: '', loc: '', timeLeft: 0, duration: 0, wave: 0, waves: 0, alive: 0 };

  private readonly ref: DefendRef = { quest: '', objective: -1, loc: '', waves: [] };
  private dObj = -1;
  private dLoc: LocId = '';
  private dWaves: DefendRef['waves'] = [];
  private ids: number[] = NONE;
  private pause = 0;
  /** lane F: the happening being heralded (index), the seconds to its start, and where it is */
  private hI = -1; private hT = 0; private readonly hPos = { x: 0, y: 0, z: 0 };
  private readonly hInfo = { id: '', name: '', loc: '' as LocId, inS: 0, pos: this.hPos };
  /** lane F: happenings lost and not yet won back: the place stays changed (src/game/life/scars.ts) */
  readonly scars = new Set<string>();

  private readonly bus: EventBus;
  private readonly rng: Rng;

  private inBoss = false;
  surfaceOpen:()=>boolean = ()=>true;
  cartMetres=0;
  readonly wagon={x:0,z:0};
  private roadAllowed(id:string):boolean {
    return (id!=='hp_mill_shutters' && id!=='hp_road_cart')||this.surfaceOpen()&&!this.inBoss;
  }
  private readonly offs: (() => void)[] = [];

  constructor(private readonly player: PlayerState, private readonly quests: QuestLog, o: { bus?: EventBus; rng?: Rng } = {}) {
    this.bus = o.bus ?? defaultBus;
    this.rng = o.rng ?? Math.random;
    this.offs.push(
      this.bus.on('hornAnswer', ({ id }) => {
        if (this.held) return;
        if (this.hI >= 0 && HAPPENINGS[this.hI].id === id) this.acceptedHerald = true;
        else if (this.cur >= 0 && HAPPENINGS[this.cur].id === id)
          this.quests.start(HAPPENINGS[this.cur].quest, true);
      }),
      this.bus.on('enemyHit', ({info}) => {
        if (!info.by && this.invitation) {
          const d = HAPPENINGS[this.cur];
          if (Math.hypot(info.pos.x-this.hPos.x, info.pos.y-this.hPos.y, info.pos.z-this.hPos.z) <= d.radius)
            this.join();
        }
      }),
      this.bus.on('bossStart', () => { this.inBoss = true; }),
      this.bus.on('bossEnd', () => { this.inBoss = false; }),
    );
  }

  dispose(): void { for (const f of this.offs) f(); this.offs.length = 0; }

  setHost(h: HappeningHost | null): void { this.host = h; }

  reset(): void {
    this.cooldowns.fill(0);
    this.gap = FIRST_GAP; this.away = this.gone = this.scan = 0;
    this.cur = -1;
    this.inBoss = false;
    this.hI = -1; this.nearby = this.acceptedHerald = false; this.scars.clear();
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

  /** lane F: the happening being heralded (a reused object), or null. */
  get heralding(): { id: string; name: string; loc: LocId; inS: number; pos: Vec3 } | null {
    if (this.hI < 0) return null;
    const d = HAPPENINGS[this.hI], h = this.hInfo;
    h.id = d.id; h.name = d.name; h.loc = d.loc; h.inS = Math.max(0, this.hT);
    return h;
  }

  /** Must happening `i` wait for the hunter (see Whereabouts)? */
  waits(i: number): boolean {
    const d = HAPPENINGS[i];
    return !!d && (this.inBoss || eventsWait(this.where, this.realmOf?.(d.loc)));
  }

  /** The heralded or running happening is waiting for the hunter (its lines and its clock hold). */
  get held(): boolean { return this.hI >= 0 ? this.waits(this.hI) : this.cur >= 0 ? this.waits(this.cur) : false; }

  /** lane F: herald a happening now; it begins `inS` seconds later. False if one is running or heralded, or it must wait. */
  warn(i: number, pos: Vec3, inS = HERALD): boolean {
    if (this.where?.learning) return false;
    const d = HAPPENINGS[i];
    if (d?.id === 'hp_dock_howl' && restored(this.quests)) return false;
    if (!d || !this.roadAllowed(d.id) || this.cur >= 0 || this.hI >= 0 || !QUESTS[d.quest] || this.waits(i)) return false;
    this.acceptedHerald = false;
    this.hI = i; this.hT = inS; this.hPos.x = pos.x; this.hPos.y = pos.y; this.hPos.z = pos.z;
    this.bus.emit('happeningHerald', { id: d.id, pos: { x: pos.x, y: pos.y, z: pos.z }, inS });
    return true;
  }

  cooldown(id: string): number {
    const i = HAPPENINGS.findIndex((h) => h.id === id);
    return i < 0 ? 0 : this.cooldowns[i];
  }

  /** Per frame. Allocation-free except when a wave spawns. */
  update(dt: number, pos: Vec3, look: LocLookup): void {
    if (restored(this.quests)) {
      if (HAPPENINGS[this.hI]?.id==='hp_dock_howl') this.hI=-1;
      if (HAPPENINGS[this.cur]?.id==='hp_dock_howl') {
        const quest=HAPPENINGS[this.cur].quest;
        this.cur=-1; this.nearby=false; this.stopDefense();
        this.quests.abandon(quest);
      }
      this.scars.delete('hp_dock_howl');
    }
    for (let i = 0; i < this.cooldowns.length; i++) if (this.cooldowns[i] > 0) this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dt);
    if (this.hI >= 0) {
      // lane F: the herald runs out and the happening begins; one left far behind passes by. While
      // the hunter is below, indoors, riding or at a boss, the herald holds where it is.
      const dx = this.hPos.x - pos.x, dz = this.hPos.z - pos.z;
      if (this.waits(this.hI)) { /* waits for the hunter */ }
      else if (dx * dx + dz * dz > 220 * 220 || this.player.dead) { this.hI = -1; this.gap = GAP[0]; }
      else if ((this.hT -= dt) <= 0) { const i = this.hI; this.hI = -1; this.begin(i, this.acceptedHerald); }
    }
    else if (this.cur >= 0 && this.waits(this.cur)) { this.gone = 0; }   // its clock holds; it cannot be lost from down there
    else if (this.cur >= 0) {
      // left far behind (another level, the far side of the zone): the happening passes without the hunter
      const lp = look(HAPPENINGS[this.cur].loc);
      if (lp) Object.assign(this.hPos, lp);
      const centre = HAPPENINGS[this.cur].id === 'hp_road_cart' ? this.wagon : lp;
      this.nearby = !!lp && !!centre && Math.hypot(pos.x-centre.x, pos.y-lp.y, pos.z-centre.z) <= HAPPENINGS[this.cur].radius;
      if (lp && (Math.abs(lp.y - pos.y) > 45 || (lp.x - pos.x) ** 2 + (lp.z - pos.z) ** 2 > 150 * 150)) { if ((this.gone += dt) > 10) { this.gone = 0; this.quests.abandon(HAPPENINGS[this.cur].quest); this.end(false); return; } } else this.gone = 0;
      if(this.visibleQuest && HAPPENINGS[this.cur].id==='hp_road_cart' && Math.hypot(pos.x-this.wagon.x,pos.z-this.wagon.z)<7 &&
        lp && Math.abs(pos.y-lp.y)<12 && !this.player.dead){
        this.cartMetres=Math.min(cartRoadLength,this.cartMetres+1.7*dt);cartPoint(this.cartMetres,this.wagon);
        if(this.cartMetres===cartRoadLength)this.quests.interact('road_cart');
      }
      this.tickActive(dt);
    }
    else if (!this.where?.learning && (this.gap -= dt) <= 0 && (this.scan -= dt) <= 0 && !this.inBoss && !this.defense.running && !this.player.dead) {
      this.scan = 1;
      this.trySchedule(pos, look);
    }
    this.tickDefense(dt, pos, look);
  }

  /** Start a specific happening now (debug / scripted). */
  begin(i: number, participate = true): boolean {
    const d = HAPPENINGS[i];
    if (d?.id === 'hp_dock_howl' && restored(this.quests)) return false;
    if (!d || !this.roadAllowed(d.id) || this.cur >= 0 || !QUESTS[d.quest]) return false;
    this.doneAtStart = this.quests.timesDone(d.quest);
    if (participate && !this.quests.start(d.quest, true)) return false;
    this.nearby = false;
    this.cur = i;
    this.timeLeft = d.duration; this.cartMetres=0;cartPoint(0,this.wagon);
    this.bus.emit('happeningStart', { id: d.id });
    this.bus.emit('toast', { text: d.announce, kind: 'area' });
    return true;
  }

  private trySchedule(pos: Vec3, look: LocLookup): void {
    if (this.quiet?.()) return;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < HAPPENINGS.length; i++) {
      const d = HAPPENINGS[i];
      if (d.id === 'hp_dock_howl' && restored(this.quests)) continue;
      if (!this.roadAllowed(d.id) || this.cooldowns[i] > 0 || this.player.level < d.minLevel || d.scripted || this.waits(i)) continue;
      const z = ZONES[d.zone];
      if (z && (this.player.level < z.levels[0] || this.player.level > z.levels[1] + OUTGROWN)) continue;
      if (this.quests.status(d.quest) === 'active') continue;
      const p = look(d.loc);
      if (!p) continue;
      const dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z, r = d.radius + SCHEDULE_RANGE;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (Math.abs(dy) < 30 && d2 <= r * r && d2 < bestD) { best = i; bestD = d2; }
    }
    if (best >= 0) { const p = look(HAPPENINGS[best].loc)!; this.warn(best, p); } // lane F: heralded, not sprung
  }

  private tickActive(dt: number): void {
    const d = HAPPENINGS[this.cur];
    this.timeLeft -= dt;
    if (this.quests.timesDone(d.quest) > this.doneAtStart) this.end(true);
    else if (this.timeLeft <= 0) { this.quests.abandon(d.quest); this.end(false); }
  }

  private end(success: boolean): void {
    const d = HAPPENINGS[this.cur];
    if (!success && d.id==='hp_mill_shutters' && this.timeLeft<=0 && this.roadAllowed(d.id))
      this.host?.spawnWave('mill_wood','sw_wolf',3,3);
    this.cooldowns[this.cur] = d.cooldown;
    this.cur = -1;
    this.gap = GAP[0] + this.rng() * (GAP[1] - GAP[0]);
    if (this.defense.quest === d.quest) this.stopDefense();
    if (success) this.scars.delete(d.id); else this.scars.add(d.id); // lane F: a loss marks the place till won back
    this.bus.emit('happeningEnd', { id: d.id, success });
    const result=d.id==='hp_road_cart' ? (success?'The carter has reached the South Track. He raises a hand in thanks.':'The road went quiet. The carter turned back for shelter.')
      :d.id==='hp_mill_shutters' ? (success?'The pack breaks against the barred shutters. The mill is safe.':'The pack came through the open millrace. The flour is lost.')
      : success ? `${d.name}: success!` : `${d.name}: failed`;
    this.bus.emit('toast', { text: result, kind: success ? 'good' : 'warn' });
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
    // a happening's waves wait, unspent and not given up, while the hunter is away (Whereabouts)
    if (this.cur >= 0 && HAPPENINGS[this.cur].quest === s.quest && this.waits(this.cur)) { this.away = 0; return; }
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
    const active = this.cur < 0 ? undefined : { id: HAPPENINGS[this.cur].id, remaining: this.timeLeft, metres:this.cartMetres };
    return { cooldowns, active, gap: Math.round(Math.max(this.gap, 0)), scars: [...this.scars] };
  }

  fromJSON(raw: unknown): void {
    this.reset();
    const j = (raw && typeof raw === 'object' ? raw : {}) as Partial<HappeningsJSON>;
    // Earlier saves recorded active quest counters but omitted the event clock.
    this.cur = HAPPENINGS.findIndex(h => this.quests.status(h.quest) === 'active');
    if (this.cur < 0 && j.active) this.cur = HAPPENINGS.findIndex(h => h.id === j.active!.id);
    if (this.cur >= 0) {
      const d = HAPPENINGS[this.cur], a = j.active;
      this.cartMetres=Math.min(cartRoadLength,Math.max(0,Number(a?.metres)||0));cartPoint(this.cartMetres,this.wagon);
      this.doneAtStart = this.quests.timesDone(d.quest);
      this.timeLeft = a?.id === d.id && Number.isFinite(a.remaining)
        ? Math.max(0, Math.min(d.duration, a.remaining)) : d.duration;
    }
    if (Array.isArray(j.scars)) for (const id of j.scars) if (typeof id === 'string' && HAPPENINGS.some((h) => h.id === id)) this.scars.add(id);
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
