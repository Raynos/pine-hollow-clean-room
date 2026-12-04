// Settlement check (lane D proof), evaluated in the page: window.__safeAt(locId) puts the hunter in
// the settlement's yard (the respawn spot finder: open walkable ground near the hub, facing out) and
// window.__safeReport() lists, after a wait, every live enemy within 80 m with its notice range,
// whether it noticed, and the safe zone the hunter stands in.
(() => {
  const p = window.__ph; if (!p) return 'no __ph';
  const sim = p.sim, d = p.director;
  window.__safeAt = (id) => {
    const z = sim.safeList().find((s) => s.loc === id);
    if (!z) return 'no safe zone ' + id;
    const P = p.player.body.position;
    // stand where a respawn there would: the director's yard finder, fed this settlement as the fall
    d.fellAt.x = z.x; d.fellAt.y = z.y; d.fellAt.z = z.z;
    const ok = d.groundSpot(z.x, z.y, z.z, p.world.loc(id) ? (z.y > 100 ? 'canopy' : z.y < -15 ? 'mines' : 'forest') : 'forest');
    const at = ok ? d.respawnP : { x: z.x + 6, y: z.y, z: z.z };
    p.player.teleport(at.x, at.y + 0.2, at.z);
    const lk = d.respawnLook; p.rig.yaw = Math.atan2(-(lk.x - at.x), -(lk.z - at.z)); p.rig.pitch = -0.05; p.rig.snap(P);
    return JSON.stringify({ id, ok, at: [at.x, at.y, at.z].map((v) => +v.toFixed(1)), zone: { r: z.r, h: z.h } });
  };
  window.__safeReport = () => {
    const P = p.player.body.position;
    const near = sim.enemies.filter((e) => e.state !== 'dead' && e.state !== 'dying').map((e) => ({
      def: e.def.id, camp: e.camp ?? null, d: +Math.hypot(e.pos.x - P.x, e.pos.y - P.y, e.pos.z - P.z).toFixed(1), aggro: e.def.aggro, state: e.state,
    })).filter((r) => r.d < 80).sort((a, b) => a.d - b.d);
    const z = sim.safeAt(P.x, P.y, P.z);
    return JSON.stringify({ pos: [P.x, P.y, P.z].map((v) => +v.toFixed(1)), safe: z ? z.loc : null, inNotice: near.filter((r) => r.d <= r.aggro).length, noticed: near.filter((r) => r.state !== 'idle' && r.state !== 'wander' && r.state !== 'return').length, near });
  };
  return 'safecheck ready';
})()
