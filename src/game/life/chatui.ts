// The hunters' horn-talk panel (lane F step 5). A small panel on the left: the last few calls and two
// or three quick replies. Open on a desktop, folded to a small tab on a phone (a tap opens it).
// Desktop keys for the replies: T, Y, U (free in src/core/input.ts). Lane R: the panel shows when
// someone calls or the player opens it, and fades after QUIET seconds with nothing new; while it is
// faded a reply key only wakes it (on a phone its tab stays, dim, to be tapped). Plain styling, for the lead to
// restyle: the CSS is here, scoped under .lf-chat.
import type { Chat } from './chat';
import { REPLY, type ReplyId } from './lines';

const KEYS = ['KeyT', 'KeyY', 'KeyU'], CAPS = ['T', 'Y', 'U'];
/** seconds the panel stays with nothing new before it fades (lane R) */
export const QUIET = 10;
const CSS = `
.lf-chat{position:absolute;left:14px;top:38%;width:300px;font:13px/1.35 system-ui,sans-serif;color:#efe6d0;pointer-events:auto;z-index:5}
.lf-chat .lf-head{display:flex;align-items:center;gap:6px;background:rgba(16,14,10,.72);border:1px solid rgba(230,200,140,.28);border-radius:6px;padding:4px 9px;color:#e8cf98;font:600 11px/1.4 system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;cursor:pointer}
.lf-chat .lf-n{background:#c8572e;color:#fff;border-radius:9px;padding:0 6px;font-size:11px;letter-spacing:0}
.lf-chat .lf-n:empty{display:none}
.lf-chat .lf-body{margin-top:4px;background:rgba(16,14,10,.55);border-radius:6px;padding:6px 8px}
.lf-chat:not(.open) .lf-body{display:none}
.lf-chat .lf-log p{margin:0 0 4px}
.lf-chat .lf-log b{color:#cfe3a8;font-weight:600}
.lf-chat .lf-log .me b{color:#e8cf98}
.lf-chat .lf-log .old{opacity:.6}
.lf-chat .lf-rep{display:flex;gap:6px;flex-wrap:wrap;margin-top:4px}
.lf-chat .lf-rep button{background:rgba(60,50,30,.85);color:#f3e6c4;border:1px solid rgba(230,200,140,.4);border-radius:5px;padding:4px 8px;font:12px system-ui,sans-serif;cursor:pointer}
.lf-chat .lf-rep button kbd{font:600 10px system-ui;color:#e8cf98;margin-right:5px}
.lf-chat .lf-rep button.down{background:rgba(120,90,40,.95)}
/* portrait: under the zone band and the reward card, which ran over it at 31% */
[data-layout=portrait] .lf-chat{top:47%;left:10px;width:62%}
[data-layout=landscape] .lf-chat{top:46%;left:10px;width:34%}
.lf-chat{transition:opacity .8s}
.lf-chat.quiet{opacity:0;pointer-events:none}
.lf-chat.quiet .lf-body{display:none}
[data-layout=portrait] .lf-chat.quiet,[data-layout=landscape] .lf-chat.quiet{opacity:.55;pointer-events:auto}
.lf-chat.empty{display:none}
[data-layout=portrait] .lf-chat .lf-rep button kbd,[data-layout=landscape] .lf-chat .lf-rep button kbd{display:none}
`;

export class ChatUI {
  readonly el: HTMLDivElement;
  private readonly log: HTMLDivElement; private readonly rep: HTMLDivElement; private readonly badge: HTMLSpanElement;
  private shown = -1; private seen = 0; private open: boolean; private repKey = '';
  /** lane R: when something last happened on the horn (ms; -inf: nothing yet, so a new game starts clean) */
  private act = -Infinity; private msgN = -1; private quiet = true;
  private wake(): void { this.act = performance.now(); }

  constructor(root: HTMLElement, private readonly chat: Chat, phone: boolean, private readonly blocked: () => boolean) {
    if (!document.getElementById('lf-chat-css')) { const s = document.createElement('style'); s.id = 'lf-chat-css'; s.textContent = CSS; document.head.appendChild(s); }
    const el = this.el = document.createElement('div'); el.className = 'lf-chat';
    el.innerHTML = '<div class="lf-head">Hunters\' horn <span class="lf-n"></span></div><div class="lf-body"><div class="lf-log"></div><div class="lf-rep"></div></div>';
    root.appendChild(el);
    this.log = el.querySelector('.lf-log')!; this.rep = el.querySelector('.lf-rep')!; this.badge = el.querySelector('.lf-n')!;
    this.open = false; el.classList.add('quiet', 'empty');
    const head = el.querySelector<HTMLElement>('.lf-head')!;
    head.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.toggle(); });
    // keep taps on the panel from reaching the game
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); this.wake(); });
    addEventListener('keydown', (e) => {
      if (this.blocked() || e.repeat) return;
      const i = KEYS.indexOf(e.code); if (i < 0) return;
      const r = this.chat.replies[i]; if (!r) return;
      e.preventDefault();
      if (this.quiet) { this.wake(); return; }   // faded: the key brings it back first, it sends nothing unseen
      this.wake(); this.send(r);
    });
  }

  toggle(): void { this.wake(); this.open = !this.open; this.el.classList.toggle('open', this.open); if (this.open) this.seen = this.chat.msgs.at(-1)?.n ?? 0; this.badge.textContent = ''; }

  private send(r: ReplyId): void { this.chat.reply(r); }

  /** Per frame (cheap: rebuilds only on change). */
  update(hidden: boolean): void {
    this.el.style.display = hidden ? 'none' : '';
    if (hidden) return;
    const c = this.chat;
    const n = c.msgs.at(-1)?.n ?? 0;
    if (n !== this.msgN) { if (this.msgN >= 0 && c.msgs.at(-1)?.from) {
      this.wake(); this.open = true; this.el.classList.add('open');
    } this.msgN = n; }
    const q = performance.now() - this.act > QUIET * 1000;
    if (q !== this.quiet) { this.quiet = q; this.el.classList.toggle('quiet', q);
      if (q) { this.open = false; this.el.classList.remove('open'); } }
    if (c.version !== this.shown) {
      this.shown = c.version;
      // nothing called yet: no tab at all (a phone showed an empty "Hunters' horn" box from the start)
      this.el.classList.toggle('empty', !c.msgs.length);
      const last = c.msgs.slice(-5);
      this.log.innerHTML = last.map((m, i) => `<p class="${m.from ? '' : 'me'} ${i < last.length - 2 ? 'old' : ''}"><b>${esc(m.name)}:</b> ${esc(m.text)}</p>`).join('');
      const newest = c.msgs.at(-1)?.n ?? 0;
      if (this.open) this.seen = newest;
      else { const unread = c.msgs.filter((m) => m.n > this.seen && m.from).length; this.badge.textContent = unread ? String(unread) : ''; }
    }
    const reps = c.replies, key = reps.join(',');
    if (key !== this.repKey) {
      this.repKey = key; this.rep.innerHTML = '';
      reps.forEach((r, i) => {
        const b = document.createElement('button'); b.innerHTML = `<kbd>${CAPS[i]}</kbd>${esc(REPLY[r])}`;
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.classList.add('down'); this.send(r); setTimeout(() => b.classList.remove('down'), 150); });
        this.rep.appendChild(b);
      });
    }
  }
}

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
