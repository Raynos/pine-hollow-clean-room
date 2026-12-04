// No rig is built with NaN in it (docs/REVIEW-R2-INTERIM.md: three "computeBoundingSphere():
// Computed radius is NaN" errors on every load). They were the three horses in the world (the
// hunter's and two hunters'): a furless mount's neck coat took its crest length as ridge / body
// fur, 0 / 0, so the locks along the crest were laid at NaN. Every mount and every beast is built
// here and its every vertex checked.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('every mount and beast rig has finite vertices', async () => {
  // the skin materials make textures: give three.js a document that loads nothing (as tests/forestworld.mjs)
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const B = await load('/src/world/beasts.ts');
  const rigs = [['horse', B.buildMount('horse')], ['elk', B.buildMount('elk')], ['ram', B.buildMount('ram')]];
  for (const k of ['WOLF', 'BOAR', 'STAG', 'KING', 'BEAR']) rigs.push([k, B.buildBeast(B[k], [0.3, 0.25, 0.2])]);
  const bad = [];
  for (const [k, r] of rigs) {
    const g = r.mesh.geometry, a = g.getAttribute('position').array;
    let n = 0; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) n++;
    if (n) bad.push(`${k}: ${n / 3} vertices of ${a.length / 3}`);
    g.computeBoundingSphere();
    if (!Number.isFinite(g.boundingSphere.radius)) bad.push(`${k}: bounding sphere ${g.boundingSphere.radius}`);
  }
  assert.deepEqual(bad, []);
});
