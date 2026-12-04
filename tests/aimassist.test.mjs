// Aim on a trackpad (docs/V2-PLAN.md pillar 2): look speed slows near a target, a gentle pull
// toward the nearest target in a small cone while aimed, both off when Settings turns them off,
// and the right-click sights toggle holds through a reload and a swap. src/game/aimassist.ts.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const eye = { x: 0, y: 1.6, z: 0 };
/** forward for a view at yaw, pitch (the rig's convention) */
const fwdOf = (yaw, pitch) => ({ x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) });
/** a wolf-sized target `deg` degrees to the right of straight ahead, `d` metres out */
const wolf = (deg, d = 20) => { const a = -deg * Math.PI / 180; return { x: -Math.sin(a) * d, y: 1.6, z: -Math.cos(a) * d, r: 0.45 }; };

test('look speed slows on a target and eases back to full off it', async () => {
  const { assist, ASSIST } = await load('/src/game/aimassist.ts');
  const f = fwdOf(0, 0);
  assert.equal(assist(eye, f, 0, 0, [wolf(0)], false, true, false, 1 / 60).lookScale, ASSIST.slowOn, 'on the body');
  const half = assist(eye, f, 0, 0, [wolf(1.29 + 1.5)], false, true, false, 1 / 60).lookScale;   // 1.5 deg off a body 1.29 deg wide
  assert.ok(half > ASSIST.slowOn && half < 1, String(half));
  assert.equal(assist(eye, f, 0, 0, [wolf(10)], false, true, false, 1 / 60).lookScale, 1, 'far off: no help');
  assert.equal(assist(eye, f, 0, 0, [wolf(0, 200)], false, true, false, 1 / 60).lookScale, 1, 'out of range');
  assert.equal(assist(eye, f, 0, 0, [{ ...wolf(0), z: 20 }], false, true, false, 1 / 60).lookScale, 1, 'behind');
});

test('aimed, the view drifts toward the nearest target inside the cone, gently, and stops on its body', async () => {
  const { assist, ASSIST } = await load('/src/game/aimassist.ts');
  let yaw = 0; const t = [wolf(3.5), wolf(-6)];
  const first = assist(eye, fwdOf(yaw, 0), yaw, 0, t, true, true, false, 1 / 60);
  assert.equal(first.target, 0, 'the nearer one in angle');
  assert.ok(first.yaw < 0, 'turns right (yaw decreases)');
  assert.ok(Math.abs(first.yaw) <= ASSIST.pullMax * Math.PI / 180 / 60 + 1e-12, 'never faster than pullMax');
  // a second of frames: it reaches the body and stops pulling there, never past the centre
  for (let i = 0; i < 120; i++) yaw += assist(eye, fwdOf(yaw, 0), yaw, 0, t, true, true, false, 1 / 60).yaw;
  const deg = -yaw * 180 / Math.PI;
  assert.ok(deg > 3.5 - 1.3 && deg <= 3.5, `stopped at ${deg.toFixed(2)} deg, on the body`);
  // not aimed: no pull; out of the cone: no pull
  assert.equal(assist(eye, fwdOf(0, 0), 0, 0, [wolf(3.5)], false, true, false, 1 / 60).yaw, 0);
  assert.equal(assist(eye, fwdOf(0, 0), 0, 0, [wolf(8)], true, true, false, 1 / 60).yaw, 0);
});

test('the pull turns the view as far in a second at 30, 60 or 144 fps (the game steps it at the real frame time)', async () => {
  const { assist } = await load('/src/game/aimassist.ts');
  const turned = (fps, secs) => { let yaw = 0; for (let i = 0; i < Math.round(fps * secs); i++) yaw += assist(eye, fwdOf(yaw, 0), yaw, 0, [wolf(3.5)], true, true, false, 1 / fps).yaw; return -yaw * 180 / Math.PI; };
  for (const secs of [0.1, 0.25, 0.5]) {
    const at60 = turned(60, secs);
    for (const fps of [30, 144]) assert.ok(Math.abs(turned(fps, secs) - at60) < 0.1, `${fps} fps over ${secs} s: ${turned(fps, secs).toFixed(3)} deg vs ${at60.toFixed(3)} at 60`);
  }
  // the game passes its frame time, not a fixed 1/60 s (src/game/arsenal.ts)
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/game/arsenal.ts', import.meta.url), 'utf8');
  assert.ok(!/assist\([^)]*1 \/ 60/.test(src), 'arsenal.ts steps aim help at a fixed 1/60 s');
});

test('both helps are off for anyone who turns them off', async () => {
  const { assist } = await load('/src/game/aimassist.ts');
  const o = assist(eye, fwdOf(0, 0), 0, 0, [wolf(0), wolf(2)], true, false, false, 1 / 60);
  assert.deepEqual([o.lookScale, o.yaw, o.pitch], [1, 0, 0]);
});

test('touch keeps at least the desktop help', async () => {
  const { assist } = await load('/src/game/aimassist.ts');
  const d = assist(eye, fwdOf(0, 0), 0, 0, [wolf(0)], false, true, false, 1 / 60);
  const t = assist(eye, fwdOf(0, 0), 0, 0, [wolf(0)], false, true, true, 1 / 60);
  assert.ok(t.lookScale <= d.lookScale);
});

test('the sights toggle holds through a reload and a swap; a ride, a menu, death or holstering lowers it', async () => {
  const { keepAim } = await load('/src/game/aimassist.ts');
  const s = { armed: true, dead: false, menu: false, riding: false };
  assert.equal(keepAim(s), true, 'reloading or swapping keeps a weapon in hand');
  assert.equal(keepAim({ ...s, riding: true }), false);
  assert.equal(keepAim({ ...s, menu: true }), false);
  assert.equal(keepAim({ ...s, dead: true }), false);
  assert.equal(keepAim({ ...s, armed: false }), false);
});
