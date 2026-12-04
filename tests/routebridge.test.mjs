// Lane W: the route's waypoint keeps a hunter who walks straight at it on the bridge. The blind review
// (docs/REVIEW-R3-INTERIM.md, W10) followed the route marker with the stick and went off the side of
// the south bridge's abutment into the river under the deck: the marker sat 28 m ahead on the far
// bank, and the straight way to it from the approach clipped the bank beside the deck.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('walking straight at the route marker over every bridge never leaves the deck for the river', async () => {
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const L = await load('/src/world/layout.ts');
  const { NAV, navUpdate } = await load('/src/ui/atlas.ts');
  // the bridges as src/world/sites.ts and sites2.ts build them: straight decks 3.2 m wide
  const decks = ['south', 'east'].flatMap((id) => L.crossings(id));
  assert.ok(decks.length >= 2, 'both bridged tracks have a crossing');
  const onDeck = (x, z) => decks.some((d) => {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], t = Math.max(0, Math.min(1, ((x - d.a[0]) * dx + (z - d.a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - d.a[0] - dx * t, z - d.a[1] - dz * t) < 1.6;
  });
  const wet = [];
  let now = 0;
  for (const d of decks) {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    for (const [from, to, sgn] of [[d.a, d.b, 1], [d.b, d.a, -1]]) for (const far of [12, 25, 40]) for (const side of [-4, -2, 0, 2, 4]) {
      // start on the approach (far metres out along the track's line, side metres off it), go 60 m past
      let x = from[0] - ux * sgn * far - uz * side, z = from[1] - uz * sgn * far + ux * side;
      if (L.riverDistance(x, z) < 1) continue;
      const goal = { x: to[0] + ux * sgn * 60, y: 0, z: to[1] + uz * sgn * 60 };
      for (let step = 0; step < 160; step++) {
        now += 1000;
        // Feet are on the planks here. The heightfield alone is the riverbed.
        const t = Math.min(1,Math.max(0,((x-d.a[0])*dx+(z-d.a[1])*dz)/(l*l)));
        const deckY = L.groundHeight(...d.a)*(1-t)+L.groundHeight(...d.b)*t+0.5*Math.sin(t*Math.PI);
        navUpdate({ x, y: onDeck(x,z) ? deckY : L.groundHeight(x,z), z }, goal, now);
        const n = NAV.next; if (!n) break;
        const mx = n.x - x, mz = n.z - z, m = Math.hypot(mx, mz); if (m < 1) break;
        x += mx / m * 0.75; z += mz / m * 0.75;
        if (L.riverDistance(x, z) < 0 && !onDeck(x, z)) { wet.push(`${d.a.map((v) => v.toFixed(0))} far ${far} side ${side}: in the river at ${x.toFixed(1)}, ${z.toFixed(1)}`); break; }
        if (Math.hypot(goal.x - x, goal.z - z) < 3) break;
      }
    }
  }
  assert.deepEqual(wet, []);
});

test('a hunter underneath the south bridge gets a walkable bank exit', async () => {
  const {NAV,navUpdate,setBankSolid} = await load('/src/ui/atlas.ts');
  const {groundHeight,riverDistance,waterLevel} = await load('/src/world/layout.ts');
  const p = {x:4.61,y:1.77,z:167.92}, goal = {x:95,y:8,z:160};
  // A trunk to the east blocks the seemingly gentle, direct line up the bank.
  const solid = (x,_y,z,r) => Math.hypot(x-6.3,z-167.8)<1.3+r;
  setBankSolid(solid);
  try {
    navUpdate(p,goal,1e7);
    const path = NAV.route.pts.slice(0,-1);
    const end = path.at(-1);
    assert.ok(path.length>=2 && riverDistance(...end)>=5);
    assert.deepEqual([NAV.next.x,NAV.next.z],path[1]);
    const h = (x,z) => Math.max(groundHeight(x,z),waterLevel(x,z)-1);
    for (let i=1;i<path.length;i++) {
      const [x,z]=path[i-1], dx=path[i][0]-x, dz=path[i][1]-z;
      const length=Math.hypot(dx,dz), n=Math.ceil(length*2);
      let previous=h(x,z);
      for (let j=1;j<=n;j++) {
        const xx=x+dx*j/n, zz=z+dz*j/n, y=h(xx,zz);
        assert.ok((y-previous)*n/length<0.651);
        assert.ok(!solid(xx,y,zz,0.32));
        previous=y;
      }
    }
  } finally { setBankSolid(()=>false); navUpdate(p,null,1e7); }
});

test('the sawmill waypoint takes the hunter out of the lodge by its door', async () => {
  const {NAV,navUpdate}=await load('/src/ui/atlas.ts');
  const {footprints,doorOf}=await load('/src/world/plan.ts');
  const f=footprints().find(f=>f.b.id==='lodge'),d=doorOf(f);
  navUpdate({x:-64.32,y:13.24,z:113.02},{x:-178,y:8.1,z:40},2e7);
  assert.ok(Math.hypot(NAV.next.x-d.x-2*d.nx,NAV.next.z-d.z-2*d.nz)<0.01);
});
