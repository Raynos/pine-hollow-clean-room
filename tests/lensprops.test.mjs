// Lane R4-A: the small built pieces the lens keeps off (src/game/lensprops.ts).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);
const lp = () => load('/src/game/lensprops.ts');
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];

test('a lantern is kept about a third of a metre off, a long beam half a metre', async () => {
  const { clearFor, PROP_CLEAR } = await lp();
  const lantern = clearFor(0.115, 0.19, 0.115), beam = clearFor(0.06, 0.06, 3.0), nail = clearFor(0.01, 0.01, 0.02);
  assert.ok(lantern > 0.3 && lantern < 0.45, `lantern ${lantern}`);
  assert.equal(beam, PROP_CLEAR.max);
  assert.equal(nail, PROP_CLEAR.min);
});

test('the lens inside or beside a lantern is caught; a stride off it is not', async () => {
  const { LensProps } = await lp();
  const g = new LensProps();
  g.add(-55.85, 12.11, 124.47, I, 0.06, 0.1, 0.06, 'glow');
  assert.ok(g.at(-55.85, 12.11, 124.47), 'inside');
  assert.ok(g.at(-55.6, 12.0, 124.47), 'a hand off');
  assert.equal(g.at(-55.0, 12.0, 124.47), null, 'most of a metre off');
  assert.equal(g.at(10, 0, 10), null, 'elsewhere');
});

test('a turned box is measured in its own frame', async () => {
  const { LensProps } = await lp();
  const g = new LensProps();
  const c = Math.cos(Math.PI / 4), s = Math.sin(Math.PI / 4);
  // a 4 m beam along the diagonal x = z
  g.add(0, 2, 0, [c, 0, -s, 0, 1, 0, s, 0, c], 0.05, 0.05, 2, 'beam');
  assert.ok(g.at(1.2, 2, 1.2), 'on the beam');
  assert.equal(g.at(1.2, 2, -1.2), null, 'across from it');
});
