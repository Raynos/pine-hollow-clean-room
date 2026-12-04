import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,BoxGeometry} from 'three';
import {load,unload} from './load.mjs';
after(unload);
test('placed bake follows an unrendered parent transform and reuses its private buffers',async()=>{
  const {bakePlaced}=await load('/src/world/kit.ts');
  const parent=new Group(),prop=new Group(),template=new BoxGeometry(),mesh=new Mesh(template);
  parent.position.x=40;parent.add(prop);prop.add(mesh);
  const lamps=[{x:40,y:2,z:0,color:0xffffff,intensity:8,dist:3}];
  bakePlaced(prop,lamps);
  const geo=mesh.geometry, attr=geo.getAttribute('aLampLit');
  assert.ok(attr?.array.some(v=>v>0),'lamp lights the child at its world position');
  assert.notEqual(geo,template);assert.equal(template.getAttribute('aLampLit'),undefined);
  parent.position.x=75;bakePlaced(prop,lamps);
  assert.equal(mesh.geometry,geo,'same private mesh geometry');
  assert.equal(geo.getAttribute('aLampLit'),attr,'same uploaded attribute');
  assert.ok(attr.array.every(v=>v===0),'old light cleared');
});
