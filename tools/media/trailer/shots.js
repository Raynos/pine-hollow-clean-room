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
