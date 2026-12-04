// Ward bot, evaluated in the page: can an enemy get into, or see into, a building of the forest floor?
// It asks the world the questions the enemy AI asks (src/game/ai/sim.ts canStand: the floor under a
// step, found by world.floorY, may rise or fall at most SIM.maxStep; world.los for sight and shots) and
// walks those rules in straight lines from 5 m outside every wall to the room's middle, in 0.2 m steps,
// at 0.3 m spacing along the wall. Each building is asked with its door shut and open, and with the
// floor query as it is now (Layer.World) and as lane D is asked to make it (Layer.World | Layer.Ward).
//   window.__wards.run()  returns a JSON report (one line per building and door state)
(() => {
  const W = (window.__wards = {});
  W.run = async () => {
    const p = window.__ph, world = p.world, ph = world.physics;
    const plan = await import('/src/world/plan.ts'), H = await import('/src/world/hinges.ts');
    const { SIM } = await import('/src/game/ai/tuning.ts');
    const THREE = p.THREE, o = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0);
    const floorWith = (mask) => (x, y, z) => { const h = ph.raycast(o.set(x, y + 1.5, z), down, 7, mask); return h ? h.point.y : null; };
    const floorNow = (x, y, z) => world.floorY(x, y, z), floorWard = floorWith(1 | 32);
    // walk the enemy's rules from (ax, az) toward (bx, bz); true if it reaches within 0.5 m
    const walks = (floor, ax, az, bx, bz, r = 0.5) => {
      let x = ax, z = az, y = p.groundHeight(ax, az);
      const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
      for (let s = 0; s < l - 0.5; s += 0.2) {
        const nx = x + ux * 0.2, nz = z + uz * 0.2, fy = floor(nx, y, nz);
        if (fy === null || Math.abs(fy - y) > SIM.maxStep) return false;
        const ey = floor(nx + ux * r * 0.9, y, nz + uz * r * 0.9);
        if (ey === null || Math.abs(ey - y) > SIM.maxStep + 0.3) return false;
        x = nx; z = nz; y = fy;
      }
      return true;
    };
    const out = [];
    for (const f of plan.footprints()) {
      const DOOR = { lodge: 'lodge:door', cabin: 'cabin:door', mill: 'mill:door', foreman: 'sawmill:door', engine: 'sawmill:engine' };
      const door = H.HINGES.find((d) => d.id === DOOR[f.b.id]);
      for (const open of [false, true]) {
        if (door) H.setHinge(door, open ? 1.5 : 0);
        const res = { id: f.b.id, door: door ? door.id : null, open, lines: 0, inNow: 0, inWard: 0, inNowDoorway: 0, seen: 0, seenDoorway: 0, leaks: [] };
        const d = plan.doorOf(f), mid = f.floors[0];
        for (const [wu, wv, along] of [[1, 0, f.hd], [-1, 0, f.hd], [0, 1, f.hw], [0, -1, f.hw]]) {
          for (let t = -along + 0.3; t <= along - 0.3; t += 0.3) {
            const u = wu ? wu * (f.hw + 5) : t, v = wv ? wv * (f.hd + 5) : t;
            const a = plan.toWorld(f, u, v), atWall = plan.toWorld(f, wu ? wu * f.hw : t, wv ? wv * f.hd : t);
            const inDoorway = Math.hypot(atWall.x - d.x, atWall.z - d.z) < 0.75;
            // walk straight in through the wall, toward the point 1 m inside it
            const inside = plan.toWorld(f, wu ? wu * (f.hw - 1) : t, wv ? wv * (f.hd - 1) : t);
            res.lines++;
            if (walks(floorNow, a.x, a.z, inside.x, inside.z)) { res.inNow++; if (inDoorway) res.inNowDoorway++; if (!open) res.leaks.push([wu, wv, +t.toFixed(1), 'walk']); }
            if (walks(floorWard, a.x, a.z, inside.x, inside.z)) res.inWard++;
            // sight from outside (eye heights 0.6 to 1.8) to a hunter standing in the room's middle
            for (const h of [0.6, 1.2, 1.8]) {
              const gy = p.groundHeight(a.x, a.z) + h;
              if (world.los(a.x, gy, a.z, f.x, mid + 1.2, f.z)) { res.seen++; if (inDoorway) res.seenDoorway++; else if (!open) res.leaks.push([wu, wv, +t.toFixed(1), h, 'see']); }
            }
          }
        }
        out.push(res);
      }
      if (door) H.setHinge(door, 0);
    }
    return JSON.stringify(out);
  };
  return 'wards ready';
})();
