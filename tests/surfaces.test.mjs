// Every surface a shot strikes reaches the fx call with its point, its normal and its tag (lane
// R4-B): the world's wood, stone, metal, leaf and ground (earth) by the collider's tag, a river's or
// a pond's surface as water (not the bed under it), and a creature as flesh. Bullets (hitscan) and
// arrows (flown shots) both. What fx.impact draws for each is the lead's: see src/fx/fx.ts impact.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { stubDom } from '../scripts/canvas-stub.mjs';

after(unload);

async function rig() {
  stubDom();
  const THREE = await load('three');
  const { Arsenal } = await load('/src/game/arsenal.ts');
  const { WEAPONS } = await load('/src/game/data/index.ts');
  const calls = [], hooks = [];
  const fx = { impact: (p, n, s) => calls.push({ s, p: p.clone(), n: n.clone() }), tracerLine() {}, burst() {}, glow() {}, smoke() {}, light() {} };
  // a world of one wall 10 m down -z, tagged as the test asks; water over z < -20 at y 0 where asked
  let tag = 'wood', water = false;
  const physics = {
    raycast(o, d, max) {
      if (d.z >= 0) return null;
      const t = (o.z + 10) / -d.z;
      if (t < 0 || t > max) return null;
      return { dist: t, point: new THREE.Vector3().copy(o).addScaledVector(d, t), normal: new THREE.Vector3(0, 0, 1), tag, collider: 1 };
    },
  };
  const surfaceOf = (t) => (t === 'wood' || t === 'stone' || t === 'metal' || t === 'leaf' ? t : 'ground');
  const a = Object.create(Arsenal.prototype);
  Object.assign(a, { physics, fx, surfaceOf, targets: null, clearTo: 0, drawnFrom: new THREE.Vector3(), nearShot: false, waterY: (x, z) => (water && z < -4 ? 0 : -Infinity), onWorldHit: (p, s, n) => hooks.push({ s, n: n.clone() }), shots: [] });
  return { THREE, a, calls, hooks, WEAPONS, set: (t, w) => { tag = t; water = w; calls.length = 0; hooks.length = 0; } };
}

test('a bullet: each world tag, a pond and a creature reach fx.impact with point, normal and tag', async () => {
  const { THREE, a, calls, hooks, WEAPONS, set } = await rig();
  const eye = new THREE.Vector3(0, 1.6, 0), d = new THREE.Vector3(0, -0.1, -1).normalize();
  for (const [t, want] of [['wood', 'wood'], ['stone', 'stone'], ['metal', 'metal'], ['leaf', 'leaf'], ['ground', 'ground']]) {
    set(t, false);
    a.hitscan(WEAPONS.rifle, eye, d, 1, [1, 1, 1], 100);
    assert.equal(calls.length, 1, `${t}: one impact`);
    assert.equal(calls[0].s, want);
    assert.ok(Math.abs(calls[0].p.z + 10) < 1e-6 && calls[0].n.z === 1, `${t}: at the wall, its normal`);
    assert.deepEqual(hooks.map((h) => h.s), [want], `${t}: the hook too`);
  }
  // the wall stands in a pond: the shot goes into the water 4 m short of it, and the bed is not chipped
  set('ground', true);
  a.hitscan(WEAPONS.rifle, eye, new THREE.Vector3(0, -0.3, -1).normalize(), 1, [1, 1, 1], 100);
  assert.deepEqual(calls.map((c) => c.s), ['water']);
  assert.ok(Math.abs(calls[0].p.y) < 0.01 && calls[0].n.y === 1, 'on the surface, facing up');
  // a creature in the way
  set('wood', false);
  a.targets = { raycast: () => ({ enemy: 1, part: 'body', dist: 5, point: { x: 0, y: 1.1, z: -5 } }), damage: () => false, splash: () => 0 };
  a.hitscan(WEAPONS.rifle, eye, d, 1, [1, 1, 1], 100);
  assert.deepEqual(calls.map((c) => c.s), ['flesh']);
  assert.ok(calls[0].n.dot(d) < -0.99, 'facing back along the shot');
  a.targets = null;
});

test('an arrow: a pond is struck once, the bed under it not at all; a wall by its tag; a creature as flesh', async () => {
  const { THREE, a, calls, WEAPONS, set } = await rig();
  const bow = WEAPONS.bow;
  const fly = (dir) => {
    const s = { alive: false, def: bow, pos: new THREE.Vector3(), vel: new THREE.Vector3(), mesh: null, age: 0, mult: 1, pierce: 0, visOff: new THREE.Vector3(), last: null, stuck: 0, glow: false, clear: 0, nearE: null, nearAt: 0, nearPt: { x: 0, y: 0, z: 0 }, wet: false };
    a.shots = [s];
    s.alive = true; s.pos.set(0, 1.6, 0); s.vel.copy(dir).normalize().multiplyScalar(bow.velocity);
    for (let i = 0; i < 120 && s.alive; i++) a.updateShots(1 / 60);
  };
  set('stone', false); fly(new THREE.Vector3(0, 0, -1));
  assert.deepEqual(calls.map((c) => c.s), ['stone']);
  set('ground', true); fly(new THREE.Vector3(0, -0.25, -1));
  assert.deepEqual(calls.map((c) => c.s), ['water']);
  set('wood', false);
  a.targets = { raycast: (ox, oy, oz, dx, dy, dz, max) => (oz > -5 && oz + dz * max <= -5 ? { enemy: 1, part: 'weak', dist: (oz + 5) / -dz, point: { x: 0, y: oy, z: -5 } } : null), damage: () => false, splash: () => 0 };
  fly(new THREE.Vector3(0, 0, -1));
  assert.deepEqual(calls.map((c) => c.s), ['flesh']);
});
