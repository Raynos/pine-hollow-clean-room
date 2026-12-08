// The forest floor's collision world built in node, for tests that need what the player collides
// with: the terrain, the tree trunks and the settlements' buildings and props (src/world/sites*.ts),
// as src/world/world.ts adds them. Not here: the scattered rocks, stumps and logs (they come from
// model files the browser loads; src/world/placement.ts keeps them out of the settlements anyway).
import { load } from './load.mjs';

let cached = null;
/** The forest floor's world, built once per test file (`fresh`: a new one, not cached: two builds compare). */
export async function forestWorld(fresh = false) {
  if (cached && !fresh) return cached;
  // the builders make materials with textures: give three.js a document that loads nothing
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const log = console.warn; console.warn = () => {};
  try {
    const { Physics } = await load('/src/core/physics.ts');
    const ph = await Physics.create();
    const { Lamps } = await load('/src/world/lamps.ts');
    const { Heartpine } = await load('/src/world/heartpine.ts');
    const lamps = new Lamps(3), heart = new Heartpine();
    ph.label = 'site';
    (await load('/src/world/sites.ts')).buildSites(ph, lamps);
    (await load('/src/world/sites2.ts')).buildSites2(ph, lamps, []);
    (await load('/src/world/sites3.ts')).buildSites3(ph, lamps, heart.rootSamples);
    const { Terrain } = await load('/src/world/terrain.ts');
    const L = await load('/src/world/layout.ts');
    const t = Terrain.collider();
    ph.label = 'terrain';
    ph.ground = { handle: ph.addTrimesh(t.vertices, t.indices, 'ground'), height: Terrain.heightAt, normal: L.groundNormal };
    ph.label = 'tree';
    for (const tr of L.trees()) {
      if (tr.r < 0.1 || tr.sp === L.Species.Giant) continue;
      const hh = tr.s * 0.42;
      ph.addCylinder(tr.x, tr.y + hh, tr.z, hh, Math.max(0.14, tr.r * 0.85), 'wood');
    }
    ph.label = '';
    const { ANCHORS } = await load('/src/world/kit.ts');
    const built = { ph, anchors: ANCHORS, layout: L };
    if (!fresh) cached = built;
    return built;
  } finally { console.warn = log; }
}
