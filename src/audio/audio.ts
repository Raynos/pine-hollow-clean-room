// Pine Hollow audio engine: procedural Web Audio and recorded dialogue.
//
//   voices ─┬─ [lowpass(distance) → equalpower panner] ─→ sfxBus ─────────────┐
//           ├─ reverb send (env IR, crossfaded) ─────────→ reverb return ──────┤
//           └─ echo send (env-tuned twin delays) ───────→ echo return ────────┤
//   loops ──── same chain ─→ sfxBus / ambBus                                    ├→ compressor → limiter → master → out
//   ambience beds + layers ─→ ambBus → duck ────────────────────────────────────┤
//   generative score ───────→ musicBus → duck ──────────────────────────────────┘
//
// Everything is a no-op until unlock() is called from a user gesture, and permanently a no-op
// where Web Audio is unavailable (SSR / headless tests).
import { TRIMS } from './mix-trims';
import { speech } from './speech';
import { Ambience } from './ambience';
import { Throughfall, type ThroughfallFrame } from './throughfall';
import { CombatAudio } from './combat';
import { bus } from '../game/events';
import type { Enemy } from '../game/ai/types';
import { Bank, clamp, type Ctx, type IRSpec, type SfxDef } from './dsp';
import { LOOPS, type LoopHooks } from './loops';
import { Music, type StyleKey } from './music';
import { calmFor, type Calm } from './place';
import type { Realm, ZoneId } from '../game/types';
import { COMBAT_SFX } from './sfx-combat';
import { CREATURE_SFX } from './sfx-creatures';
import { FEEDBACK_SFX } from './sfx-feedback';
import { GUN_SFX } from './sfx-guns';
import { RIDING_SFX } from './sfx-riding';
import { BODY_SFX, DOOR_SFX } from './sfx-doors';
import { WORLD_SFX } from './sfx-world';
import type { AmbienceParams, Audio3D, Env, LoopId, MusicState, PlayOpts, SfxId, Vec3, Volumes } from './types';

export * from './types';

export const SFX = { ...COMBAT_SFX, ...GUN_SFX, ...FEEDBACK_SFX, ...WORLD_SFX, ...CREATURE_SFX, ...RIDING_SFX, ...DOOR_SFX, ...BODY_SFX } as Record<SfxId, SfxDef>;

const MAX_VOICES = 24;
const REF_DIST = 4;
const MAX_DIST = 120;
const STORAGE_KEY = 'ph.audio';
const ENV_XFADE = 1.5;

interface EnvSpec { ir: IRSpec; wet: number; tail: number; absorb: number; echo: { d1: number; d2: number; fb: number; lp: number; level: number } }

const ENV_SPECS: Record<Env, EnvSpec> = {
  forest:   { wet: 0.28, tail: 1.0,  absorb: 1.0, ir: { dur: 2.4, decay: 1.9, pre: 0.012, damp: 1.6, bright: 0.5, early: 10, spread: 0.12, density: 0.22 }, echo: { d1: 0.29, d2: 0.71, fb: 0.32, lp: 1800, level: 0.38 } },
  cave:     { wet: 0.62, tail: 1.7,  absorb: 0.8, ir: { dur: 4.6, decay: 4.0, pre: 0.02, damp: 0.5, bright: 0.7, early: 14, spread: 0.07, density: 1 }, echo: { d1: 0.11, d2: 0.23, fb: 0.42, lp: 1400, level: 0.22 } },
  hall:     { wet: 0.5,  tail: 1.4,  absorb: 0.7, ir: { dur: 3.9, decay: 3.2, pre: 0.03, damp: 0.7, bright: 0.6, early: 8, spread: 0.1, density: 1 }, echo: { d1: 0.19, d2: 0.37, fb: 0.38, lp: 1600, level: 0.28 } },
  canopy:   { wet: 0.24, tail: 1.2,  absorb: 0.6, ir: { dur: 2.1, decay: 1.5, pre: 0.008, damp: 1.0, bright: 0.8, early: 6, spread: 0.18, density: 0.14 }, echo: { d1: 0.47, d2: 0.93, fb: 0.28, lp: 2600, level: 0.34 } },
  interior: { wet: 0.32, tail: 0.45, absorb: 2.0, ir: { dur: 1.0, decay: 0.6, pre: 0.003, damp: 2.5, bright: 0.5, early: 12, spread: 0.02, density: 1 }, echo: { d1: 0.045, d2: 0.07, fb: 0.12, lp: 1200, level: 0.06 } },
};
const MUSIC_IR: IRSpec = { dur: 4.5, decay: 3.6, pre: 0.025, damp: 0.9, bright: 0.55, early: 6, spread: 0.06, density: 1 };

/** Loops that belong to the sfx category; everything else is ambience. */
const SFX_LOOPS: ReadonlySet<LoopId> = new Set<LoopId>(['lift_run', 'cart_run', 'zipline_run', 'saw_blade', 'boss_aura']);
const LOOP_LEVEL: Partial<Record<LoopId, number>> = { waterfall: 1.2, rain: 1, boss_aura: 1.2, campfire: 0.9 };

interface Voice {
  id: SfxId; in: GainNode; nodes: AudioNode[]; srcs: AudioScheduledSourceNode[];
  start: number; end: number; level: number; pri: number;
}

interface LoopRun {
  key: string; id: LoopId; out: GainNode; vol: GainNode; lp: BiquadFilterNode | null; pan: PannerNode | null;
  send: GainNode; c: Ctx; hooks: LoopHooks; pos: Vec3 | null; dying: number; lastCut: number; volume: number;
}

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

/** No sample leaves the master above this (about -1.4 dBFS). */
const MASTER_CEILING = 0.85;

/** Soft clipper: straight up to 70% of the ceiling, then a tanh knee that never passes it. */
function ceilingCurve(ceil: number): Float32Array<ArrayBuffer> {
  const n = 4096, c = new Float32Array(n), knee = ceil * 0.7;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    const y = a <= knee ? a : knee + (ceil - knee) * Math.tanh((a - knee) / (ceil - knee));
    c[i] = Math.sign(x) * y;
  }
  return c;
}

const dbGain = (db: number): number => Math.pow(10, db / 20);

const DEFAULT_VOLUMES: Volumes = { master: 1, sfx: 1, music: 0.7, ambience: 0.8, speech: 1 };

function loadVolumes(): Volumes {
  const v: Volumes = { ...DEFAULT_VOLUMES };
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const o = JSON.parse(raw) as Partial<Volumes>;
      for (const k of ['master', 'sfx', 'music', 'ambience', 'speech'] as const) {
        const x = o[k];
        if (typeof x === 'number' && isFinite(x)) v[k] = clamp(x, 0, 1);
      }
    }
  } catch { /* ignore */ }
  return v;
}

function setPos(p: PannerNode, v: Vec3): void {
  if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; }
  else p.setPosition(v.x, v.y, v.z);
}

export class AudioEngine implements Audio3D {
  private ac: BaseAudioContext | null = null;
  private isOffline = false;
  /** measuring taps (pre: the summed mix before the master compressor and limiter) */
  taps: Record<'pre' | 'sfx' | 'ambience' | 'music' | 'reverb' | 'echo' | 'menu', AudioNode> | null = null;
  private paused = false;
  private worldBus!: GainNode;
  private menuBus!: GainNode;
  private menuUntil = 0;
  private pauseTimer?: ReturnType<typeof setTimeout>;
  private hidden(): boolean {
    return !this.isOffline && typeof document !== 'undefined' && document.hidden;
  }
  private supported: boolean;
  private bank!: Bank;
  private foley?: Throughfall;
  private vols: Volumes = loadVolumes();
  private env: Env = 'forest';
  private wetness = 1;
  private ambParams: AmbienceParams = {};
  private musicState: MusicState = 'none';
  private listener: Vec3 = { x: 0, y: 0, z: 0 };

  // graph
  private master!: GainNode;
  private sfxBus!: GainNode;
  private ambBus!: GainNode;
  private musicBus!: GainNode;
  private speechBus!: GainNode;
  private duckA!: GainNode;
  private duckM!: GainNode;
  /** music and ambience dips under wind-up cues (separate from the transient duck) */
  private cueM!: GainNode;
  private cueA!: GainNode;
  private sfxRev!: GainNode;
  private ambRev!: GainNode;
  private revIn!: GainNode;
  private revOut!: GainNode;
  private convs: { conv: ConvolverNode; g: GainNode }[] = [];
  private activeConv = 0;
  private echoIn!: GainNode;
  private echoOut!: GainNode;
  private d1!: DelayNode; private d2!: DelayNode;
  private fb1!: GainNode; private fb2!: GainNode;
  private elp1!: BiquadFilterNode; private elp2!: BiquadFilterNode;

  private ambience: Ambience | null = null;
  private musicEng: Music | null = null;

  private voices: Voice[] = [];
  private attackWindow = -1;
  private attacksInWindow = 0;
  private last: Partial<Record<SfxId, number>> = {};
  private loops = new Map<string, LoopRun>();
  private loopList: LoopRun[] = [];
  private pendingLoops = new Map<string, { id: LoopId; opts?: PlayOpts }>();
  private needsResume = false;

  constructor() {
    this.supported = typeof window !== 'undefined' &&
      typeof (window.AudioContext ?? (window as WebkitWindow).webkitAudioContext) === 'function';
    // the score follows the place
    this.offs.push(bus.on('zoneEntered', ({ zone }) => { this.zone = zone; }));
    this.offs.push(bus.on('realmChanged', ({ realm }) => { this.realm = realm; }));
  }

  private offs: (() => void)[] = [];
  /** Let go of the game bus (an offline engine is otherwise kept alive by its handlers). */
  dispose(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.combat?.dispose();
  }

  /** True once a running AudioContext exists. */
  get ready(): boolean { return !!this.ac && (this.isOffline || this.ac.state === 'running'); }
  get volumes(): Readonly<Volumes> { return this.vols; }

  // ───────────────────────── lifecycle ─────────────────────────

  unlock(): void {
    if (!this.supported) return;
    try {
      if (!this.ac) this.init();
      const ac = this.ac as AudioContext | null;
      if (!ac || this.hidden() || this.paused) return;
      if (ac.state !== 'running') void ac.resume().catch(() => undefined);
      // iOS: a silent buffer started inside the gesture fully unlocks output
      const b = ac.createBufferSource();
      b.buffer = ac.createBuffer(1, 1, ac.sampleRate);
      b.connect(ac.destination);
      b.start(0);
    } catch {
      this.supported = false;
      this.ac = null;
    }
  }

  /**
   * An engine that renders into an OfflineAudioContext (the measuring page, scripts/audio-measure.mjs).
   * Volumes start at the shipped defaults, not the player's saved ones. Call update() from
   * ac.suspend() callbacks to drive music, ambience and loops.
   */
  static offline(ac: OfflineAudioContext, out?: AudioNode): AudioEngine {
    const e = new AudioEngine();
    e.vols = { ...DEFAULT_VOLUMES };
    e.isOffline = true;
    e.ac = ac;
    e.build(ac, out ?? ac.destination);
    return e;
  }

  private init(): void {
    const Ctor = window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    if (!Ctor) { this.supported = false; return; }
    const ac = new Ctor({ latencyHint: 'interactive' });
    this.ac = ac;
    this.build(ac, ac.destination);
    this.lifecycle(ac);
  }

  private build(ac: BaseAudioContext, dest: AudioNode): void {
    this.bank = new Bank(ac);
    const now = ac.currentTime;
    const G = (v: number, to?: AudioNode): GainNode => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };

    // master chain: a gentle glue compressor (slow enough to let gun transients through), a peak
    // limiter, then a soft clipper whose ceiling is under -1 dBFS, then the master volume
    this.master = G(this.vols.master, dest);
    const clip = ac.createWaveShaper();
    clip.curve = ceilingCurve(MASTER_CEILING);
    clip.oversample = '4x';
    clip.connect(this.master);
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -3; lim.knee.value = 1; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.06;
    lim.connect(clip);
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 8; comp.ratio.value = 2; comp.attack.value = 0.015; comp.release.value = 0.2;
    comp.connect(lim);
    const pre = G(0.8, comp);

    this.worldBus = G(this.paused ? 0 : 1, pre);
    this.menuBus = G(this.vols.sfx, pre);
    this.sfxBus = G(this.vols.sfx, this.worldBus);
    const bed = G(1, this.worldBus);
    this.speechBus = G(this.vols.speech, this.worldBus);
    if (!this.isOffline) {
      speech.connect(this.speechBus, bed);
      speech.setMuted(!this.vols.speech || !this.vols.master);
    }
    this.duckA = G(1, bed);
    this.cueA = G(1, this.duckA);
    // every bed is trimmed by what the forest bed needs (scripts/audio-mix.mjs)
    this.ambBus = G(this.vols.ambience, G(dbGain(TRIMS['amb:forest'] ?? 0), this.cueA));
    this.duckM = G(1, bed);
    this.cueM = G(1, this.duckM);
    this.musicBus = G(this.vols.music, this.cueM);

    // environment reverb: two convolvers, crossfaded on env change
    this.revOut = G(ENV_SPECS[this.env].wet * this.wetness, this.worldBus);
    this.revIn = G(1);
    this.sfxRev = G(this.vols.sfx, this.revIn);
    this.ambRev = G(this.vols.ambience, this.revIn);
    for (let i = 0; i < 2; i++) {
      const g = G(i === 0 ? 1 : 0, this.revOut);
      const conv = ac.createConvolver();
      conv.buffer = this.bank.ir(this.env, ENV_SPECS[this.env].ir);
      this.revIn.connect(conv); conv.connect(g);
      this.convs.push({ conv, g });
    }

    // echo: twin filtered feedback delays (slap off tree line / walls), panned apart
    this.echoIn = G(this.vols.sfx);
    this.echoOut = G(ENV_SPECS[this.env].echo.level, this.worldBus);
    this.echoOut.connect(this.revIn);
    const e = ENV_SPECS[this.env].echo;
    this.d1 = ac.createDelay(2); this.d2 = ac.createDelay(2);
    this.d1.delayTime.value = e.d1; this.d2.delayTime.value = e.d2;
    this.elp1 = ac.createBiquadFilter(); this.elp1.frequency.value = e.lp;
    this.elp2 = ac.createBiquadFilter(); this.elp2.frequency.value = e.lp * 0.8;
    this.fb1 = G(e.fb); this.fb2 = G(e.fb * 0.6);
    const ehp = ac.createBiquadFilter(); ehp.type = 'highpass'; ehp.frequency.value = 180;
    this.echoIn.connect(ehp);
    ehp.connect(this.d1); this.d1.connect(this.elp1); this.elp1.connect(this.fb1); this.fb1.connect(this.d1);
    ehp.connect(this.d2); this.d2.connect(this.elp2); this.elp2.connect(this.fb2); this.fb2.connect(this.d2);
    if (typeof ac.createStereoPanner === 'function') {
      const pl = ac.createStereoPanner(); pl.pan.value = -0.6; this.elp1.connect(pl); pl.connect(this.echoOut);
      const pr = ac.createStereoPanner(); pr.pan.value = 0.6; this.elp2.connect(pr); pr.connect(G(0.7, this.echoOut));
    } else {
      this.elp1.connect(this.echoOut); this.elp2.connect(G(0.7, this.echoOut));
    }

    this.ambience = new Ambience(ac, this.bank, this.ambBus, this.ambRev);
    this.foley = new Throughfall(this.bank, this.ambBus, this.sfxBus);
    this.musicEng = new Music(ac, this.bank, this.musicBus, this.bank.ir('music', MUSIC_IR));
    this.taps = { pre, sfx: this.sfxBus, ambience: this.duckA, music: this.duckM, reverb: this.revOut, echo: this.echoOut, menu: this.menuBus };

    // apply state requested before unlock
    this.ambience.setEnv(this.env, now);
    this.ambience.setParams(this.ambParams, now);
    this.musicEng.set(this.pickMusic(now), now);
    for (const [key, l] of this.pendingLoops) this.loop(l.id, key, l.opts);
    this.pendingLoops.clear();
  }

  private lifecycle(ac: AudioContext): void {
    document.addEventListener('visibilitychange', this.onVisibility);
    ac.onstatechange = () => {
      if ((ac.state as string) === 'interrupted' && !this.paused && !this.hidden())
        this.needsResume = true;
    };
    const gesture = () => {
      if (!this.paused && !this.hidden() && (this.needsResume || ac.state !== 'running'))
        void ac.resume().then(() => { this.needsResume = false; }).catch(() => undefined);
    };
    const events = ['pointerdown', 'touchend', 'keydown', 'mousedown'];
    for (const ev of events) window.addEventListener(ev, gesture, { capture: true, passive: true });
    this.offs.push(() => {
      document.removeEventListener('visibilitychange', this.onVisibility);
      for (const ev of events) window.removeEventListener(ev, gesture, true);
      ac.onstatechange = null; clearTimeout(this.pauseTimer);
    });
  }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (this.worldBus) this.worldBus.gain.value = paused ? 0 : 1;
    this.onVisibility();
  }

  private onVisibility = (): void => {
    const ac = this.ac as AudioContext | null;
    if (!ac || this.isOffline || ac.state === 'closed') return;
    clearTimeout(this.pauseTimer);
    const remaining = this.menuUntil - performance.now();
    if (this.hidden() || (this.paused && remaining <= 0)) {
      void ac.suspend().catch(() => undefined);
    } else {
      void ac.resume().catch(() => { this.needsResume = true; });
      if (this.paused) this.pauseTimer = setTimeout(this.onVisibility, Math.ceil(remaining));
    }
  };

  // ───────────────────────── listener / env ─────────────────────────

  /** How fast the listener (the hunter) is moving over the ground, m/s, smoothed over ~0.2 s. */
  listenerSpeed = 0;
  private lastHear = { x: 0, z: 0, t: -1 };
  setListener(pos: Vec3, forward: Vec3, up: Vec3): void {
    const now = typeof performance !== 'undefined' ? performance.now() / 1000 : 0, lh = this.lastHear;
    if (lh.t >= 0 && now > lh.t) {
      const v = Math.hypot(pos.x - lh.x, pos.z - lh.z) / (now - lh.t);
      if (v < 60) this.listenerSpeed += (v - this.listenerSpeed) * Math.min(1, (now - lh.t) / 0.2);
    }
    lh.x = pos.x; lh.z = pos.z; lh.t = now;
    this.listener.x = pos.x; this.listener.y = pos.y; this.listener.z = pos.z;
    const ac = this.ac;
    if (!ac) return;
    const l = ac.listener;
    if (l.positionX) {
      l.positionX.value = pos.x; l.positionY.value = pos.y; l.positionZ.value = pos.z;
      l.forwardX.value = forward.x; l.forwardY.value = forward.y; l.forwardZ.value = forward.z;
      l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
    } else {
      l.setPosition(pos.x, pos.y, pos.z);
      l.setOrientation(forward.x, forward.y, forward.z, up.x, up.y, up.z);
    }
  }

  setEnvironment(env: Env, wetness = 1): void {
    const changed = env !== this.env;
    this.env = env;
    this.wetness = clamp(wetness, 0, 2);
    const ac = this.ac;
    if (!ac) return;
    const now = ac.currentTime;
    const spec = ENV_SPECS[env];
    this.revOut.gain.setTargetAtTime(spec.wet * this.wetness, now, ENV_XFADE / 4);
    if (!changed) return;
    // crossfade into a fresh convolver on the idle slot (ConvolverNode buffers are set once)
    const nextIdx = 1 - this.activeConv;
    const old = this.convs[nextIdx];
    old.conv.disconnect();
    const conv = ac.createConvolver();
    conv.buffer = this.bank.ir(env, spec.ir);
    this.revIn.connect(conv); conv.connect(old.g);
    this.convs[nextIdx] = { conv, g: old.g };
    old.g.gain.cancelScheduledValues(now);
    old.g.gain.setTargetAtTime(1, now, ENV_XFADE / 4);
    const cur = this.convs[this.activeConv].g.gain;
    cur.cancelScheduledValues(now);
    cur.setTargetAtTime(0, now, ENV_XFADE / 4);
    this.activeConv = nextIdx;
    // echo retune (gently, to avoid pitch warble on ringing tails)
    const e = spec.echo;
    this.d1.delayTime.setTargetAtTime(e.d1, now, 0.4);
    this.d2.delayTime.setTargetAtTime(e.d2, now, 0.4);
    this.fb1.gain.setTargetAtTime(e.fb, now, 0.3);
    this.fb2.gain.setTargetAtTime(e.fb * 0.6, now, 0.3);
    this.elp1.frequency.setTargetAtTime(e.lp, now, 0.3);
    this.elp2.frequency.setTargetAtTime(e.lp * 0.8, now, 0.3);
    this.echoOut.gain.setTargetAtTime(e.level, now, 0.5);
    this.ambience?.setEnv(env, now);
  }

  setAmbienceParams(p: AmbienceParams): void {
    Object.assign(this.ambParams, p);
    const ac = this.ac;
    if (ac && this.ambience) this.ambience.setParams(p, ac.currentTime);
  }

  // ───────────────────────── one-shots ─────────────────────────

  private dist(p: Vec3): number {
    const dx = p.x - this.listener.x, dy = p.y - this.listener.y, dz = p.z - this.listener.z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }

  private cutoff(d: number): number {
    return clamp(20000 * Math.exp((-d * ENV_SPECS[this.env].absorb) / 45), 600, 20000);
  }

  play(id: SfxId, opts?: PlayOpts): void {
    const ac = this.ac;
    if (!ac || ac.state === 'closed' || this.hidden()) return;
    const feedback = id.startsWith('ui_') || id.startsWith('quest_') || id === 'coin' || id === 'level_up';
    if (this.paused && !feedback) return;
    const def = SFX[id];
    if (!def) return;
    try {
      const now = ac.currentTime;
      const pos = opts?.pos;
      const d = pos ? this.dist(pos) : 0;
      if (pos && d > MAX_DIST * 1.05) return;
      // loud things far off are heard late: sound covers 343 m a second
      const t = now + Math.max(0, opts?.delay ?? 0) + 0.004 + (pos && def.far ? d / 343 : 0);
      const cd = def.cd ?? 0.04;
      const last = this.last[id];
      if (cd > 0 && last !== undefined && Math.abs(t - last) < cd) return;

      const level = Math.max(0, (opts?.volume ?? 1) * (def.v ?? 1) * dbGain(TRIMS[id] ?? 0));
      const ref = def.ref ?? REF_DIST;
      const audible = level * (pos ? ref / Math.max(ref, d) : 1);
      if (audible < 0.002) return;
      const pri = def.cue ? 6 : def.pri ?? 1;
      // Several species can strike on the same frame. Preserve their distinct
      // wind-up cues while bounding the number of overlapping attack voices.
      const crowdAttack = !!pos && id.endsWith('_attack');
      if (crowdAttack) {
        if (now - this.attackWindow >= 0.04) { this.attackWindow = now; this.attacksInWindow = 0; }
        if (this.attacksInWindow >= 4) return;
      }

      if (this.voices.length >= MAX_VOICES) {
        // steal the quietest / most-finished voice
        let worst = -1, worstScore = Infinity;
        for (let i = 0; i < this.voices.length; i++) {
          const v = this.voices[i];
          const remain = clamp((v.end - now) / Math.max(0.05, v.end - v.start), 0.05, 1);
          const s = v.level * v.pri * remain;
          if (s < worstScore) { worstScore = s; worst = i; }
        }
        if (worst < 0 || worstScore > audible * pri * 1.5) return;
        this.kill(this.voices[worst], now);
        this.voices.splice(worst, 1);
      }
      if (crowdAttack) this.attacksInWindow++;
      this.last[id] = t;

      const vin = ac.createGain();
      vin.gain.value = level;
      const nodes: AudioNode[] = [vin];
      if (pos) {
        const lp = ac.createBiquadFilter();
        lp.frequency.value = this.cutoff(d);
        const pn = this.makePanner(pos, ref);
        vin.connect(lp); lp.connect(pn); pn.connect(this.sfxBus);
        nodes.push(lp, pn);
      } else {
        vin.connect(feedback ? this.menuBus : this.sfxBus);
      }
      // the wet part falls off at half the rate of the dry (3 dB, not 6, per doubling), so far
      // sounds are wetter but still quieter: a shot 100 m off is mostly echo, and well under yours
      const wet = pos ? Math.sqrt(ref / Math.max(ref, d)) : 1;
      const rev = (def.rev ?? 0.25) * wet;
      if (rev > 0) {
        const s = ac.createGain();
        s.gain.value = rev;
        vin.connect(s); s.connect(this.sfxRev); nodes.push(s);
      }
      if (def.echo) {
        const s = ac.createGain();
        s.gain.value = def.echo * (pos ? Math.min(1, 0.4 + d / 60) * wet : 1);
        vin.connect(s); s.connect(this.echoIn); nodes.push(s);
      }

      const jit = def.jit ?? 0.04;
      const c: Ctx = {
        ac, bank: this.bank, out: vin, t,
        p: (opts?.pitch ?? 1) * (1 + (Math.random() * 2 - 1) * jit),
        env: this.env, tail: ENV_SPECS[this.env].tail, srcs: [],
        dist: d, len: opts?.len ?? 0,
      };
      let dur = 1;
      try { dur = def.f(c); } catch { /* a broken voice must never break the game */ }
      if (feedback && !this.isOffline) {
        this.menuUntil = Math.max(this.menuUntil, performance.now() + 1000 * (t - now + dur + 0.03));
        if (this.paused) this.onVisibility();
      }
      this.voices.push({ id, in: vin, nodes, srcs: c.srcs, start: t, end: t + dur + 0.15, level: audible, pri });
      if (def.duck) this.duck(def.duck * Math.min(1, audible), t);
      if (def.cue) this.cueDuck(t, Math.max(0.3, opts?.len ?? dur * 0.6), Math.min(1, audible * 2));
    } catch { /* never throw into gameplay */ }
  }

  private makePanner(pos: Vec3, ref = REF_DIST): PannerNode {
    const ac = this.ac as AudioContext;
    const pn = ac.createPanner();
    pn.panningModel = 'equalpower';
    pn.distanceModel = 'inverse';
    pn.refDistance = ref;
    pn.maxDistance = MAX_DIST;
    pn.rolloffFactor = 1;
    setPos(pn, pos);
    return pn;
  }

  private kill(v: Voice, now: number): void {
    try {
      v.in.gain.cancelScheduledValues(now);
      v.in.gain.setValueAtTime(v.in.gain.value, now);
      v.in.gain.linearRampToValueAtTime(0, now + 0.02);
      for (let i = 0; i < v.srcs.length; i++) { try { v.srcs[i].stop(now + 0.03); } catch { /* not started / stopped */ } }
      const nodes = v.nodes;
      setTimeout(() => { for (let i = 0; i < nodes.length; i++) nodes[i].disconnect(); }, 80);
    } catch { /* ignore */ }
  }

  private duck(amount: number, t: number): void {
    const a = clamp(amount, 0, 1);
    const ga = this.duckA.gain, gm = this.duckM.gain;
    ga.cancelScheduledValues(t); gm.cancelScheduledValues(t);
    ga.setTargetAtTime(1 - a * 0.55, t, 0.012);
    gm.setTargetAtTime(1 - a * 0.3, t, 0.015);
    ga.setTargetAtTime(1, t + 0.12, 0.45);
    gm.setTargetAtTime(1, t + 0.15, 0.6);
  }

  /** Hold music and ambience down while a wind-up cue sounds, so the warning is never masked. */
  private cueDuck(t: number, len: number, amount: number): void {
    const a = clamp(amount, 0, 1);
    const gm = this.cueM.gain, ga = this.cueA.gain;
    gm.cancelScheduledValues(t); ga.cancelScheduledValues(t);
    gm.setTargetAtTime(1 - a * 0.6, t, 0.03);
    ga.setTargetAtTime(1 - a * 0.4, t, 0.03);
    gm.setTargetAtTime(1, t + len + 0.1, 0.35);
    ga.setTargetAtTime(1, t + len + 0.1, 0.35);
  }

  // ───────────────────────── loops ─────────────────────────

  loop(id: LoopId, key: string, opts?: PlayOpts): void {
    const ac = this.ac;
    if (!ac) { this.pendingLoops.set(key, { id, opts }); return; }
    try {
      const ex = this.loops.get(key);
      if (ex && ex.id === id && ex.dying === Infinity) { if (opts) this.updateLoop(key, opts); return; }
      if (ex) this.stopLoop(key, 0.1);
      const now = ac.currentTime;
      const volume = opts?.volume ?? 1;
      const out = ac.createGain();
      out.gain.value = 0.0001;
      out.gain.setTargetAtTime(1, now, 0.15);
      const vol = ac.createGain();
      vol.gain.value = volume * (LOOP_LEVEL[id] ?? 1);
      out.connect(vol);
      const bus = SFX_LOOPS.has(id) ? this.sfxBus : this.ambBus;
      let lp: BiquadFilterNode | null = null, pan: PannerNode | null = null;
      const pos = opts?.pos ? { x: opts.pos.x, y: opts.pos.y, z: opts.pos.z } : null;
      if (pos) {
        lp = ac.createBiquadFilter();
        lp.frequency.value = this.cutoff(this.dist(pos));
        pan = this.makePanner(pos);
        vol.connect(lp); lp.connect(pan); pan.connect(bus);
      } else vol.connect(bus);
      const send = ac.createGain();
      send.gain.value = 0.18;
      vol.connect(send); send.connect(SFX_LOOPS.has(id) ? this.sfxRev : this.ambRev);
      const c: Ctx = { ac, bank: this.bank, out, t: now + 0.01, p: opts?.pitch ?? 1, env: this.env, tail: 1, srcs: [] };
      const hooks = LOOPS[id](c);
      if (opts?.pitch !== undefined && hooks.setPitch) hooks.setPitch(opts.pitch, now);
      const run: LoopRun = { key, id, out, vol, lp, pan, send, c, hooks, pos, dying: Infinity, lastCut: 0, volume };
      this.loops.set(key, run);
      this.loopList.push(run);
    } catch { /* ignore */ }
  }

  stopLoop(key: string, fade = 0.5): void {
    this.pendingLoops.delete(key);
    const ac = this.ac;
    const run = this.loops.get(key);
    if (!ac || !run) return;
    const now = ac.currentTime;
    const f = Math.max(0.02, fade);
    run.out.gain.cancelScheduledValues(now);
    run.out.gain.setTargetAtTime(0, now, f / 4);
    run.dying = now + f + 0.1;
    this.loops.delete(key);
  }

  updateLoop(key: string, opts: PlayOpts): void {
    const ac = this.ac;
    if (!ac) {
      const p = this.pendingLoops.get(key);
      if (p) p.opts = { ...p.opts, ...opts };
      return;
    }
    const run = this.loops.get(key);
    if (!run) return;
    const now = ac.currentTime;
    if (opts.volume !== undefined) {
      run.volume = opts.volume;
      run.vol.gain.setTargetAtTime(opts.volume * (LOOP_LEVEL[run.id] ?? 1), now, 0.08);
    }
    if (opts.pitch !== undefined) {
      run.c.p = opts.pitch;
      run.hooks.setPitch?.(opts.pitch, now);
    }
    if (opts.pos && run.pan && run.pos) {
      run.pos.x = opts.pos.x; run.pos.y = opts.pos.y; run.pos.z = opts.pos.z;
      setPos(run.pan, run.pos);
    }
  }

  // ───────────────────────── the fight ─────────────────────────

  private combat: CombatAudio | null = null;
  private threat = 0;

  /**
   * Once a frame from the game: the live enemies and the player's health. Drives creature voices,
   * wind-up cues, the heartbeat and the music's sense of a real fight; the first call also starts
   * listening to the game bus for hits, kills, alerts, attacks and hurts.
   */
  watch(dt: number, enemies: readonly Enemy[], hp: number, maxHp: number): void {
    if (this.paused || this.hidden()) return;
    try {
      this.combat ??= new CombatAudio({ play: (id, o) => this.play(id, o), listenerPos: () => this.listener, setThreat: (t) => { this.threat = t; } }, bus);
      this.combat.update(dt, enemies, hp, maxHp);
    } catch { /* never throw into the frame loop */ }
  }

  // ───────────────────────── music / volume ─────────────────────────

  /**
   * The game asks for a music state; the score decides what plays. 'explore' plays the theme of
   * the place; 'combat' is honoured only for a real fight (see `fighting`), otherwise the calm
   * theme carries on; the Heartwood's 'tension' plays the Heartpine theme.
   */
  music(state: MusicState): void {
    this.musicState = state;
    const ac = this.ac;
    if (ac && this.musicEng) this.musicEng.set(this.pickMusic(ac.currentTime), ac.currentTime);
  }

  private forced: StyleKey | null = null;
  /** Audition a theme directly (the measuring page and the audio lab); null hands back to the game. */
  forceMusic(k: StyleKey | null): void {
    this.forced = k;
    const ac = this.ac;
    if (ac && this.musicEng) this.musicEng.set(this.pickMusic(ac.currentTime), ac.currentTime);
  }

  private zone: ZoneId = 'stillwater';
  private realm: Realm = 'forest';
  private calm: Calm = 'stillwater';
  private calmT = 0;
  /** in a real fight: threat held high for a moment; out of it after a calm spell */
  private fighting = false;
  private hotT = 0;
  private coolT = 0;

  private pickMusic(now: number): StyleKey {
    const req = this.musicState;
    const cur = this.musicEng?.current ?? 'none';
    void now;
    if (this.forced) return this.forced;
    if (req === 'explore') return this.calm;
    if (req === 'tension') return this.realm === 'heartwood' || this.env === 'interior' ? 'heartpine' : 'tension';
    if (req === 'combat') {
      if (!this.combat || this.fighting) return 'combat'; // nothing reports threat: trust the game
      // not (or no longer) a real fight: the calm theme carries on (leaving combat resolves)
      return cur !== 'none' && cur !== 'combat' && cur !== 'boss' && cur !== 'victory' ? cur : this.calm;
    }
    return req;
  }

  /** per frame: the place's theme and the fight gate */
  private musicTick(dt: number, now: number): void {
    this.calmT -= dt;
    if (this.calmT <= 0) {
      this.calmT = 1;
      this.calm = calmFor(this.zone, this.realm, this.listener);
    }
    if (this.combat) {
      const t = this.threat;
      if (!this.fighting) { this.hotT = t >= 2 ? this.hotT + dt : 0; if (this.hotT > 0.4) { this.fighting = true; this.coolT = 0; } }
      else { this.coolT = t < 0.6 ? this.coolT + dt : 0; if (this.coolT > 4) { this.fighting = false; this.hotT = 0; } }
    }
    const want = this.pickMusic(now);
    if (this.musicEng && want !== this.musicEng.current) this.musicEng.set(want, now);
  }

  setVolumes(v: Partial<Volumes>): void {
    for (const k of ['master', 'sfx', 'music', 'ambience', 'speech'] as const) {
      const x = v[k];
      if (typeof x === 'number' && isFinite(x)) this.vols[k] = clamp(x, 0, 1);
    }
    try { if (!this.isOffline && typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, JSON.stringify(this.vols)); } catch { /* ignore */ }
    const ac = this.ac;
    if (!ac) return;
    const now = ac.currentTime;
    this.master.gain.setTargetAtTime(this.vols.master, now, 0.05);
    this.speechBus.gain.setTargetAtTime(this.vols.speech, now, 0.03);
    if (!this.isOffline) speech.setMuted(!this.vols.speech || !this.vols.master);
    this.menuBus.gain.setTargetAtTime(this.vols.sfx, now, 0.05);
    this.sfxBus.gain.setTargetAtTime(this.vols.sfx, now, 0.05);
    this.sfxRev.gain.setTargetAtTime(this.vols.sfx, now, 0.05);
    this.echoIn.gain.setTargetAtTime(this.vols.sfx, now, 0.05);
    this.musicBus.gain.setTargetAtTime(this.vols.music, now, 0.05);
    this.ambBus.gain.setTargetAtTime(this.vols.ambience, now, 0.05);
    this.ambRev.gain.setTargetAtTime(this.vols.ambience, now, 0.05);
  }

  // ───────────────────────── per frame ─────────────────────────

  throughfall(dt: number, frame: ThroughfallFrame): void {
    if (!this.paused && !this.hidden()) this.foley?.update(dt,frame,this.vols);
  }

  update(_dt: number): void {
    const ac = this.ac;
    if (!ac || this.paused || this.hidden() || (!this.isOffline && ac.state !== 'running')) return;
    try {
      const now = ac.currentTime;
      // retire finished voices (in-place compaction, no allocation)
      const vs = this.voices;
      let w = 0;
      for (let i = 0; i < vs.length; i++) {
        const v = vs[i];
        if (now > v.end) { for (let k = 0; k < v.nodes.length; k++) v.nodes[k].disconnect(); }
        else vs[w++] = v;
      }
      vs.length = w;

      // loops: events, distance filtering, cleanup
      const ls = this.loopList;
      w = 0;
      for (let i = 0; i < ls.length; i++) {
        const r = ls[i];
        if (now > r.dying) {
          for (let k = 0; k < r.c.srcs.length; k++) { try { r.c.srcs[k].stop(); } catch { /* ignore */ } }
          r.out.disconnect(); r.vol.disconnect(); r.send.disconnect();
          r.lp?.disconnect(); r.pan?.disconnect();
          continue;
        }
        ls[w++] = r;
        if (r.pos && r.lp) {
          const d = this.dist(r.pos);
          const cut = this.cutoff(d);
          if (Math.abs(cut - r.lastCut) > r.lastCut * 0.04) { r.lp.frequency.setTargetAtTime(cut, now, 0.1); r.lastCut = cut; }
          if (d > MAX_DIST * 1.2) continue; // inaudible: skip event scheduling
        }
        r.hooks.tick?.(now, 0.2);
      }
      ls.length = w;

      this.ambience?.update(now, 0.3);
      this.musicTick(_dt, now);
      this.musicEng?.update(now);
    } catch { /* never throw into the frame loop */ }
  }
}

export const audio = new AudioEngine();
export default audio;
