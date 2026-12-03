// Settlements are safe: no hostile camp can notice the hunter from where an NPC stands.
// docs/V2-PLAN.md, lane D steps 3 and 4. At 037a0a6 this fails for 14 of 16 NPCs, so it is marked
// `todo` (reported, not fatal). Whoever re-sites the camps removes the `todo`.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

/** A camp's enemies wander `radius` from its centre and notice from `aggro`; keep this much more clear. */
const MARGIN = 15;

test('no hostile camp can notice the hunter from an NPC', { todo: 'lane D re-sites the camps' }, async () => {
  const { loc } = await load('/src/world/locs.ts');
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
