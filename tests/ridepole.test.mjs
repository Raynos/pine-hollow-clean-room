// Lane W: the green pole on underground rides (docs/REVIEW-R3-INTERIM.md, broken item 1). On the deep
// lift or the Glimmer cart the hunter's floor probe found nothing in reach under her and took the
// terrain's height, the surface 60 to 230 m overhead; the cloak keeps its hem above the floor, so the
// hem was pulled up to the surface: a column from her head to the top of the picture.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('under the ground with no floor in reach, the hunter\'s cloak hangs from her, not up to the surface', async () => {
  // the avatar draws its contact shadow on a canvas: a stand-in is enough here
  globalThis.document ??= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
  const THREE = await load('three');
  const { Avatar, floorProbe } = await load('/src/game/avatar.ts');
  // the deep lift's cage at 154 m under the forest floor (17 m up): the ray under her finds nothing
  const surface = 17, feet = new THREE.Vector3(40, -154.2, 55);
  const probe = floorProbe(() => null, () => surface, (_x, _z, n) => n.set(0, 1, 0));
  assert.ok(probe(feet.x, feet.z, feet.y) < feet.y, 'no floor known: one below her, not the surface over her');
  // on open ground with nothing in reach (a long fall) the terrain is still the floor
  assert.equal(probe(0, 0, 40), surface);
  // a deck found under her is the floor
  assert.equal(floorProbe(() => 3.2, () => surface, () => {})(0, 0, 3.25), 3.2);
  const av = new Avatar({ ground: probe });
  const pose = { speed: 0, moveYaw: 0, grounded: true, crouch: false, swimming: false, vy: 0, stride: 0, ride: 'sit' };
  for (let i = 0; i < 90; i++) { feet.y += 0.05; av.update(1 / 30, feet, 0, pose, false); }
  const p = av.cloak.mesh.geometry.getAttribute('position');
  let hi = -Infinity; for (let i = 0; i < p.count; i++) hi = Math.max(hi, p.getY(i));
  assert.ok(hi < feet.y + 2, `the cloak reaches ${(hi - feet.y).toFixed(1)} m over her feet`);
});
