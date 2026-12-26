// The frame budget's guards (docs/PERF.md). What can be counted without a browser:
//   - the tree models' triangles per LOD (src/world/treegen.ts), which every forest view multiplies by
//     hundreds of instances;
//   - the culling in src/world/lod.ts: every instance in view is drawn, every caster whose shadow can reach
//     the view is in the shadow pass, nothing is lost, and nothing behind the camera is drawn.
// The whole-frame budget (calls and triangles per camera and tier) needs the browser: scripts/perf.sh exits 1
// when a forest camera is over it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { load, unload } from './load.mjs';

after(unload);

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;

test('the site depth pass shares opaque faces without dropping or duplicating a caster',async()=>{
  const {batchStatic}=await load('/src/world/batch.ts');
  const {LAYER_SHADOW}=await load('/src/world/lod.ts');
  const root=new THREE.Group();
  for(let i=0;i<5;i++) {
    const material=new THREE.MeshStandardMaterial({side:i===2?THREE.DoubleSide:THREE.FrontSide,alphaTest:i===3?0.8:0});
    const mesh=new THREE.Mesh(new THREE.BoxGeometry().translate(i*2,0,0),material);
    mesh.castShadow=i!==4;
    root.add(mesh);
  }
  const batch=batchStatic([root],'test',{shareDepth:true});
  const main=batch.children.filter(m=>m.layers.isEnabled(0));
  const depth=batch.children.filter(m=>m.layers.isEnabled(LAYER_SHADOW));
  assert.equal(main.length,5);
  assert.equal(main.filter(m=>m.castShadow).length,1,'alpha-tested geometry keeps its own material');
  assert.equal(depth.length,2,'one draw per winding');
  assert.ok(depth.every(m=>m.castShadow && !m.layers.isEnabled(0)));
  assert.equal(depth.reduce((n,m)=>n+tris(m.geometry),0),36);
  assert.equal(main.reduce((n,m)=>n+tris(m.geometry),0),60);
});

// Triangles per instance, bark + leaf, as built at the base of lane P (seeds as src/world/forest.ts builds
// them). A model may grow a little (10 %); past that, its LOD rings and the budget have to be looked at again.
// (The lead raised pine and birch from 655/113 and 629/92 when their crowns were rebuilt as many small masses.)
const TREES = {
  pine: [1403, 161], spruce: [7745, 931], birch: [1073, 120],
};

test('tree models stay within their triangle budget per LOD', async () => {
  const t = await load('/src/world/treegen.ts');
  const build = { pine: t.buildPine, spruce: t.buildSpruce, birch: t.buildBirch };
  ['pine', 'spruce', 'birch'].forEach((name, sp) => {
    for (let v = 0; v < 2; v++) for (let lod = 0; lod < 2; lod++) {
      const m = build[name](sp * 31 + v * 7 + 3, lod);
      const n = tris(m.bark) + tris(m.leaf);
      assert.ok(n <= TREES[name][lod] * 1.1, `${name} variant ${v} LOD ${lod}: ${n} triangles, budget ${TREES[name][lod]}`);
    }
  });
});

test('culling draws every instance in view and every shadow that can reach it, and nothing else', async () => {
  const lod = await load('/src/world/lod.ts');
  const { SUN_DIR } = await load('/src/core/gfx.ts');
  // a 41 x 41 grid of 1 m boxes, 6 m apart, round a camera at the origin looking north (-z)
  const geo = new THREE.BoxGeometry(1, 2, 1);
  const N = 41, mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), N * N);
  mesh.castShadow = true; mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), pos = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i - 20) * 6, z = (j - 20) * 6; pos.push([x, z]);
    mesh.setMatrixAt(i * N + j, m4.makeTranslation(x, 1, z));
  }
  mesh.instanceMatrix.needsUpdate = true; mesh.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(60, 1.5, 0.12, 900);
  cam.position.set(0, 1.7, 0); cam.rotation.set(-0.1, 0.4, 0, 'YXZ'); cam.updateMatrixWorld(true);
  const b = lod.registerBatch(mesh);
  const SLICES = [[0, 30], [27, 110]];   // two cascades, as three splits a 110 m shadow range
  lod.setView(cam, 110, SLICES);
  lod.cullBatch(b);
  // the drawn buffer is a permutation of the owner's instances
  const at = (k) => { mesh.getMatrixAt(k, m4); return `${m4.elements[12]},${m4.elements[14]}`; };
  const drawn = Array.from({ length: N * N }, (_, k) => at(k));
  assert.equal(new Set(drawn).size, N * N);
  // brute force: three's own sphere test against the view frustum, and a shadow test by marching the light
  const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
  geo.computeBoundingSphere();
  const r = geo.boundingSphere.radius, fwd = new THREE.Vector3(0, 0, -1).transformDirection(cam.matrixWorld);
  const light = SUN_DIR.clone().negate(), s = new THREE.Sphere();
  const inView = new Set(), shadowCan = [new Set(), new Set()];
  for (const [x, z] of pos) {
    s.center.set(x, 1, z); s.radius = r;
    if (f.intersectsSphere(s)) inView.add(`${x},${z}`);
    // march the sphere down the light: does any point of its path lie in the view, in a cascade's slice?
    SLICES.forEach(([a, b], ci) => {
      for (let d = 0; d < 500; d += 0.5) {
        const p = s.center.clone().addScaledVector(light, d), depth = p.clone().sub(cam.position).dot(fwd);
        if (f.intersectsSphere(new THREE.Sphere(p, r)) && depth < b + r && depth > a - r) { shadowCan[ci].add(`${x},${z}`); break; }
      }
    });
  }
  const view = new Set(drawn.slice(0, b.view));
  for (const k of inView) assert.ok(view.has(k), `instance ${k} is in view but not drawn`);
  // a caster batch casts through one shadow-only copy per cascade, each holding what that cascade needs
  assert.equal(b.casc.length, 2);
  b.casc.forEach((c, ci) => {
    const got = new Set(Array.from({ length: c.n }, (_, k) => { c.mesh.getMatrixAt(k, m4); return `${m4.elements[12]},${m4.elements[14]}`; }));
    for (const k of shadowCan[ci]) assert.ok(got.has(k), `instance ${k} can shadow cascade ${ci} but is not in it`);
    assert.ok(c.n < N * N * 0.5, `cascade ${ci} holds ${c.n} of ${N * N}`);
    assert.equal(c.mesh.layers.mask, 1 << lod.LAYER_SHADOW);
  });
  // and each cascade holds little more than it needs (the margin keeps a rim)
  b.casc.forEach((c, ci) => assert.ok(c.n < shadowCan[ci].size * 1.5 + 16, `cascade ${ci}: ${c.n} for ${shadowCan[ci].size}`));
  // and it does cull: the margin keeps a rim, but most of the ring behind the lens is gone
  assert.ok(b.view < inView.size * 1.6, `view set ${b.view} for ${inView.size} in view`);
  // the pass hooks: the main camera draws the view set, any other camera everything
  const other = new THREE.PerspectiveCamera();
  mesh.onBeforeRender(null, null, other); assert.equal(mesh.count, N * N);
  mesh.onAfterRender(); assert.equal(mesh.count, N * N);
  // in the sun's pass the batch itself draws nothing for the main camera: its copies cast
  mesh.onBeforeShadow(null, null, other); assert.equal(mesh.count, N * N);
});

// ---- lane T (docs/PERF.md, round 2)

// the builders paint textures on canvases and load images: give them ones that draw nothing (as tests/realmworld.mjs)
function stubDom() {
  const ctx = (cv) => {
    const img = (w = cv.width, h = cv.height) => ({ data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h });
    const grad = { addColorStop() {} }, fn = new Proxy(function () {}, { apply: () => grad, get: () => undefined });
    const special = { getImageData: (_x, _y, w, h) => img(w, h), createImageData: (w, h) => img(w, h), measureText: () => ({ width: 8 }), canvas: cv };
    return new Proxy({}, { get: (t, k) => (k in special ? special[k] : k in t ? t[k] : fn), set: (t, k, v) => { t[k] = v; return true; } });
  };
  const el = () => { const cv = { addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, width: 1, height: 1, toDataURL: () => '' }; cv.getContext = () => ctx(cv); return cv; };
  if (!globalThis.document?.createElement?.().getContext?.()) globalThis.document = { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis; globalThis.window ??= globalThis;
  globalThis.Image ??= class { constructor() { this.width = 1; this.height = 1; } addEventListener() {} set src(_v) {} };
}
const quiet = async (f) => { const w = console.warn, i = console.info; console.warn = () => {}; console.info = () => {}; try { return await f(); } finally { console.warn = w; console.info = i; } };

test('the giant firs\' far crown is the near one with flat cards: half the triangles, the same cards', async () => {
  const t = await load('/src/world/treegen.ts'), lod = await load('/src/world/lod.ts');
  for (const seed of [11, 23, 37]) {
    const m = t.buildGiant(seed), far = lod.flattenCards(m.leaf);
    assert.ok(far, `giant ${seed}: its crown is not all cards`);
    assert.equal(tris(far) * 2, tris(m.leaf), `giant ${seed}: ${tris(far)} far for ${tris(m.leaf)} near`);
    assert.ok(tris(far) <= 3100, `giant ${seed}: far crown ${tris(far)} triangles, budget 3100`);
    // every far triangle's corners are corners of the near card (the outline is kept)
    const near = new Set(m.leaf.index.array), a = far.index.array;
    for (let i = 0; i < a.length; i++) assert.ok(near.has(a[i]));
  }
  // the cross-fade: the near crown is drawn to the end of the band, the far from its start
  assert.ok(lod.GIANT_FAR[0] < lod.GIANT_FAR[1] && lod.GIANT_FAR[0] >= 100);
});

test('a beast\'s fur locks thin by a stable shuffle beyond 35 m, never below a share', async () => {
  stubDom();
  const lod = await load('/src/world/lod.ts'), B = await load('/src/world/beasts.ts');
  assert.equal(lod.furKeep(10), 1); assert.equal(lod.furKeep(lod.FUR_NEAR), 1);
  let last = 1;
  for (let d = 36; d < 400; d += 7) { const k = lod.furKeep(d); assert.ok(k <= last && k >= lod.FUR_MIN); last = k; }
  // the shuffle is a permutation of whole locks
  const idx = new THREE.BufferAttribute(new Uint16Array(Array.from({ length: 6 + 9 * 50 }, (_, i) => i)), 1);
  assert.equal(lod.shuffleLocks(idx, 6), 50);
  const locks = new Set(); for (let i = 6; i < idx.array.length; i += 9) { const s = idx.array[i]; locks.add(s); for (let k = 1; k < 9; k++) assert.equal(idx.array[i + k], s + k); }
  assert.equal(locks.size, 50);
  // every wild beast's coat is whole locks (so it can thin), and is most of its triangles
  for (const k of ['WOLF', 'BOAR', 'STAG', 'BEAR']) {
    const r = B.buildBeast(B[k], [0.3, 0.25, 0.2]);
    assert.ok(r.mesh.userData.furLocks * 9 > tris(r.mesh.geometry) * 3 * 0.5, `${k}: ${r.mesh.userData.furLocks} locks`);
  }
  // the King is bare wood with a beard of lichen: few locks, still whole ones
  { const r = B.buildBeast(B.KING, [0.3, 0.25, 0.2]); assert.ok(r.mesh.userData.furLocks > 200 && r.mesh.userData.furLocks * 9 < tris(r.mesh.geometry) * 3 * 0.5, `KING: ${r.mesh.userData.furLocks} locks`); }
});

test('far ground is a quarter of the triangles, and the near ground slides onto exactly that surface', async () => {
  stubDom();
  const { Terrain, LOD_CH, LOD_NEAR, LOD_FAR } = await load('/src/world/terrain.ts');
  const bm = quiet(() => new Terrain()).then((t) => t.group.children[0]);
  const m = await bm, g = m.geometry, info = m._geometryInfo;
  assert.ok(m.isBatchedMesh && LOD_CH % 2 === 0 && LOD_NEAR < LOD_FAR);
  const n = info.length / 2, sum = (a) => a.reduce((s, i) => s + i.indexCount / 3, 0);
  const fine = sum(info.slice(0, n)), coarse = sum(info.slice(n)), all = (330 * 2) ** 2 / 2;   // 2 m quads over 660 m, 2 triangles each
  assert.equal(fine, all);
  assert.ok(coarse <= all / 4 * 1.3, `half density: ${coarse} triangles for ${all}`);   // a quarter, and the skirts
  // the half-density surface, as Terrain.heightAt cuts 4 m quads (its corners are the ground's own vertices)
  const S = 4, H = (x, z) => Terrain.heightAt(x, z);
  const coarseAt = (x, z) => {
    const x0 = Math.floor((x + 330) / S) * S - 330, z0 = Math.floor((z + 330) / S) * S - 330, u = (x - x0) / S, v = (z - z0) / S;
    const ha = H(x0, z0), hb = H(x0 + S, z0), hc = H(x0, z0 + S), hd = H(x0 + S, z0 + S);
    return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
  };
  const p = g.attributes.position.array, my = g.attributes.aMorphY.array;
  let worst = 0;
  for (const gi of info.slice(0, n)) for (let k = gi.vertexStart; k < gi.vertexStart + gi.vertexCount; k += 7) {
    const x = p[k * 3], z = p[k * 3 + 2];
    if (Math.abs(x) >= 330 || Math.abs(z) >= 330) continue;
    worst = Math.max(worst, Math.abs(my[k] - coarseAt(x, z)));
  }
  assert.ok(worst < 1e-3, `a slid vertex is ${worst} m off the half-density surface`);
});

test('the canopy town and the sites draw one batch per material, every triangle kept, the town in chunks', async () => {
  stubDom();
  await quiet(async () => {
    const { Physics } = await load('/src/core/physics.ts'), { Lamps } = await load('/src/world/lamps.ts');
    const { batchStatic } = await load('/src/world/batch.ts');
    const ph = await Physics.create(), lamps = new Lamps(3);
    const sum = (root, f) => { let n = 0; root.traverse((o) => { n += f(o); }); return n; };
    const meshTris = (o) => (o.isMesh && !o.isBatchedMesh ? tris(o.geometry) : 0);
    const check = (roots, name, opts, maxParts) => {
      const before = roots.reduce((n, r) => n + sum(r, meshTris), 0);
      const mats = new Set(); roots.forEach((r) => r.traverse((o) => { if (o.isMesh) mats.add(o.material); }));
      // Shoot at real surface triangles from their outward normal. The same
      // first hit must survive batching, including the meshes left animated.
      const rays = [];
      for (const root of roots) {
        root.updateMatrixWorld(true);
        root.traverse(o => {
          if (!o.isMesh || !o.geometry.index || rays.length >= 16) return;
          const p = o.geometry.attributes.position, idx = o.geometry.index;
          const at = i => new THREE.Vector3().fromBufferAttribute(p, idx.getX(i)).applyMatrix4(o.matrixWorld);
          const a = at(0), b = at(1), c = at(2), n = THREE.Triangle.getNormal(a,b,c,new THREE.Vector3());
          if (n.lengthSq() < 0.9) return;
          const origin = a.add(b).add(c).multiplyScalar(1/3).addScaledVector(n,1.5);
          const ray = new THREE.Raycaster(origin,n.negate(),0,4);
          const hit = ray.intersectObjects(roots,true)[0];
          if (hit) rays.push({ray,before:hit.distance});
        });
      }
      const g = batchStatic(roots, name, opts);
      g.updateMatrixWorld(true);
      assert.ok(rays.length >= 4, name + ': representative world rays');
      for (const {ray,before} of rays) {
        const hit = ray.intersectObjects([...roots,g],true)[0];
        assert.ok(hit && Math.abs(hit.distance-before)<0.0001, name + ': nearest surface after batching');
      }
      const left = roots.reduce((n, r) => n + sum(r, meshTris), 0);
      let parts = 0, batches = 0, got = 0;
      g.traverse((o) => {
        if (!o.isBatchedMesh) return;
        batches++; parts += o.userData.parts; got += o.geometry.index.count / 3;   // the parts fill the buffer exactly
      });
      assert.equal(got + left, before, `${name}: ${got} batched + ${left} left of ${before} triangles`);
      assert.ok(batches <= mats.size, `${name}: ${batches} batches for ${mats.size} materials`);
      assert.ok(parts <= maxParts, `${name}: ${parts} parts, budget ${maxParts}`);
      return { batches, parts, left };
    };
    const C = await load('/src/world/canopy.ts');
    const town = check([C.buildCanopy(ph, lamps)], 'canopy:batch', { chunk: { cell: 24, min: 3000 } }, 450);
    assert.equal(town.left, 0, 'the whole town is batched');
    assert.ok(town.parts > 150, `the town is cut into ${town.parts} parts`);
    const S = await load('/src/world/sites.ts'), S2 = await load('/src/world/sites2.ts');
    const sites = check([S.buildSites(ph, lamps), S2.buildSites2(ph, lamps, [])], 'sites:batch', {}, 260);
    // doors and the mill wheel move: they stay meshes of their own
    assert.ok(sites.left > 0);
  });
});
