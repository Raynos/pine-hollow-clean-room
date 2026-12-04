// The lodge's hunters in a fight: they never steal the player's kill, their kills count for nobody,
// and an animal turns on whoever hurt it most. docs/V2-PLAN.md lane F step 3; src/game/life/claims.ts,
// src/game/life/fight.ts and the lane F hooks in src/game/ai/sim.ts.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('a hunter finishes only what they started', async () => {
  const { Claims, PLAYER } = await load('/src/game/life/claims.ts');
  const c = new Claims();
  // nobody has touched it: the hunter may start it
  assert.equal(c.mayShoot('tamsin', 1, false), true);
  // ...but never starts on an animal one of the player's quests wants killed (it stays the player's)
  assert.equal(c.mayShoot('tamsin', 1, true), false, 'a hunter leaves the player\'s quarry alone');
  // the player started it: no hunter may shoot it, quest target or not
  c.hit(2, PLAYER, 30);
  assert.equal(c.mayShoot('tamsin', 2, false), false);
  assert.equal(c.mayShoot('tamsin', 2, true), false);
  // a hunter started it: that hunter may finish it, another may not
  c.hit(3, 'tamsin', 40);
  assert.equal(c.mayShoot('tamsin', 3, false), true);
  assert.equal(c.mayShoot('oskar', 3, false), false);
  // the player joins in on a quest target the hunter started: the hunter stops
  c.hit(3, PLAYER, 10);
  assert.equal(c.mayShoot('tamsin', 3, true), false, 'a quest target the player has hurt is left to the player');
  assert.equal(c.mayShoot('tamsin', 3, false), true, 'an animal no quest wants, the hunter may still finish');
});

test('the kill is the player\'s when the player did as much harm', async () => {
  const { Claims, PLAYER } = await load('/src/game/life/claims.ts');
  const c = new Claims();
  c.hit(1, 'tamsin', 30); c.hit(1, PLAYER, 50);
  assert.equal(c.credit(1, 'tamsin', 15), null, 'player 50 against hunter 45: the player\'s');
  c.hit(2, 'tamsin', 30); c.hit(2, PLAYER, 10);
  assert.equal(c.credit(2, 'tamsin', 20), 'tamsin', 'player 10 against hunter 50: the hunter\'s');
  assert.equal(c.credit(3, 'tamsin', 60), 'tamsin', 'the player never touched it');
  // who an animal turns on: whoever hurt it most, the player on a tie
  c.hit(4, 'oskar', 20); assert.equal(c.top(4), 'oskar');
  c.hit(4, PLAYER, 20); assert.equal(c.top(4), PLAYER);
  c.hit(4, 'oskar', 1); assert.equal(c.top(4), 'oskar');
  assert.equal(c.top(5), null);
});

function flat() {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }),
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

async function setup() {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Game } = await load('/src/game/game.ts');
  let s = 11; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const sim = new EnemySim(flat(), { rng, bus, camps: [], safe: [], elites: {}, bosses: {} });
  const game = new Game({ bus, rng, persist: false });
  return { sim, bus, game };
}
const hit = (by, forPlayer) => ({ weapon: 'rifle', crit: false, part: 'body', point: { x: 0, y: 0.5, z: 0 }, dir: { x: 0, y: 0, z: 1 }, stagger: 0, by, forPlayer });

test('a hunter\'s kill counts for no quest, xp or loot; the player\'s does', async () => {
  const { sim, bus, game } = await setup();
  const q = game.quests;
  q.start('mq1_tracks', true);
  for (let i = 0; i < 3; i++) q.completeObjective('mq1_tracks', 0);   // arrive, talk, reach the dock
  const wolves = () => q.objectiveText('mq1_tracks')[0];
  assert.match(wolves().text, /wolves|Wolves/);
  const killed = []; bus.on('enemyKilled', (e) => killed.push(e));
  const xp0 = game.player.xp;
  // a hunter's kill
  const a = sim.spawn('sw_wolf', { x: 0, y: 0, z: 0 }, 2);
  sim.damage(a, 9999, hit('tamsin'));
  assert.equal(killed.at(-1).by, 'tamsin');
  assert.equal(wolves().have, 0, 'no quest progress');
  assert.equal(game.player.xp, xp0, 'no xp');
  // a hunter's killing shot on one the player hurt more: the player's kill
  const b = sim.spawn('sw_wolf', { x: 3, y: 0, z: 0 }, 2);
  sim.damage(b, 9999, hit('tamsin', true));
  assert.equal(killed.at(-1).by, undefined);
  assert.equal(wolves().have, 1);
  assert.ok(game.player.xp > xp0, 'xp for the player');
  // the player's own kill, as ever
  const c = sim.spawn('sw_wolf', { x: 6, y: 0, z: 0 }, 2);
  sim.damage(c, 9999, hit(undefined));
  assert.equal(killed.at(-1).by, undefined);
  assert.equal(wolves().have, 2);
});

test('an animal fights the hunter who hurt it, and its bites land on them', async () => {
  const { sim } = await setup();
  let onPlayer = 0, onHunter = 0;
  sim.onPlayerHit = () => { onPlayer++; };
  const foe = { pos: { x: 0, y: 0, z: 4 }, radius: 0.35, height: 1.75, sinceShot: 0, hurt: () => { onHunter++; } };
  const w = sim.spawn('sw_wolf', { x: 0, y: 0, z: 0 }, 2, { aggro: true });
  sim.foe = (e) => (e === w ? foe : null);
  sim.damage(w, 1, hit('tamsin'));
  const player = { pos: { x: 0, y: 0, z: -12 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 3, crouching: false, sinceShot: 99 };
  for (let t = 0; t < 30 * 20; t++) sim.update(1 / 30, player);
  assert.ok(onHunter > 0, `the wolf bit the hunter (${onHunter})`);
  assert.equal(onPlayer, 0, 'and never the player standing by');
  // with no foe it is the player's again
  sim.foe = null;
  player.pos.z = 2;
  for (let t = 0; t < 30 * 20; t++) sim.update(1 / 30, player);
  assert.ok(onPlayer > 0, 'back on the player');
});
