// Where a shot goes. Pure (no three.js, no DOM): plain {x, y, z} in, plain numbers out.
//
// A shot leaves the muzzle (the view model's in first person, the hunter's hands over the shoulder)
// but the player aims with the crosshair, which looks out from the camera. The two lines meet at
// the crosshair's hit point: whatever the crosshair ray touches first (a creature, a trunk, the
// ground), or a point `zero` metres out when it touches nothing. Bullets fly straight to it; an
// arrow is launched on the low arc that drops into it. Beyond `zero` metres an arrow is aimed as if
// at `zero` metres along the crosshair ray, so it shoots flat to 30 m and falls below the crosshair
// after that, the way a sighted bow does.
//
// A near miss: a shot that passes within `nearMiss` metres of a weak point but touches no body
// counts as the body hit it would nearly have been, never as a miss. The allowance grows from
// `nearMissClose` at the muzzle to the full `nearMiss` at `nearMissFrom` metres and beyond: at
// range a hair's width is not the player's fault, up close it is.
import type { Vec3 } from './types';

/** Every number that tunes where shots land. */
export const BALLISTICS = {
  /** metres: shots are zeroed on the crosshair out to here */
  zero: 30,
  /** metres: the crosshair ray looks this far for its hit point */
  reach: 320,
  /** metres: a shot this close to a weak point (and touching no body) counts as a body hit */
  nearMiss: 0.7,
  /** metres: the allowance right at the muzzle */
  nearMissClose: 0.3,
  /** metres: the full allowance applies from this range out */
  nearMissFrom: 8,
  /** m/s²: gravity (the same 9.81 the arrows fall by in arsenal.ts, times WeaponDef.gravity) */
  g: 9.81,
  /** metres: a clean miss passing a weak point this close is a near miss (missNear, a whiz), not counted */
  whiz: 2,
  /** metres: the crosshair sees from higher than the muzzle; past this from the muzzle, ground it saw clear does not stop a shot */
  muzzleGuard: 1.2,
  /** metres: an arrow this far past a weak point it nearly struck, without touching a body, counts the near miss */
  nearPass: 1.5,
  /** a weapon this fast or faster is a straight line (matches arsenal.ts hitscan) */
  hitscan: 600,
};

/** The crosshair ray starts at the camera; in third person it starts where it passes the hunter, so nothing behind them is hit. */
export function rayStart(cam: Vec3, fwd: Vec3, eye: Vec3, out: Vec3): Vec3 {
  const t = Math.max(0, (eye.x - cam.x) * fwd.x + (eye.y - cam.y) * fwd.y + (eye.z - cam.z) * fwd.z);
  out.x = cam.x + fwd.x * t; out.y = cam.y + fwd.y * t; out.z = cam.z + fwd.z * t;
  return out;
}

/** The crosshair's hit point: `hit` metres along the ray (null: nothing touched, use the zero distance). */
export function aimPoint(start: Vec3, fwd: Vec3, hit: number | null, out: Vec3): Vec3 {
  const d = hit === null ? BALLISTICS.zero : hit;
  out.x = start.x + fwd.x * d; out.y = start.y + fwd.y * d; out.z = start.z + fwd.z * d;
  return out;
}

/**
 * Launch direction (unit, into `out`) from the muzzle so a shot of `speed` m/s falling at
 * `gravity` × g passes through `target`. Straight for hitscan weapons. Arrows take the low arc;
 * beyond reach of any arc they go at 45 degrees. Returns `out`.
 */
export function launchDir(muzzle: Vec3, target: Vec3, speed: number, gravity: number, out: Vec3): Vec3 {
  const dx = target.x - muzzle.x, dy = target.y - muzzle.y, dz = target.z - muzzle.z;
  const g = BALLISTICS.g * gravity;
  if (speed >= BALLISTICS.hitscan || g <= 0) return norm(dx, dy, dz, out);
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) return norm(dx, dy, dz, out);
  const v2 = speed * speed, disc = v2 * v2 - g * (g * d * d + 2 * dy * v2);
  const tan = disc >= 0 ? (v2 - Math.sqrt(disc)) / (g * d) : 1;
  const c = 1 / Math.sqrt(1 + tan * tan), s = tan * c;
  out.x = (dx / d) * c; out.y = s; out.z = (dz / d) * c;
  return out;
}

/**
 * The point a shot is sent at: the crosshair's hit point, but for a falling shot no further than
 * the zero distance along the crosshair ray (beyond it the arrow drops below the crosshair).
 */
export function zeroPoint(start: Vec3, fwd: Vec3, hit: number | null, falls: boolean, out: Vec3): Vec3 {
  const d = hit === null ? BALLISTICS.zero : falls ? Math.min(hit, BALLISTICS.zero) : hit;
  return aimPoint(start, fwd, d, out);
}

/** Height (m) of a falling shot at horizontal distance `x` when launched with unit `dir` at `speed`: the arc tests use. */
export function arcHeight(dir: Vec3, speed: number, gravity: number, x: number): number {
  const h = Math.hypot(dir.x, dir.z);
  if (h < 1e-9) return 0;
  const t = x / (speed * h);
  return speed * dir.y * t - 0.5 * BALLISTICS.g * gravity * t * t;
}

/** The near-miss allowance (m) for a shot that has flown `range` metres. */
export function nearMissTol(range: number): number {
  const B = BALLISTICS;
  if (range >= B.nearMissFrom) return B.nearMiss;
  return B.nearMissClose + (B.nearMiss - B.nearMissClose) * Math.max(0, range) / B.nearMissFrom;
}

export interface NearMiss { index: number; t: number; miss: number }

/**
 * The weak point a segment (o + d·t, t in 0..len, d unit) passes nearest, if within its allowance;
 * `points` are weak-point centres, `radii` their own radius (the allowance is measured from the
 * surface). `flown` is how far the shot had come at o. Null when it passes none.
 */
export function nearMissOf(o: Vec3, d: Vec3, len: number, points: readonly Vec3[], radii: readonly number[], flown = 0, tol: (range: number) => number = nearMissTol): NearMiss | null {
  let best: NearMiss | null = null;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const px = p.x - o.x, py = p.y - o.y, pz = p.z - o.z;
    const t = Math.min(len, Math.max(0, px * d.x + py * d.y + pz * d.z));
    const qx = px - d.x * t, qy = py - d.y * t, qz = pz - d.z * t;
    const miss = Math.sqrt(qx * qx + qy * qy + qz * qz) - (radii[i] ?? 0);
    if (miss > tol(flown + t)) continue;
    if (!best || t < best.t) best = { index: i, t, miss: Math.max(0, miss) };
  }
  return best;
}

function norm(x: number, y: number, z: number, out: Vec3): Vec3 {
  const l = Math.hypot(x, y, z) || 1;
  out.x = x / l; out.y = y / l; out.z = z / l;
  return out;
}
