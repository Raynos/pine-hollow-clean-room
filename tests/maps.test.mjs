// The maps' pure parts (docs/V2-PLAN.md lane E): the road graph and its routes, marker clustering,
// label placement and the fog grid. Then the real forest roads: every road joins up, and the route
// from the start to Hollow Lodge follows the track over the bridge, never across open water.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('a static realm chart is painted once until its registration changes', async () => {
  const { LAYERS, registerMapLayer } = await load('/src/ui/atlas.ts');
  const bounds = { minX: -40, maxX: 40, minZ: -40, maxZ: 40 };
  let count = 0;
  const paint = () => ({ sequence: ++count });
  registerMapLayer('heartwood', paint, bounds);
  const first = LAYERS.get('heartwood').canvas();
  for (let i = 0; i < 100; i++) assert.equal(LAYERS.get('heartwood').canvas(), first);
  registerMapLayer('heartwood', paint, bounds);
  assert.notEqual(LAYERS.get('heartwood').canvas(), first);
  assert.equal(count, 2);
});

const line = (x0, z0, x1, z1, step = 4) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)); return Array.from({ length: n + 1 }, (_, i) => [x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n]); };

test('road graph: crossing roads meet; a trail that ends near a road is tied to it', async () => {
  const { buildGraph, findRoute } = await load('/src/ui/route.ts');
  // a plus sign, and a spur whose end stops 6 m short of the east arm
  const g = buildGraph([{ pts: line(-100, 0, 100, 0) }, { pts: line(0, -100, 0, 100) }, { pts: line(60, 80, 60, 6) }]);
  const r = findRoute(g, -100, 0, 0, 100, { offroad: 3 });
  assert.ok(r.road > 190, `west end to south end goes by the roads (${r.road.toFixed(0)} m on roads)`);
  assert.ok(Math.abs(r.length - 200) < 6, `through the crossing: ${r.length.toFixed(1)} m`);
  const s = findRoute(g, -100, 0, 60, 80, { offroad: 3 });
  assert.ok(s.road > 220, 'reaches the spur over the tie');
  assert.ok(s.pts.some(([x, z]) => Math.abs(x - 60) < 1 && Math.abs(z) < 1), 'leaves the east arm at the tie');
});

test('route: a short hop across open ground is not sent round the roads', async () => {
  const { buildGraph, findRoute } = await load('/src/ui/route.ts');
  const g = buildGraph([{ pts: line(-100, 0, 100, 0) }]);
  const r = findRoute(g, 10, 30, 20, 34, { offroad: 2 });
  assert.equal(r.pts.length, 2, 'straight line'); assert.equal(r.road, 0);
});

test('route: a river is crossed at the bridge, not swum', async () => {
  const { buildGraph, findRoute } = await load('/src/ui/route.ts');
  // a river along z = 0 from x = -200..200; the only road crosses it at x = 80 (a bridge)
  const wet = (x, z) => Math.abs(z) < 6;
  const cost = (ax, az, bx, bz) => { for (let t = 0; t <= 1; t += 0.1) { const x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (wet(x, z) && Math.abs(x - 80) > 4) return 50; } return 1; };
  const g = buildGraph([{ pts: line(80, -100, 80, 100) }, { pts: line(-60, -40, 80, -40) }, { pts: line(-60, 40, 80, 40) }], { cost });
  const r = findRoute(g, -60, -40, -60, 40, { offroad: 2, cost });
  assert.ok(r.pts.some(([x, z]) => Math.abs(x - 80) < 1 && Math.abs(z) < 1), 'goes over the bridge');
  for (let i = 1; i < r.pts.length; i++) assert.equal(cost(...r.pts[i - 1], ...r.pts[i]), 1, `leg ${i} stays dry`);
});

test('pointAlong walks the polyline', async () => {
  const { pointAlong, polyLength } = await load('/src/ui/route.ts');
  const p = [[0, 0], [10, 0], [10, 10]];
  assert.equal(polyLength(p), 20);
  assert.deepEqual(pointAlong(p, 5), [5, 0]); assert.deepEqual(pointAlong(p, 15), [10, 5]); assert.deepEqual(pointAlong(p, 99), [10, 10]);
});

test('clustering: overlapping markers gather with a count; the weightiest leads', async () => {
  const { cluster } = await load('/src/ui/mapmarks.ts');
  const c = cluster([
    { id: 'a', x: 100, y: 100, r: 6, pri: 1 }, { id: 'b', x: 105, y: 102, r: 6, pri: 1 }, { id: 'q', x: 103, y: 99, r: 8, pri: 9 },
    { id: 'far', x: 200, y: 100, r: 6, pri: 1 }, { id: 'me', x: 101, y: 100, r: 8, pri: 99, solo: true },
  ]);
  const q = c.find((k) => k.lead.id === 'q');
  assert.ok(q, 'the quest marker leads its group'); assert.equal(q.n, 3, 'a, b and the quest gather');
  assert.equal(c.find((k) => k.lead.id === 'far').n, 1, 'a far marker stands alone');
  assert.equal(c.find((k) => k.lead.id === 'me').n, 1, 'a solo marker never takes others in');
  assert.equal(c.reduce((s, k) => s + k.n, 0), 5, 'nothing lost');
  // zoomed in (twice the spacing) they part
  const z = cluster([{ id: 'a', x: 200, y: 200, r: 6, pri: 1 }, { id: 'b', x: 215, y: 204, r: 6, pri: 1 }]);
  assert.equal(z.length, 2);
});

test('labels: no two overlap, none sits on a button, the view bounds hold', async () => {
  const { placeLabels, overlaps } = await load('/src/ui/mapmarks.ts');
  const items = [];
  for (let i = 0; i < 30; i++) items.push({ id: 'l' + i, x: 40 + (i % 6) * 30, y: 40 + Math.floor(i / 6) * 22, r: 5, w: 60, h: 14, pri: 30 - i });
  const button = { x: 100, y: 60, w: 40, h: 40 };
  const got = placeLabels(items, [button], { w: 300, h: 200 });
  const boxes = [...got.values()];
  assert.ok(boxes.length >= 5, `some names fit (${boxes.length})`);
  for (let i = 0; i < boxes.length; i++) {
    assert.ok(!overlaps(boxes[i], button), 'clear of the button');
    assert.ok(boxes[i].x - boxes[i].w / 2 >= 0 && boxes[i].x + boxes[i].w / 2 <= 300, 'inside the view');
    for (let j = i + 1; j < boxes.length; j++) assert.ok(!overlaps(boxes[i], boxes[j]), 'no two names overlap');
  }
  assert.ok(got.has('l0'), 'the weightiest name is placed');
});

test('fog grid: reveals, survives a save, and loads', async () => {
  const { FogGrid } = await load('/src/ui/fog.ts');
  const f = new FogGrid({ minX: -250, minZ: -250, maxX: 250, maxZ: 250 }, 5);
  assert.equal(f.seen(0, 0), false);
  assert.equal(f.reveal(0, 0, 30), true); assert.equal(f.reveal(0, 0, 30), false, 'nothing new the second time');
  assert.equal(f.seen(10, 10), true); assert.equal(f.seen(40, 0), false);
  const s = f.toString(); const g = new FogGrid(f.b, 5); g.load(s);
  assert.equal(g.seen(10, 10), true); assert.equal(g.seen(40, 0), false); assert.equal(g.toString(), s);
  assert.ok(f.explored > 0 && f.explored < 0.02);
});

test('the forest roads: one network, and the way to the lodge takes the bridge', async () => {
  const { PATHS, resample, riverDistance } = await load('/src/world/layout.ts');
  const { buildGraph, findRoute } = await load('/src/ui/route.ts');
  const lines = PATHS.map((p) => ({ pts: resample(p.pts, 4, p.closed).map((q) => [q[0], q[1]]), closed: p.closed }));
  const g = buildGraph(lines, { snap: 2.5, join: 9 });
  // every node reaches every other (one network)
  const seen = new Uint8Array(g.n); const st = [0]; seen[0] = 1;
  while (st.length) { const u = st.pop(); for (const v of g.adj[u]) if (!seen[v]) { seen[v] = 1; st.push(v); } }
  const lost = []; for (let i = 0; i < g.n; i++) if (!seen[i]) lost.push(`${g.x[i].toFixed(0)},${g.z[i].toFixed(0)}`);
  assert.deepEqual(lost.slice(0, 5), [], `${lost.length} road nodes cut off`);
  const r = findRoute(g, 2, 226, -58, 116, { offroad: 2.5 });
  assert.ok(r.road > r.length * 0.8, `mostly on the road (${r.road.toFixed(0)} of ${r.length.toFixed(0)} m)`);
  // no leg of it runs through open water except where a road (a bridge) does
  for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i];
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    if (riverDistance(mx, mz) < -1) assert.ok(i > 1 && i < r.pts.length - 1, `leg ${i} at ${mx.toFixed(0)},${mz.toFixed(0)} in water is a road (a bridge)`);
  }
});
