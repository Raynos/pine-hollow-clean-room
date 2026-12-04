import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {load,unload} from './load.mjs';

after(unload);
test('a stale cave mesh or bake field cannot be reused', async () => {
  const {SdfScene} = await load('/src/world/sdf.ts');
  const {meshSignature,lightSignature,verifyCavePack} = await load('/src/world/cavesignature.ts');
  const scene = new SdfScene();
  scene.room(0,0,0,12,8,12);
  const baked = meshSignature(scene.build(),1);
  verifyCavePack(baked,meshSignature(scene.build(),1));
  scene.pillar(0,0,0,8,1);
  assert.throws(()=>verifyCavePack(baked,meshSignature(scene.build(),1)),/Cave pack/);
  const lamp = {x:1,y:2,z:3,color:0xffbb77,intensity:14,dist:18};
  const lit = lightSignature(baked,[lamp],0.3);
  for (const changed of [[],[{...lamp,x:2}],[{...lamp,intensity:13}],[lamp,lamp]])
    assert.throws(()=>verifyCavePack(lit,lightSignature(baked,changed,0.3)),/Cave pack/);
});

test('a sliced fingerprint miss bakes the same irradiance as the synchronous path', async () => {
  const {Group, Mesh, BoxGeometry} = await import('three');
  const {bakeLampLight,bakeLampLightSliced} = await load('/src/world/kit.ts');
  const light = [{x:2,y:1,z:-3,color:0xffcc88,intensity:16,dist:12}];
  const make = () => new Group().add(new Mesh(new BoxGeometry(2,3,1)));
  const a = make(), b = make(), missed = [];
  bakeLampLight(a,light,{wrap:0.3});
  await bakeLampLightSliced(b,light,{wrap:0.3,restored:()=>false,
    miss:name=>missed.push(name)},async()=>{});
  assert.equal(missed.length,1);
  assert.deepEqual(b.children[0].geometry.getAttribute('aLampLit').array,
    a.children[0].geometry.getAttribute('aLampLit').array);
});
