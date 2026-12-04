// A strike that travels (a wolf's lunge, a boar's charge) hurts a hunter who stands still, and a
// sidestep out of its line dodges it. The game holds every body at arm's length from the hunter
// (src/game/ai/tuning.ts armsLength, applied in src/main.ts after each sim update); these runs do the
// same, so a lunge that only connected inside the hunter's capsule would never land here either.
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

/**
 * One creature against the hunter for `secs`. `dodge` sidesteps 4 m in 0.28 s (src/game/dodge.ts),
 * starting `lead` s before each strike of `kind` leaves the ground. Returns strikes of that kind and
 * how many drew blood.
 */
async function duel(def, kind, { secs = 90, dodge = false, lead = 0.12, fps = 60 } = {}) {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { armsLength } = await load('/src/game/ai/tuning.ts');
  let s = 11; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const sim = new EnemySim(flat(), { rng, bus, camps: [], safe: [], elites: {}, bosses: {} });
  const player = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: 3, crouching: false, sinceShot: 99 };
  const e = sim.spawn(def, { x: 0, y: 0, z: 10 }, 3, { aggro: true });
  let strikes = 0, hurt = 0, live = false, side = 1, dodgeT = -1, seen = -1;
  bus.on('enemyAttack', (ev) => { live = ev.attack === kind; if (live) strikes++; });
  sim.onPlayerHit = () => { if (live) hurt++; };
  const dt = 1 / fps;
  for (let i = 0; i < secs * fps; i++) {
    // the dodge: 4 m sideways to the line of the strike, over 0.28 s
    if (dodge && e.state === 'windup' && e.attack?.kind === kind && seen !== e.attackAt && e.stateDur - e.stateTime <= lead) {
      seen = e.attackAt; dodgeT = 0; side = -side;
    }
    if (dodgeT >= 0) {
      const dx = player.pos.x - e.pos.x, dz = player.pos.z - e.pos.z, l = Math.hypot(dx, dz) || 1;
      player.pos.x += (-dz / l) * side * (4 / 0.28) * dt; player.pos.z += (dx / l) * side * (4 / 0.28) * dt;
      dodgeT += dt; if (dodgeT >= 0.28) dodgeT = -1;
    }
    sim.update(dt, player);
    if (!['windup', 'attack'].includes(e.state)) live = false;
    // the game's hold (src/main.ts): every grounded body back to arm's length
    const min = armsLength(e.def.radius * e.scale / (e.def.scale ?? 1));
    const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, d = Math.hypot(dx, dz);
    if (d < min && d > 1e-2) sim.shove(e, player.pos.x + (dx / d) * min, player.pos.z + (dz / d) * min);
    // keep the fight near the middle of the flat
    if (Math.hypot(player.pos.x, player.pos.z) > 30 && dodgeT < 0) { player.pos.x = 0; player.pos.z = 0; }
  }
  if (process.env.DUEL) console.log(def, kind, dodge, fps, strikes, hurt);
  return { strikes, hurt };
}

test('a wolf\'s lunge hurts a hunter who stands still', async () => {
  const r = await duel('sw_wolf', 'lunge');
  assert.ok(r.strikes >= 4, `the wolf lunges (${r.strikes})`);
  assert.equal(r.hurt, r.strikes, `every lunge that is not dodged lands (${r.hurt} of ${r.strikes})`);
});

test('a sidestep out of the lunge\'s line dodges it', async () => {
  const r = await duel('sw_wolf', 'lunge', { dodge: true });
  assert.ok(r.strikes >= 4, `the wolf lunges (${r.strikes})`);
  assert.equal(r.hurt, 0, `no dodged lunge lands (${r.hurt} of ${r.strikes})`);
});

test('the same at 30 fps', async () => {
  const still = await duel('sw_wolf', 'lunge', { fps: 30 });
  assert.ok(still.strikes >= 4 && still.hurt === still.strikes, JSON.stringify(still));
  const dodged = await duel('sw_wolf', 'lunge', { fps: 30, dodge: true });
  assert.equal(dodged.hurt, 0, JSON.stringify(dodged));
});

test('a boar\'s charge hurts a hunter who stands still', async () => {
  const r = await duel('sw_boar', 'charge');
  assert.ok(r.strikes >= 3, `the boar charges (${r.strikes})`);
  assert.equal(r.hurt, r.strikes, `charges land (${r.hurt} of ${r.strikes})`);
  const d = await duel('sw_boar', 'charge', { dodge: true });
  assert.ok(d.strikes >= 3, `the boar charges (${d.strikes})`);
  assert.equal(d.hurt, 0, `no dodged charge lands (${d.hurt} of ${d.strikes})`);
});
