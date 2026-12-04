// Camp spawn check (lane D proof), evaluated in the page: holds the hunter 28 m above each camp in
// turn until its enemies stream in, then reports how many came, how far from the centre, and
// whether each stands on walkable ground with a clear body. Result in window.__campcheck.
//   window.__campcheckRun(['c_sw_dock', ...], seconds)  (no list: every camp the sim knows)
(() => {
  const p = window.__ph; if (!p) return 'no __ph';
  const sim = p.sim, world = p.world;
  const gh = { y: 0, nx: 0, ny: 1, nz: 0, walkable: true };
  window.__god = 1;
  window.__campcheckRun = async (ids, secs = 5) => {
    const groups = sim.groups.filter((g) => g.camp && (!ids || ids.includes(g.camp.id)));
    const out = window.__campcheck = { done: false, camps: [] };
    for (const g of groups) {
      const c = world.loc(g.loc); if (!c) { out.camps.push({ id: g.camp.id, err: 'no loc' }); continue; }
      const hold = setInterval(() => { p.player.teleport(c.x, c.y + 28, c.z); p.game.player.hp = p.game.player.maxHp; }, 30);
      await new Promise((r) => setTimeout(r, secs * 1000));
      clearInterval(hold);
      const mobs = sim.enemies.filter((e) => e.camp === g.camp.id && e.state !== 'dead' && e.state !== 'dying');
      const want = g.camp.enemies.reduce((a, e) => a + e.count, 0);
      const rows = mobs.map((e) => {
        const base = Math.max(e.pos.y, e.floorRef);
        const flies = !!e.def.flies;
        const onWalk = flies || (world.ground(e.pos.x, base + e.stepH, e.pos.z, e.stepH + 0.6, e.r, gh) && gh.walkable);
        const clear = flies || world.clear(e.pos.x, base, e.pos.z, e.rb * 0.9, e.stepH + 0.03, Math.max(e.h, e.stepH + 2 * e.rb + 0.05));
        return { def: e.def.id, d: +Math.hypot(e.pos.x - c.x, e.pos.z - c.z).toFixed(1), dy: +(e.pos.y - c.y).toFixed(1), onWalk, clear };
      });
      out.camps.push({ id: g.camp.id, loc: g.loc, active: g.active, want, got: mobs.length, gated: !!g.camp.requires, bad: rows.filter((r) => !r.onWalk || !r.clear).length, rows });
    }
    out.done = true;
    return out;
  };
  return 'campcheck ready';
})()
