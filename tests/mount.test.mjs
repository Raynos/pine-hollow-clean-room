import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);
const rules = () => load('/src/game/mountlogic.ts');

test('a horse can be called, boarded, left and recalled', async () => {
  const { transition: go } = await rules();
  let state = 'stabled';
  for (const [signal, want] of [['board','stabled'], ['call','called'],
    ['approach','coming'], ['arrive','waiting'], ['board','mounting'],
    ['finish','ridden'], ['call','ridden'], ['leave','dismounting'],
    ['finish','waiting'], ['call','called'], ['stable','stabled']]) {
    state = go(state, signal);
    assert.equal(state, want);
  }
});

test('walk, trot and gallop accelerate, brake and turn at different radii', async () => {
  const { rideStep, HORSE_SPEED } = await rules();
  const step = (v, mag, sprint, yaw = 0) => rideStep(v, 0, yaw, mag, sprint, 0, 0, true, 1/60);
  for (const [mag, sprint, want] of [[0.5,false,'walk'],[1,false,'trot'],[1,true,'gallop']]) {
    let v = 0;
    for (let i = 0; i < 240; i++) v = step(v, mag, sprint).speed;
    assert.equal(v, HORSE_SPEED[want]);
  }
  assert.ok(step(0,1,true).speed < 1);
  assert.ok(step(4,0,false).speed < 4 && step(4,0,false).speed > 0);
  assert.ok(step(10,1,true,2).turn < step(2,1,false,2).turn);
});

test('uphill and wading slow a mount, unsafe ground stops it', async () => {
  const { rideStep, DEEP } = await rules();
  const step = (grade, depth, clear = true) => rideStep(8,0,0,1,true,grade,depth,clear,1);
  assert.ok(step(0.5,0).speed < step(0,0).speed);
  assert.ok(step(0,0.4).speed < step(0,0).speed);
  assert.equal(step(0,DEEP).speed, 0);
  assert.equal(step(0,0,false).speed, 0);
});

test('ownership survives a save and old journeys start with an empty stable', async () => {
  const { Game } = await load('/src/game/game.ts');
  const { parseSave } = await load('/src/game/save.ts');
  const game = new Game({ persist: false });
  game.mounts.add('horse');
  const snapshot = game.snapshot();
  game.newGame(false);
  assert.equal(game.mounts.size, 0);
  game.restore(parseSave(snapshot));
  assert.deepEqual([...game.mounts], ['horse']);
  delete snapshot.mounts;
  game.restore(parseSave(snapshot));
  assert.equal(game.mounts.size, 0);
  game.dispose();
});

test('the rig plants each hoof and clears the floor at all three travel gaits', async () => {
  const { buildMount } = await load('/src/world/beasts.ts');
  const { MountHooves } = await load('/src/game/mounthooves.ts');
  const { Vector3 } = await import('three');
  const flat = { raycast: () => ({ point: { y: 0 }, normal: { y: 1 }, tag: 'ground' }) };
  for (const [speed, pace, cycle] of [[2.2,0.26,1.039], [5.6,0.55,2.506], [10.8,1,6.519]]) {
    const rig = buildMount('horse'), hooves = new MountHooves(rig.mesh, flat);
    const pos = rig.mesh.geometry.getAttribute('position'), skin = rig.mesh.geometry.getAttribute('skinIndex');
    const feet = ['fl2','fr2','rl2','rr2'].map(name => {
      const bone = rig.mesh.skeleton.getBoneByName(name), index = rig.mesh.skeleton.bones.indexOf(bone);
      const vertices = [];
      for (let j=0; j<pos.count; j++) if (skin.getX(j) === index) vertices.push(new Vector3().fromBufferAttribute(pos,j));
      const bottom = Math.min(...vertices.map(v => v.y));
      const soleRing = vertices.filter(v => v.y < bottom+0.012);
      const centre = soleRing.reduce((sum,v) => sum.add(v),new Vector3()).divideScalar(soleRing.length);
      return { bone, sole: bone.worldToLocal(centre), previous: new Vector3(), planted: 0 };
    });
    const phase = speed / 60 / cycle * 2 * Math.PI;
    for (let i = 0; i < 240; i++) {
      rig.pose({ gait: i*phase, pace, state: 'wander', time: i/60, dying: 0 });
      rig.mesh.position.set(0,0,i*speed/60);
      hooves.update(speed, phase);
      let low = Infinity;
      for (const foot of feet) {
        const point = foot.bone.localToWorld(foot.sole.clone());
        assert.ok(point.y > -0.035, 'hoof through the floor');
        if (point.y < 0.035 && point.distanceTo(foot.previous) < 0.005) foot.planted++;
        low = Math.min(low, point.y);
        foot.previous.copy(point);
      }
      assert.ok(low < (pace === 1 ? 0.18 : 0.035), 'lowest hoof at ' + low + ' m, pace ' + pace);
    }
    for (const foot of feet) assert.ok(foot.planted >= 4, 'missing stance on ' + foot.bone.name);
  }
});

test('a released trackpad click survives the exit and is replayed once', async () => {
  const { MountCombat } = await load('/src/game/mountcombat.ts');
  const { TriggerLatch } = await load('/src/game/trigger.ts');
  const mount = { aboard: true, state: 'ridden', leave(duration) {
    assert.equal(duration, 0.4); this.state = 'dismounting'; return true;
  } };
  const arsenal = { current: 'bow', shown: 'bow', cancelDraw() {} };
  const combat = new MountCombat(() => mount), latch = new TriggerLatch();
  const frame = (down, press, fp) => combat.trigger(arsenal, latch, fp, down, press, false, true, 'draw', false);
  assert.equal(frame(true,true,0).fire, false);
  assert.equal(mount.state, 'dismounting');
  assert.equal(frame(false,false,0).fire, false);
  mount.aboard = false;
  assert.equal(frame(false,false,0.2).fire, false);
  assert.equal(frame(false,false,1).fire, true);
  assert.equal(combat.pending, false);
  assert.equal(frame(false,false,1).fire, true);
  assert.equal(frame(true,true,1).fire, false);
});

test('stagger throws and weapon intent requests a quick exit', async () => {
  const { exitReason, QUICK_EXIT } = await rules();
  assert.equal(QUICK_EXIT, 0.4);
  assert.equal(exitReason(true,true,true), 'thrown');
  assert.equal(exitReason(false,false,true), 'combat');
  assert.equal(exitReason(false,true,false), 'combat');
  assert.equal(exitReason(false,false,false), null);
});

test('all three mounts interpolate feet and camera support both ways and refuse a ledge', async () => {
  const {Mount}=await load('/src/game/mount.ts');
  const {MOUNTS}=await load('/src/game/data/mounts.ts');
  const {Vector3}=await import('three');
  for(const def of MOUNTS){
    const y={horse:20,ram:-58,elk:128}[def.id], x=80,z=60;
    let ledge=false;
    const world={waterY:()=>-1000,physics:{overlapSphere(){},
      raycast:o=>ledge && o.x>x+0.2?null:{point:{y},normal:{x:0,y:1,z:0},tag:'wood'}}};
    const feet=new Vector3(x+1.5,y,z);
    const player={body:{position:feet},teleport:(x,y,z)=>feet.set(x,y,z),
      update(){assert.ok(this.frozen);}};
    const m=new Mount(world,player,def);
    m.position.set(x,y,z);m.state='waiting';
    ledge=true;assert.match(m.action(0),/ledge/);assert.equal(m.state,'waiting');ledge=false;
    for(const board of [true,false]){
      assert.equal(m.action(0),null);
      const prev=feet.clone(), visual=board?feet.clone():m.riderFeet.clone();
      for(let i=0;i<27;i++){
        m.move(1/60,{x:1,y:1,sprint:true});m.draw(1/60);
        assert.ok(feet.distanceTo(prev)<0.14,def.id+' camera anchor');
        const drawn=m.aboard?m.riderFeet:feet;
        assert.ok(drawn.distanceTo(visual)<0.4,def.id+' rider');
        prev.copy(feet);visual.copy(drawn);
      }
      assert.equal(m.state,board?'ridden':'waiting');
    }
  }
});

test('put indoors astride, the hunter stays inside and the horse waits outside', async () => {
  const {Mount} = await load('/src/game/mount.ts');
  const {MOUNTS} = await load('/src/game/data/mounts.ts');
  const {Vector3} = await import('three');
  const feet = new Vector3(78,8,60);
  let blocked = true;
  const world = {waterY:()=>-1000, physics:{
    ground:{height:()=>8},
    raycast:()=>({point:{y:8},normal:{x:0,y:1,z:0},tag:'ground'}),
    overlapSphere(o,r,mask,hit){if(blocked && o.x<84)hit();}
  }};
  const player = {body:{position:feet}, teleport:(x,y,z)=>feet.set(x,y,z)};
  const m = new Mount(world,player,MOUNTS[0]);
  m.state='ridden';
  assert.equal(m.waitOutside(80,8,60,1,0),true);
  assert.equal(m.state,'waiting');
  assert.ok(m.position.x>=84);
  assert.deepEqual(feet.toArray(),[78,8,60]);
  blocked=false;
  feet.copy(m.position).x+=1;
  assert.equal(m.action(0),null);
  assert.equal(m.state,'mounting');
  world.physics.raycast=()=>null;
  assert.equal(m.waitOutside(80,8,60,1,0),false);
  assert.equal(m.state,'stabled');
});
