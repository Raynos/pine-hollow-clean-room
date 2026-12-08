// PH_PORT=5937 node scripts/blind-hour.mjs observations.json [minute-60.save.json]
import {readFileSync,writeFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {browserSession} from './browser-session.mjs';

const [output,resume]=process.argv.slice(2),port=process.env.PH_PORT;
if(!output||!port)throw Error('Provide PH_PORT and an output file');
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const b=await browserSession(port,process.env.PH_SESSION??'blind-hour');
try{
  await b.call('Page.enable');
  await b.call('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
  if(resume){
    const save=readFileSync(resume,'utf8');
    await b.call('Page.addScriptToEvaluateOnNewDocument',{source:
      "if(location.protocol==='http:')localStorage.setItem('ph.save.v2',"+JSON.stringify(save)+")"});
  }
  await b.call('Page.navigate',{url:'http://localhost:'+port+(resume?'/?go':'/')});
  if(!resume){
    await b.wait("!!document.querySelector('#title.ready [data-go=new].show')");
    await b.evaluate("document.querySelector('#title [data-go=new]').click()");
  }
  await b.wait("!!window.__ph && !document.querySelector('#title.ready')");
  await b.evaluate(read('./bot-clock.js'));
  await b.evaluate('__ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld()');
  await b.evaluate(read('./blind-play.js'));
  for(;;){
    await delay(5000);
    const observed=await b.evaluate('__blind');
    writeFileSync(output,JSON.stringify(observed,null,2));
    if(observed.complete){
      writeFileSync(output+'.save.json',JSON.stringify(await b.evaluate('hourSave')));
      break;
    }
  }
} finally{b.close()}
