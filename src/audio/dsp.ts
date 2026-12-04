// Low-level synthesis toolkit: cached buffers/curves/IRs and small voice-building helpers.
// Every helper schedules on AudioContext time and always schedules its own stop().
import type { Env } from './types';

export type Color = 'white' | 'pink' | 'brown';

export const rand = (a: number, b: number): number => a + Math.random() * (b - a);
export const chance = (p: number): boolean => Math.random() < p;
export const pick = <T>(arr: readonly T[]): T => arr[(Math.random() * arr.length) | 0];
export const mtof = (m: number): number => 440 * Math.pow(2, (m - 69) / 12);
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Generated impulse-response description. */
export interface IRSpec {
  dur: number;      // buffer length (s)
  decay: number;    // ~RT60 (s)
  pre: number;      // pre-delay (s)
  damp: number;     // how quickly highs die (higher = darker tail)
  bright: number;   // initial one-pole coefficient 0..1 (1 = full band)
  early: number;    // number of discrete early reflections
  spread: number;   // window for early reflections (s)
  density: number;  // 0..1 (low = sparse flutter, e.g. tree trunks outdoors)
}

export class Bank {
  private nb: Partial<Record<Color, AudioBuffer>> = {};
  private curves = new Map<number, Float32Array<ArrayBuffer>>();
  private irs = new Map<string, AudioBuffer>();
  constructor(readonly ac: BaseAudioContext) {}

  noise(color: Color): AudioBuffer {
    const hit = this.nb[color];
    if (hit) return hit;
    const sr = this.ac.sampleRate;
    const n = Math.floor(sr * 3);
    const buf = this.ac.createBuffer(1, n, sr);
    const d = buf.getChannelData(0);
    if (color === 'white') {
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } else if (color === 'pink') {
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
        b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
        b6 = w * 0.115926;
      }
    } else {
      let last = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.5;
      }
    }
    // crossfade the loop seam
    const f = Math.floor(sr * 0.01);
    for (let i = 0; i < f; i++) {
      const k = i / f;
      d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k;
    }
    this.nb[color] = buf;
    return buf;
  }

  /** Soft-clip (tanh) transfer curve, cached by quantised drive. */
  curve(drive: number): Float32Array<ArrayBuffer> {
    const key = Math.round(drive * 2) / 2;
    const hit = this.curves.get(key);
    if (hit) return hit;
    const n = 1024;
    const c = new Float32Array(n);
    const k = Math.max(0.5, key);
    const norm = Math.tanh(k);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      c[i] = Math.tanh(k * x) / norm;
    }
    this.curves.set(key, c);
    return c;
  }

  ir(key: string, s: IRSpec): AudioBuffer {
    const hit = this.irs.get(key);
    if (hit) return hit;
    const sr = this.ac.sampleRate;
    const n = Math.max(1, Math.floor(sr * s.dur));
    const buf = this.ac.createBuffer(2, n, sr);
    const pre = Math.floor(s.pre * sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      const dens = Math.max(0.01, s.density);
      const comp = 1 / Math.sqrt(dens);
      for (let i = pre; i < n; i++) {
        const tt = (i - pre) / sr;
        const amp = Math.exp((-6.9 * tt) / s.decay);
        const w = dens >= 1 || Math.random() < dens ? (Math.random() * 2 - 1) * comp : 0;
        const k = Math.max(0.015, s.bright * Math.exp(-tt * s.damp * 3));
        lp += k * (w - lp);
        const gainComp = Math.pow(k / (2 - k), -0.25);
        d[i] = lp * amp * gainComp;
      }
      // early reflections
      for (let e = 0; e < s.early; e++) {
        const at = pre + Math.floor(Math.random() * s.spread * sr);
        if (at >= n) continue;
        const a = (1 - e / (s.early + 1)) * (Math.random() < 0.5 ? -1 : 1) * 0.9;
        d[at] += a;
        if (at + 1 < n) d[at + 1] += a * 0.5;
      }
      const fi = Math.min(n, Math.floor(sr * 0.002));
      for (let i = 0; i < fi; i++) d[pre + i] *= i / fi;
      const fo = Math.min(n, Math.floor(sr * 0.05));
      for (let i = 0; i < fo; i++) d[n - 1 - i] *= i / fo;
    }
    this.irs.set(key, buf);
    return buf;
  }
}

/** Per-voice synthesis context. `p` is a pitch multiplier applied by noise/osc/modal/fm helpers. */
export interface Ctx {
  ac: BaseAudioContext;
  bank: Bank;
  out: AudioNode;
  t: number;
  p: number;
  env: Env;
  tail: number;
  srcs: AudioScheduledSourceNode[];
  /** metres from the listener (0: the player's own sound) */
  dist?: number;
  /** wanted length (s) for stretchable cues such as wind-ups; 0 or absent: the voice's own */
  len?: number;
}

const FLOOR = 0.0001;

/** Attack / hold / exponential decay envelope. Returns end time. */
export function env(param: AudioParam, t: number, a: number, peak: number, d: number, hold = 0): number {
  const pk = Math.max(peak, FLOOR * 2);
  param.setValueAtTime(FLOOR, t);
  if (a > 0) param.linearRampToValueAtTime(pk, t + a);
  else param.setValueAtTime(pk, t);
  if (hold > 0) param.setValueAtTime(pk, t + a + hold);
  param.exponentialRampToValueAtTime(FLOOR, t + a + hold + Math.max(0.005, d));
  return t + a + hold + Math.max(0.005, d);
}

/** Linear keyframe contour, evenly spaced over dur. */
export function contour(param: AudioParam, t: number, dur: number, vals: readonly number[], mul = 1): void {
  param.setValueAtTime(vals[0] * mul, t);
  const n = vals.length - 1;
  for (let i = 1; i <= n; i++) param.linearRampToValueAtTime(vals[i] * mul, t + (dur * i) / n);
}

const isParam = (x: AudioNode | AudioParam): x is AudioParam => !('connect' in x);

/** Connect a node to either another node or an AudioParam. */
export function link(from: AudioNode, to: AudioNode | AudioParam): void {
  if (isParam(to)) from.connect(to);
  else from.connect(to);
}

export function gain(c: { ac: BaseAudioContext }, v: number, to?: AudioNode | AudioParam): GainNode {
  const g = c.ac.createGain();
  g.gain.value = v;
  if (to) link(g, to);
  return g;
}

export function bq(c: { ac: BaseAudioContext }, type: BiquadFilterType, f: number, q = 0.707, to?: AudioNode): BiquadFilterNode {
  const b = c.ac.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  if (to) b.connect(to);
  return b;
}

export function shaper(c: { ac: BaseAudioContext; bank: Bank }, drive: number, to?: AudioNode): WaveShaperNode {
  const w = c.ac.createWaveShaper();
  w.curve = c.bank.curve(drive);
  w.oversample = '2x';
  if (to) w.connect(to);
  return w;
}

export function panner(c: { ac: BaseAudioContext }, pan: number, to: AudioNode): AudioNode {
  const ac = c.ac as AudioContext;
  if (typeof ac.createStereoPanner !== 'function') return to;
  const p = ac.createStereoPanner();
  p.pan.value = clamp(pan, -1, 1);
  p.connect(to);
  return p;
}

/** Looping noise source started at t (random offset), stopped at stop (if given). */
export function nsrc(c: { ac: BaseAudioContext; bank: Bank; srcs?: AudioScheduledSourceNode[] }, color: Color, t: number, stop?: number, rate = 1): AudioBufferSourceNode {
  const s = c.ac.createBufferSource();
  s.buffer = c.bank.noise(color);
  s.loop = true;
  s.playbackRate.value = rate;
  s.start(t, Math.random() * 2.8);
  if (stop !== undefined) s.stop(stop);
  if (c.srcs) c.srcs.push(s);
  return s;
}

export interface NoiseOpts {
  t?: number; dur: number; a?: number; hold?: number; g: number;
  color?: Color; rate?: number;
  type?: BiquadFilterType; f?: number; f2?: number; q?: number; sweep?: number;
  hp?: number; lp?: number; drive?: number; to?: AudioNode;
}

/** Filtered noise burst with envelope. Filter freqs scaled by c.p. */
export function noise(c: Ctx, o: NoiseOpts): GainNode {
  const t = c.t + (o.t ?? 0);
  const a = o.a ?? 0.002;
  const hold = o.hold ?? 0;
  const end = t + a + hold + o.dur;
  const s = nsrc(c, o.color ?? 'white', t, end + 0.03, o.rate ?? 1);
  const eg = c.ac.createGain();
  let node: AudioNode = s;
  if (o.type && o.f) {
    const b = bq(c, o.type, o.f * c.p, o.q ?? 0.707);
    if (o.f2) {
      b.frequency.setValueAtTime(o.f * c.p, t);
      b.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2 * c.p), t + (o.sweep ?? a + hold + o.dur));
    }
    node.connect(b); node = b;
  }
  if (o.hp) { const h = bq(c, 'highpass', o.hp * c.p); node.connect(h); node = h; }
  if (o.lp) { const l = bq(c, 'lowpass', o.lp * c.p); node.connect(l); node = l; }
  if (o.drive) { const w = shaper(c, o.drive); node.connect(w); node = w; }
  node.connect(eg);
  env(eg.gain, t, a, o.g, o.dur, hold);
  eg.connect(o.to ?? c.out);
  return eg;
}

export interface OscOpts {
  t?: number; type?: OscillatorType; f: number; f2?: number; glide?: number; exp?: boolean;
  pts?: readonly number[]; // frequency contour (multiplied by p), spread over glide||dur
  dur: number; a?: number; hold?: number; g: number; detune?: number;
  lp?: number; lp2?: number; q?: number; hp?: number; bp?: number; bpq?: number;
  vib?: number; vibDepth?: number; drive?: number; to?: AudioNode;
}

/** Oscillator voice with pitch glide / contour, optional filters, vibrato and drive. */
export function osc(c: Ctx, o: OscOpts): OscillatorNode {
  const t = c.t + (o.t ?? 0);
  const a = o.a ?? 0.003;
  const hold = o.hold ?? 0;
  const total = a + hold + o.dur;
  const end = t + total;
  const s = c.ac.createOscillator();
  s.type = o.type ?? 'sine';
  const f = o.f * c.p;
  if (o.pts) contour(s.frequency, t, o.glide ?? total, o.pts, c.p);
  else {
    s.frequency.setValueAtTime(f, t);
    if (o.f2 !== undefined) {
      const gt = t + (o.glide ?? total);
      if (o.exp === false) s.frequency.linearRampToValueAtTime(o.f2 * c.p, gt);
      else s.frequency.exponentialRampToValueAtTime(Math.max(1, o.f2 * c.p), gt);
    }
  }
  if (o.detune) s.detune.value = o.detune;
  if (o.vib) {
    const l = c.ac.createOscillator();
    l.frequency.value = o.vib;
    const lg = gain(c, f * (o.vibDepth ?? 0.01), s.frequency);
    l.connect(lg);
    l.start(t); l.stop(end + 0.03); c.srcs.push(l);
  }
  let node: AudioNode = s;
  if (o.hp) { const h = bq(c, 'highpass', o.hp * c.p); node.connect(h); node = h; }
  if (o.bp) { const h = bq(c, 'bandpass', o.bp * c.p, o.bpq ?? 1); node.connect(h); node = h; }
  if (o.lp) {
    const l = bq(c, 'lowpass', o.lp * c.p, o.q ?? 0.707);
    if (o.lp2) {
      l.frequency.setValueAtTime(o.lp * c.p, t);
      l.frequency.exponentialRampToValueAtTime(Math.max(30, o.lp2 * c.p), end);
    }
    node.connect(l); node = l;
  }
  if (o.drive) { const w = shaper(c, o.drive); node.connect(w); node = w; }
  const eg = c.ac.createGain();
  node.connect(eg);
  env(eg.gain, t, a, o.g, o.dur, hold);
  eg.connect(o.to ?? c.out);
  s.start(t); s.stop(end + 0.03); c.srcs.push(s);
  return s;
}

export interface ModalOpts {
  t?: number; f: number; r: readonly number[]; d: readonly number[]; gs?: readonly number[];
  g: number; a?: number; to?: AudioNode; spread?: number;
}

/** Bank of exponentially decaying sine partials (bells, metal, wood, glass). Returns longest decay. */
export function modal(c: Ctx, o: ModalOpts): number {
  const t = c.t + (o.t ?? 0);
  let longest = 0;
  for (let i = 0; i < o.r.length; i++) {
    const s = c.ac.createOscillator();
    const jitter = o.spread ? 1 + rand(-o.spread, o.spread) : 1;
    s.frequency.value = o.f * o.r[i] * c.p * jitter;
    const eg = c.ac.createGain();
    const d = o.d[i] ?? o.d[o.d.length - 1];
    const end = env(eg.gain, t, o.a ?? 0.001, o.g * (o.gs ? o.gs[i] ?? 0.3 : 1 / (i + 1)), d);
    s.connect(eg); eg.connect(o.to ?? c.out);
    s.start(t); s.stop(end + 0.03); c.srcs.push(s);
    longest = Math.max(longest, d);
  }
  return longest;
}

export interface FmOpts {
  t?: number; f: number; f2?: number; ratio: number; index: number; index2?: number;
  dur: number; a?: number; hold?: number; g: number; type?: OscillatorType; to?: AudioNode;
}

/** 2-operator FM tone (metallic rings, crystal tones, chirps). */
export function fm(c: Ctx, o: FmOpts): void {
  const t = c.t + (o.t ?? 0);
  const a = o.a ?? 0.002;
  const end = t + a + (o.hold ?? 0) + o.dur;
  const car = c.ac.createOscillator();
  car.type = o.type ?? 'sine';
  const mod = c.ac.createOscillator();
  const f = o.f * c.p;
  car.frequency.setValueAtTime(f, t);
  mod.frequency.setValueAtTime(f * o.ratio, t);
  if (o.f2) {
    car.frequency.exponentialRampToValueAtTime(o.f2 * c.p, end);
    mod.frequency.exponentialRampToValueAtTime(o.f2 * c.p * o.ratio, end);
  }
  const mg = c.ac.createGain();
  mg.gain.setValueAtTime(o.index * f, t);
  mg.gain.exponentialRampToValueAtTime(Math.max(0.01, (o.index2 ?? o.index * 0.1) * f), end);
  mod.connect(mg); mg.connect(car.frequency);
  const eg = c.ac.createGain();
  env(eg.gain, t, a, o.g, o.dur, o.hold ?? 0);
  car.connect(eg); eg.connect(o.to ?? c.out);
  car.start(t); mod.start(t); car.stop(end + 0.03); mod.stop(end + 0.03);
  c.srcs.push(car, mod);
}

/** Very short band-limited transient. */
export function click(c: Ctx, t: number, g: number, f = 3000, q = 1, dur = 0.012, to?: AudioNode): void {
  noise(c, { t, dur, a: 0.0005, g, type: 'bandpass', f, q, to });
}

export interface VoiceOpts {
  t?: number; dur: number; a?: number; g: number;
  f0: readonly number[];                    // pitch contour (Hz)
  fmt: readonly (readonly number[])[];      // formant contour: [[F1,F2,F3], ...]
  breath?: number; rough?: number; roughRate?: number; drive?: number; q?: number;
  type?: OscillatorType; to?: AudioNode; vib?: number;
}

/** Source-filter vocal synth: saw + breath noise through 3 formant bandpasses. */
export function voice(c: Ctx, o: VoiceOpts): void {
  const t = c.t + (o.t ?? 0);
  const a = o.a ?? 0.05;
  const end = t + a + o.dur;
  const src = c.ac.createOscillator();
  src.type = o.type ?? 'sawtooth';
  contour(src.frequency, t, a + o.dur, o.f0, c.p);
  if (o.vib) {
    const l = c.ac.createOscillator(); l.frequency.value = rand(4.5, 6.5);
    const lg = gain(c, o.vib, src.detune); l.connect(lg);
    l.start(t); l.stop(end + 0.03); c.srcs.push(l);
  }
  const mix = gain(c, 1);
  src.connect(mix);
  if (o.breath) {
    const n = nsrc(c, 'pink', t, end + 0.03);
    n.connect(gain(c, o.breath, mix));
  }
  let pre: AudioNode = mix;
  if (o.rough) {
    const am = gain(c, 1 - o.rough * 0.5);
    const l = c.ac.createOscillator(); l.type = 'square';
    l.frequency.value = o.roughRate ?? rand(28, 45);
    const lg = gain(c, o.rough * 0.5, am.gain); l.connect(lg);
    l.start(t); l.stop(end + 0.03); c.srcs.push(l);
    mix.connect(am); pre = am;
  }
  const eg = c.ac.createGain();
  const fg = [1, 0.55, 0.28];
  const sum = gain(c, 1);
  for (let k = 0; k < 3; k++) {
    const b = bq(c, 'bandpass', o.fmt[0][k], o.q ?? (6 + k * 3));
    const vals: number[] = [];
    for (let i = 0; i < o.fmt.length; i++) vals.push(o.fmt[i][k] * Math.sqrt(c.p));
    contour(b.frequency, t, a + o.dur, vals);
    pre.connect(b);
    b.connect(gain(c, fg[k] * (o.q ? 1 : 3), sum));
  }
  let node: AudioNode = sum;
  if (o.drive) { const w = shaper(c, o.drive); node.connect(w); node = w; }
  node.connect(eg);
  env(eg.gain, t, a, o.g, o.dur * 0.35, o.dur * 0.65);
  eg.connect(o.to ?? c.out);
  src.start(t); src.stop(end + 0.03); c.srcs.push(src);
}

/** Pulse-train friction creak: low-rate saw through a resonant band (doors, ropes, trunks). */
export function creak(c: Ctx, o: { t?: number; dur: number; rate: readonly number[]; f: number; q?: number; g: number; to?: AudioNode }): void {
  const t = c.t + (o.t ?? 0);
  const end = t + o.dur;
  const s = c.ac.createOscillator();
  s.type = 'sawtooth';
  contour(s.frequency, t, o.dur, o.rate);
  const b1 = bq(c, 'bandpass', o.f * c.p, o.q ?? 9);
  const b2 = bq(c, 'bandpass', o.f * 2.3 * c.p, (o.q ?? 9) * 0.8);
  const eg = c.ac.createGain();
  s.connect(b1); s.connect(b2);
  b1.connect(eg); b2.connect(gain(c, 0.5, eg));
  const pk = o.g * 4; // resonant bandpass of a sparse pulse train is quiet: make up gain
  eg.gain.setValueAtTime(FLOOR, t);
  eg.gain.linearRampToValueAtTime(pk, t + o.dur * 0.2);
  eg.gain.setValueAtTime(pk, t + o.dur * 0.7);
  eg.gain.exponentialRampToValueAtTime(FLOOR, end);
  eg.connect(o.to ?? c.out);
  s.start(t); s.stop(end + 0.03); c.srcs.push(s);
}

/** One-shot sound definition. `f` builds the voice into c.out and returns its duration (s). */
export interface SfxDef {
  f: (c: Ctx) => number;
  v?: number;      // base volume
  rev?: number;    // reverb send
  echo?: number;   // environment echo send (gun tails, horns)
  cd?: number;     // per-id cooldown (s); default 0.04
  jit?: number;    // random pitch jitter (ratio); default 0.04
  duck?: number;   // duck ambience/music by this amount (0..1)
  pri?: number;    // stealing priority multiplier (higher = keep)
  far?: boolean;   // a loud sound heard far off: positioned copies arrive late (speed of sound)
  cue?: boolean;   // a gameplay warning (wind-ups): ducks the music under it and is never stolen
  ref?: number;    // distance (m) under which a positioned copy plays at full level; default 4
}
