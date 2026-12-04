// PH_PORT=<dev> node scripts/walking-census.mjs seconds output.json
import {readFileSync,writeFileSync} from 'node:fs';
import {browserSession} from './browser-session.mjs';
const [seconds,out]=process.argv.slice(2),port=process.env.PH_PORT;
const b=await browserSession(port,'astra-walk-census');
try{
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new'});
  await b.wait('!!window.__ph');
  const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
  await b.evaluate(read('./bot-clock.js'));
  await b.evaluate('window.__ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld()');
  await b.evaluate('window.__slot="best";window.__walk=1;'+read('./bot.js'));
  await b.evaluate(`(()=>{
    const p=__ph, seen=new Set(); window.__walkRecord={rares:[],assists:[],camps:[]};
    p.bus.on('enemyHit', e=>{const m=p.sim.enemies.find(m=>m.id===e.enemyId);
      if(m?.camp&&!e.info.by&&!__walkRecord.camps.includes(m.camp))__walkRecord.camps.push(m.camp);});
    p.bus.on('campAssist',e=>__walkRecord.assists.push({t:__bot.clock(),...e,arrivals:{}}));
    __botClock.every(()=>{const pos=p.player.body.position;
      for(const a of __walkRecord.assists){for(const r of a.helpers){
        const h=p.life.sim.hunters.find(h=>h.def.id===r.id),b=p.life.crowd.body(r.id);
        if(a.arrivals[r.id]===undefined && h?.answering===a.camp && h.leg.kind==='answer' && b?.shown)
          a.arrivals[r.id]=__bot.clock()-a.t;
      }}
      for(const e of p.sim.enemies)if(e.rare&&e.hp>0&&!seen.has(e.id)&&
        Math.hypot(pos.x-e.pos.x,pos.y-e.pos.y,pos.z-e.pos.z)<30&&
        p.world.los(pos.x,pos.y+1.45,pos.z,e.pos.x,e.pos.y+e.def.height*.55,e.pos.z)){
        seen.add(e.id);__walkRecord.rares.push({t:__bot.clock(),camp:e.camp,def:e.def.id});
      }},400);
  })()`);
  await b.wait('__bot.clock()>='+Number(seconds),720000);
  const result=await b.evaluate('({...__walkRecord,log:__bot.log,metres:__bot.walk.metres,seconds:__bot.clock()})');
  writeFileSync(out,JSON.stringify(result,null,2)); console.log(result.rares.length,result.metres,result.log.at(-1));
}finally{b.close();}
