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

test('tiers: three frames on a weak point, five on a kill, a slow motion on legends and bosses', async () => {
  const { HitStop, HITSTOP } = await load('/src/game/hitstop.ts');
  // a stop shorter than three frames never showed in a frame strip (docs/REVIEW-R3-INTERIM.md, M7)
  assert.ok(HITSTOP.weak >= 3 / 60 - 1e-9 && HITSTOP.weak <= 4 / 60, `weak ${HITSTOP.weak}`);
  assert.ok(HITSTOP.kill >= 5 / 60 - 1e-3 && HITSTOP.kill <= 6 / 60, `kill ${HITSTOP.kill}`);
  const h = new HitStop();
  assert.equal(h.trigger('weak'), HITSTOP.weak);
  const w = run(HitStop, 1, { 0: ['weak'] }); assert.ok(Math.abs(w.lost - HITSTOP.weak) < 1e-9);
  const k = run(HitStop, 1, { 0: ['kill'] }); assert.ok(Math.abs(k.lost - HITSTOP.kill) < 1e-9);
  const s = run(HitStop, 2, { 0: ['slow'] });
  assert.ok(Math.abs(s.lost - HITSTOP.slowDur * (1 - HITSTOP.slowScale)) < 0.02, 'slowed for its length');
  assert.ok(s.longest === 0, 'slow motion never holds the world still');
});

test('no stop while the hunter dodges; a boss falling still slows', async () => {
  const { HitStop, HITSTOP } = await load('/src/game/hitstop.ts');
  const h = new HitStop();
  assert.equal(h.trigger('kill', true), 0);
  assert.equal(h.trigger('weak', true), 0);
  assert.equal(h.step(1 / 60), 1 / 60, 'the world runs on');
  assert.equal(h.trigger('slow', true), HITSTOP.slowDur);
});

test('stops never stack: a kill on top of a weak-point stop runs as long as a kill, not both', async () => {
  const { HitStop, HITSTOP } = await load('/src/game/hitstop.ts');
  const r = run(HitStop, 1, { 0: ['weak', 'kill', 'kill'] });
  assert.ok(Math.abs(r.lost - HITSTOP.kill) < 1e-9, String(r.lost));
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
