// Open ground, the world stamp where the hunter stands, and the unstuck watcher (docs/SAVES.md).
//
// Open ground is where the hunter can stand and walk off: finite, inside the zone, the body
// (the capsule above the step band) overlapping nothing solid, the feet in nothing solid (a ball
// inside the capsule), not under the land, not inside a solid Rapier sees only the skin of (a
// giant's root flare, the Heartpine's bark round the Heartwood: Physics.insideSolid), a standable
// floor under the feet within a short drop, and not under water. A save only ever holds open ground, Continue only
// ever stands the hunter on it, and the watcher puts the hunter back on it whenever play has
// left them somewhere they cannot walk out of (buried, wedged, in a crease, out of the zone,
// falling with no floor, held under water, NaN), and whatever no geometric test sees: the
// no-progress watch (unstuck-shared.ts) sees the hunter pushed and going nowhere in a trap. A rescue
// only goes where the hunter could walk to (nothing solid on the line at the knees and the chest
// but what holds them), else the last safe spot, else the quest's respawn.
//
// The stamp: a save carries the stamp of the solid world round the spot it saved (every fixed
// world collider within a few metres, by shape, size, place and mesh data, plus the terrain
// height and the water sampled there; src/core/worldstamp.ts). On load the saved spot is kept
// only when the world round it stamps the same; a remaster that grew a rock, raised the
// ground or moved a hall's furniture there changes it by itself. Pine Hollow builds its
// realms on demand (the mines, the Heartwood's inside, the surface after an underground
// Continue), so one stamp of "everything built at boot" would differ with where the save
// was; the stamp of the world round the spot does not.
import * as THREE from 'three';
import { Layer, type Physics } from '../core/physics';
import { worldStamp, type StampCollider } from '../core/worldstamp';
import { NO_PROGRESS, NoProgressWatch } from './unstuck-shared';

/** The hunter's body (src/game/controller.ts MOVE, src/core/physics.ts CHARACTER). */
export const BODY = { r: 0.35, h: 1.8, step: 0.45 };
/** The feet ball: well inside the capsule (5 cm in at the bottom), so touching a solid is a real sink. */
export const FEET = { r: 0.2, up: 0.25 };
/** Feet more than this (m) under the land are buried (the land is Terrain.heightAt: its collider exactly). */
export const UNDER_LAND = 0.3;
/** Below this the mines: the land over them is not a lid to judge by. */
const MINES_Y = -15;
/** A rescue's reach lines, at the knees and the chest (m over the feet); a spot within `near` m needs none (no wall fits). */
export const REACH = { low: 0.6, high: 1.4, near: 0.9 };
/** Boxed: solid within this (m) of the body's skin every way it could turn. */
export const BOX_REACH = 0.5;
/** The zone's hard edge (controller MOVE.bound) and kill floor (MOVE.killY). */
export const BOUND = 249, KILL_Y = -260;
/** What the hunter collides with. */
const SOLID = Layer.World | Layer.Prop;
/** Standable floor: no steeper than the controller's slide angle (50 degrees). */
const MIN_NY = Math.cos((50 * Math.PI) / 180);
/** The stamp's reach round a spot (half extents, m) and the field samples across it. */
const REACH_STAMP = { h: 4, below: 1.5, above: 3.5, n: 4 };

export interface Spot { x: number; y: number; z: number }

/** The solid world as these checks read it. */
export interface Ground {
  physics: Physics;
  /** water surface over (x, z) for feet at height y; -Infinity where there is none (the mines) */
  water(x: number, y: number, z: number): number;
  /** a terrain height sampled into the stamp (layout groundHeight; the under-the-land test reads Physics.ground) */
  height?(x: number, z: number): number;
}

export type Footing = 'open' | 'nan' | 'out' | 'buried' | 'noFloor' | 'steep' | 'wet';

const v = new THREE.Vector3();
const at = (x: number, y: number, z: number): THREE.Vector3 => v.set(x, y, z);
const DOWN = new THREE.Vector3(0, -1, 0);
const dir = new THREE.Vector3();

/** The body (spheres up the capsule, above the step band) overlaps something solid. */
export function bodyHit(g: Ground, x: number, y: number, z: number): boolean {
  let hit = false;
  const r = BODY.r - 0.05;
  for (const h of [BODY.step + r, (BODY.step + BODY.h) / 2, BODY.h - r]) {
    g.physics.overlapSphere(at(x, y + h, z), r, SOLID, () => { hit = true; });
    if (hit) return true;
  }
  return false;
}

/**
 * Feet more than UNDER_LAND under the land (on the surface: the mines are under it by design). The
 * land's own height (Physics.ground: Terrain.heightAt, the collider's surface to 0.1 mm), not
 * layout's smooth groundHeight, which strays up to 5.6 m from the collider.
 */
export function underLand(g: Ground, x: number, y: number, z: number): boolean {
  const land = g.physics.ground;
  return !!land && y > MINES_Y && land.height(x, z) - y > UNDER_LAND;
}

/** The solid a body with its feet at (x, y, z) has its middle inside, though no overlap test sees it (Physics.insideSolid), or null. */
export function insideAt(g: Ground, x: number, y: number, z: number): number | null {
  return g.physics.insideSolid(x, y + 1, z);
}

/** Buried: the body in a solid, under the land, or inside a shell or a volume. */
export function buriedAt(g: Ground, x: number, y: number, z: number): boolean {
  return bodyHit(g, x, y, z) || underLand(g, x, y, z) || insideAt(g, x, y, z) !== null;
}

/** The feet ball touches a solid (the land is judged by underLand: a ball on a steep hillside would touch it). */
export function feetSunkAt(g: Ground, x: number, y: number, z: number): boolean {
  let hit = false;
  const land = g.physics.ground?.handle;
  g.physics.overlapSphere(at(x, y + FEET.up, z), FEET.r, SOLID, (_t, h) => { if (h !== land) hit = true; });
  return hit;
}

/** A body with its feet at (x, y, z) would be in a solid: buried, or its feet in one. */
export const embeddedAt = (g: Ground, x: number, y: number, z: number): boolean => buriedAt(g, x, y, z) || feetSunkAt(g, x, y, z);

/** Solid within BOX_REACH of the body every way it could turn, at the knees or the chest. */
export function boxedAt(g: Ground, x: number, y: number, z: number): boolean {
  const len = BODY.r + BOX_REACH;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 + 0.13;
    dir.set(Math.sin(a), 0, Math.cos(a));
    let hit = false;
    for (const h of [REACH.low, REACH.high]) if (g.physics.raycast(at(x, y + h, z), dir, len, SOLID)) { hit = true; break; }
    if (!hit) return false;
  }
  return true;
}

/** The solids a body at `from` stands in, and the land: a way out of them is no wall (the reach test leaves them out). */
export function embeddingOf(g: Ground, from: Spot): Set<number> {
  const P = g.physics, s = new Set<number>(), r = BODY.r - 0.02;
  if (P.ground) s.add(P.ground.handle);
  P.overlapsInto(from.x, from.y + FEET.up, from.z, FEET.r, SOLID, s);
  for (const h of [BODY.step + r, (BODY.step + BODY.h) / 2, BODY.h - r]) P.overlapsInto(from.x, from.y + h, from.z, r, SOLID, s);
  const m = insideAt(g, from.x, from.y, from.z);
  if (m !== null) s.add(m);
  return s;
}

/** A body at `from` can get to `to` (both feet): nothing solid on the way at the knees or the chest but what it stands in (`skip`). */
export function reachable(g: Ground, from: Spot, to: Spot, skip: ReadonlySet<number>): boolean {
  // (a spot within REACH.near cannot be past a wall: the body needs its radius on both sides of one)
  if (Math.hypot(to.x - from.x, to.z - from.z) <= REACH.near) return true;
  for (const h of [REACH.low, REACH.high]) {
    if (!g.physics.lineClear({ x: from.x, y: from.y + h, z: from.z }, { x: to.x, y: to.y + h, z: to.z }, SOLID, skip)) return false;
  }
  return true;
}

/** The floor under feet at (x, y, z), searched from `up` above them down `depth`: its height and whether it is standable. */
export function floorAt(g: Ground, x: number, y: number, z: number, up = 0.5, depth = 1.1): { y: number; ok: boolean } | null {
  const ph = g.physics, hit = ph.raycast(at(x, y + up, z), DOWN, depth, SOLID);
  if (!hit) return null;
  return { y: hit.point.y, ok: hit.normal.y >= MIN_NY && !ph.noStand.has(hit.collider) };
}

/** Why (x, y, z) is not open ground for the hunter's feet, or 'open'. */
export function footing(g: Ground, x: number, y: number, z: number): Footing {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return 'nan';
  if (Math.abs(x) > BOUND || Math.abs(z) > BOUND || y < KILL_Y) return 'out';
  if (embeddedAt(g, x, y, z)) return 'buried';
  const f = floorAt(g, x, y, z);
  if (!f) return 'noFloor';
  if (!f.ok) return 'steep';
  if (g.water(x, f.y, z) > f.y + 0.3) return 'wet';
  return 'open';
}

export const isOpen = (g: Ground, x: number, y: number, z: number): boolean => footing(g, x, y, z) === 'open';

/**
 * The nearest open ground to (x, y, z): the spot itself when it is open (minR 0), else rings
 * out to maxR metres, each searched for a floor near the same level. Feet on the floor; null
 * when there is none in reach. With `from` (by default the spot itself), only ground a body
 * there could walk to: nothing solid on the way but what it stands in (a rescue never crosses a
 * wall, a closed door or a trunk's bark into the wood inside it).
 */
export function nearestOpen(g: Ground, x: number, y: number, z: number, maxR = 10, minR = 0, from: Spot | null = { x, y, z }): Spot | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  const skip = from ? embeddingOf(g, from) : null;
  const tryAt = (px: number, pz: number): Spot | null => {
    for (const up of [0.6, 2.5]) {
      const f = floorAt(g, px, y, pz, up, up + 3);
      if (!f?.ok || !isOpen(g, px, f.y + 0.02, pz)) continue;
      const s = { x: px, y: f.y, z: pz };
      if (!from || reachable(g, from, s, skip!)) return s;
    }
    return null;
  };
  if (minR <= 0) { const s = tryAt(x, z); if (s) return s; }
  for (let r = Math.max(1, Math.ceil(minR)); r <= maxR; r++) {
    const n = Math.max(8, Math.ceil(2 * Math.PI * r / 0.8));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, s = tryAt(x + Math.sin(a) * r, z + Math.cos(a) * r);
      if (s) return s;
    }
  }
  return null;
}

/**
 * The stamp of the solid world round (x, y, z): every fixed world collider within REACH_STAMP (not
 * the hunter, the beasts, props that move or a door's swinging leaf), the terrain height and
 * the water over the same square. Same world, same stamp; anything solid added, moved,
 * resized or reshaped there, or the ground or water changed there, and it differs.
 */
export function stampAt(g: Ground, x: number, y: number, z: number): string {
  const ph = g.physics, near: number[] = [];
  ph.overlapBox(x, y + (REACH_STAMP.above - REACH_STAMP.below) / 2, z, REACH_STAMP.h, (REACH_STAMP.above + REACH_STAMP.below) / 2, REACH_STAMP.h, Layer.World, (_t, h) => { near.push(h); });
  const view = { colliders: { forEach: (f: (c: StampCollider) => void) => {
    for (const h of near) { const c = ph.world.getCollider(h); if (c) f(c as unknown as StampCollider); }
  } } };
  const box = { minX: x - REACH_STAMP.h, maxX: x + REACH_STAMP.h, minZ: z - REACH_STAMP.h, maxZ: z + REACH_STAMP.h, n: REACH_STAMP.n };
  const fields = [{ ...box, sample: (sx: number, sz: number) => g.water(sx, y, sz) }];
  if (g.height) { const hf = g.height; fields.push({ ...box, sample: (sx: number, sz: number) => hf(sx, sz) }); }
  return worldStamp(view, {
    fields,
    // only the fixed world: the hunter's capsule (Layer.Player), the beasts' (Layer.Enemy) and the
    // doors' leaves and plugs (moved by hand, Physics.moving) are not
    skip: (c) => ((c.collisionGroups() >>> 16) & Layer.World) === 0 || ph.moving.has((c as unknown as { handle: number }).handle),
  });
}


// ------------------------------------------------------------------------------------------------
// The watcher

/** The hunter's body this frame, as the watcher reads it. */
export interface BodyState {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  grounded: boolean; sliding: boolean; swimming: boolean;
  /** the stick (or keys) is pushed */
  pushing: boolean;
  /** the stick in world space (x, z); without it a push counts as one way (straight on) */
  pushX?: number; pushZ?: number;
  /** a jump was pressed this frame */
  jump?: boolean;
}

export type StuckWhy = 'nan' | 'out' | 'fell' | 'buried' | 'wedged' | 'crease' | 'drowning' | 'trapped';
/** Where to put the hunter: `to` on open ground, or null for the quest's respawn (the last settlement). */
export interface Freed { why: StuckWhy; to: Spot | null }

/**
 * How long each stuck state lasts before the hunter is moved (s). `safeEvery`: how often the last
 * safe spot is kept; `safeLeave`: open ground becomes the last safe spot once the hunter has walked
 * this far (m) off it (a trap that no test sees is never left, so never kept); `again`: a second
 * automatic rescue within this many seconds skips the rings (they did not hold).
 */
export const UNSTUCK = { buried: 0.5, wedged: 0.6, crease: 1.0, fell: 1.2, drowning: 4, safeEvery: 0.25, creaseMove: 0.12, safeLeave: 0.5, again: 3 };

export class Unstuck {
  /** The last safe spot: open ground the hunter stood on and walked UNSTUCK.safeLeave m off, since the last teleport; or null. */
  lastSafe: Spot | null = null;
  /** Open ground stood on, waiting to be walked off (then it is the last safe spot). */
  private pending: Spot | null = null;
  /** Going nowhere while pushed (unstuck-shared.ts): no geometry, so it sees the traps nothing else does. */
  readonly watch = new NoProgressWatch();
  private buriedT = 0; private wedgedT = 0; private creaseT = 0; private fallT = 0; private underT = 0; private safeT = 0; private path = 0;
  /** seconds since the last automatic rescue */
  private sinceFree = Infinity;
  private readonly from = { x: 0, y: 0, z: 0 };

  constructor(readonly g: Ground) {}

  /** Buried, or pushed and going nowhere: this spot is neither kept as safe nor saved. */
  get suspect(): boolean { return this.watch.suspect || this.buriedT > 0; }

  /**
   * After a teleport, a load, a respawn or a rescue to `spot`: the timers start again and the last
   * safe spot is cleared (the old one may be a realm away); `spot`, when open ground, waits to be
   * walked off.
   */
  reset(spot?: Spot | null): void {
    this.buriedT = this.wedgedT = this.creaseT = this.fallT = this.underT = this.safeT = this.path = 0;
    this.lastSafe = null; this.pending = null;
    if (spot) { this.watch.reset(spot); if (isOpen(this.g, spot.x, spot.y, spot.z)) this.pending = { x: spot.x, y: spot.y, z: spot.z }; }
  }

  /** Not in free play this frame (mounted, riding, in a menu, climbing): the watch starts over. */
  pause(p: Spot): void {
    this.buriedT = this.wedgedT = this.creaseT = this.fallT = this.underT = this.path = 0;
    this.watch.reset(p);
  }

  /**
   * Where a body put at `s` should stand (every teleport goes through here, docs/SAVES.md): `s` when it
   * is not in a solid, else the nearest open ground a body there can reach (on top of what it is in,
   * or beside it), or null when there is none in 20 m (the watcher then sends it home).
   */
  settle(s: Spot): Spot | null {
    if (!embeddedAt(this.g, s.x, s.y, s.z)) return { x: s.x, y: s.y, z: s.z };
    return nearestOpen(this.g, s.x, s.y, s.z, 10, 0) ?? nearestOpen(this.g, s.x, s.y, s.z, 20, 11);
  }

  /**
   * Where a stuck hunter goes: the nearest open ground they can reach (not the spot they are stuck on:
   * rings from minR), else (`wedged` only) the open ground they last stood on, else the last safe spot,
   * else null: the quest's respawn. A second automatic rescue soon after (`auto`) skips the rings.
   */
  escape(s: Spot, minR = 0.5, o: { wedged?: boolean; auto?: boolean } = {}): Spot | null {
    const g = this.g, back = !!o.auto && this.sinceFree < UNSTUCK.again;
    const rings = back ? null : nearestOpen(g, s.x, s.y, s.z, 10, minR) ?? nearestOpen(g, s.x, s.y, s.z, 20, 11);
    if (rings) return rings;
    const pd = this.pending;
    if (o.wedged && pd && Math.hypot(pd.x - s.x, pd.z - s.z) > 0.3 && isOpen(g, pd.x, pd.y, pd.z)) return { ...pd };
    return this.safeOr(s);
  }

  /** The last safe spot when it is still open ground and not where the hunter is held, else null (the respawn). */
  private safeOr(s?: Spot): Spot | null {
    const l = this.lastSafe;
    if (!l || (s && Math.hypot(l.x - s.x, l.y - s.y, l.z - s.z) < UNSTUCK.safeLeave)) return null;
    return isOpen(this.g, l.x, l.y, l.z) ? { ...l } : null;
  }

  private free(why: StuckWhy, to: Spot | null): Freed {
    this.sinceFree = 0;
    this.reset(to);
    return { why, to };
  }

  /** One frame of free play on foot (not riding, mounted, dead, in a menu or a cut). A move to make, or null. */
  update(dt: number, s: BodyState): Freed | null {
    this.sinceFree += dt;
    if (![s.x, s.y, s.z, s.vx, s.vy, s.vz].every(Number.isFinite)) return this.free('nan', null);
    if (Math.abs(s.x) > BOUND + 0.5 || Math.abs(s.z) > BOUND + 0.5 || s.y < KILL_Y) return this.free(s.y < KILL_Y ? 'fell' : 'out', this.safeOr());
    const g = this.g;
    // buried: the body inside something solid (or a shell, or under the land), pushed or not
    this.buriedT = buriedAt(g, s.x, s.y, s.z) ? this.buriedT + dt : 0;
    if (this.buriedT >= UNSTUCK.buried) return this.free('buried', this.escape(s, 0.5, { auto: true }));
    const air = !s.grounded || s.sliding;
    // wedged: pushing, going nowhere, with no footing (hung on an edge, pinned against a face)
    const hs = Math.hypot(s.vx, s.vz);
    this.wedgedT = air && !s.swimming && s.pushing && hs < 0.15 && Math.abs(s.vy) < 0.5 ? this.wedgedT + dt : 0;
    if (this.wedgedT >= UNSTUCK.wedged) return this.free('wedged', this.escape(s, 0.5, { wedged: true, auto: true }));
    // crease / V-notch: no footing and the body has not moved, whatever the stick says
    // (the way travelled, not the net offset: a jump comes back down where it left)
    if (air && !s.swimming) {
      if (this.creaseT > 0) this.path += Math.hypot(s.x - this.from.x, s.y - this.from.y, s.z - this.from.z);
      this.from.x = s.x; this.from.y = s.y; this.from.z = s.z;
      this.creaseT += dt;
      if (this.creaseT >= UNSTUCK.crease) {
        if (this.path < UNSTUCK.creaseMove) return this.free('crease', this.escape(s, 0.5, { wedged: true, auto: true }));
        this.creaseT = 0; this.path = 0;
      }
    } else { this.creaseT = 0; this.path = 0; }
    // falling with no floor anywhere below (through the ground, off the world)
    if (!s.grounded && !s.swimming && s.vy < -1) {
      this.fallT += dt;
      if (this.fallT >= UNSTUCK.fell) {
        this.fallT = 0;
        if (!floorAt(g, s.x, s.y, s.z, 0, s.y - KILL_Y)) return this.free('fell', this.safeOr());
      }
    } else this.fallT = 0;
    // held under: the head under the water for seconds (a swimmer floats with it above)
    this.underT = g.water(s.x, s.y, s.z) > s.y + BODY.h - 0.15 ? this.underT + dt : 0;
    if (this.underT >= UNSTUCK.drowning) return this.free('drowning', this.escape(s, 0.5, { auto: true }));
    // going nowhere: pushed NO_PROGRESS.hold s within NO_PROGRESS.region m, and a trap, not a wall: pushed
    // two ways far apart, or a dead jump, or the feet in a solid, or solid every way round (boxed)
    const W = this.watch, push = s.pushX === undefined ? (s.pushing ? 1 : 0) : 0;
    W.step(dt, s, true, s.pushX ?? 0, s.pushZ ?? push, !!s.jump, !s.grounded && !s.swimming && s.vy <= 0);
    if (W.held >= NO_PROGRESS.hold && W.trapped(feetSunkAt(g, s.x, s.y, s.z) || boxedAt(g, s.x, s.y, s.z))) return this.free('trapped', this.escape(s, 1, { auto: true }));
    // the last safe spot: open ground stood on squarely and walked off, never while going nowhere
    this.safeT += dt;
    if (this.safeT >= UNSTUCK.safeEvery) {
      this.safeT = 0;
      if (s.grounded && !s.sliding && !s.swimming && !this.suspect) this.markSafe(s);
    }
    return null;
  }

  /** Open ground stood on becomes the last safe spot once walked UNSTUCK.safeLeave m off; then here, if open, waits its turn. */
  private markSafe(s: Spot): void {
    const q = this.pending;
    if (q && Math.hypot(s.x - q.x, s.z - q.z) > UNSTUCK.safeLeave) { this.lastSafe = q; this.pending = null; }
    if (!this.pending && isOpen(this.g, s.x, s.y, s.z)) this.pending = { x: s.x, y: s.y, z: s.z };
  }

  /** The pending spot (open ground stood on, not walked off yet), for tests. */
  get standing(): Spot | null { return this.pending; }
}
