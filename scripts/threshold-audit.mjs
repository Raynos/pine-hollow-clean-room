// PH_PORT=... node scripts/threshold-audit.mjs story-saves.json result.json
import {readFileSync, writeFileSync} from 'node:fs';
import {browserSession} from './browser-session.mjs';

const [file,output,mode]=process.argv.slice(2);
const slots=JSON.parse(readFileSync(file,'utf8'));
const slot=mode==='mine-exit' ? Object.values(slots).find(s=>s.realm==='mines'&&s.slot.player.safeLoc==='market'&&s.slot.at).slot : slots['mq8_seed:1'].slot;
const port = process.env.PH_PORT, b = await browserSession(port,'threshold-census');
const audit = readFileSync(new URL('./frame-audit.js',import.meta.url),'utf8')
  .replace("fn.name==='frame'?t=>frame(fn,t):fn","t=>window.__ph?frame(fn,t):fn(t)");
const rows = [];
try {
  await b.call('Page.enable');
  await b.call('Page.addScriptToEvaluateOnNewDocument',{source:audit});
  await b.call('Page.addScriptToEvaluateOnNewDocument',{source:
    `if(location.protocol==='http:')localStorage.setItem('ph.save.v1',${JSON.stringify(JSON.stringify(slot))})`});
  await b.call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/'});
  await b.wait("!!document.querySelector('#title.ready [data-go=continue].show')");
  await b.evaluate("document.querySelector('[data-go=continue]').click()");
  await b.wait("__ph.gfx.fx.fade<0.01");
  for(const [id, realm] of mode==='mine-exit' ? [['maw_inside','forest'],['maw_outside','mines']] : [['maw_outside','mines'],['maw_inside','forest'],['whisper_lift','canopy'],
    ['crowngate_outside','heartwood'],['crown_inside','canopy']]){
    const lift=id==='whisper_lift';
    await b.evaluate(`(()=>{const p=__ph;const a=${lift?"p.director.interactables.find(i=>i.kind==='ride'&&i.ref==='whisper_lift').pos":"p.doors.find(d=>d.id==="+JSON.stringify(id)+")"};p.player.teleport(a.x,a.y+0.08,a.z);p.rig.snap(p.player.body.position)})()`);
    const label = lift ? "p.director.focus?.ref==='whisper_lift'" :
      `p.hud.prompt===p.doors.find(d=>d.id===${JSON.stringify(id)}).label`;
    await b.wait(`(()=>{const p=__ph;return ${label}})()`,15000);
    await b.evaluate(`__audit.reveal={realm:'${realm}',start:null};__ph.hud.onUse()`);
    await b.wait('__audit.reveal.start!==null',45000);
    const terrainVisible = await b.evaluate('__ph.world.terrain.group.visible');
    if(mode==='mine-exit'&&realm==='forest'){
      const valid=await b.evaluate("(()=>{const p=__ph,f=p.player.body.position;return p.world.readyAt('forest',f.y)&&p.world.scatter.group.children.length>0&&p.world.floorY(f.x,f.y+0.3,f.z)!==null})()");
      if(!valid)throw Error('Missing outdoor scenery or footing after mine exit');
    }
    const expectedSurface = realm === 'forest' || realm === 'canopy';
    if (terrainVisible !== expectedSurface) throw Error('Wrong terrain visibility at '+id);
    const t = await b.evaluate('__audit.reveal.start');
    await b.wait('performance.now()>'+String(t+10000));
    const data = await b.evaluate(`({frames:__audit.frames.filter(f=>f.start>=${t}&&f.start<${t+10000}),resizes:__audit.resizes.filter(f=>f.start>=${t}&&f.start<${t+10000}),intervals:__audit.intervals.filter(f=>f.start>=${t}&&f.start<${t+10000})})`);
    rows.push({id,realm,terrainVisible,...data});writeFileSync(output,JSON.stringify(rows));
    console.log(id,realm,data.frames.filter(f=>f.ms>50).length,data.intervals.filter(f=>f.ms>50).length);
    if(lift)await b.wait('!__ph.director.ride',30000);
  }
} finally { b.close(); }
