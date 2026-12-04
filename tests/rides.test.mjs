// Every ride runs clear along its whole length (docs/REVIEW-R2-INTERIM.md, "Anything broken" 6: the
// Alder Canoe paddled straight through the Castor Weir's log pile). Each ride's path, built by the
// Director as in the game (src/main.ts lays the lift, cart and zipline cables over it), is swept
// with the rider's body, and the canoe's hull with it, against the colliders of the forest, the
// canopy and the mines. Only the boarding and landing spots, where the rider stands on a floor,
// are let off. The giants are not in that world (tests/forestworld.mjs): a second test keeps every
// ride off their drawn flare (the canoe ran into the one standing in the river by the old bridge).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { forestWorld } from './forestworld.mjs';
import { realmWorld } from './realmworld.mjs';
import { zone } from './camps.mjs';

after(unload);

/** metres at each end of a path where the rider is getting on or off */
const ENDS = 2.5;
/** the rider's body: spheres this high over the ride position (feet), of radius R */
const BODY = [0.55, 1.05, 1.55], R = 0.28;
/** the canoe's hull (src/world/actors.ts: 4.8 m long, 0.96 m wide, its keel 0.3 m under the rider; spheres
 *  as wide as the hull reaching 0.15 m under the keel) */
const HULL = [-1.9, 0, 1.9], HULL_Y = 0, HULL_R = 0.45;
/** snags left for the lead, as `ride at metre`: the Fire-Line's rider swings through the lookout's
 *  north-west corner post just off the deck (the cable and its anchor would have to move: models) */
const KNOWN = ['zip_crag at 3 of'];

async function paths() {
  const THREE = await load('three');
  const canopy = await realmWorld('canopy'), mines = await realmWorld('mines');
  const forest = await forestWorld();
  await zone();
  const worlds = [forest.ph, canopy.ph, mines.ph];
  const o = new THREE.Vector3(), dn = new THREE.Vector3(0, -1, 0);
  const { loc } = await load('/src/world/locs.ts');
  const world = {
    floorY(x, y, z) { let best = null; for (const ph of worlds) { const h = ph.raycast(o.set(x, y + 1.5, z), dn, 7, 1); if (h && (best === null || h.point.y > best)) best = h.point.y; } return best; },
    los: () => true, waterY: () => -Infinity, loc: (id) => loc(id)?.pos,
  };
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Director } = await load('/src/game/director.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { RIDE_PATHS } = await load('/src/world/doors.ts');
  const { CART_PATH, DEEP_LIFT_PATH } = await load('/src/world/mines.ts');
  const { LIFT_PATH, CANOPY_ZIPS } = await load('/src/world/canopy.ts');
  const game = new Game({ bus: new EventBus(), persist: false });
  game.newGame(false);
  const dir = new Director({ game, sim: new EnemySim(world, { bus: game.bus }), world });
  // as src/main.ts does
  RIDE_PATHS.cart_glimmer = CART_PATH; RIDE_PATHS.deep_lift = DEEP_LIFT_PATH; if (LIFT_PATH.length > 1) RIDE_PATHS.whisper_lift = LIFT_PATH;
  for (const z of CANOPY_ZIPS) RIDE_PATHS[z.id] = z.pts;
  for (const id in RIDE_PATHS) dir.setRidePath(id, RIDE_PATHS[id].map(([x, y, z]) => ({ x, y, z })));
  dir.warmUp();   // builds the paths of the rest, as the first frame does
  const out = [];
  for (const [id, s] of dir.rides) if (!s.def.reverseOf && s.path) out.push({ id, kind: s.def.kind, pts: s.path.pts, n: s.path.n });
  dir.dispose(); game.dispose();
  return { THREE, worlds, out };
}

/** every collider a ride's rider (or canoe) touches between its ends: [ride, metre, what, where] */
async function snags() {
  const { THREE, worlds, out } = await paths();
  const a = new THREE.Vector3(), d = new THREE.Vector3();
  const hits = [];
  for (const r of out) {
    const P = r.pts, n = r.n;
    let len = 0; for (let i = 1; i < n; i++) len += Math.hypot(P[i * 3] - P[i * 3 - 3], P[i * 3 + 1] - P[i * 3 - 2], P[i * 3 + 2] - P[i * 3 - 1]);
    let at = 0, last = -9;
    for (let i = 1; i < n; i++) {
      const x0 = P[i * 3 - 3], y0 = P[i * 3 - 2], z0 = P[i * 3 - 1], dx = P[i * 3] - x0, dy = P[i * 3 + 1] - y0, dz = P[i * 3 + 2] - z0;
      const L = Math.hypot(dx, dy, dz); if (L < 1e-4) continue;
      const steps = Math.ceil(L / 0.5), hl = Math.hypot(dx, dz) || 1;
      for (let k = 0; k < steps; k++) {
        const m = at + (k / steps) * L;
        if (m < ENDS || m > len - ENDS) continue;
        const u = k / steps, px = x0 + dx * u, py = y0 + dy * u, pz = z0 + dz * u, seg = L / steps;
        d.set(dx / L, dy / L, dz / L);
        const spheres = BODY.map((h) => [0, h, R]);
        if (r.kind === 'canoe') for (const f of HULL) spheres.push([f, HULL_Y, HULL_R]);
        for (const [f, h, rad] of spheres) {
          a.set(px + (dx / hl) * f, py + h, pz + (dz / hl) * f);
          for (const ph of worlds) {
            const hit = ph.sphereCast(a, d, rad, seg, 1);
            if (!hit) continue;
            if (m - last > 3) hits.push(`${r.id} at ${m.toFixed(0)} of ${len.toFixed(0)} m (${px.toFixed(0)}, ${py.toFixed(1)}, ${pz.toFixed(0)}): ${ph.tagOf(hit.collider)} ${ph.labels?.get(hit.collider) ?? ''} ${f ? 'hull' : 'body'}`.trim());
            last = m;
          }
        }
      }
      at += L;
    }
  }
  return { hits, rides: out.map((r) => r.id) };
}

test('every ride runs clear of the world between its ends', async () => {
  const { hits, rides } = await snags();
  for (const id of ['canoe_run', 'zip_crag', 'whisper_lift', 'deep_lift', 'cart_glimmer']) assert.ok(rides.includes(id), `${id} was swept`);
  const known = hits.filter((h) => KNOWN.some((k) => h.startsWith(k)));
  if (known.length) console.log('known snags, for the lead:', known);
  assert.deepEqual(hits.filter((h) => !known.includes(h)), []);
});

test('no ride runs into a giant', async () => {
  const { out } = await paths();
  const L = await load('/src/world/layout.ts');
  // a giant's base flares to about 2.3 times its radius (src/world/layout.ts); the canoe reaches 2.4 m
  // fore and aft
  const giants = L.trees().filter((t) => t.sp === L.Species.Giant);
  const bad = [];
  for (const r of out) {
    const reach = r.kind === 'canoe' ? 2.4 + 0.5 : 0.5;
    for (let i = 0; i < r.n; i++) {
      const x = r.pts[i * 3], y = r.pts[i * 3 + 1], z = r.pts[i * 3 + 2];
      for (const g of giants) {
        // the flare stands a few metres; above it the trunk, as far as its collision shell goes (treegen giantShell)
        const d = Math.hypot(x - g.x, z - g.z), up = y - g.y;
        if (up < -1 || up > (24 * g.s) / 165) continue;
        if (d < (up < 6 ? g.r * 2.3 : g.r) + reach) { bad.push(`${r.id} point ${i} (${x.toFixed(0)}, ${z.toFixed(0)}) ${d.toFixed(1)} m from the giant at (${g.x.toFixed(0)}, ${g.z.toFixed(0)})`); break; }
      }
      if (bad.length && bad.at(-1).startsWith(`${r.id} `)) break;
    }
  }
  assert.deepEqual(bad, []);
});
