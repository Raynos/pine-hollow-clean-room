// Aim bot (lane D stage 2, step 2): aimed shots at a standing wolf at 10, 20 and 30 m, first and
// third person, rifle and bow, counting hits. Evaluated in the page (scripts/aimbot.sh); results in
// window.__aim = { done, rows: [{ weapon, view, dist, shots, hits, weak, near }] }.
// The wolf is spawned fresh for every shot (it would charge once hit), at a spot in plain sight;
// nothing notices the hunter meanwhile (sim.grace). Aimed = sights raised, crosshair on the body.
(async () => {
  const p = window.__ph; if (!p) return 'no __ph';
  const N = window.__aimN || 20, DISTS = window.__aimDists || [10, 20, 30];
  const WEAPONS = window.__aimWeapons || ['rifle', 'bow'], VIEWS = window.__aimViews || ['fp', 'tp'];
  const out = (window.__aim = { done: false, rows: [], log: [] });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = p.game; for (const w of WEAPONS) G.player.unlockWeapon(w);
  p.sim.grace(1e6);
  // clear the field
  for (const e of [...p.sim.enemies]) p.sim.despawn(e.id);
  // a firing line with a clear view out to 30 m: try bearings round a few open places
  let stand = null, yaw = 0;
  for (const c of ['dock', 'blind', 'lodge', 'stag_glade', 'track_s']) for (let r = 0; r <= 60 && !stand; r += 12) for (let k = 0; k < 24 && !stand; k++) {
    const home = p.director.resolve(c); if (!home) break;
    const a = k * Math.PI / 12, x = home.x + Math.sin(a) * r, z = home.z + Math.cos(a) * r;
    const y = p.world.floorY(x, home.y + 8, z); if (y === null) continue;
    for (let j = 0; j < 16; j++) {
      const b = j * Math.PI / 8, dx = Math.sin(b), dz = Math.cos(b); let ok = true;
      for (const d of [5, 10, 15, 20, 25, 30, 33]) { const tx = x + dx * d, tz = z + dz * d, ty = p.world.floorY(tx, y + 6, tz); if (ty === null || Math.abs(ty - y) > 4 || !p.world.los(x, y + 1.6, z, tx, ty + 0.5, tz) || p.world.waterY(tx, tz) > ty) { ok = false; break; } }
      if (ok) { stand = { x, y, z }; yaw = b; break; }
    }
  }
  if (!stand) { out.log.push('no firing line'); out.done = true; return 'no line'; }
  out.log.push('line at ' + [stand.x, stand.y, stand.z].map(Math.round) + ' bearing ' + yaw.toFixed(2));
  let target = null, hit = null;
  const off = p.bus.on('enemyHit', ({ enemyId, info }) => { if (target && enemyId === target.id && !hit) hit = info; });
  const aim = () => { const e = target; if (!e) return; const c = p.gfx.camera.position, y = e.pos.y + e.def.height * 0.5; const dx = e.pos.x - c.x, dy = y - c.y, dz = e.pos.z - c.z; p.rig.yaw = Math.atan2(-dx, -dz); p.rig.pitch = Math.atan2(dy, Math.hypot(dx, dz)); };
  const iv = setInterval(aim, 16);
  for (const view of VIEWS) for (const w of WEAPONS) {
    G.settings.fightView = view;
    p.player.teleport(stand.x, stand.y + 0.1, stand.z); p.rig.snap(p.player.body.position);
    p.arsenal.equip(w); p.dbg.aim = true; await wait(1400);
    for (const dist of DISTS) {
      const row = { weapon: w, view, dist, shots: 0, hits: 0, weak: 0, near: 0 };
      for (let i = 0; i < N; i++) {
        p.player.teleport(stand.x, stand.y + 0.1, stand.z);
        const tx = stand.x + Math.sin(yaw) * dist, tz = stand.z + Math.cos(yaw) * dist;
        target = p.sim.spawn('sw_wolf', { x: tx, y: p.world.floorY(tx, stand.y + 6, tz) ?? stand.y, z: tz }, 1);
        hit = null; p.arsenal.ammo[w] = 5; const nm0 = window.__fight ? window.__fight.nearMiss : 0;
        await wait(w === 'bow' ? 250 : 420);
        p.dbg.fire = true; await wait(w === 'bow' ? 760 : 60); p.dbg.fire = false;
        await wait(w === 'bow' ? 700 : 450);
        if (!hit && out.log.length < 40) { const a = p.arsenal, r = (v) => v ? [v.x, v.y, v.z].map((n) => Math.round(n * 100) / 100) : null; out.log.push('miss ' + w + ' ' + view + ' ' + dist + ' ' + JSON.stringify({ from: r(a.aimFrom), at: r(a.aimAt), muz: r(a.muzzleWorld), d: r(a.launchD), cam: r(p.gfx.camera.position), wolf: r(target.pos), ads: p.rig.ads, spread: a.spread })); }
        row.shots++; if (hit) { row.hits++; if (hit.part === 'weak') row.weak++; } if (window.__fight && window.__fight.nearMiss > nm0) row.near++;
        p.sim.despawn(target.id); target = null;
        if (w === 'rifle') await wait(260);
      }
      out.rows.push(row); out.log.push(JSON.stringify(row));
    }
  }
  clearInterval(iv); off(); p.dbg.aim = false; G.settings.fightView = 'fp'; out.done = true;
  return 'done';
})();
'aim bot on';
