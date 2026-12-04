// Where camps may sit (docs/V2-PLAN.md, lane D step 5). The rules live in tests/camps.mjs:
//   no camp's centre steeper than 35 degrees or in water; beasts 8 m off a road; no camp within 30 m
//   of where a ride sets the hunter down; nothing two level bands above a hub or quest step within
//   120 m on the same storey; a camp's disc 8 m outside every settlement's safe ground. Elites are
//   held to the same rules as a small camp.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { unload, load } from './load.mjs';
import { rules, zone } from './camps.mjs';

after(unload);

test('every camp and elite sits where the placement rules allow', async () => {
  const R = await rules();
  const { data } = await zone();
  const bad = [];
  for (const c of data.CAMPS) bad.push(...R.check(c));
  for (const e of Object.values(data.ELITES)) bad.push(...R.check({ id: e.id, loc: e.loc, radius: 3, level: [e.level, e.level], enemies: [{ def: e.base, count: 1 }] }));
  assert.deepEqual(bad, []);
});

// (a hall centre may sit a few metres off the walkway that crosses the hall)
test('camps below and above the forest stand on a walkway', async () => {
  const { data, locs } = await zone();
  const mines = await load('/src/world/mines.ts'), canopy = await load('/src/world/canopy.ts'), heart = await load('/src/world/heartwood.ts');
  const routes = { mines: mines.mineRoutes(), canopy: canopy.canopyRoutes(), heartwood: heart.heartRoutes() };
  // distance from p to the nearest route segment (horizontal), with the height there
  const near = (realm, p) => {
    let best = Infinity;
    for (const r of routes[realm]) for (let i = 0; i < r.pts.length; i++) {
      const a = r.pts[i], b = r.pts[i + 1] ?? a;
      const dx = b[0] - a[0], dz = b[2] - a[2], L = dx * dx + dz * dz;
      const u = L ? Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[2]) * dz) / L)) : 0;
      const x = a[0] + dx * u, y = a[1] + (b[1] - a[1]) * u, z = a[2] + dz * u;
      if (Math.abs(y - p.y) > 2) continue;
      best = Math.min(best, Math.hypot(x - p.x, z - p.z));
    }
    return best;
  };
  const bad = [];
  for (const c of data.CAMPS) {
    const l = locs.loc(c.loc);
    if (l.realm === 'forest') continue;
    const d = near(l.realm, l.pos);
    if (d > 4) bad.push(`${c.id} (${c.loc}): ${d.toFixed(1)} m off the nearest walkway`);
  }
  assert.deepEqual(bad, []);
});

test('the first woods hold small packs, and the count is kept', async () => {
  const { data } = await zone();
  const size = (c) => c.enemies.reduce((a, e) => a + e.count, 0);
  const start = data.CAMPS.find((c) => c.id === 'c_sw_start');
  assert.deepEqual(start.enemies, [{ def: 'sw_wolf', count: 1 }], 'the first camp on the Birch Run is one wolf');
  const big = data.CAMPS.filter((c) => c.level[0] <= 3 && (size(c) < 1 || size(c) > 3)).map((c) => `${c.id}: ${size(c)}`);
  assert.deepEqual(big, [], 'level 1-3 camps are packs of one to three');
  const total = data.CAMPS.reduce((a, c) => a + size(c), 0);
  assert.ok(Math.abs(total - 237) <= 6, `about 237 enemies across the camps (${total})`);
});

// Placement audit, the pure half (the half that needs colliders is scripts/auditbot.js): the forest
// floor's buildings (src/world/plan.ts) against the ground, each other, the roads, the trees and the
// enemy camps, and the placement kit (src/world/placement.ts) itself.


const plan = () => load('/src/world/plan.ts');
const kit = () => load('/src/world/placement.ts');
const layout = () => load('/src/world/layout.ts');

/** Every finding, by kind; printed so a run shows the counts. */
async function audit() {
  const P = await plan(), K = await kit(), L = await layout();
  const { CAMPS } = await load('/src/game/data/enemies.ts');
  const { loc } = await load('/src/world/locs.ts');
  const F = P.footprints(), out = { overlap: [], floor: [], plinth: [], apron: [], step: [], tree: [], camp: [] };
  for (const f of F) {
    // two buildings closer than a metre
    for (const g of F) if (g !== f) for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      const w = P.toWorld(f, (i / 4) * f.hw, (j / 4) * f.hd), q = P.toLocal(g, w.x, w.z);
      if (Math.abs(q.u) < g.hw + 1 && Math.abs(q.v) < g.hd + 1) { if (!out.overlap.includes(f.b.id + '/' + g.b.id)) out.overlap.push(f.b.id + '/' + g.b.id); }
    }
    // the floor clears the ground under it (no terrain through the boards), the plinth is not a tower
    const s = K.seat(f.x, f.z, f.yaw, f.hw, f.hd, 0);
    if (f.floors[0] - s.high < 0.05) out.floor.push(f.b.id + ' ' + (f.floors[0] - s.high).toFixed(2));
    if (f.floors[0] - s.low > 1.6) out.plinth.push(f.b.id + ' ' + (f.floors[0] - s.low).toFixed(2));
    // the two metres out of the door: on dry ground, in no other building, a step down at most 1 m
    const d = P.doorOf(f);
    for (const k of [0.5, 1, 1.5, 2]) for (const sd of [-0.6, 0, 0.6]) {
      const x = d.x + d.nx * k + d.nz * sd, z = d.z + d.nz * k - d.nx * sd, other = P.buildingAt(x, z, 0.2);
      if ((other && other !== f) || L.waterLevel(x, z) > L.groundHeight(x, z) + 0.05) { out.apron.push(f.b.id + ' ' + k + '/' + sd); }
    }
    { const x = d.x + d.nx * 1.2, z = d.z + d.nz * 1.2, drop = d.y - L.groundHeight(x, z); if (drop > 1.0 || drop < -0.05) out.step.push(f.b.id + ' ' + drop.toFixed(2)); }
    // no tree trunk inside a building or its door's apron
    for (const t of L.trees()) { if (Math.abs(t.x - f.x) > 30 || Math.abs(t.z - f.z) > 30) continue; if (P.keepOut(t.x, t.z, t.r)) out.tree.push(f.b.id + ' ' + t.x.toFixed(1) + ',' + t.z.toFixed(1)); }
    // no enemy camp on the forest floor holds a building inside its radius (its pack would spawn and
    // wander on the roof and through the door)
    for (const c of CAMPS) {
      const l = loc(c.loc); if (!l || l.realm !== 'forest') continue;
      const q = P.toLocal(f, l.pos.x, l.pos.z), du = Math.max(0, Math.abs(q.u) - f.hw), dv = Math.max(0, Math.abs(q.v) - f.hd);
      if (Math.hypot(du, dv) < c.radius) out.camp.push(c.id + '>' + f.b.id + ' ' + Math.hypot(du, dv).toFixed(1));
    }
  }
  return out;
}

test('placement audit: buildings, doors, trees and camps', async () => {
  const out = await audit();
  console.log('placement audit', JSON.stringify(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length]))));
  for (const [k, v] of Object.entries(out)) assert.deepEqual(v, [], k);
});

test('free keeps scattered things off roads, out of buildings and doorways', async () => {
  const K = await kit(), P = await plan(), L = await layout();
  for (const f of P.footprints()) {
    assert.equal(K.free(f.x, f.z), false, 'inside ' + f.b.id);
    const d = P.doorOf(f);
    assert.equal(K.free(d.x + d.nx * 1.5, d.z + d.nz * 1.5), false, 'doorway ' + f.b.id);
  }
  const path = L.PATHS[0].pts[2];
  assert.equal(K.free(path[0], path[1]), false, 'on a road');
});

test('spot finds the flattest free site, and every point of it is free', async () => {
  const K = await kit(), P = await plan();
  const f = P.footprints().find((q) => q.b.id === 'cabin');
  const s = K.spot(f.x, f.z, { r: 3, min: 8, max: 20, step: 2, clearing: true });
  assert.ok(s, 'a site near the cabin');
  assert.ok(s.dist >= 8 && s.dist <= 20);
  for (let k = 0; k < 8; k++) { const b = k * Math.PI / 4; assert.ok(K.free(s.x + Math.sin(b) * 3, s.z + Math.cos(b) * 3, { clearing: true }), 'rim ' + k); }
  // nothing in the search ring is flatter by more than the distance tie-break
  for (let d = 8; d <= 20; d += 2) for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d;
    let ok = K.free(x, z, { clearing: true });
    for (let k = 0; ok && k < 8; k++) { const b = k * Math.PI / 4; ok = K.free(x + Math.sin(b) * 3, z + Math.cos(b) * 3, { clearing: true }); }
    if (ok) assert.ok(K.rise(x, z, 3) + d * 0.01 >= s.slope + s.dist * 0.01 - 1e-9);
  }
});

test('seat: the floor clears the ground, the plinth reaches the lowest corner', async () => {
  const K = await kit(), P = await plan();
  for (const f of P.footprints()) {
    const s = K.seat(f.x, f.z, f.yaw, f.hw, f.hd, 0.5);
    assert.ok(s.high >= s.low && s.depth >= s.clear);
    assert.ok(Math.abs(s.depth - (s.floor - s.low)) < 1e-9);
  }
});
