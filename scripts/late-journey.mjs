// PH_PORT=<dev> node scripts/late-journey.mjs story-saves.json log.json
import {readFileSync,writeFileSync} from 'node:fs';
import {browserSession} from './browser-session.mjs';
const [file,out,...subset]=process.argv.slice(2), port=process.env.PH_PORT;
const fixture=JSON.parse(readFileSync(file,'utf8'));
const slot=fixture['mq9_king:8']?.slot??fixture;
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const b=await browserSession(port,'astra-late'), results=[];
const keep=()=>writeFileSync(out,JSON.stringify(results,null,2));
const url='http://localhost:'+port+'/';
async function enter(){
  await b.call('Page.navigate',{url});
  await b.wait("!!document.querySelector('#title.ready [data-go=continue].show')");
  await b.evaluate("document.querySelector('[data-go=continue]').click()");
  await b.wait('!!window.__ph && !document.querySelector("#title")');
  await b.evaluate(read('./bot-clock.js'));
  await b.evaluate('window.__ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld()');
}
try{
  await b.call('Page.enable');
  const init=await b.call('Page.addScriptToEvaluateOnNewDocument',{source:"if(location.protocol==='http:')localStorage.setItem('ph.save.v2',"+JSON.stringify(JSON.stringify(slot))+")"});
  await enter();
  await b.call('Page.removeScriptToEvaluateOnNewDocument',{identifier:init.identifier});
  for(const id of subset.length?subset:['bs_king','bs_ashmantle','bs_tarnmother','bs_stormcrest']){
    await b.evaluate("window.__fromSave=true;window.__trialWeapon='thunderbore';window.__boss="+JSON.stringify(id));
    await b.evaluate(read('./bossplay.js'));
    await b.wait('__bot.log.length>0',300000);
    const log=await b.evaluate('__bot.log');
    results.push({id,log,metrics:await b.evaluate('__trialMetrics'),defeated:await b.evaluate('__ph.game.isDefeated('+JSON.stringify(id)+')')}); keep();console.log(log);
    if(!log.includes('THE_END'))throw Error('Fight unfinished '+id);
    if(id==='bs_king'){
      await b.evaluate('window.__walk=1;window.__slot="best";'+read('./bot.js'));
      await b.wait("!!document.querySelector('.ph-end.on')",180000);
      await b.evaluate("document.querySelector('.ph-end button').click()");
      await b.wait("!document.querySelector('.ph-end')");
      const state=await b.evaluate("JSON.parse(localStorage.getItem('ph.save.v2'))");
      results.push({ending:state.beaten,reward:state.player.inv.find(([id])=>id==='ch_heart_ring')?.[1],coins:state.player.coins});keep();
      writeFileSync(out+'.ending-save.json',JSON.stringify(state));
      await enter();
      const continued=await b.evaluate("__ph.game.quests.isDone('mq9_king') && __ph.game.isDefeated('bs_king')");
      if(!continued || !state.beaten?.includes('bs_king') || !state.player.inv.some(([id,n])=>id==='ch_heart_ring'&&n>0))throw Error('Ending failed to persist');
      results.push({continued});keep();
    }
  }
}finally{b.close();}
