// The lodge's hunters as rules (docs/V2-PLAN.md lane F, step 1): who they are, that their day is the
// same from the same seed, that two to four of them keep to the player's part of the forest, that
// nobody appears or vanishes in the player's view, and that a far hunter is a cheap point on the roads.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const sims = async () => ({ H: await load('/src/game/life/hunters.ts'), P: await load('/src/game/life/places.ts'), R: await load('/src/ui/route.ts'), L: await load('/src/world/layout.ts') });

// a walk round the forest floor at a strolling 3.2 m/s: start, lodge, Tanner's camp, cabin, mill,
// Elk Meadow, sawmill, the Ashcloak camp, the north track, Brakkenhold gate and back
const STOPS = [[2, 226], [-58, 116], [74, 198], [66, 90], [134, 26], [-60, 40], [-178, 40], [-112, -62], [0, -150], [121, -110], [2, 226]];
async function tour() {
  const { P, R } = await sims();
  const pts = []; for (let i = 1; i < STOPS.length; i++) pts.push(...P.routeOf(...STOPS[i - 1], ...STOPS[i]).pts);
  return (t) => R.pointAlong(pts, t * 3.2);
}

/** Run a sim for `secs` with the player on `path(t)`; sample the count in the player's part each second. */
async function run(seed, path, secs = 600, warm = 60) {
  const { H } = await sims();
  const [x0, z0] = path(0);
  const sim = new H.HunterSim({ seed, start: { x: x0, z: z0 } });
  const counts = []; let t = 0; const dt = 1 / 30;
  while (t < secs) {
    t += dt; const [x, z] = path(t);
    sim.tick(dt, { x, z });
    if (t > warm && Math.floor(t) !== Math.floor(t - dt)) counts.push(sim.within(x, z, H.NEAR).length);
  }
  const frac = (f) => counts.filter(f).length / counts.length;
  return { sim, ok: frac((n) => n >= 2 && n <= 4), any: frac((n) => n >= 1), counts };
}

test('ten named, titled hunters with a level, a weapon, a home with a fire and a look', async () => {
  const { HUNTERS } = await load('/src/game/life/roster.ts');
  const { places } = await load('/src/game/life/places.ts');
  const { WEAPONS } = await load('/src/game/data/weapons.ts');
  assert.ok(HUNTERS.length >= 8 && HUNTERS.length <= 10, `${HUNTERS.length} hunters`);
  assert.equal(new Set(HUNTERS.map((h) => h.id)).size, HUNTERS.length, 'unique ids');
  assert.equal(new Set(HUNTERS.map((h) => h.name)).size, HUNTERS.length, 'unique names');
  const fires = new Set(places().filter((p) => p.kind === 'fire').map((p) => p.ref));
  for (const h of HUNTERS) {
    assert.ok(h.name.includes(' ') && h.title.length > 3, `${h.id}: a full name and a title`);
    assert.ok(h.level >= 1 && h.level <= 15, `${h.id}: level`);
    assert.ok(WEAPONS[h.weapon], `${h.id}: weapon ${h.weapon}`);
    assert.ok(fires.has(h.home), `${h.id}: home ${h.home} has a fire`);
  }
});

test('the same seed and the same walk give the same day; another seed another', async () => {
  const path = await tour();
  const a = await run(5, path, 300, 0), b = await run(5, path, 300, 0), c = await run(6, path, 300, 0);
  const pos = (r) => r.sim.hunters.map((h) => [h.def.id, h.x.toFixed(3), h.z.toFixed(3), h.leg.kind, h.leg.to].join(' '));
  assert.deepEqual(pos(a), pos(b));
  assert.deepEqual(a.counts, b.counts);
  assert.notDeepEqual(pos(a), pos(c));
});

test('two to four hunters keep to the player\'s part of the forest', async () => {
  const path = await tour();
  for (const seed of [1, 2, 3]) {
    // standing at the start and at the lodge: the hub has company, never a crowd
    for (const [name, at] of [['start', [2, 226]], ['lodge', [-58, 116]]]) {
      const r = await run(seed, () => at);
      assert.ok(r.ok >= 0.95, `seed ${seed} at the ${name}: two to four ${(r.ok * 100).toFixed(0)}% of the time`);
    }
    // walking the whole floor without stopping (faster than a hunter walks): mostly two to four, rarely alone
    const w = await run(seed, path);
    assert.ok(w.ok >= 0.65, `seed ${seed} walking: two to four ${(w.ok * 100).toFixed(0)}% of the time`);
    assert.ok(w.any >= 0.8, `seed ${seed} walking: at least one ${(w.any * 100).toFixed(0)}% of the time`);
  }
});

test('nobody appears or vanishes in the player\'s view; at most four bodies', async () => {
  const { H } = await sims();
  const path = await tour();
  for (const seed of [1, 2, 3, 4]) {
    const { sim } = await run(seed, path, 600, 0);
    assert.equal(sim.pops, 0, `seed ${seed}: ${sim.pops} pops`);
    assert.ok(sim.hunters.filter((h) => h.body).length <= H.MAX_BODIES);
  }
  for (const at of [[-58, 116], [2, 226]]) { const { sim } = await run(9, () => at, 600, 0); assert.equal(sim.pops, 0, `standing at ${at}`); }
});

test('far hunters are points on the roads, and cheap', async () => {
  const { H, L } = await sims();
  const path = await tour();
  const [x0, z0] = path(0);
  const sim = new H.HunterSim({ seed: 3, start: { x: x0, z: z0 } });
  let off = 0, walking = 0; const t0 = performance.now();
  for (let t = 0; t < 1800; t += 0.25) {
    const [x, z] = path(t); sim.tick(0.25, { x, z });
    for (const h of sim.hunters) {
      const Lg = h.leg; if (!Lg.pts || Lg.seg === 0 || Lg.seg >= Lg.pts.length - 2) continue;   // the first and last stretch step on and off the road
      walking++; if (L.pathDistance(h.x, h.z) > 3) off++;
    }
  }
  const ms = performance.now() - t0;
  assert.ok(walking > 1000, `${walking} walking samples`);
  assert.ok(off / walking < 0.02, `${off} of ${walking} walking samples off the road`);
  assert.ok(ms < 1500, `half an hour of ten hunters in ${ms.toFixed(0)} ms`);
});

test('camp partners run to flanks within twenty seconds and leave together', async () => {
  const {H}=await sims();
  const sim=new H.HunterSim({seed:1,start:{x:0,z:0},
    route:(x,z,u,v)=>({pts:[[x,z],[u,v]],len:Math.hypot(u-x,v-z)})});
  for(const [i,h] of sim.hunters.entries())sim.placeAt(h,i<3?i*3-5:500,15,'hunt');
  const team=sim.assist('c_sw_camp1',0,0,0,-18);
  assert.equal(team.length,3);
  assert.ok(team.every(r=>r.eta<20));
  for(let i=0;i<80;i++)sim.tick(.25,{x:0,z:0});
  for(const {id} of team){
    const h=sim.hunters.find(q=>q.def.id===id);
    assert.equal(h.leg.kind,'answer');assert.ok(Math.abs(h.x)>4);
  }
  sim.release('c_sw_camp1');
  assert.ok(sim.hunters.every(h=>!h.answering));
});

test('a responder moves off the current shot when the player changes targets',async()=>{
  const {firingFlank}=await load('/src/game/life/crowd.ts');
  const feet={x:0,z:0},hunter={x:1,z:8};
  assert.equal(firingFlank(feet,{x:14,z:0},hunter),null);
  const flank=firingFlank(feet,{x:0,z:16},hunter);
  assert.ok(flank.x>hunter.x+3);
  assert.equal(firingFlank(feet,{x:0,z:16},flank),null);
  assert.equal(firingFlank(feet,{x:0,z:16},{x:0,z:-4}),null);
});
