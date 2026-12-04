// Bodies and edges (lane R4-B): a creature knocked back by a hit (a weak-point stagger, a body
// flinch) or sliding as it dies keeps to the floor it stood on: walkable ground no more than a step
// down, never off a landing or a deck (EnemySim.canWalk). In real collision: Cinder Lookout's
// landings (built as src/world/sites2.ts builds them, with the stair openings where a knock could
// drop a body onto the flight below) and the canopy town's decks round its camps. The hunter does
// not take positional knock-back (src/main.ts uses only the damage of a blow), so there is nothing
// of hers to clamp; a dodge is clamped by src/game/dodge.ts ledgeClamp.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { forestWorld } from './forestworld.mjs';
import { realmWorld } from './realmworld.mjs';
import { zone } from './camps.mjs';

after(unload);

/** The creature-body queries of src/world/world.ts over a built Physics world. */
async function bodyWorld(ph) {
  const THREE = await load('three');
  const { DECKS } = await load('/src/world/kit.ts');
  const o = new THREE.Vector3(), dn = new THREE.Vector3(0, -1, 0), d = new THREE.Vector3();
  const walkable = (h, tag) => tag === 'ground' || DECKS.has(h) || ph.isMesh(h);
  return {
    floorY(x, y, z) { const h = ph.raycast(o.set(x, y + 0.5, z), dn, 60, 1); return h ? h.point.y : null; },
    waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }),
    los(ax, ay, az, bx, by, bz) { d.set(bx - ax, by - ay, bz - az); const l = d.length(); if (l < 1e-6) return true; d.multiplyScalar(1 / l); return !ph.raycast(o.set(ax, ay, az), d, l, 1); },
    ground(x, yTop, z, depth, r, out) {
      const pr = Math.max(0.08, Math.min(0.3, r * 0.6));
      const sh = ph.sphereCast(o.set(x, yTop + pr, z), dn, pr, depth, 1);
      if (!sh) return false;
      const y = yTop - sh.dist, walk = walkable(sh.collider, sh.tag);
      out.y = y; out.walkable = walk; out.nx = sh.normal.x; out.ny = sh.normal.y; out.nz = sh.normal.z;
      const rh = ph.raycast(o.set(x, yTop + pr, z), dn, depth + pr * 2 + 0.05, 1);
      if (rh && y - rh.point.y < 0.2 && rh.point.y - y < 0.2) {
        const rw = walkable(rh.collider, rh.tag);
        if (rw && (walk || y - rh.point.y < 0.05)) { out.y = rh.point.y; out.walkable = true; out.nx = rh.normal.x; out.ny = rh.normal.y; out.nz = rh.normal.z; }
      }
      if (out.ny < 0) { out.nx = -out.nx; out.ny = -out.ny; out.nz = -out.nz; }
      return true;
    },
    sweep(x, y, z, r, y0, y1, dx, dz, dist) { const hh = Math.max(0, (y1 - y0) / 2 - r); const hit = ph.capsuleCast(x, y + (y0 + y1) / 2, z, hh, r, dx, 0, dz, dist, 1 | 32); return hit ? hit.dist : dist; },
    clear(x, y, z, r, y0, y1) {
      let hit = false; const n = Math.max(1, Math.ceil((y1 - y0 - 2 * r) / r) + 1);
      for (let i = 0; i < n && !hit; i++) { const cy = y + y0 + r + (n > 1 ? (i / (n - 1)) * Math.max(0, y1 - y0 - 2 * r) : 0); ph.overlapSphere(o.set(x, cy, z), r, 1, () => { hit = true; }); }
      return !hit;
    },
  };
}

/**
 * Each kind at each spot is hit from 8 sides in turn, so every knock drives it toward some edge: a
 * weak-point hit (a stagger), then body hits, then one that kills it, a second apart each. Returns
 * the drops below the floor it stood on of more than its step (EnemySim stepH) as strings.
 */
async function knock(ph, spots, kinds, hunter) {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  const world = await bodyWorld(ph);
  const bad = []; let n = 0;
  for (const s of spots) for (const id of kinds) for (let k = 0; k < 8; k++) {
    const sim = new EnemySim(world, { bus: new EventBus(), rng: () => 0.5, camps: [] });
    sim.onPlayerHit = () => {};
    const def = ENEMIES[id], lvl = def.levels[0];
    const player = { pos: hunter(s), vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: lvl, crouching: false, sinceShot: 99 };
    const e = sim.spawn(id, { x: s.x, y: s.y, z: s.z }, lvl, { aggro: true });
    for (let i = 0; i < 6; i++) sim.update(1 / 30, player);
    const a = (k / 8) * Math.PI * 2, dir = { x: Math.sin(a), y: 0, z: Math.cos(a) };
    const hit = (part, amount) => sim.damage(e, amount, { weapon: 'rifle', crit: false, part, point: { x: e.pos.x, y: e.pos.y + 0.8, z: e.pos.z }, dir, stagger: 0 });
    const plan = [['weak', 1], ['body', 1], ['body', 1], ['body', e.maxHp * 2]];
    // the drop of the floor under it from where each blow found it, over the knock that follows (it
    // may walk down a stair, or off one mid-lunge, of its own accord between blows)
    let yHit = e.floorRef, drop = 0;
    for (let t = 0; t < plan.length * 30 + 45; t++) {
      if (t % 30 === 0 && plan[t / 30]) { const [part, amt] = plan[t / 30]; yHit = e.floorRef; hit(part, amt); }
      sim.update(1 / 30, player);
      if (e.state === 'stagger' || e.state === 'dying') drop = Math.max(drop, yHit - e.floorRef);
      else yHit = e.floorRef;
    }
    n++;
    if (drop > e.stepH + 0.05) bad.push(`${s.name} ${id} knocked ${['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][k]}: ${drop.toFixed(2)} m down`);
  }
  return { bad, n };
}

test('Cinder Lookout: a creature knocked about on a landing stays on it', async () => {
  const { ph, layout } = await forestWorld();
  const C = layout.CRAG, g = layout.groundHeight(C.x, C.z), spots = [];
  for (let i = 1; i <= 3; i++) {
    const L = g + i * 5.2, sx = i % 2 ? 1 : -1, dir = i % 2 ? 1 : -1;
    // beside the stair opening where its inner rail stops, at a rail corner, by the outer strip, mid-deck
    for (const [x, z, what] of [[sx * 1.8, dir * 2.6, 'by the stairwell'], [sx * 1.9, -dir * 3.0, 'by the inner rail'], [-sx * 4.3, 4.2, 'in a corner'], [sx * 4.6, dir * 4.7, 'past the stairhead'], [0.5, -0.8, 'mid-deck']])
      spots.push({ name: `landing ${i} ${what}`, x: C.x + x, y: L, z: C.z + z });
  }
  const { bad, n } = await knock(ph, spots, ['ar_gunner', 'ar_hound', 'sw_stag'], (s) => ({ x: C.x - (s.x - C.x) * 0.3, y: s.y, z: C.z - (s.z - C.z) * 0.3 }));
  assert.deepEqual(bad, [], `${bad.length} of ${n} knocks dropped a body off its floor`);
});

test('the canopy town: a creature knocked about on a deck by its camp stays on it', async () => {
  const { ph } = await realmWorld('canopy');
  const { locs, data } = await zone();
  const spots = [];
  for (const c of Object.values(data.CAMPS ?? {})) {
    const l = locs.loc(c.loc);
    if (!l || l.realm !== 'canopy') continue;
    for (let j = 0; j < 4; j++) { const a = j * 1.57 + 0.4, r = Math.min(c.radius ?? 6, 6) * 0.8; spots.push({ name: `${c.loc} ${j}`, x: l.pos.x + Math.sin(a) * r, y: l.pos.y, z: l.pos.z + Math.cos(a) * r }); }
  }
  assert.ok(spots.length >= 8, `canopy spots: ${spots.length}`);
  const world = await bodyWorld(ph);
  // only spots on a floor at the camp's height (a ring of spots can fall past a deck's edge)
  const on = spots.filter((s) => { const y = world.floorY(s.x, s.y + 0.6, s.z); return y !== null && Math.abs(y - s.y) < 0.4 && (s.y = y, true); });
  const { bad, n } = await knock(ph, on, ['sb_sentinel', 'sw_stag', 'ar_hound'], (s) => ({ x: s.x + 3, y: s.y, z: s.z + 3 }));
  assert.deepEqual(bad, [], `${bad.length} of ${n} knocks dropped a body off its deck`);
});
