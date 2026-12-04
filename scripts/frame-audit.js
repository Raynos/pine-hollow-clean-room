// Installed before navigation by play-audit.mjs. Timings are exclusive wall ms.
(() => {
  const frames=[], intervals=[], resizes=[], saves={}, counts={frames:0, presented:0, browserTicks:0};
  let installed=false, active=false, phases={}, events=[], tag='startup', depth=0;
  let previousTick, tickPhases={}, tickEvents=new Set();
  const timed=(name,fn,ctx,args)=>{
    if (name==='spawn') events.push('spawn '+args[0]);
    const t=performance.now(), prior=depth; depth=0;
    try { return fn.apply(ctx,args); }
    finally { const total=performance.now()-t;
      phases[name]=(phases[name]??0)+total-depth; depth=prior+total; }
  };
  function wrap(object,key,name) {
    const fn=object?.[key]; if(typeof fn!=='function')return;
    object[key]=function(...args){return active?timed(name,fn,this,args):fn.apply(this,args);};
  }
  function frame(fn,stamp) {
    if (!installed && window.__ph) install();
    if (active) return fn(stamp);
    const start=performance.now(); phases={}; events=[]; depth=0; active=true;
    try { return fn(stamp); } finally {
      active=false; counts.frames++;
      const ms=performance.now()-start, p=window.__ph;
      const reveal=window.__audit.reveal;
      if (reveal && reveal.start===null && p?.director.area.realm===reveal.realm && p.gfx.fx.fade<0.01)
        reveal.start=start;
      for(const [name,time] of Object.entries(phases)) tickPhases[name]=(tickPhases[name]??0)+time;
      for(const event of events)tickEvents.add(event);
      if (ms>33) frames.push({start,n:counts.frames,ms,tag,realm:p?.director.area.realm,events,phases,
        other:Math.max(0,ms-Object.values(phases).reduce((a,b)=>a+b,0))});
    }
  }
  const raf=window.requestAnimationFrame.bind(window);
  // This clock remains the browser's actual refresh callback throughout the
  // fixed-step run. Retain intervals separately from measured simulation work.
  const tick = stamp => {
    if (window.__ph) {
      counts.browserTicks++;
      if(previousTick !== undefined && stamp-previousTick>33)
        intervals.push({start:previousTick,ms:stamp-previousTick,tag,
          realm:__ph.director.area.realm,phases:tickPhases,events:[...tickEvents]});
      previousTick=stamp;tickPhases={};tickEvents.clear();
    }
    raf(tick);
  };
  raf(tick);
  window.requestAnimationFrame=fn=>raf(fn.name==='frame'?t=>frame(fn,t):fn);
  function install() {
    installed=true;
    const p=window.__ph;
    const resize=p.gfx.resize;
    p.gfx.resize=function(...args){
      const start=performance.now();
      try { return resize.apply(this,args); }
      finally { resizes.push({start,ms:performance.now()-start}); }
    };
    for (const [object,key,label] of [
      [p.gfx,'render','render'],[p.gfx,'resize','drawing buffer resize'],
      [p.gfx,'afterWorld','canopy visibility'],[p.world.physics,'step','physics'],[p.actors,'update','actors'],
      [p.sim,'update','enemy AI'],[p.creatures,'update','creatures'],[p.life,'update','town and lodge'],
      [p.game,'update','game rules'],[p.director,'update','director'],[p.hud,'update','HUD'],
      [p.avatar,'update','avatar'],[p.mount,'move','movement'],[p.mount,'draw','mount pose'],
      [p.rig,'update','camera'],[p.arsenal,'update','arsenal'],[p.game,'snapshot','save'],
      [p.world,'update','world streaming'],[p.world.lamps,'update','lamps'],
      [p.panels,'update','panels'],[p.fx,'update','effects'],[p.life.crowd,'update','hunter bodies'],
      [p.life,'rounds','town rounds'],[p.life.nav,'pump','walk-grid bake'],
      [p.life.nav,'path','walk-grid routing'],[p.life.sim,'tick','hunter rules'],
      [p.sim,'spawn','spawn'],[p.arsenal,'warm','weapon warmup'],[p.gfx.renderer,'render','renderer'],
    ]) wrap(object,key,label);
    for(const k of ['discover','enemyKilled','saved','rideStart','rideEnd','playerDied','weaponUnlocked'])
      p.bus.on(k,e=>{if(active)events.push(k+' '+(e.loc??e.def??e.ride??e.weapon??''));});
  }
  window.__audit={frame,frames,intervals,resizes,saves,counts,start(){
    if (!installed) install();
    const p=window.__ph;
    const checkpoint=()=>{
      const q=p.game.quests;
      tag=q.tracked+':'+q.stepIndex(q.tracked);
      if(!window.__side && !(tag in saves)){
        p.game.saveNow();
        saves[tag]={slot:JSON.parse(localStorage.getItem('ph.save.v1')),realm:p.director.area.realm,
          ammo:{...p.arsenal.ammo},weapon:p.arsenal.current,mount:p.mount.state};
      }
    };
    for(const k of ['questStarted','questStep','questDone'])p.bus.on(k,checkpoint);
    checkpoint();
  }};
})();
