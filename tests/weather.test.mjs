import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);
const run=(w,sec,hz=30)=>{for(let i=0;i<sec*hz;i++)w.advance(1/hz);};
test('water leaves the air, needles, then the soil. Cloud arrives ahead of the next shower',async()=>{
  const {Weather}=await load('/src/world/weather.ts');
  const w=new Weather(false,()=>0);
  assert.equal(w.rain,0);assert.ok(w.dripping>.6);
  run(w,180);
  assert.ok(w.needles<.01&&w.soil>.15&&w.cloud<.01);
  run(w,19);assert.ok(w.cloud>.4&&w.rain===0);
  run(w,80);assert.ok(w.soil>.95&&w.rain>.8&&w.dripping<.2);
  run(w,16);assert.ok(w.rain<.04&&w.dripping>.55&&w.cloud>.34&&w.soil>.85);
  run(w,84);assert.ok(w.dripping<.1&&w.soil>.45);
});
test('paused, fixed rain and high refresh weather retain the same history',async()=>{
  const {Weather}=await load('/src/world/weather.ts');
  const a=new Weather(false,()=>0),b=new Weather(false,()=>0),storm=new Weather(true);
  run(a,302);run(b,302,120);run(storm,302);
  for(const k of ['soil','rain','needles','cloud']){
    assert.ok(Math.abs(a[k]-b[k])<.003);
    const x=a[k];a.advance(0);assert.equal(a[k],x);assert.equal(storm[k],1);
  }
  assert.equal(storm.dripping,0);
});
