// Hit feedback: what the player hears when their shot lands, crits, kills or does nothing, and
// what being hurt feels like. These are not positioned: they are the player's own confirmation,
// dry and short, so they read through any fight. Wired in src/audio/combat.ts.
import { click, modal, noise, osc, voice, type SfxDef } from './dsp';
import { cloth, thud } from './sfx-combat';

export const FEEDBACK_SFX = {
  /** a body hit: one short, dry tick */
  hit_confirm: { v: 0.32, rev: 0, cd: 0.03, jit: 0.02, f: (c) => {
    click(c, 0, 0.3, 3600, 1.4, 0.003);
    osc(c, { f: 1900, f2: 1750, dur: 0.045, a: 0.0008, g: 0.3 });
    osc(c, { f: 3800, f2: 3500, dur: 0.02, a: 0.0005, g: 0.05 });
    return 0.06;
  } },
  /** a weak-point hit: the tick, then a bright rising ping a body hit never makes */
  hit_crit: { v: 0.4, rev: 0.04, cd: 0.03, jit: 0.01, f: (c) => {
    click(c, 0, 0.55, 3600, 1.4, 0.003);
    osc(c, { f: 1900, dur: 0.025, a: 0.0008, g: 0.2 });
    osc(c, { t: 0.028, f: 2850, dur: 0.11, a: 0.0015, g: 0.2 });
    modal(c, { t: 0.028, f: 2850, g: 0.07, r: [1, 2.76, 5.4], d: [0.16, 0.08, 0.04] });
    osc(c, { f: 140, f2: 70, glide: 0.03, dur: 0.05, a: 0.0006, g: 0.25 });
    return 0.2;
  } },
  /** the kill: a deep woody thock and a soft open fifth that rings off */
  hit_kill: { v: 0.45, rev: 0.12, cd: 0.06, jit: 0, f: (c) => {
    click(c, 0, 0.45, 3200, 1.4, 0.003);
    modal(c, { f: 620, g: 0.32, r: [1, 2.42, 3.87], d: [0.09, 0.05, 0.03], gs: [1, 0.4, 0.2] });
    thud(c, 0, 0.45, 70, 0.14);
    osc(c, { t: 0.04, f: 587.3, dur: 0.45, a: 0.004, g: 0.07 });
    osc(c, { t: 0.04, f: 880, dur: 0.4, a: 0.004, g: 0.05 });
    osc(c, { t: 0.04, f: 1174.7, dur: 0.25, a: 0.004, g: 0.025 });
    return 0.55;
  } },
  /** the shot did nothing (armour, an evading creature): a dull, falling tunk, no tick */
  hit_armor: { v: 0.4, rev: 0.06, cd: 0.05, jit: 0.03, f: (c) => {
    modal(c, { f: 380, g: 0.3, r: [1, 1.48, 2.3], d: [0.07, 0.05, 0.03], gs: [1, 0.5, 0.25] });
    osc(c, { f: 260, f2: 130, glide: 0.08, dur: 0.1, a: 0.001, g: 0.18 });
    noise(c, { dur: 0.05, a: 0.001, g: 0.18, color: 'pink', type: 'lowpass', f: 900 });
    return 0.15;
  } },
  /** a heavy hit taken (a fifth of your health or more), layered on `hurt`: a chest blow, a ringing ear */
  hurt_heavy: { v: 0.75, rev: 0.12, cd: 0.25, jit: 0.02, pri: 3, f: (c) => {
    osc(c, { f: 90, f2: 34, glide: 0.12, dur: 0.35, a: 0.001, g: 0.85, drive: 2.5 });
    noise(c, { dur: 0.25, a: 0.002, g: 0.3, color: 'brown', type: 'lowpass', f: 400, f2: 90 });
    voice(c, { t: 0.02, dur: 0.24, a: 0.01, g: 0.13, f0: [150, 128, 100], fmt: [[650, 1050, 2400], [500, 850, 2300]], breath: 0.6, rough: 0.45 });
    osc(c, { t: 0.05, f: 3900, dur: 1.0, a: 0.04, hold: 0.2, g: 0.012 }); // the ear rings
    cloth(c, 0, 0.2, 0.06);
    return 1.3;
  } },
  /** one heartbeat (lub-dub); the low-health bed repeats it faster as health falls */
  heartbeat: { v: 0.6, rev: 0, cd: 0.25, jit: 0, f: (c) => {
    osc(c, { f: 62, f2: 44, glide: 0.06, dur: 0.13, a: 0.006, g: 0.7, lp: 220 });
    osc(c, { f: 124, f2: 80, glide: 0.04, dur: 0.06, a: 0.004, g: 0.12 });
    osc(c, { t: 0.19, f: 55, f2: 40, glide: 0.06, dur: 0.15, a: 0.008, g: 0.5, lp: 200 });
    return 0.45;
  } },
} satisfies Record<string, SfxDef>;
