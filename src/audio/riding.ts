// Riding, heard: each hoof strike as it lands (from src/game/mounthooves.ts), and the horse's life
// around it (from src/game/mount.ts, read once a frame): the whistle and its answer, the tack as the
// hunter swings up or down or the horse turns hard, a snort and breath at rest, blowing after a run.
import { audio } from './audio';
import { rand } from './dsp';
import type { Gait, HoofGround } from './sfx-riding';
import type { SfxId, Vec3 } from './types';

/** Speeds (m/s) of the gaits; the default is the horse's (src/game/mountlogic.ts HORSE_SPEED). */
export interface GaitSpeeds { walk: number; trot: number; gallop: number }
const HORSE = { walk: 2.2, trot: 5.6, gallop: 10.8 };

export function gaitOf(speed: number, s: GaitSpeeds = HORSE): Gait {
  return speed < (s.walk + s.trot) / 2 ? 'walk' : speed < (s.trot + s.gallop) / 2 ? 'trot' : 'gallop';
}

/** The ground a physics tag stands for (as world.surfaceOf reads it), for a hoof. */
export function hoofGround(tag: unknown): HoofGround {
  return tag === 'wood' ? 'wood' : tag === 'stone' || tag === 'metal' ? 'stone' : tag === 'water' ? 'water' : 'ground';
}

let wet: ((x: number, y: number, z: number) => boolean) | null = null;
/** Tell the hooves where water stands (main.ts: the world's water height). */
export function setHoofWater(fn: (x: number, y: number, z: number) => boolean): void { wet = fn; }

interface Strike { t: number; x: number; y: number; z: number; ground: HoofGround; gait: Gait; n: number; w: number }
const pending: Strike[] = [];
let clock = 0;
let speeds: GaitSpeeds = HORSE;

/**
 * One hoof came down at `pos` on a surface with physics tag `tag`, the horse moving at `speed`.
 * Strikes that land together (a trot's diagonal pair, the middle beat of a gallop) are heard as one
 * heavier fall, so a trot is two beats and a gallop three; each is varied in pitch and level.
 */
export function hoofFall(tag: unknown, speed: number, pos: Vec3, rear: boolean): void {
  const ground = wet?.(pos.x, pos.y, pos.z) ? 'water' : hoofGround(tag);
  const gait = gaitOf(speed, speeds);
  // the hind legs drive at speed: they land a little heavier
  const w = (rear && gait !== 'walk' ? 1.12 : 1) * rand(0.82, 1);
  const last = pending[pending.length - 1];
  if (last && clock - last.t < 0.04 && last.ground === ground) {
    last.x = (last.x + pos.x) / 2; last.z = (last.z + pos.z) / 2; last.n++; last.w = Math.max(last.w, w);
    return;
  }
  pending.push({ t: clock, x: pos.x, y: pos.y, z: pos.z, ground, gait, n: 1, w });
}

/** What riding.ts reads of the mount each frame (src/game/mount.ts). */
export interface MountView {
  quietTack?: boolean;
  state: string; inRealm: boolean; speed: number; lean: number;
  position: Vec3; speeds: GaitSpeeds;
}

export class RidingAudio {
  private state = '';
  private breathT = 3;
  private effort = 0;   // 0 rested .. 1 blown after a gallop
  private leanT = 0;

  /** Once a frame, after the mount has moved and drawn (so this frame's strikes are in). */
  update(dt: number, m: MountView): void {
    clock += dt;
    speeds = m.speeds;
    // strikes held for one frame so pairs merge; then play them
    for (let i = pending.length - 1; i >= 0; i--) {
      const s = pending[i];
      if (clock - s.t < 0.03 && dt < 0.03) continue;
      pending.splice(i, 1);
      const pair = s.n > 1 ? 1.3 : 1;
      audio.play(`hoof_${s.gait}_${s.ground}` as SfxId, { pos: s, volume: Math.min(1, 0.72 * s.w * pair), pitch: rand(0.92, 1.08) * (s.n > 1 ? 0.95 : 1) });
    }
    if (!m.inRealm || m.state === 'stabled') { this.state = m.state; return; }
    // Willem's felt muffles the stirrups. Stealth still requires tracker training.
    const iron = m.quietTack ? 0.33 : 1;
    const p = { x: m.position.x, y: m.position.y + 1.5, z: m.position.z };   // the head and the saddle
    // the whistle, the answer, the arrival, swinging up and down
    if (m.state !== this.state) {
      if (m.state === 'called') {
        audio.play('mount_whistle');
        audio.play('horse_whinny', { pos: p, delay: rand(0.6, 0.9), volume: 0.85 });
      } else if (m.state === 'waiting' && this.state === 'coming') {
        audio.play('horse_snort', { pos: p, delay: 0.15 });
      } else if (m.state === 'mounting' || m.state === 'dismounting') {
        audio.play('tack_creak', { pos: p, volume: 0.9 * iron });
        if (m.state === 'mounting') audio.play('tack_creak', { pos: p, delay: 0.32, volume: 0.6 * iron, pitch: 1.1 });
      }
      this.state = m.state;
    }
    // a hard turn makes the saddle talk
    this.leanT -= dt;
    if (m.state === 'ridden' && Math.abs(m.lean) > 0.07 && this.leanT <= 0) {
      audio.play('tack_creak', { pos: p, volume: iron * Math.min(0.8, Math.abs(m.lean) * 5) });
      this.leanT = rand(1.2, 2);
    }
    // effort builds at a gallop and drains at rest; it sets how hard and how often the horse breathes
    const galloping = m.speed > (m.speeds.trot + m.speeds.gallop) / 2;
    this.effort = Math.max(0, Math.min(1, this.effort + (galloping ? dt / 6 : -dt / 14)));
    if (m.speed < 0.4) {
      this.breathT -= dt;
      if (this.breathT <= 0) {
        const e = this.effort;
        if (Math.random() < 0.18 + 0.25 * e) audio.play('horse_snort', { pos: p, volume: 0.6 + 0.4 * e });
        else audio.play('horse_breath', { pos: p, volume: 0.55 + 0.45 * e, pitch: 1 + 0.12 * e });
        this.breathT = e > 0.3 ? rand(1.3, 1.9) : rand(3.5, 6);
      }
    } else this.breathT = Math.min(this.breathT, 1.2);
  }
}

export const riding = new RidingAudio();
