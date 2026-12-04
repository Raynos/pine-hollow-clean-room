// The hunter's own body, heard: which footstep a surface gives, gear on a sprint start and stop, and
// a landing scaled by how far the hunter fell. main.ts calls these with what the controller reports.
import { audio } from './audio';
import type { SfxId } from './types';

/** The footstep for a controller surface (src/game/controller.ts FootSurface). */
export function footstepOf(surface: string): SfxId {
  return surface === 'water' ? 'footstep_water' : surface === 'wood' ? 'footstep_wood' : surface === 'stone' ? 'footstep_stone' : 'footstep_ground';
}

/** A physics tag (as world.surfaceOf reads it) as a footstep surface: what the controller's
 *  surfaceTagHook must return. Metal rings like stone underfoot; leaf litter is ground. */
export function footSurfaceOf(surface: string): 'ground' | 'wood' | 'stone' {
  return surface === 'wood' ? 'wood' : surface === 'stone' || surface === 'metal' ? 'stone' : 'ground';
}

/** The landing for an impact speed (m/s): soft or hard, louder the further the fall
 *  (a drop of h metres lands at sqrt(2 g h): 1 m is 4.4 m/s, 4 m is 8.9 m/s). */
export function landing(speed: number): { id: SfxId; volume: number } {
  const hard = speed > 8;
  const volume = Math.min(1, Math.max(0.3, hard ? 0.55 + (speed - 8) / 10 : 0.3 + (speed - 2) / 9));
  return { id: hard ? 'land_hard' : 'land_soft', volume };
}

export class BodyAudio {
  private sprinting = false;
  private ran = 0;
  /** Once a frame with the controller's sprint flag and ground speed (m/s). */
  update(dt: number, sprinting: boolean, speed: number): void {
    const on = sprinting && speed > 3;
    if (on && !this.sprinting) audio.play('sprint_start');
    if (!on && this.sprinting && this.ran > 0.6) audio.play('sprint_stop', { volume: Math.min(1, 0.5 + this.ran / 6) });
    this.ran = on ? this.ran + dt : 0;
    this.sprinting = on;
  }
}

export const body = new BodyAudio();
