import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);
const rules = () => load('/src/game/mountlogic.ts');

test('a horse can be called, boarded, left and recalled', async () => {
  const { transition: go } = await rules();
  let state = 'stabled';
  for (const [signal, want] of [['board','stabled'], ['call','called'],
    ['approach','coming'], ['arrive','waiting'], ['board','mounting'],
    ['finish','ridden'], ['call','ridden'], ['leave','dismounting'],
    ['finish','waiting'], ['call','called'], ['stable','stabled']]) {
    state = go(state, signal);
    assert.equal(state, want);
  }
});

test('walk, trot and gallop accelerate, brake and turn at different radii', async () => {
  const { rideStep, HORSE_SPEED } = await rules();
  const step = (v, mag, sprint, yaw = 0) => rideStep(v, 0, yaw, mag, sprint, 0, 0, true, 1/60);
  for (const [mag, sprint, want] of [[0.5,false,'walk'],[1,false,'trot'],[1,true,'gallop']]) {
    let v = 0;
    for (let i = 0; i < 240; i++) v = step(v, mag, sprint).speed;
    assert.equal(v, HORSE_SPEED[want]);
  }
  assert.ok(step(0,1,true).speed < 1);
  assert.ok(step(4,0,false).speed < 4 && step(4,0,false).speed > 0);
  assert.ok(step(10,1,true,2).turn < step(2,1,false,2).turn);
});

test('uphill and wading slow a mount, unsafe ground stops it', async () => {
  const { rideStep, DEEP } = await rules();
  const step = (grade, depth, clear = true) => rideStep(8,0,0,1,true,grade,depth,clear,1);
  assert.ok(step(0.5,0).speed < step(0,0).speed);
  assert.ok(step(0,0.4).speed < step(0,0).speed);
  assert.equal(step(0,DEEP).speed, 0);
  assert.equal(step(0,0,false).speed, 0);
});

test('ownership survives a save and old journeys start with an empty stable', async () => {
  const { Game } = await load('/src/game/game.ts');
  const { parseSave } = await load('/src/game/save.ts');
  const game = new Game({ persist: false });
  game.mounts.add('horse');
  const snapshot = game.snapshot();
  game.newGame(false);
  assert.equal(game.mounts.size, 0);
  game.restore(parseSave(snapshot));
  assert.deepEqual([...game.mounts], ['horse']);
  delete snapshot.mounts;
  game.restore(parseSave(snapshot));
  assert.equal(game.mounts.size, 0);
  game.dispose();
});

test('stagger throws and weapon intent requests a quick exit', async () => {
  const { exitReason, QUICK_EXIT } = await rules();
  assert.equal(QUICK_EXIT, 0.4);
  assert.equal(exitReason(true,true,true), 'thrown');
  assert.equal(exitReason(false,false,true), 'combat');
  assert.equal(exitReason(false,true,false), 'combat');
  assert.equal(exitReason(false,false,false), null);
});
