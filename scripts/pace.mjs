// PH_PORT=... node scripts/pace.mjs /tmp/pace.json
// Measure awarded XP on one continuous new-game journey at controller speed.
import {readFileSync, writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {browserSession} from './browser-session.mjs';

const [out, resume] = process.argv.slice(2), port = process.env.PH_PORT;
if (!out || !port) throw Error('Supply PH_PORT and a JSON output path');
const b = await browserSession(port,process.env.PH_SESSION??'pace-story');
const script = name => readFileSync(new URL(name,import.meta.url),'utf8');
try {
  await b.call('Page.enable');
  const previous = resume ? JSON.parse(readFileSync(resume,'utf8')) : null;
  if (previous) {
    const saved = readFileSync(resume+'.save.json','utf8');
    await b.call('Page.addScriptToEvaluateOnNewDocument',{source:
      "if(location.protocol==='http:')localStorage.setItem('ph.save.v1',"+JSON.stringify(saved)+")"});
  }
  await b.call('Page.navigate',{url:'http://localhost:'+port+(previous?'/?go':'/?new')});
  await b.wait('!!window.__ph');
  await b.evaluate(script('./bot-clock.js'));
  await b.evaluate('window.__walk=1; window.__slot="best"; __ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld()');
  await b.evaluate(script('./pace-log.js'));
  await b.evaluate(script('./bot.js'));
  if (previous) {
    const {levels,starts,done,sources,xp,detours}=previous;
    await b.evaluate('Object.assign(__journey,'+JSON.stringify({levels,starts,done,sources,xp,detours})+')');
    await b.evaluate('__bot.walk.metres='+previous.metres);
    await b.evaluate('__bot.walk.ridden='+previous.ridden);
  }
  await b.evaluate(script('./pace-play.js'));
  for (;;) {
    await delay(4000);
    const state = await b.evaluate(`(()=>{
      const w=__bot.walk;
      return {...__journey,time:__ph.game.playTime,last:__bot.log.at(-1),
        log:__bot.log,metres:w.metres,ridden:w.ridden,deaths:__bot.deaths()+${previous?.deaths??0},
        pos:__ph.player.body.position.toArray(),step:__ph.game.quests.tracked};
    })()`);
    writeFileSync(out,JSON.stringify(state,null,2));
    writeFileSync(out+'.save.json',JSON.stringify(await b.evaluate('__ph.game.snapshot()')));
    console.log(Math.round(state.time),state.last,Math.round(state.metres),Math.round(state.ridden));
    if (state.last==='THE_END') break;
    if (state.last?.startsWith('STUCK') || state.time>18000)
      throw Error('Unfinished journey: '+state.last);
  }
} finally { b.close(); }
