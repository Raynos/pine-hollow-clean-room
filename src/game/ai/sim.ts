import { canCounter, counters, freshCounter, type Counter } from './counters';
// Enemy simulation for Pine Hollow: camp streaming, perception, local steering, behaviours,
// telegraphed attacks, enemy projectiles and hit volumes. No three.js, no DOM.
// Allocation-free per frame in steady state; spawns and bus events allocate (they are rare).
import { antler, releaseDamage, type Knot } from './crown';
import type { AttackDef, BossDef, BossPhase, CampDef, EliteDef, EnemyDef, GameEvents, Vec3 } from '../types';
import { BOSSES, CAMPS, ELITES, ENEMIES } from '../data';
import { bus as globalBus, type EventBus } from '../events';
import { enemyDamage, enemyHp, type EnemyOpts } from '../combat';
import type {
  ConeTell, DamageInfo, Enemy, EnemySimOpts, EnemyShot, EnemyState, FoeTarget, GroundHit, PlayerHitFn, PlayerProbe, ShotHit, SpawnOpts, Telegraph, WorldQuery,
} from './types';
import { assignSlots, capFor, holdRadius, type SlotCandidate } from './slots';
import { SAFE, safeAt, safeZones, type SafeDef, type SafeZone } from './safe';
import { LEGEND, trickDue, type LegendTrick } from './bosses';
import { TELLS, flankAngle, inCone, missCost, tellShape, tellWindup, type Tier } from './tells';
import { FLINCH, MOTION, SIM, STAGGER, STRIKE_REACH, WEAK_ON_HEAD, armsLength, defaultProjectileSpeed, eyeClear, isMelee, telegraphOf, type Motion } from './tuning';
import { TAU, approachAngle, clamp, hypot, pointSegDist2, raySphere, rayVCapsule, segSegDist2, wrapAngle, yawOf } from './geom';

export type * from './types';

const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });
const BIG = 1e9;
/** knee height for a body this tall: 0.45 m for a wolf, scaling with the square root of height */
const stepFor = (h: number): number => clamp(SIM.stepWolf * Math.sqrt(h / 0.95), SIM.stepMin, SIM.stepMax);
/** walkers climb nothing steeper than this (cos of 40 degrees) */
const SLOPE_COS = Math.cos((40 * Math.PI) / 180);
/** feet follow the ground as it is walked up to this rise per metre (tan 50 degrees), easing beyond */
const SLOPE_FOLLOW = Math.tan((50 * Math.PI) / 180);
/** attacks that need a clear line to the player (projectiles, beams, and anything that travels) */
const needsPath = (a: AttackDef): boolean => !isMelee(a) || a.kind === 'charge' || a.kind === 'lunge' || a.kind === 'dive';
type Beh = EnemyDef['behavior'];

// movement sub-modes
const M_NONE = 0, M_HOLD = 1, M_STRAFE = 2, M_BACKOFF = 3, M_DASH = 4;

/** knockback strength (horizontal, up) per attack kind */
const KNOCK: Record<AttackDef['kind'], [number, number]> = {
  melee: [3, 1], lunge: [4, 1.5], charge: [9, 3.5], dive: [4, 1.5], slam: [6, 4], nova: [7, 3],
  shot: [1, 0], burst: [0.6, 0], lob: [4, 3], beam: [2, 0.5], summon: [0, 0],
};

interface Slot { def: string; enemy: Mob | null; respawnAt: number; killed: boolean; openingRare?: boolean }
interface Group {
  loc: string; radius: number; center: Vec3 | null; active: boolean; respawn: number;
  camp?: CampDef; elite?: EliteDef; boss?: BossDef; slots: Slot[];
  /** lane R4-B: on the ground of a boss whose fight is on (SIM.bossGround): notices nothing, spawns nothing */
  hush?: boolean;
}
/** lane R4-B: a boss's wave of adds on its way in (SIM.waveIn) */
interface Wave { enemy: string; left: number; t: number; x: number; y: number; z: number }

class TeleImpl implements Telegraph {
  id = 0; owner = 0; shape: 'ground' | 'line' = 'ground';
  pos = v3(); dir = v3(0, 0, 1); radius = 1; length = 0; t = 0; dur = 1;
  /** kept alive past dur while something still refers to it (beam firing, orb in flight) */
  attached = false;
}

class ShotImpl implements EnemyShot {
  id = 0; kind: AttackDef['kind'] = 'shot'; owner = 0; pos = v3(); vel = v3(); radius = 0.2; age = 0; alive = false; splash = 0;
  src: Mob | null = null; atk: AttackDef | null = null; life = 0; g = 0; tele: TeleImpl | null = null;
}

class Mob implements Enemy {
  readonly id: number; readonly def: EnemyDef; readonly level: number; readonly rare: boolean;
  readonly elite?: EliteDef; readonly boss?: BossDef; readonly camp?: string;
  pos = v3(); vel = v3(); yaw = 0; scale = 1;
  /** a big attack's tell is laid and locked (tells.ts): no tracking through the wind-up */
  locked = false;
  /** legends: the entrance played this spawn; frenzy set off by its trick (bosses.ts) */
  entered = false; frenzy = false;
  /** the cone tell of this attack, if any */
  cone: ConeTell | null = null;
  hp = 1; maxHp = 1; state: EnemyState = 'idle'; stateTime = 0; stateDur = 0;
  attack: AttackDef | undefined = undefined; attackTarget = v3(); moveSpeed = 0;
  hitFlash = 0; lastHitDir = v3(); staggerDir = v3(); aggro = false; grounded = true; phase = 0;
  groundNormal = v3(0, 1, 0); slot = false;

  // ---- internal (not part of the renderer contract)
  beh: Beh; motion: Motion; copts: EnemyOpts;
  r = 0.5; h = 1.5; hitK = 1; flies = false; hover = 0;
  cd: Float64Array; home = v3(); leashC = v3(); leashR = 40; leashBase = 0; /** fraction of full health a return heals back to (a boss keeps some of its wounds when the hunter falls) */ healTo = 1; /** times the hunter has fallen to this boss since it last healed in full */ wipes = 0;
  group: Group | null = null; seat: Slot | null = null; master: Mob | null = null; adds = 0;
  atkIdx = -1; intent = -1; commitT = 0; token = 0; tokenRest = 0; gapT = 0;
  /** backing off for room to shoot: seconds without ground won, and the gap it is measured from (SIM.cornerT) */
  backT = 0; backGap = 0;
  tele: TeleImpl | null = null; hitDone = false; shotsLeft = 0; shotT = 0; shotI = 0; sweepSign = 1;
  actSpeed = 0; dx = 0; dy = 0; dz = 1; hx = 0; hz = 1; travel = 0; travel1 = 0; lockDist = 0;
  alertT = -1; senseT = 0; canSee = false; seeAge = 99;
  stuckT = 0; detourT = 0; detourYaw = 0; detourSide = 1; detourD0 = 0; detourDur = 0; losT = 0; slideSide = 1; tgtX = 0; tgtZ = 0;
  desX = 0; desZ = 0; desSpeed = 0; faceYaw = 0; hasFace = false; forced = false; sepX = 0; sepZ = 0;
  orbitR = 7; orbitSign = 1; orbitT = 0; seed = 0; mode = M_NONE; modeT = 0; strafeSign = 1;
  stag = 0; stagMax = 1; enraged = false; rushT = 0;
  phases: BossPhase[] = []; phaseAtk: number[][] = []; pendingPhase = -1; bossActive = false; cycle = 0;
  lodAcc = 0; step = 0; floorRef = 0; retT = 0; wx = 0; wz = 0;
  prefLo = 12; prefHi = 24;
  // body (walkers): knee-high step, body-sweep radius, fall speed, whether the feet are on walkable ground
  stepH = 0.45; rb = 0.45; vy = 0; onWalk = true; moved = 0; knockY = 0;
  // attack slots: when it took its slot, last began an attack, was last hit by the hunter; its hold ring
  slotAt = 0; attackAt = -99; hitT = -99; holdR = 12;
  /** a legend's or boss's last weak-point flinch (FLINCH.bigGap) */
  bigFlinchT = -99;
  // lane R4-B (tuning.ts FLINCH.flinch*, STAGGER): the flinch value the rigs read, the stagger's
  // countdown and length, the time until which it cannot be staggered again, its last flinch pose,
  // and a legend's or boss's bucket of health lost quickly
  flinch = 0; staggerT = 0; staggerDur = 0; immuneT = -99; poseT = -99; burst = 0;
  // lane R4-B, bosses: adds over this fight (BossDef.addBudget) and the waves on their way
  addsTotal = 0; waves: Wave[] = [];
  // cannot reach: seconds without reaching the hunter, best gap so far; on guard after giving up
  drivenUntil = 0;
  noReachT = 0; bestGap = 1e9; guarded = false; guardT = 0; nextKnotHint = 0;
  // a boss with the hunter out of its fight (SIM.bossOut): seconds so far, and whether the hunter is beyond its leash now
  outT = 0; away = false;
  // relation to the player, refreshed every tick
  pd = 0; pdx = 0; pdz = 1; gap = 0; pdy = 0;
  // the drawn body (metres ahead, behind, half its width), the gap it keeps from the hunter's eye,
  // and arm's length head-on (centre to the hunter's feet): tuning.ts Body, eyeClear, armsLength
  front = 1; back = 1; half = 0.3; clear = 0.8; hold = 1.8;
  // lane U: the weak point's place on the body: metres ahead of the centre and up from the feet
  wpF = 0; wpY = 1;

  constructor(id: number, def: EnemyDef, level: number, rare: boolean, elite: EliteDef | undefined, boss: BossDef | undefined, camp: string | undefined) {
    this.id = id; this.def = def; this.level = level; this.rare = rare;
    if (elite) this.elite = elite;
    if (boss) this.boss = boss;
    if (camp !== undefined) this.camp = camp;
    this.beh = boss ? 'boss' : def.behavior;
    this.motion = MOTION[def.archetype] ?? MOTION.human;
    this.copts = { rare, elite, boss };
    this.cd = new Float64Array(def.attacks.length);
  }
}

export class EnemySim {
  readonly counters = new WeakMap<Enemy,Counter>();
  readonly knots = new WeakMap<Enemy,Knot>();
  /** The two forks of the amber vein on the last visible shoulder pose. */
  readonly seams = new WeakMap<Enemy,[Vec3,Vec3]>();
  readonly split = new WeakSet<Enemy>();
  /** alive + dying enemies; order is not stable */
  readonly enemies: Enemy[];
  /** live enemy projectiles (+ ones that ended this update with alive=false) */
  readonly shots: EnemyShot[];
  /** active telegraphs */
  readonly telegraphs: Telegraph[];
  /** cone tells of legends' and bosses' big swings (tells.ts); creatures.ts does not draw these, game/tellfx.ts does */
  readonly cones: ConeTell[] = [];
  /** called when an enemy hit lands on the player. `from` and `knock` are scratch vectors: copy them if kept. */
  onPlayerHit: PlayerHitFn = () => {};
  /** predicate used for CampDef.requires ("questId:stepId"); default always true */
  openingHunt: () => boolean = () => true;
  campEnabled: (camp: CampDef) => boolean = () => true;
  /** elites/bosses: lead decides when they are available; default always true */
  uniqueEnabled: (id: string) => boolean = () => true;
  /** sim clock, seconds */
  time = 0;
  /** lane F hook: who this enemy fights instead of the player, if anyone (src/game/life/fight.ts) */
  foe: ((e: Enemy) => FoeTarget | null) | null = null;
  /**
   * Lane R4-B, a fair first minute (docs/REVIEW-R4-INTERIM.md W1: wolves killed an idle new hunter in
   * 15 s, before the warden's talk was over): true while the hunter must not be attacked (a new hunter
   * before the warden's talk is over and a gun is in hand, or anyone in a talk). Then nothing notices
   * the hunter, the roused hold off at their waiting ring and start no attack, a wind-up under way
   * is called off, and no blow or shot lands. Read once a tick; src/main.ts sets it.
   */
  calm: () => boolean = () => false;
  private calmNow = false;
  private foeNow: FoeTarget | null = null;
  private readonly foeSave = { alive: false, px: 0, py: 0, pz: 0, pr: 0, ph: 0, crouch: false, sinceShot: 0, safeIn: null as SafeZone | null, graceT: 0 };

  private readonly world: WorldQuery;
  private readonly rng: () => number;
  private readonly bus: EventBus;
  private readonly defs: Record<string, EnemyDef>;
  private readonly eliteDefs: Record<string, EliteDef>;
  private readonly bossDefs: Record<string, BossDef>;
  private readonly mobs: Mob[] = [];
  private readonly shotList: ShotImpl[] = [];
  private readonly shotFree: ShotImpl[] = [];
  private readonly teleList: TeleImpl[] = [];
  private readonly teleFree: TeleImpl[] = [];
  private readonly groups: Group[] = [];
  private cursor = 0;
  private ids = 1; private shotIds = 1; private teleIds = 1;
  private waitNow = 0; private waitLast = 0;
  /** settlements: resolved lazily (realm locations move onto their floors when the world is built) */
  private readonly safeDefs: readonly SafeDef[];
  private safe: SafeZone[] | null = null;
  /** the settlement whose safe ground the hunter stands on, if any */
  private safeIn: SafeZone | null = null;
  /** seconds left in which nothing notices the hunter (after a respawn) */
  private graceT = 0;
  private readonly cands: SlotCandidate[] = [];
  private readonly slotSet = new Set<number>();
  private readonly zoneList: string[] = [];
  private readonly gh: GroundHit = { y: 0, nx: 0, ny: 1, nz: 0, walkable: true };
  private standNx = 0; private standNy = 1; private standNz = 0; private standWalk = true;
  /** attack-slot bookkeeping for bots and logs: roused and slotted enemies, how many are mid-attack, and the most seen */
  readonly slots = { roused: 0, slotted: 0, attacking: 0, cap: 2, peakAttacking: 0, peakRoused: 0, overCap: 0 };
  // player snapshot
  private alive = false; private px = 0; private py = -BIG; private pz = 0; private pr = 0.35; private ph = 1.8;
  private crouch = false; private sinceShot = 99;
  // scratch
  private standY = 0;
  private readonly sp = v3();
  private readonly sp2 = v3();
  /** jumps home out of the hunter's sight (a soak counts them apart from walking) */
  teleports = 0;
  private readonly from = v3();
  private readonly knock = v3();
  private readonly warned = new Set<string>();
  /** body part of the hit being applied (a head shot drops a body where it stands) */
  private lastPart: 'body' | 'weak' = 'body';

  constructor(world: WorldQuery, opts: EnemySimOpts = {}) {
    this.world = world;
    this.rng = opts.rng ?? Math.random;
    this.bus = opts.bus ?? globalBus;
    this.defs = opts.enemies ?? ENEMIES;
    this.eliteDefs = opts.elites ?? ELITES;
    this.bossDefs = opts.bosses ?? BOSSES;
    this.safeDefs = opts.safe ?? SAFE;
    this.enemies = this.mobs;
    this.shots = this.shotList;
    this.telegraphs = this.teleList;
    for (let i = 0; i < SIM.maxShots; i++) this.shotFree.push(new ShotImpl());
    for (let i = 0; i < SIM.maxTelegraphs; i++) this.teleFree.push(new TeleImpl());

    for (const c of opts.camps ?? CAMPS) {
      const slots: Slot[] = [];
      for (const e of c.enemies) for (let i = 0; i < e.count; i++) slots.push({ def: e.def, enemy: null, respawnAt: 0, killed: false });
      // One named bristle boar lives where the tanner sends the new hunter.
      if (c.id === 'c_sw_camp1' && slots[0]) slots[0].openingRare = true;
      this.groups.push({ loc: c.loc, radius: c.radius, center: null, active: false, respawn: c.respawn, camp: c, slots });
    }
    for (const id in this.eliteDefs) {
      const e = this.eliteDefs[id];
      this.groups.push({ loc: e.loc, radius: 3, center: null, active: false, respawn: e.respawn, elite: e, slots: [{ def: e.base, enemy: null, respawnAt: 0, killed: false }] });
    }
    for (const id in this.bossDefs) {
      const b = this.bossDefs[id];
      this.groups.push({ loc: b.arena, radius: 0, center: null, active: false, respawn: SIM.bossRespawn, boss: b, slots: [{ def: b.base, enemy: null, respawnAt: 0, killed: false }] });
    }
  }

  // =============================================================================================
  // public API

  update(dt: number, player: PlayerProbe): void {
    if (!(dt > 0)) return;
    if (dt > SIM.maxDt) dt = SIM.maxDt;
    this.time += dt;
    this.alive = player.alive;
    this.px = player.pos.x; this.py = player.pos.y; this.pz = player.pos.z;
    this.pr = player.radius; this.ph = player.height;
    this.crouch = player.crouching; this.sinceShot = player.sinceShot;
    this.calmNow = this.calm();

    this.stream();
    this.updateSafe();
    if (this.graceT > 0) this.graceT -= dt;

    const mobs = this.mobs;
    this.waitLast = this.waitNow; this.waitNow = 0;
    this.assignSlots();

    const lod2 = SIM.lodDist * SIM.lodDist;
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      m.step = 0;
      if (m.state === 'dying') {
        m.stateTime += dt;
        m.hitFlash = Math.max(0, m.hitFlash - SIM.hitFlashDecay * dt);
        m.moveSpeed = 0;
        if (m.boss?.id === 'bs_king') this.walkFree(m, dt);
        else this.fall(m, dt);
        if (m.stateTime >= m.stateDur) this.removeAt(i);
        continue;
      }
      const ddx = m.pos.x - this.px, ddz = m.pos.z - this.pz;
      if (ddx * ddx + ddz * ddz > lod2) {
        m.lodAcc += dt;
        if (m.lodAcc < SIM.lodStep) continue;
        m.step = m.lodAcc; m.lodAcc = 0;
      } else { m.step = dt; m.lodAcc = 0; }
      const foe = this.foe ? this.foe(m) : null; // lane F hook: the foe stands in for the player while it thinks
      if (foe) this.foeIn(foe);
      this.think(m, m.step);
      if (foe) this.foeOut();
    }

    this.separate();
    for (let i = 0; i < mobs.length; i++) {
      const m = mobs[i];
      const foe = m.step > 0 && m.state !== 'dying' && this.foe ? this.foe(m) : null; // lane F hook
      if (foe) this.foeIn(foe);
      if (m.step > 0 && m.state !== 'dying') { this.locomote(m, m.step); if (!m.flies) this.settle(m, m.step); }
      if (foe) this.foeOut();
    }
    this.countAttacking();
    this.updateShots(dt);
    this.updateTeles(dt);
    for (let i = this.cones.length - 1; i >= 0; i--) { const c = this.cones[i]; c.t += dt; if (c.t > c.dur + 0.25) this.cones.splice(i, 1); }
  }

  /** An encounter can retain aggro during leash grace after its bar has gone. */
  encounter(): Enemy | null {
    if (!this.alive) return null;
    let elite: Enemy | null = null;
    for (const m of this.mobs) {
      if (!(m.boss || m.elite) || !m.aggro || m.hp <= 0 || this.beyondLeash(m)) continue;
      if (m.boss && m.bossActive) return m;
      if (m.elite && !elite) elite = m;
    }
    return elite;
  }

  /** ray vs enemy hit volumes (capsule body + weak-point sphere), nearest first; ignores dying/dead */
  raycast(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxDist: number, radius = 0): ShotHit | null {
    const l = hypot(dx, dy, dz);
    if (!(l > 0)) return null;
    dx /= l; dy /= l; dz /= l;
    let best: Mob | null = null, bestT = maxDist, bestWeak = false;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.state === 'dying') continue;
      const prop = this.counters.get(m);
      if (prop?.open && this.time >= prop.next && m.boss?.id !== 'bs_ashmantle') {
        const c = prop.centre;
        const contact = raySphere(ox,oy,oz,dx,dy,dz,c.x,c.y,c.z,prop.radius+radius);
        if (contact>=0 && contact<bestT) { best=m; bestT=contact; bestWeak=true; }
      }
      const knot = this.knots.get(m);
      const wr = (knot?.radius ?? m.def.weakPoint.radius * m.hitK) + radius;
      // broad phase: sphere around the whole creature
      const cy = m.pos.y + m.h * 0.5;
      const br = Math.max(m.h * 0.5, Math.abs(m.wpY - m.h * 0.5)) + m.r + wr + radius + m.wpF;
      const tc = (m.pos.x - ox) * dx + (cy - oy) * dy + (m.pos.z - oz) * dz;
      if (tc < -br || tc - br > bestT) continue;
      const qx = ox + dx * tc - m.pos.x, qy = oy + dy * tc - cy, qz = oz + dz * tc - m.pos.z;
      if (qx * qx + qy * qy + qz * qz > br * br) continue;
      const r = m.r + radius;
      let y0 = m.pos.y + m.r, y1 = m.pos.y + m.h - m.r;
      if (y1 < y0) { y0 = y1 = m.pos.y + m.h * 0.5; }
      const tb = rayVCapsule(ox, oy, oz, dx, dy, dz, m.pos.x, y0, y1, m.pos.z, r);
      const weakPoint=this.weakPoint(m,this.sp);
      let tw = raySphere(ox, oy, oz, dx, dy, dz, weakPoint.x,weakPoint.y,weakPoint.z,wr);
      const seam = this.seams.get(m);
      if (seam && !this.split.has(m)) {
        for (const p of seam) {
          const contact=raySphere(ox,oy,oz,dx,dy,dz,p.x,p.y,p.z,0.129*m.scale+radius);
          if(contact>=0 && (tw<0 || contact<tw)) tw=contact;
        }
      }
      let t = -1, weak = false;
      if (tw >= 0 && (knot || tb < 0 || tw <= tb + 2 * wr)) { t = tw; weak = true; } else if (tb >= 0) t = tb;
      if (t >= 0 && t <= bestT) { best = m; bestT = t; bestWeak = weak; }
    }
    if (!best) return null;
    return { enemy: best, part: bestWeak ? 'weak' : 'body', dist: bestT, point: v3(ox + dx * bestT, oy + dy * bestT, oz + dz * bestT) };
  }

  /** all enemies (not dying) whose hit capsule is within r of a point (for splash / pierce) */
  query(x: number, y: number, z: number, r: number, out: Enemy[]): Enemy[] {
    out.length = 0;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.state === 'dying') continue;
      let y0 = m.pos.y + m.r, y1 = m.pos.y + m.h - m.r;
      if (y1 < y0) { y0 = y1 = m.pos.y + m.h * 0.5; }
      const d2 = pointSegDist2(x, y, z, m.pos.x, y0, m.pos.z, m.pos.x, y1, m.pos.z);
      const rr = r + m.r;
      if (d2 <= rr * rr) out.push(m);
    }
    return out;
  }

  /** weak-point centre of an enemy (for aim assist / debug) */
  weakPoint(e: Enemy, out: Vec3): Vec3 {
    const m = e as Mob;
    const knot = this.knots.get(e);
    if(knot){ Object.assign(out,knot.centre); return out; }
    const pose=m.state==='attack'?m.motion.attackHead:m.state==='windup'?m.motion.windupHead:undefined;
    let fwd=m.wpF,up=m.wpY;
    if(pose){
      const t=m.state==='windup'&&m.stateDur>0?clamp(m.stateTime/m.stateDur,0,1):1;
      const weight=t*t*(3-2*t);
      fwd+=(pose.fwd*m.scale-fwd)*weight;
      up+=(pose.up*m.scale-up)*weight;
    }
    out.x = m.pos.x + Math.sin(m.yaw) * fwd;
    out.y = m.pos.y + up;
    out.z = m.pos.z + Math.cos(m.yaw) * fwd;
    return out;
  }

  /** apply player damage; handles stagger, aggro of the whole camp, death, and emits enemyHit / enemyKilled */
  damage(enemy: Enemy, amount: number, info: DamageInfo): void {
    const m = enemy as Mob;
    if (m.state === 'dying' || m.state === 'dead' || this.mobs.indexOf(m) < 0) return;
    const hl = hypot(info.dir.x, info.dir.z);
    if (hl > 1e-6) { m.lastHitDir.x = info.dir.x / hl; m.lastHitDir.y = 0; m.lastHitDir.z = info.dir.z / hl; }
    m.hitFlash = 1;
    if (m.state === 'return' || (m.boss && this.beyondLeash(m))) {
      // evading: immune while it walks home, and a boss while the hunter shoots from beyond its leash
      this.bus.emit('enemyHit', { enemyId: m.id, info: { weapon: info.weapon, damage: 0, crit: false, killed: false, pos: v3(info.point.x, info.point.y, info.point.z), dir: v3(info.dir.x, info.dir.y, info.dir.z), part: info.part, by: info.by } }); // lane F hook: by
      return;
    }
    amount = Math.max(0, amount);
    if (m.boss?.id === 'bs_king') {
      const side = antler(m.hp,m.maxHp);
      const knot = this.knots.get(m);
      const hit = info.part==='weak' && !info.by && !!knot && knot.side===side &&
        hypot(knot.centre.x-info.point.x, knot.centre.y-info.point.y, knot.centre.z-info.point.z)<=knot.radius+0.24;
      amount = releaseDamage(m.hp,m.maxHp,amount,hit);
      if (!amount) {
        if(this.time >= m.nextKnotHint) {
          this.bus.emit('toast', {text:'Spare the stag. Shoot the bright knot on his antler.',kind:'warn'});
          m.nextKnotHint=this.time+3;
        }
        return;
      }
      if (side === -1 && m.hp-amount <= m.maxHp/8) this.bus.emit('toast',{text:'One bond left. The other antler!',kind:'good'});
    }
    const prop = this.counters.get(m);
    if (m.boss && prop?.open && this.time>=prop.next && !info.by && info.part==='weak') {
      const c = prop.centre, p = info.point;
      if (Math.hypot(c.x-p.x,c.y-p.y,c.z-p.z) <= prop.radius+0.21 &&
          counters[m.boss.id].feature !== 'plate' && this.breakGuard(m,prop)) {
        amount += m.maxHp * 0.048;
      }
    }
    if (info.part==='weak' && amount>0 && !this.split.has(m)) {
      const p=info.point;
      if (this.seams.get(m)?.some(s=>hypot(p.x-s.x,p.y-s.y,p.z-s.z)<0.19*m.scale+0.07)) this.split.add(m);
    }
    m.hp -= amount; this.lastPart = info.part;
    if (m.elite && m.hp > 0) { const t = trickDue(m.elite.id, (m.hp + amount) / m.maxHp, m.hp / m.maxHp); if (t) this.legendTrick(m, t); }
    const killed = m.hp <= 0;
    this.bus.emit('enemyHit', { enemyId: m.id, info: { weapon: info.weapon, damage: amount, crit: info.crit, killed, pos: v3(info.point.x, info.point.y, info.point.z), dir: v3(info.dir.x, info.dir.y, info.dir.z), part: info.part, by: info.by } }); // lane F hook: by
    if (killed) { this.kill(m, info.forPlayer ? undefined : info.by); return; } // lane F hook: the killer

    m.hitT = this.time; m.guarded = false; m.guardT = 0;
    if (!m.aggro) this.aggroOn(m, false, true, true);
    m.canSee = true; m.seeAge = 0;

    m.staggerDir.x = m.lastHitDir.x; m.staggerDir.y = 0; m.staggerDir.z = m.lastHitDir.z;
    // every hit rocks the body by the share of its health it took (tuning.ts FLINCH.flinch*)
    m.flinch = Math.min(1, m.flinch + FLINCH.flinchBase + FLINCH.flinchShare * amount / m.maxHp + (info.part === 'weak' ? FLINCH.flinchWeak : 0));
    if (!m.boss && !m.elite) {
      m.stag += Math.max(0, info.stagger) * (info.part === 'weak' ? 2 : 1);
      // a weak-point hit, or the stagger meter full, cuts whatever it is doing, unless it has just
      // come out of a stagger (STAGGER.immune): then only the flinch below
      if ((info.part === 'weak' || m.stag >= m.stagMax) && this.time >= m.immuneT && m.staggerT <= 0) {
        const [a, b] = SIM.staggerDur;
        this.enterStagger(m, info.part === 'weak' ? STAGGER.common : a + this.rng() * (b - a), STAGGER.immune, STAGGER.knock);
      } else if (m.state !== 'stagger' && m.state !== 'windup' && m.state !== 'attack' && this.time - m.poseT >= FLINCH.bodyGap) this.flinch(m, info.part);
    } else if (this.bigStagger(m, amount)) {
      // a legend or a boss staggers only on health lost quickly (STAGGER.bossShare, legendShare)
    } else if (info.part === 'weak' && (m.state === 'chase' || m.state === 'strafe') && this.time - m.bigFlinchT >= FLINCH.bigGap) {
      // a legend or a boss shows the weak-point hit (tuning.ts FLINCH.big) but is never held by it
      m.bigFlinchT = this.time;
      this.setState(m, 'stagger', FLINCH.big);
      m.vel.x = m.staggerDir.x * FLINCH.knockBig; m.vel.z = m.staggerDir.z * FLINCH.knockBig;
    }
    if (m.boss && m.phases.length) {
      const f = m.hp / m.maxHp;
      let idx = m.phase;
      for (let j = m.phase + 1; j < m.phases.length; j++) if (f <= m.phases[j].at) idx = j;
      if (idx > m.phase && idx > m.pendingPhase) m.pendingPhase = idx;
    }
  }

  spawn(defId: string, pos: Vec3, level: number, opts: SpawnOpts = {}): Enemy {
    const def = this.defs[defId];
    if (!def) throw new Error(`EnemySim.spawn: unknown enemy '${defId}'`);
    const elite = opts.elite !== undefined ? this.eliteDefs[opts.elite] : undefined;
    if (opts.elite !== undefined && !elite) throw new Error(`EnemySim.spawn: unknown elite '${opts.elite}'`);
    const boss = opts.boss !== undefined ? this.bossDefs[opts.boss] : undefined;
    if (opts.boss !== undefined && !boss) throw new Error(`EnemySim.spawn: unknown boss '${opts.boss}'`);
    const rng = this.rng;
    const rare = !!opts.rare && !elite && !boss;
    const m = new Mob(this.ids++, def, level, rare, elite, boss, opts.camp ?? (boss ? 'boss:' + boss.id : undefined));
    const baseScale = def.scale ?? 1;
    m.scale = baseScale * (elite ? elite.scale : 1) * (rare ? 1.1 : 1);
    m.hitK = m.scale / baseScale;
    m.r = def.radius * m.hitK; m.h = def.height * m.hitK;
    // the drawn body (tuning.ts Body), at the scale it is drawn at, and the gap it keeps from the eye
    const B = m.motion.body, drawn = m.scale * (boss ? m.motion.bossK ?? 1 : 1);   // lane U: a boss rig may be built larger
    m.front = B.front * drawn; m.back = B.back * drawn; m.half = B.half * drawn;
    m.clear = eyeClear(m.r); m.hold = armsLength(m.r, m.front);
    // lane U: a weak point on the head sits on the drawn head (tuning.ts Motion.head), at the drawn scale
    const hd = m.motion.head;
    if (hd && WEAK_ON_HEAD.has(def.weakPoint.name)) { m.wpF = hd.fwd * drawn; m.wpY = hd.up * drawn; }
    else { m.wpF = m.r * m.motion.headFwd; m.wpY = def.weakPoint.height * m.hitK; }
    m.flies = !!def.flies; m.hover = def.hover ?? 3; m.grounded = !m.flies;
    m.maxHp = m.hp = Math.max(1, enemyHp(def, level, m.copts));
    m.stagMax = rare ? 1.6 : SIM.staggerMax;
    for (let i = 0; i < def.attacks.length; i++) m.cd[i] = rng() * 0.4 * def.attacks[i].cooldown;
    // Ashmantle opens at range. A random initial cooldown on this attack
    // used to send him into melee before the hunter could bait the plate.
    if (def.id==='b_ashmantle') {
      const rush=def.attacks.findIndex(a=>a.kind==='charge');
      if(rush>=0) m.cd[rush]=0;
    }
    m.seed = rng() * TAU; m.orbitR = 6 + rng() * 3; m.orbitSign = rng() < 0.5 ? -1 : 1; m.strafeSign = m.orbitSign;
    m.holdR = holdRadius(rng());
    // the body: a knee-high step scaled to the creature (0.45 m for a wolf), a sweep radius that keeps
    // the capsule clear of a 40 degree slope under its own step
    m.stepH = stepFor(m.h);
    m.rb = Math.min(m.r, m.stepH * 3.2);
    m.lodAcc = rng() * SIM.lodStep; m.senseT = rng() / SIM.senseHz; m.detourSide = rng() < 0.5 ? -1 : 1;
    let fy = this.world.floorY(pos.x, pos.y, pos.z) ?? pos.y;
    if (!m.flies && this.world.ground) {
      // stand on walkable ground: the probe, else the nearest walkable spot a few metres round
      const gh = this.gh;
      for (let k = 0; k < 14; k++) {
        const a = k * 2.4, d = k === 0 ? 0 : 0.6 + k * 0.35;
        const x = pos.x + Math.sin(a) * d, z = pos.z + Math.cos(a) * d;
        if (this.world.ground(x, pos.y + 1.5, z, 5, m.r, gh) && gh.walkable && (!this.world.clear || this.world.clear(x, gh.y, z, m.rb, m.stepH, Math.max(m.h, m.stepH + 2 * m.rb + 0.05)))) {
          pos = this.sp2; this.sp2.x = x; this.sp2.y = gh.y; this.sp2.z = z; fy = gh.y;
          m.groundNormal.x = gh.nx; m.groundNormal.y = gh.ny; m.groundNormal.z = gh.nz;
          break;
        }
      }
    }
    m.floorRef = fy;
    m.pos.x = pos.x; m.pos.z = pos.z; m.pos.y = m.flies ? fy + m.hover : fy;
    m.home.x = pos.x; m.home.y = fy; m.home.z = pos.z;
    m.leashC.x = pos.x; m.leashC.y = fy; m.leashC.z = pos.z;
    m.leashR = Math.max(def.leash, 20);
    m.yaw = rng() * TAU - Math.PI; m.faceYaw = m.yaw;
    this.prefBand(m);
    if (boss) {
      const ph = boss.phases.slice().sort((a, b) => b.at - a.at);
      m.phases = ph;
      for (const p of ph) {
        const list: number[] = [];
        for (const id of p.attacks) { const k = def.attacks.findIndex((a) => a.id === id); if (k >= 0) list.push(k); }
        m.phaseAtk.push(list);
      }
      if (!m.phaseAtk.length) m.phaseAtk.push([]);
      for (const list of m.phaseAtk) if (!list.length) for (let k = 0; k < def.attacks.length; k++) list.push(k);
      m.leashR = boss.arenaRadius + 10;
    }
    this.setState(m, 'idle', 1 + rng() * 4);
    this.mobs.push(m);
    if (opts.aggro) {
      m.leashR = BIG;
      this.aggroOn(m, false, false);
    }
    return m;
  }

  despawn(id: number): void {
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (m.id !== id) continue;
      if (m.seat) { m.seat.openingRare = false; m.seat.killed = true; m.seat.respawnAt = this.time + (m.group ? m.group.respawn : 60); }
      if (m.boss && m.bossActive) this.bossReset(m);
      this.removeAt(i);
      return;
    }
  }

  /** Nothing notices the hunter for this long (a respawn's grace). */
  grace(seconds: number): void { this.graceT = Math.max(this.graceT, seconds); }

  /** The settlement whose safe ground (x, y, z) is on, if any. */
  safeAt(x: number, y: number, z: number): string | null { const s = safeAt(this.zones(), x, y, z); return s ? s.loc : null; }

  /** Settlements with their safe radius, resolved against the world. */
  safeList(): readonly SafeZone[] { return this.zones(); }

  private zones(): SafeZone[] { return (this.safe ??= safeZones((id) => this.world.loc(id), this.safeDefs)); }

  /** Track the hunter on and off safe ground; emit safeGround on each change. */
  private updateSafe(): void {
    const s = safeAt(this.zones(), this.px, this.py, this.pz);
    if (s === this.safeIn) return;
    const was = this.safeIn;
    this.safeIn = s;
    if (was) this.bus.emit('safeGround', { loc: was.loc, inside: false });
    if (s) this.bus.emit('safeGround', { loc: s.loc, inside: true });
  }

  /** Camp enemies and legends respect safe ground; bosses (arena-bound) and happening waves do not. */
  private bound(m: Mob): boolean { return m.group !== null && !m.boss; }

  /** Nothing notices the hunter during a respawn's grace, nor while on safe ground. */
  private noticeBlocked(m: Mob): boolean { return m.drivenUntil>this.time || this.graceT > 0 || (this.safeIn !== null && this.bound(m)) || (m.boss !== undefined && this.beyondLeash(m)) || !!m.group?.hush || this.calmNow; }

  // =============================================================================================
  // attack slots (slots.ts)

  private readonly candPool: SlotCandidate[] = [];

  private assignSlots(): void {
    const c = this.cands, pool = this.candPool, zones = this.zoneList;
    c.length = 0; zones.length = 0;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (!m.aggro || m.state === 'dying' || m.state === 'return' || !this.alive) { m.slot = false; continue; }
      const k = c.length;
      const o = pool[k] ?? (pool[k] = { id: 0, dist: 0, boss: false, held: false });
      o.id = m.id; o.dist = hypot(m.pos.x - this.px, m.pos.z - this.pz); o.boss = !!(m.boss || m.elite); o.held = m.slot;
      o.busy = m.state === 'windup' || m.state === 'attack';
      o.idle = this.time - Math.max(m.attackAt, m.slotAt); o.hitAgo = this.time - m.hitT;
      c.push(o);
      if (!o.boss) zones.push(m.def.zone);
    }
    const f = this.slots;
    f.roused = c.length; f.peakRoused = Math.max(f.peakRoused, c.length);
    if (!c.length) { f.slotted = 0; return; }
    f.cap = capFor(zones);
    const ok = assignSlots(c, f.cap, this.slotSet);
    let n = 0;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (!m.aggro || m.state === 'dying' || m.state === 'return') continue;
      const had = m.slot;
      m.slot = ok.has(m.id);
      if (m.slot && !had) m.slotAt = this.time;
      if (m.slot && !m.boss && !m.elite) n++;
    }
    f.slotted = n;
  }

  /** Enemies (not bosses or legends) mid-attack this frame; never more than the cap. */
  private countAttacking(): void {
    let n = 0;
    for (let i = 0; i < this.mobs.length; i++) { const m = this.mobs[i]; if (!m.boss && !m.elite && (m.state === 'windup' || m.state === 'attack')) n++; }
    const f = this.slots;
    f.attacking = n; f.peakAttacking = Math.max(f.peakAttacking, n);
    if (n > f.cap) f.overCap++;
  }

  /** May start (or keep) an attack: a slot holder, a boss or a legend. */
  private mayAttack(m: Mob): boolean { return this.foeNow !== null || (!this.calmNow && (m.slot || !!m.boss || !!m.elite)); } // lane F hook: foeNow; lane R4-B: calm

  /** lane F hook: put a foe in the player's place for one enemy's think or move, and back. */
  private foeIn(f: FoeTarget): void {
    const s = this.foeSave;
    s.alive = this.alive; s.px = this.px; s.py = this.py; s.pz = this.pz; s.pr = this.pr; s.ph = this.ph;
    s.crouch = this.crouch; s.sinceShot = this.sinceShot; s.safeIn = this.safeIn; s.graceT = this.graceT;
    this.alive = true; this.px = f.pos.x; this.py = f.pos.y; this.pz = f.pos.z; this.pr = f.radius; this.ph = f.height;
    this.crouch = false; this.sinceShot = f.sinceShot; this.safeIn = null; this.graceT = 0; this.foeNow = f;
  }
  private foeOut(): void {
    const s = this.foeSave;
    this.alive = s.alive; this.px = s.px; this.py = s.py; this.pz = s.pz; this.pr = s.pr; this.ph = s.ph;
    this.crouch = s.crouch; this.sinceShot = s.sinceShot; this.safeIn = s.safeIn; this.graceT = s.graceT; this.foeNow = null;
  }

  // =============================================================================================
  // streaming

  private stream(): void {
    const n = this.groups.length;
    if (!n) return;
    const per = Math.min(n, 6);
    for (let k = 0; k < per; k++) {
      const g = this.groups[this.cursor];
      this.cursor = (this.cursor + 1) % n;
      this.streamGroup(g);
    }
  }

  private streamGroup(g: Group): void {
    if (!g.center) {
      if (this.world.spawnFloorReady && !this.world.spawnFloorReady(g.loc)) return;
      const c = this.world.loc(g.loc);
      if (!c) return;
      g.center = v3(c.x, c.y, c.z);
      if (!g.boss) this.openCenter(g.center);
    }
    const c = g.center;
    const dx = c.x - this.px, dy = c.y - this.py, dz = c.z - this.pz;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const enabled = g.camp ? this.campEnabled(g.camp) : this.uniqueEnabled(g.elite ? g.elite.id : g.boss ? g.boss.id : '');
    if (!g.active) {
      if (enabled && d < SIM.populateDist) g.active = true;
      else return;
    }
    const slots = g.slots;
    let fighting = false;
    for (let i = 0; i < slots.length; i++) { const e = slots[i].enemy; if (e && e.aggro) fighting = true; }
    if (!fighting && (d > SIM.despawnDist || !enabled)) {
      for (let k = 0; k < slots.length; k++) {
        const s = slots[k];
        const e = s.enemy;
        if (e && e.state !== 'dying') { const i = this.mobs.indexOf(e); if (i >= 0) this.removeAt(i); s.enemy = null; }
      }
      g.active = false;
      return;
    }
    if (!enabled || g.hush) return;   // a camp on the ground of a boss fight waits for it to end (SIM.bossGround)
    let spawned = 0;
    for (let k = 0; k < slots.length; k++) {
      const s = slots[k];
      if (s.enemy || this.time < s.respawnAt) continue;
      if (!this.defs[s.def]) { this.warnOnce('missing enemy def ' + s.def); s.respawnAt = BIG; continue; }
      // nothing (re)appears within respawnMinDist of the hunter: no spot that far off, try again later
      if (!this.spawnSlot(g, s)) { s.respawnAt = this.time + 1.5; continue; }
      if (++spawned >= 4) break;
    }
  }

  private spawnSlot(g: Group, s: Slot): boolean {
    const c = g.center!;
    const rng = this.rng;
    let m: Mob;
    if (g.camp) {
      if (!this.scatter(c, g.radius, s.def)) return false;
      const [lo, hi] = g.camp.level;
      const level = lo + Math.floor(rng() * (hi - lo + 1));
      m = this.spawn(s.def, this.sp, level, { rare: rng() < g.camp.rareChance || !!s.openingRare && this.openingHunt(), camp: g.camp.id }) as Mob;
      m.leashC.x = c.x; m.leashC.y = c.y; m.leashC.z = c.z;
      m.leashR = Math.max(m.def.leash, g.radius + 15);
    } else if (g.elite) {
      if (!this.scatter(c, g.radius, s.def)) return false;
      m = this.spawn(s.def, this.sp, g.elite.level, { elite: g.elite.id }) as Mob;
      m.leashC.x = c.x; m.leashC.y = c.y; m.leashC.z = c.z;
      m.leashR = Math.max(m.def.leash, 30);
    } else {
      const b = g.boss!;
      m = this.spawn(s.def, c, b.level, { boss: b.id }) as Mob;
      m.leashC.x = c.x; m.leashC.y = c.y; m.leashC.z = c.z;
      m.leashR = b.arenaRadius + 10;
    }
    m.group = g; m.seat = s; s.enemy = m; s.killed = false;
    return true;
  }


  /**
   * A spawn point inside a disc → this.sp: on walkable ground (never a roof, rock or prop), out of
   * deep water and safe ground, in view of the camp centre, and at least respawnMinDist from the hunter.
   */
  /**
   * A camp's centre is where its enemies spawn round, wander from and walk home to: when a location
   * point lands on a prop, a trunk or a roof, move it to the nearest open walkable ground (up to 8 m).
   */
  private openCenter(c: Vec3): void {
    const w = this.world, gh = this.gh;
    if (!w.ground || !w.clear) return;
    for (let k = 0; k < 40; k++) {
      const a = k * 2.39996, r = k === 0 ? 0 : 1 + Math.sqrt(k / 40) * 7;
      const x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r;
      if (!w.ground(x, c.y + 2.5, z, 6, 0.4, gh) || !gh.walkable || gh.ny < SLOPE_COS) continue;
      if (!w.clear(x, gh.y, z, 0.6, 0.3, 2.2)) continue;
      c.x = x; c.y = gh.y; c.z = z;
      return;
    }
  }

  private scatter(c: Vec3, radius: number, defId: string): boolean {
    const rng = this.rng, gh = this.gh, w = this.world, def = this.defs[defId];
    const flies = !!def.flies, step = stepFor(def.height), br = Math.min(def.radius, step * 3.2), top = Math.max(def.height, step + 2 * br + 0.05);
    const far2 = SIM.respawnMinDist * SIM.respawnMinDist;
    for (let k = 0; k < 14; k++) {
      const a = rng() * TAU, rr = k === 13 ? 0 : Math.sqrt(rng()) * radius * 0.85;
      const x = c.x + Math.sin(a) * rr, z = c.z + Math.cos(a) * rr;
      let fy: number | null;
      if (w.ground && !flies) fy = w.ground(x, c.y + 2.5, z, 9, 0.4, gh) && gh.walkable ? gh.y : null;
      else fy = w.floorY(x, c.y + 4, z);
      if (fy === null || Math.abs(fy - c.y) > 6) continue;
      if (w.waterY(x, z) - fy > SIM.deepWater) continue;
      if (this.alive) { const dx = x - this.px, dy = fy - this.py, dz = z - this.pz; if (dx * dx + dy * dy + dz * dz < far2) continue; }
      if (safeAt(this.zones(), x, fy, z, 2)) continue;
      if (!flies && w.clear && !w.clear(x, fy, z, br, step, top)) continue;
      // nothing spawns inside a trunk, a wall or on a ledge the camp cannot see
      if (rr > 1 && !w.los(c.x, c.y + 1.6, c.z, x, fy + 1.2, z)) continue;
      this.sp.x = x; this.sp.y = fy; this.sp.z = z;
      return true;
    }
    return false;
  }

  // =============================================================================================
  // per-enemy brain

  /** A ruse, a pressure release or a diverted current. No death event, loot or
   * hunt credit. The pack resumes its normal patrol after the hunter passes. */
  scatterCamps(camps: readonly string[], seconds=18): void {
    if (!(seconds>0)) return;
    for(const m of this.mobs) {
      if(m.drivenUntil>this.time || m.boss || m.elite || !m.camp || !camps.includes(m.camp) || m.hp<=0) continue;
      this.cancelAttack(m);
      m.aggro=false; m.alertT=-1; m.slot=false;
      m.drivenUntil=this.time+seconds;
      this.setState(m, 'flee', seconds);
    }
  }

  private think(m: Mob, dt: number): void {
    m.stateTime += dt;
    m.hitFlash = Math.max(0, m.hitFlash - SIM.hitFlashDecay * dt);
    m.stag = Math.max(0, m.stag - SIM.staggerDecay * dt);
    m.flinch = Math.max(0, m.flinch - FLINCH.flinchDecay * dt);
    if (m.staggerT > 0) m.staggerT = Math.max(0, m.staggerT - dt);
    if (m.burst > 0) m.burst = Math.max(0, m.burst - m.maxHp * (m.boss ? STAGGER.bossShare : STAGGER.legendShare) / STAGGER.drain * dt);
    for (let i = 0; i < m.cd.length; i++) if (m.cd[i] > 0) m.cd[i] -= dt;
    if (m.tokenRest > 0) m.tokenRest -= dt;
    if (m.gapT > 0) m.gapT -= dt;
    if (m.rushT > 0) m.rushT -= dt;
    if (m.guardT > 0) m.guardT -= dt;
    m.desSpeed = 0; m.hasFace = false; m.forced = false;
    this.relate(m);
    if (m.drivenUntil>this.time) {
      m.aggro=false; m.alertT=-1;
      if(m.beh!=='turret' && m.pd<27 && m.stateTime<7) this.away(m,m.def.runSpeed);
      return;
    }
    if (m.drivenUntil>0) {
      m.drivenUntil=0;
      this.startReturn(m);
    }

    if (m.alertT >= 0 && !m.aggro) {
      m.alertT -= dt;
      if (m.alertT < 0 && (m.state === 'idle' || m.state === 'wander')) this.aggroOn(m, true, false);
    }
    if (m.aggro) this.updateSight(m, dt);
    if (m.pendingPhase >= 0 && m.state !== 'attack' && m.state !== 'return') this.applyPhase(m);

    switch (m.state) {
      case 'idle': case 'wander':
        this.ambient(m, dt);
        this.sense(m, dt);
        break;
      case 'alert':
        this.facePlayer(m);
        if (m.stateTime >= m.stateDur) this.toCombat(m);
        break;
      case 'stagger':
        if (m.stateTime >= m.stateDur) this.toCombat(m);
        break;
      case 'return':
        this.returning(m, dt);
        return;
      case 'windup': case 'attack': case 'recover':
        this.runAttack(m, dt);
        break;
      default:
        this.fight(m, dt);
    }
    if (m.aggro) { this.reachCheck(m, dt); this.leashCheck(m, dt); } else { m.outT = 0; m.away = false; }
    if (m.boss && m.bossActive) this.bossAdds(m, dt);
  }

  /**
   * Cannot reach: a slot holder that for SIM.cantReach seconds neither gets closer nor has an attack
   * that can land (the hunter on a ledge, a roof, in water) stops being a free target: it goes home
   * on guard (immune while it walks) and does not notice the hunter again while they stay up there.
   */
  private reachCheck(m: Mob, dt: number): void {
    if (m.boss || m.beh === 'turret' || !m.slot || !this.alive || this.calmNow) { m.noReachT = 0; m.bestGap = m.gap; return; }
    const s = m.state;
    if (s === 'windup' || s === 'attack' || s === 'recover' || s === 'stagger' || s === 'alert') { m.noReachT = 0; m.bestGap = m.gap; return; }
    if (this.canHit(m)) { m.noReachT = 0; m.bestGap = m.gap; return; }
    if (m.gap < m.bestGap - 0.75) { m.bestGap = m.gap; m.noReachT = 0; return; }
    m.noReachT += dt;
    if (m.noReachT < SIM.cantReach) return;
    m.noReachT = 0; m.bestGap = 1e9;
    m.guarded = true; m.guardT = SIM.guardTime;
    this.startReturn(m);
  }

  /** Some attack of m could land from where it stands now (range, height and a line for those that travel). */
  private canHit(m: Mob): boolean {
    const atks = m.def.attacks;
    for (let i = 0; i < atks.length; i++) {
      const a = atks[i];
      if (a.kind === 'summon' || m.gap > this.hiOf(m, a) + 0.5) continue;
      if (needsPath(a) && !m.canSee) continue;
      if (isMelee(a) && a.kind !== 'dive' && (m.pdy < -1.2 || m.pdy > m.h + 0.3)) continue;
      return true;
    }
    return false;
  }

  /**
   * The far end of an attack's range band. A blow from where the body stands (melee) always reaches
   * from arm's length: a big body is held further off than its capsule (EnemySim.hold), so its reach
   * is at least that gap and a little more, or it would stand at the hunter and never land.
   */
  private hiOf(m: Mob, a: AttackDef): number {
    return a.kind === 'melee' ? Math.max(a.range[1], m.hold - m.r - this.pr + 0.4) : a.range[1];
  }

  private relate(m: Mob): void {
    const dx = this.px - m.pos.x, dz = this.pz - m.pos.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    m.pd = d;
    if (d > 1e-4) { m.pdx = dx / d; m.pdz = dz / d; } else { m.pdx = Math.sin(m.yaw); m.pdz = Math.cos(m.yaw); }
    m.gap = Math.max(0, d - m.r - this.pr);
    m.pdy = this.py - m.pos.y;
  }

  private updateSight(m: Mob, dt: number): void {
    m.senseT -= dt;
    if (m.senseT > 0) { if (!m.canSee) m.seeAge += dt; return; }
    m.senseT = (0.8 + this.rng() * 0.4) / SIM.senseHz;
    if (!this.alive) { m.canSee = false; return; }
    const d3 = this.dist3(m);
    m.canSee = d3 < SIM.closeSense || this.losTo(m);
    if (m.canSee) m.seeAge = 0; else m.seeAge += dt;
  }

  private dist3(m: Mob): number {
    const dx = this.px - m.pos.x, dy = (this.py + this.ph * 0.5) - (m.pos.y + m.h * 0.5), dz = this.pz - m.pos.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private losTo(m: Mob): boolean {
    return this.world.los(m.pos.x, m.pos.y + m.h * 0.8, m.pos.z, this.px, this.py + this.ph * 0.9, this.pz);
  }

  private aggroRadius(m: Mob): number {
    let r = m.def.aggro;
    if (m.boss) r = Math.max(r, m.boss.arenaRadius * 0.75);
    if (this.crouch) r *= SIM.crouchMult;
    const g = Math.max(0, 1 - this.sinceShot / SIM.gunfireFade);
    return r * (1 + SIM.gunfireBoost * g);
  }

  private sense(m: Mob, dt: number): void {
    m.senseT -= dt;
    if (m.senseT > 0) return;
    m.senseT = (0.8 + this.rng() * 0.4) / SIM.senseHz;
    if (!this.alive || this.noticeBlocked(m)) return;
    // on guard after giving up: not while the timer runs, nor while the hunter is still up out of reach
    if (m.guarded) { if (m.guardT > 0 || this.py - m.pos.y > m.stepH + 0.6) return; m.guarded = false; }
    const d3 = this.dist3(m);
    if (d3 < SIM.closeSense) { this.aggroOn(m, true, true); return; }
    // a storey apart is out of mind: towers and mine galleries are fought one level at a time
    const vy = Math.abs(this.py - m.pos.y), vh = hypot(this.px - m.pos.x, this.pz - m.pos.z);
    if (vy > 3.6 + vh * 0.12) return;
    if (d3 < this.aggroRadius(m) && this.losTo(m)) this.aggroOn(m, true, true);
  }

  private aggroOn(m: Mob, anim: boolean, propagate: boolean, byHit = false): void {
    if (m.aggro || m.state === 'dying' || m.state === 'return') return;
    if (!byHit && this.noticeBlocked(m)) return;
    m.aggro = true; m.alertT = -1; m.canSee = true; m.seeAge = 0;
    // ranged-only game: a sniper outside the leash still gets chased (bosses stay arena-bound)
    if (m.leashBase === 0) m.leashBase = m.leashR;
    if (!m.boss && m.leashR < BIG) m.leashR = Math.max(m.leashBase, hypot(this.px - m.leashC.x, this.pz - m.leashC.z) + 25);
    this.bus.emit('enemyAlert', { enemyId: m.id, def: m.def.id, pos: v3(m.pos.x, m.pos.y, m.pos.z) });
    if (m.boss && !m.bossActive) {
      m.bossActive = true; m.addsTotal = 0;
      if (counters[m.boss.id]) this.counters.set(m, freshCounter());
      this.hushGround(m, true);
      this.bus.emit('bossStart', { boss: m.boss.id });
      const p0 = m.phases[m.phase];   // a resumed fight opens at the phase it reached, adds and all
      if (p0 && p0.say) this.bus.emit('bossPhase', { boss: m.boss.id, phase: m.phase, say: p0.say });
      if (m.phase > 0 && p0?.summon) this.summonAdds(m, p0.summon.enemy, p0.summon.count);
    }
    if (m.boss) this.setState(m, 'alert', 1.4);
    else if (m.elite && !m.entered) {
      // a legend's entrance: it stops, rears and roars before the fight (ai/bosses.ts)
      m.entered = true; this.setState(m, 'alert', LEGEND.entrance);
      this.bus.emit('legendEntrance', { enemyId: m.id, name: m.elite.name, title: m.elite.title });
    }
    else if (anim) this.setState(m, 'alert', 0.45 + this.rng() * 0.35);
    else this.toCombat(m);
    if (propagate) this.alertMates(m);
  }

  private alertMates(m: Mob): void {
    const [a, b] = SIM.alertDelay;
    for (let i = 0; i < this.mobs.length; i++) {
      const o = this.mobs[i];
      if (o === m || o.aggro || o.alertT >= 0 || o.state === 'dying' || o.state === 'return') continue;
      if (Math.abs(o.pos.y - m.pos.y) > 3.6) continue;
      let mate = false;
      if (m.camp !== undefined) mate = o.camp === m.camp;
      else if (o.camp === undefined) {
        const dx = o.pos.x - m.pos.x, dz = o.pos.z - m.pos.z;
        mate = dx * dx + dz * dz < 144;
      }
      if (mate) o.alertT = a + this.rng() * (b - a);
    }
  }

  private leashCheck(m: Mob, dt: number): void {
    if (m.state === 'return' || m.state === 'dying') return;
    if (!this.alive) { this.startReturn(m); return; }
    if (m.boss) { this.bossLeash(m, dt); return; }
    // the hunter reached safe ground: a camp enemy gives up and goes home
    if (this.safeIn && this.bound(m)) { this.startReturn(m); return; }
    const c = m.leashC;
    const dx = this.px - c.x, dz = this.pz - c.z;
    const R = m.leashR;
    if (dx * dx + dz * dz > R * R || Math.abs(this.py - c.y) > 30) { this.startReturn(m); return; }
    const ex = m.pos.x - c.x, ez = m.pos.z - c.z;
    const R2 = R + 15;
    if (ex * ex + ez * ez > R2 * R2) { this.startReturn(m); return; }
    if (m.seeAge > SIM.loseSight) this.startReturn(m);
  }

  /**
   * A boss and a hunter out of its fight (SIM.bossOut): beyond the leash (its arena plus 10 m, or 30 m
   * above or below it) or unseen. The boss holds its arena with its adds and its wounds; while the
   * hunter is beyond the leash it takes no damage (no shooting in from outside). Back within
   * SIM.bossOut seconds, the fight goes on as it was; past that, it dismisses its adds and walks home,
   * keeping its wounds and the phase it reached (src/game/ai/bosses.ts).
   */
  private bossLeash(m: Mob, dt: number): void {
    m.away = this.beyondLeash(m);
    if (m.away || m.seeAge > SIM.loseSight) m.outT += dt; else m.outT = 0;
    if (m.outT >= SIM.bossOut) this.startReturn(m);
  }

  /** the hunter is beyond a mob's leash: further than its radius from the leash centre, or 30 m above or below it */
  private beyondLeash(m: Mob): boolean {
    const c = m.leashC, dx = this.px - c.x, dz = this.pz - c.z, R = m.leashR;
    return dx * dx + dz * dz > R * R || Math.abs(this.py - c.y) > 30;
  }

  private startReturn(m: Mob): void {
    m.outT = 0; m.away = false;
    this.cancelAttack(m);
    m.aggro = false; m.alertT = -1; m.retT = 0; m.intent = -1; m.mode = M_NONE;
    this.setState(m, 'return', 0);
    // a fallen hunter does not undo the hunt: the boss closes only some of its wounds; walk away and it heals in full
    // each fall it closes fewer of them (30%, 20%, 10%, then none), so persistence always wins in the end
    // one life (ai/bosses.ts): a boss never closes its wounds, whether the hunter fell or walked away
    if (m.boss) { m.healTo = m.hp / m.maxHp; if (!this.alive) m.wipes++; } else { m.healTo = 1; m.wipes = 0; }
    if (m.boss && m.bossActive) this.bossReset(m);
  }

  private bossReset(m: Mob): void {
    m.bossActive = false;
    this.bus.emit('bossEnd', { boss: m.boss!.id, win: false });
    m.pendingPhase = -1; m.cycle = 0;   // the phase it reached stays: the fight resumes there
    this.dismissAdds(m);
  }

  private dismissAdds(m: Mob): void {
    for (let i = 0; i < this.mobs.length; i++) {
      const o = this.mobs[i];
      if (o.master !== m || o.state === 'dying') continue;
      // a camp creature that joined the fight goes with it, and its camp fills again in its own time
      if (o.seat) { o.seat.killed = true; o.seat.respawnAt = this.time + (o.group ? o.group.respawn : 60); }
      this.fade(o);
    }
    m.waves.length = 0;
    this.hushGround(m, false);
  }

  /** Camps on a boss's ground (SIM.bossGround) hold still while its fight is on, or wake when it ends. */
  private hushGround(m: Mob, on: boolean): void {
    const b = m.boss;
    if (!b) return;
    const c = m.leashC, R = b.arenaRadius + SIM.bossGround;
    for (const g of this.groups) {
      if (!g.camp || !g.center) continue;
      if (hypot(g.center.x - c.x, g.center.z - c.z) > R || Math.abs(g.center.y - c.y) > 30) continue;
      g.hush = on;
      if (on) for (const o of this.mobs) if (o.group === g && !o.aggro && o.alertT >= 0) o.alertT = -1;   // a mate's call goes unanswered
    }
  }

  /**
   * A boss's fight, each tick: its waves come in (SIM.waveIn, waveGap), and any other
   * roused creature in its arena joins as an add while there is room (SIM.maxBossAdds, BossDef.addBudget)
   * or goes home (immune while it walks, and on guard after), shot or not: six at once is the most.
   */
  private bossAdds(m: Mob, dt: number): void {
    const budget = m.boss?.addBudget ?? Infinity;
    for (let i = m.waves.length - 1; i >= 0; i--) {
      const w = m.waves[i];
      w.t -= dt;
      if (w.t > 0) continue;
      if (w.left > 0 && m.adds < SIM.maxBossAdds && m.addsTotal < budget) {
        const def = this.defs[w.enemy];
        const a = this.rng() * TAU, d = this.rng() * 1.5;
        this.sp.x = w.x + Math.sin(a) * d; this.sp.y = w.y; this.sp.z = w.z + Math.cos(a) * d;
        if (def) this.makeAdd(m, w.enemy, Math.max(def.levels[0], m.level - 1));
        w.left--; w.t = SIM.waveGap;
      } else w.left = 0;
      if (w.left <= 0) m.waves.splice(i, 1);
    }
    const c = m.leashC, R = m.boss!.arenaRadius + 10;
    for (let i = 0; i < this.mobs.length; i++) {
      const o = this.mobs[i];
      if (o === m || o.master || o.boss || o.elite || !o.aggro || o.state === 'dying' || o.state === 'return') continue;
      if (hypot(o.pos.x - c.x, o.pos.z - c.z) > R || Math.abs(o.pos.y - c.y) > 30) continue;
      if (m.adds < SIM.maxBossAdds && m.addsTotal < budget) {
        o.master = m; m.adds++; m.addsTotal++;
        o.maxHp = Math.max(1, Math.round(o.maxHp * SIM.addHp)); o.hp = Math.min(o.hp, o.maxHp);
      } else { o.guarded = true; o.guardT = SIM.guardTime; this.startReturn(o); }
    }
  }

  /** One add for a boss at this.sp: roused, half its health (SIM.addHp), bound to the boss's arena. */
  private makeAdd(m: Mob, enemy: string, level: number): Mob {
    const add = this.spawn(enemy, this.sp, level, { camp: m.camp, aggro: true }) as Mob;
    add.master = m; m.adds++; m.addsTotal++;
    if (m.boss) add.maxHp = add.hp = Math.max(1, Math.round(add.maxHp * SIM.addHp));
    add.leashC.x = m.leashC.x; add.leashC.y = m.leashC.y; add.leashC.z = m.leashC.z;
    add.leashR = m.leashR + 10;
    return add;
  }

  /**
   * Where a boss's wave comes in → this.sp: a spot of floor in its arena on the boss's storey, on the far
   * side of the boss from the hunter, at least 8 m from the hunter and in the hunter's sight, so the
   * wave is seen coming; false when there is none (it comes in beside the boss, as before).
   */
  private waveEntry(m: Mob): boolean {
    const c = m.leashC, R = m.boss ? m.boss.arenaRadius : 10;
    const base = yawOf(m.pos.x - this.px, m.pos.z - this.pz);
    for (const r of [0.75 * R, 0.55 * R, 0.35 * R, 7, 5]) {
      for (let k = 0; k < 9; k++) {
        const ang = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45;
        const x = c.x + Math.sin(ang) * r, z = c.z + Math.cos(ang) * r;
        const fy = this.world.floorY(x, m.floorRef + 1, z);
        if (fy === null || Math.abs(fy - m.floorRef) > 3) continue;
        if (hypot(x - this.px, z - this.pz) < 8) continue;
        if (!this.world.los(this.px, this.py + this.ph * 0.9, this.pz, x, fy + 1, z)) continue;
        this.sp.x = x; this.sp.y = fy; this.sp.z = z;
        return true;
      }
    }
    return false;
  }

  private returning(m: Mob, dt: number): void {
    m.retT += dt;
    m.hp = Math.min(m.maxHp * m.healTo, m.hp + m.maxHp * SIM.returnHeal * dt);
    const dx = m.home.x - m.pos.x, dz = m.home.z - m.pos.z;
    const d = Math.sqrt(dx * dx + dz * dz);
    // a long walk home ends in a jump home only where the hunter cannot see it; in view it gives up
    // the walk where it stands after a while instead of popping
    const hidden = d > 250 || !this.alive || this.dist3(m) > 50 || !this.losTo(m);
    if (d < 1.2 || (m.retT > 20 && hidden) || m.retT > 35) {
      if (d >= 1.2 && hidden) {
        const fy = m.flies ? this.world.floorY(m.home.x, m.home.y + 1, m.home.z) ?? m.home.y : m.home.y;
        m.pos.x = m.home.x; m.pos.z = m.home.z; m.floorRef = fy; m.pos.y = m.flies ? fy + m.hover : fy;
        m.vel.x = m.vel.z = 0; m.vy = 0; m.onWalk = true;
        this.teleports++;
      }
      if (m.leashBase > 0) m.leashR = m.leashBase;
      m.hp = m.maxHp * m.healTo; m.healTo = 1; m.stag = 0; m.enraged = false; m.rushT = 0; if (!m.boss) m.phase = 0; m.pendingPhase = -1; m.cycle = 0;
      for (let i = 0; i < m.cd.length; i++) m.cd[i] = 0;
      m.seeAge = 99; m.canSee = false;
      this.setState(m, 'idle', 1 + this.rng() * 3);
      return;
    }
    this.goTo(m, m.home.x, m.home.z, m.def.runSpeed, 1);
  }

  private ambient(m: Mob, dt: number): void {
    if (m.beh === 'turret') {
      m.faceYaw = wrapAngle(m.faceYaw + Math.sin(this.time * 0.35 + m.seed) * 0.4 * dt);
      m.hasFace = true;
      return;
    }
    if (m.flies) {
      // lazy circles around home
      if (m.state !== 'wander') this.setState(m, 'wander', 0);
      const a = this.time * 0.35 * m.orbitSign + m.seed;
      const R = 3 + (m.orbitR - 6);
      this.goTo(m, m.home.x + Math.sin(a) * R, m.home.z + Math.cos(a) * R, m.def.speed * 0.6, 1.5);
      return;
    }
    if (m.state === 'idle') {
      if (m.stateTime >= m.stateDur) {
        const g = m.group;
        const R = g && g.camp ? g.radius * 0.6 : 5;
        const c = g && g.camp && g.center ? g.center : m.home;
        const a = this.rng() * TAU, rr = Math.sqrt(this.rng()) * R;
        m.wx = c.x + Math.sin(a) * rr; m.wz = c.z + Math.cos(a) * rr;
        this.setState(m, 'wander', 6 + this.rng() * 4);
      }
      return;
    }
    const d = this.goTo(m, m.wx, m.wz, m.def.speed * 0.5, 0.8);
    if (d < 0.6 || m.stateTime >= m.stateDur) this.setState(m, 'idle', 2 + this.rng() * 5);
  }

  // ---------------------------------------------------------------------------------------------
  // combat movement per behaviour

  private fight(m: Mob, dt: number): void {
    if (!this.alive) return;
    if (!this.mayAttack(m)) {
      if (m.intent >= 0) this.abandon(m);
      this.holdOff(m, dt);
      return;
    }
    const def = m.def;
    switch (m.beh) {
      case 'pack': {
        if (this.tryCommit(m)) { this.pursue(m, dt, SIM.commitTimeout); return; }
        if (m.pd > m.orbitR + 6) {
          // close in along a flank line, so a pack comes from three sides (tells.ts flank)
          const fa = flankAngle(m.id), c = Math.cos(fa), sn = Math.sin(fa);
          const ox = -m.pdx * m.orbitR, oz = -m.pdz * m.orbitR;   // the hunter-to-mob line, orbitR long
          const tx = this.px + ox * c - oz * sn - m.pos.x, tz = this.pz + ox * sn + oz * c - m.pos.z, tl = hypot(tx, tz) || 1;
          this.goDir(m, tx / tl, tz / tl, def.runSpeed); this.moveState(m, 'chase');
        }
        else { this.orbit(m, m.orbitR, def.speed + (def.runSpeed - def.speed) * 0.55, dt); this.moveState(m, 'strafe'); }
        this.facePlayer(m);
        return;
      }
      case 'charger': {
        if (this.tryCommit(m)) { this.pursue(m, dt, SIM.commitTimeout); return; }
        if (m.pd > 17) { this.approach(m, def.speed * 1.4); this.moveState(m, 'chase'); }
        else if (m.pd < 8) { this.away(m, def.speed * 1.4); this.moveState(m, 'flee'); }
        else { this.orbit(m, 12, def.speed, dt); this.moveState(m, 'strafe'); }
        this.facePlayer(m);
        return;
      }
      case 'brute': {
        if (!m.enraged && m.hp < m.maxHp * 0.3) { m.enraged = true; m.phase = 1; m.rushT = 2.5; m.gapT = 0; }
        if (this.tryCommit(m)) { this.pursue(m, dt, SIM.commitTimeout); return; }
        this.facePlayer(m);
        if (m.gap > 3.5) { this.approach(m, this.approachSpeed(m)); this.moveState(m, 'chase'); }
        else this.moveState(m, 'strafe');
        return;
      }
      case 'gunner': case 'caster': {
        if (this.tryCommit(m)) { this.pursue(m, dt, SIM.commitTimeout); return; }
        this.facePlayer(m);
        if (m.seeAge > 1.5 || m.gap > m.prefHi) { this.approach(m, m.gap > m.prefHi + 10 ? def.runSpeed : def.speed * 1.3); this.moveState(m, 'chase'); return; }
        if (m.gap < m.prefLo) { this.away(m, def.speed * 1.1); this.moveState(m, 'flee'); return; }
        m.modeT -= dt;
        if (m.modeT <= 0) {
          if (m.mode === M_STRAFE || m.mode === M_DASH) { m.mode = M_HOLD; m.modeT = 0.7 + this.rng() * 1.2; }
          else {
            m.strafeSign = this.rng() < 0.5 ? -1 : 1;
            if (m.beh === 'caster' && this.rng() < 0.4) { m.mode = M_DASH; m.modeT = 0.35; }
            else { m.mode = M_STRAFE; m.modeT = 1.4 + this.rng() * 1.6; }
          }
        }
        if (m.mode === M_STRAFE || m.mode === M_DASH) {
          const s = m.strafeSign;
          this.goDir(m, -m.pdz * s, m.pdx * s, m.mode === M_DASH ? 12 : def.speed * 1.1);
        }
        this.moveState(m, 'strafe');
        return;
      }
      case 'skirmisher': {
        if (m.mode === M_BACKOFF) {
          m.modeT -= dt;
          if (m.modeT <= 0 || m.gap > 10) m.mode = M_NONE;
          else { this.away(m, def.runSpeed * 0.8); this.moveState(m, 'flee'); this.facePlayer(m); return; }
        }
        if (this.tryCommit(m)) { this.pursue(m, dt, SIM.commitTimeout); return; }
        this.facePlayer(m);
        if (m.pd > 14) { this.approach(m, def.runSpeed); this.moveState(m, 'chase'); }
        else { this.orbit(m, 8, def.speed * 1.2, dt); this.moveState(m, 'strafe'); }
        return;
      }
      case 'swarm': {
        if (this.tryCommit(m)) { this.pursue(m, dt, SIM.commitTimeout); return; }
        this.facePlayer(m);
        if (m.gap > 4.5) { this.approach(m, def.runSpeed); this.moveState(m, 'chase'); }
        else { this.orbit(m, 3.8 + (m.orbitR - 6) * 0.5, def.runSpeed * 0.55, dt); this.moveState(m, 'strafe'); }
        return;
      }
      case 'diver': {
        if (this.tryCommit(m)) { this.pursue(m, dt, SIM.commitTimeout); return; }
        this.facePlayer(m);
        this.orbit(m, m.orbitR + 2, def.runSpeed * 0.7, dt);
        this.moveState(m, m.pd > m.orbitR + 8 ? 'chase' : 'strafe');
        return;
      }
      case 'turret': {
        this.facePlayer(m);
        if (this.tryCommit(m)) this.pursue(m, dt, SIM.commitTimeout);
        else this.moveState(m, 'strafe');
        return;
      }
      case 'boss': {
        this.fightBoss(m, dt);
        return;
      }
    }
  }

  /**
   * No attack slot: hold a ring HOLD_NEAR..HOLD_FAR off the hunter (each its own radius and way
   * round), facing them, and do not attack; step in when a slot frees.
   */
  private holdOff(m: Mob, dt: number): void {
    this.waitNow++;
    this.facePlayer(m);
    if (m.beh === 'turret') { this.moveState(m, 'strafe'); return; }
    const def = m.def, R = m.holdR, off = m.pd - R;
    if (off > 4) { this.approach(m, def.runSpeed * 0.8); this.moveState(m, 'chase'); return; }
    if (off < -2.5) { this.away(m, Math.max(def.speed * 1.3, def.runSpeed * 0.5)); this.moveState(m, 'flee'); return; }
    this.orbit(m, R, def.speed * (Math.abs(off) > 1.5 ? 0.9 : 0.5), dt);
    this.moveState(m, 'strafe');
  }

  private fightBoss(m: Mob, dt: number): void {
    const sm = this.speedMult(m);
    if (m.intent < 0 && m.gapT <= 0) {
      const list = m.phaseAtk[Math.min(m.phase, m.phaseAtk.length - 1)];
      const n = list.length;
      for (let k = 0; k < n; k++) {
        const idx = list[(m.cycle + k) % n];
        if (m.cd[idx] <= 0) { m.intent = idx; m.cycle += k + 1; m.commitT = 0; break; }
      }
    }
    if (m.intent >= 0) { this.pursue(m, dt, 3.5); return; }
    this.facePlayer(m);
    if (m.gap > 10) { this.approach(m, m.def.speed * sm); this.moveState(m, 'chase'); }
    else { this.orbit(m, this.fitOrbit(m, Math.max(SIM.bossOrbit, m.pd)), m.def.speed * 0.7 * sm, dt); this.moveState(m, 'strafe'); }
  }

  /**
   * Lane U: the widest circle round the hunter, up to R, whose next point has ground for the whole body and
   * an open way to it: a boss circles inside the space it has (Garrick Vane's 7 m circle on the lookout's
   * 10 m top deck kept him pacing the rail), the way a cornered gunner stops backing off once that wins no
   * ground. The circle keeps SIM.orbitRoom clear of the edge past the body, so he walks it, not the rail.
   * Never nearer than arm's length.
   */
  private fitOrbit(m: Mob, R: number): number {
    // the way round he is going, and the other way: he turns about when the other has much more room
    const r0 = this.ringFits(m, R, m.orbitSign);
    if (r0 < R) { const r1 = this.ringFits(m, R, -m.orbitSign); if (r1 > r0 + 1) { m.orbitSign = -m.orbitSign; m.orbitT = 3; return r1; } }
    return r0;
  }

  private ringFits(m: Mob, R: number, sign: number): number {
    const a = Math.atan2(m.pos.x - this.px, m.pos.z - this.pz) + sign * 0.55, min = m.hold + 0.5;
    const sa = Math.sin(a), ca = Math.cos(a), w = this.world;
    for (let r = R; r > min; r -= 0.5) {
      const x = this.px + sa * r, z = this.pz + ca * r, out = r + m.r + SIM.orbitRoom;
      const fy = w.floorY(x, m.pos.y + 1, z), fo = w.floorY(this.px + sa * out, m.pos.y + 1, this.pz + ca * out);
      if (fy === null || fo === null || Math.abs(fy - m.pos.y) > 1.2 || Math.abs(fo - m.pos.y) > 1.2) continue;
      if (w.sweep) {
        const dx = x - m.pos.x, dz = z - m.pos.z, d = hypot(dx, dz);
        if (d > 0.1 && w.sweep(m.pos.x, m.pos.y, m.pos.z, m.r, 0.3, m.h, dx / d, dz / d, d) < d * 0.8) continue;
      }
      return r;
    }
    return min;
  }

  private speedMult(m: Mob): number {
    if (!m.boss) return 1;
    const p = m.phases[m.phase];
    return p && p.speedMult ? p.speedMult : 1 + 0.08 * m.phase;
  }

  private windMult(m: Mob): number {
    if (m.boss) return 1 / this.speedMult(m);
    if (m.frenzy) return LEGEND.frenzyWind;
    return m.enraged ? 0.8 : 1;
  }

  private approachSpeed(m: Mob): number {
    const def = m.def;
    if (m.seeAge > 1) return def.runSpeed * this.speedMult(m); // lost sight: hurry to find the player again
    switch (m.beh) {
      case 'brute': return m.rushT > 0 ? def.runSpeed : m.gap > 14 ? def.runSpeed * 0.75 : def.speed * (m.enraged ? 1.4 : 1);
      case 'gunner': case 'caster': return m.gap > 30 ? def.runSpeed : def.speed * 1.2;
      case 'boss': return (m.gap > 12 ? def.runSpeed : def.speed * 1.3) * this.speedMult(m);
      default: return def.runSpeed;
    }
  }

  /** pick an attack and grab a group token; true when the enemy is committed to an attack */
  private tryCommit(m: Mob): boolean {
    if (m.intent >= 0) return true;
    // after a turn, step back only if somebody else is waiting for a token
    if (m.gapT > 0 || (m.tokenRest > 0 && this.waitLast > 0)) return false;
    const atks = m.def.attacks;
    // shooters only use their melee when the player is already in reach
    const rangedFirst = m.beh === 'gunner' || m.beh === 'caster' || m.beh === 'turret';
    let best = -1, total = 0;
    for (let i = 0; i < atks.length; i++) {
      const a = atks[i];
      if (m.cd[i] > 0 || a.kind === 'summon') continue;
      const hi = this.hiOf(m, a), inBand = m.gap >= a.range[0] - 0.3 && m.gap <= hi;
      if (needsPath(a) && !m.canSee) continue;
      if (!isMelee(a)) { if (!inBand) continue; }
      else if (m.gap > hi + (rangedFirst ? 0 : 14)) continue;
      const w = inBand ? 4 : 1;
      total += w;
      if (this.rng() * total < w) best = i;
    }
    if (best < 0) return false;
    if (!this.acquire(m, atks[best])) return false;
    m.intent = best; m.commitT = 0;
    return true;
  }

  /** the attack slot (slots.ts) replaces the old melee and ranged tokens: only a holder commits */
  private acquire(m: Mob, a: AttackDef): boolean {
    if (m.boss || m.elite) return true;
    if (!m.slot) { this.waitNow++; return false; }
    m.token = isMelee(a) ? 1 : 2;
    return true;
  }

  private release(m: Mob): void {
    if (!m.token) return;
    m.token = 0;
    const [a, b] = SIM.tokenRest;
    m.tokenRest = a + this.rng() * (b - a);
  }

  /** move into the committed attack's range band, then start it */
  private pursue(m: Mob, dt: number, timeout: number): void {
    const a = m.def.attacks[m.intent];
    m.commitT += dt;
    if (m.commitT > timeout) { this.abandon(m); return; }
    this.facePlayer(m);
    if (a.kind === 'summon') { this.startAttack(m, m.intent); return; }
    const lo = a.range[0], hi = this.hiOf(m, a);
    const margin = Math.min(0.6, (hi - lo) * 0.3);
    const fixed = m.beh === 'turret';
    if (needsPath(a) && !m.canSee) {
      if (!fixed) { this.approach(m, this.approachSpeed(m)); this.moveState(m, 'chase'); }
      if (m.commitT > 1.5) this.abandon(m);
      return;
    }
    // a blow from where it stands: close in no nearer than arm's length (it would only be held off)
    if (m.gap > hi - margin && !(a.kind === 'melee' && m.pd <= m.hold + 0.15)) {
      if (!fixed) { this.approach(m, this.approachSpeed(m)); this.moveState(m, 'chase'); }
      return;
    }
    if (m.gap < lo) {
      if (fixed) return;
      // a boss or a legend backs off for its gun's room only while that wins ground: cornered (a small
      // deck, a rail, a hunter on its heels) it shoots from where it stands, or gives up a lob (SIM.cornerT)
      if ((m.boss || m.elite) && this.cornered(m, dt)) {
        if (a.kind !== 'shot' && a.kind !== 'burst') { this.abandon(m); return; }
      } else { this.away(m, m.def.speed * 1.3); this.moveState(m, 'flee'); return; }
    } else m.backT = 0;
    // beasts (and anything charging) square up first, so the windup visibly points at the player
    if ((!m.motion.strafes || a.kind === 'charge') && !fixed && Math.abs(wrapAngle(yawOf(m.pdx, m.pdz) - m.yaw)) > 0.45) {
      this.moveState(m, 'strafe');
      return;
    }
    this.startAttack(m, m.intent);
  }

  /** backing off for room: true once SIM.cornerT seconds pass without SIM.cornerGain metres of gap won */
  private cornered(m: Mob, dt: number): boolean {
    if (m.backT === 0 || m.gap > m.backGap + SIM.cornerGain) { m.backGap = m.gap; m.backT = dt; return false; }
    m.backT += dt;
    return m.backT >= SIM.cornerT;
  }

  private abandon(m: Mob): void {
    this.release(m);
    m.backT = 0;
    m.intent = -1;
    m.gapT = 0.4 + this.rng() * 0.5;
  }

  // ---------------------------------------------------------------------------------------------
  // attacks

  private breakGuard(m: Mob, prop: Counter): boolean {
    const rule = counters[m.boss!.id];
    if (this.time<prop.next || !canCounter(rule.feature,m)) return false;
    prop.open=false; prop.next=this.time+rule.recovery; prop.struck=this.time; prop.hits++;
    this.enterStagger(m,rule.time,STAGGER.bossImmune,0);
    this.bus.emit('bossCounter',{feature:rule.feature, pos:v3(prop.centre.x,prop.centre.y,prop.centre.z)});
    this.bus.emit('toast',{text:rule.result,kind:'good'});
    return true;
  }

  private startAttack(m: Mob, i: number): void {
    const a = m.def.attacks[i];
    m.atkIdx = i; m.attack = a; m.intent = -1; m.hitDone = false; m.attackAt = this.time; m.backT = 0;
    const tier: Tier = m.boss ? 'boss' : m.elite ? 'legend' : 'common';
    const fixed = tellWindup(a, tier);   // a big attack always shows for the same time (tells.ts)
    this.setState(m, 'windup', fixed ?? Math.max(0.15, a.windup * this.windMult(m)));
    m.locked = fixed !== null;
    const k = a.kind;
    const t = m.attackTarget;
    if (k === 'slam') {
      const reach = Math.min(m.pd, m.r + a.range[1]);
      t.x = m.pos.x + m.pdx * reach; t.z = m.pos.z + m.pdz * reach;
      t.y = this.world.floorY(t.x, m.pos.y + 1, t.z) ?? m.pos.y;
    } else if (k === 'nova' || k === 'summon') {
      t.x = m.pos.x; t.y = m.flies ? m.floorRef : m.pos.y; t.z = m.pos.z;
    } else if (k === 'lob') {
      t.x = this.px; t.z = this.pz; t.y = this.world.floorY(this.px, this.py + 0.5, this.pz) ?? this.py;
    } else if (k === 'charge') {
      // the charge runs at the hunter, not wherever the body happened to face (a turning boar is slow)
      m.lockDist = m.pd; m.hx = m.pdx; m.hz = m.pdz;
    } else {
      this.chest(t);
    }
    const tg = telegraphOf(a);
    m.tele = null;
    if (tg === 'ground' || tg === 'line') {
      const te = this.addTele(m, tg);
      if (te) {
        te.dur = m.stateDur;
        if (k === 'lob') te.dur += this.lobTime(a, m.pos.x, m.pos.z, t.x, t.z);
        te.attached = true;
        m.tele = te;
      }
    }
    this.aimTrack(m, a);
    if (m.locked && tellShape(a) === 'cone') {
      m.cone = { owner: m.id, pos: v3(m.pos.x, m.pos.y, m.pos.z), dx: Math.sin(m.yaw), dz: Math.cos(m.yaw), reach: a.range[1] + m.r, half: TELLS.coneHalf, t: 0, dur: m.stateDur };
      this.cones.push(m.cone);
    }
  }

  private chest(out: Vec3): void { out.x = this.px; out.y = this.py + this.ph * 0.6; out.z = this.pz; }

  /** windup aiming: track the player until the lock moment, then hold still so a sidestep dodges */
  private aimTrack(m: Mob, a: AttackDef): void {
    const k = a.kind;
    if (k === 'melee' || (k === 'lunge' && m.stateTime < m.stateDur - TELLS.lungeLock)) {
      this.chest(m.attackTarget); this.facePlayer(m);
    } else if (k === 'charge' || k === 'dive' || k === 'shot' || k === 'burst' || k === 'beam') {
      const lead = k === 'charge' || k === 'dive' ? 0.3 : Math.min(0.35, m.stateDur * 0.5);
      if (m.stateTime < m.stateDur - lead) {
        this.facePlayer(m);
        if (k === 'charge') { m.lockDist = m.pd; m.hx = m.pdx; m.hz = m.pdz; }
        else this.chest(m.attackTarget);
      }
    } else if (k === 'slam' || k === 'lob') {
      m.faceYaw = yawOf(m.attackTarget.x - m.pos.x, m.attackTarget.z - m.pos.z); m.hasFace = true;
    }
    if (k === 'charge') {
      // the line runs at where the hunter stood at the lock (hx, hz), and the charge follows the line
      const L = m.lockDist + 6;
      m.attackTarget.x = m.pos.x + m.hx * L;
      m.attackTarget.z = m.pos.z + m.hz * L;
      m.attackTarget.y = m.pos.y;
    }
    this.updateTele(m, a);
  }

  private areaRadius(a: AttackDef): number {
    if (a.radius) return a.radius;
    return a.kind === 'nova' ? 5 : a.kind === 'lob' ? 2.2 : 3;
  }

  private updateTele(m: Mob, a: AttackDef): void {
    const te = m.tele;
    if (!te) return;
    const t = m.attackTarget;
    if (te.shape === 'ground') {
      te.pos.x = t.x; te.pos.y = t.y; te.pos.z = t.z;
      te.radius = this.areaRadius(a);
      return;
    }
    const k = a.kind;
    if (k === 'shot' || k === 'burst' || k === 'beam') {
      // aim line from the muzzle
      const mx = m.pos.x + Math.sin(m.yaw) * m.r * 0.8, my = m.pos.y + m.h * 0.7, mz = m.pos.z + Math.cos(m.yaw) * m.r * 0.8;
      let dx = t.x - mx, dy = t.y - my, dz = t.z - mz;
      const l = hypot(dx, dy, dz) || 1;
      dx /= l; dy /= l; dz /= l;
      te.pos.x = mx; te.pos.y = my; te.pos.z = mz;
      te.dir.x = dx; te.dir.y = dy; te.dir.z = dz;
      te.length = a.range[1];
      te.radius = k === 'beam' ? (a.radius ?? 0.6) : 0.15;
      return;
    }
    // ground strip (charge, lunge, dive)
    te.pos.x = m.pos.x; te.pos.y = m.flies ? m.floorRef : m.pos.y; te.pos.z = m.pos.z;
    let dx: number, dz: number, len: number;
    if (k === 'charge') { dx = m.hx; dz = m.hz; len = m.lockDist + 6; }
    else {
      dx = t.x - m.pos.x; dz = t.z - m.pos.z;
      const l = hypot(dx, dz);
      if (l > 1e-4) { dx /= l; dz /= l; } else { dx = Math.sin(m.yaw); dz = Math.cos(m.yaw); }
      len = k === 'dive' ? l + 5 : clamp(m.gap + 0.8, 1, a.range[1] + 1.5) + m.r;
    }
    te.dir.x = dx; te.dir.y = 0; te.dir.z = dz;
    te.length = len;
    te.radius = k === 'charge' ? (a.radius ?? m.r + 0.3) : m.r + 0.35;
  }

  private runAttack(m: Mob, dt: number): void {
    const a = m.attack;
    if (!a) { this.toCombat(m); return; }
    if (m.state === 'windup') {
      if (this.calmNow && !this.foeNow) { this.cancelAttack(m); this.toCombat(m); return; }   // calm: the wind-up is called off
      if (!m.locked) this.aimTrack(m, a);   // a big attack's shape stays where it was laid
      if (m.stateTime >= m.stateDur) this.beginActive(m, a);
      return;
    }
    if (m.state === 'attack') {
      if (m.boss?.id==='bs_ashmantle' && a.kind==='charge') {
        const prop=this.counters.get(m);
        if (prop?.open && Math.hypot(m.pos.x-prop.centre.x,m.pos.z-prop.centre.z)<prop.radius+m.r &&
            this.breakGuard(m,prop)) return;
      }
      this.activeTick(m, a, dt);
      if (m.state === 'attack' && m.stateTime >= m.stateDur) this.beginRecover(m, a, 1);
      return;
    }
    // recover: winded after charges/dives (punish window), otherwise keep an eye on the player
    if (a.kind !== 'charge' && a.kind !== 'dive' && a.kind !== 'lunge') this.facePlayer(m);
    if (m.stateTime >= m.stateDur) this.finishAttack(m);
  }

  private beginActive(m: Mob, a: AttackDef): void {
    this.setState(m, 'attack', Math.max(0.05, a.active));
    this.bus.emit('enemyAttack', { enemyId: m.id, def: m.def.id, attack: a.id, pos: v3(m.pos.x, m.pos.y, m.pos.z) });
    const te = m.tele;
    switch (a.kind) {
      case 'lunge': {
        // at the spot its line was locked on (TELLS.lungeLock before it leaves the ground)
        const t = m.attackTarget, dx = t.x - m.pos.x, dz = t.z - m.pos.z, d = hypot(dx, dz);
        const L = clamp(d - m.r - this.pr + 0.8, 1, a.range[1] + 1.5);
        m.actSpeed = Math.min(L / m.stateDur, 20);
        if (d > 1e-4) { m.hx = dx / d; m.hz = dz / d; } else { m.hx = Math.sin(m.yaw); m.hz = Math.cos(m.yaw); }
        m.faceYaw = yawOf(m.hx, m.hz); this.turnTo(m, m.faceYaw);
        break;
      }
      case 'charge': {
        const L = m.lockDist + 6;
        m.actSpeed = clamp(L / a.active, m.def.runSpeed * 1.5, 24);
        m.stateDur = L / m.actSpeed;
        m.faceYaw = yawOf(m.hx, m.hz); this.turnTo(m, m.faceYaw);   // the body squares up to its line as it goes
        break;
      }
      case 'slam': {
        const t = m.attackTarget;
        this.areaHit(m, a, t.x, t.y, t.z, this.areaRadius(a), false);
        m.hitDone = true;
        break;
      }
      case 'nova': {
        this.areaHit(m, a, m.pos.x, m.flies ? m.floorRef : m.pos.y, m.pos.z, this.areaRadius(a), true);
        m.hitDone = true;
        break;
      }
      case 'shot': {
        const n = Math.max(1, a.count ?? 1);
        const spread = ((a.spread ?? 0) * Math.PI) / 180;
        for (let i = 0; i < n; i++) this.fire(m, a, n > 1 ? -spread / 2 + (spread * i) / (n - 1) : 0);
        break;
      }
      case 'burst': {
        m.shotsLeft = Math.max(1, a.count ?? 3); m.shotI = 0; m.shotT = 0;
        m.sweepSign = this.rng() < 0.5 ? -1 : 1;
        break;
      }
      case 'lob': {
        this.launchLobs(m, a);
        break;
      }
      case 'beam': {
        const mx = m.pos.x, my = m.pos.y + m.h * 0.7, mz = m.pos.z;
        const t = m.attackTarget;
        let dx = t.x - mx, dy = t.y - my, dz = t.z - mz;
        const l = hypot(dx, dy, dz) || 1;
        m.dx = dx / l; m.dy = dy / l; m.dz = dz / l;
        break;
      }
      case 'dive': {
        const t = m.attackTarget;
        const tx = t.x, ty = t.y - m.h * 0.5, tz = t.z;
        let dx = tx - m.pos.x, dy = ty - m.pos.y, dz = tz - m.pos.z;
        const L1 = hypot(dx, dy, dz) || 1;
        dx /= L1; dy /= L1; dz /= L1;
        const hl = hypot(dx, dz);
        m.hx = hl > 1e-4 ? dx / hl : Math.sin(m.yaw); m.hz = hl > 1e-4 ? dz / hl : Math.cos(m.yaw);
        m.dx = dx; m.dy = dy; m.dz = dz;
        m.travel = 0; m.travel1 = L1;
        const L = L1 + 5;
        m.actSpeed = clamp(L / a.active, 9, 26);
        m.stateDur = L / m.actSpeed;
        m.grounded = false;
        break;
      }
      case 'summon': {
        this.summonFor(m);
        break;
      }
      default: break;
    }
    if (te && a.kind !== 'beam' && a.kind !== 'lob') { te.attached = false; m.tele = null; }
  }

  private activeTick(m: Mob, a: AttackDef, dt: number): void {
    switch (a.kind) {
      case 'melee':
        if (!m.hitDone && this.meleeReach(m, a)) { m.hitDone = true; this.hurt(m, a, m.pos.x, m.pos.y, m.pos.z); }
        return;
      case 'lunge': case 'charge': {
        const sx = m.pos.x, sy = m.pos.y, sz = m.pos.z;
        const sp = m.actSpeed;
        const f = this.moveStep(m, m.hx * sp * dt, m.hz * sp * dt);
        m.forced = true;
        m.vel.x = m.hx * sp * f; m.vel.z = m.hz * sp * f; m.moveSpeed = sp * f;
        // the hunter holds every body at arm's length (keepClear), so the strike lands when its drawn
        // front comes that near a hunter standing in its line (as wide as its tell), not the capsule;
        // there it stops, held at arm's length, instead of running on into the eye
        const ax = this.px - m.pos.x, az = this.pz - m.pos.z, ady = this.py - m.pos.y;
        const along = ax * m.hx + az * m.hz, side = Math.abs(ax * m.hz - az * m.hx);
        const wide = (a.kind === 'charge' ? (a.radius ?? m.r + 0.3) : m.r + 0.35) + this.pr;
        const contact = this.alive && along > 0 && side <= wide && along - m.front <= m.clear + STRIKE_REACH && ady > -1.2 && ady < m.h + 0.3;
        if (!m.hitDone && (contact || this.sweptHit(sx, sy + m.h * 0.5, sz, m.pos.x, m.pos.y + m.h * 0.5, m.pos.z, m.r + 0.1))) {
          m.hitDone = true; this.hurt(m, a, sx, sy, sz);
        }
        if (contact) {
          this.keepClear(m, this.px, this.py, this.pz);
          this.beginRecover(m, a, 1);
          m.vel.x = m.vel.z = 0;
          return;
        }
        if (f < 0.35) {
          // ran into something: a charger that hits a tree is stunned for longer
          m.vel.x = m.vel.z = 0;
          this.beginRecover(m, a, a.kind === 'charge' ? 1.6 : 1);
        }
        return;
      }
      case 'dive': {
        const sx = m.pos.x, sy = m.pos.y, sz = m.pos.z;
        let step = m.actSpeed * dt;
        if (m.travel < m.travel1) {
          const s = Math.min(step, m.travel1 - m.travel);
          m.pos.x += m.dx * s; m.pos.y += m.dy * s; m.pos.z += m.dz * s;
          m.travel += s; step -= s;
        }
        if (step > 0) { m.pos.x += m.hx * step; m.pos.z += m.hz * step; m.travel += step; }
        const fy = this.world.floorY(m.pos.x, m.pos.y, m.pos.z);
        m.forced = true;
        if (fy === null) {
          m.pos.x = sx; m.pos.y = sy; m.pos.z = sz;
          this.beginRecover(m, a, 1);
          return;
        }
        m.floorRef = fy;
        if (m.pos.y < fy + 0.15) m.pos.y = fy + 0.15;
        m.vel.x = (m.pos.x - sx) / dt; m.vel.y = (m.pos.y - sy) / dt; m.vel.z = (m.pos.z - sz) / dt;
        m.moveSpeed = hypot(m.vel.x, m.vel.z);
        m.yaw = yawOf(m.hx, m.hz);
        if (!m.hitDone && this.sweptHit(sx, sy + m.h * 0.5, sz, m.pos.x, m.pos.y + m.h * 0.5, m.pos.z, m.r + 0.3)) {
          m.hitDone = true; this.hurt(m, a, sx, sy, sz);
        }
        return;
      }
      case 'beam': {
        // the beam sweeps slowly toward the player: stepping out of it works, standing still does not
        const mx = m.pos.x, my = m.pos.y + m.h * 0.7, mz = m.pos.z;
        const cur = yawOf(m.dx, m.dz);
        const want = yawOf(this.px - mx, this.pz - mz);
        const ny = approachAngle(cur, want, 0.45 * dt);
        const hd = hypot(this.px - mx, this.pz - mz) || 1;
        const pitch = Math.atan2(this.py + this.ph * 0.6 - my, hd);
        const cp = Math.cos(pitch);
        m.dx = Math.sin(ny) * cp; m.dy = Math.sin(pitch); m.dz = Math.cos(ny) * cp;
        m.yaw = ny; m.faceYaw = ny;
        const L = a.range[1];
        const t = m.attackTarget;
        t.x = mx + m.dx * hd; t.y = my + m.dy * hd; t.z = mz + m.dz * hd;
        const te = m.tele;
        if (te) {
          te.pos.x = mx; te.pos.y = my; te.pos.z = mz;
          te.dir.x = m.dx; te.dir.y = m.dy; te.dir.z = m.dz; te.length = L;
        }
        if (!m.hitDone && this.alive) {
          const rr = (a.radius ?? 0.6) + this.pr;
          const d2 = segSegDist2(mx, my, mz, mx + m.dx * L, my + m.dy * L, mz + m.dz * L,
            this.px, this.py + this.pr, this.pz, this.px, this.py + this.ph - this.pr, this.pz);
          if (d2 <= rr * rr && this.world.los(mx, my, mz, this.px, this.py + this.ph * 0.6, this.pz)) {
            m.hitDone = true; this.hurt(m, a, mx, my, mz);
          }
        }
        return;
      }
      case 'burst': {
        const n = Math.max(1, a.count ?? 3);
        const interval = m.stateDur / n;
        const spread = ((a.spread ?? 0) * Math.PI) / 180;
        m.shotT -= dt;
        while (m.shotsLeft > 0 && m.shotT <= 0) {
          const u = n > 1 ? m.shotI / (n - 1) - 0.5 : 0;
          this.fire(m, a, u * spread * m.sweepSign);
          m.shotsLeft--; m.shotI++; m.shotT += interval;
        }
        return;
      }
      default: return;
    }
  }

  private beginRecover(m: Mob, a: AttackDef, mult: number): void {
    // burst leftovers fire on the way out so the count stays honest
    if (a.kind === 'burst') while (m.shotsLeft > 0) { this.fire(m, a, 0); m.shotsLeft--; }
    let dur = a.recover * this.windMult(m) * mult;
    if (a.kind === 'charge') dur = Math.max(dur, 1.2 * mult);
    this.setState(m, 'recover', dur);
    if (a.kind === 'charge' && mult === 1) { m.vel.x = m.hx * m.actSpeed * 0.45; m.vel.z = m.hz * m.actSpeed * 0.45; }
    else if (a.kind === 'dive') { m.vel.x = m.hx * m.actSpeed * 0.5; m.vel.z = m.hz * m.actSpeed * 0.5; m.vel.y = 0; }
    if (m.tele && a.kind === 'beam') { m.tele.attached = false; m.tele.dur = m.tele.t; m.tele = null; }
  }

  private finishAttack(m: Mob): void {
    const a = m.attack;
    if (a && m.atkIdx >= 0) m.cd[m.atkIdx] = a.cooldown * (m.boss ? 1 / this.speedMult(m) : 1);
    m.attack = undefined; m.atkIdx = -1; m.locked = false; this.dropCone(m);
    this.release(m);
    m.gapT = m.boss ? (0.9 + this.rng() * 0.8) / this.speedMult(m) : 0.3 + this.rng() * 0.8;
    if (m.beh === 'skirmisher') { m.mode = M_BACKOFF; m.modeT = 1.4 + this.rng() * 1.1; }
    else if ((m.beh === 'gunner' || m.beh === 'caster') && a && (a.kind === 'shot' || a.kind === 'burst')) {
      // a gunner moves after each shot, so the hunter must find it again (tells.ts relocate)
      m.mode = M_STRAFE; m.modeT = TELLS.relocate; m.strafeSign = this.rng() < 0.5 ? -1 : 1;
    }
    if (m.flies) m.grounded = false;
    if (m.stag >= m.stagMax && !m.boss && !m.elite && this.time >= m.immuneT) { const [lo, hi] = SIM.staggerDur; this.enterStagger(m, lo + this.rng() * (hi - lo), STAGGER.immune, STAGGER.knock); }
    else this.toCombat(m);
  }

  /** interrupt whatever attack is in progress (stagger, death, leash) */
  private cancelAttack(m: Mob): void {
    const a = m.attack;
    if (a && m.atkIdx >= 0 && (m.state === 'windup' || m.state === 'attack')) m.cd[m.atkIdx] = Math.max(m.cd[m.atkIdx], a.cooldown * 0.5);
    if (m.tele) { m.tele.attached = false; this.removeTele(m.tele); m.tele = null; }
    m.attack = undefined; m.atkIdx = -1; m.intent = -1; m.locked = false; this.dropCone(m, true);
    this.release(m);
  }

  /** The swing is over: its cone fades (or, cut short, goes at once). */
  private dropCone(m: Mob, now = false): void {
    const c = m.cone; m.cone = null;
    if (!c) return;
    if (now) { const i = this.cones.indexOf(c); if (i >= 0) this.cones.splice(i, 1); }
    else c.dur = Math.min(c.dur, c.t);
  }

  /**
   * A stagger (tuning.ts STAGGER): the attack under way is cut and its tell goes, the body is knocked
   * along the shot and held for `dur`, and it cannot be staggered again until `immune` seconds after.
   */
  private enterStagger(m: Mob, dur: number, immune: number, knock: number): void {
    const cut = (m.state === 'windup' || m.state === 'attack') && m.attack ? m.attack.id : undefined;
    this.cancelAttack(m);
    m.stag = 0;
    this.setState(m, 'stagger', dur);
    m.staggerT = m.staggerDur = dur; m.immuneT = this.time + dur + immune; m.poseT = this.time;
    m.flinch = 1;
    if (m.flies) m.grounded = false;
    m.vel.x = m.staggerDir.x * knock; m.vel.z = m.staggerDir.z * knock;
    const ev: GameEvents['enemyStagger'] = { enemyId: m.id, def: m.def.id, pos: v3(m.pos.x, m.pos.y, m.pos.z), dir: v3(m.staggerDir.x, 0, m.staggerDir.z), dur };
    if (cut) ev.cut = cut;
    if (m.boss) ev.boss = m.boss.id;
    this.bus.emit('enemyStagger', ev);
  }

  /** A legend or a boss loses health quickly enough to stagger (STAGGER.bossShare): true when it does. */
  private bigStagger(m: Mob, amount: number): boolean {
    m.burst += amount;
    if (m.burst < (m.boss ? STAGGER.bossShare : STAGGER.legendShare) * m.maxHp) return false;
    if (this.time < m.immuneT || m.state === 'return' || m.state === 'alert' || m.state === 'stagger') return false;
    m.burst = 0;
    const dur = m.boss ? STAGGER.boss : STAGGER.legend;
    this.enterStagger(m, dur, STAGGER.bossImmune, STAGGER.knockBig);
    return true;
  }

  /** A hit lands: a short flinch (the stagger pose), longer and harder on the weak point, knocked along the shot. Never cuts a wind-up or a strike. */
  private flinch(m: Mob, part: 'body' | 'weak'): void {
    if (m.state === 'recover') this.finishAttack(m);
    if (m.state === 'stagger') return;
    m.poseT = this.time;
    this.setState(m, 'stagger', part === 'weak' ? FLINCH.weak : FLINCH.body);
    const k = part === 'weak' ? FLINCH.knockWeak : FLINCH.knockBody;
    m.vel.x = m.staggerDir.x * k; m.vel.z = m.staggerDir.z * k;
  }

  /** A body on its way down keeps its momentum, slides to rest and settles on the ground (its normal) under it. */
  private fall(m: Mob, dt: number): void {
    const k = Math.exp(-FLINCH.deathDrag * dt);
    m.vel.x *= k; m.vel.z *= k;
    if (m.flies) {
      m.vy = Math.min(m.vy + 9.81 * dt, 25);
      const fy = this.world.floorY(m.pos.x, m.pos.y, m.pos.z) ?? m.floorRef;
      m.pos.x += m.vel.x * dt; m.pos.z += m.vel.z * dt;
      m.pos.y = Math.max(fy, m.pos.y - m.vy * dt); m.grounded = m.pos.y <= fy + 1e-3;
      return;
    }
    if (m.vel.x * m.vel.x + m.vel.z * m.vel.z > 0.0025) this.moveStep(m, m.vel.x * dt, m.vel.z * dt);
    this.settle(m, dt);
  }

  /** A legend's one trick (ai/bosses.ts): call its kin, or a frenzy. */
  private legendTrick(m: Mob, t: LegendTrick): void {
    if (t.kind === 'howl' && t.enemy) this.summonAdds(m, t.enemy, t.count ?? 2);
    else if (t.kind === 'frenzy') { m.frenzy = true; m.enraged = true; m.phase = 1; }
    this.bus.emit('legendTrick', { enemyId: m.id, kind: t.kind, say: t.say });
  }

  private applyPhase(m: Mob): void {
    const p = m.pendingPhase;
    m.pendingPhase = -1;
    if (p <= m.phase || !m.boss) return;
    this.cancelAttack(m);
    m.phase = p; m.cycle = 0;
    const ph = m.phases[p];
    this.bus.emit('bossPhase', ph.say ? { boss: m.boss.id, phase: p, say: ph.say } : { boss: m.boss.id, phase: p });
    this.setState(m, 'alert', 1.4);
    m.gapT = 0.5;
    if (ph.summon) this.summonAdds(m, ph.summon.enemy, ph.summon.count);
  }

  private summonFor(m: Mob): void {
    if (!m.boss) return;
    let spec = m.phases[m.phase]?.summon;
    if (!spec) for (const p of m.phases) if (p.summon) { spec = p.summon; break; }
    if (spec) this.summonAdds(m, spec.enemy, spec.count);
  }

  private summonAdds(m: Mob, enemy: string, count: number): void {
    const def = this.defs[enemy];
    if (!def) { this.warnOnce('missing summon def ' + enemy); return; }
    const level = Math.max(def.levels[0], m.level - 1);
    if (m.boss) {
      // a boss's adds come as a wave the hunter sees coming, at one spot of the arena (SIM.waveIn)
      const room = Math.min(count, (m.boss.addBudget ?? Infinity) - m.addsTotal - m.waves.reduce((n, w) => n + w.left, 0));
      if (room <= 0) return;
      if (!this.waveEntry(m) && !this.besideBoss(m)) return;
      m.waves.push({ enemy, left: room, t: SIM.waveIn, x: this.sp.x, y: this.sp.y, z: this.sp.z });
      this.bus.emit('bossWave', { boss: m.boss.id, enemy, count: room, pos: v3(this.sp.x, this.sp.y, this.sp.z), in: SIM.waveIn });
      return;
    }
    for (let i = 0; i < count && m.adds < SIM.maxBossAdds; i++) if (this.besideBoss(m)) this.makeAdd(m, enemy, level);
  }

  /** A spot of floor 5 to 9 m round a boss or a legend on its storey → this.sp (false: none found in five tries). */
  private besideBoss(m: Mob): boolean {
    for (let k = 0; k < 5; k++) {
      const a = this.rng() * TAU, d = 5 + this.rng() * 4;
      const x = m.pos.x + Math.sin(a) * d, z = m.pos.z + Math.cos(a) * d;
      const fy = this.world.floorY(x, m.floorRef + 1, z);
      if (fy === null || Math.abs(fy - m.floorRef) > 3) continue;
      this.sp.x = x; this.sp.y = fy; this.sp.z = z;
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------------------------
  // hit tests against the player

  private meleeReach(m: Mob, a: AttackDef): boolean {
    if (!this.alive) return false;
    if (m.gap > this.hiOf(m, a) + 0.3) return false;
    if (m.pdy < -1.2 || m.pdy > m.h + 0.3) return false;
    if (m.gap < 0.4) return true;
    if (m.cone) return inCone(this.px - m.cone.pos.x, this.pz - m.cone.pos.z, m.cone.dx, m.cone.dz, m.cone.reach + this.pr, m.cone.half);
    return Math.sin(m.yaw) * m.pdx + Math.cos(m.yaw) * m.pdz > 0.34;
  }

  private sweptHit(ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number): boolean {
    if (!this.alive) return false;
    const rr = r + this.pr;
    return segSegDist2(ax, ay, az, bx, by, bz, this.px, this.py + this.pr, this.pz, this.px, this.py + this.ph - this.pr, this.pz) <= rr * rr;
  }

  private areaHit(m: Mob, a: AttackDef, x: number, y: number, z: number, R: number, nova: boolean): void {
    if (!this.alive) return;
    const dx = this.px - x, dz = this.pz - z;
    const rr = R + this.pr;
    if (dx * dx + dz * dz > rr * rr) return;
    const dy = this.py - y;
    if (nova ? (dy < -2 || dy > (m.flies ? m.hover + 2 : 2.5)) : (dy < -1.5 || dy > 0.9)) return;
    this.hurt(m, a, x, y, z);
  }

  private hurt(m: Mob, a: AttackDef, fx: number, fy: number, fz: number): void {
    if (!this.alive) return;
    // a strike shown coming costs more when it lands (tells.ts missCost): the price of a missed dodge
    const amount = Math.round(enemyDamage(a, m.def, m.level, m.copts) * missCost(a, m.boss ? 'boss' : m.elite ? 'legend' : 'common'));
    this.from.x = fx; this.from.y = fy; this.from.z = fz;
    let dx = this.px - fx, dz = this.pz - fz;
    const l = hypot(dx, dz);
    if (l > 1e-4) { dx /= l; dz /= l; } else { dx = Math.sin(m.yaw); dz = Math.cos(m.yaw); }
    if (this.foeNow) { this.foeNow.hurt(amount, this.from, m.def.id); return; } // lane F hook: the blow lands on the foe
    if (this.calmNow) return;   // lane R4-B: nothing lands on a hunter who must not be attacked (EnemySim.calm)
    const k = KNOCK[a.kind];
    this.knock.x = dx * k[0]; this.knock.y = k[1]; this.knock.z = dz * k[0];
    this.onPlayerHit(amount, this.from, m.def.id, this.knock);
  }

  // ---------------------------------------------------------------------------------------------
  // projectiles

  private fire(m: Mob, a: AttackDef, yawOff: number): void {
    const s = this.shotFree.pop();
    if (!s) return;
    const mx = m.pos.x + Math.sin(m.yaw) * m.r * 0.8, my = m.pos.y + m.h * 0.7, mz = m.pos.z + Math.cos(m.yaw) * m.r * 0.8;
    const t = m.attackTarget;
    let dx = t.x - mx, dy = t.y - my, dz = t.z - mz;
    const l = hypot(dx, dy, dz) || 1;
    dx /= l; dy /= l; dz /= l;
    const jit = (this.rng() - 0.5) * 0.012;
    const c = Math.cos(yawOff + jit), sn = Math.sin(yawOff + jit);
    const rx = dx * c + dz * sn, rz = -dx * sn + dz * c;
    const sp = Math.min(defaultProjectileSpeed(a), SIM.maxShotSpeed);
    this.initShot(s, m, a, mx, my, mz, rx * sp, dy * sp, rz * sp, Math.min(a.radius ?? 0.2, 0.6), 0, (a.range[1] + 12) / sp, 0);
  }

  private lobTime(a: AttackDef, sx: number, sz: number, tx: number, tz: number): number {
    const sp = defaultProjectileSpeed(a);
    return clamp(hypot(tx - sx, tz - sz) / sp, 0.6, 2.0);
  }

  private launchLobs(m: Mob, a: AttackDef): void {
    const n = Math.max(1, a.count ?? 1);
    const R = this.areaRadius(a);
    const g = SIM.shotGravity;
    const mx = m.pos.x, my = m.pos.y + m.h * 0.8, mz = m.pos.z;
    for (let i = 0; i < n; i++) {
      let tx = m.attackTarget.x, ty = m.attackTarget.y, tz = m.attackTarget.z;
      if (i > 0) {
        const ang = this.rng() * TAU, d = R * 0.8 + this.rng() * (R + 2);
        tx += Math.sin(ang) * d; tz += Math.cos(ang) * d;
        ty = this.world.floorY(tx, ty + 1.5, tz) ?? ty;
      }
      const tf = this.lobTime(a, mx, mz, tx, tz);
      let te: TeleImpl | null = null;
      if (i === 0 && m.tele) { te = m.tele; m.tele = null; te.dur = te.t + tf; }
      else {
        te = this.addTele(m, 'ground');
        if (te) { te.pos.x = tx; te.pos.y = ty; te.pos.z = tz; te.radius = R; te.dur = tf; }
      }
      if (te) te.attached = true;
      const s = this.shotFree.pop();
      if (!s) { if (te) te.attached = false; continue; }
      const vx = (tx - mx) / tf, vz = (tz - mz) / tf, vy = (ty - my + 0.5 * g * tf * tf) / tf;
      this.initShot(s, m, a, mx, my, mz, vx, vy, vz, 0.3, g, tf + 0.6, R);
      s.tele = te;
    }
  }

  private initShot(s: ShotImpl, m: Mob, a: AttackDef, x: number, y: number, z: number, vx: number, vy: number, vz: number,
    radius: number, g: number, life: number, splash: number): void {
    s.id = this.shotIds++; s.kind = a.kind; s.owner = m.id; s.src = m; s.atk = a;
    s.pos.x = x; s.pos.y = y; s.pos.z = z; s.vel.x = vx; s.vel.y = vy; s.vel.z = vz;
    s.radius = radius; s.age = 0; s.alive = true; s.splash = splash; s.g = g; s.life = life; s.tele = null;
    this.shotList.push(s);
  }

  private updateShots(dt: number): void {
    const list = this.shotList;
    for (let i = list.length - 1; i >= 0; i--) {
      const s = list[i];
      if (!s.alive) {
        // shown dead for one update (impact frame), now recycle
        list[i] = list[list.length - 1]; list.length--;
        s.src = null; s.atk = null; s.tele = null;
        this.shotFree.push(s);
        continue;
      }
      const ox = s.pos.x, oy = s.pos.y, oz = s.pos.z;
      s.age += dt;
      s.vel.y -= s.g * dt;
      s.pos.x += s.vel.x * dt; s.pos.y += s.vel.y * dt; s.pos.z += s.vel.z * dt;
      const m = s.src!, a = s.atk!;
      // direct hit on the player
      if (this.alive) {
        const rr = s.radius + this.pr;
        const d2 = segSegDist2(ox, oy, oz, s.pos.x, s.pos.y, s.pos.z,
          this.px, this.py + this.pr, this.pz, this.px, this.py + this.ph - this.pr, this.pz);
        if (d2 <= rr * rr) { this.hurt(m, a, ox, oy, oz); this.endShot(s, false); continue; }
      }
      // ground
      const fy = this.world.floorY(s.pos.x, oy, s.pos.z);
      if (fy !== null && s.pos.y <= fy) { s.pos.y = fy; this.endShot(s, true); continue; }
      // walls
      if (!this.world.los(ox, oy, oz, s.pos.x, s.pos.y, s.pos.z)) { s.pos.x = ox; s.pos.y = oy; s.pos.z = oz; this.endShot(s, true); continue; }
      if (s.age >= s.life) this.endShot(s, s.splash > 0);
    }
  }

  private endShot(s: ShotImpl, impact: boolean): void {
    s.alive = false;
    if (impact && s.splash > 0 && s.src && s.atk) {
      const dx = this.px - s.pos.x, dz = this.pz - s.pos.z, dy = this.py - s.pos.y;
      const rr = s.splash + this.pr;
      if (this.alive && dx * dx + dz * dz <= rr * rr && dy > -1.5 && dy < 1.2) this.hurt(s.src, s.atk, s.pos.x, s.pos.y, s.pos.z);
    }
    if (s.tele) { s.tele.attached = false; this.removeTele(s.tele); s.tele = null; }
  }

  // ---------------------------------------------------------------------------------------------
  // telegraphs

  private addTele(m: Mob, shape: 'ground' | 'line'): TeleImpl | null {
    const te = this.teleFree.pop();
    if (!te) return null;
    te.id = this.teleIds++; te.owner = m.id; te.shape = shape; te.t = 0; te.dur = 1; te.attached = false;
    te.radius = 1; te.length = 0; te.dir.x = 0; te.dir.y = 0; te.dir.z = 1;
    te.pos.x = m.pos.x; te.pos.y = m.pos.y; te.pos.z = m.pos.z;
    this.teleList.push(te);
    return te;
  }

  private removeTele(te: TeleImpl): void {
    const i = this.teleList.indexOf(te);
    if (i < 0) return;
    const list = this.teleList;
    list[i] = list[list.length - 1]; list.length--;
    te.attached = false;
    this.teleFree.push(te);
  }

  private updateTeles(dt: number): void {
    const list = this.teleList;
    for (let i = list.length - 1; i >= 0; i--) {
      const te = list[i];
      te.t += dt;
      if (!te.attached && te.t > te.dur + 0.15) {
        list[i] = list[list.length - 1]; list.length--;
        this.teleFree.push(te);
      }
    }
  }

  // ---------------------------------------------------------------------------------------------
  // death / removal

  // The freed stag uses the non-targetable retirement state. He bows, then walks
  // toward the open centre of the bowl, stopping short of another piece of cover.
  private walkFree(m: Mob, dt: number): void {
    if (m.stateTime < 3.7) return;
    // If freed at his home mark, head for the open north lip instead.
    const dx = m.home.x - m.pos.x, dz = m.home.z - 6 - m.pos.z;
    const d = Math.hypot(dx,dz);
    const turn = Math.atan2(dx,dz) - m.yaw;
    const arc = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (d > 0.8) m.yaw += clamp(arc, -dt*1.6, dt*1.6);
    if (Math.abs(arc) > 0.44 || d < 0.8) return;
    const step = Math.min(1, m.stateTime-3.7) * dt * 1.87;
    const x = m.pos.x+step*dx/d, z = m.pos.z+step*dz/d;
    const y = this.world.floorY(x,m.pos.y+0.3,z);
    if (y === null || Math.abs(y-m.pos.y)>0.3 ||
        this.world.clear && !this.world.clear(x,y,z,0.7,0.2,2)) return;
    m.pos.x=x; m.pos.z=z; m.pos.y=y;
    m.moveSpeed = step / Math.max(dt,0.00001);
  }

  private kill(m: Mob, by?: string): void { // lane F hook: by
    this.cancelAttack(m);
    m.hp = 0; m.aggro = false; m.alertT = -1;
    this.setState(m, 'dying', m.boss?.id === 'bs_king' ? 12 : SIM.dyingDur);
    // the body keeps its own momentum plus a shove along the shot (a big body less), then falls() to rest
    const kn = (m.hitK > 0 && this.lastPart === 'weak' ? FLINCH.deathKnockWeak : FLINCH.deathKnock) / Math.max(1, m.r / 0.5);
    m.vel.x = m.vel.x * 0.8 + m.lastHitDir.x * kn; m.vel.z = m.vel.z * 0.8 + m.lastHitDir.z * kn; m.vel.y = 0; m.vy = 0; m.moveSpeed = 0;
    const ev: GameEvents['enemyKilled'] = { enemyId: m.id, def: m.def.id, level: m.level, rare: m.rare, pos: v3(m.pos.x, m.pos.y, m.pos.z), zone: m.def.zone };
    if (m.elite) ev.elite = m.elite.id;
    if (m.boss) ev.boss = m.boss.id;
    if (m.camp !== undefined) ev.camp = m.camp;
    if (by) ev.by = by; // lane F hook
    if (m.seat) { m.seat.openingRare = false; m.seat.killed = true; m.seat.respawnAt = this.time + (m.group ? m.group.respawn : 60); }
    this.bus.emit('enemyKilled', ev);
    if (m.boss) {
      // A wounded boss can die to the first shot after the hunter returns.
      // Quest credit follows the same kill attribution as ordinary prey.
      if (m.bossActive || !by) this.bus.emit('bossEnd', { boss: m.boss.id, win: !by });
      m.bossActive = false;
      this.dismissAdds(m);
    }
  }

  /** silent dissolve (boss adds when the fight ends): no kill event, no loot */
  private fade(m: Mob): void {
    this.cancelAttack(m);
    m.aggro = false; m.alertT = -1;
    this.setState(m, 'dying', SIM.dyingDur);
    m.vel.x = m.vel.y = m.vel.z = 0; m.moveSpeed = 0;
  }

  private removeAt(i: number): void {
    const list = this.mobs;
    const m = list[i];
    list[i] = list[list.length - 1]; list.length--;
    this.cancelAttack(m);
    m.state = 'dead';
    if (m.seat && m.seat.enemy === m) m.seat.enemy = null;
    if (m.master) { m.master.adds = Math.max(0, m.master.adds - 1); m.master = null; }
  }

  // =============================================================================================
  // locomotion

  private setState(m: Mob, s: EnemyState, dur: number): void { if ((s === 'stagger' || s === 'dying') && m.state !== 'stagger' && m.state !== 'dying') m.knockY = m.floorRef; m.state = s; m.stateTime = 0; m.stateDur = dur; }
  private moveState(m: Mob, s: EnemyState): void { if (m.state !== s) this.setState(m, s, 0); }
  private toCombat(m: Mob): void { this.setState(m, 'chase', 0); }
  private facePlayer(m: Mob): void { m.faceYaw = yawOf(m.pdx, m.pdz); m.hasFace = true; }

  private goDir(m: Mob, dx: number, dz: number, speed: number): void {
    const l = hypot(dx, dz);
    if (l < 1e-6 || speed <= 0) { m.desSpeed = 0; return; }
    m.desX = dx / l; m.desZ = dz / l; m.desSpeed = m.frenzy ? speed * LEGEND.frenzySpeed : speed;
    m.tgtX = m.pos.x + m.desX * 30; m.tgtZ = m.pos.z + m.desZ * 30;
  }

  /** steer toward a point, slowing inside `arrive`; returns the distance */
  private goTo(m: Mob, x: number, z: number, speed: number, arrive: number): number {
    const dx = x - m.pos.x, dz = z - m.pos.z;
    const d = hypot(dx, dz);
    m.tgtX = x; m.tgtZ = z;
    if (d < 1e-3) { m.desSpeed = 0; return d; }
    m.desX = dx / d; m.desZ = dz / d;
    m.desSpeed = speed * Math.min(1, d / Math.max(arrive, 1e-3));
    return d;
  }

  private approach(m: Mob, speed: number): void {
    let dx = m.pdx, dz = m.pdz;
    if (m.beh === 'swarm' && m.gap > 2.5) {
      // zig-zag approach
      const a = Math.sin(this.time * 4.5 + m.seed) * 0.75;
      const c = Math.cos(a), s = Math.sin(a);
      const rx = dx * c + dz * s, rz = -dx * s + dz * c;
      dx = rx; dz = rz;
    }
    this.goDir(m, dx, dz, speed);
    m.tgtX = this.px; m.tgtZ = this.pz;
  }

  private away(m: Mob, speed: number): void {
    // back off with a slight sideways bias so it does not back straight into a wall
    const s = m.strafeSign * 0.35;
    this.goDir(m, -m.pdx - m.pdz * s, -m.pdz + m.pdx * s, speed);
  }

  private orbit(m: Mob, R: number, speed: number, dt: number): void {
    const ax = m.pos.x - this.px, az = m.pos.z - this.pz;
    const a = Math.atan2(ax, az) + m.orbitSign * 0.55;
    this.goTo(m, this.px + Math.sin(a) * R, this.pz + Math.cos(a) * R, speed, 0.6);
    m.orbitT -= dt;
    if (m.orbitT <= 0) {
      m.orbitT = 3 + this.rng() * 4;
      if (this.rng() < 0.35) m.orbitSign = -m.orbitSign;
    }
  }

  /** separation steering between nearby enemies (only the ones ticking this frame) */
  private separate(): void {
    const mobs = this.mobs, n = mobs.length;
    for (let i = 0; i < n; i++) { mobs[i].sepX = 0; mobs[i].sepZ = 0; }
    for (let i = 0; i < n; i++) {
      const a = mobs[i];
      if (a.step <= 0 || a.state === 'dying') continue;
      for (let j = i + 1; j < n; j++) {
        const b = mobs[j];
        if (b.state === 'dying') continue;
        const dy = b.pos.y - a.pos.y;
        if (dy > 2.5 || dy < -2.5) continue;
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
        // long bodies keep their length apart along the line between them (a wolf behind a wolf is a
        // muzzle in a tail, so a pack rings the hunter instead of queueing on one side)
        const dl = hypot(dx, dz) || 1, ex = dx / dl, ez = dz / dl;
        const la = Math.abs(ex * Math.sin(a.yaw) + ez * Math.cos(a.yaw)) * (a.front + a.back) * 0.5 + a.half;
        const lb = Math.abs(ex * Math.sin(b.yaw) + ez * Math.cos(b.yaw)) * (b.front + b.back) * 0.5 + b.half;
        const minD = Math.max(a.r + b.r + 0.6, la + lb + 0.3);
        const d2 = dx * dx + dz * dz;
        if (d2 >= minD * minD) continue;
        let d = Math.sqrt(d2), nx: number, nz: number;
        if (d < 1e-3) { const r = (a.id * 2.399) % TAU; nx = Math.sin(r); nz = Math.cos(r); d = 0; }
        else { nx = dx / d; nz = dz / d; }
        const push = ((minD - d) / minD) * 3.5;
        a.sepX -= nx * push; a.sepZ -= nz * push;
        b.sepX += nx * push; b.sepZ += nz * push;
      }
    }
  }

  private locomote(m: Mob, dt: number): void {
    if (m.forced) { m.forced = false; return; }
    const mo = m.motion;
    const fixed = m.beh === 'turret';
    const turn = fixed ? SIM.turretTurn : mo.turn;
    const ox = m.pos.x, oz = m.pos.z;

    if (m.state === 'stagger') {
      const k = Math.exp(-6 * dt);
      m.vel.x *= k; m.vel.z *= k;
      if (!fixed) this.moveStep(m, m.vel.x * dt, m.vel.z * dt);
      m.moveSpeed = hypot(m.vel.x, m.vel.z);
      if (this.alive) this.keepClear(m, this.px, this.py, this.pz);
      this.hoverY(m, dt);
      return;
    }

    let dirX = m.desX, dirZ = m.desZ;
    const want = m.desSpeed;
    if (want > 0.01 && m.detourT > 0) {
      m.detourT -= dt;
      if (m.detourT <= 0) m.detourSide = -m.detourSide; // gave up: try the other way round next time
      else this.followWall(m, yawOf(dirX, dirZ), want, dt);
      if (m.detourT > 0) { dirX = Math.sin(m.detourYaw); dirZ = Math.cos(m.detourYaw); }
    }
    let tvx = want > 0.01 ? dirX * want : 0, tvz = want > 0.01 ? dirZ * want : 0;
    tvx += m.sepX; tvz += m.sepZ;
    const ts = hypot(tvx, tvz);

    if (!mo.strafes && want > 0.3 && !fixed) {
      // beasts move where they face: turn toward the heading, slow down in tight turns
      const wy = yawOf(tvx, tvz);
      this.turnTo(m, approachAngle(m.yaw, wy, turn * dt));
      const f = clamp(Math.cos(wrapAngle(wy - m.yaw)), 0.15, 1);
      tvx = Math.sin(m.yaw) * ts * f; tvz = Math.cos(m.yaw) * ts * f;
    } else if (m.hasFace) {
      this.turnTo(m, approachAngle(m.yaw, m.faceYaw, turn * dt));
    } else if (want > 0.3) {
      this.turnTo(m, approachAngle(m.yaw, yawOf(tvx, tvz), turn * dt));
    }

    if (fixed) { m.vel.x = m.vel.z = 0; m.moveSpeed = 0; return; }

    // acceleration limit
    const acc = mo.accel * (ts < hypot(m.vel.x, m.vel.z) ? 1.5 : 1) * dt;
    let dvx = tvx - m.vel.x, dvz = tvz - m.vel.z;
    const dl = hypot(dvx, dvz);
    if (dl > acc) { dvx *= acc / dl; dvz *= acc / dl; }
    m.vel.x += dvx; m.vel.z += dvz;

    const moved = m.vel.x * m.vel.x + m.vel.z * m.vel.z > 1e-6 ? this.moveStep(m, m.vel.x * dt, m.vel.z * dt) : 1;
    // the velocity is what the creature walked: being held off the hunter below is not momentum
    // (a body put back at arm's length after a lunge would otherwise slide off at 40 m/s)
    const ax = m.pos.x - ox, az = m.pos.z - oz;
    m.vel.x = ax / dt; m.vel.z = az / dt;
    m.moveSpeed = hypot(m.vel.x, m.vel.z);
    // keep out of the hunter's eye: held at arm's length, body and all (keepClear); a body pressed
    // against the hold does not run on the spot
    if (this.alive && this.keepClear(m, this.px, this.py, this.pz)) m.moveSpeed = Math.min(m.moveSpeed, hypot(m.pos.x - ox, m.pos.z - oz) / dt);

    // stuck detection → detour
    // stuck = blocked steps, or no headway although already facing the right way (beasts turning are not stuck)
    if (want > 0.5 && m.detourT <= 0) {
      const prog = ax * dirX + az * dirZ;
      const facing = mo.strafes || Math.abs(wrapAngle(yawOf(dirX, dirZ) - m.yaw)) < 0.6;
      if (moved < 0.5 || (facing && prog < want * dt * 0.3)) m.stuckT += dt; else m.stuckT = Math.max(0, m.stuckT - dt);
      if (m.stuckT > SIM.stuckTime) this.startDetour(m, m.desX, m.desZ);
    } else m.stuckT = Math.max(0, m.stuckT - dt);

    this.hoverY(m, dt);
  }

  private hoverY(m: Mob, dt: number): void {
    if (!m.flies) return;
    if (m.state === 'attack' && m.attack && m.attack.kind === 'dive') return;
    const bob = Math.sin(this.time * 1.7 + m.seed) * 0.35;
    const clipped = m.boss?.id==='bs_stormcrest' && this.time-(this.counters.get(m)?.struck ?? -99)<2.9;
    const ty = m.floorRef + (clipped ? 1.2 : m.hover) + bob;
    const dy = ty - m.pos.y;
    const maxV = 4 * dt;
    m.pos.y += dy > maxV ? maxV : dy < -maxV ? -maxV : dy;
    m.grounded = false;
  }

  /** stuck: pick a side and follow the obstacle (wall on the other hand) until the way to the goal opens */
  private startDetour(m: Mob, dx: number, dz: number): void {
    const base = yawOf(dx, dz);
    let side = 0;
    for (let k = 0; k < 2 && !side; k++) {
      const s = k === 0 ? m.detourSide : -m.detourSide;
      if (this.probe(m, base + s * Math.PI * 0.5, 2)) side = s;
    }
    if (side) { m.detourSide = side; m.detourYaw = base + side * Math.PI * 0.5; }
    else { m.detourYaw = base + Math.PI; }
    m.detourD0 = hypot(m.tgtX - m.pos.x, m.tgtZ - m.pos.z);
    // give up after roughly `detourDist` metres of wall following
    m.detourDur = clamp(SIM.detourDist / Math.max(m.desSpeed, 1), SIM.detourTime + 2, SIM.detourMax);
    m.detourT = m.detourDur;
    m.stuckT = 0; m.losT = 0;
  }

  /** wall following while detouring; returns the heading to use */
  private followWall(m: Mob, goalYaw: number, speed: number, dt: number): void {
    if (m.detourDur - m.detourT > SIM.detourTime) {
      const dGoal = hypot(m.tgtX - m.pos.x, m.tgtZ - m.pos.z);
      let exit = dGoal < m.detourD0 - 1 && this.probe(m, goalYaw, 1.5);
      m.losT -= dt;
      if (!exit && m.losT <= 0) {
        // a clear straight line to the goal ends the detour too (throttled raycast)
        m.losT = 0.25;
        const y = m.pos.y + m.h * 0.5;
        exit = this.probe(m, goalYaw, 1.5) && this.world.los(m.pos.x, y, m.pos.z, m.tgtX, y, m.tgtZ);
      }
      if (exit) { m.detourT = 0; return; }
    }
    // hug: lean toward the wall side (curving about as wide as the hugging distance, so convex
    // corners are wrapped instead of circled), then sweep away from it until a step is free
    const s = m.detourSide;
    const y0 = m.detourYaw - s * Math.min(1, (speed / (2.4 + m.r)) * dt);
    for (let k = 0; k < 18; k++) {
      const y = y0 + s * k * 0.35;
      if (this.probe(m, y, 1.2)) { m.detourYaw = wrapAngle(y); return; }
    }
  }

  private probe(m: Mob, yaw: number, d: number): boolean {
    return this.canStand(m, m.pos.x + Math.sin(yaw) * d, m.pos.z + Math.cos(yaw) * d);
  }

  /** try to move by (mx,mz), sliding left/right when blocked; returns the fraction of the move achieved */
  private moveStep(m: Mob, mx: number, mz: number): number {
    const l2 = mx * mx + mz * mz;
    if (l2 < 1e-12) return 1;
    if (this.canStand(m, m.pos.x + mx, m.pos.z + mz)) { this.commit(m, m.pos.x + mx, m.pos.z + mz); return 1; }
    // slide: try rotated moves, starting on the side that worked last time
    for (let k = 0; k < 4; k++) {
      const ang = (k < 2 ? 0.7 : 1.5708) * (k % 2 === 0 ? m.slideSide : -m.slideSide);
      const f = k < 2 ? 0.76 : 0.6;
      const c = Math.cos(ang), s = Math.sin(ang);
      const rx = (mx * c + mz * s) * f, rz = (-mx * s + mz * c) * f;
      if (this.canStand(m, m.pos.x + rx, m.pos.z + rz)) {
        if (k % 2 === 1) m.slideSide = -m.slideSide;
        this.commit(m, m.pos.x + rx, m.pos.z + rz);
        return Math.max(0, c) * f;
      }
    }
    return 0;
  }

  /**
   * Arm's length (tuning.ts eyeClear, armsLength). The hunter's eye stands on their axis; no part of
   * a grounded body's drawn shape may come nearer it than m.clear. The body is taken as a flat
   * capsule along its facing, from its tail to the tip of its strike pose, half its width round. A
   * body inside is put back out along the line from the hunter's axis to the nearest point of that
   * capsule (straight back when it faces the hunter, out sideways when it stands side-on), sliding
   * if the way is blocked. True when it moved.
   */
  private keepClear(m: Mob, px: number, py: number, pz: number): boolean {
    if (m.flies || m.state === 'dying' || m.beh === 'turret') return false;
    const dy = py - m.pos.y;
    if (dy <= -m.h || dy >= Math.max(m.h, 1.2)) return false;
    const ux = Math.sin(m.yaw), uz = Math.cos(m.yaw);
    const a0 = -Math.max(0, m.back - m.half), a1 = Math.max(a0, m.front - m.half);
    const rx = px - m.pos.x, rz = pz - m.pos.z;
    const t = clamp(rx * ux + rz * uz, a0, a1);
    let nx = m.pos.x + ux * t - px, nz = m.pos.z + uz * t - pz;   // from the axis to the body
    const d = hypot(nx, nz), need = m.clear + m.half;
    if (d >= need) return false;
    if (d > 1e-4) { nx /= d; nz /= d; } else {
      const c = hypot(rx, rz);
      if (c > 1e-4) { nx = -rx / c; nz = -rz / c; } else { nx = -ux; nz = -uz; }
    }
    const k = need - d;
    if (this.canStand(m, m.pos.x + nx * k, m.pos.z + nz * k)) { this.commit(m, m.pos.x + nx * k, m.pos.z + nz * k); return true; }
    const moved = this.moveStep(m, nx * k, nz * k) > 0;
    // lane U: what the body could not give (a wall, a rail, a deck's edge behind it) the hunter gives:
    // the rest of the gap, along the same line, is what EnemySim.hold hands back to put the hunter off
    const rest = need - this.bodyGap(m, px, pz) - m.half;
    if (rest > 1e-3) { this.heldX -= nx * rest; this.heldZ -= nz * rest; }
    return moved;
  }

  /**
   * Holds every grounded body at arm's length from a hunter standing at (x, y, z) (feet): the game
   * calls it after each update, so a hunter who walks or is knocked into a body, or a frame the
   * world waits through (hit-stop), never leaves the eye inside one. A body that cannot give ground
   * (backed to a wall, a rail, the edge of its deck) holds the hunter off instead: out gets the
   * metres to put the hunter back by (lane U), for the controller's next move (Controller.push).
   */
  hold(x: number, y: number, z: number, out?: { x: number; z: number }): void {
    this.heldX = 0; this.heldZ = 0;
    for (let i = 0; i < this.mobs.length; i++) {
      const m = this.mobs[i];
      if (Math.abs(m.pos.x - x) > 12 || Math.abs(m.pos.z - z) > 12) continue;
      this.keepClear(m, x, y, z);
    }
    if (out) { out.x = this.heldX; out.z = this.heldZ; }
    this.heldX = 0; this.heldZ = 0;
  }
  /** lane U: metres the hunter must be put back by bodies that could not give ground (EnemySim.hold out) */
  private heldX = 0; private heldZ = 0;

  /** Nearest the drawn body comes to the hunter's axis at (x, z), metres (for tests and bots). */
  bodyGap(e: Enemy, x: number, z: number): number {
    const m = e as Mob, ux = Math.sin(m.yaw), uz = Math.cos(m.yaw);
    const a0 = -Math.max(0, m.back - m.half), a1 = Math.max(a0, m.front - m.half);
    const t = clamp((x - m.pos.x) * ux + (z - m.pos.z) * uz, a0, a1);
    return hypot(m.pos.x + ux * t - x, m.pos.z + uz * t - z) - m.half;
  }

  /** The hunter walked into an enemy: it steps aside to (x, z) if there is ground for it there, else it holds. */
  shove(e: Enemy, x: number, z: number): void {
    const m = e as Mob;
    if (m.state === 'dying' || m.flies) return;
    if (this.canStand(m, x, z)) this.commit(m, x, z);
  }

  /** floor-ray test (flyers, and walkers in a world without body queries); result floor in this.standY */
  private canStandRay(m: Mob, x: number, z: number): boolean {
    const hint = m.flies ? m.pos.y - 0.3 : m.pos.y;
    const fy = this.world.floorY(x, hint, z);
    if (fy === null) return false;
    if (m.flies) {
      // wings stay out of trunks and rock, and do not hop up onto boughs
      if (Math.abs(fy - m.floorRef) > 5) return false;
      // ...nor ratchet up a ramp or a stack of roots, storey by storey, out of the fight they belong to
      if (Math.abs(fy - m.home.y) > 8) return false;
      const ddx = x - m.pos.x, ddz = z - m.pos.z, dl = hypot(ddx, ddz) || 1, pad = (m.r + 0.6) / dl;
      if (!this.world.los(m.pos.x, m.pos.y + 0.3, m.pos.z, x + ddx * pad, m.pos.y + 0.3, z + ddz * pad)) return false;
    }
    // leading edge of the body must have floor too, so big creatures do not half-overlap walls
    const dx = x - m.pos.x, dz = z - m.pos.z;
    const l = hypot(dx, dz);
    if (l > 1e-4 && m.r > 0.25) {
      const e = Math.min(m.r, 1.5) * 0.9 / l;
      const ey = this.world.floorY(x + dx * e, hint, z + dz * e);
      if (ey === null || (!m.flies && Math.abs(ey - m.pos.y) > SIM.maxStep + 0.3)) return false;
    }
    if (!m.flies) {
      if (Math.abs(fy - m.pos.y) > SIM.maxStep) return false;
      // a boss keeps to its arena: it never takes the stair down out of it or steps past its rim (unless that brings it back)
      if (m.boss) {
        const hd = hypot(x - m.home.x, z - m.home.z);
        if (Math.abs(fy - m.home.y) > 2.5 && Math.abs(fy - m.home.y) >= Math.abs(m.pos.y - m.home.y)) return false;
        if (hd > m.boss.arenaRadius && hd >= hypot(m.pos.x - m.home.x, m.pos.z - m.home.z)) return false;
      }
      const wy = this.world.waterY(x, z);
      if (wy - fy > SIM.deepWater) {
        // only allowed when already in deep water and not getting deeper
        const cw = this.world.waterY(m.pos.x, m.pos.z);
        if (!(cw - m.floorRef > SIM.deepWater && fy >= m.floorRef - 0.05)) return false;
      }
    }
    this.standY = fy;
    return true;
  }

  /** can m step from where it stands to (x, z)? result floor in this.standY (and its normal, walkable) */
  private canStand(m: Mob, x: number, z: number): boolean {
    const ok = !m.flies && this.world.ground ? this.canWalk(m, x, z) : this.canStandRay(m, x, z);
    if (!ok) return false;
    // safe ground is a wall to camp enemies (one already inside may only step out)
    if (this.bound(m)) {
      const zs = this.zones();
      const sz = safeAt(zs, x, this.standY, z, m.r);
      if (sz && hypot(x - sz.x, z - sz.z) <= hypot(m.pos.x - sz.x, m.pos.z - sz.z) + 1e-3) return false;
    }
    return true;
  }

  /**
   * A walker's body: the capsule above its step height is swept along the move (walls, posts, trunks
   * and props stop it), then the ground under the new spot must be in step reach, walkable (the
   * terrain, a shell floor or an authored deck: never a roof, a rock top or a prop), no steeper than
   * the slope limit going up, out of deep water, and for a boss inside its arena.
   */
  private canWalk(m: Mob, x: number, z: number): boolean {
    const w = this.world, gh = this.gh;
    const base = Math.max(m.pos.y, m.floorRef);
    const dx = x - m.pos.x, dz = z - m.pos.z, L = hypot(dx, dz);
    if (L > 1e-4 && w.sweep) {
      const y0 = m.stepH, y1 = Math.max(m.h, y0 + 2 * m.rb + 0.05);
      const free = w.sweep(m.pos.x, base, m.pos.z, m.rb, y0, y1, dx / L, dz / L, L + SIM.skin);
      if (free < L + SIM.skin - 1e-4) return false;
      if (!this.endsClear(m, x, z, base, y0, y1)) return false;
    }
    if (!w.ground!(x, base + m.stepH, z, m.stepH + SIM.maxDrop, m.r, gh)) return false;
    if (gh.y > base + m.stepH + 0.02) return false;
    // never onto a roof, a rock top or a prop; a body caught on one may only step down off it
    if (!gh.walkable && (m.onWalk || gh.y > base - 0.05)) return false;
    if (gh.ny < SLOPE_COS && gh.y > base + 0.02) return false;
    // lane R4-B: knocked back (a stagger or a flinch) or sliding dead, a body keeps to the floor it was
    // on: walkable ground no more than a step below where the blow found it (knockY), never off a
    // landing, a deck or a bank, nor down a flight of stairs
    if ((m.state === 'stagger' || m.state === 'dying') && (gh.y < m.knockY - m.stepH || !gh.walkable)) return false;
    // stepping down: the body must clear the edge it drops past (it may not slide down through a deck or a bank)
    if (gh.y < base - 0.1 && w.clear && !w.clear(x, gh.y, z, m.rb * 0.95, m.stepH, Math.max(m.h, m.stepH + 2 * m.rb + 0.05))) return false;
    if (m.boss) {
      // a boss keeps to its arena: it never takes the stair down out of it or steps past its rim (unless that brings it back)
      const hd = hypot(x - m.home.x, z - m.home.z);
      if (Math.abs(gh.y - m.home.y) > 2.5 && Math.abs(gh.y - m.home.y) >= Math.abs(base - m.home.y)) return false;
      if (hd > m.boss.arenaRadius && hd >= hypot(m.pos.x - m.home.x, m.pos.z - m.home.z)) return false;
    }
    const wy = w.waterY(x, z);
    if (wy - gh.y > SIM.deepWater) {
      const cw = w.waterY(m.pos.x, m.pos.z);
      if (!(cw - m.floorRef > SIM.deepWater && gh.y >= m.floorRef - 0.05)) return false;
    }
    this.standY = gh.y; this.standNx = gh.nx; this.standNy = gh.ny; this.standNz = gh.nz; this.standWalk = gh.walkable;
    return true;
  }

  /**
   * Lane R4-B (docs/REVIEW-R4-INTERIM.md P4: "the stag ran through a signpost"): a beast's drawn body
   * is longer than the capsule the sweep moves (a stag's muzzle 1.7 m ahead of its centre, tuning.ts
   * Body), so its chest and its haunches are each a ball of its half-width that must stay out of posts,
   * fences and trunks at the new spot. A ball already caught (it spawned or was knocked there) does
   * not hold the body: it may move as long as it does not push that end deeper into another one.
   */
  private endsClear(m: Mob, x: number, z: number, base: number, y0: number, y1: number): boolean {
    if (m.motion.strafes || m.flies || m.boss || !this.world.clear) return true;   // a boss's arena is kept clear; among its stones a long body would pin itself turning
    const now = this.endsBlocked(m, x, z, m.yaw, base, y0, y1);
    if (!now) return true;
    const was = this.endsBlocked(m, m.pos.x, m.pos.z, m.yaw, base, y0, y1);
    if (now & ~was) return false;   // an end newly in a post
    // an end caught already may back out or slide, never press on into it
    const along = (x - m.pos.x) * Math.sin(m.yaw) + (z - m.pos.z) * Math.cos(m.yaw);
    return !((now & 1 && along > 1e-4) || (now & 2 && along < -1e-4));
  }

  /** Which ends of a beast's body (1 the chest, 2 the haunches) would stand in something at (x, z) facing yaw. */
  private endsBlocked(m: Mob, x: number, z: number, yaw: number, base: number, y0: number, y1: number): number {
    const w = this.world, ux = Math.sin(yaw), uz = Math.cos(yaw), r = m.half * 0.95, top = Math.max(y1, y0 + 2 * r + 0.05);
    let out = 0;
    for (let k = 0; k < 2; k++) {
      const end = k === 0 ? m.front - m.half : -(m.back - m.half), n = Math.ceil(Math.abs(end) / r);
      // balls a half-width apart from the end in to the swept capsule: a post between the chest and the
      // middle is as much inside the body as one at the muzzle
      for (let j = n; j >= 1; j--) {
        const off = (end * j) / n;
        if (Math.abs(off) + r <= m.rb + 0.05) break;   // the rest is inside the swept capsule already
        if (!w.clear!(x + ux * off, base, z + uz * off, r, y0, top)) { out |= 1 << k; break; }
      }
    }
    return out;
  }

  /** A beast turns toward ny unless the turn would swing an end of its body into a post or a trunk (endsBlocked). */
  private turnTo(m: Mob, ny: number): void {
    if (m.motion.strafes || m.flies || m.boss || !this.world.clear || ny === m.yaw || m.state === 'dying') { m.yaw = ny; return; }
    const base = Math.max(m.pos.y, m.floorRef), y0 = m.stepH, y1 = Math.max(m.h, y0 + 2 * m.rb + 0.05);
    const now = this.endsBlocked(m, m.pos.x, m.pos.z, ny, base, y0, y1);
    if (now && now & ~this.endsBlocked(m, m.pos.x, m.pos.z, m.yaw, base, y0, y1)) return;
    m.yaw = ny;
  }

  private commit(m: Mob, x: number, z: number): void {
    m.moved += hypot(x - m.pos.x, z - m.pos.z);
    m.pos.x = x; m.pos.z = z;
    m.floorRef = this.standY;
    if (m.flies) return;
    if (this.world.ground) {
      const n = m.groundNormal; n.x = this.standNx; n.y = this.standNy; n.z = this.standNz;
      m.onWalk = this.standWalk;
    } else m.pos.y = this.standY;
  }

  /**
   * Feet to the floor: a slope is followed as it is walked, a step is eased up (never more than
   * SIM.maxDy a tick) and a drop is fallen under gravity. Nothing teleports.
   */
  private settle(m: Mob, dt: number): void {
    if (!this.world.ground) { m.moved = 0; return; }
    const moved = m.moved; m.moved = 0;
    const dy = m.floorRef - m.pos.y;
    if (dy > 0) {
      m.pos.y += Math.min(dy, moved * SLOPE_FOLLOW + SIM.riseRate * dt, SIM.maxDy);
      m.vy = 0;
    } else if (dy < 0) {
      const follow = moved * SLOPE_FOLLOW + 0.02;
      if (-dy <= follow) { m.pos.y = m.floorRef; m.vy = 0; }
      else { m.vy = Math.min(m.vy + 9.81 * dt, 30); m.pos.y -= Math.min(-dy, follow + m.vy * dt, SIM.maxDy); }
    }
    m.grounded = Math.abs(m.floorRef - m.pos.y) < 0.05;
    if (m.grounded) m.vy = 0;
  }

  // ---------------------------------------------------------------------------------------------
  // misc

  private prefBand(m: Mob): void {
    let lo = Infinity, hi = 0;
    for (const a of m.def.attacks) if (!isMelee(a) && a.kind !== 'summon') { lo = Math.min(lo, a.range[0]); hi = Math.max(hi, a.range[1]); }
    if (hi <= 0) { m.prefLo = 1.5; m.prefHi = 4; return; }
    const [bl, bh] = m.beh === 'gunner' ? [14, 28] : m.beh === 'caster' ? [10, 22] : [8, 20];
    m.prefHi = Math.min(bh, hi * 0.85);
    m.prefLo = Math.max(bl, lo + 1);
    if (m.prefLo > m.prefHi - 5) m.prefLo = Math.max(lo, m.prefHi - 5);
  }

  private warnOnce(msg: string): void {
    if (this.warned.has(msg)) return;
    this.warned.add(msg);
    console.warn('[EnemySim] ' + msg);
  }
}
