import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);

const here={x:118,z:159},camp={x:74,z:198},dt=1/30;
async function scene() {
  const { Rescue } = await load('/src/world/rescue.ts');
  const { QUESTS } = await load('/src/game/data/quests.ts');
  const r = new Rescue();
  const tick=(name,player=here,nav=null) => {
    const q={stepIndex:id=>QUESTS[id].steps.findIndex(s=>s.id===name)};
    r.update(dt,q,player,nav);
    r.towardCamp(dt,camp,player);
    return r.active;
  };
  return {r,tick};
}

test('the missing tanner appears in the blind, then returns to camp on Continue, early departure or a distant kill',async()=>{
  const {tick}=await scene();
  assert.equal(tick('board'),false);
  for(const step of ['camp','boars','trail','stag'])assert.equal(tick(step),true);
  assert.equal(tick('willem'),true);
  assert.equal(tick('willem',camp),false);
  assert.equal(tick('willem'),false);
  assert.equal(tick('report'),false);
  assert.equal(tick('done'),false);
  assert.equal(tick('stag'),true);
  assert.equal(tick('willem',camp),false);
  assert.equal((await scene()).tick('willem'),false);
});

test('Willem steps down continuously and detours around the waiting ranger on walkable ground',async()=>{
  const {r,tick}=await scene();
  const nav={want(){},path:()=>[[camp.x,camp.z]],line:()=>true};
  tick('stag',here,nav);
  const start=r.pos.y;
  let nearest=Infinity;
  for(let i=0;i<550;i++) {
    const before=r.pos.y;
    assert.equal(tick('willem',here,nav),true);
    assert.ok(Math.abs(before-r.pos.y)<.08);
    nearest=Math.min(nearest,Math.hypot(here.x-r.pos.x,here.z-r.pos.z));
  }
  assert.ok(start-r.pos.y>3.4);
  assert.ok(r.pos.z>here.z+2);
  assert.ok(nearest>.65);
});

test('a missing walk route releases the camp objective',async()=>{
  const {tick}=await scene();
  tick('stag');
  for(let i=0;i<470;i++)tick('willem');
  assert.equal(tick('willem'),false);
});
