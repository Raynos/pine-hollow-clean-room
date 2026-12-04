// Lens bot (lane R4-A), evaluated in the page by scripts/lens.sh. It measures what the blind review
// saw of the third-person camera, with the real PlayerController, CameraRig, Stage and ThinFade stepped
// synchronously at 30 Hz (as scripts/cambot.js and scripts/thinbot.js do).
//
// What is measured, each frame the third-person view shows:
//   near(r)  the share of the picture covered by scenery within r metres of the lens: the scene drawn
//            at 160 x 100 with the far plane at r (and the near plane at 0.02 m), the hunter, the sky,
//            particles and see-through effects hidden. Faded posts and leaves are drawn as the game
//            draws them (their shaders discard), so a faded post does not count.
//   solid    the lens's ball (0.18 m) overlaps a collider other than the ground; `by` within 0.25 m
//   jump     how far the lens moved against the hunter in one frame (a jump in the view), metres
//   close    the lens nearer than 0.9 m to her body's axis (the hood fills the picture)
//   front    the lens has swung round in front of her (more than 30 degrees into her front half)
//   turn     how far the rig turned the view by itself (radians)
//
//   window.__lens.porch()        broken item 1: the lodge porch, turning slowly
//   window.__lens.trees()        broken item 2: Stag Run, sprinting sideways into the pines
//   window.__lens.talks(o)       broken item 16 and G4: talk scenes (o.who: refs, or all speakers)
//   window.__lens.walk()         the lodge yard, porch, hall, bunk room, Market Hall, Silverbough Plaza
//   window.__lens.shot(...)      put the hunter and the view somewhere and step the rig (for frames)
(() => {
  const S = (window.__lens = {});
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const P = () => window.__ph;
  const yieldNow = () => new Promise((r) => setTimeout(r, 0));
  /** Run one measure in the background (the page stays answerable); poll S.out[name] for its JSON. */
  S.out = {};
  S.start = (name, o) => { S.out[name] = null; S[name](o).then((r) => { S.out[name] = r; }, (e) => { S.out[name] = JSON.stringify({ error: String(e && e.stack || e) }); }); return 'started ' + name; };

  /** the share of the picture covered by scenery within `range` of the lens (and above `clipY`, if given) */
  S.near = (range, o = {}) => {
    const p = P(), T = p.THREE, r = p.gfx.renderer, cam = p.gfx.camera, sc = p.gfx.scene;
    const W = 160, H = 100;
    const rt = (S._rt ??= new T.WebGLRenderTarget(W, H, { depthBuffer: true }));
    const buf = (S._buf ??= new Uint8Array(W * H * 4));
    const hid = [];
    sc.traverseVisible((m) => { if (m === p.avatar.group || (o.hide && o.hide.includes(m)) || m.isPoints || m.isSprite || m.isLine || (m.isMesh && (m.renderOrder < 0 || (m.material && !Array.isArray(m.material) && m.material.transparent)))) hid.push(m); });
    for (const m of hid) m.visible = false;
    const far = cam.far, near = cam.near, fog = sc.fog, bg = sc.background, clip = r.clippingPlanes;
    cam.far = range; cam.near = Math.min(0.02, range * 0.5); cam.updateProjectionMatrix(); sc.fog = null; sc.background = null;
    if (o.clipY !== undefined) r.clippingPlanes = [(S._plane ??= new T.Plane(new T.Vector3(0, 1, 0), 0)).set(S._up ??= new T.Vector3(0, 1, 0), -o.clipY)];
    const sm = r.shadowMap, au = sm.autoUpdate; sm.autoUpdate = false;
    const prev = r.getRenderTarget();
    try { r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(true, true, true); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); }
    finally {
      r.setRenderTarget(prev); cam.far = far; cam.near = near; cam.updateProjectionMatrix(); sc.fog = fog; sc.background = bg; sm.autoUpdate = au; r.clippingPlanes = clip;
      for (const m of hid) m.visible = true;
    }
    let n = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i + 3] > 0 || buf[i] + buf[i + 1] + buf[i + 2] > 6) n++;
    return n / (W * H);
  };

  /** one frame of the game's camera, synchronously: the hunter moves, the world steps, the rig, the stage and the fade follow */
  function step(dt, intent, o = {}) {
    const p = P(), pl = p.player, body = pl.body, ph = p.world.physics, rig = p.rig, cam = p.gfx.camera, st = p.stage;
    const pos = body.position;
    pl.frozen = false; pl.update(dt, intent);
    // hinged doors give way as in the game (src/main.ts): walked into, they open
    if (S.hinges) { const s = Math.sin(intent.yaw), c = Math.cos(intent.yaw), m = Math.hypot(intent.x, intent.y), wx = m > 0.2 ? (intent.x * c - intent.y * s) / m : 0, wz = m > 0.2 ? (-intent.x * s - intent.y * c) / m : 0; S.hinges.updateHinges(dt, pos.x, pos.y, pos.z, body.radius, wx, wz, body.blockedBy); }
    ph.step(dt);
    const v = pl.velocity, speed = Math.hypot(v.x, v.z);
    if (speed > 0.3) S.moveYaw = Math.atan2(-v.x, -v.z);
    // indoors as the game has it (src/main.ts): a shorter arm, no crane, first person in a narrow room
    if (S.roomAt) {
      const room = (p.here.room = S.roomAt(pos.x, pos.y + 1, pos.z));
      rig.distScale = room ? 0.62 : 1; rig.craneOk = !room;
      rig.wantFP = !!(room && Math.min(room.f.b.w, room.f.b.d) - room.f.b.wall < 3.2);
    }
    const y0 = rig.yaw;
    rig.update(dt, { feet: pos, mounted: false, crouch: false, speed, grounded: pl.grounded, swimming: pl.swimming, portrait: p.gfx.portrait, exclude: body.collider });
    const auto = Math.abs(wrap(rig.yaw - y0));
    if (o.talk) st.talk = { ref: o.talk.ref, pos: o.talk.pos };
    const face = st.update(dt, { ride: null, feet: pos, vel: v, look: o.look ?? 0, mounted: false, talking: !!o.talk, clearYaw: (y) => rig.clearYaw(pos, y, body.collider),
      talkYaw: (y, s) => rig.talkYaw(pos, s, y, body.collider, (p.gfx.portrait ? 4.3 : 3.5) * 0.82 * rig.distScale, p.gfx.portrait) });
    cam.updateMatrixWorld();
    p.actors.talking = st.talk?.ref ?? null; p.actors.update(dt, cam.position, pos);   // the townsfolk the game draws near the hunter (the speaker turns to her)
    const my = face ?? S.moveYaw ?? rig.yaw;
    p.avatar.update(dt, pos, rig.yaw, { speed, moveYaw: S.moveYaw ?? rig.yaw, grounded: pl.grounded, crouch: false, swimming: pl.swimming, vy: v.y, stride: (S.stride = (S.stride ?? 0) + dt * speed * 1.7), face: face ?? undefined }, false);
    p.avatar.setHidden(rig.fp > 0.55 || rig.heroAlpha < 0.5);
    p.thinFade?.update(cam.position, pos, false, rig.fp < 0.5 ? rig.heroAlpha : 0, o.talk ? o.talk.pos : null);
    return { speed, auto, faceYaw: my };
  }
  S.step = step;

  /** the per-frame census, kept in `res` */
  function census(res, info, o = {}) {
    const p = P(), body = p.player.body, ph = p.world.physics, rig = p.rig, c = p.gfx.camera.position, f = body.position;
    res.frames++;
    const rx = c.x - f.x, ry = c.y - f.y, rz = c.z - f.z;
    if (S.last) { const j = Math.hypot(rx - S.last[0], ry - S.last[1], rz - S.last[2]); if (j > res.maxJump) res.maxJump = +j.toFixed(3); if (j > 0.3) res.jumps++; }
    S.last = [rx, ry, rz];
    const top = f.y + 1.77, dy = c.y > top ? c.y - top : c.y < f.y ? f.y - c.y : 0, body3 = Math.hypot(rx, dy, rz);
    if (rig.fp < 0.5 && body3 < 0.9) res.close++;
    const arm = Math.hypot(c.x - rig.why.px, c.y - rig.why.py, c.z - rig.why.pz);
    if (rig.fp < 0.5 && arm < 1.5) res.short++;
    // the arm's own jumps (as scripts/cambot.js counts them): its length changing by over 0.3 m in a frame
    if (S.lastArm !== null && S.lastArm !== undefined) { const da = Math.abs(arm - S.lastArm); if (da > res.maxArmStep) res.maxArmStep = +da.toFixed(3); if (da > 0.3) res.pops++; }
    S.lastArm = arm;
    if (rig.fp < 0.5 && arm < res.minArm) res.minArm = +arm.toFixed(2);
    if (body3 < res.minBody) res.minBody = +body3.toFixed(3);
    let fr = 0;
    if (info.speed > 1) { const fx = -Math.sin(info.faceYaw), fz = -Math.cos(info.faceYaw), l = Math.hypot(rx, rz) || 1; fr = (rx * fx + rz * fz) / l; if (fr > 0.5) res.front++; }
    if (S.trace) { const w = rig.why; S.trace.push([+w.dist.toFixed(2), +w.target.toFixed(2), +w.free.toFixed(2), +w.ahead.toFixed(2), +w.crown.toFixed(2), +rig.yaw.toFixed(2), +fr.toFixed(2), +body3.toFixed(2), +w.crane.toFixed(2)]); }
    res.turn += info.auto;
    let solid = null, by = null;
    ph.overlapSphere(c, 0.18, 1 | 16, (_t, h) => { if (h !== body.collider && ph.labels.get(h) !== 'terrain') solid ??= ph.labels.get(h) || '?'; });
    if (!solid) ph.overlapSphere(c, 0.25, 1 | 16, (_t, h) => { if (h !== body.collider && ph.labels.get(h) !== 'terrain') by ??= ph.labels.get(h) || '?'; });
    if (solid) { res.solid++; res.what[solid] = (res.what[solid] || 0) + 1; } else if (by) { res.by++; res.what[by] = (res.what[by] || 0) + 1; }
    if (o.render !== false && rig.fp < 0.5) {
      const n25 = S.near(0.25), n6 = n25 > 0.5 ? n25 : S.near(0.6);
      if (n25 > 0.01) res.in25++;
      if (n6 > 0.2) res.in60++;
      if (n6 > res.maxNear60) res.maxNear60 = +n6.toFixed(3);
      if ((n25 > 0.01 || n6 > 0.2 || solid) && res.bad.length < 80) res.bad.push({ x: +f.x.toFixed(2), y: +f.y.toFixed(2), z: +f.z.toFixed(2), yaw: +rig.yaw.toFixed(2), pitch: +rig.pitch.toFixed(2), n25: +n25.toFixed(3), n60: +n6.toFixed(3), solid, cam: [+c.x.toFixed(2), +c.y.toFixed(2), +c.z.toFixed(2)], dist: +rig.why.dist.toFixed(2), target: +rig.why.target.toFixed(2), free: +rig.why.free.toFixed(2), aside: +rig.why.aside.toFixed(2), crane: +rig.why.crane.toFixed(2), way: rig.clearWay, slide: +(rig.slide ?? 0).toFixed(2) });
    }
  }
  const fresh = (name) => ({ name, frames: 0, maxJump: 0, jumps: 0, pops: 0, maxArmStep: 0, close: 0, short: 0, minArm: 9, minBody: 9, front: 0, turn: 0, solid: 0, by: 0, in25: 0, in60: 0, maxNear60: 0, what: {}, bad: [] });
  const done = (res) => { res.turn = +res.turn.toFixed(2); return res; };

  /** stand on a floor at (x, z): the highest floor under `y` (a porch deck, not the ground below it) */
  function standAt(x, z, y) {
    const p = P(), T = p.THREE, ph = p.world.physics;
    const h = ph.raycast(new T.Vector3(x, (y ?? p.groundHeight(x, z)) + 1.2, z), new T.Vector3(0, -1, 0), 4, 1 | 16);
    let fy = h ? h.point.y : (p.world.floorY(x, p.groundHeight(x, z) + 1.5, z) ?? p.groundHeight(x, z));
    // a ramp under the step slabs is missed by the ray from above: stand on what the body itself finds
    if (y !== undefined && y > fy + 0.2) { let on = false; ph.overlapSphere(new T.Vector3(x, y - 0.05, z), 0.3, 1 | 16, (_t, hd) => { if (ph.labels.get(hd) !== 'terrain') on = true; }); if (on) fy = y; }
    p.player.teleport(x, fy + 0.05, z);
    S.last = null; S.lastArm = null; S.moveYaw = undefined;
  }
  S.standAt = standAt;
  const still = { x: 0, y: 0, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false };

  /** Put the hunter at (x, z) (on the floor under y), the view at yaw/pitch, and step the rig n frames. */
  S.shot = (x, z, yaw, pitch = 0.06, n = 60, y) => {
    const p = P(), rig = p.rig; standAt(x, z, y);
    rig.yaw = yaw; rig.pitch = pitch; rig.snap(p.player.body.position);
    for (let i = 0; i < n; i++) step(1 / 30, { ...still, yaw });
    return JSON.stringify({ cam: p.gfx.camera.position, why: rig.why, near25: S.near(0.25), near60: S.near(0.6) });
  };

  /** Broken item 1: the lodge porch near (-56, 10, 121). From three places on the porch the view turns
   *  slowly (0.5 rad/s) a full circle, looking level and then a little down, as a player looks about. */
  S.porch = async () => {
    const p = P(), rig = p.rig, dt = 1 / 30, res = fresh('porch');
    for (const [x, z, y] of S._porchPts) for (const pitch of [0.06, -0.12, -0.3]) {
      await yieldNow();
      standAt(x, z, y); rig.yaw = -0.6; rig.pitch = pitch; rig.snap(p.player.body.position);
      for (let i = 0; i < 20; i++) step(dt, { ...still, yaw: rig.yaw });
      S.last = null; S.lastArm = null;
      for (let a = 0; a < Math.PI * 2; a += 0.5 * dt) {
        rig.yaw += 0.5 * dt;
        const info = step(dt, { ...still, yaw: rig.yaw }, { look: 0.5 * dt });
        census(res, info);
      }
    }
    return JSON.stringify(done(res));
  };

  /** Broken item 2: Stag Run (the east track). From points on the track the hunter sprints sideways off it
   *  into the pines, the view held along the track as a player strafing holds it, 14 m each way. */
  S.trees = async (o = {}) => {
    const p = P(), rig = p.rig, dt = 1 / 30, res = fresh('trees');
    const xs = o.xs ?? [104, 118, 132, 150, 166, 182, 200, 216, 232];
    for (const x of xs) for (const side of o.sides ?? [1, -1]) {
      await yieldNow();
      standAt(x, 0); const yaw = -Math.PI / 2; rig.yaw = yaw; rig.pitch = 0.06; rig.snap(p.player.body.position);
      for (let i = 0; i < 10; i++) step(dt, { ...still, yaw });
      S.last = null; S.lastArm = null;
      const z0 = p.player.body.position.z;
      let f = 0;
      for (let t = 0; t < 6 && Math.abs(p.player.body.position.z - z0) < 14; t += dt) {
        const info = step(dt, { x: side, y: 0.15, yaw: rig.yaw, sprint: true, jump: false, crouch: false, aiming: false });
        census(res, info, { render: o.render });
        if (o.stopAt !== undefined && ++f >= o.stopAt) return JSON.stringify({ at: p.player.body.position, cam: p.gfx.camera.position, why: rig.why });
      }
    }
    return JSON.stringify(done(res));
  };
  /** What hides points on a body at `feet` from the lens `cam`: { world, self } shares (0..1) of the points
   *  at `heights` (3 across each). World hits on a faded upright count by the share the fade leaves
   *  (ThinFade.cutAt, the shader's own rule); `hunter` is the hunter's body, a 0.28 m capsule. */
  function hidden(cam, feet, right, heights, o) {
    const p = P(), ph = p.world.physics, T = p.THREE, tf = p.thinFade;
    const pick = new Set(tf ? tf.picked.map((u) => u.handle) : []);
    const D = (S._d ??= new T.Vector3()), Q = (S._q ??= new T.Vector3());
    let n = 0, world = 0, self = 0;
    for (const hy of heights) for (const lat of [-0.16, 0, 0.16]) {
      Q.set(feet.x + right.x * lat, feet.y + hy, feet.z + right.z * lat);
      D.subVectors(Q, cam); const len = D.length(); D.multiplyScalar(1 / len); n++;
      const h = o.hunter;
      if (h && p.rig.heroAlpha > 0.5) {
        const dx = h.x - cam.x, dz = h.z - cam.z, t = Math.max(0, Math.min(len, (dx * D.x + dz * D.z) / Math.max(1e-6, D.x * D.x + D.z * D.z)));
        const qx = cam.x + D.x * t, qy = cam.y + D.y * t, qz = cam.z + D.z * t;
        if (t < len - 0.3 && Math.hypot(qx - h.x, qz - h.z) < 0.28 && qy > h.y && qy < h.y + 1.75) { self++; continue; }
      }
      const hit = ph.raycast(cam, D, len - 0.12, 1, o.exclude);
      if (!hit) continue;
      if (ph.isThin(hit.collider, 0.6)) world += pick.has(hit.collider) ? 1 - tf.cutAt(hit.point, cam) : 1;
      else world++;
    }
    return { world: world / n, self: self / n };
  }

  /** Broken item 16 and G4: the talk shot. For each speaker (o.who: refs; default all 29), from up to four
   *  sides 1.8 m off (where the review stood to talk), the talk runs 4 s (the game's Stage and the rig's talkYaw); then: is the speaker's
   *  face on screen, how much of the speaker (and of the face) the scenery and the hunter's body hide,
   *  where across the picture the hunter stands, and `cover`: the share of the picture filled by scenery
   *  nearer than the speaker, above her knees (a roof, a beam, a wall; not the floor she stands on). */
  S.talks = async (o = {}) => {
    const p = P(), pl = p.player, body = pl.body, ph = p.world.physics, rig = p.rig, cam = p.gfx.camera, st = p.stage, T = p.THREE;
    p.game.player.invuln = 1e9;
    const dt = 1 / 30, O3 = new T.Vector3(), DN = new T.Vector3(0, -1, 0), RT = new T.Vector3(), V = new T.Vector3();
    const all = p.director.interactables.filter((i) => (i.kind === 'npc' || i.kind === 'vendor') && (!o.who || o.who.includes(i.ref)));
    const seen = new Set(), out = { layout: p.gfx.portrait ? 'portrait' : p.gfx.width > 1000 ? 'desktop' : 'landscape', speakers: 0, scenes: 0, bad: 0, noFace: 0, faceHid: 0, hidden: 0, self: 0, cover: 0, middle: 0, maxCover: 0, coverSum: 0, list: [] };
    for (const it of all) {
      const key = it.ref; if (seen.has(key)) continue; seen.add(key);
      out.speakers++;
      for (let k = 0; k < 4; k++) {
        await yieldNow();
        const a = k * Math.PI / 2 + 0.3, R = o.dist ?? 1.8, x = it.pos.x + Math.sin(a) * R, z = it.pos.z + Math.cos(a) * R;
        const h = ph.raycast(O3.set(x, it.pos.y + 1.4, z), DN, 2.6, 1);
        if (!h || Math.abs(h.point.y - it.pos.y) > 1.0) continue;
        let blocked = false; ph.overlapSphere(O3.set(x, h.point.y + 0.9, z), 0.3, 1, () => { blocked = true; }); if (blocked) continue;
        V.set(it.pos.x - x, 0, it.pos.z - z).normalize();
        if (ph.raycast(O3.set(x, h.point.y + 1.5, z), V, 2.0, 1)) continue;
        pl.teleport(x, h.point.y + 0.05, z); S.last = null; S.lastArm = null;
        if (it.realm) p.director.area.realm = it.realm;   // the frozen loop runs no director: show the realm's people
        const face = Math.atan2(-(it.pos.x - x), -(it.pos.z - z));
        rig.yaw = face; rig.pitch = 0.06; rig.snap(body.position);
        for (let f = 0; f < 120; f++) step(dt, { ...still, yaw: face }, { talk: { ref: it.ref, pos: it.pos } });
        if (o.stopAt && o.stopAt[0] === it.ref && o.stopAt[1] === k) return JSON.stringify({ at: body.position, cam: cam.position, yaw: rig.yaw });
        cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        RT.set(Math.cos(rig.yaw), 0, -Math.sin(rig.yaw));
        const hd = hidden(cam.position, it.pos, RT, [0.26, 0.58, 0.94, 1.29, 1.62], { exclude: body.collider, hunter: body.position });
        const hf = hidden(cam.position, it.pos, RT, [1.5, 1.62, 1.72], { exclude: body.collider, hunter: body.position });
        V.set(it.pos.x, it.pos.y + 1.62, it.pos.z).project(cam);
        const onScreen = V.z < 1 && Math.abs(V.x) < 0.92 && Math.abs(V.y) < 0.92;
        V.set(body.position.x, body.position.y + 1.2, body.position.z).project(cam);
        const hx = V.x, middle = rig.heroAlpha > 0.5 && V.z < 1 && Math.abs(hx) < 0.12;
        const dS = Math.hypot(it.pos.x - cam.position.x, it.pos.y + 1.2 - cam.position.y, it.pos.z - cam.position.z);
        const cover = S.near(Math.max(0.3, dS - 0.6), { clipY: Math.min(body.position.y, it.pos.y) + 0.45 });
        out.scenes++; out.coverSum += cover; if (cover > out.maxCover) out.maxCover = +cover.toFixed(3);
        const bad = [];
        if (!onScreen) { out.noFace++; bad.push('face off'); }
        if (hf.world + hf.self > 0.34) { out.faceHid++; bad.push('face hid'); }
        if (hd.world + hd.self > 1 / 3) { out.hidden++; bad.push('hidden'); }
        if (hd.self > 0.2) { out.self++; bad.push('her back'); }
        if (cover > 0.2) { out.cover++; bad.push('cover'); }
        if (middle) { out.middle++; bad.push('middle'); }
        if (bad.length) { out.bad++; out.list.push({ who: it.ref, k, bad: bad.join(','), world: +hd.world.toFixed(2), self: +hd.self.toFixed(2), faceHid: +(hf.world + hf.self).toFixed(2), cover: +cover.toFixed(2), hx: +hx.toFixed(2), x: +x.toFixed(1), z: +z.toFixed(1) }); }
      }
      st.talk = null;
    }
    out.coverMean = out.scenes ? +(out.coverSum / out.scenes).toFixed(3) : null; delete out.coverSum;
    for (let f = 0; f < 3; f++) step(dt, still);
    return JSON.stringify(out);
  };

  /** Item 6: the lodge yard, porch, hall and bunk room, the Market Hall and Silverbough Plaza. The hunter
   *  walks each loop of waypoints and stops every few metres to turn the view a full circle (level, then
   *  looking down); every frame is counted (solid, by: the lens in or within 0.25 m of a collider; in25:
   *  scenery within 0.25 m of the lens on over 1% of the picture). */
  S.walk = async (o = {}) => {
    const p = P(), rig = p.rig, body = p.player.body, dt = 1 / 30, res = fresh('walk');
    res.by_place = {};
    const loops = S.places();
    for (const [name, pts] of Object.entries(loops)) {
      if (o.only && !o.only.includes(name)) continue;
      const r0 = { frames: res.frames, solid: res.solid, by: res.by, in25: res.in25, in60: res.in60, close: res.close, jumps: res.jumps };
      standAt(pts[0][0], pts[0][1], pts[0][2]); rig.yaw = Math.atan2(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]); rig.pitch = 0.06; rig.snap(body.position);
      for (let i = 1; i < pts.length; i++) {
        const [tx, tz] = pts[i];
        let best = Infinity, bestT = 0;
        for (let t = 0; t < 12; t += dt) {
          const f = body.position, dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz);
          if (d < 0.5) break;
          if (d < best - 0.2) { best = d; bestT = t; } else if (t - bestT > 2.5) { res.stuck = (res.stuck || 0) + 1; standAt(tx, tz, pts[i][2]); break; }
          const want = Math.atan2(-dx, -dz);
          rig.yaw += wrap(want - rig.yaw) * Math.min(1, dt * 3); rig.pitch += (0.06 - rig.pitch) * Math.min(1, dt * 2);
          const info = step(dt, { x: 0, y: 1, yaw: want, sprint: false, jump: false, crouch: false, aiming: false }, { look: 0.01 });
          census(res, info, o);
        }
        await yieldNow();
        // a look about: a full turn, level then looking down
        const pitch = i % 2 ? 0.06 : -0.35;
        for (let a = 0; a < Math.PI * 2; a += 1.6 * dt) {
          rig.yaw += 1.6 * dt; rig.pitch += (pitch - rig.pitch) * Math.min(1, dt * 4);
          const info = step(dt, { ...still, yaw: rig.yaw }, { look: 1.6 * dt });
          census(res, info, o);
        }
      }
      const b = {}; for (const k in r0) b[k] = res[k] - r0[k]; res.by_place[name] = b;
    }
    return JSON.stringify(done(res));
  };

  /** The walk's loops: [x, z, floor height to stand under] waypoints, from the lodge's and the hubs' own
   *  plans (src/world/layout.ts poi, the rooms' doors). */
  S.places = () => S._places;

  /** Load what the bot needs from the game's modules (the room test, the plans) and build the walk's loops. */
  S.init = async () => {
    const plan = await import('/src/world/plan.ts'), L = await import('/src/world/layout.ts');
    S.roomAt = plan.roomAt; S.hinges = await import('/src/world/hinges.ts');
    const lo = L.poi('lodge'), ly = plan.SITE_YAW.lodge, c = Math.cos(ly), s = Math.sin(ly), gy = L.groundHeight(lo.x, lo.z);
    // the lodge's kit frame (src/world/sites.ts lodge): local +x toward the trail, the porch at x 1.75..4.9
    const W = (lx, lz, up = 0) => [lo.x + lx * c + lz * s, lo.z - lx * s + lz * c, gy + up];
    const yard = [W(13, -5), W(15, 4), W(9.5, 3.2), W(7, -6), W(6.4, 0)];
    const porch = [W(6.4, 0), W(4.0, 0, 0.7), W(3.4, -6.5, 0.7), W(3.4, 6.5, 0.7), W(3.4, 0.5, 0.7)];
    const hall = [W(3.4, 0, 0.7), W(1.0, 0, 0.7), W(-1.5, 0, 0.7), W(-2.6, -4, 0.7), W(-1, -6, 0.7), W(-2, 1.8, 0.7)];
    const bunk = [W(-1.5, 1.8, 0.7), W(-1.5, 2.8, 0.7), W(-1.5, 4.3, 0.7), W(-1.5, 5.3, 0.7), W(0.6, 5.0, 0.7), W(-2.4, 4.6, 0.7)];
    // the Market Hall (the mines' hub) and Silverbough Plaza: loops between the people who stand there
    const ppl = (refs) => refs.map((r) => p().director.interactables.find((i) => i.ref === r)).filter(Boolean);
    const p = P;
    const loop = (list, cx, cz, off) => list.map((i) => { const dx = cx - i.pos.x, dz = cz - i.pos.z, l = Math.hypot(dx, dz) || 1; return [i.pos.x + dx / l * off, i.pos.z + dz / l * off, i.pos.y]; });
    const mk = ppl(['thane', 'fishwife', 'orefactor', 'brewer', 'lampwright', 'porter', 'oldminer']);
    const plaza = ppl(['herbalist', 'speaker', 'songkeeper', 'weaver', 'sentinel']);
    const mx = mk.reduce((a, i) => a + i.pos.x, 0) / mk.length, mz = mk.reduce((a, i) => a + i.pos.z, 0) / mk.length;
    const px = plaza.reduce((a, i) => a + i.pos.x, 0) / plaza.length, pz = plaza.reduce((a, i) => a + i.pos.z, 0) / plaza.length;
    // broken item 1's places: where the review stood (-56, 121), the top of the steps, under the porch
    // lanterns, and by the yard's lamp post (its lantern at the lens when the view looks at the porch)
    S._porchPts = [[-56, 121, 10.45], W(3.6, 0, 0.7), W(4.0, -4.4, 0.7), W(4.0, 4.4, 0.7), W(6.4, 0), W(8.6, 2.6)];
    S._places = { yard, porch, hall, bunk, market: loop(mk, mx, mz, 2.4), plaza: loop(plaza, px, pz, 2.4) };
    return JSON.stringify(Object.fromEntries(Object.entries(S._places).map(([k, v]) => [k, v.length])));
  };

  /** Stop the game's own frame loop (the bot owns the camera from here on), and draw the view as it stands. */
  S.freeze = () => { if (!S._raf) { S._raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; } return 'frozen'; };
  S.paint = () => { const p = P(); p.gfx.camera.updateMatrixWorld(); p.world.update(p.gfx.camera, 0); p.gfx.render(1 / 30); return 'painted'; };
  return 'lensbot ready';
})();
