// Doors, heard (called from src/world/hinges.ts): the creak lasts as long as the swing, the latch
// clicks as the leaf comes home, and a door the hunter runs through bangs against its stop.
import { audio } from './audio';
import { SWING, ease } from '../world/swing';
import type { Vec3 } from './types';

/** Seconds a leaf takes to swing from `from` to `to` (radians), stepped as the game steps it. */
export function swingTime(from: number, to: number, dt = 1 / 60): number {
  let a = from, t = 0;
  while (a !== to && t < 5) { a = ease(a, to, dt); t += dt; }
  return t;
}
const OPEN = swingTime(0, SWING.open), SHUT = swingTime(SWING.open, 0);

/** The mill's and the mines' doors are heavy plank-and-iron: the same sounds, lower and louder. */
export const heavyDoor = (id: string): boolean => /mill|mine|forge|vault|gate/i.test(id);

/** Running speed (m/s) above which a door is flung rather than opened. */
export const FLING = 4.5;

/** The door with id `id` at `pos` starts to open (`open`) or to shut. */
export function doorSwing(id: string, pos: Vec3, open: boolean): void {
  const heavy = heavyDoor(id), pitch = heavy ? 0.72 : 1, volume = heavy ? 1 : 0.8;
  const flung = open && audio.listenerSpeed > FLING;
  audio.play('door_creak', { pos, pitch, volume: flung ? volume * 0.6 : volume, len: (open ? OPEN : SHUT) * (flung ? 0.6 : 1) });
  if (flung) audio.play('door_slam_soft', { pos, pitch, volume, delay: OPEN * 0.5 });
}

/** The door with id `id` at `pos` has come home. */
export function doorShut(id: string, pos: Vec3): void {
  const heavy = heavyDoor(id);
  audio.play('door_latch', { pos, pitch: heavy ? 0.75 : 1, volume: heavy ? 1 : 0.85 });
}
