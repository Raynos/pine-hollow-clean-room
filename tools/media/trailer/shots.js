// The trailer's shots, as data, recorded in landscape and portrait. Runs in the
// page after runner.js, the adapter and trailer/capture.js. Each shot is staged
// in setup (not recorded), then action runs while dur seconds are recorded.
// HUD off throughout. The staging is the stills' (tools/media/shots.js):
// story stepped with A.progress, foes spawned, the hunter kept alive, held
// cameras. A shot whose name has "rain" in it boots with the game's ?rain.
(() => {
  const T = window.TRAILER;
  const yaw = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
  const gr = (A, x, z) => A.ground(x, z);
  /** a held lens on the forest floor: pos and at are [x, y above the ground there, z]; pos moves p0 to p1 over secs */
  const lens = (M, A, p0, p1, at, secs, fov) => {
    const a = [p0[0], gr(A, p0[0], p0[2]) + p0[1], p0[2]];
    const b = [p1[0], gr(A, p1[0], p1[2]) + p1[1], p1[2]];
    const t = Array.isArray(at[0]) ? null : [at[0], gr(A, at[0], at[2]) + at[1], at[2]];
    const n = Math.max(1, Math.round(secs * 60));
    let f = 0;
    M.cam({ pos: () => { const k = Math.min(1, f++ / n); const e = k * k * (3 - 2 * k); return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; }, at: t, fov });
  };
  /** the hunter d metres out from named place id along dir, facing it, the game camera held behind */
  const near = async (M, A, id, dir, d, o = {}) => {
    A.clear();
    A.placeNear(id, dir[0], dir[1], d);
    M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0), pitch: o.pitch ?? 0.02, dist: o.dist ?? T.pick(1.1, 1.3) });
    await M.secs(o.secs ?? 1.2);
  };
  /** foes [kind, ahead, right] round where the hunter faces, set on him */
  const foes = (A, list) => {
    const f = A.g.player.body.position, y = A.g.rig.yaw;
    const fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
    return list.map(([k, a, r]) => A.spawn(k, f.x + fx * a + rx * r, f.z + fz * a + rz * r, { aggro: true, yaw: y + Math.PI }));
  };
  const alive = (es) => es.find((e) => e && e.hp > 0 && e.state !== 'dying' && e.state !== 'dead');
  const fire = async (M, A, es, hold, at, n, gap) => {
    for (let i = 0; i < n; i++) {
      const e = alive(es); if (e) A.track(e, at);
      A.stick({ aim: true, fire: true }); await M.secs(hold); A.stick({ aim: true }); await M.secs(gap);
    }
  };

  T.shots.push(
    { name: 'dawn', weather: 'mist', dur: 4, async setup(M, A) {
      A.progress('mq1_tracks', 1);
      A.clear();
      A.place(2, 222, 0);
      lens(M, A, [3, 1.2, 238], [2.5, 1.8, 228], [0, 4, 190], 4.5, T.pick(50, 70));
      await M.secs(0.3);
    }, async action(M, A) { A.stick({ my: 1 }); } },
    { name: 'heartpine', dur: 4, async setup(M, A) {
      A.progress('mq3_barrow', 4);
      A.clear();
      A.place(-58, 40, yaw(-58, 40, 0, 0));
      const t0 = window.__media.frame;
      M.cam({ pos: (f) => { const t = (f - t0) / 60, a = -1.06 + t * 0.03, r = 62; const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, A.ground(x, z) + 1.6 + t * 0.4, z]; }, at: (f) => [0, A.ground(0, 0) + 30 + (f - t0) * 0.05, 0], fov: T.pick(55, 72) });
      await M.secs(0.5);
    } },
    { name: 'stillwater-rain', weather: 'rain', dur: 3.5, async setup(M, A) {
      A.progress('mq3_barrow', 4);
      A.clear();
      A.place(-100, 126, 0);
      lens(M, A, [-90, 1.5, 134], [-86, 1.5, 138], [-62, 3, 160], 4, T.pick(50, 70));
      await M.secs(0.3);
    } },
    { name: 'wolves', dur: 4, async setup(M, A, T2, c) {
      A.progress('mq3_barrow', 4);
      A.god(true);
      A.clear(); A.place(-54, 37, yaw(-54, 37, -35, 28)); await M.secs(1);
      c.es = foes(A, [['sw_wolf', 15, -3], ['sw_wolf', 17, 2], ['sw_wolf', 20, 0]]);
      A.draw('lever'); await M.secs(0.5); A.track(c.es[0], 0.7); A.stick({ aim: true }); await M.secs(0.3);
    }, async action(M, A, T2, c) { await fire(M, A, c.es, 0.12, 0.7, 6, 0.55); } },
    { name: 'lift', dur: 4.5, async setup(M, A) {
      A.progress('mq8_seed', 12);
      A.clear();
      A.place(66.5, -48, 0);
      A.ride('whisper_lift', 0.3);
      M.cam({ yaw: A.g.rig.yaw + 2.6, pitch: 0.15, dist: T.pick(1.3, 1.5) });
      await M.secs(0.5);
    } },
    { name: 'bridge', dur: 4, async setup(M, A) {
      A.progress('mq8_seed', 12);
      await near(M, A, 'bridge_e', [1, 0.15], 9, { turn: 0 });
    }, async action(M, A) { A.stick({ my: 1, sprint: true }); } },
    { name: 'canoe', dur: 4, async setup(M, A) {
      A.progress('mq3_barrow', 4);
      A.clear();
      A.place(127, 8, 0);
      A.ride('canoe_run', 0.3);
      M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: -0.05, dist: T.pick(1.2, 1.4) });
      await M.secs(0.5);
    } },
    { name: 'cart', dur: 3.5, async setup(M, A) {
      A.progress('mq6_forge', 8);
      await near(M, A, 'cartstation', [1, 0.1], 9);
      A.ride('cart_glimmer', 0.15);
      M.cam({ yaw: A.g.rig.yaw, pitch: 0.02, dist: T.pick(1.2, 1.4) });
      await M.secs(0.5);
    } },
    { name: 'glimmer', dur: 3.5, async setup(M, A, T2, c) {
      A.progress('mq6_forge', 8);
      A.god(true);
      await near(M, A, 'glimmer', [-1, -0.7], 9);
      c.es = foes(A, [['bk_crawler', 10, -2], ['bk_crawler', 11, 2], ['bk_crawler', 13, 0]]);
      A.draw('ar15'); await M.secs(0.5); A.track(c.es[0], 0.5);
    }, async action(M, A, T2, c) { for (let i = 0; i < 3; i++) { const e = alive(c.es); if (e) A.track(e, 0.5); A.stick({ fire: true }); await M.secs(0.8); A.stick(null); await M.secs(0.3); } } },
    { name: 'treant', dur: 4, async setup(M, A) {
      A.progress('mq9_king', 14);
      A.god(true);
      A.clear();
      A.place(-3.1, -231, yaw(-3.1, -231, -3, -222));
      foes(A, [['hu_treant', 16, 0]]);
      M.cam({ yaw: A.g.rig.yaw + 0.4, pitch: 0.2, dist: T.pick(1.4, 1.6) });
      await M.secs(0.8);
    } },
    { name: 'king', dur: 4.5, async setup(M, A, T2, c) {
      A.progress('mq9_king', 14);
      A.god(true);
      await near(M, A, 'crown', [0, 1], 14);
      const p = A.at('crown');
      c.es = [A.spawn('bs_king', p.x, p.z, { y: p.y, aggro: true })];
      A.draw('starstring'); await M.secs(0.6); A.track(c.es[0], 0.45); A.stick({ aim: true }); await M.secs(0.3);
    }, async action(M, A, T2, c) { await fire(M, A, c.es, 0.9, 0.45, 4, 0.3); } },
    { name: 'crown', dur: 4, async setup(M, A) {
      A.progress('mq9_king', 14);
      A.clear();
      const p = A.at('crown');
      A.placeNear('crown', 0, 1, 6);
      const t0 = window.__media.frame;
      M.cam({ pos: (f) => { const t = (f - t0) / 60, a = 0.4 + t * 0.06; return [p.x + Math.sin(a) * 12, p.y + 4 + t * 0.5, p.z + Math.cos(a) * 12]; }, at: [p.x, p.y + 1.5, p.z], fov: T.pick(55, 72) });
      await M.secs(0.5);
    } },
  );
})();

// ============================================================ the 30 s trailer (t30-*)
// The polished 30 s landscape cut (cuts.json `trailer-30`; docs/media/trailer/TRAILER-30.md).
// What these shots keep to, that the older ones above did not:
//   - the hunter, when the subject, is seen from the front or three-quarter: heroCam's `az` is the
//     lens's bearing from her own facing (0 dead ahead of her, + to her right); travel leads or flanks,
//     and every move travels screen-right (the lens on her right);
//   - fights are seen over the shoulder (A.tp: her own body holds and fires the weapon), side-on to
//     her and the foes, the foes made tough so they last the shot (B11);
//   - the world's HUD is off (A.clean: no attack tells on the ground; bars and numbers are DOM);
//   - every lens moves on a glide already under way at any cut.
(() => {
  const T = window.TRAILER, H = window.__media;
  const fwd = (y) => [-Math.sin(y), -Math.cos(y)], rgt = (y) => [Math.cos(y), -Math.sin(y)];
  const yawTo = (x, z, tx, tz) => Math.atan2(-(tx - x), -(tz - z));
  const lerp3 = (a, b, e) => [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e];
  /** half linear, half smoothstep: moving at any frame a cut takes */
  const glide = (k) => 0.55 * k + 0.45 * k * k * (3 - 2 * k);
  const k01 = (f0, secs) => Math.max(0, Math.min(1, (H.frame - f0) / Math.max(1, secs * 60)));
  const val = (x, e) => (Array.isArray(x) ? x[0] + (x[1] - x[0]) * e : x);
  /** run fn every frame of the shot (staging and recording) */
  const every = (fn) => { const prev = T.pre; T.pre = () => { if (prev) prev(); fn(); }; };
  /** a fixed lens from p0 to p1 looking from a0 to a1 (absolute), over secs */
  const move = (M, p0, p1, a0, a1, secs, fov = 50) => {
    const f0 = H.frame;
    M.cam({ pos: () => lerp3(p0, p1, glide(k01(f0, secs))), at: () => lerp3(a0, a1, glide(k01(f0, secs))), fov });
  };
  /** a point `dy` above the forest floor at (x, z) */
  const gp = (A, x, dy, z) => [x, A.ground(x, z) + dy, z];
  /** a point offset from named place id */
  const lp = (A, id, dx, dy, dz) => { const l = A.at(id); return [l.x + dx, l.y + dy, l.z + dz]; };
  /**
   * A lens set by the hunter (B7). `az` is its bearing from the heading (0 dead ahead, so it sees the
   * face; + her right), `d` metres out, `h` up from the feet; it looks at a point `ahead` metres along
   * the heading, `side` to her right, `lookUp` up. Any of these may be [from, to], glided over secs.
   * The heading is o.yaw, turned toward o.ofYaw() each frame if given. o.of() is what it follows (the
   * hunter by default, a mount, a ride); o.follow rides along, smoothed by o.k; else it stays put.
   */
  const heroCam = (M, A, o = {}) => {
    const P = A.g.player.body.position, f0 = H.frame, secs = o.secs ?? 4;
    const src = () => (o.of ? o.of() : P);
    const s0 = src(), fixed = [s0.x, s0.y, s0.z];
    let yaw = o.yaw, base = null, last = -1, pos = null, at = null;
    const tick = () => {
      if (H.frame === last) return;
      last = H.frame;
      const e = glide(k01(f0, secs)), s = src();
      if (o.ofYaw) { const want = o.ofYaw(); yaw += Math.atan2(Math.sin(want - yaw), Math.cos(want - yaw)) * (o.ky ?? 0.08); }
      const q = o.follow ? [s.x, s.y, s.z] : fixed;
      base = base && o.follow ? lerp3(base, q, o.k ?? 0.25) : q;
      const [fx, fz] = fwd(yaw), [rx, rz] = rgt(yaw);
      const az = val(o.az ?? 0.6, e), d = val(o.d ?? 6, e), h = val(o.h ?? 1.6, e), ah = val(o.ahead ?? 0, e), lu = val(o.lookUp ?? 1.2, e), sd = val(o.side ?? 0, e);
      const dx = fx * Math.cos(az) + rx * Math.sin(az), dz = fz * Math.cos(az) + rz * Math.sin(az);
      pos = [base[0] + dx * d, base[1] + h, base[2] + dz * d];
      if (o.minY !== undefined) pos[1] = Math.max(pos[1], o.minY);
      if (o.floor) pos[1] = Math.max(pos[1], A.ground(pos[0], pos[2]) + o.floor);
      at = [base[0] + fx * ah + rx * sd, base[1] + lu, base[2] + fz * ah + rz * sd];
    };
    M.cam({ pos: () => { tick(); return pos; }, at: () => { tick(); return at; }, fov: o.fov ?? 50 });
  };
  /** hold the hunter's facing (at rest the avatar keeps it; aiming, she faces the rig's yaw) */
  const face = (A, yaw) => { A._face = yaw; A.g.rig.yaw = yaw; };
  /** run (or ride) along heading yaw: the stick forward and the rig's yaw held on the heading */
  const run = (A, yaw, s = {}) => { const rig = A.g.rig; rig.yaw = yaw; every(() => { rig.yaw = yaw; }); A.stick({ my: 1, ...s }); };
  /** staged foes last the shot: hit and fighting back, never dead before the cut */
  const tough = (es, k = 6) => { for (const e of es) if (e) { e.maxHp *= k; e.hp = e.maxHp; } return es; };
  /** foes [kind, ahead, right, opts] round the hunter's heading yaw, turned toward her */
  const foesAt = (A, yaw, list) => {
    const f = A.g.player.body.position, [fx, fz] = fwd(yaw), [rx, rz] = rgt(yaw);
    return list.map(([k, a, r, op]) => A.spawn(k, f.x + fx * a + rx * r, f.z + fz * a + rz * r, { aggro: true, yaw: yaw + Math.PI, ...(op || {}) }));
  };
  const alive = (es) => es.find((e) => e && e.hp > 0 && e.state !== 'dying' && e.state !== 'dead');
  /** n shots at the foes, the aim on the next live one: press, hold `hold` s, let go, wait `gap` s */
  const volley = async (M, A, es, n, hold = 0.1, gap = 0.4, at = 0.6) => {
    for (let i = 0; i < n; i++) {
      const e = alive(es); if (e) A.track(e, at);
      A.stick({ aim: true, fire: true }); await M.secs(hold); A.stick({ aim: true }); await M.secs(gap);
    }
  };
  /** fire on the edit's beats: shots that land at recorded frames `at` (15 frames a beat at 120 bpm);
   *  a drawn weapon (bow, charged gun) is pressed `pre` frames early and looses on release */
  const cadence = async (M, A, es, at, pre = 0, track = 0.5) => {
    const now = () => (T.rec ? Math.round((H.frame - T.rec.f0) / T.rec.every) : 0);
    const until = async (f) => { while (now() < f) await M.frames(1); };
    for (const f of at) {
      const e = alive(es); if (e) A.track(e, track);
      await until(f - pre); A.stick({ aim: true, fire: true });
      if (pre) { await until(f); A.stick({ aim: true }); } else { await M.frames(2); A.stick({ aim: true }); }
    }
  };
  /** a fight: the hunter at (x, z[, y]) facing (tx, tz), weapon w drawn over the shoulder, the foes tough */
  const fight = async (M, A, x, z, tx, tz, w, list, o = {}) => {
    A.clear(); A.god(true);
    const yaw = yawTo(x, z, tx, tz);
    A.place(x, z, yaw, o.y ?? null);
    A.tp(true); A.draw(w); A.g.rig.yaw = yaw;
    await M.secs(o.settle ?? 0.6);
    // she holds her ground: a blow's knockback would carry her out of the frame the lens was set for
    const B = A.g.player.body.position, spot = [B.x, B.y, B.z];
    every(() => { if (Math.hypot(B.x - spot[0], B.z - spot[2]) > 0.05) A.g.player.teleport(spot[0], spot[1], spot[2]); });
    const es = tough(foesAt(A, yaw, list), o.tough ?? 6);
    if (es[0]) A.track(es[0], o.at ?? 0.6);
    return { yaw, es };
  };
  /** every t30 shot: the world's HUD off, the fight over the shoulder */
  /** the shot's beats on its own frames (shots, blows landed, blows taken), noted for the edit's cues */
  const LOG = [];
  const logged = (g) => {
    const wrap = (o, k, tag) => { if (!o || o['__t30' + k]) return; const f = o[k].bind(o); o['__t30' + k] = f; o[k] = (...a) => { const r = T.rec; if (r) LOG.push(tag + '@' + Math.round((H.frame - r.f0) / r.every)); return f(...a); }; };
    wrap(g.arsenal, 'fire', 'fire'); wrap(g.sim, 'damage', 'hit'); wrap(g.sim, 'hurt', 'hurt');
  };
  const S = (o) => ({ ...o,
    async setup(M, A, T2, c) { logged(A.g); LOG.length = 0; A.clean(true); A.tp(true); await o.setup(M, A, T2, c); A.hideClutter(); },
    async after(M, A, T2, c) { if (o.after) await o.after(M, A, T2, c); if (LOG.length) T.note('BEATS ' + o.name + ' ' + [...new Set(LOG)].join(' ')); } });

  T.shots.push(
    // ------------------------------------------------------------- act 1: the world
    S({ name: 't30-heartpine', dur: 4, async setup(M, A) {
      // Elk Meadow, the lens craning up from the grass as it tilts up the Heartpine into the sun
      A.progress('mq8_seed', 12); A.clear(); A.place(-58, 40, yawTo(-58, 40, 0, 0));
      move(M, gp(A, -72, 2.5, 50), gp(A, -62, 16, 42), [0, 30, 0], [0, 100, 0], 4.4, 58);
      await M.secs(0.2);
    } }),
    S({ name: 't30-silverbough', dur: 3.5, async setup(M, A) {
      // Silverbough from the forest floor: the lens rises up the giant's trunk to the ring deck and the city in its crown
      A.progress('mq8_seed', 12); A.clear();
      const p = A.at('plaza'); A.place(p.x, p.z + 4, 0, p.y);
      const g = A.ground(p.x - 22, p.z + 26);
      move(M, [p.x - 22, g + 3, p.z + 26], [p.x - 19, g + 14, p.z + 22], [p.x, g + 30, p.z], [p.x, p.y - 4, p.z], 4, 58);
      await M.secs(0.4);
    } }),
    S({ name: 't30-market', dur: 3.5, async setup(M, A) {
      A.progress('mq6_forge', 8); A.clear();
      const p = A.at('market'); A.place(p.x - 6, p.z + 6, 0, p.y);
      move(M, lp(A, 'market', 14, 7, 4), lp(A, 'market', 9, 4.5, 1), lp(A, 'market', -6, 1.5, -2), lp(A, 'market', -8, 1.2, 0), 4, 55);
      await M.secs(0.4);
    } }),
    S({ name: 't30-heartchamber', dur: 3.5, async setup(M, A) {
      A.progress('mq9_king', 14); A.clear();
      const p = A.at('heartchamber'); A.place(p.x - 5, p.z + 5, 0, p.y);
      move(M, lp(A, 'heartchamber', 5, 6, 12), lp(A, 'heartchamber', -2, 3.5, 8), lp(A, 'heartchamber', 0, 1.5, 0), lp(A, 'heartchamber', 0, 1.2, 0), 4, 55);
      await M.secs(0.4);
    } }),
    S({ name: 't30-mossfall', dur: 3.5, async setup(M, A) {
      A.progress('mq3_barrow', 4); A.clear(); A.place(140, -138, 0);
      move(M, gp(A, 141, 2.5, -138), gp(A, 147, 1.8, -146), gp(A, 166, 9, -170), gp(A, 166, 8, -170), 4, 55);
      await M.secs(0.2);
    } }),
    // ------------------------------------------------------------- act 2: the play
    S({ name: 't30-horse', dur: 3, async setup(M, A) {
      // the lodge horse at the gallop east along the west track, the lens ahead on her right
      A.progress('mq3_barrow', 4); A.clear();
      const yaw = yawTo(-196, -2, -125, -2);
      A.place(-196, -2, yaw); await M.secs(0.2);
      A.mountUp('horse', yaw); await M.secs(0.3);
      run(A, yaw, { sprint: true }); await M.secs(2);
      const m = A.g.mount;
      heroCam(M, A, { yaw, of: () => m.position, follow: true, ofYaw: () => m.yaw, az: [0.9, 1.05], d: [6, 5.2], h: 1.5, ahead: 1.6, lookUp: 1.6, secs: 3.4, fov: 52, k: 0.35, floor: 0.8 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-wolves', dur: 3, async setup(M, A, T2, c) {
      A.progress('mq3_barrow', 6);
      const f = await fight(M, A, -48, 33, -75, 50, 'lever', [['sw_wolf', 5, -1.2], ['sw_wolf', 6, 1.4], ['sw_wolf', 7.5, 0]]);
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [1.0, 0.9], d: [5.2, 4.6], h: 1.1, ahead: 2.0, lookUp: 0.9, secs: 3.4, fov: 55, floor: 0.6 });
      A.stick({ aim: true }); await M.secs(0.1);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [15, 45, 75]); } }),
    S({ name: 't30-lift', dur: 3, async setup(M, A) {
      A.progress('mq8_seed', 12); A.clear(); A.place(66.5, -48, 0);
      A.ride('whisper_lift', 0.45); const D = A.g.director;
      await M.secs(0.3);
      // she turns to the lens (riding, she faces the rig's yaw): toward the camera's side of the cage
      const y0 = D.ride.yaw; every(() => face(A, y0 - 0.68));
      heroCam(M, A, { yaw: y0, of: () => D.ride.pos, follow: true, az: [0.55, 0.8], d: 4.6, h: [-0.9, 0.7], lookUp: 1.2, secs: 3.4, fov: 52, k: 0.5 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-zipline', dur: 3, async setup(M, A) {
      A.progress('mq8_seed', 12); A.clear();
      const l = A.at('lookout_top'); A.place(l.x, l.z, 0, l.y);
      A.ride('zip_crag', 0.4); const D = A.g.director;
      await M.secs(0.3);
      heroCam(M, A, { yaw: D.ride.yaw, of: () => D.ride.pos, follow: true, ofYaw: () => D.ride.yaw, az: [1.0, 0.8], d: 7, h: -0.8, lookUp: -0.6, ahead: 1.5, secs: 3.4, fov: 55, k: 0.6 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-canoe', dur: 3, async setup(M, A) {
      A.progress('mq3_barrow', 4); A.clear(); A.place(127, 8, 0);
      A.ride('canoe_run', 0.35); const D = A.g.director;
      await M.secs(0.3);
      heroCam(M, A, { yaw: D.ride.yaw, of: () => D.ride.pos, follow: true, ofYaw: () => D.ride.yaw, az: [0.6, 0.45], d: 6, h: 1.2, lookUp: 0.6, secs: 3.4, fov: 55, k: 0.4 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-cart', dur: 3, async setup(M, A) {
      A.progress('mq6_forge', 8); A.clear();
      const p = A.at('cartstation'); A.place(p.x, p.z, 0, p.y);
      A.ride('cart_glimmer', 0.55); const D = A.g.director;
      await M.secs(0.3);
      heroCam(M, A, { yaw: D.ride.yaw, of: () => D.ride.pos, follow: true, ofYaw: () => D.ride.yaw, az: [0.45, 0.35], d: 5, h: 1.2, lookUp: 0.8, secs: 3.4, fov: 60, k: 0.5 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-crawlers', dur: 3, async setup(M, A, T2, c) {
      A.progress('mq6_forge', 8);
      const p = A.at('glimmer');
      const f = await fight(M, A, p.x - 6, p.z - 4, p.x + 4, p.z + 2, 'ar15', [['bk_crawler', 4, -1.8], ['bk_crawler', 5, -0.2], ['bk_crawler', 6, -2.6], ['bk_crawler', 6.5, -0.8]], { y: p.y, at: 0.4 });
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [0.85, 0.75], d: 5.8, h: 1.3, ahead: 2, side: -0.8, lookUp: 0.8, secs: 3.4, fov: 55 });
      await M.secs(0.1);
    }, async action(M, A, T2, c) { for (let i = 0; i < 4; i++) { const e = alive(c.f.es); if (e) A.track(e, 0.4); A.stick({ fire: true, aim: true }); await M.secs(0.55); A.stick({ aim: true }); await M.secs(0.15); } } }),
    S({ name: 't30-elk', dur: 3, async setup(M, A) {
      A.progress('mq8_seed', 12); A.clear();
      const p = A.at('bridge_e'); const yaw = yawTo(p.x + 8, p.z, p.x - 10, p.z);
      A.place(p.x + 8, p.z, yaw, p.y); await M.secs(0.2);
      A.mountUp('elk', yaw); await M.secs(0.3);
      run(A, yaw, { sprint: true }); await M.secs(0.6);
      const m = A.g.mount;
      heroCam(M, A, { yaw, of: () => m.position, follow: true, ofYaw: () => m.yaw, az: [0.6, 0.8], d: 7, h: 1.3, ahead: 1, lookUp: 1.6, secs: 3.4, fov: 52, k: 0.35 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-unit7', dur: 3, async setup(M, A, T2, c) {
      A.progress('mq6_forge', 9);
      const p = A.at('foundry');
      const f = await fight(M, A, p.x, p.z + 6, p.x, p.z - 6, 'thunderbore', [['el_unit_seven', 6, 0]], { y: p.y, at: 0.5 });
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [1.35, 1.25], d: [5.8, 5.2], h: 1.0, ahead: 2.6, lookUp: 1.8, secs: 3.4, fov: 62 });
      await M.secs(0.2);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30], 21); } }),
    S({ name: 't30-greybark', weather: 'mist', dur: 3, async setup(M, A, T2, c) {
      A.progress('mq9_king', 14);
      const f = await fight(M, A, -3.1, -231, -3, -215, 'revolver', [['el_greybark', 6.5, 0]], { at: 0.6 });
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [1.35, 1.25], d: [6, 5.4], h: 1.0, ahead: 3.2, lookUp: 2.8, secs: 3.4, fov: 62, floor: 0.6 });
      await M.secs(0.2);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [15, 30, 45, 60, 75]); } }),
    S({ name: 't30-tarnmother', dur: 3, async setup(M, A, T2, c) {
      A.progress('mq9_king', 15); A.finish('mq9_king');
      const p = A.at('undertarn');
      const f = await fight(M, A, p.x - 4, p.z + 3, p.x + 4, p.z - 3, 'crossbow', [['bs_tarnmother', 6, 0]], { y: p.y, at: 0.4, tough: 3 });
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [1.35, 1.25], d: [5.6, 5.1], h: 1.1, ahead: 2.6, lookUp: 1.3, secs: 3.4, fov: 60 });
      await M.secs(0.6);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30]); } }),
    S({ name: 't30-king', dur: 3, async setup(M, A, T2, c) {
      A.progress('mq9_king', 14);
      const p = A.at('crown');
      const f = await fight(M, A, p.x + 2, p.z + 10, p.x, p.z, 'starstring', [['bs_king', 6, 0, { y: p.y }]], { y: p.y, at: 0.45, tough: 3 });
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [1.3, 1.2], d: [5.6, 5.2], h: 1.0, ahead: 2.4, lookUp: 3, secs: 3.4, fov: 66 });
      await M.secs(0.6);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30, 60], 21); } }),
    S({ name: 't30-hero', dur: 3, async setup(M, A, T2, c) {
      // the heroic shot: the long lens from past the Hollow King's flank, the hunter facing it, loosing the Starstring at it
      A.progress('mq9_king', 14);
      const p = A.at('crown');
      const f = await fight(M, A, p.x + 2, p.z + 10, p.x, p.z, 'starstring', [['bs_king', 6, 0, { y: p.y }]], { y: p.y, at: 0.45, tough: 3 });
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [0.34, 0.36], d: [10.5, 9.8], h: 2.6, ahead: 0.6, lookUp: 1.6, secs: 3.4, fov: 32 });
      await M.secs(0.6);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30, 60], 21); } }),
    S({ name: 't30-ashmantle', dur: 3, async setup(M, A, T2, c) {
      A.progress('mq9_king', 15); A.finish('mq9_king');
      const f = await fight(M, A, 106, -190, 106, -202, 'thunderbore', [['bs_ashmantle', 6, 0]], { at: 0.5, tough: 3 });
      c.f = f;
      heroCam(M, A, { yaw: f.yaw, az: [1.35, 1.25], d: [5.8, 5.2], h: 1.0, ahead: 3, lookUp: 1.6, secs: 3.4, fov: 62, floor: 0.6 });
      await M.secs(0.6);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30], 21); } }),
  );
  T.t30 = { heroCam, move, face, run, tough, foesAt, fight, volley, every, gp, lp, yawTo };
})();
