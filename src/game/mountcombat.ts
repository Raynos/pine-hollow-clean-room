import type { Mount } from './mount';
import { audio } from '../audio/audio';
import type { FireMode } from './types';
import type { Arsenal } from './arsenal';
import type { TriggerLatch } from './trigger';
import { exitReason, QUICK_EXIT } from './mountlogic';

/** Keep the press across the climb down and the first-person weapon raise.
 * Replay through the normal trigger latch so a trackpad draw still toggles. */
export class MountCombat {
  private fire = false;
  private aim = false;

  constructor(private readonly current: () => Mount) {}

  hurt(amount: number, maxHp: number) {
    // The public hurt event carries damage after armour, but no stagger flag.
    if (exitReason(amount >= 0.15 * maxHp, false, false) === 'thrown') {
      this.clear();
      this.current().throwRider();
      audio.play('horse_whinny', { pos: this.current().position, pitch: 1.12 }); // spooked
    }
  }

  get pending() { return this.fire || this.aim; }

  clear() { this.fire = this.aim = false; }

  trigger(arsenal: Arsenal, latch: TriggerLatch, fp: number, down: boolean,
    pressed: boolean, aim: boolean, toggle: boolean, mode: FireMode, blocked: boolean) {
    const mount = this.current();
    if (blocked) { this.clear(); return { fire: false, aim: false }; }
    if (mount.aboard) {
      latch.cancel(); arsenal.cancelDraw();
      if (mount.changingSeat) return { fire: false, aim: false };
      if (exitReason(false, aim, down || pressed)) {
        if (mount.state !== 'dismounting' && !mount.leave(QUICK_EXIT, true)) return { fire: false, aim: false };
        if (!arsenal.current) arsenal.equip(arsenal.owned[0] ?? null);
        this.fire ||= down || pressed; this.aim ||= aim;
      }
      return { fire: false, aim: false };
    }
    if (this.fire || this.aim) {
      if (!arsenal.current) this.clear();
      else if (fp < 0.86 || arsenal.shown !== arsenal.current) return { fire: false, aim: false };
      else { down ||= this.fire; pressed ||= this.fire; aim ||= this.aim; this.clear(); }
    }
    return { fire: latch.step(down, pressed, toggle, mode), aim };
  }
}
