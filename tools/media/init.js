// Page init script for media shoots. shoot.mjs registers it before the first
// navigation, so it runs ahead of any game code. It works for any game that
// takes its frame time from the requestAnimationFrame timestamp.
//
// Options: shoot.mjs puts `window.__MEDIA_OPTS = {...}` in front of this file.
//   touch      (default true)  make the page believe it is a touch phone
//   seed       (default 0x2f6e2b1) the first Math.random seed
//   fresh      (default true)  clear localStorage and sessionStorage
//   virtualNow (default false) make performance.now() and Date.now() follow
//                              the fixed clock too (timers still do not)
//
// With ?media in the URL it makes the run repeatable:
//   - a fresh save,
//   - a seeded Math.random (mulberry32),
//   - a fixed 60 Hz requestAnimationFrame clock, so the simulation advances
//     the same amount per frame whatever the machine's speed,
//   - window.__media: per-frame hooks (pre, post), freeze(), thaw(), seed(n).
//     freeze() stops the frame pump, so a screenshot shows exactly that frame.
(() => {
  const O = Object.assign({ touch: true, seed: 0x2f6e2b1, fresh: true, virtualNow: false }, window.__MEDIA_OPTS || {});

  if (O.touch) {
    try {
      if (!('ontouchstart' in window)) {
        Object.defineProperty(window, 'ontouchstart', { value: null, writable: true, configurable: true });
      }
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) => {
        const r = mm(q);
        if (/pointer:\s*coarse/.test(q) || /hover:\s*none/.test(q)) {
          return new Proxy(r, { get: (t, k) => (k === 'matches' ? true : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
        }
        return r;
      };
      try { Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5, configurable: true }); } catch (e) { /* read-only */ }
    } catch (e) { /* the adapter can still force touch after load */ }
  }

  let on = false;
  try { on = new URLSearchParams(location.search).has('media'); } catch (e) { /* about:blank */ }
  if (!on || window.__media) return;

  if (O.fresh) {
    try { localStorage.clear(); } catch (e) { /* storage unavailable */ }
    try { sessionStorage.clear(); } catch (e) { /* storage unavailable */ }
  }

  let s = O.seed | 0;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const realRaf = window.requestAnimationFrame.bind(window);
  const H = (window.__media = {
    frame: 0, frozen: false, step: 1000 / 60, t0: null,
    /** called before / after every pumped frame with the frame number */
    pre: null, post: null,
    queue: [], nextId: 1,
    /** the fixed clock's time now, in ms */
    now() { return (H.t0 ?? 0) + H.frame * H.step; },
    seed(n) { s = n | 0; },
    freeze() { H.frozen = true; },
    thaw() { H.frozen = false; kick(); },
  });

  if (O.virtualNow) {
    const realNow = performance.now.bind(performance), realDate = Date.now;
    const d0 = realDate() - realNow();
    performance.now = () => (H.t0 === null ? realNow() : H.now());
    Date.now = () => Math.round(d0 + performance.now());
  }

  let pending = false;
  const pump = (real) => {
    pending = false;
    if (H.frozen) return;
    if (H.t0 === null) H.t0 = real;
    H.frame++;
    const ts = H.now();
    const q = H.queue; H.queue = [];
    if (H.pre) { try { H.pre(H.frame); } catch (e) { console.error('media pre', e); } }
    for (const it of q) { try { it.cb(ts); } catch (e) { console.error(e); } }
    if (H.post) { try { H.post(H.frame); } catch (e) { console.error('media post', e); } }
    kick();
  };
  const kick = () => { if (!pending && !H.frozen && H.queue.length) { pending = true; realRaf(pump); } };
  window.requestAnimationFrame = (cb) => { const id = H.nextId++; H.queue.push({ id, cb }); kick(); return id; };
  window.cancelAnimationFrame = (id) => { const i = H.queue.findIndex((it) => it.id === id); if (i >= 0) H.queue.splice(i, 1); };
})();
