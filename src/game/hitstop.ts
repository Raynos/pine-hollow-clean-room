// Hit-stop: the world holds still for a breath when a shot lands hard. Pure (no three.js, no DOM).
//
// Three tiers: a weak-point hit stops the world for 18 ms, a kill for 40 ms, and a legend or a boss
// brought down (or a boss's phase broken) plays a short slow motion. Only the world waits (enemies,
// their shots, particles): the hunter's look, aim, trigger and feet run on real time, so input
// never freezes. Stops never stack: a new one only extends the current to its own length, a rest
// follows each stop, and no more than `budget` seconds of stop fit in any one second, so an
// automatic weapon raking a pack does not stutter.

/** Every number that tunes hit-stop. */
export const HITSTOP = {
  /** seconds the world stops on a weak-point hit */
  weak: 0.018,
  /** seconds the world stops on a kill */
  kill: 0.04,
  /** slow motion on a legend or boss kill (or a boss phase): seconds, and the world's speed meanwhile */
  slowDur: 0.55,
  slowScale: 0.3,
  /** seconds after a stop before another may begin */
  rest: 0.08,
  /** most seconds of full stop in any rolling second */
  budget: 0.06,
  /** the world never runs slower than this during a stop (0 = frozen) */
  floor: 0,
};

export type StopKind = 'weak' | 'kill' | 'slow';

export class HitStop {
  /** seconds of full stop left */
  private stop = 0;
  /** seconds of slow motion left */
  private slow = 0;
  private restT = 0;
  /** stop seconds spent, decaying by one per second (the rolling budget) */
  private spent = 0;
  /** true on frames where the world is held or slowed (for HUD and logs) */
  active = false;

  /** Ask for a stop. Returns the seconds granted (0 when refused: resting, over budget or weaker than the one running). */
  trigger(kind: StopKind): number {
    if (kind === 'slow') { this.slow = Math.max(this.slow, HITSTOP.slowDur); return HITSTOP.slowDur; }
    const want = kind === 'kill' ? HITSTOP.kill : HITSTOP.weak;
    if (this.stop > 0) {
      // never stacks: extend the running stop to the new one's length at most
      const add = Math.max(0, Math.min(want - this.stop, HITSTOP.budget - this.spent));
      this.stop += add; this.spent += add;
      return add;
    }
    if (this.restT > 0) return 0;
    const grant = Math.min(want, Math.max(0, HITSTOP.budget - this.spent));
    if (grant <= 0) return 0;
    this.stop = grant; this.spent += grant;
    return grant;
  }

  /** Advance by a real frame `dt`; returns the world's dt for this frame. */
  step(dt: number): number {
    this.spent = Math.max(0, this.spent - dt * HITSTOP.budget);
    if (this.restT > 0) this.restT = Math.max(0, this.restT - dt);
    let scale = 1;
    if (this.stop > 0) {
      const held = Math.min(dt, this.stop);
      this.stop -= held;
      if (this.stop <= 0) { this.stop = 0; this.restT = HITSTOP.rest; }
      // the part of the frame after the stop ends runs on
      scale = HITSTOP.floor + (1 - HITSTOP.floor) * ((dt - held) / dt);
    }
    if (this.slow > 0) { this.slow = Math.max(0, this.slow - dt); scale *= HITSTOP.slowScale; }
    this.active = scale < 1;
    return dt * scale;
  }

  reset(): void { this.stop = 0; this.slow = 0; this.restT = 0; this.spent = 0; this.active = false; }
}
