// Hunters in a fight are really in it (lane N step 3): the enemies' shots hit the lodge's hunters
// and stop there (src/game/life/volley.ts reads the sim's shot list; no edit to the sim), and a hunt
// beyond the player's sight is settled by rule (src/game/life/farfight.ts).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

function flat(center = { x: 0, y: 0, z: 0 }) {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => center,
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

async function setup(camps = []) {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  let s = 7; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const sim = new EnemySim(flat(), { rng, bus: new EventBus(), camps, safe: [], elites: {}, bosses: {} });
  return sim;
}
const player = (x, z) => ({ pos: { x, y: 0, z }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 5, crouching: false, sinceShot: 99 });
const hit = { weapon: 'rifle', crit: false, part: 'body', point: { x: 0, y: 1, z: 0 }, dir: { x: 0, y: 0, z: 1 }, stagger: 0, by: 'tamsin' };

/** a poacher at the origin shooting at a hunter 12 m north, the player 4 m behind the hunter */
async function duel(withVolley) {
  const { Volley } = await load('/src/game/life/volley.ts');
  const sim = await setup();
  let onPlayer = 0, onHunter = 0, dmg = 0;
  sim.onPlayerHit = () => { onPlayer++; };
  const hunter = { id: 'tamsin', x: 0, y: 0, z: 12, r: 0.35, h: 1.75, hurt: (n) => { onHunter++; dmg += n; } };
  const foe = { pos: { x: 0, y: 0, z: 12 }, radius: 0.35, height: 1.75, sinceShot: 0, hurt: () => {} };
  const g = sim.spawn('ar_gunner', { x: 0, y: 0, z: 0 }, 5, { aggro: true });
  sim.foe = (e) => (e === g ? foe : null);
  sim.damage(g, 1, hit);
  const v = new Volley(), p = player(0, 16), dt = 1 / 30;
  for (let t = 0; t < 30 * 20; t++) {
    g.pos.x = 0; g.pos.z = 0;            // the poacher holds its ground (no running up to melee)
    sim.update(dt, p);
    if (withVolley) v.update(dt, sim, [hunter]);
  }
  return { onPlayer, onHunter, dmg, blocked: v.blocked };
}

test('a poacher\'s shots at a hunter hit the hunter and stop there, not the player behind', async () => {
  const off = await duel(false);
  assert.equal(off.onHunter, 0);
  assert.ok(off.onPlayer > 0, `without the volley the shots fly through the hunter into the player (${off.onPlayer})`);
  const on = await duel(true);
  assert.ok(on.onHunter >= 3, `the hunter is hit (${on.onHunter})`);
  assert.equal(on.blocked, on.onHunter);
  assert.equal(on.onPlayer, 0, 'nothing gets past the hunter to the player');
  const { shotDamage } = await load('/src/game/life/volley.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  const per = shotDamage({ def: ENEMIES.ar_gunner, level: 5, rare: false, attack: undefined }, { kind: 'shot' });
  assert.ok(per > 0 && on.dmg === per * on.onHunter, `each shot does the poacher's rifle damage (${per})`);
});

test('a hunter standing between a poacher and the player takes the shot meant for the player', async () => {
  const { Volley } = await load('/src/game/life/volley.ts');
  const sim = await setup();
  let onPlayer = 0, onHunter = 0;
  sim.onPlayerHit = () => { onPlayer++; };
  const g = sim.spawn('ar_gunner', { x: 0, y: 0, z: 0 }, 5, { aggro: true });
  const v = new Volley(), p = player(0, 20), dt = 1 / 30;
  const hunter = { id: 'oskar', x: 0, y: 0, z: 10, r: 0.35, h: 1.75, hurt: () => { onHunter++; } };
  for (let t = 0; t < 30 * 20; t++) { g.pos.x = 0; g.pos.z = 0; sim.update(dt, p); v.update(dt, sim, [hunter]); }
  assert.ok(onHunter > 0, `the hunter in the way is hit (${onHunter})`);
  assert.equal(onPlayer, 0, 'the player behind them is not');
  // step the hunter out of the line: the player is hit again
  hunter.x = 4;
  for (let t = 0; t < 30 * 20; t++) { g.pos.x = 0; g.pos.z = 0; sim.update(dt, p); v.update(dt, sim, [hunter]); }
  assert.ok(onPlayer > 0, `out of the line, the shots reach the player (${onPlayer})`);
});

test('a thrown fire pot\'s splash catches a hunter beside the player', async () => {
  const { Volley } = await load('/src/game/life/volley.ts');
  const sim = await setup();
  let onHunter = 0;
  sim.onPlayerHit = () => {};
  const s = sim.spawn('ar_skirm', { x: 0, y: 0, z: 0 }, 5, { aggro: true });
  const v = new Volley(), p = player(0, 14), dt = 1 / 30;
  const hunter = { id: 'tamsin', x: 1.2, y: 0, z: 14, r: 0.35, h: 1.75, hurt: () => { onHunter++; } };
  for (let t = 0; t < 30 * 40; t++) { s.pos.x = 0; s.pos.z = 0; sim.update(dt, p); v.update(dt, sim, [hunter]); }
  assert.ok(v.splashed > 0, `a pot burst on them (${v.splashed} splashes, ${onHunter} hits)`);
});

test('far hunts by rule: a hunter thins a camp at their level, is worn by it, falls to one above it', async () => {
  const { FarFights, takeEvery, hurtPerTake } = await load('/src/game/life/farfight.ts');
  const camp = { id: 'wolves', n: 4, level: [3, 5], respawn: 300 };
  const f = new FarFights();
  const h = { id: 'tamsin', level: 5, weapon: 'rifle', hp: 100, maxHp: 100 };
  // a wolf in about half a minute
  const every = takeEvery(h, camp);
  assert.ok(every > 18 && every < 40, `${every.toFixed(1)} s an animal`);
  let t = 0, took = 0;
  for (; t < 240; t += 0.5) if (f.step(0.5, t, h, camp, false) === 'took') took++;
  assert.equal(took, 4, 'the whole camp in four minutes, and no more');
  assert.equal(f.owedAt('wolves', t), 4);
  assert.ok(h.hp < 100 && h.hp > 50, `worn, not down (${h.hp.toFixed(0)})`);
  // the camp is back after its respawn
  assert.equal(f.owedAt('wolves', 240 + 300), 0);
  // a camp above the hunter: slower, dearer, and they fall
  const bears = { id: 'bears', n: 6, level: [9, 11], respawn: 600 };
  const low = { id: 'oskar', level: 4, weapon: 'revolver', hp: 100, maxHp: 100 };
  assert.ok(takeEvery(low, bears) > every * 1.3 && hurtPerTake(low, bears) > hurtPerTake(h, camp) * 3);
  let fell = false;
  for (let s = 0; s < 1200 && !fell; s += 0.5) fell = f.step(0.5, s, low, bears, false) === 'fell';
  assert.ok(fell && low.hp === 0, 'the hunter falls out there');
  assert.ok(f.owedAt('bears', 0) < 6, 'having taken only part of the camp');
  // the player's quarry is left alone
  const g = new FarFights(), q = { ...h, hp: 100 };
  for (let s = 0; s < 600; s += 0.5) assert.equal(g.step(0.5, s, q, camp, true), null);
  assert.equal(g.owedAt('wolves', 600), 0);
});

test('a camp that fills as the player comes near is short what the far hunters took', async () => {
  const { FarFights, UNSEEN } = await load('/src/game/life/farfight.ts');
  const camp = { id: 'test_wolves', loc: 'x', radius: 12, zone: 'pinewood', enemies: [{ def: 'sw_wolf', count: 4 }], level: [3, 4], respawn: 300, rareChance: 0 };
  const sim = await setup([camp]);
  const p = player(0, 100), dt = 1 / 30;
  const here = () => sim.enemies.filter((e) => e.camp === 'test_wolves').length;
  for (let t = 0; t < 30 * 3; t++) sim.update(dt, p);
  assert.equal(here(), 4, 'the camp filled (player 100 m off)');
  // two were taken by a hunter out of sight: they leave the sim at once, out of the player's view
  const f = new FarFights(), h = { id: 'tamsin', level: 6, weapon: 'rifle', hp: 100, maxHp: 100 }, c = { id: 'test_wolves', n: 4, level: [3, 4], respawn: 300 };
  let t = 0; while (f.owedAt('test_wolves', t) < 2) { f.step(0.5, t, h, c, false); t += 0.5; }
  assert.ok(100 > UNSEEN);
  assert.equal(f.payOut(sim, t, p.pos.x, p.pos.z), 2);
  assert.equal(here(), 2);
  assert.equal(f.owedAt('test_wolves', t), 0, 'paid');
  // and they stay gone while the camp's respawn runs
  for (let k = 0; k < 30 * 20; k++) sim.update(dt, p);
  assert.equal(here(), 2, 'not back within the respawn time');
  // never in the player's sight: a debt is not paid with the player standing by
  const f2 = new FarFights(); t = 0; while (f2.owedAt('test_wolves', t) < 1) { f2.step(0.5, t, h, c, false); t += 0.5; }
  assert.equal(f2.payOut(sim, t, 0, 5), 0, 'the player is at the camp');
});
