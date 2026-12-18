// The trailer's title card, in the page (after trailer/capture.js): the
// game's name over a slow camera move the adapter stages
// (adapter.trailer.cardScene). The logo is page markup, so the card is
// recorded as screenshots, one per frame: its CSS animations are paused and
// set by hand every frame, so the motion stays at 30 fps at any speed.
// Restyle .tcard here to match the game's own title screen.
//
//   CARD.setup()   stage the scene and the logo; CARD.status: running, ready, error
//                  (a promise, resolved when it is ready or failed)
//   CARD.step(i)   advance to frame i (two 60 Hz steps a frame) and pose the
//                  logo; CARD.status: stepping, ready (a promise of it)
(() => {
  const H = window.__media, M = window.MEDIA, A = window.MEDIA_ADAPTER, T = window.TRAILER;
  const W = (A.trailer && A.trailer.card) || { title: 'THE GAME', sub: '', end: '' };
  const esc = (s) => String(s || '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const C = (window.CARD = {
    status: 'idle', error: '', frame: 0, anims: [],
    /** resolves when the card is ready (or failed); CARD.status says which */
    async setup() {
      C.status = 'running';
      try {
        await T.boot({ card: true });
        if (A.trailer.hud) A.trailer.hud(false);
        await A.trailer.cardScene(M, A);
        // a card may bring its own title markup (W.html, a promise of HTML) and style (W.css);
        // W.flash false drops the white flash, which reads as a flat white frame in a cut
        const titleHtml = W.html ? await W.html() : `<div class="tc-title">${esc(W.title)}</div>`;
        const css = document.createElement('style');
        css.textContent = '.tcard{position:fixed;inset:0;z-index:99999;pointer-events:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;font-family:system-ui,sans-serif;color:#fff;text-align:center}'
          + ' .tcard .tc-title{font-size:clamp(44px,11vw,120px);font-weight:900;letter-spacing:.04em;text-shadow:0 4px 18px #000a;animation:tc-in .5s cubic-bezier(.2,1.4,.4,1) both}'
          + ' .tcard .tc-sub{font-size:clamp(14px,2.4vw,24px);font-weight:700;letter-spacing:.2em;text-transform:uppercase;opacity:.9;animation:tc-fade .8s .3s both}'
          + ' .tcard .tc-end{font-size:clamp(12px,1.9vw,17px);font-weight:800;letter-spacing:.3em;text-transform:uppercase;animation:tc-fade .8s .6s both}'
          + ' .tcard .tc-flash{position:absolute;inset:0;background:#fff;animation:tc-flash .5s ease-out both}'
          + ' @keyframes tc-flash{0%{opacity:1}100%{opacity:0}}'
          + ' @keyframes tc-in{0%{transform:scale(1.35);opacity:0}35%{opacity:1}100%{transform:scale(1);opacity:1}}'
          + ' @keyframes tc-fade{0%{opacity:0}100%{opacity:.95}}' + (W.css || '');
        document.head.appendChild(css);
        const root = document.createElement('div'); root.className = 'tcard';
        root.innerHTML = `${titleHtml}<div class="tc-sub">${esc(W.sub)}</div><div class="tc-end">${esc(W.end)}</div>${W.flash === false ? '' : '<div class="tc-flash"></div>'}`;
        document.body.appendChild(root);
        await M.secs(0.5);
        H.freeze();
        C.anims = document.getAnimations().filter((a) => root.contains(a.effect && a.effect.target));
        for (const a of C.anims) a.pause();
        C.frame = 0; C.pose(0);
        C.status = 'ready';
      } catch (e) { C.status = 'error'; C.error = String((e && e.stack) || e); }
    },
    /** every logo animation at time t (ms) */
    pose(f) { const t = (f / 30) * 1000; for (const a of C.anims) a.currentTime = t; },
    /** resolves when frame i is posed (CARD.status back to ready) */
    step(i) {
      C.status = 'stepping';
      const target = H.frame + 2 * Math.max(0, i - C.frame);
      C.frame = i;
      return new Promise((resolve) => {
        // requestAnimationFrame is the frozen pump here: wait for the style change on a timer
        const done = () => { C.pose(i); setTimeout(() => { C.status = 'ready'; resolve(i); }, 40); };
        if (H.frame >= target) { done(); return; }
        H.post = ((post) => (f) => { post(f); if (H.frame >= target) { H.freeze(); H.post = post; done(); } })(H.post);
        H.thaw();
      });
    },
  });
})();
