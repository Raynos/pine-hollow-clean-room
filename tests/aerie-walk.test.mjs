// Replay the blocked turn observed in the climbing bot. The bird's position
// can be a dozen metres above the walker, over the winding stair.
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { deckVantage } from '../scripts/realmnav.mjs';
import { load, unload } from './load.mjs';
import { realmWorld } from './realmworld.mjs';

after(unload);

test('an occluded gloomwing has a firing position on the aerie ring above the stair',async()=>{
  const {ph,routes}=await realmWorld('canopy');
  const {loc}=await load('/src/world/locs.ts');
  const {World}=await load('/src/world/world.ts');
  const world=Object.assign(Object.create(World.prototype),{physics:ph,o:new THREE.Vector3(),d:new THREE.Vector3()});
  const home=loc('aerie').pos;
  const stair={x:115,y:143,z:11};
  const bird={x:118,y:156,z:10};
  assert.ok(!world.los(stair.x,stair.y+1.5,stair.z,bird.x,bird.y,bird.z));
  const shot=deckVantage(routes,home,stair,bird,world);
  assert.ok(shot);
  assert.ok(Math.abs(shot.y-home.y)<0.5,'on the marked storey');
  assert.ok(Math.abs(shot.y-world.floorY(shot.x,shot.y+0.4,shot.z))<0.1,'solid footing');
  assert.ok(world.los(shot.x,shot.y+1.5,shot.z,bird.x,bird.y,bird.z));
  assert.equal(deckVantage(routes,home,stair,bird,{floorY:()=>null,los:()=>true}),null);
  assert.equal(deckVantage(routes,home,stair,bird,{floorY:()=>home.y,los:()=>false}),null);
});
