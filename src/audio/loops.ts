// Persistent positional loops. Each builder wires continuous sources into c.out (started at c.t,
// tracked in c.srcs so the engine can stop them) and may return a `tick` that schedules sparse
// events ahead of time, plus a `setPitch` used for speed-driven loops (carts, lifts, ziplines).
import { bq, click, gain, modal, noise, nsrc, osc, rand, shaper, type Color, type Ctx } from './dsp';
import type { LoopId } from './types';

export interface LoopHooks {
  tick?: (now: number, ahead: number) => void;
  setPitch?: (p: number, t: number) => void;
}
export type LoopBuilder = (c: Ctx) => LoopHooks;

/** Persistent filtered noise layer. */
function bed(c: Ctx, color: Color, type: BiquadFilterType, f: number, q: number, g: number, rate = 1): { src: AudioBufferSourceNode; filt: BiquadFilterNode; amp: GainNode } {
  const src = nsrc(c, color, c.t, undefined, rate);
  const filt = bq(c, type, f, q);
  const amp = gain(c, g, c.out);
  src.connect(filt); filt.connect(amp);
  return { src, filt, amp };
}

function pOsc(c: Ctx, type: OscillatorType, f: number, g: number, to?: AudioNode): { o: OscillatorNode; amp: GainNode } {
  const o = c.ac.createOscillator();
  o.type = type; o.frequency.value = f;
  const amp = gain(c, g, to ?? c.out);
  o.connect(amp); o.start(c.t); c.srcs.push(o);
  return { o, amp };
}

function lfo(c: Ctx, rate: number, depth: number, param: AudioParam, type: OscillatorType = 'sine'): OscillatorNode {
  const o = c.ac.createOscillator();
  o.type = type; o.frequency.value = rate;
  o.connect(gain(c, depth, param));
  o.start(c.t + rand(0, 0.01)); c.srcs.push(o);
  return o;
}

/** Event scheduler: calls fn(time) at intervals produced by next(), keeping `ahead` seconds queued. */
function every(c: Ctx, next: () => number, fn: (sub: Ctx) => void): (now: number, ahead: number) => void {
  let at = c.t + next() * rand(0, 1);
  const scratch: AudioScheduledSourceNode[] = [];
  const sub: Ctx = { ac: c.ac, bank: c.bank, out: c.out, t: 0, p: 1, env: c.env, tail: 1, srcs: scratch };
  return (now, ahead) => {
    if (at < now - 1) at = now; // after suspend: don't burst-schedule the backlog
    while (at < now + ahead) {
      sub.t = at; sub.p = c.p; scratch.length = 0;
      fn(sub);
      at += Math.max(0.005, next());
    }
  };
}

function both(...fs: ((now: number, ahead: number) => void)[]): (now: number, ahead: number) => void {
  return (now, ahead) => { for (let i = 0; i < fs.length; i++) fs[i](now, ahead); };
}

function crackle(s: Ctx, big: boolean): void {
  click(s, 0, rand(0.05, 0.35), rand(1800, 6500), rand(1, 4), rand(0.003, 0.012));
  if (big) {
    click(s, 0.002, 0.4, rand(800, 1400), 1.2, 0.03);
    osc(s, { f: rand(90, 140), f2: 60, dur: 0.05, a: 0.001, g: 0.15 });
  }
}

export const LOOPS: Record<LoopId, LoopBuilder> = {
  river: (c) => {
    bed(c, 'pink', 'lowpass', 1600, 0.5, 0.5);
    const bab = bed(c, 'white', 'bandpass', 900, 2.5, 0.22);
    lfo(c, 0.31, 280, bab.filt.frequency);
    lfo(c, 2.3, 140, bab.filt.frequency);
    lfo(c, 0.17, 0.08, bab.amp.gain);
    const hiss = bed(c, 'white', 'highpass', 4200, 0.5, 0.05);
    lfo(c, 0.23, 0.02, hiss.amp.gain);
    return { tick: every(c, () => rand(0.06, 0.3), (s) => {
      const f = rand(350, 1300);
      osc(s, { f, f2: f * rand(1.5, 2.5), glide: 0.04, dur: rand(0.03, 0.08), a: 0.003, g: rand(0.02, 0.07) });
    }) };
  },
  waterfall: (c) => {
    const low = bed(c, 'brown', 'lowpass', 500, 0.5, 0.75);
    lfo(c, 0.13, 120, low.filt.frequency);
    bed(c, 'pink', 'bandpass', 1100, 0.45, 0.5);
    const hi = bed(c, 'white', 'highpass', 3000, 0.5, 0.14);
    lfo(c, 0.4, 0.04, hi.amp.gain);
    bed(c, 'brown', 'lowpass', 90, 0.7, 0.6);
    return {};
  },
  campfire: (c) => {
    const roar = bed(c, 'brown', 'lowpass', 320, 0.6, 0.3);
    lfo(c, 0.21, 0.1, roar.amp.gain);
    lfo(c, 0.7, 60, roar.filt.frequency);
    const hiss = bed(c, 'white', 'highpass', 6000, 0.5, 0.012);
    lfo(c, 0.5, 0.008, hiss.amp.gain);
    return { tick: every(c, () => (Math.random() < 0.15 ? rand(0.2, 0.6) : rand(0.02, 0.14)), (s) => crackle(s, Math.random() < 0.08)) };
  },
  forge: (c) => {
    const roar = bed(c, 'brown', 'lowpass', 420, 0.7, 0.55);
    const body = bed(c, 'pink', 'bandpass', 800, 0.8, 0.25);
    lfo(c, 0.22, 0.3, roar.amp.gain);
    lfo(c, 0.22, 0.12, body.amp.gain);
    lfo(c, 0.22, 200, body.filt.frequency);
    bed(c, 'brown', 'lowpass', 70, 0.7, 0.35);
    return { tick: every(c, () => rand(0.08, 0.5), (s) => crackle(s, Math.random() < 0.05)) };
  },
  lava: (c) => {
    const r = bed(c, 'brown', 'lowpass', 160, 0.8, 0.8);
    lfo(c, 0.09, 40, r.filt.frequency);
    lfo(c, 0.13, 0.2, r.amp.gain);
    bed(c, 'pink', 'bandpass', 450, 1.2, 0.08);
    return { tick: every(c, () => rand(0.25, 1.1), (s) => {
      const f = rand(70, 180);
      osc(s, { f, f2: f * rand(1.8, 3), glide: 0.12, dur: rand(0.1, 0.25), a: 0.01, g: rand(0.15, 0.35), lp: 600 });
      noise(s, { dur: 0.15, a: 0.02, g: 0.15, color: 'brown', type: 'lowpass', f: 400 });
      if (Math.random() < 0.15) noise(s, { t: 0.08, dur: 0.6, a: 0.05, g: 0.06, type: 'highpass', f: 5000 });
    }) };
  },
  lift_run: (c) => {
    const m1 = pOsc(c, 'sawtooth', 55, 0.07);
    const m2 = pOsc(c, 'sawtooth', 110.6, 0.035);
    const lp = bq(c, 'lowpass', 420, 1.5, c.out);
    m1.amp.disconnect(); m2.amp.disconnect(); m1.amp.connect(lp); m2.amp.connect(lp);
    const wh = pOsc(c, 'sine', 440, 0.008);
    const rum = bed(c, 'brown', 'lowpass', 220, 0.6, 0.25);
    return {
      setPitch: (p, t) => {
        m1.o.frequency.setTargetAtTime(55 * p, t, 0.2);
        m2.o.frequency.setTargetAtTime(110.6 * p, t, 0.2);
        wh.o.frequency.setTargetAtTime(440 * p, t, 0.2);
        rum.src.playbackRate.setTargetAtTime(p, t, 0.2);
      },
      tick: both(
        every(c, () => rand(0.09, 0.16) / Math.max(0.2, c.p), (s) => modal(s, { f: rand(1600, 3800), g: rand(0.015, 0.05), r: [1, 2.7, 5.1], d: [0.05, 0.03, 0.02] })),
        every(c, () => rand(2, 6), (s) => {
          noise(s, { dur: 0.05, a: 0.01, g: 0.02, type: 'highpass', f: 3000 });
          creakLite(s, rand(0.4, 0.8), rand(500, 800), 0.06);
        }),
      ),
    };
  },
  cart_run: (c) => {
    const rum = bed(c, 'brown', 'lowpass', 260, 0.6, 0.55);
    const rattleBed = bed(c, 'pink', 'bandpass', 900, 1.2, 0.08);
    lfo(c, 11, 0.04, rattleBed.amp.gain, 'square');
    const squeal = bed(c, 'white', 'bandpass', 3100, 9, 0.025);
    lfo(c, 0.3, 300, squeal.filt.frequency);
    return {
      setPitch: (p, t) => {
        rum.src.playbackRate.setTargetAtTime(Math.max(0.3, p), t, 0.15);
        rum.amp.gain.setTargetAtTime(0.55 * Math.min(1.5, p), t, 0.15);
        squeal.amp.gain.setTargetAtTime(0.025 * p * p, t, 0.2);
      },
      tick: every(c, () => 0.55 / Math.max(0.15, c.p), (s) => {
        for (let k = 0; k < 2; k++) {
          const t = k * 0.07 / Math.max(0.5, s.p);
          click(s, t, 0.4, 1800, 1.2, 0.015);
          osc(s, { t, f: 140, f2: 70, dur: 0.06, a: 0.001, g: 0.3 });
          modal(s, { t, f: rand(900, 1100), g: 0.03, r: [1, 2.32, 3.9], d: [0.12, 0.08, 0.05] });
        }
      }),
    };
  },
  zipline_run: (c) => {
    const wh = pOsc(c, 'sawtooth', 380, 0.035);
    const bp = bq(c, 'bandpass', 760, 6, c.out);
    wh.amp.disconnect(); wh.amp.connect(bp);
    lfo(c, 7, 6, wh.o.frequency);
    const fr = bed(c, 'white', 'bandpass', 2600, 2, 0.18);
    lfo(c, 13, 0.05, fr.amp.gain);
    const wind = bed(c, 'pink', 'bandpass', 600, 0.7, 0.35);
    return {
      setPitch: (p, t) => {
        wh.o.frequency.setTargetAtTime(380 * p, t, 0.1);
        bp.frequency.setTargetAtTime(760 * p, t, 0.1);
        fr.filt.frequency.setTargetAtTime(2600 * p, t, 0.1);
        wind.filt.frequency.setTargetAtTime(600 * (0.6 + 0.4 * p), t, 0.2);
        wind.amp.gain.setTargetAtTime(0.35 * p, t, 0.2);
      },
    };
  },
  rain: (c) => {
    bed(c, 'white', 'highpass', 1400, 0.5, 0.11);
    const body = bed(c, 'pink', 'lowpass', 900, 0.5, 0.18);
    lfo(c, 0.05, 0.05, body.amp.gain);
    bed(c, 'white', 'bandpass', 6000, 0.8, 0.05);
    return { tick: every(c, () => rand(0.015, 0.09), (s) => {
      const f = rand(1800, 7000);
      noise(s, { dur: rand(0.004, 0.015), a: 0.0005, g: rand(0.03, 0.12), type: 'bandpass', f, q: rand(2, 6) });
    }) };
  },
  wind_high: (c) => {
    const w = bed(c, 'pink', 'bandpass', 700, 0.8, 0.55);
    lfo(c, 0.07, 350, w.filt.frequency);
    lfo(c, 0.11, 0.25, w.amp.gain);
    const wh = bed(c, 'white', 'bandpass', 1800, 14, 0.06);
    lfo(c, 0.09, 600, wh.filt.frequency);
    lfo(c, 0.13, 0.04, wh.amp.gain);
    bed(c, 'brown', 'lowpass', 200, 0.5, 0.25);
    return {};
  },
  mill_wheel: (c) => {
    bed(c, 'pink', 'bandpass', 1000, 0.6, 0.3);
    const lo = bed(c, 'brown', 'lowpass', 350, 0.6, 0.35);
    lfo(c, 0.42, 0.12, lo.amp.gain);
    return { tick: both(
      every(c, () => 2.4 / Math.max(0.3, c.p), (s) => {
        click(s, 0, 0.4, 1200, 1, 0.02);
        osc(s, { f: 110, f2: 55, dur: 0.15, a: 0.002, g: 0.45 });
        modal(s, { f: rand(150, 175), g: 0.25, r: [1, 2.42, 3.87], d: [0.18, 0.1, 0.06] });
        creakLite(s, rand(0.6, 1.1), rand(400, 600), 0.08, 0.3);
      }),
      every(c, () => 0.4 / Math.max(0.3, c.p), (s) => {
        noise(s, { dur: rand(0.15, 0.3), a: 0.01, g: rand(0.1, 0.2), type: 'bandpass', f: rand(900, 1600), f2: 500, q: 1 });
      }),
    ) };
  },
  saw_blade: (c) => {
    const b1 = pOsc(c, 'sawtooth', 118, 0.05);
    const b2 = pOsc(c, 'square', 236.5, 0.025);
    const lp = bq(c, 'lowpass', 1600, 2, c.out);
    b1.amp.disconnect(); b2.amp.disconnect(); b1.amp.connect(lp); b2.amp.connect(lp);
    const whine = bed(c, 'white', 'bandpass', 3200, 6, 0.06);
    lfo(c, 0.3, 200, whine.filt.frequency);
    return { tick: every(c, () => rand(3, 6), (s) => {
      const d = rand(1.2, 2.2);
      osc(s, { type: 'sawtooth', f: 2100, f2: 2600, dur: 0.3, hold: d, a: 0.2, g: 0.025, bp: 2400, bpq: 4 });
      noise(s, { dur: 0.3, a: 0.2, hold: d, g: 0.15, type: 'bandpass', f: 4200, q: 1.5 });
      for (let i = 0; i < 10; i++) click(s, rand(0, d), 0.06, rand(2500, 6000), 3, 0.006);
    }) };
  },
  crystal_hum: (c) => {
    const fs = [523.25, 783.99, 1048.5, 1568];
    for (let i = 0; i < fs.length; i++) {
      const o = pOsc(c, 'sine', fs[i], 0.03 / (i * 0.5 + 1));
      lfo(c, rand(0.1, 0.35), 0.012, o.amp.gain);
    }
    const sh = bed(c, 'white', 'bandpass', 6000, 8, 0.02);
    lfo(c, 0.2, 0.012, sh.amp.gain);
    return { tick: every(c, () => rand(1.2, 4), (s) => {
      const f = [2093, 2637, 3136, 3951][(Math.random() * 4) | 0];
      osc(s, { f, dur: 1.2, a: 0.004, g: 0.03 });
      osc(s, { f: f * 1.004, dur: 1.0, a: 0.004, g: 0.015 });
    }) };
  },
  mana_hum: (c) => {
    const base = 110;
    for (let i = 1; i <= 4; i++) {
      const o = pOsc(c, i === 1 ? 'sine' : 'triangle', base * i * (1 + (i - 1) * 0.0015), 0.07 / i);
      lfo(c, 4.5 + i * 0.3, base * i * 0.004, o.o.frequency);
      lfo(c, rand(0.08, 0.2), 0.02 / i, o.amp.gain);
    }
    const br = bed(c, 'pink', 'bandpass', 700, 3, 0.08);
    lfo(c, 0.15, 400, br.filt.frequency);
    return {};
  },
  boss_aura: (c) => {
    const sat = shaper(c, 2.5, c.out);
    const lp = bq(c, 'lowpass', 220, 1.5, sat);
    const amp = gain(c, 0.12, lp);
    pOsc(c, 'sawtooth', 55, 0.5, amp);
    pOsc(c, 'sawtooth', 58.3, 0.5, amp);   // minor-second rub
    pOsc(c, 'sawtooth', 77.8, 0.25, amp);  // tritone
    lfo(c, 3.3, 0.05, amp.gain);
    lfo(c, 0.05, 80, lp.frequency);
    pOsc(c, 'sine', 36, 0.25);
    const w = bed(c, 'pink', 'bandpass', 300, 1.5, 0.1);
    lfo(c, 0.07, 150, w.filt.frequency);
    return {};
  },
};

/** Cheap creak (pulse train through resonances) usable inside loop events. */
function creakLite(s: Ctx, dur: number, f: number, g: number, t = 0): void {
  const t0 = s.t + t;
  const o = s.ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(rand(16, 22), t0);
  o.frequency.linearRampToValueAtTime(rand(26, 36), t0 + dur * 0.5);
  o.frequency.linearRampToValueAtTime(rand(18, 24), t0 + dur);
  const b = bq(s, 'bandpass', f, 10);
  const eg = gain(s, 0, s.out);
  eg.gain.setValueAtTime(0, t0);
  eg.gain.linearRampToValueAtTime(g * 3, t0 + dur * 0.3);
  eg.gain.linearRampToValueAtTime(0, t0 + dur);
  o.connect(b); b.connect(eg);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
