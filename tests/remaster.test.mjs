import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);

const origin={x:0,y:0,z:0};
async function world() {
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Game } = await load('/src/game/game.ts');
  const bus = new EventBus();
  const game = new Game({bus,persist:false});
  game.newGame(false);
  const floor={floorY:()=>0,los:()=>true,waterY:()=>-Infinity,loc:()=>null,
    ground:(x,y,z,depth,r,out)=>{Object.assign(out,{y:0,nx:0,ny:1,nz:0,walkable:true});return true;},
    sweep:(x,y,z,r,y0,y1,dx,dz,dist)=>dist};
  const sim = new EnemySim(floor,{bus,safe:[],camps:[],rng:()=>0.5});
  const player={pos:{x:0,y:0,z:10},vel:origin,alive:true,radius:0.35,height:1.8,level:15,crouching:false,sinceShot:9};
  sim.update(1/30,player);
  return {game,sim,bus,player};
}
function hit(point,part='weak') {
  return {weapon:'rifle',crit:part==='weak',point,part,dir:{x:0,y:0,z:-1},stagger:0};
}

test('the final shot follows a moving antler, cannot pierce two bonds, and retires the living stag once',async()=>{
  const {game,sim,bus,player}=await world();
  const e=sim.spawn('b_king',origin,15,{boss:'bs_king'});
  let defeats=0;
  bus.on('bossEnd',ev=>{if(ev.win)defeats++;});
  sim.damage(e,50000,hit(origin,'body'));
  assert.equal(e.hp,e.maxHp/4);
  const p={x:-1.6,y:4.2,z:0};
  sim.knots.set(e,{centre:p,side:-1,radius:0.53});
  const aim=()=>sim.raycast(-1.6,4.2,7,0,0,-1,20);
  const first=aim();
  assert.equal(first.part,'weak');
  sim.damage(e,1e6,hit(e.pos,'body'));
  sim.damage(e,1e6,{...hit(first.point),by:'other'});
  sim.damage(e,1e6,hit(origin));
  assert.equal(e.hp,e.maxHp/4);
  sim.damage(e,1e6,hit(first.point));
  sim.damage(e,1e6,hit(first.point));
  assert.equal(e.hp,e.maxHp/8);
  sim.knots.set(e,{centre:{...p,x:1.6},side:1,radius:0.53});
  assert.notEqual(aim()?.part,'weak');
  const second=sim.raycast(1.6,4.2,7,0,0,-1,20);
  sim.damage(e,1e6,hit(second.point));
  assert.equal(e.hp,0);
  assert.equal(defeats,1);
  assert.equal(sim.encounter(),null);
  assert.equal(sim.raycast(1.6,4.2,7,0,0,-1,20),null);
  for(let i=0;i<230;i++)sim.update(1/30,player);
  assert.ok(e.pos.z<-2,'walks out after bowing');
  game.dispose();
});

test('story visits are read-only, save-stable and give the healthy wolf a different exit',async()=>{
  const {game}=await world();
  const {visitAt,wolfMark,restored,RUN_TIME,trackingRoot}=await load('/src/game/stillwater.ts');
  const {MAIN_QUEST_ORDER,QUESTS}=await load('/src/game/data/quests.ts');
  const log=game.quests;
  const seen=[];
  for(const id of MAIN_QUEST_ORDER){
    if(log.status(id)!=='active') log.start(id,true);
    for(let i=0;i<100&&log.status(id)==='active';i++){
      const step=QUESTS[id].steps[log.stepIndex(id)];
      const before=log.toJSON();
      const v=visitAt(log,-112,141) ?? visitAt(log,-56,120);
      assert.equal(trackingRoot(log),id==='mq1_tracks' && step.id==='root');
      assert.deepEqual(before,log.toJSON());
      if(v && seen.at(-1)!==v)seen.push(v);
      if(v==='home') {
        assert.equal(step.id,'home');
        assert.ok(restored(log));
        game.restore(game.snapshot());
        assert.ok(restored(log));
      }
      const open=step.objectives.findIndex((_,k)=>log.objectiveOpen(id,k));
      log.completeObjective(id,open);
    }
    assert.ok(log.isDone(id),id);
  }
  assert.deepEqual(seen,['tracks','home']);
  assert.ok(restored(log));
  assert.equal(visitAt(log,-56,120),null);
  assert.ok(wolfMark(RUN_TIME,'home').x > -96);
  assert.ok(wolfMark(RUN_TIME,'tracks').x < -105);
  for(const v of seen) {
    for(let i=1;i<RUN_TIME*60;i++){
      const a=wolfMark((i-1)/60,v),b=wolfMark(i/60,v);
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)<0.098);
      assert.ok(Math.abs(a.yaw-b.yaw)<0.13);
    }
  }
  game.dispose();
});

test('the opening shelters the sample trail and the first horn can still sound afterwards',async()=>{
  const {game}=await world();
  const {HAPPENINGS}=await load('/src/game/data/index.ts');
  const {traceAt}=await load('/src/game/stillwater.ts');
  const i=HAPPENINGS.findIndex(d=>d.id==='hp_first_howl');
  const hp=game.happenings;
  hp.where={realm:'forest',indoors:false,riding:false,boss:false,learning:true};
  assert.equal(hp.warn(i,origin),false);
  hp.where.learning=false;
  assert.equal(hp.warn(i,origin),true);
  for(const d of [0,5,10,15,20,22]){
    const t=(d+1.6)/5.4;
    assert.ok(traceAt(t-0.1,d).lift>0.96);
    assert.ok(traceAt(t,d).flash>0.99);
    assert.equal(traceAt(t,d+2).flash,0);
  }
  game.dispose();
});

test('each field solution replaces a real kill step and cannot trigger on the next step',async()=>{
  const {tactics,currentTactic,readyFor}=await load('/src/game/fieldwork.ts');
  const {QUESTS,CAMPS}=await load('/src/game/data/index.ts');
  assert.equal(tactics.length,8);
  for(const a of tactics){
    const step=QUESTS[a.quest].steps.findIndex(s=>s.id===a.step);
    assert.equal(QUESTS[a.quest].steps[step].objectives[0].kind,'kill');
    const q={stepIndex:id=>id===a.quest?step:-1,objectiveOpen:()=>true};
    assert.equal(currentTactic(q),a);
    assert.ok(readyFor(a,true,4,0));
    if(a.quiet)assert.ok(!readyFor(a,false,4,0));
    if(a.tool==='wheel')assert.ok(!readyFor(a,true,4,Math.PI/2.35));
    assert.equal(currentTactic({...q,stepIndex:()=>-1}),undefined);
    for(const c of a.camps) assert.ok(Object.values(CAMPS).some(d=>d.id===c),c);
  }
  const {game,bus,sim}=await world();
  const stag=sim.spawn('sw_stag',origin,3,{camp:'c_sw_blind',aggro:true});
  let deaths=0;
  bus.on('enemyKilled',()=>deaths++);
  sim.scatterCamps(['c_sw_blind']);
  assert.equal(deaths,0);
  assert.equal(stag.hp,stag.maxHp);
  assert.equal(stag.state,'flee');
  assert.equal(stag.aggro,false);
  const late=sim.spawn('sw_stag',origin,3,{camp:'c_sw_blind',aggro:true});
  sim.scatterCamps(['c_sw_blind'],7);
  assert.equal(stag.stateDur,18,'another call does not reset an existing retreat');
  assert.equal(late.stateDur,7,'late patrols retreat for the remaining interval');
  game.dispose();
});

test('five recognisable interrupts only open on the intended attack',async()=>{
  const {counters,canCounter}=await load('/src/game/ai/counters.ts');
  const {BOSSES,ENEMIES}=await load('/src/game/data/index.ts');
  for(const [id,rule] of Object.entries(counters)){
    const attacks=ENEMIES[BOSSES[id].base].attacks;
    assert.ok(attacks.some(attack=>canCounter(rule.feature,{state:'windup',attack}) ||
      canCounter(rule.feature,{state:'attack',attack})),id);
    for(const attack of attacks) assert.ok(!canCounter(rule.feature,{state:'recover',attack}));
  }
  assert.equal(new Set(Object.values(counters).map(c=>c.feature)).size,5);
});

test('a shot into a shoulder fork splits its vein once and still leaves the head vulnerable',async()=>{
  const {game,sim}=await world();
  const e=sim.spawn('sw_wolf',origin,1);
  const p={x:0.19,y:0.7,z:0.29};
  sim.seams.set(e,[p,{...p,x:-p.x}]);
  const fire=()=>sim.raycast(4,p.y,p.z,-1,0,0,10);
  const a=fire();
  assert.equal(a.part,'weak');
  sim.damage(e,9,hit(a.point));
  assert.equal(sim.split.has(e),true);
  assert.equal(fire().part,'body');
  const head=sim.weakPoint(e,{...origin});
  assert.equal(sim.raycast(head.x,head.y,head.z+3,0,0,-1,6).part,'weak');
  game.dispose();
});

test('the first long approach tempts Ashmantle across the near stone and interrupts the rush',async()=>{
  const {game,sim,bus,player}=await world();
  const {canCounter}=await load('/src/game/ai/counters.ts');
  player.pos.z=13;
  const e=sim.spawn('b_ashmantle',origin,15,{boss:'bs_ashmantle',aggro:true});
  let signals=0;
  bus.on('bossCounter',ev=>{if(ev.feature==='plate')signals++;});
  for (let i=0;i<210 && !signals;i++) {
    sim.update(1/30,player);
    const plate=sim.counters.get(e);
    if(!plate)continue;
    plate.centre={x:1.55,y:0.034,z:4.55};
    plate.radius=1.83;
    plate.open=canCounter('plate',e);
  }
  assert.equal(signals,1);
  assert.equal(e.state,'stagger');
  assert.equal(sim.counters.get(e).hits,1);
  game.dispose();
});
