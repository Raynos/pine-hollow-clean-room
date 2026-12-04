// Play-test bot, evaluated in the page by scripts/bot.sh and scripts/story.sh. Follows the tracked
// quest with the real controls where it matters (aiming and firing go through the weapon code).
// Travel is by teleport, or with window.__walk = 1 on foot: the real controller with a stick held
// forward, steered along the roads and trails (src/world/layout.ts PATHS) and up Cinder Lookout's
// stairs, then straight across the last stretch. A walker that cannot get past something for 24 s,
// or that must change realm (the mines, the canopy, the Heartwood: rides and doors the walker does not
// model), is teleported and the log says where and why ('TP ...').
// window.__bot = { log, god, stop(), clock(), walk: { metres, tps } }
(async () => {
  const p = window.__ph; if (!p) return 'no __ph';
  const { QUESTS, WEAPONS } = await import('/src/game/data/index.ts');
  const { realmAt } = await import('/src/game/director.ts');
  const q = p.game.quests, P = p.game.player, D = p.director;
  let blind = 0, deaths = 0; const log = []; const t0 = performance.now();
  const W = window.__walk ? { route: null, key: '', i: 0, arrive: 2, metres: 0, tps: 0, stuckT: 0, tries: 0, last: null, mx: 0, mxT: 0 } : null;
  const bot = (window.__bot = { log, god: !!window.__god, slot: window.__slot || 0, walk: W, clock: () => (performance.now() - t0) / 1000, deaths: () => deaths, stop: () => { clearInterval(a); clearInterval(b); clearInterval(c); if (s) clearInterval(s); p.dbg.fire = false; p.dbg.my = 0; p.dbg.mx = 0; } });
  p.bus.on('playerDied', () => { deaths++; });
  const feet = () => p.player.body.position;
  const floor = (x, y, z) => p.world.floorY(x, y + 1.5, z) ?? p.world.floorY(x, y + 6, z) ?? y;
  const tp = (x, y, z) => p.player.teleport(x, floor(x, y, z) + 0.25, z);
  const stand = (pos, d) => { const f = feet(); let dx = f.x - pos.x, dz = f.z - pos.z; const l = Math.hypot(dx, dz); if (l < 0.01 || l > 60) { dx = 0.7; dz = 0.7; } else { dx /= l; dz /= l; } tp(pos.x + dx * d, pos.y, pos.z + dz * d); p.rig.yaw = Math.atan2(dx, dz); };
  const at = () => { const f = feet(); return Math.round(f.x) + ',' + Math.round(f.y) + ',' + Math.round(f.z); };

  // ---- the walker's map: roads and trails as a graph of points 2 m apart, joined where they meet, and the lookout's flights
  const NAV = W ? await (async () => {
    const L = await import('/src/world/layout.ts');
    const N = [], adj = [];
    const add = (x, y, z, path) => { N.push({ x, y, z, path }); adj.push([]); return N.length - 1; };
    const link = (i, j) => { const d = Math.hypot(N[i].x - N[j].x, N[i].y - N[j].y, N[i].z - N[j].z); adj[i].push([j, d]); adj[j].push([i, d]); };
    for (const path of L.PATHS) {
      let prev = -1, first = -1;
      for (const [x, z] of L.resample(path.pts, 2, path.closed)) {
        if (Math.abs(x) > 300 || Math.abs(z) > 300) { prev = -1; continue; }
        // the walk surface: a bridge's deck over a river, else the ground
        const gh = L.groundHeight(x, z), fy = p.world.floorY(x, gh + 7, z), y = fy !== null && fy > gh - 0.5 && fy < gh + 7 ? fy : gh;
        const i = add(x, y, z, path.id); if (prev >= 0) link(prev, i); else first = i; prev = i;
      }
      if (path.closed && prev >= 0 && first >= 0 && first !== prev) link(prev, first);
    }
    const roads = N.length;
    for (let i = 0; i < roads; i++) for (let j = i + 1; j < roads; j++) if (N[i].path !== N[j].path && Math.hypot(N[i].x - N[j].x, N[i].z - N[j].z) < 4 && Math.abs(N[i].y - N[j].y) < 2) link(i, j);
    // Cinder Lookout (src/world/sites2.ts lookout): in under the south face between the mid post and a brace, up
    // four flights, across each landing along its far edge to the next, and out onto the top beside the cab
    const C = L.CRAG, top = L.groundHeight(C.x, C.z), LV = 5.2;
    const lk = (lx, ly, lz) => add(C.x + lx, top + ly, C.z + lz, 'lookout');
    let prev = lk(1.2, L.groundHeight(C.x + 1.2, C.z - 9) - top, -9);
    { let bi = -1, bd = 12; for (let i = 0; i < roads; i++) { const d = Math.hypot(N[i].x - N[prev].x, N[i].z - N[prev].z); if (N[i].path === 'crag' && d < bd) { bd = d; bi = i; } } if (bi >= 0) link(bi, prev); }
    const chain = (lx, ly, lz) => { const i = lk(lx, ly, lz); link(prev, i); prev = i; return i; };
    chain(1.2, 0, -4.6); chain(3.5, 0, -4.4);
    for (let i = 1; i <= 4; i++) {
      const Li = i * LV, sx = i % 2 === 1 ? 1 : -1, dir = sx;
      chain(sx * 3.5, Li - LV, -dir * 3.6); chain(sx * 3.5, Li, dir * 3.6); chain(sx * 3.5, Li, dir * 4.5);
      if (i < 4) { const edge = chain(-sx * 3.5, Li, dir * 4.5); const mid = lk(-sx * 1.4, Li, 0); link(edge, mid); }
      else chain(1.5, Li, -4.6);
    }
    return { N, adj, roads };
  })() : null;
  const nearestNode = (x, y, z) => { let bi = -1, bd = 1e9; for (let i = 0; i < NAV.N.length; i++) { const n = NAV.N[i], d = Math.hypot(n.x - x, (n.y - y) * 2, n.z - z); if (d < bd) { bd = d; bi = i; } } return bi; };
  const plan = (f, g) => {
    if (Math.hypot(g.x - f.x, g.z - f.z) < 35 && Math.abs(g.y - f.y) < 3) return [g];
    const s0 = nearestNode(f.x, f.y, f.z), s1 = nearestNode(g.x, g.y, g.z);
    const n = NAV.N.length, dist = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    dist[s0] = 0;
    for (;;) {   // Dijkstra (a few thousand nodes)
      let u = -1, ud = Infinity; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < ud) { ud = dist[i]; u = i; }
      if (u < 0 || u === s1) break; done[u] = 1;
      for (const [v, w] of NAV.adj[u]) if (ud + w < dist[v]) { dist[v] = ud + w; from[v] = u; }
    }
    const pts = []; for (let u = s1; u >= 0; u = from[u]) pts.push(NAV.N[u]); pts.reverse();
    if (!isFinite(dist[s1])) return [g];
    // straight off the road when the road would wind more than twice the straight line
    if (dist[s1] > Math.hypot(g.x - f.x, g.z - f.z) * 2.2 && Math.abs(g.y - f.y) < 6) return [g];
    pts.push(g); return pts;
  };
  /** go to (x, y, z) and stop within `arrive` m; true when there */
  const go = (x, y, z, arrive = 2) => {
    if (!W) { tp(x, y, z); return true; }
    const f = feet();
    if (Math.hypot(x - f.x, z - f.z) < arrive && Math.abs(y - f.y) < 3) { W.route = null; return true; }
    const key = Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z);
    if (W.route && W.key === key) return false;
    const here = D.area.realm, there = realmAt(x, y + 0.5, z);
    if (there !== here || here !== 'forest') {
      // another realm (or within one the walker has no map of): there by teleport, written down
      log.push('TP ' + (there !== here ? 'realm ' + here + '>' + there : 'in ' + here) + ' ' + at() + ' > ' + [x, y, z].map(Math.round) + ' ' + last);
      W.tps++; W.route = null; tp(x, y, z); return true;
    }
    W.key = key; W.route = plan(f, { x, y, z }); W.i = 0; W.arrive = arrive; W.stuckT = 0; W.tries = 0; W.last = { x: f.x, z: f.z };
    return false;
  };
  const goNear = (pos, d) => go(pos.x, pos.y, pos.z, d);

  let target = null, last = '', stuck = 0, wait = 0, wasDead = false;
  // the strongest owned weapon the hunter is high enough to use (sustained damage per second)
  const best = () => { let b = null, bs = 0; for (const w of P.owned) { const d = WEAPONS[w]; if (!d || d.level > P.level) continue; const s = (d.damage * (d.pellets || 1) * d.mag) / ((d.mag * 60) / d.rpm + d.reload); if (s > bs) { bs = s; b = w; } } return b; };
  const live = (e) => e.state !== 'dying' && e.state !== 'dead' && e.hp > 0;
  const nearest = (pred) => { const f = feet(); let best = null, bd = 1e9; for (const e of p.sim.enemies) { if (!live(e) || !pred(e)) continue; const d = Math.hypot(e.pos.x - f.x, e.pos.y - f.y, e.pos.z - f.z); if (d < bd) { bd = d; best = e; } } return best; };
  const fight = (pred, home) => {
    let e = nearest(pred);
    if (!e) { target = null; if (home && Math.hypot(home.x - feet().x, home.z - feet().z) > 14) goNear(home, 8); return; }
    const f = feet(); const d = Math.hypot(e.pos.x - f.x, e.pos.z - f.z);
    if (!W && home && Math.abs(f.y - home.y) > 7 && Math.hypot(home.x - f.x, home.z - f.z) < 40) { tp(home.x, home.y, home.z); return; }   // strayed onto a ledge or a roof: back to the floor of the fight
    const sees = p.world.los(f.x, f.y + 1.5, f.z, e.pos.x, e.pos.y + (e.def.flies ? 0.5 : 1), e.pos.z);
    if (W) {
      // on foot: close in until it is in sight and within 26 m, then stand and shoot
      if (!sees) goNear(e.pos, 2.5); else if (d > 26) goNear(e.pos, 20); else W.route = null;
    } else if (e.def.flies) { if (home && Math.hypot(home.x - f.x, home.z - f.z, home.y - f.y) > 30) tp(home.x, home.y, home.z); else if (!sees && ++blind > 40) { blind = 0; const fy = p.world.floorY(e.pos.x, e.pos.y, e.pos.z); if (fy !== null && fy > e.pos.y - 12) tp(e.pos.x + 2, fy, e.pos.z + 2); } }
    else if (d > 26 || !sees) stand(e.pos, e.pos.y > p.groundHeight(e.pos.x, e.pos.z) + 2 || e.pos.y < -15 ? 3.5 : 13);
    target = e;
    if (bot.slot === 'best') { const w = best(); if (w && p.arsenal.current !== w) { if (!P.loadout.includes(w)) P.setLoadout(0, w); p.arsenal.equip(w); bot.rate = Math.max(90, Math.min(420, 30000 / WEAPONS[w].rpm), (WEAPONS[w].drawTime || 0) * 1000 + 120); log.push('weapon ' + w + ' L' + P.level); } }
    else if (!p.arsenal.current) { const w = P.loadout.filter(Boolean); p.arsenal.equip(w[bot.slot ?? 0] ?? w[0]); }
  };
  const use = (it, d) => { if (D.focus && D.focus.id === it.id) { if (W) W.route = null; p.hud.onUse(); wait = 3; } else if (W) goNear(it.pos, 1.2); else stand(it.pos, d); };
  const done = (id) => 'DONE ' + id + ' L' + P.level + ' t' + Math.round(bot.clock()) + ' deaths' + deaths + (W ? ' walked' + Math.round(W.metres) + 'm tps' + W.tps : '');
  const a = setInterval(() => {
    if (bot.god) P.hp = P.maxHp; else if (P.hp < P.maxHp * 0.4) p.hud.useTonic();
    if (wait > 0) { wait--; return; }
    if (P.dead !== wasDead) { wasDead = P.dead; if (P.dead) log.push('DIED ' + last + ' L' + P.level + ' at ' + at()); }
    if (P.dead) { target = null; if (W) W.route = null; return; }
    if (p.hud.talking) { target = null; if (W) W.route = null; p.hud.advance(); return; }
    if (p.panels.open) p.panels.close();
    if (D.ride) { target = null; if (W) W.route = null; return; }
    const id = q.tracked;
    if (!id) { const g = D.interactables.find((i) => i.kind === 'npc' && i.mark === '!'); if (g) { if (!W && g.realm !== D.area.realm) tp(g.pos.x, g.pos.y, g.pos.z); use(g, 2); } else if (last !== 'idle') { if (last && q.isDone(last.split(':')[0])) log.push(done(last.split(':')[0])); last = 'idle'; log.push('idle L' + P.level + ' t' + Math.round(bot.clock())); } return; }
    const run = q.toJSON().active.find((r) => r.id === id); const def = QUESTS[id]; const step = def.steps[run.step];
    const key = id + ':' + step.id; if (key !== last) { if (last && !last.startsWith(id + ':') && q.isDone(last.split(':')[0])) log.push(done(last.split(':')[0])); last = key; stuck = 0; log.push(key + ' L' + P.level + ' t' + Math.round(bot.clock())); }
    if (++stuck === 600) log.push('STUCK ' + key + ' at ' + at());
    const oi = step.objectives.findIndex((o, i) => q.objectiveOpen(id, i)); if (oi < 0) return; const o = step.objectives[oi];
    const home = step.marker ? D.resolve(step.marker) : null;
    if (o.kind !== 'kill' && o.kind !== 'boss' && o.kind !== 'defend' && o.kind !== 'collect') target = null;
    switch (o.kind) {
      case 'talk': { const it = D.interactables.find((i) => i.id === 'npc:' + o.npc); if (it) use(it, 2); break; }
      case 'reach': { const l = D.resolve(o.loc); if (l) { if (W) goNear(l, Math.max(1.5, Math.min(5, (o.radius ?? 14) * 0.3))); else tp(l.x + 1.5, l.y, l.z + 1.5); } break; }
      case 'interact': { const it = D.interactables.find((i) => i.ref === o.target && i.active && !i.spent); if (it) use(it, 1.4); break; }
      case 'ride': { const it = D.interactables.find((i) => i.id === 'ride:' + o.ride); if (it) use(it, 2); break; }
      case 'kill': { const ids = Array.isArray(o.enemy) ? o.enemy : [o.enemy]; fight((e) => ids.includes(e.def.id) && (!o.camp || e.camp === o.camp), home); if (!target && W && home) goNear(home, 6); break; }
      case 'boss': if (home && Math.hypot(home.x - feet().x, home.z - feet().z) > 20) { if (W) goNear(home, 10); else tp(home.x, home.y, home.z); break; } fight((e) => e.boss && e.boss.id === o.boss, home); if (!target) fight(() => true, home); break;
      default: { const l = o.loc ? D.resolve(o.loc) : home; if (l && Math.hypot(l.x - feet().x, l.z - feet().z) > 40) { if (W) goNear(l, 20); else tp(l.x + 2, l.y, l.z + 2); } else fight((e) => !l || (Math.hypot(e.pos.x - l.x, e.pos.z - l.z) < 48 && Math.abs(e.pos.y - l.y) < 14), l); break; }
    }
  }, 200);
  // aim: not while walking a route (the stick follows the route then)
  const b = setInterval(() => {
    const e = target; if (!e || !live(e) || (W && W.route)) return;
    const c = p.gfx.camera.position; const dx = e.pos.x - c.x, dy = e.pos.y + (e.def.height || 1.2) * 0.55 * ((e.scale || 1) / (e.def.scale || 1)) - c.y, dz = e.pos.z - c.z;
    p.rig.yaw = Math.atan2(-dx, -dz); p.rig.pitch = Math.atan2(dy, Math.hypot(dx, dz)) + 0.01;
  }, 30);
  let on = false, ft = 0; const c = setInterval(() => { ft += 30; if (ft < (bot.rate || window.__rate || 420)) return; ft = 0; on = !on && !!target && live(target) && !(W && W.route); p.dbg.fire = on; }, 30);
  // the stick: steer along the route, a few metres ahead; stuck (under 0.6 m in 3 s) jumps, then sidesteps, then after 24 s is teleported on
  let lastF = null;
  const s = W ? setInterval(() => {
    const f = feet();
    if (lastF) { const m = Math.hypot(f.x - lastF.x, f.z - lastF.z); if (m < 5) W.metres += m; }
    lastF = { x: f.x, z: f.z };
    const r = W.route;
    if (!r || P.dead || D.ride || p.hud.talking) { p.dbg.my = 0; p.dbg.mx = 0; p.dbg.sprint = false; return; }
    let pt = r[W.i];
    while (W.i < r.length - 1 && Math.hypot(pt.x - f.x, pt.z - f.z) < 2.2 && Math.abs(pt.y - f.y) < 2.5) pt = r[++W.i];
    const dx = pt.x - f.x, dz = pt.z - f.z;
    if (W.i === r.length - 1 && Math.hypot(dx, dz) < W.arrive && Math.abs(pt.y - f.y) < 3) { W.route = null; p.dbg.my = 0; p.dbg.mx = 0; return; }
    p.rig.yaw = Math.atan2(-dx, -dz); p.rig.pitch = -0.05;
    p.dbg.my = 1; p.dbg.sprint = !target;
    if (W.mxT > 0) { W.mxT -= 0.1; p.dbg.mx = W.mx; } else p.dbg.mx = 0;
    W.stuckT += 0.1;
    if (W.stuckT >= 3) {
      const moved = Math.hypot(f.x - W.last.x, f.z - W.last.z);
      W.last = { x: f.x, z: f.z }; W.stuckT = 0;
      if (moved > 0.6) { W.tries = 0; return; }
      W.tries++;
      if (W.tries % 3 === 1) p.dbg.jump = true; else { W.mx = W.tries % 3 === 2 ? 1 : -1; W.mxT = 1.2; }
      if (W.tries >= 8) {
        // past it by teleport, written down: 6 m on along the route
        let k = W.i; while (k < r.length - 1 && Math.hypot(r[k].x - f.x, r[k].z - f.z) < 6) k++;
        const to = r[k];
        log.push('TP stuck ' + at() + ' > ' + [to.x, to.y, to.z].map(Math.round) + ' ' + last);
        W.tps++; W.tries = 0; W.i = k; tp(to.x, to.y, to.z);
      }
    }
  }, 100) : null;
  return 'bot on' + (W ? ' (walking, ' + NAV.N.length + ' nodes)' : '');
})()
