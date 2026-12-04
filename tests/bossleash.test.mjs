// A boss never heals, and walking away cannot be abused (src/game/ai/tuning.ts SIM.bossOut): a short
// step out keeps its adds and the fight, a hunter beyond the leash cannot hurt it, and only after
// SIM.bossOut seconds out of the fight does it dismiss its adds and walk home, keeping its wounds
// and the phase it reached.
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

async function arena() {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { BOSSES } = await load('/src/game/data/index.ts');
  const { SIM } = await load('/src/game/ai/tuning.ts');
  let s = 5; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const sim = new EnemySim(flat(), { rng, bus, camps: [], safe: [], elites: {}, bosses: { bs_chief: BOSSES.bs_chief } });
  const player = { pos: { x: 0, y: 0, z: 40 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 6, crouching: false, sinceShot: 99 };
  const ev = { start: 0, end: 0 };
  bus.on('bossStart', () => ev.start++); bus.on('bossEnd', () => ev.end++);
  const run = (secs) => { for (let i = 0; i < secs * 30; i++) sim.update(1 / 30, player); };
  run(1);
  const boss = sim.enemies.find((e) => e.boss);
  const shoot = (amount) => sim.damage(boss, amount, { weapon: 'lever', crit: false, part: 'body', stagger: 0, point: { ...boss.pos }, dir: { x: 0, y: 0, z: -1 } });
  const adds = () => sim.enemies.filter((e) => e.master === boss && e.state !== 'dying').length;
  return { bus, sim, player, boss, run, shoot, adds, ev, SIM, R: BOSSES.bs_chief.arenaRadius + 10 };
}

test('Vane releases the boss bar on retreat and on victory', async () => {
  const a = await arena();
  a.player.pos.z = 5; a.shoot(1); a.run(2);
  assert.equal(a.sim.encounter(), a.boss);
  a.player.pos.z = a.R + 5; a.run(0.2);
  assert.equal(a.ev.end, 0, 'the encounter still has leash grace');
  assert.equal(a.sim.encounter(), null, 'no remote boss bar');
  a.player.pos.z = 5; a.run(0.2);
  assert.equal(a.sim.encounter(), a.boss);
  a.shoot(a.boss.hp + 1);
  assert.equal(a.sim.encounter(), null, 'victory clears it in the killing frame');
});

test('a short step out of the arena keeps the fight, its adds and its wounds', async () => {
  const a = await arena();
  a.player.pos.z = 12; a.shoot(1); a.run(2);
  assert.equal(a.ev.start, 1, 'the fight starts');
  a.shoot(a.boss.maxHp * 0.45); a.run(3);   // into phase two: it calls hounds
  assert.ok(a.adds() > 0, 'the phase brings adds');
  const hp = a.boss.hp, n = a.adds();
  a.player.pos.z = a.R + 15; a.run(a.SIM.bossOut * 0.5);
  assert.equal(a.ev.end, 0, 'still in the fight');
  assert.ok(a.boss.aggro && a.boss.state !== 'return');
  assert.ok(a.adds() >= Math.min(n, 1), 'the adds stay');
  // from beyond the leash, the boss cannot be hurt
  a.shoot(500);
  assert.equal(a.boss.hp, hp, 'no damage from beyond the leash');
  a.player.pos.z = 12; a.run(2);
  a.shoot(100);
  assert.equal(a.boss.hp, hp - 100, 'back in the arena, it can be hurt again');
  assert.equal(a.ev.start, 1, 'the same fight, never restarted');
});

test('out of the fight past SIM.bossOut: adds dismissed, home it goes, wounds and phase kept', async () => {
  const a = await arena();
  a.player.pos.z = 12; a.shoot(1); a.run(2);
  a.shoot(a.boss.maxHp * 0.45); a.run(3);
  assert.ok(a.adds() > 0);
  const share = a.boss.hp / a.boss.maxHp, phase = a.boss.phase;
  a.player.pos.z = a.R + 15; a.run(a.SIM.bossOut + 1);
  assert.equal(a.ev.end, 1, 'the fight ends');
  a.run(40);   // walk home and settle
  assert.equal(a.adds(), 0, 'adds dismissed ' + JSON.stringify([a.ev, a.boss.state, a.boss.aggro, a.sim.enemies.filter((e) => e.master === a.boss).map((e) => [e.def.id, e.state, e.aggro])]));
  assert.ok(Math.abs(a.boss.hp / a.boss.maxHp - share) < 1e-9, `wounds kept (${(a.boss.hp / a.boss.maxHp).toFixed(2)} of ${share.toFixed(2)})`);
  assert.equal(a.boss.phase, phase, 'phase kept');
  // back for more: it opens at that phase, adds and all
  a.player.pos.z = 12; a.shoot(1); a.run(3);
  assert.equal(a.ev.start, 2);
  assert.ok(a.adds() > 0, 'the phase\'s adds come again');
});

test('the hunter falling ends the fight at once, and the boss still keeps its wounds', async () => {
  const a = await arena();
  a.player.pos.z = 12; a.shoot(1); a.run(2);
  a.shoot(a.boss.maxHp * 0.3); a.run(1);
  const share = a.boss.hp / a.boss.maxHp;
  a.player.alive = false; a.run(1);
  assert.equal(a.ev.end, 1);
  a.run(40);
  assert.ok(Math.abs(a.boss.hp / a.boss.maxHp - share) < 1e-9);
});

test('a boss at rest cannot be sniped from beyond its leash, nor does it notice the hunter there', async () => {
  const a = await arena();
  a.player.pos.z = a.R + 8; a.run(5);
  assert.equal(a.ev.start, 0, 'not noticed');
  const hp = a.boss.hp;
  a.shoot(400); a.run(1);
  assert.equal(a.boss.hp, hp, 'no damage');
  assert.equal(a.ev.start, 0, 'and no fight');
});

test('the killing shot after a reset gives victory only to the hunter who earned it', async () => {
  for (const by of [undefined, 'bryn']) {
    const a = await arena();
    a.player.pos.z = 4;
    a.sim.grace(2);
    a.run(0.1);
    assert.equal(a.boss.bossActive, false);
    const endings = [];
    a.bus.on('bossEnd', e => endings.push(e.win));
    a.sim.damage(a.boss, a.boss.hp + 1, { weapon: 'lever', part: 'body',
      crit: false, stagger: 0, point: { ...a.boss.pos }, dir: { x: 0, y: 0, z: -1 }, by });
    assert.deepEqual(endings, by ? [] : [true]);
  }
});
