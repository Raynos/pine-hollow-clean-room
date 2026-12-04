// Settlements are safe: no hostile camp can notice the hunter from where an NPC stands.
// docs/V2-PLAN.md, lane D steps 3 and 4. Positions are the built world's: the canopy, mine and
// Heartwood locations are moved onto their decks and floors first (tests/camps.mjs).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { zone } from './camps.mjs';

after(unload);

/** A camp's enemies wander `radius` from its centre and notice from `aggro`; keep this much more clear. */
const MARGIN = 15;

test('no hostile camp can notice the hunter from an NPC', async () => {
  const { loc } = (await zone()).locs;
  const { CAMPS, ENEMIES } = await load('/src/game/data/enemies.ts');
  const { NPCS } = await load('/src/game/data/npcs.ts');
  const npcs = Array.isArray(NPCS) ? NPCS : Object.values(NPCS);
  const bad = [];
  for (const n of npcs) {
    const at = loc(n.loc);
    assert.ok(at, `${n.id}: unknown loc ${n.loc}`);
    for (const c of CAMPS) {
      const cl = loc(c.loc);
      if (!cl || cl.realm !== at.realm) continue;
      const d = Math.hypot(cl.pos.x - at.pos.x, cl.pos.y - at.pos.y, cl.pos.z - at.pos.z);
      const aggro = Math.max(...c.enemies.map((e) => ENEMIES[e.def].aggro));
      const gap = d - c.radius - aggro;
      if (gap < MARGIN) bad.push(`${n.name} (${n.loc}): ${c.id} is ${d.toFixed(0)} m off, clear by ${gap.toFixed(0)} m`);
    }
  }
  assert.deepEqual(bad, []);
});
