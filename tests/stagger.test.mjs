// Hits land (lane R4-B, docs/REVIEW-R4-INTERIM.md M7 and A5: "foes barely react to hits"). Every
// hit rocks the body by the share of health it took (Enemy.flinch, from lastHitDir); a weak-point
// hit staggers a common creature: the attack it is winding up is cut, its tell goes, it loses about
// half a second, and for a moment after it cannot be staggered again (no stun-lock). A legend or a
// boss staggers only when it loses a set share of its health quickly (src/game/ai/tuning.ts STAGGER).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

function flat() {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }),
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

async function arena(defId, opts = {}) {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  let s = 5; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const sim = new EnemySim(flat(), { rng, bus, camps: [], safe: [], elites: {}, ...(opts.boss ? {} : { bosses: {} }) });
  const player = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: opts.level ?? 3, crouching: false, sinceShot: 99 };
  const e = sim.spawn(defId, { x: 0, y: 0, z: opts.dist ?? 3 }, opts.level ?? 3, { aggro: true, ...(opts.boss ? { boss: opts.boss } : {}) });
  const ev = { attack: [], stagger: [] };
  bus.on('enemyAttack', (x) => ev.attack.push(x));
  bus.on('enemyStagger', (x) => ev.stagger.push(x));
  sim.onPlayerHit = () => {};
  const step = (secs) => { for (let i = 0; i < Math.round(secs * 60); i++) { sim.update(1 / 60, player); sim.hold(0, 0, 0); } };
  const until = (pred, max = 20) => { for (let i = 0; i < max * 60; i++) { if (pred()) return true; sim.update(1 / 60, player); sim.hold(0, 0, 0); } return pred(); };
  const hit = (amount, part = 'body', stagger = 0.4) => sim.damage(e, amount, { weapon: 'rifle', crit: part === 'weak', part, point: { x: e.pos.x, y: 1, z: e.pos.z }, dir: { x: 0, y: 0, z: 1 }, stagger });
  return { sim, e, ev, step, until, hit, player };
}

test('a weak-point hit cuts a wolf\'s attack: no strike, the tell goes, it loses half a second', async () => {
  const { STAGGER } = await load('/src/game/ai/tuning.ts');
  const a = await arena('sw_wolf');
  assert.ok(a.until(() => a.e.state === 'windup'), 'the wolf winds up');
  const atk = a.e.attack.id, tells = a.sim.telegraphs.filter((t) => t.owner === a.e.id).length;
  a.e.hp = a.e.maxHp = 1e6;   // a hit that only staggers
  a.hit(10, 'weak');
  assert.equal(a.e.state, 'stagger');
  assert.equal(a.e.attack, undefined, 'its attack is gone');
  assert.ok(Math.abs(a.e.staggerT - STAGGER.common) < 1e-9 && a.e.staggerDur === STAGGER.common, `staggerT ${a.e.staggerT}`);
  assert.equal(a.sim.telegraphs.filter((t) => t.owner === a.e.id).length, 0, `its tell is gone (had ${tells})`);
  assert.equal(a.ev.stagger.length, 1);
  assert.equal(a.ev.stagger[0].cut, atk);
  assert.equal(a.e.flinch, 1);
  const before = a.ev.attack.length;
  a.step(STAGGER.common - 0.05);
  assert.equal(a.ev.attack.length, before, 'nothing strikes while it staggers');
  assert.equal(a.e.state, 'stagger');
  a.step(0.1);
  assert.notEqual(a.e.state, 'stagger', 'and it is back in the fight after it');
  assert.equal(a.e.staggerT, 0);
});

test('no stun-lock: weak-point hits every 0.3 s still let a wolf strike, and stagger it at most once per window', async () => {
  const { STAGGER } = await load('/src/game/ai/tuning.ts');
  const a = await arena('sw_wolf');
  a.e.hp = a.e.maxHp = 1e9;
  let staggered = 0, frames = 0;
  for (let t = 0; t < 30; t += 0.3) {
    a.hit(1, 'weak');
    for (let i = 0; i < 18; i++) { a.step(1 / 60); frames++; if (a.e.staggerT > 0) staggered++; }
  }
  const window = STAGGER.common + STAGGER.immune;
  assert.ok(a.ev.stagger.length <= Math.ceil(30 / window) + 1, `${a.ev.stagger.length} staggers in 30 s`);
  assert.ok(a.ev.stagger.length >= Math.floor(30 / (window + 0.3)) - 1, `${a.ev.stagger.length} staggers in 30 s`);
  assert.ok(staggered / frames < 0.3, `held in a stagger ${Math.round(staggered / frames * 100)} % of the time`);
  assert.ok(a.ev.attack.length >= 5, `it still strikes (${a.ev.attack.length})`);
});

test('every hit drives the flinch value by the share of health it took, more on the weak point, and it decays', async () => {
  const { FLINCH } = await load('/src/game/ai/tuning.ts');
  const a = await arena('sw_boar', { dist: 14 });
  a.e.hp = a.e.maxHp = 1000;
  a.hit(100, 'body', 0);
  const small = a.e.flinch;
  assert.ok(Math.abs(small - (FLINCH.flinchBase + FLINCH.flinchShare * 0.1)) < 1e-9, `body hit flinch ${small}`);
  a.step(1);
  assert.ok(a.e.flinch < small * 0.2, `decays (${a.e.flinch})`);
  a.step(1);
  a.hit(300, 'body', 0);
  assert.ok(a.e.flinch > small, 'a bigger share flinches harder');
  assert.ok(Math.hypot(a.e.lastHitDir.x, a.e.lastHitDir.z - 1) < 1e-9, 'from the direction of the shot');
});

test('a fast gun\'s body hits do not hold a creature in its flinch pose', async () => {
  const { FLINCH } = await load('/src/game/ai/tuning.ts');
  const a = await arena('sw_boar', { dist: 14 });
  a.e.hp = a.e.maxHp = 1e9;
  a.step(1.5);
  let posed = 0, frames = 0;
  for (let t = 0; t < 10; t += 0.1) {   // 600 rounds a minute
    a.hit(1, 'body', 0);
    for (let i = 0; i < 6; i++) { a.step(1 / 60); frames++; if (a.e.state === 'stagger') posed++; }
  }
  assert.ok(posed / frames <= FLINCH.body / FLINCH.bodyGap + 0.05, `in its flinch pose ${Math.round(posed / frames * 100)} % of the time`);
  a.hit(1, 'body', 0);
  assert.ok(a.e.flinch >= FLINCH.flinchBase, 'while every hit still jumps the flinch value for the rig');
});

test('a boss staggers only on a quick share of its health, cutting its wind-up, then not again for a while', async () => {
  const { STAGGER } = await load('/src/game/ai/tuning.ts');
  const a = await arena('b_chief', { boss: 'bs_chief', level: 6, dist: 4 });
  const max = a.e.maxHp;
  // weak-point hits that add up slowly never stagger it
  for (let i = 0; i < 30; i++) { a.hit(max * 0.004, 'weak'); a.step(0.5); }
  assert.equal(a.ev.stagger.length, 0, 'slow damage: no stagger');
  assert.ok(a.until(() => a.e.state === 'windup' && a.e.stateTime < 0.1, 30), 'it winds up');
  const atk = a.e.attack.id;
  for (let i = 0; i < 4; i++) a.hit(max * STAGGER.bossShare / 4, 'body');
  assert.equal(a.ev.stagger.length, 1, 'a quick share staggers it');
  assert.equal(a.ev.stagger[0].cut, atk, 'and cuts the wind-up');
  assert.equal(a.ev.stagger[0].boss, 'bs_chief');
  assert.ok(Math.abs(a.e.staggerT - STAGGER.boss) < 1e-9);
  a.step(STAGGER.boss + 0.5);
  for (let i = 0; i < 4; i++) a.hit(max * STAGGER.bossShare / 4, 'body');
  assert.equal(a.ev.stagger.length, 1, 'not again inside its immunity');
  a.step(STAGGER.bossImmune);
  for (let i = 0; i < 4; i++) a.hit(max * STAGGER.bossShare / 4, 'body');
  assert.equal(a.ev.stagger.length, 2, 'and again once it has passed');
});
