// PH_PORT=54870 node scripts/field-view-check.mjs
import assert from 'node:assert/strict';
import { browserSession } from './browser-session.mjs';

const port = process.env.PH_PORT;
if (!port) throw Error('Supply PH_PORT');
const b = await browserSession(port, 'field-view-' + process.pid);
const { call, evaluate, wait } = b;
const frames = () => evaluate('new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');
const visible = selector => `document.querySelector('${selector}')?.checkVisibility({opacityProperty:true,visibilityProperty:true})`;
const watching = 'document.querySelector("#ui").hasAttribute("data-watching")';
const hidden = `${watching} && !${visible('.ph-menu')} && !${visible('.ph-vitals')} && !__ph.arsenal.current && !__ph.input.uiMode`;
const restored = `!${watching} && ${visible('.ph-menu')} && !__ph.input.uiMode && !__ph.panels.open`;
async function check(label, condition) {
  await frames();
  assert.ok(await evaluate(condition), label + ' — ' + condition);
  console.log('PASS', label);
}
async function load(layout, width, height) {
  const mobile = layout !== 'desktop';
  await call('Emulation.setDeviceMetricsOverride', {width,height,mobile,deviceScaleFactor:1});
  await call('Emulation.setTouchEmulationEnabled', {enabled:mobile});
  await call('Page.navigate', {url:`http://localhost:${port}/?new&ui=${layout}`});
  await wait(`window.__ph && __ph.hud.layout === '${layout}' && ${restored}`, 60000);
  // Keep the live input and simulation loop without drawing the forest every frame.
  await evaluate('void (__ph.gfx.render = () => __ph.gfx.camera.updateMatrixWorld())');
  await frames();
}
const key = (type, code) => call('Input.dispatchKeyEvent', {
  type, code, key:code === 'Escape' ? code : code.slice(-1).toLowerCase()
});
async function press(code) {
  await key('keyDown',code);
  await key('keyUp',code);
}
const touch = (type,x,y) => call('Input.dispatchTouchEvent', {
  type, touchPoints:type === 'touchEnd' ? [] : [{x,y}]
});
async function tap(x,y) {
  await touch('touchStart',x,y);
  await touch('touchEnd');
}
async function tapControl(selector) {
  await wait(visible(selector), 4000);
  const point = await evaluate(`(() => {
    const el = document.querySelector('${selector}');
    el.scrollIntoView({block:'center',behavior:'instant'});
    const r = el.getBoundingClientRect();
    return [r.x+r.width/2,r.y+r.height/2];
  })()`);
  await tap(...point);
}
async function walk(phone) {
  const [x,z] = await evaluate('[__ph.player.body.position.x,__ph.player.body.position.z]');
  if (phone) {
    await touch('touchStart',85,710);
    await touch('touchMove',85,650);
  } else await key('keyDown','KeyW');
  try {
    await wait(`Math.hypot(__ph.player.body.position.x-(${x}),__ph.player.body.position.z-(${z})) > 0.1`,4000);
  } finally {
    if (phone) await touch('touchEnd');
    else await key('keyUp','KeyW');
  }
  await check((phone ? 'stick' : 'W') + ' moves and releases', restored + ' && !__ph.input.move.y && !__ph.input.move.x');
}

try {
  await call('Page.enable');
  await load('desktop',1280,800);
  await press('KeyU');
  await check('U hides HUD',hidden);
  await evaluate(`__ph.hud.showCaption('Leaving safe ground','wild');
    __ph.hud.say([{who:'Hunter',text:'Tracks by the road.'}],false)`);
  await wait(visible('.ph-caption'),2000);
  await check('caption and subtitle remain visible', `${hidden} && ${visible('.ph-caption')} &&
    ${visible('.ph-sub')} && document.querySelector('.ph-caption').textContent === 'Leaving safe ground' &&
    document.querySelector('.ph-sub').textContent.includes('Tracks by the road.')`);
  await press('KeyU');
  await check('U returns',restored);
  await press('KeyU');
  await check('watch before arming',hidden);
  await press('Digit1');
  await check('arming exits',restored + ' && __ph.arsenal.current');
  await press('KeyU');
  await check('U holsters weapon',hidden);
  await press('Escape');
  await check('Escape shows settings',`!${watching} && __ph.panels.open === 'gear' && ${visible('.ph-panel')}`);
  await press('Escape');
  await check('Escape closes settings',restored);
  await walk(false);

  await load('portrait',402,874);
  await tapControl('.ph-menu .ph-ib:last-child');
  await check('phone settings', "__ph.panels.open === 'gear'");
  await tapControl('[data-act="fieldview"]');
  await check('Watch the forest closes settings and hides controls',hidden + ' && !__ph.panels.open && !' + visible('.ph-stick'));
  const yaw = await evaluate('__ph.rig.yaw');
  await touch('touchStart',330,410);
  await touch('touchMove',295,410);
  await touch('touchMove',250,410);
  await touch('touchEnd');
  await check('drag turns camera and stays in field view',`${hidden} && Math.abs(__ph.rig.yaw-(${yaw})) > 0.01`);
  await tap(300,410);
  await check('tap restores controls',restored + ' && ' + visible('.ph-stick'));
  await walk(true);
  await press('KeyU');
  await check('watch before damage',hidden);
  const hp = await evaluate('__ph.game.player.hp');
  await evaluate("__ph.game.player.damage(17,undefined,'sw_wolf')");
  await check('damage restores health display',`${restored} && __ph.game.player.hp < ${hp} && ${visible('.ph-vitals:not(.hp-off)')}`);
  await press('KeyU');
  await check('danger prevents re-entry',restored + ' && __ph.hud.unsafeToWatch');
  await walk(true);
} finally {
  b.close();
}
