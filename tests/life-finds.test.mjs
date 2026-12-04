// Finds on the walk (docs/V2-PLAN.md lane F, step 7): caches, three hidden paths and sights of each
// kind, laid by the placement kit as data with a kind and a seed; and the walk bot: a walker on every
// forest road at a walk meets something new (a find or a named place) at least every 40 s.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the finds: data with a kind and a seed, on free ground, the same from the same seed', async () => {
  const F = await load('/src/game/life/finds.ts');
  const { free } = await load('/src/world/placement.ts');
  const a = F.layFinds(1), b = F.layFinds(1);
  assert.deepEqual(a, b, 'deterministic');
  const kinds = new Set(a.map((f) => f.kind));
  for (const k of ['cache', 'path', 'view', 'wreck', 'carcass', 'shrine']) assert.ok(kinds.has(k), `has a ${k} (${[...kinds]})`);
  assert.equal(a.filter((f) => f.kind === 'path').length, 3, 'three hidden paths');
  assert.equal(new Set(a.map((f) => f.id)).size, a.length, 'unique ids');
  for (const f of a) {
    assert.ok(Number.isInteger(f.seed), f.id);
    assert.ok(free(f.x, f.z, { pad: 1.2 }), `${f.id} (${f.kind}) on free ground`);
    if (f.kind === 'path') {
      assert.ok(f.trail.length >= 6, `${f.id}: a trail of ${f.trail.length} points`);
      const [ex, ez] = f.trail.at(-1);
      assert.ok(Math.hypot(ex - f.x, ez - f.z) > 12, `${f.id}: leads well off the road`);
      for (const [x, z] of f.trail.slice(1)) assert.ok(free(x, z, { pad: 2.5 }), `${f.id}: trail on free ground`);
    }
  }
});

test('the walk bot: on every forest road, something new at least every 40 s at a walk', async () => {
  const F = await load('/src/game/life/finds.ts');
  const r = F.walkGaps(F.layFinds(1), 40);
  const lines = [`walked ${r.roads} roads, ${Math.round(r.metres)} m at ${F.WALK} m/s; mean gap ${r.mean.toFixed(1)} s; worst ${r.worst.secs.toFixed(1)} s on ${r.worst.road} (${r.worst.from}-${r.worst.to} m)`];
  for (const g of r.gaps) lines.push(`  gap over 40 s: ${g.road} ${g.from}-${g.to} m, ${g.secs.toFixed(1)} s`);
  console.log(lines.join('\n'));
  assert.deepEqual(r.gaps, [], 'no gaps over 40 s');
});
