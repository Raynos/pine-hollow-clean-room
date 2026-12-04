// Lane W: the route's waypoint keeps a hunter who walks straight at it on the bridge. The blind review
// (docs/REVIEW-R3-INTERIM.md, W10) followed the route marker with the stick and went off the side of
// the south bridge's abutment into the river under the deck: the marker sat 28 m ahead on the far
// bank, and the straight way to it from the approach clipped the bank beside the deck.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('walking straight at the route marker over every bridge never leaves the deck for the river', async () => {
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const L = await load('/src/world/layout.ts');
  const { NAV, navUpdate } = await load('/src/ui/atlas.ts');
  // the bridges as src/world/sites.ts and sites2.ts build them: straight decks 3.2 m wide
  const decks = ['south', 'east'].flatMap((id) => L.crossings(id));
  assert.ok(decks.length >= 2, 'both bridged tracks have a crossing');
  const onDeck = (x, z) => decks.some((d) => {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], t = Math.max(0, Math.min(1, ((x - d.a[0]) * dx + (z - d.a[1]) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - d.a[0] - dx * t, z - d.a[1] - dz * t) < 1.6;
  });
  const wet = [];
  let now = 0;
  for (const d of decks) {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l;
    for (const [from, to, sgn] of [[d.a, d.b, 1], [d.b, d.a, -1]]) for (const far of [12, 25, 40]) for (const side of [-4, -2, 0, 2, 4]) {
      // start on the approach (far metres out along the track's line, side metres off it), go 60 m past
      let x = from[0] - ux * sgn * far - uz * side, z = from[1] - uz * sgn * far + ux * side;
      if (L.riverDistance(x, z) < 1) continue;
      const goal = { x: to[0] + ux * sgn * 60, y: 0, z: to[1] + uz * sgn * 60 };
      for (let step = 0; step < 160; step++) {
        now += 1000;
        navUpdate({ x, y: L.groundHeight(x, z), z }, goal, now);
        const n = NAV.next; if (!n) break;
        const mx = n.x - x, mz = n.z - z, m = Math.hypot(mx, mz); if (m < 1) break;
        x += mx / m * 0.75; z += mz / m * 0.75;
        if (L.riverDistance(x, z) < 0 && !onDeck(x, z)) { wet.push(`${d.a.map((v) => v.toFixed(0))} far ${far} side ${side}: in the river at ${x.toFixed(1)}, ${z.toFixed(1)}`); break; }
        if (Math.hypot(goal.x - x, goal.z - z) < 3) break;
      }
    }
  }
  assert.deepEqual(wet, []);
});
