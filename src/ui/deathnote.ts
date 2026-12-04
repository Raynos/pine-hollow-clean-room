// The fall: while the hunter is down the HUD, the name plates and the markers go, and one plain line
// says what happened and where they will wake (docs/REVIEW-R2-INTERIM.md, "Anything broken" 4).
// State and words only; the look is the lead's (hud.css .ph-dead, #ui[data-dead]).
import type { EventBus } from '../game/events';

/** The words for a fall: who brought the hunter down (may be unknown) and where they wake. */
export function deathWords(by: string, wake: string): { title: string; line: string } {
  return { title: 'You have fallen', line: `${by ? `${by} brought you down.` : 'You went down.'} You will wake at ${wake}.` };
}

export class DeathNote {
  private readonly el: HTMLElement;
  private readonly title: HTMLElement;
  private readonly line: HTMLElement;

  /** `fall`: who and where, read when the hunter goes down (Director.fall). */
  constructor(private readonly root: HTMLElement, bus: EventBus, fall: () => { by: string; wake: string } | null) {
    this.el = document.createElement('div');
    this.el.className = 'ph-dead';
    this.el.setAttribute('role', 'status');
    this.el.innerHTML = '<h2 class="serif"></h2><p></p>';
    this.title = this.el.querySelector('h2')!; this.line = this.el.querySelector('p')!;
    root.appendChild(this.el);
    bus.on('playerDied', () => {
      const f = fall(), w = deathWords(f?.by ?? '', f?.wake ?? 'the last safe place');
      this.title.textContent = w.title; this.line.textContent = w.line;
      this.root.toggleAttribute('data-dead', true);
    });
    bus.on('playerRespawn', () => this.root.toggleAttribute('data-dead', false));
  }
}
