// Run with AGENT_BROWSER_HEADED=1 and PH_PORT=<production preview>.
import {browserSession} from './browser-session.mjs';
import {writeFileSync} from 'node:fs';
const port=process.env.PH_PORT,b=await browserSession(port,'astra-headed-res'),rows=[];
try{
  await b.call('Page.navigate',{url:'chrome://version/'});
  await b.wait("!!document.querySelector('#command_line')?.textContent");
  if(await b.evaluate("document.querySelector('#command_line').textContent.includes('--headless')"))throw Error('Headed Chrome required');
  for(const tier of ['desktop','phone']){
    const phone=tier==='phone';
    await b.call('Emulation.setDeviceMetricsOverride',{width:phone?402:1536,height:phone?874:1024,deviceScaleFactor:phone?2:1,mobile:phone});
    for(const [scene,q] of [['first','lvl=1'],['lodge','lvl=2&at=-40,128,.6'],['fight','lvl=5&at=-119.9,-66.4,-2.08']]){
      await b.call('Page.navigate',{url:'http://localhost:'+port+'/?all&'+q+'&tier='+tier});
      await b.call('Page.bringToFront');await b.wait('!!window.__ph');
      const row=await b.evaluate(`new Promise(resolve=>{
        const p=__ph,g=p.gfx,samples=[],start=performance.now();let prev=start;
        function tick(t){p.game.player.hp=p.game.player.maxHp;
          if(t-start>5000)samples.push({scale:g.resScale,dt:t-prev});prev=t;
          if(t-start<11000){requestAnimationFrame(tick);return;}
          const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
          resolve({scale:g.resScale,medianScale:median(samples.map(x=>x.scale)),medianMs:median(samples.map(x=>x.dt)),min:Math.min(...samples.map(x=>x.scale)),frames:samples.length});
        }requestAnimationFrame(tick);
      })`);
      rows.push({tier,scene,...row});writeFileSync(process.argv[2],JSON.stringify(rows));console.log(tier,scene,row.scale,row.medianMs);
    }
  }
}finally{b.close();}
