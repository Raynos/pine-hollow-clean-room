// Camera events bot (lane U), evaluated in the page by scripts/camevents.sh. Where scripts/cambot.js walks
// and rides the roads with the rig stepped by hand, this one lets the game run its own frames and acts as a
// player would through the game's own calls: walks, mounts the lodge horse, gallops, dismounts, talks to a
// person, rides the Fire-Line zipline off the lookout, and goes through a door into another realm. Every
// frame it compares the lens with the last frame:
//   arm   the arm's length (rig.why.dist) changed faster than 9 m/s (0.3 m in a 30 Hz frame, lane R's pop)
//   lens  the lens moved 9 m/s faster than the drawn hunter did (any jump: arm, pivot or a cut)
//   look  the view turned faster than 6 rad/s (more than 0.2 rad in a 30 Hz frame)
// and counts them by what was happening (the phase). The bot's own teleports and a door's fade are cuts
// and are counted apart ('cut'). After the ride it also counts frames where something solid stands
// between the lens and the hunter's chest ('hidden'), and frames where the middle of the view ends
// within 3 m past her ('shut': the landing's timber filling the picture).
//   await window.__camev.run()   the whole sequence; returns the counts per phase as JSON
(() => {
  const p = window.__ph, T = p.THREE;
  const S = (window.__camev = { phase: 'idle', rows: {}, log: [], on: false, cut: 0 });
  const LOOK = new T.Vector3(), CH = new T.Vector3(), DIR = new T.Vector3(), FAN = new T.Vector3(), UP = new T.Vector3(0, 1, 0);
  let last = null;
  /** what the arm meets: the label of the first thing on the line from the pivot to where the arm wants the lens */
  const armHit = () => { const w = p.rig.why, cam = p.gfx.camera, o = new T.Vector3(w.px, w.py, w.pz), d = cam.position.clone().sub(o); const l = d.length(); if (l < 1e-3) return null; d.normalize(); const h = p.world.physics.sphereCast(o, d, 0.24, w.want, 1, p.player.body.collider); return h ? (p.world.physics.labels.get(h.collider) || '?') + '@' + h.dist.toFixed(2) : null; };
  const row = (k) => (S.rows[k] ??= { frames: 0, arm: 0, lens: 0, look: 0, hidden: 0, worstArm: 0, worstLens: 0 });
  const tick = (now) => {
    if (!S.on) return;
    requestAnimationFrame(tick);
    const cam = p.gfx.camera, w = p.rig.why, f = p.player.body.position;
    cam.getWorldDirection(LOOK);
    const c = [cam.position.x, cam.position.y, cam.position.z], av = p.avatar.lastFeet, a = [av.x, av.y, av.z];
    const k = S.cut > 0 ? 'cut' : S.phase; if (S.cut > 0) S.cut--;
    const r = row(k); r.frames++;
    if (last) {
      const dt = Math.min(0.05, Math.max(1 / 240, (now - last.now) / 1000));
      const dArm = Math.abs(w.dist - last.dist), dRel = Math.hypot(c[0] - last.c[0], c[1] - last.c[1], c[2] - last.c[2]) - Math.hypot(a[0] - last.a[0], a[1] - last.a[1], a[2] - last.a[2]);
      const turn = Math.acos(Math.min(1, LOOK.dot(last.look)));
      const third = p.rig.fp < 0.5;
      if (third && dArm > 0.1 && dArm / dt > 9) { r.arm++; r.worstArm = Math.max(r.worstArm, +dArm.toFixed(2)); if (S.log.length < 400) S.log.push({ k, what: 'arm', t: p.director.ride ? +p.director.ride.t.toFixed(2) : null, hit: armHit(), d: +dArm.toFixed(2), dist: +w.dist.toFixed(2), free: +w.free.toFixed(2), thin: +w.thin.toFixed(2), ahead: +w.ahead.toFixed(2), crown: +w.crown.toFixed(2) }); }
      if (third && dRel > 0.15 && dRel / dt > 9) { r.lens++; r.worstLens = Math.max(r.worstLens, +dRel.toFixed(2)); if (S.log.length < 400) S.log.push({ k, what: 'lens', t: p.director.ride ? +p.director.ride.t.toFixed(2) : null, d: +dRel.toFixed(2) }); }
      if (turn > 0.08 && turn / dt > 6) { r.look++; if (S.log.length < 400) S.log.push({ k, what: 'look', t: p.director.ride ? +p.director.ride.t.toFixed(2) : null, crane: +p.rig.why.crane.toFixed(2), a: +turn.toFixed(2) }); }
    }
    // the hunter in clear view: nothing solid on the line from the lens to the chest
    if (S.watchHidden && p.rig.fp < 0.5) {
      const feet = p.mount.aboard ? p.mount.riderFeet : f;
      CH.set(feet.x, feet.y + 1.2, feet.z); DIR.copy(CH).sub(cam.position); const l = DIR.length(); DIR.normalize();
      const h = p.world.physics.raycast(cam.position, DIR, Math.max(0, l - 0.5), 1, p.player.body.collider);
      // the view's middle ends just past her (a landing's frame, a wall): rays across it that meet
      // something solid within 3 m beyond her (shutRays of rays; shut: frames with 2 or more of 5)
      let shut = 0;
      for (const da of [-0.4, -0.2, 0, 0.2, 0.4]) {
        FAN.copy(LOOK).applyAxisAngle(UP, da);
        const q = p.world.physics.raycast(cam.position, FAN, l + 3, 1, p.player.body.collider);
        if (q) shut++;
      }
      if (shut >= 2) r.shut = (r.shut || 0) + 1;
      r.rays = (r.rays || 0) + 5; r.shutRays = (r.shutRays || 0) + shut;
      if (h) { r.hidden++; if (S.log.length < 400) S.log.push({ k, what: 'hidden', at: +h.dist.toFixed(2), label: p.world.physics.labels.get(h.collider) || '?' }); }
    }
    last = { now, dist: p.rig.why.dist, c, a, look: LOOK.clone() };
  };

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const phase = (k) => { S.phase = k; };
  /** the bot's own teleport: a cut, counted apart */
  const tp = (x, z, yaw, y) => {
    S.cut = 4;
    p.player.teleport(x, (y ?? p.groundHeight(x, z)) + 0.1, z);
    if (yaw !== undefined) { p.rig.yaw = yaw; p.rig.pitch = 0.06; }
    p.rig.snap(p.player.body.position);
  };
  const face = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz));
  const until = async (fn, ms) => { const t0 = performance.now(); while (!fn() && performance.now() - t0 < ms) await sleep(100); return fn(); };

  S.run = async (o = {}) => {
    const D = p.director, P = p.game.player, dbg = p.dbg;
    P.invuln = 1e9;
    S.rows = {}; S.log = []; S.notes = []; S.on = true; last = null;
    requestAnimationFrame(tick);
    const { DOORS } = await import('/src/world/doors.ts');
    try {
      // ---- walking about the lodge
      const s0 = p.player.body.position;
      tp(s0.x, s0.z, p.rig.yaw);
      await sleep(1500);
      phase('walk'); dbg.my = 1; await sleep(3000); dbg.my = 0; await sleep(1000);
      // ---- the horse: up, a gallop, down
      const h = p.mount;
      if (h && h.state === 'waiting') {
        const side = h.yaw + Math.PI / 2, hx = h.position.x + Math.sin(side) * 1.8, hz = h.position.z + Math.cos(side) * 1.8;
        phase('idle'); tp(hx, hz, h.yaw);
        await sleep(1500);
        phase('mount'); S.notes.push('mount: ' + p.stable.action(p.rig.yaw)); await sleep(3000);
        phase('gallop'); dbg.my = 1; dbg.sprint = true; await sleep(o.gallop ?? 6000); dbg.my = 0; dbg.sprint = false; await sleep(2500);
        phase('dismount'); S.notes.push('dismount: ' + p.stable.action(p.rig.yaw) + ' aboard ' + p.mount.aboard); await sleep(3000);
      } else S.notes.push('no horse waiting');
      // ---- talking to someone
      const fe = p.player.body.position;
      const npc = D.interactables.filter((i) => i.kind === 'npc' && i.realm === 'forest').sort((a, b) => Math.hypot(a.pos.x - fe.x, a.pos.z - fe.z) - Math.hypot(b.pos.x - fe.x, b.pos.z - fe.z))[0];
      if (npc) {
        const a = 1.3, nx = npc.pos.x + Math.sin(a) * 2.4, nz = npc.pos.z + Math.cos(a) * 2.4;
        phase('idle'); tp(nx, nz, face(nx, nz, npc.pos.x, npc.pos.z) + 0.9, npc.pos.y);
        await sleep(1500);
        await until(() => D.focus && D.focus.id === npc.id, 3000);
        phase('talk'); if (D.focus && D.focus.id === npc.id) p.hud.onUse(); else S.notes.push('talk: no focus on ' + npc.id);
        for (let n = 0; n < 6 && p.hud.talking; n++) { await sleep(1600); p.hud.advance(); }
        phase('talk-end'); await sleep(2500);
      }
      // ---- the zipline off the lookout
      const zip = D.interactables.find((i) => i.id === 'ride:zip_crag');
      if (zip && zip.active) {
        // the ride leaves over the deck's south rail: stand on the deck, 3 m short of it, facing it
        const zx = zip.pos.x + 0.6, zz = zip.pos.z - 3;
        phase('idle'); tp(zx, zz, face(zx, zz, zip.pos.x, zip.pos.z), zip.pos.y + 0.2);
        await sleep(1500);
        await until(() => D.focus && D.focus.id === zip.id, 3000);
        phase('ride'); if (D.focus && D.focus.id === zip.id) p.hud.onUse(); else S.notes.push('zip: no focus');
        await until(() => D.ride, 2000);
        await until(() => !D.ride, 40000);
        phase('ride-end'); S.watchHidden = true;
        if (o.stopAfterRide) { await sleep(500); const f = p.player.body.position, st = p.stage; S.notes.push('landed at ' + [f.x, f.y, f.z].map((v) => v.toFixed(1)) + ' ride yaw ' + st.rideYaw?.toFixed(2) + ' clear yaw ' + st.landYaw?.toFixed(2) + ' view yaw ' + p.rig.yaw.toFixed(2)); return JSON.stringify({ rows: S.rows, notes: S.notes, log: S.log }); }
        await sleep(1500); S.watchHidden = false; phase('after-ride'); await sleep(2000);
      } else S.notes.push('zip: ' + (zip ? 'inactive' : 'missing'));
      // ---- through a door into another realm
      const fd = DOORS.find((d) => d.id === (o.door ?? 'gate_outside')) ?? DOORS[0];
      if (fd) {
        phase('idle'); tp(fd.x, fd.z, fd.yaw + Math.PI, fd.y);
        await sleep(1500);
        phase('door'); p.hud.onUse(); await sleep(400); S.cut = 30; await sleep(1200);
        phase('realm'); await sleep(2500);
      }
    } finally { S.on = false; dbg.my = 0; dbg.sprint = false; }
    return JSON.stringify({ rows: S.rows, notes: S.notes, log: S.log });
  };
  return 'camevents ready';
})();
