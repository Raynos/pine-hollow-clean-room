import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {survey} from '../scripts/distant-feet.mjs';
import {load,unload} from './load.mjs';
after(unload);

test('body origins agree with drawn fine, transitioning and coarse terrain triangles',async()=>{
  const rows=await survey();
  for(const row of rows){
    assert.ok(row.count>10000);
    assert.ok(Math.max(...row.after.map(Math.abs))<.00001,JSON.stringify(row));
  }
  assert.ok(Math.max(...rows[2].before.map(Math.abs))>.85);
  const {Terrain}=await load('/src/world/terrain.ts');
  const y=Terrain.heightAt(-132,-150);
  assert.equal(Terrain.footOffset(-132,y+2,-150,100,100),0);
  assert.equal(Terrain.footOffset(-132,y,-150,-120,-145),0);
});
