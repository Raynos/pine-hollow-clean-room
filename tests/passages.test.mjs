import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { load, unload } from './load.mjs';
import { realmWorld } from './realmworld.mjs';

after(unload);

async function at(t, id, name, have = 0, level) {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { QUESTS } = await load('/src/game/data/index.ts');
  const g = new Game({bus:new EventBus(), persist:false});
  t.after(() => g.dispose());
  g.newGame(false);
  const def=QUESTS[id], step=def.steps.findIndex(s=>s.id===name);
  assert.ok(step>=0);
  g.player.level=level ?? def.level;
  const d=g.snapshot();
  d.quests={active:[{id,step,have:[have]}],tracked:id,done:{}};
  g.restore(d);
  return g;
}

for (const [quest,step,sites,next] of [
  ['mq5_seal','glimmer',['shard_gallery','glimmer_drift'],'nest'],
  ['mq7_silverbough','wardpost',['ward_east','ward_bridge','ward_west','ward_end'],'sorrel']
]) {
  test(step+' continues at every old count and pays only for the remaining work',async t=>{
    const { CAMPS, ENEMIES, QUESTS }=await load('/src/game/data/index.ts');
    const { enemyXp }=await load('/src/game/combat.ts');
    const o=QUESTS[quest].steps.find(s=>s.id===step).objectives[0];
    for (let have=0;have<8;have++) {
      const g=await at(t,quest,step,have), q=g.quests;
      let kills=0, xp=0;
      g.bus.on('enemyKilled',()=>kills++);
      g.bus.on('xp',e=>xp+=e.amount);
      const coins=g.player.coins;
      assert.equal(q.objectiveText(quest)[0].have,have);
      assert.match(q.objectiveText(quest)[0].text,/Shoot/);
      while(q.station()) {
        const s=q.station(), line=q.objectiveText(quest)[0];
        assert.equal(q.currentMarker(quest),sites[Math.floor(line.have/(8/sites.length))]);
        assert.equal(q.fieldCredit(quest,step),false);
        const camp=CAMPS.find(c=>c.id===s.camp);
        let expected=0;
        for(let i=line.have;i<s.end;i++) expected+=enemyXp(ENEMIES[o.enemy[i%2]],camp.level[0],g.player.level);
        xp=0;
        assert.equal(q.fieldCredit(quest,step,s),true);
        assert.equal(q.fieldCredit(quest,step,s),false,'a second pellet cannot finish another station');
        assert.equal(xp,expected);
        g.restore(g.snapshot());
        assert.equal(xp,expected);
      }
      assert.equal(kills,0);
      assert.equal(g.player.coins,coins);
      assert.ok(q.isStepActive(quest+':'+next));
    }
  });

  test(step+' allows a mixed route, friendly hunters and eight ordinary takedowns',async t=>{
    const { CAMPS, QUESTS }=await load('/src/game/data/index.ts');
    const g=await at(t,quest,step), q=g.quests;
    const level=QUESTS[quest].level, zone=QUESTS[quest].zone;
    const kill={pos:{x:0,y:0,z:0},def:zone==='brakkenhold'?'bk_crawler':'sb_wisp',level,zone,rare:false,enemyId:1};
    const s=q.station();
    g.bus.emit('enemyKilled',{...kill,by:'lodge'});
    assert.equal(q.objectiveText(quest)[0].have,0);
    g.player.dead=true;
    assert.equal(q.fieldCredit(quest,step,s),false);
    g.player.dead=false;
    for(let i=0;i<s.end;i++) g.bus.emit('enemyKilled',kill);
    assert.equal(q.fieldCredit(quest,step,s),false,'kill beat a projectile to the final credit');
    assert.equal(q.fieldCredit(quest,step,q.station()),true);
    assert.ok(q.isStepActive(quest+':'+next)||q.objectiveText(quest)[0].have===s.end*2);
    const alt=await at(t,quest,step);
    const camps=CAMPS.filter(c=>sites.includes(c.loc));
    let count=0;
    for (const c of camps) for (const e of c.enemies) for (let i=0;i<e.count&&count<8;i++,count++)
      alt.bus.emit('enemyKilled',{...kill,def:e.def,camp:c.id});
    assert.ok(alt.quests.isStepActive(quest+':'+next));
  });
}

test('all eight field tactics earn experience without registering a hunt or paying twice',async t=>{
  const { tactics }=await load('/src/game/fieldwork.ts');
  const g=await at(t,'mq1_tracks','wolves');
  assert.equal(g.quests.fieldCredit('mq1_tracks','wolves'),false);
  for (const a of tactics) {
    const game=await at(t,a.quest,a.step);
    let xp=0, kills=0;
    game.bus.on('xp',e=>xp+=e.amount);
    game.bus.on('enemyKilled',()=>kills++);
    assert.equal(game.quests.fieldCredit(a.quest,a.step),true,a.name);
    assert.ok(xp>0,a.name);
    assert.equal(kills,0);
    game.restore(game.snapshot());
    assert.equal(game.quests.fieldCredit(a.quest,a.step),false);
  }
});

test('the Heart-Seed and upper rings pay before the crown, Maren keeps the physical rewards',async t=>{
  const id='mq9_king';
  const { QUESTS }=await load('/src/game/data/index.ts');
  const { handInReward }=await load('/src/game/quests.ts');
  const { rewardCard }=await load('/src/ui/reward.ts');
  const g=await at(t,id,'plant',0,14);
  const levels=[], awards=[], checkpoints=[];
  g.bus.on('levelUp',({level})=>levels.push(level));
  g.bus.on('xp',e=>awards.push(e));
  g.bus.on('questStep',()=>checkpoints.push(g.snapshot().player));
  const coins=g.player.coins, ring=g.player.count('ch_heart_ring');
  g.quests.interact('heart_cradle');
  assert.equal(awards[0].amount,2000);
  assert.equal(checkpoints[0].xp,2000);
  g.restore(g.snapshot());
  assert.equal(g.quests.isStepActive(id+':rings'),true);
  g.quests.completeObjective(id,0);
  assert.equal(g.quests.isStepActive(id+':crown'),true);
  assert.equal(g.player.level,15);
  assert.equal(checkpoints[1].level,15);
  assert.deepEqual(levels,[15]);
  assert.equal(awards.length,2);
  assert.equal(g.player.coins,coins);
  assert.equal(g.player.count('ch_heart_ring'),ring);
  g.restore(g.snapshot());
  g.quests.notifyReach('crown');
  assert.ok(g.quests.isStepActive(id+':king'));
  g.bus.emit('bossEnd',{boss:'bs_king',win:true});
  g.quests.completeObjective(id,0);
  assert.ok(g.quests.isDone(id));
  assert.equal(g.player.coins,coins+QUESTS[id].reward.coins);
  assert.equal(g.player.count('ch_heart_ring'),ring+1);
  assert.equal(awards.length,2);
  const card=rewardCard(handInReward(QUESTS[id]));
  assert.doesNotMatch(card,/ xp/);
  assert.match(card,/silver/);
});

test('older crown, King and home saves carry the rank without replaying a heal or a return reward',async t=>{
  for(const name of ['crown','king','home']) {
    const g=await at(t,'mq9_king',name);
    const d=g.snapshot();
    Object.assign(d.player,{level:14,xp:83,hp:51});
    let awards=0;
    g.bus.on('xp',()=>awards++);
    g.restore(d);
    g.restore(g.snapshot());
    assert.equal(g.player.level,15);
    assert.equal(g.player.xp,0);
    assert.equal(g.player.hp,51);
    assert.equal(g.player.count('ch_heart_ring'),0);
    assert.ok(g.quests.isStepActive('mq9_king:'+name));
    assert.equal(awards,0);
  }
});

test('a direct shot respects the wall, the nearest enemy and the lifetime of the target',async()=>{
  const { withPassageTargets }=await load('/src/game/passages.ts');
  let shots=0, body=0, blocked=false;
  let active={centre:{x:0,y:0,z:5},radius:0.5,hit:()=>shots++};
  const foe={enemy:{},dist:3};
  const r=withPassageTargets({
    raycast:()=>blocked?foe:null,damage(){body++;},splash(){return 0;},
  },()=>active);
  assert.equal(r.raycast(0,0,0,0,0,1,4),null);
  assert.equal(r.raycast(0.6,0,0,0,0,1,6),null);
  const hit=r.raycast(0.6,0,0,0,0,1,6,0.12);
  assert.equal(hit.enemy,active);
  blocked=true;
  assert.equal(r.raycast(0,0,0,0,0,1,6),foe);
  r.damage(foe.enemy);
  assert.equal(shots,0);
  r.damage(hit.enemy);
  active=null;
  r.damage(hit.enemy);
  assert.equal(body,1);
  assert.equal(shots,1);
  assert.equal(r.aimTargets().length,0);
});

test('every prism and binding has a physical line of fire on the shipping mine or canopy',async t=>{
  const { GLIMMER, WARD }=await load('/src/game/passages.ts');
  const { loc }=await load('/src/world/locs.ts');
  for (const [realm,route] of [['mines',GLIMMER],['canopy',WARD]]) {
    const { ph }=await realmWorld(realm);
    const { World }=await load('/src/world/world.ts');
    const { PassageView }=await load('/src/world/passages.ts');
    const world=Object.assign(Object.create(World.prototype),{physics:ph,o:new THREE.Vector3(),d:new THREE.Vector3()});
    const g=await at(t,route[0].quest,route[0].step);
    const scene=new THREE.Scene();
    const view=new PassageView(scene,g,{scatterCamps(){}},{burst(){},glow(){}},
      (x,y,z)=>world.floorY(x,y,z),(x,y,z)=>world.clear(x,y,z,0.42,0.25,1.7));
    const r=view.withTargets({raycast:()=>null,damage(){},splash(){}});
    let previous;
    for (const station of route) {
      const p=loc(station.site).pos;
      const shoot=()=>{
        const eye=new THREE.Vector3(p.x,p.y+1.55,p.z), a=r.aimTargets()[0];
        assert.ok(a,station.site+' has a target');
        const d=new THREE.Vector3(a.x,a.y,a.z).sub(eye).normalize();
        assert.ok(world.los(eye.x,eye.y,eye.z,a.x,a.y,a.z),station.site+' unobstructed');
        const hit=r.raycast(...eye.toArray(),...d.toArray(),5);
        assert.ok(hit);
        if (previous) {
          r.damage(previous.enemy);
          assert.equal(g.quests.station(),station,'a delayed pellet hit the previous target');
        }
        r.damage(hit.enemy);
        return hit;
      };
      if (realm==='mines') {
        view.update(station===GLIMMER[0]?0:2,p,[]);
        shoot();
        assert.equal(g.quests.station(),station,'closed collar rejects fire');
      }
      const markers=[];
      view.update(2,p,markers);
      assert.match(markers[0].id,/:open$/);
      previous=shoot();
      assert.notEqual(g.quests.station(),station);
    }
    assert.equal(g.quests.station(),undefined);
  }
});
