// Shot helper, evaluated in the page: puts the hunter at a building of the plan (src/world/plan.ts).
//   __go(id, 'in' | 'door' | 'out', dist?, turn?, storey?)
//   in: the middle of the room (storey 0 by default), looking at the door turned by `turn` radians
//   door: just inside the door, looking out; out: `dist` metres out of the door, looking at it
(() => {
  window.__go = async (id, where = 'in', dist = 7, turn = 0, storey = 0) => {
    const m = await import('/src/world/plan.ts');
    const f = m.footprints().find((q) => q.b.id === id); if (!f) return 'no ' + id;
    const d = m.doorOf(f), p = window.__ph;
    const look = Math.atan2(d.nx, d.nz); // facing the door from outside
    if (where === 'out') { const x = d.x + d.nx * dist, z = d.z + d.nz * dist; p.player.teleport(x, p.groundHeight(x, z) + 0.15, z); p.rig.yaw = look + turn; }
    else if (where === 'door') { const x = d.x - d.nx * 1.2, z = d.z - d.nz * 1.2; p.player.teleport(x, d.y + 0.1, z); p.rig.yaw = look + Math.PI + turn; }
    else { p.player.teleport(f.x, f.floors[storey] + 0.1, f.z); p.rig.yaw = look + Math.PI + turn; }
    p.rig.pitch = 0.04; p.rig.snap(p.player.body.position);
    return id + ' ' + where;
  };
  return 'goto ready';
})();
