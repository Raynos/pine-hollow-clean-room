// Arm's length (src/game/ai/tuning.ts eyeClear, armsLength; EnemySim.hold). A scale 1.6 wolf once
// stood inside the first-person camera (docs/REVIEW-R2-INTERIM.md): the sim held centres apart by a
// radius, but a wolf's muzzle is 1.3 m ahead of its centre. Now the drawn body (Body: front, back,
// half its width) keeps eyeClear(r) from the hunter's axis through every approach, bite, lunge and
// charge, a pack rings the hunter instead of stacking, and every blow still lands.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

function flat() {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 5000, y: 0, z: 5000 }),
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

/** Enemies of `def` (the first may be a legend) run at a hunter who stands still (or walks into them). */
async function fight(def, { n = 1, elite, only, secs = 40, walk = false, lvl = 3 } = {}) {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  let s = 11; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const sim = new EnemySim(flat(), { rng, bus, camps: [], safe: [], bosses: {} });
  const player = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 5, crouching: false, sinceShot: 99 };
  const mobs = [];
  for (let k = 0; k < n; k++) {
    const a = (k - (n - 1) / 2) * 0.35;
    mobs.push(sim.spawn(def, { x: Math.sin(a) * 9, y: 0, z: Math.cos(a) * 9 }, lvl, k === 0 && elite ? { aggro: true, elite } : { aggro: true }));
  }
  const out = { worst: Infinity, clear: mobs[0].clear, hits: 0, strikes: {}, cross: 0, close2: 0 };
  sim.onPlayerHit = () => { out.hits++; };
  bus.on('enemyAttack', (ev) => { out.strikes[ev.attack] = (out.strikes[ev.attack] ?? 0) + 1; });
  const dt = 1 / 60;
  for (let i = 0; i < secs * 60; i++) {
    for (const e of mobs) {
      if (only) e.def.attacks.forEach((a, j) => { if (a.id !== only) e.cd[j] = Math.max(e.cd[j], 5); });
      e.hp = Math.max(e.hp, e.maxHp * 0.5);
    }
    // a hunter who walks: straight at the nearest body, 3 m/s
    if (walk) {
      const e = mobs[0], dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, l = Math.hypot(dx, dz) || 1;
      player.pos.x += (dx / l) * 3 * dt; player.pos.z += (dz / l) * 3 * dt;
    }
    sim.update(dt, player);
    sim.hold(player.pos.x, player.pos.y, player.pos.z);
    for (const e of mobs) out.worst = Math.min(out.worst, sim.bodyGap(e, player.pos.x, player.pos.z) / e.clear);
    // the pack: two bodies near the hunter that overlap (centre lines nearer than their widths)
    const near = mobs.filter((e) => Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 5);
    if (near.length > 1) out.close2++;
    for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) {
      const A = near[a], B = near[b];
      const ax = Math.sin(A.yaw), az = Math.cos(A.yaw), bx = Math.sin(B.yaw), bz = Math.cos(B.yaw);
      let dmin = Infinity;
      for (let u = 0; u <= 8; u++) for (let v = 0; v <= 8; v++) {
        const ta = -A.back + (A.front + A.back) * u / 8, tb = -B.back + (B.front + B.back) * v / 8;
        dmin = Math.min(dmin, Math.hypot(A.pos.x + ax * ta - B.pos.x - bx * tb, A.pos.z + az * ta - B.pos.z - bz * tb));
      }
      if (dmin < A.half + B.half) out.cross++;
    }
  }
  if (process.env.AL_LOG) console.log(def, JSON.stringify({ ...out, worstM: +(out.worst * out.clear).toFixed(3) }));
  return out;
}

const CASES = [
  ['a wolf', 'sw_wolf', {}],
  ['Old Whitemuzzle (scale 1.6)', 'sw_wolf', { elite: 'el_whitemuzzle' }],
  ['a boar', 'sw_boar', {}],
  ['Cartbreaker (scale 2.2)', 'sw_boar', { elite: 'el_cartbreaker' }],
  ['a bear', 'ar_bear', { lvl: 5 }],
  ['a trapper with his knife', 'ar_skirm', { only: 'knife', lvl: 5 }],
];

for (const [name, def, o] of CASES) {
  test(`${name}: its body stays out of the eye, and its blows land`, async () => {
    const r = await fight(def, o);
    assert.ok(r.worst >= 0.98, `nearest body ${(r.worst * r.clear).toFixed(2)} m against ${r.clear.toFixed(2)} m`);
    const n = Object.values(r.strikes).reduce((a, b) => a + b, 0);
    assert.ok(n >= 4, `it strikes (${JSON.stringify(r.strikes)})`);
    assert.ok(r.hits >= n * 0.8, `${r.hits} of ${n} strikes land on a hunter who stands still (${JSON.stringify(r.strikes)})`);
  });
}

test('the clearance grows with the body: a person at arm\'s length, a big wolf about a metre', async () => {
  const { eyeClear, armsLength, MOTION } = await load('/src/game/ai/tuning.ts');
  const { ENEMIES, ELITES } = await load('/src/game/data/index.ts');
  const r = (id, k = 1) => ENEMIES[id].radius * k;
  assert.ok(eyeClear(r('ar_skirm')) > 0.6 && eyeClear(r('ar_skirm')) < 0.85, 'a person');
  const alpha = eyeClear(r('sw_wolf', ELITES.el_whitemuzzle.scale));
  assert.ok(alpha >= 0.9 && alpha <= 1.2, `Old Whitemuzzle's muzzle ${alpha.toFixed(2)} m from the eye`);
  assert.ok(eyeClear(r('sw_boar')) > eyeClear(r('sw_wolf')), 'a boar a little more than a wolf');
  // head-on, arm's length is the body's reach plus the clearance
  assert.equal(armsLength(0.45, MOTION.wolf.body.front), MOTION.wolf.body.front + eyeClear(0.45));
});

test('a hunter who walks into a wolf pushes it back; it never ends up in the eye', async () => {
  const r = await fight('sw_wolf', { walk: true, elite: 'el_whitemuzzle', secs: 20 });
  assert.ok(r.worst >= 0.98, `nearest body ${(r.worst * r.clear).toFixed(2)} m against ${r.clear.toFixed(2)} m`);
});

// four hounds in the Ashridge woods, where two may set on the hunter at once (src/game/ai/slots.ts)
test('a pack rings the hunter: no two wolves near the hunter stand inside each other', async () => {
  const r = await fight('ar_hound', { n: 4, secs: 60, lvl: 4 });
  assert.ok(r.worst >= 0.98, `nearest body ${(r.worst * r.clear).toFixed(2)} m`);
  assert.ok(r.close2 > 60, `the pack comes in (${r.close2} frames with two near)`);
  assert.ok(r.cross <= r.close2 * 0.05, `bodies cross in ${r.cross} of ${r.close2} frames`);
  assert.ok(r.hits >= 4, `the pack bites (${r.hits})`);
});

// Lane U (lane S's note): a body with its back to a wall cannot be pushed back, so a hunter who walked
// on into it ended up with the eye inside it. Now what the body cannot give the hunter gives: EnemySim.hold
// hands back the metres to put the hunter off (the game feeds them to the controller's next move).
// A bear and Old Whitemuzzle, each backed to a cliff edge, the hunter walking straight at them for 5 s:
// before, the body came to 87% and 84% of arm's length (it could only slide along the edge); now 100%.
test('a hunter who walks into a body that cannot give ground is the one held off', async () => {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const EDGE = 2.4;
  const world = flat();
  const g0 = world.ground;
  world.ground = (x, yTop, z, depth, r, out) => (z + r > EDGE ? false : g0(x, yTop, z, depth, r, out));
  world.floorY = (x, y, z) => (z > EDGE ? null : 0);
  const bad = [];
  for (const [def, opts] of [['ar_bear', {}], ['sw_wolf', { elite: 'el_whitemuzzle' }]]) {
    let s = 5; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const sim = new EnemySim(world, { rng, bus: new EventBus(), camps: [], safe: [], bosses: {} });
    const e = sim.spawn(def, { x: 0, y: 0, z: EDGE - 0.6 }, 3, opts);
    e.yaw = Math.PI;   // facing the hunter, its back to the edge
    const player = { pos: { x: 0, y: 0, z: -4 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 3, crouching: false, sinceShot: 99 };
    const push = { x: 0, z: 0 }, dt = 1 / 60;
    let worst = Infinity;
    for (let i = 0; i < 5 * 60; i++) {
      const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, l = Math.hypot(dx, dz) || 1;
      player.pos.x += (dx / l) * 3 * dt + push.x; player.pos.z += (dz / l) * 3 * dt + push.z;
      push.x = push.z = 0;
      e.hp = e.maxHp;
      sim.update(dt, player);
      sim.hold(player.pos.x, player.pos.y, player.pos.z, push);
      // the eye as the next frame's move leaves it (the push is applied with it)
      worst = Math.min(worst, sim.bodyGap(e, player.pos.x + push.x, player.pos.z + push.z) / e.clear);
    }
    if (worst < 0.9) bad.push(`${def}: nearest body ${(worst * e.clear).toFixed(2)} m of ${e.clear.toFixed(2)}`);
  }
  assert.deepEqual(bad, []);
});
