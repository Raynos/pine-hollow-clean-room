// Real device events through a narrow desktop and touch viewport.
import assert from 'node:assert/strict';
import {browserSession} from './browser-session.mjs';
const port=process.env.PH_PORT;
for(const touch of [false,true]){
  const b=await browserSession(port,'prompt-'+(touch?'touch':'keys'));
  try{
    await b.call('Page.enable');
    await b.call('Emulation.setDeviceMetricsOverride',{width:520,height:750,deviceScaleFactor:1,mobile:touch});
    await b.call('Emulation.setTouchEmulationEnabled',{enabled:touch});
    await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new'});
    await b.wait('!!window.__ph');
    const rows=await b.evaluate('('+exercise.toString()+')('+touch+')');
    for(const [label,result,detail] of rows){console.log(touch?'touch':'desktop',label,result,detail??'');assert.ok(result,label);}
  }finally{b.close();}
}
async function exercise(touch){
  const {hud,life,player,director,input,game,rig}=__ph, rows=[];
  const check=(label,ok,detail)=>rows.push([label,!!ok,detail]);
  const key=code=>{for(const phase of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(phase,{code,bubbles:true}));};
  const tap=node=>{for(const phase of ['pointerdown','pointerup'])node.dispatchEvent(new PointerEvent(phase,{pointerType:touch?'touch':'mouse',bubbles:true,cancelable:true,pointerId:3}));};
  const advance=()=>touch?tap(document.querySelector('.ph-talk')):key('Enter');
  const prompt=document.querySelector('.ph-prompt'), hint=document.querySelector('.ph-hint');
  const tick=()=>hud.update(1/60,player.body.position,rig.yaw);
  if(touch)tap(document.body);else key('KeyW');
  hud.hints.reset();hud.hints.want('move');hud.prompt=null;tick();
  check('single hint',document.querySelectorAll('.ph-hint.on').length===1);
  hud.prompt='Speak to the warden';tick();
  check('prompt replaces hint',!prompt.classList.contains('hide')&&getComputedStyle(hint).display==='none');
  check('device prompt',prompt.querySelector('kbd').classList.contains('touch')===touch);
  hud.prompt=null;tick();
  check('prompt expires when out of reach',prompt.classList.contains('hide'));
  const lines=[{who:'Warden',text:'Hello.'},{who:'Warden',text:'The hunter follows the tracks through the forest and across the low wooden bridge. '.repeat(4)}];
  hud.say(lines,true);
  const box=document.querySelector('.ph-talk'),r=box.getBoundingClientRect();
  check('advance label',box.querySelector('.more').textContent===(touch?'Tap':'E'));
  advance();advance();advance();const s=box.getBoundingClientRect();
  check('fixed bounds through longest line',r.height===s.height&&r.top===s.top&&box.querySelector('p').textContent===lines[1].text,[r.height,s.height,r.top,s.top,box.querySelector('p').textContent.length]);
  advance();check('conversation releases movement',!hud.talking&&!input.still);
  for (const select of ['key','click','skip']) {
    const scene='trial/'+select+'/warden';
    hud.say([{who:'You',text:'',reply:{scene,npc:'warden'}}],true);
    if(select==='key')window.dispatchEvent(new KeyboardEvent('keydown',{code:'Digit2',key:'2',bubbles:true}));
    if(select==='click')box.querySelector('button').click();
    if(select==='skip')advance();
    check('reply '+select,game.quests.replies.get(scene)===({key:1,click:0,skip:undefined})[select]);
    if(select!=='skip'){advance();check('speaker answers '+select,!!box.querySelector('p').textContent);advance();}
  }
  const {chat,chatUI}=life, horn=chatUI.el;
  chatUI.update(false);chat.post({from:'warden',name:'Warden',text:'Back at the lodge.',replies:[]});chatUI.update(false);
  check('new call opens horn',horn.classList.contains('open'));
  tap(horn.querySelector('.lf-head'));chatUI.update(false);
  check('dismissed horn stays folded',!horn.classList.contains('open'));
  chat.post({from:'warden',name:'Warden',text:'The path is clear.',replies:[]});chatUI.update(false);
  check('next call waits',!horn.classList.contains('open')&&horn.querySelector('.lf-n').textContent==='1');
  chat.reply('thanks');chatUI.update(false);
  check('next call opens when first clears',horn.classList.contains('open'));
  const deadline=performance.now()+10300;
  while(performance.now()<deadline)await new Promise(r=>setTimeout(r,250));
  chatUI.update(false);
  check('horn folds after reading',!horn.classList.contains('open')&&horn.classList.contains('empty'));
  return rows;
}
