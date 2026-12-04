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
