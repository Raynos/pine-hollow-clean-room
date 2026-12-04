import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {load,unload} from './load.mjs';
after(unload);

test('each main conversation has two answers written for that step',async()=>{
  const {QUESTS}=await load('/src/game/data/index.ts');
  const {repliesFor}=await load('/src/game/data/replies.ts');
  const seen=new Set();
  for(const q of Object.values(QUESTS).filter(q=>q.kind==='main')){
    for(const step of q.steps)for(const o of step.objectives){
      if(o.kind!=='talk')continue;
      const scene=[q.id,step.id,o.npc].join('/');
      const choices=repliesFor(scene,o.npc);
      assert.equal(choices.length,2,scene);
      assert.notEqual(choices[0][1],choices[1][1],scene);
      assert.ok(!seen.has(JSON.stringify(choices)),scene);
      seen.add(JSON.stringify(choices));
    }
  }
  assert.equal(seen.size,25);
});

test('Maren recognises the weapon in hand, including a holstered starter rifle',async()=>{
  const {Game}=await load('/src/game/game.ts');
  const {EventBus}=await load('/src/game/events.ts');
  for(const [weapon,word] of [['bow','bowstring'],['crossbow','crossbow string'],['starstring','bowstring'],['rifle','cartridges'],[null,'kit']]){
    const g=new Game({bus:new EventBus(),persist:false});
    g.player.loadout.fill(null);
    if(weapon){g.player.loadout[0]=weapon;g.player.active=weapon==='rifle'?null:0;}
    const log=g.quests;log.available=()=>[];
    const lines=Array.from({length:8},()=>log.talk('warden')).flat();
    assert.ok(lines.some(line=>line.text.includes('Keep your '+word+' dry')),String(weapon));
  }
});
