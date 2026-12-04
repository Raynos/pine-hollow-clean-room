// Lane U: the leaves' sight line looks ahead along the hunter's way (src/game/stage.ts sightPoint).
// The fade (src/core/gfx.ts nearFade, mirrored below) thins leaves in a cone from the lens to the
// sight point, and lets go of the last part of it (from 0.82 of the way). At a gallop the arm is
// about 5.6 m, so the last metre before the rider's chest was spared: lane R's camera bot saw leaves
// over the rider at a gallop. With the point carried ahead the rider sits in the thinned part.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The share of a leaf's fragments the fade drops (gfx.ts nearFade's sight-line term, w = 1). */
function thinned(cam, sight, p) {
  const sl = [sight.x - cam.x, sight.y - cam.y, sight.z - cam.z], L = sl[0] ** 2 + sl[1] ** 2 + sl[2] ** 2;
  const d = [p.x - cam.x, p.y - cam.y, p.z - cam.z];
  const t = Math.min(1, Math.max(0, (d[0] * sl[0] + d[1] * sl[1] + d[2] * sl[2]) / L));
  const r = Math.hypot(d[0] - sl[0] * t, d[1] - sl[1] * t, d[2] - sl[2] * t), k = 0.3 + 0.75 * t;
  return t < 0.94 ? (1 - smooth(0.55 * k, k, r)) * (1 - smooth(0.82, 0.94, t)) : 0;
}

test('at a gallop the leaves right by the rider are thinned; standing, the point is her chest', async () => {
  const { sightPoint, SIGHT } = await load('/src/game/stage.ts');
  const feet = { x: 0, y: 0, z: 0 };
  // standing still: the chest, as before
  const still = sightPoint({ x: 0, y: 0, z: 0 }, feet, { x: 0, y: 0, z: 0 }, false);
  assert.deepEqual([still.x, still.y, still.z], [0, SIGHT.chest, 0]);
  // galloping north at 9 m/s, the lens 5.6 m behind and 1.1 m over the rider's chest (the mounted arm)
  const v = { x: 0, y: 0, z: -9 }, chest = { x: 0, y: SIGHT.saddle, z: 0 };
  const cam = { x: 0, y: chest.y + 1.1, z: 5.6 };
  const old = chest, now = sightPoint({ x: 0, y: 0, z: 0 }, feet, v, true);
  assert.ok(now.z < -1.5, `the point is ahead of her (${now.z.toFixed(2)})`);
  // leaves within 0.35 m of the line from the lens to her chest, over the last metre before her
  let a = 0, b = 0, n = 0;
  for (let s = 0; s <= 10; s++) for (let q = 0; q < 8; q++) {
    const z = 1 - s * 0.1, f = 1 - z / cam.z;   // along the lens-to-chest line
    const ang = (q / 8) * Math.PI * 2, px = Math.cos(ang) * 0.35, py = Math.sin(ang) * 0.35;
    const p = { x: px, y: cam.y + (chest.y - cam.y) * f + py, z };
    a += thinned(cam, old, p); b += thinned(cam, now, p); n++;
  }
  a /= n; b /= n;
  assert.ok(b > 0.7, `with the point ahead, ${(100 * b).toFixed(0)}% of those leaves thinned`);
  assert.ok(b > a + 0.3, `more than before (${(100 * a).toFixed(0)}% -> ${(100 * b).toFixed(0)}%)`);
});
