// Open ground, the world stamp where the hunter stands, and the unstuck watcher (docs/SAVES.md).
//
// Open ground is where the hunter can stand and walk off: finite, inside the zone, the body
// (the capsule above the step band) overlapping nothing solid, a standable floor under the feet
// within a short drop, and not under water. A save only ever holds open ground, Continue only
// ever stands the hunter on it, and the watcher puts the hunter back on it whenever play has
// left them somewhere they cannot walk out of (buried, wedged, in a crease, out of the zone,
// falling with no floor, held under water, NaN).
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

/** The hunter's body (src/game/controller.ts MOVE, src/core/physics.ts CHARACTER). */
export const BODY = { r: 0.35, h: 1.8, step: 0.45 };
/** The zone's hard edge (controller MOVE.bound) and kill floor (MOVE.killY). */
export const BOUND = 249, KILL_Y = -260;
/** What the hunter collides with. */
const SOLID = Layer.World | Layer.Prop;
/** Standable floor: no steeper than the controller's slide angle (50 degrees). */
const MIN_NY = Math.cos((50 * Math.PI) / 180);
/** The stamp's reach round a spot (half extents, m) and the field samples across it. */
const REACH = { h: 4, below: 1.5, above: 3.5, n: 4 };

export interface Spot { x: number; y: number; z: number }

/** The solid world as these checks read it. */
export interface Ground {
  physics: Physics;
  /** water surface over (x, z) for feet at height y; -Infinity where there is none (the mines) */
  water(x: number, y: number, z: number): number;
  /** the terrain height the controller samples outside Rapier (stamped with the colliders) */
  height?(x: number, z: number): number;
}

export type Footing = 'open' | 'nan' | 'out' | 'buried' | 'noFloor' | 'steep' | 'wet';

const v = new THREE.Vector3();
const at = (x: number, y: number, z: number): THREE.Vector3 => v.set(x, y, z);
const DOWN = new THREE.Vector3(0, -1, 0);

/** The body (spheres up the capsule, above the step band) overlaps something solid. */
export function buriedAt(g: Ground, x: number, y: number, z: number): boolean {
  let hit = false;
  const r = BODY.r - 0.05;
  for (const h of [BODY.step + r, (BODY.step + BODY.h) / 2, BODY.h - r]) {
    g.physics.overlapSphere(at(x, y + h, z), r, SOLID, () => { hit = true; });
    if (hit) return true;
  }
  return false;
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
  if (buriedAt(g, x, y, z)) return 'buried';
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
 * when there is none in reach.
 */
export function nearestOpen(g: Ground, x: number, y: number, z: number, maxR = 10, minR = 0): Spot | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  const tryAt = (px: number, pz: number): Spot | null => {
    for (const up of [0.6, 2.5]) {
      const f = floorAt(g, px, y, pz, up, up + 3);
      if (f?.ok && isOpen(g, px, f.y + 0.02, pz)) return { x: px, y: f.y, z: pz };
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
 * The stamp of the solid world round (x, y, z): every fixed world collider within REACH (not
 * the hunter, the beasts, props that move or a door's swinging leaf), the terrain height and
 * the water over the same square. Same world, same stamp; anything solid added, moved,
 * resized or reshaped there, or the ground or water changed there, and it differs.
 */
export function stampAt(g: Ground, x: number, y: number, z: number): string {
  const ph = g.physics, near: number[] = [];
  ph.overlapBox(x, y + (REACH.above - REACH.below) / 2, z, REACH.h, (REACH.above + REACH.below) / 2, REACH.h, Layer.World, (_t, h) => { near.push(h); });
  const view = { colliders: { forEach: (f: (c: StampCollider) => void) => {
    for (const h of near) { const c = ph.world.getCollider(h); if (c) f(c as unknown as StampCollider); }
  } } };
  const box = { minX: x - REACH.h, maxX: x + REACH.h, minZ: z - REACH.h, maxZ: z + REACH.h, n: REACH.n };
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
}

export type StuckWhy = 'nan' | 'out' | 'fell' | 'buried' | 'wedged' | 'crease' | 'drowning';
/** Where to put the hunter: `to` on open ground, or null for the quest's respawn (the last settlement). */
export interface Freed { why: StuckWhy; to: Spot | null }

/** How long each stuck state lasts before the hunter is moved (s). */
export const UNSTUCK = { buried: 0.5, wedged: 0.6, crease: 1.0, fell: 1.2, drowning: 4, safeEvery: 0.25, creaseMove: 0.12 };

export class Unstuck {
  /** The last open ground the hunter stood on (recorded only there: never buried, sliding, swimming or in a crease). */
  lastSafe: Spot | null = null;
  private buriedT = 0; private wedgedT = 0; private creaseT = 0; private fallT = 0; private underT = 0; private safeT = 0; private path = 0;
  private readonly from = { x: 0, y: 0, z: 0 };

  constructor(readonly g: Ground) {}

  /** After a teleport, a load or a respawn: the timers start again, and `at` is the last safe spot when it is open. */
  reset(spot?: Spot | null): void {
    this.buriedT = this.wedgedT = this.creaseT = this.fallT = this.underT = this.safeT = this.path = 0;
    if (spot && isOpen(this.g, spot.x, spot.y, spot.z)) this.lastSafe = { x: spot.x, y: spot.y, z: spot.z };
  }

  /** Where a stuck hunter goes: the nearest open ground (not the spot they are stuck on), else the last safe spot, else the respawn. */
  escape(s: Spot, minR = 0.5): Spot | null {
    const n = nearestOpen(this.g, s.x, s.y, s.z, 10, minR);
    if (n) return n;
    const l = this.lastSafe;
    return l && isOpen(this.g, l.x, l.y, l.z) ? { ...l } : null;
  }

  private safeOr(): Spot | null { const l = this.lastSafe; return l && isOpen(this.g, l.x, l.y, l.z) ? { ...l } : null; }

  private free(why: StuckWhy, to: Spot | null, s?: Spot): Freed {
    this.reset(to ?? s ?? null);
    return { why, to };
  }

  /** One frame of free play on foot (not riding, mounted, dead, in a menu or a cut). A move to make, or null. */
  update(dt: number, s: BodyState): Freed | null {
    if (![s.x, s.y, s.z, s.vx, s.vy, s.vz].every(Number.isFinite)) return this.free('nan', null);
    if (Math.abs(s.x) > BOUND + 0.5 || Math.abs(s.z) > BOUND + 0.5 || s.y < KILL_Y) return this.free(s.y < KILL_Y ? 'fell' : 'out', this.safeOr());
    const g = this.g;
    // buried: the body inside something solid, pushed or not
    this.buriedT = buriedAt(g, s.x, s.y, s.z) ? this.buriedT + dt : 0;
    if (this.buriedT >= UNSTUCK.buried) return this.free('buried', this.escape(s), s);
    const air = !s.grounded || s.sliding;
    // wedged: pushing, going nowhere, with no footing (hung on an edge, pinned against a face)
    const hs = Math.hypot(s.vx, s.vz);
    this.wedgedT = air && !s.swimming && s.pushing && hs < 0.15 && Math.abs(s.vy) < 0.5 ? this.wedgedT + dt : 0;
    if (this.wedgedT >= UNSTUCK.wedged) return this.free('wedged', this.escape(s), s);
    // crease / V-notch: no footing and the body has not moved, whatever the stick says
    // (the way travelled, not the net offset: a jump comes back down where it left)
    if (air && !s.swimming) {
      if (this.creaseT > 0) this.path += Math.hypot(s.x - this.from.x, s.y - this.from.y, s.z - this.from.z);
      this.from.x = s.x; this.from.y = s.y; this.from.z = s.z;
      this.creaseT += dt;
      if (this.creaseT >= UNSTUCK.crease) {
        if (this.path < UNSTUCK.creaseMove) return this.free('crease', this.escape(s), s);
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
    if (this.underT >= UNSTUCK.drowning) return this.free('drowning', this.escape(s), s);
    // the last safe spot: only open ground, stood on squarely
    this.safeT += dt;
    if (this.safeT >= UNSTUCK.safeEvery) {
      this.safeT = 0;
      if (s.grounded && !s.sliding && !s.swimming && isOpen(g, s.x, s.y, s.z)) this.lastSafe = { x: s.x, y: s.y, z: s.z };
    }
    return null;
  }
}
