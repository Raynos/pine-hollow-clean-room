// The trigger finger on a trackpad. Holding a click while steering is awkward, so on desktop (mouse
// or trackpad, toggle mode) a held action becomes a switch: a click starts a draw, a charge or
// automatic fire and the next click looses or stops. Single shots stay a plain click. Pure logic,
// no DOM: main.ts feeds it the raw button each frame and gives the arsenal what it returns.
import type { FireMode } from './types';

export class TriggerLatch {
  /** the switch is on: the arsenal sees the trigger held */
  on = false;

  /**
   * One frame. `down` / `pressed` are the raw fire button (held, went down this frame); `toggle`
   * says whether clicks switch (desktop, toggle mode). Returns whether the trigger counts as held.
   */
  step(down: boolean, pressed: boolean, toggle: boolean, mode: FireMode): boolean {
    if (!toggle || mode === 'semi') { this.on = false; return down; }
    if (pressed) this.on = !this.on;
    return this.on;
  }

  /** Let go without loosing (holster, a menu, Esc, a weapon swap, death, an empty magazine). */
  cancel(): void { this.on = false; }
}
