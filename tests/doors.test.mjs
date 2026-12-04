// Hinged doors: the swing rules (src/world/swing.ts). docs/V2-PLAN.md lane C step 5, stage 2 step 1.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const S = () => load('/src/world/swing.ts');
// a door in a wall along x: hinge at the origin, the leaf 1.1 m along +x, its front toward +z
const leaf = (yaw = 0) => ({ hx: 0, hz: 0, yaw, w: 1.1, t: 0.07 });

test('a door opens away from whoever opens it', async () => {
  const { awayFrom, SWING } = await S();
  const latch = (l, a, x, z) => Math.hypot(l.hx + Math.cos(l.yaw + a) * l.w - x, l.hz - Math.sin(l.yaw + a) * l.w - z);
  for (const yaw of [0, 1.1, -2.6, Math.PI / 2]) {
    const l = leaf(yaw), c = Math.cos(yaw), s = Math.sin(yaw);
    // someone in front of the doorway's middle, and someone behind it
    for (const side of [1, -1]) {
      const x = c * 0.55 + s * side * 1.2, z = -s * 0.55 + c * side * 1.2;
      const a = awayFrom(l, x, z);
      assert.equal(Math.abs(a), SWING.open);
      assert.ok(latch(l, a, x, z) > latch(l, 0, x, z) + 0.5, `yaw ${yaw} side ${side}: the leaf swings away`);
    }
  }
});

test('the swing eases and arrives', async () => {
  const { ease, SWING } = await S();
  let a = 0, t = 0; const steps = [];
  while (a !== SWING.open && t < 5) { const n = ease(a, SWING.open, 1 / 60); steps.push(n - a); a = n; t += 1 / 60; }
  assert.equal(a, SWING.open, 'opens fully');
  assert.ok(t > 0.35 && t < 1.2, `opens in ${t.toFixed(2)} s`);
  assert.ok(steps[0] > steps[steps.length - 2], 'fast at first, slow at the end');
  let b = SWING.open, u = 0;
  while (b !== 0 && u < 5) { b = ease(b, 0, 1 / 60); u += 1 / 60; }
  assert.equal(b, 0, 'shuts fully'); assert.ok(u > t, 'shutting is gentler than opening');
});

test('a leaf never turns into a body in its path, and may turn away from one', async () => {
  const { sweeps, SWING } = await S();
  const l = leaf(0), r = 0.35;
  // a body behind the door, half a metre out, in the path of a swing toward the back (+a)
  const bx = 0.7, bz = -0.6;
  let a = 0, held = false;
  for (let i = 0; i < 200; i++) { const n = Math.min(SWING.open, a + 0.02); if (sweeps(l, a, n, bx, bz, r)) { held = true; break; } a = n; }
  assert.ok(held, 'the leaf holds before it reaches the body');
  assert.equal(sweeps(l, a, a - 0.05, bx, bz, r), false, 'it may still swing back, away from the body');
  // a body standing clear of the swing never stops it
  assert.equal(sweeps(l, 0.5, 0.6, 3, 3, r), false);
});

test('walking at a shut door from close by, across its doorway, presses it', async () => {
  const { pressing } = await S();
  const l = leaf(0);
  assert.equal(pressing(l, 0.55, 1.0, 0, -1), true, 'straight at it from the front');
  assert.equal(pressing(l, 0.55, -1.0, 0, 1), true, 'straight at it from the back');
  assert.equal(pressing(l, 0.55, 1.0, 0, 1), false, 'walking away');
  assert.equal(pressing(l, -0.6, 0.4, 1, 0), false, 'walking along the wall');
  assert.equal(pressing(l, 0.55, 3.0, 0, -1), false, 'too far off');
});
