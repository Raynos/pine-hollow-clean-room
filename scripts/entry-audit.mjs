// PH_PORT=... node scripts/entry-audit.mjs story-saves.json result.json [windows|new]
import {readFileSync, writeFileSync} from 'node:fs';
import {browserSession} from './browser-session.mjs';

const [saveFile,output,mode]=process.argv.slice(2);
const port=process.env.PH_PORT;
const snapshots=Object.values(JSON.parse(readFileSync(saveFile,'utf8')));
const audit=readFileSync(new URL('./frame-audit.js',import.meta.url),'utf8')
  .replace("fn.name==='frame'?t=>frame(fn,t):fn","t=>window.__ph?frame(fn,t):fn(t)");
const rows=[];
for(const tier of mode==='windows' || mode==='new'?['desktop']:['desktop','phone']){
  const b=await browserSession(port,'entry-'+tier+'-'+(mode??'load'));
  try{
    await b.call('Page.enable'); await b.call('Network.enable');
    const phone=tier==='phone';
    await b.call('Emulation.setDeviceMetricsOverride',{width:phone?390:1280,height:phone?844:720,
      deviceScaleFactor:1,mobile:phone,screenWidth:phone?390:1280,screenHeight:phone?844:720});
    await b.call('Emulation.setTouchEmulationEnabled',{enabled:phone});
    if(mode==='windows'||mode==='interiors') await b.call('Page.addScriptToEvaluateOnNewDocument',{source:audit});
    for(const realm of mode==='windows' || mode==='new'?['new']:mode==='interiors'?['mines','heartwood']:['new','forest','mines','canopy','heartwood']){
      const safe={mines:'market',canopy:'plaza',heartwood:'crown'};
      const slot=realm==='new'?null:snapshots.find(f=>f.realm===realm && f.slot.at &&
        (!safe[realm] || f.slot.player.safeLoc===safe[realm]))?.slot;
      if(realm!=='new'&&!slot)throw Error('Missing '+realm+' save');
      const source=`if (location.protocol==='http:') {
        const slot=${JSON.stringify(slot)}; if(slot)localStorage.setItem('ph.save.v1',JSON.stringify(slot));
        else localStorage.removeItem('ph.save.v1');
        // An unloading tab can flush the previous journey after the fixture is
        // installed. Pin this navigation's slot until the title takes input.
        const nativeGet=Storage.prototype.getItem, fixture=slot ? JSON.stringify(slot) : null;
        Storage.prototype.getItem=function(key){
          if(this===localStorage && key==='ph.save.v1')return fixture;
          return nativeGet.call(this,key);
        };
        const observer=new MutationObserver(()=>{
          const button=document.querySelector('#title.ready [data-go="${slot?'continue':'new'}"].show');
          if(!button||window.entryClick)return;
          Storage.prototype.getItem=nativeGet;
          if(window.__audit)window.__audit.reveal={realm:'${realm}',start:null};
          window.entryClick=performance.now();button.click();observer.disconnect();
          requestAnimationFrame(()=>requestAnimationFrame(()=>window.entryTime=performance.now()));
        });observer.observe(document,{subtree:true,attributes:true,childList:true});
      }`;
      const {identifier}=await b.call('Page.addScriptToEvaluateOnNewDocument',{source});
      for(const cache of mode==='windows'?['cold']:['cold','warm']){
        if(cache==='cold')await b.call('Network.clearBrowserCache');
        await b.call('Page.navigate',{url:'about:blank'});await b.wait("location.href==='about:blank'");
        await b.call('Page.navigate',{url:'http://localhost:'+port+'/'});
        await b.wait('!!window.entryTime && !!window.__ph',180000);
        const row=await b.evaluate('({ms:entryTime,click:entryClick,realm:__ph.director.area.realm,phone:__ph.gfx.quality.phone,stages:window.__load})');
        if(row.phone!==phone)throw Error('Wrong device tier');
        if(realm!=='new' && row.realm!==realm)throw Error('Continue entered '+row.realm+' for '+realm);
        Object.assign(row,{tier,cache,entry:realm});
        if(mode==='interiors'){
          await b.wait('__audit.reveal.start!==null');
          const start=await b.evaluate('__audit.reveal.start');
          row.maxPropSlice=await b.evaluate("window.__mines?.maxPropSlice??null");
          row.bakeMisses=await b.evaluate("window.__mines?.bakeMisses??[]");
          row.meshWorkers=await b.evaluate("performance.getEntriesByType('resource').filter(e=>e.name.includes('cavemesh.worker')).length");
          await b.wait('performance.now()>'+String(start+10000));
          row.afterFade=await b.evaluate(`({frames:__audit.frames.filter(f=>f.start>=${start}&&f.start<${start+10000}),intervals:__audit.intervals.filter(f=>f.start>=${start}&&f.start<${start+10000})})`);
        }
        if(mode==='windows'){
          row.windows=[];
          for(const name of ['forest','mines','forest','canopy','heartwood','forest']){
            const position=snapshots.find(f=>f.realm===name && f.slot.at).slot.at;
            const first=row.windows.length===0;
            const t=await b.evaluate(first?'entryClick':`(()=>{const p=${JSON.stringify(position)};__ph.player.teleport(p.x,p.y+0.1,p.z);__ph.rig.snap(__ph.player.body.position);return performance.now();})()`);
            const duration=first?30000:10000;
            await b.wait('performance.now()>'+String(t+duration));
            const data=await b.evaluate(`({realm:__ph.director.area.realm,frames:__audit.frames.filter(f=>f.start>=${t}&&f.start<${t+duration}),resizes:__audit.resizes.filter(f=>f.start>=${t}&&f.start<${t+duration}),intervals:__audit.intervals.filter(f=>f.start>=${t}&&f.start<${t+duration})})`);
            row.windows.push({...data,expected:name,duration});
            console.log(tier,name,data.realm,'over50',data.frames.filter(f=>f.ms>50).length);
          }
        }
        rows.push(row);writeFileSync(output,JSON.stringify(rows));
        console.log(tier,realm,cache,Math.round(row.ms),row.realm);
      }
      await b.call('Page.removeScriptToEvaluateOnNewDocument',{identifier});
    }
  }finally{b.close();}
}
