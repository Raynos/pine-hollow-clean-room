// Solid ground in the realms (lane N step 2): every walking route through the canopy, the mines and
// the Heartwood stands on floor, and the floor along it has no hole and no step higher than the
// capsule climbs. The routes are the realms' own (canopyRoutes, mineRoutes, heartRoutes), the same
// the snag bot (scripts/snagbot.js) walks in the browser; the colliders are built here in node.
// Also: where a ride sets the hunter down (src/game/landing.ts).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { realmWorld } from './realmworld.mjs';

after(unload);

/** how far over or under a route's waypoint its floor may lie: the waypoints are planned heights.
 *  The mines' road ends sit on slopes; the root hall's route dips through a sap pool 0.3 m deep and
 *  ends on the sap core's sill 0.27 m up. */
const NEAR = { canopy: 0.2, mines: 0.25, heartwood: 0.35 };
/** the most the floor may change between samples a quarter metre apart: decks, bridges, ramps and
 *  landings run smooth (a lip trips the stride: the Heartwood's landings once stood 0.22 m over
 *  their ramps' heads); the mines have stairs and kerbs, up to what the capsule steps */
const LIP = { canopy: 0.2, mines: null, heartwood: 0.2 };
/** posts and legs a route's line passes through (the walker steps round them): for the lead */
const IN_THE_WAY = ['batroost'];

async function walk(realm) {
  const THREE = await load('three');
  const { CHARACTER } = await load('/src/core/physics.ts');
  const { ph, routes } = await realmWorld(realm);
  const o = new THREE.Vector3(), dn = new THREE.Vector3(0, -1, 0);
  const floor = (x, y, z) => ph.raycast(o.set(x, y + 0.9, z), dn, 2.5, 1);
  const off = [], holes = [], steps = [], inside = new Set();
  let samples = 0;
  for (const rt of routes) {
    for (const [x, y, z] of rt.pts) {
      const h = floor(x, y, z);
      if (!h || Math.abs(h.point.y - y) > NEAR[realm]) off.push(`${rt.id} (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) ${h ? (h.point.y - y).toFixed(2) : 'no floor'}`);
    }
    let prev = null;
    for (let i = 1; i < rt.pts.length; i++) {
      const a = rt.pts[i - 1], b = rt.pts[i], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.25));
      for (let j = i === 1 ? 0 : 1; j <= k; j++) {
        const t = j / k, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
        const h = floor(x, y, z); samples++;
        if (h && h.dist < 1e-3) { inside.add(rt.id); prev = null; continue; } // the ray began inside a post
        if (!h) { holes.push(`${rt.id} (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)})`); prev = null; continue; }
        if (prev !== null && Math.abs(h.point.y - prev) > (LIP[realm] ?? CHARACTER.stepHeight)) steps.push(`${rt.id} (${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}) ${(h.point.y - prev).toFixed(2)}`);
        prev = h.point.y;
      }
    }
  }
  return { routes: routes.length, samples, off, holes, steps, inside: [...inside] };
}

for (const realm of ['canopy', 'mines', 'heartwood']) {
  test(`${realm}: every route waypoint has floor under it, every leg floor without holes or high steps`, async () => {
    const r = await walk(realm);
    assert.ok(r.routes > 5 && r.samples > 2000, `${realm}: ${r.routes} routes, ${r.samples} samples`);
    assert.deepEqual(r.off, [], `${realm}: waypoints off their floor`);
    assert.deepEqual(r.holes, [], `${realm}: no floor (a gap in a deck, a hole in a walk)`);
    assert.deepEqual(r.steps, [], `${realm}: a step higher than the capsule climbs, or a lip in a smooth walk`);
    for (const id of r.inside) assert.ok(IN_THE_WAY.includes(id), `${realm}: ${id} runs through a post`);
  });
}

test('a ride sets the hunter down on dry floor: on the floor at its end, else its destination, else the bank', async () => {
  const { stepOff } = await load('/src/game/landing.ts');
  // a river along z (|x| < 6, bed at -2, water at -0.5) between banks at 0; a deck at 3 over x in [10, 14]
  const pr = {
    floorY: (x, yHint) => { const deck = x >= 10 && x <= 14 && yHint >= 3 ? 3 : null; if (deck !== null) return deck; return Math.abs(x) < 6 ? -2 : 0; },
    waterY: (x) => (Math.abs(x) < 6 ? -0.5 : -Infinity),
  };
  // ends over its floor: stands on it (not 0.6 m over it)
  assert.deepEqual(stepOff(pr, 20, 0.6, 0), { x: 20, y: 0, z: 0 });
  // ends on a deck: on the deck
  assert.deepEqual(stepOff(pr, 12, 3.4, 0), { x: 12, y: 3, z: 0 });
  // a canoe stops in the river, its destination on the river bed: set down on the nearest bank
  const c = stepOff(pr, 0, -0.5, 0, { x: 0, y: -2, z: 0 });
  assert.ok(Math.abs(c.x) >= 6 && Math.abs(c.x) <= 8 && c.y === 0, JSON.stringify(c));
  // ends high over nothing (a zipline's last post): its destination
  assert.deepEqual(stepOff(pr, 30, 9, 0, { x: 40, y: 0, z: 0 }), { x: 40, y: 0, z: 0 });
});

test('the hunter and the Engine can pass the floor roots on the vault apron',async()=>{
 const {ph}=await realmWorld('mines'), {Y_ARENA:y}=await load('/src/world/mineplan.ts');
 const roots=[];
 ph.world.forEachCollider(c=>{
   const p=c.translation();
   if(ph.tagOf(c.handle)==='wood'&&p.y>y+.5&&p.y<y+4.6&&Math.abs(p.x)<5.6&&p.z< -8&&p.z> -18.5)roots.push(c.handle);
 });
 const ids=new Set(roots);
 for(const [who,r,h] of [['hunter',.35,1.8],['Engine',3,6]]){
   let n=0,rootHits=0;
   for(let side=0;side<4;side++)for(let i=0;i<32;i++){
     const t=(i+.5)/32,u=(t-.5)*12;
     const offset=r+.65;
     const [x,z,dx,dz]=[[u,-8.25+offset,1,0],[5.5+offset,-13+u,0,1],[-u,-17.75-offset,-1,0],[-5.5-offset,-13-u,0,-1]][side];
     const hit=ph.capsuleCast(x,y+h/2+.41,z,Math.max(0,h/2-r),r,dx,0,dz,.42);
     n++;if(hit && ids.has(hit.collider))rootHits++;
   }
   assert.equal(rootHits,0,who+' contacts a root beside the vault');assert.equal(n,128);
 }
});
