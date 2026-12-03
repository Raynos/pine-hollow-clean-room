// The in-page runner for media shoots. shoot.mjs injects it after the page
// has loaded, then the room's adapter.js, any extra scene files the adapter
// lists, then shots.js and clips.js. It runs on the fixed clock of init.js.
//
// It knows nothing about the game: every game verb goes through the adapter
// (window.MEDIA_ADAPTER, see adapter.template.js). Shots and clips get two
// arguments in setup(M, A), act(M, A) and each(M, A):
//   M  this runner: time (frames, secs, until, freezeWhen), the camera hold
//      (cam, camFree), the view being shot (M.v: 'p', 'l' or 'd') and its
//      lens (M.lens), notes
//   A  the room's adapter: place, spawn, clear, god, hour, weather, panels...
//
//   MEDIA.start(id, v, opts)  stage a still or a clip; MEDIA.status turns 'done'
//                       (frozen) or 'error'. MEDIA.done is a promise of that
//                       status (shoot.mjs awaits it), MEDIA.ready one that
//                       resolves once the game reports ready (the bench's
//                       split); MEDIA.phase is 'boot', 'stage' or the status
//   MEDIA.act()         start a clip's action (it runs as frames are stepped)
//   MEDIA.step(n)       thaw for n simulation frames, then freeze again;
//                       resolves when frozen
//   MEDIA.reframe(v, w, h)  (sameStage) the staged still, in view v: the
//                       viewport is already w x h. Lays the HUD out for v,
//                       re-resolves the camera hold for v, runs a few real
//                       frames and freezes. Resolves 'done', or 'restage: <why>'
//                       when the shot's setup depends on the view (it read M.v,
//                       a lens that differs per view, or the window's size from
//                       shots.js), so the shooter stages it afresh instead.
//
// opts (shoot.mjs, from the adapter's sameStage and fastPump):
//   same   watch the setup for reads of the view (see reframe)
//   fast   pump staging frames back to back (init.js H.fast), with `real`
//          real frames after every layout change and before the freeze
(() => {
  const H = window.__media;
  if (!H) throw new Error('init.js is missing: open the page with ?media through shoot.mjs');
  const M = (window.MEDIA = {
    status: 'idle', error: '', notes: [], sets: {}, shots: [], clips: [],
    phase: 'idle', ready: null, done: null, _ready() {},
    cur: null, hold: null, acting: false, actDone: false, _v: 'p',
    get A() { return window.MEDIA_ADAPTER; },
    /** the view being shot; a setup that reads it is staged afresh per view under sameStage */
    get v() { M._see('M.v'); return M._v; },
    set v(x) { M._v = x; },

    // ---- view dependence (sameStage): what the setup read of the view ----
    _opts: {}, _track: false, _quiet: 0, _dep: '', _raw: null,
    /** note that the setup read the view (outside the per-frame hooks, which re-run per view) */
    _see(what) { if (M._track && !M._quiet && !M._dep) M._dep = what; },
    /** reads of the window's size or media queries from shots.js and clips.js (their scripts are named media-shots.js) */
    _trapView() {
      if (M._trapped) return;
      M._trapped = true;
      const fromShots = () => M._track && !M._quiet && !M._dep && /media-shots\.js/.test(new Error().stack || '');
      for (const k of ['innerWidth', 'innerHeight', 'outerWidth', 'outerHeight', 'visualViewport', 'devicePixelRatio', 'orientation']) {
        let o = window, d;
        while (o && !(d = Object.getOwnPropertyDescriptor(o, k))) o = Object.getPrototypeOf(o);
        if (!d || !d.get || !d.configurable) continue;
        try {
          Object.defineProperty(window, k, { configurable: true, enumerable: d.enumerable, set: d.set, get() { if (fromShots()) M._dep = k; return d.get.call(this); } });
        } catch (e) { /* left alone */ }
      }
      const mm = window.matchMedia;
      window.matchMedia = function (q) { if (fromShots()) M._dep = 'matchMedia'; return mm.call(this, q); };
    },

    // ---- time (all in simulation frames of the fixed 60 Hz clock) ----
    _waiters: [],
    /** resolve after n pumped frames */
    frames(n) {
      return new Promise((resolve) => {
        const end = H.frame + n;
        M._waiters.push(() => (H.frame >= end ? (resolve(), true) : false));
      });
    },
    /** seconds of simulated time */
    secs(s) { return M.frames(Math.round(s * 60)); },
    /** resolve true when pred() holds (checked after each frame), false on timeout */
    until(pred, maxFrames = 900) {
      return new Promise((resolve) => {
        const end = H.frame + maxFrames;
        M._waiters.push(() => {
          let ok = false;
          try { ok = !!pred(); } catch (e) { ok = false; }
          if (ok) { resolve(true); return true; }
          if (H.frame >= end) { M.note('until() timed out'); resolve(false); return true; }
          return false;
        });
      });
    },
    /** like until(), but freezes the frame pump on the very frame pred() turns true */
    freezeWhen(pred, maxFrames = 900) {
      return new Promise((resolve) => {
        const end = H.frame + maxFrames;
        M._waiters.push(() => {
          let ok = false;
          try { ok = !!pred(); } catch (e) { ok = false; }
          if (ok || H.frame >= end) { if (!ok) M.note('freezeWhen() timed out'); H.freeze(); resolve(ok); return true; }
          return false;
        });
      });
    },

    // ---- lens and camera hold ----
    /**
     * A lens for the view being shot. A still is shot in portrait, landscape
     * and desktop, and a lens framed for a tall phone can show the map's edge,
     * or lose its subject, on a wide screen. So any lens object (a camera
     * hold, a vista's options) may carry per-view overrides under p, l and d:
     *   M.lens({ pitch: 0.1, zoom: 1.2, d: { zoom: 1.8 }, l: { fov: 50 } })
     * gives { pitch: 0.1, zoom: 1.8 } in desktop. The shot item's own
     * `lens: { d: {...} }` is laid on last, so a take can be fixed in shots.js
     * without touching its setup. Shallow: an override replaces a whole key.
     */
    lens(o = {}) {
      if (M._track && !M._quiet && !M._dep) {
        // a lens that is the same in every view does not tie the setup to the view
        const k = (x) => JSON.stringify(x, (_, y) => (typeof y === 'function' ? String(y) : y));
        const r = ['p', 'l', 'd'].map((v) => k(M._lensFor(o, v)));
        if (r[0] !== r[1] || r[1] !== r[2]) M._see('M.lens');
      }
      return M._lensFor(o, M._v);
    },
    _lensFor(o, v) {
      const { p, l, d, ...base } = o || {};
      const per = { p, l, d }[v] || {};
      return { ...base, ...per, ...((M.cur && M.cur.lens && M.cur.lens[v]) || {}) };
    },
    /** a hold resolved for view v (the same object when nothing in it, or the item's lens, is per view) */
    _holdFor(hold, v) {
      const perView = hold && typeof hold === 'object' && ('p' in hold || 'l' in hold || 'd' in hold || (M.cur && M.cur.lens && M.cur.lens[v]));
      return perView ? M._lensFor(hold, v) : hold;
    },
    /**
     * Hold the camera. `hold` is whatever the adapter's camera() understands
     * (for an orbit camera: { yaw, pitch, zoom }), with any per-view
     * overrides (see lens); camera() gets it resolved for the view. It is
     * applied now and again before every frame until camFree().
     */
    cam(hold) {
      // a hold with nothing per view stays the same object, so a shot that
      // keeps its hold and moves it each frame still moves the camera; the
      // hold as given is kept, so reframe() can resolve it for another view
      M._raw = hold;
      M.hold = M._holdFor(hold, M._v);
      M.A.camera(M.hold, true);
    },
    camFree() { M.hold = null; M._raw = null; if (M.A.cameraFree) M.A.cameraFree(); },

    note(s) { M.notes.push(String(s)); },

    // ---- runner ----
    find(id) { return M.shots.find((s) => s.id === id) || M.clips.find((s) => s.id === id); },
    /** a borrowed scene from a set the adapter injected: 'set:name' */
    borrowed(ref) {
      const [set, name] = ref.split(':');
      const s = (M.sets[set] || []).find((x) => x.name === name || x.id === name);
      if (!s) throw new Error('no borrowed scene ' + ref);
      return s;
    },
    view(v) {
      M.A.layout(v);
      // a layout change lands on a rendered frame: give it real ones
      if (H.fast) H.real = Math.max(H.real, M._opts.real ?? 3);
    },
    start(id, v, opts) {
      M.status = 'running'; M.error = ''; M.notes = []; M.phase = 'boot';
      let ready;
      M.ready = new Promise((r) => { ready = r; });
      M._ready = () => { M.phase = 'stage'; ready(true); };
      M.done = M.run(id, v, opts).then(
        () => { M.status = 'done'; },
        (e) => { M.status = 'error'; M.error = String((e && e.stack) || e); H.freeze(); },
      ).then(() => { M.phase = M.status; ready(false); return M.status; });
      return 'started';
    },
    async run(id, v, opts = {}) {
      const A = M.A;
      if (!A) throw new Error('no adapter: tools/media/adapter.js did not load');
      const item = M.find(id);
      if (!item) throw new Error('no such media item: ' + id);
      const base = item.use ? M.borrowed(item.use) : null;
      M.cur = item; M.hold = null; M._raw = null; M.acting = false; M.actDone = false; M._v = v || 'p';
      M._opts = opts || {}; M._track = false; M._dep = ''; M._quiet = 0;
      if (M._opts.same) M._trapView();
      // the per-frame hooks re-run in every view, so what they read of the view is no tie
      H.pre = (f) => {
        if (!A.ready(item)) return;
        M._quiet++;
        try {
          if (M.hold) { try { A.camera(M.hold, false); } catch (e) { /* camera not built yet */ } }
          if (A.pre) { try { A.pre(f); } catch (e) { /* per-frame adapter hook */ } }
          if (M.cur && M.cur.each) { try { M.cur.each(M, A); } catch (e) { /* per-frame hold */ } }
        } finally { M._quiet--; }
      };
      H.post = (f) => {
        M._quiet++;
        try {
          if (H.fast) M._cssClock(f);
          if (A.post) { try { A.post(f, M.hold); } catch (e) { /* per-frame adapter hook */ } }
          const w = M._waiters;
          for (let i = w.length - 1; i >= 0; i--) if (w[i]()) w.splice(i, 1);
          if (M._stopAt && H.frame >= M._stopAt) { M._stopAt = 0; H.freeze(); const r = M._stepped; M._stepped = null; if (r) r(); }
        } finally { M._quiet--; }
      };
      if (!(await M.until(() => A.ready(item), 3600))) throw new Error('the game never reported ready (adapter.ready)');
      M._ready();
      // a shot with fastPump: false stages at the display's pace, as without the option
      if (M._opts.fast && item.fastPump !== false) {
        // from here on, frames back to back; a resize (the game's own, or ours) gets real frames
        H.fast = true;
        if (!M._onResize) { M._onResize = () => { if (H.fast) H.real = Math.max(H.real, M._opts.real ?? 3); }; addEventListener('resize', M._onResize); }
      }
      M.view(v || 'p');
      M._track = !!M._opts.same;
      await A.freshStart(item, v || 'p', M);
      if ((item.env ?? base?.env) !== false) {
        const d = A.defaults || {};
        const hour = item.hour ?? base?.hour ?? d.hour, weather = item.weather ?? base?.weather ?? d.weather;
        if (hour !== undefined && A.hour) await A.hour(hour);
        if (weather !== undefined && A.weather) await A.weather(weather);
        if (A.settle) await A.settle();
      }
      H.seed(1000 + (item.seed ?? 7));
      if (base) await base.setup(M, A);
      if (item.setup) await item.setup.call(item, M, A);
      if (A.afterSetup) await A.afterSetup(item, v || 'p', M);
      M._track = false;
      if (!H.frozen) {
        // the last frames before the shot are real ones, so the canvas and the HUD have settled
        if (H.fast) H.real = Math.max(H.real, 2);
        await M.frames(2);
        H.freeze();
      }
      M.pauseCss();
    },
    /** sameStage: called before the viewport changes, so reframe() can wait for its resize event */
    armResize() {
      M._resized = false;
      if (!M._rzOn) { M._rzOn = true; addEventListener('resize', () => { M._resized = true; }); }
      return true;
    },
    /** sameStage: the staged still, in view v (the viewport already w x h); see the top */
    async reframe(v, w, h, frames = 4) {
      const c = M.cur;
      if (!c || M.status !== 'done') return 'restage: nothing staged';
      if (c.restage) return 'restage: the shot sets restage';
      if (M._dep) return 'restage: its setup reads ' + M._dep;
      // the new viewport's resize event fires on a rendered frame, and under load not the
      // first one: wait for it (frozen, so the game does not step; at most 30 frames), and
      // one frame more, so the game's own resize handlers have run before the layout below
      for (let i = 0; i < 30 && (i < 1 || !M._resized || innerWidth !== w || innerHeight !== h); i++) await new Promise((r) => H.raf(r));
      await new Promise((r) => H.raf(r));
      if (innerWidth !== w || innerHeight !== h) return `restage: the viewport stayed ${innerWidth}x${innerHeight}`;
      M._v = v;
      M.view(v);
      if (M._raw) { M.hold = M._holdFor(M._raw, v); try { M.A.camera(M.hold, true); } catch (e) { /* camera gone */ } }
      // the game's own per-view state a fresh stage would have (adapter.reframe, optional)
      if (M.A.reframe) await M.A.reframe(v, M);
      const before = new Set(document.getAnimations?.() ?? []);
      // real frames: the layout and the canvas size settle, the hold takes
      if (H.fast) H.real = Math.max(H.real, frames + 1);
      await M.step(frames);
      // a transition the new layout started is where a fresh stage would have it: at its end
      const ended = new Set();
      for (const a of document.getAnimations?.() ?? []) {
        if (before.has(a) || !(typeof CSSTransition !== 'undefined' && a instanceof CSSTransition)) continue;
        try { a.finish(); ended.add(a); } catch (e) { /* gone */ }
      }
      M._css = M._css.filter((a) => !ended.has(a));
      // as a fresh stage ends: the adapter's last word (it hides what the frames above brought up)
      if (M.A.afterSetup) await M.A.afterSetup(c, v, M);
      M.pauseCss();
      return 'done';
    },
    // CSS animations under the fast pump: a staged second of game time passes
    // in a fraction of a wall-clock second, so a panel's fade would still be
    // half way. Each frame, every running animation is set to where the fixed
    // clock has it: its time when first seen, plus the frames since.
    _cssT: new WeakMap(),
    _cssClock(f) {
      for (const a of document.getAnimations?.() ?? []) {
        if (a.playState !== 'running') continue;
        const s = M._cssT.get(a);
        if (!s) { M._cssT.set(a, { f, c: a.currentTime ?? 0 }); continue; }
        try { a.currentTime = s.c + (f - s.f) * H.step; } catch (e) { /* gone */ }
      }
    },
    // CSS animations run on the wall clock; hold them while the frame is
    // frozen, so a stepped clip keeps the HUD's fades in step with the game
    _css: [],
    pauseCss() { M._css = []; for (const a of document.getAnimations?.() ?? []) { if (a.playState === 'running') { try { a.pause(); M._css.push(a); } catch (e) { /* gone */ } } } },
    playCss() { for (const a of M._css) { try { a.play(); } catch (e) { /* gone */ } } M._css = []; },
    step(n = 2) {
      return new Promise((resolve) => {
        M._stepped = () => { M.pauseCss(); resolve(H.frame); };
        M._stopAt = H.frame + n;
        M.playCss();
        H.thaw();
      });
    },
    act() {
      const c = M.cur;
      M.acting = true; M.actDone = false;
      if (!c || !c.act) { M.actDone = true; return 'none'; }
      c.act.call(c, M, M.A).then(() => { M.actDone = true; }, (e) => { M.actDone = true; M.note('act: ' + e); });
      return 'acting';
    },
  });
})();
