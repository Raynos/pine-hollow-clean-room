// Weapons, projectiles/impacts and player sounds.
import { chance, click, creak, gain, modal, noise, osc, rand, voice, type Ctx, type SfxDef } from './dsp';
import { chime, sparkle, swell } from './inst';
import type { Env } from './types';

export function metalTink(c: Ctx, t: number, f: number, g: number, d = 0.12): void {
  modal(c, { t, f, g, r: [1, 2.76, 5.4, 8.93], d: [d, d * 0.7, d * 0.5, d * 0.3], gs: [1, 0.6, 0.4, 0.2], spread: 0.02 });
}

export function slide(c: Ctx, t: number, dur: number, g: number, f1: number, f2: number): void {
  noise(c, { t, dur, a: dur * 0.3, g, type: 'bandpass', f: f1, f2, q: 2.5 });
  noise(c, { t, dur: dur * 0.8, a: dur * 0.2, g: g * 0.4, type: 'highpass', f: 5000 });
}

export function clack(c: Ctx, t: number, g: number, f = 2500, body = 220): void {
  click(c, t, g, f, 1.2, 0.015);
  click(c, t + 0.002, g * 0.6, f * 2.1, 2, 0.01);
  osc(c, { t, f: body, f2: body * 0.6, dur: 0.05, a: 0.0005, g: g * 0.5 });
}

export function woodKnock(c: Ctx, t: number, f: number, g: number, d = 0.1): void {
  modal(c, { t, f, g, r: [1, 2.42, 3.87, 5.3], d: [d, d * 0.6, d * 0.4, d * 0.25], gs: [1, 0.5, 0.3, 0.15], spread: 0.03 });
  click(c, t, g * 0.6, 1800, 0.8, 0.01);
}

export function grains(c: Ctx, t: number, n: number, spread: number, g: number, lo: number, hi: number, dur = 0.006): void {
  for (let i = 0; i < n; i++) {
    noise(c, { t: t + rand(0, spread) * (i / n + 0.3), dur: rand(dur * 0.5, dur * 1.5), a: 0.0004, g: g * rand(0.3, 1), type: 'bandpass', f: rand(lo, hi), q: rand(1.5, 4) });
  }
}

export function bubbles(c: Ctx, t: number, n: number, spread: number, g: number, lo = 400, hi = 1400): void {
  for (let i = 0; i < n; i++) {
    const f = rand(lo, hi);
    osc(c, { t: t + rand(0, spread), f, f2: f * rand(1.6, 2.6), glide: 0.04, dur: rand(0.03, 0.07), a: 0.002, g: g * rand(0.4, 1) });
  }
}

export function whoosh(c: Ctx, t: number, dur: number, g: number, f1: number, f2: number, q = 1.4): void {
  noise(c, { t, dur: dur * 0.6, a: dur * 0.4, g, type: 'bandpass', f: f1, f2, sweep: dur, q });
}

export function thud(c: Ctx, t: number, g: number, f = 90, d = 0.12): void {
  osc(c, { t, f: f * 1.8, f2: f * 0.6, glide: d * 0.5, dur: d, a: 0.001, g });
  noise(c, { t, dur: d * 0.8, a: 0.002, g: g * 0.5, color: 'brown', type: 'lowpass', f: f * 6 });
}

export function cloth(c: Ctx, t: number, dur: number, g: number): void {
  noise(c, { t, dur: dur * 0.6, a: dur * 0.4, g, color: 'pink', type: 'bandpass', f: 1400, f2: 2600, q: 0.8 });
  noise(c, { t: t + dur * 0.2, dur: dur * 0.5, a: dur * 0.2, g: g * 0.5, type: 'highpass', f: 4500 });
}

export const COMBAT_SFX = {
  // ───────────────────────── weapons ─────────────────────────
  bow_draw: { v: 0.8, rev: 0.12, f: (c) => {
    creak(c, { dur: 0.75, rate: [24, 38, 52, 60], f: 1150, q: 11, g: 0.22 });
    creak(c, { t: 0.05, dur: 0.65, rate: [9, 14, 17], f: 420, q: 6, g: 0.18 });
    cloth(c, 0, 0.5, 0.12);
    osc(c, { f: 260, f2: 360, glide: 0.75, dur: 0.15, hold: 0.6, a: 0.1, g: 0.025, type: 'triangle', lp: 900 });
    click(c, 0.72, 0.08, 1200, 2);
    return 0.85;
  } },
  crossbow_fire: { v: 1, rev: 0.22, echo: 0.18, f: (c) => {
    noise(c, { dur: 0.02, a: 0.0003, g: 0.9, type: 'bandpass', f: 1800, q: 0.9, drive: 2 });
    thud(c, 0, 0.8, 95, 0.14);
    osc(c, { type: 'sawtooth', f: 105, f2: 82, glide: 0.02, dur: 0.22, a: 0.0008, g: 0.35, lp: 2200, lp2: 200, q: 3 });
    woodKnock(c, 0.004, 380, 0.4, 0.08);
    metalTink(c, 0.01, 2100, 0.08, 0.18);
    whoosh(c, 0.008, 0.26, 0.3, 2800, 800, 1.8);
    return 0.4;
  } },
  crossbow_crank: { v: 0.6, rev: 0.12, f: (c) => {
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = 0.75 * Math.pow(i / n, 0.85);
      click(c, t, 0.4, rand(2600, 3400), 2.5, 0.012);
      click(c, t + 0.004, 0.15, 900, 2, 0.02);
    }
    creak(c, { dur: 0.8, rate: [30, 44, 50], f: 800, q: 10, g: 0.12 });
    osc(c, { type: 'sawtooth', f: 140, f2: 190, dur: 0.6, a: 0.1, g: 0.04, lp: 700 });
    clack(c, 0.86, 0.6, 2200, 260);
    metalTink(c, 0.86, 1700, 0.12, 0.2);
    return 1.1;
  } },
  lever_cycle: { v: 0.7, rev: 0.15, f: (c) => {
    // lever down: unlock + bolt back
    clack(c, 0, 0.55, 2300, 240);
    slide(c, 0.01, 0.09, 0.25, 2600, 1500);
    metalTink(c, 0.02, 1900, 0.1, 0.12);
    // lever up: chamber + lock
    slide(c, 0.17, 0.08, 0.22, 1400, 2600);
    clack(c, 0.26, 0.75, 2000, 200);
    metalTink(c, 0.26, 1500, 0.12, 0.16);
    // spent casing tinkle
    const ct = rand(0.45, 0.55);
    metalTink(c, ct, 4200, 0.07, 0.2);
    metalTink(c, ct + 0.11, 4300, 0.04, 0.14);
    metalTink(c, ct + 0.18, 4250, 0.02, 0.1);
    return 0.9;
  } },
  revolver_cock: { v: 0.65, rev: 0.12, f: (c) => {
    click(c, 0, 0.3, 3000, 2, 0.01);
    creak(c, { t: 0.005, dur: 0.12, rate: [80, 120], f: 2400, q: 8, g: 0.08 });
    for (let i = 0; i < 3; i++) click(c, 0.04 + i * 0.03, 0.12, 4200, 3, 0.006);
    clack(c, 0.15, 0.55, 2600, 320);
    metalTink(c, 0.15, 2300, 0.1, 0.15);
    return 0.35;
  } },
  elven_fire: { v: 0.9, rev: 0.45, echo: 0.3, duck: 0.2, jit: 0.02, f: (c) => {
    // crystalline harmonic bolt with airy release and a felt low body
    const root = 1318.5;
    modal(c, { f: root, g: 0.22, r: [1, 2.0, 2.76, 4.2, 5.4], d: [1.1, 0.8, 0.55, 0.35, 0.25], gs: [1, 0.5, 0.45, 0.25, 0.15], spread: 0.003 });
    osc(c, { type: 'triangle', f: 659.3, dur: 0.7, a: 0.004, g: 0.16 });
    osc(c, { type: 'triangle', f: 987.8, dur: 0.6, a: 0.006, g: 0.1 });
    for (let i = 0; i < 4; i++) osc(c, { t: i * 0.022, f: root * [1, 1.122, 1.414, 1.682][i] * 2, dur: 0.18, a: 0.001, g: 0.06 });
    noise(c, { dur: 0.25, a: 0.004, g: 0.45, type: 'bandpass', f: 7000, f2: 2200, q: 1.2 });
    noise(c, { dur: 0.5, a: 0.02, g: 0.18, type: 'highpass', f: 6000 });
    osc(c, { f: 190, f2: 60, glide: 0.08, dur: 0.18, a: 0.002, g: 0.55, drive: 1.5 });
    return 1.2;
  } },
  elven_charge: { v: 1, rev: 0.4, jit: 0.02, f: (c) => {
    const d = 1.3;
    for (let i = 0; i < 3; i++) {
      osc(c, { f: 220 * (i + 1) * 1.001, f2: 880 * (i + 1), glide: d, dur: 0.12, hold: d - 0.12, a: d * 0.7, g: 0.08 / (i + 1), vib: 7 + i * 2, vibDepth: 0.008 });
    }
    noise(c, { dur: 0.15, a: d, g: 0.18, type: 'bandpass', f: 1200, f2: 7000, sweep: d, q: 2 });
    sparkle(c, 0.4, 10, 0.9, 0.035, 3000, 8000);
    return d + 0.2;
  } },
  dwarven_vent: { v: 0.75, rev: 0.3, f: (c) => {
    clack(c, 0, 0.5, 1800, 150);
    thud(c, 0.01, 0.4, 60, 0.25);
    noise(c, { t: 0.03, dur: 0.9, a: 0.03, hold: 0.4, g: 0.45, type: 'bandpass', f: 5200, f2: 2600, q: 0.7 });
    noise(c, { t: 0.03, dur: 1.0, a: 0.05, hold: 0.3, g: 0.2, type: 'highpass', f: 8000 });
    osc(c, { t: 0.05, f: 2300, f2: 1700, dur: 0.7, a: 0.05, hold: 0.3, g: 0.018, vib: 11, vibDepth: 0.015 });
    metalTink(c, 1.2, 1200, 0.1, 0.25);
    return 1.5;
  } },
  reload_mag_out: { v: 1, rev: 0.1, f: (c) => {
    click(c, 0, 0.35, 3200, 2, 0.01);
    slide(c, 0.03, 0.11, 0.22, 1900, 1100);
    metalTink(c, 0.12, 2700, 0.06, 0.1);
    cloth(c, 0.12, 0.15, 0.05);
    return 0.35;
  } },
  reload_mag_in: { v: 0.7, rev: 0.12, f: (c) => {
    slide(c, 0, 0.08, 0.2, 1100, 2000);
    clack(c, 0.09, 0.7, 2300, 210);
    clack(c, 0.105, 0.3, 3100, 300);
    metalTink(c, 0.09, 1800, 0.08, 0.12);
    return 0.3;
  } },
  reload_shell: { v: 0.55, rev: 0.1, f: (c) => {
    metalTink(c, 0, 3300, 0.12, 0.18);
    slide(c, 0.02, 0.05, 0.15, 2200, 2900);
    clack(c, 0.08, 0.4, 2600, 260);
    return 0.3;
  } },
  reload_bolt: { v: 0.7, rev: 0.12, f: (c) => {
    clack(c, 0, 0.4, 2600, 260);
    slide(c, 0.02, 0.1, 0.25, 1600, 2800);
    metalTink(c, 0.12, 2200, 0.06, 0.1);
    slide(c, 0.2, 0.08, 0.25, 2800, 1500);
    clack(c, 0.29, 0.8, 2100, 190);
    metalTink(c, 0.29, 1600, 0.12, 0.18);
    return 0.55;
  } },
  dry_fire: { v: 0.55, rev: 0.08, f: (c) => {
    click(c, 0, 0.45, 4200, 2.5, 0.008);
    click(c, 0.003, 0.25, 1500, 2, 0.015);
    metalTink(c, 0.001, 2900, 0.05, 0.06);
    osc(c, { f: 320, f2: 180, dur: 0.03, a: 0.0005, g: 0.15 });
    return 0.15;
  } },
  holster: { v: 0.8, rev: 0.08, f: (c) => {
    noise(c, { dur: 0.18, a: 0.08, g: 0.25, color: 'pink', type: 'bandpass', f: 1000, f2: 600, q: 1.5 });
    creak(c, { t: 0.04, dur: 0.18, rate: [35, 50], f: 600, q: 5, g: 0.06 });
    thud(c, 0.22, 0.3, 110, 0.06);
    click(c, 0.24, 0.12, 2200, 2);
    return 0.4;
  } },
  unholster: { v: 0.8, rev: 0.1, f: (c) => {
    noise(c, { dur: 0.12, a: 0.1, g: 0.25, color: 'pink', type: 'bandpass', f: 700, f2: 1500, q: 1.5 });
    whoosh(c, 0.08, 0.15, 0.12, 900, 2400);
    clack(c, 0.22, 0.4, 2700, 280);
    metalTink(c, 0.22, 2100, 0.07, 0.2);
    return 0.5;
  } },
  weapon_swap: { v: 0.8, rev: 0.1, f: (c) => {
    whoosh(c, 0, 0.18, 0.18, 700, 2200);
    cloth(c, 0, 0.2, 0.08);
    metalTink(c, 0.1, 1700, 0.05, 0.1);
    metalTink(c, 0.13, 2500, 0.04, 0.08);
    clack(c, 0.2, 0.45, 2400, 240);
    return 0.4;
  } },

  // ─────────────────────── projectiles / impacts ───────────────────────
  arrow_fly: { v: 0.9, rev: 0.12, f: (c) => {
    const d = 0.55;
    const n = noise(c, { dur: d * 0.5, a: d * 0.5, g: 0.45, type: 'bandpass', f: 1300, f2: 700, sweep: d, q: 2.2 });
    // fletching flutter (AM)
    const l = c.ac.createOscillator(); l.frequency.value = rand(38, 52);
    const lg = gain(c, 0.35, n.gain); l.connect(lg);
    l.start(c.t); l.stop(c.t + d + 0.05); c.srcs.push(l);
    noise(c, { dur: d * 0.4, a: d * 0.5, g: 0.1, type: 'highpass', f: 5000 });
    return d;
  } },
  arrow_hit_wood: { v: 0.85, rev: 0.2, f: (c) => {
    click(c, 0, 0.7, 2600, 1, 0.012);
    woodKnock(c, 0.001, rand(300, 360), 0.6, 0.12);
    thud(c, 0, 0.35, 110, 0.08);
    // shaft quiver
    const q = osc(c, { t: 0.01, type: 'triangle', f: rand(70, 95), dur: 0.45, a: 0.002, g: 0.22, lp: 900 });
    void q;
    osc(c, { t: 0.01, type: 'sine', f: rand(190, 230), dur: 0.3, a: 0.002, g: 0.08, vib: 24, vibDepth: 0.03 });
    return 0.55;
  } },
  ricochet: { v: 1, rev: 0.25, echo: 0.2, f: (c) => {
    click(c, 0, 0.6, 4000, 1, 0.01);
    const f0 = rand(3200, 4200);
    osc(c, { t: 0.004, f: f0, f2: f0 * 0.35, glide: 0.45, dur: 0.45, a: 0.004, g: 0.12, vib: rand(30, 45), vibDepth: 0.03 });
    osc(c, { t: 0.004, type: 'triangle', f: f0 * 1.5, f2: f0 * 0.5, glide: 0.4, dur: 0.3, a: 0.004, g: 0.04 });
    noise(c, { dur: 0.35, a: 0.005, g: 0.15, type: 'bandpass', f: f0, f2: f0 * 0.4, q: 8 });
    return 0.6;
  } },
  bullet_whiz: { v: 0.6, rev: 0.05, cd: 0.03, f: (c) => {
    click(c, 0, 0.5, 5000, 0.8, 0.006);
    noise(c, { dur: 0.08, a: 0.06, g: 0.5, type: 'bandpass', f: 4200, f2: 1300, sweep: 0.15, q: 4 });
    noise(c, { dur: 0.06, a: 0.03, g: 0.2, type: 'highpass', f: 7000 });
    return 0.2;
  } },

  // ───────────────────────── player ─────────────────────────
  footstep_ground: { v: 0.55, rev: 0.05, cd: 0.08, jit: 0.08, f: (c) => {
    thud(c, 0, 0.35, rand(60, 75), 0.07);
    noise(c, { dur: 0.08, a: 0.004, g: 0.22, color: 'pink', type: 'lowpass', f: 700 });
    grains(c, 0.005, (rand(4, 9)) | 0, 0.07, 0.18, 1500, 4500, 0.007);
    if (chance(0.15)) click(c, rand(0.02, 0.05), 0.2, rand(1200, 2000), 3, 0.015); // twig
    return 0.15;
  } },
  footstep_wood: { v: 0.42, rev: 0.1, cd: 0.08, jit: 0.07, f: (c) => {
    woodKnock(c, 0, rand(150, 185), 0.4, 0.13);
    thud(c, 0, 0.25, 90, 0.06);
    noise(c, { dur: 0.05, a: 0.002, g: 0.12, color: 'pink', type: 'bandpass', f: 900, q: 1 });
    if (chance(0.12)) creak(c, { t: 0.03, dur: 0.25, rate: [28, 40, 30], f: rand(700, 1000), q: 10, g: 0.05 });
    return 0.3;
  } },
  footstep_stone: { v: 0.55, rev: 0.15, cd: 0.08, jit: 0.07, f: (c) => {
    click(c, 0, 0.35, rand(2600, 3400), 2, 0.012);
    noise(c, { t: 0.004, dur: 0.06, a: 0.01, g: 0.12, type: 'highpass', f: 2500 });
    thud(c, 0, 0.22, 120, 0.04);
    grains(c, 0.01, 3, 0.05, 0.06, 4000, 7000, 0.003);
    return 0.12;
  } },
  footstep_water: { v: 0.9, rev: 0.1, cd: 0.08, jit: 0.08, f: (c) => {
    noise(c, { dur: 0.22, a: 0.01, g: 0.35, type: 'bandpass', f: 1300, f2: 550, q: 1 });
    noise(c, { dur: 0.15, a: 0.02, g: 0.25, color: 'brown', type: 'lowpass', f: 500 });
    bubbles(c, 0.03, 4, 0.2, 0.06);
    return 0.35;
  } },
  jump: { v: 0.8, rev: 0.05, f: (c) => {
    noise(c, { dur: 0.05, a: 0.002, g: 0.2, color: 'pink', type: 'bandpass', f: 1500, q: 1 });
    whoosh(c, 0.02, 0.22, 0.15, 500, 1600);
    cloth(c, 0.01, 0.2, 0.07);
    metalTink(c, 0.05, 2400, 0.02, 0.06);
    voice(c, { t: 0.01, dur: 0.1, a: 0.02, g: 0.05, f0: [160, 190], fmt: [[500, 1500, 2500], [600, 1700, 2600]], breath: 0.8 });
    return 0.3;
  } },
  land_soft: { v: 0.45, rev: 0.05, f: (c) => {
    thud(c, 0, 0.45, 70, 0.1);
    noise(c, { dur: 0.1, a: 0.003, g: 0.18, color: 'pink', type: 'lowpass', f: 900 });
    cloth(c, 0, 0.15, 0.05);
    return 0.2;
  } },
  land_hard: { v: 0.7, rev: 0.12, f: (c) => {
    thud(c, 0, 0.9, 55, 0.2);
    noise(c, { dur: 0.15, a: 0.002, g: 0.35, color: 'pink', type: 'lowpass', f: 1300, f2: 300 });
    grains(c, 0.02, 8, 0.2, 0.12, 1500, 5000, 0.006);
    metalTink(c, 0.03, 2000, 0.04, 0.08);
    metalTink(c, 0.07, 2600, 0.03, 0.06);
    voice(c, { t: 0.02, dur: 0.12, a: 0.01, g: 0.07, f0: [140, 110], fmt: [[550, 1000, 2400], [500, 900, 2400]], breath: 0.6 });
    return 0.4;
  } },
  dodge: { v: 1, rev: 0.08, f: (c) => {
    whoosh(c, 0, 0.3, 0.35, 500, 2600, 1.2);
    noise(c, { t: 0.12, dur: 0.15, a: 0.02, g: 0.15, type: 'bandpass', f: 2200, f2: 900, q: 1 });
    cloth(c, 0, 0.3, 0.1);
    grains(c, 0.25, 4, 0.08, 0.08, 1500, 3500, 0.008);
    return 0.45;
  } },
  hurt: { v: 0.7, rev: 0.1, cd: 0.12, f: (c) => {
    thud(c, 0, 0.7, 70, 0.14);
    noise(c, { dur: 0.12, a: 0.002, g: 0.35, color: 'pink', type: 'lowpass', f: 1200, f2: 200 });
    voice(c, { t: 0.01, dur: 0.18, a: 0.01, g: 0.12, f0: [175, 150, 120], fmt: [[650, 1100, 2500], [500, 900, 2400]], breath: 0.5, rough: 0.3 });
    osc(c, { t: 0.02, f: 55, dur: 0.3, a: 0.01, g: 0.25 });
    return 0.4;
  } },
  heal: { v: 0.5, rev: 0.4, jit: 0, f: (c) => {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    for (let i = 0; i < 4; i++) chime(c, i * 0.08, notes[i], 0.1, 0.9);
    osc(c, { type: 'triangle', f: 261.6, dur: 0.6, a: 0.35, hold: 0.2, g: 0.08, lp: 1200 });
    swell(c, 0, 0.5, 0.08, 2000, 8000);
    sparkle(c, 0.3, 6, 0.6, 0.03, 3000, 7000);
    return 1.4;
  } },
  swim_stroke: { v: 1.2, rev: 0.08, cd: 0.15, f: (c) => {
    noise(c, { dur: 0.3, a: 0.15, g: 0.3, color: 'pink', type: 'bandpass', f: 500, f2: 1000, q: 0.8 });
    noise(c, { t: 0.1, dur: 0.3, a: 0.05, g: 0.15, type: 'bandpass', f: 1800, f2: 900, q: 1 });
    bubbles(c, 0.15, 5, 0.3, 0.05, 500, 1300);
    return 0.65;
  } },
  splash: { v: 0.8, rev: 0.18, f: (c) => {
    osc(c, { f: 140, f2: 40, dur: 0.3, a: 0.002, g: 0.6 });
    noise(c, { dur: 0.5, a: 0.004, g: 0.6, type: 'bandpass', f: 1800, f2: 500, q: 0.7 });
    noise(c, { dur: 0.35, a: 0.003, g: 0.4, color: 'brown', type: 'lowpass', f: 700 });
    noise(c, { t: 0.05, dur: 0.7, a: 0.05, g: 0.12, type: 'highpass', f: 5000 });
    bubbles(c, 0.1, 14, 0.8, 0.07, 400, 1800);
    return 1.0;
  } },
  death: { v: 0.8, rev: 0.6, jit: 0, pri: 3, f: (c) => {
    thud(c, 0, 0.9, 50, 0.4);
    noise(c, { dur: 2.2, a: 0.01, g: 0.25, color: 'brown', type: 'lowpass', f: 600, f2: 60 });
    const fs = [220, 233.1, 329.6];
    for (let i = 0; i < 3; i++) osc(c, { t: 0.05, type: 'sawtooth', f: fs[i], f2: fs[i] * 0.5, glide: 2.4, dur: 1.2, hold: 1.0, a: 0.3, g: 0.06, lp: 900, lp2: 150 });
    osc(c, { f: 40, dur: 2.0, a: 0.2, g: 0.4 });
    return 2.6;
  } },
  respawn: { v: 0.65, rev: 0.5, jit: 0, pri: 3, f: (c) => {
    swell(c, 0, 1.2, 0.3, 600, 9000);
    const ch = [293.66, 440, 587.33, 739.99];
    for (let i = 0; i < 4; i++) osc(c, { type: 'triangle', f: ch[i], dur: 0.5, a: 1.1, hold: 0.1, g: 0.06, lp: 2500 });
    chime(c, 1.2, 1174.7, 0.14, 1.2);
    chime(c, 1.24, 1760, 0.08, 1.0);
    sparkle(c, 1.2, 8, 0.4, 0.03);
    osc(c, { t: 1.2, f: 110, f2: 70, dur: 0.3, a: 0.002, g: 0.3 });
    return 2.4;
  } },
} satisfies Record<string, SfxDef>;
