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
  /**
   * the two-shot: hunter and foe e both whole. The lens stands off the hunter (az from her heading, + right;
   * d metres; h up), aims between the two and opens just wide enough to hold them both with `pad` degrees round them.
   */
  const duo = (M, A, o) => {
    const P = A.g.player.body.position, f0 = H.frame, secs = o.secs ?? 3.4, e = o.e, F = { x: e.pos.x, y: e.pos.y, z: e.pos.z };
    const [fx, fz] = fwd(o.yaw), [rx, rz] = rgt(o.yaw), hero = [P.x, P.y, P.z], fh = o.foeH ?? (e.h || 2);
    let last = -1, pos = null, at = null, fov = 55;
    const tick = () => {
      if (H.frame === last) return; last = H.frame;
      const k = glide(k01(f0, secs)), az = val(o.az, k), d = val(o.d, k), h = val(o.h, k), s = o.soft ?? 0.06;
      F.x += (e.pos.x - F.x) * s; F.y += (e.pos.y - F.y) * s; F.z += (e.pos.z - F.z) * s;
      pos = [hero[0] + (fx * Math.cos(az) + rx * Math.sin(az)) * d, hero[1] + h, hero[2] + (fz * Math.cos(az) + rz * Math.sin(az)) * d];
      if (o.floor) pos[1] = Math.max(pos[1], A.ground(pos[0], pos[2]) + o.floor);
      const bearing = (x, z) => Math.atan2(x - pos[0], z - pos[2]), El = (x, y, z) => Math.atan2(y - pos[1], Math.hypot(x - pos[0], z - pos[2]));
      const a = bearing(hero[0], hero[2]); let b = bearing(F.x, F.z) - a; b = Math.atan2(Math.sin(b), Math.cos(b));
      const wide = Math.atan2((o.foeR ?? e.r ?? 1), Math.hypot(F.x - pos[0], F.z - pos[2]));
      const sg = Math.sign(b) || 1, lo = -sg * (o.heroM ?? 0.10), hi = b + sg * wide, mid = a + (lo + hi) / 2, half = Math.abs(hi - lo) / 2 + (o.pad ?? 3) * Math.PI / 180;
      const els = [El(hero[0], hero[1] + (o.heroLo ?? -0.1), hero[2]), El(hero[0], hero[1] + 1.9, hero[2]), El(F.x, F.y, F.z), El(F.x, F.y + fh, F.z)];
      const lo2 = Math.min(...els), hi2 = Math.max(...els), el = (lo2 + hi2) / 2 + (o.tilt ?? 0), vh = (hi2 - lo2) / 2 + (o.padV ?? 2) * Math.PI / 180;
      const want = 2 * Math.max(Math.atan(Math.tan(Math.min(half, 1.2)) * 9 / 16), vh) * 180 / Math.PI;
      fov = Math.min(o.maxFov ?? 72, Math.max(o.minFov ?? 30, want));
      at = [pos[0] + Math.sin(mid) * Math.cos(el) * 10, pos[1] + Math.sin(el) * 10, pos[2] + Math.cos(mid) * Math.cos(el) * 10];
    };
    tick();
    M.cam({ pos: () => { tick(); return pos; }, at: () => { tick(); return at; }, fov: () => { tick(); return fov; } });
  };
  /** hold the hunter's facing (at rest the avatar keeps it; aiming, she faces the rig's yaw) */
  const face = (A, yaw) => { A._face = yaw; A.g.rig.yaw = yaw; };
  /** run (or ride) along heading yaw: the stick forward and the rig's yaw held on the heading */
  const run = (A, yaw, s = {}) => { const rig = A.g.rig; rig.yaw = yaw; every(() => { rig.yaw = yaw; }); A.stick({ my: 1, ...s }); };
  /** staged foes last the shot: hit and fighting back, never dead before the cut */
  // (health held over 80% rather than multiplied: a hit's flinch is its share of the foe's own health, so a
  // foe with its health multiplied barely rocks; held, every hit rocks it and no phase change cuts in)
  const tough = (es) => { for (const e of es) if (e) every(() => { if (!e.__falls && e.hp < e.maxHp * 0.8) e.hp = e.maxHp * 0.8; }); return es; };
  /** a media key or rim light (removed when the next shot starts): dark places light their subjects */
  const LAMPS = [];
  const lamp = (A, pos, color = 0xffe2b8, intensity = 40, dist = 18) => {
    const L = new A.g.THREE.PointLight(color, intensity, dist, 1.4);
    L.position.set(pos[0], pos[1], pos[2]); A.g.gfx.scene.add(L); LAMPS.push(L); return L;
  };
  /** a lamp that rides with fn() (an offset from a moving subject) */
  const lampOn = (A, fn, color, intensity, dist) => { const L = lamp(A, fn(), color, intensity, dist); every(() => { const p = fn(); L.position.set(p[0], p[1], p[2]); }); return L; };
  /** foes [kind, ahead, right, opts] round the hunter's heading yaw, turned toward her (a foe faces
   *  (sin, cos) of its yaw, the hunter the other way about, so her own heading turns it to face her) */
  const foesAt = (A, yaw, list) => {
    const f = A.g.player.body.position, [fx, fz] = fwd(yaw), [rx, rz] = rgt(yaw);
    return list.map(([k, a, r, op]) => A.spawn(k, f.x + fx * a + rx * r, f.z + fz * a + rz * r, { aggro: true, yaw, ...(op || {}) }));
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
      const e = alive(es); if (e && track !== null) A.track(e, track);
      await until(f - pre); A.stick({ aim: true, fire: true });
      if (pre) { await until(f); A.stick({ aim: true }); } else { await M.frames(2); A.stick({ aim: true }); }
    }
  };
  /** a foe's own attacks on cue: cue(A, e, [[frame, attack id, wind-up s], ...]), by recorded frame
   *  (before 0: at once); a boss winds up for 1.4 to 2.2 s in play, longer than a shot, so a cue may shorten it;
   *  between them it starts none of its own, and it keeps turning to her */
  const cue = (A, e, list) => {
    const todo = list.map((x) => [...x]), sim = A.g.sim; let was = '';
    every(() => {
      if (e.state !== was) { was = e.state; if (T.rec) LOG.push(was + '@' + Math.round((H.frame - T.rec.f0) / T.rec.every)); }
      if (e.cd) for (let i = 0; i < e.cd.length; i++) e.cd[i] = 9;
      const n = T.rec ? (H.frame - T.rec.f0) / T.rec.every : -1;
      if (todo.length && (n >= todo[0][0] || (n < 0 && todo[0][0] < 0))) { const [, id, wind] = todo.shift(); sim.startAttack(e, e.def.attacks.findIndex((a) => a.id === id)); if (wind) e.stateDur = wind; }
    });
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
    every(() => { if (Math.hypot(B.x - spot[0], B.z - spot[2]) > 0.5) A.g.player.teleport(spot[0], B.y, spot[2]); });
    const es = tough(foesAt(A, yaw, list));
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
  /** every shot that lands shows: sparks and a flash on the body's near side, and the game's own stagger
   *  (a legend or boss otherwise staggers only on health lost quickly); rapid fire only sparks */
  let REACT = null;
  const reacts = (g) => {
    if (g.sim.__t30react) return;
    g.sim.__t30react = g.sim.damage;
    // the Thunderbore's blast grows to a flat disc 5 m wide, which hides the foe it rocks: kept to the size of a blow
    const glow = g.fx.glow.bind(g.fx); g.fx.glow = (q, a, b, ...more) => glow(q, a, REACT ? Math.min(b, 1.6) : b, ...more);
    // the muzzle light stands an arm ahead of her: seen from the side it burns the ferns white, so it is dimmed
    const light = g.fx.light.bind(g.fx); g.fx.light = (q, col, i, dur = 0.07, dist = 16) => light(q, col, REACT && dur <= 0.07 ? Math.min(i, 9) : REACT && REACT.blast && i > 100 ? REACT.blast : i, dur, dist);
    g.sim.damage = (e, amount, info) => {
      if (!REACT || !T.rec || !e || !e.pos) { g.sim.__t30react(e, amount, info); return; }
      const V = g.THREE.Vector3, h = e.h || e.def.height, r = e.r || 0.6, d = info.dir, l = Math.hypot(d.x, d.z) || 1;
      const p = new V(e.pos.x - d.x / l * r * (REACT.r ?? 0.9), e.pos.y + h * (REACT.at ?? 0.5), e.pos.z - d.z / l * r * (REACT.r ?? 0.9)), dir = new V(d.x / l, 0, d.z / l), k = REACT.k ?? 1;
      g.sim.__t30react(e, amount, { ...info, point: p });   // the game's own burst on the body too, not on its wide hit cylinder
      g.fx.hit(p, dir, true, REACT.tint || [1, 0.62, 0.2]);
      if (k > 1) { g.fx.hit(p, dir, true, REACT.tint || [1, 0.62, 0.2]); g.fx.burst(p, 26, 5 * k, 0.55, 0.09, REACT.glow || [3.2, 1.7, 0.5], 1.5, 6); g.fx.glow(p, 0.5 * k, 0.1, 0.22, REACT.glow || [2.6, 1.4, 0.5]); g.fx.light(p, REACT.lamp || 0xffb060, REACT.light ?? 30, 0.16, 12); }
      if (REACT.stagger && e.state !== 'dying' && (H.frame - T.rec.f0) / T.rec.every >= (REACT.from ?? 0)) { e.staggerDir.x = d.x / l; e.staggerDir.z = d.z / l; e.flinch = 1; g.sim.enterStagger(e, REACT.stagger, 0.1, 1.6); }
    };
  };
  /** the trees keep one level of detail for the whole shot: the game swaps a tree's model 30 and 84 m from the lens,
   *  which a moving lens shows as a pop. Near models are held further out, bucketed once where the recording starts */
  let HELD = false;
  const holdTrees = (A, on) => {
    const F = A.g.world.forest; HELD = false;
    if (!F.__t30up) { F.__t30up = F.update.bind(F); F.update = (cam, force) => { if (!HELD) F.__t30up(cam, force); }; }
    if (on) { F.near0 = 48; F.near1 = 170; F.__t30up(A.g.gfx.camera.position, true); HELD = true; }
  };
  /** a mount's gallop with k of its rise and fall, the rider with it. The game plants the lowest hoof each frame by
   *  moving the whole body (src/game/mounthooves.ts), so in the stretched and the gathered stride the body drops up
   *  to 0.75 m, to its knees in the ferns; a gallop has all four feet off the ground there */
  const calm = (A, k) => {
    const m = A.g.mount, an = m.animal, pose = an.pose.bind(an), sk = an.mesh.skeleton, i = sk.bones.findIndex((b) => b.name === 'root'), root = sk.bones[i];
    const h = sk.boneInverses[i].clone().invert().elements[13], plant = m.hooves.update.bind(m.hooves);
    an.pose = (q) => { pose(q); root.position.y = h + (root.position.y - h) * k; root.rotation.x *= k; };
    let dy = 0;
    m.hooves.update = (...a) => { plant(...a); const want = (an.mesh.position.y - m.position.y) * k * 0.6; dy += (want - dy) * 0.35; an.mesh.position.y = m.position.y + dy; an.mesh.updateMatrixWorld(true); };
  };
  /** a foe's poses blended into each other over about four frames (its rig jumps from a wind-up to a stagger in one),
   *  and its root's tilt kept to `root` of itself, so a heavy body rocks on its feet and is not tipped up like a prop */
  const supple = (A, e, root = 1, k = 0.22, from = -1e9) => {
    const cr = A.g.creatures, up = cr.update.bind(cr), had = new Map();
    cr.update = (dt, ...a) => {
      up(dt, ...a); const v = cr.views.get(e.id), sk = v && v.rig.mesh.skeleton; if (!sk) return;
      const kk = !T.rec || (H.frame - T.rec.f0) / T.rec.every < from ? 1 : k;
      for (const b of sk.bones) {
        if (root < 1 && !(b.parent && b.parent.isBone)) { b.rotation.x *= root; b.rotation.z *= root; }
        const w = had.get(b); if (!w) { had.set(b, [b.quaternion.clone(), b.position.clone()]); continue; }
        w[0].slerp(b.quaternion, kk); w[1].lerp(b.position, kk); b.quaternion.copy(w[0]); b.position.copy(w[1]);
      }
      v.rig.mesh.updateMatrixWorld(true);
    };
  };
  /** a small foe's death as a fall: knocked back along the line and over on its side in a quarter of a second (the
   *  game's own sinks slowly where it stands, and reads as a miss in a short shot) */
  const topple = (A, e, yaw, side = 1) => {
    const cr = A.g.creatures, up = cr.update.bind(cr), [fx, fz] = fwd(yaw); let t = 0;
    cr.update = (dt, ...a) => {
      up(dt, ...a); const v = cr.views.get(e.id); if (!v || e.state !== 'dying') return;
      t += dt; const x = Math.min(1, t / 0.28), q = x * (2 - x), m = v.rig.mesh;
      m.rotation.z = side * 1.45 * q; m.position.x += fx * 0.7 * q; m.position.z += fz * 0.7 * q; m.position.y += 0.2 * q + 0.35 * Math.sin(Math.PI * x);
    };
  };
  /** her aim held on one line: a fixed heading, level with the foe at `at` of its height (a tracked foe that
   *  steps aside swings her whole body round after it) */
  const aimLine = (A, yaw, e, at) => every(() => { const B = A.g.player.body.position, d = Math.max(2.5, Math.hypot(e.pos.x - B.x, e.pos.z - B.z)), [fx, fz] = fwd(yaw); A._track = null; A.aimAt(B.x + fx * d, e.pos.y + (e.h || e.def.height) * at, B.z + fz * d); });
  /** a shot felt through her whole upper body: the rifle climbs and settles (`k` radians), then the lever is worked */
  const recoil = (A, at, k = 0.16) => {
    const up = A.hangOn.bind(A);
    A.hangOn = () => {
      up(); if (!T.rec) return;
      const n = (H.frame - T.rec.f0) / T.rec.every; let q = 0, w = 0;
      for (const f of at) { const t = n - f; if (t >= 0 && t < 14) q += t < 2 ? t / 2 : Math.exp(-(t - 2) / 3.2); if (t > 6 && t < 14) w += Math.sin((t - 6) / 8 * Math.PI); }
      if (!q && !w) return;
      const b = A.g.avatar.person.bone; b.chest.rotation.x -= k * q; b.foreR.rotation.x -= 0.3 * w; b.foreR.rotation.z += 0.12 * w; b.hips.position.z -= 0.03 * q;
      A.g.avatar.group.updateMatrixWorld(true);
    };
  };
  /** the cloak's cloth takes one whole step every frame. Its solver keeps its own 60 Hz clock, and where rounding left a
   *  frame without a step the cloth stayed behind while she moved on: at zip-line speed, a slab hanging off her back */
  const steadyCape = (A) => {
    const c = A.g.avatar.cloak, up = c.update.bind(c);
    c.update = (dt, ...a) => { c.acc = 0; up(1 / 60 + 1e-6, ...a); };
  };
  /** foe e runs down the line at her on cue: path(n) is how far ahead it is at recorded frame n, and its legs go at
   *  the speed that gives. From frame `hit` it flinches for four frames; the last `leap` = [from, to] are a spring, jaws open, `high` metres up */
  const comesOn = (A, yaw, e, path, hit, leap, high) => {
    const cr = A.g.creatures, up = cr.update.bind(cr), [fx, fz] = fwd(yaw), B = A.g.player.body.position;
    const now = () => (T.rec ? (H.frame - T.rec.f0) / T.rec.every : 0);
    const put = () => { const a = path(now()); e.pos.x = B.x + fx * a; e.pos.z = B.z + fz * a; };
    every(() => { e.yaw = yaw; });
    every(() => { if (e.hp > 0) put(); });
    cr.update = (dt, ...a) => {
      e.yaw = yaw;
      const n = now(), live = e.hp > 0, was = [e.state, e.stateTime, e.stateDur, e.attack], k = (n - leap[0]) / (leap[1] - leap[0]);
      if (live) {
        put(); e.moveSpeed = Math.abs(path(n) - path(n + 1)) * 30;
        if (n >= leap[0]) { e.state = 'attack'; e.attack = e.def.attacks[0]; e.stateDur = 0.6; e.stateTime = Math.max(0, k) * 0.3; } else if (n >= hit && n < hit + 4) { e.state = 'stagger'; e.stateDur = 0.14; e.stateTime = (n - hit) / 30; } else { e.state = 'chase'; e.attack = undefined; }
      }
      up(dt, ...a);
      if (live) [e.state, e.stateTime, e.stateDur, e.attack] = was;
      const v = cr.views.get(e.id); if (v && k > 0 && k < 1) v.rig.mesh.position.y += Math.sin(Math.PI * k) * high;
    };
  };
  const noStuck = (A) => { for (const s of A.g.arsenal.shots) if (s.stuck > 0) { if (s.mesh) { A.g.gfx.scene.remove(s.mesh); s.mesh = null; } s.stuck = 0; } };
  let EXPOSURE = null;
  const S = (o) => ({ ...o,
    async setup(M, A, T2, c) { logged(A.g); reacts(A.g); holdTrees(A, false);
      // the realm sets the lens's exposure every frame (src/world/realmenv.ts); a dark hall may ask for more of it
      if (EXPOSURE === null) { let v = A.g.gfx.exposure; Object.defineProperty(A.g.gfx, 'exposure', { get: () => v * EXPOSURE, set: (x) => { v = x; } }); }
      EXPOSURE = o.exposure ?? 1; every(() => noStuck(A)); if (o.hideShot) every(() => { for (const q of A.g.arsenal.shots) if (q.alive && q.mesh) q.mesh.visible = false; }); REACT = o.react || null; LOG.length = 0; for (const L of LAMPS.splice(0)) L.removeFromParent(); A.clean(true); A.tp(true); await o.setup(M, A, T2, c); A.hideClutter(); holdTrees(A, true); },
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
      // Silverbough in the sun: the lens climbs past the ring deck's edge to its tents, stair and rope bridges
      A.progress('mq8_seed', 12); A.clear();
      const p = A.at('plaza'); A.place(p.x, p.z + 4, 0, p.y);
      move(M, [p.x + 40, p.y - 6, p.z - 34], [p.x + 30, p.y + 8, p.z - 24], [p.x, p.y + 3, p.z], [p.x, p.y + 3, p.z], 4, 56);
      await M.secs(0.4);
    } }),
    S({ name: 't30-market', exposure: 2.1, dur: 3.5, async setup(M, A) {
      A.progress('mq6_forge', 8); A.clear();
      const p = A.at('market'); A.place(p.x - 6, p.z + 6, 0, p.y);
      move(M, lp(A, 'market', 14, 7, 4), lp(A, 'market', 9, 4.5, 1), lp(A, 'market', -6, 1.5, -2), lp(A, 'market', -8, 1.2, 0), 4, 55);
      await M.secs(0.4);
    } }),
    S({ name: 't30-heartchamber', dur: 3.5, async setup(M, A) {
      A.progress('mq9_king', 14); A.clear();
      const p = A.at('heartchamber'); A.place(p.x + 8, p.z + 15, 0, p.y);
      move(M, lp(A, 'heartchamber', 5, 6, 12), lp(A, 'heartchamber', -2, 3.5, 8), lp(A, 'heartchamber', 0, 1.5, 0), lp(A, 'heartchamber', 0, 1.2, 0), 4, 55);
      await M.secs(0.4);
    } }),
    S({ name: 't30-mossfall', dur: 3.5, async setup(M, A) {
      A.progress('mq3_barrow', 4); A.clear(); A.place(140, -138, 0);
      move(M, gp(A, 141, 2.5, -138), gp(A, 147, 1.8, -146), gp(A, 166, 9, -170), gp(A, 166, 8, -170), 4, 55);
      await M.secs(0.2);
    } }),
    // ------------------------------------------------------------- act 2: the play
    S({ name: 't30-horse', exposure: 1.65, dur: 3, async setup(M, A) {
      // the lodge horse at the gallop east along the west track, the lens ahead on her right
      A.progress('mq3_barrow', 4); A.clear();
      const yaw = yawTo(-196, -2, -125, -2);
      A.place(-196, -2, yaw); await M.secs(0.2);
      A.mountUp('horse', yaw); await M.secs(0.3); calm(A, 0.4);
      run(A, yaw, { sprint: true }); await M.secs(2);
      const m = A.g.mount;
      heroCam(M, A, { yaw, of: () => m.position, follow: true, ofYaw: () => m.yaw, az: [0.9, 1.05], d: [6, 5.2], h: 1.5, ahead: 1.6, lookUp: 1.6, secs: 3.4, fov: 52, k: 0.35, floor: 0.8 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-wolves', react: { k: 1.3, r: 0.2, light: 5 }, dur: 3, async setup(M, A, T2, c) {
      A.progress('mq3_barrow', 6);
      const f = await fight(M, A, -47.07, 32.41, -75, 50, 'lever', [['sw_wolf', 6, 0]]);
      c.f = f;
      const B = A.g.player.body.position, [fx, fz] = fwd(f.yaw), [rx, rz] = rgt(f.yaw), w = f.es[0];
      // the first shot checks the wolf's charge; it gathers itself, comes on and springs, and the second drops it in the air
      aimLine(A, f.yaw, w, 0.55); cue(A, w, []);
      const path = (n) => (n < 15 ? 5.5 + (15 - n) * 0.2 : n < 19 ? 5.5 - (n - 15) * 0.06 : Math.max(2.1, 5.26 - 0.082 * (n - 19) - 0.0014 * (n - 19) * (n - 19)));
      recoil(A, [15, 45], 0.13); topple(A, w, f.yaw); comesOn(A, f.yaw, w, path, 15, [38, 52], 0.45); supple(A, w, 1, 0.35);
      every(() => { if (T.rec && (H.frame - T.rec.f0) / T.rec.every >= 38 && !w.__falls) { w.__falls = true; w.hp = 1; REACT = { ...REACT, at: 1 }; } });   // it is in the air by then: the spark goes up with it
      lampOn(A, () => [B.x + rx * 2 + fx * 1.2, B.y + 2.6, B.z + rz * 2 + fz * 1.2], 0xffe6c0, 12, 6);
      heroCam(M, A, { yaw: f.yaw, az: [1.0, 0.9], d: [5.2, 4.6], h: 1.1, ahead: [2.75, 2.3], lookUp: 0.9, secs: 3.4, fov: 55, floor: 0.6 });
      A.stick({ aim: true }); await M.secs(0.1);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [15, 45], 0, null); } }),
    S({ name: 't30-zipline', dur: 3, async setup(M, A) {
      // down the zip line: the lens rides ahead of her and a little below, her face to it, both hands on the bar
      A.progress('mq8_seed', 12); A.clear();
      const l = A.at('lookout_top'); A.place(l.x, l.z, 0, l.y);
      A.ride('zip_crag', 0.4); const D = A.g.director;
      await M.secs(0.3);
      steadyCape(A);
      heroCam(M, A, { yaw: D.ride.yaw, of: () => D.ride.pos, follow: true, az: [0.6, 0.85], d: [4.6, 4], h: [0.2, 0.7], lookUp: 1.35, ahead: 0.3, secs: 3.4, fov: 52, k: 1 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-lift', dur: 3, async setup(M, A) {
      // up the Whisper Lift: the lens sinks past the cage as it climbs the giant's trunk
      A.progress('mq8_seed', 12); A.clear(); A.place(66.5, -48, 0);
      A.ride('whisper_lift', 0.45); const D = A.g.director;
      await M.secs(0.3);
      const y0 = D.ride.yaw; every(() => face(A, y0 - 1.5));
      heroCam(M, A, { yaw: y0, of: () => D.ride.pos, follow: true, az: [0.2, 1.1], d: [7.5, 6], h: [4.5, -1.5], lookUp: 1.4, secs: 3.2, fov: 52, k: 0.9 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-canoe', exposure: 1.8, weather: 'rain', dur: 3, async setup(M, A) {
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
    S({ name: 't30-crawlers', react: { k: 1.2, r: 0.4, light: 8 }, dur: 3, async setup(M, A, T2, c) {
      // a low push-in at her front quarter, the carbine on Glimmerdeep's crawlers among the crystals
      A.progress('mq6_forge', 8);
      const p = A.at('glimmer');
      const f = await fight(M, A, p.x - 6, p.z - 4, p.x + 4, p.z + 2, 'ar15', [['bk_crawler', 4.6, -1.1], ['bk_crawler', 5.8, -3], ['bk_crawler', 7, -4.2], ['bk_crawler', 7.8, -2.4]], { y: p.y, at: 0.3 });
      c.f = f;
      const B = A.g.player.body.position, [fx, fz] = fwd(f.yaw), [rx, rz] = rgt(f.yaw);
      lampOn(A, () => [B.x + rx * 2 + fx * 1.4, B.y + 2.1, B.z + rz * 2 + fz * 1.4], 0xffe0b4, 16, 7);
      duo(M, A, { yaw: f.yaw, e: f.es[0], az: [1.05, 0.8], d: [5.2, 4], h: [0.7, 0.6], foeR: 2, soft: 0.04, maxFov: 74 });
      await M.secs(0.1);
    }, async action(M, A, T2, c) { for (let i = 0; i < 4; i++) { const e = alive(c.f.es); if (e) A.track(e, 0.3); A.stick({ fire: true, aim: true }); await M.secs(0.55); A.stick({ aim: true }); await M.secs(0.15); } } }),
    S({ name: 't30-elk', exposure: 1.2, dur: 3, async setup(M, A) {
      A.progress('mq8_seed', 12); A.clear();
      const p = A.at('bridge_e'); const yaw = yawTo(p.x + 8, p.z, p.x - 10, p.z);
      A.place(p.x + 8, p.z, yaw, p.y); await M.secs(0.2);
      A.mountUp('elk', yaw); await M.secs(0.3); calm(A, 0.4);
      run(A, yaw, { sprint: true }); await M.secs(0.6);
      const m = A.g.mount;
      heroCam(M, A, { yaw, of: () => m.position, follow: true, ofYaw: () => m.yaw, az: [0.6, 0.8], d: 7, h: 1.3, ahead: 1, lookUp: 1.6, secs: 3.4, fov: 52, k: 0.35 });
      await M.secs(0.2);
    } }),
    S({ name: 't30-unit7', react: { stagger: 0.7, k: 1.6, r: 0.5 }, dur: 3, async setup(M, A, T2, c) {
      // an orbit from her side round to her front quarter, the Thunderbore rocking Unit Seven
      A.progress('mq6_forge', 9);
      const p = A.at('foundry');
      const f = await fight(M, A, p.x, p.z + 6, p.x, p.z - 6, 'thunderbore', [['el_unit_seven', 5, 0]], { y: p.y, at: 0.5 });
      c.f = f;
      const B = A.g.player.body.position, e = f.es[0]; supple(A, e);
      lampOn(A, () => [B.x + 2.2, B.y + 2.4, B.z - 1.6], 0xffc890, 30, 9);
      lampOn(A, () => [e.pos.x + 1.5, e.pos.y + 3, e.pos.z + 2.5], 0xffb070, 30, 9);
      duo(M, A, { yaw: f.yaw, e, az: [1.5, 0.95], d: [4.6, 3.9], h: [0.9, 1.1] });
      await M.secs(0.2);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30], 21); } }),
    S({ name: 't30-greybark', react: { stagger: 0.45, k: 1.8, r: 0.45 }, weather: 'mist', dur: 3, async setup(M, A, T2, c) {
      // low, at her front quarter: the treant looms over her, his swing broken by the second shot
      A.progress('mq9_king', 14);
      const f = await fight(M, A, -3.1, -231, -3, -215, 'revolver', [['el_greybark', 6, -0.8]], { at: 0.5 });
      c.f = f;
      const B = A.g.player.body.position, [fx, fz] = fwd(f.yaw), [rx, rz] = rgt(f.yaw);
      cue(A, f.es[0], [[27, 'sweep'], [58, 'slam']]); supple(A, f.es[0], 0.3);
      lampOn(A, () => [B.x + rx * 2.4 + fx * 1.6, B.y + 2, B.z + rz * 2.4 + fz * 1.6], 0xffd9a8, 18, 7);
      duo(M, A, { yaw: f.yaw, e: f.es[0], az: [1.25, 1.05], d: [4.8, 4.0], h: 0.5, floor: 0.35, maxFov: 78, foeR: 2.6 });
      await M.secs(0.2);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [15, 45, 75]); } }),
    S({ name: 't30-tarnmother', hideShot: true, react: { stagger: 0.5, k: 1.8, at: 0.42, r: 0.3 }, dur: 3, async setup(M, A, T2, c) {
      // a push-in as the Tarnmother lunges and the crossbow stops her in the leap, a warm key on the hunter, a cold rim on the spider
      A.progress('mq9_king', 14);
      const p = A.at('undertarn');
      const f = await fight(M, A, p.x - 6, p.z - 4, p.x + 1, p.z - 2.5, 'crossbow', [['bs_tarnmother', 9.5, 0.6]], { y: p.y, at: 0.5 });
      c.f = f;
      const B = A.g.player.body.position, e = f.es[0], [fx, fz] = fwd(f.yaw), [rx, rz] = rgt(f.yaw);
      cue(A, e, [[4, 'lunge', 0.45], [47, 'bite', 0.4]]); supple(A, e, 1, 0.35);
      lampOn(A, () => [B.x + rx * 2.5 + fx * 1.5, B.y + 2.2, B.z + rz * 2.5 + fz * 1.5], 0xffd6a0, 28, 9);
      lampOn(A, () => [e.pos.x + fx * 2.5 - rx * 2.5, e.pos.y + 4, e.pos.z + fz * 2.5 - rz * 2.5], 0x7fd0ff, 140, 14);
      lampOn(A, () => [e.pos.x + rx * 3.5 - fx * 1.5, e.pos.y + 3, e.pos.z + rz * 3.5 - fz * 1.5], 0xe6f0ff, 130, 12);
      lampOn(A, () => [B.x + fx * 13 - rx * 7, B.y + 6, B.z + fz * 13 - rz * 7], 0x6fb4e0, 420, 34);   // the hall behind them, else a black half frame
      duo(M, A, { yaw: f.yaw, e, az: [1.8, 1.2], d: [5, 3], h: [1.6, 0.5], soft: 0.25, foeR: 2.8, foeH: 3.2, secs: 2.2, heroLo: 0.3, heroM: 0.2, maxFov: 80 });
      await M.secs(0.4);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30]); } }),
    S({ name: 't30-king', react: { k: 1 }, dur: 3, async setup(M, A, T2, c) {
      // the Hollow King alone, whole to the tips: a low orbit as he rears and brings the crown down
      A.progress('mq9_king', 14);
      const p = A.at('crown');
      const f = await fight(M, A, p.x + 1, p.z + 9, p.x, p.z, 'starstring', [['bs_king', 8, 0, { y: p.y }]], { y: p.y, at: 0.45 });
      const e = f.es[0], K = [e.pos.x, e.pos.y, e.pos.z], f0 = H.frame, [fx, fz] = fwd(f.yaw), [rx, rz] = rgt(f.yaw);
      cue(A, e, [[0, 'king_stomp', 1], [37, 'king_antlers', 0.3]]); supple(A, e, 1, 0.2, 35);
      lampOn(A, () => [K[0] + rx * 4 - fx * 5, K[1] + 3, K[2] + rz * 4 - fz * 5], 0xfff0d8, 60, 16);
      let down = false;   // the ground answers the slam where his hooves land, in the frame (the game's own burst is under the hunter)
      every(() => { if (!down && e.state === 'attack') { down = true; const q = new A.g.THREE.Vector3(e.pos.x - fx * 2.4, e.pos.y + 0.1, e.pos.z - fz * 2.4); for (let i = 0; i < 5; i++) A.g.fx.dust(new A.g.THREE.Vector3(q.x + Math.sin(i * 1.26) * 1.6, q.y, q.z + Math.cos(i * 1.26) * 1.6), 5); A.g.fx.burst(q, 110, 11, 0.8, 0.12, [3, 1.5, 0.4], 4, 9); A.g.fx.light(q, 0xffb060, 110, 0.3, 18); } });
      every(() => { K[0] += (e.pos.x - K[0]) * 0.12; K[2] += (e.pos.z - K[2]) * 0.12; });
      M.cam({ pos: () => { const k = k01(f0, 3.4), a = 1.35 - 1.7 * k, d = 8.8 - 1.0 * k; return [K[0] + (rx * Math.sin(a) - fx * Math.cos(a)) * d, K[1] + 0.5 + 0.9 * k, K[2] + (rz * Math.sin(a) - fz * Math.cos(a)) * d]; }, at: () => [K[0], K[1] + 4.3, K[2]], fov: 66 });
      await M.secs(0.3);
    } }),
    S({ name: 't30-hero', react: { stagger: 0.6, from: 50, k: 2.6, r: 1.05, at: 0.52 }, dur: 3, async setup(M, A, T2, c) {
      // the heroic shot: low at her front quarter, her head against open sky, the lever rifle kicking in her
      // hands; the Hollow King charges in across the frame and the last shot stops him
      A.progress('mq9_king', 14);
      const p = A.at('crown');
      const f = await fight(M, A, p.x - 3, p.z - 2, p.x + 6, p.z - 2, 'lever', [['bs_king', 12, -6, { y: p.y }]], { y: p.y, at: 0.45 });
      c.f = f;
      const B = A.g.player.body.position, [fx, fz] = fwd(f.yaw), [rx, rz] = rgt(f.yaw);
      cue(A, f.es[0], [[16, 'king_charge', 0.8]]);
      const line = f.yaw + 0.34;   // the rifle on his near shoulder
      aimLine(A, line, f.es[0], 0.45); recoil(A, [60], 0.17);
      lampOn(A, () => [B.x + rx * 1.8 + fx * 1.4, B.y + 2.0, B.z + rz * 1.8 + fz * 1.4], 0xfff0d8, 16, 6);
      heroCam(M, A, { yaw: line, az: [1.2, 1.08], d: [2.4, 2.4], h: [0.55, 0.6], ahead: [1.45, 1.55], lookUp: [1.75, 1.85], secs: 3, fov: 65 });
      await M.secs(0.3);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [60], 0, null); } }),
    S({ name: 't30-ashmantle', react: { stagger: 0.7, k: 1.8, light: 10, blast: 14, r: 0.9, at: 0.42 }, dur: 3, async setup(M, A, T2, c) {
      // at her side, her face to the foe: Ashmantle comes at a run and the Thunderbore stops him
      A.progress('mq9_king', 14);
      const f = await fight(M, A, 111, -200, 95, -200, 'thunderbore', [['bs_ashmantle', 12.6, -0.4]], { at: 0.5 });
      c.f = f;
      const B = A.g.player.body.position, e = f.es[0], [fx, fz] = fwd(f.yaw), [rx, rz] = rgt(f.yaw);
      A.g.gfx.scene.traverse((o) => { if (o.name === 'sites:batch:moon') o.visible = false; });   // the cut runes glow like quest arrows
      cue(A, e, [[0, 'rush', 0.35], [52, 'swipe', 0.5]]);
      lampOn(A, () => [B.x + rx * 1.2 + fx * 1.9, B.y + 1.8, B.z + rz * 1.2 + fz * 1.9], 0xffd9a8, 16, 5);
      lampOn(A, () => [e.pos.x + rx * 2 - fx * 4, e.pos.y + 3, e.pos.z + rz * 2 - fz * 4], 0xffd9a8, 40, 12);
      duo(M, A, { yaw: f.yaw, e, az: [1.25, 1.0], d: [3.1, 2.8], h: [1.5, 1.1], floor: 0.8, foeR: 2.2, foeH: 4.4, soft: 0.35, heroLo: 0.7, heroM: 0.16, maxFov: 76 });
      await M.secs(0.4);
    }, async action(M, A, T2, c) { await cadence(M, A, c.f.es, [30], 21, 0.36); } }),
  );
  T.t30 = { heroCam, move, face, run, tough, foesAt, fight, volley, every, gp, lp, yawTo };
})();
