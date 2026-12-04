// Camera bot (lane R), evaluated in the page by scripts/cam.sh. It walks the hunter along every road,
// rides the forest roads on the horse and walks every route of the mines, the canopy and the Heartwood,
// with the real PlayerController, Mount and CameraRig stepped synchronously at 30 Hz. The view follows
// the way she walks, as a player's would; every `turnEvery` metres she stops and the view turns a full
// circle (once looking level, once looking down), as a player looks about.
//
// Every frame it asks of the lens (the camera after CameraRig.update):
//   inside  the near plane's ball (0.18 m) overlaps a collider other than the ground: a trunk, a root,
//           a rock, a building
//   near    that ball grown by a hand's width (0.1 m) does
//   crown   the lens is inside a tree's crown volume (src/world/crowns.ts)
//   ground  the near plane's ball is in the terrain
//   pop     the arm's length changes by more than 0.3 m in one frame (a jump in the view)
// and ten times a second it renders the view small (160 x 100) three ways: the scene, the scene with
// every foliage mesh hidden, and the hunter alone; `cover` is the share of the hunter's pixels that
// the foliage changes. A frame with cover over `coverMax` (0.3) is a foliage frame.
//
//   window.__cam.init(opts)  build the route list; returns the count per kind
//   window.__cam.next(ms)    run routes for about ms of wall time; returns progress
//   window.__cam.report()    the JSON report
(() => {
  const S = (window.__cam = { routes: [], done: 0, events: [], stats: [], opts: null });

  S.init = async (opts = {}) => {
    const p = window.__ph; if (!p) return 'no __ph';
    const L = await import('/src/world/layout.ts');
    const { CrownField } = await import('/src/world/crowns.ts');
    S.L = L; S.crowns = new CrownField(L.trees());
    // the leaves' sight line, as src/game/stage.ts sets it in the game (absent in older trees: no fade)
    S.sight = (await import('/src/core/gfx.ts')).shared.uSight ?? null;
    // lane U: the sight point as the game's stage sets it (opts.sight 'old': the hunter's chest, the
    // body's place plus 1.2 m, 2.0 m mounted, as before lane U); older trees have no sightPoint
    S.sightPoint = (await import('/src/game/stage.ts')).sightPoint ?? null;
    const o = (S.opts = Object.assign({ roads: true, mounted: true, realms: ['mines', 'canopy', 'heartwood'], turnEvery: 14, dt: 1 / 30, coverMax: 0.3, bound: 244, maxRoads: 99, every: 3 }, opts));
    S.routes = []; S.done = 0; S.events = []; S.stats = []; S.pops = [];
    const B = o.bound, inB = (x, z) => Math.abs(x) <= B && Math.abs(z) <= B;
    let roads = 0;
    for (const path of L.PATHS) {
      if (!o.roads || roads >= o.maxRoads) break;
      let s = L.resample(path.pts, 1.0, path.closed).map((q) => [q[0], q[1]]);
      let best = [], cur = [];
      for (const q of s) { if (inB(q[0], q[1])) cur.push(q); else { if (cur.length > best.length) best = cur; cur = []; } }
      if (cur.length > best.length) best = cur;
      if (best.length < 4) continue;
      roads++;
      S.routes.push({ kind: 'road', id: path.id, pts: best, mode: 'run' });
      if (o.mounted) S.routes.push({ kind: 'ride', id: path.id + '@horse', pts: best.slice().reverse(), mode: 'gallop' });
    }
    const REALM = { mines: ['/src/world/mines.ts', 'mineRoutes'], canopy: ['/src/world/canopy.ts', 'canopyRoutes'], heartwood: ['/src/world/heartwood.ts', 'heartRoutes'] };
    for (const realm of o.realms || []) {
      await p.world.ensureRealm(realm);
      const [mod, fn] = REALM[realm];
      for (const rt of (await import(mod))[fn]()) {
        const pts = [];
        for (let i = 1; i < rt.pts.length; i++) {
          const a = rt.pts[i - 1], b = rt.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
          for (let d = 0; d < l; d += 1) pts.push([a[0] + (b[0] - a[0]) * d / l, a[2] + (b[2] - a[2]) * d / l, a[1] + (b[1] - a[1]) * d / l]);
        }
        const e = rt.pts[rt.pts.length - 1]; pts.push([e[0], e[2], e[1]]);
        if (pts.length < 3) continue;
        S.routes.push({ kind: realm, id: realm + ':' + rt.id, pts, mode: 'run' });
      }
    }
    // the measuring renders
    const T = p.THREE;
    S.W = 160; S.H = 100;
    S.rt = new T.WebGLRenderTarget(S.W, S.H, { depthBuffer: true });
    S.buf = [new Uint8Array(S.W * S.H * 4), new Uint8Array(S.W * S.H * 4), new Uint8Array(S.W * S.H * 4)];
    S.mask = new T.Scene(); S.mask.overrideMaterial = new T.MeshBasicMaterial({ color: 0xffffff });
    S.foliage = [];
    p.gfx.scene.traverse((m) => {
      if (!m.isMesh || !m.material || Array.isArray(m.material)) return;
      const k = m.material.customProgramCacheKey ? m.material.customProgramCacheKey() : '';
      if (/^ph:(leaf|fern|grass|heartleaf)/.test(k)) S.foliage.push(m);
    });
    const count = {}; for (const r of S.routes) count[r.kind] = (count[r.kind] || 0) + 1;
    count.foliageMeshes = S.foliage.length;
    return JSON.stringify(count);
  };

  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  /** The share of the hunter's pixels that foliage changes (null when she is not on screen). */
  function cover() {
    const p = window.__ph, r = p.gfx.renderer, cam = p.gfx.camera, sc = p.gfx.scene, av = p.avatar.group;
    const sm = r.shadowMap, au = sm.autoUpdate; sm.autoUpdate = false; sm.needsUpdate = false;
    const prevT = r.getRenderTarget();
    r.setRenderTarget(S.rt);
    const read = (i) => r.readRenderTargetPixels(S.rt, 0, 0, S.W, S.H, S.buf[i]);
    try {
      r.setClearColor(0x000000, 1); r.clear(true, true, true); r.render(sc, cam); read(0);
      const vis = S.foliage.map((m) => m.visible); for (const m of S.foliage) m.visible = false;
      r.clear(true, true, true); r.render(sc, cam); read(1);
      S.foliage.forEach((m, i) => { m.visible = vis[i]; });
      // the hunter alone, flat white
      const parent = av.parent; S.mask.add(av);
      r.setClearColor(0x000000, 1); r.clear(true, true, true); r.render(S.mask, cam); read(2);
      parent.add(av);
    } finally { r.setRenderTarget(prevT); sm.autoUpdate = au; }
    const [a, b, m] = S.buf;
    let n = 0, hid = 0;
    for (let i = 0; i < m.length; i += 4) {
      if (m[i] < 128) continue;
      n++;
      const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      if (d > 30) hid++;
    }
    return n < 12 ? null : hid / n;
  }

  function runRoute(r) {
    const p = window.__ph, pl = p.player, body = pl.body, ph = p.world.physics, rig = p.rig, cam = p.gfx.camera, P = p.game.player, T = p.THREE;
    P.invuln = 1e9; if (P.dead) { P.dead = false; P.hp = P.maxHp; }
    const o = S.opts, dt = o.dt, pts = r.pts, n = pts.length;
    const acc = new Float64Array(n); for (let i = 1; i < n; i++) acc[i] = acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const total = acc[n - 1], has3 = pts[0].length > 2;
    const O3 = new T.Vector3(), DN = new T.Vector3(0, -1, 0), C = new T.Vector3();
    const floor3 = (x, y, z) => { const h = ph.raycast(O3.set(x, y + 0.9, z), DN, 2.5, 1); return h ? h.point.y : y; };
    const startAt = (i) => { const [x, z] = pts[i]; if (has3) { pl.teleport(x, floor3(x, pts[i][2], z) + 0.05, z); return; } const fy = p.world.floorY(x, S.L.groundHeight(x, z) + 1.5, z); pl.teleport(x, (fy ?? S.L.groundHeight(x, z)) + 0.05, z); };
    const dist = (q, pos) => has3 ? Math.hypot(q[0] - pos.x, q[1] - pos.z, (q[2] - pos.y) * 1.5) : Math.hypot(q[0] - pos.x, q[1] - pos.z);
    const mount = r.kind === 'ride' ? p.mount : null;
    startAt(0);
    if (mount) { mount.inRealm = true; mount.state = 'ridden'; mount.speed = mount.cruise = 0; mount.yaw = Math.atan2(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]); mount.position.copy(body.position); }
    rig.yaw = Math.atan2(pts[0][0] - pts[2][0], pts[0][1] - pts[2][1]); rig.pitch = 0.06; rig.snap(body.position);
    const intent = { x: 0, y: 1, yaw: 0, sprint: !!mount, jump: false, crouch: false, aiming: false };
    const res = { id: r.id, kind: r.kind, len: +total.toFixed(1), frames: 0, inside: 0, near: 0, crown: 0, ground: 0, pop: 0, sampled: 0, foliage: 0, coverSum: 0, stuck: 0, lookPop: 0, causes: {}, labels: {} };
    let lastW = null, lastLook = null; const LOOK = new T.Vector3();
    let idx = 0, t = 0, bestProg = 0, bestT = 0, nextTurn = o.turnEvery, spin = 0, spinPitch = 0.06, frame = 0, lastArm = -1;
    const maxT = total / 1.5 + 60;
    const ev = (kind, extra) => { if (S.events.length < 4000) S.events.push(Object.assign({ route: r.id, rk: r.kind, kind, x: +cam.position.x.toFixed(2), y: +cam.position.y.toFixed(2), z: +cam.position.z.toFixed(2), fx: +body.position.x.toFixed(1), fz: +body.position.z.toFixed(1), yaw: +rig.yaw.toFixed(2), spin: spin > 0 }, extra)); };
    while (t < maxT) {
      const pos = body.position;
      let bi = idx, bd = 1e9;
      for (let i = idx; i < Math.min(n, idx + 40); i++) { const d = dist(pts[i], pos); if (d < bd) { bd = d; bi = i; } }
      idx = bi;
      if (acc[idx] > bestProg + 1) { bestProg = acc[idx]; bestT = t; }
      if (idx >= n - 1 || total - acc[idx] < 0.8) break;
      if (spin <= 0 && acc[idx] >= nextTurn) { spin = Math.PI * 2; spinPitch = (Math.round(nextTurn / o.turnEvery) % 2) ? 0.06 : -0.32; nextTurn += o.turnEvery; }
      let j = idx; while (j < n - 1 && acc[j] - acc[idx] < 2.5) j++;
      const dx = pts[j][0] - pos.x, dz = pts[j][1] - pos.z, want = Math.atan2(-dx, -dz);
      intent.yaw = want;
      if (spin > 0) {
        intent.x = 0; intent.y = 0; const s = Math.min(spin, 2.4 * dt); rig.yaw += s; spin -= s;
        rig.pitch += (spinPitch - rig.pitch) * Math.min(1, dt * 4);
        bestT = t;
      } else {
        intent.x = 0; intent.y = 1;
        rig.yaw += wrap(want - rig.yaw) * Math.min(1, dt * 3);
        rig.pitch += (0.06 - rig.pitch) * Math.min(1, dt * 2);
      }
      pl.frozen = false;
      if (mount) { mount.move(dt, intent); mount.draw(dt); } else pl.update(dt, intent);
      ph.step(dt);
      t += dt; frame++;
      const v = pl.velocity, speed = Math.hypot(v.x, v.z);
      rig.update(dt, { feet: pos, mounted: !!mount, crouch: false, speed, grounded: pl.grounded, swimming: pl.swimming, portrait: p.gfx.portrait, exclude: body.collider });
      cam.updateMatrixWorld();
      const feet = mount ? mount.riderFeet : pos;
      if (S.sight) {
        const w = rig.fp < 0.5 && rig.heroAlpha > 0.5 ? 1 : 0;
        if (S.sightPoint && o.sight !== 'old') { const sp = S.sightPoint({ x: 0, y: 0, z: 0 }, pos, v, !!mount); S.sight.value.set(sp.x, sp.y, sp.z, w); }
        else S.sight.value.set(pos.x, pos.y + (mount ? 2.0 : 1.2), pos.z, w);
      }
      p.avatar.update(dt, feet, rig.yaw, mount ? { speed: 0, moveYaw: mount.yaw, grounded: true, crouch: true, swimming: false, vy: 0, stride: 0, face: mount.yaw, ride: 'sit', astride: true } : { speed, moveYaw: Math.atan2(-v.x, -v.z), grounded: pl.grounded, crouch: false, swimming: pl.swimming, vy: v.y, stride: t * speed * 1.7 }, false);
      p.avatar.setHidden(rig.fp > 0.55 || rig.heroAlpha < 0.5);
      // ---- the lens
      res.frames++;
      const c = cam.position;
      let inside = null, near = null, ground = false;
      ph.overlapSphere(c, 0.18, 1 | 16, (_t, h) => { if (h === body.collider) return; const lb = ph.labels.get(h) || '?'; if (lb === 'terrain') ground = true; else inside ??= lb; });
      if (!inside) ph.overlapSphere(c, 0.28, 1 | 16, (_t, h) => { if (h === body.collider) return; const lb = ph.labels.get(h) || '?'; if (lb !== 'terrain') near ??= lb; });
      const inCrown = S.crowns.at(c.x, c.y, c.z, 0);
      const arm = Math.hypot(c.x - pos.x, c.y - (pos.y + (mount ? 2.15 : 1.62)), c.z - pos.z);
      const pop = lastArm >= 0 && Math.abs(arm - lastArm) > 0.3;
      // lane U: why the arm jumped (the rig's own record of what bound it, rig.why), and the look's turn
      const w = rig.why, h0 = mount ? 2.15 : 1.62;
      const piv = { x: w.px - pos.x, y: w.py - pos.y - h0, z: w.pz - pos.z };
      let cause = '';
      if (pop && lastW) {
        const dd = w.dist - lastW.dist, dp = Math.hypot(piv.x - lastW.piv.x, piv.y - lastW.piv.y, piv.z - lastW.piv.z);
        if (Math.abs(dd) > 0.2) {
          if (dd > 0) cause = 'out';
          else {
            const m = Math.min(w.free, w.thin, w.ahead, w.crown);
            const by = m === w.crown ? 'crown' : m === w.free ? 'wall' : m === w.thin ? 'trunk' : 'ahead';
            cause = 'in:' + by + (w.dist <= Math.min(w.free, w.crown) + 1e-4 && -dd > (lastW.dist - w.target) * 0.6 ? ':snap' : ':ease');
          }
        } else if (dp > 0.15) cause = Math.abs(piv.y - lastW.piv.y) > Math.hypot(piv.x - lastW.piv.x, piv.z - lastW.piv.z) ? 'pivot:y' : 'pivot:xz';
        else cause = 'other';
        res.causes[cause] = (res.causes[cause] || 0) + 1;
      }
      cam.getWorldDirection(LOOK);
      const turnA = lastLook ? Math.acos(Math.min(1, LOOK.dot(lastLook))) : 0;
      if (lastLook && turnA > 0.2) { res.lookPop++; ev('lookPop', { a: +turnA.toFixed(2) }); }
      (lastLook ??= new T.Vector3()).copy(LOOK);
      lastW = { dist: w.dist, piv };
      lastArm = arm;
      if (inside) { res.inside++; res.labels[inside] = (res.labels[inside] || 0) + 1; ev('inside', { what: inside }); }
      else if (near) { res.near++; res.labels[near] = (res.labels[near] || 0) + 1; if (frame % 3 === 0) ev('near', { what: near }); }
      if (inCrown) { res.crown++; if (frame % 3 === 0) ev('crown'); }
      if (ground) { res.ground++; ev('ground'); }
      if (pop) { res.pop++; if (S.pops.length < 3000) S.pops.push({ route: r.id, cause, arm: +arm.toFixed(2), x: +pos.x.toFixed(1), z: +pos.z.toFixed(1), spin: spin > 0, free: +w.free.toFixed(2), thin: +w.thin.toFixed(2), ahead: +w.ahead.toFixed(2), crown: +w.crown.toFixed(2), dist: +w.dist.toFixed(2), want: +w.want.toFixed(2) }); }
      if (frame % o.every === 0 && !(rig.heroAlpha < 0.5)) {
        p.world.update(cam, 0);
        const k = o.coverage === false ? null : cover();
        if (k !== null) { res.sampled++; res.coverSum += k; if (k > o.coverMax) { res.foliage++; ev('foliage', { cover: +k.toFixed(2) }); } }
      }
      if (t - bestT > 4) { res.stuck++; let k = idx; while (k < n - 1 && acc[k] - acc[idx] < 5) k++; if (k >= n - 2) break; startAt(k); idx = k; bestProg = acc[k]; bestT = t; if (mount) mount.position.copy(body.position); rig.snap(body.position); lastArm = -1; lastW = null; lastLook = null; }
    }
    if (mount) mount.stable();
    res.coverMean = res.sampled ? +(res.coverSum / res.sampled).toFixed(3) : null; delete res.coverSum;
    res.time = +t.toFixed(1);
    return res;
  }

  S.next = (ms = 15000) => {
    const t0 = performance.now();
    while (S.done < S.routes.length && performance.now() - t0 < ms) {
      const r = S.routes[S.done];
      try { S.stats.push(runRoute(r)); } catch (e) { S.stats.push({ id: r.id, kind: r.kind, error: String(e && e.stack || e) }); }
      S.done++;
    }
    return JSON.stringify({ done: S.done, of: S.routes.length, events: S.events.length });
  };

  S.cover = cover;
  /** the three measuring renders as data URLs (scene, no foliage, hunter), for a look */
  S.debug = () => { const k = cover(); const out = [k]; for (const b of S.buf) { const c = document.createElement('canvas'); c.width = S.W; c.height = S.H; const g = c.getContext('2d'), im = g.createImageData(S.W, S.H); for (let y = 0; y < S.H; y++) im.data.set(b.subarray((S.H - 1 - y) * S.W * 4, (S.H - y) * S.W * 4), y * S.W * 4); g.putImageData(im, 0, 0); out.push(c.toDataURL()); } return out; };

  S.report = () => {
    const by = {};
    for (const s of S.stats) {
      const k = by[s.kind] ??= { routes: 0, metres: 0, frames: 0, inside: 0, near: 0, crown: 0, ground: 0, pop: 0, lookPop: 0, sampled: 0, foliage: 0, stuck: 0, errors: 0, labels: {}, causes: {} };
      k.routes++; if (s.error) { k.errors++; continue; }
      for (const f of ['frames', 'inside', 'near', 'crown', 'ground', 'pop', 'lookPop', 'sampled', 'foliage', 'stuck']) k[f] += s[f];
      for (const c in s.causes) k.causes[c] = (k.causes[c] || 0) + s.causes[c];
      k.metres += s.len;
      for (const l in s.labels) k.labels[l] = (k.labels[l] || 0) + s.labels[l];
    }
    for (const k in by) by[k].metres = Math.round(by[k].metres);
    const all = { frames: 0, inside: 0, near: 0, crown: 0, ground: 0, pop: 0, lookPop: 0, sampled: 0, foliage: 0 }, causes = {};
    for (const k in by) for (const c in by[k].causes) causes[c] = (causes[c] || 0) + by[k].causes[c];
    for (const k in by) for (const f in all) all[f] += by[k][f];
    return JSON.stringify({ opts: S.opts, when: new Date().toISOString(), all, causes, by, stats: S.stats, events: S.events, pops: S.pops });
  };
  return 'cambot ready';
})();
