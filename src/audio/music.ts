// Generative adaptive score: per-state modal harmony, pads, plucked motifs, ostinati and drums.
// One step scheduler (16th notes) with look-ahead; each state renders into its own gain so state
// changes are slow crossfades rather than cuts.
//
// The calm music changes with the place (place.ts): the lodge and the settlements, Stillwater,
// Ashridge, the Eastern Woods, the Greywood (the Hush) and the Heartpine each have a theme, and
// moving between them is a slow crossfade. A fight ends on a resolving cadence (a major chord over
// a timpani roll) that rings out before the calm theme comes back in, never on a cut.
import { TRIMS } from './mix-trims';
import { bq, click, env, gain, modal, mtof, noise, osc, pick, rand, shaper, type Bank, type Ctx } from './dsp';
import { bell, brass, pluck, taiko, timpani } from './inst';
import type { Calm } from './place';
import type { MusicState } from './types';

/** What the score can play: a music state, or one of the calm themes by place. */
export type StyleKey = Exclude<MusicState, 'none' | 'explore'> | Calm | 'none';

type PadKind = 'strings' | 'brass' | 'shimmer';
interface Style {
  bpm: number; root: number; scale: readonly number[]; prog: readonly number[]; bars: number;
  gain: number; once?: boolean; fifths?: boolean;
  pad?: { kind: PadKind; g: number; oct: number; bright: number };
  pluck?: { p: number; oct: number; g: number; kind: 'pluck' | 'bell' | 'harp' };
  ost?: { pat: readonly number[]; oct: number; g: number };
  drums?: { lo: string; hi: string; clk: string; g: number; anvil?: boolean };
  bass?: { g: number; oct: number };
  timp?: number;
}

const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const AEOLIAN = [0, 2, 3, 5, 7, 8, 10];
const PHRYGIAN = [0, 1, 3, 5, 7, 8, 10];
const PHRYG_DOM = [0, 1, 4, 5, 7, 8, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const IONIAN = [0, 2, 4, 5, 7, 9, 11];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];

const STYLES: Record<Exclude<StyleKey, 'none'>, Style> = {
  // the lodge and the settlements: warm, slow, sparse; a major key and a few harp notes
  lodge: {
    bpm: 60, root: 50, scale: IONIAN, prog: [0, 3, 0, 4, 5, 3, 0, 4], bars: 2, gain: 0.75,
    pad: { kind: 'strings', g: 0.034, oct: 0, bright: 0.7 },
    pluck: { p: 0.08, oct: 2, g: 0.045, kind: 'harp' },
    bass: { g: 0.04, oct: -1 },
  },
  // Ashridge: the crag and the burnt woods; a darker minor over open fifths
  ashridge: {
    bpm: 72, root: 45, scale: AEOLIAN, prog: [0, 6, 5, 6, 0, 3, 4, 4], bars: 2, gain: 0.85, fifths: true,
    pad: { kind: 'strings', g: 0.04, oct: 0, bright: 0.75 },
    pluck: { p: 0.11, oct: 2, g: 0.045, kind: 'pluck' },
    bass: { g: 0.05, oct: -1 },
  },
  // the Eastern Woods: the mill race and the falls; airy, bells, a lifted seventh
  east: {
    bpm: 66, root: 52, scale: MIXOLYDIAN, prog: [0, 6, 3, 0, 4, 6, 3, 0], bars: 2, gain: 0.8,
    pad: { kind: 'shimmer', g: 0.032, oct: 0, bright: 0.8 },
    pluck: { p: 0.12, oct: 2, g: 0.04, kind: 'bell' },
    bass: { g: 0.035, oct: -1 },
  },
  // the Greywood: grey, very slow, few notes
  hush: {
    bpm: 56, root: 48, scale: PHRYGIAN, prog: [0, 1, 0, 6, 0, 1, 5, 0], bars: 2, gain: 0.8,
    pad: { kind: 'strings', g: 0.038, oct: 0, bright: 0.5 },
    pluck: { p: 0.05, oct: 2, g: 0.035, kind: 'bell' },
    bass: { g: 0.04, oct: -1 },
  },
  // the Heartpine: vast and old; a shimmering lydian pad, bells, a deep root
  heartpine: {
    bpm: 54, root: 46, scale: LYDIAN, prog: [0, 1, 0, 6, 0, 1, 4, 0], bars: 2, gain: 0.85,
    pad: { kind: 'shimmer', g: 0.042, oct: 0, bright: 0.9 },
    pluck: { p: 0.07, oct: 2, g: 0.04, kind: 'bell' },
    bass: { g: 0.05, oct: -2 },
  },
  // Stillwater Woods (and the default calm)
  stillwater: {
    bpm: 68, root: 50, scale: DORIAN, prog: [0, 3, 6, 0, 0, 5, 3, 4], bars: 2, gain: 0.9,
    pad: { kind: 'strings', g: 0.045, oct: 0, bright: 1 },
    pluck: { p: 0.16, oct: 2, g: 0.05, kind: 'pluck' },
    bass: { g: 0.05, oct: -1 },
  },
  tension: {
    bpm: 76, root: 50, scale: PHRYGIAN, prog: [0, 1, 0, 5], bars: 2, gain: 0.9,
    pad: { kind: 'strings', g: 0.04, oct: 0, bright: 0.6 },
    pluck: { p: 0.07, oct: 2, g: 0.035, kind: 'bell' },
    ost: { pat: [0, -1, -1, -1, 0, -1, -1, -1, 0, -1, -1, -1, 0, -1, 0, -1], oct: -1, g: 0.035 },
    drums: { lo: 'x.......x.......', hi: '................', clk: '................', g: 0.22 },
  },
  combat: {
    bpm: 128, root: 50, scale: AEOLIAN, prog: [0, 5, 6, 0, 0, 5, 3, 4], bars: 1, gain: 1,
    pad: { kind: 'strings', g: 0.035, oct: 0, bright: 1.2 },
    ost: { pat: [0, 0, 7, 0, 0, 0, 2, 0, 0, 0, 7, 0, 4, 0, 2, 0], oct: -1, g: 0.045 },
    drums: { lo: 'x..x..x...x..x..', hi: '....x.......x..x', clk: '..x...x...x...xx', g: 0.38 },
  },
  boss: {
    bpm: 140, root: 50, scale: PHRYG_DOM, prog: [0, 1, 0, 6, 0, 1, 5, 4], bars: 1, gain: 0.9,
    pad: { kind: 'brass', g: 0.045, oct: -1, bright: 1 },
    ost: { pat: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 7, 0, 6, 0, 1, 0], oct: -1, g: 0.05 },
    drums: { lo: 'x.x.x..xx.x.x..x', hi: '..x...x...x...x.', clk: 'x...x...x...x.x.', g: 0.45 },
    bass: { g: 0.06, oct: -2 },
    timp: 0.25,
  },
  victory: {
    bpm: 84, root: 50, scale: IONIAN, prog: [3, 4, 0], bars: 1, gain: 0.95, once: true,
    pad: { kind: 'brass', g: 0.04, oct: 0, bright: 1.2 },
    pluck: { p: 0.45, oct: 2, g: 0.045, kind: 'harp' },
    bass: { g: 0.05, oct: -1 },
    timp: 0.3,
  },
  elven: {
    bpm: 62, root: 52, scale: LYDIAN, prog: [0, 1, 0, 4, 5, 1, 0, 0], bars: 2, gain: 0.9,
    pad: { kind: 'shimmer', g: 0.04, oct: 1, bright: 1 },
    pluck: { p: 0.3, oct: 2, g: 0.04, kind: 'harp' },
    bass: { g: 0.035, oct: -1 },
  },
  dwarven: {
    bpm: 78, root: 43, scale: AEOLIAN, prog: [0, 6, 5, 0, 3, 6, 4, 0], bars: 2, gain: 0.95, fifths: true,
    pad: { kind: 'brass', g: 0.05, oct: 0, bright: 0.8 },
    pluck: { p: 0.06, oct: 2, g: 0.04, kind: 'bell' },
    drums: { lo: 'x.......x.......', hi: '........x.....x.', clk: '....x.......x...', g: 0.28, anvil: true },
    bass: { g: 0.05, oct: -1 },
  },
};

function pat(s: string): boolean[] { return Array.from(s, (ch) => ch === 'x'); }

interface Lane { lo: boolean[]; hi: boolean[]; clk: boolean[] }

const MAX_NOTES = 48;
const AHEAD = 0.25;

export class Music {
  private out: GainNode;
  private gains: Partial<Record<StyleKey, GainNode>> = {};
  private lanes = new Map<Style, Lane>();
  private state: StyleKey = 'none';
  private style: Style | null = null;
  private next = 0;
  private step = 0;
  private chordIdx = -1;
  private barInChord = 0;
  private forceChord = false;
  private melDeg = 9;
  private phrase = 0;
  private chord = [0, 0, 0, 0];
  private chordRoot = 0;
  private ends = new Float64Array(MAX_NOTES);
  private c: Ctx;

  constructor(private ac: BaseAudioContext, bank: Bank, dest: AudioNode, ir: AudioBuffer) {
    this.out = gain({ ac }, 1, dest);
    const conv = ac.createConvolver();
    conv.buffer = ir;
    const send = gain({ ac }, 0.45, conv);
    this.out.connect(send);
    conv.connect(gain({ ac }, 0.8, dest));
    this.c = { ac, bank, out: this.out, t: 0, p: 1, env: 'forest', tail: 1, srcs: [] };
  }

  get current(): StyleKey { return this.state; }

  set(state: StyleKey, now: number): void {
    if (state === this.state) return;
    const was = this.state;
    const fight = (k: StyleKey): boolean => k === 'combat' || k === 'boss';
    const calm = (k: StyleKey): boolean => k in STYLES && !fight(k) && k !== 'victory';
    const prev = this.gains[was];
    let start = now + 0.1; // when the new state starts to sound
    let tc = fight(state) ? 0.4 : 0.8;
    if (prev) {
      prev.gain.cancelScheduledValues(now);
      if (fight(was) && this.style && state !== 'victory' && !fight(state)) {
        // a fight ends on a resolving cadence that rings out, then the calm theme returns
        const at = Math.max(now + 0.05, this.next);
        this.resolve(this.style, at, prev);
        prev.gain.setValueAtTime(prev.gain.value, now);
        prev.gain.setTargetAtTime(0, at + 2.6, 1.0);
        start = at + 2.2; tc = 1.6;
      } else if (calm(was) && calm(state)) {
        // one place's theme into the next: a long, calm crossfade
        prev.gain.setTargetAtTime(0, now, 2.2);
        start = now + 1.5; tc = 2.4;
      } else prev.gain.setTargetAtTime(0, now, 0.9);
    }
    this.state = state;
    if (state === 'none') { this.style = null; return; }
    const st = STYLES[state];
    let g = this.gains[state];
    if (!g) { g = gain({ ac: this.ac }, 0, this.out); this.gains[state] = g; }
    g.gain.cancelScheduledValues(now);
    g.gain.setValueAtTime(g.gain.value, now);
    g.gain.setTargetAtTime(st.gain * Math.pow(10, (TRIMS[`music:${state}`] ?? 0) / 20), start, tc);
    if (!this.lanes.has(st) && st.drums) this.lanes.set(st, { lo: pat(st.drums.lo), hi: pat(st.drums.hi), clk: pat(st.drums.clk) });
    this.style = st;
    this.step = 0;
    this.chordIdx = -1;
    this.barInChord = 0;
    this.forceChord = true;
    if (this.next < start - 0.1) this.next = start - 0.1;
  }

  /** The end of a fight: a major chord on the style's root (a picardy third), timpani and low brass. */
  private resolve(st: Style, t: number, out: GainNode): void {
    const c = this.c;
    c.out = out; c.t = t; c.srcs.length = 0;
    const root = st.root;
    const notes = [root - 12, root, root + 4, root + 7, root + 12];
    for (let i = 0; i < notes.length; i++) brass(c, 0.02 * i, mtof(notes[i]), 3.2, 0.05 * (i === 0 ? 1.2 : 0.8), 0.25);
    for (let i = 0; i < 6; i++) timpani(c, i * 0.06, mtof(root - 24), 0.08 + i * 0.03, 0.6);
    timpani(c, 0.4, mtof(root - 24), 0.35, 2.6);
    osc(c, { t: 0.4, type: 'triangle', f: mtof(root - 24), dur: 2.4, a: 0.05, hold: 0.6, g: 0.06, lp: 400 });
    bell(c, 0.42, mtof(root + 24), 0.05, 2.8);
  }

  update(now: number): void {
    const st = this.style;
    if (!st) return;
    if (this.next < now - 0.5) this.next = now + 0.05; // resumed after suspend
    const stepDur = 60 / st.bpm / 4;
    while (this.next < now + AHEAD) {
      this.tick(st, this.next, stepDur);
      this.next += stepDur;
      this.step++;
    }
  }

  private slot(t: number, end: number, force = false): boolean {
    let oldest = 0;
    for (let i = 0; i < MAX_NOTES; i++) {
      if (this.ends[i] < t) { this.ends[i] = end; return true; }
      if (this.ends[i] < this.ends[oldest]) oldest = i;
    }
    if (force) { this.ends[oldest] = end; return true; }
    return false;
  }

  private deg(st: Style, d: number, oct = 0): number {
    const n = st.scale.length;
    const o = Math.floor(d / n);
    return st.root + st.scale[((d % n) + n) % n] + 12 * (o + oct);
  }

  private tick(st: Style, t: number, stepDur: number): void {
    if (this.forceChord) { this.step = 0; this.barInChord = st.bars - 1; this.forceChord = false; }
    const s16 = this.step % 16;
    const c = this.c;
    c.out = this.gains[this.state] ?? this.out;
    c.t = t;
    c.srcs.length = 0;
    const barDur = stepDur * 16;

    if (s16 === 0) {
      this.barInChord++;
      if (this.barInChord >= st.bars) {
        this.barInChord = 0;
        if (!(st.once && this.chordIdx >= st.prog.length - 1)) this.chordIdx = (this.chordIdx + 1) % st.prog.length;
        const r = st.prog[this.chordIdx];
        this.chordRoot = r;
        if (st.fifths) { this.chord[0] = r; this.chord[1] = r + 4; this.chord[2] = r + 7; this.chord[3] = r + 11; }
        else { this.chord[0] = r; this.chord[1] = r + 2; this.chord[2] = r + 4; this.chord[3] = r + 7; }
        this.playChord(st, t, barDur * st.bars);
      }
    }

    if (st.ost) {
      const d = st.ost.pat[s16];
      if (d >= 0 && this.slot(t, t + 0.25)) this.ostNote(mtof(this.deg(st, this.chordRoot + d, st.ost.oct)), st.ost.g * (s16 % 4 === 0 ? 1.25 : 0.9));
    }

    const lane = this.lanes.get(st);
    if (st.drums && lane) {
      const g = st.drums.g;
      if (lane.lo[s16] && this.slot(t, t + 0.6, true)) taiko(c, 0, 52 * rand(0.98, 1.02), g * (s16 === 0 ? 1.15 : 0.9), 0.7);
      if (lane.hi[s16] && this.slot(t, t + 0.4)) taiko(c, 0, 118 * rand(0.98, 1.02), g * 0.55, 0.35);
      if (lane.clk[s16] && this.slot(t, t + 0.1)) {
        if (st.drums.anvil) modal(c, { f: 1250 * rand(0.99, 1.01), g: g * 0.08, r: [1, 2.03, 2.93], d: [0.5, 0.3, 0.2] });
        else { click(c, 0, g * 0.5, 2200, 1.5, 0.02); noise(c, { dur: 0.04, a: 0.001, g: g * 0.15, type: 'highpass', f: 6000 }); }
      }
    }

    if (st.pluck && s16 % 2 === 0) {
      const onBeat = s16 % 4 === 0;
      const p = st.pluck.p * (onBeat ? 1.3 : 0.7);
      if (this.phrase <= 0 && Math.random() < 0.08) this.phrase = (rand(3, 7)) | 0;
      if (this.phrase > 0 && Math.random() < p * 2.2 && this.slot(t, t + 1.2)) {
        this.phrase--;
        this.melodyStep(st);
        const f = mtof(this.deg(st, this.melDeg, 0));
        const k = st.pluck.kind;
        if (k === 'bell') bell(c, 0, f, st.pluck.g * 0.8, 2.2);
        else if (k === 'harp') { pluck(c, 0, f, st.pluck.g, 1.6, 4200); if (Math.random() < 0.3) pluck(c, stepDur, mtof(this.deg(st, this.melDeg + 2, 0)), st.pluck.g * 0.6, 1.4, 4200); }
        else pluck(c, 0, f, st.pluck.g, 1.3, 2400);
      }
    }
  }

  private melodyStep(st: Style): void {
    const lo = st.pluck ? st.pluck.oct * 7 : 14;
    const hi = lo + 9;
    let d = this.melDeg + pick([-2, -1, -1, 1, 1, 2, 0, 3, -3]);
    // gravitate toward chord tones
    if (Math.random() < 0.5) {
      const ct = this.chord[(Math.random() * 3) | 0] + lo;
      d = Math.abs(ct - d) < 4 ? ct : d;
    }
    if (d < lo) d += 2;
    if (d > hi) d -= 3;
    this.melDeg = d;
  }

  private ostNote(f: number, g: number): void {
    const c = this.c;
    osc(c, { type: 'sawtooth', f, dur: 0.14, a: 0.004, g, lp: 1500, lp2: 260, q: 2 });
    osc(c, { type: 'sawtooth', f: f * 1.004, dur: 0.12, a: 0.004, g: g * 0.6, lp: 1300, lp2: 240 });
    osc(c, { type: 'sine', f: f * 0.5, dur: 0.16, a: 0.004, g: g * 0.8 });
  }

  private playChord(st: Style, t: number, dur: number): void {
    const c = this.c;
    const len = dur + 1.2;
    if (st.pad) {
      const n = st.fifths ? 3 : 4;
      for (let i = 0; i < n; i++) {
        const f = mtof(this.deg(st, this.chord[i], st.pad.oct));
        if (!this.slot(t, t + len + 2, true)) continue;
        this.padNote(st.pad.kind, f, len, st.pad.g * (i === 0 ? 1 : 0.8), st.pad.bright);
      }
    }
    if (st.bass && this.slot(t, t + len, true)) {
      const f = mtof(this.deg(st, this.chord[0], st.bass.oct));
      osc(c, { type: 'triangle', f, dur: 0.8, hold: len - 0.8, a: 0.3, g: st.bass.g, lp: 400 });
      osc(c, { type: 'sine', f: f * 0.5, dur: 0.8, hold: len - 0.8, a: 0.3, g: st.bass.g * 0.8 });
    }
    if (st.timp) timpani(c, 0, mtof(this.deg(st, this.chord[0], -2)), st.timp, 1.8);
  }

  private padNote(kind: PadKind, f: number, len: number, g: number, bright: number): void {
    const c = this.c;
    if (kind === 'brass') { brass(c, 0, f, len, g * 0.9, Math.min(1.2, len * 0.25)); return; }
    const t0 = c.t;
    const end = t0 + len + 2;
    const eg = c.ac.createGain();
    const atk = kind === 'shimmer' ? 2.2 : 1.4;
    env(eg.gain, t0, atk, g, 2, Math.max(0, len - atk));
    eg.connect(c.out);
    const lp = bq(c, 'lowpass', (kind === 'shimmer' ? 3500 : 950) * bright, 0.8, eg);
    const lf = c.ac.createOscillator(); lf.frequency.value = rand(0.08, 0.18);
    lf.connect(gain(c, 250 * bright, lp.frequency));
    lf.start(t0); lf.stop(end);
    const sat = kind === 'strings' ? shaper(c, 1.2, lp) : lp;
    const types: OscillatorType[] = kind === 'shimmer' ? ['sine', 'triangle', 'sine'] : ['sawtooth', 'sawtooth', 'triangle'];
    const mul = kind === 'shimmer' ? [1, 2.002, 3.004] : [1, 1, 0.5];
    const det = [-8, 8, 0];
    for (let i = 0; i < 3; i++) {
      const o = c.ac.createOscillator();
      o.type = types[i];
      o.frequency.value = f * mul[i];
      o.detune.value = det[i] + rand(-2, 2);
      const v = c.ac.createOscillator(); v.frequency.value = rand(4.5, 5.5);
      v.connect(gain(c, kind === 'shimmer' ? 3 : 5, o.detune));
      o.connect(i === 2 && kind !== 'shimmer' ? gain(c, 0.6, sat) : kind === 'shimmer' && i > 0 ? gain(c, 0.25 / i, sat) : sat);
      o.start(t0); o.stop(end); v.start(t0); v.stop(end);
    }
  }
}
