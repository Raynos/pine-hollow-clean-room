import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);

test('Willem keeps his camp through the rescue, then takes the lodge job and stays there on Continue', async () => {
  const { Game } = await load('/src/game/game.ts');
  const { parseSave } = await load('/src/game/save.ts');
  const game = new Game({persist:false});
  game.newGame(false);
  const q = game.quests;
  assert.equal(game.tannerAtLodge,false);
  for (const id of ['mq1_tracks','mq2_tanner']) {
    for (let n=0;n<100 && !q.isDone(id);n++) {
      assert.equal(game.tannerAtLodge,false);
      for (let i=0;i<8;i++) q.completeObjective(id,i);
    }
    assert.ok(q.isDone(id));
  }
  game.mounts.add('horse');
  const saved = JSON.parse(JSON.stringify(game.snapshot()));
  game.newGame(false);
  assert.equal(game.tannerAtLodge,false);
  game.restore(parseSave(saved));
  assert.equal(game.tannerAtLodge,true);
  assert.ok(game.mounts.has('horse'));
  assert.equal(game.expeditions.trained('tracker'),false);
  const active = q.active();
  assert.ok(game.talk('tanner').length);
  assert.equal(game.player.safeLoc,'lodge');
  assert.deepEqual(q.active(),active);
  Object.defineProperty(game.happenings,'active',{configurable:true,value:{id:'hp_tanner_raid'}});
  assert.equal(game.tannerAtLodge,false);
  game.talk('tanner');
  assert.equal(game.player.safeLoc,'camp1');
  delete game.happenings.active;
  game.happenings.scars.add('hp_tanner_raid');
  assert.equal(game.tannerAtLodge,true);
  game.dispose();
});

test('a re-assigned worker starts at the new post and keeps the same talking identity', async () => {
  const { Town } = await load('/src/game/life/town.ts');
  const make = (x) => ({id:'tanner',home:{x,z:4},posts:[{x,z:4,task:'bench',dur:[8,12]}]});
  const camp=make(75), lodge=make(-68), town=new Town([camp]);
  const once=town.state('tanner');
  once.path=[[72,4],[73,4]];
  town.repost(0,lodge);
  town.tick(1/30,{player:{x:-67,z:5},business:new Set(),threats:[],talkWith:'tanner'});
  assert.equal(town.state('tanner'),once);
  assert.equal(once.x,-68);
  assert.equal(once.pose,'talk');
  assert.equal(once.path,null);
  town.repost(0,camp);
  assert.equal(once.x,75);
});
