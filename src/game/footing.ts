// Footing decisions, pure (no three.js, no physics): going round what stops the hunter, and which
// ground normal judges whether ground can be stood on. The casts that feed these live in
// CharacterBody (src/core/physics.ts); the controller (src/game/controller.ts) calls both.
//
// Going round, after brasscap's stride-logic: when a move makes under 45 % of what was asked (a
// trunk, a post, a boulder, a corner) a walker steps round it. Each side is probed: how far it is
// clear sideways, then how far it is clear straight on from the side-stepped spot. A side counts
// when both are clear; a wall (neither side) is not gone round. The chosen side is held for half a
// second so the choice does not flicker while the body works its way past.

/** What a body found looking past one side of what stopped it. */
export interface SideRoom {
  /** Metres clear sideways from where it stands (up to `ROUND.lateral`). */
  side: number;
  /** Metres clear straight on, from the side-stepped spot (up to `ROUND.ahead`). */
  ahead: number;
}

export const ROUND = {
  /** How far to the side to look for a way round. */
  lateral: 1.3,
  /** How much of it must be clear for the side to count at all. */
  sideNeed: 0.6,
  /** The side-stepped spot the ahead probe starts from is at most this far over. */
  offset: 1.2,
  /** How far on, from the side-stepped spot, to look, and how much must be clear. */
  ahead: 1.2,
  aheadNeed: 1.0,
  /** Below this share of the wanted step actually made, the body counts as stopped. */
  stopped: 0.45,
  /** How long a chosen side is held (s). */
  hold: 0.5,
  /** The step round: this much of it still goes forward (the rest is sideways). */
  forward: 0.35,
  /** Along a face too big to see past, the wish must lean at least this much along it (sin of the
   *  angle off square on) to be carried along it at speed. */
  slideLean: 0.25,
} as const;

/** True when the move made under `ROUND.stopped` of what was asked. */
export function blocked(asked: number, made: number): boolean {
  return asked > 1e-4 && made < asked * ROUND.stopped;
}

/** Where the ahead probe of one side starts: as far over as is clear, capped at `ROUND.offset`. */
export function sideSpot(side: number): number {
  return Math.max(0, Math.min(side - 0.05, ROUND.offset));
}

export function open(r: SideRoom): boolean {
  return r.side >= ROUND.sideNeed && r.ahead >= ROUND.aheadNeed;
}

/**
 * +1 (toward the perpendicular (-dz, dx) of travel, the left), -1 (the right), or 0 when neither
 * side is open: a wall, not something to go round. `lean` (-1..1) breaks a tie toward the side
 * chosen a moment ago, so the choice does not flicker.
 */
export function pickSide(left: SideRoom, right: SideRoom, lean = 0): -1 | 0 | 1 {
  const l = open(left), r = open(right);
  if (l && !r) return 1;
  if (r && !l) return -1;
  if (!l && !r) return 0;
  if (lean > 0.05) return 1;
  if (lean < -0.05) return -1;
  // both open, square on: the side with more room
  return left.ahead + left.side >= right.ahead + right.side ? 1 : -1;
}

/**
 * The step to take instead: mostly sideways round the obstacle, still a little forward, `len`
 * long. (dx, dz) is the unit direction of travel.
 */
export function roundStep(dx: number, dz: number, side: -1 | 1, len: number): { x: number; z: number } {
  const f = ROUND.forward, s = Math.sqrt(1 - f * f);
  const x = dx * f - dz * side * s;
  const z = dz * f + dx * side * s;
  const l = Math.hypot(x, z) || 1;
  return { x: (x / l) * len, z: (z / l) * len };
}

/**
 * Round something too big to see past (a giant trunk, a boulder's flank): walk along its face at the
 * speed wanted, the way the wish already leans, instead of grinding slowly round it. (dx, dz) is the
 * unit wish, (nx, nz) the level unit normal of the face. Null when the wish is nearly square on (a
 * wall met head-on is stood at, not run along).
 */
export function slideStep(dx: number, dz: number, nx: number, nz: number, len: number): { x: number; z: number } | null {
  const d = dx * nx + dz * nz;
  if (d >= 0) return null; // not pressing into it
  const tx = dx - d * nx, tz = dz - d * nz, l = Math.hypot(tx, tz);
  if (l < ROUND.slideLean) return null;
  return { x: (tx / l) * len, z: (tz / l) * len };
}

/** The held choice: which side, and for how much longer. */
export interface RoundHold { side: -1 | 0 | 1; t: number }

/** Count the hold down by dt. */
export function tickHold(h: RoundHold, dt: number): void {
  h.t = Math.max(0, h.t - dt);
  if (h.t === 0) h.side = 0;
}

/** Pick a side with the hold as the lean, and hold a new choice for `ROUND.hold`. */
export function chooseSide(h: RoundHold, left: SideRoom, right: SideRoom): -1 | 0 | 1 {
  const s = pickSide(left, right, h.t > 0 ? h.side : 0);
  if (s !== 0) { h.side = s; h.t = ROUND.hold; }
  return s;
}

// Clambering: what is too wide to go round but no higher than the chest (a fallen log, a low wall, a
// boulder's shoulder) is climbed over, as a walker would: up onto its top, then on. Built and
// scattered things only; a terrain cliff is never climbed this way.
export const CLAMBER = {
  /** Lower than this is a step (the body's own step-up does it). */
  low: 0.45,
  /** Higher than this is a wall (a fallen trunk of up to chest height is still clambered). */
  high: 1.3,
  /** How long the climb takes (s). */
  time: 0.4,
  /** How far past the body's radius the top is looked for (the climb carries the body onto it). */
  reach: 0.85,
} as const;

/** True when a top `up` metres above the feet is climbed onto. */
export function clamberable(up: number): boolean {
  return up > CLAMBER.low && up <= CLAMBER.high;
}

/**
 * The feet's rise and forward travel `t` (0..1) of the way through a climb onto a top `up` above,
 * `fwd` on: the rise leads (the knee comes up first), the forward travel follows, so the body never
 * cuts through the edge it climbs.
 */
export function clamberAt(t: number, up: number, fwd: number): { y: number; f: number } {
  const s = (a: number, b: number, x: number): number => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  return { y: up * s(0, 0.6, t), f: fwd * s(0.3, 1, t) };
}

/**
 * The normal's y that judges footing. On the terrain the smooth surface normal is used, not the
 * facet the probe hit: the ground is a 2 m mesh whose facets kink across a slope, so a facet can
 * read steeper (a false slide) or flatter than the hillside it is part of. Built things keep the
 * normal of what was hit. `onTerrain` is whether the probe's hit lies on the terrain surface.
 */
export function footingY(onTerrain: boolean, hitY: number, smoothY: number): number {
  return onTerrain ? smoothY : hitY;
}
