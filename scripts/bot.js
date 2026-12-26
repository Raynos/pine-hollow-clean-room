// Play-test bot, evaluated in the page by scripts/bot.sh and scripts/story.sh. Follows the tracked
// quest with the real controls where it matters (aiming and firing go through the weapon code).
// Travel is by teleport, or with window.__walk = 1 on foot: the real controller with a stick held
// forward along the forest roads and the authored tunnel, bridge and stair routes.
// Doors and rides use the normal interaction. Failed walks stop with coordinates.
// window.__bot = { log, god, stop(), clock(), walk: { metres, tps } }
(async () => {
  const p = window.__ph; if (!p) return 'no __ph';
  const { QUESTS, WEAPONS, LOOT, CAMPS } = await import('/src/game/data/index.ts');
  const side = window.__side && QUESTS[window.__side];
  const { realmAt } = await import('/src/game/director.ts');
  const q = p.game.quests, P = p.game.player, D = p.director;
  const timer = window.__botClock ?? { now: () => performance.now(), every: setInterval.bind(window), clear: clearInterval.bind(window) };
  let blind = 0, deaths = 0; const log = []; const t0 = timer.now();
  const W = window.__walk ? { route: null, key: '', i: 0, arrive: 2, metres: 0, tps: 0, stuckT: 0, tries: 0, last: null, mx: 0, mxT: 0 } : null;
  const bot = (window.__bot = { log, god: !!window.__god, slot: window.__slot || 0, walk: W, clock: () => (timer.now() - t0) / 1000, deaths: () => deaths, stop: () => { timer.clear(a); timer.clear(b); timer.clear(c); if (s) timer.clear(s); p.dbg.fire = false; p.dbg.aim = false; p.dbg.sprint = false; p.dbg.my = 0; p.dbg.mx = 0; } });
  p.bus.on('playerDied', () => { deaths++; });
  p.bus.on('xp', ({amount, source}) => {
    if (/ prism$| tie$/.test(source)) log.push(source + ' +' + amount + ' XP t' + Math.round(bot.clock()));
  });
  const feet = () => p.player.body.position;
  const floor = (x, y, z) => p.world.floorY(x, y + 1.5, z) ?? p.world.floorY(x, y + 6, z) ?? y;
  const tp = (x, y, z) => {
    if (W) throw Error('The walking bot requested a teleport');
    p.player.teleport(x, floor(x, y, z) + 0.25, z);
  };
  const stand = (pos, d) => {
    const f = feet(), bearing = Math.atan2(f.x - pos.x, f.z - pos.z);
    // Approach on the speaker's storey. A ray from three metres above the
    // intended stance can hit the lodge roof, leaving the prompt downstairs.
    for (const radius of [d, Math.min(d, 1)]) for (let i = 0; i < 12; i++) {
      const a = bearing + i * Math.PI / 6;
      const x = pos.x + Math.sin(a) * radius, z = pos.z + Math.cos(a) * radius;
      const y = p.world.floorY(x, pos.y - 1, z);
      if (y === null || Math.abs(y - pos.y) > 1 ||
          !p.world.clear(x, y, z, 0.3, 0.2, 1.8) ||
          !p.world.los(x, y + 1.5, z, pos.x, pos.y + 1.5, pos.z)) continue;
      p.player.teleport(x, y + 0.12, z);
      p.rig.yaw = a;
      return;
    }
    tp(pos.x, pos.y, pos.z);
  };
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
    // a track's end that stops short of the road it meets (the north and east tracks end 8 m off the ring): joined to the nearest point of another within 10 m
    for (let i = 0; i < roads; i++) {
      const ends = adj[i].filter(([j]) => N[j].path === N[i].path).length < 2;
      if (!ends) continue;
      let bj = -1, bd = 10; for (let j = 0; j < roads; j++) { if (N[j].path === N[i].path) continue; const d = Math.hypot(N[i].x - N[j].x, N[i].z - N[j].z); if (d < bd && Math.abs(N[i].y - N[j].y) < 3) { bd = d; bj = j; } }
      if (bj >= 0 && !adj[i].some(([j]) => j === bj)) link(i, bj);
    }
    // Cinder Lookout (src/world/sites2.ts lookout): in under the south face between the mid post and a brace, up
    // four flights, across each landing along its far edge to the next, and out onto the top beside the cab
    const C = L.CRAG, top = L.groundHeight(C.x, C.z), LV = 5.2;
    const lk = (lx, ly, lz) => add(C.x + lx, top + ly, C.z + lz, 'lookout');
    let prev = lk(1.2, L.groundHeight(C.x + 1.2, C.z - 9) - top, -9);
    { let bi = -1, bd = 12; for (let i = 0; i < roads; i++) { const d = Math.hypot(N[i].x - N[prev].x, N[i].z - N[prev].z); if (N[i].path === 'crag' && d < bd) { bd = d; bi = i; } } if (bi >= 0) link(bi, prev); }
    const chain = (lx, ly, lz) => {
      const a = N[prev], x = C.x + lx, y = top + ly, z = C.z + lz;
      const count = Math.max(1, Math.ceil(Math.hypot(x-a.x,y-a.y,z-a.z) / 1.3));
      for (let k = 1; k <= count; k++) {
        const i = add(a.x+(x-a.x)*k/count, a.y+(y-a.y)*k/count, a.z+(z-a.z)*k/count, 'lookout');
        link(prev, i); prev = i;
      }
      return prev;
    };
    chain(1.2, 0, -4.6); chain(3.5, 0, -4.4);
    for (let i = 1; i <= 4; i++) {
      const Li = i * LV, sx = i % 2 === 1 ? 1 : -1, dir = sx;
      // up the outer half of each flight: the cab's low log walls stand over the inner half of the last one
      chain(sx * 3.95, Li - LV, -dir * 3.6); chain(sx * 3.95, Li, dir * 3.6); chain(sx * 3.95, Li, dir * 4.5);
      if (i < 4) { const edge = chain(-sx * 3.5, Li, dir * 4.5); const mid = lk(-sx * 1.4, Li, 0); link(edge, mid); }
      else chain(1.5, Li, -4.6);
    }
    const lookoutEntrance = N[prev];
    // The anchor sits above the opening for the top flight. Approach from
    // solid decking, outside the cab's east wall then across its south side.
    chain(3.85, LV * 4, -4.65); chain(4.35, LV * 4, -3.35);
    chain(4.35, LV * 4, 1.9); chain(2.4, LV * 4, 2.1);
    chain(1.6, LV * 4, 3.4); chain(-1.95, LV * 4, 3.7);
    return { N, adj, roads, lookoutEntrance, zipApproach: N[prev] };
  })() : null;
  const realmPaths = new Map();
  // A clear sightline between canopy platforms need not have a floor.
  const clearWalk = (a,b) => {
    if (!p.world.los(a.x,a.y+1,a.z,b.x,b.y+1,b.z)) return false;
    if (realmAt(a.x,a.y+0.5,a.z) !== 'canopy') return true;
    const distance=Math.hypot(b.x-a.x,b.z-a.z);
    if(distance>25) return false;
    const n=Math.max(1,Math.ceil(distance));
    for(let i=1;i<=n;i++){
      const t=i/n, y=a.y+(b.y-a.y)*t;
      const floor=p.world.floorY(a.x+(b.x-a.x)*t,y+0.65,a.z+(b.z-a.z)*t);
      if(floor===null || Math.abs(floor-y)>0.8)return false;
    }
    return true;
  };
  let deckShot;
  if (W) {
    const [{ realmMap, deckVantage }, mines, canopy, heart] = await Promise.all([
      import('/scripts/realmnav.mjs'), import('/src/world/mines.ts'),
      import('/src/world/canopy.ts'), import('/src/world/heartwood.ts'),
    ]);
    const clear = clearWalk;
    const decks = canopy.canopyRoutes();
    deckShot = (home, f, e) => deckVantage(decks, home, f,
      {x:e.pos.x,y:e.pos.y+e.def.height*0.55,z:e.pos.z}, p.world);
    for (const [realm, routes] of [['mines', mines.mineRoutes()], ['canopy', decks], ['heartwood', heart.heartRoutes()]])
      // Doors load interior colliders on demand. Build links against the
      // completed room the first time the walker actually needs its routes.
      realmPaths.set(realm, (f, g) => {
        const route = realmMap(routes, clear);
        realmPaths.set(realm, route);
        return route(f, g);
      });
  }
  const nearestNode = (x, y, z) => { let bi = -1, bd = 1e9; for (let i = 0; i < NAV.N.length; i++) { const n = NAV.N[i], d = Math.hypot(n.x - x, (n.y - y) * 2, n.z - z); if (d < bd) { bd = d; bi = i; } } return bi; };
  const plan = (f, g) => {
    if (Math.hypot(g.x - f.x, g.z - f.z) < 35 && Math.abs(g.y - f.y) < 3) { if (p.world.los(f.x, f.y + 1.3, f.z, g.x, g.y + 1.3, g.z)) return [g]; const way = local(f, g); return way ? [...way, g] : [g]; }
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
    if (dist[s1] > Math.hypot(g.x - f.x, g.z - f.z) * 2.2 && Math.abs(g.y - f.y) < 2 &&
        p.world.los(f.x, f.y + 1, f.z, g.x, g.y + 1, g.z)) return [g];
    pts.push(g); return pts;
  };
  /** go to (x, y, z) and stop within `arrive` m; true when there */
  const go = (x, y, z, arrive = 2) => {
    if (!W) { tp(x, y, z); return true; }
    const f = feet();
    if (Math.hypot(x - f.x, z - f.z) < arrive && Math.abs(y - f.y) < 3) { W.route = null; return true; }
    const here = realmAt(f.x, f.y + 0.5, f.z), there = realmAt(x, y + 0.5, z);
    // The same-storey mine cart is optional. Doors, lifts and the sap passages
    // are real thresholds used via the same action as the player.
    const hop = (here !== there || (here !== 'forest' && Math.abs(y - f.y) > 38))
      ? p.firstHop(f, { x, y, z }) : null;
    if (hop) {
      if (p.director.focus?.pos === hop || Math.hypot(f.x - hop.x, f.y - hop.y, f.z - hop.z) < 2) {
        W.route = null; target = null;
        p.rig.yaw = Math.atan2(f.x - hop.x, f.z - hop.z);
        p.hud.onUse();
        return false;
      }
      ({ x, y, z } = hop); arrive = 1.3;
    }
    const key = [x,y,z].map(Math.round).join(',');
    if (W.route && W.key === key) return false;
    const goal = { x, y, z };
    let route;
    const door = p.doors.find(d=>d.id==='root_outside');
    if (here === 'forest' && door && Math.hypot(x - door.x, z - door.z) < 10) {
      // A returning hunter can be one buttress away and still have no
      // direct path. Walk out around the root before entering the gap.
      const axis = r => {
        const scale = r / Math.hypot(door.x, door.z);
        const x = door.x * scale, z = door.z * scale;
        return { x, y: p.groundHeight(x, z), z };
      };
      const span = Math.hypot(x - f.x, z - f.z);
      const lane = axis(48);
      if (span < 22 && clearWalk(f, goal)) route = [goal];
      else {
        const way = span < 30 ? local(f, lane) : null;
        route = [...(way ?? plan(f, axis(62))), lane, ...(local(lane, goal) ?? []), goal];
      }
    } else if (here === 'forest') route = plan(f, goal);
    else {
      const near = Math.hypot(x - f.x, z - f.z) < 14 && Math.abs(y - f.y) < 2;
      route = near && clearWalk(f,goal) ? [goal] : realmPaths.get(here)?.(f, goal);
      if (!route) route = [...(local(f, goal) ?? []), goal];
    }
    W.key = key; W.route = route; W.i = 0; W.arrive = arrive; W.stuckT = 0; W.tries = 0; W.bestI = 0; W.bestD = 1e9; W.side = 1; W.age = 0;
    return false;
  };
  const goNear = (pos, d) => go(pos.x, pos.y, pos.z, d);
  bot.nav = { plan: (f, g) => plan(f, g), local: (f, g) => local(f, g), go: (x, y, z, d) => go(x, y, z, d) };
  /** round an obstacle: A* on a 1.5 m grid between f and g (lines probed at knee and chest height, floors in step reach); null if none */
  const local = (f, g) => {
    const C = 1.5, pad = 14, x0 = Math.min(f.x, g.x) - pad, z0 = Math.min(f.z, g.z) - pad;
    const nx = Math.min(48, Math.ceil((Math.max(f.x, g.x) + pad - x0) / C)), nz = Math.min(48, Math.ceil((Math.max(f.z, g.z) + pad - z0) / C));
    let S0 = -1, S1 = -1; const fy = new Float64Array(nx * nz).fill(NaN), cx = (i) => i === S0 ? f.x : i === S1 ? g.x : x0 + (i % nx + 0.5) * C, cz = (i) => i === S0 ? f.z : i === S1 ? g.z : z0 + (Math.floor(i / nx) + 0.5) * C;
    const yAt = (i) => { if (Number.isNaN(fy[i])) { const y = p.world.floorY(cx(i), f.y + 0.3, cz(i)) ?? p.world.floorY(cx(i), f.y + 2.2, cz(i)); fy[i] = y === null || Math.abs(y - f.y) > 6 ? Infinity : y; } return fy[i]; };
    const cell = (x, z) => { const i = Math.floor((x - x0) / C), k = Math.floor((z - z0) / C); return i < 0 || k < 0 || i >= nx || k >= nz ? -1 : k * nx + i; };
    const s0 = cell(f.x, f.z), s1 = cell(g.x, g.z); if (s0 < 0 || s1 < 0 || s0 === s1) return null; S0 = s0; S1 = s1;   // the ends are the real points, not cell centres (a centre may sit in a wall)
    const pass = (i, j) => { const a = yAt(i), b = yAt(j); if (!isFinite(a) || !isFinite(b) || Math.abs(a - b) > 0.9) return false; return p.world.los(cx(i), a + 0.5, cz(i), cx(j), b + 0.5, cz(j)) && p.world.los(cx(i), a + 1.3, cz(i), cx(j), b + 1.3, cz(j)); };
    const n = nx * nz, gs = new Float64Array(n).fill(Infinity), from = new Int32Array(n).fill(-1), closed = new Uint8Array(n), open = [s0];
    gs[s0] = 0; fy[s0] = f.y;
    const h = (i) => Math.hypot(cx(i) - cx(s1), cz(i) - cz(s1));
    let found = false, it = 0;
    while (open.length && it++ < 3000) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (gs[open[k]] + h(open[k]) < gs[open[bi]] + h(open[bi])) bi = k;
      const u = open.splice(bi, 1)[0]; if (u === s1) { found = true; break; } if (closed[u]) continue; closed[u] = 1;
      const ui = u % nx, uk = Math.floor(u / nx);
      for (let di = -1; di <= 1; di++) for (let dk = -1; dk <= 1; dk++) {
        if (!di && !dk) continue; const vi = ui + di, vk = uk + dk; if (vi < 0 || vk < 0 || vi >= nx || vk >= nz) continue;
        const v = vk * nx + vi; if (closed[v]) continue;
        const w = gs[u] + (di && dk ? 1.414 : 1) * C; if (w >= gs[v]) continue;
        if (!pass(u, v)) continue;
        gs[v] = w; from[v] = u; open.push(v);
      }
    }
    bot.nav.last = { found, it, nx, nz, closed: closed.reduce((a, b) => a + b, 0), s0, s1 };
    if (!found) return null;
    const pts = []; for (let u = from[s1]; u >= 0 && u !== s0; u = from[u]) pts.push({ x: cx(u), y: fy[u], z: cz(u), detour: true }); pts.reverse();
    return pts;
  };

  let target = null, last = '', stuck = 0, wait = 0, wasDead = false;
  // the strongest owned weapon the hunter is high enough to use (sustained damage per second)
  const best = () => { let b = null, bs = 0; for (const w of P.owned) { const d = WEAPONS[w]; if (!d || d.level > P.level) continue; const s = (d.damage * (d.pellets || 1) * d.mag) / ((d.mag * 60) / d.rpm + d.reload); if (s > bs) { bs = s; b = w; } } return b; };
  const live = (e) => e.state !== 'dying' && e.state !== 'dead' && e.hp > 0;
  const nearest = (pred) => { const f = feet(); let best = null, bd = 1e9; for (const e of p.sim.enemies) { if (!live(e) || !pred(e)) continue; const d = Math.hypot(e.pos.x - f.x, e.pos.y - f.y, e.pos.z - f.z); if (d < bd) { bd = d; best = e; } } return best; };
  const hands = window.__starter ? (await import('/scripts/starterhands.mjs')).starterHands(p, timer, bot) : null;
  // If the camp is empty, retrace a stretch of the actual approach. Waiting
  // on its marker can hold every spawn inside the player's exclusion radius.
  const trail = [];
  let emptySince = null, overlook = null;
  const scout = (home, key) => {
    const f = feet(), now = bot.clock();
    if (!W || !home) return false;
    if (overlook?.key !== key) overlook = null;
    if (!overlook) {
      if (Math.hypot(f.x-home.x, f.y-home.y, f.z-home.z) > 16) return false;
      emptySince ??= now;
      if (now-emptySince < 3) return false;
      const remote = pos => Math.hypot(pos.x-home.x,pos.y-home.y,pos.z-home.z) >= 37;
      let point = trail.findLast(remote);
      if (!point && realmAt(home.x,home.y+1,home.z) === 'forest') {
        // A resumed save may start inside the pack with no approach history.
        point = NAV.N.filter(n => remote(n) && Math.abs(n.y-home.y)<3)
          .sort((a,b) => Math.hypot(a.x-f.x,a.z-f.z)-Math.hypot(b.x-f.x,b.z-f.z))[0];
      }
      if (!point && realmAt(home.x,home.y+1,home.z) === 'heartwood')
        point = D.resolve('sapway');
      if (!point) return false;
      overlook = { key, point };
    }
    goNear(overlook.point, 2);
    return true;
  };
  let stalledShot;
  // A low target can be hidden by a saw bench even though the line at
  // head height is open. Try firing from beside the bench after a miss
  // streak, just as a player can, without changing any enemy or collider.
  const flank = (f, e) => {
    const bearing = Math.atan2(f.x - e.pos.x, f.z - e.pos.z);
    for (const offset of [0.95, -0.95, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const x = e.pos.x + 6 * Math.sin(bearing + offset);
      const z = e.pos.z + 6 * Math.cos(bearing + offset);
      const y = p.world.floorY(x, f.y + 1, z);
      if (y === null || Math.abs(y - f.y) > 1.5 || !p.world.clear(x, y, z, 0.3, 0.2, 1.8)) continue;
      const to = { x, y, z };
      if (!p.world.los(x, y + 1.25, z, e.pos.x, e.pos.y + e.def.height * 0.5, e.pos.z)) continue;
      const path = local(f, to);
      if (!path) continue;
      goNear(to, 0.8);
      W.route = [...path, to];
      return true;
    }
    return false;
  };
  const fight = (pred, home, defending = false, aerie = false) => {
    const f = feet();
    if (W && home && realmAt(f.x, f.y+0.5, f.z) !== realmAt(home.x, home.y+0.5, home.z)) {
      target = null; goNear(home, 3); return;
    }
    if (W && home && p.player.swimming && home.y > f.y + 1) {
      target = null; goNear(home, 3); return;
    }
    if (W && home && realmAt(home.x,home.y+0.5,home.z)!=='forest' &&
        f.y < home.y-(aerie ? 0.85 : 6)) {
      // A bird above the next deck is not a waypoint. Reach the deck by
      // its stairs before acquiring a target, including after being knocked off.
      target = null;
      if (!goNear(home, aerie ? 1.2 : 3)) return;
    }
    if (!hands && home && Math.hypot(home.x - f.x, home.y - f.y, home.z - f.z) > 48) {
      target = null;
      goNear(home, 8);
      return;
    }
    const relevant = e => pred(e) && (!home || Math.hypot(e.pos.x - home.x, e.pos.y - home.y, e.pos.z - home.z) < 60);
    const visible = e => Math.hypot(e.pos.x - f.x, e.pos.z - f.z) < 32 &&
      p.world.los(f.x, f.y + 1.5, f.z, e.pos.x, e.pos.y + e.def.height * 0.55, e.pos.z);
    const e = nearest(e => relevant(e) && visible(e)) ?? (hands ? null : nearest(relevant));
    if (!e) { target = null; if (!hands && home && Math.hypot(home.x - feet().x, home.z - feet().z) > 14) goNear(home, 8); return; }
    const d = Math.hypot(e.pos.x - f.x, e.pos.z - f.z);
    if (defending && W && d < 18 && !hands) {
      if (stalledShot?.flanking && W.route) return;
      if (stalledShot?.enemy !== e || stalledShot.hp !== e.hp || stalledShot.flanking)
        stalledShot = { enemy:e, hp:e.hp, at:bot.clock() };
      if (bot.clock() - stalledShot.at > 6) {
        stalledShot.at = bot.clock();
        if (flank(f,e)) { stalledShot.flanking = true; target = null; return; }
      }
    }
    if (!W && home && Math.abs(f.y - home.y) > 7 && Math.hypot(home.x - f.x, home.z - f.z) < 40) { tp(home.x, home.y, home.z); return; }   // strayed onto a ledge or a roof: back to the floor of the fight
    const sees = aerie ? visible(e) : p.world.los(f.x, f.y + 1.5, f.z, e.pos.x, e.pos.y + (e.def.flies ? 0.5 : 1), e.pos.z);
    if (W) {
      // on foot: close in until it is in sight and within 26 m, then stand and shoot
      if (!sees || d > 26) {
        if (aerie) {
          target = null;
          if (!W.route) goNear(deckShot(home, f, e) ?? home, 0.8);
          return;
        }
        const end = W.route?.at(-1);
        if (!end || Math.hypot(end.x - e.pos.x, end.y - e.pos.y, end.z - e.pos.z) > 6)
          goNear(e.pos, sees ? 20 : 2.5);
      } else W.route = null;
    } else if (e.def.flies) { if (home && Math.hypot(home.x - f.x, home.z - f.z, home.y - f.y) > 30) tp(home.x, home.y, home.z); else if (!sees && ++blind > 40) { blind = 0; const fy = p.world.floorY(e.pos.x, e.pos.y, e.pos.z); if (fy !== null && fy > e.pos.y - 12) tp(e.pos.x + 2, fy, e.pos.z + 2); } }
    else if (d > 26 || !sees) stand(e.pos, e.pos.y > p.groundHeight(e.pos.x, e.pos.z) + 2 || e.pos.y < -15 ? 3.5 : 13);
    target = e;
    if (bot.slot === 'best') { const w = best(); if (w && p.arsenal.current !== w) { if (!P.loadout.includes(w)) P.setLoadout(0, w); p.arsenal.equip(w); bot.rate = Math.max(90, Math.min(420, 30000 / WEAPONS[w].rpm), (WEAPONS[w].drawTime || 0) * 1000 + 120); log.push('weapon ' + w + ' L' + P.level); } }
    else if (!p.arsenal.current) { const w = P.loadout.filter(Boolean); p.arsenal.equip(w[bot.slot ?? 0] ?? w[0]); }
  };
  const use = (it, d) => {
    if (D.focus?.id === it.id) {
      if (W) W.route = null;
      p.hud.onUse();
      wait = 3;
    } else if (W) {
      const platform = NAV.zipApproach;
      const zip = it.ref === 'zip_anchor' || it.ref === 'zip_crag';
      let stance = zip ? platform : it.pos;
      if (it.ref === 'archive_loom') {
        // The loom hangs off the archive. Use it from the deck on its inner
        // side, within the target's ordinary 2.8 m interaction radius.
        const home = D.resolve('archive'), dx=home.x-it.pos.x, dz=home.z-it.pos.z;
        const scale=2.25/Math.hypot(dx,dz);
        stance={x:it.pos.x+dx*scale,y:it.pos.y,z:it.pos.z+dz*scale};
      }
      const end = W.route?.at(-1);
      if ((it.kind === 'npc' || it.kind === 'vendor') && end &&
          Math.hypot(end.x-stance.x,end.y-stance.y,end.z-stance.z)<6 &&
          Math.hypot(feet().x-stance.x,feet().z-stance.z)>8) return;
      if (goNear(stance, stance!==it.pos ? 0.4 : 1.2)) {
        const f = feet();
        p.rig.yaw = Math.atan2(f.x - it.pos.x, f.z - it.pos.z);
      }
    } else stand(it.pos, d);
  };
  const done = (id) => 'DONE ' + id + ' L' + P.level + ' t' + Math.round(bot.clock()) + ' deaths' + deaths + (W ? ' walked' + Math.round(W.metres) + 'm tps' + W.tps : '');
  p.bus.on('questDone', ({ quest }) => {
    log.push(done(quest));
    if (quest === (hands ? 'mq2_tanner' : side?.id ?? 'mq9_king')) { log.push('THE_END'); bot.stop(); }
  });
  const a = timer.every(() => {
    if (bot.paused) return;   // a test drives the walker itself (bot.nav.go)
    if (bot.god) P.hp = P.maxHp; else if (P.hp < P.maxHp * 0.4) p.hud.useTonic();
    if (wait > 0) { wait--; return; }
    if (P.dead !== wasDead) { wasDead = P.dead; if (P.dead) { const bs = p.sim.enemies.find((e) => e.boss && live(e)); log.push('DIED ' + last + ' L' + P.level + ' at ' + at() + (bs ? ' boss ' + Math.round(100 * bs.hp / bs.maxHp) + '% phase ' + bs.phase : '')); } }
    if (P.dead) { target = null; if (W) W.route = null; return; }
    if (p.hud.talking) { target = null; if (W) W.route = null; p.hud.advance(); return; }
    if (p.panels.open) p.panels.close();
    if (D.ride) { target = null; if (W) W.route = null; return; }
    if (side && q.status(side.id) === 'available') {
      const giver = D.interactables.find(it => it.id === 'npc:' + side.giver);
      if (!last) { last = 'offer ' + side.id; log.push(last + ' L' + P.level); }
      if (giver) use(giver, 2);
      if (++stuck === 3000) log.push('STUCK ' + last + ' at ' + at());
      return;
    }
    if (side && q.status(side.id) === 'active') q.track(side.id);
    const id = q.tracked;
    if (!id) { const g = D.interactables.find((i) => i.kind === 'npc' && i.mark === '!'); if (g) { if (!W && g.realm !== D.area.realm) tp(g.pos.x, g.pos.y, g.pos.z); use(g, 2); } else if (last !== 'idle') { last = 'idle'; log.push('idle L' + P.level + ' t' + Math.round(bot.clock())); } return; }
    const run = q.toJSON().active.find((r) => r.id === id); const def = QUESTS[id]; const step = def.steps[run.step];
    const key = id + ':' + step.id; if (key !== last) { last = key; stuck = 0; log.push(key + ' L' + P.level + ' t' + Math.round(bot.clock())); }
    const o0 = step.objectives[0];
    if (++stuck === 600) log.push('slow ' + key + ' at ' + at()); else if (stuck === (o0 && o0.kind === 'boss' ? 9000 : 3000)) log.push('STUCK ' + key + ' at ' + at());   // 2 min on a step is slow, 10 is stuck
    if (log.at(-1)?.startsWith('STUCK ')) { bot.stop(); return; }
    const oi = step.objectives.findIndex((o, i) => q.objectiveOpen(id, i)); if (oi < 0) return; const o = step.objectives[oi];
    const passage = W && !hands && o.kind === 'kill' && q.station();
    const marker = passage?.quest === id || (W && step.huntMarkers) ? q.currentMarker(id) : step.marker;
    const home = marker ? D.resolve(marker) : null;
    if (o.kind !== 'kill' && o.kind !== 'boss' && o.kind !== 'defend' && o.kind !== 'collect') target = null;
    switch (o.kind) {
      case 'talk': { const it = D.interactables.find((i) => i.id === 'npc:' + o.npc); if (it) use(it, 2); break; }
      case 'collect': {
        fight(e => LOOT[e.def.loot]?.rolls.some(drop => drop.item === o.item), home);
        if (!target && home) goNear(home, 6);
        break;
      }
      case 'reach': {
        const l = W && o.loc==='reed_pack' ? p.hud.d.resolve(o.loc) : D.resolve(o.loc);
        if (l) {
          if (W) goNear(l, o.loc==='reed_pack' ? 1.4 : Math.max(1.5, Math.min(5, (o.radius ?? 14) * 0.3)));
          else tp(l.x + 1.5, l.y, l.z + 1.5);
        }
        break;
      }
      case 'interact': { const it = D.interactables.find((i) => i.ref === o.target && i.active && !i.spent); if (it) use(it, 1.4); break; }
      case 'ride': { const it = D.interactables.find((i) => i.id === 'ride:' + o.ride); if (it) use(it, 2); break; }
      case 'kill': {
        if (passage?.quest === id && home) {
          // Follow the changing compass pin. Wait for a clear sight of the
          // moving world marker and for the prism's visible collar to drop.
          const mark = p.hud.markers.find(m => m.id.startsWith('field:' + passage.site + ':'));
          const f = feet(), t = mark?.pos;
          target = null;
          if (!t || Math.hypot(f.x-t.x,f.y-t.y,f.z-t.z) > 18 ||
              !p.world.los(f.x,f.y+1.5,f.z,t.x,t.y,t.z)) {
            goNear(home,1.4);
          } else {
            W.route = null;
            if (!p.arsenal.current) { const w = P.loadout.filter(Boolean); p.arsenal.equip(w[bot.slot ?? 0] ?? w[0]); }
            target = { field:mark, pos:t, hp:1 };
          }
          break;
        }
        const ids = Array.isArray(o.enemy) ? o.enemy : [o.enemy];
        // At the dam the local pack is on the bank beyond the creek. Running
        // after an unrelated wolf across the water can lead back and forth
        // across the quest's leash without ever reaching its pack.
        let camp = o.camp, ground = home;
        if (id === 'sq_dam' && W) {
          const local = nearest(e => e.def.id==='sw_wolf' && e.camp==='c_sw_beaverdam');
          const wolf = local ?? nearest(e => e.def.id==='sw_wolf' && e.camp);
          camp = wolf?.camp ?? 'c_sw_beaverdam';
          const def = CAMPS.find(c=>c.id===camp);
          if (def) ground = D.resolve(def.loc);
        }
        const quarry = e => ids.includes(e.def.id) && (!camp || e.camp === camp);
        if (W && !hands && step.huntMarkers && home) {
          // The second pin is 5.6 m uphill on the same bank. Planning to
          // that height in one go routes via the dock across deep water.
          // Regain the west shore first, then walk the slope in short steps.
          const bank = D.resolve(step.marker), f = feet();
          if (p.player.swimming || f.x > bank.x + 3) {
            target = null; goNear(bank, 1.5); break;
          }
          const span = Math.hypot(home.x-f.x, home.z-f.z);
          if (span > 5 && f.y < home.y - 2.5 && !nearest(e=>quarry(e) &&
              Math.hypot(e.pos.x-f.x,e.pos.z-f.z)<26 &&
              p.world.los(f.x,f.y+1.5,f.z,e.pos.x,e.pos.y+e.def.height*0.55,e.pos.z))) {
            const x=f.x+(home.x-f.x)*4/span, z=f.z+(home.z-f.z)*4/span;
            target=null; go(x,p.groundHeight(x,z),z,1); break;
          }
        }
        // A guard visible through a gap can pull the walker back and forth
        // under the third landing. Finish the actual flight before aiming.
        if (W && camp==='c_ar_look3' && ground && feet().y<ground.y-1.2) {
          target=null;
          goNear({x:ground.x+3.95,y:ground.y,z:ground.z+4.5},0.75);
          break;
        }
        if (!W && camp?.startsWith('c_ar_look') && ground && !nearest(quarry)) {
          // Spawns are excluded within 26 m of the hunter. In particular the
          // entire third landing is inside that bubble if we wait on its mark.
          const x = ground.x + 40, z = ground.z;
          tp(x, p.groundHeight(x, z), z);
          target = null;
          break;
        }
        if (!hands && W && !nearest(e => quarry(e) && (!ground ||
            Math.hypot(e.pos.x-ground.x,e.pos.y-ground.y,e.pos.z-ground.z)<60))) {
          target = null;
          if (scout(ground, key)) break;
        } else { emptySince = null; overlook = null; }
        const aerie = W && !hands && marker === 'aerie';
        fight(quarry, ground, false, aerie);
        if (!target && W && ground && !(aerie && W.route)) { if (hands) hands.search(ground, go); else goNear(ground, 6); }
        break;
      }
      case 'boss': {
        // A boss moving overhead is not a destination. Finish the stairs to its
        // arena before aiming, even when a gap in the decking gives a sightline.
        if (W && home && (Math.abs(feet().y - home.y) > 1.2 || W.arena === id)) {
          W.arena = id; target = null;
          const entrance = step.marker === 'lookout_top'
            ? NAV.lookoutEntrance : home;
          if (!goNear(entrance, 1.4)) break;
          W.arena = null;
        }
        if (home && Math.hypot(home.x - feet().x, home.z - feet().z) > 20) { if (W) goNear(home, 10); else tp(home.x, home.y, home.z); break; } fight((e) => e.boss && e.boss.id === o.boss, home); if (!target) fight(() => true, home); break;
      }
      default: { const l = o.loc ? D.resolve(o.loc) : home; if (l && Math.hypot(l.x - feet().x, l.z - feet().z) > 40) { if (W) goNear(l, 20); else tp(l.x + 2, l.y, l.z + 2); } else fight((e) => !l || (Math.hypot(e.pos.x - l.x, e.pos.z - l.z) < 48 && Math.abs(e.pos.y - l.y) < 14), l, o.kind === 'defend'); break; }
    }
  }, 200);
  // aim: not while walking a route (the stick follows the route then)
  const b = timer.every(() => {
    const e = target;
    p.dbg.aim = !!e && live(e) && !W?.route;
    if (hands) { hands.aim(p.dbg.aim ? e : null); return; }
    if (!p.dbg.aim) return;
    const c = p.gfx.camera.position;
    const knot = p.sim.knots?.get(e)?.centre;
    const aim = e.field ? e.pos : knot || {x:e.pos.x,y:e.pos.y+(e.def.height || 1.2)*0.55*((e.scale || 1)/(e.def.scale || 1)),z:e.pos.z};
    const dx=aim.x-c.x, dy=aim.y-c.y, dz=aim.z-c.z;
    p.rig.yaw = Math.atan2(-dx, -dz); p.rig.pitch = Math.atan2(dy, Math.hypot(dx, dz)) + 0.01;
  }, 30);
  let on = false, ft = 0; const c = timer.every(() => { if (hands) return; ft += 30; if (ft < (bot.rate || window.__rate || 420)) return; ft = 0; on = !on && !!target && live(target) && !(W && W.route) && (!target.field || target.field.id.endsWith(':open')); p.dbg.fire = on; }, 30);
  // Steer with the stick. Try a local detour before recording a failed walk.
  let lastF = null;
  const s = W ? timer.every(() => {
    const f = feet();
    if (lastF) { const m = Math.hypot(f.x - lastF.x, f.z - lastF.z); if (m < 5) W.metres += m; }
    lastF = { x: f.x, y: f.y, z: f.z };
    const prior = trail.at(-1);
    if (!prior || Math.hypot(f.x-prior.x,f.y-prior.y,f.z-prior.z)>4) {
      trail.push(lastF);
      if (trail.length>120) trail.shift();
    }
    const r = W.route;
    if (!r || P.dead || D.ride || p.hud.talking) {
      p.dbg.my = 0; p.dbg.mx = 0; p.dbg.sprint = false;
      if (!r && target && !target.field && live(target) && !P.dead && !D.ride && !p.hud.talking) {
        const dx = f.x - target.pos.x, dz = f.z - target.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.1 && d < 8 && Math.abs(f.y - target.pos.y) < 3) {
          const x = f.x + 2 * dx / d, z = f.z + 2 * dz / d;
          const ground = p.world.floorY(x, f.y + 0.8, z);
          if (ground !== null && p.world.waterY(x,z) < ground && Math.abs(ground - f.y) < 0.9 &&
              p.world.los(f.x, f.y + 0.8, f.z, x, f.y + 0.8, z)) p.dbg.my = -1;
        }
      }
      return;
    }
    let pt = r[W.i];
    // A hunter below a bridge must swim out to the bank before using its deck.
    if (p.player.swimming && Math.abs(pt.y - f.y) > 2 && !pt.deck) {
      for (let k = W.i; k < r.length; k++) {
        const n = r[k], ground = p.groundHeight(n.x, n.z);
        if (Math.abs(n.y - ground) < 1 && p.world.waterY(n.x, n.z) < ground) {
          W.i = k; pt = n; break;
        }
      }
    }
    while (W.i < r.length - 1 && Math.hypot(pt.x - f.x, pt.z - f.z) < (pt.deck || pt.detour || pt.path === 'lookout' ? 0.65 : 2.2) && Math.abs(pt.y - f.y) < 2.5) pt = r[++W.i];
    // Replan on the landing floor if a fall or knockback took the walker
    // off a high crossing. Two turns of a helix can share the exact same XZ.
    if (pt.path && Math.abs(pt.y-f.y)>Math.max(6,0.65*Math.hypot(pt.x-f.x,pt.z-f.z)) && !p.player.swimming) {
      W.route=null; p.dbg.my=p.dbg.mx=0; return;
    }
    if ((pt.path === 'lookout' || W.arena) && Math.abs(pt.y - f.y) > 3 &&
        Math.hypot(pt.x - f.x, pt.z - f.z) < 2) {
      // Knocked off a landing: rejoin the stairs on the current floor.
      W.route = null; p.dbg.my = 0; return;
    }
    const dx = pt.x - f.x, dz = pt.z - f.z;
    if (W.i === r.length - 1 && Math.hypot(dx, dz) < W.arrive && Math.abs(pt.y - f.y) < 3) { W.route = null; p.dbg.my = 0; p.dbg.mx = 0; return; }
    p.rig.yaw = Math.atan2(-dx, -dz); p.rig.pitch = -0.05;
    p.dbg.my = 1; p.dbg.sprint = !target && !pt.deck && pt.path !== 'lookout';
    W.stuckT += 0.1; W.age += 0.1;
    if (W.age > 240 || W.tries >= 12) {
      log.push('STUCK walk ' + at() + ' toward ' + [pt.x,pt.y,pt.z].map(Math.round) + ' ' + last);
      bot.stop(); return;
    }
    if (W.stuckT >= 2) {
      // progress is a later route point, or 1 m nearer the current one; else round it: jump once, then
      // step off sideways to the first open line (probed at knee and chest height).
      W.stuckT = 0;
      const dpt = Math.hypot(pt.x - f.x, pt.z - f.z);
      if (W.i > W.bestI || dpt < W.bestD - 1) { W.bestI = W.i; W.bestD = dpt; W.tries = 0; return; }
      W.tries++;
      if (W.tries === 1) { p.dbg.jump = true; return; }
      if (W.tries === 2 || W.tries === 6) {
        // a path round it on a grid to the route point ahead (or a little past it)
        let k = W.i; while (k < r.length - 1 && Math.hypot(r[k].x - f.x, r[k].z - f.z) < 8) k++;
        // A distant destination can lie outside the local grid. Route around
        // the obstacle ahead in walking-sized segments, keeping the final
        // destination and its own floor in the route.
        const goal = r[k], distance = Math.hypot(goal.x - f.x, goal.z - f.z);
        const step = Math.min(1, 16 / Math.max(1, distance));
        const ahead = step === 1 ? goal : { x: f.x + (goal.x - f.x) * step,
          y: f.y, z: f.z + (goal.z - f.z) * step };
        const way = local(f, ahead);
        if (way && way.length) { r.splice(W.i, k - W.i, ...way); W.bestD = 1e9; return; }
      }
      if (W.tries < 12) {
        const base = Math.atan2(dx, dz), open = (a, d) => { const ex = f.x + Math.sin(a) * d, ez = f.z + Math.cos(a) * d; return p.world.los(f.x, f.y + 0.5, f.z, ex, f.y + 0.5, ez) && p.world.los(f.x, f.y + 1.3, f.z, ex, f.y + 1.3, ez); };
        for (const deg of [50, 80, 110, 140, 170]) {
          let done = false;
          for (const side of [W.side, -W.side]) {
            const a = base + side * deg * Math.PI / 180;
            if (!open(a, 5)) continue;
            r.splice(W.i, 0, { x: f.x + Math.sin(a) * 4.5, y: f.y, z: f.z + Math.cos(a) * 4.5, detour: true });
            W.side = side; W.bestD = 1e9; done = true; break;
          }
          if (done) break;
        }
        return;
      }

    }
  }, 100) : null;
  return 'bot on' + (W ? ' (walking, ' + NAV.N.length + ' nodes)' : '');
})()
