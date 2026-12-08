// The whole zone's collision world in one Physics, built in node (docs/SAVES.md): the forest floor
// (tests/forestworld.mjs: terrain, trunks, settlements), the canopy, the mines and the Heartwood,
// as src/world/world.ts builds them into one world in the game, with the queries the Director and
// the enemy sim ask of it (the same rules as World.floorY / los / ground / clear). Not here, as in
// forestworld.mjs: the scattered rocks, stumps and logs (model files the browser loads).
import { load } from './load.mjs';
import { forestWorld } from './forestworld.mjs';
import { stubDom } from '../scripts/canvas-stub.mjs';

let cached = null;
export async function gameWorld() {
  if (cached) return cached;
  stubDom();
  const log = console.warn, info = console.info; console.warn = () => {}; console.info = () => {};
  try {
    const { ph, layout: L } = await forestWorld(true);
    const THREE = await import('three');
    const { Layer } = await load('/src/core/physics.ts');
    const { Lamps } = await load('/src/world/lamps.ts');
    const { DECKS } = await load('/src/world/kit.ts');
    const { locPos } = await load('/src/world/locs.ts');
    const lamps = new Lamps(3);
    ph.label = 'canopy'; (await load('/src/world/canopy.ts')).buildCanopy(ph, lamps);
    ph.label = 'mines'; await (await load('/src/world/mines.ts')).buildMines(ph, lamps);
    ph.label = 'heartwood'; await (await load('/src/world/heartwood.ts')).buildHeartwood(ph, lamps);
    ph.label = '';
    const o = new THREE.Vector3(), d = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
    const walk = new Map();
    const walkable = (h, tag) => { let w = walk.get(h); if (w === undefined) { w = tag === 'ground' || DECKS.has(h) || ph.isMesh(h); walk.set(h, w); } return w; };
    const world = {
      floorY(x, yHint, z) { const hit = ph.raycast(o.set(x, yHint + 1.5, z), DOWN, 7, Layer.World | Layer.Ward); return hit ? hit.point.y : null; },
      los(ax, ay, az, bx, by, bz) { d.set(bx - ax, by - ay, bz - az); const len = d.length(); if (len < 0.01) return true; d.multiplyScalar(1 / len); return !ph.raycast(o.set(ax, ay, az), d, len, Layer.World); },
      waterY: (x, z) => L.waterLevel(x, z),
      loc: (id) => locPos(id),
      ground(x, yTop, z, depth, r, out) {
        const pr = Math.max(0.08, Math.min(0.3, r * 0.6));
        const sh = ph.sphereCast(o.set(x, yTop + pr, z), DOWN, pr, depth, Layer.World);
        if (!sh) return false;
        const y = yTop + pr - sh.dist - pr, wk = walkable(sh.collider, sh.tag);
        out.y = y; out.walkable = wk; out.nx = sh.normal.x; out.ny = sh.normal.y; out.nz = sh.normal.z;
        const rh = ph.raycast(o.set(x, yTop + pr, z), DOWN, depth + pr * 2 + 0.05, Layer.World);
        if (rh && y - rh.point.y < 0.2 && rh.point.y - y < 0.2) {
          const rw = walkable(rh.collider, rh.tag);
          if (rw && (wk || y - rh.point.y < 0.05)) { out.y = rh.point.y; out.walkable = true; out.nx = rh.normal.x; out.ny = rh.normal.y; out.nz = rh.normal.z; }
        }
        if (out.ny < 0) { out.nx = -out.nx; out.ny = -out.ny; out.nz = -out.nz; }
        return true;
      },
      clear(x, y, z, r, y0, y1) {
        let hit = false;
        const n = Math.max(1, Math.ceil((y1 - y0 - 2 * r) / r) + 1);
        for (let i = 0; i < n && !hit; i++) ph.overlapSphere(o.set(x, y + y0 + r + (n > 1 ? (i / (n - 1)) * Math.max(0, y1 - y0 - 2 * r) : 0), z), r, Layer.World, () => { hit = true; });
        return !hit;
      },
    };
    /** the ground as the save and the unstuck watcher read it (src/main.ts) */
    const ground = { physics: ph, height: L.groundHeight, water: (x, y, z) => (y > -15 ? L.waterLevel(x, z) : -Infinity) };
    cached = { ph, world, ground, layout: L };
    return cached;
  } finally { console.warn = log; console.info = info; }
}
