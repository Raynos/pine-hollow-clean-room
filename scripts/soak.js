// Enemy soak logger (lane D proof), evaluated in the page by agent-browser after the game is up.
// Wraps EnemySim.update and checks every walker every tick:
//   jump    its height changed by more than 0.5 m in one tick (teleports home counted apart)
//   offwalk it stands (grounded) on a collider that is not walkable (roof, rock, prop)
//   wall    its body (the capsule above its step) overlaps the world
// Also records the attack-slot counters. A driver walks the hunter (god mode) round a point so the
// camp there chases, circles, attacks, gives up and walks home.
//   __soak.drive(x, z, radius)  walk circles round (x, z); __soak.stop(); __soak.report()
(() => {
  const p = window.__ph; if (!p) return 'no __ph';
  if (window.__soak) return 'soak already on';
  const sim = p.sim, world = p.world, P = p.game.player;
  const gh = { y: 0, nx: 0, ny: 1, nz: 0, walkable: true };
  const S = window.__soak = {
    events: [], ticks: 0, mobTicks: 0, simT0: sim.time, maxDy: 0, tele0: sim.teleports,
    counts: { jump: 0, offwalk: 0, wall: 0 }, defs: {}, camps: {}, peakAttacking: 0, overCap0: sim.slots.overCap,
    prev: new Map(), driving: null, legs: [],
  };
  const log = (type, e, extra) => {
    S.counts[type]++;
    if (S.events.length < 400) S.events.push({ t: +(sim.time - S.simT0).toFixed(2), type, id: e.id, def: e.def.id, camp: e.camp ?? null, state: e.state, pos: [e.pos.x, e.pos.y, e.pos.z].map((v) => +v.toFixed(2)), ...extra });
  };
  const orig = sim.update.bind(sim);
  sim.update = (dt, probe) => {
    const tele = sim.teleports;
    orig(dt, probe);
    if (S.driving) { P.hp = P.maxHp; }
    S.ticks++;
    const teleported = sim.teleports !== tele;
    S.peakAttacking = Math.max(S.peakAttacking, sim.slots.attacking);
    for (const e of sim.enemies) {
      if (e.state === 'dying' || e.state === 'dead' || e.def.flies) { S.prev.delete(e.id); continue; }
      S.mobTicks++;
      S.defs[e.def.id] = (S.defs[e.def.id] ?? 0) + 1;
      if (e.camp) S.camps[e.camp] = (S.camps[e.camp] ?? 0) + dt;
      const pr = S.prev.get(e.id);
      S.prev.set(e.id, e.pos.y);
      if (pr !== undefined) {
        const dy = e.pos.y - pr;
        if (!teleported) S.maxDy = Math.max(S.maxDy, Math.abs(dy));
        if (Math.abs(dy) > 0.5 && !teleported) log('jump', e, { dy: +dy.toFixed(3) });
      }
      const base = Math.max(e.pos.y, e.floorRef);
      if (e.grounded && world.ground(e.pos.x, base + e.stepH, e.pos.z, e.stepH + 0.6, e.r, gh) && !gh.walkable) log('offwalk', e, { groundY: +gh.y.toFixed(2) });
      const y1 = Math.max(e.h, e.stepH + 2 * e.rb + 0.05);
      if (!world.clear(e.pos.x, base, e.pos.z, e.rb * 0.9, e.stepH + 0.03, y1)) {
        // what it overlaps: the tag, mesh or not, and the body centre height over the feet
        const what = new Set(), V = p.THREE.Vector3, c = new V(e.pos.x, base + e.stepH + 0.03 + e.rb * 0.9, e.pos.z);
        world.physics.overlapSphere(c, e.rb * 0.9, 1, (tag, h) => what.add(String(tag) + (world.physics.isMesh(h) ? ':mesh' : '')));
        log('wall', e, { hit: [...what].join(','), floor: +e.floorRef.toFixed(2), stepH: +e.stepH.toFixed(2), rb: +e.rb.toFixed(2) });
      }
    }
  };
  let timer = null;
  S.drive = (x, z, radius = 14) => {
    S.stop();
    const fy = world.floorY(x, 400, z) ?? p.groundHeight(x, z);
    S.driving = { x, z, radius, t0: performance.now(), sim0: sim.time };
    // stand off the circle first so nothing spawns on top of the hunter
    p.player.teleport(x + radius + 14, (world.floorY(x + radius + 14, fy + 3, z) ?? fy) + 0.3, z);
    let a = 0, phase = 0, k = 0;
    timer = setInterval(() => {
      const d = S.driving; if (!d) return;
      k++;
      const f = p.player.body.position;
      // every 40 s: 25 s circling the camp, 8 s standing still among them, 7 s walking out past the leash
      phase = Math.floor((sim.time - d.sim0) % 40);
      let tx, tz;
      if (phase < 25) { a += 0.012; tx = d.x + Math.sin(a) * d.radius; tz = d.z + Math.cos(a) * d.radius; }
      else if (phase < 33) { tx = f.x; tz = f.z; }
      else { tx = d.x + Math.sin(a) * (d.radius + 60); tz = d.z + Math.cos(a) * (d.radius + 60); }
      const dx = tx - f.x, dz = tz - f.z, l = Math.hypot(dx, dz);
      if (l < 0.6) { p.dbg.my = 0; return; }
      p.rig.yaw = Math.atan2(-dx, -dz);
      p.dbg.mx = 0; p.dbg.my = 1;
      if (k % 50 === 0 && p.player.body.position.distanceTo({ x: tx, y: f.y, z: tz }) > 200) p.player.teleport(tx, p.groundHeight(tx, tz) + 0.3, tz);
    }, 50);
  };
  S.stop = () => {
    if (timer) clearInterval(timer); timer = null; p.dbg.my = 0; p.dbg.mx = 0;
    if (S.driving) S.legs.push({ x: S.driving.x, z: S.driving.z, simSeconds: +(sim.time - S.driving.sim0).toFixed(1) });
    S.driving = null;
  };
  S.report = () => JSON.stringify({
    simSeconds: +(sim.time - S.simT0).toFixed(1), ticks: S.ticks, walkerTicks: S.mobTicks, counts: S.counts,
    maxDyPerTick: +S.maxDy.toFixed(3), teleportsHome: sim.teleports - S.tele0, legs: S.legs,
    campSeconds: Object.fromEntries(Object.entries(S.camps).map(([k, v]) => [k, +v.toFixed(1)])), defs: S.defs,
    slots: { peakAttacking: S.peakAttacking, overCap: sim.slots.overCap - S.overCap0, peakRoused: sim.slots.peakRoused },
    events: S.events,
  });
  return 'soak on';
})()
