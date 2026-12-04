// Snag finder, evaluated in the page by scripts/snag.sh. It drives the real PlayerController with
// real movement input (a stick held forward, the camera yaw steered at a point a few metres down the
// route) and steps the controller and the physics itself, synchronously, as fast as the CPU allows.
// Nothing is teleported along a route: a route starts with one teleport, and a stuck hunter is
// moved past the stop only after the stop is logged (roads), or the route ends there (lines, visits).
//
// It logs every place where the hunter
//   slow   makes under 45 % of the ground speed the controller asks for, for more than 0.4 s
//   stuck  makes under 1 m of progress along the route in 2 s
//   slide  stands on ground the body calls too steep (sliding) for more than 0.15 s
//   pop    changes height by more than 0.5 m in one frame on the ground (fall: a drop over 1.5 m)
// with the position and what it touched (the collider labels that Physics records as they are built).
//
//   window.__snag.init(opts)  build the route list; returns the count per kind
//   window.__snag.next(ms)    run routes for about ms of wall time; returns progress
//   window.__snag.report()    the JSON report
(() => {
  const SHAPES = ['ball', 'cuboid', 'capsule', 'segment', 'polyline', 'triangle', 'trimesh', 'heightfield', 'compound', 'convex', 'cylinder', 'cone', 'roundcuboid', 'roundtri', 'roundcyl', 'roundcone', 'roundconvex', 'halfspace', 'voxels'];
  const S = (window.__snag = { routes: [], done: 0, events: [], stats: [], t0: 0, opts: null });
  const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  S.init = async (opts = {}) => {
    const p = window.__ph; if (!p) return 'no __ph';
    const L = await import('/src/world/layout.ts');
    const { DOORS } = await import('/src/world/doors.ts');
    const { realmAt } = await import('/src/game/director.ts');
    S.L = L; S.realmAt = realmAt; S.H = await import('/src/world/hinges.ts');
    const plan = await import('/src/world/plan.ts');
    const o = (S.opts = Object.assign({ lines: 200, lineLen: 60, water: 40, seed: 1234, bound: 244, roadDt: 1 / 60, roads: true, visits: true, houses: true }, opts));
    S.routes = []; S.done = 0; S.events = []; S.stats = []; S.climbs = [];
    const B = o.bound, inB = (x, z) => Math.abs(x) <= B && Math.abs(z) <= B;
    // (a) every road and track, both directions, at a run
    const roadPts = [];
    for (const path of L.PATHS) {
      let s = L.resample(path.pts, 1.0, path.closed).map((q) => [q[0], q[1]]);
      if (path.closed) s.push(s[0].slice());
      // the longest run of samples inside the playable square
      let best = [], cur = [];
      for (const q of s) { if (inB(q[0], q[1])) cur.push(q); else { if (cur.length > best.length) best = cur; cur = []; } }
      if (cur.length > best.length) best = cur;
      if (best.length < 4) continue;
      for (const q of best) roadPts.push(q);
      if (!o.roads) continue;
      const mode = o.mounted ? 'gallop' : 'run';
      S.routes.push({ kind: 'road', id: path.id + '>', pts: best, mode, dt: o.roadDt });
      S.routes.push({ kind: 'road', id: path.id + '<', pts: best.slice().reverse(), mode, dt: o.roadDt });
    }
    // (e) into every building and out again: from the nearest road to 3 m out of its door, in through
    // the (hinged, shut) door to 1.6 m inside, and back out; at 60 Hz and at 30 Hz
    if (o.houses) for (const f of plan.footprints()) {
      const d = plan.doorOf(f), ax = d.x + d.nx * 3, az = d.z + d.nz * 3, ix = d.x - d.nx * 1.6, iz = d.z - d.nz * 1.6;
      let bi = 0, bd = 1e9;
      for (let i = 0; i < roadPts.length; i++) { const q = Math.hypot(roadPts[i][0] - ax, roadPts[i][1] - az); if (q < bd) { bd = q; bi = i; } }
      const line = (pts, x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); for (let k = 0; k < l; k += 0.5) pts.push([x0 + (x1 - x0) * k / l, z0 + (z1 - z0) * k / l]); return pts; };
      const pin = []; if (roadPts.length) line(pin, roadPts[bi][0], roadPts[bi][1], ax, az);
      line(pin, ax, az, ix, iz); pin.push([ix, iz]);
      const pout = line([], ix, iz, ax, az); pout.push([ax, az]);
      for (const [mode, dt] of [['run', 1 / 60], ['walk', 1 / 30]]) {
        S.routes.push({ kind: 'house', id: 'house:' + f.b.id + ':in@' + Math.round(1 / dt), pts: pin, mode, dt, fromRoad: +bd.toFixed(1) });
        S.routes.push({ kind: 'house', id: 'house:' + f.b.id + ':out@' + Math.round(1 / dt), pts: pout, mode, dt, inside: f.floors[0] });
      }
    }
    // (b) seeded random 60 m straight lines on the forest floor that keep out of deep water
    const rnd = mulberry(o.seed);
    const modes = ['walk', 'run', 'sprint'];
    let tries = 0, made = 0;
    while (made < o.lines && tries < 20000) {
      tries++;
      const x0 = (rnd() * 2 - 1) * (B - 4), z0 = (rnd() * 2 - 1) * (B - 4), a = rnd() * Math.PI * 2;
      const dx = Math.sin(a), dz = Math.cos(a), pts = [];
      let ok = true;
      for (let d = 0; d <= o.lineLen; d += 1) {
        const x = x0 + dx * d, z = z0 + dz * d;
        if (!inB(x, z)) { ok = false; break; }
        const gy = L.groundHeight(x, z), wy = L.waterLevel(x, z);
        if (wy - gy > 0.9) { ok = false; break; }                       // deep water
        if (Math.hypot(x - L.MANA.x, z - L.MANA.z) < L.MANA.trunkR + 3) { ok = false; break; } // inside the Heartpine
        pts.push([x, z]);
      }
      if (!ok) continue;
      const k = made % 6;
      S.routes.push({ kind: 'line', id: 'line' + made, pts, mode: modes[k % 3], dt: k < 3 ? 1 / 60 : 1 / 30 });
      made++;
    }
    // (d) seeded crossings of the pond, the inlet and the rivers: from dry ground, in to swimming depth
    // and out the other side (or back to the same bank), to find pinning at the edge and swim/walk bobbing
    const wr = mulberry(o.seed + 7), deep = (x, z) => L.waterLevel(x, z) - L.groundHeight(x, z);
    for (let made = 0, tries = 0; made < o.water && tries < 20000; tries++) {
      const cx = (wr() * 2 - 1) * (B - 4), cz = (wr() * 2 - 1) * (B - 4), a = wr() * Math.PI * 2;
      if (!(deep(cx, cz) > 1.6)) continue;
      const dx = Math.sin(a), dz = Math.cos(a), end = (s) => { let dry = 0; for (let d = 0; d < 70; d += 1) { const x = cx + dx * d * s, z = cz + dz * d * s; if (!inB(x, z)) return -1; dry = deep(x, z) > 0.02 ? 0 : dry + 1; if (dry >= 8) return d; } return -1; };
      const e1 = end(-1), e2 = end(1);
      if (e1 < 0 || e2 < 0) continue;
      const pts = [];
      for (let d = -e1; d <= e2; d += 1) pts.push([cx + dx * d, cz + dz * d]);
      S.routes.push({ kind: 'water', id: 'water' + made, pts, mode: made % 2 ? 'walk' : 'run', dt: made % 4 < 2 ? 1 / 60 : 1 / 30 });
      made++;
    }
    // (c) up to every POI, NPC, door and ride prompt on the forest floor, from the nearest road
    if (o.visits && roadPts.length) {
      const goals = [];
      for (const it of p.director.interactables) {
        if (it.realm !== 'forest' || !inB(it.pos.x, it.pos.z)) continue;
        if (it.kind === 'collectible' || it.kind === 'target') continue;
        goals.push({ id: it.id, x: it.pos.x, y: it.pos.y, z: it.pos.z, reach: 1.6 });
      }
      for (const d of DOORS) if (realmAt(d.x, d.y + 1, d.z) === 'forest' && inB(d.x, d.z)) goals.push({ id: 'door:' + d.id, x: d.x, y: d.y, z: d.z, reach: Math.min(2.2, d.r) });
      for (const q of L.POIS) if (q.id !== 'mana' && inB(q.x, q.z)) goals.push({ id: 'poi:' + q.id, x: q.x, y: L.groundHeight(q.x, q.z), z: q.z, reach: 3 });
      for (const g of goals) {
        let bi = 0, bd = 1e9;
        for (let i = 0; i < roadPts.length; i++) { const d = Math.hypot(roadPts[i][0] - g.x, roadPts[i][1] - g.z); if (d < bd) { bd = d; bi = i; } }
        const [sx, sz] = roadPts[bi], len = Math.max(bd, 0.01), pts = [];
        for (let d = 0; d < len; d += 1) pts.push([sx + (g.x - sx) * d / len, sz + (g.z - sz) * d / len]);
        pts.push([g.x, g.z]);
        S.routes.push({ kind: 'visit', id: g.id, pts, mode: 'run', dt: 1 / 60, goal: g });
      }
      // and each door straight on from 12 m out along the line it faces, from both sides (which side
      // is its front depends on the door: one of the two is the way in)
      for (const d of DOORS) for (const [side, sg] of [['~a', 1], ['~b', -1]]) {
        if (realmAt(d.x, d.y + 1, d.z) !== 'forest' || !inB(d.x, d.z)) continue;
        const fx = Math.sin(d.yaw ?? 0) * sg, fz = Math.cos(d.yaw ?? 0) * sg, pts = [];
        for (let k = 12; k >= 0; k -= 1) pts.push([d.x + fx * k, d.z + fz * k]);
        S.routes.push({ kind: 'visit', id: 'door:' + d.id + side, pts, mode: 'walk', dt: 1 / 60, goal: { id: d.id, x: d.x, y: d.y, z: d.z, reach: Math.min(2.2, d.r) } });
      }
    }
    const count = {}; for (const r of S.routes) count[r.kind] = (count[r.kind] || 0) + 1;
    return JSON.stringify(count);
  };

  // ------------------------------------------------------------------ one route
  const v3 = () => new window.__ph.THREE.Vector3();
  let O, D;
  const describe = (h) => {
    const ph = window.__ph.world.physics, c = ph.world.getCollider(h);
    if (!c) return null;
    const t = c.translation();
    return { label: ph.labels.get(h) || String(ph.tagOf(h) ?? '?'), shape: SHAPES[c.shapeType()] || String(c.shapeType()), at: [+t.x.toFixed(2), +t.y.toFixed(2), +t.z.toFixed(2)] };
  };
  /** What stops the body: sphere casts ahead at knee, waist and chest height, then what is underfoot. */
  const touching = (pos, dx, dz) => {
    const p = window.__ph, ph = p.world.physics, body = p.player.body, out = [], seen = new Set();
    O ??= v3(); D ??= v3();
    const add = (h, why) => { if (h < 0 || seen.has(h)) return; seen.add(h); const d = describe(h); if (d) { d.why = why; out.push(d); } };
    if (body.blockedBy >= 0) add(body.blockedBy, 'blocked');
    const l = Math.hypot(dx, dz) || 1; D.set(dx / l, 0, dz / l);
    for (const hy of [0.55, 1.0, 1.45]) {
      O.set(pos.x, pos.y + hy, pos.z);
      const hit = ph.sphereCast(O, D, 0.3, 0.75, 1 | 16, body.collider);
      if (hit) add(hit.collider, 'ahead@' + hy);
    }
    // also sideways, for a body squeezed between two things
    for (const s of [-1, 1]) {
      D.set((-dz / l) * s, 0, (dx / l) * s); O.set(pos.x, pos.y + 0.8, pos.z);
      const hit = ph.sphereCast(O, D, 0.3, 0.3, 1 | 16, body.collider);
      if (hit) add(hit.collider, s < 0 ? 'right' : 'left');
    }
    add(body.groundCollider, 'under');
    return out;
  };

  function runRoute(r) {
    const p = window.__ph, pl = p.player, body = pl.body, ph = p.world.physics, L = S.L, P = p.game.player;
    P.invuln = 1e9; if (P.dead) { P.dead = false; P.hp = P.maxHp; }
    const pts = r.pts, n = pts.length;
    // arclength
    const acc = new Float64Array(n); for (let i = 1; i < n; i++) acc[i] = acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const total = acc[n - 1];
    const startAt = (i) => { const [x, z] = pts[i]; const fy = p.world.floorY(x, r.inside != null ? r.inside + 0.2 : L.groundHeight(x, z) + 1.5, z); pl.teleport(x, (fy ?? L.groundHeight(x, z)) + 0.05, z); };
    let si = 0;
    // a line or a visit can start inside something: move the start on until the body is clear
    const clear = (i) => { const [x, z] = pts[i]; const gy = r.inside ?? L.groundHeight(x, z); let hit = false; O ??= v3(); ph.overlapSphere(O.set(x, gy + 1.0, z), 0.45, 1 | 16, (tag, h) => { const lb = ph.labels.get(h); if (lb !== 'terrain') hit = true; }); return !hit; };
    // a prompt within reach of the road is reached where the road is
    if (r.goal && Math.hypot(r.goal.x - pts[0][0], r.goal.z - pts[0][1]) < r.goal.reach) return { id: r.id, kind: r.kind, mode: r.mode, len: 0, slow: 0, stuck: 0, slide: 0, pop: 0, fall: 0, steep: 0, skips: 0, time: 0, end: 'reached', at: [pts[0][0], pts[0][1]] };
    while (si < n - 2 && !clear(si)) si++;
    if (si > 0 && si >= n - 2) return { id: r.id, kind: r.kind, skipped: 'start blocked' };
    const mount = S.opts.mounted && r.kind === 'road' ? p.mount : null;
    if (mount) {
      mount.state = 'ridden'; mount.speed = mount.cruise = 0;
      mount.yaw = Math.atan2(pts[si][0]-pts[si+1][0], pts[si][1]-pts[si+1][1]);
    }
    startAt(si);
    const intent = { x: 0, y: r.mode === 'walk' ? 0.5 : 1, yaw: 0, sprint: !!mount || r.mode === 'sprint', jump: false, crouch: false, aiming: false };
    const dt = r.dt, look = 2.5;
    let idx = si, prog = acc[si], t = 0, lastStart = 0, lastY = body.position.y;
    let slowT = 0, slowAt = null, slowMin = 1, slideT = 0, slideAt = null, steepT = 0, steepAt = null, wasClimbing = false, wasSwim = pl.swimming; const flips = [];
    let bestProg = prog, bestT = 0, airTop = null;
    const ev = (kind, at, extra) => { const e = Object.assign({ route: r.id, rk: r.kind, kind, x: +at.x.toFixed(2), y: +at.y.toFixed(2), z: +at.z.toFixed(2), mode: r.mode, dt: +(1 / dt).toFixed(0), dir: [+(dirx / (Math.hypot(dirx, dirz) || 1)).toFixed(2), +(dirz / (Math.hypot(dirx, dirz) || 1)).toFixed(2)] }, extra); S.events.push(e); return e; };
    const res = { id: r.id, kind: r.kind, mode: r.mode, len: +(total - acc[si]).toFixed(1), slow: 0, stuck: 0, slide: 0, pop: 0, fall: 0, steep: 0, skips: 0, time: 0, end: null };
    const maxT = (total / 1.2) + 20;
    let dirx = 0, dirz = 0;
    for (const d of S.H.HINGES) S.H.setHinge(d, 0);
    while (t < maxT) {
      const pos = body.position;
      // nearest route sample ahead of where we are (search a window forward)
      let bi = idx, bd = 1e9;
      for (let i = idx; i < Math.min(n, idx + 40); i++) { const d = Math.hypot(pts[i][0] - pos.x, pts[i][1] - pos.z); if (d < bd) { bd = d; bi = i; } }
      idx = bi; prog = acc[idx];
      if (prog > bestProg + 1) { bestProg = prog; bestT = t; }
      // finished?
      if (r.goal) { const g = r.goal; if (Math.hypot(g.x - pos.x, g.z - pos.z) < g.reach && Math.abs(g.y - pos.y) < 2.2) { res.end = 'reached'; break; }
        // under a prompt that stands up a structure (a lookout rail): reached its foot, its stairs are the way up
        if (Math.hypot(g.x - pos.x, g.z - pos.z) < g.reach && g.y - pos.y >= 2.2) { res.end = 'foot'; break; } }
      else if (idx >= n - 1 || total - prog < 0.8) { res.end = 'end'; break; }
      // steer at the point `look` metres on
      let j = idx; while (j < n - 1 && acc[j] - acc[idx] < look) j++;
      const tx = pts[j][0], tz = pts[j][1];
      dirx = tx - pos.x; dirz = tz - pos.z;
      if (Math.hypot(dirx, dirz) < 0.05) { dirx = pts[Math.min(n - 1, j + 1)][0] - pos.x; dirz = pts[Math.min(n - 1, j + 1)][1] - pos.z; }
      intent.yaw = Math.atan2(-dirx, -dirz);
      const x0 = pos.x, z0 = pos.z, y0 = pos.y, wasG = body.grounded;
      pl.frozen = false;
      if (mount) mount.move(dt, intent);
      else pl.update(dt, intent);
      ph.step(dt);
      { const l = Math.hypot(dirx, dirz) || 1; S.H.updateHinges(dt, pos.x, pos.y, pos.z, body.radius, dirx / l, dirz / l, body.blockedBy); }
      t += dt;
      const hs = Math.hypot(pos.x - x0, pos.z - z0) / dt, wish = mount ? mount.targetSpeed : pl.wishSpeed;
      // a climb over a log or low wall is a way past, not a snag: counted, not judged
      const climbing = (pl.climbing ?? -1) >= 0;
      if (climbing && !wasClimbing) { res.climb = (res.climb || 0) + 1; S.climbs.push({ route: r.id, rk: r.kind, x: +pos.x.toFixed(2), y: +pos.y.toFixed(2), z: +pos.z.toFixed(2), touch: touching(pos, dirx, dirz) }); }
      wasClimbing = climbing;
      // bobbing: in and out of swimming three times inside four seconds
      if (pl.swimming !== wasSwim) { wasSwim = pl.swimming; flips.push(t); while (flips.length && t - flips[0] > 4) flips.shift(); if (flips.length >= 3) { res.bob = (res.bob || 0) + 1; ev('bob', pos, { flips: flips.length }); flips.length = 0; } }
      // pop: a jump in height on the ground (a free fall is not one; a drop of over 1.5 m is logged as a fall)
      const dy = pos.y - y0;
      if (Math.abs(dy) > 0.5 && (dy > 0 || (wasG && body.grounded))) { res.pop++; ev('pop', pos, { dy: +dy.toFixed(2), touch: touching(pos, dirx, dirz) }); }
      if (!body.grounded && !pl.swimming) { if (airTop === null) airTop = y0; } else if (airTop !== null) { if (airTop - pos.y > 1.5) { res.fall++; ev('fall', pos, { drop: +(airTop - pos.y).toFixed(1) }); } airTop = null; }
      // slow (against what the controller asked for; ignore the first half second of a start)
      if ((mount ? t-lastStart > 2 : t > 0.5) && wish > 0.8 && hs < wish * 0.45 && !climbing) {
        if (slowT === 0) slowAt = { x: pos.x, y: pos.y, z: pos.z, touch: touching(pos, dirx, dirz), wish };
        slowT += dt; slowMin = Math.min(slowMin, hs / wish);
      } else {
        if (slowT > 0.4) { res.slow++; ev('slow', slowAt, { dur: +slowT.toFixed(2), frac: +slowMin.toFixed(2), wish: +slowAt.wish.toFixed(2), swim: pl.swimming, touch: slowAt.touch }); }
        slowT = 0; slowMin = 1;
      }
      // the controller itself asks for nothing: slope limit (a cliff) or deep wading
      if (t > 0.5 && pl.slopeK < 0.3 && !pl.swimming) { if (steepT === 0) steepAt = { x: pos.x, y: pos.y, z: pos.z }; steepT += dt; }
      else { if (steepT > 0.4) { res.steep++; ev('steep', steepAt, { dur: +steepT.toFixed(2) }); } steepT = 0; }
      // slide
      if (body.sliding) { if (slideT === 0) slideAt = { x: pos.x, y: pos.y, z: pos.z, touch: touching(pos, dirx, dirz), n: body.groundNormal.y }; slideT += dt; }
      else { if (slideT > 0.15) { res.slide++; ev('slide', slideAt, { dur: +slideT.toFixed(2), ny: +slideAt.n.toFixed(2), touch: slideAt.touch }); } slideT = 0; }
      // stuck: no progress for 2 s
      if (t - bestT > 2) {
        res.stuck++;
        ev('stuck', pos, { prog: +(prog - acc[si]).toFixed(1), touch: touching(pos, dirx, dirz), swim: pl.swimming, wish: +wish.toFixed(2), barrier: mount?.barrier });
        slowT = 0; slideT = 0; steepT = 0;
        if (r.kind !== 'road') { res.end = 'stuck'; break; }
        // roads: log it and carry on from 4 m further along
        let k = idx; while (k < n - 1 && acc[k] - acc[idx] < 4) k++;
        if (k >= n - 2) { res.end = 'stuck'; break; }
        res.skips++; startAt(k); lastStart = t; idx = k; bestProg = acc[k]; bestT = t;
      }
      lastY = pos.y;
    }
    if (!res.end) res.end = 'timeout';
    res.time = +t.toFixed(1);
    res.at = [+body.position.x.toFixed(1), +body.position.z.toFixed(1)];
    if (mount) mount.stable();
    void lastY;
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

  S.report = () => {
    const sum = {};
    for (const e of S.events) { const k = e.rk + ':' + e.kind; sum[k] = (sum[k] || 0) + 1; }
    sum.climbs = S.stats.reduce((n, s) => n + (s.climb || 0), 0);
    const lines = S.stats.filter((s) => s.kind === 'line'), visits = S.stats.filter((s) => s.kind === 'visit');
    return JSON.stringify({
      opts: S.opts, when: new Date().toISOString(),
      summary: sum,
      climbs: S.climbs,
      roads: { routes: S.stats.filter((s) => s.kind === 'road').length, events: S.events.filter((e) => e.rk === 'road').length },
      lines: { routes: lines.length, clean: lines.filter((s) => s.end === 'end' && !s.slow && !s.slide && !s.pop).length, stopped: lines.filter((s) => s.end === 'stuck').length },
      water: (() => { const w = S.stats.filter((s) => s.kind === 'water'); return { routes: w.length, crossed: w.filter((s) => s.end === 'end').length, stopped: w.filter((s) => s.end === 'stuck').map((s) => s.id), bobs: w.reduce((n, s) => n + (s.bob || 0), 0) }; })(),
      houses: (() => { const h = S.stats.filter((s) => s.kind === 'house'); return { routes: h.length, clean: h.filter((s) => s.end === 'end' && !s.stuck && !s.slow && !s.pop).length, out: h.map((s) => s.id + ' ' + s.end + (s.slow ? ' slow' + s.slow : '') + (s.pop ? ' pop' + s.pop : '') + (s.stuck ? ' stuck' : '')) }; })(),
      visits: { routes: visits.length, reached: visits.filter((s) => s.end === 'reached').length, stopped: visits.filter((s) => s.end !== 'reached').map((s) => s.id) },
      routes: S.routes.map((r) => ({ id: r.id, kind: r.kind, a: r.pts[0].map((v) => +v.toFixed(1)), b: r.pts[r.pts.length - 1].map((v) => +v.toFixed(1)), pts: r.kind === 'road' && r.id.endsWith('>') ? r.pts.filter((_, i) => i % 4 === 0).map((q) => [+q[0].toFixed(1), +q[1].toFixed(1)]) : undefined })),
      stats: S.stats,
      events: S.events,
    });
  };
  return 'snagbot ready';
})();
