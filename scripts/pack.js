// Five-wolf pack fight (lane D proof), evaluated in the page: spawns a roused pack of five hollowed
// wolves round the hunter in Stillwater (god mode), lets it fight for `secs`, hitting a different wolf
// every few seconds with a weak shot (so the hit-first rule gets exercised), and logs every tick how
// many wolves hold an attack slot and how many are winding up or attacking. Result in window.__pack.
//   window.__packRun(x, z, secs)
(() => {
  const p = window.__ph; if (!p) return 'no __ph';
  const sim = p.sim, world = p.world;
  window.__packRun = async (x, z, secs = 60) => {
    window.__god = 1;
    const y = world.floorY(x, p.groundHeight(x, z) + 3, z) ?? p.groundHeight(x, z);
    p.player.teleport(x, y + 0.3, z);
    await new Promise((r) => setTimeout(r, 1500));
    const pack = [];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2, d = 9 + k;
      const sx = x + Math.sin(a) * d, sz = z + Math.cos(a) * d;
      const sy = world.floorY(sx, y + 3, sz) ?? y;
      pack.push(sim.spawn('sw_wolf', { x: sx, y: sy, z: sz }, 2, { aggro: true }));
    }
    const ids = new Set(pack.map((e) => e.id));
    const out = window.__pack = { done: false, cap: 0, ticks: 0, maxAttacking: 0, maxSlotted: 0, overCap: 0, hits: 0, hurt: 0, perSecond: [] };
    const P = p.game.player;
    let hp = P.hp;
    const orig = sim.update.bind(sim);
    let sec = -1, row = null;
    sim.update = (dt, probe) => {
      orig(dt, probe);
      P.hp < hp && out.hurt++; P.hp = P.maxHp; hp = P.hp;
      const mine = sim.enemies.filter((e) => ids.has(e.id) && e.state !== 'dying' && e.state !== 'dead');
      const attacking = mine.filter((e) => e.state === 'windup' || e.state === 'attack').length;
      const slotted = mine.filter((e) => e.slot).length;
      out.cap = sim.slots.cap; out.ticks++;
      out.maxAttacking = Math.max(out.maxAttacking, attacking); out.maxSlotted = Math.max(out.maxSlotted, slotted);
      if (attacking > out.cap) out.overCap++;
      const s = Math.floor(sim.time);
      if (s !== sec) { sec = s; row = { t: s, alive: mine.length, roused: mine.filter((e) => e.aggro).length, slotted: 0, attacking: 0, states: {} }; out.perSecond.push(row); }
      row.slotted = Math.max(row.slotted, slotted); row.attacking = Math.max(row.attacking, attacking);
      for (const e of mine) row.states[e.state] = (row.states[e.state] ?? 0) + 1;
    };
    const t0 = performance.now();
    let k = 0;
    while (performance.now() - t0 < secs * 1000) {
      await new Promise((r) => setTimeout(r, 3000));
      const live = sim.enemies.filter((e) => ids.has(e.id) && e.state !== 'dying' && e.state !== 'dead');
      if (!live.length) break;
      const e = live[k++ % live.length];
      const P0 = p.player.body.position, dx = e.pos.x - P0.x, dz = e.pos.z - P0.z, l = Math.hypot(dx, dz) || 1;
      sim.damage(e, 1, { weapon: 'bow', crit: false, part: 'body', point: { x: e.pos.x, y: e.pos.y + 0.6, z: e.pos.z }, dir: { x: dx / l, y: 0, z: dz / l }, stagger: 0 });
      out.hits++;
    }
    sim.update = orig;
    out.done = true;
    return JSON.stringify({ cap: out.cap, ticks: out.ticks, maxAttacking: out.maxAttacking, maxSlotted: out.maxSlotted, overCap: out.overCap, hits: out.hits, hurt: out.hurt });
  };
  return 'pack ready';
})()
