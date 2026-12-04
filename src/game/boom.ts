// The third-person camera's rules for tight places, as numbers. No three.js, no DOM.
// The arm from the hunter's head to the lens never ends inside rock or a log wall: shut in, it cranes up
// and looks down over the shoulder; with no room up either (a porch roof), the view turns along the wall
// toward a side that has room. A trunk or a post is passed while it stays well in front of the lens, so
// the arm does not pump in and out on every tree of a dense forest.
// After brasscap's camera-logic.ts, which proved these rules in play.

export const ARM = {
  /** The shortest arm the rig settles for when anything gives more, metres. */
  min: 2.2,
  /** A straight arm shorter than this tries craning up. */
  craneAt: 2.4,
  /** A steeper arm must buy this much more room to be worth the climb. */
  buy: 0.35,
  /** A side must give this much more than straight back to be turned to. */
  sideBuy: 0.5,
  /** Radians up from straight back that are tried, lowest first. */
  cranes: [0.45, 0.8, 1.15] as readonly number[],
  /** How far round the hunter the sides are tried, radians each way, nearer first. */
  sides: [0.75, 1.5] as readonly number[],
  /** Cranes steeper than this look nearly straight down: a side with room is better. */
  steep: 0.8,
  /** How fast the view turns toward the side with room, radians a second; faster from an arm under a metre. */
  turnRate: 1.2,
  turnHurry: 3.2,
} as const;

export interface ArmIn {
  /** The arm's full length, metres. */
  want: number;
  /** Room straight back. */
  straight: number;
  /** Room on each craned arm (a: radians up from straight). */
  cranes: readonly { a: number; free: number }[];
  /** Room with the view turned round the hunter by `turn` (-1 or 1), nearer turns first. */
  sides: readonly { turn: -1 | 1; free: number }[];
}
export interface ArmOut { crane: number; turn: -1 | 0 | 1 }

/**
 * Where the arm goes. Straight back while that leaves a comfortable arm; else the crane that buys real
 * room, while it is not steep; else a turn of the view toward a side that has room; else a steep crane
 * that has room. When nothing gives a comfortable arm, the highest crane that loses nothing: the eye up
 * over the shoulder looking down sees the hunter whole, where one level with the hood sees the back of it.
 */
export function armPlan(i: ArmIn): ArmOut {
  const reach = (f: number): number => Math.min(f, i.want);
  const straight = reach(i.straight);
  if (straight >= Math.min(i.want, ARM.craneAt)) return { crane: 0, turn: 0 };
  let best = straight, crane = 0, low = 0;
  for (const c of i.cranes) {
    if (reach(c.free) > best + ARM.buy) { best = reach(c.free); crane = c.a; if (c.a <= ARM.steep) low = c.a; }
  }
  if (best >= ARM.min && crane <= ARM.steep) return { crane, turn: 0 };
  for (const sd of i.sides) if (reach(sd.free) >= ARM.min && reach(sd.free) > straight + ARM.sideBuy) return { crane: low, turn: sd.turn };
  if (best >= ARM.min) return { crane, turn: 0 };
  for (const c of i.cranes) if (c.a > crane && reach(c.free) >= best - 0.05) crane = c.a;
  return { crane, turn: 0 };
}

/** Thin upright things (trunks, posts). Lane W: the arm passes them all and they fade where they cross the
 *  line to the hunter (src/game/occluders.ts); `clear` and `pad` are left for the after-ride view's choice
 *  (CameraRig.clearYaw), which still prefers a view with no trunk close in front of the lens. */
export const POST = {
  /** A collider this narrow or narrower (radius, metres) is thin: 1.2 m across (occluders.ts THIN_R). */
  radius: 0.6,
  /** Metres kept between the lens and a thin thing it looks past (more on a tall screen). */
  clear: 2.0, clearTall: 2.6,
  /** Added to the lens's ball when looking for thin things: one beside the line fills the picture too. */
  pad: 0.22,
} as const;

/**
 * Lane R: how the arm's length follows where it may go, without pops or pumping. `want` is the soft
 * length (crowns, trunks: what the lens should stop short of), `hard` the room before a wall (never
 * passed). In: quick but eased toward a shorter length; out: only once the way has stayed open for
 * `HOLD.wait` seconds, then slowly, so an obstruction that flickers in and out (boughs swaying past
 * the arm, a trunk at the edge of the sweep) does not make the view pump.
 * Lane U: both ways the arm moves no faster than `vIn` / `vOut` metres a second, so a long way in (a crown
 * met at a gallop, 5.6 m down to 1.3 m) is a quick dolly, not a jump; only a wall nearer than the lens cuts
 * the arm short at once (`hard`), as the lens may never be inside one.
 */
/** Lane U: how far ahead the arm looks, twice: seconds of the view's turn and of the walk, the most the
 *  pivot is moved ahead (metres; a jump of more than four times that is a teleport, not a walk). Lane W:
 *  trunks are no longer asked (the arm passes them; they fade). The far look sees a crown or a wall coming in time to ease in at HOLD.vIn
 *  (a view turned at 2.4 rad/s swings a mounted lens through a crown's edge at 12 m/s). */
export const AHEAD = {
  // The near sweep covers narrow hut corners that fall between the two longer arcs.
  horizons: [{ turn: 0.07, move: 0.10, far: 1 }, { turn: 0.21, move: 0.30, far: 2.5 }, { turn: 0.45, move: 0.6, far: 5 }],
  wallMargin: 0.32,
} as const;
export const HOLD = { wait: 0.6, in: 12, out: 2.4, inHard: 22, vIn: 8.5, vOut: 2.6 } as const;
export interface ArmState { dist: number; hold: number }
export function easeArm(s: ArmState, want: number, hard: number, dt: number): number {
  const goal = Math.min(want, hard);
  if (goal < s.dist - 0.02) { s.hold = HOLD.wait; s.dist -= Math.min((s.dist - goal) * (1 - Math.exp(-(hard < s.dist ? HOLD.inHard : HOLD.in) * dt)), HOLD.vIn * dt); }
  else if ((s.hold -= dt) <= 0) s.dist += Math.min((goal - s.dist) * (1 - Math.exp(-HOLD.out * dt)), HOLD.vOut * dt);
  if (s.dist > hard) s.dist = hard;
  return s.dist;
}

/** The hunter's opacity by how far the lens is from the body's axis, metres (hidden when the lens is in the hood). */
export const FADE = { gone: 0.55, whole: 0.9 } as const;
export function heroAlpha(dist: number): number {
  const t = Math.min(1, Math.max(0, (dist - FADE.gone) / (FADE.whole - FADE.gone)));
  return t * t * (3 - 2 * t);
}

/**
 * The look's pitch with the hunter kept in the picture: `elev` is how far above level the hunter's middle
 * is seen from the lens (radians, negative when the lens looks down on it), `halfV` half the vertical field
 * of view. The hunter may sit at most `below` of half the frame under its middle and `above` over it.
 */
export function keepPitch(pitch: number, elev: number, halfV: number, below = 0.4, above = 0.55): number {
  return Math.min(Math.max(pitch, elev - above * halfV), elev + below * halfV);
}
