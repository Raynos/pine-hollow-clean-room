import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {load,unload} from './load.mjs';
after(unload);

async function cross(height,shape,held=false,hazard=''){
  const {Physics}=await load('/src/core/physics.ts');
  const {PlayerController}=await load('/src/game/controller.ts');
  const ph=await Physics.create();
  try{
    if(hazard==='drop')ph.addBox(0,-.5,5,8,.5,5,undefined,'ground');
    else ph.addBox(0,-.5,0,8,.5,12,undefined,'ground');
    const obstacle=shape==='log'
      ? ph.addCapsule(0,height/2,0,1.9,height/2,'wood',1)
      : ph.addBox(0,height/2,0,1.8,height/2,.40,undefined,'stone');
    if(shape==='log')ph.moveCollider(obstacle,0,height/2,0,{x:0,y:0,z:Math.SQRT1_2,w:Math.SQRT1_2});
    if(hazard==='roof')ph.noStand.add(obstacle);
    if(hazard==='ceiling')ph.addBox(0,2.05,0,2,.1,.9,undefined,'stone');
    const pc=new PlayerController(ph,(_x,z)=>hazard==='water'&&z<-.3?.45:-Infinity);
    pc.teleport(0,.01,3);
    let frames=0,far=false;
    for(let i=0;i<210;i++){
      pc.update(1/60,{x:0,y:i<12?0:1,yaw:0,sprint:true,jump:false,jumpHeld:held,crouch:false,aiming:false});
      ph.step(1/60);
      if(pc.vaultPhase>=0)frames++;
      if(pc.body.position.z< -1.35&&pc.grounded)far=true;
    }
    return {frames,far};
  }finally{ph.world.free();}
}
test('run vaults clear the landing; held jump takes less time',async()=>{
  for(const shape of ['log','rock'])for(const height of [.5,.8,1.1]){
    const ordinary=await cross(height,shape), quick=await cross(height,shape,true);
    assert.ok(ordinary.frames>0&&ordinary.far,JSON.stringify({shape,height,ordinary}));
    assert.ok(quick.frames>0&&quick.frames<ordinary.frames&&quick.far,JSON.stringify({shape,height,quick}));
  }
});
test('vault rejects hazards and obstacles outside the height band',async()=>{
  for(const hazard of ['drop','water','roof','ceiling'])
    assert.equal((await cross(.8,'rock',false,hazard)).frames,0,hazard);
  for(const h of [.49,1.11]) assert.equal((await cross(h,'rock')).frames,0,String(h));
});
