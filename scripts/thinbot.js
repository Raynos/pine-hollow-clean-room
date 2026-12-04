// Thin-occluder and talk-camera bot (lane W), evaluated in the page by scripts/thin.sh. With the real
// PlayerController and CameraRig stepped at 30 Hz (as scripts/cambot.js does) it walks three places
// the blind review named, turning the view a full circle every few metres:
//   porch      the length of Hollow Lodge's porch and down its steps
//   firstwalk  the first walk of a new game: from the start, along the HUD route, to Maren
//   arena      the top two decks of the Cinder Lookout, where Garrick Vane is fought
// Every frame the third-person view shows the hunter it casts rays from the lens to 21 points on her
// body (7 heights, 3 across) and asks what each meets first. A thin upright (a cylinder collider up to
// 0.6 m in radius: a trunk, a post, a pillar) counts as hiding the point by the share of it the game
// draws there: all of it on trees without the lane W fade, and 1 - the fade's cut (src/game/occluders.ts
// ThinFade.cutAt, the shader's own rule) with it. A frame where thin things hide more than a third of
// her is a `thin` frame; one where walls or rock do is a `wall` frame. It also counts the arm's pops.
//
// talks(): every quest giver and vendor in the four realms, approached from up to four sides: the
// hunter stands 2.2 m off and the talk shot runs for 4 s (src/game/stage.ts, the game's own); then rays
// from the lens to 21 points on the speaker ask what hides them (the world, with the fade as above, or
// the hunter's own body), and whether the speaker's face is in the picture.
//
//   window.__thin.run(name)  one place; returns its counts
//   window.__thin.talks()    the talk scenes; returns counts and the bad scenes
(() => {
  const S = (window.__thin = {});
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const THIN = 0.6;

  async function routes() {
    const p = window.__ph, L = await import('/src/world/layout.ts');
    const lo = L.poi('lodge'), ly = -0.9, c = Math.cos(ly), s = Math.sin(ly);
    const W = (lx, lz) => [lo.x + lx * c + lz * s, lo.z - lx * s + lz * c];
    const warden = p.director.interactables.find((i) => i.ref === 'warden');
    const fy = warden.pos.y;
    const line = (a, b, y, step = 1) => { const out = [], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d <= l; d += step) out.push([a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l, y]); return out; };
    // the porch: its length, then out of the door's way and down the steps
    const porch = [...line(W(3.5, -6.8), W(3.5, 6.8), fy), ...line(W(3.6, 6.4), W(3.6, 0.3), fy), ...line(W(4.4, 0), W(8.5, 0), fy - 0.6)];
    // the first walk: the HUD's route from the start to Maren (src/ui/atlas.ts)
    const A = await import('/src/ui/atlas.ts'), R = await import('/src/ui/route.ts');
    const st = (await import('/src/world/locs.ts')).loc('start').pos;
    const r = R.findRoute(A.forestRoads(), st.x, st.z, warden.pos.x, warden.pos.z, { offroad: 2.4, k: 6, reach: 150 });
    const walk = [];
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let d = 0; d < l; d += 1) walk.push([a[0] + (b[0] - a[0]) * d / l, a[1] + (b[1] - a[1]) * d / l]); }
    walk.push(r.pts[r.pts.length - 1]);
    // the lookout: the top deck (Vane's) and the one under it, round inside the rail
    const C = L.CRAG, gy = L.groundHeight(C.x, C.z);
    const ring = (h, y) => { const q = [[-h, -h], [h, -h], [h, h], [-h, h], [-h, -h]].map(([x, z]) => [C.x + x, C.z + z]); let out = []; for (let i = 1; i < q.length; i++) out = out.concat(line(q[i - 1], q[i], y, 0.8)); return out; };
    const arena = [...ring(4.3, gy + 20.8), ...ring(4.0, gy + 15.6)];
    // the woods: the south track (the Birch Run, where the review's portrait lens went into the hunter
    // beside a trunk), its wooded verges as much as its middle: the walk weaves 3 m either side of it
    const sp = L.PATHS.find((q) => q.id === 'south'), ss = L.resample(sp.pts, 1.0, sp.closed);
    const woods = ss.map((q, i) => { const a = ss[Math.max(0, i - 1)], b = ss[Math.min(ss.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, w = 3 * Math.sin(i / 9); return [q[0] - dz / l * w, q[1] + dx / l * w]; }).filter(([x, z]) => Math.abs(x) < 244 && Math.abs(z) < 244);
    return { porch: { pts: porch, turnEvery: 3 }, firstwalk: { pts: walk, turnEvery: 10 }, arena: { pts: arena, turnEvery: 4 }, woods: { pts: woods, turnEvery: 6 } };
  }

  /** what the rays from the lens to points on a body meet: { thin, wall, self } shares (0..1) */
  function hidden(cam, feet, right, opts) {
    const p = window.__ph, ph = p.world.physics, T = p.THREE, tf = p.thinFade;
    const pick = new Set(tf ? tf.picked.map((u) => u.handle) : []);
    const D = (S._d ??= new T.Vector3()), P = (S._p ??= new T.Vector3());
    let n = 0, thin = 0, wall = 0, self = 0;
    for (const hy of [0.2, 0.45, 0.7, 0.95, 1.2, 1.45, 1.65]) for (const lat of [-0.18, 0, 0.18]) {
      P.set(feet.x + right.x * lat, feet.y + hy, feet.z + right.z * lat);
      D.subVectors(P, cam); const len = D.length(); D.multiplyScalar(1 / len); n++;
      // the hunter's own body (a 0.28 m capsule over her feet) between the lens and a speaker
      if (opts.hunter) {
        const h = opts.hunter, dx = h.x - cam.x, dz = h.z - cam.z, t = Math.max(0, Math.min(len, (dx * D.x + dz * D.z) / Math.max(1e-6, D.x * D.x + D.z * D.z)));
        const qx = cam.x + D.x * t, qy = cam.y + D.y * t, qz = cam.z + D.z * t;
        if (t < len - 0.3 && Math.hypot(qx - h.x, qz - h.z) < 0.28 && qy > h.y && qy < h.y + 1.75) { self++; continue; }
      }
      const hit = ph.raycast(cam, D, len - 0.05, 1, opts.exclude);
      if (!hit) continue;
      if (ph.isThin(hit.collider, THIN)) thin += pick.has(hit.collider) ? 1 - tf.cutAt(hit.point, cam) : 1;
      else wall++;   // walls, rock, decks and the ground itself
    }
    return { thin: thin / n, wall: wall / n, self: self / n };
  }

  S.run = async (name, o = {}) => {
    const p = window.__ph, pl = p.player, body = pl.body, ph = p.world.physics, rig = p.rig, cam = p.gfx.camera, P = p.game.player, T = p.THREE;
    S.R ??= await routes();
    const r = S.R[name], pts = r.pts, n = pts.length, dt = 1 / 30;
    P.invuln = 1e9; if (P.dead) { P.dead = false; P.hp = P.maxHp; }
    const acc = new Float64Array(n); for (let i = 1; i < n; i++) acc[i] = acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const total = acc[n - 1], has3 = pts[0].length > 2;
    const O3 = new T.Vector3(), DN = new T.Vector3(0, -1, 0), RT = new T.Vector3();
    const floor3 = (x, y, z) => { const h = ph.raycast(O3.set(x, y + 0.9, z), DN, 2.5, 1); return h ? h.point.y : y; };
    const startAt = (i) => { const [x, z] = pts[i]; if (has3) pl.teleport(x, floor3(x, pts[i][2], z) + 0.05, z); else { const fy = p.world.floorY(x, p.groundHeight(x, z) + 1.5, z); pl.teleport(x, (fy ?? p.groundHeight(x, z)) + 0.05, z); } };
    const dist = (q, pos) => has3 ? Math.hypot(q[0] - pos.x, q[1] - pos.z, (q[2] - pos.y) * 1.5) : Math.hypot(q[0] - pos.x, q[1] - pos.z);
    startAt(0);
    rig.yaw = Math.atan2(pts[0][0] - pts[2][0], pts[0][1] - pts[2][1]); rig.pitch = 0.06; rig.snap(body.position);
    const intent = { x: 0, y: 1, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false };
    const res = { name, metres: +total.toFixed(0), frames: 0, seen: 0, thin: 0, wall: 0, thinSum: 0, pop: 0, arm: 0, short: 0, hood: 0, inside: 0, stuck: 0, worst: [] };
    let idx = 0, t = 0, bestProg = 0, bestT = 0, nextTurn = r.turnEvery, spin = 0, lastArm = -1;
    const maxT = total / 1.5 + 60;
    while (t < maxT) {
      const pos = body.position;
      let bi = idx, bd = 1e9;
      for (let i = idx; i < Math.min(n, idx + 40); i++) { const d = dist(pts[i], pos); if (d < bd) { bd = d; bi = i; } }
      idx = bi;
      if (acc[idx] > bestProg + 0.5) { bestProg = acc[idx]; bestT = t; }
      if (idx >= n - 1 || total - acc[idx] < 0.8) break;
      if (spin <= 0 && acc[idx] >= nextTurn) { spin = Math.PI * 2; nextTurn += r.turnEvery; }
      let j = idx; while (j < n - 1 && acc[j] - acc[idx] < 2.0) j++;
      const want = Math.atan2(-(pts[j][0] - pos.x), -(pts[j][1] - pos.z));
      intent.yaw = want;
      if (spin > 0) { intent.y = 0; const s = Math.min(spin, 2.4 * dt); rig.yaw += s; spin -= s; bestT = t; }
      else { intent.y = 1; rig.yaw += wrap(want - rig.yaw) * Math.min(1, dt * 3); rig.pitch += (0.06 - rig.pitch) * Math.min(1, dt * 2); }
      pl.frozen = false; pl.update(dt, intent); ph.step(dt);
      t += dt;
      const v = pl.velocity, speed = Math.hypot(v.x, v.z);
      rig.update(dt, { feet: pos, mounted: false, crouch: false, speed, grounded: pl.grounded, swimming: pl.swimming, portrait: p.gfx.portrait, exclude: body.collider });
      cam.updateMatrixWorld();
      p.thinFade?.update(cam.position, pos, false, rig.fp < 0.5 ? rig.heroAlpha : 0, null);
      res.frames++;
      const c = cam.position, arm = Math.hypot(c.x - pos.x, c.y - pos.y - 1.62, c.z - pos.z);
      if (lastArm >= 0 && Math.abs(arm - lastArm) > 0.3) res.pop++;
      lastArm = arm; res.arm += arm; if (arm < 2.2) res.short++;
      // the lens in the hood (the hunter faded out), and the lens inside a collider (a trunk it passed)
      if (rig.fp < 0.5 && rig.heroAlpha < 0.5) res.hood++;
      let inside = false; ph.overlapSphere(c, 0.18, 1 | 16, (_t, hd) => { if (hd !== body.collider && ph.labels.get(hd) !== 'terrain') inside = true; }); if (inside) res.inside++;
      if (rig.fp < 0.5 && rig.heroAlpha > 0.5) {
        res.seen++;
        RT.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));
        const h = hidden(c, pos, RT, { exclude: body.collider });
        res.thinSum += h.thin;
        if (h.thin > 1 / 3) { res.thin++; if (res.worst.length < 12 && res.thin % 5 === 1) res.worst.push({ x: +pos.x.toFixed(1), y: +pos.y.toFixed(1), z: +pos.z.toFixed(1), yaw: +rig.yaw.toFixed(2), cover: +h.thin.toFixed(2) }); }
        if (h.wall > 1 / 3) res.wall++;
      }
      if (t - bestT > 4) { res.stuck++; let k = idx; while (k < n - 1 && acc[k] - acc[idx] < 3) k++; if (k >= n - 2) break; startAt(k); idx = k; bestProg = acc[k]; bestT = t; rig.snap(body.position); lastArm = -1; }
    }
    res.thinMean = res.seen ? +(res.thinSum / res.seen).toFixed(3) : null; delete res.thinSum;
    res.arm = res.frames ? +(res.arm / res.frames).toFixed(2) : null;
    return JSON.stringify(res);
  };

  /** Stand at every point of a grid (step metres) within r of (cx, cz) and look 16 ways, letting the arm
   *  settle each time: how many of those views have the lens in the hood or inside something. */
  S.probe = (cx, cz, r = 12, step = 2) => {
    const p = window.__ph, pl = p.player, body = pl.body, ph = p.world.physics, rig = p.rig, cam = p.gfx.camera, dt = 1 / 30;
    const out = { views: 0, hood: 0, inside: 0, short: 0, arm: 0, bad: [] };
    for (let x = cx - r; x <= cx + r; x += step) for (let z = cz - r; z <= cz + r; z += step) {
      if (Math.hypot(x - cx, z - cz) > r) continue;
      const fy = p.world.floorY(x, p.groundHeight(x, z) + 1.5, z) ?? p.groundHeight(x, z);
      let blocked = false; ph.overlapSphere({ x, y: fy + 0.9, z }, 0.35, 1, () => { blocked = true; }); if (blocked) continue;
      pl.teleport(x, fy + 0.05, z);
      for (let k = 0; k < 16; k++) {
        rig.yaw = k * Math.PI / 8; rig.pitch = 0.06; rig.snap(body.position);
        for (let f = 0; f < 45; f++) rig.update(dt, { feet: body.position, mounted: false, crouch: false, speed: 0, grounded: true, swimming: false, portrait: p.gfx.portrait, exclude: body.collider });
        const c = cam.position, f = body.position, arm = Math.hypot(c.x - f.x, c.y - f.y - 1.62, c.z - f.z);
        out.views++; out.arm += arm; if (arm < 2.2) out.short++;
        let inside = false; ph.overlapSphere(c, 0.18, 1 | 16, (_t, hd) => { if (hd !== body.collider && ph.labels.get(hd) !== 'terrain') inside = true; });
        if (inside) out.inside++;
        if (rig.heroAlpha < 0.5) { out.hood++; if (out.bad.length < 10) out.bad.push({ x: +x.toFixed(1), z: +z.toFixed(1), yaw: +rig.yaw.toFixed(2), arm: +arm.toFixed(2), why: JSON.stringify(rig.why) }); }
      }
    }
    out.arm = +(out.arm / Math.max(1, out.views)).toFixed(2);
    return JSON.stringify(out);
  };

  S.talks = async (o = {}) => {
    const p = window.__ph, pl = p.player, body = pl.body, ph = p.world.physics, rig = p.rig, cam = p.gfx.camera, P = p.game.player, T = p.THREE, st = p.stage;
    P.invuln = 1e9;
    const dt = 1 / 30, O3 = new T.Vector3(), DN = new T.Vector3(0, -1, 0), RT = new T.Vector3(), V = new T.Vector3();
    const speakers = p.director.interactables.filter((i) => i.kind === 'npc' || i.kind === 'vendor');
    const seen = new Set(), out = { speakers: 0, scenes: 0, hidden: 0, offscreen: 0, bad: 0, byRealm: {}, list: [] };
    for (const it of speakers) {
      const key = it.ref + '@' + it.pos.x.toFixed(0) + ',' + it.pos.z.toFixed(0); if (seen.has(key)) continue; seen.add(key);
      out.speakers++;
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + 0.3, x = it.pos.x + Math.sin(a) * 2.2, z = it.pos.z + Math.cos(a) * 2.2;
        // a place a hunter can stand: a floor near the speaker's own height, and room for her body
        const h = ph.raycast(O3.set(x, it.pos.y + 1.4, z), DN, 2.6, 1);
        if (!h || Math.abs(h.point.y - it.pos.y) > 1.0) continue;
        let blocked = false; ph.overlapSphere(O3.set(x, h.point.y + 0.9, z), 0.3, 1, () => { blocked = true; }); if (blocked) continue;
        // and the speaker can be seen from there at all (not through a wall)
        V.set(it.pos.x - x, 0, it.pos.z - z).normalize();
        if (ph.raycast(O3.set(x, h.point.y + 1.5, z), V, 2.0, 1)) continue;
        pl.teleport(x, h.point.y + 0.05, z);
        const face = Math.atan2(-(it.pos.x - x), -(it.pos.z - z));
        rig.yaw = face; rig.pitch = 0.06; rig.snap(body.position);
        st.talk = { ref: it.ref, pos: it.pos };
        for (let f = 0; f < 120; f++) {
          pl.update(dt, { x: 0, y: 0, yaw: face, sprint: false, jump: false, crouch: false, aiming: false }); ph.step(dt);
          rig.update(dt, { feet: body.position, mounted: false, crouch: false, speed: 0, grounded: pl.grounded, swimming: pl.swimming, portrait: p.gfx.portrait, exclude: body.collider });
          st.talk = { ref: it.ref, pos: it.pos };
          st.update(dt, { ride: null, feet: body.position, vel: { x: 0, y: 0, z: 0 }, look: 0, mounted: false, talking: true, clearYaw: (y) => rig.clearYaw(body.position, y, body.collider),
            // as src/main.ts passes it (lane W); absent before
            talkYaw: rig.talkYaw ? (y, s) => rig.talkYaw(body.position, s, y, body.collider, (p.gfx.portrait ? 4.3 : 3.5) * 0.82 * rig.distScale, p.gfx.portrait) : undefined });
        }
        cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        p.thinFade?.update(cam.position, body.position, false, rig.fp < 0.5 ? rig.heroAlpha : 0, it.pos);
        RT.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));
        const hd = hidden(cam.position, it.pos, RT, { exclude: body.collider, hunter: body.position });
        const share = hd.thin + hd.wall + hd.self;
        V.set(it.pos.x, it.pos.y + 1.62, it.pos.z).project(cam);
        const onScreen = V.z < 1 && Math.abs(V.x) < 0.95 && Math.abs(V.y) < 0.95;
        out.scenes++;
        const realm = it.realm; const b = (out.byRealm[realm] ??= { scenes: 0, bad: 0 }); b.scenes++;
        if (share > 1 / 3) out.hidden++;
        if (!onScreen) out.offscreen++;
        if (share > 1 / 3 || !onScreen) { out.bad++; b.bad++; out.list.push({ who: it.ref, realm, k, thin: +hd.thin.toFixed(2), wall: +hd.wall.toFixed(2), self: +hd.self.toFixed(2), onScreen, x: +x.toFixed(1), z: +z.toFixed(1) }); }
      }
      st.talk = null;
    }
    return JSON.stringify(out);
  };
  return 'thinbot ready';
})();
