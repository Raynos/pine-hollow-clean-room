// PH_PORT=... node scripts/play-audit.mjs <output-dir> [story | side-quest IDs]
// Keep raw network diagnostics, frame measurements and real story checkpoints.
import { browserSession } from './browser-session.mjs';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { load, unload } from '../tests/load.mjs';

async function main() {
  const [out,...selection]=process.argv.slice(2), port=process.env.PH_PORT;
  if (!out || !port) throw Error('Supply PH_PORT and an output directory');
  mkdirSync(out,{recursive:true});
  const {QUESTS,MAIN_QUEST_ORDER}=await load('/src/game/data/index.ts');
  await unload();
  const sides=Object.values(QUESTS).filter(q=>q.kind==='side');
  const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
  for (const name of selection.length ? selection : ['story',...sides.map(q=>q.id)]) {
    const b=await browserSession(port,(process.env.PH_RUN ?? 'audit')+'-'+name);
    const messages=new Map(), requests=new Map(), gc=[];
    let navigationStart=0;
    const note=(kind,msg,stack) => {
      const key=kind+' '+msg;
      if (messages.has(key)) messages.get(key).count++;
      else messages.set(key,{kind,msg,count:1,stack});
    };
    const trace=s=>s?.callFrames?.slice(0,8).map(f=>[f.functionName,f.url,f.lineNumber+1]);
    b.on('Runtime.consoleAPICalled',m=>{
      if (['warning','error','assert'].includes(m.type)) note(m.type,m.args.map(a=>a.value??a.description).join(' '),trace(m.stackTrace));
    });
    b.on('Runtime.exceptionThrown',m=>note('exception',m.exceptionDetails.exception?.description??m.exceptionDetails.text,trace(m.exceptionDetails.stackTrace)));
    b.on('Log.entryAdded',({entry:e})=>{if (['warning','error'].includes(e.level)) note(e.source,e.text,trace(e.stackTrace)??e.url);});
    b.on('Network.requestWillBeSent',m=>requests.set(m.requestId,{url:m.request.url,stack:trace(m.initiator.stack)}));
    b.on('Network.loadingFailed',m=>note('failed request',JSON.stringify([requests.get(m.requestId)?.url,m.errorText]),requests.get(m.requestId)?.stack));
    b.on('Network.responseReceived',m=>{if(m.response.status>=400)note('http',m.response.status+' '+m.response.url,requests.get(m.requestId)?.stack);});
    const save=(tag,v)=>{
      const path=resolve(out,name+'-'+tag+'.json');
      writeFileSync(path+'.tmp',JSON.stringify(v));
      renameSync(path+'.tmp',path);
    };
    try {
      await Promise.all(['Page','Network','Runtime','Log'].map(d=>b.call(d+'.enable')));
      b.on('Tracing.dataCollected',({value})=>{
        for(const e of value) if(e.ph==='X' && /^(MinorGC|MajorGC|V8.GCScavenger|V8.GCCompactor)$/.test(e.name))
          gc.push({start:e.ts/1000-navigationStart,ms:e.dur/1000,name:e.name,tid:e.tid});
      });
      await b.call('Performance.enable');
      await b.call('Tracing.start',{categories:'v8',transferMode:'ReportEvents'});
      await b.call('Page.addScriptToEvaluateOnNewDocument',{source:read('./frame-audit.js')});
      const def=QUESTS[name], prior=new Set();
      if (def) {
        for (const id of MAIN_QUEST_ORDER) if (QUESTS[id].level<def.level) prior.add(id);
        const include=id=>{for(const req of QUESTS[id].requires??[])include(req); prior.add(id);};
        for(const id of def.requires??[])include(id);
        for(const q of sides.slice(0,sides.indexOf(def))) if(q.giver===def.giver)include(q.id);
      }
      let entry='new';
      if(!def && process.env.PH_SLOT && process.env.PH_STEP){
        const saved=JSON.parse(readFileSync(process.env.PH_SLOT,'utf8'))[process.env.PH_STEP]?.slot;
        if(!saved)throw Error('Missing checkpoint '+process.env.PH_STEP);
        await b.call('Page.addScriptToEvaluateOnNewDocument',{source:
          "localStorage.setItem('ph.save.v1',"+JSON.stringify(JSON.stringify(saved))+")"});
        entry='go';
      }
      await b.call('Page.navigate',{url:'http://localhost:'+port+'/?'+entry+'&ui=desktop'+(def?'&lvl='+def.level+'&skip='+[...prior].join(','):'')});
      await b.wait('!!window.__ph');
      navigationStart=(await b.call('Performance.getMetrics')).metrics.find(m=>m.name==='NavigationStart').value*1000;
      await b.evaluate('window.__audit.start()');
      await b.evaluate(read('./bot-clock.js'));
      if (def) await b.evaluate(`(() => { const p=__ph, it=p.director.interactables.find(i=>i.id==='npc:'+ ${JSON.stringify(def.giver)});
        p.player.teleport(it.pos.x,it.pos.y+0.2,it.pos.z+1.5);window.__side=${JSON.stringify(name)};})()`);
      await b.evaluate('window.__slot="best";window.__walk=1;'+read('./bot.js'));
      for (;;) {
        await delay(4000);
        const state=await b.evaluate('({t:Math.round(__bot.clock()),last:__bot.log.at(-1),walk:__bot.walk.metres})');
        console.log(name,state.t,state.last,Math.round(state.walk));
        if (!def) save('saves',await b.evaluate('__audit.saves'));
        save('messages',[...messages.values()]);
        if (/THE_END|STUCK|^idle /.test(state.last) || state.t>9000) break;
      }
      const log=await b.evaluate('__bot.log');
      save('bot',log);
      if(log.at(-1)!=='THE_END')process.exitCode=1;
    } finally {
      save('messages',[...messages.values()]);
      try {
        const tracing=new Promise(done=>b.on('Tracing.tracingComplete',done));
        await b.call('Tracing.end');await tracing;
        save('gc',gc);
        for (const tag of ['frames','intervals','saves','counts']) save(tag,await b.evaluate('__audit.'+tag)); }
      finally { b.close(); }
    }
  }
}
if (process.argv[1] && new URL(import.meta.url).pathname===resolve(process.argv[1]))
  main().catch(e=>{console.error(e);process.exitCode=1;});
