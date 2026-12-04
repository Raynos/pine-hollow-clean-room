// What E (or a tap on the prompt) acts on, when more than one thing is in reach (lane R).
// Not simply the nearest: the one in front of the player nearest the middle of the view, then the
// nearest. Something the quest wants ('?') or that offers a quest ('!') wins a close call. Things behind
// the view are only picked when the player all but touches them. Pure: no game state, for tests.

/** The view's yaw (CameraRig convention: forward = (-sin yaw, 0, -cos yaw)). */
export interface View { yaw: number }

/** How much an angle off the middle of the view costs, against a fraction of reach. */
export const PICK = {
  /** per radian off the view's middle, in fractions of reach */
  angle: 0.55,
  /** beyond this angle (radians) a thing is behind the view, picked only within `touch` metres */
  behind: 1.9, touch: 1.1,
  /** a quest's mark takes this much off the cost */
  mark: 0.35,
} as const;

/**
 * Cost of picking a thing `dx, dz` from the player (metres), `d` its distance, `reach` the most it can be,
 * `mark` its quest mark. Lower is better; Infinity is not pickable. With no view, plain distance.
 */
export function pickCost(dx: number, dz: number, d: number, reach: number, mark: string, view: View | null): number {
  if (d > reach) return Infinity;
  let c = d / reach;
  if (view && d > 0.05) {
    const fx = -Math.sin(view.yaw), fz = -Math.cos(view.yaw);
    const a = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / Math.hypot(dx, dz) || 0)));
    if (a > PICK.behind && d > PICK.touch) return Infinity;
    c += a * PICK.angle;
  }
  if (mark) c -= PICK.mark;
  return c;
}
