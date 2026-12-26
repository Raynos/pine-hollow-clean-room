// Page init script for media shoots. shoot.mjs registers it before the first
// navigation, so it runs ahead of any game code. It works for any game that
// takes its frame time from the requestAnimationFrame timestamp.
//
// Options: shoot.mjs puts `window.__MEDIA_OPTS = {...}` in front of this file.
//   touch      (default true)  make the page believe it is a touch phone;
//              ?mouse in the URL turns it off for that page, so a desktop take
//              gets the game's own mouse layout, key prompts and quality tier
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
//   - the fast pump (runner.js sets H.fast for a room's fastPump): frames are
//     pumped off a MessageChannel, back to back, instead of waiting for the
//     display's next frame. Frame N is the same simulated time either way;
//     only the wall clock between frames shrinks. H.real = n makes the next n
//     frames real ones (requestAnimationFrame), so a resize or a layout change
//     lands on a rendered frame. H.raf is the real requestAnimationFrame.
//     Under the fast pump, a timer with a delay (setTimeout, setInterval) set
//     by the page runs on the fixed clock too: it fires on the first frame
//     whose time has reached its due time, as it would at 60 Hz, instead of
//     after that much wall clock. A delay of 0 stays a plain task, and so
//     does a timer set while frozen or while real frames are awaited.
(() => {
  const O = Object.assign({ touch: true, seed: 0x2f6e2b1, fresh: true, virtualNow: false }, window.__MEDIA_OPTS || {});

  let mouse = false;
  try { mouse = new URLSearchParams(location.search).has('mouse'); } catch (e) { /* about:blank */ }
  if (O.touch && !mouse) {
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
    /** fast: pump frames off a MessageChannel; real: how many real frames to pump before fast ones again */
    fast: false, real: 0, raf: realRaf,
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

  // timers on the fixed clock, under the fast pump only
  const T = { setTimeout: window.setTimeout.bind(window), clearTimeout: window.clearTimeout.bind(window), setInterval: window.setInterval.bind(window), clearInterval: window.clearInterval.bind(window) };
  const timers = new Map();
  let tid = 1e9;
  const later = (fn, ms, args, every) => { timers.set(++tid, { fn, args, due: H.now() + ms, every }); kick(); return tid; };
  // only while fast frames run: a timer set while frozen, or while real frames are awaited
  // (a frame-rate cap's own setTimeout), must run on the wall clock, or nothing would ever fire it
  const virt = (ms) => H.fast && !H.frozen && H.real <= 0 && ms > 0;
  window.setTimeout = (fn, ms = 0, ...args) => (virt(ms) ? later(fn, ms, args, 0) : T.setTimeout(fn, ms, ...args));
  window.setInterval = (fn, ms = 0, ...args) => (virt(ms) ? later(fn, ms, args, ms) : T.setInterval(fn, ms, ...args));
  window.clearTimeout = (id) => { if (!timers.delete(id)) T.clearTimeout(id); };
  window.clearInterval = (id) => { if (!timers.delete(id)) T.clearInterval(id); };
  const fire = (ts) => {
    if (!timers.size) return;
    const due = [...timers].filter(([, t]) => t.due <= ts).sort((a, b) => a[1].due - b[1].due);
    for (const [id, t] of due) {
      if (!timers.has(id)) continue;
      if (t.every) { t.due += t.every; if (t.due <= ts) t.due = ts + t.every; } else timers.delete(id);
      try { if (typeof t.fn === 'function') t.fn(...t.args); else (0, eval)(String(t.fn)); } catch (e) { console.error(e); }
    }
  };

  let pending = false;
  const pump = (real) => {
    pending = false;
    if (H.frozen) return;
    if (H.t0 === null) H.t0 = real ?? performance.now();
    if (real !== undefined && H.real > 0) H.real--;
    H.frame++;
    const ts = H.now();
    fire(ts);
    const q = H.queue; H.queue = [];
    if (H.pre) { try { H.pre(H.frame); } catch (e) { console.error('media pre', e); } }
    for (const it of q) { try { it.cb(ts); } catch (e) { console.error(e); } }
    if (H.post) { try { H.post(H.frame); } catch (e) { console.error('media post', e); } }
    kick();
  };
  const mc = new MessageChannel();
  mc.port1.onmessage = () => pump();
  const kick = () => {
    // a fixed-clock timer keeps the pump going, as the wall clock would keep running
    if (pending || H.frozen || !(H.queue.length || timers.size)) return;
    pending = true;
    if (H.fast && H.real <= 0) mc.port2.postMessage(0); else realRaf(pump);
  };
  window.requestAnimationFrame = (cb) => { const id = H.nextId++; H.queue.push({ id, cb }); kick(); return id; };
  window.cancelAnimationFrame = (id) => { const i = H.queue.findIndex((it) => it.id === id); if (i >= 0) H.queue.splice(i, 1); };
})();
