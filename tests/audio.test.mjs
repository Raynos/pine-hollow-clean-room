// The procedural audio: id coverage, and every voice builds without NaN against a mock graph.
// The real loudness figures come from `node scripts/audio-measure.mjs` (a browser render);
// when its "after" results exist, they are checked here too.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { load, unload } from './load.mjs';

after(unload);

// ───────────────────────── a mock Web Audio graph ─────────────────────────
class Param {
  constructor(v = 0) { this.value = v; this.events = 0; }
  check(v, what) { if (!Number.isFinite(v)) throw new Error(`${what}: ${v}`); this.events++; return this; }
  setValueAtTime(v, t) { this.check(v, 'setValueAtTime'); this.check(t, 'time'); return this; }
  linearRampToValueAtTime(v, t) { this.check(v, 'linearRamp'); this.check(t, 'time'); return this; }
  exponentialRampToValueAtTime(v, t) { this.check(v, 'expRamp'); this.check(t, 'time'); if (v <= 0) throw new Error(`expRamp to ${v}`); return this; }
  setTargetAtTime(v, t, k) { this.check(v, 'setTarget'); this.check(t, 'time'); this.check(k, 'timeConstant'); return this; }
  setValueCurveAtTime() { return this; }
  cancelScheduledValues() { return this; }
  cancelAndHoldAtTime() { return this; }
}
let started = 0;
class Node {
  constructor(params = {}) { for (const [k, v] of Object.entries(params)) this[k] = new Param(v); this.outs = 0; }
  connect(to) { if (!to) throw new Error('connect to nothing'); this.outs++; return to; }
  disconnect() {}
}
class Source extends Node {
  start(t = 0) { if (!Number.isFinite(t)) throw new Error(`start ${t}`); started++; }
  stop(t = 0) { if (!Number.isFinite(t)) throw new Error(`stop ${t}`); }
}
function mockContext() {
  return {
    sampleRate: 48000, currentTime: 0, state: 'running', destination: new Node(),
    listener: new Node({ positionX: 0, positionY: 0, positionZ: 0, forwardX: 0, forwardY: 0, forwardZ: -1, upX: 0, upY: 1, upZ: 0 }),
    createGain: () => new Node({ gain: 1 }),
    createBiquadFilter: () => Object.assign(new Node({ frequency: 350, Q: 1, gain: 0, detune: 0 }), { type: 'lowpass' }),
    createOscillator: () => Object.assign(new Source({ frequency: 440, detune: 0 }), { type: 'sine', setPeriodicWave() {} }),
    createBufferSource: () => Object.assign(new Source({ playbackRate: 1, detune: 0 }), { buffer: null, loop: false }),
    createConstantSource: () => new Source({ offset: 1 }),
    createWaveShaper: () => Object.assign(new Node(), { curve: null, oversample: 'none' }),
    createStereoPanner: () => new Node({ pan: 0 }),
    createConvolver: () => Object.assign(new Node(), { buffer: null }),
    createDelay: () => new Node({ delayTime: 0 }),
    createDynamicsCompressor: () => new Node({ threshold: 0, knee: 0, ratio: 1, attack: 0, release: 0 }),
    createChannelMerger: () => new Node(),
    createChannelSplitter: () => new Node(),
    createPanner: () => Object.assign(new Node({ positionX: 0, positionY: 0, positionZ: 0 }), { setPosition() {} }),
    createBuffer: (ch, n) => { const d = Array.from({ length: ch }, () => new Float32Array(n)); return { length: n, numberOfChannels: ch, getChannelData: (c) => d[c] }; },
  };
}

const types = () => load('/src/audio/types.ts');

test('every sfx id has a voice, and every voice has an id', async () => {
  const { SFX_IDS } = await types();
  const { SFX } = await load('/src/audio/audio.ts');
  for (const id of SFX_IDS) assert.ok(SFX[id], `no voice for ${id}`);
  for (const id of Object.keys(SFX)) assert.ok(SFX_IDS.includes(id), `voice ${id} has no id in types.ts`);
  assert.equal(new Set(SFX_IDS).size, SFX_IDS.length, 'duplicate ids');
});

test('every sfx id named by a weapon exists', async () => {
  const { SFX_IDS } = await types();
  const { WEAPONS } = await load('/src/game/data/weapons.ts');
  for (const w of Object.values(WEAPONS)) {
    for (const [k, id] of Object.entries(w.sfx)) assert.ok(SFX_IDS.includes(id), `${w.id}.sfx.${k} = ${id} is not a sound`);
  }
});

test('every enemy archetype has a full voice and every attack kind a wind-up cue', async () => {
  const { CREATURES, VOICE_ROLES, SFX_IDS } = await types();
  const src = readFileSync(new URL('../src/game/types.ts', import.meta.url), 'utf8');
  const line = src.match(/export type Archetype = ([^;]+);/)[1];
  const arch = [...line.matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
  assert.deepEqual([...CREATURES].sort(), arch.sort(), 'CREATURES in src/audio/types.ts must match Archetype');
  for (const a of arch) for (const r of VOICE_ROLES) assert.ok(SFX_IDS.includes(`${a}_${r}`), `${a}_${r}`);
  const { ENEMIES } = await load('/src/game/data/enemies.ts');
  const { cueOf } = await load('/src/audio/combat.ts');
  for (const e of Object.values(ENEMIES)) {
    for (const at of e.attacks) assert.ok(SFX_IDS.includes(cueOf(at.kind)), `${e.id}.${at.id}: ${at.kind}`);
  }
});

test('every voice builds on a mock graph: sources start, no NaN, a finite length', async () => {
  const { SFX_IDS, ENVS } = await types();
  const { SFX } = await load('/src/audio/audio.ts');
  const { Bank } = await load('/src/audio/dsp.ts');
  const ac = mockContext();
  const bank = new Bank(ac);
  for (const id of SFX_IDS) {
    for (const env of ENVS) {
      for (const dist of [0, 60]) {
        started = 0;
        const c = { ac, bank, out: ac.createGain(), t: 0.01, p: 1, env, tail: 1, srcs: [], dist, len: 0.8 };
        let d;
        assert.doesNotThrow(() => { d = SFX[id].f(c); }, `${id} in ${env}`);
        assert.ok(Number.isFinite(d) && d > 0 && d < 30, `${id}: length ${d}`);
        assert.ok(started > 0, `${id}: starts no source (silent)`);
      }
    }
  }
});

test('measured "after": no sound is silent, NaN, or over -1 dBFS at the master', async (t) => {
  const file = new URL('../docs/media/v2/audio/after/measure.json', import.meta.url);
  if (!existsSync(file)) { t.skip('run node scripts/audio-measure.mjs after'); return; }
  const { SFX_IDS } = await types();
  const rows = new Map(JSON.parse(readFileSync(file, 'utf8')).map((r) => [r.name, r]));
  for (const id of SFX_IDS) {
    const r = rows.get(id);
    assert.ok(r, `${id} was not measured: rerun the script`);
    assert.equal(r.nan, 0, `${id} renders NaN`);
    assert.ok(r.peak > -60, `${id} is silent (${r.peak.toFixed(1)} dBFS)`);
  }
  for (const r of rows.values()) assert.ok(r.peak <= -1, `${r.name} peaks at ${r.peak.toFixed(2)} dBFS`);
});

test('riding: gaits by speed, a hoof id for every gait and ground, paired strikes heard as one', async () => {
  const { SFX_IDS } = await types();
  const { gaitOf, hoofGround, hoofFall, RidingAudio } = await load('/src/audio/riding.ts');
  const { audio } = await load('/src/audio/audio.ts');
  const { HORSE_SPEED } = await load('/src/game/mountlogic.ts');
  assert.equal(gaitOf(HORSE_SPEED.walk, HORSE_SPEED), 'walk');
  assert.equal(gaitOf(HORSE_SPEED.trot, HORSE_SPEED), 'trot');
  assert.equal(gaitOf(HORSE_SPEED.gallop, HORSE_SPEED), 'gallop');
  for (const g of ['walk', 'trot', 'gallop']) for (const s of ['ground', 'wood', 'stone', 'water']) assert.ok(SFX_IDS.includes(`hoof_${g}_${s}`));
  assert.equal(hoofGround('wood'), 'wood'); assert.equal(hoofGround('metal'), 'stone'); assert.equal(hoofGround(undefined), 'ground');
  // four hooves of a trot: two diagonal pairs, each landing in the same frame -> two strikes heard
  const heard = [];
  const real = audio.play;
  audio.play = (id, o) => heard.push({ id, o });
  try {
    const r = new RidingAudio();
    const view = { state: 'ridden', inRealm: true, speed: HORSE_SPEED.trot, lean: 0, position: { x: 0, y: 0, z: 0 }, speeds: HORSE_SPEED };
    for (let frame = 0; frame < 40; frame++) {
      if (frame === 0 || frame === 15) { hoofFall('stone', HORSE_SPEED.trot, { x: 0.3, y: 0, z: 0.6 }, false); hoofFall('stone', HORSE_SPEED.trot, { x: -0.3, y: 0, z: -0.6 }, true); }
      r.update(1 / 60, view);
    }
  } finally { audio.play = real; }
  const hooves = heard.filter((h) => h.id.startsWith('hoof_'));
  assert.equal(hooves.length, 2, `heard ${hooves.map((h) => h.id)}`);
  for (const h of hooves) { assert.equal(h.id, 'hoof_trot_stone'); assert.ok(h.o.pos && h.o.volume > 0 && h.o.volume <= 1); }
});

test('riding: the real rig strikes every hoof once a stride at every gait (60 fps)', async () => {
  // Front hooves at a gallop used to lose 40-60% of their strikes (see scripts/mount-hoofbeats.mjs).
  const { Mount } = await load('/src/game/mount.ts');
  const { MOUNTS } = await load('/src/game/data/mounts.ts');
  const { setHoofWater } = await load('/src/audio/riding.ts');
  const horse = MOUNTS.find((m) => m.id === 'horse');
  const strides = 20, dt = 1 / 60;
  try {
    for (const [i, gait] of ['walk', 'trot', 'gallop'].entries()) {
      const floor = { point: { y: 0 }, normal: { x: 0, y: 1, z: 0 }, tag: 'ground' };
      const mount = new Mount({ physics: { raycast: () => floor } }, { body: { grounded: false } }, horse);
      mount.state = 'ridden'; mount.speed = horse.speeds[gait];
      const per = Math.round(horse.strides[i] / mount.speed / dt);
      let n = 0;
      setHoofWater(() => { n++; return false; });  // called once per strike, before merging
      for (let f = 0; f < per * (strides + 1); f++) {
        if (f === per) n = 0;                       // one stride to settle
        mount.position.z -= mount.speed * dt; mount.draw(dt);
      }
      assert.ok(Math.abs(n - 4 * strides) <= 2, `${gait}: ${n} strikes in ${strides} strides`);
    }
  } finally { setHoofWater(() => false); }
});

test('doors: the creak lasts the swing, heavy doors sound lower, a flung door bangs, the latch clicks', async () => {
  const { swingTime, doorSwing, doorShut, FLING } = await load('/src/audio/doors.ts');
  const { SWING } = await load('/src/world/swing.ts');
  const { audio } = await load('/src/audio/audio.ts');
  const open = swingTime(0, SWING.open), shut = swingTime(SWING.open, 0);
  assert.ok(open > 0.2 && open < 2 && shut > open && shut < 4, `swing ${open} / ${shut} s`);
  const heard = [];
  const real = audio.play, speed = audio.listenerSpeed;
  audio.play = (id, o) => heard.push({ id, o });
  try {
    const at = { x: 0, y: 1, z: 0 };
    doorSwing('cabin:door', at, true); doorSwing('cabin:door', at, false); doorShut('cabin:door', at);
    doorSwing('mill:door', at, true);
    audio.listenerSpeed = FLING + 1; doorSwing('cabin:door', at, true);
  } finally { audio.play = real; audio.listenerSpeed = speed; }
  assert.deepEqual(heard.map((h) => h.id), ['door_creak', 'door_creak', 'door_latch', 'door_creak', 'door_creak', 'door_slam_soft']);
  assert.ok(Math.abs(heard[0].o.len - open) < 1e-9 && Math.abs(heard[1].o.len - shut) < 1e-9);
  assert.ok(heard[3].o.pitch < heard[0].o.pitch, 'the mill door is heavier');
  assert.ok(heard[5].o.delay > 0, 'the bang comes as the leaf reaches its stop');
});

test("the hunter's body: footsteps by surface, landings by fall, gear on a sprint start and stop", async () => {
  const { footSurfaceOf, footstepOf, landing, BodyAudio } = await load('/src/audio/body.ts');
  const { audio } = await load('/src/audio/audio.ts');
  assert.equal(footSurfaceOf('wood'), 'wood'); assert.equal(footSurfaceOf('metal'), 'stone'); assert.equal(footSurfaceOf('leaf'), 'ground');
  assert.equal(footstepOf('wood'), 'footstep_wood'); assert.equal(footstepOf('water'), 'footstep_water');
  // a fall from h metres lands at sqrt(2 g h)
  const at = (h) => landing(Math.sqrt(2 * 9.81 * h));
  assert.equal(at(0.3).id, 'land_soft'); assert.equal(at(5).id, 'land_hard');
  let prev = 0;
  // land_hard is mixed 8 dB over land_soft (scripts/audio-mix.mjs): compare what is heard
  for (const h of [0.2, 0.5, 1, 2, 3, 4, 6]) {
    const { id, volume } = at(h), heardAs = volume * (id === 'land_hard' ? 2.5 : 1);
    assert.ok(heardAs >= prev && volume <= 1, `fall ${h} m: ${id} at ${volume}`); prev = heardAs;
  }
  const heard = [];
  const real = audio.play;
  audio.play = (id) => heard.push(id);
  try {
    const b = new BodyAudio();
    for (let i = 0; i < 60; i++) b.update(1 / 60, false, 3);   // walking
    for (let i = 0; i < 90; i++) b.update(1 / 60, true, 6);    // a run of 1.5 s
    for (let i = 0; i < 30; i++) b.update(1 / 60, false, 2);
    for (let i = 0; i < 10; i++) b.update(1 / 60, true, 6);    // a short burst: no settle after it
    for (let i = 0; i < 10; i++) b.update(1 / 60, false, 2);
  } finally { audio.play = real; }
  assert.deepEqual(heard, ['sprint_start', 'sprint_stop', 'sprint_start']);
});

// the mix, as measured (scripts/audio-measure.mjs after; levels set by scripts/audio-mix.mjs)
function measured(t) {
  const file = new URL('../docs/media/v2/audio/after/measure.json', import.meta.url);
  if (!existsSync(file)) { t.skip('run node scripts/audio-measure.mjs after'); return null; }
  return new Map(JSON.parse(readFileSync(file, 'utf8')).map((r) => [r.name, r]));
}

test("mix: the player's rifle is the loudest sound effect, and music sits well under it", async (t) => {
  const rows = measured(t);
  if (!rows) return;
  const { SFX_IDS } = await types();
  const rifle = rows.get('rifle_fire').lufsM;
  for (const id of SFX_IDS) {
    const r = rows.get(id);
    if (r) assert.ok(r.lufsM <= rifle + 0.75, `${id} (${r.lufsM.toFixed(1)} LUFS-M) is louder than rifle_fire (${rifle.toFixed(1)})`);
  }
  for (const r of rows.values()) {
    if (r.group === 'music') assert.ok(r.lufsM <= rifle - 8, `${r.name} (${r.lufsM.toFixed(1)}) is within 8 dB of the rifle`);
    if (r.group === 'ambience') assert.ok(r.lufsM <= rifle - 10, `${r.name} (${r.lufsM.toFixed(1)}) is within 10 dB of the rifle`);
  }
});

test('mix: interface clicks are quiet and within 3 dB of each other', (t) => {
  const rows = measured(t);
  if (!rows) return;
  const clicks = ['ui_open', 'ui_close', 'ui_error', 'coin', 'loot_common'].map((id) => rows.get(id).lufsM);
  assert.ok(Math.max(...clicks) - Math.min(...clicks) <= 3, `clicks spread ${clicks.map((x) => x.toFixed(1))}`);
  for (const m of clicks) assert.ok(m <= -28, `a click at ${m.toFixed(1)} LUFS-M`);
});

test('mix: each wind-up cue stands out of a fight in some octave band', (t) => {
  const rows = measured(t);
  if (!rows) return;
  const bed = rows.get('cue:bed');
  for (const k of ['melee', 'charge', 'ranged', 'slam']) {
    const r = rows.get(`cue:${k}+bed`);
    let rise = -99;
    for (let i = 0; i < bed.winBands.length; i++) rise = Math.max(rise, r.winBands[i] - bed.winBands[i]);
    assert.ok(rise >= 6, `windup_${k} rises only ${rise.toFixed(1)} dB over the fight`);
  }
});

test('a simultaneous mob attack is capped while the tells and menu stay audible', async () => {
  const {AudioEngine} = await load('/src/audio/audio.ts');
  const {CREATURES} = await types();
  const ac = mockContext(), engine = AudioEngine.offline(ac);
  const pos = {x:1, y:0, z:-4};
  for (const c of CREATURES) engine.play(c + '_attack', {pos});
  assert.equal(engine.voices.length, 4);
  engine.play('windup_melee', {pos});
  assert.equal(engine.voices.length, 5);
  ac.currentTime += 0.05;
  engine.play('king_attack', {pos});
  assert.equal(engine.voices.length, 6);
  engine.setPaused(true);
  assert.equal(engine.worldBus.gain.value, 0);
  engine.play('rifle_fire'); engine.play('quest_complete');
  assert.equal(engine.voices.at(-1).id, 'quest_complete');
  assert.equal(engine.voices.length, 7);
  engine.setPaused(false);
  assert.equal(engine.worldBus.gain.value, 1);
  engine.play('rifle_fire'); assert.equal(engine.voices.at(-1).id, 'rifle_fire');
  engine.dispose();
});
