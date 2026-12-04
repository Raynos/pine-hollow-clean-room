// Bodies and edges (lane R4-B, docs/REVIEW-R4-INTERIM.md P4 and A5: "the stag ran through a
// signpost"). Each walking creature kind is herded past a row of posts (a signpost's 8.5 cm post, a
// fence post, a sapling trunk) at the hunter on the far side, in real collision (rapier, as the
// game's src/world/world.ts sweeps a body), from five lanes; a pass-through is a frame in which a
// post stands inside the creature's drawn body (its flat capsule from tail to muzzle, src/game/ai/
// tuning.ts Body). There must be none. `node tests/posts.test.mjs` prints the counts by kind.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

/** Flat ground and posts, with the creature-body queries src/world/world.ts gives the sim. */
async function postWorld(posts) {
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const { Physics } = await load('/src/core/physics.ts');
  const THREE = await load('three');
  const ph = await Physics.create();
  ph.addBox(0, -0.5, 0, 200, 0.5, 200, undefined, 'ground');
  for (const p of posts) ph.addCylinder(p.x, 1.4, p.z, 1.4, p.r, 'wood');
  const o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), d = new THREE.Vector3();
  return {
    floorY: () => 0, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }),
    los(ax, ay, az, bx, by, bz) { d.set(bx - ax, by - ay, bz - az); const l = d.length(); if (l < 1e-6) return true; d.multiplyScalar(1 / l); return !ph.raycast(o.set(ax, ay, az), d, l, 1); },
    ground(x, yTop, z, depth, r, out) {
      const pr = Math.max(0.08, Math.min(0.3, r * 0.6));
      const sh = ph.sphereCast(o.set(x, yTop + pr, z), down, pr, depth, 1);
      if (!sh) return false;
      out.y = yTop - sh.dist; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = sh.tag === 'ground'; return true;
    },
    sweep(x, y, z, r, y0, y1, dx, dz, dist) { const hh = Math.max(0, (y1 - y0) / 2 - r); const hit = ph.capsuleCast(x, y + (y0 + y1) / 2, z, hh, r, dx, 0, dz, dist, 1); return hit ? hit.dist : dist; },
    clear(x, y, z, r, y0, y1) {
      let hit = false; const n = Math.max(1, Math.ceil((y1 - y0 - 2 * r) / r) + 1);
      for (let i = 0; i < n && !hit; i++) { const cy = y + y0 + r + (n > 1 ? (i / (n - 1)) * Math.max(0, y1 - y0 - 2 * r) : 0); ph.overlapSphere(o.set(x, cy, z), r, 1, (tag) => { if (tag !== 'ground') hit = true; }); }
      return !hit;
    },
  };
}

/** Frames in which a post stands inside a body's drawn flat capsule, deeper than `tol` metres. */
function inside(e, posts, front, back, half, tol = 0.08) {
  const ux = Math.sin(e.yaw), uz = Math.cos(e.yaw);
  const a0 = -Math.max(0, back - half), a1 = Math.max(a0, front - half);
  for (const p of posts) {
    const rx = p.x - e.pos.x, rz = p.z - e.pos.z;
    const t = Math.min(a1, Math.max(a0, rx * ux + rz * uz));
    const dist = Math.hypot(e.pos.x + ux * t - p.x, e.pos.z + uz * t - p.z);
    if (dist < half + p.r - tol) return true;
  }
  return false;
}

export async function herd(kinds) {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { MOTION } = await load('/src/game/ai/tuning.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  // a row across the way: a signpost, fence posts and saplings, 2.4 m apart
  const posts = [];
  for (let i = -4; i <= 4; i++) posts.push({ x: i * 2.4, z: 0, r: [0.085, 0.12, 0.2][(i + 4) % 3] });
  const world = await postWorld(posts);
  const out = {};
  for (const id of kinds) {
    const def = ENEMIES[id];
    let frames = 0, through = 0, crossed = 0;
    for (const lane of [-3.6, -1.2, 0, 1.3, 3.1]) {
      let s = 17; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
      const sim = new EnemySim(world, { rng, bus: new EventBus(), camps: [], safe: [], elites: {}, bosses: {} });
      sim.onPlayerHit = () => {};
      const player = { pos: { x: lane * 0.5, y: 0, z: -9 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: def.levels[0], crouching: false, sinceShot: 99 };
      const e = sim.spawn(id, { x: lane, y: 0, z: 11 }, def.levels[0], { aggro: true });
      // a beast's long body from tail to muzzle; an upright body (a person, an automaton) its trunk:
      // their Body.front is the reach of a blow, not where they stand
      const M = MOTION[def.archetype], B = M.body, k = e.scale, rr = Math.min(B.half * k, def.radius * e.scale / (def.scale ?? 1));
      for (let i = 0; i < 30 * 12; i++) {
        sim.update(1 / 30, player); sim.hold(player.pos.x, 0, player.pos.z);
        frames++;
        if (M.strafes ? inside(e, posts, rr, rr, rr) : inside(e, posts, B.front * k, B.back * k, B.half * k)) through++;
      }
      if (e.pos.z < -1) crossed++;
    }
    out[id] = { frames, through, crossed };
  }
  return out;
}

const WALKERS = ['sw_wolf', 'sw_boar', 'sw_stag', 'ar_bear', 'ar_gunner', 'bk_crawler', 'bk_auto', 'sb_sentinel', 'hu_treant'];

test('no creature kind runs through a post on its way to the hunter', async () => {
  const r = await herd(WALKERS);
  for (const id of WALKERS) {
    assert.equal(r[id].through, 0, `${id}: ${r[id].through} frames with a post inside its body`);
    // the gunner and the automaton fight from range and the treant is wider than the gaps (it has to go round)
    assert.ok(r[id].crossed >= 1 || ['hu_treant', 'ar_gunner', 'bk_auto'].includes(id), `${id} gets past the row (${r[id].crossed} of 5 lanes)`);
  }
});

if (import.meta.url === `file://${process.argv[1]}`) {
  console.log(JSON.stringify(await herd(WALKERS), null, 1));
  await unload();
}
