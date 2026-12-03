// The camera arm's rules for tight places (src/game/boom.ts).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);
const boom = () => load('/src/game/boom.ts');
const cranes = (a, b, c) => [{ a: 0.45, free: a }, { a: 0.8, free: b }, { a: 1.15, free: c }];
const sides = (l1, r1, l2, r2) => [{ turn: -1, free: l1 }, { turn: 1, free: r1 }, { turn: -1, free: l2 }, { turn: 1, free: r2 }];

test('open ground: the arm stays straight', async () => {
  const { armPlan } = await boom();
  assert.deepEqual(armPlan({ want: 3.5, straight: 3.5, cranes: cranes(3.5, 3.5, 3.5), sides: sides(3.5, 3.5, 3.5, 3.5) }), { crane: 0, turn: 0 });
});

test('a boulder behind: the arm cranes up over it', async () => {
  const { armPlan } = await boom();
  const p = armPlan({ want: 3.5, straight: 0.8, cranes: cranes(3.5, 3.5, 3.5), sides: sides(0.8, 0.8, 0.8, 0.8) });
  assert.deepEqual(p, { crane: 0.45, turn: 0 });
});

test('a wall behind under a porch roof: the view turns to the open side', async () => {
  const { armPlan } = await boom();
  const p = armPlan({ want: 3.5, straight: 0.7, cranes: cranes(0.9, 0.8, 0.7), sides: sides(0.9, 3.5, 3.5, 3.5) });
  assert.equal(p.turn, 1);
});

test('shut in every way: the highest crane that costs nothing', async () => {
  const { armPlan } = await boom();
  const p = armPlan({ want: 3.5, straight: 1.0, cranes: cranes(1.0, 1.0, 1.0), sides: sides(1, 1, 1, 1) });
  assert.deepEqual(p, { crane: 1.15, turn: 0 });
});

test('a trunk is passed when it stays well in front of the lens, and stops the lens when near it', async () => {
  const { postHold } = await boom();
  assert.equal(postHold(3.5, 1.0), 3.5); // 2.5 m in front of the lens: look past it
  assert.equal(postHold(3.5, 2.5), 2.5); // 1 m in front: stop short of it
  assert.equal(postHold(3.5, 9), 3.5);
});

test('the hunter fades out as the lens closes on the hood', async () => {
  const { heroAlpha } = await boom();
  assert.equal(heroAlpha(0.3), 0);
  assert.equal(heroAlpha(2), 1);
  assert.ok(heroAlpha(0.7) > 0 && heroAlpha(0.7) < 1);
});

test('a craned lens tilts down just enough to keep the hunter in the picture', async () => {
  const { keepPitch } = await boom();
  const halfV = 0.52;
  assert.equal(keepPitch(0, 0, halfV), 0); // level, hunter centred: untouched
  assert.ok(keepPitch(0.1, -0.9, halfV) < -0.5); // lens high above: look down
});
