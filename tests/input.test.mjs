// Desktop input on a trackpad (docs/V2-PLAN.md lane E; BORROW-R1 fix-first 9): right click, a
// two-finger click and ctrl + click toggle the sights, no context menu opens, pointer lock survives,
// and a click starts and the next click looses a held action. Headless has no trackpad, so the real
// Input class runs here against a small fake DOM and synthetic mouse events.
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

let Input, TriggerLatch, canvas, doc, exits = 0;
const store = new Map();

before(async () => {
  const win = new EventTarget(); win.innerWidth = 1440; win.innerHeight = 900;
  doc = new EventTarget(); doc.pointerLockElement = null; doc.hidden = false;
  doc.exitPointerLock = () => { exits++; doc.pointerLockElement = null; doc.dispatchEvent(new Event('pointerlockchange')); };
  globalThis.window = win; globalThis.document = doc; globalThis.HTMLElement = class {};
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  ({ Input } = await load('/src/core/input.ts'));
  ({ TriggerLatch } = await load('/src/game/trigger.ts'));
});

function makeCanvas() {
  const c = new EventTarget(); c.style = {};
  c.setPointerCapture = () => {};
  c.requestPointerLock = () => { doc.pointerLockElement = c; doc.dispatchEvent(new Event('pointerlockchange')); };
  return c;
}
const mouse = (target, type, button, extra = {}) => {
  const e = new Event(type, { cancelable: true, bubbles: true }); Object.assign(e, { button, ctrlKey: false, ...extra });
  target.dispatchEvent(e); return e;
};
const key = (type, code) => { const e = new Event(type, { cancelable: true }); Object.assign(e, { code, repeat: false, metaKey: false }); window.dispatchEvent(e); return e; };
/** a fresh Input with the pointer already locked (the first click only grabs the pointer) */
function locked() {
  canvas = makeCanvas();
  const inp = new Input(canvas);
  mouse(canvas, 'mousedown', 0); mouse(window, 'mouseup', 0);
  assert.equal(inp.pointerLocked, true, 'the first click takes the pointer');
  inp.endFrame();
  return inp;
}
const frame = (inp) => { const s = { aim: inp.down('aim'), fire: inp.down('fire'), crouch: inp.pressed('crouch'), menu: inp.pressed('menu') }; inp.endFrame(); return s; };

test('right click toggles the sights and keeps the pointer', () => {
  store.clear(); exits = 0;
  const inp = locked();
  assert.equal(inp.holdMode, 'toggle');
  mouse(canvas, 'mousedown', 2); mouse(window, 'mouseup', 2);
  let f = frame(inp); assert.equal(f.aim, true, 'first right click raises the sights');
  f = frame(inp); assert.equal(f.aim, true, 'they stay up with the button released');
  mouse(canvas, 'mousedown', 2); mouse(window, 'mouseup', 2);
  f = frame(inp); assert.equal(f.aim, false, 'the next right click lowers them');
  assert.equal(inp.pointerLocked, true); assert.equal(exits, 0); assert.equal(f.menu, false);
  const cm = mouse(canvas, 'contextmenu', 2);
  assert.equal(cm.defaultPrevented, true, 'no context menu on the canvas');
  const cm2 = mouse(document, 'contextmenu', 2);
  assert.equal(cm2.defaultPrevented, true, 'no context menu anywhere while playing');
  inp.dispose();
});

test('ctrl + click is a right click; a lone ctrl tap still crouches', () => {
  store.clear();
  const inp = locked();
  key('keydown', 'ControlLeft');
  let f = frame(inp); assert.equal(f.crouch, false, 'pressing ctrl does not crouch yet');
  mouse(canvas, 'mousedown', 0, { ctrlKey: true }); mouse(window, 'mouseup', 0, { ctrlKey: true });
  f = frame(inp); assert.equal(f.aim, true, 'ctrl + click raises the sights'); assert.equal(f.fire, false, 'and does not fire');
  key('keyup', 'ControlLeft');
  f = frame(inp); assert.equal(f.crouch, false, 'ctrl used for a click is not a crouch'); assert.equal(f.aim, true);
  key('keydown', 'ControlLeft'); key('keyup', 'ControlLeft');
  f = frame(inp); assert.equal(f.crouch, true, 'a lone tap of ctrl crouches');
  inp.dispose();
});

test('hold mode: the sights follow the button', () => {
  store.clear();
  const inp = locked();
  inp.holdMode = 'hold';
  assert.equal(store.get('ph.hold'), 'hold', 'the choice is saved');
  mouse(canvas, 'mousedown', 2);
  assert.equal(frame(inp).aim, true);
  mouse(window, 'mouseup', 2);
  assert.equal(frame(inp).aim, false);
  inp.dispose();
});

test('a menu (Esc, lost lock) lowers toggled sights', () => {
  store.clear();
  const inp = locked();
  mouse(canvas, 'mousedown', 2); mouse(window, 'mouseup', 2);
  assert.equal(frame(inp).aim, true);
  inp.uiMode = true; inp.uiMode = false;
  assert.equal(frame(inp).aim, false);
  inp.dispose();
});

test('toggled draw: click starts, the next click looses; Esc cancels', () => {
  const t = new TriggerLatch();
  // frames of (down, pressed): click, released, ..., click
  assert.equal(t.step(true, true, true, 'draw'), true, 'click starts the draw');
  assert.equal(t.step(false, false, true, 'draw'), true, 'the draw holds with the button up');
  for (let i = 0; i < 90; i++) assert.equal(t.step(false, false, true, 'draw'), true, 'a full draw holds until loosed');
  assert.equal(t.step(true, true, true, 'draw'), false, 'the next click looses');
  assert.equal(t.step(true, true, true, 'auto'), true, 'click opens automatic fire');
  assert.equal(t.step(false, false, true, 'auto'), true);
  assert.equal(t.step(true, true, true, 'auto'), false, 'the next click stops it');
  assert.equal(t.step(true, true, true, 'charge'), true);
  t.cancel();
  assert.equal(t.step(false, false, true, 'charge'), false, 'cancel lets go without a shot');
  assert.equal(t.step(true, true, true, 'semi'), true, 'a single shot is a plain click');
  assert.equal(t.step(false, false, true, 'semi'), false);
  assert.equal(t.step(true, true, false, 'draw'), true, 'hold mode follows the button');
  assert.equal(t.step(false, false, false, 'draw'), false);
});
