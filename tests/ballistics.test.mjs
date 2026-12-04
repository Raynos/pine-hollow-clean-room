// Shots land where the crosshair is (docs/V2-PLAN.md pillar 2, "Aim on a trackpad"): fired from
// the muzzle, converging on the crosshair's hit point, zeroed out to 30 m in first and third person,
// and a near miss on a weak point counts as a body hit. src/game/ballistics.ts.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const v = (x, y, z) => ({ x, y, z });
const unit = (a) => { const l = Math.hypot(a.x, a.y, a.z); return v(a.x / l, a.y / l, a.z / l); };
/** Distance from point p to the line through o along unit d. */
const lineDist = (o, d, p) => { const px = p.x - o.x, py = p.y - o.y, pz = p.z - o.z, t = px * d.x + py * d.y + pz * d.z; return Math.hypot(px - d.x * t, py - d.y * t, pz - d.z * t); };
/** Fly an arrow (the arsenal's 1/120 s steps, gravity only) and return its height where it reaches the target's horizontal distance. */
function flyTo(muzzle, dir, speed, gravity, target) {
  const p = { ...muzzle }, vel = v(dir.x * speed, dir.y * speed, dir.z * speed);
  const D = Math.hypot(target.x - muzzle.x, target.z - muzzle.z), h = 1 / 120;
  for (let i = 0; i < 2000; i++) {
    const before = Math.hypot(p.x - muzzle.x, p.z - muzzle.z);
    vel.y -= 9.81 * gravity * h;
    const nx = p.x + vel.x * h, ny = p.y + vel.y * h, nz = p.z + vel.z * h;
    const after = Math.hypot(nx - muzzle.x, nz - muzzle.z);
    if (after >= D) { const k = (D - before) / (after - before); return p.y + (ny - p.y) * k; }
    p.x = nx; p.y = ny; p.z = nz;
  }
  return NaN;
}

// First person: the eye, the view straight ahead (-z) and a little down, the rifle's muzzle low and right.
const FP = { cam: v(0, 1.62, 0), eye: v(0, 1.62, 0), fwd: unit(v(0, -0.03, -1)), muzzle: v(0.16, 1.47, -0.55) };
// Third person: the camera 3.5 m back over the right shoulder, the muzzle in the hunter's hands.
const TP = { cam: v(0.62, 1.95, 3.5), eye: v(0, 1.62, 0), fwd: unit(v(-0.012, -0.05, -1)), muzzle: v(0.26, 1.4, -0.75) };

for (const [name, V] of [['first person', FP], ['third person', TP]]) {
  test(`bullets converge on the crosshair's hit point at 10, 20 and 30 m (${name})`, async () => {
    const B = await load('/src/game/ballistics.ts');
    const start = B.rayStart(V.cam, V.fwd, V.eye, v(0, 0, 0)), aim = v(0, 0, 0), d = v(0, 0, 0);
    for (const dist of [10, 20, 30, 60]) {
      B.zeroPoint(start, V.fwd, dist, false, aim);
      B.launchDir(V.muzzle, aim, 640, 0.12, d);
      assert.ok(lineDist(V.muzzle, d, aim) < 1e-9, `${dist} m`);
      // and the crosshair hit point is where the crosshair is: on its ray, `dist` out
      assert.ok(lineDist(start, V.fwd, aim) < 1e-9);
    }
  });

  test(`arrows drop into the crosshair's hit point out to 30 m, full and half draw (${name})`, async () => {
    const B = await load('/src/game/ballistics.ts');
    const start = B.rayStart(V.cam, V.fwd, V.eye, v(0, 0, 0)), aim = v(0, 0, 0), d = v(0, 0, 0);
    for (const speed of [72, 72 * 0.725, 150]) for (const dist of [10, 20, 30]) {
      B.zeroPoint(start, V.fwd, dist, true, aim);
      B.launchDir(V.muzzle, aim, speed, speed === 150 ? 0.25 : 1, d);
      const y = flyTo(V.muzzle, d, speed, speed === 150 ? 0.25 : 1, aim);
      assert.ok(Math.abs(y - aim.y) < 0.03, `${name} ${speed} m/s at ${dist} m: ${(y - aim.y).toFixed(3)} m off`);
    }
  });
}

test('beyond 30 m an arrow is zeroed at 30 m and falls below the crosshair', async () => {
  const B = await load('/src/game/ballistics.ts');
  const V = FP, start = B.rayStart(V.cam, V.fwd, V.eye, v(0, 0, 0)), aim = v(0, 0, 0), far = v(0, 0, 0), d = v(0, 0, 0);
  B.zeroPoint(start, V.fwd, 50, true, aim);
  assert.ok(Math.abs(Math.hypot(aim.x - start.x, aim.y - start.y, aim.z - start.z) - 30) < 1e-9, 'aimed at the 30 m point');
  B.launchDir(V.muzzle, aim, 72, 1, d);
  B.aimPoint(start, V.fwd, 50, far);
  const y = flyTo(V.muzzle, d, 72, 1, far);
  assert.ok(y < far.y - 0.1, 'below the crosshair at 50 m');
});

test('the third-person crosshair ray starts where it passes the hunter, never behind them', async () => {
  const B = await load('/src/game/ballistics.ts');
  const s = B.rayStart(TP.cam, TP.fwd, TP.eye, v(0, 0, 0));
  assert.ok(Math.abs(s.z - TP.eye.z) < 0.1, 'level with the hunter');
  const f = B.rayStart(FP.cam, FP.fwd, FP.eye, v(0, 0, 0));
  assert.deepEqual(f, FP.cam, 'first person: the eye itself');
});

test('a near miss within 0.7 m of a weak point at range is a body hit; a wide miss is a miss', async () => {
  const B = await load('/src/game/ballistics.ts');
  const o = v(0, 1.6, 0), d = v(0, 0, -1);
  const head = [v(0, 1.6 + 0.18 + 0.6, -20)], r = [0.18];   // 0.6 m clear of the head's surface, 20 m out
  const hit = B.nearMissOf(o, d, 40, head, r);
  assert.ok(hit && Math.abs(hit.t - 20) < 1e-9 && hit.index === 0);
  assert.equal(B.nearMissOf(o, d, 40, [v(0, 1.6 + 0.18 + 0.75, -20)], r), null, '0.75 m off');
  // up close the allowance is smaller (0.3 m at the muzzle, full from 8 m)
  assert.equal(B.nearMissOf(o, d, 40, [v(0, 1.6 + 0.18 + 0.6, -2)], r), null, '0.6 m off at 2 m');
  assert.ok(B.nearMissOf(o, d, 40, [v(0, 1.6 + 0.18 + 0.3, -2)], r));
  assert.equal(B.nearMissTol(0), B.BALLISTICS.nearMissClose);
  assert.equal(B.nearMissTol(30), 0.7);
  // a segment that ends before the head does not reach it
  assert.equal(B.nearMissOf(o, d, 10, head, r), null);
  // the nearest of two along the segment wins
  const two = B.nearMissOf(o, d, 40, [v(0.5, 1.6, -30), v(-0.4, 1.6, -12)], [0.18, 0.18]);
  assert.equal(two.index, 1);
});
