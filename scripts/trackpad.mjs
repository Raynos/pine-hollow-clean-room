// PH_PORT=... node scripts/trackpad.mjs
import { browserSession } from './browser-session.mjs';
const port=process.env.PH_PORT;
if(!port)throw Error('Supply PH_PORT');
const b=await browserSession(port,'trackpad');
try{
  await b.call('Page.enable');
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new&all&lvl=15&ui=desktop'});
  await b.wait('!!window.__ph');
  await b.evaluate('window.__ph.gfx.render=()=>__ph.gfx.camera.updateMatrixWorld()');
  // A trusted first tap takes pointer lock. Subsequent fixtures dispatch
  // the native DOM event sequences, including down+up in the same frame.
  for(const type of ['mousePressed','mouseReleased'])await b.call('Input.dispatchMouseEvent',{type,x:220,y:250,button:'left',clickCount:1});
  await b.wait('__ph.input.pointerLocked');
  const run=async fn=>{
    const rows=await b.evaluate('('+fn.toString()+')()');
    for(const [label,ok] of rows){console.log(ok?'PASS':'FAIL',label);if(!ok)process.exitCode=1;}
  };
  await run(async()=>{
    const p=__ph, inp=p.input, a=p.arsenal, P=p.game.player, cv=inp.canvas;
    const key=(kind,code)=>window.dispatchEvent(new KeyboardEvent(kind,{code,bubbles:true,cancelable:true}));
    const tap=code=>{key('keydown',code);key('keyup',code);};
    const mouse=(host,type,button=0,extra={})=>host.dispatchEvent(new MouseEvent(type,{button,bubbles:true,cancelable:true,...extra}));
    const click=(button=0,extra={})=>{mouse(cv,'mousedown',button,extra);if(button===2)mouse(cv,'contextmenu',2,extra);mouse(window,'mouseup',button,extra);mouse(cv,'click',button,extra);};
    const frames=async(n=1)=>{for(let k=0;k<n;k++)await new Promise(requestAnimationFrame);};
    const rows=[];const check=(s,v)=>rows.push([s,!!v]);
    const wheel=(node,dx,dy,pinch=false)=>!node.dispatchEvent(new WheelEvent('wheel',{deltaX:dx,deltaY:dy,ctrlKey:pinch,bubbles:true,cancelable:true}));
    const act=(id,arg)=>{const attr=arg==null?'':'[data-arg="'+arg+'"]';
      const e=[...document.querySelectorAll('[data-act="'+id+'"]'+attr)].find(e=>e.offsetHeight&& !e.disabled);
      e?.click();return !!e;};
    const old=p.player.body.position.clone();
    key('keydown','KeyW');key('keydown','ShiftLeft');await frames(12);
    check('walk and sprint',p.player.body.position.distanceTo(old)>0.1 && p.player.sprinting);
    key('keyup','KeyW');key('keyup','ShiftLeft');
    for(const [k,x,y] of [['KeyA',-1,0],['KeyS',0,-1],['KeyD',1,0]]){key('keydown',k);await frames(2);check(k+' steering',inp.move.x===x&&inp.move.y===y);key('keyup',k);await frames(2);}
    mouse(document,'mousemove',0,{movementX:18,movementY:-4});check('look without a button',inp.consumeLook().x!==0);
    for(const [code,button] of [['Space','jump'],['KeyC','crouch'],['KeyX','dodge'],['KeyH','mount'],['KeyG','gait'],['KeyE','interact']]){
      tap(code);check(code+' '+button,inp.pressed(button));await frames(2);
    }
    tap('Digit1');await frames(32);check('slot by tap',a.current==='rifle');
    click(2);check('two-finger click latches aim',inp.down('aim'));
    await frames(2);click(2);check('second click lowers aim',!inp.down('aim'));
    click(0,{ctrlKey:true});check('ctrl-click aim',inp.down('aim'));click(0,{ctrlKey:true});
    const clip=a.ammo.rifle;click();await frames(3);check('short rifle tap',a.ammo.rifle===clip-1);
    tap('KeyR');await frames(10);check('reload',a.reloading||a.ammo.rifle===clip);
    const current=a.current;check('two-finger scroll consumed',wheel(cv,0,100));await frames(2);check('weapon wheel',a.current!==current);
    const equipped=a.current;check('pinch consumed in play',wheel(cv,0,-180,true));await frames(2);check('pinch keeps weapon',a.current===equipped);
    tap('KeyQ');await frames(2);check('holster',!a.current);
    a.equip('bow');await frames(42);click();await frames(50);check('draw with a tap',a.draw>0.3);
    click();await frames(2);check('loose with a tap',a.draw===0);
    a.equip('ar15');await frames(42);const mag=a.ammo.ar15;click();await frames(15);click();await frames(8);
    const left=a.ammo.ar15;await frames(12);check('automatic start and stop taps',left<mag&&a.ammo.ar15===left);
    a.equip('thunderbore');await frames(50);click();await frames(45);const charged=a.draw;click();await frames(2);check('charge and release',charged>0.3&&a.draw===0);
    P.hp=12;tap('KeyZ');await frames(2);check('drink tonic',P.hp>20);
    tap('KeyM');await frames(3);const map=p.panels.map;
    check('map key',p.panels.open==='map');act('zoomin');act('zoomin');const before=[map.cx,map.cz,map.s];
    check('map scroll consumed',wheel(map.cv,32,25));
    check('map pans without drag',map.cx!==before[0]||map.cz!==before[1]);check('scroll retains map scale',map.s===before[2]);
    check('map pinch consumed',wheel(map.cv,0,-140,true));check('pinch zooms map',map.s>before[2]);
    check('map buttons',act('fit')&&act('locate')&&act('realm','mines')&&act('zoomout'));
    P.hp=12;P.addItem('tonic_resin',1);act('tab','bag');
    check('bag, select item',act('item',P.inventory.findIndex(s=>s.item==='tonic_resin')));
    P.hp=12;check('consume selected item',act('use')&&P.hp>12);
    P.addItem('ch_wolf_fang',1);p.panels.render();
    check('sort bag',act('sort'));
    act('item',P.inventory.findIndex(s=>s.item==='ch_wolf_fang'));
    check('fit and remove charm',act('charm','0') && P.charms[0]==='ch_wolf_fang' &&
      act('uncharm','0') && !P.charms[0]);
    act('bagview','loadout');
    check('choose charm by slot',act('cslot','1') && act('cpick','ch_wolf_fang') && P.charms[1]==='ch_wolf_fang');
    check('clear charm slot',act('cslot','1') && act('cremove') && !P.charms[1]);
    act('weapon','starstring');
    check('assign weapon by taps',act('assign','starstring')&&act('qslot','3')&&P.loadout[3]==='starstring');
    check('take in hand',act('hand','starstring')&&a.current==='starstring');
    if(!p.panels.open){tap('KeyJ');await frames(2);}else act('tab','quests');
    check('journal',p.panels.open==='quests');act('tab','gear');
    const slider=document.querySelector('[data-sl="s:mouse"]'),r=slider.querySelector('.tr').getBoundingClientRect();
    for(const type of ['pointerdown','pointerup'])slider.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:9,clientX:r.left+r.width*0.8,pointerType:'mouse'}));
    check('slider sets and saves on tap',inp.sensitivity.mouse>1.7 && !!localStorage.getItem('ph.input'));
    check('pinch over settings consumed',wheel(slider,0,-120,true));
    check('toggle aim assist',act('aimhelp','off')&&p.game.settings.aimHelp===false);
    for(const [id,value] of [['invert',null],['minirot','turn'],['fightview','tp'],['holdmode','toggle'],['quality','auto']])
      check('settings '+id,act(id,value));
    check('cancel new game',act('newgame')&&act('cancelnew'));
    check('close panel by tap',act('close')&&!p.panels.open);
    await frames(3);
    p.panels.show('vendor','merchant');
    if(!p.panels.open){
      const {NPCS}=await import('/src/game/data/index.ts');
      p.panels.show('vendor',Object.values(NPCS).find(n=>n.vendor?.includes('tonic')).id);
    }
    P.addCoins(50);p.panels.render();const funds=P.coins;
    check('purchase via buy tap',act('buy','tonic')&&P.coins<funds);
    act('vtab','sell');check('sell via tap',act('sell','tonic'));act('close');
    p.panels.show('hunt');check('accept board notice',act('accept'));act('close');
    tap('KeyJ');await frames(3);check('journal shortcut',p.panels.open==='quests');
    const notice=p.game.quests.active().find(id=>id.startsWith('hunt') || id.startsWith('hn_'));
    const optional=notice??p.game.quests.active().find(id=>!id.startsWith('mq'));
    check('inspect board quest',!!optional && act('quest',optional));
    check('track quest',p.game.quests.tracked===optional||act('track',optional));
    check('abandon optional quest',act('abandon',optional)&&act('abandon',optional)&&!p.game.quests.active().includes(optional));
    act('close');
    tap('KeyI');await frames(3);check('bag shortcut',p.panels.open==='bag');act('close');
    const m=p.mount; m.state='waiting';m.position.set(-65.21,10.04,106.91);
    p.player.teleport(-64.1,10.06,106.91);a.equip(null);
    tap('KeyH');await frames(75);check('board by H',m.state==='ridden');
    tap('KeyG');await frames(5);check('cruise without held buttons',m.cruise===1);
    const heading=m.yaw;mouse(document,'mousemove',0,{movementX:55});await frames(10);
    check('steer in cruise',Math.abs(m.yaw-heading)>0.001);
    tap('KeyH');await frames(60);check('dismount by H',!m.aboard);
    p.hud.say([{who:'Warden',text:'The hunt is over.'}],true);
    tap('Enter');tap('Enter');await frames(3);check('advance conversation',!p.hud.talking);
    return rows;
  });
} finally { b.close(); }
