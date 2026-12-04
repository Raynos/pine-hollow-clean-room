// Lane P (docs/PERF.md): culling that changes nothing on screen.
//
// 1. Streamed instanced batches (forest.ts trees, scatter.ts ground cover and clutter) are filled by distance
//    alone, all round the camera, with frustumCulled = false: every instance in range was drawn in the main pass
//    and again in both sun shadow cascades, whichever way the camera looked. Each frame, right before the main
//    render, a batch's instances are reordered
//      [ bounds touch the view frustum ... | casters whose shadow can reach the view ... | the rest ]
//    and the batch draws the first part in the main pass and the first two in the shadow pass. The owner keeps
//    filling the batch exactly as before: a new fill (instanceMatrix.needsUpdate) becomes the new source.
// 2. Every other shadow caster (buildings, decks, the giants, rigs) is left out of the shadow pass when its
//    shadow cannot fall on anything in view: its bounding sphere swept along the sunlight misses the view
//    frustum cut at the shadow distance.
// 3. Skinned rigs (creatures, people, the hunter) were frustumCulled = false; they get a fixed bounding sphere
//    that holds every pose, so three culls them like any mesh.
// "Can reach the view" is tested with the sun's own direction and the cascades' own far distance, with a margin
// for wind sway and shadow filtering, so every pixel the camera sees is lit and shadowed as before.
import * as THREE from 'three';
import { SUN_DIR, type Gfx } from '../core/gfx';

interface Batch {
  mesh: THREE.InstancedMesh;
  /** the owner's last fill: matrices and any other per-instance attributes, in the owner's order */
  src: Float32Array; extra: { attr: THREE.InstancedBufferAttribute; src: Float32Array }[];
  n: number; ver: number;
  /** per-instance world bounding sphere (x, y, z, r) of the source */
  sph: Float32Array;
  /** source index at each drawn slot, last frame */
  order: Int32Array;
  view: number; shadow: number;
  r0: number; c0: THREE.Vector3;
}

/** Margin (m) on every bounding sphere: wind sway (forest.ts windMain, scatter.ts PLANT_WIND) moves tips by well
 * under this, and it covers the shadow filter's reach (a few texels of the far cascade). */
const MARGIN = 1.5;
/** How far a shadow can run along the light (m): from the Heartpine's crown at 222 m to the ground at 34 degrees. */
const SHADOW_RUN = 500;
/** Smallest instanced batch worth culling per instance: below this many triangles an instance costs less than its bookkeeping. */
const MIN_TRIS = 32;

const batches: Batch[] = [];
let casters: THREE.Mesh[] = [];
const hidden: THREE.Mesh[] = [];
const _m = new THREE.Matrix4(), _s = new THREE.Sphere();
const _lastCam = new THREE.Matrix4(), _lastProj = new THREE.Matrix4();
const view = new THREE.Frustum();
/** the view frustum's six planes and a seventh at the shadow distance: where a shadow can be seen */
const seen: THREE.Plane[] = Array.from({ length: 7 }, () => new THREE.Plane());
const LIGHT = SUN_DIR.clone().negate();   // the way sunlight travels
let mainCam: THREE.Camera | null = null;
let sunShadow: { getCamera(i: number): THREE.Camera } | null = null;
let forceNext = true;
/** instances drawn last frame in the main / shadow pass, of how many; casters left out of the shadow pass */
export const cullStats = { frames: 0, view: 0, shadow: 0, total: 0, castersOut: 0, casters: 0 };

function sphereIn(p: THREE.Plane[], x: number, y: number, z: number, r: number): boolean {
  for (let i = 0; i < 6; i++) { const n = p[i].normal; if (n.x * x + n.y * y + n.z * z + p[i].constant < -r) return false; }
  return true;
}
/** the sphere swept from (x, y, z) along the light for SHADOW_RUN metres touches the seen region */
function shadowSeen(x: number, y: number, z: number, r: number): boolean {
  for (let i = 0; i < 7; i++) {
    const n = seen[i].normal, d0 = n.x * x + n.y * y + n.z * z + seen[i].constant, d1 = d0 + SHADOW_RUN * (n.x * LIGHT.x + n.y * LIGHT.y + n.z * LIGHT.z);
    if (d0 < -r && d1 < -r) return false;
  }
  return true;
}

function snapshot(b: Batch): void {
  const m = b.mesh, n = m.count, a = m.instanceMatrix.array as Float32Array;
  if (b.src.length < n * 16) b.src = new Float32Array(Math.max(n, 16) * 16);
  b.src.set(a.subarray(0, n * 16));
  for (const e of b.extra) {
    const w = e.attr.itemSize;
    if (e.src.length < n * w) e.src = new Float32Array(Math.max(n, 16) * w);
    e.src.set((e.attr.array as Float32Array).subarray(0, n * w));
  }
  if (b.sph.length < n * 4) b.sph = new Float32Array(Math.max(n, 16) * 4);
  if (b.order.length < n) b.order = new Int32Array(Math.max(n, 16));
  const s = b.src, c = b.c0, r0 = b.r0, mw = m.matrixWorld.elements, id = m.matrixWorld.equals(_m.identity());
  for (let i = 0; i < n; i++) {
    const o = i * 16;
    let x = s[o] * c.x + s[o + 4] * c.y + s[o + 8] * c.z + s[o + 12];
    let y = s[o + 1] * c.x + s[o + 5] * c.y + s[o + 9] * c.z + s[o + 13];
    let z = s[o + 2] * c.x + s[o + 6] * c.y + s[o + 10] * c.z + s[o + 14];
    let sc = Math.sqrt(Math.max(s[o] * s[o] + s[o + 1] * s[o + 1] + s[o + 2] * s[o + 2], s[o + 4] * s[o + 4] + s[o + 5] * s[o + 5] + s[o + 6] * s[o + 6], s[o + 8] * s[o + 8] + s[o + 9] * s[o + 9] + s[o + 10] * s[o + 10]));
    if (!id) {
      const X = mw[0] * x + mw[4] * y + mw[8] * z + mw[12], Y = mw[1] * x + mw[5] * y + mw[9] * z + mw[13], Z = mw[2] * x + mw[6] * y + mw[10] * z + mw[14];
      x = X; y = Y; z = Z; sc *= Math.sqrt(Math.max(mw[0] * mw[0] + mw[1] * mw[1] + mw[2] * mw[2], mw[4] * mw[4] + mw[5] * mw[5] + mw[6] * mw[6], mw[8] * mw[8] + mw[9] * mw[9] + mw[10] * mw[10]));
    }
    b.sph[i * 4] = x; b.sph[i * 4 + 1] = y; b.sph[i * 4 + 2] = z; b.sph[i * 4 + 3] = r0 * sc + MARGIN;
  }
  b.n = n; b.order.fill(-1, 0, n);
}

const tmp = { ord: new Int32Array(1024), flag: new Uint8Array(1024) };

/** Reorders one batch for this frame's view and light (see the head of the file). Exported for tests. */
export function cullBatch(b: Batch): void {
  const m = b.mesh;
  if (m.instanceMatrix.version !== b.ver) snapshot(b);
  const n = b.n, sph = b.sph, P = view.planes;
  if (tmp.ord.length < n) { tmp.ord = new Int32Array(n * 2); tmp.flag = new Uint8Array(n * 2); }
  const ord = tmp.ord, flag = tmp.flag;
  flag.fill(0, 0, n);
  // the view set first, in the owner's order (so a still camera keeps a still buffer)
  let v = 0;
  for (let i = 0; i < n; i++) if (sphereIn(P, sph[i * 4], sph[i * 4 + 1], sph[i * 4 + 2], sph[i * 4 + 3])) { ord[v++] = i; flag[i] = 1; }
  let s = v;
  if (m.castShadow) for (let i = 0; i < n; i++) if (!flag[i] && shadowSeen(sph[i * 4], sph[i * 4 + 1], sph[i * 4 + 2], sph[i * 4 + 3])) { ord[s++] = i; flag[i] = 1; }
  let t = s;
  for (let i = 0; i < n; i++) if (!flag[i]) ord[t++] = i;
  b.view = v; b.shadow = s;
  cullStats.view += v; cullStats.shadow += s; cullStats.total += n;
  // rewrite only when the order changed
  let same = true;
  for (let i = 0; i < n; i++) if (b.order[i] !== ord[i]) { same = false; break; }
  if (same) return;
  b.order.set(ord.subarray(0, n));
  const dst = m.instanceMatrix.array as Float32Array, src = b.src;
  for (let k = 0; k < n; k++) { const so = ord[k] * 16, d = k * 16; for (let e = 0; e < 16; e++) dst[d + e] = src[so + e]; }
  m.instanceMatrix.needsUpdate = true;
  for (const e of b.extra) {
    const w = e.attr.itemSize, da = e.attr.array as Float32Array;
    for (let k = 0; k < n; k++) for (let j = 0; j < w; j++) da[k * w + j] = e.src[ord[k] * w + j];
    e.attr.needsUpdate = true;
  }
  b.ver = m.instanceMatrix.version;
}

/** Puts an instanced batch under per-instance culling. Exported for tests. */
export function registerBatch(mesh: THREE.InstancedMesh): Batch {
  const g = mesh.geometry;
  if (!g.boundingSphere) g.computeBoundingSphere();
  const extra: Batch['extra'] = [];
  for (const k in g.attributes) { const a = g.attributes[k]; if ((a as THREE.InstancedBufferAttribute).isInstancedBufferAttribute) extra.push({ attr: a as THREE.InstancedBufferAttribute, src: new Float32Array(0) }); }
  if (mesh.instanceColor) extra.push({ attr: mesh.instanceColor, src: new Float32Array(0) });
  const b: Batch = { mesh, src: new Float32Array(0), extra, n: 0, ver: -1, sph: new Float32Array(0), order: new Int32Array(0), view: 0, shadow: 0, r0: g.boundingSphere!.radius, c0: g.boundingSphere!.center.clone() };
  // the main pass draws the view set; the sun's shadow pass the view set and the casters; any other camera all
  mesh.onBeforeRender = (_r, _s, cam) => { mesh.count = cam === mainCam ? b.view : b.n; };
  mesh.onBeforeShadow = (_r, _o, cam) => { mesh.count = cam === mainCam ? b.shadow : b.n; };
  mesh.onAfterRender = () => { mesh.count = b.n; };
  mesh.onAfterShadow = () => { mesh.count = b.n; };
  mesh.userData.laneP = true;
  batches.push(b);
  return b;
}

/** Sets this frame's view frustum and seen region for `cam` (exported for tests). */
export function setView(cam: THREE.Camera, shadowFar: number): void {
  view.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), cam.coordinateSystem, cam.reversedDepth);
  for (let i = 0; i < 6; i++) seen[i].copy(view.planes[i]);
  // the shadow distance: three's cascades end at shadow.camera.far along the view direction
  const f = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld), p = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
  seen[6].normal.copy(f).negate(); seen[6].constant = f.dot(p) + shadowFar;
}

/** Leaves out of this frame's shadow pass the casters whose shadow cannot be seen; puts them back after it. */
function hideCasters(): void {
  let out = 0;
  for (const m of casters) {
    if (!m.castShadow || !m.visible || !m.parent) continue;
    const sk = m as unknown as THREE.SkinnedMesh;
    const bs = sk.isSkinnedMesh ? sk.boundingSphere : m.geometry.boundingSphere;
    if (!bs) continue;
    _s.copy(bs).applyMatrix4(m.matrixWorld);
    if (!shadowSeen(_s.center.x, _s.center.y, _s.center.z, _s.radius + MARGIN)) { m.castShadow = false; hidden.push(m); out++; }
  }
  cullStats.castersOut = out; cullStats.casters = casters.length;
}
function restoreCasters(): void { for (const m of hidden) m.castShadow = true; hidden.length = 0; }

/**
 * Creatures, people and the hunter are skinned meshes built with frustumCulled = false (rigs.ts, src/chars), as a
 * pose moves their vertices off the rest shape. Each gets a fixed bounding sphere instead: its rest shape's, grown
 * by half and by 1.5 m, which holds any pose (a lunge, a rear, a death roll turns the body about a point inside it).
 */
function scan(scene: THREE.Scene): void {
  const list: THREE.Mesh[] = [];
  const visit = (o: THREE.Object3D): void => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && !m.frustumCulled && !m.userData.lanePBound && m.bindMode === THREE.AttachedBindMode) {
      m.userData.lanePBound = true;
      const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const s = g.boundingSphere!.clone();   // attached bind mode: rest vertices are mesh-local as they stand
      s.radius = s.radius * 1.5 + 1.5;
      m.boundingSphere = s; m.frustumCulled = true;
    }
    const mm = o as THREE.Mesh;
    if (mm.isMesh && !(mm as THREE.InstancedMesh).isInstancedMesh && mm.frustumCulled && (mm.castShadow || hidden.includes(mm))) {
      if (!mm.geometry.boundingSphere) mm.geometry.computeBoundingSphere();
      list.push(mm);
    }
    for (const c of o.children) visit(c);
  };
  for (const c of scene.children) visit(c);
  casters = list;
}

/**
 * Hook for creature builders (beasts.ts): the index range from `furFrom` to the end of `mesh`'s geometry is fur
 * (locks a centimetre wide). The far sun cascade (texels ~9 cm, then filtered) cannot resolve them, so there the
 * body is drawn without them; the main pass and the near cascade are untouched.
 *   const furFrom = (R as unknown as { idx: number[] }).idx.length;   // before the first tuft
 *   ...; const mesh = R.build(mat); furShadowLod(mesh, furFrom);
 */
export function furShadowLod(mesh: THREE.Mesh, furFrom: number): void {
  const g = mesh.geometry, keep = { start: 0, count: Infinity };
  mesh.onBeforeShadow = (_r, _o, _c, shadowCam) => {
    if (!sunShadow || shadowCam !== sunShadow.getCamera(1)) return;
    keep.start = g.drawRange.start; keep.count = g.drawRange.count;
    g.setDrawRange(0, Math.min(furFrom, keep.count));
  };
  mesh.onAfterShadow = (_r, _o, _c, shadowCam) => { if (sunShadow && shadowCam === sunShadow.getCamera(1)) g.setDrawRange(keep.start, keep.count); };
}

/**
 * Installs all of the above on gfx: instanced batches under `batchRoots` are culled per instance, every other
 * caster by its shadow, rigs by a pose-proof sphere. Call once, after the world is built (World.build).
 */
export function installCulling(gfx: Gfx, batchRoots: THREE.Object3D[]): void {
  mainCam = gfx.camera;
  for (const r of batchRoots) r.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (!m.isInstancedMesh || m.frustumCulled) return;
    const g = m.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (tris >= MIN_TRIS) registerBatch(m);
  });
  const sun = gfx.sun as unknown as THREE.Light & { shadow: { camera: THREE.OrthographicCamera; getCamera(i: number): THREE.Camera } };
  sunShadow = sun.shadow;
  let tick = 0;
  const r = gfx.renderer, sm = r.shadowMap, smRender = sm.render.bind(sm);
  // casters are left out just for the sun's pass of the main render, and put back right after it
  sm.render = (lights, scene, camera) => {
    const mine = camera === mainCam && sun.castShadow;
    if (mine) hideCasters();
    try { smRender(lights, scene, camera); } finally { if (mine) restoreCasters(); }
  };
  // (WebGLRenderer calls a scene's onBeforeRender with (renderer, scene, camera, renderTarget) after updating the matrices, before shadows)
  const prev = gfx.scene.onBeforeRender as unknown as (...a: unknown[]) => void;
  gfx.scene.onBeforeRender = ((renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, target: unknown) => {
    prev.call(gfx.scene, renderer, scene, camera, target);
    if (camera !== mainCam) return;
    if (tick++ % 30 === 0) scan(gfx.scene);   // enemies, riders and mounts come and go
    const cam = camera as THREE.PerspectiveCamera;
    let moved = forceNext || !_lastCam.equals(cam.matrixWorld) || !_lastProj.equals(cam.projectionMatrix);
    for (const b of batches) if (b.mesh.instanceMatrix.version !== b.ver) moved = true;
    if (!moved) return;
    forceNext = false; _lastCam.copy(cam.matrixWorld); _lastProj.copy(cam.projectionMatrix);
    setView(cam, Math.min(sun.shadow.camera.far, cam.far));
    cullStats.frames++; cullStats.view = 0; cullStats.shadow = 0; cullStats.total = 0;
    for (const b of batches) cullBatch(b);
  }) as unknown as typeof gfx.scene.onBeforeRender;
}
