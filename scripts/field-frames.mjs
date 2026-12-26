// PH_PORT=<preview port> node scripts/field-frames.mjs <capture folder>
// Exercise real asset retries and the on-foot camera with rendering enabled.
import assert from 'node:assert/strict';
import path from 'node:path';
import { browserSession } from './browser-session.mjs';
import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const port=Number(process.env.PH_PORT), folder=process.argv[2];
if(!port || !folder)throw Error('Supply PH_PORT and a capture folder');
fs.mkdirSync(folder,{recursive:true});
const b=await browserSession(port,'field-frames-'+process.pid);
const get=b.evaluate;
const key=(type,code)=>b.call('Input.dispatchKeyEvent',{type,code,key:code.slice(-1).toLowerCase()});
const press=async code=>{await key('keyDown',code);await key('keyUp',code)};
const shot=async name=>fs.writeFileSync(path.join(folder,name+'.jpg'),Buffer.from((await b.call('Page.captureScreenshot',{format:'jpeg',quality:96})).data,'base64'));
const load=async query=>{
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new&'+query});
  await wait(800);
  await b.wait('!!window.__ph && !!document.querySelector("#ui[data-drawn]")');
  await wait(700);
};
try{
 await b.call('Page.enable'); await b.call('Runtime.enable');
 b.on('Runtime.exceptionThrown',p=>console.error((p.exceptionDetails.exception?.description??p.exceptionDetails.text).slice(0,180)));
 await b.call('Emulation.setDeviceMetricsOverride',{width:1440,height:900,mobile:false,deviceScaleFactor:1});
 const counts={};
 b.on('Fetch.requestPaused',e=>{
    const file=e.request.url.split('/').pop();
    counts[file]=(counts[file]??0)+1;
    if(counts[file]===1)b.call('Fetch.failRequest',{requestId:e.requestId,errorReason:'InternetDisconnected'});
    else b.call('Fetch.continueRequest',{requestId:e.requestId});
 });
 await b.call('Fetch.enable',{patterns:['*boughs.webp*','*pine_roots.glb*'].map(urlPattern=>({urlPattern}))});
 await load('ui=desktop');
 await b.call('Fetch.disable');
 console.log('First request interrupted per resource. Total attempts',counts);
 assert.equal(counts['pine_roots.glb'],2);
 assert.equal(counts['boughs.webp'],2);
 const h=await get('__ph.groundHeight(-58,116)');
 await press('KeyC'); await wait(280);
 await key('keyDown','KeyW');
 await b.wait('__ph.player.body.position.z<222.65',18000);
 await key('keyUp','KeyW');
 await press('KeyU');
 await b.wait('__ph.rig.fp>.997 && __ph.rig.observing',7000);
 console.log('Eye, facing and fov',await get('[__ph.player.body.position.z,__ph.rig.pitch,__ph.rig.yaw,__ph.gfx.camera.fov,__ph.crossing.family?.leaving]'));
 assert.equal(await get('__ph.crossing.family.beat'),'cross');
 assert.ok(await get('Math.abs(__ph.gfx.camera.fov-43)<.3'));
 await shot('eye-first');
 // Frame the two animals by turning the player slightly after entering field view.
 await get('(__ph.rig.pitch=-.104,__ph.rig.yaw=.236,true)');
 await b.wait('__ph.crossing.family?.leaving>=3.2',10000);
 await shot('field-eye');
 assert.equal(await get('__ph.crossing.family.beat'),'cross');
 console.log('Family time',await get('__ph.crossing.family.leaving'));
 await press('KeyU');
 await b.wait('!__ph.rig.observing && __ph.rig.fp<.002');
 console.log('Returned to third person');
 await load('ui=desktop&nohud&at=-51.74,122.522,.871&cam=-51.740,'+(h+2.05)+',122.522,.87,.24&abs&fov=55');
 await shot('lodge-entry');
}finally{b.close()}
