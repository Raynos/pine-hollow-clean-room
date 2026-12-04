// Door bot, evaluated in the page: walks the hunter with the real controller in and out through every
// hinged door on the forest floor (src/world/hinges.ts), stepping the controller, the physics and the
// doors itself at a fixed rate, and checks that each door gives way, lets the hunter through both
// ways, never shoves a hunter who stands still in its swing, and shuts itself once left alone.
//   window.__doors.run({ dt })  returns a JSON report (one line per door)
(() => {
  const D = (window.__doors = {});
  D.run = async (opts = {}) => {
    const p = window.__ph, pl = p.player, body = pl.body, ph = p.world.physics, P = p.game.player;
    const H = await import('/src/world/hinges.ts'), Sw = await import('/src/world/swing.ts');
    const dt = opts.dt ?? 1 / 60, out = [];
    P.invuln = 1e9;
    const intent = { x: 0, y: 1, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false };
    const step = (wx, wz) => {
      pl.frozen = false; pl.update(dt, intent); ph.step(dt);
      const f = body.position; H.updateHinges(dt, f.x, f.y, f.z, body.radius, wx, wz, body.blockedBy);
    };
    // walk at (tx, tz) for at most `max` s; returns the distance left
    const walk = (tx, tz, max, mode = 'run') => {
      intent.y = mode === 'walk' ? 0.5 : 1; intent.sprint = mode === 'sprint';
      for (let t = 0; t < max; t += dt) {
        const f = body.position, dx = tx - f.x, dz = tz - f.z, l = Math.hypot(dx, dz);
        if (l < 0.3) return l;
        intent.yaw = Math.atan2(-dx, -dz); step(dx / l, dz / l);
      }
      return Math.hypot(tx - body.position.x, tz - body.position.z);
    };
    const idle = (secs) => { intent.y = 0; for (let t = 0; t < secs; t += dt) step(0, 0); intent.y = 1; };
    for (const d of H.HINGES) {
      if (opts.only && !d.id.includes(opts.only)) continue;
      const c = H.doorwayOf(d, { x: 0, y: 0, z: 0 }), nx = Math.sin(d.yaw), nz = Math.cos(d.yaw);
      const r = { id: d.id, at: [+c.x.toFixed(1), +c.z.toFixed(1)] };
      for (const [name, sg, mode] of [['in', 1, 'run'], ['out', -1, 'walk'], ['sprint', 1, 'sprint']]) {
        // start 3.5 m out (1.3 m in, rooms are small) on one side, walk to 2.5 m out (1.2 m in) on the other
        H.setHinge(d, 0);
        const s0 = sg > 0 ? (d.id.endsWith(':back') ? 2.0 : 3.5) : 1.3, e0 = sg > 0 ? 1.2 : 2.5;
        const sx = c.x + nx * s0 * sg, sz = c.z + nz * s0 * sg, ex = c.x - nx * e0 * sg, ez = c.z - nz * e0 * sg;
        pl.teleport(sx, (p.world.floorY(sx, d.y + 0.5, sz) ?? d.y) + 0.05, sz);
        walk(c.x + nx * 0.8 * sg, c.z + nz * 0.8 * sg, 4, mode);
        const left = walk(ex, ez, 5, mode);
        const dy = body.position.y - d.y;
        r[name] = Math.abs(dy) > 0.5 ? 'off the floor by ' + dy.toFixed(1) + ' m' : left < 0.6 ? 'through' : 'stopped ' + left.toFixed(1) + ' m short';
        r[name + 'Angle'] = +d.a.toFixed(2);
      }
      // stand still in the leaf's way and order it shut: it must hold, and the hunter must not move
      {
        const f = body.position, hx = d.hx + Math.cos(d.yaw + d.a) * d.w * 0.6, hz = d.hz - Math.sin(d.yaw + d.a) * d.w * 0.6;
        // just off the leaf, on the side it would swing toward when shutting
        const sgn = d.a > 0 ? 1 : -1, ox = Math.sin(d.yaw + d.a) * sgn * 0.5, oz = Math.cos(d.yaw + d.a) * sgn * 0.5;
        pl.teleport(hx + ox, (p.world.floorY(hx + ox, d.y + 0.5, hz + oz) ?? d.y) + 0.05, hz + oz);
        idle(0.3);
        const x0 = f.x, z0 = f.z, a0 = d.a; d.target = 0;
        idle(2);
        r.hold = { moved: +Math.hypot(f.x - x0, f.z - z0).toFixed(3), angle: [+a0.toFixed(2), +d.a.toFixed(2)] };
      }
      // left alone: shuts by itself
      {
        d.target = Sw.awayFrom(d, c.x + nx * 3, c.z + nz * 3); d.idle = 0;
        pl.teleport(c.x + nx * 8, (p.world.floorY(c.x + nx * 8, d.y + 0.5, c.z + nz * 8) ?? d.y) + 0.05, c.z + nz * 8);
        intent.y = 0; let t = 0; for (; t < 12 && !(d.a === 0 && d.target === 0); t += dt) step(0, 0); intent.y = 1;
        r.shutAfter = +t.toFixed(1);
      }
      out.push(r);
    }
    return JSON.stringify(out);
  };
  return 'doorbot ready';
})();
