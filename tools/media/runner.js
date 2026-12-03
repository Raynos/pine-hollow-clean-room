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
//   MEDIA.start(id, v)  stage a still or a clip; MEDIA.status turns 'done'
//                       (frozen) or 'error'. MEDIA.done is a promise of that
//                       status (shoot.mjs awaits it), MEDIA.ready one that
//                       resolves once the game reports ready (the bench's
//                       split); MEDIA.phase is 'boot', 'stage' or the status
//   MEDIA.act()         start a clip's action (it runs as frames are stepped)
//   MEDIA.step(n)       thaw for n simulation frames, then freeze again;
//                       resolves when frozen
(() => {
  const H = window.__media;
  if (!H) throw new Error('init.js is missing: open the page with ?media through shoot.mjs');
  const M = (window.MEDIA = {
    status: 'idle', error: '', notes: [], sets: {}, shots: [], clips: [],
    phase: 'idle', ready: null, done: null, _ready() {},
    cur: null, hold: null, acting: false, actDone: false, v: 'p',
    get A() { return window.MEDIA_ADAPTER; },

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
      const { p, l, d, ...base } = o;
      const per = { p, l, d }[M.v] || {};
      return { ...base, ...per, ...((M.cur && M.cur.lens && M.cur.lens[M.v]) || {}) };
    },
    /**
     * Hold the camera. `hold` is whatever the adapter's camera() understands
     * (for an orbit camera: { yaw, pitch, zoom }), with any per-view
     * overrides (see lens); camera() gets it resolved for the view. It is
     * applied now and again before every frame until camFree().
     */
    cam(hold) {
      // a hold with nothing per view stays the same object, so a shot that
      // keeps its hold and moves it each frame still moves the camera
      const perView = hold && typeof hold === 'object' && ('p' in hold || 'l' in hold || 'd' in hold || (M.cur && M.cur.lens && M.cur.lens[M.v]));
      M.hold = perView ? M.lens(hold) : hold;
      M.A.camera(M.hold, true);
    },
    camFree() { M.hold = null; if (M.A.cameraFree) M.A.cameraFree(); },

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
    view(v) { M.A.layout(v); },
    start(id, v) {
      M.status = 'running'; M.error = ''; M.notes = []; M.phase = 'boot';
      let ready;
      M.ready = new Promise((r) => { ready = r; });
      M._ready = () => { M.phase = 'stage'; ready(true); };
      M.done = M.run(id, v).then(
        () => { M.status = 'done'; },
        (e) => { M.status = 'error'; M.error = String((e && e.stack) || e); H.freeze(); },
      ).then(() => { M.phase = M.status; ready(false); return M.status; });
      return 'started';
    },
    async run(id, v) {
      const A = M.A;
      if (!A) throw new Error('no adapter: tools/media/adapter.js did not load');
      const item = M.find(id);
      if (!item) throw new Error('no such media item: ' + id);
      const base = item.use ? M.borrowed(item.use) : null;
      M.cur = item; M.hold = null; M.acting = false; M.actDone = false; M.v = v || 'p';
      H.pre = (f) => {
        if (!A.ready(item)) return;
        if (M.hold) { try { A.camera(M.hold, false); } catch (e) { /* camera not built yet */ } }
        if (A.pre) { try { A.pre(f); } catch (e) { /* per-frame adapter hook */ } }
        if (M.cur && M.cur.each) { try { M.cur.each(M, A); } catch (e) { /* per-frame hold */ } }
      };
      H.post = (f) => {
        if (A.post) { try { A.post(f, M.hold); } catch (e) { /* per-frame adapter hook */ } }
        const w = M._waiters;
        for (let i = w.length - 1; i >= 0; i--) if (w[i]()) w.splice(i, 1);
        if (M._stopAt && H.frame >= M._stopAt) { M._stopAt = 0; H.freeze(); const r = M._stepped; M._stepped = null; if (r) r(); }
      };
      if (!(await M.until(() => A.ready(item), 3600))) throw new Error('the game never reported ready (adapter.ready)');
      M._ready();
      M.view(v || 'p');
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
      if (!H.frozen) { await M.frames(2); H.freeze(); }
      M.pauseCss();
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
