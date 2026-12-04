import type { RidingBonuses } from './types';
import { wrapAngle } from '../core/noise';
export type MountState = 'stabled' | 'called' | 'coming' | 'waiting'
  | 'mounting' | 'ridden' | 'dismounting';
type Signal = 'call' | 'approach' | 'arrive' | 'board' | 'leave' | 'finish' | 'stable';
const next: Record<MountState, Partial<Record<Signal, MountState>>> = {
  stabled: { call: 'called', arrive: 'waiting' },
  called: { approach: 'coming' },
  coming: { arrive: 'waiting', call: 'called' },
  waiting: { board: 'mounting', call: 'called' },
  mounting: { finish: 'ridden', leave: 'dismounting' },
  ridden: { leave: 'dismounting' },
  dismounting: { finish: 'waiting' },
};
export function transition(state: MountState, signal: Signal): MountState {
  return signal === 'stable' ? 'stabled' : next[state][signal] ?? state;
}

export interface Speeds { walk: number; trot: number; gallop: number }
export const HORSE_SPEED: Speeds = { walk: 2.2, trot: 5.6, gallop: 10.8 };
export const DEEP = 0.85;
export const QUICK_EXIT = 0.4;

export function exitReason(stagger: boolean, aim: boolean, fire: boolean) {
  return stagger ? 'thrown' : aim || fire ? 'combat' : null;
}

/** Steering is camera-relative. A stopped animal can turn in place. */
export function rideStep(speed: number, yaw: number, targetYaw: number,
  stick: number, sprint: boolean, grade: number, depth: number,
  clear: boolean, dt: number, speeds = HORSE_SPEED, tack?: RidingBonuses) {
  const mag = Math.min(1, Math.max(0, stick));
  let target = mag <= 0.5 ? speeds.walk * mag * 2
    : speeds.walk + ((sprint ? speeds.gallop * (1 + (tack?.gallop ?? 0)) : speeds.trot) - speeds.walk) * (mag * 2 - 1);
  target *= 1 / (1 + Math.max(0, grade) * 1.2);
  target *= 1 - 0.45 * Math.min(1, Math.max(0, depth) / DEEP);
  const delta = wrapAngle(targetYaw - yaw);
  const rate = 3.8 * (1 + (tack?.turn ?? 0)) / (1 + speed * 0.18);
  const turn = mag ? Math.max(-rate * dt, Math.min(rate * dt, delta)) : 0;
  target *= 1 - 0.78 * Math.min(1, Math.abs(delta) / Math.PI);
  const change = target > speed ? 5.8 * (1 + (tack?.accel ?? 0)) : 12;
  speed += Math.sign(target - speed) * Math.min(Math.abs(target - speed), change * dt);
  if (!clear || depth >= DEEP) speed = 0;
  return { speed, yaw: yaw + turn, turn, target };
}
