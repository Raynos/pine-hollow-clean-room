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
  if (touch) {
    switch (id) {
      case 'move': return 'Drag on the left of the screen to walk; push to the rim to run';
      case 'mount': return `${ic('mount')} Tap the horseshoe to call, ride or dismount`;
      case 'draw': return `${ic('draw')} Tap the draw button to take your weapon in hand`;
      case 'fire': return fire === 'draw' || fire === 'charge' ? `${ic('fire')} Hold fire to draw, let go to loose` : fire === 'auto' ? `${ic('fire')} Hold fire to keep shooting` : `${ic('fire')} Tap fire to shoot; drag it to aim`;
      case 'aim': return `${ic('aim')} Tap aim to raise your sights; tap again to lower`;
      case 'reload': return `${ic('reload')} Tap reload to fill the magazine`;
      case 'interact': return `${ic('use')} Tap the prompt to use what is in front of you`;
      case 'map': return 'Tap the minimap to open the map';
      case 'bow': return `${ic('fire')} The bow is yours: hold fire to draw, let go to loose. A full draw on the amber hits hardest`;
      case 'dodge': return `${ic('dodge')} Tap dodge to sidestep the way you are moving; a lunge passes through you`;
    }
  }
  switch (id) {
    case 'move': return `${k('W')}${k('A')}${k('S')}${k('D')} to walk &middot; ${k('Shift')} to run &middot; ${k('Space')} to jump`;
    case 'mount': return `${k('H')} to call, ride or dismount · ${k('G')} to cycle riding speed`;
    case 'draw': return `${k('1')} to draw your weapon &middot; ${k('Q')} to put it away`;
    case 'fire': {
      if (fire === 'semi') return `${k('Click')} to fire`;
      if (fire === 'auto') return toggle ? `${k('Click')} to open fire, ${k('Click')} again to stop` : `Hold ${k('Click')} to keep firing`;
      return toggle ? `${k('Click')} to draw, ${k('Click')} again to loose` : `Hold ${k('Click')} to draw, let go to loose`;
    }
    case 'aim': return toggle ? `${k('Right click')} or a two-finger click to raise your sights; again to lower` : `Hold ${k('Right click')} to aim down the sights`;
    case 'reload': return `${k('R')} to reload`;
    case 'interact': return `${k('E')} to use what is in front of you`;
    case 'map': return `${k('M')} opens the map &middot; ${k('J')} the journal &middot; ${k('I')} the bag`;
    case 'bow': return toggle ? `The bow is yours: ${k('Click')} to draw, ${k('Click')} again to loose. A full draw on the amber hits hardest` : `The bow is yours: hold ${k('Click')} to draw, let go to loose. A full draw on the amber hits hardest`;
    case 'dodge': return `${k('X')} to dodge the way you are moving (back with no key held); a lunge passes through you`;
  }
}

export class Hints {
  private readonly el: HTMLElement;
  private readonly seen = new Set<HintId>();
  private readonly queue: HintId[] = [];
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

  update(dt: number, blocked: boolean): void {
    if (this.cur) {
      this.t -= dt;
      if (blocked && this.t > 4) { this.el.classList.remove('on'); this.queue.unshift(this.cur); this.cur = null; this.t = -0.5; return; }   // barely seen: again later
      if (this.t <= 0 || blocked) { this.el.classList.remove('on'); this.seen.add(this.cur); this.save(); this.cur = null; this.t = -0.5; }
      return;
    }
    if (this.t < 0) { this.t += dt; return; }
    if (blocked || !this.queue.length) return;
    this.cur = this.queue.shift()!; this.t = 7;
    this.el.innerHTML = this.text(this.cur); this.el.classList.add('on');
  }

  private save(): void { try { localStorage.setItem(KEY, JSON.stringify([...this.seen])); } catch { /* private mode */ } }
}
