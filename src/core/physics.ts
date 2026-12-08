// Thin wrapper over Rapier: static level geometry, movable hit volumes, scene queries and a
// kinematic character body. v1 has no dynamic rigid bodies; stepping exists only to keep the
// broad-phase BVH (which every scene query and the character controller go through) fresh.
//
// Rapier 0.21 notes (verified against the installed .d.ts / sources):
//  - There is no QueryPipeline any more; queries run on `world.broadPhase`, whose BVH is only
//    rebuilt/refit inside a simulation step. A freshly added or moved collider is therefore not
//    reliably visible to queries until the next step. We track which layers changed since the
//    last step and run one step lazily before a query whose mask touches a dirty layer.
//  - `World.step()` also calls `mapNewSoftBodies()`, which walks *every* collider from JS and
//    allocates an array of all of them (O(n) + garbage each step: ~2 ms at 20k colliders). We
//    have no soft bodies, so we call `physicsPipeline.step(...)` directly and fall back to
//    `world.step()` only if soft bodies ever exist.
//  - A timestep of 0 breaks BVH updates (colliders vanish from queries), so refresh steps
//    always use the fixed dt and are charged against the step accumulator.
//  - Interaction groups: (membership << 16) | filter, both 16 bit.
import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { footingY } from '../game/footing';
import { insideMesh, lineClear, overlapsInto, type P3 } from '../game/unstuck-shared';

/** Collision membership bits (16 available). `Ward`: the doorways of a safe settlement's buildings,
 *  solid to enemies only (the enemy floor query must include it; the hunter, the camera, bullets and
 *  line of sight ignore it). */
export const enum Layer { World = 1, Enemy = 2, Player = 4, Trigger = 8, Prop = 16, Ward = 32 }

/** Default mask for gameplay queries (bullets, line of sight): everything solid but the player. */
export const DEFAULT_QUERY_MASK = Layer.World | Layer.Enemy | Layer.Prop;
const ALL = 0xffff;

/** Pack membership/filter into a Rapier InteractionGroups value (unsigned 32 bit). */
export function groups(membership: number, filter: number = ALL): number {
  return (((membership & 0xffff) << 16) | (filter & 0xffff)) >>> 0;
}
/** Groups for a query that only hits colliders whose membership intersects `mask`. */
const queryGroups = (mask: number) => groups(ALL, mask);

export interface RayHit {
  /** Distance from the origin along `dir` (metres). */
  dist: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  /** User tag given when the collider was added (undefined when none). */
  tag: unknown;
  /** Collider handle. */
  collider: number;
}

export interface Quat { x: number; y: number; z: number; w: number }

const FIXED_DT = 1 / 60;
const MAX_SUBSTEPS = 3;
const IDENTITY: Quat = { x: 0, y: 0, z: 0, w: 1 };

export class Physics {
  readonly world: RAPIER.World;

  private readonly tags = new Map<number, unknown>();
  /** Debug: what built each collider ('terrain', 'tree', 'rock', 'lodge:box' ...), for the snag bot. */
  readonly labels = new Map<number, string>();
  /** Label given to colliders added from now on (set by whoever is building them). */
  label = '';
  /** The terrain: its collider, its exact surface height and its smooth normal (set by World).
   *  The character judges footing on it by the smooth normal, not the facet it touches. */
  ground: { handle: number; height: (x: number, z: number) => number; normal: (x: number, z: number, out: { x: number; y: number; z: number }) => void } | null = null;
  private acc = 0;
  /** Layers whose colliders were added/moved/toggled since the last step. */
  private dirtyLayers = 0;

  // Scratch objects reused by queries (allocation-free hot paths).
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  private readonly rayTarget = new RAPIER.RayColliderIntersection(
    undefined as unknown as RAPIER.Collider, 0, { x: 0, y: 0, z: 0 });
  private readonly castTarget = new RAPIER.ColliderShapeCastHit(
    undefined as unknown as RAPIER.Collider, 0,
    { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
  private readonly ball = new RAPIER.Ball(0.5);
  private readonly v0 = { x: 0, y: 0, z: 0 };
  private readonly v1 = { x: 0, y: 0, z: 0 };
  private readonly rayHit: RayHit = { dist: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), tag: undefined, collider: -1 };
  private readonly sweepHit: RayHit = { dist: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), tag: undefined, collider: -1 };
  private overlapCb: ((tag: unknown, handle: number) => void) | null = null;
  private readonly overlapVisit = (handle: number): boolean => {
    this.overlapCb!(this.tags.get(handle), handle);
    return true;
  };

  private constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
    this.world.timestep = FIXED_DT;
  }

  static async create(): Promise<Physics> {
    await RAPIER.init();
    return new Physics();
  }

  // ---------------------------------------------------------------- colliders

  private add(desc: RAPIER.ColliderDesc, tag: unknown, layer: Layer): number {
    desc.setCollisionGroups(groups(layer)).setSolverGroups(groups(layer));
    if (layer === Layer.Trigger) desc.setSensor(true);
    const c = this.world.createCollider(desc);
    if (tag !== undefined) this.tags.set(c.handle, tag);
    if (this.label) this.labels.set(c.handle, this.label);
    this.dirtyLayers |= layer;
    return c.handle;
  }

  /** Static triangle mesh (terrain, buildings). Vertices are world-space xyz triples. */
  addTrimesh(vertices: Float32Array, indices: Uint32Array, tag?: unknown, layer: Layer = Layer.World): number {
    return this.add(RAPIER.ColliderDesc.trimesh(vertices, indices), tag, layer);
  }

  addBox(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number,
    quat?: Quat, tag?: unknown, layer: Layer = Layer.World): number {
    const d = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(cx, cy, cz);
    if (quat) d.setRotation(quat);
    return this.add(d, tag, layer);
  }

  private readonly fadeRadii = new Map<number,number>();
  /** Every fadeable static upright cylinder in the world layer (trunks, posts, pillars), for the camera's
   *  occluder fade (src/game/occluders.ts), which looks them up without asking Rapier. */
  readonly uprights: { x: number; y: number; z: number; hh: number; r: number; handle: number; label: string }[] = [];
  /** Colliders a character cannot stand on however gently they slope (the roofs: src/world/kit.ts):
   *  she slides down them and off the eave instead (lane W: the review stood her on the lodge roof). */
  readonly noStand = new Set<number>();
  /** World colliders moved or toggled by hand after they are built (a hinged door's leaf and its
   *  plug): not part of the fixed world, so the world stamp leaves them out (src/game/unstuck.ts). */
  readonly moving = new Set<number>();
  /** Trimeshes whose inside is solid (a giant's root flare, an open tube with the land inside it): a
   *  point in one is inside a solid, though Rapier's overlap tests see only the skin (insideSolid). */
  readonly volumes = new Set<number>();
  /** Shells with their own inside test (the Heartpine's bark: inside it is wood but for the
   *  Heartwood's hollows), for insideSolid. */
  readonly shells: { handle: number; inside(x: number, y: number, z: number): boolean }[] = [];
  /** Y-axis cylinder centred at (cx, cy, cz). */
  addCylinder(cx: number, cy: number, cz: number, halfHeight: number, radius: number,
    tag?: unknown, layer: Layer = Layer.World, fades = true): number {
    const h = this.add(RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(cx, cy, cz), tag, layer);
    if (layer === Layer.World && fades) {
      this.fadeRadii.set(h,radius);
      this.uprights.push({ x:cx,y:cy,z:cz,hh:halfHeight,r:radius,handle:h,label:this.label });
    }
    return h;
  }

  /** Convex hull of world-space xyz points (a boulder, a stump, a piece of a log): -1 when the
   *  points are degenerate (flat or too few). */
  addHull(points: Float32Array, tag?: unknown, layer: Layer = Layer.World): number {
    const d = RAPIER.ColliderDesc.convexHull(points);
    return d ? this.add(d, tag, layer) : -1;
  }

  addBall(cx: number, cy: number, cz: number, radius: number, tag?: unknown, layer: Layer = Layer.World): number {
    return this.add(RAPIER.ColliderDesc.ball(radius).setTranslation(cx, cy, cz), tag, layer);
  }

  /** Y-axis capsule centred at (cx, cy, cz); total height = 2 * (halfHeight + radius).
   *  Intended as a movable hit volume (enemies): move it with `moveCollider`. */
  addCapsule(cx: number, cy: number, cz: number, halfHeight: number, radius: number,
    tag?: unknown, layer: Layer = Layer.Enemy): number {
    return this.add(RAPIER.ColliderDesc.capsule(halfHeight, radius).setTranslation(cx, cy, cz), tag, layer);
  }

  private markDirty(c: RAPIER.Collider): void {
    this.dirtyLayers |= c.collisionGroups() >>> 16;
  }

  /** Teleport a collider (any shape). Queries see the new pose immediately (lazy refresh). */
  moveCollider(handle: number, x: number, y: number, z: number, quat?: Quat): void {
    const c = this.world.getCollider(handle);
    if (!c) return;
    const v = this.v0; v.x = x; v.y = y; v.z = z;
    c.setTranslation(v);
    if (quat) c.setRotation(quat);
    this.markDirty(c);
  }

  setEnabled(handle: number, enabled: boolean): void {
    const c = this.world.getCollider(handle);
    if (!c || c.isEnabled() === enabled) return;
    c.setEnabled(enabled);
    this.markDirty(c);
  }

  remove(handle: number): void {
    const c = this.world.getCollider(handle);
    if (!c) return;
    this.markDirty(c);
    this.world.removeCollider(c, false);
    this.tags.delete(handle);
    this.labels.delete(handle);
    this.noStand.delete(handle);
    this.moving.delete(handle);
    this.volumes.delete(handle);
    { const i = this.shells.findIndex((sh) => sh.handle === handle); if (i >= 0) this.shells.splice(i, 1); }
    if (this.fadeRadii.delete(handle)) {
      const i = this.uprights.findIndex(post => post.handle === handle);
      if (i >= 0) this.uprights.splice(i,1);
    }
  }

  tagOf(handle: number): unknown {
    return this.tags.get(handle);
  }

  // ---------------------------------------------------------------- stepping

  private pipelineStep(): void {
    const w = this.world;
    if (w.softBodies.len() > 0) { w.step(); }
    else {
      w.physicsPipeline.step(w.gravity, w.integrationParameters, w.islands, w.broadPhase, w.narrowPhase,
        w.bodies, w.colliders, w.softBodies, w.impulseJoints, w.multibodyJoints, w.ccdSolver);
    }
    this.dirtyLayers = 0;
  }

  /** Run a step now if any layer in `mask` changed since the last one (keeps the BVH fresh).
   *  Called automatically by every query; exposed for callers that query Rapier directly. */
  refresh(mask: number = ALL): void {
    if ((this.dirtyLayers & mask) === 0) return;
    this.pipelineStep();
    // Charge the refresh against the accumulator so simulated time stays ~real time.
    this.acc = Math.max(this.acc - FIXED_DT, -FIXED_DT);
  }

  /** Advance with a fixed 1/60 s step (accumulator, at most 3 substeps per call). */
  step(dt: number): void {
    this.acc += Math.min(Math.max(dt, 0), 0.25);
    let n = 0;
    while (this.acc >= FIXED_DT && n < MAX_SUBSTEPS) {
      // Nothing to simulate (no rigid bodies) and nothing changed: skip the solver entirely.
      if (this.dirtyLayers !== 0 || this.world.bodies.len() > 0) this.pipelineStep();
      this.acc -= FIXED_DT;
      n++;
    }
    if (n === MAX_SUBSTEPS && this.acc >= FIXED_DT) this.acc = 0; // spiral-of-death guard
  }

  // ---------------------------------------------------------------- queries

  /**
   * Closest hit along a ray. `dir` must be normalized. `mask` = Layer bits to hit
   * (default World|Enemy|Prop). `exclude` = a collider handle to ignore.
   * Shapes are solid: an origin inside a shape hits at dist 0.
   * NOTE: returns a shared RayHit object, overwritten by the next `raycast` call — copy what
   * you need to keep. (`sphereCast` uses a separate shared object.)
   */
  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist: number,
    mask: number = DEFAULT_QUERY_MASK, exclude?: number): RayHit | null {
    this.refresh(mask);
    const w = this.world, r = this.ray;
    r.origin.x = origin.x; r.origin.y = origin.y; r.origin.z = origin.z;
    r.dir.x = dir.x; r.dir.y = dir.y; r.dir.z = dir.z;
    const res = w.broadPhase.castRayAndGetNormal(w.narrowPhase, w.bodies, w.colliders, r, maxDist, true,
      undefined, queryGroups(mask), exclude, undefined, undefined, this.rayTarget);
    if (!res) return null;
    const h = this.rayHit, t = res.timeOfImpact;
    h.dist = t;
    h.point.set(origin.x + dir.x * t, origin.y + dir.y * t, origin.z + dir.z * t);
    h.normal.set(res.normal.x, res.normal.y, res.normal.z);
    h.collider = res.collider.handle;
    h.tag = this.tags.get(h.collider);
    return h;
  }

  /**
   * Sweep a sphere of `radius` from `origin` along normalized `dir` up to `maxDist`.
   * `point`/`normal` are the contact on the hit collider (world space); `dist` is how far the
   * sphere centre travelled. Returns a shared object (see `raycast`).
   * Extra optional `exclude` handle (not in the original spec).
   * `filter(handle)` returning false skips a collider (the character uses it to look past the terrain).
   */
  sphereCast(origin: THREE.Vector3, dir: THREE.Vector3, radius: number, maxDist: number,
    mask: number = DEFAULT_QUERY_MASK, exclude?: number, filter?: (handle: number) => boolean): RayHit | null {
    this.refresh(mask);
    const w = this.world;
    const p = this.v0; p.x = origin.x; p.y = origin.y; p.z = origin.z;
    const v = this.v1; v.x = dir.x; v.y = dir.y; v.z = dir.z;
    this.ball.radius = radius;
    const res = w.broadPhase.castShape(w.narrowPhase, w.bodies, w.colliders, p, IDENTITY, v, this.ball,
      0, maxDist, true, undefined, queryGroups(mask), exclude, undefined, filter, this.castTarget);
    if (!res) return null;
    const h = this.sweepHit;
    h.dist = res.time_of_impact;
    h.point.set(res.witness1.x, res.witness1.y, res.witness1.z);
    h.normal.set(res.normal1.x, res.normal1.y, res.normal1.z);
    h.collider = res.collider.handle;
    h.tag = this.tags.get(h.collider);
    return h;
  }

  /**
   * `sphereCast` over only the colliders `keep(handle)` accepts; returns how far the sphere travelled, or
   * `maxDist` when nothing is met. For the camera arm, which treats trunks and posts apart from walls.
   */
  sphereCastWhere(origin: THREE.Vector3, dir: THREE.Vector3, radius: number, maxDist: number,
    mask: number, exclude: number | undefined, keep: (handle: number) => boolean): number {
    this.refresh(mask);
    const w = this.world;
    const p = this.v0; p.x = origin.x; p.y = origin.y; p.z = origin.z;
    const v = this.v1; v.x = dir.x; v.y = dir.y; v.z = dir.z;
    this.ball.radius = radius;
    const res = w.broadPhase.castShape(w.narrowPhase, w.bodies, w.colliders, p, IDENTITY, v, this.ball,
      0, maxDist, true, undefined, queryGroups(mask), exclude, undefined, keep, this.castTarget);
    return res ? res.time_of_impact : maxDist;
  }

  private readonly uprightOf = new Map<number, Physics['uprights'][number]>();
  /** Lane R4-A: the fadeable upright (trunk, post) of a collider, for the camera's clearance from where it is drawn. */
  upright(handle: number): Physics['uprights'][number] | undefined {
    const u = this.uprightOf.get(handle);
    if (u && u.handle === handle && this.fadeRadii.has(handle)) return u;
    this.uprightOf.clear(); for (const w of this.uprights) this.uprightOf.set(w.handle, w);
    return this.uprightOf.get(handle);
  }

  /** A narrow world post can be ignored by the arm only if its surface fades. */
  isThin(handle: number, radius: number): boolean {
    return (this.fadeRadii.get(handle) ?? Infinity) <= radius;
  }

  /** Lane R4-A: is this collider a slender box (a post or a beam: its two smaller half sizes under `max`)?
   *  Such a piece covers little of a picture, however a ray through a coarse grid happens to meet it. */
  isSlender(handle: number, max: number): boolean {
    const c = this.world.getCollider(handle); if (!c || c.shapeType() !== RAPIER.ShapeType.Cuboid) return false;
    const e = c.halfExtents(); if (!e) return false; const s = [e.x, e.y, e.z].sort((a, b) => a - b);
    return s[1] < max;
  }

  /** Calls `cb(tag, handle)` for every collider in `mask` overlapping the sphere. */
  overlapSphere(center: THREE.Vector3, radius: number, mask: number,
    cb: (tag: unknown, handle: number) => void): void {
    this.refresh(mask);
    const w = this.world;
    const p = this.v0; p.x = center.x; p.y = center.y; p.z = center.z;
    this.ball.radius = radius;
    const prev = this.overlapCb; // re-entrancy safe
    this.overlapCb = cb;
    try {
      w.broadPhase.intersectionsWithShape(w.narrowPhase, w.bodies, w.colliders, p, IDENTITY, this.ball,
        this.overlapVisit, undefined, queryGroups(mask));
    } finally {
      this.overlapCb = prev;
    }
  }

  /**
   * The solid (x, y, z) is inside though no overlap test sees it, or null: a shell's own test (the
   * Heartpine's bark), else a volume trimesh by ray-crossing parity (unstuck-shared.ts insideMesh).
   * Only meshes marked as volumes count: the land, the caves and the decks are sheets, not solids.
   */
  insideSolid(x: number, y: number, z: number): number | null {
    for (const sh of this.shells) if (sh.inside(x, y, z)) return sh.handle;
    if (!this.volumes.size) return null;
    this.refresh(Layer.World);
    return insideMesh(RAPIER, this.world, x, y, z, queryGroups(Layer.World), (c) => this.volumes.has(c.handle))?.handle ?? null;
  }

  /** Add to `out` the handle of every collider in `mask` a ball at (x, y, z) overlaps. */
  overlapsInto(x: number, y: number, z: number, r: number, mask: number, out: Set<number>): Set<number> {
    this.refresh(mask);
    return overlapsInto(RAPIER, this.world, x, y, z, r, queryGroups(mask), out);
  }

  /** Nothing in `mask` on the straight line from a to b but the colliders in `skip`. */
  lineClear(a: P3, b: P3, mask: number, skip: ReadonlySet<number>): boolean {
    this.refresh(mask);
    return lineClear(RAPIER, this.world, a, b, queryGroups(mask), skip);
  }

  private readonly box = new RAPIER.Cuboid(0.5, 0.5, 0.5);
  /** Calls `cb(tag, handle)` for every collider in `mask` overlapping the axis-aligned box. */
  overlapBox(cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, mask: number,
    cb: (tag: unknown, handle: number) => void): void {
    this.refresh(mask);
    const w = this.world;
    const p = this.v0; p.x = cx; p.y = cy; p.z = cz;
    this.box.halfExtents.x = hx; this.box.halfExtents.y = hy; this.box.halfExtents.z = hz;
    const prev = this.overlapCb;
    this.overlapCb = cb;
    try {
      w.broadPhase.intersectionsWithShape(w.narrowPhase, w.bodies, w.colliders, p, IDENTITY, this.box,
        this.overlapVisit, undefined, queryGroups(mask));
    } finally {
      this.overlapCb = prev;
    }
  }

  createCharacter(radius: number, height: number): CharacterBody {
    return new CharacterBody(this, radius, height);
  }

  /** @internal used by CharacterBody */
  _touch(layer: Layer): void { this.dirtyLayers |= layer; }

  // ---------------------------------------------------------------- creature bodies (lane D)
  private bodyCap: RAPIER.Capsule | null = null;
  private readonly bodyHit: RayHit = { dist: 0, point: new THREE.Vector3(), normal: new THREE.Vector3(), tag: undefined, collider: -1 };

  /**
   * Sweep a Y-axis capsule (centre cx, cy, cz; `halfHeight` of the straight part, `radius`) along
   * normalized (dx, dy, dz) up to `maxDist`. Shapes it starts inside are ignored (it can always
   * move out of a contact). `dist` is how far the capsule travelled. Shared result (see `raycast`).
   */
  capsuleCast(cx: number, cy: number, cz: number, halfHeight: number, radius: number,
    dx: number, dy: number, dz: number, maxDist: number, mask: number = Layer.World): RayHit | null {
    this.refresh(mask);
    const w = this.world;
    const cap = (this.bodyCap ??= new RAPIER.Capsule(halfHeight, radius));
    cap.halfHeight = halfHeight; cap.radius = radius;
    const p = this.v0; p.x = cx; p.y = cy; p.z = cz;
    const v = this.v1; v.x = dx; v.y = dy; v.z = dz;
    const res = w.broadPhase.castShape(w.narrowPhase, w.bodies, w.colliders, p, IDENTITY, v, cap,
      0, maxDist, false, undefined, queryGroups(mask), undefined, undefined, undefined, this.castTarget);
    if (!res) return null;
    const h = this.bodyHit;
    h.dist = res.time_of_impact;
    h.point.set(res.witness1.x, res.witness1.y, res.witness1.z);
    h.normal.set(res.normal1.x, res.normal1.y, res.normal1.z);
    h.collider = res.collider.handle;
    h.tag = this.tags.get(h.collider);
    return h;
  }

  /** True when the collider is a triangle mesh (terrain, mine and Heartwood shells). */
  isMesh(handle: number): boolean {
    const c = this.world.getCollider(handle);
    return !!c && c.shapeType() === RAPIER.ShapeType.TriMesh;
  }
}

// ------------------------------------------------------------------ character

const DEG = Math.PI / 180;
/** Character tuning (read at CharacterBody construction / every move). */
export const CHARACTER = {
  skin: 0.02,
  /** Obstacles up to this height are stepped onto. */
  stepHeight: 0.45,
  /** Steeper ground than this can't be walked up (the controller slows uphill to 0 here). */
  maxSlope: 46 * DEG,
  /** Ground steeper than this isn't standable: the body reports `sliding`. */
  minSlide: 50 * DEG,
  /** Stay glued to ground up to this far below the feet while grounded. */
  snap: 0.35,
  /** Ground probe sphere radius as a fraction of the capsule radius. */
  probeRadiusFrac: 0.85,
};

/**
 * Kinematic character driven by Rapier's KinematicCharacterController.
 *
 * Implementation note (deviation, see test results in the commit): Rapier 0.21's built-in
 * autostep fails for 0.3–0.45 m steps at walking speeds and when gravity is part of the
 * desired translation. So this is a "floating capsule": the Rapier capsule spans from
 * feet + stepHeight to feet + height and handles walls/ceilings/slope-contacts via the KCC
 * (slide on, skin 0.02), while the feet are placed by a downward sphere/ray ground probe that
 * implements step-up (≤ 0.45 m), snap-to-ground (0.35 m), landing, and slope limits
 * (standable ≤ 50°, `sliding` beyond). This also avoids snagging on internal trimesh edges.
 *
 * `position` is the feet. Collides with World|Prop only; the capsule is a member of
 * Layer.Player so enemy queries can hit it.
 */
export class CharacterBody {
  /** Feet position (bottom of the character). Treat as read-only; use `teleport`. */
  readonly position = new THREE.Vector3();
  /** Standing on standable ground (≤ minSlide) after the last move. */
  grounded = false;
  /** Ground hit on steep (> minSlide) ground: not grounded, slide down along `groundNormal`. */
  sliding = false;
  /** Normal of the ground under the feet (up when airborne). */
  readonly groundNormal = new THREE.Vector3(0, 1, 0);
  /** Collider handle under the feet (grounded or sliding), else -1. (addition) */
  groundCollider = -1;
  /** Height snapped up by a step this move (> 0 on step-up) — lets the camera smooth it. (addition) */
  stepUp = 0;
  /** What the capsule ran into on the last move, other than the terrain (collider handle), else -1. */
  blockedBy = -1;
  /** The capsule's collider handle — useful as `exclude` in queries. (addition) */
  readonly collider: number;
  readonly radius: number;
  readonly height: number;

  private readonly physics: Physics;
  private readonly col: RAPIER.Collider;
  private readonly kcc: RAPIER.KinematicCharacterController;
  /** feet → capsule centre */
  private readonly centerOff: number;
  private readonly stepH: number;
  private readonly probeR: number;
  private readonly filter = groups(Layer.Player, Layer.World | Layer.Prop);
  private readonly flags = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
  private enabled = true;
  private snapOn = true;
  private readonly dv = { x: 0, y: 0, z: 0 };
  private readonly computed = { x: 0, y: 0, z: 0 };
  private readonly t = { x: 0, y: 0, z: 0 };
  private readonly actual = new THREE.Vector3();
  private readonly probeO = new THREE.Vector3();
  private readonly probeO2 = new THREE.Vector3();
  private readonly down = new THREE.Vector3(0, -1, 0);
  private readonly coll = new RAPIER.CharacterCollision();

  constructor(physics: Physics, radius: number, height: number) {
    this.physics = physics;
    this.radius = radius;
    // The capsule must be at least a sphere tall above the step band.
    this.stepH = Math.min(CHARACTER.stepHeight, Math.max(0, height - radius * 2 - 0.05));
    this.height = Math.max(height, this.stepH + radius * 2 + 0.01);
    const capLen = this.height - this.stepH;
    this.centerOff = this.stepH + capLen * 0.5;
    this.probeR = radius * CHARACTER.probeRadiusFrac;
    const w = physics.world;
    this.col = w.createCollider(RAPIER.ColliderDesc.capsule(capLen * 0.5 - radius, radius)
      .setTranslation(0, this.centerOff, 0)
      .setCollisionGroups(groups(Layer.Player))
      .setSolverGroups(groups(Layer.Player)));
    this.collider = this.col.handle;
    physics._touch(Layer.Player);

    const k = w.createCharacterController(CHARACTER.skin);
    k.setSlideEnabled(true);
    k.disableAutostep();        // done by the ground probe
    k.disableSnapToGround();    // done by the ground probe
    k.setMaxSlopeClimbAngle(CHARACTER.maxSlope);
    k.setMinSlopeSlideAngle(CHARACTER.minSlide);
    k.setApplyImpulsesToDynamicBodies(false);
    this.kcc = k;
  }

  /** Enable/disable snap-to-ground (the controller turns it off while swimming). */
  setSnap(on: boolean): void { this.snapOn = on; }

  private readonly snap0 = { x: 0, y: 0, z: 0, g: false, s: false, n: new THREE.Vector3(), c: -1, up: 0 };
  /** Remember where the body is and what it stands on (to try a move again another way). */
  save(): void {
    const s = this.snap0, p = this.position;
    s.x = p.x; s.y = p.y; s.z = p.z; s.g = this.grounded; s.s = this.sliding; s.n.copy(this.groundNormal); s.c = this.groundCollider; s.up = this.stepUp;
  }
  /** Go back to what `save` remembered. */
  restore(): void {
    const s = this.snap0;
    this.setFeet(s.x, s.y, s.z); this.grounded = s.g; this.sliding = s.s; this.groundNormal.copy(s.n); this.groundCollider = s.c; this.stepUp = s.up;
  }

  private readonly roomO = new THREE.Vector3();
  private readonly roomD = new THREE.Vector3();
  private readonly notGround = (h: number): boolean => h !== this.physics.ground?.handle;
  /** Clear distance from `o` along the level direction (dx, dz), up to `max`, at knee-to-waist and
   *  chest height (the capsule's band; anything lower is stepped onto). The terrain is looked past:
   *  a hillside is walked up, not gone round. */
  private clearAlong(ox: number, oy: number, oz: number, dx: number, dz: number, max: number): number {
    const r = this.radius * 0.9, d = this.roomD.set(dx, 0, dz);
    let best = max;
    for (const h of [this.stepH + r + 0.04, this.height - r - 0.1]) {
      const hit = this.physics.sphereCast(this.roomO.set(ox, oy + h, oz), d, r, best, Layer.World | Layer.Prop, this.collider, this.notGround);
      if (hit) best = Math.min(best, hit.dist);
    }
    return best;
  }
  /**
   * What lies past one side of something that stopped a move along the unit level direction
   * (dx, dz): side = +1 looks left (toward (-dz, dx)), -1 right. Feeds `pickSide` (game/footing).
   */
  sideRoom(dx: number, dz: number, side: 1 | -1, lateral: number, ahead: number, spot: (side: number) => number): { side: number; ahead: number } {
    const p = this.position, sx = -dz * side, sz = dx * side;
    const s = this.clearAlong(p.x, p.y, p.z, sx, sz, lateral);
    const o = spot(s);
    if (o <= 0) return { side: s, ahead: 0 };
    return { side: s, ahead: this.clearAlong(p.x + sx * o, p.y, p.z + sz * o, dx, dz, ahead) };
  }

  /** The level unit normal of the rounded thing (a trunk, a rock, a root: not a box or a built
   *  mesh, whose flat faces are walls) standing straight on along (dx, dz) within `max`, into `out`;
   *  false when there is none. */
  /** The last faceNormal was a giant's trunk, read as round (lane R). */
  faceRound = false;
  faceNormal(dx: number, dz: number, max: number, out: THREE.Vector3): boolean {
    const p = this.position, r = this.radius * 0.9;
    this.faceRound = false;
    const hit = this.physics.sphereCast(this.roomO.set(p.x, p.y + this.stepH + r + 0.04, p.z), this.roomD.set(dx, 0, dz), r, max, Layer.World | Layer.Prop, this.collider, this.notGround);
    if (!hit) return false;
    if (this.physics.labels.get(hit.collider) === 'giant') {
      // a giant (lane R): its buttressed flare is broad lobes and notches that stop a body pushed
      // into them; the face is read as the trunk's round one, out from its core, so the body is
      // carried round the trunk (and the controller picks a side when it comes at it head on)
      let best = Infinity, cx = 0, cz = 0;
      this.physics.overlapSphere(this.roomO, 14, Layer.World, (_t, h) => {
        const c = this.physics.world.getCollider(h);
        if (!c || c.shapeType() !== RAPIER.ShapeType.Cylinder || this.physics.labels.get(h) !== 'giant') return;
        const t = c.translation(), d = Math.hypot(t.x - p.x, t.z - p.z);
        if (d < best) { best = d; cx = t.x; cz = t.z; }
      });
      if (best < Infinity && best > 1e-3) { out.set((p.x - cx) / best, 0, (p.z - cz) / best); this.faceRound = true; return true; }
    }
    const st = this.physics.world.getCollider(hit.collider)?.shapeType();
    if (st === RAPIER.ShapeType.Cuboid || st === RAPIER.ShapeType.TriMesh) return false;
    const l = Math.hypot(hit.normal.x, hit.normal.z);
    if (l < 1e-3) return false;
    out.set(hit.normal.x / l, 0, hit.normal.z / l);
    return true;
  }

  /** Plan a short vault only when both feet can land on dry support beyond it. */
  vault(dx: number, dz: number, water: (x: number,z: number) => number, dry: boolean,
    out: { up: number; fwd: number; landing: number }): boolean {
    const p = this.position, r = this.radius, mask = Layer.World | Layer.Prop;
    const face = this.physics.raycast(this.roomO.set(p.x,p.y+.28,p.z), this.roomD.set(dx,0,dz), r+.45, mask, this.collider);
    if (!face || face.collider === this.physics.ground?.handle || this.physics.noStand.has(face.collider)) return false;
    const obstacle = face.collider, start = face.dist;
    const floor = (d: number, lateral = 0) => this.physics.raycast(
      this.roomO.set(p.x+dx*d-dz*lateral,p.y+1.45,p.z+dz*d+dx*lateral),
      this.down,1.85,mask,this.collider);
    let top = -Infinity, edge = 0;
    for (let d=start+.02; d<=2.8; d+=.08) {
      const hit = floor(d);
      if (!hit || this.physics.noStand.has(hit.collider)) return false;
      if (hit.collider !== obstacle && hit.point.y <= p.y+.32) { edge=d; break; }
      top = Math.max(top,hit.point.y-p.y);
    }
    // The foot sits on the controller skin and a curved crown is sampled.
    if (!edge || top < .497 || top > 1.101) return false;
    const fwd = edge + r + .12, landing = floor(fwd);
    if (!landing) return false;
    const endY = landing.point.y;
    for (const [d,side] of [[fwd-r,0],[fwd+r,0],[fwd,-r],[fwd,r],[fwd,0]]) {
      const h = floor(d,side);
      if (!h || h.collider===obstacle || this.physics.noStand.has(h.collider) ||
        h.normal.y<Math.cos(CHARACTER.maxSlope) || Math.abs(h.point.y-p.y)>.35 ||
        Math.abs(h.point.y-endY)>.18 || (!dry && water(h.point.x,h.point.z)>h.point.y+.02)) return false;
    }
    const up=top+.08;
    if (this.physics.sphereCast(this.roomO.set(p.x,p.y+this.height-r,p.z),this.upV,r,up,mask,this.collider)) return false;
    if (this.clearAlong(p.x,p.y+up,p.z,dx,dz,fwd)<fwd-.01) return false;
    // Check headroom at touchdown as well as on the approach and over the crown.
    if (this.physics.sphereCast(this.roomO.set(p.x+dx*fwd,endY+this.height-r,p.z+dz*fwd),
      this.upV,r,up+p.y-endY,mask,this.collider)) return false;
    out.up=up; out.fwd=fwd; out.landing=endY-p.y;
    return true;
  }

  private readonly upV = new THREE.Vector3(0, 1, 0);
  /** How far on the top found by the last `ledge` lies (m from the body's centre). */
  ledgeReach = 0;
  /**
   * The standable top of what stands just ahead along the level unit (dx, dz), looked for from the
   * body's edge out to `reach` (a round log is climbed onto its crown, not its flank), as its rise
   * above the feet, when the body has headroom to climb onto it and room on it; otherwise -1. Built
   * and scattered things only: the terrain is walked up or not at all, never climbed.
   */
  ledge(dx: number, dz: number, reach: number, maxUp: number): number {
    const p = this.position, from = maxUp + 0.3, g = this.physics.ground?.handle;
    let hit: RayHit | null = null;
    for (let d = this.radius + 0.1; d <= reach + 1e-3; d += 0.15) {
      const h = this.physics.raycast(this.roomO.set(p.x + dx * d, p.y + from, p.z + dz * d), this.down, from, Layer.World | Layer.Prop, this.collider);
      if (!h || h.collider === g) continue;
      if (this.physics.noStand.has(h.collider)) return -1;
      if (h.dist < 0.05) return -1; // taller than can be climbed
      if (h.normal.y >= Math.cos(CHARACTER.maxSlope)) { hit = h; this.ledgeReach = d; break; }
    }
    if (!hit) return -1;
    reach = this.ledgeReach;
    const up = from - hit.dist, r = this.radius * 0.9;
    // headroom to rise where it stands, then room across the top at the climbed height
    if (this.physics.sphereCast(this.roomO.set(p.x, p.y + this.height - r, p.z), this.upV, r, up + 0.05, Layer.World | Layer.Prop, this.collider)) return -1;
    if (this.clearAlong(p.x, p.y + up, p.z, dx, dz, reach) < reach - 0.02) return -1;
    // A broad ledge can still be climbed onto. A narrow ridge must pass
    // the separate vault landing checks instead.
    const beyond=reach+this.radius*2+.12;
    const ledge=this.physics.raycast(this.roomO.set(p.x+dx*beyond,p.y+from,p.z+dz*beyond),
      this.down,from,Layer.World|Layer.Prop,this.collider);
    if (!ledge || this.physics.noStand.has(ledge.collider) ||
      Math.abs(ledge.point.y-(p.y+up))>.12 || ledge.normal.y<Math.cos(CHARACTER.maxSlope)) return -1;
    return up;
  }

  /** Collide-and-slide the capsule by (x, y, z); returns the applied displacement in `computed`. */
  private sweep(x: number, y: number, z: number): { x: number; y: number; z: number } {
    const d = this.dv; d.x = x; d.y = y; d.z = z;
    this.kcc.computeColliderMovement(this.col, d, this.flags, this.filter);
    const m = this.kcc.computedMovement(this.computed);
    this.setFeet(this.position.x + m.x, this.position.y + m.y, this.position.z + m.z);
    return m;
  }

  /**
   * Try to move by `desired` (displacement this frame, including gravity). Returns the actual
   * displacement (a shared vector, overwritten by the next call).
   */
  move(desired: THREE.Vector3): THREE.Vector3 {
    const a = this.actual;
    const p = this.position;
    const x0 = p.x, y0 = p.y, z0 = p.z;
    const wasGrounded = this.grounded;
    this.stepUp = 0;
    if (!this.enabled) {
      this.setFeet(x0 + desired.x, y0 + desired.y, z0 + desired.z);
      this.grounded = this.sliding = false;
      this.groundCollider = -1;
      this.groundNormal.set(0, 1, 0);
      return a.copy(desired);
    }
    this.physics.refresh(Layer.World | Layer.Prop);
    this.resolve(desired.x, desired.y, desired.z, wasGrounded);

    // Too steep to walk up (> maxSlope) and we went uphill: drop the uphill part and redo.
    const n = this.groundNormal;
    if (this.groundCollider >= 0 && n.y < Math.cos(CHARACTER.maxSlope) && p.y > y0 + 1e-3) {
      const hl = Math.hypot(n.x, n.z);
      if (hl > 1e-4) {
        const ux = -n.x / hl, uz = -n.z / hl; // horizontal uphill direction
        const up = desired.x * ux + desired.z * uz;
        if (up > 0) {
          this.setFeet(x0, y0, z0);
          this.resolve(desired.x - ux * up, desired.y, desired.z - uz * up, wasGrounded);
        }
      }
    }
    a.set(p.x - x0, p.y - y0, p.z - z0);
    return a;
  }

  private resolve(dx: number, dy: number, dz: number, wasGrounded: boolean): void {
    const p = this.position;
    this.stepUp = 0;
    // 1) horizontal collide-and-slide (the capsule may also ride over edges / sloped contacts).
    this.blockedBy = -1;
    if (dx !== 0 || dz !== 0) {
      this.sweep(dx, 0, dz);
      // what the capsule ran into, other than the terrain (a hillside is a slope, not an obstacle)
      const gh = this.physics.ground?.handle ?? -1, k = this.kcc;
      for (let i = 0, n = k.numComputedCollisions(); i < n; i++) {
        const c = k.computedCollision(i, this.coll);
        if (c && c.collider && c.collider.handle !== gh) { this.blockedBy = c.collider.handle; break; }
      }
    }

    // 2) vertical.
    this.grounded = this.sliding = false;
    this.groundCollider = -1;
    this.groundNormal.set(0, 1, 0);
    if (dy > 0) {
      this.sweep(0, dy, 0); // rising: ceilings stop us
    } else {
      // Probe from the bottom of the step band down past this frame's fall (+ snap if grounded).
      const r = this.probeR, sh = this.stepH;
      const snap = wasGrounded && this.snapOn ? CHARACTER.snap : 0;
      const reach = sh - dy + snap + 0.01;
      const o = this.probeO.set(p.x, p.y + sh + r, p.z);
      let groundY = -Infinity, ny = 1, handle = -1;
      let pr = r;
      let sh1 = this.physics.sphereCast(o, this.down, pr, reach, Layer.World | Layer.Prop, this.collider);
      if (sh1 && sh1.dist <= 1e-4) {
        // Probe starts in contact (embedded / wedged): retry thinner from the same origin.
        pr = r * 0.5;
        sh1 = this.physics.sphereCast(o, this.down, pr, reach + r - pr, Layer.World | Layer.Prop, this.collider);
      }
      if (sh1 && sh1.dist <= 1e-4 && wasGrounded) {
        groundY = p.y; handle = sh1.collider; // still wedged: hold position
      } else if (sh1) {
        groundY = o.y - sh1.dist - pr;
        ny = sh1.normal.y;
        handle = sh1.collider;
        this.groundNormal.copy(sh1.normal);
        // A sphere resting on an edge reports a fake steep normal: sample the real surface
        // just inside the contact point.
        const nx = sh1.normal.x, nz = sh1.normal.z, hl = Math.hypot(nx, nz);
        if (hl > 0.05) {
          const wy = sh1.point.y;
          const ro = this.probeO2.set(sh1.point.x - (nx / hl) * 0.03, o.y, sh1.point.z - (nz / hl) * 0.03);
          const eh = this.physics.raycast(ro, this.down, o.y - wy + 0.1, Layer.World | Layer.Prop, this.collider);
          if (eh && Math.abs(eh.point.y - wy) < 0.06 && eh.normal.y > ny) {
            ny = eh.normal.y; this.groundNormal.copy(eh.normal); handle = eh.collider;
          }
        }
        // Refine height with a centre ray (exact on slopes; ignored when it falls off an edge).
        const rh = this.physics.raycast(o, this.down, reach + r + 0.05, Layer.World | Layer.Prop, this.collider);
        if (rh && Math.abs((o.y - rh.dist) - groundY) < 0.15) {
          groundY = o.y - rh.dist;
          if (rh.normal.y > ny) { ny = rh.normal.y; this.groundNormal.copy(rh.normal); handle = rh.collider; }
        }
        // On the terrain, footing is judged by the hillside's smooth normal, not by the 2 m facet
        // (or facet edge) the probe touched: facets kink, and a kink read as a cliff is a false slide.
        const gr = this.physics.ground;
        if (gr && handle === gr.handle && Math.abs(groundY - gr.height(p.x, p.z)) < 0.15) {
          gr.normal(p.x, p.z, this.groundNormal);
          ny = footingY(true, ny, this.groundNormal.y);
        }
      }
      const target = p.y + dy;
      if (groundY > -Infinity && groundY >= target - snap) {
        const standable = ny >= Math.cos(CHARACTER.minSlide) && !this.physics.noStand.has(handle);
        // Move feet onto the ground through the KCC (respects ceilings on step-up).
        const want = groundY - p.y;
        const m = this.sweep(0, want, 0);
        if (want > 0.02 && m.y > 0) this.stepUp = m.y;
        this.groundCollider = handle;
        if (standable) this.grounded = true;
        else this.sliding = true;
      } else {
        this.sweep(0, dy, 0);
      }
    }
  }

  teleport(x: number, y: number, z: number): void {
    this.setFeet(x, y, z);
    this.grounded = this.sliding = false;
    this.groundCollider = -1;
  }

  /** Disable collisions (riding a vehicle/lift); `move` then translates freely. */
  setEnabled(b: boolean): void {
    if (b === this.enabled) return;
    this.enabled = b;
    this.col.setEnabled(b);
    this.physics._touch(Layer.Player);
    if (!b) { this.grounded = this.sliding = false; this.groundCollider = -1; }
  }

  private setFeet(x: number, y: number, z: number): void {
    this.position.set(x, y, z);
    const t = this.t; t.x = x; t.y = y + this.centerOff; t.z = z;
    this.col.setTranslation(t);
    this.physics._touch(Layer.Player);
  }
}

