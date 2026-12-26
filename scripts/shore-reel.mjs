// PH_PORT=<vite port> node scripts/shore-reel.mjs <output directory> [width] [fps]
// Save full-size game frames from the two matched shots. Play the actual frame
// loop at a fixed step, including terrain, lamps, wind and water. No HUD.
// Render the shared foley cues separately to 48 kHz stereo signed 16-bit LE.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const [dir,width='1920',rate='30'] = process.argv.slice(2);
const port=Number(process.env.PH_PORT), fps=Number(rate);
if(!dir || !(port>0) || !(fps>=20 && fps<=120)) throw Error('Supply PH_PORT, an output directory and a frame rate of 20–120.');
const dest=resolve(dir);
mkdirSync(dest,{recursive:true});
const call=(...args)=>execFileSync('agent-browser',args,{encoding:'utf8',timeout:120000,maxBuffer:32*1024*1024,
  env:{...process.env,AGENT_BROWSER_SESSION:'shore-'+process.pid}}).trim();
const run=s=>call('eval',s);
try {
  if(!process.env.PH_SOUND_ONLY) {
    call('open','http://localhost:'+port+'/?new&ui=desktop&at=-85,129,1.5');
    call('set','viewport',width,String(Math.round(+width*9/32)*2),'1');
    call('wait','--fn','!!window.__ph && document.querySelector("#ui")?.hasAttribute("data-drawn")');
    run(`(() => {
      const p=__ph, g=p.gfx, old=requestAnimationFrame.bind(window);
      g.resolution.sample=()=>1;
      g.resScale=1; g.resize();
      const capture=window.reel={};
      window.requestAnimationFrame=cb=>{
        if(cb.name!=='frame')return old(cb);
        capture.step=cb;
        return 0;
      };
      const draw=g.render.bind(g);
      g.render=dt=>{
        draw(dt);
        if(capture.record) capture.images.push(g.renderer.domElement.toDataURL("image/jpeg",0.964).split(",")[1]);
      };
      p.cut.start("tracks");
    })()`);
    call('wait','--fn','!!window.reel.step');
    run(`reel.now=performance.now(); reel.images=[]; reel.tick=()=>reel.step(reel.now+=1000/${fps}); true`);
    for(const visit of ['tracks','home']){
      run(`(() => {
        const c=__ph.cut;
        // 5.8s need not be a whole number of frames. End the previous
        // visit through the game so the lamp and root follow the new one.
        if(c.visit !== '${visit}') {
          if(c.visit) c.finish();
          c.start('${visit}');
        }
        if(c.visit !== '${visit}') throw Error('Stillwater did not start');
        reel.record=false;
        for(let j=0;j<16;j++){c.time=0;reel.tick();}
        c.time=0; reel.record=true;
      })()`);
      const count=Math.floor(5.8*fps);
      for(let i=0;i<count;i+=5){
        const n=Math.min(5,count-i);
        const group=JSON.parse(run(`(()=>{reel.images=[];for(let k=0;k<${n};k++)reel.tick();return reel.images})()`));
        if(group.length!==n) throw Error('Missing game frame '+i);
        group.forEach((b,k)=>writeFileSync(resolve(dest,visit+'-'+String(i+k).padStart(4,'0')+'.jpg'),Buffer.from(b,'base64')));
        if(i%30===0) console.log(visit,i,count);
      }
    }
    const errors=call('errors'); if(errors) throw Error(errors.slice(0,500));
  }
  call('open','http://localhost:'+port+'/src/audio/measure.html');
  const sound=JSON.parse(run(`(async()=>{
    const {render,analyse}=await import('/src/audio/measure.ts');
    const {shoreCues,RUN_TIME}=await import('/src/game/stillwater.ts');
    const job={name:'Stillwater',group:'shore',dur:RUN_TIME*2,setup(e,at){
      e.setVolumes({music:0});
      e.setEnvironment('forest');
      e.setAmbienceParams({wind:0.32,water:0.23,danger:0});
      e.loop('campfire','shore-fire',{volume:0.46});
      for(const [start,visit] of [[0,'tracks'],[RUN_TIME,'home']]){
        for(const cue of shoreCues[visit]) at(start+cue.at,()=>e.play(cue.id,{volume:cue.volume,pitch:cue.pitch}));
      }
    }};
    const ch=await render(job);
    const data=new Int16Array(ch[0].length*2);
    for(let i=0;i<data.length;i++) data[i]=Math.round(Math.min(1,Math.max(-1,ch[i%2][i>>1]))*32767);
    const b=new Uint8Array(data.buffer);
    let s='';
    for(let i=0;i<b.length;i+=16384) s+=String.fromCharCode(...b.subarray(i,i+16384));
    return {samples:btoa(s),stats:analyse(job,ch)};
  })()`));
  console.log(sound.stats);
  if(sound.stats.nan || sound.stats.clip || sound.stats.peak < -70) throw Error('Bad foley levels');
  writeFileSync(resolve(dest,'shore.s16le'),Buffer.from(sound.samples,'base64'));
} finally { call('close'); }
