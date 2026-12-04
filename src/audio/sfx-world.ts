// Creatures, world interactions / rides, and UI / progression sounds.
import { chance, click, creak, fm, gain, modal, noise, osc, pick, rand, voice, type Ctx, type SfxDef } from './dsp';
import { bell, brass, chime, choir, pluck, sparkle, swell, timpani } from './inst';

function thud(c: Ctx, t: number, g: number, f = 90, d = 0.12): void {
  osc(c, { t, f: f * 1.8, f2: f * 0.6, glide: d * 0.5, dur: d, a: 0.001, g });
  noise(c, { t, dur: d * 0.8, a: 0.002, g: g * 0.5, color: 'brown', type: 'lowpass', f: f * 6 });
}

function metal(c: Ctx, t: number, f: number, g: number, d = 0.5): void {
  modal(c, { t, f, g, r: [1, 2.32, 3.86, 5.6, 7.9, 10.4], d: [d, d * 0.8, d * 0.6, d * 0.45, d * 0.3, d * 0.2], gs: [1, 0.7, 0.55, 0.4, 0.25, 0.15], spread: 0.01 });
  click(c, t, g * 1.2, 3500, 1, 0.01);
}

function rattle(c: Ctx, t: number, dur: number, n: number, g: number, lo = 1500, hi = 4500): void {
  for (let i = 0; i < n; i++) {
    const tt = t + (dur * i) / n + rand(0, dur / n);
    modal(c, { t: tt, f: rand(lo, hi), g: g * rand(0.4, 1), r: [1, 2.7, 5.1], d: [0.06, 0.04, 0.03] });
  }
}

function grind(c: Ctx, t: number, dur: number, g: number, f = 300): void {
  const n = noise(c, { t, dur: dur * 0.3, a: dur * 0.15, hold: dur * 0.55, g, color: 'brown', type: 'bandpass', f, q: 1.2 });
  const l = c.ac.createOscillator(); l.type = 'square'; l.frequency.value = rand(14, 22);
  l.connect(gain(c, g * 0.4, n.gain));
  l.start(c.t + t); l.stop(c.t + t + dur + 0.05); c.srcs.push(l);
  noise(c, { t, dur: dur * 0.3, a: dur * 0.2, hold: dur * 0.5, g: g * 0.25, type: 'bandpass', f: f * 6, q: 2 });
}

function water(c: Ctx, t: number, dur: number, g: number): void {
  noise(c, { t, dur, a: 0.02, g, type: 'bandpass', f: 1200, f2: 500, q: 0.8 });
  noise(c, { t, dur: dur * 0.7, a: 0.03, g: g * 0.6, color: 'brown', type: 'lowpass', f: 600 });
  for (let i = 0; i < 6; i++) {
    const f = rand(500, 1500);
    osc(c, { t: t + rand(0, dur), f, f2: f * 2, glide: 0.04, dur: 0.05, a: 0.002, g: g * 0.2 });
  }
}

const VOWEL = {
  a: [800, 1200, 2600], e: [500, 1800, 2600], i: [300, 2200, 2900], o: [500, 850, 2500], u: [350, 700, 2400],
  ah: [700, 1100, 2500], uh: [550, 1000, 2400],
} as const;

export const WORLD_SFX = {
  // ───────────────────────── creatures ─────────────────────────
  wolf_growl: { v: 0.8, rev: 0.15, cd: 0.2, jit: 0.08, f: (c) => {
    const d = rand(0.9, 1.4);
    voice(c, { dur: d, a: 0.15, g: 0.5, f0: [68, 76, 70, 74, 64], fmt: [VOWEL.uh, VOWEL.o, VOWEL.uh, VOWEL.u], rough: 0.85, roughRate: rand(30, 42), breath: 0.35, drive: 3 });
    noise(c, { dur: d * 0.6, a: 0.2, g: 0.08, color: 'pink', type: 'bandpass', f: 350, q: 2 });
    return d + 0.1;
  } },
  wolf_howl: { v: 1.1, rev: 0.55, echo: 0.35, cd: 0.5, jit: 0.06, f: (c) => {
    const d = rand(2.4, 3.2);
    const f0 = [360, 500, 600, 610, 600, 590, 560, 420];
    voice(c, { dur: d, a: 0.25, g: 0.35, f0, fmt: [VOWEL.u, VOWEL.o, VOWEL.o, VOWEL.uh, VOWEL.o, VOWEL.u], type: 'triangle', vib: 18, breath: 0.08, q: 10 });
    osc(c, { f: 360, pts: f0, glide: d + 0.25, dur: d * 0.3, hold: d * 0.7, a: 0.25, g: 0.06, vib: 5.5, vibDepth: 0.006 });
    return d + 0.4;
  } },
  wolf_bite: { v: 0.8, rev: 0.1, f: (c) => {
    voice(c, { dur: 0.15, a: 0.02, g: 0.3, f0: [110, 140], fmt: [VOWEL.ah, VOWEL.uh], rough: 0.8, breath: 0.6, drive: 4 });
    click(c, 0.12, 0.8, 2200, 1.2, 0.015);
    click(c, 0.125, 0.4, 4500, 2, 0.008);
    thud(c, 0.12, 0.35, 120, 0.06);
    return 0.35;
  } },
  boar_grunt: { v: 0.7, rev: 0.12, cd: 0.15, jit: 0.08, f: (c) => {
    const n = chance(0.5) ? 2 : 3;
    let t = 0;
    for (let i = 0; i < n; i++) {
      const d = rand(0.12, 0.22);
      voice(c, { t, dur: d, a: 0.02, g: 0.35, f0: [95, 115, 80], fmt: [[300, 700, 2200], [350, 750, 2200]], rough: 0.95, roughRate: rand(16, 24), breath: 0.5, drive: 3 });
      t += d + rand(0.06, 0.14);
    }
    return t + 0.1;
  } },
  boar_charge: { v: 0.85, rev: 0.12, f: (c) => {
    voice(c, { dur: 0.6, a: 0.05, g: 0.3, f0: [380, 720, 640, 480], fmt: [[800, 1500, 3000], [900, 1700, 3100], [700, 1400, 2900]], rough: 0.5, breath: 0.4, drive: 2.5 });
    for (let i = 0; i < 8; i++) thud(c, 0.1 + i * 0.09 + rand(0, 0.02), 0.3, rand(70, 90), 0.06);
    noise(c, { t: 0.1, dur: 0.6, a: 0.1, g: 0.08, type: 'bandpass', f: 1500, q: 0.8 });
    return 1.0;
  } },
  bear_roar: { v: 1, rev: 0.4, echo: 0.3, cd: 0.4, jit: 0.06, pri: 2, f: (c) => {
    const d = rand(1.6, 2.1);
    voice(c, { dur: d, a: 0.12, g: 0.6, f0: [85, 140, 130, 110, 75], fmt: [VOWEL.uh, VOWEL.ah, VOWEL.a, VOWEL.ah, VOWEL.o], rough: 0.9, roughRate: rand(26, 34), breath: 0.7, drive: 5, q: 5 });
    noise(c, { dur: d * 0.5, a: 0.15, hold: d * 0.4, g: 0.2, color: 'pink', type: 'bandpass', f: 600, f2: 400, q: 1.5, drive: 2 });
    osc(c, { f: 46, dur: d * 0.5, hold: d * 0.4, a: 0.15, g: 0.3 });
    return d + 0.2;
  } },
  spider_skitter: { v: 1.4, rev: 0.12, cd: 0.1, f: (c) => {
    const d = rand(0.45, 0.8);
    let t = 0;
    while (t < d) {
      click(c, t, rand(0.15, 0.4), rand(2800, 6500), rand(2, 5), 0.005);
      t += rand(0.012, 0.035);
    }
    noise(c, { dur: d * 0.5, a: d * 0.3, g: 0.04, type: 'highpass', f: 5000 });
    return d + 0.05;
  } },
  spider_hiss: { v: 0.65, rev: 0.15, cd: 0.2, f: (c) => {
    const n = noise(c, { dur: 0.4, a: 0.06, hold: 0.2, g: 0.45, type: 'bandpass', f: 4500, f2: 3200, q: 1.5 });
    const l = c.ac.createOscillator(); l.frequency.value = rand(22, 32);
    l.connect(gain(c, 0.2, n.gain)); l.start(c.t); l.stop(c.t + 0.75); c.srcs.push(l);
    noise(c, { dur: 0.3, a: 0.05, hold: 0.15, g: 0.12, type: 'highpass', f: 7000 });
    for (let i = 0; i < 3; i++) click(c, 0.02 + i * 0.03, 0.2, 3500, 3, 0.005);
    return 0.7;
  } },
  bat_screech: { v: 1.4, rev: 0.25, cd: 0.1, f: (c) => {
    const n = (rand(3, 6)) | 0;
    let t = 0;
    for (let i = 0; i < n; i++) {
      const f = rand(4200, 6800);
      fm(c, { t, f, f2: f * 0.6, ratio: 1.47, index: 1.5, index2: 0.3, dur: rand(0.03, 0.06), a: 0.002, g: 0.12 });
      t += rand(0.04, 0.09);
    }
    return t + 0.1;
  } },
  construct_clank: { v: 0.85, rev: 0.3, cd: 0.1, f: (c) => {
    thud(c, 0, 0.6, 65, 0.18);
    metal(c, 0.002, rand(170, 210), 0.22, 0.8);
    metal(c, 0.06, rand(560, 700), 0.08, 0.3);
    osc(c, { t: 0.08, type: 'sawtooth', f: 320, f2: 480, dur: 0.18, a: 0.02, g: 0.05, lp: 1500 });
    rattle(c, 0.04, 0.2, 4, 0.04, 1200, 3000);
    return 0.9;
  } },
  construct_charge: { v: 0.85, rev: 0.3, f: (c) => {
    const d = 1.2;
    osc(c, { type: 'sawtooth', f: 180, f2: 900, glide: d, dur: 0.1, hold: d - 0.1, a: 0.1, g: 0.1, lp: 800, lp2: 4000, q: 6 });
    osc(c, { type: 'square', f: 60, f2: 120, glide: d, dur: 0.1, hold: d - 0.1, a: 0.2, g: 0.08, lp: 400 });
    noise(c, { dur: 0.1, a: d, g: 0.12, type: 'bandpass', f: 800, f2: 5000, sweep: d, q: 3 });
    rattle(c, 0.2, 0.9, 10, 0.03, 2000, 5000);
    thud(c, d, 0.5, 70, 0.15);
    metal(c, d, 240, 0.15, 0.5);
    return d + 0.6;
  } },
  wisp_hum: { v: 1, rev: 0.5, cd: 0.4, jit: 0.03, f: (c) => {
    const d = 1.6;
    const f = 440;
    osc(c, { f, dur: 0.5, hold: d - 0.5, a: 0.4, g: 0.08, vib: 6, vibDepth: 0.004 });
    osc(c, { f: f * 1.5, dur: 0.5, hold: d - 0.6, a: 0.5, g: 0.05, detune: 6 });
    osc(c, { f: f * 2.01, dur: 0.4, hold: d - 0.7, a: 0.6, g: 0.035 });
    noise(c, { dur: 0.5, a: 0.5, hold: 0.5, g: 0.06, type: 'bandpass', f: 3000, q: 3 });
    return d + 0.1;
  } },
  wisp_burst: { v: 0.6, rev: 0.5, f: (c) => {
    noise(c, { dur: 0.35, a: 0.005, g: 0.35, type: 'highpass', f: 2500 });
    osc(c, { f: 220, f2: 90, dur: 0.25, a: 0.004, g: 0.3 });
    sparkle(c, 0, 14, 0.5, 0.07, 2000, 8000);
    chime(c, 0.02, 1760, 0.06, 0.6);
    return 1.0;
  } },
  owl_screech: { v: 0.9, rev: 0.5, echo: 0.3, cd: 0.5, f: (c) => {
    const d = rand(0.9, 1.3);
    noise(c, { dur: d * 0.6, a: 0.08, hold: d * 0.3, g: 0.45, type: 'bandpass', f: 2800, f2: 2200, q: 3 });
    fm(c, { f: 1400, f2: 1150, ratio: 1.01, index: 3, index2: 2, dur: d * 0.6, hold: d * 0.3, a: 0.08, g: 0.06, type: 'sawtooth' });
    noise(c, { dur: d * 0.5, a: 0.1, hold: d * 0.3, g: 0.15, type: 'bandpass', f: 5200, q: 4 });
    return d + 0.1;
  } },
  treant_groan: { v: 0.9, rev: 0.5, echo: 0.2, cd: 0.5, jit: 0.06, f: (c) => {
    const d = rand(2.2, 3.0);
    creak(c, { dur: d, rate: [12, 9, 15, 8, 11], f: 320, q: 6, g: 0.4 });
    creak(c, { t: 0.2, dur: d * 0.8, rate: [22, 30, 18], f: 850, q: 9, g: 0.15 });
    voice(c, { dur: d, a: 0.4, g: 0.25, f0: [44, 50, 46, 38], fmt: [VOWEL.o, VOWEL.u, VOWEL.uh], rough: 0.6, roughRate: 11, breath: 0.4, drive: 3 });
    for (let i = 0; i < 4; i++) click(c, rand(0.2, d), 0.3, rand(1200, 2500), 2, 0.02);
    return d + 0.2;
  } },
  human_shout: { v: 0.75, rev: 0.3, echo: 0.2, cd: 0.3, jit: 0.1, f: (c) => {
    const shouts = [
      { f0: [170, 230, 210], fmt: [VOWEL.e, VOWEL.e, VOWEL.i], d: 0.35 },          // "hey!"
      { f0: [190, 240, 200], fmt: [VOWEL.o, VOWEL.o, VOWEL.i], d: 0.32 },          // "oi!"
      { f0: [200, 250, 230, 180], fmt: [VOWEL.e, VOWEL.e, VOWEL.a, VOWEL.a], d: 0.5 }, // "there!"
    ];
    const s = pick(shouts);
    noise(c, { dur: 0.05, a: 0.02, g: 0.12, type: 'bandpass', f: 1800, q: 1 });
    voice(c, { t: 0.04, dur: s.d, a: 0.03, g: 0.4, f0: s.f0, fmt: s.fmt, breath: 0.2, rough: 0.15, drive: 2 });
    return s.d + 0.1;
  } },
  enemy_alert: { v: 0.6, rev: 0.35, cd: 0.25, jit: 0.02, f: (c) => {
    thud(c, 0, 0.6, 60, 0.3);
    noise(c, { dur: 0.15, a: 0.002, g: 0.25, color: 'pink', type: 'lowpass', f: 1500, f2: 300 });
    osc(c, { type: 'sawtooth', f: 1046, dur: 0.35, a: 0.03, g: 0.04, lp: 3000, detune: -10 });
    osc(c, { type: 'sawtooth', f: 1108.7, dur: 0.35, a: 0.03, g: 0.04, lp: 3000, detune: 10 });
    osc(c, { type: 'sawtooth', f: 146.8, dur: 0.4, a: 0.01, g: 0.08, lp: 800 });
    noise(c, { t: 0.01, dur: 0.3, a: 0.02, g: 0.06, type: 'bandpass', f: 3000, f2: 6000, q: 6 });
    return 0.6;
  } },
  enemy_death_dissolve: { v: 0.9, rev: 0.55, f: (c) => {
    noise(c, { dur: 1.0, a: 0.05, g: 0.3, type: 'bandpass', f: 1800, f2: 8000, q: 1.2 });
    noise(c, { dur: 0.6, a: 0.01, g: 0.12, color: 'pink', type: 'lowpass', f: 600, f2: 150 });
    for (let i = 0; i < 8; i++) {
      const f = 2800 - i * 220;
      osc(c, { t: 0.05 + i * 0.07, f: f * rand(0.97, 1.03), dur: 0.35, a: 0.003, g: 0.04 });
    }
    osc(c, { type: 'triangle', f: 587.3, dur: 0.6, a: 0.05, hold: 0.2, g: 0.04 });
    osc(c, { type: 'triangle', f: 880, dur: 0.6, a: 0.05, hold: 0.2, g: 0.03 });
    return 1.3;
  } },
  boss_roar: { v: 0.9, rev: 0.5, echo: 0.45, duck: 0.6, cd: 0.5, pri: 3, jit: 0.04, f: (c) => {
    const d = rand(2.6, 3.2);
    voice(c, { dur: d, a: 0.2, g: 0.6, f0: [60, 95, 90, 80, 55], fmt: [VOWEL.uh, VOWEL.ah, VOWEL.a, VOWEL.o, VOWEL.u], rough: 0.95, roughRate: 22, breath: 0.8, drive: 6, q: 5 });
    voice(c, { t: 0.05, dur: d * 0.9, a: 0.25, g: 0.25, f0: [125, 190, 175, 150, 110], fmt: [VOWEL.ah, VOWEL.a, VOWEL.a, VOWEL.o], rough: 0.7, breath: 0.5, drive: 4, q: 6 });
    osc(c, { f: 34, dur: d * 0.5, hold: d * 0.4, a: 0.3, g: 0.6 });
    noise(c, { dur: d * 0.5, a: 0.3, hold: d * 0.3, g: 0.2, color: 'brown', type: 'lowpass', f: 400 });
    return d + 0.3;
  } },
  boss_slam: { v: 1.3, rev: 0.5, echo: 0.5, duck: 0.8, pri: 3, f: (c) => {
    osc(c, { f: 75, f2: 24, glide: 0.4, dur: 0.9, a: 0.001, g: 1.0, drive: 4 });
    noise(c, { dur: 0.12, a: 0.0005, g: 0.8, type: 'highpass', f: 1500, drive: 3 });
    noise(c, { dur: 0.5, a: 0.002, g: 0.8, color: 'pink', type: 'lowpass', f: 1200, f2: 150, drive: 2 });
    noise(c, { t: 0.05, dur: 2.5, a: 0.1, g: 0.35, color: 'brown', type: 'lowpass', f: 250, f2: 60 });
    for (let i = 0; i < 18; i++) click(c, 0.1 + rand(0, 1.3), rand(0.05, 0.25), rand(1500, 5000), 2, 0.01);
    return 2.8;
  } },
  boss_phase: { v: 1, rev: 0.6, echo: 0.3, duck: 0.6, pri: 3, jit: 0, f: (c) => {
    swell(c, 0, 1.8, 0.4, 300, 6000);
    const ch = [146.8, 155.6, 220, 311.1];
    for (const f of ch) brass(c, 1.8, f, 1.2, 0.09, 0.02);
    osc(c, { t: 1.8, f: 90, f2: 28, glide: 0.8, dur: 1.2, a: 0.002, g: 0.8, drive: 3 });
    noise(c, { t: 1.8, dur: 1.5, a: 0.002, g: 0.3, color: 'pink', type: 'lowpass', f: 3000, f2: 200 });
    modal(c, { t: 1.8, f: 233, g: 0.12, r: [1, 2.32, 4.25, 6.6], d: [2, 1.5, 1, 0.6] });
    return 3.4;
  } },

  // ───────────────────────── world / rides ─────────────────────────
  lift_start: { v: 0.8, rev: 0.3, f: (c) => {
    thud(c, 0, 0.6, 70, 0.2);
    metal(c, 0, 260, 0.1, 0.5);
    rattle(c, 0.05, 0.4, 10, 0.05, 1500, 4000);
    osc(c, { type: 'sawtooth', f: 25, f2: 55, glide: 1.0, dur: 0.3, hold: 0.8, a: 0.2, g: 0.15, lp: 300 });
    creak(c, { t: 0.1, dur: 0.6, rate: [20, 32], f: 650, q: 9, g: 0.12 });
    return 1.3;
  } },
  lift_stop: { v: 0.8, rev: 0.3, f: (c) => {
    osc(c, { type: 'sawtooth', f: 55, f2: 22, glide: 0.6, dur: 0.6, a: 0.01, g: 0.15, lp: 300 });
    thud(c, 0.45, 0.8, 60, 0.25);
    metal(c, 0.45, 230, 0.12, 0.6);
    rattle(c, 0.5, 0.5, 9, 0.05, 1500, 4000);
    return 1.3;
  } },
  cart_brake: { v: 0.8, rev: 0.3, f: (c) => {
    const d = 1.1;
    fm(c, { f: 2300, f2: 1900, ratio: 1.41, index: 1.2, index2: 0.6, dur: 0.3, hold: d - 0.3, a: 0.02, g: 0.08, type: 'sawtooth' });
    osc(c, { f: 3150, f2: 2800, dur: 0.3, hold: d - 0.4, a: 0.03, g: 0.04, vib: 13, vibDepth: 0.01 });
    noise(c, { dur: 0.3, a: 0.02, hold: d - 0.3, g: 0.2, type: 'highpass', f: 3500 });
    for (let i = 0; i < 12; i++) click(c, rand(0, d), 0.12, rand(4000, 8000), 3, 0.004);
    thud(c, d, 0.4, 70, 0.15);
    return d + 0.3;
  } },
  zipline_attach: { v: 0.7, rev: 0.2, f: (c) => {
    metal(c, 0, 1900, 0.12, 0.25);
    click(c, 0.04, 0.5, 2800, 1.5, 0.012);
    osc(c, { t: 0.04, type: 'triangle', f: 82, dur: 0.6, a: 0.002, g: 0.2, lp: 700, vib: 6, vibDepth: 0.02 });
    noise(c, { t: 0.1, dur: 0.4, a: 0.2, g: 0.12, type: 'bandpass', f: 1500, f2: 2500, q: 3 });
    return 0.8;
  } },
  canoe_paddle: { v: 1, rev: 0.12, cd: 0.2, f: (c) => {
    osc(c, { f: 260, f2: 700, glide: 0.05, dur: 0.06, a: 0.002, g: 0.2 });
    water(c, 0.02, 0.55, 0.25);
    woodKnock(c, 0.0, 240, 0.08, 0.06);
    return 0.8;
  } },
  door_wood: { v: 0.7, rev: 0.25, f: (c) => {
    click(c, 0, 0.35, 2400, 2, 0.012);
    metal(c, 0.005, 1700, 0.04, 0.12);
    creak(c, { t: 0.08, dur: 0.9, rate: [18, 34, 26, 40, 22], f: rand(650, 900), q: 12, g: 0.18 });
    thud(c, 1.0, 0.5, 85, 0.15);
    woodKnock(c, 1.0, 140, 0.3, 0.15);
    return 1.3;
  } },
  door_stone: { v: 0.9, rev: 0.45, echo: 0.2, f: (c) => {
    grind(c, 0, 1.6, 0.5, 260);
    thud(c, 1.6, 0.9, 50, 0.35);
    noise(c, { t: 1.6, dur: 0.5, a: 0.005, g: 0.2, color: 'pink', type: 'lowpass', f: 1500, f2: 200 });
    for (let i = 0; i < 6; i++) click(c, rand(0.1, 1.5), 0.15, rand(2000, 4500), 2, 0.008);
    return 2.3;
  } },
  chest_open: { v: 0.7, rev: 0.2, f: (c) => {
    click(c, 0, 0.4, 2200, 2, 0.012);
    metal(c, 0.01, 1450, 0.06, 0.2);
    creak(c, { t: 0.12, dur: 0.6, rate: [22, 36, 28], f: 750, q: 11, g: 0.16 });
    thud(c, 0.72, 0.4, 100, 0.12);
    woodKnock(c, 0.72, 190, 0.25, 0.12);
    return 0.95;
  } },
  gate_rumble: { v: 1, rev: 0.5, echo: 0.3, duck: 0.4, f: (c) => {
    grind(c, 0, 3.0, 0.5, 140);
    osc(c, { f: 38, dur: 0.6, hold: 2.4, a: 0.4, g: 0.35 });
    rattle(c, 0.2, 2.6, 22, 0.05, 1200, 3500);
    thud(c, 3.0, 1.0, 45, 0.5);
    metal(c, 3.0, 150, 0.12, 1.2);
    return 4.0;
  } },
  lever_pull: { v: 0.75, rev: 0.25, f: (c) => {
    for (let i = 0; i < 4; i++) click(c, i * 0.06, 0.3, 2800, 3, 0.01);
    creak(c, { dur: 0.3, rate: [30, 45], f: 1100, q: 8, g: 0.08 });
    thud(c, 0.28, 0.6, 80, 0.15);
    metal(c, 0.28, 520, 0.1, 0.4);
    rattle(c, 0.35, 0.5, 6, 0.04, 1000, 2500);
    return 0.9;
  } },
  horn_elven: { v: 1.2, rev: 0.6, echo: 0.6, cd: 1, jit: 0, pri: 2, f: (c) => {
    const d = 4.2;
    brass(c, 0, 220, d, 0.12, 0.6);
    brass(c, 0.05, 330, d - 0.2, 0.08, 0.7);
    brass(c, 0.6, 440, d - 0.9, 0.05, 0.8);
    osc(c, { t: 0.3, f: 880, dur: 1.5, hold: d - 2, a: 0.8, g: 0.03, vib: 5, vibDepth: 0.004 });
    noise(c, { dur: 1.2, a: 0.4, hold: d - 1.8, g: 0.04, type: 'bandpass', f: 1800, q: 1.5 });
    return d + 0.5;
  } },
  bell_dwarven: { v: 0.9, rev: 0.55, echo: 0.4, cd: 0.5, jit: 0, pri: 2, f: (c) => {
    const f = 110;
    modal(c, { f, g: 0.4, r: [0.5, 1, 1.183, 1.506, 2, 2.514, 2.662, 3.011, 4.166], d: [7, 5, 4, 3.4, 3, 2.2, 2, 1.5, 1], gs: [0.6, 1, 0.6, 0.45, 0.5, 0.25, 0.2, 0.15, 0.1], spread: 0.002 });
    click(c, 0, 0.5, 1500, 0.8, 0.02);
    thud(c, 0, 0.4, 55, 0.3);
    return 6;
  } },
  waterfall_whoomph: { v: 0.95, rev: 0.4, duck: 0.3, f: (c) => {
    osc(c, { f: 70, f2: 35, dur: 0.8, a: 0.03, g: 0.6 });
    noise(c, { dur: 0.8, a: 0.04, g: 0.6, color: 'brown', type: 'lowpass', f: 400, f2: 120 });
    noise(c, { t: 0.05, dur: 1.4, a: 0.2, g: 0.25, type: 'bandpass', f: 2500, f2: 1200, q: 0.6 });
    return 1.8;
  } },
  rope_creak: { v: 0.8, rev: 0.2, cd: 0.25, jit: 0.1, f: (c) => {
    const d = rand(0.5, 0.9);
    creak(c, { dur: d, rate: [14, 26, 18, 22], f: rand(600, 850), q: 11, g: 0.2 });
    noise(c, { dur: d * 0.5, a: d * 0.3, g: 0.04, type: 'bandpass', f: 2200, q: 2 });
    return d + 0.05;
  } },
  anvil: { v: 0.85, rev: 0.35, echo: 0.25, cd: 0.12, f: (c) => {
    modal(c, { f: rand(1180, 1280), g: 0.25, r: [1, 2.03, 2.93, 4.15, 5.4, 6.9], d: [1.6, 1.2, 0.9, 0.6, 0.4, 0.3], gs: [1, 0.6, 0.5, 0.3, 0.2, 0.1], spread: 0.004 });
    click(c, 0, 0.9, 4000, 0.8, 0.008);
    thud(c, 0, 0.35, 130, 0.08);
    for (let i = 0; i < 3; i++) click(c, rand(0.01, 0.15), 0.1, rand(5000, 9000), 4, 0.003); // sparks
    return 1.7;
  } },

  // ───────────────────────── UI / progression ─────────────────────────
  ui_tap: { v: 0.3, rev: 0, cd: 0.03, jit: 0.02, f: (c) => {
    osc(c, { f: 1500, f2: 1300, dur: 0.045, a: 0.001, g: 0.25 });
    click(c, 0, 0.1, 4500, 1.5, 0.004);
    return 0.05;
  } },
  ui_open: { v: 0.35, rev: 0.1, jit: 0, f: (c) => {
    noise(c, { dur: 0.06, a: 0.08, g: 0.06, type: 'bandpass', f: 1200, f2: 3500, q: 1 });
    pluck(c, 0, 880, 0.12, 0.25);
    pluck(c, 0.06, 1318.5, 0.1, 0.3);
    return 0.4;
  } },
  ui_close: { v: 0.35, rev: 0.1, jit: 0, f: (c) => {
    noise(c, { dur: 0.06, a: 0.08, g: 0.06, type: 'bandpass', f: 3500, f2: 1200, q: 1 });
    pluck(c, 0, 1318.5, 0.1, 0.22);
    pluck(c, 0.06, 880, 0.1, 0.28);
    return 0.4;
  } },
  ui_error: { v: 0.4, rev: 0, cd: 0.15, jit: 0, f: (c) => {
    for (let i = 0; i < 2; i++) {
      osc(c, { t: i * 0.11, type: 'square', f: 185, dur: 0.07, a: 0.004, g: 0.08, lp: 1100 });
      osc(c, { t: i * 0.11, type: 'square', f: 196, dur: 0.07, a: 0.004, g: 0.08, lp: 1100 });
    }
    return 0.25;
  } },
  quest_accept: { v: 0.5, rev: 0.35, jit: 0, f: (c) => {
    const n = [587.33, 739.99, 880];
    n.forEach((f, i) => pluck(c, i * 0.09, f, 0.14, 0.9));
    osc(c, { type: 'triangle', f: 293.66, dur: 0.6, a: 0.1, hold: 0.2, g: 0.06, lp: 1500 });
    chime(c, 0.27, 1174.66, 0.05, 0.9);
    return 1.2;
  } },
  quest_step: { v: 0.45, rev: 0.3, jit: 0, f: (c) => {
    chime(c, 0, 880, 0.1, 0.6);
    chime(c, 0.1, 1318.5, 0.09, 0.8);
    return 0.9;
  } },
  quest_complete: { v: 0.7, rev: 0.45, jit: 0, pri: 3, f: (c) => {
    // I - IV - V - I brass fanfare in D, timpani + bells, sustained resolution
    const D = 146.83;
    const stab = (t: number, root: number, d: number, g: number) => {
      brass(c, t, root, d, g, 0.03);
      brass(c, t, root * 1.26, d, g * 0.7, 0.03);
      brass(c, t, root * 1.498, d, g * 0.7, 0.03);
    };
    stab(0, D, 0.28, 0.07);
    stab(0.3, D * 1.335, 0.28, 0.07);
    stab(0.6, D * 1.498, 0.35, 0.075);
    timpani(c, 0, 73.4, 0.35);
    timpani(c, 0.6, 110, 0.3);
    timpani(c, 1.0, 73.4, 0.5, 2);
    stab(1.0, D, 1.5, 0.08);
    brass(c, 1.0, D * 2, 1.5, 0.05, 0.05);
    bell(c, 1.0, 1174.66, 0.08, 1.8);
    bell(c, 1.05, 1479.98, 0.06, 1.6);
    sparkle(c, 1.0, 8, 0.6, 0.03, 3000, 7000);
    swell(c, 0.5, 0.5, 0.05, 2000, 9000);
    return 2.8;
  } },
  level_up: { v: 0.75, rev: 0.5, jit: 0, duck: 0.5, pri: 3, f: (c) => {
    swell(c, 0, 0.9, 0.25, 500, 10000);
    const arp = [293.66, 369.99, 440, 587.33, 739.99, 880, 1174.66];
    arp.forEach((f, i) => pluck(c, 0.15 + i * 0.09, f, 0.12, 1.2));
    osc(c, { t: 0.9, f: 110, f2: 40, glide: 0.4, dur: 0.6, a: 0.002, g: 0.7, drive: 2 });
    noise(c, { t: 0.9, dur: 1.5, a: 0.003, g: 0.2, type: 'highpass', f: 6000 });
    timpani(c, 0.9, 73.4, 0.5, 2);
    choir(c, 0.9, 293.66, 2.0, 0.06, 0.15);
    choir(c, 0.9, 369.99, 2.0, 0.045, 0.15);
    choir(c, 0.9, 440, 2.0, 0.045, 0.15);
    brass(c, 0.9, 146.83, 1.8, 0.07, 0.04);
    brass(c, 0.9, 220, 1.8, 0.05, 0.04);
    bell(c, 0.9, 1760, 0.07, 2);
    sparkle(c, 0.9, 16, 1.4, 0.03, 3000, 9000);
    return 3.1;
  } },
  loot_common: { v: 0.45, rev: 0.15, jit: 0.03, f: (c) => {
    noise(c, { dur: 0.1, a: 0.03, g: 0.12, color: 'pink', type: 'bandpass', f: 900, q: 1.2 });
    woodKnock(c, 0.02, 260, 0.15, 0.08);
    chime(c, 0.05, 1046.5, 0.07, 0.4);
    return 0.5;
  } },
  loot_rare: { v: 0.55, rev: 0.35, jit: 0, f: (c) => {
    chime(c, 0, 1174.66, 0.1, 0.7);
    chime(c, 0.08, 1760, 0.09, 0.9);
    sparkle(c, 0.05, 8, 0.5, 0.035, 3500, 8000);
    swell(c, 0, 0.3, 0.06, 2000, 8000);
    osc(c, { f: 146.8, f2: 110, dur: 0.3, a: 0.01, g: 0.15 });
    return 1.0;
  } },
  loot_legendary: { v: 0.75, rev: 0.55, jit: 0, duck: 0.5, pri: 3, f: (c) => {
    osc(c, { f: 90, f2: 32, glide: 0.5, dur: 0.9, a: 0.002, g: 0.7, drive: 2.5 });
    noise(c, { dur: 0.4, a: 0.002, g: 0.3, color: 'pink', type: 'lowpass', f: 2500, f2: 300 });
    swell(c, 0.1, 1.0, 0.18, 800, 10000);
    const notes = [293.66, 440, 587.33, 830.6, 1108.7]; // D lydian colour (G#)
    notes.forEach((f, i) => bell(c, 0.25 + i * 0.07, f * 2, 0.06, 2.2));
    choir(c, 0.3, 293.66, 2.2, 0.07, 0.5);
    choir(c, 0.3, 440, 2.2, 0.05, 0.5);
    choir(c, 0.3, 554.37, 2.2, 0.045, 0.5);
    sparkle(c, 0.3, 24, 1.8, 0.03, 3000, 10000);
    return 2.8;
  } },
  xp_tick: { v: 0.25, rev: 0.05, cd: 0.025, jit: 0.01, f: (c) => {
    osc(c, { f: 1975.5, dur: 0.05, a: 0.002, g: 0.15 });
    osc(c, { f: 3951, dur: 0.02, a: 0.001, g: 0.04 });
    return 0.08;
  } },
  discover: { v: 0.6, rev: 0.6, jit: 0, pri: 2, f: (c) => {
    // a quiet "new place" motif: rising D-A-E-F#, soft pad swell
    swell(c, 0, 1.2, 0.08, 500, 5000);
    const pad = [146.83, 220, 329.63];
    for (const f of pad) osc(c, { type: 'sawtooth', f, dur: 1.2, a: 0.9, hold: 0.6, g: 0.025, lp: 900, detune: rand(-6, 6) });
    const m = [587.33, 880, 1318.5, 1479.98];
    m.forEach((f, i) => pluck(c, 0.3 + i * 0.28, f, 0.1, 1.5, 2600));
    chime(c, 1.15, 2959.96, 0.03, 1.2);
    return 2.8;
  } },
  collectible: { v: 0.7, rev: 0.35, jit: 0, f: (c) => {
    const n = [1318.5, 1760, 2637];
    n.forEach((f, i) => chime(c, i * 0.06, f, 0.08, 0.5));
    sparkle(c, 0.12, 6, 0.4, 0.03, 4000, 9000);
    return 0.9;
  } },
  coin: { v: 0.45, rev: 0.15, cd: 0.03, jit: 0.04, f: (c) => {
    const f = rand(2050, 2250);
    modal(c, { f, g: 0.14, r: [1, 2.48, 3.9, 5.3], d: [0.35, 0.25, 0.15, 0.1] });
    modal(c, { t: rand(0.07, 0.1), f: f * 1.06, g: 0.08, r: [1, 2.48, 3.9], d: [0.25, 0.15, 0.1] });
    click(c, 0, 0.12, 6000, 2, 0.004);
    return 0.45;
  } },
} satisfies Record<string, SfxDef>;

function woodKnock(c: Ctx, t: number, f: number, g: number, d = 0.1): void {
  modal(c, { t, f, g, r: [1, 2.42, 3.87, 5.3], d: [d, d * 0.6, d * 0.4, d * 0.25], gs: [1, 0.5, 0.3, 0.15], spread: 0.03 });
  click(c, t, g * 0.6, 1800, 0.8, 0.01);
}
