// Hub census (lane R4-C): for each settlement, two game minutes of the real frame loop (the bot
// clock, scripts/bot-clock.js) with the player standing at the arrival point, the camera behind her
// looking at the settlement's centre. Per hub, over the window:
//   near     people within 40 m of the centre: distinct, and the fewest and mean per sample
//   moved    distinct people whose position strayed more than 2 m from where they first stood
//   changed  distinct people whose activity changed (walk, or the activity or pose they stand in)
//   looping  mean and fewest people per sample who are out on a task loop (life.loopOf)
//   moving   mean people per sample walking right now
//   seen     distinct people in the camera's view (frustum and a clear line) from the arrival point
// People: every NPC of the realm (named and townsfolk) and every hunter's body that shows.
// Usage: PH_PORT=<port> node scripts/hub-census.mjs <out.json> [seconds] [hub,hub,...]
import { writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { browserSession } from './browser-session.mjs';
const port = process.env.PH_PORT, out = process.argv[2], secs = Number(process.argv[3] ?? 120);
const ALL = [['lodge', 'forest'], ['market', 'mines'], ['plaza', 'canopy'], ['mill', 'forest'], ['sawmill', 'forest'], ['cabin', 'forest'], ['camp1', 'forest'], ['old_bridge', 'forest'], ['liftbase', 'forest'], ['forge', 'mines'], ['cartstation', 'mines'], ['deeplift', 'mines'], ['archive', 'canopy'], ['wardpost', 'canopy']];
// the three hubs' centres and arrival points (as src/game/life/hubs.ts HUBS); the rest: the rule below
const FIX = { lodge: { c: [-50.9, 125.0], a: [-43.1, 134.8] }, market: { c: [59, -20], a: [84, -12] }, plaza: { c: [0, 18], a: [-2, 30] } };
const pick = process.argv[4] ? process.argv[4].split(',') : null;
const HUBS = ALL.filter(([h]) => !pick || pick.includes(h));
const b = await browserSession(port, 'r4c-hub-census');
const rows = [];
try {
  await b.call('Page.navigate', { url: 'http://localhost:' + port + '/?new&nohud' });
  await b.wait('!!window.__ph && !!window.__ph.life', 120000);
  await b.evaluate(readFileSync(new URL('./bot-clock.js', import.meta.url), 'utf8'));
  for (const [hub, realm] of HUBS) {
    await b.evaluate(`(async()=>{const p=__ph;await p.world.ensureRealm('${realm}');})()`);
    // the arrival point: 16 m out from the centre on open floor at its level, with a clear line in
    const arr = await b.evaluate(`(()=>{const p=__ph,c={...p.director.resolve('${hub}')},fix=${JSON.stringify(FIX[hub] ?? null)};
      if(fix){c.x=fix.c[0];c.z=fix.c[1];c.y=p.world.floorY(c.x,c.y+2,c.z)??c.y;const [x,z]=fix.a,y=p.world.floorY(x,c.y+2,z)??c.y;return {x,y,z,cx:c.x,cy:c.y,cz:c.z};}
      for(const r of [16,12,20,9])for(let k=0;k<16;k++){const a=k*Math.PI/8,x=c.x+Math.sin(a)*r,z=c.z+Math.cos(a)*r,y=p.world.floorY(x,c.y+1.5,z);
        if(y===null||Math.abs(y-c.y)>2.5)continue;if(!p.world.los(x,y+1.6,z,c.x,c.y+1.4,c.z))continue;return {x,y,z,cx:c.x,cy:c.y,cz:c.z};}
      return {x:c.x,y:c.y,z:c.z,cx:c.x,cy:c.y,cz:c.z};})()`);
    await b.evaluate(`(()=>{const p=__ph,a=${JSON.stringify(arr)};p.player.teleport(a.x,a.y+0.1,a.z);p.rig.yaw=Math.atan2(-(a.cx-a.x),-(a.cz-a.z));p.rig.pitch=0.06;p.rig.snap(p.player.body.position);
      window.__hc={hub:'${hub}',a,t0:__botClock.now(),warm:6000,len:${secs * 1000},samples:0,ppl:{},near:[],loop:[],moving:[],done:false};
      const H=__hc,v=new p.THREE.Vector3();
      const tick=()=>{const now=__botClock.now()-H.t0;if(H.done||now<H.warm)return;if(now>H.warm+H.len){H.done=true;return;}
        // keep the player at the arrival point, the camera looking in
        const pp=p.player.body.position;if(Math.hypot(pp.x-a.x,pp.z-a.z)>0.6){p.player.teleport(a.x,a.y+0.1,a.z);}
        const cam=p.gfx.camera;cam.updateMatrixWorld();
        const list=[];
        for(const it of p.director.interactables){if((it.kind!=='npc'&&it.kind!=='vendor')||it.realm!=='${realm}')continue;
          const w=p.life.walkOf(it.ref),r0=H.ppl[it.ref],mv=!!(w&&w.speed>0.25);
          // on a task loop: life.loopOf where the build has it; else (the old build) walking, or 1.5 m off where first seen
          const lp=p.life.loopOf?!!p.life.loopOf(it.ref):mv||!!(r0&&Math.hypot(it.pos.x-r0.x0,it.pos.z-r0.z0)>1.5);
          list.push({id:it.ref,x:it.pos.x,y:it.pos.y,z:it.pos.z,act:w?(mv?'walk':(w.activity+'/'+w.pose)):'still',mv,loop:lp});}
        if('${realm}'==='forest')for(const bd of p.life.crowd.bodies.values()){if(!bd.shown)continue;const h=bd.h,pz=p.life.sim.pose(h);
          list.push({id:'hunter:'+h.def.id,x:bd.pos.x,y:bd.pos.y,z:bd.pos.z,act:pz,mv:bd.speed>0.25,loop:h.leg.kind!=='walk'||bd.speed>0.25});}
        let n=0,l=0,m=0;H.samples++;
        for(const q of list){const d=Math.hypot(q.x-a.cx,q.z-a.cz);if(d>40||Math.abs(q.y-a.cy)>15)continue;n++;if(q.loop)l++;if(q.mv)m++;
          let r=H.ppl[q.id];if(!r)r=H.ppl[q.id]={x0:q.x,z0:q.z,far:0,acts:[],seen:false,n:0};
          r.n++;r.far=Math.max(r.far,Math.hypot(q.x-r.x0,q.z-r.z0));if(r.acts.at(-1)!==q.act)r.acts.push(q.act);
          v.set(q.x,q.y+1.1,q.z);const dc=v.distanceTo(cam.position);v.project(cam);
          if(Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1&&dc<70&&p.world.los(cam.position.x,cam.position.y,cam.position.z,q.x,q.y+1.1,q.z))r.seen=true;}
        H.near.push(n);H.loop.push(l);H.moving.push(m);};
      __botClock.every(tick,1000);return 'ok';})()`);
    await b.wait('__hc.done', 600000);
    const r = await b.evaluate(`(()=>{const H=__hc,P=Object.entries(H.ppl),mean=a=>a.reduce((s,x)=>s+x,0)/Math.max(1,a.length);
      return {hub:H.hub,samples:H.samples,arrival:[+H.a.x.toFixed(1),+H.a.z.toFixed(1)],near:P.length,nearMin:Math.min(...H.near),nearMean:+mean(H.near).toFixed(1),
        moved:P.filter(([,r])=>r.far>2).length,changed:P.filter(([,r])=>r.acts.length>1).length,
        loopMin:Math.min(...H.loop),loopMean:+mean(H.loop).toFixed(1),movingMean:+mean(H.moving).toFixed(1),seen:P.filter(([,r])=>r.seen).length,
        people:Object.fromEntries(P.map(([id,r])=>[id,{far:+r.far.toFixed(1),acts:r.acts.slice(0,8),seen:r.seen,n:r.n}]))};})()`);
    rows.push(r);
    console.log(`${r.hub.padEnd(12)} near ${r.near} (min ${r.nearMin}, mean ${r.nearMean})  moved ${r.moved}  changed ${r.changed}  looping min ${r.loopMin} mean ${r.loopMean}  moving ${r.movingMean}  seen ${r.seen}`);
    writeFileSync(out, JSON.stringify(rows, null, 1));
  }
} finally { b.close(); }
