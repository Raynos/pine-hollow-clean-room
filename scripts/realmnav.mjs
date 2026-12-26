// An airborne target has no walkable endpoint. Pick a firing position on
// the ring that carries the objective, staying on its own storey even when
// another deck or a winding staircase shares the same XZ.
export function deckVantage(routes, home, feet, aim, world) {
  let ring, closest = Infinity;
  for (const route of routes) {
    if (!route.id.startsWith('ring_')) continue;
    for (const [x, y, z] of route.pts) {
      if (Math.abs(y - home.y) > 0.75) continue;
      const d = Math.hypot(x - home.x, z - home.z);
      if (d < closest) { closest = d; ring = route; }
    }
  }
  if (!ring || closest > 10) return null;
  let best = null, cost = Infinity;
  for (const [x, y, z] of ring.pts) {
    const d = Math.hypot(x - feet.x, z - feet.z);
    if (d < 1.4 || d >= cost || Math.hypot(x - aim.x, z - aim.z) > 25) continue;
    const floor = world.floorY(x, y + 0.4, z);
    if (floor == null || Math.abs(floor - y) > 0.5) continue;
    if (!world.los(x, floor + 1.5, z, aim.x, aim.y, aim.z)) continue;
    best = { x, y:floor, z };
    cost = d;
  }
  return best;
}

// Walk the hand-authored tunnel, bridge and stair centre lines. Adjacent routes
// join only on the same storey with an unobstructed line between them.
export function realmMap(routes, clear) {
  const nodes = [], links = [], buckets = new Map();
  const edge = (i, j) => {
    const a = nodes[i], b = nodes[j];
    const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
    links[i].push([j, d]); links[j].push([i, d]);
  };
  for (const { id, pts } of routes) {
    let prev = -1;
    const add = (x, y, z) => {
      const i = nodes.length, node = { x, y, z, path: id, deck: true };
      nodes.push(node); links.push([]);
      if (prev >= 0) edge(prev, i);
      prev = i;
      const bx = Math.floor(x / 4), bz = Math.floor(z / 4);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
        for (const j of buckets.get([bx + dx, bz + dz].join(',')) ?? []) {
          const near = nodes[j];
          if (near.path !== id && Math.abs(y - near.y) < 0.85 &&
              Math.hypot(x - near.x, z - near.z) < 3.5 && clear(node, near)) edge(j, i);
        }
      }
      const key = [bx, bz].join(',');
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(i);
    };
    if (pts.length) add(...pts[0]);
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k];
      const n = Math.max(1, Math.ceil(Math.hypot(b[0]-a[0], b[1]-a[1], b[2]-a[2]) / 1.5));
      for (let s = 1; s <= n; s++) add(...a.map((v, axis) => v + (b[axis] - v) * s / n));
    }
  }
  const distance = (a, b) => Math.hypot(a.x - b.x, 2.5 * (a.y - b.y), a.z - b.z);
  const nearest = p => {
    let best = -1, cost = Infinity;
    for (const [i, n] of nodes.entries()) {
      const d = distance(p, n);
      if (d < cost && clear(p, n)) { best = i; cost = d; }
    }
    return best;
  };
  return (start, goal) => {
    const s = nearest(start), t = nearest(goal);
    if (s < 0 || t < 0) return null;
    const from = new Int32Array(nodes.length).fill(-1), open = new Set([s]);
    const cost = new Float64Array(nodes.length).fill(Infinity);
    cost[s] = 0;
    while (open.size) {
      let u = -1, score = Infinity;
      for (const i of open) {
        const rank = cost[i] + Math.hypot(nodes[i].x-nodes[t].x, nodes[i].z-nodes[t].z);
        if (rank < score) { score = rank; u = i; }
      }
      if (u === t) {
        const path = [goal];
        for (let i = u; i >= 0; i = from[i]) path.push(nodes[i]);
        return path.reverse();
      }
      open.delete(u);
      for (const [v, weight] of links[u]) {
        const next = cost[u] + weight;
        if (next < cost[v]) { cost[v] = next; from[v] = u; open.add(v); }
      }
    }
    return null;
  };
}
