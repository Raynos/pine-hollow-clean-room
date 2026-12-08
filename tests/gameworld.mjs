// The whole zone's collision world in one Physics, built in node in the game's own order
// (src/world/world.ts World.build, docs/SAVES.md): the scattered rocks, stumps and logs from the
// shipped model files, the settlements, the Heartwood, the mines, the canopy, then the surface's
// solids through src/world/solidworld.ts placeSurfaceSolids, the very function World.colliders
// calls: the land, every trunk with the giants' root flares, the scatter and the Heartpine's bark
// and roots. With it, the queries the Director and the enemy sim ask of the world (the same rules
// as World.floorY / los / ground / clear).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { load } from './load.mjs';
import { stubDom } from '../scripts/canvas-stub.mjs';

const ROOT = new URL('..', import.meta.url).pathname;

/** fetch() and <img> for three.js's GLTFLoader in node: the model files come from public/, textures fail (none are needed). */
function modelFiles() {
  globalThis.ProgressEvent ??= class { constructor(t, o = {}) { this.type = t; Object.assign(this, o); } };
  globalThis.Request = class { constructor(url, init = {}) { this.url = String(url); this.headers = init.headers ?? new Headers(); this.signal = init.signal; this.credentials = init.credentials; } };
  globalThis.fetch = async (req) => {
    const url = typeof req === 'string' ? req : req.url;
    const p = join(ROOT, 'public', url.replace(/^\.?\//, ''));
    if (!existsSync(p)) return new Response(null, { status: 404 });
    return new Response(readFileSync(p), { status: 200 });
  };
  const img = () => { const ls = {}; return { style: {}, setAttribute() {}, removeEventListener() {}, addEventListener(t, f) { (ls[t] ??= []).push(f); }, set src(_v) { setTimeout(() => (ls.error ?? []).forEach((f) => f({})), 0); } }; };
  const ns = globalThis.document.createElementNS, el = globalThis.document.createElement;
  globalThis.document.createElementNS = (n, t) => (t === 'img' ? img() : ns(n, t));
  globalThis.document.createElement = (t) => (t === 'img' ? img() : el(t));
  globalThis.URL.createObjectURL ??= () => 'blob:x';
}

let cached = null;
/** The world, built once per test file (`fresh`: a new one, not cached: two builds compare). */
export async function gameWorld(fresh = false) {
  if (cached && !fresh) return cached;
  stubDom();
  const log = console.warn, info = console.info, clog = console.log, err = console.error;
  console.warn = () => {}; console.info = () => {}; console.log = () => {}; console.error = () => {};
  try {
    modelFiles();
    const THREE = await import('three');
    const { Physics, Layer } = await load('/src/core/physics.ts');
    const ph = await Physics.create();
    const L = await load('/src/world/layout.ts');
    const { Lamps } = await load('/src/world/lamps.ts');
    const { DECKS } = await load('/src/world/kit.ts');
    const { locPos } = await load('/src/world/locs.ts');
    const { Heartpine } = await load('/src/world/heartpine.ts');
    const { Scatter } = await load('/src/world/scatter.ts');
    const { placeHeartLocs } = await load('/src/world/heartwood.ts');
    const { placeMineLocs } = await load('/src/world/mineplan.ts');
    const { placeSurfaceSolids } = await load('/src/world/solidworld.ts');
    const lamps = new Lamps(3), heart = new Heartpine(), scatter = new Scatter();
    // World.build, stage by stage
    await scatter.build(false);
    ph.label = 'site';
    (await load('/src/world/sites.ts')).buildSites(ph, lamps);
    (await load('/src/world/sites2.ts')).buildSites2(ph, lamps, []);
    (await load('/src/world/sites3.ts')).buildSites3(ph, lamps, heart.rootSamples);
    placeHeartLocs(); placeMineLocs();
    ph.label = 'heartwood'; await (await load('/src/world/heartwood.ts')).buildHeartwood(ph, lamps);
    ph.label = 'mines'; await (await load('/src/world/mines.ts')).buildMines(ph, lamps);
    ph.label = 'canopy'; (await load('/src/world/canopy.ts')).buildCanopy(ph, lamps);
    placeSurfaceSolids(ph, { trees: L.trees(), scatter: scatter.solids, heartRoots: heart.rootSamples });
    ph.label = '';
    const o = new THREE.Vector3(), d = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0);
    const walk = new Map();
    const walkable = (h, tag) => { let w = walk.get(h); if (w === undefined) { w = tag === 'ground' || DECKS.has(h) || ph.isMesh(h); walk.set(h, w); } return w; };
    const world = {
      physics: ph,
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
    const built = { ph, world, ground, layout: L, scatter, heart };
    if (!fresh) cached = built;
    return built;
  } finally { console.warn = log; console.info = info; console.log = clog; console.error = err; }
}
