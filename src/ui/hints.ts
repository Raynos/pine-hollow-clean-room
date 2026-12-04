// Hints shown once: the first time each control matters, one line in one slot, then never again
// (remembered per browser). Replaces the permanent key list the desktop HUD used to carry. The text
// fits the device: key caps on desktop, gestures and the button's own icon on touch.
import { icon } from './icons';

export type HintId = 'move' | 'draw' | 'fire' | 'aim' | 'reload' | 'interact' | 'map' | 'mount' | 'bow' | 'dodge';
export type FireKind = 'draw' | 'charge' | 'auto' | 'semi';
const KEY = 'ph.hints';
const ORDER: HintId[] = ['mount', 'move', 'interact', 'draw', 'fire', 'aim', 'reload', 'map', 'bow', 'dodge'];

const k = (s: string): string => `<kbd>${s}</kbd>`;
const ic = (id: string): string => `<i class="ic">${icon(id)}</i>`;

/** The text of a hint. `touch` picks gestures over keys; `toggle` is the desktop click-to-switch mode. */
export function hintText(id: HintId, touch: boolean, toggle: boolean, fire: FireKind = 'draw'): string {
  // lane R: six words or fewer; the keys and icons say the rest
  if (touch) {
    switch (id) {
      case 'move': return 'Drag the left side to walk';
      case 'mount': return `${ic('mount')} Tap to call or ride`;
      case 'draw': return `${ic('draw')} Tap to draw`;
      case 'fire': return fire === 'draw' || fire === 'charge' ? `${ic('fire')} Hold to draw, release to loose` : fire === 'auto' ? `${ic('fire')} Hold to keep shooting` : `${ic('fire')} Tap to shoot`;
      case 'aim': return `${ic('aim')} Tap to aim`;
      case 'reload': return `${ic('reload')} Tap to reload`;
      case 'interact': return `${ic('use')} Tap the prompt to use`;
      case 'map': return 'Tap the minimap for the map';
      case 'bow': return `${ic('fire')} A full draw hits hardest`;
      case 'dodge': return `${ic('dodge')} Tap to sidestep`;
    }
  }
  switch (id) {
    case 'move': return `${k('W')}${k('A')}${k('S')}${k('D')} walk &middot; ${k('Shift')} run &middot; ${k('Space')} jump`;
    case 'mount': return `${k('H')} ride &middot; ${k('G')} pace`;
    case 'draw': return `${k('1')} draw &middot; ${k('Q')} put away`;
    case 'fire': {
      if (fire === 'semi') return `${k('Click')} to fire`;
      if (fire === 'auto') return toggle ? `${k('Click')} to fire, again to stop` : `Hold ${k('Click')} to fire`;
      return toggle ? `${k('Click')} to draw, again to loose` : `Hold ${k('Click')}, let go to loose`;
    }
    case 'aim': return toggle ? `${k('Right click')} to aim` : `Hold ${k('Right click')} to aim`;
    case 'reload': return `${k('R')} to reload`;
    case 'interact': return `${k('E')} to use`;
    case 'map': return `${k('M')} map &middot; ${k('J')} journal &middot; ${k('I')} bag`;
    case 'bow': return 'A full draw hits hardest';
    case 'dodge': return `${k('X')} to dodge`;
  }
}

export class Hints {
  private readonly el: HTMLElement;
  private readonly seen = new Set<HintId>();
  private readonly queue: HintId[] = []; private readonly again = new Set<HintId>();
  private cur: HintId | null = null; private t = 0;

  constructor(root: HTMLElement, private readonly text: (id: HintId) => string) {
    this.el = document.createElement('div'); this.el.className = 'ph-hint'; root.appendChild(this.el);
    try { const raw = localStorage.getItem(KEY); if (raw) for (const id of JSON.parse(raw) as HintId[]) if (ORDER.includes(id)) this.seen.add(id); } catch { /* none */ }
  }

  /** Ask for a hint; it shows once, in turn, unless it was seen before. */
  want(id: HintId): void {
    if (this.seen.has(id) || this.cur === id || this.queue.includes(id)) return;
    this.queue.push(id); this.queue.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));   // walking before maps
  }
  /** The player did the thing: never show it (again). */
  done(id: HintId): void {
    if (this.seen.has(id)) return;
    this.seen.add(id); this.save();
    const i = this.queue.indexOf(id); if (i >= 0) this.queue.splice(i, 1);
    if (this.cur === id) this.t = Math.min(this.t, 0.6);
  }
  has(id: HintId): boolean { return this.seen.has(id); }
  get showing(): HintId | null { return this.cur; }
  /** Forget every hint (new game). */
  reset(): void { this.seen.clear(); this.save(); }

  refresh(): void { if (this.cur) this.el.innerHTML = this.text(this.cur); }

  /**
   * `blocked`: the HUD is hidden or taken (talk, a menu, the fall); a hint showing is taken down.
   * `busy`: a prompt or a blow just taken; no new hint starts, but one showing stays up. A hint taken
   * down by a blow came back after the fight, so "X to dodge" showed twice (docs/REVIEW-R3-INTERIM.md).
   */
  update(dt: number, blocked: boolean, busy = false): void {
    const display = blocked ? 'none' : '';
    if (this.el.style.display !== display) this.el.style.display = display;
    if (this.cur) {
      this.t -= dt;
      // barely seen (under two of its five seconds): again later, but only once
      if (blocked && this.t > 3 && !this.again.has(this.cur)) { this.again.add(this.cur); this.el.classList.remove('on'); this.queue.unshift(this.cur); this.cur = null; this.t = -0.5; return; }
      if (this.t <= 0 || blocked) { this.el.classList.remove('on'); this.seen.add(this.cur); this.save(); this.cur = null; this.t = -0.5; }
      return;
    }
    if (this.t < 0) { this.t += dt; return; }
    if (blocked || busy || !this.queue.length) return;
    this.cur = this.queue.shift()!; this.t = 5;
    this.el.innerHTML = this.text(this.cur); this.el.classList.add('on');
  }

  private save(): void { try { localStorage.setItem(KEY, JSON.stringify([...this.seen])); } catch { /* private mode */ } }
}
