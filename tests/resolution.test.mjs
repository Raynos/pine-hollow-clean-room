import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {load,unload} from './load.mjs';
after(unload);
test('desktop stays sharp and both tiers recover from a spike in two seconds',async()=>{
  const {Resolution}=await load('/src/core/resolution.ts');
  for(const phone of [false,true]){
    const r=new Resolution();let scale=1;
    for(let n=0;n<600;n++)scale=r.sample(1/30,scale,phone);
    assert.equal(scale,phone?.55:.75);
    for(let n=0;n<105;n++)scale=r.sample(1/60,scale,phone);
    assert.equal(scale,1);
    assert.equal(r.sample(.05,scale,phone),1);
  }
});
