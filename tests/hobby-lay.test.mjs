// Where the hobbies stand (lane V, src/game/hobby/lay.ts), over the worlds built in node: 12 to 20
// gathering nodes a realm of the right kinds, six caches and one puzzle a realm, each on floor the
// hunter can stand on, beside the way but not on it, never inside a building or a camp, and the
// same every time.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { realmWorld } from './realmworld.mjs';
import { forestWorld } from './forestworld.mjs';

after(unload);

const KINDS = { forest: ['herb', 'resin'], mines: ['ore', 'crystal'], canopy: ['sap', 'silverleaf'], heartwood: ['amber'] };
const lays = {};
async function lay(realm) {
  if (lays[realm]) return lays[realm];
  const L = await load('/src/game/hobby/lay.ts');
  const { physicsProbe } = await load('/src/game/hobby/probe.ts');
  const w = realm === 'forest' ? await forestWorld() : await realmWorld(realm);
  const probe = physicsProbe(w.ph), routes = realm === 'forest' ? {} : { [realm]: w.routes };
  lays[realm] = { L, probe, routes, w, out: L.layRealm(realm, routes, probe), again: L.layRealm(realm, routes, probe) };
  return lays[realm];
}

for (const realm of ['forest', 'mines', 'canopy', 'heartwood']) {
  test(`${realm}: 12 to 20 nodes of its kinds, six caches, one puzzle, the same every time`, async () => {
    const { out, again } = await lay(realm);
    assert.ok(out.nodes.length >= 12 && out.nodes.length <= 20, `${out.nodes.length} nodes`);
    for (const k of KINDS[realm]) assert.ok(out.nodes.filter((n) => n.kind === k).length >= 3, `${k}: ${out.nodes.filter((n) => n.kind === k).length}`);
    assert.ok(out.nodes.every((n) => KINDS[realm].includes(n.kind) && n.realm === realm));
    assert.equal(new Set(out.nodes.map((n) => n.id)).size, out.nodes.length, 'ids unique');
    assert.equal(out.caches.length, 6, 'caches');
    assert.ok(out.puzzle, 'puzzle');
    assert.deepEqual(JSON.parse(JSON.stringify(again)), JSON.parse(JSON.stringify(out)), 'deterministic');
    // nothing stands on anything else
    const all = [...out.nodes, ...out.caches, out.puzzle.note, out.puzzle.chest, ...out.puzzle.pieces];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      if (Math.abs(a.y - b.y) < 4) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 1.2, `${a.id} on ${b.id}`);
    }
  });
}

test('the forest: nodes and caches off the roads, out of the water, clear of trunks, buildings and camps', async () => {
  const { out } = await lay('forest');
  const { pathDistance, waterLevel, groundHeight } = await load('/src/world/layout.ts');
  const { free } = await load('/src/world/placement.ts');
  const { CAMPS } = await load('/src/game/data/index.ts');
  const { locPos } = await load('/src/world/locs.ts');
  for (const n of out.nodes) {
    const pd = pathDistance(n.x, n.z);
    assert.ok(pd > 1.5 && pd < 12, `${n.id} ${pd.toFixed(1)} m from the road`);
    assert.ok(waterLevel(n.x, n.z) < groundHeight(n.x, n.z), n.id + ' dry');
    assert.ok(free(n.x, n.z, { pad: 1 }), n.id + ' not in a building');
  }
  for (const c of out.caches) {
    assert.ok(pathDistance(c.x, c.z) > 3, `${c.id} off the road`);
    assert.ok(free(c.x, c.z, { pad: 1 }), c.id + ' not in a building');
  }
  for (const s of [...out.nodes, ...out.caches, ...out.puzzle.pieces, out.puzzle.chest]) for (const c of CAMPS) {
    const p = locPos(c.loc); if (!p || Math.abs(p.y - s.y) > 10) continue;
    assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > c.radius, `${s.id} in camp ${c.loc}`);
  }
});

for (const realm of ['mines', 'canopy', 'heartwood']) {
  test(`${realm}: every node, cache and puzzle piece stands on floor, in plain sight of the route beside it`, async () => {
    const { out, probe, routes, L } = await lay(realm);
    const pts = routes[realm].flatMap((r) => L.walk(r, 1.5));
    for (const s of [...out.nodes, ...out.caches, ...out.puzzle.pieces, out.puzzle.note, out.puzzle.chest]) {
      const f = probe.floor(s.x, s.y + 1, s.z, 2);
      assert.ok(f !== null && Math.abs(f - s.y) < 0.05, `${s.id} on floor`);
      // its nearest route point, horizontally: close, at its height, and nothing solid between
      let best = null, bd = Infinity;
      for (const p of pts) { if (Math.abs(p.y - s.y) > 1) continue; const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < bd) { bd = d; best = p; } }
      assert.ok(best && bd < (s.kind === 'sap' ? 13 : 4.5) && bd > 0.5, `${s.id}: ${bd.toFixed(2)} m from the route`);
      assert.ok(probe.clear(best.x, best.y + 1.2, best.z, s.x, s.y + 0.5, s.z), `${s.id} seen from the route`);
    }
  });
}

test('the canopy: sap on the trunk side of a deck, silverleaf at the rim', async () => {
  const { out, routes } = await lay('canopy');
  for (const n of out.nodes) {
    const r = routes.canopy.find((q) => n.id.includes(q.id + ':'));
    assert.ok(r, n.id);
    let near = Infinity; for (const p of r.pts) near = Math.min(near, Math.hypot(p[0] - n.x, p[2] - n.z));
    if (n.kind === 'sap') {
      const bark = Math.hypot(n.x-r.trunk.x,n.z-r.trunk.z)-r.trunk.radius;
      assert.ok(bark > 0 && bark < 0.2, n.id+' touches the trunk face');
      const {probe} = await lay('canopy');
      const angle = n.yaw;
      for (let d=0.5; d<near; d+=0.5) {
        const x=n.x+Math.sin(angle)*d, z=n.z+Math.cos(angle)*d;
        const floor=probe.floor(x,n.y+1,z,2);
        assert.ok(floor!==null && Math.abs(floor-n.y)<0.5,n.id+' continuous deck');
      }
    } else assert.ok(near < 5);
  }
});

test('the root gap used before the tree is drawn matches its built collider', async () => {
  const {stubDom} = await import('../scripts/canvas-stub.mjs');
  stubDom();
  const {Heartpine,heartRoots} = await load('/src/world/heartpine.ts');
  const isolated = heartRoots();
  const tree = new Heartpine();
  assert.equal(isolated.length,13*10*4);
  assert.deepEqual(isolated,tree.rootSamples);
});
