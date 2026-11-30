// Play-test bot, evaluated in the page by scripts/bot.sh. Follows the tracked quest with the real
// controls where it matters (aiming and firing go through the weapon code); travel is by teleport.
// window.__bot = { log, god, stop() }
(async () => {
  const p = window.__ph; if (!p) return 'no __ph';
  const { QUESTS, WEAPONS } = await import('/src/game/data/index.ts');
  const q = p.game.quests, P = p.game.player, D = p.director;
  let blind = 0; const log = []; const bot = (window.__bot = { log, god: !!window.__god, slot: window.__slot || 0, stop: () => { clearInterval(a); clearInterval(b); clearInterval(c); p.dbg.fire = false; } });
  const feet = () => p.player.body.position;
  const floor = (x, y, z) => p.world.floorY(x, y + 1.5, z) ?? p.world.floorY(x, y + 6, z) ?? y;
  const tp = (x, y, z) => p.player.teleport(x, floor(x, y, z) + 0.25, z);
  const stand = (pos, d) => { const f = feet(); let dx = f.x - pos.x, dz = f.z - pos.z; const l = Math.hypot(dx, dz); if (l < 0.01 || l > 60) { dx = 0.7; dz = 0.7; } else { dx /= l; dz /= l; } tp(pos.x + dx * d, pos.y, pos.z + dz * d); p.rig.yaw = Math.atan2(dx, dz); };
  let target = null, last = '', stuck = 0, wait = 0, wasDead = false;
  // the strongest owned weapon the hunter is high enough to use (sustained damage per second)
  const best = () => { let b = null, bs = 0; for (const w of P.owned) { const d = WEAPONS[w]; if (!d || d.level > P.level) continue; const s = (d.damage * (d.pellets || 1) * d.mag) / ((d.mag * 60) / d.rpm + d.reload); if (s > bs) { bs = s; b = w; } } return b; };
  const live = (e) => e.state !== 'dying' && e.state !== 'dead' && e.hp > 0;
  const nearest = (pred) => { const f = feet(); let best = null, bd = 1e9; for (const e of p.sim.enemies) { if (!live(e) || !pred(e)) continue; const d = Math.hypot(e.pos.x - f.x, e.pos.y - f.y, e.pos.z - f.z); if (d < bd) { bd = d; best = e; } } return best; };
  const fight = (pred, home) => {
    let e = nearest(pred);
    if (!e) { target = null; if (home && Math.hypot(home.x - feet().x, home.z - feet().z) > 14) tp(home.x, home.y, home.z); return; }
    const f = feet(); const d = Math.hypot(e.pos.x - f.x, e.pos.z - f.z);
    if (home && Math.abs(f.y - home.y) > 7 && Math.hypot(home.x - f.x, home.z - f.z) < 40) { tp(home.x, home.y, home.z); return; }   // strayed onto a ledge or a roof: back to the floor of the fight
    if (e.def.flies) { if (home && Math.hypot(home.x - f.x, home.z - f.z, home.y - f.y) > 30) tp(home.x, home.y, home.z); else if (!p.world.los(f.x, f.y + 1.5, f.z, e.pos.x, e.pos.y + 0.5, e.pos.z) && ++blind > 40) { blind = 0; const fy = p.world.floorY(e.pos.x, e.pos.y, e.pos.z); if (fy !== null && fy > e.pos.y - 12) tp(e.pos.x + 2, fy, e.pos.z + 2); } }
    else if (d > 26 || !p.world.los(f.x, f.y + 1.5, f.z, e.pos.x, e.pos.y + 1, e.pos.z)) stand(e.pos, e.pos.y > p.groundHeight(e.pos.x, e.pos.z) + 2 || e.pos.y < -15 ? 3.5 : 13);
    target = e;
    if (bot.slot === 'best') { const w = best(); if (w && p.arsenal.current !== w) { if (!P.loadout.includes(w)) P.setLoadout(0, w); p.arsenal.equip(w); bot.rate = Math.max(90, Math.min(420, 30000 / WEAPONS[w].rpm), (WEAPONS[w].drawTime || 0) * 1000 + 120); log.push('weapon ' + w + ' L' + P.level); } }
    else if (!p.arsenal.current) { const w = P.loadout.filter(Boolean); p.arsenal.equip(w[bot.slot ?? 0] ?? w[0]); }
  };
  const use = (it, d) => { if (D.focus && D.focus.id === it.id) { p.hud.onUse(); wait = 3; } else stand(it.pos, d); };
  const a = setInterval(() => {
    if (bot.god) P.hp = P.maxHp; else if (P.hp < P.maxHp * 0.4) p.hud.useTonic();
    if (wait > 0) { wait--; return; }
    if (P.dead !== wasDead) { wasDead = P.dead; if (P.dead) log.push('DIED ' + last + ' L' + P.level); }
    if (P.dead) { target = null; return; }
    if (p.hud.talking) { target = null; p.hud.advance(); return; }
    if (p.panels.open) p.panels.close();
    if (D.ride) { target = null; return; }
    const id = q.tracked;
    if (!id) { const g = D.interactables.find((i) => i.kind === 'npc' && i.mark === '!'); if (g) { if (g.realm !== D.area.realm) tp(g.pos.x, g.pos.y, g.pos.z); use(g, 2); } else if (last !== 'idle') { last = 'idle'; log.push('idle L' + P.level); } return; }
    const run = q.toJSON().active.find((r) => r.id === id); const def = QUESTS[id]; const step = def.steps[run.step];
    const key = id + ':' + step.id; if (key !== last) { last = key; stuck = 0; log.push(key + ' L' + P.level + ' t' + Math.round(performance.now() / 1000)); }
    if (++stuck === 600) log.push('STUCK ' + key);
    const oi = step.objectives.findIndex((o, i) => q.objectiveOpen(id, i)); if (oi < 0) return; const o = step.objectives[oi];
    const home = step.marker ? D.resolve(step.marker) : null;
    if (o.kind !== 'kill' && o.kind !== 'boss' && o.kind !== 'defend' && o.kind !== 'collect') target = null;
    switch (o.kind) {
      case 'talk': { const it = D.interactables.find((i) => i.id === 'npc:' + o.npc); if (it) use(it, 2); break; }
      case 'reach': { const l = D.resolve(o.loc); if (l) tp(l.x + 1.5, l.y, l.z + 1.5); break; }
      case 'interact': { const it = D.interactables.find((i) => i.ref === o.target && i.active && !i.spent); if (it) use(it, 1.4); break; }
      case 'ride': { const it = D.interactables.find((i) => i.id === 'ride:' + o.ride); if (it) use(it, 2); break; }
      case 'kill': { const ids = Array.isArray(o.enemy) ? o.enemy : [o.enemy]; fight((e) => ids.includes(e.def.id) && (!o.camp || e.camp === o.camp), home); break; }
      case 'boss': if (home && Math.hypot(home.x - feet().x, home.z - feet().z) > 20) { tp(home.x, home.y, home.z); break; } fight((e) => e.boss && e.boss.id === o.boss, home); if (!target) fight(() => true, home); break;
      default: { const l = o.loc ? D.resolve(o.loc) : home; if (l && Math.hypot(l.x - feet().x, l.z - feet().z) > 40) tp(l.x + 2, l.y, l.z + 2); fight((e) => !l || (Math.hypot(e.pos.x - l.x, e.pos.z - l.z) < 48 && Math.abs(e.pos.y - l.y) < 14), l); break; }
    }
  }, 200);
  const b = setInterval(() => {
    const e = target; if (!e || !live(e)) return;
    const c = p.gfx.camera.position; const dx = e.pos.x - c.x, dy = e.pos.y + (e.def.height || 1.2) * 0.55 * ((e.scale || 1) / (e.def.scale || 1)) - c.y, dz = e.pos.z - c.z;
    p.rig.yaw = Math.atan2(-dx, -dz); p.rig.pitch = Math.atan2(dy, Math.hypot(dx, dz)) + 0.01;
  }, 30);
  let on = false, ft = 0; const c = setInterval(() => { ft += 30; if (ft < (bot.rate || window.__rate || 420)) return; ft = 0; on = !on && !!target && live(target); p.dbg.fire = on; }, 30);
  return 'bot on';
})()
