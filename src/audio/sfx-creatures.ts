// Creature voices, one family per archetype (idle, alert, attack, hurt, death), the attack
// wind-up cues, and the attack effects. Wired in src/audio/combat.ts.
//
// Wind-up cues are the most important sounds in a fight: they start when an attack telegraph
// starts and peak as it lands, so a player looking down the sights can dodge by ear. Each attack
// kind has its own shape, the same for every creature (only the pitch follows the creature's
// size), so the language is learned once:
//   melee   a quick rising hiss and one hard snap at the end
//   charge  pawing beats that speed up under a rising growl, then a heavy "go"
//   ranged  a narrow whistle climbing in pitch with a quickening flutter, then a two-tone "lock"
//   slam    a low swell and a creaking strain that rise together, then a lifting whump
// They are flagged `cue`: never stolen, and the music and ambience dip under them.
import { click, creak, fm, gain, modal, noise, osc, rand, voice, type Ctx, type SfxDef } from './dsp';
import { sparkle } from './inst';
import { CREATURES, VOICE_ROLES, type Creature, type VoiceRole } from './types';
import { grains, thud, whoosh } from './sfx-combat';

type F = readonly [number, number, number];
const V = {
  a: [800, 1200, 2600], e: [500, 1800, 2600], i: [300, 2200, 2900], o: [500, 850, 2500], u: [350, 700, 2400],
  ah: [700, 1100, 2500], uh: [550, 1000, 2400],
} as const satisfies Record<string, F>;

/** scale a formant set (a bigger throat = lower formants) */
const sc = (f: F, k: number): F => [f[0] * k, f[1] * k, f[2] * k];

// ───────────────────────── wind-up cues ─────────────────────────
const cueLen = (c: Ctx, def: number): number => Math.max(0.2, Math.min(2, c.len || def));

const WINDUPS = {
  windup_melee: { v: 1.7, rev: 0.06, cue: true, ref: 12, cd: 0.08, jit: 0.02, f: (c) => {
    const L = cueLen(c, 0.45);
    noise(c, { dur: 0.04, a: L - 0.04, g: 0.35, type: 'bandpass', f: 700, f2: 2600, sweep: L, q: 2.2 });
    noise(c, { dur: 0.03, a: L * 0.8, g: 0.12, type: 'highpass', f: 4000 });
    osc(c, { type: 'sawtooth', f: 160, f2: 260, glide: L, dur: 0.05, a: L - 0.05, g: 0.07, lp: 1400 });
    click(c, L - 0.03, 0.8, 2600, 1.6, 0.01);           // the snap: now
    click(c, L - 0.025, 0.4, 5200, 2, 0.006);
    return L + 0.1;
  } },
  windup_charge: { v: 1.3, rev: 0.08, cue: true, ref: 14, cd: 0.1, jit: 0.02, f: (c) => {
    const L = cueLen(c, 0.9);
    // pawing beats, accelerating: gaps shrink toward the end
    let t = 0, gap = L * 0.28;
    while (t < L - 0.08) {
      thud(c, t, 0.45, 70, 0.07);
      grains(c, t + 0.005, 4, 0.04, 0.32, 1400, 3600, 0.006);   // dirt kicked up: above the gunfire
      t += gap; gap = Math.max(0.06, gap * 0.72);
    }
    osc(c, { type: 'sawtooth', f: 90, f2: 180, glide: L, dur: 0.08, a: L - 0.08, g: 0.12, lp: 900, drive: 2 });
    noise(c, { dur: 0.06, a: L - 0.06, g: 0.16, color: 'pink', type: 'bandpass', f: 500, f2: 1400, sweep: L, q: 1.2 });
    // a snorting breath that builds: the part of the cue that sits where guns and drums do not
    noise(c, { dur: 0.05, a: L - 0.05, g: 0.4, type: 'bandpass', f: 2200, f2: 4200, sweep: L, q: 2 });
    osc(c, { t: L - 0.04, f: 120, f2: 45, glide: 0.08, dur: 0.18, a: 0.002, g: 0.8, drive: 2 }); // go
    noise(c, { t: L - 0.04, dur: 0.12, a: 0.002, g: 0.3, color: 'pink', type: 'lowpass', f: 1500 });
    return L + 0.25;
  } },
  windup_ranged: { v: 1.5, rev: 0.08, cue: true, ref: 14, cd: 0.08, jit: 0.01, f: (c) => {
    const L = cueLen(c, 0.75);
    const o = osc(c, { f: 700, f2: 2300, glide: L, dur: 0.04, a: L - 0.04, g: 0.13 });
    void o;
    // quickening flutter: a tremolo whose rate climbs
    const n = noise(c, { dur: 0.04, a: L - 0.04, g: 0.07, type: 'bandpass', f: 1400, f2: 4200, sweep: L, q: 6 });
    const l = c.ac.createOscillator();
    l.frequency.setValueAtTime(6, c.t); l.frequency.linearRampToValueAtTime(28, c.t + L);
    l.connect(gain(c, 0.05, n.gain)); l.start(c.t); l.stop(c.t + L + 0.05); c.srcs.push(l);
    // the lock: two short high tones
    osc(c, { t: L - 0.07, f: 2640, dur: 0.035, a: 0.001, g: 0.22 });
    osc(c, { t: L - 0.03, f: 3520, dur: 0.06, a: 0.001, g: 0.22 });
    return L + 0.1;
  } },
  windup_slam: { v: 1.0, rev: 0.12, cue: true, ref: 16, cd: 0.1, jit: 0.02, f: (c) => {
    const L = cueLen(c, 1.0);
    osc(c, { f: 34, f2: 62, glide: L, dur: 0.1, a: L - 0.1, g: 0.35 });
    osc(c, { type: 'triangle', f: 70, f2: 125, glide: L, dur: 0.1, a: L - 0.1, g: 0.22, drive: 2 });
    creak(c, { dur: L, rate: [8, 12, 18, 26], f: 420, q: 7, g: 0.3 });
    // strain: a higher creak and a grinding hiss that climb, so the cue is not all low end
    creak(c, { dur: L, rate: [14, 20, 30, 44], f: 1100, q: 9, g: 0.8 });
    noise(c, { dur: 0.06, a: L - 0.06, g: 0.75, type: 'bandpass', f: 1600, f2: 4400, sweep: L, q: 2 });
    noise(c, { dur: 0.08, a: L - 0.08, g: 0.18, color: 'brown', type: 'lowpass', f: 300, f2: 900, sweep: L });
    whoosh(c, L - 0.12, 0.16, 0.3, 500, 1800, 1.2);     // the lift
    osc(c, { t: L - 0.04, f: 90, f2: 60, dur: 0.1, a: 0.003, g: 0.5 });
    return L + 0.2;
  } },
} satisfies Record<string, SfxDef>;

// ───────────────────────── attack effects ─────────────────────────
const EFFECTS = {
  /** a claw or jaw passing close: a fast whoosh and a snap */
  claw_swipe: { v: 0.8, rev: 0.06, cd: 0.05, f: (c) => {
    whoosh(c, 0, 0.18, 0.38, 600, 2600, 1.3);
    click(c, 0.12, 0.5, 2200, 1.3, 0.012);
    return 0.3;
  } },
  /** a beast at full run: heavy beats rushing past */
  charge_rush: { v: 0.9, rev: 0.1, cd: 0.2, f: (c) => {
    for (let i = 0; i < 7; i++) thud(c, i * 0.11 + rand(0, 0.02), 0.5, rand(60, 80), 0.07);
    noise(c, { dur: 0.6, a: 0.1, g: 0.14, color: 'pink', type: 'bandpass', f: 700, f2: 1600, q: 0.8 });
    grains(c, 0.05, 10, 0.7, 0.1, 1200, 3500, 0.006);
    return 0.95;
  } },
  /** a slam lands: a ground-shaking crash (smaller than a boss's) */
  slam_impact: { v: 1.0, rev: 0.35, echo: 0.3, duck: 0.5, pri: 2, far: true, cd: 0.1, f: (c) => {
    osc(c, { f: 80, f2: 28, glide: 0.3, dur: 0.6, a: 0.001, g: 0.9, drive: 3 });
    noise(c, { dur: 0.08, a: 0.0005, g: 0.5, type: 'highpass', f: 1500, drive: 2 });
    noise(c, { dur: 0.4, a: 0.002, g: 0.6, color: 'pink', type: 'lowpass', f: 1100, f2: 150, drive: 2 });
    noise(c, { t: 0.04, dur: 1.4, a: 0.08, g: 0.22, color: 'brown', type: 'lowpass', f: 240, f2: 60 });
    grains(c, 0.06, 12, 0.8, 0.12, 1500, 5000, 0.008);
    return 1.6;
  } },
  /** a pack has seen you: two or three wolves howling together, far off */
  wolf_pack_howl: { v: 0.9, rev: 0.7, echo: 0.45, cd: 8, jit: 0.04, pri: 2, f: (c) => {
    let end = 0;
    const n = Math.random() < 0.5 ? 2 : 3;
    for (let k = 0; k < n; k++) {
      const t = k * rand(0.35, 0.8), d = rand(2.0, 2.8), up = rand(0.9, 1.15);
      const f0 = [330, 470, 560, 580, 570, 540, 400].map((x) => x * up);
      voice(c, { t, dur: d, a: 0.3, g: 0.22, f0, fmt: [V.u, V.o, V.o, V.uh, V.o, V.u], type: 'triangle', vib: 16, breath: 0.1, q: 10 });
      end = Math.max(end, t + d);
    }
    return end + 0.5;
  } },
  /** hit on a wisp: a glassy pop */
  bullet_hit_spirit: { v: 0.7, rev: 0.3, f: (c) => {
    noise(c, { dur: 0.05, a: 0.001, g: 0.3, type: 'highpass', f: 3000 });
    osc(c, { f: 1600, f2: 700, glide: 0.08, dur: 0.12, a: 0.001, g: 0.12 });
    sparkle(c, 0.01, 5, 0.12, 0.04, 3000, 7000);
    thud(c, 0, 0.2, 140, 0.05);
    return 0.35;
  } },
} satisfies Record<string, SfxDef>;

// ───────────────────────── voices ─────────────────────────
type Kind = 'beast' | 'bird' | 'bug' | 'human' | 'machine' | 'wood' | 'spirit';
interface Spec {
  kind: Kind;
  /** base pitch (Hz) and throat size (formant scale) */
  f0: number; throat: number;
  rough: number; breath: number; drive: number;
  /** 0 small .. 1 huge: body thumps and sub */
  size: number;
}

const SPECS: Record<Creature, Spec> = {
  wolf:      { kind: 'beast', f0: 300, throat: 1.0, rough: 0.6, breath: 0.4, drive: 2.5, size: 0.3 },
  boar:      { kind: 'beast', f0: 110, throat: 0.75, rough: 0.95, breath: 0.5, drive: 3, size: 0.45 },
  bear:      { kind: 'beast', f0: 95, throat: 0.6, rough: 0.9, breath: 0.7, drive: 5, size: 0.8 },
  stag:      { kind: 'beast', f0: 520, throat: 1.15, rough: 0.35, breath: 0.5, drive: 2, size: 0.55 },
  king:      { kind: 'beast', f0: 70, throat: 0.5, rough: 0.95, breath: 0.8, drive: 6, size: 1 },
  human:     { kind: 'human', f0: 180, throat: 1, rough: 0.15, breath: 0.25, drive: 2, size: 0.4 },
  crawler:   { kind: 'bug', f0: 3800, throat: 1, rough: 0, breath: 0, drive: 0, size: 0.25 },
  bat:       { kind: 'bird', f0: 5200, throat: 1, rough: 0, breath: 0, drive: 0, size: 0.15 },
  owl:       { kind: 'bird', f0: 2400, throat: 1, rough: 0, breath: 0, drive: 0, size: 0.35 },
  automaton: { kind: 'machine', f0: 220, throat: 1, rough: 0, breath: 0, drive: 0, size: 0.6 },
  engine:    { kind: 'machine', f0: 90, throat: 1, rough: 0, breath: 0, drive: 0, size: 1 },
  sentinel:  { kind: 'wood', f0: 700, throat: 1, rough: 0, breath: 0, drive: 0, size: 0.55 },
  treant:    { kind: 'wood', f0: 300, throat: 1, rough: 0, breath: 0, drive: 0, size: 0.9 },
  wisp:      { kind: 'spirit', f0: 440, throat: 1, rough: 0, breath: 0, drive: 0, size: 0.2 },
};

/** A creature's natural pitch multiplier for its cues (bigger is lower). */
export function creaturePitch(a: Creature): number { return 1.25 - SPECS[a].size * 0.5; }

function beast(c: Ctx, s: Spec, role: VoiceRole): number {
  const k = s.throat, f = s.f0;
  const vo = (t: number, dur: number, g: number, f0: number[], fmt: F[], a = 0.03, extra: Partial<{ rough: number; breath: number; drive: number; type: OscillatorType }> = {}) =>
    voice(c, { t, dur, a, g, f0, fmt: fmt.map((x) => sc(x, k)), rough: extra.rough ?? s.rough, roughRate: rand(24, 40), breath: extra.breath ?? s.breath, drive: extra.drive ?? s.drive, type: extra.type });
  switch (role) {
    case 'idle': {
      // a huff or two: breath through the nose, a low voiced rumble under it
      const n = Math.random() < 0.5 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const t = i * rand(0.25, 0.4);
        noise(c, { t, dur: 0.18, a: 0.03, g: 0.1, color: 'pink', type: 'bandpass', f: 900 * k, f2: 500 * k, q: 1.2 });
        vo(t, 0.2, 0.08 + s.size * 0.08, [f * 0.35, f * 0.3], [V.uh, V.u], 0.04, { breath: 0.9 });
      }
      return 0.8;
    }
    case 'alert': {
      // a bark (small) or a bellow (big), then a short growl
      vo(0, 0.18 + s.size * 0.5, 0.35, [f * 0.8, f * 1.1, f * 0.9], [V.ah, V.a, V.o], 0.015, { rough: s.rough * 0.6 });
      vo(0.25 + s.size * 0.5, 0.5, 0.25, [f * 0.25, f * 0.28, f * 0.24], [V.uh, V.o, V.uh], 0.08);
      if (s.size > 0.6) osc(c, { f: 40, dur: 0.6, a: 0.1, g: 0.3 * s.size });
      return 1.0 + s.size * 0.6;
    }
    case 'attack': {
      // the effort: a snarl burst, a bite clack for the small, a heave for the big
      vo(0, 0.16 + s.size * 0.2, 0.32, [f * 0.4, f * 0.55, f * 0.45], [V.ah, V.a, V.uh], 0.01, { rough: 0.9 });
      if (s.size < 0.5) { click(c, 0.14, 0.6, 2200, 1.2, 0.012); click(c, 0.145, 0.3, 4500, 2, 0.006); }
      else thud(c, 0.12, 0.4 * s.size, 70, 0.1);
      return 0.45 + s.size * 0.2;
    }
    case 'hurt': {
      // a yelp (small) or a pained bark (big): high and short, falling
      vo(0, 0.14 + s.size * 0.12, 0.3, [f * 1.3, f * 1.6, f * 0.9], [V.i, V.a, V.uh], 0.008, { rough: s.rough * 0.5, drive: 2 });
      return 0.35 + s.size * 0.15;
    }
    case 'death': {
      // a long falling whine, then the body comes down
      const d = 0.6 + s.size * 0.6;
      vo(0, d, 0.3, [f * 1.1, f * 0.9, f * 0.6, f * 0.35], [V.a, V.o, V.u, V.u], 0.02, { rough: s.rough * 0.7 });
      thud(c, d * 0.8, 0.5 + s.size * 0.4, 60 - s.size * 15, 0.15 + s.size * 0.2);
      noise(c, { t: d * 0.8, dur: 0.25, a: 0.005, g: 0.15, color: 'pink', type: 'lowpass', f: 900 });
      return d + 0.6;
    }
  }
}

function human(c: Ctx, s: Spec, role: VoiceRole): number {
  const f = s.f0 * rand(0.9, 1.1);
  const say = (t: number, dur: number, g: number, f0: number[], fmt: F[], rough = s.rough) =>
    voice(c, { t, dur, a: 0.03, g, f0, fmt, breath: s.breath, rough, drive: s.drive });
  switch (role) {
    case 'idle': say(0, 0.35, 0.12, [f * 0.8, f * 0.75], [V.uh, V.o]); return 0.5; // a muttered "hm"
    case 'alert': say(0, 0.4, 0.4, [f * 1.1, f * 1.4, f * 1.2], [V.e, V.e, V.a]); return 0.6; // "there!"
    case 'attack': say(0, 0.2, 0.3, [f * 0.9, f * 1.1], [V.ah, V.uh], 0.4); return 0.35; // a grunt of effort
    case 'hurt': say(0, 0.22, 0.35, [f * 1.4, f * 1.1], [V.a, V.uh], 0.5); return 0.35;
    case 'death': say(0, 0.7, 0.35, [f * 1.2, f, f * 0.6], [V.a, V.o, V.u], 0.4); thud(c, 0.6, 0.5, 70, 0.15); return 1.0;
  }
}

function bug(c: Ctx, s: Spec, role: VoiceRole): number {
  const skitter = (t: number, d: number, g: number) => { let x = t; while (x < t + d) { click(c, x, g * rand(0.4, 1), rand(2800, 6500), rand(2, 5), 0.005); x += rand(0.012, 0.035); } };
  const hiss = (t: number, d: number, g: number, f = 4500) => noise(c, { t, dur: d * 0.6, a: 0.04, hold: d * 0.3, g, type: 'bandpass', f, f2: f * 0.7, q: 1.5 });
  switch (role) {
    case 'idle': skitter(0, 0.3, 0.12); return 0.4;
    case 'alert': hiss(0, 0.45, 0.4); skitter(0.1, 0.35, 0.2); return 0.6;
    case 'attack': hiss(0, 0.2, 0.45, 3600); click(c, 0.16, 0.5, 2600, 1.5, 0.01); return 0.35;
    case 'hurt': fm(c, { f: s.f0 * 0.8, f2: s.f0 * 0.5, ratio: 1.41, index: 2, dur: 0.12, a: 0.002, g: 0.08 }); hiss(0, 0.15, 0.25, 5000); return 0.25;
    case 'death': hiss(0, 0.6, 0.3, 3800); skitter(0, 0.5, 0.2); thud(c, 0.5, 0.25, 110, 0.06); return 0.9;
  }
}

function bird(c: Ctx, s: Spec, role: VoiceRole): number {
  const f = s.f0;
  const screech = (t: number, d: number, g: number, k = 1) => {
    if (f > 4000) { // bat: chirp trains
      let x = t; while (x < t + d) { const ff = rand(f * 0.8, f * 1.3) * k; fm(c, { t: x, f: ff, f2: ff * 0.6, ratio: 1.47, index: 1.5, index2: 0.3, dur: rand(0.03, 0.06), a: 0.002, g: g * 0.5 }); x += rand(0.04, 0.09); }
    } else { // owl: a rasping shriek
      noise(c, { t, dur: d * 0.6, a: 0.05, hold: d * 0.3, g, type: 'bandpass', f: f * 1.15 * k, f2: f * 0.9 * k, q: 3 });
      fm(c, { t, f: f * 0.6 * k, f2: f * 0.5 * k, ratio: 1.01, index: 3, index2: 2, dur: d * 0.6, hold: d * 0.3, a: 0.05, g: g * 0.15, type: 'sawtooth' });
    }
  };
  switch (role) {
    case 'idle': if (f > 4000) screech(0, 0.2, 0.15); else { osc(c, { f: 380, dur: 0.3, a: 0.04, g: 0.12 }); osc(c, { t: 0.45, f: 360, dur: 0.4, a: 0.04, g: 0.1 }); } return 0.9; // bat clicks / owl hoot
    case 'alert': screech(0, 0.6, 0.4); return 0.7;
    case 'attack': screech(0, 0.3, 0.45, 1.2); whoosh(c, 0, 0.25, 0.25, 800, 2600); return 0.4;
    case 'hurt': screech(0, 0.18, 0.4, 1.35); noise(c, { dur: 0.12, a: 0.005, g: 0.12, color: 'pink', type: 'bandpass', f: 1600, q: 1 }); return 0.3;
    case 'death': screech(0, 0.5, 0.35, 0.8); noise(c, { t: 0.2, dur: 0.4, a: 0.05, g: 0.15, color: 'pink', type: 'bandpass', f: 1200, f2: 600, q: 1 }); thud(c, 0.6, 0.2, 120, 0.05); return 0.9;
  }
}

function machine(c: Ctx, s: Spec, role: VoiceRole): number {
  const f = s.f0, big = s.size;
  const ring = (t: number, g: number, ff = f) => modal(c, { t, f: ff, g, r: [1, 2.32, 3.86, 5.6], d: [0.6, 0.45, 0.3, 0.2], gs: [1, 0.7, 0.5, 0.3], spread: 0.01 });
  const servo = (t: number, d: number, g: number, a: number, b: number) => osc(c, { t, type: 'sawtooth', f: a, f2: b, glide: d, dur: d * 0.4, hold: d * 0.6, a: 0.02, g, lp: 1500, q: 4 });
  const steam = (t: number, d: number, g: number) => noise(c, { t, dur: d, a: 0.03, g, type: 'bandpass', f: 5000, f2: 3000, q: 0.8 });
  switch (role) {
    case 'idle': servo(0, 0.4, 0.04, f * 1.5, f * 1.8); click(c, 0.42, 0.25, 2800, 3, 0.008); return 0.6;
    case 'alert': servo(0, 0.5, 0.08, f, f * 3); ring(0.5, 0.15); thud(c, 0.5, 0.4 + big * 0.3, 60, 0.15); return 1.2;
    case 'attack': servo(0, 0.15, 0.06, f * 2, f * 1.2); thud(c, 0.1, 0.4 + big * 0.3, 70, 0.12); ring(0.1, 0.1); return 0.7;
    case 'hurt': ring(0, 0.18, f * 3); steam(0.02, 0.2, 0.12); return 0.6;
    case 'death': servo(0, 0.9, 0.08, f * 2, f * 0.4); steam(0.1, 0.8, 0.2); ring(0.8, 0.2, f * 0.8); thud(c, 0.85, 0.7 + big * 0.3, 55, 0.25); grains(c, 0.9, 10, 0.5, 0.08, 1500, 4000, 0.01); return 1.8;
  }
}

function wood(c: Ctx, s: Spec, role: VoiceRole): number {
  const f = s.f0, big = s.size;
  const groan = (t: number, d: number, g: number, k = 1) => {
    creak(c, { t, dur: d, rate: [12 * k, 9 * k, 15 * k, 8 * k], f: f * k, q: 6, g });
    voice(c, { t, dur: d, a: 0.3, g: g * 0.6 * big, f0: [44 / k, 50 / k, 40 / k], fmt: [V.o, V.u, V.uh], rough: 0.6, roughRate: 11, breath: 0.4, drive: 3 });
  };
  switch (role) {
    case 'idle': creak(c, { dur: 0.6, rate: [14, 22, 16], f: f * 1.6, q: 10, g: 0.08 }); return 0.7;
    case 'alert': groan(0, 1.2 + big * 0.6, 0.35); for (let i = 0; i < 3; i++) click(c, rand(0.1, 1), 0.25, rand(1200, 2500), 2, 0.02); return 2.0;
    case 'attack': creak(c, { dur: 0.25, rate: [30, 50], f: f * 1.4, q: 8, g: 0.2 }); whoosh(c, 0.1, 0.25, 0.3, 400, 1500); thud(c, 0.3, 0.3 + big * 0.3, 80, 0.1); return 0.6;
    case 'hurt': click(c, 0, 0.5, 1800, 1.5, 0.015); creak(c, { t: 0.02, dur: 0.25, rate: [40, 25], f: f * 2, q: 9, g: 0.15 }); return 0.35;
    case 'death': groan(0, 1.4, 0.3, 0.8); for (let i = 0; i < 6; i++) click(c, rand(0.2, 1.4), 0.3, rand(900, 2500), 2, 0.03); thud(c, 1.4, 0.6 + big * 0.4, 50, 0.3); return 2.2;
  }
}

function spirit(c: Ctx, s: Spec, role: VoiceRole): number {
  const f = s.f0 * rand(0.97, 1.03);
  const hum = (t: number, d: number, g: number, k = 1) => {
    osc(c, { t, f: f * k, dur: d * 0.4, hold: d * 0.6, a: 0.08, g, vib: 6, vibDepth: 0.006 });
    osc(c, { t, f: f * 1.5 * k, dur: d * 0.4, hold: d * 0.5, a: 0.1, g: g * 0.5, detune: 6 });
  };
  switch (role) {
    case 'idle': hum(0, 0.8, 0.05); return 1.0;
    case 'alert': hum(0, 0.6, 0.1, 1.5); sparkle(c, 0.05, 6, 0.4, 0.04, 3000, 7000); return 0.8;
    case 'attack': osc(c, { f: f * 2, f2: f * 4, glide: 0.15, dur: 0.2, a: 0.004, g: 0.1 }); noise(c, { dur: 0.15, a: 0.01, g: 0.12, type: 'highpass', f: 4000 }); return 0.35;
    case 'hurt': osc(c, { f: f * 2.2, f2: f * 1.2, dur: 0.15, a: 0.002, g: 0.12 }); return 0.25;
    case 'death': for (let i = 0; i < 6; i++) osc(c, { t: i * 0.06, f: f * (3 - i * 0.35), dur: 0.3, a: 0.003, g: 0.05 }); noise(c, { dur: 0.6, a: 0.02, g: 0.15, type: 'bandpass', f: 2000, f2: 8000, q: 1.2 }); return 0.9;
  }
}

const BUILD: Record<Kind, (c: Ctx, s: Spec, r: VoiceRole) => number> = { beast, human, bug, bird, machine, wood, spirit };

/** how loud, how much room, how often, per role */
const ROLE_DEF: Record<VoiceRole, { v: number; rev: number; cd: number; pri?: number; echo?: number }> = {
  idle: { v: 0.55, rev: 0.25, cd: 0.6 },
  alert: { v: 0.95, rev: 0.4, cd: 0.4, pri: 2, echo: 0.25 },
  attack: { v: 0.85, rev: 0.12, cd: 0.1 },
  hurt: { v: 0.75, rev: 0.12, cd: 0.15 },
  death: { v: 0.9, rev: 0.35, cd: 0.1, pri: 2 },
};

function voices(): Record<string, SfxDef> {
  const out: Record<string, SfxDef> = {};
  for (const a of CREATURES) {
    const s = SPECS[a];
    for (const r of VOICE_ROLES) {
      const d = ROLE_DEF[r];
      // big creatures carry: a larger full-level radius
      out[`${a}_${r}`] = { ...d, v: d.v * (0.85 + s.size * 0.3), ref: 4 + s.size * 6, jit: 0.06, f: (c) => BUILD[s.kind](c, s, r) };
    }
  }
  return out;
}

export const CREATURE_SFX: Record<string, SfxDef> = { ...WINDUPS, ...EFFECTS, ...voices() };
