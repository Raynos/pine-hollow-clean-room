import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { stubDom } from '../scripts/canvas-stub.mjs';
after(unload);

const ranger = (x=0,z=222) => ({
  feet:{x,y:17,z}, speed:0, crouched:true, sinceShot:99, forest:true, restored:false, paused:false,
});
const run = (family,input,t) => {
  for(let i=0;i<Math.round(t*60);i++)family.update(1/60,input);
};

test('South Track waits through spawn, pays attention from either side, and lets a quiet walker see the calf',async()=>{
  const {Family}=await load('/src/game/crossing.ts');
  const f=new Family(false);
  run(f,ranger(2,226),40);
  assert.equal(f.beat,'listen');
  run(f,ranger(),.9);
  assert.equal(f.beat,'cross');
  assert.ok(f.doe.turn>1);
  run(f,ranger(),4);
  assert.ok(f.doe.x<-.8 && f.calf.x>0 && f.calf.x<1.7);
  const behind=new Family(false), back=ranger(0,210);
  back.crouched=false;
  run(behind,back,1);
  assert.equal(behind.beat,'listen');
  assert.ok(behind.doe.turn<-.9);
  run(behind,back,.6);
  assert.equal(behind.beat,'cross');
});

test('noise breaks a quiet approach and a shot interrupts the crossing, including after restoration',async()=>{
  const {Family}=await load('/src/game/crossing.ts');
  for(const restored of [false,true]){
    for(const input of [{...ranger(2,226),speed:7.6,crouched:false},{...ranger(),speed:5.4,crouched:false},ranger(2,217)]){
      const f=new Family(restored);
      run(f,input,.84);
      assert.equal(f.beat,'bolt');
      assert.ok(f.doe.speed>6 && f.doe.x<0);
      run(f,input,7);
      assert.equal(f.beat,'gone');
    }
    const f=new Family(restored);
    run(f,ranger(),3.4);
    assert.equal(f.beat,'cross');
    run(f,{...ranger(),sinceShot:0},.1);
    assert.equal(f.beat,'bolt');
    run(f,ranger(),1);
    assert.ok(f.doe.speed>6);
  }
});

test('restored doe and calf stop together for a look, with space between them through the exit',async()=>{
  const {Family}=await load('/src/game/crossing.ts');
  const f=new Family(true);
  run(f,ranger(),3.1);
  const hold=[f.doe.x,f.calf.x];
  assert.ok(f.doe.x<0 && f.calf.x>0);
  run(f,ranger(),.5);
  assert.ok(f.doe.turn>1.3 && f.calf.nuzzle>.9);
  run(f,ranger(),.9);
  assert.deepEqual([f.doe.x,f.calf.x],hold);
  for(let i=0;i<200;i++){
    f.update(1/60,ranger());
    assert.ok(f.calf.x-f.doe.x>2);
  }
  assert.ok(f.doe.x<-4 && f.calf.x<0);
});

test('both trails clear the South Track lantern, fork and forest trunks',async()=>{
  const {Family}=await load('/src/game/crossing.ts');
  const {trees}=await load('/src/world/layout.ts');
  const obstacles=[...trees().filter(t=>Math.abs(t.x)<30&&Math.abs(t.z-216)<8),{x:-.6,z:212,r:.11},{x:5.4,z:220,r:.13}];
  for(const restored of [false,true]){
    const f=new Family(restored);
    for(let i=0;i<1600&&f.beat!=='gone';i++){
      f.update(1/60,ranger());
      for(const deer of [f.doe,f.calf]){
        if(deer.clear)continue;
        for(const t of obstacles)assert.ok(Math.hypot(deer.x-t.x,deer.z-t.z)>t.r+.6);
      }
    }
    assert.equal(f.beat,'gone');
  }
});

test('real skinned hooves stay on the same patch at 30 and 60 Hz, across the road and during the family pause',async()=>{
  stubDom();
  const {Crossing}=await load('/src/world/crossing.ts');
  const {Terrain}=await load('/src/world/terrain.ts');
  const T=await load('three');
  const scene=new T.Scene(), c=new Crossing(scene), input={...ranger(),camera:new T.PerspectiveCamera()};
  let planted=0,slide=0,gap=0;
  for(const hz of [30,60]) for(const [speed,restored] of [[0,false],[0,true],[7.6,false]]){
    c.update(1/hz,{...input,forest:false});
    assert.equal(c.group.visible,false);
    assert.equal(c.family,undefined);
    Object.assign(input,{speed,crouched:!speed,restored});
    const previous=new Map();
    for(let i=0;i<9*hz;i++){
      c.update(1/hz,input);
      for(const key of ['doe','calf']){
        const animal=c[key];
        if(c.family[key].x<-7)continue;
        if(restored && c.family.age>3.1 && c.family.age<4.5)
          assert.ok(animal.feet.every(foot=>foot.planted));
        for(const foot of animal.feet){
          if(!foot.planted){previous.delete(foot);continue;}
          const p=foot.sole, last=previous.get(foot);
          if(last){
            slide=Math.max(slide,last.distanceTo(p));
            gap=Math.max(gap,Math.abs(p.y-Terrain.heightAt(p.x,p.z)));
            planted++;
          }
          previous.set(foot,p.clone());
        }
      }
    }
  }
  console.log('Contact pairs',planted,'max displacement (m)',slide,'max vertical deviation (m)',gap);
  assert.ok(planted>8000 && slide<.002 && gap<.006);
  c.update(1/30,{...input,feet:{x:0,y:15,z:146}});
  assert.equal(c.group.visible,false);
  c.update(1/30,ranger());
  const frozen=c.family.age;
  c.update(.05,{...input,paused:true});
  assert.equal(c.family.age,frozen);
  assert.equal(c.group.children.length,4);
  assert.equal(scene.children.length,1);
  const triangles=c.group.children.reduce((n,m)=>n+m.geometry.index.count/3*(m.castShadow?2:1),0);
  console.log('Pair including both shadow casters and patches',triangles,'triangles');
  assert.ok(triangles<28000);
  for(const deer of [c.doe,c.calf]){
    const {geometry,skeleton}=deer.rig.mesh, a=geometry.attributes;
    for(const id of ['fl1','fr1']){
      const bridge=new Set();
      for(let i=0;i<a.position.count;i++){
        if(skeleton.bones[a.skinIndex.getX(i)].name!==id || skeleton.bones[a.skinIndex.getY(i)].name!=='chest')continue;
        if(a.skinWeight.getY(i)>.01 && a.skinWeight.getY(i)<.99)bridge.add(a.skinWeight.getY(i));
      }
      assert.ok(bridge.size>=8,'forearm blends into chest over multiple sections');
    }
  }
});

test('both stifles remain outside the flanks through the full restored crossing',async()=>{
  stubDom();
  const {Crossing}=await load('/src/world/crossing.ts');
  const T=await load('three');
  const c=new Crossing(new T.Scene()), input={...ranger(),restored:true,camera:new T.PerspectiveCamera()};
  const v=new T.Vector3();
  let clearance=Infinity, samples=0;
  for(let frame=0;frame<240;frame++){
    c.update(1/30,input);
    for(const animal of [c.doe,c.calf]){
      const mesh=animal.rig.mesh;
      mesh.updateMatrixWorld(true);
      const {skinIndex:si,skinWeight:sw}=mesh.geometry.attributes;
      const stifle=[0,0];
      let barrel=0;
      for(let i=0;i<si.count;i++){
        const bone=mesh.skeleton.bones[si.getX(i)].name;
        if(bone==='spine' || bone==='hips' || bone==='chest'){
          barrel=Math.max(barrel,Math.abs(mesh.getVertexPosition(i,v).x));
        }else if(bone==='rl1' || bone==='rr1'){
          // Measure the middle of the fold where the thigh meets the shin.
          const t=sw.getX(i);
          if(t<.35 || t>.65)continue;
          const side=bone==='rl1'?0:1;
          stifle[side]=Math.max(stifle[side],Math.abs(mesh.getVertexPosition(i,v).x));
        }
      }
      for(const width of stifle){
        const margin=(width-barrel)*mesh.scale.x;
        assert.ok(margin>.006,`stifle tucked inside ${mesh.name} at frame ${frame}`);
        clearance=Math.min(clearance,margin);
        samples++;
      }
    }
  }
  console.log('Stifle samples',samples,'minimum lateral clearance (m)',clearance);
});
