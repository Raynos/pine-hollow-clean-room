// PH_PORT=... node scripts/check-continue.mjs [story-saves.json [--handins]]
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { browserSession } from './browser-session.mjs';
import { load, unload } from '../tests/load.mjs';

const port=process.env.PH_PORT;
if (!port) throw Error('Supply PH_PORT');
const {MAIN_QUEST_ORDER,QUESTS}=await load('/src/game/data/index.ts');
const {realmAt}=await load('/src/game/director.ts');
await unload();
const file=process.argv[2];
const handins=process.argv[3]==='--handins';
const cases=handins?MAIN_QUEST_ORDER.map(q=>q+':-1'):
  file?MAIN_QUEST_ORDER.flatMap(q=>QUESTS[q].steps.map((_,i)=>q+':'+i)):
  ['fight','cart_glimmer','whisper_lift','canoe_run','zip_crag','mounted','summoned','dead','talk','panel','legacy'];
const b=await browserSession(port,handins?'continue-handins':file?'continue-slots':'continue-states');
const read=()=>JSON.parse(localStorage.getItem('ph.save.v2'));
const readSlot='('+read.toString()+')()';
try {
  await b.call('Page.enable');
  const origin='http://localhost:'+port+'/';
  // Setup enters the actual journey in a fresh document. Every measured load
  // then reloads the same page and activates the title's Continue button.
  for (const [index,name] of cases.entries()) {
    // The previous Continue already left us in a fully loaded world.
    if (index === 0 || !file) {
      await b.call('Page.navigate',{url:origin+'?new&ui=desktop'});
      await b.wait('!!window.__ph && location.search.includes("new")');
    }
    let fixture;
    if (file) {
      const end=Date.now()+1200000;
      while (!fixture && Date.now()<end) {
        fixture=JSON.parse(readFileSync(file,'utf8'))[name];
        if (!fixture) await new Promise(r=>setTimeout(r,2000));
      }
      if (!fixture) throw Error('Missing story checkpoint '+name);
    }
    const expected=await b.evaluate(`(async()=>{
      const {game:g,arsenal:a,director:d,player,rig,mount,panels,hud,sim}=__ph,P=g.player;
      const name=${JSON.stringify(name)}, f=${JSON.stringify(fixture??null)};
      const {MAIN_QUEST_ORDER,QUESTS}=await import('/src/game/data/index.ts');
      if(f){
        // This is the exact slot written at the live quest-step event.
        // No intervening save can normalize the data before Continue sees it.
        g.restore(f.slot);
        localStorage.setItem('ph.save.v2',JSON.stringify(f.slot));
      } else {
        const q=g.quests;
        for(const id of [...MAIN_QUEST_ORDER.slice(0,8),'sq_canoe','sq_zipline']){
          if(!q.isDone(id)&&q.status(id)!=='active')q.start(id,true);
          for(let i=0;i<220&&q.status(id)==='active';i++)
            for(let j=0;j<8;j++)q.completeObjective(id,j);
        }
        g.beaten.add('bs_chief');g.beaten.add('el_whitemuzzle');
        g.setSetting('aimHelp',false);g.setSetting('minimapRotate',true);
        g.mounts.add('horse');g.setSafe('lodge');
        const l=d.resolve('lodge');
        player.teleport(l.x+5,l.y+0.1,l.z+1);
        a.equip('rifle');a.ammo.rifle=2;
        if(name==='fight'){
          const w=sim.spawn('sw_wolf',{x:l.x+9,y:l.y,z:l.z},1);
          sim.damage(w,5,{weapon:'rifle',crit:false,part:'body',point:w.pos,dir:{x:1,y:0,z:0},stagger:0});
          P.damage(17,w.pos,'sw_wolf');
        }
        if(['cart_glimmer','whisper_lift','canoe_run','zip_crag'].includes(name)){
          if(!d.resumeRide(name,3))throw Error('ride locked '+name);
          const pos=d.ride.pos;player.teleport(pos.x,pos.y,pos.z);a.equip(null);
        }
        if(name==='mounted'||name==='summoned'){
          const x=-65.21,z=106.91,y=__ph.groundHeight(x,z);
          player.teleport(x,y+0.02,z);
          mount.position.set(x,y,z);mount.state=name==='mounted'?'ridden':'waiting';a.equip(null);
        }
        if(name==='dead')P.damage(P.maxHp+1,undefined,'sw_wolf');
        if(name==='talk')hud.say(g.talk('warden'),true);
        if(name==='panel')panels.show('bag');
      }
      if(!f)g.saveNow();const s=${readSlot};
      const expected=d.resumePoint(s.at);
      history.replaceState(null,'','/');
      if(name==='legacy'){
        for(const k of ['journey','beaten','mounts','at','settings','charts','finds','sights'])delete s[k];
        delete s.player.ammo;
        localStorage.setItem('ph.save.v2',JSON.stringify(s));
      }
      // Preserve this explicit save while the fixture is being unloaded.
      const {Save}=await import('/src/game/save.ts'); Save.detach();
      return {s,expected,ridePos:d.ride ? {...d.ride.pos} : null};
    })()`);
    await b.call('Page.reload');
    await b.wait('!!document.querySelector("[data-go=continue].show") && !!window.__ph');
    const actual=await b.evaluate(`(()=>{
      document.querySelector('[data-go="continue"]').click();
      const p=__ph,g=p.game;
      return {s:g.snapshot(),pos:p.player.body.position.toArray(),w:p.arsenal.current,
        ammo:p.arsenal.ammo,ride:p.director.ride?.id??null,rideT:p.director.ride?.t,
        mount:p.mount.state,talking:p.hud.talking,panel:p.panels.open,max:g.player.maxHp};
    })()`);
    const {s,expected:spot,ridePos}=expected;
    const checks=[];
    function same(key,a,c){try{assert.deepEqual(a,c);}catch{checks.push({key,expected:a,actual:c});}}
    if(name!=='legacy'){
      const player={...s.player};
      if(name==='dead')player.hp=actual.max;
      same('player',player,actual.s.player);
      same('magazines',s.player.ammo,actual.ammo);
      same('equipped',s.journey.weapon,actual.w);
      for(const k of ['mounts','beaten','settings','collected','finds','sights'])same(k,s[k],actual.s[k]);
      if(s.journey.ride){same('ride',s.journey.ride.id,actual.ride);same('ride time',s.journey.ride.seconds,actual.rideT);}
      else if(Math.hypot(actual.pos[0]-spot.x,actual.pos[1]-spot.y,actual.pos[2]-spot.z)>1)
        checks.push({key:'position',spot,actual:actual.pos});
      const position=s.journey.ride?ridePos:spot;
      if(position){
        same('realm',realmAt(position.x,position.y+0.5,position.z),
          realmAt(actual.pos[0],actual.pos[1]+0.5,actual.pos[2]));
        if(s.journey.ride && Math.hypot(actual.pos[0]-position.x,actual.pos[1]-position.y,actual.pos[2]-position.z)>1)
          checks.push({key:'ride position',position,actual:actual.pos});
      }
      if(name==='mounted'||name==='summoned')same('mount state',name==='mounted'?'ridden':'waiting',actual.mount);
      for(const k of Object.keys(s.defeated))if(s.defeated[k]>Date.now())same(k,s.defeated[k],actual.s.defeated[k]);
    }
    const active=[...s.quests.active];
    let tracked=s.quests.tracked;
    if(handins){
      // The hand-in event follows the reward and precedes the next offer.
      // Continue should offer the next eligible main quest exactly once.
      const next=MAIN_QUEST_ORDER.find(id=>!s.quests.done[id] &&
        !active.some(q=>q.id===id) &&
        (QUESTS[id].requires??[]).every(req=>s.quests.done[req]));
      if(next) active.push({id:next,step:0,have:QUESTS[next].steps[0].objectives.map(()=>0)});
      tracked=next??active[0]?.id??null;
    }
    same('quests',active,actual.s.quests.active);
    same('tracked',tracked,actual.s.quests.tracked);
    same('completed',s.quests.done,actual.s.quests.done);
    same('talk closed',false,!!actual.talking);same('panel closed',false,!!actual.panel);
    console.log(name, checks.length?'FAIL '+JSON.stringify(checks):'PASS',spot.from);
    if(checks.length)process.exitCode=1;
  }
} finally { b.close(); }
