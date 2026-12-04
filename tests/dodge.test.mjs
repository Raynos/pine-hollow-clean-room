// The dodge (src/game/dodge.ts): 4 m in 0.28 s, 0.2 s that take no damage, 1.2 s cooldown, the
// way the keys point (or straight back), and never off a ledge.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

/** Run a dodge at `fps`; returns metres covered, seconds taken, seconds of i-frames. */
function run(Dodge, fps, room = 99) {
  const d = new Dodge(); assert.ok(d.start({ x: 1, z: 0 }, room));
  let x = 0, t = 0, safe = 0;
  for (let i = 0; i < fps * 2; i++) {
    if (d.safe) safe += 1 / fps;
    const v = d.step(1 / fps); if (!v) break;
    x += v.x / fps; t += 1 / fps;
  }
  return { x, t, safe, d };
}

test('4 m in 0.28 s at 30, 60 and 144 fps', async () => {
  const { Dodge, DODGE } = await load('/src/game/dodge.ts');
  assert.equal(DODGE.dist, 4); assert.equal(DODGE.dur, 0.28);
  for (const fps of [30, 60, 144]) {
    const r = run(Dodge, fps);
    assert.ok(Math.abs(r.x - 4) < 1e-9, `${fps} fps: ${r.x} m`);
    assert.ok(Math.abs(r.t - 0.28) <= 1 / fps + 1e-9, `${fps} fps: ${r.t} s`);
  }
});

test('the first 0.2 s take no damage, then the hunter can be hit again', async () => {
  const { Dodge, DODGE } = await load('/src/game/dodge.ts');
  assert.equal(DODGE.iframes, 0.2);
  const r = run(Dodge, 120);
  assert.ok(Math.abs(r.safe - 0.2) <= 1 / 120 + 1e-9, String(r.safe));
  assert.equal(r.d.safe, false);
});

test('1.2 s cooldown from the start; the HUD reads it as 1..0', async () => {
  const { Dodge, DODGE } = await load('/src/game/dodge.ts');
  assert.equal(DODGE.cooldown, 1.2);
  const d = new Dodge(); d.start({ x: 0, z: 1 }, 99);
  assert.equal(d.cdK, 1);
  let t = 0; while (d.cd > 0 && t < 5) { d.step(1 / 60); t += 1 / 60; if (t < 1.19) assert.equal(d.start({ x: 0, z: 1 }, 99), false); }
  assert.ok(Math.abs(t - 1.2) < 1 / 60 + 1e-9, String(t));
  assert.equal(d.cdK, 0);
  assert.equal(d.start({ x: 0, z: 1 }, 99), true);
});

test('the way the keys point, turned by the view; with no key, straight back', async () => {
  const { dodgeDir } = await load('/src/game/dodge.ts');
  const near = (a, b) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.z - b.z) < 1e-9;
  // yaw 0 looks down -z: right is +x, back is +z
  assert.ok(near(dodgeDir(1, 0, 0), { x: 1, z: 0 }), 'right');
  assert.ok(near(dodgeDir(-1, 0, 0), { x: -1, z: 0 }), 'left');
  assert.ok(near(dodgeDir(0, 0, 0), { x: 0, z: 1 }), 'no key: back');
  assert.ok(near(dodgeDir(0, 1, Math.PI / 2), { x: -1, z: 0 }), 'forward at yaw 90 deg looks down -x');
});

test('a ledge shortens the dodge; ground falling gently does not', async () => {
  const { ledgeClamp, Dodge, DODGE } = await load('/src/game/dodge.ts');
  const cliff = (x) => (x < 2.2 ? 0 : -6);                 // a drop 2.2 m out along +x
  const slope = (x) => -0.3 * x;                           // a hillside
  const room = ledgeClamp(0, 0, 0, 1, 0, (x) => cliff(x));
  assert.ok(room > 1 && room <= 2.2, String(room));
  assert.equal(ledgeClamp(0, 0, 0, 1, 0, (x) => slope(x)), DODGE.dist);
  assert.ok(ledgeClamp(0, 0, 0, 1, 0, () => null) < DODGE.minDist, 'no ground at all');
  const r = run(Dodge, 60, room);
  assert.ok(r.x <= 2.2, `stopped at ${r.x} m, short of the edge`);
  assert.equal(new Dodge().start({ x: 1, z: 0 }, 0.3), false, 'pinned at an edge: no dodge');
});
