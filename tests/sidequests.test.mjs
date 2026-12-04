import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { realmWorld } from './realmworld.mjs';
import { zone } from './camps.mjs';

after(unload);

test('the marked hunts contain enough prey before any respawn', async () => {
  const { data, locs } = await zone();
  for (const id of ['sq_jory', 'sq_lanterns']) {
    const step = data.QUESTS[id].steps.find(s => s.objectives.some(o => o.kind === 'kill'));
    const o = step.objectives.find(o => o.kind === 'kill');
    const home = locs.loc(step.marker);
    let count = 0;
    for (const camp of data.CAMPS) {
      const spot = locs.loc(camp.loc);
      if (spot.realm !== home.realm || Math.hypot(spot.pos.x - home.pos.x,
          spot.pos.y - home.pos.y, spot.pos.z - home.pos.z) > 45) continue;
      for (const slot of camp.enemies) if (slot.def === o.enemy) count += slot.count;
    }
    assert.ok(count >= o.count, id + ' has ' + count + ' prey near its marker');
  }
});

test('every aerie nest is reachable on the same walkable deck as its marker', async () => {
  const { ph } = await realmWorld('canopy');
  const { WalkGrid } = await load('/src/game/life/walkgrid.ts');
  const { walkProbe } = await load('/src/game/life/walkprobe.ts');
  const { TARGETS } = await load('/src/game/data/targets.ts');
  const { loc } = await load('/src/world/locs.ts');
  const p = loc('aerie').pos, probe = walkProbe(ph);
  probe.ground = () => p.y;
  probe.water = () => -Infinity;
  const grid = new WalkGrid(probe);
  grid.bakeNow(p.x, p.z, 10);
  for (const [, dx, dz] of TARGETS.aerie_nest.at) {
    const x = p.x + dx, z = p.z + dz, floor = probe.floor(x, p.y + 5.5, z, 8);
    assert.ok(floor !== null && Math.abs(floor - p.y) < 0.8);
    assert.ok(grid.fits(x, z) && grid.path(p.x, p.z, x, z));
  }
});
