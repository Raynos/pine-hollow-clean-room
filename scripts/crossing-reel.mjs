// PH_PORT=<development port> node scripts/crossing-reel.mjs <new folder> [3840] [restored|quiet|rush]
// A low, moving camera on the actual track. The family rig and foley share
// the game's clock and inputs. This never changes a persistent character.
import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { browserSession } from './browser-session.mjs';

const [dir,widthArg='1920',take='restored']=process.argv.slice(2);
const port=Number(process.env.PH_PORT),width=Number(widthArg),height=Math.round(width*9/32)*2;
if(!dir || !port || !(width>=480 && width<=4096) || !['restored','quiet','rush'].includes(take))
  throw Error('Specify PH_PORT, a folder, width and take.');
const rate=30, count=take==='rush'?108:240;
const out=f=>path.join(dir,f);
fs.mkdirSync(dir,{recursive:true});
const b=await browserSession(port,'pine-crossing-'+process.pid);
const errors=[];
try{
  await b.call('Runtime.enable');
  await b.call('Log.enable');
  b.on('Runtime.exceptionThrown',p=>errors.push(p.exceptionDetails.exception?.description??p.exceptionDetails.text));
  b.on('Log.entryAdded',({entry:e})=>{if(e.level==='error')errors.push(e.text.slice(-400));});
  await b.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new&nohud&tier=desktop&at=0,222,0'});
  await b.wait('window.__ph?.crossing && !!document.querySelector("#ui[data-drawn]")',55000);
  await b.evaluate('window.requestAnimationFrame=()=>0;true');
  await wait(200);
  await b.evaluate(`(async()=>{
    const {shared}=await import('/src/core/gfx.ts');
    const {audio}=await import('/src/audio/audio.ts');
    const p=__ph,g=p.gfx,c=g.camera,f=p.crossing;
    const input={feet:{x:0,y:p.groundHeight(0,222),z:222},speed:0,crouched:true,sinceShot:20,
      forest:true,restored:${take==='restored'},paused:false,camera:c};
    p.avatar.setHidden(true);g.viewVisible=false;
    g.resolution.sample=()=>1;g.resScale=1;g.resize();
    f.family=undefined;
    const step=1/${rate};
    let time=0;
    const sounds=window.steps=[];
    audio.play=(id,opts)=>{
      if(!id.startsWith('hoof_') && id!=='horse_breath')return;
      const forward=c.getWorldDirection(new p.THREE.Vector3());
      const up=c.up.clone().applyQuaternion(c.quaternion);
      sounds.push({time,id,opts:structuredClone(opts),listener:[{...c.position},{...forward},{...up}]});
    };
    const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
    window.takeFrame=i=>{
      time=i*step;
      const t=Math.max(0,time), approach=ease((t+.35)/5.1), turn=ease((t-4.2)/3.4);
      const quiet=!input.restored;
      const pan=quiet?ease(t/5.8):turn;
      const side=input.restored?1.94:0;
      c.position.set(.67+side-.32*approach-.31*turn,17.48+.21*approach-.08*turn,222.65-.84*approach);
      c.lookAt((quiet ? .87 : .36)-(quiet ? 1.6 : 1.65)*pan,16.94+.055*approach,216);
      c.fov=(quiet?39:35)-2.65*approach+turn*1.8;
      c.updateProjectionMatrix();c.updateMatrixWorld();
      shared.uTime.value=1.4+t;
      if(${take==='rush'} && t>.45)input.speed=7;
      f.update(i<0?0:step,input);
      p.runoff.update(c.position,g.height*g.pixelRatio,p.wx.dripping);
      p.world.update(c,step);p.world.lamps.update(step,c.position,p.fx);p.fx.update(step,g.fog.far);
      if(i<0||i%${process.env.PH_QUICK?'12':'1'}===0){
        g.render(step);
        if(i>=0)return g.renderer.domElement.toDataURL('image/jpeg',.966).split(',')[1];
      }
    };
    for(let i=-4;i<0;i++)takeFrame(i);
    return true;
  })()`);
  for(let i=0;i<count;i+=4){
    const images=await b.evaluate('Array.from({length:4},(_,k)=>takeFrame('+i+'+k))');
    images.forEach((data,k)=>{if(data)fs.writeFileSync(out(String(i+k).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'));});
    if(i%60===0)console.log(take,i);
    if(errors.length)throw Error(errors[0]);
  }
  const cues=await b.evaluate('steps');
  if(!cues.length)throw Error('Missing hoof contacts');
  fs.writeFileSync(out('contacts.json'),JSON.stringify(cues));
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/src/audio/measure.html'});
  await b.wait('!window.__ph && document.readyState==="complete"');
  const result=await b.evaluate(`(async()=>{
    const {render,analyse}=await import('/src/audio/measure.ts');
    const job={name:'South Track',group:'crossing',dur:${count/rate},setup(e,at){
      e.setVolumes({music:0,ambience:.74});e.setEnvironment('forest');
      e.setAmbienceParams({wind:.24,water:0,danger:0});
      const contacts=${JSON.stringify(cues)};
      e.setListener(...contacts[0].listener);
      for(const cue of contacts)at(cue.time,()=>{
        e.setListener(...cue.listener);
        e.play(cue.id,cue.opts);
      });
    }};
    const ch=await render(job),pcm=new Int16Array(ch[0].length*2);
    for(let i=0;i<pcm.length;i++)pcm[i]=Math.round(Math.min(1,Math.max(-1,ch[i%2][i>>1]))*32767);
    const bytes=new Uint8Array(pcm.buffer);let data='';
    for(let i=0;i<bytes.length;i+=16384)data+=String.fromCharCode(...bytes.subarray(i,i+16384));
    return {audio:btoa(data),stats:analyse(job,ch)};
  })()`);
  if(result.stats.nan || result.stats.clip || result.stats.peak < -70)throw Error('Invalid mix');
  console.log(cues.length,'contacts',result.stats.peak,'dB peak');
  fs.writeFileSync(out('track.s16le'),Buffer.from(result.audio,'base64'));
}finally{b.close();}
