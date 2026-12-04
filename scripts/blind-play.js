// Read the visible HUD and send ordinary movement and interaction input for one hour.
(()=>{
 const p=__ph,clock=__botClock,start=clock.now(),notes=[],steps=[];
 const view=(selector)=>[...document.querySelectorAll(selector)].filter(el=>
   !el.classList.contains('hide')&&getComputedStyle(el).display!=='none'&&getComputedStyle(el).visibility!=='hidden');
 const str=el=>el?.textContent?.trim()??'';
 const button=(sel,type='pointerup')=>view(sel)[0]?.dispatchEvent(new PointerEvent(type,{bubbles:true}));
 const pos=()=>p.player.body.position.toArray().map(Math.round);
 const ui=()=>view('.ph-quest > h4,.ph-quest > p').map(str).join(' · ');
 const bearing=el=>{const r=el.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}};
 const wrote=new Map();
 const record=(kind,detail,t)=>{const key=kind+' '+detail+' '+last+' '+Math.floor(t/30);if(wrote.has(key))return;wrote.set(key,true);notes.push({kind,detail,at:pos(),t:Math.round(t),tracker:last})};
 let last='',lastProgress=0,best=Infinity,prevHp,prevPrompt='',promptSince=0,
   escape=0,turn=1,firing=false,scan=0,lastMap=-9999;
 const close=()=>{window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape',key:'Escape'}))};
 const evidence=window.__blind={notes,steps,seconds:0,complete:false};
 const timer=clock.every(()=>{
   const t=(clock.now()-start)/1000;evidence.seconds=t;
   p.dbg.mx=p.dbg.my=0;p.dbg.sprint=p.dbg.fire=p.dbg.aim=false;
   if(t>=3600){window.hourSave=p.game.snapshot();evidence.complete=true;clock.clear(timer);return;}
   const tracker=ui();
   if(tracker&&tracker!==last){steps.push([Math.round(t),pos(),tracker]);last=tracker;lastProgress=t;best=Infinity;scan=0;}
   const hp=str(view('.ph-hpnum')[0]).split('/').map(Number);
   const plates=view('.ph-plate').filter(el=>el.style.opacity!=='0'&&el.style.display!=='none'&&bearing(el).x>=0&&bearing(el).x<=innerWidth&&bearing(el).y>=0&&bearing(el).y<=innerHeight);
   const foes=plates.filter(el=>el.querySelector('.nm small')&&el.querySelector('.nm')?.textContent);
   if(prevHp!=null&&prevHp-hp[0]>=1&&!foes.length)record('unseen damage',prevHp+' to '+hp[0],t);
   prevHp=hp[0];if(hp[0]<hp[1]*0.45&&t%2<.2)button('.ph-btn.tonic');
   if(view('.ph-talk').length){p.hud.advance();return;}
   if(document.querySelector('.ph-panel.on')){close();return;}
   const prompt=str(view('.ph-prompt span').find(e=>!e.parentElement.classList.contains('hide')));
   const way=view('.ph-way')[0],distance=way?parseFloat(str(way)):0;
   const person=plates.filter(el=>str(el.querySelector('.mark'))==='?').sort((a,b)=>Number(last.toLowerCase().includes(str(b.querySelector('.nm')).toLowerCase()))-Number(last.toLowerCase().includes(str(a.querySelector('.nm')).toLowerCase())))[0];
   if(prompt!==prevPrompt){prevPrompt=prompt;promptSince=t;}
   if(prompt && (person||!way||distance<14) && /cut|pull|turn|cross|board|salvage|mark|recover|raise|talk|speak|search|take|read|inspect|pick up|examine|ride|enter|plant|use|salvage|open|gather|collect/i.test(prompt)){
     if(t-promptSince<2 || t%2<.2){p.hud.onUse();return;}
     if(t-promptSince>6)record('prompt mismatch or repeated use',prompt,t);
   }
   const quarry=['boar','stag','crawler','hound','wolf'].find(n=>last.toLowerCase().includes(n)||n==='wolf'&&last.includes('wolves'));
   const choices=quarry?foes.filter(el=>str(el).toLowerCase().includes(quarry)):foes;
   const target=choices.sort((a,b)=>Math.abs(bearing(a).x-innerWidth/2)-Math.abs(bearing(b).x-innerWidth/2))[0];
   const combat=/kill|drive|clear|wolves|defend|defeat|boars|stag|hound|break|shoot|deal with|fight|retake|cleanse/i.test(last);
   if(target && (combat||hp[0]<hp[1]*.9)){
     if(!view('.ph-slot.on').length)button('.ph-slot:not(.hide)','pointerdown');
     const screen=bearing(target),dx=(screen.x-innerWidth/2)/innerWidth,dy=(screen.y+13-innerHeight/2)/innerHeight;
     p.rig.yaw-=Math.max(-.16,Math.min(.16,dx*1.4));p.rig.pitch-=Math.max(-.1,Math.min(.1,dy*.84));
     p.dbg.aim=true;firing=!firing;p.dbg.fire=firing&&Math.abs(dx)<.09&&Math.abs(dy)<.09;
     if(Math.abs(dx)<.12)p.dbg.my=.35;
     if(t-lastProgress>=30){record('combat objective unchanged for 30 seconds',str(target),t);lastProgress=t;}
     if(t%9>7.5)p.dbg.mx=turn;
     if(t%7<.2)p.dbg.reload=true;
     return;
   }
   const mark=(distance<15&&person)||way||person;
   if(mark){
     const screen=bearing(mark),ex=(screen.x-innerWidth/2)/innerWidth;
     p.rig.yaw-=Math.max(-.25,Math.min(.25,ex*1.3));
     p.rig.pitch+=(-.06-p.rig.pitch)*.1;
     if(Math.abs(ex)<.32)p.dbg.my=1;
     if(distance>0 && distance<best-2){best=distance;lastProgress=t;}
   }else{
     scan+=.2;p.rig.yaw+=.055*turn;p.dbg.my=scan%14>7?0.8:0;
     if(t-lastProgress>3&&scan%30<3.4)record('next action absent from screen',prompt||'no waypoint, target or interaction',t);
   }
   if(t-lastProgress>30){
     record('lost at least 30 seconds',mark?('distance '+distance+' m'):'no marker',t);
     if(t-lastMap>60){button('.ph-mini');lastMap=t;}
     escape=4;turn*=-1;lastProgress=t;best=distance||Infinity;
   }
   if(escape>0){escape-=.2;p.dbg.mx=turn;p.dbg.jump=escape>3.6;p.dbg.my=.65;}
 },200);
 return 'following visible tracker and prompts';
})()
