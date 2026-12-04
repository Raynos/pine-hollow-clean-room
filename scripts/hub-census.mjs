// Count stationary people with no task over ten simulated minutes per hub.
import {writeFileSync} from 'node:fs';
import {browserSession} from './browser-session.mjs';
const port=process.env.PH_PORT,out=process.argv[2],b=await browserSession(port,'astra-hub-stations');
try{
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new'});
  await b.wait('!!window.__ph');
  await b.wait('!!__ph.life.town',90000);
  await b.evaluate('window.__ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld()');
  const rows=[];
  for(const [hub,realm] of [['lodge','forest'],['mill','forest'],['sawmill','forest'],['market','mines'],['plaza','canopy']]){
    await b.evaluate(`(async()=>{const p=__ph;await p.world.ensureRealm('${realm}');const h=p.director.resolve('${hub}');p.player.teleport(h.x,h.y+.2,h.z);p.rig.snap(p.player.body.position);})()`);
    await b.wait("__ph.director.area.realm==="+JSON.stringify(realm));
    await b.evaluate(`(()=>{const p=__ph,h=p.director.resolve('${hub}'),folk=p.director.interactables.filter(i=>i.kind==='npc'&&i.realm==='${realm}'&&Math.hypot(i.pos.x-h.x,i.pos.y-h.y,i.pos.z-h.z)<48);
      const row=window.__census={names:folk.map(i=>i.ref),ticks:0,idle:0,total:0};
      for(let n=0;n<2400;n++){p.life.update(.25,p.player.body.position,p.gfx.camera.position,'${realm}'==='forest'); if(n%4)continue; for(const it of folk){
        const f=p.life.walkOf(it.ref);row.total++;
        if(!f||(!f.speed&&!f.serving&&(!f.pose||['look','stand'].includes(f.pose))))row.idle++;
      }row.ticks++;}
    })()`);
    await b.wait('__census.ticks===600',240000);
    const row=await b.evaluate('__census');rows.push({hub,...row});console.log(hub,row.idle,row.total);writeFileSync(out,JSON.stringify(rows));
  }
}finally{b.close();}
