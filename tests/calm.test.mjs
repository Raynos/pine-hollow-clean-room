// A fair first minute (lane R4-B, docs/REVIEW-R4-INTERIM.md W1: wolves killed an idle new hunter in
// about 15 s, before the warden's talk was over and before a gun was out). No creature attacks a new
// hunter until the warden's talk is over and a gun is in hand; a hunter in a talk or a panel is not
// attacked: the roused hold off and wait (src/game/ai/calm.ts, EnemySim.calm). In the browser,
// scripts/idle.sh runs the same thing from ?new for 60 s.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the rule: calm until the warden\'s talk is over and a gun is in hand, then only in a talk', async () => {
  const { calmRule } = await load('/src/game/ai/calm.ts');
  const at = (o) => calmRule({ firstQuest: true, wardenDone: false, armed: false, talking: false, opened: false, ...o });
  assert.equal(at({}).calm, true, 'a new hunter on the road');
  assert.equal(at({ armed: true }).calm, true, 'a gun out before the warden has spoken');
  assert.equal(at({ wardenDone: true }).calm, true, 'the warden has spoken, but no gun in hand (the R4 review\'s death)');
  const open = at({ wardenDone: true, armed: true });
  assert.deepEqual(open, { calm: false, opened: true }, 'both: the woods are live');
  assert.equal(at({ wardenDone: true, armed: false, opened: true }).calm, false, 'and stay live when the gun goes away again');
  assert.equal(at({ opened: true, talking: true }).calm, true, 'anyone in a talk or a panel');
  assert.equal(at({ firstQuest: false }).calm, false, 'a hunter past the first quest');
});

function flat() {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }),
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

async function woods() {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  let s = 9; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const sim = new EnemySim(flat(), { rng, bus: new EventBus(), camps: [], safe: [], elites: {}, bosses: {} });
  const player = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 1, crouching: false, sinceShot: 99 };
  let hurt = 0; sim.onPlayerHit = (n) => { hurt += n; };
  const run = (secs) => { for (let i = 0; i < secs * 30; i++) { sim.update(1 / 30, player); sim.hold(0, 0, 0); } };
  return { sim, player, run, hurt: () => hurt };
}

test('an idle new hunter beside two wolves for 60 s: nothing notices her, nothing lands', async () => {
  const w = await woods();
  let calm = true; w.sim.calm = () => calm;
  const a = w.sim.spawn('sw_wolf', { x: 4, y: 0, z: 3 }, 1), b = w.sim.spawn('sw_wolf', { x: -5, y: 0, z: 2 }, 1);
  w.run(60);
  assert.equal(w.hurt(), 0, 'no blow lands');
  assert.equal(a.aggro || b.aggro, false, 'nothing is roused');
  calm = false;   // the talk is over and the rifle is out
  w.run(20);
  assert.ok(a.aggro && b.aggro, 'then the wolves notice her');
  assert.ok(w.hurt() > 0, 'and fight');
});

test('a hunter who opens a talk mid-fight: the wolf calls off its wind-up, holds off and waits, then comes on again', async () => {
  const w = await woods();
  let calm = false; w.sim.calm = () => calm;
  const e = w.sim.spawn('sw_wolf', { x: 0, y: 0, z: 6 }, 1, { aggro: true });
  for (let i = 0; i < 30 * 20 && e.state !== 'windup'; i++) { w.sim.update(1 / 30, w.player); w.sim.hold(0, 0, 0); }
  assert.equal(e.state, 'windup', 'it winds up');
  const before = w.hurt();
  calm = true;
  w.run(0.1);
  assert.notEqual(e.state, 'windup', 'the wind-up is called off');
  let least = 99;
  for (let i = 0; i < 30 * 20; i++) { w.sim.update(1 / 30, w.player); w.sim.hold(0, 0, 0); if (i > 30 * 3) least = Math.min(least, Math.hypot(e.pos.x, e.pos.z)); }   // once it has backed off
  if (process.env.DBG) console.log('least', least, 'hurt', before, w.hurt());
  assert.equal(w.hurt(), before, 'nothing lands through the talk');
  assert.ok(e.aggro, 'it is still in the fight');
  assert.ok(least > 8, `it holds off at its ring (${least.toFixed(1)} m at the nearest)`);
  calm = false;
  w.run(15);
  assert.ok(w.hurt() > before, 'and comes on again after');
});
