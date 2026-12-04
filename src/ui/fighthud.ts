// Lane D stage 2 HUD pieces, kept out of hud.ts: the dodge (touch button and cooldown) and the
// edge arrows that warn of a strike from off screen. Plain working versions: the lead owns the look.
// Styles live in the <style> this module adds (class names start ph-f-).
import type { Input } from '../core/input';
import type { Fight } from '../game/fight';
import type { EventBus } from '../game/events';
import type { Hints } from './hints';
import { icon } from './icons';

const CSS = `
.ph-f-cd { position: absolute; left: 50%; top: 50%; width: 34px; height: 4px; margin: 26px 0 0 -17px; border-radius: 2px; background: rgba(0,0,0,0.35); opacity: 0; transition: opacity 0.2s; pointer-events: none; }
.ph-f-cd i { position: absolute; inset: 0; border-radius: 2px; background: rgba(227,194,122,0.85); transform-origin: left; }
.ph-f-cd.on { opacity: 1; }
.ph-btn.dodge { width: 50px; height: 50px; }
#ui[data-layout="portrait"] .ph-btn.dodge { right: calc(150px + var(--sr)); bottom: calc(196px + var(--sb)); }
#ui[data-layout="landscape"] .ph-btn.dodge { right: calc(186px + var(--sr)); bottom: calc(130px + var(--sb)); }
.ph-f-edge { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; opacity: 0; }
.ph-f-edge::before { content: ""; position: absolute; left: -11px; top: -5px; width: 22px; height: 22px; box-sizing: border-box; border-left: 4px solid #ff5d48; border-top: 4px solid #ff5d48; border-radius: 2px; transform: rotate(45deg); filter: drop-shadow(0 0 5px rgba(255,60,30,0.85)) drop-shadow(0 1px 1px rgba(0,0,0,0.6)); }   /* a chevron, pointing up before the element turns */
.ph-f-edge.on { opacity: 1; animation: ph-f-pulse 0.3s ease-in-out infinite alternate; }
.ph-f-card { position: absolute; left: 50%; top: 22%; transform: translateX(-50%); text-align: center; opacity: 0; transition: opacity 0.4s; pointer-events: none; text-shadow: 0 2px 6px #000; }
.ph-f-card.on { opacity: 1; }
.ph-f-card b { display: block; font-family: var(--serif); font-size: 30px; color: var(--legend, #ffb648); letter-spacing: 0.04em; }
.ph-f-card small { display: block; font-size: 12px; letter-spacing: 0.16em; text-transform: uppercase; color: #e8e0cc; }
/* con colours (game/con.ts): the level number on a creature's plate */
.ph-plate.con-grey .nm small { color: #9a9a92; } .ph-plate.con-green .nm small { color: #7fd36a; }
.ph-plate.con-white .nm small { color: #f2eee2; } .ph-plate.con-yellow .nm small { color: #ffd84a; }
.ph-plate.con-orange .nm small { color: #ff9a3a; } .ph-plate.con-red .nm small { color: #ff4a3a; font-weight: 700; }
@keyframes ph-f-pulse { from { filter: brightness(0.8); } to { filter: brightness(1.4); } }
`;

const el = (tag: string, cls: string, parent: HTMLElement, html = ''): HTMLElement => {
  const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; parent.appendChild(e); return e;
};

export class FightHud {
  private readonly cd: HTMLElement; private readonly cdFill: HTMLElement;
  private readonly btnCd: HTMLElement | null = null;
  private readonly edges: HTMLElement[] = [];
  private last = -1;

  constructor(root: HTMLElement, private readonly fight: Fight, input: Input, bus: EventBus, hints?: Hints) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    this.cd = el('div', 'ph-f-cd', root); this.cdFill = el('i', '', this.cd);
    const touch = root.querySelector('.ph-touch') as HTMLElement | null;
    if (touch) {
      const b = el('div', 'ph-btn dodge', touch, icon('dodge'));
      this.btnCd = el('div', 'cd', b);
      let id = -1;
      b.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (id >= 0) return; id = ev.pointerId; b.classList.add('down'); input.setButton('dodge', true); });
      const up = (ev: PointerEvent) => { if (ev.pointerId !== id) return; id = -1; b.classList.remove('down'); input.setButton('dodge', false); };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    }
    for (let i = 0; i < 4; i++) this.edges.push(el('div', 'ph-f-edge', root));
    // a legend's entrance: its name and title; its trick: a line under them
    const card = el('div', 'ph-f-card', root, '<b></b><small></small>');
    let hideT = 0;
    const show = (b: string, sm: string) => { card.querySelector('b')!.textContent = b; card.querySelector('small')!.textContent = sm; card.classList.add('on'); clearTimeout(hideT); hideT = window.setTimeout(() => card.classList.remove('on'), 2800); };
    bus.on('legendEntrance', ({ name, title }) => show(name, title));
    bus.on('legendTrick', ({ say }) => show('', say));
    // the dodge hint: when a creature first strikes at the hunter; done on the first dodge
    if (hints) { bus.on('enemyAttack', () => hints.want('dodge')); bus.on('dodge', () => hints.done('dodge')); }
  }

  /**
   * Per frame. `warns`: strikes about to land that the camera cannot see, as screen-edge points
   * (sx, sy in px from the top-left, angle in radians, 0 = pointing up), from fight.edgeWarnings().
   */
  update(warns: readonly { sx: number; sy: number; ang: number }[] = []): void {
    const k = this.fight.dodge.cdK;
    const q = Math.round(k * 40);
    if (q !== this.last) {
      this.last = q;
      this.cd.classList.toggle('on', k > 0);
      this.cdFill.style.transform = `scaleX(${(1 - k).toFixed(3)})`;
      if (this.btnCd) this.btnCd.style.transform = `scaleY(${k.toFixed(3)})`;
    }
    for (let i = 0; i < this.edges.length; i++) {
      const e = this.edges[i], w = warns[i];
      if (!w) { if (e.classList.contains('on')) e.classList.remove('on'); continue; }
      e.classList.add('on');
      e.style.transform = `translate(${w.sx.toFixed(1)}px, ${w.sy.toFixed(1)}px) rotate(${w.ang.toFixed(3)}rad)`;
    }
  }
}
