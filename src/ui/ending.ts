// The ending: after the Hollow King falls the screen warms to gold, the forest's fate is told in a few
// lines, and the player is handed the zone back to keep wandering.
const CSS = `
.ph-end { position: fixed; inset: 0; z-index: 30; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 0 26px;
  color: #f4e9cf; font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif; opacity: 0; transition: opacity 2.4s ease; pointer-events: auto;
  background: radial-gradient(120% 80% at 50% 30%, rgba(255, 214, 140, 0.5), rgba(40, 26, 8, 0.82) 62%, rgba(8, 7, 4, 0.94)); }
.ph-end.on { opacity: 1; }
.ph-end > * { opacity: 0; transform: translateY(10px); transition: opacity 1.4s ease, transform 1.4s ease; }
.ph-end.on > * { opacity: 1; transform: none; }
.ph-end small { letter-spacing: 0.46em; text-indent: 0.46em; font-size: 11px; color: #e3c27a; text-transform: uppercase; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; transition-delay: 1.2s; }
.ph-end h1 { margin: 14px 0 12px; font-weight: 500; font-size: clamp(34px, 10.5vw, 76px); letter-spacing: 0.08em; line-height: 1.05; text-shadow: 0 2px 30px rgba(0, 0, 0, 0.6), 0 0 70px rgba(255, 210, 130, 0.5); transition-delay: 2s; }
.ph-end i { display: block; width: min(62vw, 420px); height: 1px; background: linear-gradient(90deg, transparent, #e3c27a, transparent); transition-delay: 2.6s; }
.ph-end p { max-width: 520px; margin: 18px 0 0; font-size: 15px; line-height: 1.55; color: #eadfc8; font-style: italic; transition-delay: 3.4s; }
.ph-end p + p { transition-delay: 5.2s; }
.ph-end .st { margin-top: 22px; line-height: 1.9; font-style: normal; font-size: 11px; letter-spacing: 0.24em; text-transform: uppercase; color: #cdb98c; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; transition-delay: 6.6s; }
.ph-end button { margin-top: 30px; min-width: min(70vw, 300px); padding: 15px 22px; background: rgba(16, 14, 9, 0.7); border: 1px solid #c9a55a; color: #f1e6cc; font-family: inherit; font-size: 16px; letter-spacing: 0.16em; text-indent: 0.16em; text-transform: uppercase; touch-action: manipulation; transition-delay: 8s; }
.ph-end button:active { background: rgba(201, 165, 90, 0.25); }
@media (max-height: 520px) { .ph-end h1 { font-size: clamp(28px, 12vh, 52px); margin: 6px 0; } .ph-end p { font-size: 12px; margin-top: 8px; line-height: 1.35; } .ph-end .st { margin-top: 8px; } .ph-end button { margin-top: 12px; padding: 10px 18px; font-size: 13px; } }
`;

export interface EndingStats { level: number; quests: number; legends: number }

/** Shows the ending; resolves when the player chooses to keep playing. */
export function showEnding(stats: EndingStats): Promise<void> {
  if (!document.getElementById('ph-end-css')) { const s = document.createElement('style'); s.id = 'ph-end-css'; s.textContent = CSS; document.head.appendChild(s); }
  const el = document.createElement('div'); el.className = 'ph-end';
  el.innerHTML = `<small>The warden walks the crown again</small><h1>The Heartpine Wakes</h1><i></i>
    <p>Sap runs gold again from root to crown. The forges of Brakkenhold stay lit, and over Silverbough the gloomwings come home to roost.</p>
    <p>The forest remembers its warden.</p>
    <div class="st">Level ${stats.level} &nbsp;·&nbsp; ${stats.quests} tales finished<br>${stats.legends} legends still roam</div>
    <button type="button">Keep wandering</button>`;
  document.body.appendChild(el);
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  return new Promise((done) => {
    el.querySelector('button')!.addEventListener('click', () => { el.classList.remove('on'); el.style.transition = 'opacity 1.2s ease'; setTimeout(() => { el.remove(); done(); }, 1250); });
  });
}
