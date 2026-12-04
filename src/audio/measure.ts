// Measuring page: renders sounds offline through the real engine and measures them.
// Open /src/audio/measure.html?run to render everything; scripts/audio-measure.mjs drives it
// headless and saves the table and the spectrogram sheets. Nobody has to listen for this to work.
//
// Every job renders into a 4-channel OfflineAudioContext at 48 kHz: channels 0-1 are the master
// output (after the compressor and limiter), channels 2-3 the summed mix before them.
import { AudioEngine } from './audio';
import { ENVS, MUSIC_STATES, SFX_GROUPS, type Env, type MusicState, type SfxId } from './types';
import { WEAPONS } from '../game/data/weapons';
import { CALMS } from './place';

const SR = 48000;

export interface Job {
  name: string; group: string; dur: number;
  /** span shown in the spectrogram tile (s) */
  span?: number;
  /** a window [from, to] (s) whose loudness is reported as winM */
  win?: readonly [number, number];
  setup: (e: AudioEngine, at: (t: number, fn: () => void) => void) => void;
}

export interface Result {
  name: string; group: string; dur: number;
  peak: number; prePeak: number; lufsI: number; lufsM: number; len: number;
  centroid: number; low: number; mid: number; high: number; clip: number; nan: number;
  /** K-weighted loudness of job.win (LUFS), or null */
  winM: number | null;
  /** energy (dB) in octave bands centred 63 Hz .. 16 kHz over job.win, or null */
  winBands: number[] | null;
}

// ───────────────────────── seeded randomness (the same render every run) ─────────────────────────
function seeded(name: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────────────────────── rendering ─────────────────────────
export async function render(job: Job, buses = false): Promise<Float32Array[]> {
  const realRandom = Math.random;
  Math.random = seeded(job.name);
  try {
    const n = Math.ceil(job.dur * SR);
    const channels = buses ? 16 : 4;
    const ac = new OfflineAudioContext({ numberOfChannels: channels, length: n, sampleRate: SR });
    ac.destination.channelCount = channels;
    ac.destination.channelInterpretation = 'discrete';
    const merge = ac.createChannelMerger(channels);
    merge.connect(ac.destination);
    const out = ac.createGain();
    const s1 = ac.createChannelSplitter(2);
    out.connect(s1); s1.connect(merge, 0, 0); s1.connect(merge, 1, 1);
    const e = AudioEngine.offline(ac, out);
    const s2 = ac.createChannelSplitter(2);
    e.taps?.pre.connect(s2); s2.connect(merge, 0, 2); s2.connect(merge, 1, 3);
    if (buses && e.taps) {
      const nodes = [e.taps.sfx, e.taps.ambience, e.taps.music, e.taps.reverb, e.taps.echo, e.taps.menu];
      nodes.forEach((node, index) => {
        const split = ac.createChannelSplitter(2), channel = 4 + index * 2;
        node.connect(split); split.connect(merge, 0, channel); split.connect(merge, 1, channel + 1);
      });
    }
    e.setListener({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 });
    // the engine's frame loop, every 50 ms of render time
    const calls = new Map<number, (() => void)[]>();
    const at = (t: number, fn: () => void): void => {
      const k = Math.round(t / 0.05);
      if (k === 0) { fn(); return; }
      let l = calls.get(k);
      if (!l) { l = []; calls.set(k, l); }
      l.push(fn);
    };
    job.setup(e, at);
    e.update(0.05);
    for (let k = 1; k * 0.05 < job.dur - 0.01; k++) {
      void ac.suspend(k * 0.05).then(() => {
        for (const fn of calls.get(k) ?? []) fn();
        e.update(0.05);
        void ac.resume();
      });
    }
    const buf = await ac.startRendering();
    e.dispose();
    return Array.from({length: channels}, (_, c) => buf.getChannelData(c));
  } finally {
    Math.random = realRandom;
  }
}

// ───────────────────────── analysis ─────────────────────────
const db = (x: number): number => (x > 1e-10 ? 20 * Math.log10(x) : -200);

/** BS.1770 K-weighting at 48 kHz (pre-filter shelf, then RLB high-pass). */
function kweight(x: Float32Array): Float64Array {
  const y = new Float64Array(x.length);
  const s = [1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585];
  const h = [1, -2, 1, -1.99004745483398, 0.99007225036621];
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = x[i];
    const a = s[0] * v + s[1] * x1 + s[2] * x2 - s[3] * y1 - s[4] * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = a;
    const b = h[0] * a + h[1] * z1 + h[2] * z2 - h[3] * (y[i - 1] ?? 0) - h[4] * (y[i - 2] ?? 0);
    z2 = z1; z1 = a;
    y[i] = b;
  }
  return y;
}

/** Integrated (gated) and maximum momentary loudness, LUFS. */
function loudness(l: Float32Array, r: Float32Array): { I: number; M: number } {
  const kl = kweight(l), kr = kweight(r);
  const blk = Math.round(0.4 * SR), hop = Math.round(0.1 * SR);
  const ms: number[] = [];
  // pad short sounds to one block
  const n = Math.max(kl.length, blk);
  for (let s = 0; s + blk <= n; s += hop) {
    let acc = 0;
    for (let i = s; i < s + blk; i++) acc += (kl[i] ?? 0) ** 2 + (kr[i] ?? 0) ** 2;
    ms.push(acc / blk);
  }
  const lk = (m: number): number => (m > 0 ? -0.691 + 10 * Math.log10(m) : -200);
  let M = -200;
  for (const m of ms) M = Math.max(M, lk(m));
  const abs = ms.filter((m) => lk(m) > -70);
  if (!abs.length) return { I: -200, M };
  const mean = abs.reduce((a, b) => a + b, 0) / abs.length;
  const rel = abs.filter((m) => lk(m) > lk(mean) - 10);
  const I = lk(rel.reduce((a, b) => a + b, 0) / rel.length);
  return { I, M };
}

/** In-place radix-2 FFT. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}

const N = 2048;
const HANN = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1)));

/** Power spectrum (N/2 bins) of the mono mix at sample offset s. */
function frame(l: Float32Array, r: Float32Array, s: number): Float64Array {
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let i = 0; i < N; i++) { const k = s + i; re[i] = k < l.length ? ((l[k] + r[k]) * 0.5) * HANN[i] : 0; }
  fft(re, im);
  const p = new Float64Array(N / 2);
  for (let i = 0; i < N / 2; i++) p[i] = (re[i] * re[i] + im[i] * im[i]) / (N * N / 16);
  return p;
}

/** octave band centres for the cue windows */
export const BAND_CENTRES = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export function analyse(job: Job, ch: Float32Array[]): Result {
  const [l, r, pl, pr] = ch;
  let peak = 0, pre = 0, clip = 0, nan = 0, last = 0;
  for (let i = 0; i < l.length; i++) {
    const a = Math.abs(l[i]), b = Math.abs(r[i]);
    if (!Number.isFinite(a) || !Number.isFinite(b)) { nan++; continue; }
    const m = a > b ? a : b;
    if (m > peak) peak = m;
    if (m >= 0.999) clip++;
    const p = Math.max(Math.abs(pl[i]), Math.abs(pr[i]));
    if (p > pre) pre = p;
  }
  const floor = peak * 0.003; // -50 dB under the peak
  for (let i = l.length - 1; i >= 0; i--) if (Math.abs(l[i]) > floor || Math.abs(r[i]) > floor) { last = i; break; }
  const { I, M } = loudness(l, r);
  let winM: number | null = null;
  let winBands: number[] | null = null;
  if (job.win) {
    const a = Math.floor(job.win[0] * SR), b = Math.min(l.length, Math.floor(job.win[1] * SR));
    const kl = kweight(l.subarray(a, b)), kr = kweight(r.subarray(a, b));
    let acc = 0;
    for (let i = 0; i < kl.length; i++) acc += kl[i] * kl[i] + kr[i] * kr[i];
    winM = acc > 0 ? -0.691 + 10 * Math.log10(acc / kl.length) : -200;
    const bands = new Float64Array(BAND_CENTRES.length);
    let frames = 0;
    for (let st = a; st + N <= b; st += N / 2, frames++) {
      const p = frame(l, r, st);
      for (let i = 1; i < p.length; i++) {
        const k = Math.round(Math.log2((i * SR) / N / 63));
        if (k >= 0 && k < bands.length) bands[k] += p[i];
      }
    }
    winBands = Array.from(bands, (e) => (e > 0 ? 10 * Math.log10(e / Math.max(1, frames)) : -200));
  }
  // long-term spectrum
  const acc = new Float64Array(N / 2);
  for (let s = 0; s < l.length; s += N / 2) { const p = frame(l, r, s); for (let i = 0; i < p.length; i++) acc[i] += p[i]; }
  let tot = 0, wsum = 0, lo = 0, mid = 0, hi = 0;
  for (let i = 1; i < acc.length; i++) {
    const f = (i * SR) / N, p = acc[i];
    tot += p; wsum += p * f;
    if (f < 250) lo += p; else if (f < 4000) mid += p; else hi += p;
  }
  return {
    name: job.name, group: job.group, dur: job.dur,
    peak: db(peak), prePeak: db(pre), lufsI: I, lufsM: M, len: last / SR,
    centroid: tot > 0 ? wsum / tot : 0,
    low: tot > 0 ? lo / tot : 0, mid: tot > 0 ? mid / tot : 0, high: tot > 0 ? hi / tot : 0,
    clip, nan, winM, winBands,
  };
}

// ───────────────────────── spectrogram sheets ─────────────────────────
const TW = 250, TH = 84, LH = 30, PAD = 8, COLS = 6;
const FMIN = 30, FMAX = 20000;

function heat(v: number): [number, number, number] {
  // v 0..1: black, deep blue, magenta, orange, pale yellow
  const stops: [number, number, number, number][] = [
    [0, 0, 0, 4], [0.25, 40, 11, 84], [0.5, 140, 30, 110], [0.75, 240, 105, 40], [1, 252, 250, 180],
  ];
  const x = Math.max(0, Math.min(1, v));
  for (let i = 1; i < stops.length; i++) {
    if (x <= stops[i][0]) {
      const a = stops[i - 1], b = stops[i], k = (x - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
    }
  }
  return [252, 250, 180];
}

function tile(g: CanvasRenderingContext2D, x0: number, y0: number, job: Job, ch: Float32Array[], res: Result): void {
  const [l, r] = ch;
  const span = job.span ?? job.dur;
  const img = g.createImageData(TW, TH);
  const rowBin: number[] = [];
  for (let y = 0; y < TH; y++) {
    const f = FMIN * Math.pow(FMAX / FMIN, 1 - y / (TH - 1));
    rowBin.push(Math.min(N / 2 - 1, Math.max(1, Math.round((f * N) / SR))));
  }
  for (let x = 0; x < TW; x++) {
    const s = Math.floor((x / TW) * span * SR);
    if (s >= l.length) continue;
    const p = frame(l, r, s);
    for (let y = 0; y < TH; y++) {
      const b = rowBin[y];
      const v = (10 * Math.log10(p[b] + p[b + 1] + 1e-14) + 100) / 100; // -100..0 dB
      const [cr, cg, cb] = heat(v);
      const o = (y * TW + x) * 4;
      img.data[o] = cr; img.data[o + 1] = cg; img.data[o + 2] = cb; img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, x0, y0 + LH);
  // peak envelope, dBFS -60..0
  g.strokeStyle = 'rgba(160,255,200,0.85)'; g.lineWidth = 1; g.beginPath();
  for (let x = 0; x < TW; x++) {
    const a = Math.floor((x / TW) * span * SR), b = Math.min(l.length, Math.floor(((x + 1) / TW) * span * SR));
    let m = 0;
    for (let i = a; i < b; i++) m = Math.max(m, Math.abs(l[i]), Math.abs(r[i]));
    const yy = y0 + LH + TH * Math.min(1, Math.max(0, -db(m) / 60));
    if (x === 0) g.moveTo(x0 + x, yy); else g.lineTo(x0 + x, yy);
  }
  g.stroke();
  // labels
  g.fillStyle = '#e6efe9'; g.font = 'bold 12px ui-monospace, Menlo, monospace';
  g.fillText(job.name, x0, y0 + 12);
  g.fillStyle = res.peak > -1 ? '#ff8a7a' : '#9fb3a6'; g.font = '11px ui-monospace, Menlo, monospace';
  g.fillText(`pk ${res.peak.toFixed(1)}  M ${res.lufsM.toFixed(1)}  ${res.len.toFixed(2)}s  c${(res.centroid / 1000).toFixed(1)}k`, x0, y0 + 25);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = '9px ui-monospace, Menlo, monospace';
  g.fillText(`${span}s`, x0 + TW - 22, y0 + LH + TH - 3);
}

export function sheet(title: string, count: number): { cv: HTMLCanvasElement; add: (i: number, job: Job, ch: Float32Array[], res: Result) => void } {
  const rows = Math.ceil(count / COLS);
  const cv = document.createElement('canvas');
  cv.width = PAD + COLS * (TW + PAD);
  cv.height = 34 + rows * (TH + LH + PAD) + PAD;
  const g = cv.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#0b0f0c'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#7fc29b'; g.font = 'bold 16px ui-monospace, Menlo, monospace';
  g.fillText(`${title}   (log freq 30 Hz-20 kHz, colour -100..0 dB, green line = peak envelope -60..0 dBFS)`, PAD, 22);
  const add = (i: number, job: Job, ch: Float32Array[], res: Result): void =>
    tile(g, PAD + (i % COLS) * (TW + PAD), 34 + Math.floor(i / COLS) * (TH + LH + PAD), job, ch, res);
  return { cv, add };
}

// ───────────────────────── the job list ─────────────────────────
const sfxJob = (id: SfxId, group: string): Job => ({
  name: id, group, dur: 3, span: 2,
  setup: (e) => { e.setVolumes({ ambience: 0, music: 0 }); e.setEnvironment('forest'); e.play(id); },
});

const musicJob = (m: MusicState): Job => ({
  name: `music:${m}`, group: 'music', dur: 12, span: 12,
  // explore goes through the place (the origin is under the Heartpine); the rest are styles
  setup: (e) => { e.setAmbienceParams({ wind: 0 }); e.setVolumes({ ambience: 0 }); if (m === 'explore') e.music(m); else e.forceMusic(m); },
});

const ambJob = (env: Env): Job => ({
  name: `amb:${env}`, group: 'ambience', dur: 10, span: 10,
  setup: (e) => { e.setEnvironment(env); e.setAmbienceParams({ wind: 0.5 }); },
});

export function jobs(): Job[] {
  const out: Job[] = [];
  for (const [g, ids] of Object.entries(SFX_GROUPS)) for (const id of ids) out.push(sfxJob(id as SfxId, g));
  for (const m of MUSIC_STATES) if (m !== 'none') out.push(musicJob(m));
  for (const env of ENVS) out.push(ambJob(env));
  for (const j of EXTRA_JOBS()) out.push(j);
  return out;
}

const at3 = (x: number, z: number): { x: number; y: number; z: number } => ({ x, y: 0, z });

/** Mix scenarios: whole moments of play, measured at the master. */
const EXTRA_JOBS = (): Job[] => [
  {
    // the starter rifle in a fight: combat music, forest bed, a shot every 0.8 s, hits on a wolf
    name: 'mix:rifle_fight', group: 'mix', dur: 8, span: 8,
    setup: (e, at) => {
      e.setEnvironment('forest'); e.setAmbienceParams({ wind: 0.5, danger: 1 }); e.music('combat');
      const fire = WEAPONS.rifle.sfx.fire as SfxId, cycle = (WEAPONS.rifle.sfx.cycle ?? 'reload_bolt') as SfxId;
      for (let i = 0; i < 6; i++) {
        const t = 1 + i * 0.8;
        at(t, () => { e.play(fire, { pitch: 1 }); e.play(cycle, { volume: 0.65, delay: 0.24 }); });
        at(t + 0.05, () => { e.play('bullet_hit_flesh', { pos: at3(3, -14), volume: 0.7 }); e.play('hit_confirm'); });
      }
      at(2.4, () => e.play('wolf_growl', { pos: at3(4, -10) }));
    },
  },
  {
    // walking the Stillwater with the explore score and the forest bed
    name: 'mix:explore_walk', group: 'mix', dur: 8, span: 8,
    setup: (e, at) => {
      e.setEnvironment('forest'); e.setAmbienceParams({ wind: 0.5 }); e.music('explore');
      for (let i = 0; i < 14; i++) at(0.5 + i * 0.5, () => e.play('footstep_ground', { volume: 0.5 }));
    },
  },
  {
    // a wolf's attack sound at 15 m under combat music and rifle fire
    name: 'mix:wolf_attack_15m', group: 'mix', dur: 6, span: 6,
    setup: (e, at) => {
      e.setEnvironment('forest'); e.music('combat');
      const fire = WEAPONS.rifle.sfx.fire as SfxId;
      at(1, () => e.play(fire));
      at(1.8, () => e.play(fire));
      at(2.2, () => e.play('wolf_growl', { pos: at3(-9, -12), volume: 0.85 }));
      at(2.6, () => e.play(fire));
    },
  },
  ...CUE_JOBS(),
  ...SPACE_JOBS(),
  ...CALM_JOBS(),
  {
    // a fight that ends: combat for 5 s, then the calm theme asked for; the cadence should ring out
    name: 'music:combat_end', group: 'music', dur: 14, span: 14,
    setup: (e, at) => { e.setVolumes({ ambience: 0 }); e.forceMusic('combat'); at(5, () => e.forceMusic('stillwater')); },
  },
];

// ───────────────────────── page driver ─────────────────────────
declare global {
  interface Window { __measure?: { done: boolean; results: Result[]; sheets: Record<string, string>; error?: string; progress: string } }
}

async function main(): Promise<void> {
  const q = new URLSearchParams(location.search);
  const only = q.get('only');
  const state = { done: false, results: [] as Result[], sheets: {} as Record<string, string>, progress: '' };
  window.__measure = state;
  const list = jobs().filter((j) => !only || j.name.includes(only) || j.group === only);
  const counts = new Map<string, number>();
  for (const j of list) counts.set(j.group, (counts.get(j.group) ?? 0) + 1);
  const sheets = new Map<string, ReturnType<typeof sheet>>();
  const seen = new Map<string, number>();
  for (const [g, n] of counts) sheets.set(g, sheet(g, n));
  for (const job of list) {
    state.progress = job.name;
    const t0 = performance.now();
    const ch = await render(job);
    console.log(`[measure] ${state.results.length + 1}/${list.length} ${job.name} ${Math.round(performance.now() - t0)} ms`);
    const res = analyse(job, ch);
    state.results.push(res);
    const i = seen.get(job.group) ?? 0;
    seen.set(job.group, i + 1);
    sheets.get(job.group)?.add(i, job, ch, res);
    await new Promise((r) => setTimeout(r, 0)); // let the driver's polls through
  }
  const app = document.getElementById('app') as HTMLElement;
  for (const [g, s] of sheets) {
    state.sheets[g] = s.cv.toDataURL('image/png');
    app.appendChild(s.cv);
  }
  state.done = true;
}

declare global { interface Window { __measureRun?: () => Promise<string> } }
if (typeof document !== 'undefined') {
  // the driver awaits this; it resolves to an error message, or '' when done
  window.__measureRun = () => main().then(() => '', (err: unknown) => String(err));
  if (new URLSearchParams(location.search).has('run')) setTimeout(() => void window.__measureRun?.(), 500);
}

// ───────────────────────── cue audibility ─────────────────────────
// The same fight bed (combat music, the forest, rifle shots every 0.8 s) with and without a wind-up
// cue 15 m off at 2.0 s, and the cue alone. winM over the cue: compare "+cue" and "alone" to "bed".
const CUE_KINDS = ['melee', 'charge', 'ranged', 'slam'] as const;
function fightBed(e: AudioEngine, at: (t: number, fn: () => void) => void, music: boolean): void {
  e.setEnvironment('forest'); e.setAmbienceParams({ wind: 0.5, danger: 1 });
  if (music) e.forceMusic('combat'); else e.setVolumes({ music: 0, ambience: 0 });
  const fire = WEAPONS.rifle.sfx.fire as SfxId;
  for (let i = 0; i < 5; i++) at(0.6 + i * 0.8, () => { if (music) e.play(fire); });
}
function CUE_JOBS(): Job[] {
  const out: Job[] = [{ name: 'cue:bed', group: 'cues', dur: 4.5, span: 4.5, win: [2, 2.9], setup: (e, at) => fightBed(e, at, true) }];
  for (const k of CUE_KINDS) {
    const id = `windup_${k}` as SfxId;
    const cue = (e: AudioEngine) => e.play(id, { pos: at3(9, -12), len: 0.8 });
    out.push({ name: `cue:${k}+bed`, group: 'cues', dur: 4.5, span: 4.5, win: [2, 2.9], setup: (e, at) => { fightBed(e, at, true); at(2, () => cue(e)); } });
    out.push({ name: `cue:${k} alone`, group: 'cues', dur: 4.5, span: 4.5, win: [2, 2.9], setup: (e, at) => { fightBed(e, at, false); at(2, () => cue(e)); } });
  }
  return out;
}

// the starter rifle in every space, and heard from far off
function SPACE_JOBS(): Job[] {
  const out: Job[] = [];
  for (const env of ENVS) out.push({ name: `rifle@${env}`, group: 'spaces', dur: 3.5, span: 3.5, setup: (e) => { e.setVolumes({ ambience: 0, music: 0 }); e.setEnvironment(env); e.play(WEAPONS.rifle.sfx.fire as SfxId); } });
  for (const d of [20, 60, 110]) out.push({ name: `enemy rifle ${d}m`, group: 'spaces', dur: 3.5, span: 3.5, setup: (e) => { e.setVolumes({ ambience: 0, music: 0 }); e.setEnvironment('forest'); e.play('lever_fire', { pos: at3(d * 0.6, -d * 0.8) }); } });
  return out;
}

// the calm themes by place
function CALM_JOBS(): Job[] {
  return CALMS.map((k) => ({ name: `music:${k}`, group: 'music', dur: 12, span: 12, setup: (e: AudioEngine) => { e.setVolumes({ ambience: 0 }); e.forceMusic(k); } }));
}
