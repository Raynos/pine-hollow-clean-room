// Lane U: the third-person view does not jump (src/game/boom.ts easeArm, src/game/rig.ts, src/game/stage.ts).
// Lane R's camera bot counted 494 frames where the arm's length changed by more than 0.3 m in a 30 Hz
// frame on its ride-and-walk route (scripts/cam.sh); by cause: the arm eased in too fast (227), crowns
// that cut the arm (139), walls (69) and trunks (54). These are the rules that took them away: the arm
// moves at a capped speed both ways, a crown eases it in (only a wall nearer than the lens cuts), the
// look ahead sees a crown or a wall coming early enough to ease in, a ride's steps are not jumps, the
// pivot ducks out of an overhang, and after a ride the view turns to where the hunter is seen clear.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);
const boom = () => load('/src/game/boom.ts');
const POP = 0.3, DT = 1 / 30;

test('the arm comes in from a gallop arm to a crown\'s edge as a quick dolly, never a jump', async () => {
  const { easeArm } = await boom();
  const s = { dist: 5.6, hold: 0 };
  let worst = 0, t = 0;
  while (s.dist > 1.35 && t < 2) { const d = s.dist; easeArm(s, 1.3, 5.6, DT); worst = Math.max(worst, d - s.dist); t += DT; }
  assert.ok(worst <= POP, `the arm moved ${worst.toFixed(2)} m in one frame`);
  assert.ok(t < 0.75, `it took ${t.toFixed(2)} s`);
});

test('the arm goes back out slowly and never in one jump; a wall nearer than the lens still cuts', async () => {
  const { easeArm, HOLD } = await boom();
  const s = { dist: 1.3, hold: 0 };
  let worst = 0;
  for (let t = 0; t < 4; t += DT) { const d = s.dist; easeArm(s, 5.6, 5.6, DT); worst = Math.max(worst, s.dist - d); }
  assert.ok(worst <= HOLD.vOut * DT + 1e-9 && worst < POP, `out ${worst.toFixed(2)} m in a frame`);
  easeArm(s, 5.6, 0.8, DT);
  assert.ok(s.dist <= 0.8, 'the lens is never left inside a wall');
});

async function rig(physics, crowns) {
  const THREE = await load('three');
  const { CameraRig } = await load('/src/game/rig.ts');
  const { CrownField } = await load('/src/world/crowns.ts');
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const ph = { sphereCastWhere: (_o, _d, _r, max) => max, isThin: () => false, overlapSphere() {}, raycast: () => null, labels: new Map(), ...physics };
  const r = new CameraRig(cam, ph);
  if (crowns) r.crowns = new CrownField(crowns);
  r.yaw = 0; r.pitch = 0.06;
  return { THREE, r, cam };
}
const input = (feet, o = {}) => ({ feet, crouch: false, speed: 0, grounded: true, swimming: false, portrait: false, exclude: -1, ...o });
const arm = (cam, feet, h) => Math.hypot(cam.position.x - feet.x, cam.position.y - feet.y - h, cam.position.z - feet.z);

test('in the saddle, turning the view past young spruces: the arm eases in ahead of their boughs, no pops', async () => {
  // a ring of young spruces round the rider; the view turns a full circle at 2.4 rad/s, as the bot does
  const spruces = [];
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; spruces.push({ x: Math.sin(a) * 4.2, y: 0, z: Math.cos(a) * 4.2, s: 8, rot: 0, sp: 1, r: 0.1, variant: 0 }); }
  const { THREE, r, cam } = await rig({}, spruces);
  const feet = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 90; i++) r.update(DT, input(feet, { mounted: true }));
  let last = arm(cam, feet, 2.15), pops = 0, inCrown = 0;
  for (let t = 0; t < (Math.PI * 2) / 2.4; t += DT) {
    r.yaw += 2.4 * DT;
    r.update(DT, input(feet, { mounted: true }));
    const a = arm(cam, feet, 2.15);
    if (Math.abs(a - last) > POP) pops++;
    if (r.crowns.at(cam.position.x, cam.position.y, cam.position.z, 0)) inCrown++;
    last = a;
  }
  assert.equal(pops, 0, `${pops} frames where the arm jumped`);
  assert.ok(inCrown <= 6, `${inCrown} frames with the lens in the boughs`);
});

test('a ride\'s steady steps are not jumps: the arm keeps its length at 18 m/s and 30 fps', async () => {
  const { THREE, r, cam } = await rig({});
  const feet = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 60; i++) r.update(DT, input(feet));
  const still = Math.hypot(cam.position.x - feet.x, cam.position.z - feet.z);
  // carried by teleport: the controller reports no speed
  for (let i = 0; i < 60; i++) { feet.z -= 18 * DT; r.update(DT, input(feet)); }
  const riding = Math.hypot(cam.position.x - feet.x, cam.position.z - feet.z);
  assert.ok(Math.abs(riding - still) < 0.35, `the arm was ${still.toFixed(2)} m standing and ${riding.toFixed(2)} m riding`);
});

test('a step onto a ride\'s start is eased out of the pivot, no faster than the arm moves', async () => {
  const { THREE, r, cam } = await rig({});
  const feet = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 60; i++) r.update(DT, input(feet));
  let last = cam.position.clone(), worst = 0;
  feet.z -= 3;
  for (let i = 0; i < 40; i++) { r.update(DT, input(feet)); worst = Math.max(worst, cam.position.distanceTo(last)); last = cam.position.clone(); }
  assert.ok(worst <= POP, `the lens moved ${worst.toFixed(2)} m in a frame`);
});

test('mounted under an overhang (a giant\'s root flare over the road): the pivot ducks, the arm has room', async () => {
  // anything solid above 2.0 m over the feet: the mounted pivot (2.15 m) is in it, the walking one is not
  const solidAt = (y) => y > 1.95;
  const { THREE, r, cam } = await rig({
    overlapSphere: (c, rad, _m, cb) => { if (solidAt(c.y + rad * 0.5)) cb(null, 7); },
    sphereCastWhere: (o, _d, _r, max) => (solidAt(o.y) ? 0 : max),
  });
  const feet = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 90; i++) r.update(DT, input(feet, { mounted: true }));
  const d = Math.hypot(cam.position.x - feet.x, cam.position.z - feet.z);
  assert.ok(d > 2.5, `the lens is ${d.toFixed(2)} m from the rider (0 is inside the wood)`);
  assert.ok(cam.position.y < 1.95 + 0.6, 'the pivot came down out of it');
});

test('after a ride the view turns to where the hunter is seen clear of the landing\'s frame', async () => {
  // a timber frame close in front of the landing, across the ride's heading (yaw 0 looks along -z)
  const frame = (o, d) => (d.z < -0.5 && Math.abs(d.x) < 0.9 ? { dist: 1.6, point: o, normal: o, collider: 9 } : null);
  const { THREE, r } = await rig({ raycast: frame });
  const feet = new THREE.Vector3(0, 0, 0);
  const yaw = r.clearYaw(feet, 0, -1);
  const off = Math.abs(Math.atan2(Math.sin(yaw), Math.cos(yaw)));
  assert.ok(off > 0.7, `turned ${off.toFixed(2)} rad off the ride's heading`);
  // open all round: it keeps the ride's heading
  const open = await rig({});
  assert.equal(open.r.clearYaw(feet, 0.4, -1), 0.4);
  // the stage eases there over the first moment, not in one cut
  const { Stage, LAND_SHOT } = await load('/src/game/stage.ts');
  const st = new Stage(open.r);
  const ride = { id: 'zip', kind: 'zip', t: 1, dur: 2, pos: feet, yaw: 0, pitch: 0, dir: { x: 0, y: 0, z: -1 } };
  open.r.yaw = 0;
  st.update(DT, { ride, feet, look: 0, mounted: false, talking: false });
  let worst = 0, y0 = open.r.yaw;
  for (let i = 0; i < 60; i++) { st.update(DT, { ride: null, feet, look: 0, mounted: false, talking: false, clearYaw: () => 1.6 }); worst = Math.max(worst, Math.abs(open.r.yaw - y0)); y0 = open.r.yaw; }
  assert.ok(Math.abs(open.r.yaw - 1.6) < 0.05, `the view at ${open.r.yaw.toFixed(2)}, wanted 1.6`);
  assert.ok(worst <= LAND_SHOT.max * DT + 1e-9, `turned ${worst.toFixed(3)} rad in a frame`);
});
