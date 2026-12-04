// Aim help for a trackpad (and a thumb): pure (no three.js, no DOM).
//
// Two helps, both off when the hunter turns "Aim help" off in Settings:
// - slow-down: the view turns slower while the crosshair is on or near a target, so a swipe that
//   carries the crosshair over a wolf stops on it instead of past it;
// - pull: while the sights are raised, the view drifts gently toward the nearest target inside a
//   small cone round the crosshair, and stops pulling once the crosshair is on its body. It never
//   snaps and never pulls further than the cone: aim still matters.
// Angles are measured to the target's body, not its centre (a big body is easy to be "on").
import { wrapAngle } from '../core/noise';
import type { Vec3 } from './types';

/** Every number that tunes aim help. */
export const ASSIST = {
  /** look speed (x the player's own) with the crosshair on a target's body */
  slowOn: 0.55,
  /** degrees off the body where the slow-down has eased back to nothing */
  slowEdge: 3,
  /** touch: look speed on a body (a thumb overshoots more than a trackpad) */
  slowOnTouch: 0.5,
  /** degrees: the pull reaches targets this far off the crosshair (to the body's edge) */
  pullCone: 4,
  /** 1/s: the share of the angle to the body's centre closed each second while aimed */
  pullRate: 2.2,
  /** degrees per second: the pull never turns the view faster than this */
  pullMax: 7,
  /** metres: no help beyond this (and never past the weapon's own reach, falloff[1] x 1.2) */
  range: 60,
};

/** A target as aim help sees it: the point to aim at (chest or weak point), its body radius, and whether it is in plain sight. */
export interface AimTarget { x: number; y: number; z: number; r: number }

export interface AssistOut {
  /** multiply the look input by this */
  lookScale: number;
  /** add to the view's yaw and pitch this frame (radians, rig conventions: forward = (-sin yaw cos p, sin p, -cos yaw cos p)) */
  yaw: number;
  pitch: number;
  /** index of the target helping, -1 for none */
  target: number;
}

/** Degrees between the crosshair ray (eye, unit fwd) and a target's body edge (0 when on it), and the distance; null when behind or out of range. */
export function offBody(eye: Vec3, fwd: Vec3, t: AimTarget, range: number): { off: number; dist: number; ang: number } | null {
  const dx = t.x - eye.x, dy = t.y - eye.y, dz = t.z - eye.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 1e-3 || dist > range) return null;
  const c = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist;
  if (c <= 0) return null;
  const ang = Math.acos(Math.min(1, c)) * 180 / Math.PI;
  const rad = Math.atan(t.r / dist) * 180 / Math.PI;
  return { off: Math.max(0, ang - rad), dist, ang };
}

/**
 * The help for one frame. `aimed`: the sights are raised. `on`: the Settings toggle. `touch`: a
 * touch screen. `yaw`/`pitch` are the view's now. `range` caps help at the weapon's reach.
 */
export function assist(eye: Vec3, fwd: Vec3, yaw: number, pitch: number, targets: readonly AimTarget[], aimed: boolean, on: boolean, touch: boolean, dt: number, range = ASSIST.range): AssistOut {
  const out: AssistOut = { lookScale: 1, yaw: 0, pitch: 0, target: -1 };
  if (!on || !targets.length) return out;
  const R = Math.min(range, ASSIST.range);
  let best = -1, bestOff = Infinity;
  for (let i = 0; i < targets.length; i++) {
    const o = offBody(eye, fwd, targets[i], R);
    if (o && o.off < bestOff) { bestOff = o.off; best = i; }
  }
  if (best < 0) return out;
  // slow-down: full on the body, easing out to slowEdge degrees off it
  if (bestOff < ASSIST.slowEdge) {
    const low = touch ? ASSIST.slowOnTouch : ASSIST.slowOn;
    out.lookScale = low + (1 - low) * (bestOff / ASSIST.slowEdge);
    out.target = best;
  }
  // pull: aimed, inside the cone, and not yet on the body
  if (aimed && bestOff > 0 && bestOff < ASSIST.pullCone) {
    const t = targets[best];
    const dx = t.x - eye.x, dy = t.y - eye.y, dz = t.z - eye.z, l = Math.hypot(dx, dy, dz);
    const ty = Math.atan2(-dx, -dz), tp = Math.asin(dy / l);
    const dyaw = wrapAngle(ty - yaw);
    const dp = tp - pitch;
    const k = 1 - Math.exp(-ASSIST.pullRate * dt);
    let sy = dyaw * k, sp = dp * k;
    const cap = ASSIST.pullMax * Math.PI / 180 * dt, m = Math.hypot(sy, sp);
    if (m > cap) { sy *= cap / m; sp *= cap / m; }
    out.yaw = sy; out.pitch = sp; out.target = best;
  }
  return out;
}

/**
 * The sights' toggle (right click on a trackpad) holds through a reload and a weapon swap; a ride,
 * an open menu or a conversation, death, and putting the weapon away lower it, so it is never left
 * stuck on when play comes back.
 */
export function keepAim(s: { armed: boolean; dead: boolean; menu: boolean; riding: boolean }): boolean {
  return s.armed && !s.dead && !s.menu && !s.riding;
}
