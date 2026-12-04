// Where people walk (lane N step 1): the walk grid (src/game/life/walkgrid.ts) baked from the forest
// floor's real colliders, the townsfolk's rounds on it, cover behind something, and personal space.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { forestWorld } from './forestworld.mjs';

after(unload);

const G = () => load('/src/game/life/walkgrid.ts');

/** A flat floor at y = 0 with solid boxes [x0, z0, x1, z1] from the floor to 2 m. */
function boxes(list, water = () => -Infinity) {
  return {
    ground: () => 0, water, floor: () => 0,
    solid: (x, y, z, r) => y - r < 2 && list.some(([x0, z0, x1, z1]) => Math.hypot(x - Math.max(x0, Math.min(x1, x)), z - Math.max(z0, Math.min(z1, z))) < r),
  };
}

/** Samples every 0.1 m along a path. */
function* along(p) {
  for (let i = 1; i < p.length; i++) {
    const [ax, az] = p[i - 1], [bx, bz] = p[i], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.1));
    for (let k = 0; k <= n; k++) yield [ax + (bx - ax) * k / n, az + (bz - az) * k / n];
  }
}

test('a path goes round a wall, keeps its clearance and is a few straight legs', async () => {
  const { WalkGrid, NEED } = await G();
  // a 10 m wall across the way from (0, 0) to (0, 12), with a gap at its east end
  const g = new WalkGrid(boxes([[-8, 5.8, 3, 6.2]]));
  g.bakeNow(0, 6, 14);
  assert.equal(g.fits(0, 6), false, 'the wall is not walkable');
  assert.equal(g.line(0, 0, 0, 12), false, 'no straight walk through it');
  const p = g.path(0, 0, 0, 12);
  assert.ok(p, 'a path round it');
  assert.ok(p.length <= 5, `a few legs (${p.length})`);
  for (const [x, z] of along(p)) assert.ok(g.clearance(x, z) >= NEED - 1e-6, `clear at ${x.toFixed(2)},${z.toFixed(2)}: ${g.clearance(x, z)}`);
  assert.ok(p.some(([x]) => x > 3), 'by the gap at its east end');
  // water is not ground to walk
  const w = new WalkGrid(boxes([], (x) => (x > 2 ? 1 : -Infinity)));
  w.bakeNow(0, 0, 6);
  assert.equal(w.fits(4, 0), false, 'in the water');
  assert.equal(w.path(0, 0, 6, 0), null, 'no path into the water');
});

test('cover is reachable and behind something from the threat', async () => {
  const { WalkGrid } = await G();
  // a crate stack 6 m east of the person; the threat 12 m west
  const g = new WalkGrid(boxes([[5.5, -1, 6.5, 1]]));
  g.bakeNow(0, 0, 16);
  const c = g.cover(0, 0, -12, 0);
  assert.ok(c, 'a cover spot');
  assert.ok(c[0] > 6.4, `on the far side of the crates (${c})`);
  assert.ok(g.shielded(c[0], c[1], -12, 0), 'something solid between it and the threat');
  assert.ok(g.path(0, 0, c[0], c[1]), 'reachable');
  // open ground, nothing to hide behind: no cover
  const o = new WalkGrid(boxes([]));
  o.bakeNow(0, 0, 16);
  assert.equal(o.cover(0, 0, -12, 0), null);
});

test('two townsfolk walking at each other wait, step aside and pass, never inside each other', async () => {
  const { WalkGrid } = await G();
  const { Town, BODY_R } = await load('/src/game/life/town.ts');
  const g = new WalkGrid(boxes([]));
  g.bakeNow(0, 0, 20);
  const def = (id, x0, x1) => ({ id, home: { x: x0, z: 0 }, posts: [{ x: x0, z: 0, task: 'a', dur: [2, 3] }, { x: x1, z: 0, task: 'b', dur: [2, 3] }] });
  const town = new Town([def('miller', -6, 6), def('sawyer', 6, -6)], 1, g);
  const [a, b] = town.folk;
  let least = Infinity;
  const far = { player: { x: 1e4, z: 1e4 }, threats: [], business: new Set(), people: [] };
  for (let t = 0; t < 40; t += 1 / 30) { town.tick(1 / 30, far); least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z)); }
  assert.ok(least >= BODY_R * 2, `never inside each other (${least.toFixed(2)} m)`);
  assert.ok(town.asides > 0, 'someone stepped aside');
  assert.ok(a.post === 1 || a.target === 0, `the miller got to the far post (${a.post}, ${a.x.toFixed(1)})`);
  // the player stands into one waiting at a post: they step back
  const f = town.folk[0], at = { x: f.x + 0.2, z: f.z };
  const into = { ...far, player: { x: 1e4, z: 1e4 }, people: [{ x: at.x, z: at.z, r: 0.35 }] };
  for (let t = 0; t < 2; t += 1 / 30) town.tick(1 / 30, into);
  assert.ok(Math.hypot(f.x - at.x, f.z - at.z) >= 0.3 + 0.35 - 0.02, 'made room');
});

test('every townsperson\'s posts are joined by paths on walkable ground with 0.3 m clearance', async () => {
  const { ph, anchors } = await forestWorld();
  const { WalkGrid, STEP, CELL } = await G();
  const { walkProbe } = await load('/src/game/life/walkprobe.ts');
  const { roundsFor, TASKS } = await load('/src/game/life/town.ts');
  const THREE = await load('three');
  const g = new WalkGrid(walkProbe(ph));
  // in sight from home at waist height, as src/game/life/life.ts asks
  const o = new THREE.Vector3(), dv = new THREE.Vector3();
  const los = (ax, ay, az, bx, by, bz) => { dv.set(bx - ax, by - ay, bz - az); const l = dv.length(); dv.multiplyScalar(1 / l); return !ph.raycast(o.set(ax, ay, az), dv, l, 1); };
  const lodge=anchors['npc:quartermaster'];
  const crates=[];
  ph.world.forEachCollider(c=>{
    const p=c.translation();
    if(Math.hypot(p.x-lodge.x,p.z-lodge.z)>32||ph.labels.get(c.handle)!=='lodge:box'||c.shapeType()!==1)return;
    const h=c.halfExtents();
    if(Math.abs(h.x-h.y)<1e-6&&Math.abs(h.x-h.z)<1e-6&&[.26,.28,.36].some(r=>Math.abs(h.x-r)<1e-6))crates.push(c);
  });
  assert.equal(crates.length,6,'three solid boxes beside each lodge stall');
  const outsideCrates=(x,z)=>crates.every(c=>!c.containsPoint({x,y:c.translation().y,z}));
  for(const [id,a] of Object.entries(anchors))assert.ok(outsideCrates(a.x,a.z),id+' anchor in a stall crate');
  const taken = [], bad = [];
  let pairs = 0;
  for (const id of Object.keys(TASKS)) {
    const a = anchors['npc:' + id];
    assert.ok(a, `${id} placed by the sites`);
    g.bakeNow(a.x, a.z, 16);
    const clear = (x, z) => { const y = g.height(x, z); return Math.abs(y - a.y) < 1.2 && los(a.x, a.y + 0.8, a.z, x, y + 0.8, z); };
    const r = roundsFor(id, a, 1, clear, taken, g);
    taken.push(...r.posts); if (process.env.WG_LOG) console.log(id, r.posts.map((p) => [p.x.toFixed(1), p.z.toFixed(1)].join(",")).join("  "));
    assert.ok(r.posts.length >= 2, `${id}: ${r.posts.length} posts`);
    assert.ok(Math.hypot(r.posts[0].x - a.x, r.posts[0].z - a.z) < 1.5, `${id}: home stays by the anchor`);
    for (const p of r.posts) for (const q of r.posts) {
      if (p === q) continue;
      pairs++;
      const path = g.path(p.x, p.z, q.x, q.z);
      if (!path) { bad.push(`${id}: no path ${p.task} -> ${q.task}`); continue; }
      let ph0 = NaN;
      for (const [x, z] of along(path)) {
        assert.ok(outsideCrates(x,z),id+' route inside a stall crate');
        const c = g.clearance(x, z), h = g.height(x, z);
        if (c < 0.3) { bad.push(`${id} ${p.task} -> ${q.task}: ${c.toFixed(2)} m clear at ${x.toFixed(1)},${z.toFixed(1)}`); break; }
        if (Math.abs(h - ph0) > STEP) { bad.push(`${id}: a ledge at ${x.toFixed(1)},${z.toFixed(1)}`); break; }
        ph0 = h;
      }
      assert.ok(Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < CELL, 'starts at the post');
    }
  }
  assert.ok(pairs >= 10, `${pairs} pairs`);
  assert.deepEqual(bad, []);
});
