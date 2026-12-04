// Observe side-quest offers within 60 m of the main route, then finish
// the selected quest. Harvest and open caches in nameplate range once.
(async()=>{
 const p=__ph,bot=__bot,w=bot.walk,q=p.game.quests;
 const {QUESTS}=await import('/src/game/data/index.ts');
 const {pathDistance}=await import('/src/world/layout.ts');
 const taken=new Set(), pending=new Set(), visited=new Set();
 const notes=__journey.detours??=[];
 let active=null, seeking=null, visit=null, since=0, lastMount=-Infinity, boarding=false;
 const f=p.player.body.position, dist=s=>Math.hypot(s.x-f.x,s.y-f.y,s.z-f.z);
 const stamp=(...m)=>notes.push([Math.round(p.game.playTime),...m]);
 const giver=id=>p.director.interactables.find(i=>i.id==='npc:'+QUESTS[id].giver);
 const go=(s,d)=>bot.nav.go(s.x,s.y,s.z,d);
 const clear=()=>{bot.paused=false;w.route=null;seeking=visit=null;};
 const stop=()=>{w.route=null;p.dbg.my=p.dbg.mx=0;p.dbg.sprint=false;};
 w.ridden??=0;
 active=q.active().find(id=>QUESTS[id]?.kind==='side')??null;
 for(const [,event,id] of notes){
   if(event==='approach')taken.add(id);
   if(event==='used')visited.add('hobby:'+id);
 }
 let previous=null;
 // Boarding pauses the walker until the horse reaches the hunter.
 __botClock.every(()=>{
   if(bot.log.at(-1)==='THE_END'||bot.log.at(-1)?.includes('STUCK'))return;
   if(p.mount.aboard&&previous){const m=dist(previous);if(m<5)w.ridden+=m;}
   previous={x:f.x,y:f.y,z:f.z};
   const now=p.game.playTime;
   if(active&&q.isDone(active)){stamp('finished',active);active=null;clear();}
   if(seeking&&q.status(seeking)==='active'){
     active=seeking;q.track(active);stamp('accepted',active);clear();
   }
   if(p.hud.talking){if(bot.paused)p.hud.advance();return;}
   if(p.game.player.dead||p.director.ride){bot.paused=false;return;}
   if(active){q.track(active);}
   const chased=p.sim.enemies.some(e=>e.aggro&&e.hp>0&&dist(e.pos)<16);
   const goal=w.route?.at(-1), point=w.route?.[w.i];
   if(boarding){
     if(p.mount.state==='waiting'&&p.mount.nearby){
       const reason=p.stable.action(p.rig.yaw);
       if(reason){stamp('saddle refused',reason);boarding=false;}
     }
     if(['called','coming','mounting'].includes(p.mount.state)){bot.paused=true;stop();return;}
     boarding=false;bot.paused=false;
   }
   if(p.mount.changingSeat){stop();return;}
   if(p.mount.aboard){
     if(chased||(goal&&dist(goal)<27)||point?.path==='lookout'||seeking||visit||w.tries||(!goal&&now-lastMount>4)){
       const reason=p.stable.action(p.rig.yaw);lastMount=now;
       if(reason){p.rig.yaw+=Math.PI*(1+(Math.floor(now)%4)/6);p.dbg.my=1;p.dbg.mx=0;}
     }
   }else if(!chased&&!seeking&&!visit&&p.director.area.realm==='forest'&&
       pathDistance(f.x,f.z)<2&&p.game.mounts.has('horse')&&point?.path&&point.path!=='lookout'&&goal&&dist(goal)>90&&
       (p.mount.nearby||now-lastMount>30)){
     p.stable.action(p.rig.yaw);lastMount=now;
     boarding=['called','coming','mounting'].includes(p.mount.state);
     if(boarding){stamp('called horse');bot.paused=true;stop();return;}
   }
   if(active)return;
   if(!seeking&&!visit&&!chased){
     for(const it of p.director.interactables){
       if(!it.active||it.realm!==p.director.area.realm||!['npc','vendor'].includes(it.kind)||dist(it.pos)>60)continue;
       for(const d of q.available(it.ref))if(d.kind==='side'&&!taken.has(d.id))pending.add(d.id);
     }
     seeking=[...pending].find(id=>q.status(id)==='available'&&giver(id)?.realm===p.director.area.realm);
     if(seeking){pending.delete(seeking);taken.add(seeking);since=now;stamp('approach',seeking);}
     else{
       const marks=p.hobby.markers.filter(m=>!visited.has(m.id)&&dist(m.pos)<=m.range&&
         p.hobby.spots.some(s=>'hobby:'+s.id===m.id&&['node','cache'].includes(s.kind)));
       if(marks.length){visit=marks.sort((a,b)=>dist(a.pos)-dist(b.pos))[0];visited.add(visit.id);since=now;}
     }
     if(seeking||visit)w.route=null;
   }
   if(!(seeking||visit))return;
   bot.paused=true;
   if(p.mount.aboard)return;
   if(now-since>180){
     stamp('unreached',seeking??visit.id,Math.round(f.x),Math.round(f.y),Math.round(f.z));
     clear();return;
   }
   if(seeking){
     const it=giver(seeking);
     if(p.director.focus?.id===it.id){stop();p.hud.onUse();}
     else if(go(it.pos,1.2)){stop();p.rig.yaw=Math.atan2(f.x-it.pos.x,f.z-it.pos.z);}
   }else{
     const s=p.hobby.spots.find(s=>'hobby:'+s.id===visit.id);
     if((s.kind==='node'&&!p.game.hobby.ready(s.id,now))||p.game.hobby.caches.has(s.id)){
       stamp('used',s.id);clear();
     }else if(p.hobby.near?.id===s.id){stop();p.hud.onUse();}
     else go(s,1);
   }
 },200);
})()
