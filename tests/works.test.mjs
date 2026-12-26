import {after, test} from 'node:test';
import assert from 'node:assert/strict';
import {load, unload} from './load.mjs';

after(unload);

async function journey(save) {
  const {Game} = await load('/src/game/game.ts');
  const {EventBus} = await load('/src/game/events.ts');
  const {parseSave} = await load('/src/game/save.ts');
  const game = new Game({bus:new EventBus(), persist:false});
  if (save) game.restore(parseSave(JSON.parse(JSON.stringify(save))));
  else game.newGame(false);
  return game;
}

function through(game, id, stop) {
  const q = game.quests;
  if (q.status(id) !== 'active') q.start(id,true);
  for (let n = 0; n < 100 && q.status(id) === 'active'; n++) {
    if (stop && q.isStepReached(id + ':' + stop)) return;
    q.completeObjective(id,0);
  }
  assert.ok(q.isDone(id));
}

test('clearing the dam and releasing the wheel in either order unlocks a cheaper lodge refit', async () => {
  const {bridgeOpen,millOpen} = await load('/src/game/works.ts');
  for (const first of ['sq_wheel','sq_dam']) {
    const g = await journey();
    through(g,first,first === 'sq_dam' ? 'wolves' : undefined);
    assert.equal(bridgeOpen(g),false);
    assert.equal(millOpen(g),first === 'sq_wheel');
    assert.equal(g.hobby.workPrice(60,'lodge'),60);
    through(g,first === 'sq_wheel' ? 'sq_dam' : 'sq_wheel','wolves');
    const next = await journey(g.snapshot());
    assert.ok(bridgeOpen(next));
    assert.equal(next.hobby.workPrice(60,'forge'),60);
    const p = next.player;
    p.addItem('m_resin',4);
    p.addItem('m_ore',2);
    p.coins = 44;
    const w = [...p.owned][0];
    assert.equal(next.hobby.whyNotUpgrade(w,'lodge',p),'Needs 45 silver');
    p.coins++;
    assert.equal(next.hobby.upgrade(w,'lodge',p),true);
    assert.equal(p.coins,0);
    g.dispose(); next.dispose();
  }
});

test('the bellows start the forge during defence, and rescued fledglings remain safe', async () => {
  const {forgeLit,fledged} = await load('/src/game/works.ts');
  const g = await journey();
  through(g,'mq6_forge','relight');
  assert.equal(forgeLit(g),false);
  through(g,'mq6_forge','hold');
  assert.equal(forgeLit(g),true);
  through(g,'sq_aerie','nests');
  assert.equal(fledged(g),false);
  through(g,'sq_aerie','back');
  const next = await journey(g.snapshot());
  assert.equal(next.hobby.workPrice(220,'forge'),165);
  assert.equal(next.hobby.workPrice(600,'archive'),600);
  assert.equal(fledged(next),true);
  g.dispose(); next.dispose();
});

test('Whisper Lift Continue preserves time, position and duration on the delivery and subsequent runs', async () => {
  const {brakeFitted} = await load('/src/game/works.ts');
  const {Director} = await load('/src/game/director.ts');
  const {flatWorld} = await load('/src/game/director.selftest.ts');
  const {EnemySim} = await load('/src/game/ai/sim.ts');
  const {placeCanopyLocs,LIFT_PATH} = await load('/src/world/canopy.ts');
  placeCanopyLocs();
  function rig(game) {
    const world = flatWorld();
    const d = new Director({game,sim:new EnemySim(world,{bus:game.bus}),world});
    d.setRidePath('whisper_lift', LIFT_PATH.map(([x,y,z]) => ({x,y,z})));
    game.liveJourney = () => ({weapon:null, ride:{id:d.ride.id,seconds:d.ride.t}});
    return d;
  }
  let g = await journey(), first;
  through(g,'mq6_forge');
  through(g,'mq7_silverbough','ascent');
  assert.equal(brakeFitted(g),false);
  let dir = rig(g);
  for (const id of ['whisper_lift','whisper_lift_down','whisper_lift','whisper_lift_down']) {
    assert.equal(dir.resumeRide(id,3.25),true);
    const {dur,pos} = dir.ride;
    if (!first) first = dur;
    else assert.ok(Math.abs(dur-first * .8)<1e-5);
    const next = await journey(g.snapshot());
    dir.dispose(); g.dispose();
    g = next;
    dir = rig(g);
    const travel = g.journey.ride;
    assert.equal(dir.resumeRide(travel.id,travel.seconds),true);
    assert.equal(dir.ride.t,3.25);
    assert.equal(dir.ride.dur,dur);
    assert.deepEqual(dir.ride.pos,pos);
    dir.tickRide(dur);
    assert.equal(brakeFitted(g),true);
  }
  dir.dispose(); g.dispose();
});

test('Dawnward owls wait for an approach, signal a full crossing, then rest between calls', async () => {
  const {OwlPassage} = await load('/src/game/works.ts');
  const call = new OwlPassage();
  assert.equal(call.tick(1,true),false);
  assert.equal(call.ready,true);
  call.tick(.1,false);
  assert.equal(call.ready,false);
  assert.equal(call.tick(1,true),false);
  assert.equal(call.tick(.85,true),true);
  assert.equal(call.open,18);
  assert.equal(call.tick(17,true),false);
  assert.equal(call.open,1);
  assert.equal(call.tick(1,true),false);
  assert.equal(call.open,0);
  assert.equal(call.tick(30,true),false);
  call.tick(5,false);
  assert.equal(call.tick(1.85,true),true);
});

test('a late Dawnward patrol member retreats only until the first signal expires', async () => {
  const {flatWorld} = await load('/src/game/director.selftest.ts');
  const {EnemySim} = await load('/src/game/ai/sim.ts');
  const {EventBus} = await load('/src/game/events.ts');
  const sim = new EnemySim(flatWorld(),{bus:new EventBus(),camps:[]});
  const centre = {x:62,y:131,z:10};
  const camp = 'c_sb_bridge_e';
  const first = sim.spawn('sb_gloom',centre,11,{camp});
  sim.scatterCamps([camp],18);
  sim.time += 5;
  const joiner = sim.spawn('sb_sentinel',centre,11,{camp});
  const other = sim.spawn('sb_sentinel',centre,11,{camp:'c_sb_bridge_w'});
  sim.scatterCamps([camp],13);
  assert.equal(first.drivenUntil,joiner.drivenUntil);
  assert.equal(first.drivenUntil,18);
  assert.equal(joiner.state,'flee');
  assert.notEqual(other.state,'flee');
});
