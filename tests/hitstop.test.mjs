// Hit-stop in tiers that never stack or freeze (src/game/hitstop.ts).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

/** World seconds lost over `secs` of real 60 fps frames, triggering `kinds` on the given frames. */
function run(HitStop, secs, triggers = {}) {
  const h = new HitStop(); let lost = 0, longest = 0, held = 0;
  for (let f = 0; f < Math.round(secs * 60); f++) {
    for (const k of triggers[f] ?? []) h.trigger(k);
    const w = h.step(1 / 60); lost += 1 / 60 - w;
    if (w < 1e-9) { held += 1 / 60; longest = Math.max(longest, held); } else held = 0;
  }
  return { lost, longest };
}

test('tiers: 18 ms on a weak point, 40 ms on a kill, a slow motion on legends and bosses', async () => {
  const { HitStop, HITSTOP } = await load('/src/game/hitstop.ts');
  assert.equal(HITSTOP.weak, 0.018); assert.equal(HITSTOP.kill, 0.04);
  const h = new HitStop();
  assert.equal(h.trigger('weak'), 0.018);
  const w = run(HitStop, 1, { 0: ['weak'] }); assert.ok(Math.abs(w.lost - 0.018) < 1e-9);
  const k = run(HitStop, 1, { 0: ['kill'] }); assert.ok(Math.abs(k.lost - 0.04) < 1e-9);
  const s = run(HitStop, 2, { 0: ['slow'] });
  assert.ok(Math.abs(s.lost - HITSTOP.slowDur * (1 - HITSTOP.slowScale)) < 0.02, 'slowed for its length');
  assert.ok(s.longest === 0, 'slow motion never holds the world still');
});

test('stops never stack: a kill on top of a weak-point stop runs 40 ms, not 58', async () => {
  const { HitStop } = await load('/src/game/hitstop.ts');
  const r = run(HitStop, 1, { 0: ['weak', 'kill', 'kill'] });
  assert.ok(Math.abs(r.lost - 0.04) < 1e-9, String(r.lost));
});

test('an automatic weapon raking a pack never freezes the world: rest between stops, a budget per second', async () => {
  const { HitStop, HITSTOP } = await load('/src/game/hitstop.ts');
  const t = {}; for (let f = 0; f < 600; f++) t[f] = ['weak', f % 6 === 0 ? 'kill' : 'weak'];   // a hit every frame for 10 s
  const r = run(HitStop, 10, t);
  assert.ok(r.lost <= 11 * HITSTOP.budget + 0.01, `lost ${r.lost.toFixed(3)} s in 10 s`);
  assert.ok(r.longest <= HITSTOP.kill + 1 / 60, `longest hold ${r.longest.toFixed(3)} s`);
});

test('a world dt is never negative or more than the real one', async () => {
  const { HitStop } = await load('/src/game/hitstop.ts');
  const h = new HitStop();
  for (const k of ['weak', 'kill', 'slow', 'kill']) { h.trigger(k); for (let i = 0; i < 30; i++) { const w = h.step(0.016); assert.ok(w >= 0 && w <= 0.016 + 1e-12); } }
});
