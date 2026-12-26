import { restored, shorePacks } from './stillwater';
// Director: the non-visual glue between the game systems and the world. Owns everything the player
// can use (NPCs, quest targets, rides, collectibles, the hunt board), the player's place / zone /
// realm, happening spawns, camp gating and the death -> respawn timer. No three.js, no DOM.
//
// Per frame: director.update(dt, feet, realmHint?) after game.update(). It is allocation-free after
// the first call except when a game event fires (discover, zone change, use()).
import { personCost, pickCost, type View } from './talkpick';
import type { CampDef, DialogueLine, LocId, NpcDef, Realm, Vec3, ZoneId } from './types';
import {
  BOSSES, COLLECTIBLES, DEEP_MINE_Y, DISCOVER_RADIUS, ELITES, FOREST_ZONES, HAPPENINGS, HUNT_BOARD,
  MAIN_QUEST_ORDER, NPCS, PLACE_NAMES, PLACE_RADIUS, QUESTS, RIDE_BY_ID, RIDES, TARGETS, WORLD_BOSSES, ZONES,
  type RideDef, type RideKind, type TargetDef,
} from './data';
import { brakeFitted } from './works';
import type { Game } from './game';
import type { EnemySim, WorldQuery } from './ai/sim';
import type { HappeningHost } from './happenings';
import { needOf } from './quests';
import { CRAG, MANA, PATHS, POIS, RIVER_LOWER, WEIR, resample } from '../world/layout';
import type { GroundHit } from './ai/types';
import { allLocs, INNER, loc as worldLoc } from '../world/locs';

// ------------------------------------------------------------------------------------------------
// Public contract
export interface Interactable {
  /** unique instance id: 'mill_sluice#2', 'npc:warden', 'ride:whisper_lift', 'col:jn_1', 'board:hunt' */
  id: string;
  kind: 'npc' | 'target' | 'ride' | 'collectible' | 'board' | 'vendor';
  /** npc id / interact target id / ride id / collectible id / 'hunt' */
  ref: string;
  /** world position (feet / base) */
  pos: Vec3;
  realm: Realm;
  label: string;
  verb: string;
  /** can be used right now (quest objective open, ride unlocked, not yet collected...) */
  active: boolean;
  /** already done / collected: renderer may hide or dim it */
  spent: boolean;
  /** '!' offers a quest (NPCs, board), '?' is a current objective (NPCs, targets, rides) */
  mark: '' | '!' | '?';
  /** visual hint: NPCs carry their `look`, rides their kind, targets/collectibles a prop name */
  prop: string;
}

export interface RideState {
  id: string; kind: RideKind;
  /** seconds since the start, and the total */
  t: number; dur: number;
  /** feet position on the ride */
  pos: Vec3;
  /** camera convention (CameraRig): forward = (-sin yaw, 0, -cos yaw); pitch = slope (0 on lifts) */
  yaw: number; pitch: number;
  /** unit tangent */
  dir: Vec3;
}

export interface DirectorDeps { game: Game; sim: EnemySim; world: WorldQuery; rng?: () => number }

export type UseResult =
  | { kind: 'talk'; npc: string; lines: DialogueLine[] }
  | { kind: 'vendor'; npc: string }
  | { kind: 'board' }
  /** done = this use finished the objective (the quest step moved on) */
  | { kind: 'target'; target: string; done: boolean }
  | { kind: 'ride'; ride: string }
  | { kind: 'collectible'; id: string };

export interface PlaceInfo { name: string; zone: ZoneId; realm: Realm }

/** Seconds between death and respawn. */
/** Seconds after a respawn in which nothing notices the hunter. */
export const RESPAWN_GRACE = 4;
export const RESPAWN_DELAY = 3.5;
/** Prompt reach per kind (metres, feet to feet). */
export const REACH: Record<Interactable['kind'], number> = { npc: 3.4, vendor: 3.4, board: 3, target: 2.8, ride: 4, collectible: 2.4 };
/** Collectibles are picked up automatically this close. */
export const AUTO_COLLECT = 1.6;
/** Metres: on the forest floor another zone takes over only once its nearest place is this much nearer than the current zone's. */
export const ZONE_HOLD = 30;
/** Metres moved between two reads of the zone that count as a jump (no ZONE_HOLD). */
export const ZONE_JUMP = 40;
const COLLECT_PROP: Record<string, string> = { journal: 'scroll', runes: 'rune', songleaves: 'leaf', notes: 'scroll' };

// ------------------------------------------------------------------------------------------------
// Internals
interface StepRef { quest: string; ix: number }
interface Owner { quest: string; ix: number; obj: number }
interface TargetGroup { id: string; def: TargetDef; owners: Owner[]; insts: Entry[]; used: boolean[]; current: boolean }
interface RidePath { pts: Float32Array; cum: Float32Array; n: number; len: number; v: number; ta: number; dur: number }
interface RideSlot { def: RideDef; unlock: StepRef; path: RidePath | null; custom: boolean; dur?: number; entry: Entry }
interface Entry {
  it: Interactable;
  /** default spot: loc + offset; null when it has no default (ride: path start) */
  loc: LocId | null; dx: number; dz: number;
  placed: boolean;
  /** reach squared */
  r2?: number;
  group?: TargetGroup; k?: number;
  npc?: NpcDef; ride?: RideSlot; col?: string;
}

const parsed = new Map<string, StepRef>();
function stepRef(ref: string): StepRef {
  let r = parsed.get(ref);
  if (!r) {
    const [q, s] = ref.split(':');
    const ix = QUESTS[q] ? QUESTS[q].steps.findIndex((st) => st.id === s) : -1;
    r = { quest: q, ix };
    parsed.set(ref, r);
  }
  return r;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

/** Story boss id -> 'questId:stepId' of the first step whose objective is to defeat it: before that step it is not in its arena. */
export const BOSS_GATE: Record<string, string> = (() => {
  const out: Record<string, string> = {};
  for (const q of Object.values(QUESTS)) for (const s of q.steps) for (const o of s.objectives) if (o.kind === 'boss' && !out[o.boss]) out[o.boss] = `${q.id}:${s.id}`;
  return out;
})();

const POI_NAMES: Record<string, string> = Object.fromEntries(POIS.map((p) => [p.id, p.name]));
/** Display name of a location id ('' when it has none). */
export function placeName(id: LocId): string { return POI_NAMES[id] ?? PLACE_NAMES[id] ?? ''; }

/** Locations sitting on a giant fir's trunk axis: things placed there keep this far from the axis. */
const TRUNK_CLEAR = 7.5;
function onTrunk(id: LocId): boolean {
  const l = worldLoc(id);
  if (!l || l.realm !== 'canopy') return false;
  for (const g of INNER) if (Math.hypot(g.x - l.pos.x, g.z - l.pos.z) < g.r + 1) return true;
  return false;
}

/** Realm of a point by the shape of the zone (used when the renderer gives no hint). */
export function realmAt(x: number, y: number, z: number): Realm {
  const r = Math.hypot(x - MANA.x, z - MANA.z);
  if (y > -10 && (r < MANA.trunkR * (1 - Math.max(0, y) / 320) || (y > 200 && r < 30))) return 'heartwood';
  if (y < -15) return 'mines';
  if (y > 100 && Math.hypot(x - CRAG.x, z - CRAG.z) > 70) return 'canopy';
  return 'forest';
}

// ------------------------------------------------------------------------------------------------
export class Director {
  readonly interactables: readonly Interactable[];
  /** the HUD place label: nearest named location within 40 m, else the zone name */
  readonly area: PlaceInfo = { name: '', zone: 'stillwater', realm: 'forest' };
  onRespawn?: (p: Vec3) => void;
  onRideEnd?: (ride: string, p: Vec3) => void;
  /** an enemy hit landed (after armour / invulnerability): drive hurt fx and knockback from here. `from` and `knock` are scratch vectors. */
  onPlayerHit?: (dealt: number, from: Vec3, knock: Vec3) => void;

  private readonly game: Game;
  private readonly sim: EnemySim;
  private readonly world: WorldQuery;
  private readonly rng: () => number;
  private readonly entries: Entry[] = [];
  private readonly byId = new Map<string, Entry>();
  private readonly npcs = new Map<string, Entry>();
  private readonly rides = new Map<string, RideSlot>();
  private readonly groups = new Map<string, TargetGroup>();
  private readonly cols = new Map<string, Entry>();
  private board: Entry | null = null;
  private readonly questIds = Object.keys(QUESTS);
  private readonly offers = new Map<string, string[]>();
  private readonly npcList: Entry[] = [];
  private readonly rideList: RideSlot[] = [];
  private readonly groupList: TargetGroup[] = [];
  private readonly colList: Entry[] = [];
  private readonly worldBosses = new Set(WORLD_BOSSES);
  private readonly lastMain = MAIN_QUEST_ORDER[MAIN_QUEST_ORDER.length - 1];
  private readonly locIds: LocId[] = [];
  private readonly locRealm: Realm[] = [];
  private locPos: (Vec3 | undefined)[] = [];
  private readonly forestIx: number[] = [];

  private warm = false;
  private dirty = true;
  private refreshT = 0;
  private placeT = 0;
  private colT = 0;
  private focusE: Entry | null = null;
  /** lane R: the view, for picking what E acts on (set per frame by the game; null: nearest) */
  view: View | null = null;
  private readonly talkSight = (ax:number,ay:number,az:number,bx:number,by:number,bz:number) =>
    this.world.los(ax,ay,az,bx,by,bz);
  private dead = 0;
  private riding: RideSlot | null = null;
  private readonly rs: RideState = { id: '', kind: 'cart', t: 0, dur: 0, pos: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, dir: { x: 0, y: 0, z: -1 } };
  private readonly pp: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly spawnP: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly respawnP: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly fellAt: Vec3 = { x: 0, y: 0, z: 0 };
  private zoneSeen: ZoneId | null = null;
  /** where the zone was last read (a jump since skips ZONE_HOLD) */
  private readonly zoneAt = { x: 0, z: 0 };
  private realmSeen: Realm | null = null;
  private readonly offs: (() => void)[] = [];

  constructor(d: DirectorDeps) {
    this.game = d.game; this.sim = d.sim; this.world = d.world; this.rng = d.rng ?? Math.random;
    for (const l of allLocs()) { this.locIds.push(l.id); this.locRealm.push(l.realm); if (l.realm === 'forest' && FOREST_ZONES[l.id]) this.forestIx.push(this.locIds.length - 1); }
    this.buildNpcs();
    this.buildTargets();
    this.buildRides();
    this.buildCollectibles();
    this.interactables = this.entries.map((e) => e.it);

    const g = this.game, q = g.quests;
    const host: HappeningHost = { spawnWave: (l, def, n, lvl) => this.spawnWave(l, def, n, lvl), alive: (ids) => this.alive(ids), despawn: (ids) => { for (const id of ids) this.sim.despawn(id); } };
    g.happenings.setHost(host);
    g.happenings.surfaceOpen=()=>this.area.realm==='forest';
    this.sim.onPlayerHit = (amount, from, source, knock) => {
      if (this.riding) return; // rides are safe passage
      const dealt = g.player.damage(amount, from, source);
      if (dealt > 0) this.onPlayerHit?.(dealt, from, knock);
    };
    this.sim.openingHunt = () => !q.isDone('mq2_tanner');
    this.sim.campEnabled = (c: CampDef) => (!c.requires || this.reached(c.requires)) && !(shorePacks.has(c.id) && restored(q));
    // one rule for every boss: it is in its arena only once the story sends the hunter to it (a story
    // boss from the step of its quest that names it, on for re-runs after; a world boss once the main
    // quest is done), and wherever it is it fights (tests/bosses.test.mjs)
    this.sim.uniqueEnabled = (id: string) => !g.isDefeated(id) && (!ELITES[id]?.after || q.isDone(ELITES[id].after!)) && (this.worldBosses.has(id) ? q.isDone(this.lastMain) : !BOSS_GATE[id] || this.reached(BOSS_GATE[id]));
    const dirty = (): void => { this.dirty = true; };
    const b = g.bus;
    this.offs.push(
      b.on('questStarted', dirty), b.on('questStep', dirty), b.on('questDone', dirty), b.on('questProgress', dirty),
      b.on('collectible', dirty), b.on('interact', dirty), b.on('playerRespawn', dirty),
      b.on('playerDied', (e) => { this.dead = RESPAWN_DELAY; this.riding = null; this.focusE = null; this.fellAt.x = this.pp.x; this.fellAt.y = this.pp.y; this.fellAt.z = this.pp.z; this.noteFall(e.source); }),
      b.on('playerRespawn', () => { this.fall = null; }),
      // a boss fight is its own checkpoint: fall to one and you get up at the edge of its arena, not back at the last hub
      b.on('bossStart', (e) => { const a = BOSSES[e.boss]?.arena; if (a && worldLoc(a)) g.setSafe(a); }),
      // walking onto a settlement's safe ground checks the hunter in there (Continue comes back to it; the save is written)
      b.on('safeGround', (e) => { if (!g.quiet && e.inside && !g.player.dead && g.player.safeLoc !== e.loc) g.setSafe(e.loc); }),
    );
  }

  dispose(): void {
    for (const f of this.offs) f();
    this.offs.length = 0;
    if (this.game.happenings.host) this.game.happenings.setHost(null);
  }

  get happeningId(): string|undefined { return this.game.happenings.active?.id; }
  get focus(): Interactable | null { return this.focusE ? this.focusE.it : null; }
  get ride(): RideState | null { return this.riding ? this.rs : null; }
  get respawnIn(): number { return this.dead; }

  // ---------------------------------------------------------------------------------------------
  // Build
  private add(e: Entry): Entry { e.r2 = REACH[e.it.kind] * REACH[e.it.kind]; this.entries.push(e); this.byId.set(e.it.id, e); return e; }

  private item(id: string, kind: Interactable['kind'], ref: string, label: string, verb: string, prop: string, at: LocId | null): Interactable {
    const l = at ? worldLoc(at) : undefined;
    return { id, kind, ref, pos: { x: 0, y: 0, z: 0 }, realm: l?.realm ?? 'forest', label, verb, active: false, spent: false, mark: '', prop };
  }

  private buildNpcs(): void {
    const byLoc = new Map<string, NpcDef[]>();
    for (const n of Object.values(NPCS)) { const l = byLoc.get(n.loc) ?? []; l.push(n); byLoc.set(n.loc, l); }
    for (const [locId, list] of byLoc) {
      const yaw = worldLoc(locId)?.yaw ?? 0;
      const step = 0.75, rad = 4;
      list.forEach((n, k) => {
        const a = yaw + (k - (list.length - 1) / 2) * step;
        const r = list.length > 1 ? rad : 0;
        const e = this.add({
          it: this.item('npc:' + n.id, 'npc', n.id, n.name, 'Talk to ' + n.name.split(' ')[n.name.startsWith('Old ') ? 1 : 0], n.look, locId),
          loc: locId, dx: Math.sin(a) * r, dz: Math.cos(a) * r, placed: false, npc: n,
        });
        e.it.active = true;
        this.npcs.set(n.id, e); this.npcList.push(e);
        this.offers.set(n.id, Object.values(QUESTS).filter((d) => d.giver === n.id && d.kind === 'side').map((d) => d.id));
        if (n.id === 'huntmaster') {
          const rb = r + 2.6, ab = list.length > 1 ? a : yaw + Math.PI / 2;
          this.board = this.add({
            it: this.item('board:hunt', 'board', 'hunt', 'Hunting Board', 'Read the hunting board', 'board', locId),
            loc: locId, dx: Math.sin(ab) * rb, dz: Math.cos(ab) * rb, placed: false,
          });
          this.board.it.active = true;
        }
      });
    }
  }

  private buildTargets(): void {
    const need = new Map<string, number>();
    const owners = new Map<string, Owner[]>();
    for (const q of Object.values(QUESTS)) {
      q.steps.forEach((st, ix) => st.objectives.forEach((o, obj) => {
        if (o.kind !== 'interact') return;
        need.set(o.target, Math.max(need.get(o.target) ?? 0, needOf(o)));
        const l = owners.get(o.target) ?? [];
        l.push({ quest: q.id, ix, obj });
        owners.set(o.target, l);
      }));
    }
    for (const [id, n] of need) {
      const def = TARGETS[id];
      if (!def || !def.at.length) continue; // validate() reports it
      const g: TargetGroup = { id, def, owners: owners.get(id) ?? [], insts: [], used: [], current: false };
      for (let k = 0; k < n; k++) {
        const [l, dx, dz] = def.at[k % def.at.length];
        const e = this.add({
          it: this.item(`${id}#${k + 1}`, 'target', id, def.label, def.verb, def.prop, l),
          loc: l, dx, dz, placed: false, group: g, k,
        });
        g.insts.push(e); g.used.push(false);
      }
      this.groups.set(id, g); this.groupList.push(g);
    }
  }

  private buildRides(): void {
    for (const def of RIDES) {
      const slot: RideSlot = { def, unlock: stepRef(def.unlock), path: null, custom: false, entry: null as unknown as Entry };
      slot.entry = this.add({ it: this.item('ride:' + def.id, 'ride', def.id, def.name, def.verb, def.kind, def.from), loc: null, dx: 0, dz: 0, placed: false, ride: slot });
      this.rides.set(def.id, slot); this.rideList.push(slot);
    }
  }

  private buildCollectibles(): void {
    for (const c of COLLECTIBLES) {
      const a = hash(c.id) * Math.PI * 2, r = 4 + hash(c.id + '/r') * 6;
      const e = this.add({
        it: this.item('col:' + c.id, 'collectible', c.id, c.name, 'Pick up ' + c.name, COLLECT_PROP[c.set] ?? 'scroll', c.loc),
        loc: c.loc, dx: Math.sin(a) * r, dz: Math.cos(a) * r, placed: false, col: c.id,
      });
      this.cols.set(c.id, e); this.colList.push(e);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Positions
  private locOf(id: LocId): Vec3 | undefined { return this.world.loc(id) ?? worldLoc(id)?.pos; }

  /** Floor under (x,z) near the location's height; the location's own height when there is none. */
  private floorNear(x: number, baseY: number, z: number, realm: Realm): number {
    const enclosed = realm === 'mines' || realm === 'heartwood';
    // lane W: the floor at the person's own level first (a ray from 2 m over it): asked from 5.5 m up, a
    // spot 2 m out from Maren under the lodge's porch roof found the roof and stood the hunter on it
    const y = this.world.floorY(x, baseY + 0.5, z) ?? (enclosed ? null : this.world.floorY(x, baseY + 4, z) ?? this.world.floorY(x, baseY - 2, z));
    return y === null || Math.abs(y - baseY) > 6 ? baseY : y;
  }

  private spot(e: Entry): void {
    if (e.placed || !e.loc) return;
    const base = this.locOf(e.loc);
    if (!base) return;
    let dx = e.dx, dz = e.dz;
    if (onTrunk(e.loc)) {
      const r = Math.hypot(dx, dz);
      if (r < TRUNK_CLEAR) {
        const a = r > 1e-3 ? Math.atan2(dx, dz) : hash(e.it.id) * Math.PI * 2;
        dx = Math.sin(a) * TRUNK_CLEAR; dz = Math.cos(a) * TRUNK_CLEAR;
      }
    }
    const p = e.it.pos;
    p.x = base.x + dx; p.z = base.z + dz;
    p.y = this.floorNear(p.x, base.y, p.z, e.it.realm);
  }

  private warmUp(): void {
    this.warm = true;
    this.locPos = this.locIds.map((id) => this.locOf(id));
    for (const e of this.entries) this.spot(e);
    for (const s of this.rides.values()) if (!s.def.reverseOf) this.buildPath(s);
    for (const s of this.rides.values()) if (s.def.reverseOf) this.buildPath(s);
  }

  /** Refit unanchored entries once the interior floors exist. */
  placeRealm(realm: Realm): void {
    for (const e of this.entries) if (e.it.realm === realm) this.spot(e);
  }

  /** The renderer knows better: move an interactable (instance id) to (x,y,z). */
  place(instanceId: string, x: number, y: number, z: number): void {
    const e = this.byId.get(instanceId);
    if (!e) return;
    e.placed = true;
    e.it.pos.x = x; e.it.pos.y = y; e.it.pos.z = z;
  }

  // ---------------------------------------------------------------------------------------------
  // Rides
  private endpoint(id: LocId, off: [number, number, number] | undefined, along: number, hx: number, hz: number, out: Vec3): boolean {
    const b = this.locOf(id);
    if (!b) return false;
    out.x = b.x + (off?.[0] ?? 0) + hx * along;
    out.z = b.z + (off?.[2] ?? 0) + hz * along;
    out.y = this.floorNear(out.x, b.y, out.z, worldLoc(id)?.realm ?? 'forest') + (off?.[1] ?? 0);
    return true;
  }

  private buildPath(s: RideSlot): void {
    if (s.custom) return;
    const def = s.def;
    if (def.reverseOf) {
      const fwd = this.rides.get(def.reverseOf)?.path;
      if (!fwd) return;
      const n = fwd.n, pts = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pts[i * 3 + c] = fwd.pts[(n - 1 - i) * 3 + c];
      this.setPath(s, pts, n);
      return;
    }
    const fa = this.locOf(def.from), fb = this.locOf(def.to);
    if (!fa || !fb) return;
    let hx = fb.x - fa.x, hz = fb.z - fa.z;
    const hl = Math.hypot(hx, hz);
    if (hl > 1e-3) { hx /= hl; hz /= hl; } else { hx = 0; hz = 0; }
    const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
    this.endpoint(def.from, def.fromOff, def.fromAlong ?? 0, hx, hz, A);
    this.endpoint(def.to, def.toOff, -(def.toBack ?? 0), hx, hz, B);
    const out: number[] = [];
    if (def.kind === 'canoe') {
      const river = resample(RIVER_LOWER, 1.5);
      const near = (p: Vec3): number => { let bi = 0, bd = Infinity; river.forEach((r, i) => { const d = Math.hypot(r[0] - p.x, r[1] - p.z); if (d < bd) { bd = d; bi = i; } }); return bi; };
      const n0 = near(fa), i1 = near(fb), dir = i1 >= n0 ? 1 : -1, i0 = Math.abs(i1 - n0) > 20 ? n0 + dir * 7 : n0; // clear of the building it is named for
      for (let i = i0; ; i += dir) {
        const r = river[i];
        out.push(r[0], r[2], r[1]);
        if (i === i1) break;
      }
      if (out.length < 6) out.push(out[0] + 1, out[1], out[2]);
      // moored at the near bank: the first strokes carry it out to midstream
      { const w = river[i0][3] ?? 5, bx = fa.x - out[0], bz = fa.z - out[2], bl = Math.hypot(bx, bz) || 1, K = Math.min(10, out.length / 3 - 1);
        for (let i = 0; i < K; i++) { const q = 1 - i / K, o = Math.max(0, w - 1.1) * q * q * (3 - 2 * q); out[i * 3] += (bx / bl) * o; out[i * 3 + 2] += (bz / bl) * o; } }
      // the Castor Weir's log pile lies down the middle of the channel: the canoe swings out to pass
      // it on the wide side and back to midstream below it (tests/rides.test.mjs)
      { const s = Math.sin(WEIR.yaw), c = Math.cos(WEIR.yaw), flat = WEIR.half + 2.4, ease = 8;
        for (let i = 0; i < out.length; i += 3) {
          const ex = out[i] - WEIR.x, ez = out[i + 2] - WEIR.z, along = Math.abs(ex * c - ez * s), side = ex * s + ez * c;
          if (along > flat + ease || side >= WEIR.pass) continue;
          const q = Math.min(1, (flat + ease - along) / ease), k = q * q * (3 - 2 * q), o = (WEIR.pass - side) * k;
          out[i] += s * o; out[i + 2] += c * o;
        } }
      // `toBack`: it stops that far up the river from the point by its destination (src/game/landing.ts
      // then sets the hunter down at the destination)
      for (let back = 0; def.toBack && out.length > 6 && back < def.toBack; out.length -= 3) { const n = out.length; back += Math.hypot(out[n - 3] - out[n - 6], out[n - 1] - out[n - 4]); }
    } else {
      const dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z;
      const L = Math.hypot(dx, dy, dz);
      const n = Math.max(24, Math.ceil(L / 1.0));
      const amp = def.kind === 'cart' ? Math.min(12, Math.hypot(dx, dz) * 0.07) : 0;
      const sag = def.kind === 'zip' ? L * 0.04 : 0;
      for (let i = 0; i <= n; i++) {
        const u = i / n;
        let x: number, y: number, z: number;
        if (def.kind === 'lift') {
          const h = u * u * (3 - 2 * u);
          x = A.x + dx * h; z = A.z + dz * h; y = A.y + dy * u;
        } else {
          x = A.x + dx * u; y = A.y + dy * u; z = A.z + dz * u;
          if (amp) { const w = Math.sin(u * Math.PI * 2) * amp * Math.sin(u * Math.PI); x += hz * w; z -= hx * w; }
          if (sag) y -= sag * 4 * u * (1 - u);
        }
        out.push(x, y, z);
      }
    }
    this.setPath(s, new Float32Array(out), out.length / 3);
  }

  private setPath(s: RideSlot, pts: Float32Array, n: number): void {
    const cum = new Float32Array(n);
    for (let i = 1; i < n; i++) {
      const a = (i - 1) * 3, b = i * 3;
      cum[i] = cum[i - 1] + Math.hypot(pts[b] - pts[a], pts[b + 1] - pts[a + 1], pts[b + 2] - pts[a + 2]);
    }
    const len = Math.max(1e-3, cum[n - 1]);
    let v = s.def.speed, ta = Math.min(s.def.ease, len / v), dur = len / v + ta;
    if (s.dur && s.dur > 0) { dur = s.dur; ta = Math.min(s.def.ease, dur / 2); v = len / Math.max(1e-3, dur - ta); }
    s.path = { pts, cum, n, len, v, ta, dur };
    const e = s.entry;
    if (!e.placed) { e.it.pos.x = pts[0]; e.it.pos.y = pts[1]; e.it.pos.z = pts[2]; }
  }

  /** Override a ride's path (and duration). The reverse ride follows unless it got its own path. */
  /** Every ride as a link from its boarding spot to where it lets off (live positions). */
  rideLinks(): { from: Vec3; to: Vec3 }[] {
    if (!this.warm) this.warmUp();
    const o: { from: Vec3; to: Vec3 }[] = [];
    for (const s of this.rides.values()) { const b = this.locOf(s.def.to); if (b) o.push({ from: s.entry.it.pos, to: b }); }
    return o;
  }

  /** Where a ride lets its passenger off (the destination location). */
  rideDest(ride: string): Vec3 | undefined { const s = this.rides.get(ride); return s ? this.locOf(s.def.to) ?? undefined : undefined; }

  setRidePath(ride: string, pts: Vec3[], dur?: number): void {
    const s = this.rides.get(ride);
    if (!s || pts.length < 2) return;
    s.custom = true;
    s.dur = dur;
    const f = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => { f[i * 3] = p.x; f[i * 3 + 1] = p.y; f[i * 3 + 2] = p.z; });
    this.setPath(s, f, pts.length);
    for (const r of this.rides.values()) if (r.def.reverseOf === ride && !r.custom) this.buildPath(r);
  }

  private sampleRide(s: RideSlot, t: number): void {
    const p = s.path!, rs = this.rs;
    const { v, ta, dur, len } = p;
    let d: number;
    if (ta <= 1e-6) d = v * t;
    else if (t < ta) d = 0.5 * v / ta * t * t;
    else if (t < dur - ta) d = 0.5 * v * ta + v * (t - ta);
    else { const r = Math.max(0, dur - t); d = len - 0.5 * v / ta * r * r; }
    d = Math.max(0, Math.min(len, d));
    let lo = 0, hi = p.n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (p.cum[mid] <= d) lo = mid; else hi = mid; }
    const seg = p.cum[hi] - p.cum[lo], f = seg > 1e-6 ? (d - p.cum[lo]) / seg : 0;
    const a = lo * 3, b = hi * 3, P = p.pts;
    rs.pos.x = P[a] + (P[b] - P[a]) * f; rs.pos.y = P[a + 1] + (P[b + 1] - P[a + 1]) * f; rs.pos.z = P[a + 2] + (P[b + 2] - P[a + 2]) * f;
    const tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
    if (tl > 1e-6) { rs.dir.x = tx / tl; rs.dir.y = ty / tl; rs.dir.z = tz / tl; }
    if (rs.dir.x * rs.dir.x + rs.dir.z * rs.dir.z > 0.0025) rs.yaw = Math.atan2(-rs.dir.x, -rs.dir.z);
    rs.pitch = s.def.kind === 'lift' ? 0 : Math.asin(Math.max(-1, Math.min(1, rs.dir.y)));
    rs.t = t; rs.dur = dur;
  }

  private startRide(s: RideSlot): boolean {
    if (!s.path) this.buildPath(s);
    if (!s.path) return false;
    // The first ascent carries the new brake shoes. Derive the faster run from the
    // saved trip record on Continue too, preserving the ease into both platforms.
    if (!s.dur && (s.def.id === 'whisper_lift' || s.def.reverseOf === 'whisper_lift') && brakeFitted(this.game)) {
      s.dur = s.path.dur * .8;
      this.setPath(s, s.path.pts, s.path.n);
    }
    const rs = this.rs;
    rs.id = s.def.id; rs.kind = s.def.kind;
    const P = s.path.pts, k = Math.min(s.path.n - 1, 4) * 3;
    const hx = P[k] - P[0], hz = P[k + 2] - P[2];
    if (Math.hypot(hx, hz) > 0.05) rs.yaw = Math.atan2(-hx, -hz);
    this.riding = s;
    this.focusE = null;
    this.sampleRide(s, 0);
    this.game.bus.emit('rideStart', { ride: s.def.id });
    return true;
  }

  /** Restore travel only on a ride available at the restored quest step. */
  resumeRide(id: string, seconds: number): boolean {
    if (!this.warm) this.warmUp();
    this.refresh();
    const s = this.rides.get(id);
    if (!s || !s.entry.it.active || !Number.isFinite(seconds) || seconds < 0 || !this.startRide(s)) return false;
    this.sampleRide(s, Math.min(seconds, s.path!.dur));
    return true;
  }

  private tickRide(dt: number): void {
    const s = this.riding!;
    const t = this.rs.t + dt;
    this.sampleRide(s, Math.min(t, s.path!.dur));
    if (t < s.path!.dur) return;
    this.riding = null;
    const def = s.def;
    if (def.safeEnd) this.game.setSafe(def.to);
    this.onRideEnd?.(def.id, this.rs.pos);
    this.game.quests.rideDone(def.id); // emits rideEnd
    this.dirty = true;
  }

  // ---------------------------------------------------------------------------------------------
  // Quest state -> interactables
  private reached(ref: string): boolean {
    const r = stepRef(ref);
    if (r.ix < 0) return false;
    const q = this.game.quests;
    return q.isDone(r.quest) || q.stepIndex(r.quest) >= r.ix;
  }

  /** NPC has an open talk objective or a side quest to offer. */
  private business(npc: string): boolean {
    const e = this.npcs.get(npc);
    return !!e && e.it.mark !== '';
  }

  private refresh(): void {
    const q = this.game.quests;
    const npcs = this.npcList, rides = this.rideList, groups = this.groupList, cols = this.colList;
    for (let i = 0; i < npcs.length; i++) npcs[i].it.mark = '';
    for (let i = 0; i < rides.length; i++) rides[i].entry.it.mark = '';
    for (let n = 0; n < this.questIds.length; n++) {
      const id = this.questIds[n];
      const si = q.stepIndex(id);
      if (si < 0) continue;
      const objs = QUESTS[id].steps[si].objectives;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (!q.objectiveOpen(id, i)) continue;
        if (o.kind === 'talk') { const e = this.npcs.get(o.npc); if (e) e.it.mark = '?'; }
        else if (o.kind === 'ride') { const s = this.rides.get(o.ride); if (s) s.entry.it.mark = '?'; }
      }
    }
    for (let n = 0; n < npcs.length; n++) {
      const e = npcs[n];
      if (e.it.mark) continue;
      const list = this.offers.get(e.npc!.id)!;
      for (let i = 0; i < list.length; i++) if (q.status(list[i]) === 'available') { e.it.mark = '!'; break; }
    }
    if (this.board) {
      this.board.it.mark = '';
      for (let i = 0; i < HUNT_BOARD.length; i++) if (q.status(HUNT_BOARD[i]) === 'available') { this.board.it.mark = '!'; break; }
    }
    for (let i = 0; i < groups.length; i++) this.refreshGroup(groups[i]);
    for (let i = 0; i < rides.length; i++) { const s = rides[i]; s.entry.it.active = !!s.path && (this.reached(s.def.unlock) || (this.game.expeditions.trained('guide') && (s.def.kind === 'canoe' || s.def.kind === 'zip'))); }
    for (let i = 0; i < cols.length; i++) { const e = cols[i], has = this.game.collected.has(e.col!); e.it.spent = has; e.it.active = !has; }
    this.dirty = false;
  }

  private refreshGroup(g: TargetGroup): void {
    const q = this.game.quests;
    let current: Owner | null = null, open = false, passed = g.owners.length > 0;
    for (let i = 0; i < g.owners.length; i++) {
      const o = g.owners[i];
      const si = q.stepIndex(o.quest);
      if (si === o.ix) { current = o; if (q.objectiveOpen(o.quest, o.obj)) open = true; }
      if (!(q.status(o.quest) === 'done' || si > o.ix)) passed = false;
    }
    if (!current) {
      for (let k = 0; k < g.used.length; k++) g.used[k] = false;
    } else if (!g.current) {
      // the step just became current (or a save was loaded mid-step): mark instances already counted
      const have = q.objectiveText(current.quest)[current.obj]?.have ?? 0;
      for (let k = 0; k < g.used.length; k++) g.used[k] = k < have;
    }
    g.current = !!current;
    for (let k = 0; k < g.insts.length; k++) {
      const it = g.insts[k].it;
      it.active = open && !g.used[k];
      it.spent = g.used[k] || passed;
      it.mark = it.active ? '?' : '';
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Per frame
  update(dt: number, playerPos: Vec3, playerRealmHint?: Realm): void {
    if (!this.warm) this.warmUp();
    const p = this.pp;
    p.x = playerPos.x; p.y = playerPos.y; p.z = playerPos.z;
    const g = this.game;

    const cart=this.byId.get('road_cart#1')?.it;
    if(cart && g.happenings.active?.id==='hp_road_cart'){
      const w=g.happenings.wagon;
      if(cart.pos.x!==w.x||cart.pos.z!==w.z){
        cart.pos.x=w.x;cart.pos.z=w.z;cart.pos.y=this.world.floorY(w.x,cart.pos.y+2,w.z)??cart.pos.y;
      }
    }
    if (this.dead > 0) {
      this.dead -= dt;
      if (this.dead <= 0) {
        this.dead = 0;
        // the nearest safe settlement (or the boss arena checkpoint), on the ground, facing the road
        const at = this.respawnPoint();
        if (this.respawnLoc && this.respawnLoc !== g.player.safeLoc) g.setSafe(this.respawnLoc);
        if (g.player.dead) g.respawn();
        this.sim.grace(RESPAWN_GRACE);
        this.onRespawn?.(at);
      }
    } else if (g.player.dead) {
      this.dead = RESPAWN_DELAY; // died before we were listening (e.g. loaded dead)
    }

    if (this.riding) this.tickRide(dt);

    if ((this.refreshT -= dt) <= 0 || this.dirty) { this.refreshT = 0.25; this.refresh(); }
    if ((this.placeT -= dt) <= 0) { this.placeT = 0.2; this.scanPlace(playerRealmHint); }

    const busy = g.player.dead || this.riding !== null;
    if ((this.colT -= dt) <= 0 && !busy) {
      this.colT = 0.1;
      const r2 = AUTO_COLLECT * AUTO_COLLECT;
      for (let i = 0; i < this.colList.length; i++) { const e = this.colList[i]; if (e.it.active && this.d2(e.it.pos) <= r2) this.collect(e); }
    }

    let best: Entry | null = null, bd = Infinity;
    if (!busy) {
      for (let i = 0; i < this.entries.length; i++) {
        const e = this.entries[i], it = e.it;
        if (!it.active) continue;
        const d = this.d2(it.pos);
        if (d > e.r2!) continue;
        // lane R: in front, nearest the view's middle, quest marks first (talkpick.ts), not just the nearest
        const person = it.kind === 'npc' || it.kind === 'vendor';
        const c = person && this.view ? personCost(this.pp,it.pos,this.view,this.talkSight) : pickCost(it.pos.x - this.pp.x, it.pos.z - this.pp.z, Math.sqrt(d), REACH[it.kind], it.mark, this.view);
        if (c < bd) { bd = c; best = e; }
      }
    }
    this.focusE = best;
  }

  private d2(a: Vec3): number { const p = this.pp, dx = a.x - p.x, dy = a.y - p.y, dz = a.z - p.z; return dx * dx + dy * dy + dz * dz; }

  private scanPlace(hint?: Realm): void {
    const p = this.pp, ar = this.area;
    const realm = hint ?? realmAt(p.x, p.y, p.z);
    let zone: ZoneId;
    if (realm === 'mines') zone = p.y < DEEP_MINE_Y ? 'hush' : 'brakkenhold';
    else if (realm === 'canopy') zone = 'silverbough';
    else if (realm === 'heartwood') zone = 'hush';
    else {
      zone = 'stillwater';
      let bd = Infinity, held = Infinity;
      const was = this.zoneSeen;
      for (let n = 0; n < this.forestIx.length; n++) {
        const i = this.forestIx[n], l = this.locPos[i];
        if (!l) continue;
        const d = (l.x - p.x) * (l.x - p.x) + (l.z - p.z) * (l.z - p.z), z = FOREST_ZONES[this.locIds[i]];
        if (d < bd) { bd = d; zone = z; }
        if (z === was && d < held) held = d;
      }
      // the zone is the nearest place's, but a road that only grazes another zone's place keeps the
      // zone it is in: "The Hush, Levels 13-15" flashed at level 5 on the ring road by the root door
      // and on the crag road under the lookout (docs/REVIEW-R3-INTERIM.md, M2). A jump (a respawn, a
      // ride's end) takes the nearest at once.
      const walked = Math.hypot(p.x - this.zoneAt.x, p.z - this.zoneAt.z) < ZONE_JUMP;
      if (walked && was && zone !== was && held < Infinity && Math.sqrt(bd) + ZONE_HOLD > Math.sqrt(held)) zone = was;
      this.zoneAt.x = p.x; this.zoneAt.z = p.z;
    }
    let name = '', bd = PLACE_RADIUS * PLACE_RADIUS, disc = -1;
    const dr2 = DISCOVER_RADIUS * DISCOVER_RADIUS, known = this.game.player.discovered;
    for (let i = 0; i < this.locIds.length; i++) {
      if (this.locRealm[i] !== realm) continue;
      const l = this.locPos[i];
      if (!l) continue;
      const d = this.d2(l);
      if (d < bd) { const nm = placeName(this.locIds[i]); if (nm) { bd = d; name = nm; } }
      if (disc < 0 && d <= dr2 && !known.has(this.locIds[i])) disc = i;
    }
    ar.name = name || ZONES[zone].name; ar.zone = zone; ar.realm = realm;
    const bus = this.game.bus;
    if (realm !== this.realmSeen) { this.realmSeen = realm; bus.emit('realmChanged', { realm }); }
    if (zone !== this.zoneSeen) { this.zoneSeen = zone; bus.emit('zoneEntered', { zone }); }
    if (disc >= 0 && !this.game.player.dead) {
      const id = this.locIds[disc], nm = placeName(id);
      if (nm) bus.emit('discover', { loc: id, name: nm });
      else known.add(id);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // Commands
  /** The player pressed interact on the current focus. */
  use(): UseResult | null {
    const g = this.game, e = this.focusE;
    if (!e || g.player.dead || this.riding) return null;
    const it = e.it;
    if (this.dirty) this.refresh();
    this.dirty = true;
    switch (it.kind) {
      case 'npc': case 'vendor': {
        const npc = e.npc!;
        if (npc.vendor?.length && !this.business(npc.id)) { g.setSafe(npc.loc); return { kind: 'vendor', npc: npc.id }; }
        return { kind: 'talk', npc: npc.id, lines: g.talk(npc.id) };
      }
      case 'board': return { kind: 'board' };
      case 'target': {
        if(it.ref==='road_cart')return null;
        const grp = e.group!, k = e.k!;
        if (!it.active) return { kind: 'target', target: grp.id, done: false };
        const q = g.quests;
        let owner: Owner | null = null;
        for (const o of grp.owners) if (q.stepIndex(o.quest) === o.ix && q.objectiveOpen(o.quest, o.obj)) { owner = o; break; }
        grp.used[k] = true; it.active = false; it.spent = true; it.mark = '';
        this.focusE = null;
        q.interact(grp.id);
        const done = !!owner && !(q.stepIndex(owner.quest) === owner.ix && q.objectiveOpen(owner.quest, owner.obj));
        return { kind: 'target', target: grp.id, done };
      }
      case 'ride': {
        const s = e.ride!;
        if (!it.active || !this.startRide(s)) return null;
        return { kind: 'ride', ride: s.def.id };
      }
      case 'collectible': {
        if (!it.active) return null;
        this.collect(e);
        return { kind: 'collectible', id: e.col! };
      }
    }
    return null;
  }

  private collect(e: Entry): void {
    e.it.active = false; e.it.spent = true;
    if (this.focusE === e) this.focusE = null;
    if (!this.game.collected.has(e.col!)) this.game.bus.emit('collectible', { id: e.col! });
  }

  /**
   * World position for a quest marker id: NPC id, ride id, interact target id (its next unused
   * instance), collectible id, interactable instance id or location id. Returns a live object.
   */
  resolve(id: string): Vec3 | undefined {
    if (!this.warm) this.warmUp();
    const n = this.npcs.get(id);
    if (n) return n.it.pos;
    const r = this.rides.get(id);
    if (r) return r.entry.it.pos;
    const g = this.groups.get(id);
    if (g) {
      for (let k = 0; k < g.insts.length; k++) if (g.insts[k].it.active) return g.insts[k].it.pos;
      for (let k = 0; k < g.insts.length; k++) if (!g.used[k]) return g.insts[k].it.pos;
      return g.insts[0].it.pos;
    }
    const c = this.cols.get(id);
    if (c) return c.it.pos;
    const e = this.byId.get(id);
    if (e) return e.it.pos;
    if (id === 'board' || id === 'hunt') return this.board?.it.pos;
    return this.locOf(id);
  }

  /** After respawnPoint(): a point the hunter should face (down the road out of the settlement). */
  readonly respawnLook: Vec3 = { x: 0, y: 0, z: 1 };
  /** After respawnPoint(): the settlement chosen ('' when it fell back to the last safe location). */
  respawnLoc: LocId = '';
  private readonly gh: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, walkable: true };

  /**
   * Where the hunter gets up after a death: at the boss arena's rim when the fall was in a boss fight,
   * else at the nearest safe settlement in the realm of the fall (one the hunter knows if there is
   * one), on walkable ground in the open (never a roof, a porch or inside), on the side of its road
   * and facing down it. A reused object; copy it.
   */
  respawnPoint(): Vec3 {
    if (!this.warm) this.warmUp();
    this.respawnLoc = '';
    const arena = this.game.player.safeLoc;
    let isArena = false;
    for (const id in BOSSES) if (BOSSES[id].arena === arena) isArena = true;
    if (!isArena && this.world.ground) {
      const s = this.nearestSettlement();
      if (s && this.groundSpot(s.x, s.y, s.z, worldLoc(s.loc)?.realm ?? 'forest')) { this.respawnLoc = s.loc; return this.respawnP; }
    }
    return this.lastSafePoint();
  }

  /**
   * Where Continue stands the hunter after a reload: the saved spot when it is on a settlement's safe
   * ground (and has a floor), facing the way they faced; else the last safe settlement they checked in
   * at (or the boss arena that is their checkpoint), on open ground facing down its road; else, when
   * they never checked in anywhere, the new-game spawn. A new object.
   */
  resumePoint(saved: { x: number; y: number; z: number; yaw: number } | null,
    open?: (x: number, y: number, z: number) => { x: number; y: number; z: number } | null): { x: number; y: number; z: number; yaw: number; from: 'saved' | 'safe' | 'start' } {
    if (!this.warm) this.warmUp();
    if (saved && this.sim.safeAt(saved.x, saved.y + 0.5, saved.z)) {
      const y = this.world.floorY(saved.x, saved.y + 1.5, saved.z);
      if (y !== null && Math.abs(y - saved.y) < 1.5 && this.world.waterY(saved.x, saved.z) < y + 0.3) {
        // docs/SAVES.md: only open ground (the body clear of anything solid, a floor under the feet):
        // the nearest open ground there (src/game/unstuck.ts nearestOpen), still on the settlement's safe ground
        const o = open ? open(saved.x, y, saved.z) : { x: saved.x, y, z: saved.z };
        if (o && this.sim.safeAt(o.x, o.y + 0.5, o.z)) return { x: o.x, y: o.y, z: o.z, yaw: saved.yaw, from: 'saved' };
      }
    }
    const id = this.game.player.safeLoc, l = id && id !== 'start' ? this.locOf(id) : undefined;
    if (l) {
      this.fellAt.x = l.x; this.fellAt.y = l.y; this.fellAt.z = l.z;
      const p = this.respawnPoint(), lk = this.respawnLook;
      // facing: down the road for a settlement (respawnLoc set), else the way into the arena
      const yaw = this.respawnLoc ? Math.atan2(-(lk.x - p.x), -(lk.z - p.z)) : Math.atan2(-(l.x - p.x), -(l.z - p.z));
      return { x: p.x, y: p.y, z: p.z, yaw: Number.isFinite(yaw) ? yaw : 0, from: 'safe' };
    }
    const s = worldLoc('start')!.pos;
    return { x: s.x, y: this.world.floorY(s.x, s.y + 2, s.z) ?? s.y, z: s.z, yaw: 0, from: 'start' };
  }

  /** While the hunter is down: who brought them down and the name of where they will wake (src/ui/deathnote.ts). */
  fall: { by: string; wake: string } | null = null;

  private noteFall(source: string): void {
    // the killer: the nearest roused enemy of that kind (a legend or a boss by its own name)
    const f = this.fellAt;
    let by = '', bd = Infinity;
    for (const e of this.sim.enemies) {
      if (e.def.id !== source || e.state === 'dead') continue;
      const d = Math.hypot(e.pos.x - f.x, e.pos.z - f.z) - (e.aggro ? 1000 : 0);
      if (d < bd) { bd = d; by = e.boss?.name ?? e.elite?.name ?? e.def.name; }
    }
    // where: the place respawnPoint() will choose (it is chosen again, the same way, when the hunter gets up)
    this.respawnPoint();
    const id = this.respawnLoc || this.game.player.safeLoc;
    this.fall = { by, wake: placeName(id) || 'the last safe place' };
  }

  /** Settlement nearest the fall, in its realm; known ones (discovered, or the last safe place) first. */
  private nearestSettlement(): { loc: LocId; x: number; y: number; z: number } | null {
    const f = this.fellAt, realm = realmAt(f.x, f.y + 1, f.z), known = this.game.player.discovered, safe = this.game.player.safeLoc;
    let best: { loc: LocId; x: number; y: number; z: number } | null = null, bd = Infinity, bestKnown = false;
    for (const z of this.sim.safeList()) {
      if ((worldLoc(z.loc)?.realm ?? 'forest') !== realm) continue;
      const k = known.has(z.loc) || z.loc === safe;
      const d = Math.hypot(z.x - f.x, (z.y - f.y) * 2, z.z - f.z);
      if ((k && !bestKnown) || (k === bestKnown && d < bd)) { best = z; bd = d; bestKnown = k; }
    }
    return best;
  }

  /** A clear walkable spot 5-14 m from (cx, cz) on the road side, into respawnP; respawnLook down the road. */
  private groundSpot(cx: number, cy: number, cz: number, realm: Realm): boolean {
    const w = this.world, gh = this.gh, o = this.respawnP, look = this.respawnLook;
    // the road out: a forest path point 15-45 m off, nearest 24 m; elsewhere face the hub itself
    let ax = 0, az = 1, road: [number, number] | null = null;
    if (realm === 'forest') {
      let bd = Infinity;
      for (const p of this.roadPts()) { const d = Math.hypot(p[0] - cx, p[1] - cz); if (d < 15 || d > 45) continue; const e = Math.abs(d - 24); if (e < bd) { bd = e; road = p; } }
    }
    if (road) { const l = Math.hypot(road[0] - cx, road[1] - cz); ax = (road[0] - cx) / l; az = (road[1] - cz) / l; }
    else { const f = this.fellAt, l = Math.hypot(f.x - cx, f.z - cz); if (l > 1) { ax = (f.x - cx) / l; az = (f.z - cz) / l; } }
    const a0 = Math.atan2(ax, az);
    for (const r of [7, 9, 5.5, 11, 13]) {
      for (let k = 0; k < 16; k++) {
        const a = a0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.39, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r;
        if (!w.ground!(x, cy + 2.5, z, 7, 0.35, gh) || !gh.walkable || gh.ny < 0.8 || Math.abs(gh.y - cy) > 3) continue;
        if (w.waterY(x, z) > gh.y + 0.3) continue;
        // (room for the body as it is set down: main.ts lifts a respawn 0.2 m, docs/SAVES.md)
        if (w.clear && !w.clear(x, gh.y, z, 0.45, 0.25, 2.2)) continue;
        // in the open: the way down the road (or to the hub) is not walled off
        const tx = road ? road[0] : cx, tz = road ? road[1] : cz, l = Math.hypot(tx - x, tz - z) || 1, s = Math.min(6, l);
        if (!w.los(x, gh.y + 1.5, z, x + ((tx - x) / l) * s, gh.y + 1.5, z + ((tz - z) / l) * s)) continue;
        o.x = x; o.y = gh.y; o.z = z;
        look.x = tx; look.y = gh.y + 1.5; look.z = tz;
        return true;
      }
    }
    return false;
  }

  private roads: [number, number][] | null = null;
  private roadPts(): [number, number][] {
    if (!this.roads) { this.roads = []; for (const p of PATHS) for (const q of resample(p.pts, 2, p.closed)) this.roads.push([q[0], q[1]]); }
    return this.roads;
  }

  /** The old rule: beside the hub's NPC at the last safe location (boss arenas: at the rim). */
  private lastSafePoint(): Vec3 {
    const id = this.game.player.safeLoc;
    const l = worldLoc(id) ?? worldLoc('start')!;
    const b = this.locOf(l.id) ?? l.pos, o = this.respawnP;
    // beside the hub's NPC, else at a ride landing there, else the location itself
    for (let i = 0; i < this.npcList.length; i++) {
      const e = this.npcList[i];
      // A camp saved before Willem moved to the paddock is still his camp.
      if (e.loc !== l.id || (e.it.ref === 'tanner' && this.game.tannerAtLodge)) continue;
      const p = e.it.pos;
      let dx = p.x - b.x, dz = p.z - b.z;
      const r = Math.hypot(dx, dz);
      if (r > 0.5) { dx /= r; dz /= r; } else { dx = 0; dz = 1; }
      o.x = p.x + dx * 2; o.z = p.z + dz * 2; o.y = this.floorNear(o.x, p.y, o.z, l.realm);
      return o;
    }
    for (let i = 0; i < this.rideList.length; i++) {
      const s = this.rideList[i];
      if (s.def.from !== l.id || !s.path) continue;
      const P = s.path.pts;
      // only where there is room to stand (docs/SAVES.md: the zipline off the Cinder Lookout starts
      // at its rail, inside the rail's box; the arena's own floor is found below)
      if (this.world.clear && !this.world.clear(P[0], P[1], P[2], 0.3, 0.5, 2.1)) continue;
      o.x = P[0]; o.y = P[1]; o.z = P[2];
      return o;
    }
    o.x = b.x; o.z = b.z; o.y = this.floorNear(b.x, b.y, b.z, l.realm);
    // a boss arena: stand up near its rim, on the side you fell on, wherever there is floor at the arena's level
    for (const id in BOSSES) {
      const B = BOSSES[id];
      if (B.arena !== l.id) continue;
      const R = Math.max(4, B.arenaRadius - 5), f = this.fellAt;
      const a0 = Math.atan2(f.x - b.x, f.z - b.z);
      // the rim, else nearer in (a small top: the Cinder Lookout's is about 10 m across, inside its
      // rail), on floor at the arena's level with room to stand (docs/SAVES.md)
      for (const r of [R, R * 0.6, 3, 1.8]) for (let k = 0; k < 8; k++) {
        const a = a0 + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.785, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r;
        const y = this.world.floorY(x, b.y + 1.5, z);
        if (y !== null && Math.abs(y - b.y) < 2.5 && (!this.world.clear || this.world.clear(x, y, z, 0.3, 0.5, 2.1))) { o.x = x; o.y = y; o.z = z; return o; }
      }
      return o;
    }
    if (onTrunk(l.id)) o.z += TRUNK_CLEAR;
    return o;
  }

  // ---------------------------------------------------------------------------------------------
  // Happenings host
  private spawnWave(locId: LocId, def: string, count: number, level: number): number[] {
    const c = this.locOf(locId);
    if (!c) return [];
    const realm = worldLoc(locId)?.realm ?? 'forest';
    const enclosed = realm === 'mines' || realm === 'heartwood';
    const r0 = enclosed ? 6 : 12, r1 = enclosed ? 12 : 20;
    const ids: number[] = [];
    const a0 = this.rng() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const a = a0 + (i / Math.max(1, count)) * Math.PI * 2 + (this.rng() - 0.5) * 0.5;
      const r = r0 + this.rng() * (r1 - r0);
      const p = this.spawnP;
      // step in toward the centre until the spot has a floor and a clear line to the defender
      let rr = r;
      for (let k = 0; k < 5; k++, rr *= 0.6) {
        p.x = c.x + Math.sin(a) * rr; p.z = c.z + Math.cos(a) * rr;
        const fy = this.world.floorY(p.x, c.y + (enclosed ? 0.5 : 4), p.z);
        p.y = fy === null || Math.abs(fy - c.y) > 6 ? c.y : fy;
        if ((fy !== null || !enclosed) && this.world.los(c.x, c.y + 1.5, c.z, p.x, p.y + 1.2, p.z)) break;
      }
      ids.push(this.sim.spawn(def, p, level, { aggro: true }).id);
    }
    return ids;
  }

  private alive(ids: number[]): number {
    const list = this.sim.enemies;
    let n = 0;
    for (let i = 0; i < ids.length; i++) {
      for (let j = 0; j < list.length; j++) {
        const e = list[j];
        if (e.id === ids[i]) { if (e.hp > 0 && e.state !== 'dying' && e.state !== 'dead') n++; break; }
      }
    }
    return n;
  }

  // ---------------------------------------------------------------------------------------------
  /** Data + placement problems (dev). Empty when every quest reference has a place in the world. */
  validate(): string[] {
    const out = validateDirectorData((id) => this.locOf(id));
    for (const q of Object.values(QUESTS)) {
      for (const st of q.steps) {
        if (st.marker && !this.resolve(st.marker)) out.push(`quest ${q.id}:${st.id}: marker '${st.marker}' does not resolve`);
        for (const o of st.objectives) {
          const ref = o.kind === 'talk' ? o.npc : o.kind === 'interact' ? o.target : o.kind === 'ride' ? o.ride
            : o.kind === 'reach' || o.kind === 'defend' ? o.loc : o.kind === 'boss' ? BOSSES[o.boss]?.arena : undefined;
          if (ref !== undefined && !this.resolve(ref)) out.push(`quest ${q.id}:${st.id}: '${ref}' does not resolve`);
        }
      }
    }
    for (const s of this.rides.values()) if (!s.path) out.push(`ride ${s.def.id}: no path`);
    return out;
  }
}

/** Static checks of the director tables against the quest data and the location registry. */
export function validateDirectorData(look: (id: LocId) => Vec3 | undefined = (id) => worldLoc(id)?.pos): string[] {
  const P: string[] = [];
  const locOk = (where: string, id: string | undefined): void => { if (!id || !look(id)) P.push(`${where}: no location '${id}'`); };
  const usedTargets = new Set<string>();
  for (const q of Object.values(QUESTS)) {
    q.steps.forEach((st, si) => {
      const at = `quest ${q.id}:${st.id}`;
      for (const o of st.objectives) {
        switch (o.kind) {
          case 'interact': {
            usedTargets.add(o.target);
            const t = TARGETS[o.target];
            if (!t) { P.push(`${at}: interact target '${o.target}' has no TARGETS entry`); break; }
            if (t.at.length < needOf(o)) P.push(`${at}: target '${o.target}' needs ${needOf(o)} spots, has ${t.at.length}`);
            for (const [l] of t.at) locOk(`target ${o.target}`, l);
            break;
          }
          case 'ride': {
            const r = RIDE_BY_ID[o.ride];
            if (!r) { P.push(`${at}: ride '${o.ride}' has no RIDES entry`); break; }
            if (r.reverseOf) P.push(`${at}: ride '${o.ride}' is a reverse ride`);
            const u = stepRef(r.unlock);
            if (u.quest === q.id && u.ix > si) P.push(`${at}: ride '${o.ride}' unlocks only at ${r.unlock}, after this step`);
            break;
          }
          case 'talk':
            if (!NPCS[o.npc]) P.push(`${at}: unknown npc ${o.npc}`);
            else locOk(`npc ${o.npc}`, NPCS[o.npc].loc);
            break;
          case 'reach': case 'defend': locOk(at, o.loc); break;
          case 'boss': locOk(at, BOSSES[o.boss]?.arena); break;
          case 'kill': for (const e of typeof o.enemy === 'string' ? [o.enemy] : o.enemy) if (ELITES[e]) locOk(`${at} elite ${e}`, ELITES[e].loc); break;
          case 'collect': break;
        }
      }
      if (st.marker) locOk(`${at} marker`, st.marker);
    });
  }
  for (const id in TARGETS) if (!usedTargets.has(id)) P.push(`TARGETS.${id}: no quest uses it`);
  for (const r of RIDES) {
    locOk(`ride ${r.id} from`, r.from); locOk(`ride ${r.id} to`, r.to);
    if (stepRef(r.unlock).ix < 0) P.push(`ride ${r.id}: unlock '${r.unlock}' is not questId:stepId`);
    if (r.reverseOf) {
      const f = RIDE_BY_ID[r.reverseOf];
      if (!f) P.push(`ride ${r.id}: reverseOf unknown ${r.reverseOf}`);
      else if (f.from !== r.to || f.to !== r.from) P.push(`ride ${r.id}: endpoints do not mirror ${f.id}`);
    }
  }
  for (const c of COLLECTIBLES) { locOk(`collectible ${c.id}`, c.loc); if (!COLLECT_PROP[c.set]) P.push(`collectible ${c.id}: no prop for set ${c.set}`); }
  for (const n of Object.values(NPCS)) locOk(`npc ${n.id}`, n.loc);
  for (const h of HAPPENINGS) locOk(`happening ${h.id}`, h.loc);
  const ids = new Set<string>();
  for (const l of allLocs()) {
    ids.add(l.id);
    if (!placeName(l.id)) P.push(`loc ${l.id}: no place name`);
    if (l.realm === 'forest' && !FOREST_ZONES[l.id]) P.push(`loc ${l.id}: forest location without a zone`);
  }
  for (const id in PLACE_NAMES) if (!ids.has(id)) P.push(`PLACE_NAMES.${id}: not a location`);
  for (const id in FOREST_ZONES) if (!ids.has(id)) P.push(`FOREST_ZONES.${id}: not a location`);
  return P;
}
