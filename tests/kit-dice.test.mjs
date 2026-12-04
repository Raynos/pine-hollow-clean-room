import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {load,unload} from './load.mjs';
after(unload);

test('stalls and stones keep the legacy random sequence for the next kit piece',async()=>{
  const {Kit,kitHold,kitBurn}=await load('/src/world/kit.ts');
  const {stall}=await load('/src/world/sites.ts');
  function following(build){
    let uv;
    kitHold(()=>{
      const k=new Kit(0,0,0);
      build(k);
      const next=new Kit(0,0,0);
      next.box('old',0,0,0,1,1,1);
      uv=next.acc.get('old').uv;
    });
    return uv;
  }
  // Four post logs took one draw each, the counter, top and shelf took
  // two each, and five display blocks took ten. The lantern follows.
  assert.deepEqual(following(k=>stall(k,0,0,0,.2)),
    following(k=>{kitBurn(20);k.lantern(0,2,0,{intensity:6,dist:9});}));
  for(const draws of [2,4]){
    assert.deepEqual(following(k=>k.menhir('rock',0,0,0,1,3,2,{draws})),
      following(()=>kitBurn(draws)));
  }
  const next=following(()=>{});
  assert.deepEqual(following(()=>kitHold(()=>kitBurn(100))),next);
  assert.deepEqual(following(()=>{
    assert.throws(()=>kitHold(()=>{kitBurn(7);throw Error('unfinished piece');}));
  }),next);
});
