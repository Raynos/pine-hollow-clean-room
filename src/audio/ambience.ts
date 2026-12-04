// Generative ambience beds (one per environment, crossfaded) + global weather/proximity layers.
import { bq, chance, click, clamp, creak, gain, modal, noise, nsrc, osc, panner, pick, rand, voice, type Bank, type Ctx } from './dsp';
import { LOOPS } from './loops';
import type { AmbienceParams, Env } from './types';

type Params = Required<AmbienceParams>;
type Tick = (now: number, ahead: number) => void;
interface BedHooks { tick: Tick; apply?: (p: Params, t: number) => void }
type BedBuilder = (c: Ctx, s: AmbShared) => BedHooks;

interface AmbShared { p: Params; revIn: AudioNode }

const XFADE = 1.5;

/** A one-off positioned ambient event: distance (0 near .. 1 far) -> level, lowpass, more reverb. */
function spot(c: Ctx, s: AmbShared, t: number, pan: number, dist: number, rev = 0.4): Ctx {
  const lp = bq(c, 'lowpass', 16000 * Math.pow(0.1, dist), 0.7);
  const g = gain(c, 1 - dist * 0.7, lp);
  lp.connect(panner(c, pan, c.out));
  lp.connect(gain(c, rev * (0.4 + dist), s.revIn));
  return { ac: c.ac, bank: c.bank, out: g, t, p: 1, env: c.env, tail: 1, srcs: [] };
}

function sched(c: Ctx, next: () => number, fn: (t: number) => void): Tick {
  let at = c.t + next() * rand(0.2, 1);
  return (now, ahead) => {
    if (at < now - 1) at = now + next() * rand(0, 1);
    while (at < now + ahead) {
      fn(at);
      at += Math.max(0.01, next());
    }
  };
}

function ticks(...fs: Tick[]): Tick {
  return (now, ahead) => { for (let i = 0; i < fs.length; i++) fs[i](now, ahead); };
}

/** Wind: low body + high needle hiss, gust-modulated; returns a gain controlled by params. */
function wind(c: Ctx, f: number, hissF: number, body: number, hiss: number): { master: GainNode; tick: Tick } {
  const master = gain(c, 1, c.out);
  const a = nsrc(c, 'pink', c.t);
  const ab = bq(c, 'bandpass', f, 0.6);
  const ag = gain(c, body * 0.5, master);
  a.connect(ab); ab.connect(ag);
  const b = nsrc(c, 'white', c.t);
  const bh = bq(c, 'highpass', hissF, 0.5);
  const bl = bq(c, 'lowpass', hissF * 3, 0.5);
  const bg = gain(c, hiss * 0.4, master);
  b.connect(bh); bh.connect(bl); bl.connect(bg);
  const tick = sched(c, () => rand(2, 7), (t) => {
    const gust = Math.pow(Math.random(), 0.7);
    const tc = rand(0.8, 2.2);
    ag.gain.setTargetAtTime(body * (0.35 + 0.65 * gust), t, tc);
    bg.gain.setTargetAtTime(hiss * (0.15 + 0.85 * gust * gust), t, tc);
    ab.frequency.setTargetAtTime(f * (0.8 + 0.5 * gust), t, tc);
  });
  return { master, tick };
}

// ───────────────────────── bird species (boreal-flavoured) ─────────────────────────
const BIRDS: ((c: Ctx) => void)[] = [
  // chickadee "fee-bee"
  (c) => {
    const f = rand(3700, 4100);
    osc(c, { f, f2: f * 0.98, dur: 0.22, a: 0.03, g: 0.06 });
    osc(c, { t: rand(0.3, 0.38), f: f * 0.86, f2: f * 0.85, dur: 0.24, a: 0.03, g: 0.05, vib: 18, vibDepth: 0.006 });
  },
  // hermit thrush: pure intro note + flutey cascade
  (c) => {
    const f = rand(1900, 2800);
    osc(c, { f, dur: 0.25, a: 0.03, hold: 0.1, g: 0.06 });
    osc(c, { f: f * 2, dur: 0.2, a: 0.03, hold: 0.08, g: 0.008 });
    let t = 0.4;
    const n = (rand(5, 9)) | 0;
    for (let i = 0; i < n; i++) {
      const nf = f * rand(1.2, 1.9);
      osc(c, { t, f: nf, f2: nf * rand(0.92, 1.08), dur: 0.06, a: 0.008, g: 0.045 });
      osc(c, { t, f: nf * 2, dur: 0.04, a: 0.008, g: 0.006 });
      t += rand(0.045, 0.07);
    }
  },
  // warbler trill
  (c) => {
    const n = (rand(10, 18)) | 0;
    let f = rand(4800, 6200);
    let t = 0;
    for (let i = 0; i < n; i++) {
      osc(c, { t, f, f2: f * 0.7, dur: 0.035, a: 0.004, g: 0.035 });
      t += rand(0.055, 0.07);
      f *= 1.01;
    }
  },
  // white-throated sparrow "oh sweet canada canada"
  (c) => {
    const f = rand(2900, 3400);
    osc(c, { f, dur: 0.35, a: 0.04, hold: 0.2, g: 0.05 });
    osc(c, { t: 0.65, f: f * 1.26, dur: 0.3, a: 0.04, hold: 0.2, g: 0.05 });
    let t = 1.25;
    for (let i = 0; i < 3; i++) {
      for (let k = 0; k < 3; k++) {
        osc(c, { t, f: f * 1.33 * (k === 0 ? 1.01 : 0.99), dur: 0.09, a: 0.01, g: 0.04 });
        t += 0.12;
      }
      t += 0.04;
    }
  },
  // siskin / finch chatter
  (c) => {
    const n = (rand(6, 11)) | 0;
    let t = 0;
    for (let i = 0; i < n; i++) {
      const f = rand(3000, 5200);
      const up = chance(0.5);
      osc(c, { t, f, f2: up ? f * 1.4 : f * 0.7, dur: rand(0.03, 0.07), a: 0.004, g: 0.03 });
      t += rand(0.05, 0.14);
    }
  },
];

function woodpecker(c: Ctx): void {
  const n = (rand(12, 22)) | 0;
  const rate = rand(14, 19);
  const f = rand(1400, 2000);
  for (let i = 0; i < n; i++) {
    const t = i / rate;
    const g = 0.18 * (1 - (i / n) * 0.4);
    click(c, t, g, f, 3, 0.012);
    modal(c, { t, f: f * 0.45, g: g * 0.3, r: [1, 2.4], d: [0.05, 0.03] });
  }
}

function raven(c: Ctx): void {
  const n = (rand(1, 4)) | 0;
  for (let i = 0; i < n; i++) {
    const f0 = rand(380, 520);
    voice(c, { t: i * rand(0.45, 0.65), dur: rand(0.22, 0.32), a: 0.02, g: 0.12, f0: [f0, f0 * 1.08, f0 * 0.85], fmt: [[900, 1400, 2600], [800, 1300, 2500]], rough: 0.7, roughRate: rand(60, 80), breath: 0.3, drive: 3 });
  }
}

function grouse(c: Ctx): void {
  // ruffed-grouse drumming: low thumps accelerating into a whirr
  let t = 0;
  let gap = 0.6;
  for (let i = 0; i < 22 && gap > 0.04; i++) {
    osc(c, { t, f: 85, f2: 55, dur: 0.08, a: 0.004, g: 0.25 });
    t += gap;
    gap *= 0.84;
  }
}

function drip(c: Ctx): void {
  const f = rand(1100, 3400);
  osc(c, { f, f2: f * rand(1.4, 1.9), glide: 0.02, dur: 0.05, a: 0.001, g: rand(0.06, 0.16) });
  click(c, 0, 0.05, 6000, 2, 0.003);
  if (chance(0.3)) osc(c, { t: rand(0.04, 0.09), f: f * 0.7, f2: f * 1.2, glide: 0.02, dur: 0.035, a: 0.001, g: 0.04 });
}

const CHIME_NOTES = [1318.5, 1480, 1661.2, 1864.7, 1975.5, 2637, 2960, 3322.4]; // E lydian

// ───────────────────────── beds ─────────────────────────
const BEDS: Record<Env, BedBuilder> = {
  forest: (c, s) => {
    const w = wind(c, 420, 2600, 0.5, 0.18);
    const rum = gain(c, 0.12, c.out);
    nsrc(c, 'brown', c.t).connect(bq(c, 'lowpass', 140, 0.7, rum));
    const birdRate = () => 1 - clamp(s.p.danger, 0, 1) * 0.9 - clamp(s.p.rain, 0, 1) * 0.6;
    return {
      apply: (p, t) => {
        w.master.gain.setTargetAtTime(clamp(p.wind * 2, 0, 2) * (1 + p.height * 0.8), t, 0.6);
      },
      tick: ticks(
        w.tick,
        sched(c, () => rand(0.7, 3.2) / Math.max(0.1, birdRate()), (t) => {
          if (Math.random() > birdRate()) return;
          const e = spot(c, s, t, rand(-0.9, 0.9), rand(0.1, 0.8), 0.35);
          pick(BIRDS)(e);
        }),
        sched(c, () => rand(18, 50), (t) => woodpecker(spot(c, s, t, rand(-1, 1), rand(0.5, 0.9), 0.6))),
        sched(c, () => rand(25, 70), (t) => raven(spot(c, s, t, rand(-1, 1), rand(0.6, 0.95), 0.7))),
        sched(c, () => rand(45, 110), (t) => grouse(spot(c, s, t, rand(-1, 1), rand(0.5, 0.85), 0.4))),
        sched(c, () => rand(10, 30) / (0.5 + s.p.wind), (t) => {
          const e = spot(c, s, t, rand(-1, 1), rand(0.2, 0.7), 0.4);
          creak(e, { dur: rand(0.8, 2), rate: [rand(8, 14), rand(14, 22), rand(9, 15)], f: rand(260, 480), q: 7, g: 0.05 });
        }),
      ),
    };
  },
  cave: (c, s) => {
    const rum = gain(c, 0.35, c.out);
    const rl = bq(c, 'lowpass', 75, 0.8, rum);
    nsrc(c, 'brown', c.t).connect(rl);
    const air = gain(c, 0.06, c.out);
    const ab = bq(c, 'bandpass', 320, 1.8, air);
    nsrc(c, 'pink', c.t).connect(ab);
    const moan = gain(c, 0, c.out);
    const mb = bq(c, 'bandpass', 600, 16, moan);
    nsrc(c, 'white', c.t).connect(mb);
    return {
      tick: ticks(
        sched(c, () => rand(0.3, 2.4), (t) => drip(spot(c, s, t, rand(-1, 1), rand(0, 0.7), 0.9))),
        sched(c, () => rand(5, 12), (t) => {
          const tc = rand(1.5, 3);
          ab.frequency.setTargetAtTime(rand(200, 500), t, tc);
          moan.gain.setTargetAtTime(chance(0.4) ? rand(0.01, 0.03) : 0, t, tc);
          mb.frequency.setTargetAtTime(rand(350, 900), t, tc * 1.5);
        }),
        sched(c, () => rand(8, 22), (t) => {
          const e = spot(c, s, t, rand(-1, 1), rand(0.5, 0.9), 1);
          if (chance(0.6)) {
            let tt = 0;
            for (let i = 0; i < (rand(3, 9) | 0); i++) { click(e, tt, rand(0.08, 0.3), rand(1500, 4500), 2, 0.01); tt += rand(0.04, 0.25); }
          } else {
            osc(e, { f: rand(40, 60), f2: 30, dur: 0.6, a: 0.02, g: 0.3 });
            noise(e, { dur: 0.8, a: 0.03, g: 0.15, color: 'brown', type: 'lowpass', f: 300 });
          }
        }),
      ),
    };
  },
  hall: (c, s) => {
    const room = gain(c, 0.25, c.out);
    nsrc(c, 'brown', c.t).connect(bq(c, 'lowpass', 120, 0.7, room));
    const forge = gain(c, 0.12, c.out);
    nsrc(c, 'brown', c.t).connect(bq(c, 'lowpass', 380, 0.7, forge));
    const br = c.ac.createOscillator(); br.frequency.value = 0.2;
    br.connect(gain(c, 0.06, forge.gain)); br.start(c.t); c.srcs.push(br);
    const hammer = (t: number) => {
      const pan = rand(-0.9, 0.9);
      const dist = rand(0.35, 0.85);
      const n = (rand(3, 9)) | 0;
      const gap = rand(0.42, 0.7);
      const f = rand(1050, 1500);
      for (let i = 0; i < n; i++) {
        const e = spot(c, s, t + i * gap + rand(-0.02, 0.02), pan, dist, 0.8);
        const acc = i % 3 === 2 ? 0.6 : 1;
        modal(e, { f: f * rand(0.995, 1.005), g: 0.12 * acc, r: [1, 2.03, 2.93, 4.15], d: [0.9, 0.6, 0.4, 0.25] });
        click(e, 0, 0.3 * acc, 3500, 1, 0.006);
      }
    };
    return {
      tick: ticks(
        sched(c, () => rand(3, 10), hammer),
        sched(c, () => rand(10, 26), (t) => {
          const e = spot(c, s, t, rand(-1, 1), rand(0.3, 0.8), 0.7);
          const n = (rand(8, 18)) | 0;
          for (let i = 0; i < n; i++) modal(e, { t: (i / n) * 0.9 + rand(0, 0.05), f: rand(1500, 3800), g: 0.04 * (1 - i / n), r: [1, 2.7, 5.1], d: [0.07, 0.05, 0.03] });
          creak(e, { dur: 0.9, rate: [25, 35, 28], f: 900, q: 10, g: 0.03 });
        }),
        sched(c, () => rand(15, 40), (t) => {
          const e = spot(c, s, t, rand(-1, 1), rand(0.6, 0.95), 0.8);
          noise(e, { dur: 1.2, a: 1.5, hold: 0.5, g: 0.2, color: 'brown', type: 'bandpass', f: 220, q: 1.2 });
          for (let i = 0; i < 6; i++) click(e, 0.5 + i * 0.4, 0.06, 1500, 2, 0.015);
        }),
      ),
    };
  },
  canopy: (c, s) => {
    const w = wind(c, 1100, 4200, 0.4, 0.14);
    const chimes = (t: number, n: number) => {
      const pan = rand(-0.8, 0.8);
      const e = spot(c, s, t, pan, rand(0.2, 0.6), 0.6);
      let tt = 0;
      for (let i = 0; i < n; i++) {
        modal(e, { t: tt, f: pick(CHIME_NOTES), g: rand(0.015, 0.04), r: [1, 2.76, 5.4], d: [2.5, 1.2, 0.5] });
        tt += rand(0.08, 0.45);
      }
    };
    return {
      apply: (p, t) => w.master.gain.setTargetAtTime(clamp(p.wind * 2, 0, 2) * (0.8 + p.height * 0.6), t, 0.6),
      tick: ticks(
        w.tick,
        sched(c, () => rand(4, 11), (t) => chimes(t, (rand(3, 8)) | 0)),
        sched(c, () => rand(7, 15), (t) => {
          const e = spot(c, s, t, rand(-0.6, 0.6), 0.3, 1.0);
          const a = pick(CHIME_NOTES) / 4;
          const b = a * pick([1.5, 1.26, 1.335, 2]);
          for (const f of [a, b]) {
            osc(e, { f, dur: 3, hold: 1, a: 2.5, g: 0.02, vib: 4.5, vibDepth: 0.003 });
            osc(e, { type: 'triangle', f: f * 2.005, dur: 2.5, hold: 0.5, a: 3, g: 0.006 });
          }
        }),
        sched(c, () => rand(3, 9) / Math.max(0.1, 1 - s.p.danger), (t) => {
          if (chance(s.p.danger)) return;
          pick(BIRDS)(spot(c, s, t, rand(-1, 1), rand(0.3, 0.8), 0.5));
        }),
      ),
    };
  },
  interior: (c, s) => {
    const room = gain(c, 0.12, c.out);
    nsrc(c, 'brown', c.t).connect(bq(c, 'lowpass', 110, 0.7, room));
    const out = gain(c, 0.12, c.out);
    const ol = bq(c, 'lowpass', 320, 0.7, out);
    nsrc(c, 'pink', c.t).connect(ol);
    const gust = sched(c, () => rand(3, 8), (t) => out.gain.setTargetAtTime(rand(0.05, 0.2), t, 1.5));
    return {
      apply: (p, t) => room.gain.setTargetAtTime(0.08 + p.wind * 0.08, t, 0.6),
      tick: ticks(
        gust,
        sched(c, () => rand(12, 35), (t) => {
          const e = spot(c, s, t, rand(-1, 1), rand(0.1, 0.5), 0.3);
          creak(e, { dur: rand(0.4, 1), rate: [rand(15, 25), rand(25, 40), rand(15, 25)], f: rand(500, 900), q: 10, g: 0.04 });
        }),
      ),
    };
  },
};

interface BedRun { out: GainNode; c: Ctx; hooks: BedHooks; stopAt: number }
interface Layer { out: GainNode; c: Ctx; tick?: Tick; kill: number }

export class Ambience {
  private shared: AmbShared;
  private beds: Partial<Record<Env, BedRun>> = {};
  private env: Env = 'forest';
  private layerBus: GainNode;
  private muffle: BiquadFilterNode;
  private layers: { rain?: Layer; water?: Layer; fire?: Layer } = {};
  private danger?: { out: GainNode; stop: (t: number) => void };

  constructor(private ac: BaseAudioContext, private bank: Bank, private out: AudioNode, revIn: AudioNode) {
    this.shared = { p: { rain: 0, wind: 0.5, water: 0, fire: 0, height: 0, danger: 0 }, revIn };
    this.muffle = bq({ ac }, 'lowpass', 20000, 0.5, out);
    this.layerBus = gain({ ac }, 1, this.muffle);
  }

  private ctx(out: AudioNode, t: number): Ctx {
    return { ac: this.ac, bank: this.bank, out, t, p: 1, env: this.env, tail: 1, srcs: [] };
  }

  setEnv(env: Env, now: number): void {
    this.env = env;
    for (const k of Object.keys(this.beds) as Env[]) {
      const b = this.beds[k];
      if (!b) continue;
      if (k === env) {
        b.out.gain.setTargetAtTime(1, now, XFADE / 3);
        b.stopAt = Infinity;
      } else if (b.stopAt === Infinity) {
        b.out.gain.setTargetAtTime(0, now, XFADE / 4);
        b.stopAt = now + XFADE * 2.5;
      }
    }
    if (!this.beds[env]) {
      const out = gain({ ac: this.ac }, 0, this.out);
      out.gain.setValueAtTime(0.0001, now);
      out.gain.setTargetAtTime(1, now, XFADE / 3);
      const c = this.ctx(out, now + 0.02);
      const hooks = BEDS[env](c, this.shared);
      hooks.apply?.(this.shared.p, now);
      this.beds[env] = { out, c, hooks, stopAt: Infinity };
    }
    this.muffle.frequency.setTargetAtTime(env === 'interior' ? 650 : env === 'cave' ? 5000 : 20000, now, 0.5);
    this.applyLayers(now);
  }

  setParams(p: AmbienceParams, now: number): void {
    const s = this.shared.p;
    if (p.rain !== undefined) s.rain = clamp(p.rain, 0, 1);
    if (p.wind !== undefined) s.wind = clamp(p.wind, 0, 1);
    if (p.water !== undefined) s.water = clamp(p.water, 0, 1);
    if (p.fire !== undefined) s.fire = clamp(p.fire, 0, 1);
    if (p.height !== undefined) s.height = clamp(p.height, 0, 1);
    if (p.danger !== undefined) s.danger = clamp(p.danger, 0, 1);
    for (const k of Object.keys(this.beds) as Env[]) this.beds[k]?.hooks.apply?.(s, now);
    this.applyLayers(now);
  }

  private layer(key: 'rain' | 'water' | 'fire', level: number, now: number): void {
    let l = this.layers[key];
    if (!l && level > 0.01) {
      const out = gain({ ac: this.ac }, 0, this.layerBus);
      const c = this.ctx(out, now + 0.02);
      const hooks = LOOPS[key === 'water' ? 'river' : key === 'fire' ? 'campfire' : 'rain'](c);
      l = { out, c, tick: hooks.tick, kill: Infinity };
      this.layers[key] = l;
    }
    if (l) {
      l.out.gain.setTargetAtTime(level, now, 0.8);
      l.kill = level > 0.01 ? Infinity : now + 5; // tear down silent layers to save CPU
    }
  }

  private applyLayers(now: number): void {
    const p = this.shared.p;
    const e = this.env;
    this.layer('rain', p.rain * (e === 'cave' || e === 'hall' ? 0 : e === 'interior' ? 1.4 : 1), now);
    this.layer('water', p.water * 0.7, now);
    this.layer('fire', p.fire * 0.8, now);
    if (p.danger > 0.01 && !this.danger) {
      const out = gain({ ac: this.ac }, 0, this.out);
      const c = this.ctx(out, now);
      const lp = bq(c, 'lowpass', 300, 1, out);
      const amp = gain(c, 0.5, lp);
      const fs = [55, 58.27, 82.41];
      const srcs: OscillatorNode[] = [];
      for (const f of fs) {
        const o = this.ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        o.connect(amp); o.start(now); srcs.push(o);
      }
      const tr = this.ac.createOscillator(); tr.frequency.value = 0.3;
      tr.connect(gain(c, 0.25, amp.gain)); tr.start(now); srcs.push(tr);
      this.danger = { out, stop: (t) => { for (const s of srcs) s.stop(t); } };
    }
    if (this.danger) this.danger.out.gain.setTargetAtTime(p.danger * 0.1, now, 1.2);
  }

  update(now: number, ahead: number): void {
    for (const k in this.beds) {
      const b = this.beds[k as Env];
      if (!b) continue;
      if (now > b.stopAt) {
        for (let i = 0; i < b.c.srcs.length; i++) { try { b.c.srcs[i].stop(); } catch { /* already stopped */ } }
        b.out.disconnect();
        delete this.beds[k as Env];
        continue;
      }
      b.hooks.tick(now, ahead);
    }
    this.tickLayer('rain', now, ahead);
    this.tickLayer('water', now, ahead);
    this.tickLayer('fire', now, ahead);
  }

  private tickLayer(key: 'rain' | 'water' | 'fire', now: number, ahead: number): void {
    const l = this.layers[key];
    if (!l) return;
    if (now > l.kill) {
      for (let i = 0; i < l.c.srcs.length; i++) { try { l.c.srcs[i].stop(); } catch { /* ignore */ } }
      l.out.disconnect();
      this.layers[key] = undefined;
      return;
    }
    if (l.kill === Infinity) l.tick?.(now, ahead);
  }
}
