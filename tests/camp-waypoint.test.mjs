import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {load,unload} from './load.mjs';
import {stubDom} from '../scripts/canvas-stub.mjs';
after(unload);

test('the ridge compass walks a capsule through the Ashcloak gate from all four approaches',async()=>{
  stubDom();
  const {Physics}=await load('/src/core/physics.ts');
  const {Lamps}=await load('/src/world/lamps.ts');
  const {buildSites2}=await load('/src/world/sites2.ts');
  const {PlayerController}=await load('/src/game/controller.ts');
  const {groundHeight,poi}=await load('/src/world/layout.ts');
  const {navUpdate,NAV}=await load('/src/ui/atlas.ts');
  const ph=await Physics.create(), camp=poi('poachers');
  const target={x:camp.x,y:groundHeight(camp.x,camp.z),z:camp.z};
  try{
    ph.addBox(camp.x,target.y-.5,camp.z,70,.5,70,undefined,'ground');
    buildSites2(ph,new Lamps(3),[]);
    for(const [x,z] of [[-114,-47],[-126,-57],[-118,-41],[-100,-70]]){
      navUpdate(target,null,0);
      const hunter=new PlayerController(ph,()=>-Infinity);
      hunter.teleport(x,target.y+.05,z);
      let elapsed=0;
      for(;elapsed<20;elapsed+=1/30){
        const feet=hunter.body.position;
        if(Math.hypot(feet.x-camp.x,feet.z-camp.z)<11)break;
        navUpdate(feet,target,elapsed*1000);
        const next=NAV.next??target;
        const yaw=Math.atan2(feet.x-next.x,feet.z-next.z);
        hunter.update(1/30,{x:0,y:1,yaw,sprint:false,crouch:false,jump:false,aiming:false});
        ph.step(1/30);
      }
      hunter.body.setEnabled(false);
      assert.ok(elapsed<20,'blocked from '+[x,z].join(', '));
    }
  } finally {ph.world.free();}
});
