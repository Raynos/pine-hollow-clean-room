// Dodge bot (lane D stage 2, step 6): a wolf strikes (bite and lunge) at the hunter again and again. In 'stand' runs
// the hunter takes it; in 'dodge' runs the hunter dodges sideways just before the lunge leaves the
// ground. Counts lunges, dodges and the lunges that drew blood. Evaluated in the page
// (scripts/dodgebot.sh); results in window.__dodge = { done, rows: [{ mode, lunges, dodged, hurt }] }.
(async () => {
  const p = window.__ph; if (!p) return 'no __ph';
  const N = window.__dodgeN || 12, LEAD = window.__dodgeLead ?? 0.12;
  const out = (window.__dodge = { done: false, rows: [], log: [] });
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const G = p.game, F = p.fight;
  for (const e of [...p.sim.enemies]) p.sim.despawn(e.id);
  p.arsenal.equip(null);
  // an open spot in Stag Glade (all eight ways clear for 9 m, not safe ground: found with a probe of floorY, los and sim.safeAt)
  const g0 = p.groundHeight(222, 7), stand = { x: 222, y: p.world.floorY(222, g0 + 2, 7) ?? g0, z: 7 }, bearing = 0;
  out.log.push('safe ground: ' + p.sim.safeAt(stand.x, stand.y, stand.z));
  out.log.push('spot ' + [stand.x, stand.y, stand.z].map(Math.round));
  let hurt = 0; const offHurt = p.bus.on('playerHurt', () => { hurt++; });
  for (const mode of ['stand', 'dodge']) {
    const row = { mode, lunges: 0, dodged: 0, hurt: 0, dodges: 0, kinds: {} };
    p.player.teleport(stand.x, stand.y + 0.1, stand.z);
    G.player.hp = G.player.maxHp;
    const wx = stand.x + Math.sin(bearing) * 9, wz = stand.z + Math.cos(bearing) * 9;
    const wolf = p.sim.spawn('sw_wolf', { x: wx, y: p.world.floorY(wx, stand.y + 4, wz) ?? stand.y, z: wz }, 1, { aggro: true });
    const t0 = performance.now();
    let seen = -1;
    while (row.lunges < N && performance.now() - t0 < 120000) {
      await wait(8);
      if (wolf.state === 'dying' || wolf.state === 'dead' || !p.sim.enemies.includes(wolf)) break;
      if (G.player.hp < G.player.maxHp * 0.5) G.player.hp = G.player.maxHp;
      // the hunter faces the wolf
      const c = p.player.body.position, dx = wolf.pos.x - c.x, dz = wolf.pos.z - c.z;
      p.rig.yaw = Math.atan2(-dx, -dz);
      // drift back to the spot between lunges, so the fight stays on open ground
      if (Math.hypot(c.x - stand.x, c.z - stand.z) > 4 && wolf.state !== 'windup' && wolf.state !== 'attack') p.player.teleport(stand.x, stand.y + 0.1, stand.z);
      const a = wolf.attack;
      if (wolf.state === 'windup' && a && (a.kind === 'lunge' || a.kind === 'melee') && seen !== wolf.attackAt) {
        if (wolf.stateDur - wolf.stateTime <= LEAD) {
          seen = wolf.attackAt; row.lunges++;
          const before = hurt;
          if (mode === 'dodge') {
            p.dbg.mx = row.lunges % 2 ? 1 : -1; F.wantDodge = true; await wait(40); p.dbg.mx = 0;
            row.dodges++;
          }
          // wait out the strike
          const ts = performance.now();
          while (performance.now() - ts < 1500 && (wolf.state === 'windup' || wolf.state === 'attack')) await wait(10);
          const kk = (row.kinds[a.id] ??= { n: 0, hurt: 0 }); kk.n++;
          if (hurt > before) { row.hurt++; kk.hurt++; } else row.dodged++;
          await wait(200);
        }
      }
    }
    row.fightDodges = window.__fight ? window.__fight.dodges : 0;
    out.rows.push(row); out.log.push(JSON.stringify(row));
    p.sim.despawn(wolf.id);
    await wait(1200);
  }
  offHurt && offHurt();
  out.done = true;
  return 'dodge bot done';
})();
'dodge bot on'
