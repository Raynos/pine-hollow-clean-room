// Placement audit, the half that needs the built world (the pure half is tests/placement.test.mjs).
// Evaluated in the page by scripts/audit.sh. Over every collider the forest floor's sites registered
// (labels '<site>:box|post|hull', src/world/kit.ts) it finds
//   float     a low solid (bottom within 1 m of the ground) hanging over 12 cm above whatever is under it
//   buried    a solid wholly under the ground
//   clash     a site's solid inside a tree, a rock, a stump, a fallen log or another site's solid (a
//             site's own pieces are built together and count as joined)
//   road      a solid standing in a road, between knee and head height
//   door      a solid in a doorway, in the two metres out of a door or the metre inside it
// and returns them as JSON: counts and the list (label, where, size).
//   window.__audit.run()
(() => {
  const A = (window.__audit = {});
  A.run = async () => {
    const p = window.__ph, ph = p.world.physics, W = ph.world, THREE = p.THREE;
    const L = await import('/src/world/layout.ts'), plan = await import('/src/world/plan.ts'), H = await import('/src/world/hinges.ts'), { realmAt } = await import('/src/game/director.ts');
    ph.refresh();
    const label = (h) => ph.labels.get(h) || '';
    // sites built to meet: the Whisper Lift's foot (forest) and its machinery (canopy kit) share a deck
    const JOINED = new Set(['liftbase+canopy_liftbase']);
    const NATURE = new Set(['tree', 'giant', 'rock', 'stump', 'log']);
    const SKIP = /^(terrain|heartwood|heartpine|heartroot|mines|canopy)/;
    const site = (l) => { const m = /^([^:]+):(box|post|hull)$/.exec(l); return m ? m[1] : null; };
    const aabb = (c) => {
      const t = c.translation(), q = c.rotation(), st = c.shapeType(), sh = c.shape;
      const Q = new THREE.Quaternion(q.x, q.y, q.z, q.w), lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = new THREE.Vector3(-1e9, -1e9, -1e9), v = new THREE.Vector3();
      const pts = [];
      if (st === 1) { const e = sh.halfExtents; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) pts.push([a * e.x, b * e.y, d * e.z]); }
      else if (st === 10) { const r = sh.radius, hh = sh.halfHeight; for (const a of [-1, 1]) for (const b of [-1, 1]) for (const d of [-1, 1]) pts.push([a * r, b * hh, d * r]); }
      else if (st === 9) { const vs = sh.vertices; for (let i = 0; i < vs.length; i += 3) pts.push([vs[i], vs[i + 1], vs[i + 2]]); }
      else return null;
      for (const [x, y, z] of pts) { v.set(x, y, z).applyQuaternion(Q); v.x += t.x; v.y += t.y; v.z += t.z; lo.min(v); hi.max(v); }
      return { lo, hi };
    };
    const forest = (x, y, z) => realmAt(x, y, z) === 'forest' && Math.abs(x) < 250 && Math.abs(z) < 250;
    const out = { float: [], buried: [], clash: [], road: [], door: [] };
    const fmt = (h, b, extra) => Object.assign({ label: label(h), at: [+((b.lo.x + b.hi.x) / 2).toFixed(1), +b.lo.y.toFixed(2), +((b.lo.z + b.hi.z) / 2).toFixed(1)], size: [+(b.hi.x - b.lo.x).toFixed(2), +(b.hi.y - b.lo.y).toFixed(2), +(b.hi.z - b.lo.z).toFixed(2)] }, extra || {});
    const down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    const doorParts = new Set(); for (const d of H.HINGES) { doorParts.add(d.handle); if (d.plug >= 0) doorParts.add(d.plug); }
    let n = 0;
    W.forEachCollider((c) => {
      const h = c.handle, l = label(h), s = site(l);
      if (!s || SKIP.test(l) || !c.isEnabled()) return;
      const b = aabb(c); if (!b) return;
      const cx = (b.lo.x + b.hi.x) / 2, cz = (b.lo.z + b.hi.z) / 2;
      if (!forest(cx, b.lo.y + 0.5, cz)) return;
      n++;
      const g = L.groundHeight(cx, cz);
      // buried
      if (b.hi.y < g - 0.02) { out.buried.push(fmt(h, b, { ground: +g.toFixed(2) })); return; }
      // float: a low solid with nothing within 12 cm under its bottom, at its middle or its four corners
      if (b.lo.y - g < 1.0 && b.lo.y - g > 0.12) {
        let held = false;
        for (const [fx, fz] of [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]]) {
          const x = b.lo.x + (b.hi.x - b.lo.x) * fx, z = b.lo.z + (b.hi.z - b.lo.z) * fz;
          if (b.lo.y - L.groundHeight(x, z) <= 0.12) { held = true; break; }
          const hit = ph.raycast(o.set(x, b.lo.y + 0.02, z), down, 0.16, 1, h);
          if (hit) { held = true; break; }
        }
        if (!held) out.float.push(fmt(h, b, { over: +(b.lo.y - g).toFixed(2) }));
      }
      // clash with nature or another site
      W.intersectionsWithShape(c.translation(), c.rotation(), c.shape, (o2) => {
        if (o2.handle === h) return true;
        const l2 = label(o2.handle), s2 = site(l2);
        if (NATURE.has(l2) || (s2 && s2 !== s && !JOINED.has(s + '+' + s2) && !JOINED.has(s2 + '+' + s))) out.clash.push(fmt(h, b, { with: l2, withAt: (() => { const t = o2.translation(); return [+t.x.toFixed(1), +t.y.toFixed(1), +t.z.toFixed(1)]; })() }));
        return true;
      }, undefined, undefined, h);
    });
    // roads: every metre of every road, a body's width, knee to head height
    const hitsAt = (x, y, z, r, skip) => { const found = []; ph.overlapSphere(o.set(x, y, z), r, 1, (tag, hh) => { const l = label(hh); if (l === 'terrain' || (skip && skip.has(hh))) return; found.push([l, hh]); }); return found; };
    const seenRoad = new Set();
    for (const path of L.PATHS) {
      const pts = L.resample(path.pts, 1.0, path.closed);
      for (const [x, z] of pts) {
        if (!forest(x, L.groundHeight(x, z) + 1, z)) continue;
        const hit = ph.raycast(o.set(x, L.groundHeight(x, z) + 4, z), down, 6, 1);
        const base = hit ? hit.point.y : L.groundHeight(x, z), r = Math.min(0.45, path.w / 2);
        for (const [l, hh] of [...hitsAt(x, base + 0.75, z, r), ...hitsAt(x, base + 1.4, z, r)]) {
          if (seenRoad.has(hh)) continue; seenRoad.add(hh);
          const c = W.getCollider(hh), bb = c && aabb(c);
          out.road.push({ label: l, road: path.id, at: [+x.toFixed(1), +base.toFixed(1), +z.toFixed(1)], size: bb ? [+(bb.hi.x - bb.lo.x).toFixed(1), +(bb.hi.y - bb.lo.y).toFixed(1), +(bb.hi.z - bb.lo.z).toFixed(1)] : null });
        }
      }
    }
    // doors: the doorway, 2 m out and 1 m in, 0.9 m wide, knee to head height
    for (const d of H.HINGES) {
      const c = H.doorwayOf(d, { x: 0, y: 0, z: 0 }), nx = Math.sin(d.yaw), nz = Math.cos(d.yaw), tx = Math.cos(d.yaw), tz = -Math.sin(d.yaw);
      const was = d.a; H.setHinge(d, 0); ph.refresh();
      const skip = new Set([...doorParts]), seen = new Set();
      for (let k = 0.25; k <= 2.0001; k += 0.25) for (const sd of [-0.3, 0, 0.3]) {
        if (Math.abs(k) < 0.3) continue; // the leaf and the plug themselves
        for (const sg of [1, -1]) {
          const x = c.x + nx * k * sg + tx * sd, z = c.z + nz * k * sg + tz * sd;
          if (k > 1.0 && plan.roomAt(x, d.y + 1, z)) continue; // indoors only the first metre must be clear
          const hit = ph.raycast(o.set(x, d.y + 1.2, z), down, 3, 1), base = hit ? hit.point.y : d.y;
          for (const [l, hh] of [...hitsAt(x, base + 0.7, z, 0.3, skip), ...hitsAt(x, base + 1.4, z, 0.3, skip)]) {
            if (seen.has(hh)) continue; seen.add(hh);
            const cc = W.getCollider(hh), bb = cc && aabb(cc);
            out.door.push({ door: d.id, side: sg > 0 ? 'front' : 'back', k: +k.toFixed(2), label: l, size: bb ? [+(bb.hi.x - bb.lo.x).toFixed(2), +(bb.hi.y - bb.lo.y).toFixed(2), +(bb.hi.z - bb.lo.z).toFixed(2)] : null, at: bb ? [+((bb.lo.x + bb.hi.x) / 2).toFixed(1), +bb.lo.y.toFixed(1), +((bb.lo.z + bb.hi.z) / 2).toFixed(1)] : null });
          }
        }
      }
      H.setHinge(d, was);
    }
    // room to fight in each enemy camp on the forest floor (a report, not a finding): the share of its
    // ground, on a 1 m grid inside its radius, where a body fits (no solid at knee to head height) and
    // stands on footing no steeper than the hunter can run on
    const { CAMPS } = await import('/src/game/data/enemies.ts'), { loc } = await import('/src/world/locs.ts');
    const camps = [];
    for (const c of CAMPS) {
      const l = loc(c.loc); if (!l || l.realm !== 'forest') continue;
      let all = 0, open = 0;
      for (let dx = -c.radius; dx <= c.radius; dx += 1) for (let dz = -c.radius; dz <= c.radius; dz += 1) {
        if (dx * dx + dz * dz > c.radius * c.radius) continue;
        const x = l.pos.x + dx, z = l.pos.z + dz; if (L.waterLevel(x, z) > L.groundHeight(x, z) + 0.3) continue;
        all++;
        const hit = ph.raycast(o.set(x, L.groundHeight(x, z) + 3, z), down, 4, 1), base = hit ? hit.point.y : L.groundHeight(x, z);
        if (hitsAt(x, base + 0.75, z, 0.35).length || hitsAt(x, base + 1.4, z, 0.35).length) continue;
        if (Math.abs(L.groundHeight(x + 0.5, z) - L.groundHeight(x - 0.5, z)) > 0.6 || Math.abs(L.groundHeight(x, z + 0.5) - L.groundHeight(x, z - 0.5)) > 0.6) continue;
        open++;
      }
      camps.push({ id: c.id, loc: c.loc, r: c.radius, open: all ? +(open / all).toFixed(2) : 0 });
    }
    const counts = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length]));
    return JSON.stringify({ solids: n, counts, out, camps });
  };
  return 'audit ready';
})();
