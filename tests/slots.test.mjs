// Attack slots: at most two attackers on the hunter (one in the Stillwater woods), bosses exempt,
// the one the hunter just hit first in line. docs/V2-PLAN.md lane D step 2; src/game/ai/slots.ts.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const c = (id, dist, o = {}) => ({ id, dist, boss: false, held: false, ...o });

test('the cap: one in the starter woods, two anywhere else', async () => {
  const { capFor } = await load('/src/game/ai/slots.ts');
  assert.equal(capFor(['stillwater', 'stillwater']), 1);
  assert.equal(capFor(['stillwater', 'ashridge']), 2);
  assert.equal(capFor(['hush']), 2);
  assert.equal(capFor([]), 2);
});

test('only the nearest take the slots, holders keep theirs', async () => {
  const { assignSlots } = await load('/src/game/ai/slots.ts');
  const five = [c(1, 9), c(2, 4), c(3, 12), c(4, 6), c(5, 20)];
  assert.deepEqual([...assignSlots(five, 2)].sort(), [2, 4]);
  assert.deepEqual([...assignSlots(five, 1)], [2]);
  // a holder further off keeps its slot over a nearer newcomer while it is at work
  const held = [c(1, 3), c(2, 14, { held: true, idle: 1 })];
  assert.deepEqual([...assignSlots(held, 1)], [2]);
  // ...but not once it idles with someone waiting, nor once it drifts past SLOT_DROP
  assert.deepEqual([...assignSlots([c(1, 3), c(2, 14, { held: true, idle: 7 })], 1)], [1]);
  assert.deepEqual([...assignSlots([c(1, 3), c(2, 31, { held: true, idle: 0 })], 1)], [1]);
});

test('the one just hit goes first in line', async () => {
  const { assignSlots } = await load('/src/game/ai/slots.ts');
  const got = assignSlots([c(1, 3), c(2, 8), c(3, 13, { hitAgo: 0.5 })], 1);
  assert.deepEqual([...got], [3]);
  // an old hit does not count
  assert.deepEqual([...assignSlots([c(1, 3), c(3, 13, { hitAgo: 9 })], 1)], [1]);
});

test('bosses always attack and take a slot when near', async () => {
  const { assignSlots } = await load('/src/game/ai/slots.ts');
  const near = assignSlots([c(9, 10, { boss: true }), c(1, 3), c(2, 5)], 2);
  assert.deepEqual([...near].sort(), [1, 9]);
  const far = assignSlots([c(9, 60, { boss: true }), c(1, 3), c(2, 5)], 2);
  assert.deepEqual([...far].sort(), [1, 2, 9]);
});

test('an attack under way is never cut off', async () => {
  const { assignSlots } = await load('/src/game/ai/slots.ts');
  const got = assignSlots([c(1, 3, { held: true, busy: true }), c(2, 4, { held: true, busy: true })], 1);
  assert.deepEqual([...got].sort(), [1, 2]);
});

// A flat headless world with the body queries: every enemy stands on walkable ground.
function flat() {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }),
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

async function brawl(def, zone) {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  let s = 7; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const camps = [{ id: 'test', loc: 'x', zone, radius: 8, level: [3, 3], enemies: [{ def, count: 5 }], respawn: 999, rareChance: 0 }];
  const sim = new EnemySim(flat(), { rng, bus: new EventBus(), camps, safe: [], elites: {}, bosses: {} });
  let hits = 0; sim.onPlayerHit = () => { hits++; };
  const player = { pos: { x: 0, y: 0, z: 60 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 3, crouching: false, sinceShot: 99 };
  let most = 0, roused = 0;
  for (let t = 0; t < 90 * 30; t++) {
    if (t === 60) player.pos.z = 10; // the camp is up (nothing spawns within 26 m), now walk in
    sim.update(1 / 30, player);
    most = Math.max(most, sim.slots.attacking);
    roused = Math.max(roused, sim.slots.roused);
  }
  const r = { most, roused, hits, over: sim.slots.overCap, cap: sim.slots.cap }; if (process.env.SLOTS_LOG) console.log(def, JSON.stringify(r)); return r;
}

test('a five-wolf pack in the starter woods: never more than one attacking', async () => {
  const r = await brawl('sw_wolf', 'stillwater');
  assert.equal(r.roused, 5, 'the whole pack joins the fight');
  assert.ok(r.hits > 0, 'and the slot holder does attack');
  assert.equal(r.over, 0);
  assert.ok(r.most <= 1, `at most one attacking, saw ${r.most}`);
});

test('five hounds elsewhere: never more than two attacking', async () => {
  const r = await brawl('ar_hound', 'ashridge');
  assert.equal(r.roused, 5);
  assert.equal(r.over, 0);
  assert.ok(r.most <= 2 && r.most >= 1, `one or two attacking, saw ${r.most}`);
});
