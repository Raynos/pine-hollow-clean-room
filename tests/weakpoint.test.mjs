// Lane U: a weak point on the head is on the drawn head (src/game/ai/tuning.ts Motion.head, EnemySim.weakPoint).
// Lane S saw the wolf's weak point 0.4 m ahead of its centre (the capsule radius times headFwd) while the
// drawn head is 0.85 m ahead: a shot at the head hit the neck. Every enemy whose weak point is its head
// (or the eye cluster, or the antler crown) is built here as drawn, at its scale, idle, and the sim's
// weak point must lie inside the box of the vertices skinned to the head bone. People are left out: the
// person rig paints its skin on a canvas, which node has not got; their weak point stands over the
// centre at the def's head height, as before.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

function flat() {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 5000, y: 0, z: 5000 }),
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

test('every head weak point lies inside the drawn head', async () => {
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const THREE = await load('three');
  const { ENEMIES, ELITES, BOSSES } = await load('/src/game/data/enemies.ts');
  const { WEAK_ON_HEAD } = await load('/src/game/ai/tuning.ts');
  const { buildRig } = await load('/src/world/rigs.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const sim = new EnemySim(flat(), { rng: () => 0.5, bus: new EventBus(), camps: [], safe: [] });
  // the drawn head of an archetype at scale 1: the box of its head-bone vertices, idle (cached)
  const heads = new Map();
  const headBox = (a,boss,state='idle',t=0,time=0) => {
    const key=[a,boss,state,t,time].join('/');
    if (heads.has(key)) return heads.get(key);
    const rig = buildRig(a, 0x6b6052, boss);
    rig.pose({ gait: 0, pace: 0, state,t,dur:1,atk:'dive',time, hit: 0, phase: 0, aggro: true, dying: 0 });
    const sm = rig.mesh; sm.updateMatrixWorld(true);
    const bones = sm.skeleton.bones, inHead = new Set();
    rig.head.traverse((b) => { const i = bones.indexOf(b); if (i >= 0) inHead.add(i); });
    const g = sm.geometry, si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight'), n = g.getAttribute('position').count;
    const box = new THREE.Box3(), v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      let w = 0; for (let c = 0; c < 4; c++) if (inHead.has(si.getComponent(i, c))) w += sw.getComponent(i, c);
      if (w >= 0.6) box.expandByPoint(sm.getVertexPosition(i, v));
    }
    heads.set(key, box); return box;
  };
  const cases = [];
  for (const d of Object.values(ENEMIES)) if (d.archetype !== 'human' && WEAK_ON_HEAD.has(d.weakPoint.name)) {
    const bs = Object.values(BOSSES).find((b) => b.base === d.id);
    cases.push(bs ? [bs.id, d.id, { boss: bs.id }, true] : [d.id, d.id, {}, false]);
    for (const el of Object.values(ELITES)) if (el.base === d.id) cases.push([el.id, d.id, { elite: el.id }, false]);
  }
  assert.ok(cases.length >= 12, `${cases.length} kinds`);
  const bad = [], wp = { x: 0, y: 0, z: 0 };
  for (const [name, def, opts, boss] of cases) {
    const e = sim.spawn(def, { x: 0, y: 0, z: 0 }, 5, opts);
    e.yaw = 0;
    sim.weakPoint(e, wp); wp.x -= e.pos.x; wp.y -= e.pos.y; wp.z -= e.pos.z;   // flyers spawn at their hover
    const b = headBox(e.def.archetype, boss).clone();
    b.min.multiplyScalar(e.scale); b.max.multiplyScalar(e.scale);
    const p = new THREE.Vector3(wp.x, wp.y, wp.z);
    if (!b.expandByScalar(0.02).containsPoint(p)) bad.push(`${name}: weak point (${p.z.toFixed(2)} ahead, ${p.y.toFixed(2)} up), head ${b.min.z.toFixed(2)}..${b.max.z.toFixed(2)} ahead, ${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)} up`);
  }
  const owl=sim.spawn('b_stormcrest',{x:80,y:0,z:80},15,{boss:'bs_stormcrest'});
  owl.yaw=0;
  for(const state of ['windup','attack'])for(const t of [0,.5,.9,1])for(const time of [0,.105,.315]){
    owl.state=state;owl.stateTime=t;owl.stateDur=1;
    owl.attack=owl.def.attacks.find(a=>a.kind==='dive');
    const b=headBox('owl',true,state,t,time).clone();
    b.min.multiplyScalar(owl.scale);b.max.multiplyScalar(owl.scale);
    sim.weakPoint(owl,wp);
    const p=new THREE.Vector3(wp.x-owl.pos.x,wp.y-owl.pos.y,wp.z-owl.pos.z);
    if(!b.containsPoint(p))bad.push(state+' weak y/z '+[p.y,p.z]+' outside '+[b.min.y,b.max.y,b.min.z,b.max.z]);
    const centre=b.getCenter(new THREE.Vector3());
    const hit=sim.raycast(owl.pos.x+centre.x,owl.pos.y+centre.y,owl.pos.z+centre.z+10,0,0,-1,15);
    assert.equal(hit?.enemy,owl);
    if(process.env.OWL_LOG)console.log(state,'centre',centre.toArray(),'aim',p.toArray(),hit.part);
    if(hit.part!=='weak')bad.push(state+' centre shot scored '+hit.part);
  }
  assert.deepEqual(bad, []);
});
