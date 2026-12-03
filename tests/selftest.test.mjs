// The game's own data and progression self-test (src/game/selftest.ts), run headless.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('data tables are consistent and the main quest can be finished', async () => {
  const { selftest } = await load('/src/game/selftest.ts');
  const { loc } = await load('/src/world/locs.ts');
  const problems = selftest({ log: false, locExists: (id) => !!loc(id) }).filter((l) => l.startsWith('PROBLEM '));
  assert.deepEqual(problems, []);
});
