import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

async function camp() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { parseSave } = await load('/src/game/save.ts');
  const rules = await load('/src/game/expeditions.ts');
  const bus = new EventBus(), g = new Game({ bus, persist:false });
  g.newGame(false);
  const restore = (s = g.snapshot()) => g.restore(parseSave(JSON.parse(JSON.stringify(s))));
  return {g, bus, p:g.player, e:g.expeditions, restore, ...rules};
}

test('expeditions are opt-in at 15, incompatible runs stay out, old and broken records are safe', async () => {
  const {g,p,e,restore} = await camp();
  p.level = 14;
  assert.equal(e.start('tracker',0), false);
  p.level = 15;
  assert.equal(e.start('tracker',2), false);
  assert.equal(e.start('tracker',0), true);
  assert.equal(e.start('guide',1), false);
  assert.equal(e.use('gatehall'), false);
  const s = g.snapshot();
  delete s.expeditions; restore(s);
  assert.equal(e.run, null);
  for (const run of [{id:'toString',step:0,variant:0},{id:'guide',step:42,variant:1},{id:'keeper',step:1,variant:-1}]) {
    restore({...s, expeditions:{run,history:{tracker:{runs:-1,trails:5,master:7}}}});
    assert.equal(e.run, null);
    assert.equal(e.history.tracker.master,0);
  }
  assert.equal(e.start('keeper',1),true);
  assert.equal(e.minePass,true);
  e.cancel();
  assert.equal(e.minePass,false);
  assert.equal(e.history.keeper.runs,0);
});

test('both trails for each posting work back-to-back through real save restores and pay once',async () => {
  const {g,p,e,restore,CAREERS,POSTINGS,PURSE,BONUS} = await camp();
  p.level = 15;
  for (const id of CAREERS) for (const variant of [0,1]) {
    const def = POSTINGS[id], coins = p.coins, n = p.count(def.supply);
    assert.equal(e.start(id, variant),true);
    for (const site of def.trails[variant].stops) {
      restore();
      assert.equal(e.marker,site);
      if (e.stalking) {
        assert.equal(e.use(site),false);
        e.watch(2,false,false,true);
        e.watch(.2,false,false,false);
        assert.equal(e.watching,0);
        e.watch(2.6,false,false,true);
      } else {
        if (id === 'guide' && e.run.step) {
          e.follow(8,false);
          assert.equal(e.use(site),false);
          e.follow(3,false);
        }
        if (id === 'keeper') e.tick(2);
        assert.equal(e.use(site),true,site);
      }
    }
    assert.equal(e.marker,null);
    assert.equal(e.use('gate'),false);
    assert.equal(p.coins,coins+PURSE+BONUS);
    assert.equal(p.count(def.supply),n+1);
    assert.equal(e.history[id].runs,variant+1);
    assert.equal(e.history[id].master,variant ? 3 : 1);
  }
  assert.ok(g.home.checkDeeds().includes('three_trails'));
  restore();
  assert.deepEqual(g.home.checkDeeds(),[]);
  assert.equal(e.wall & 504,504);
  g.newGame(false);
  assert.equal(e.wall,0);
});

test('a missed pulse, a shot, falling or outrunning the pair only lose mastery', async () => {
  const {p,e,restore,bus,PURSE} = await camp();
  p.level = 15;
  e.start('tracker',1); e.watch(.01,true,false,false);
  restore(); assert.equal(e.run.clean,false);
  e.cancel(); e.start('guide',1);
  e.use(e.marker); e.follow(16,false); e.follow(2,false);
  assert.equal(e.run.clean,false);
  e.cancel(); e.start('keeper',1);
  assert.equal(e.use(e.marker),false);
  assert.equal(e.run.step,0);
  const coins = p.coins;
  for (const site of e.trail.stops) { e.tick(2); assert.equal(e.use(site),true); }
  assert.equal(p.coins,coins+PURSE);
  e.start('tracker',1);
  bus.emit('playerDied',{source:'wolf'});
  assert.equal(e.run.clean,false);
});

test('career pins read earlier side quests, discoveries and deeds together, without duplicate grants', async () => {
  const {g,p,e,restore} = await camp();
  const s = g.snapshot();
  delete s.expeditions;
  s.quests.done = {sq_stones:1,sq_wheel:1,sq_aerie:1,sq_dam:1};
  s.home.deeds = ['walk_5000','trophy_1','harvest_100'];
  s.finds = ['a','b','c']; s.sights = ['x','y','z'];
  const coins = p.coins;
  restore(s); restore();
  assert.equal(e.badges,7);
  assert.equal(g.home.can().ride('canoe_run'),true);
  assert.equal(g.home.can().ride('zip_crag'),true);
  assert.equal(p.coins,coins);
  const node = {id:'resin35',kind:'resin'};
  const yieldWithPin = g.hobby.harvest(node,0,p)[0].n;
  g.newGame(false);
  assert.equal(e.badges,0);
  assert.equal(g.hobby.harvest(node,0,p)[0].n,yieldWithPin-1);
});

test('a packed bag keeps its contents and receives the full supply value', async () => {
  const {p,e,POSTINGS,PURSE,BONUS} = await camp();
  const {ITEMS} = await load('/src/game/data/items.ts');
  p.level = 15;
  p.addItem('ch_wolf_fang',p.room('ch_wolf_fang'));
  const supply = POSTINGS.tracker.supply, coins = p.coins;
  const bag = JSON.stringify(p.inventory);
  assert.equal(p.room(supply),0);
  assert.equal(e.start('tracker',0),true);
  e.use(e.marker); e.use(e.marker);
  e.watch(2.6,false,false,true);
  assert.equal(p.coins,coins + PURSE + BONUS + ITEMS[supply].value);
  assert.equal(JSON.stringify(p.inventory),bag);
  assert.equal(e.history.tracker.runs,1);
});
