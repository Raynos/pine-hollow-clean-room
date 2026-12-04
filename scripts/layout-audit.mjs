import fs from 'node:fs';
import {browserSession} from './browser-session.mjs';
const port=process.env.PH_PORT, output=process.argv[2];
const layouts=[['portrait',402,874],['landscape',874,402],['desktop',1400,900]];
const rows=await Promise.all(layouts.map(async ([name,width,height])=>{
  const b=await browserSession(port,'astra-layout-'+name);
  try{
    await b.call('Page.enable');
    const touch=name!=='desktop';
    await b.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:touch});
    await b.call('Emulation.setTouchEmulationEnabled',{enabled:touch});
    await b.call('Page.addScriptToEvaluateOnNewDocument',{source:`
      window.earlyChrome=false;
      new MutationObserver(()=>{const ui=document.querySelector('#ui');
        if(ui?.children.length && !window.__ph && getComputedStyle(ui).visibility!=='hidden' && getComputedStyle(ui).display!=='none')earlyChrome=true;
      }).observe(document,{subtree:true,childList:true});`});
    await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new'});
    await b.wait('!!window.__ph && document.querySelector(".ph-quest h4")');
    await b.evaluate("window.__hcR=2;window.__ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld();");
    if(touch)await b.call('Input.dispatchKeyEvent',{type:'keyDown',code:'ShiftLeft',key:'Shift'});
    const row=JSON.parse(await b.evaluate(fs.readFileSync(new URL('./layout-audit.js',import.meta.url),'utf8')));
    row.earlyChrome=await b.evaluate('window.earlyChrome');console.log(row.layout,row.overlaps,row.earlyChrome);return row;
  }finally{b.close();}
}));
fs.writeFileSync(output,JSON.stringify(rows,null,2));console.log(rows.map(r=>[r.layout,r.steps,r.overlaps,r.earlyChrome]));
if (rows.some(r => r.earlyChrome || r.steps !== 24 || Object.keys(r.overlaps).length)) process.exitCode=1;
