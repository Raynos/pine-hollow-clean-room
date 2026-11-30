// Audition page for the procedural audio engine: /src/audio/demo.html
import audio, { ENVS, LOOP_IDS, MUSIC_STATES, SFX_IDS, type AmbienceParams, type LoopId, type SfxId, type Vec3 } from './audio';

const app = document.getElementById('app') as HTMLElement;
const stateEl = document.getElementById('state') as HTMLElement;

let positional = false;
let distance = 10;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}

function section(title: string): HTMLElement {
  const s = el('section', undefined, app);
  el('h2', title, s);
  return el('div', undefined, s);
}

function randomPos(): Vec3 {
  const a = Math.random() * Math.PI * 2;
  return { x: Math.sin(a) * distance, y: 0, z: -Math.cos(a) * distance };
}

function play(id: SfxId): void {
  audio.unlock();
  audio.play(id, positional ? { pos: randomPos() } : undefined);
}

document.addEventListener('pointerdown', () => audio.unlock(), { capture: true });

// ── controls ──
const ctl = section('Controls');
ctl.className = 'row';
const posLabel = el('label', undefined, ctl);
const posBox = el('input', undefined, posLabel); posBox.type = 'checkbox';
posLabel.append('positional (random bearing)');
posBox.onchange = () => { positional = posBox.checked; };
const dl = el('label', 'distance', ctl);
const dr = el('input', undefined, dl); dr.type = 'range'; dr.min = '1'; dr.max = '120'; dr.value = '10';
const dv = el('span', '10 m', dl);
dr.oninput = () => { distance = Number(dr.value); dv.textContent = `${distance} m`; };
const rapid = el('button', 'AR burst (10 rps × 2 s)', ctl);
rapid.onclick = () => {
  audio.unlock();
  for (let i = 0; i < 20; i++) setTimeout(() => audio.play('ar_fire', positional ? { pos: randomPos() } : undefined), i * 100);
};

// ── environments ──
const envRow = section('Environment (reverb, echo, ambience bed)');
envRow.className = 'grid';
const envBtns: HTMLButtonElement[] = [];
for (const e of ENVS) {
  const b = el('button', e, envRow);
  envBtns.push(b);
  if (e === 'forest') b.classList.add('on');
  b.onclick = () => { audio.unlock(); audio.setEnvironment(e); envBtns.forEach((x) => x.classList.toggle('on', x === b)); };
}

// ── ambience params ──
const amb = section('Ambience params');
amb.className = 'row';
const ambKeys: (keyof AmbienceParams)[] = ['rain', 'wind', 'water', 'fire', 'height', 'danger'];
for (const k of ambKeys) {
  const l = el('label', k, amb);
  const r = el('input', undefined, l); r.type = 'range'; r.min = '0'; r.max = '1'; r.step = '0.01';
  r.value = k === 'wind' ? '0.5' : '0';
  r.oninput = () => { audio.unlock(); audio.setAmbienceParams({ [k]: Number(r.value) }); };
}

// ── volumes ──
const vol = section('Volumes (persisted)');
vol.className = 'row';
for (const k of ['master', 'sfx', 'music', 'ambience'] as const) {
  const l = el('label', k, vol);
  const r = el('input', undefined, l); r.type = 'range'; r.min = '0'; r.max = '1'; r.step = '0.01';
  r.value = String(audio.volumes[k]);
  r.oninput = () => audio.setVolumes({ [k]: Number(r.value) });
}

// ── music ──
const mus = section('Music');
mus.className = 'grid';
const musBtns: HTMLButtonElement[] = [];
for (const m of MUSIC_STATES) {
  const b = el('button', m, mus);
  musBtns.push(b);
  if (m === 'none') b.classList.add('on');
  b.onclick = () => { audio.unlock(); audio.music(m); musBtns.forEach((x) => x.classList.toggle('on', x === b)); };
}

// ── loops ──
const lp = section('Loops (toggle)');
lp.className = 'grid';
const SPEED: ReadonlySet<LoopId> = new Set<LoopId>(['cart_run', 'lift_run', 'zipline_run', 'mill_wheel']);
for (const id of LOOP_IDS) {
  const b = el('button', id, lp);
  let on = false;
  b.onclick = () => {
    audio.unlock();
    on = !on;
    b.classList.toggle('on', on);
    if (on) audio.loop(id, `demo:${id}`, positional ? { pos: randomPos() } : undefined);
    else audio.stopLoop(`demo:${id}`, 0.6);
  };
  if (SPEED.has(id)) {
    const r = el('input', undefined, lp); r.type = 'range'; r.min = '0.3'; r.max = '2'; r.step = '0.01'; r.value = '1';
    r.title = `${id} speed`;
    r.oninput = () => audio.updateLoop(`demo:${id}`, { pitch: Number(r.value) });
  }
}

// ── sfx groups ──
const GROUPS: [string, number, number][] = [
  ['Weapons', 0, SFX_IDS.indexOf('arrow_fly')],
  ['Projectiles / impacts', SFX_IDS.indexOf('arrow_fly'), SFX_IDS.indexOf('footstep_ground')],
  ['Player', SFX_IDS.indexOf('footstep_ground'), SFX_IDS.indexOf('wolf_growl')],
  ['Creatures', SFX_IDS.indexOf('wolf_growl'), SFX_IDS.indexOf('lift_start')],
  ['World / rides', SFX_IDS.indexOf('lift_start'), SFX_IDS.indexOf('ui_tap')],
  ['UI / progression', SFX_IDS.indexOf('ui_tap'), SFX_IDS.length],
];
for (const [title, a, b] of GROUPS) {
  const g = section(title);
  g.className = 'grid';
  for (const id of SFX_IDS.slice(a, b)) el('button', id, g).onclick = () => play(id);
}

// ── frame loop ──
const origin = { x: 0, y: 0, z: 0 }, fwd = { x: 0, y: 0, z: -1 }, up = { x: 0, y: 1, z: 0 };
let lastT = performance.now();
function frame(t: number): void {
  const dt = (t - lastT) / 1000;
  lastT = t;
  audio.setListener(origin, fwd, up);
  audio.update(dt);
  stateEl.textContent = audio.ready ? 'running' : 'locked — tap to unlock';
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
