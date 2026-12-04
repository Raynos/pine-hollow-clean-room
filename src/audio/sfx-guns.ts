// Guns, the bow, the starter rifle's bolt and clip, and bullet impacts by surface.
//
// Every shot is four layers:
//   1. the transient: a ~1 ms edge and a short high-passed crack (kept short and high, so a
//      shot fired a hundred times never turns into a harsh 2-4 kHz sizzle)
//   2. the body: a pitch-dropping thump through saturation, a 120-250 Hz knock that laptop
//      speakers can still play, and a true sub for headphones
//   3. the mechanism: the weapon's own metal and wood (firing pin, slide, cylinder, stock)
//   4. the space: a tail shaped by where the shot is fired (open forest, under the canopy,
//      cave, hall, interior), with slap-backs off the tree line or the walls
// A shot heard from far off (c.dist) loses its crack first, keeps its boom and grows its tail;
// the engine also low-passes it and, for `far` sounds, delays it by distance / 343 m/s.
import { click, gain, modal, noise, osc, rand, type Ctx, type SfxDef } from './dsp';
import { clack, cloth, grains, metalTink, slide, thud, whoosh, woodKnock, bubbles } from './sfx-combat';
import type { Env } from './types';

export interface ShotSpec {
  /** the edge: a ~1 ms broadband click */
  snap: number;
  /** supersonic crack: a short high-passed burst */
  crack: number; crackHp: number; crackDur: number;
  /** muzzle blast: pink noise in a band sweeping down */
  blast: number; blastF: number; blastDur: number;
  /** the thump: a sine dropping from bodyF[0] to bodyF[1] through a soft clipper. Body and sub
   *  cost far more peak than loudness (measured: the rifle's crest went from 26.6 to 23.7 dB when
   *  they were cut by a third), so they are kept to what gives weight. */
  body: number; bodyF: readonly [number, number]; bodyDur: number; drive: number;
  /** a knock that small speakers can play */
  punch: number; punchF: number;
  /** true low end */
  sub: number; subF: number; subDur: number;
  /** the space */
  tail: number; tailDur: number; tailF: number;
}

interface Space { len: number; bright: number; slaps: readonly (readonly [number, number, number])[]; ring?: readonly [number, number, number]; box?: number }

/** Where the shot is fired: slap-backs [delay s, level, low-pass Hz], a ring [Hz, Q, level], a room box. */
const SPACE: Record<Env, Space> = {
  // open forest: the boom rolls off the tree line in a few late, dark returns
  forest: { len: 1, bright: 1, slaps: [[0.11, 0.5, 900], [0.27, 0.36, 700], [0.52, 0.26, 520], [0.9, 0.16, 380]] },
  // under the canopy: many quick bright flutters off trunks and boughs
  canopy: { len: 1.15, bright: 1.3, slaps: [[0.045, 0.42, 1700], [0.085, 0.34, 1500], [0.15, 0.3, 1300], [0.3, 0.24, 1000], [0.58, 0.16, 800]] },
  // cave: dense close walls, a long dark wash and a stony ring
  cave: { len: 1.8, bright: 0.55, slaps: [[0.035, 0.5, 900], [0.07, 0.42, 800], [0.12, 0.36, 700], [0.19, 0.3, 600]], ring: [1250, 3, 0.22] },
  // dwarven hall: wide stone room, a long bright ring
  hall: { len: 1.4, bright: 0.8, slaps: [[0.06, 0.45, 1100], [0.14, 0.36, 950], [0.26, 0.26, 800]], ring: [1800, 4, 0.16] },
  // interior (wood rooms, the Heartwood's chambers): short, boxy, no tail to speak of
  interior: { len: 0.35, bright: 0.7, slaps: [[0.012, 0.5, 1300], [0.026, 0.34, 1100]], box: 320 },
};

/** Build one shot. Returns its length (s). */
export function shot(c: Ctx, s: ShotSpec): number {
  const bus = gain(c, 1, c.out);
  const d = c.dist ?? 0;
  const near = Math.exp(-d / 18), mid = Math.exp(-d / 70);
  const farK = Math.min(1, d / 60);
  const sp = SPACE[c.env];
  const j = rand(0, 0.0012);
  // 1. transient
  if (s.snap * near > 0.004) click(c, 0, s.snap * near, 6500, 0.5, 0.0015, bus);
  if (s.crack * near > 0.004) {
    noise(c, { t: j, dur: s.crackDur, a: 0.0002, g: s.crack * near, type: 'highpass', f: s.crackHp, q: 0.7, drive: 1.8, to: bus });
    noise(c, { t: 0.0008, dur: s.crackDur * 2.2, a: 0.0006, g: s.crack * 0.3 * near, type: 'bandpass', f: s.crackHp * 0.55, f2: s.crackHp * 0.3, q: 1.2, to: bus });
  }
  // 2. body
  noise(c, { t: 0.0005, dur: s.blastDur, a: 0.0008, g: s.blast * mid, color: 'pink', type: 'bandpass', f: s.blastF, f2: s.blastF * 0.4, q: 0.8, drive: 2, to: bus });
  osc(c, { f: s.bodyF[0], f2: s.bodyF[1], glide: s.bodyDur * 0.45, dur: s.bodyDur, a: 0.0006, g: s.body, drive: s.drive, to: bus });
  osc(c, { type: 'triangle', f: s.punchF * 1.5, f2: s.punchF, glide: 0.02, dur: s.bodyDur * 0.5, a: 0.0006, g: s.punch * (0.6 + 0.4 * mid), to: bus });
  osc(c, { f: s.subF * 1.3, f2: s.subF, glide: 0.05, dur: s.subDur * (1 + farK * 0.5), a: 0.002, g: s.sub, to: bus });
  // 3. (the mechanism is added by each weapon)
  // 4. the space
  const tl = s.tailDur * sp.len * (1 + farK * 0.4);
  const tg = s.tail * (1 + farK * 1.4);
  const tf = s.tailF * sp.bright;
  noise(c, { t: 0.004, dur: tl, a: 0.01, g: tg, color: 'pink', type: 'lowpass', f: tf, f2: tf * 0.2, q: 0.6, to: bus });
  noise(c, { t: 0.012, dur: tl * 1.3, a: 0.05, g: tg * 0.75, color: 'brown', type: 'lowpass', f: 320, f2: 80, to: bus });
  for (const [st, sg, sf] of sp.slaps) {
    const at = st * rand(0.85, 1.15) * (1 + farK * 0.6);
    noise(c, { t: at, dur: 0.05 + st * 0.25, a: 0.004, g: tg * sg * 0.9, color: 'pink', type: 'lowpass', f: sf, q: 0.7, to: bus });
    osc(c, { t: at, f: s.bodyF[1] * 1.6, f2: s.bodyF[1], dur: 0.08 + st * 0.2, a: 0.004, g: s.body * sg * 0.18, to: bus });
  }
  if (sp.ring) noise(c, { t: 0.01, dur: tl * 0.7, a: 0.03, g: tg * sp.ring[2], type: 'bandpass', f: sp.ring[0], f2: sp.ring[0] * 0.5, q: sp.ring[1], to: bus });
  if (sp.box) osc(c, { t: 0.003, f: sp.box, f2: sp.box * 0.9, dur: 0.14, a: 0.002, g: s.body * 0.16, to: bus });
  if (d > 25) noise(c, { t: 0.03, dur: 0.9, a: 0.15, g: tg * 0.6 * farK, color: 'brown', type: 'lowpass', f: 220, f2: 70, to: bus });
  return 0.08 + tl * 1.4 + (d > 25 ? 1 : 0);
}

const RIFLE: ShotSpec = {
  snap: 0.32, crack: 0.3, crackHp: 5200, crackDur: 0.011,
  blast: 0.62, blastF: 640, blastDur: 0.12,
  body: 0.6, bodyF: [128, 44], bodyDur: 0.17, drive: 3,
  punch: 0.5, punchF: 165,
  sub: 0.5, subF: 50, subDur: 0.32,
  tail: 0.42, tailDur: 1.5, tailF: 1100,
};

const LEVER: ShotSpec = {
  snap: 0.4, crack: 0.45, crackHp: 4400, crackDur: 0.012,
  blast: 0.75, blastF: 800, blastDur: 0.13,
  body: 0.63, bodyF: [150, 46], bodyDur: 0.15, drive: 4,
  punch: 0.55, punchF: 190,
  sub: 0.47, subF: 47, subDur: 0.33,
  tail: 0.5, tailDur: 1.6, tailF: 1500,
};

const PISTOL: ShotSpec = {
  snap: 0.5, crack: 0.5, crackHp: 3900, crackDur: 0.009,
  blast: 0.6, blastF: 1250, blastDur: 0.07,
  body: 0.49, bodyF: [220, 72], bodyDur: 0.09, drive: 3,
  punch: 0.55, punchF: 240,
  sub: 0.27, subF: 60, subDur: 0.16,
  tail: 0.28, tailDur: 0.8, tailF: 2200,
};

const REVOLVER: ShotSpec = {
  snap: 0.45, crack: 0.55, crackHp: 3600, crackDur: 0.013,
  blast: 0.85, blastF: 900, blastDur: 0.14,
  body: 0.66, bodyF: [170, 50], bodyDur: 0.14, drive: 4.5,
  punch: 0.6, punchF: 200,
  sub: 0.44, subF: 50, subDur: 0.3,
  tail: 0.5, tailDur: 1.3, tailF: 1700,
};

const CARBINE: ShotSpec = {
  snap: 0.42, crack: 0.42, crackHp: 4600, crackDur: 0.008,
  blast: 0.5, blastF: 1400, blastDur: 0.05,
  body: 0.45, bodyF: [200, 76], bodyDur: 0.06, drive: 3,
  punch: 0.45, punchF: 230,
  sub: 0.23, subF: 64, subDur: 0.1,
  tail: 0.2, tailDur: 0.36, tailF: 2600,
};

const SHOTGUN: ShotSpec = {
  snap: 0.4, crack: 0.38, crackHp: 3000, crackDur: 0.02,
  blast: 1.0, blastF: 600, blastDur: 0.2,
  body: 0.72, bodyF: [112, 38], bodyDur: 0.2, drive: 5,
  punch: 0.7, punchF: 150,
  sub: 0.6, subF: 42, subDur: 0.4,
  tail: 0.6, tailDur: 1.8, tailF: 1000,
};

const BORE: ShotSpec = {
  snap: 0.4, crack: 0.45, crackHp: 2400, crackDur: 0.02,
  blast: 1.0, blastF: 560, blastDur: 0.3,
  body: 0.79, bodyF: [125, 33], bodyDur: 0.26, drive: 6,
  punch: 0.7, punchF: 140,
  sub: 0.67, subF: 38, subDur: 0.65,
  tail: 0.75, tailDur: 2.6, tailF: 1100,
};

/** a brass case: thin-walled tube partials */
function brassCase(c: Ctx, t: number, g: number, f = 3300, d = 0.22): void {
  modal(c, { t, f, g, r: [1, 1.52, 2.76, 4.1], d: [d, d * 0.8, d * 0.5, d * 0.3], gs: [1, 0.55, 0.4, 0.2], spread: 0.01 });
}

/** a steel bolt sliding in its raceway */
function boltRun(c: Ctx, t: number, dur: number, g: number, back: boolean): void {
  slide(c, t, dur, g, back ? 1500 : 2700, back ? 2700 : 1500);
  grains(c, t, 4, dur, g * 0.5, 2500, 5000, 0.004);
}

export const GUN_SFX = {
  // ───────────────────────── Lodge Rifle (bolt-action starter) ─────────────────────────
  rifle_fire: { v: 1.0, rev: 0.28, echo: 0.5, duck: 0.4, far: true, f: (c) => {
    const d = shot(c, RIFLE);
    if (!c.dist) {
      click(c, 0, 0.1, 3200, 2, 0.004);                 // firing pin
      woodKnock(c, 0.001, 210, 0.16, 0.06);             // the stock in the shoulder
      metalTink(c, 0.002, 2300, 0.045, 0.12);           // receiver ring
    }
    return d;
  } },
  /** worked after every shot; played 0.22 s after the shot, ends inside the 0.8 s cycle */
  rifle_bolt: { v: 0.62, rev: 0.14, jit: 0.02, f: (c) => {
    // 1. lift: the handle turns up and the cocking cam unlocks
    clack(c, 0, 0.42, 3000, 240);
    slide(c, 0, 0.05, 0.1, 2200, 3000);
    // 2. pull: the bolt runs back, the extractor flicks the case out and it rings away
    boltRun(c, 0.03, 0.13, 0.22, true);
    click(c, 0.16, 0.3, 4200, 2.5, 0.006);
    brassCase(c, 0.17, 0.09, rand(3100, 3500), 0.26);
    brassCase(c, rand(0.44, 0.48), 0.025, rand(3200, 3600), 0.12);
    brassCase(c, rand(0.53, 0.57), 0.012, rand(3200, 3600), 0.08);
    // 3. push: forward, stripping the next round from the magazine
    boltRun(c, 0.21, 0.13, 0.2, false);
    noise(c, { t: 0.27, dur: 0.025, a: 0.002, g: 0.12, type: 'bandpass', f: 3000, q: 1.5 });
    clack(c, 0.36, 0.5, 1900, 190);
    // 4. lock: the handle turns down
    clack(c, 0.48, 0.62, 2200, 160);
    metalTink(c, 0.48, 1700, 0.08, 0.14);
    thud(c, 0.48, 0.18, 150, 0.05);
    return 0.75;
  } },
  /** reload start: the bolt opens and a clip is pressed into the guides (1.2 s of a 1.9 s reload) */
  rifle_reload_open: { v: 0.62, rev: 0.12, jit: 0.02, f: (c) => {
    clack(c, 0.2, 0.42, 3000, 240);
    boltRun(c, 0.25, 0.19, 0.22, true);
    clack(c, 0.45, 0.55, 2400, 200);                  // bolt stop
    metalTink(c, 0.45, 1900, 0.06, 0.12);
    cloth(c, 0.4, 0.2, 0.05);                         // hand to the pouch
    slide(c, 0.56, 0.05, 0.14, 3400, 2600);           // clip into the guides
    click(c, 0.61, 0.32, 3600, 2.5, 0.006);
    metalTink(c, 0.61, 2600, 0.05, 0.1);
    // the thumb strips five rounds down into the magazine against the spring
    for (let i = 0; i < 5; i++) {
      const t = 0.78 + i * 0.068;
      click(c, t, 0.2 - i * 0.02, 3000 - i * 120, 3, 0.008);
      noise(c, { t, dur: 0.03, a: 0.003, g: 0.06, type: 'bandpass', f: 2200 - i * 100, q: 2 });
    }
    clack(c, 1.14, 0.35, 2000, 180);                  // the stack seats
    return 1.3;
  } },
  /** reload end (played at 55% of the reload): the clip flies, the bolt goes home and locks */
  rifle_reload_close: { v: 0.62, rev: 0.12, jit: 0.02, f: (c) => {
    metalTink(c, 0.4, 4100, 0.06, 0.2);               // the empty clip springs out
    metalTink(c, 0.78, 3800, 0.02, 0.1);
    boltRun(c, 0.42, 0.16, 0.22, false);
    noise(c, { t: 0.5, dur: 0.025, a: 0.002, g: 0.12, type: 'bandpass', f: 3000, q: 1.5 });
    clack(c, 0.6, 0.55, 1900, 190);
    clack(c, 0.78, 0.68, 2200, 160);
    metalTink(c, 0.78, 1700, 0.09, 0.14);
    thud(c, 0.78, 0.2, 150, 0.05);
    return 1.0;
  } },

  // ───────────────────────── other guns ─────────────────────────
  lever_fire: { v: 1.0, rev: 0.3, echo: 0.55, duck: 0.45, far: true, f: (c) => {
    const d = shot(c, LEVER);
    if (!c.dist) { click(c, 0, 0.1, 2900, 2, 0.004); metalTink(c, 0.002, 1900, 0.06, 0.16); woodKnock(c, 0.001, 190, 0.14, 0.06); }
    return d;
  } },
  pistol_fire: { v: 0.9, rev: 0.25, echo: 0.4, duck: 0.35, far: true, f: (c) => {
    const d = shot(c, PISTOL);
    if (!c.dist) {
      slide(c, 0.012, 0.03, 0.18, 3200, 2100);        // slide back
      clack(c, 0.045, 0.34, 2800, 300);               // and home
      brassCase(c, rand(0.2, 0.26), 0.03, 4200, 0.12);
    }
    return d;
  } },
  revolver_fire: { v: 1.0, rev: 0.3, echo: 0.55, duck: 0.5, far: true, f: (c) => {
    const d = shot(c, REVOLVER);
    if (!c.dist) metalTink(c, 0.004, 1500, 0.07, 0.25); // the cylinder rings
    return d;
  } },
  ar_fire: { v: 0.85, rev: 0.22, echo: 0.35, cd: 0, duck: 0.3, far: true, f: (c) => {
    const d = shot(c, CARBINE);
    if (!c.dist) { click(c, 0.02, 0.16, 4200, 2, 0.008); click(c, 0.032, 0.1, 2600, 2, 0.01); }
    return Math.min(d, 0.6);
  } },
  /** no shotgun in the game yet: kept ready for one */
  shotgun_fire: { v: 1.0, rev: 0.32, echo: 0.6, duck: 0.55, far: true, f: (c) => {
    const d = shot(c, SHOTGUN);
    if (!c.dist) woodKnock(c, 0.001, 170, 0.2, 0.07);
    return d;
  } },
  shotgun_pump: { v: 0.7, rev: 0.12, f: (c) => {
    slide(c, 0, 0.09, 0.26, 900, 1700); clack(c, 0.1, 0.55, 1700, 150);
    brassCase(c, 0.14, 0.05, 1900, 0.18);
    slide(c, 0.22, 0.08, 0.24, 1700, 900); clack(c, 0.31, 0.7, 1500, 130);
    return 0.5;
  } },
  dwarven_fire: { v: 1.0, rev: 0.4, echo: 0.7, duck: 0.75, pri: 2, jit: 0.03, far: true, f: (c) => {
    const d = shot(c, BORE);
    modal(c, { t: 0.003, f: 410, g: 0.2, r: [1, 2.32, 4.25, 6.63, 9.38], d: [1.8, 1.2, 0.8, 0.5, 0.35], gs: [1, 0.7, 0.45, 0.3, 0.2], spread: 0.01 });
    noise(c, { t: 0.14, dur: 0.9, a: 0.05, hold: 0.2, g: 0.24, type: 'bandpass', f: 6000, f2: 3500, q: 0.8 });
    return Math.max(d, 1.4);
  } },

  // ───────────────────────── the bow ─────────────────────────
  bow_release: { v: 0.9, rev: 0.2, echo: 0.12, f: (c) => {
    noise(c, { dur: 0.018, a: 0.0004, g: 0.5, type: 'bandpass', f: 1300, q: 1.1 });       // string snap
    noise(c, { dur: 0.03, a: 0.001, g: 0.22, color: 'pink', type: 'bandpass', f: 600, q: 1 }); // the bracer
    osc(c, { type: 'sawtooth', f: 132, f2: 104, glide: 0.04, dur: 0.34, a: 0.001, g: 0.34, lp: 2600, lp2: 240, q: 3 }); // thrum
    modal(c, { f: 208, g: 0.14, r: [1, 2.01, 3.02, 4.05], d: [0.3, 0.2, 0.12, 0.08], spread: 0.004 });
    osc(c, { f: 95, f2: 48, glide: 0.04, dur: 0.11, a: 0.0008, g: 0.7, drive: 2 });        // the limbs: the thump
    osc(c, { type: 'triangle', f: 230, f2: 160, glide: 0.02, dur: 0.06, a: 0.0006, g: 0.3 });
    whoosh(c, 0.006, 0.3, 0.26, 2400, 700, 1.6);                                            // the arrow leaves
    return 0.45;
  } },

  // ───────────────────────── impacts by surface ─────────────────────────
  // flesh: a wet low slap
  bullet_hit_flesh: { v: 0.8, rev: 0.08, f: (c) => {
    thud(c, 0, 0.75, 95, 0.09);
    noise(c, { dur: 0.06, a: 0.0006, g: 0.5, color: 'pink', type: 'bandpass', f: 800, f2: 350, q: 1 });
    noise(c, { t: 0.004, dur: 0.05, a: 0.002, g: 0.12, type: 'bandpass', f: 2600, f2: 1600, q: 1.5 });
    click(c, 0, 0.16, 1800, 1, 0.006);
    return 0.18;
  } },
  arrow_hit_flesh: { v: 0.75, rev: 0.08, f: (c) => {
    thud(c, 0, 0.75, 85, 0.1);
    noise(c, { dur: 0.07, a: 0.001, g: 0.45, color: 'pink', type: 'lowpass', f: 900, f2: 300 });
    click(c, 0, 0.18, 1200, 1.5, 0.01);
    osc(c, { t: 0.01, type: 'triangle', f: rand(80, 100), dur: 0.2, a: 0.002, g: 0.1, lp: 700 }); // the shaft
    return 0.25;
  } },
  // a bark-armoured creature (treants, sentinels): a dull wooden knock and splinters, no ring
  bullet_hit_bark: { v: 0.85, rev: 0.12, f: (c) => {
    woodKnock(c, 0, rand(260, 320), 0.5, 0.07);
    thud(c, 0, 0.55, 110, 0.08);
    noise(c, { dur: 0.04, a: 0.0005, g: 0.4, color: 'pink', type: 'bandpass', f: 1400, q: 1.2, drive: 2 });
    grains(c, 0.008, 6, 0.08, 0.22, 1800, 4500, 0.005);
    return 0.25;
  } },
  // a tree or a plank: brighter knock, crisp splinters
  bullet_hit_wood: { v: 0.8, rev: 0.16, f: (c) => {
    noise(c, { dur: 0.04, a: 0.0004, g: 0.6, type: 'bandpass', f: 2400, q: 1.3, drive: 2 });
    woodKnock(c, 0, rand(420, 560), 0.45, 0.08);
    grains(c, 0.01, 7, 0.09, 0.3, 2500, 6000, 0.005);
    thud(c, 0, 0.25, 130, 0.06);
    return 0.25;
  } },
  // stone: a hard crack, chips, sometimes a whining ricochet
  bullet_hit_stone: { v: 0.85, rev: 0.22, f: (c) => {
    noise(c, { dur: 0.025, a: 0.0003, g: 0.7, type: 'highpass', f: 3200, drive: 2.5 });
    click(c, 0, 0.4, 4800, 1.5, 0.008);
    grains(c, 0.012, 9, 0.2, 0.26, 3000, 7500, 0.004);
    noise(c, { t: 0.01, dur: 0.3, a: 0.01, g: 0.1, type: 'lowpass', f: 2400, f2: 800 });
    thud(c, 0, 0.22, 160, 0.05);
    if (Math.random() < 0.25) {
      const f0 = rand(3000, 3800);
      osc(c, { t: 0.01, f: f0, f2: f0 * 0.4, glide: 0.4, dur: 0.4, a: 0.004, g: 0.06, vib: rand(30, 45), vibDepth: 0.03 });
    }
    return 0.5;
  } },
  bullet_hit_metal: { v: 0.8, rev: 0.22, f: (c) => {
    noise(c, { dur: 0.02, a: 0.0002, g: 0.6, type: 'highpass', f: 3000, drive: 2 });
    modal(c, { f: rand(820, 980), g: 0.26, r: [1, 2.32, 3.86, 5.6, 7.9], d: [0.55, 0.4, 0.28, 0.18, 0.1], gs: [1, 0.7, 0.5, 0.35, 0.2], spread: 0.01 });
    clack(c, 0, 0.36, 3400, 400);
    return 0.65;
  } },
  // earth: a dull thump and a spray of grit
  bullet_hit_dirt: { v: 0.8, rev: 0.12, f: (c) => {
    thud(c, 0, 0.55, 75, 0.09);
    noise(c, { dur: 0.05, a: 0.0005, g: 0.42, color: 'pink', type: 'lowpass', f: 1300 });
    noise(c, { t: 0.008, dur: 0.22, a: 0.005, g: 0.16, type: 'bandpass', f: 1700, f2: 800, q: 0.8 });
    grains(c, 0.03, 7, 0.25, 0.1, 1500, 4000, 0.006);
    return 0.4;
  } },
  bullet_hit_water: { v: 0.8, rev: 0.14, f: (c) => {
    osc(c, { f: 480, f2: 1500, glide: 0.05, dur: 0.07, a: 0.001, g: 0.3 });
    noise(c, { dur: 0.22, a: 0.002, g: 0.36, type: 'bandpass', f: 2000, f2: 650, q: 1.1 });
    noise(c, { dur: 0.12, a: 0.001, g: 0.3, color: 'pink', type: 'lowpass', f: 850 });
    bubbles(c, 0.05, 6, 0.3, 0.09, 700, 2100);
    return 0.45;
  } },
  /**
   * The weak point gives: layered over the surface impact on a critical hit. A bony crunch,
   * a heavier low punch and a bright split that a body hit never has.
   */
  impact_crit: { v: 0.85, rev: 0.12, jit: 0.03, f: (c) => {
    osc(c, { f: 150, f2: 52, glide: 0.05, dur: 0.14, a: 0.0006, g: 0.8, drive: 3 });
    noise(c, { dur: 0.035, a: 0.0003, g: 0.55, type: 'bandpass', f: 2300, q: 1.4, drive: 3 });
    grains(c, 0.004, 5, 0.04, 0.3, 1800, 3800, 0.004);
    click(c, 0.002, 0.3, 5200, 1.2, 0.005);
    noise(c, { t: 0.01, dur: 0.12, a: 0.004, g: 0.22, color: 'pink', type: 'lowpass', f: 700, f2: 200 });
    return 0.3;
  } },
} satisfies Record<string, SfxDef>;
