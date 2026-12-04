// A contact sheet of one hub over a minute of real time: the player at the hub's arrival point (the
// same rule as scripts/hub-census.mjs, or an `x,z` given), the camera looking at the centre, a frame
// every ten seconds (seven frames, 0 to 60 s), labelled with the time and the people moving.
// Usage: PH_PORT=<port> node scripts/hub-sheet.mjs <out.jpg> <hub> <realm> [w h dpr] [extra-query] [x,z] [seconds step]
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { browserSession } from './browser-session.mjs';
const [out, hub, realm, w = '1280', h = '800', dpr = '1', extra = '', at = '', secs = '60', step = '10'] = process.argv.slice(2);
const port = process.env.PH_PORT;
// the three hubs' centres and arrival points (as src/game/life/hubs.ts HUBS and scripts/hub-census.mjs)
const FIX = { lodge: { c: [-50.9, 125.0], a: [-43.1, 134.8] }, market: { c: [59, -20], a: [84, -12] }, plaza: { c: [0, 18], a: [-2, 30] } };
const b = await browserSession(port, 'r4c-hub-sheet');
const dir = out.replace(/\.jpg$/, '') + '-frames';
mkdirSync(dir, { recursive: true });
try {
  await b.call('Emulation.setDeviceMetricsOverride', { width: +w, height: +h, deviceScaleFactor: +dpr, mobile: false });
  await b.call('Page.navigate', { url: `http://localhost:${port}/?new&nohud${extra ? '&' + extra : ''}` });
  await b.wait('!!window.__ph && !!window.__ph.life', 120000);
  await b.evaluate(`(async()=>{await __ph.world.ensureRealm('${realm}');})()`);
  const arr = await b.evaluate(`(()=>{const p=__ph,c={...p.director.resolve('${hub}')},hub=${JSON.stringify(FIX[hub] ?? null)},fix=${JSON.stringify(at)};
    if(hub){c.x=hub.c[0];c.z=hub.c[1];c.y=p.world.floorY(c.x,c.y+2,c.z)??c.y;}
    if(fix||hub){const [x,z]=fix?fix.split(',').map(Number):hub.a,y=p.world.floorY(x,c.y+2,z)??c.y;return {x,y,z,cx:c.x,cy:c.y,cz:c.z};}
    for(const r of [16,12,20,9])for(let k=0;k<16;k++){const a=k*Math.PI/8,x=c.x+Math.sin(a)*r,z=c.z+Math.cos(a)*r,y=p.world.floorY(x,c.y+1.5,z);
      if(y===null||Math.abs(y-c.y)>2.5)continue;if(!p.world.los(x,y+1.6,z,c.x,c.y+1.4,c.z))continue;return {x,y,z,cx:c.x,cy:c.y,cz:c.z};}
    return {x:c.x,y:c.y,z:c.z,cx:c.x,cy:c.y,cz:c.z};})()`);
  const place = `(()=>{const p=__ph,a=${JSON.stringify(arr)};p.player.teleport(a.x,a.y+0.1,a.z);p.rig.yaw=Math.atan2(-(a.cx-a.x),-(a.cz-a.z));p.rig.pitch=0.1;p.rig.snap(p.player.body.position);})()`;
  await b.evaluate(place);
  await delay(5000);
  await b.evaluate(place);
  await delay(1500);
  const items = [];
  const n = Math.floor(+secs / +step);
  for (let i = 0; i <= n; i++) {
    const t0 = Date.now();
    const moving = await b.evaluate(`(()=>{const p=__ph,a=${JSON.stringify(arr)};let m=0,k=0;for(const it of p.director.interactables){if((it.kind!=='npc'&&it.kind!=='vendor')||it.realm!=='${realm}')continue;if(Math.hypot(it.pos.x-a.cx,it.pos.z-a.cz)>40)continue;k++;const w=p.life.walkOf(it.ref);if(w&&w.speed>0.25)m++;}
      if('${realm}'==='forest')for(const bd of p.life.crowd.bodies.values())if(bd.shown&&Math.hypot(bd.pos.x-a.cx,bd.pos.z-a.cz)<40){k++;if(bd.speed>0.25)m++;}return k+' near, '+m+' walking';})()`);
    const shot = await b.call('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    const f = `${dir}/${hub}-${String(i * +step).padStart(2, '0')}.jpg`;
    writeFileSync(f, Buffer.from(shot.data, 'base64'));
    items.push(`${i * +step} s: ${moving}=${f}`);
    if (i < n) await delay(Math.max(0, +step * 1000 - (Date.now() - t0)));
  }
  const cols = +w > +h ? 2 : 4;
  execFileSync('node', [new URL('./sheet.mjs', import.meta.url).pathname, out, String(cols), String(+w > +h ? 900 : 400), ...items], { stdio: 'inherit' });
  console.log(out, JSON.stringify(arr));
} finally { b.close(); }
