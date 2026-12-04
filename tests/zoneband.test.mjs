// The zone band never flashes on a road (docs/REVIEW-R3-INTERIM.md, M2): walking to the lookout at
// level 5 showed "The Hush, Levels 13-15" for a few steps, where the ring road passes the root door
// and the crag road passes the Greywood's western edge. The zone is the nearest forest place's, held
// until another zone's place is ZONE_HOLD metres nearer (src/game/director.ts scanPlace).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

/** Every road walked both ways at a run; each stretch of road spent in one zone, in metres. */
async function walkRoads() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Director } = await load('/src/game/director.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { flatWorld } = await load('/src/game/director.selftest.ts');
  const layout = await load('/src/world/layout.ts');
  const bus = new EventBus();
  const game = new Game({ bus, persist: false });
  game.newGame(false);
  const world = flatWorld(), sim = new EnemySim(world, { bus }), dir = new Director({ game, sim, world });
  let zone = '';
  bus.on('zoneEntered', (e) => { zone = e.zone; });
  const stretches = [];
  for (const path of layout.PATHS) {
    const pts = layout.resample(path.pts, 3, path.closed).filter(([x, z]) => Math.abs(x) < 300 && Math.abs(z) < 300);
    for (const way of [pts, [...pts].reverse()]) {
      let cur = null;
      for (const [x, z] of way) {
        dir.update(0.2, { x, y: layout.groundHeight(x, z), z }, 'forest');
        if (!cur || cur.zone !== zone) { if (cur) stretches.push(cur); cur = { path: path.id, zone, m: 0, from: `${x.toFixed(0)},${z.toFixed(0)}`, first: !cur }; } else cur.m += 3;
      }
      if (cur) { cur.last = true; stretches.push(cur); }
    }
  }
  dir.dispose(); game.dispose();
  return stretches;
}

test('no zone band flashes on a road: each zone entered holds for 40 m or more', async () => {
  const flashes = (await walkRoads()).filter((s) => !s.first && !s.last && s.m < 40).map((s) => `${s.path} at ${s.from}: ${s.zone} for ${s.m} m`);
  assert.deepEqual(flashes, []);
});

test('the roads to the lookout never enter the Hush', async () => {
  const hush = (await walkRoads()).filter((s) => (s.path === 'ring' || s.path === 'crag') && s.zone === 'hush').map((s) => `${s.path} at ${s.from}: ${s.m} m`);
  assert.deepEqual(hush, []);
});
