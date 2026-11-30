// Small "instruments" shared by musical SFX (UI fanfares, horns) and the generative score.
import { bq, env, gain, modal, noise, osc, rand, shaper, type Ctx } from './dsp';

/** Harp/guitar-like pluck: triangle + octave sine, lowpass closing over the decay. t is relative to c.t. */
export function pluck(c: Ctx, t: number, f: number, g: number, d = 0.9, bright = 3200): void {
  osc(c, { t, type: 'triangle', f, dur: d, a: 0.002, g, lp: bright, lp2: Math.max(200, f * 1.2) });
  osc(c, { t, type: 'sine', f: f * 2, dur: d * 0.4, a: 0.002, g: g * 0.35 });
  osc(c, { t, type: 'sine', f: f * 3.01, dur: d * 0.15, a: 0.001, g: g * 0.12 });
}

/** Struck bell / glass partials. */
export function bell(c: Ctx, t: number, f: number, g: number, d = 1.6): number {
  return modal(c, {
    t, f, g, spread: 0.002,
    r: [1, 2.0, 2.76, 4.07, 5.43, 6.8],
    d: [d, d * 0.7, d * 0.5, d * 0.3, d * 0.2, d * 0.12],
    gs: [1, 0.45, 0.35, 0.2, 0.12, 0.06],
  });
}

/** Soft sine chime with a gentle detuned twin (beating shimmer). */
export function chime(c: Ctx, t: number, f: number, g: number, d = 1.2): void {
  osc(c, { t, f, dur: d, a: 0.004, g });
  osc(c, { t, f: f * 1.003, dur: d * 0.8, a: 0.004, g: g * 0.5 });
  osc(c, { t, f: f * 4.0, dur: d * 0.15, a: 0.001, g: g * 0.1 });
}

/** Brass-like: detuned saws through a swelling lowpass. Absolute frequency (c.p applied). */
export function brass(c: Ctx, t: number, f: number, dur: number, g: number, a = 0.08, to?: AudioNode): void {
  const t0 = c.t + t;
  const end = t0 + dur;
  const lp = bq(c, 'lowpass', f * c.p * 1.5, 2.2);
  lp.frequency.setValueAtTime(f * c.p * 1.2, t0);
  lp.frequency.linearRampToValueAtTime(f * c.p * 6, t0 + a + 0.08);
  lp.frequency.exponentialRampToValueAtTime(f * c.p * 2.5, t0 + Math.max(a + 0.2, dur * 0.6));
  const sh = shaper(c, 1.5);
  const eg = c.ac.createGain();
  lp.connect(sh); sh.connect(eg);
  eg.connect(to ?? c.out);
  env(eg.gain, t0, a, g, Math.max(0.1, dur * 0.35), Math.max(0, dur * 0.65 - a));
  const det = [-7, 6, 0];
  for (let i = 0; i < 3; i++) {
    const s = c.ac.createOscillator();
    s.type = i === 2 ? 'square' : 'sawtooth';
    s.frequency.value = f * c.p * (i === 2 ? 0.5 : 1);
    s.detune.value = det[i];
    const l = c.ac.createOscillator(); l.frequency.value = rand(4.5, 5.5);
    const lg = gain(c, 6, s.detune); l.connect(lg);
    s.connect(i === 2 ? gain(c, 0.35, lp) : lp);
    s.start(t0); s.stop(end + 0.05); l.start(t0); l.stop(end + 0.05);
    c.srcs.push(s, l);
  }
}

/** Taiko-like drum: pitch-dropping membrane + skin slap noise. */
export function taiko(c: Ctx, t: number, f: number, g: number, d = 0.6): void {
  osc(c, { t, f: f * 2.2, f2: f, glide: 0.05, dur: d, a: 0.001, g, drive: 2 });
  osc(c, { t, f: f * 1.5, f2: f * 0.95, glide: 0.08, dur: d * 0.5, a: 0.001, g: g * 0.4 });
  noise(c, { t, dur: 0.07, a: 0.001, g: g * 0.5, color: 'pink', type: 'bandpass', f: f * 6, q: 1.2 });
  noise(c, { t, dur: d * 0.7, a: 0.002, g: g * 0.35, color: 'brown', type: 'lowpass', f: f * 3 });
}

/** Timpani-ish tuned drum. */
export function timpani(c: Ctx, t: number, f: number, g: number, d = 1.6): void {
  modal(c, { t, f, g, r: [1, 1.5, 1.99, 2.44], d: [d, d * 0.6, d * 0.4, d * 0.25], gs: [1, 0.5, 0.3, 0.15] });
  osc(c, { t, f: f * 1.6, f2: f, glide: 0.04, dur: 0.2, a: 0.001, g: g * 0.5 });
  noise(c, { t, dur: 0.12, a: 0.001, g: g * 0.3, color: 'pink', type: 'lowpass', f: 900 });
}

/** Choir "ah": a few detuned formant-filtered saws. */
export function choir(c: Ctx, t: number, f: number, dur: number, g: number, a = 0.4): void {
  const t0 = c.t + t;
  const end = t0 + dur;
  const sum = gain(c, 1);
  const fmts = [[800, 1150, 2900], [750, 1100, 2800]];
  const fm = fmts[(Math.random() * 2) | 0];
  const eg = c.ac.createGain();
  const mix = gain(c, 1, eg);
  for (let k = 0; k < 3; k++) {
    const b = bq(c, 'bandpass', fm[k], 7 + k * 3);
    sum.connect(b);
    b.connect(gain(c, [3, 1.8, 0.9][k], mix));
  }
  env(eg.gain, t0, a, g, dur * 0.4, Math.max(0, dur * 0.6 - a));
  eg.connect(c.out);
  for (let i = 0; i < 3; i++) {
    const s = c.ac.createOscillator();
    s.type = 'sawtooth';
    s.frequency.value = f * c.p;
    s.detune.value = (i - 1) * 9;
    const l = c.ac.createOscillator(); l.frequency.value = rand(4.2, 5.8);
    l.connect(gain(c, 10, s.detune));
    s.connect(sum);
    s.start(t0); s.stop(end + 0.05); l.start(t0); l.stop(end + 0.05);
    c.srcs.push(s, l);
  }
}

/** Upward airy swell (reverse-cymbal feel). */
export function swell(c: Ctx, t: number, dur: number, g: number, f1 = 1500, f2 = 9000): void {
  noise(c, { t, dur: 0.12, a: dur, g, color: 'white', type: 'bandpass', f: f1, f2, sweep: dur, q: 0.8 });
}

/** Cluster of random high glints. */
export function sparkle(c: Ctx, t: number, n: number, spread: number, g: number, lo = 2500, hi = 7000): void {
  for (let i = 0; i < n; i++) {
    const f = rand(lo, hi);
    osc(c, { t: t + rand(0, spread), f, dur: rand(0.08, 0.3), a: 0.001, g: g * rand(0.4, 1) });
  }
}
