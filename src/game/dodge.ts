// The dodge: a quick hop of 4 m out of a strike's way. Pure (no three.js, no DOM); fight.ts runs it
// against the real controller, so walls and trunks stop it like any step (real collision).
//
// The hunter goes the way the move keys (or the stick) point; with none held, a hop straight back.
// The first 0.2 s take no damage (player.invuln); 1.2 s must pass before the next. A dodge is
// shortened at a ledge (it never throws the hunter off a drop) and refused in deep water, on a
// ride, in a menu or when dead.

/** Every number that tunes the dodge. */
export const DODGE = {
  /** metres covered */
  dist: 4,
  /** seconds it takes */
  dur: 0.28,
  /** seconds from the start that take no damage */
  iframes: 0.2,
  /** seconds from the start before the next dodge */
  cooldown: 1.2,
  /** metres: ground that falls away more than this below the feet is a ledge; the dodge stops short of it */
  ledgeDrop: 1.4,
  /** metres between ground probes along the way */
  probeStep: 0.5,
  /** metres kept back from the last solid probe before a ledge */
  ledgeMargin: 0.1,
  /** a dodge shorter than this (pinned at a ledge) is not taken */
  minDist: 0.8,
};

/** Speed at `u` (0..1 of the way through), scaled so the whole dodge covers `dist`: fast out, easing to a stop. */
export function dodgeSpeed(u: number, dist = DODGE.dist, dur = DODGE.dur): number {
  if (u < 0 || u >= 1) return 0;
  return (dist / dur) * 1.5 * (1 - u * u);
}

/** Metres covered by `u` (0..1) of the way through: the integral of dodgeSpeed. */
export function dodgeCovered(u: number, dist = DODGE.dist): number {
  const k = Math.min(1, Math.max(0, u));
  return dist * 1.5 * (k - k * k * k / 3);
}

/**
 * The way to go: the move input (x right, y forward, as MoveIntent) turned by the view's yaw, or a
 * hop straight back with no input. Returns a unit (x, z).
 */
export function dodgeDir(ix: number, iy: number, yaw: number): { x: number; z: number } {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  if (Math.hypot(ix, iy) < 0.2) return { x: s, z: c };   // back: forward is (-sin, -cos)
  const wx = ix * c - iy * s, wz = -ix * s - iy * c, l = Math.hypot(wx, wz);
  return { x: wx / l, z: wz / l };
}

/**
 * How far the dodge may go along (dx, dz) from (x, y, z) before the ground drops away: probes the
 * floor every probeStep and stops a margin short of the first drop (or of missing ground).
 */
export function ledgeClamp(x: number, y: number, z: number, dx: number, dz: number, floor: (x: number, y: number, z: number) => number | null, dist = DODGE.dist): number {
  let lastY = y;
  for (let d = DODGE.probeStep; d <= dist + 1e-6; d += DODGE.probeStep) {
    const fy = floor(x + dx * d, lastY + 1.5, z + dz * d);
    if (fy === null || lastY - fy > DODGE.ledgeDrop) return Math.max(0, d - DODGE.probeStep - DODGE.ledgeMargin);
    lastY = Math.max(fy, lastY - DODGE.ledgeDrop);
  }
  return dist;
}

export class Dodge {
  /** seconds since the dodge began (-1: not dodging) */
  t = -1;
  /** seconds until the next dodge may begin */
  cd = 0;
  dx = 0; dz = 0;
  /** metres this dodge may cover (ledgeClamp) */
  dist = DODGE.dist;
  count = 0;

  get active(): boolean { return this.t >= 0; }
  /** true while hits are ignored */
  get safe(): boolean { return this.t >= 0 && this.t < DODGE.iframes; }
  /** 0..1 of the cooldown left (for the HUD) */
  get cdK(): number { return this.cd / DODGE.cooldown; }

  /** Try to begin; `room` is how far the ground allows (ledgeClamp). */
  start(dir: { x: number; z: number }, room: number): boolean {
    if (this.cd > 0 || this.t >= 0) return false;
    const dist = Math.min(DODGE.dist, room);
    if (dist < DODGE.minDist) return false;
    this.t = 0; this.cd = DODGE.cooldown; this.dx = dir.x; this.dz = dir.z; this.dist = dist; this.count++;
    return true;
  }

  /** Advance; returns the horizontal velocity to hold this frame, or null when not dodging. The frames add up to exactly `dist`. */
  step(dt: number): { x: number; z: number } | null {
    if (this.cd > 0) this.cd = Math.max(0, this.cd - dt);
    if (this.t < 0 || dt <= 0) return null;
    const u0 = this.t / DODGE.dur, u1 = Math.min(1, (this.t + dt) / DODGE.dur);
    const v = (dodgeCovered(u1, this.dist) - dodgeCovered(u0, this.dist)) / dt;
    this.t += dt;
    if (u1 >= 1) this.t = -1;
    return { x: this.dx * v, z: this.dz * v };
  }

  cancel(): void { this.t = -1; }
}
