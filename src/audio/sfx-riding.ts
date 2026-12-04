// The horse: hoof falls by gait and ground, its voice and breath, the tack, and the hunter's whistle.
// Hoof falls are one strike each, positioned at the hoof (src/audio/riding.ts varies them so four
// hooves never sound like a machine). Each strike is layers: the shoe's contact (what the ground
// gives back), the weight coming down (low), and what flies up (dirt, splinters of sound, water).
import { click, creak, modal, noise, osc, rand, voice, type Ctx, type SfxDef } from './dsp';
import { bubbles, grains, metalTink, thud, woodKnock } from './sfx-combat';

export type Gait = 'walk' | 'trot' | 'gallop';
export type HoofGround = 'ground' | 'wood' | 'stone' | 'water';
export const GAITS: readonly Gait[] = ['walk', 'trot', 'gallop'];
export const HOOF_GROUNDS: readonly HoofGround[] = ['ground', 'wood', 'stone', 'water'];
export type HoofId = `hoof_${Gait}_${HoofGround}`;

/** How hard a hoof comes down in each gait: weight (level of the low part), snap (contact), and
 *  how long the low part rings. A gallop strike carries the body's whole drop. */
const GAIT = {
  walk: { w: 0.45, snap: 0.5, low: 0.1, spray: 0.5 },
  trot: { w: 0.7, snap: 0.75, low: 0.11, spray: 0.8 },
  gallop: { w: 1.0, snap: 1.0, low: 0.16, spray: 1.3 },
} as const;

function hoof(c: Ctx, gait: Gait, ground: HoofGround): number {
  const g = GAIT[gait];
  // the weight: a short drop in pitch, felt more than heard; heavier and longer at a gallop
  const lowF = gait === 'gallop' ? 62 : gait === 'trot' ? 72 : 80;
  switch (ground) {
    case 'ground': {
      thud(c, 0, 0.7 * g.w, lowF, g.low);
      noise(c, { dur: 0.06, a: 0.002, g: 0.35 * g.snap, color: 'brown', type: 'lowpass', f: 700 });   // sod
      click(c, 0, 0.1 * g.snap, 1400, 0.8, 0.008);
      grains(c, 0.01, 3 + Math.round(4 * g.spray), 0.08 * g.spray, 0.09 * g.spray, 900, 2600);        // dirt kicked up
      if (gait === 'gallop') osc(c, { t: 0.003, f: 48, f2: 36, dur: 0.18, a: 0.004, g: 0.35 });       // the body's drop
      return 0.25 + g.low;
    }
    case 'wood': {
      // a hollow plank: the boards ring and the span under them booms
      thud(c, 0, 0.45 * g.w, lowF * 1.3, g.low);
      woodKnock(c, 0, rand(170, 210), 0.5 * g.snap, 0.12 + g.low * 0.4);
      modal(c, { t: 0.002, f: rand(95, 115), g: 0.3 * g.w, r: [1, 2.3, 3.1], d: [0.22, 0.12, 0.08], gs: [1, 0.4, 0.2] });
      click(c, 0, 0.25 * g.snap, 2600, 1.4, 0.006);
      if (gait === 'gallop') osc(c, { t: 0.003, f: 55, f2: 40, dur: 0.16, a: 0.004, g: 0.3 });
      return 0.4;
    }
    case 'stone': {
      // the iron shoe: a bright clack and a short ring, little low end on hard rock
      click(c, 0, 1.1 * g.snap, rand(2600, 3400), 1.6, 0.008);
      click(c, 0.0015, 0.6 * g.snap, rand(5200, 6400), 2, 0.005);
      metalTink(c, 0.001, rand(3000, 3600), 0.3 * g.snap, 0.08);
      thud(c, 0, 0.35 * g.w, lowF * 1.4, g.low * 0.7);
      grains(c, 0.006, 2 + Math.round(2 * g.spray), 0.05, 0.05 * g.spray, 3000, 6000);                  // grit
      if (gait === 'gallop') osc(c, { t: 0.003, f: 58, f2: 42, dur: 0.12, a: 0.004, g: 0.22 });
      return 0.3;
    }
    case 'water': {
      // the hoof punches in: a plunge, a splash that grows with the gait, and the drops after
      osc(c, { f: 150, f2: 60, glide: 0.08, dur: 0.12, a: 0.003, g: 0.35 * g.w });
      noise(c, { dur: 0.12 + 0.08 * g.spray, a: 0.006, g: 0.45 * g.snap, type: 'bandpass', f: 1500, f2: 700, sweep: 0.2, q: 0.9 });
      noise(c, { t: 0.01, dur: 0.18 * g.spray, a: 0.02, g: 0.18 * g.spray, type: 'highpass', f: 3500 });
      bubbles(c, 0.03, 3 + Math.round(4 * g.spray), 0.25 * g.spray, 0.1, 500, 1500);
      return 0.55;
    }
  }
}

function hooves(): Record<HoofId, SfxDef> {
  const out = {} as Record<HoofId, SfxDef>;
  for (const gait of GAITS) for (const ground of HOOF_GROUNDS) {
    out[`hoof_${gait}_${ground}`] = { v: 0.8, rev: 0.08, cd: 0.012, jit: 0.05, ref: 5, f: (c) => hoof(c, gait, ground) };
  }
  return out;
}

// a horse's throat: formants of a long nasal tract, scaled from the creature table's "o" and "a"
const NEIGH = [[620, 1250, 2600], [820, 1500, 2900], [700, 1350, 2700], [560, 1150, 2500]] as const;

export const RIDING_SFX = {
  ...hooves(),
  /** it answers the whistle, arrives, or is spooked: a high, trilling neigh that falls away, and a
   *  blow through the nose at the end */
  horse_whinny: { v: 0.9, rev: 0.3, echo: 0.25, cd: 1.5, ref: 8, f: (c) => {
    const L = rand(1.1, 1.4);
    voice(c, { dur: L, a: 0.06, g: 0.5, f0: [480, 900, 1050, 820, 620, 420, 300], fmt: [...NEIGH], rough: 0.85, roughRate: rand(17, 22), breath: 0.2, drive: 2, q: 7 });
    voice(c, { t: 0.04, dur: L * 0.8, a: 0.05, g: 0.18, f0: [960, 1700, 1900, 1500, 1100, 800], fmt: [[1300, 2600, 3800], [1500, 2900, 4100], [1200, 2500, 3600]], rough: 0.7, roughRate: rand(17, 22), q: 8 });
    noise(c, { t: L + 0.02, dur: 0.25, a: 0.02, g: 0.2, type: 'bandpass', f: 1100, q: 1.3 });   // the blow
    return L + 0.4;
  } },
  /** a sharp snort: air forced through the nostrils, the lips flapping */
  horse_snort: { v: 0.8, rev: 0.12, cd: 0.6, ref: 5, f: (c) => {
    const d = rand(0.22, 0.32);
    noise(c, { dur: d, a: 0.01, g: 0.5, color: 'pink', type: 'bandpass', f: 1000, f2: 700, sweep: d, q: 1.1 });
    voice(c, { dur: d, a: 0.01, g: 0.35, f0: [34, 30, 26], fmt: [[500, 1100, 2400], [450, 1000, 2200]], type: 'square', rough: 1, roughRate: rand(26, 34), breath: 0.6, q: 4 });
    noise(c, { dur: d * 0.7, a: 0.004, g: 0.15, type: 'highpass', f: 3800 });
    return d + 0.2;
  } },
  /** a breath in and out; play it louder and quicker after a gallop (riding.ts) */
  horse_breath: { v: 0.6, rev: 0.06, cd: 0.4, ref: 4, f: (c) => {
    const ins = rand(0.45, 0.6), outs = rand(0.6, 0.8);
    noise(c, { dur: ins * 0.5, a: ins * 0.5, g: 0.16, color: 'pink', type: 'bandpass', f: 700, f2: 1100, sweep: ins, q: 1.4 });
    noise(c, { t: ins + 0.1, dur: outs * 0.7, a: 0.05, g: 0.26, color: 'pink', type: 'bandpass', f: 900, f2: 450, sweep: outs, q: 1.2 });
    osc(c, { t: ins + 0.1, f: 70, f2: 55, dur: outs * 0.6, a: 0.06, g: 0.025, lp: 200 }); // the chest
    return ins + outs + 0.3;
  } },
  /** the hunter calls the horse: two fingers, a rising and a falling note */
  mount_whistle: { v: 0.7, rev: 0.25, echo: 0.3, cd: 1, jit: 0.01, f: (c) => {
    osc(c, { f: 1700, f2: 2500, glide: 0.18, dur: 0.12, a: 0.03, hold: 0.08, g: 0.3, vib: 7, vibDepth: 0.006 });
    osc(c, { t: 0.36, f: 2550, f2: 1650, glide: 0.4, dur: 0.22, a: 0.02, hold: 0.22, g: 0.3, vib: 6, vibDepth: 0.008 });
    noise(c, { dur: 0.3, a: 0.03, g: 0.05, type: 'bandpass', f: 2200, q: 2 });
    noise(c, { t: 0.36, dur: 0.45, a: 0.02, g: 0.05, type: 'bandpass', f: 2100, q: 2 });
    return 1.0;
  } },
  /** leather under load: the saddle as the hunter swings up or down, or the horse turns hard */
  tack_creak: { v: 0.8, rev: 0.08, cd: 0.25, ref: 4, f: (c) => {
    creak(c, { dur: rand(0.3, 0.45), rate: [10, 16, 12, 7], f: rand(520, 680), q: 5, g: 0.2 });
    creak(c, { t: 0.05, dur: 0.3, rate: [18, 26, 20], f: 1300, q: 7, g: 0.08 });
    metalTink(c, rand(0.02, 0.12), rand(3600, 4200), 0.05, 0.08);                       // a buckle
    metalTink(c, rand(0.1, 0.22), rand(2800, 3300), 0.04, 0.07);                         // a stirrup iron
    noise(c, { dur: 0.15, a: 0.04, g: 0.06, color: 'pink', type: 'lowpass', f: 800 });  // the saddle settles
    return 0.6;
  } },
} satisfies Record<string, SfxDef>;
