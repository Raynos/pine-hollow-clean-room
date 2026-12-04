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
