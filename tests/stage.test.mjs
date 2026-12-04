// Lane R: what E acts on (src/game/talkpick.ts) and the camera arm's easing (src/game/boom.ts easeArm).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);
const pick = () => load('/src/game/talkpick.ts');
const boom = () => load('/src/game/boom.ts');
// facing -z (yaw 0): forward = (0, -1)
const view = { yaw: 0 };
const at = (x, z) => [x, z, Math.hypot(x, z)];

test('E picks the person in front, not the nearer one beside or behind', async () => {
  const { pickCost } = await pick();
  const front = pickCost(...at(0.2, -3), 3.4, '', view);
  const side = pickCost(...at(2.2, 0.1), 3.4, '', view);
  const behind = pickCost(...at(0, 2), 3.4, '', view);
  assert.ok(front < side, `front ${front} side ${side}`);
  assert.equal(behind, Infinity);
  // all but touching: picked even behind
  assert.ok(Number.isFinite(pickCost(...at(0, 0.9), 3.4, '', view)));
});

test('a quest mark wins a close call; out of reach is never picked', async () => {
  const { pickCost } = await pick();
  const plain = pickCost(...at(-0.4, -2.2), 3.4, '', view);
  const quest = pickCost(...at(0.6, -2.6), 3.4, '?', view);
  assert.ok(quest < plain);
  assert.equal(pickCost(...at(0, -3.5), 3.4, '?', view), Infinity);
  // with no view: plain distance
  assert.ok(pickCost(...at(0, 2), 3.4, '', null) < pickCost(...at(0, -3), 3.4, '', null));
});

test('the arm pulls in fast and goes back out slowly, after a wait: no pumping on a flicker', async () => {
  const { easeArm, HOLD } = await boom();
  const s = { dist: 4, hold: 0 }, dt = 1 / 60;
  // something passes behind for 3 frames
  for (let i = 0; i < 3; i++) easeArm(s, 2, 4, dt);
  const pulled = s.dist;
  assert.ok(pulled < 3.7 && pulled > 2, `pulled ${pulled}`);
  // clear again: it holds for the wait
  for (let t = 0; t < HOLD.wait - 0.1; t += dt) easeArm(s, 4, 4, dt);
  assert.ok(Math.abs(s.dist - pulled) < 1e-9);
  // then eases out, never in one jump
  let last = s.dist;
  for (let t = 0; t < 3; t += dt) { easeArm(s, 4, 4, dt); assert.ok(s.dist - last < 0.06); last = s.dist; }
  assert.ok(s.dist > 3.8);
  // a wall at 1 m: the arm never stays past it
  easeArm(s, 4, 1, dt);
  assert.ok(s.dist <= 1);
});

test('a visible person under the reticle wins, then the nearest in front', async () => {
  const {personCost}=await pick(), feet={x:0,y:0,z:0};
  const ray={yaw:0,origin:{x:0.3,y:1.5,z:1},direction:{x:0,y:0,z:-1}};
  const cost=(x,z,visible=true)=>personCost(feet,{x,y:0,z},ray,()=>visible);
  assert.ok(cost(0.3,-3)<cost(-1,-1));
  assert.ok(cost(-1,-1)<cost(-1,-2));
  assert.equal(cost(0,0.2),Infinity);
  assert.equal(cost(0.3,-2,false),Infinity);
});

test('the speaker turns smoothly across the angle seam over 0.4 seconds', async () => {
  const {speakerTurn}=await pick(), start=Math.PI-0.5, end=-Math.PI+0.5;
  let yaw=start;
  for(let i=0;i<24;i++){
    const next=speakerTurn(yaw,end,1/60);
    assert.ok(next>yaw && next-yaw<0.2); yaw=next;
  }
  assert.ok(Math.abs(yaw-(end+Math.PI*2))<0.01);
});
