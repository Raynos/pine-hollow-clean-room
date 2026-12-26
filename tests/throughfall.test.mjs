import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { load, unload } from './load.mjs';

after(unload);
const { Throughfall } = await load('/src/audio/throughfall.ts');

function graph(x = 2) {
  const voices = [], sources = [];
  const param = () => ({ setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect(to) { this.out = to; } });
  const source = () => {
    const s = { ...node(), frequency: param(), playbackRate: param(),
      start(t) { this.begin = t; }, stop(t) { this.end = t; } };
    sources.push(s);
    return s;
  };
  const ac = {
    currentTime: 1, state: 'running',
    createStereoPanner: () => ({ ...node(), pan: param() }),
    createGain: () => ({ gain: param(), connect(to) { if (to.pan) voices.push({ bus: to.out, pan: to.pan.value, level: this.gain.value }); } }),
    createBiquadFilter: () => ({ ...node(), frequency: param(), Q: param() }),
    createBufferSource: source, createOscillator: source,
  };
  const sound = new Throughfall({ ac, noise: () => ({}) }, 'ambience', 'sfx');
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(Array(4).fill([x, 0, 0]).flat(), 3));
  geometry.setAttribute('drop', new Float32BufferAttribute([0, 1, 2, 3].flatMap(k => [0, 0, 0.3, k]), 4));
  const frame = { geometry, time: 2.7 * 0.81 + 0.005, dripping: 1, soil: 1, step: 0, exposure: 1,
    listener: { x: 0, y: 1, z: 0 }, feet: { x: 0, y: 0, z: 0 }, forward: { x: 0, y: 0, z: -1 } };
  const tick = (changes = {}, volumes = {}, dt = 1/60) =>
    sound.update(dt, { ...frame, ...changes }, { master: 1, sfx: 1, ambience: 1, ...volumes });
  return { ac, tick, frame, voices, sources };
}

test('a landing uses the listener right axis, distance and ambience bus', () => {
  const near = graph(), far = graph(-7);
  near.tick({}, { sfx: 0 });
  far.tick();
  assert.equal(near.voices[0].bus, 'ambience');
  assert.ok(near.voices[0].pan > 0 && far.voices[0].pan < 0);
  assert.ok(near.voices[0].level > far.voices[0].level);
  near.tick();
  assert.equal(near.sources.length, 2);
  for (const s of near.sources) assert.ok(s.begin >= 1 && s.end > s.begin && s.end < 1.1);
});

test('no missed impacts replay after a hitch, or outside active geometry', () => {
  const { tick, frame, voices } = graph();
  tick({ time: frame.time - 0.01 });
  tick({ time: frame.time + 0.2 }, {}, 3);
  tick({ dripping: 0.1 });
  frame.geometry.setDrawRange(0, 0);
  tick();
  assert.equal(voices.length, 0);
});

test('boot follows step and soil after dripping stops, alternating across the SFX bus', () => {
  const { tick, voices, sources } = graph();
  tick({ step: 1, soil: 0.5 }, { ambience: 0 });
  tick({ step: 0.5, dripping: 0 });
  assert.deepEqual(voices.map(v => v.bus), ['sfx', 'sfx']);
  assert.ok(voices[0].pan * voices[1].pan < 0);
  assert.deepEqual(voices.map(v => v.level), [0.5, 0.5]);
  for (const s of sources) assert.ok(s.end > s.begin && s.end < 1.19);
});

test('pause, shelter, distance, dry ground, suspension and mutes spawn no voices', () => {
  const { tick, ac, sources } = graph();
  tick({ step: 1 }, {}, 0);
  tick({ step: 1, exposure: 0 });
  tick({ step: 1, listener: { x: 0, y: 40, z: 0 } });
  tick({ step: 1, dripping: 0, soil: 0 });
  tick({ step: 1 }, { master: 0 });
  tick({ step: 1 }, { ambience: 0, sfx: 0 });
  ac.state = 'suspended';
  tick({ step: 1 });
  assert.equal(sources.length, 0);
});
