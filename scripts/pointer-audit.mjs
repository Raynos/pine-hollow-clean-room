// PH_PORT=... node scripts/pointer-audit.mjs /tmp/pointer.json
import fs from 'node:fs';
import {browserSession} from './browser-session.mjs';
const port=process.env.PH_PORT, out=[];
for(const [width,height] of [[1400,900],[402,874],[874,402]]){
  const b=await browserSession(port,'astra-pointer-'+width);
  try{
    await b.call('Page.enable');
    await b.call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width!==1400});
    await b.call('Emulation.setTouchEmulationEnabled',{enabled:width!==1400});
    await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new&all&lvl=15'});
    await b.wait('!!window.__ph && document.querySelector(".ph-quest h4")');
    const click=async(x,y)=>{
      for(const type of ['mousePressed','mouseReleased'])
        await b.call('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
    };
    await b.evaluate(`__ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld();
      window.probing=false;window.received=false;
      window.requestAnimationFrame=()=>0;
      document.exitPointerLock();
      document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement)document.exitPointerLock()});
      for(const type of ['pointerdown','pointerup','mousedown','mouseup','click'])
        window.addEventListener(type,e=>{
          if(!window.probing)return;
          if(type==='click')window.received=window.wanted.contains(e.target)||e.target.tagName+'.'+e.target.className;
          e.preventDefault();e.stopImmediatePropagation();
        },true);`);
    const panels=[['bag','items'],['bag','hunter'],['bag','loadout'],['bag','picker'],['quests'],['quests','detail'],['quests','notebook'],['quests','trophies'],['quests','deeds'],['gear'],['map'],['hunt'],['vendor','buy'],['vendor','sell'],['vendor','back'],['craft','lodge'],['craft','forge'],['craft','archive'],['stash']];
    const failures=[];let buttons=0;
    for(const [panel,mode] of panels) {
      await new Promise(ok=>setTimeout(ok,30));
      const count=await b.evaluate(`(()=>{
        const p=__ph.panels;p.show(${JSON.stringify(panel)},${JSON.stringify(panel==='vendor'?'quartermaster':mode??'')});
        if(${JSON.stringify(panel)}==='bag')p.bagView=${JSON.stringify(mode??'')};
        if(${JSON.stringify(panel)}==='vendor')p.vendTab=${JSON.stringify(mode??'')};
        if(${JSON.stringify(panel)}==='quests'){
          const view=${JSON.stringify(mode??"")};p.qDetail=!!view;p.book=view==='notebook';p.homePage=['trophies','deeds'].includes(view)?view:'';
        }
        if(${JSON.stringify(mode??"")}==='picker'){p.bagView='loadout';p.pickCharm=0;}
        p.render();p.update(.1);
        window.buttons=[...document.querySelectorAll('.ph-panel button:not(:disabled)')].filter(el=>el.getBoundingClientRect().width>0);
        window.buttonKeys=buttons.map(el=>[el.dataset.act,el.dataset.arg,el.textContent]);
        window.probing=true;return buttons.length;
      })()`);
      await new Promise(ok=>setTimeout(ok,350));
      for(let i=0;i<count;i++){
        const pt=await b.evaluate(`(()=>{const [act,arg,txt]=window.buttonKeys[${i}];const e=window.wanted=[...document.querySelectorAll('.ph-panel button')].find(el=>el.dataset.act===act&&el.dataset.arg===arg&&el.textContent===txt&&el.getBoundingClientRect().width);if(!e)return [-1,-1,act];e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();window.received=false;return [r.x+r.width/2,r.y+r.height/2,e.dataset.act||e.textContent]})()`);
        if(pt[0]>=0)await click(pt[0],pt[1]);buttons++;
        const result=pt[0]<0?false:await b.evaluate('window.received');
        if(result!==true)failures.push([panel,mode,pt[2],result,...pt.slice(0,2)]);
      }
      await b.evaluate('window.probing=false;__ph.panels.close()');
    }
    const reply=[];
    for(const choice of [0,1]){
      const pt=await b.evaluate(`(()=>{const h=__ph.hud;while(h.talking)h.advance();h.say([{who:'Hunter',text:'',reply:{scene:'probe'+${choice},npc:'huntmaster'}}],true);const r=document.querySelectorAll('.ph-talk button')[${choice}].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
      await click(...pt);reply.push(['dialogue'+choice,await b.evaluate(`__ph.game.quests.replies.get('probe'+${choice})===${choice}`)]);
    }
    for(const choice of ['mark','thanks']) {
      const point=await b.evaluate(`(()=>{
        const {hud,life}=__ph;while(hud.talking)hud.advance();
        hud.say([{who:'Aldo Fenn',text:'A fresh print on the road.'}],true);
        life.chat.closeCalls(()=>true);
        life.chat.post({from:'oskar',name:'Oskar',text:'Fresh tracks near the lodge.',replies:['mark','thanks'],at:{x:-58,y:11,z:120}});
        life.chatUI.update(false);
        const r=life.chatUI.el.querySelectorAll('button')[${choice==='mark'?0:1}].getBoundingClientRect();
        return [r.x+r.width/2,r.y+r.height/2];})()`);
      await click(...point);
      reply.push([choice,await b.evaluate("__ph.life.chat.msgs.at(-1)?.from==='' && __ph.hud.talking")]);
    }
    out.push({width,height,buttons,failures,reply});console.log(width,buttons,failures.length,reply);
    fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2));
  } finally{b.close()}
}
if(out.some(v=>v.failures.length||v.reply.some(([,ok])=>!ok)))process.exitCode=1;
