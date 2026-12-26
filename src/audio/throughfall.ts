// Small, dry one-shots into the existing world buses. Only simulation time
// advances the drip clock. Never queue a shower across a pause or a hitch.
import { clamp, gain, noise, osc, panner, rand, type Bank, type Ctx } from './dsp';
import type { Vec3, Volumes } from './types';
import type { BufferGeometry } from 'three';

export interface ThroughfallFrame {
  listener: Vec3;
  forward: Vec3;
  feet: Vec3;
  geometry: BufferGeometry; // runoff.points.geometry, after the visual update
  time: number;             // shared.uTime in seconds
  dripping: number;
  soil: number;
  exposure: number; // 0 under cover or outside the forest
  step: number;     // contact strength, zero except on the player's ground step
}

const unit = (v: number) => Number.isFinite(v) ? clamp(v, 0, 1) : 0;

export class Throughfall {
  private remaining = 0;
  private foot = 1;

  constructor(private bank: Bank, private ambience: AudioNode, private sfx: AudioNode) {}

  update(dt: number, frame: ThroughfallFrame, levels: Readonly<Volumes>): void {
    const open = unit(frame.exposure);
    if (!(dt > 0 && open && levels.master > 0) || this.bank.ac.state !== 'running') return;

    const wet = unit(frame.soil) * unit(frame.step) * open;
    if (levels.sfx > 0 && wet > 0.005) this.boot(frame, wet);

    const drip = unit(frame.dripping) * open;
    if (!(levels.ambience > 0 && drip > 0.02)) return;
    const window = Math.min(dt, 0.1);
    this.remaining -= window;
    if (this.remaining <= 0) this.drop(frame, drip, window);
  }

  private voice(bus: AudioNode, level: number, pan: number): Ctx {
    const ac = this.bank.ac;
    const out = gain({ ac }, level, panner({ ac }, pan, bus));
    return { ac, bank: this.bank, out, t: ac.currentTime + 0.004, p: rand(0.87, 1.13),
      env: 'forest', tail: 1, srcs: [] };
  }

  private drop(frame: ThroughfallFrame, drip: number, window: number): void {
    const { listener, forward, geometry, time } = frame;
    const { position, drop } = geometry.attributes;
    const n = Math.min(geometry.drawRange.count, position.count, drop.count);
    let level = 0, pan = 0;
    // Mirror world/rainfall.ts: a falling bead and three splash vertices
    // share one landing. Sound just the strongest nearby landing this frame.
    for (let i = 0; i < n; i += 4) {
      const period = 2.7 + 3.5 * drop.getX(i);
      const cycle = (time + drop.getY(i) * 6.5) / period;
      const lap = Math.floor(cycle);
      const age = (cycle - lap - 0.81) * period;
      if (age < 0 || age >= window) continue;
      const seed = drop.getZ(i) + lap * 0.618;
      const strength = unit((drip * 0.95 + 0.14 - (seed - Math.floor(seed))) / 0.14);
      const dx = position.getX(i) - listener.x, dz = position.getZ(i) - listener.z;
      const d = Math.hypot(dx, position.getY(i) - listener.y, dz);
      const weight = strength * unit((7.95 - d) / 5);
      if (weight <= level) continue;
      level = weight;
      pan = (dz * forward.x - dx * forward.z) / Math.max(1, Math.hypot(dx, dz));
    }
    if (!level) return;
    this.remaining = 0.14 + 0.83 * Math.random() ** 2;
    const c = this.voice(this.ambience, level * Math.sqrt(drip) * rand(0.65, 1), pan * 0.85);
    // Needle-litter tick, then a very short rising cavity tone.
    noise(c, { type: 'bandpass', f: 1400 + 2400 * level, q: 1.1, a: 0.001, dur: 0.042, g: 0.17 });
    const f = rand(620, 1380);
    osc(c, { t: 0.003, f, f2: f * 1.55, glide: 0.019, dur: 0.053, g: 0.034 });
  }

  private boot(frame: ThroughfallFrame, wet: number): void {
    const { feet, listener } = frame;
    const d = Math.hypot(feet.x - listener.x, feet.y - listener.y, feet.z - listener.z);
    const near = unit((14 - d) / 9);
    if (!near) return;
    this.foot *= -1;
    const c = this.voice(this.sfx, wet * near, this.foot * 0.13);
    // Keep the original step's heel and weight. Add displaced water and
    // the softer suction of the tread peeling free.
    noise(c, { type: 'bandpass', f: 2100, f2: 720, sweep: 0.035, a: 0.004, dur: 0.09, g: 0.19 });
    noise(c, { t: rand(0.033, 0.056), type: 'bandpass', f: 410, f2: 1250, q: 3,
      sweep: 0.041, a: 0.009, dur: 0.076, g: 0.24 });
  }
}
