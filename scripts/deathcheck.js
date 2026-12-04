// Death and respawn check (lane D proof), evaluated in the page: window.__dieAt(x, z) walks the
// hunter there and kills them; window.__respawnReport() (after the respawn delay) says where they got
// up: the settlement, the height over the ground and what the ground is, the facing, and the grace.
(() => {
  const p = window.__ph; if (!p) return 'no __ph';
  const w = p.world, gh = { y: 0, nx: 0, ny: 1, nz: 0, walkable: true };
  window.__dieAt = (x, z) => {
    const y = w.floorY(x, p.groundHeight(x, z) + 3, z) ?? p.groundHeight(x, z);
    p.player.teleport(x, y + 0.3, z);
    setTimeout(() => { p.game.player.invuln = 0; p.game.player.damage(9999, undefined, 'deathcheck'); }, 800);
    return JSON.stringify({ at: [x, y, z].map((v) => +v.toFixed(1)) });
  };
  window.__respawnReport = () => {
    const P = p.player.body.position, d = p.director;
    const okG = w.ground(P.x, P.y + 0.5, P.z, 3, 0.35, gh);
    const yaw = p.rig.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const lk = d.respawnLook, tx = lk.x - P.x, tz = lk.z - P.z, tl = Math.hypot(tx, tz) || 1;
    return JSON.stringify({
      dead: p.game.player.dead, settlement: d.respawnLoc, safeZone: p.sim.safeAt(P.x, P.y, P.z), pos: [P.x, P.y, P.z].map((v) => +v.toFixed(2)),
      ground: okG ? { y: +gh.y.toFixed(2), walkable: gh.walkable, ny: +gh.ny.toFixed(3) } : null,
      feetOverGround: okG ? +(P.y - gh.y).toFixed(2) : null,
      facingRoadDot: +((fx * tx + fz * tz) / tl).toFixed(3), lookAt: [lk.x, lk.z].map((v) => +v.toFixed(1)),
      graceLeft: +p.sim.graceT.toFixed(2),
      enemiesNoticing: p.sim.enemies.filter((e) => e.aggro).length,
    });
  };
  return 'deathcheck ready';
})()
