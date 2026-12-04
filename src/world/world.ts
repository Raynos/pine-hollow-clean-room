// The zone: every visual layer, the static collision world, and spatial queries for gameplay.
import * as THREE from 'three';
import { bakeLampLight } from './kit';
import type { Gfx } from '../core/gfx';
import { pending } from '../core/gfx';
import { Layer, type Physics } from '../core/physics';
import { Terrain } from './terrain';
import { Forest } from './forest';
import { Sky } from './sky';
import { Scatter } from './scatter';
import { Heartpine, HEART, trunkShell } from './heartpine';
import { buildHeartwood } from './heartwood';
import { Atmos } from './atmos';
import { MANA, Species, groundHeight, waterLevel } from './layout';
import { locPos } from './locs';
import type { Vec3 } from '../game/types';
import { Lamps } from './lamps';
import { buildSites } from './sites';
import { Water } from './water';
import { buildSites2, type Spinner } from './sites2';
import { buildSites3 } from './sites3';
import { buildCanopy } from './canopy';
import { buildMines } from './mines';
import { DECKS } from './kit';
import type { GroundHit } from '../game/ai/types';

export type Surface = 'ground' | 'wood' | 'stone' | 'metal' | 'water' | 'leaf';

export class World {
  readonly terrain = new Terrain();
  readonly forest: Forest;
  readonly heart = new Heartpine();
  readonly sky: Sky;
  readonly scatter = new Scatter();
  readonly atmos: Atmos;
  readonly lamps: Lamps;
  readonly spinners: Spinner[] = [];
  private readonly o = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private static readonly DOWN = new THREE.Vector3(0, -1, 0);

  constructor(readonly gfx: Gfx, readonly physics: Physics) {
    const phone = gfx.quality.phone;
    this.forest = new Forest(phone);
    this.sky = new Sky(gfx.fog);
    this.atmos = new Atmos(phone);
    this.lamps = new Lamps(phone ? 3 : 5);
    gfx.scene.add(this.lamps.group, new Water().group);
    gfx.scene.add(this.terrain.group, this.forest.group, this.heart.group, this.sky.mesh, this.scatter.group, this.atmos.group);
  }

  async build(): Promise<void> {
    // load timings per stage (ms), read from the console as __load
    const L = ((globalThis as unknown as { __load?: Record<string, number> }).__load ??= {}); let t0 = performance.now();
    const lap = (n: string): void => { const t = performance.now(); L[n] = Math.round(t - t0); t0 = t; };
    await this.scatter.build(this.gfx.quality.phone); lap('scatter');
    { const sites = [buildSites(this.physics, this.lamps), buildSites2(this.physics, this.lamps, this.spinners), buildSites3(this.physics, this.lamps, this.heart.rootSamples)]; for (const g of sites) { g.updateMatrixWorld(true); bakeLampLight(g, this.lamps.lamps); } this.gfx.scene.add(...sites); } lap('sites');
    this.gfx.scene.add(await buildHeartwood(this.physics, this.lamps)); lap('heartwood');
    this.gfx.scene.add(await buildMines(this.physics, this.lamps)); lap('mines');
    this.gfx.scene.add(buildCanopy(this.physics, this.lamps)); lap('canopy');
    await Promise.all(pending); lap('textures');
    this.forest.finish(this.gfx.renderer); lap('forest');
    this.colliders(); lap('colliders');
  }

  private colliders(): void {
    const ph = this.physics;
    const t = Terrain.collider();
    ph.addTrimesh(t.vertices, t.indices, 'ground');
    for (const tr of this.forest.all) {
      if (tr.r < 0.1) continue;
      if (tr.sp === Species.Giant) { ph.addCylinder(tr.x, tr.y + tr.s * 0.5, tr.z, tr.s * 0.5, tr.r * 0.92, 'wood'); continue; }
      const hh = tr.s * 0.42;
      ph.addCylinder(tr.x, tr.y + hh, tr.z, hh, Math.max(0.14, tr.r * 0.85), 'wood');
    }
    for (const b of this.scatter.blockers) ph.addCylinder(b.x, b.y + b.h * 0.5 - 0.2, b.z, b.h * 0.5 + 0.2, b.r, 'stone', Layer.World);
    // Heartpine: a hollow trimesh of the bark (the Heartwood is inside), plus the great roots.
    { const s = trunkShell(); ph.addTrimesh(s.vertices, s.indices, 'wood'); }
    const rs = this.heart.rootSamples;
    for (let i = 0; i < rs.length; i += 4) ph.addBall(rs[i], rs[i + 1], rs[i + 2], rs[i + 3], 'wood');
    // interpolate between root samples so they can be walked on without gaps
    for (let i = 0; i + 7 < rs.length; i += 4) {
      if (((i / 4) % 10) === 9) continue;
      const n = 2;
      for (let k = 1; k <= n; k++) {
        const u = k / (n + 1);
        ph.addBall(rs[i] + (rs[i + 4] - rs[i]) * u, rs[i + 1] + (rs[i + 5] - rs[i + 1]) * u, rs[i + 2] + (rs[i + 6] - rs[i + 2]) * u, rs[i + 3] + (rs[i + 7] - rs[i + 3]) * u, 'wood');
      }
    }
  }

  update(cam: THREE.Camera, dt: number): void {
    for (const s of this.spinners) s.group.rotation[s.axis] += s.speed * dt;
    this.sky.mesh.position.copy(cam.position);
    this.sky.update(this.gfx.fog);
    this.forest.update(cam.position);
    this.scatter.update(cam.position);
    this.atmos.update(this.gfx.height * this.gfx.pixelRatio, 1);
  }

  // ------------------------------------------------------------------ queries (WorldQuery for the AI)
  floorY(x: number, yHint: number, z: number): number | null {
    const hit = this.physics.raycast(this.o.set(x, yHint + 1.5, z), World.DOWN, 7, Layer.World);
    return hit ? hit.point.y : null;
  }
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    this.d.set(bx - ax, by - ay, bz - az);
    const len = this.d.length();
    if (len < 0.01) return true;
    this.d.multiplyScalar(1 / len);
    return !this.physics.raycast(this.o.set(ax, ay, az), this.d, len, Layer.World);
  }
  waterY(x: number, z: number): number { return waterLevel(x, z); }

  /** Creatures stand on the terrain, the mine and Heartwood shells and authored decks; never on roofs, rocks or props. */
  walkable(handle: number, tag: unknown): boolean {
    let w = this.walk.get(handle);
    if (w === undefined) { w = tag === 'ground' || DECKS.has(handle) || this.physics.isMesh(handle); this.walk.set(handle, w); }
    return w;
  }
  private readonly walk = new Map<number, boolean>();
  /** Support under a disc of radius r: a sphere cast down from yTop for `depth` m, refined by a centre ray. */
  ground(x: number, yTop: number, z: number, depth: number, r: number, out: GroundHit): boolean {
    const pr = Math.max(0.08, Math.min(0.3, r * 0.6));
    const o = this.o.set(x, yTop + pr, z);
    const sh = this.physics.sphereCast(o, World.DOWN, pr, depth, Layer.World);
    if (!sh) return false;
    const y = o.y - sh.dist - pr, walk = this.walkable(sh.collider, sh.tag);
    out.y = y; out.walkable = walk; out.nx = sh.normal.x; out.ny = sh.normal.y; out.nz = sh.normal.z;
    // the centre ray gives the true height and the face normal (a sphere on an edge reports a fake
    // one), unless what the sphere rests on is a roof, rock or prop standing proud of it: then that is
    // what the body would stand on
    const rh = this.physics.raycast(this.o.set(x, yTop + pr, z), World.DOWN, depth + pr * 2 + 0.05, Layer.World);
    if (rh && y - rh.point.y < 0.2 && rh.point.y - y < 0.2) {
      const rw = this.walkable(rh.collider, rh.tag);
      if (rw && (walk || y - rh.point.y < 0.05)) { out.y = rh.point.y; out.walkable = true; out.nx = rh.normal.x; out.ny = rh.normal.y; out.nz = rh.normal.z; }
    }
    if (out.ny < 0) { out.nx = -out.nx; out.ny = -out.ny; out.nz = -out.nz; }
    return true;
  }
  /** How far a creature body (a capsule of radius r from y0 to y1 above the feet) moves along unit (dx, dz) before it touches the world. */
  sweep(x: number, y: number, z: number, r: number, y0: number, y1: number, dx: number, dz: number, dist: number): number {
    const hh = Math.max(0, (y1 - y0) / 2 - r);
    const hit = this.physics.capsuleCast(x, y + (y0 + y1) / 2, z, hh, r, dx, 0, dz, dist, Layer.World);
    return hit ? hit.dist : dist;
  }
  /** True when a creature body (spheres of radius r from y0 to y1 above the feet) overlaps nothing in the world. */
  clear(x: number, y: number, z: number, r: number, y0: number, y1: number): boolean {
    let hit = false;
    const n = Math.max(1, Math.ceil((y1 - y0 - 2 * r) / r) + 1);
    for (let i = 0; i < n && !hit; i++) {
      const cy = y + y0 + r + (n > 1 ? (i / (n - 1)) * Math.max(0, y1 - y0 - 2 * r) : 0);
      this.physics.overlapSphere(this.o.set(x, cy, z), r, Layer.World, () => { hit = true; });
    }
    return !hit;
  }
  loc(id: string): Vec3 | undefined { return locPos(id); }
  surfaceOf(tag: unknown): Surface { return tag === 'wood' || tag === 'stone' || tag === 'metal' || tag === 'leaf' ? tag : 'ground'; }
}
