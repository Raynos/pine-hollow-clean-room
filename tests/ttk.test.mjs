// Fewer shots, sharper threat (lane R4-B, docs/REVIEW-R4-INTERIM.md M7: "foes soak many shots").
// Every creature the main story sends the hunter against dies to at most four body shots (two on
// the weak point) of the newest one-shot gun the story has handed over by then, at the level it is
// met; a brute (bear, treant) to five (three). The fight stays honest by what a missed dodge costs:
// a strike the hunter was shown coming lands harder than its data (src/game/ai/tells.ts missCost).
// The numbers come from scripts/ttk.mjs, the table in the lane's report.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { storyFoes, measure } from '../scripts/ttk.mjs';

after(unload);

test('every story foe dies to 4 body shots or fewer (2 on the weak point) of the gun the story has given; brutes 5 (3)', async () => {
  const { ENEMIES } = await load('/src/game/data/index.ts');
  const rows = await storyFoes();
  assert.ok(rows.length >= 15, `${rows.length} story foes`);
  for (const r of rows) {
    const m = await measure(r, { secs: 1 });
    const brute = ENEMIES[r.enemy].behavior === 'brute';
    assert.ok(m.body <= (brute ? 5 : 4), `${r.enemy} at ${r.level}: ${m.body} body shots with the ${r.weapon}`);
    assert.ok(m.weak <= (brute ? 3 : 2), `${r.enemy} at ${r.level}: ${m.weak} weak-point shots with the ${r.weapon}`);
  }
});

test('a missed dodge costs: a strike shown coming lands harder than a quick bite, by tier', async () => {
  const { missCost, TELLS } = await load('/src/game/ai/tells.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  const A = Object.fromEntries(ENEMIES.sw_stag.attacks.map((a) => [a.id, a]));
  assert.equal(missCost(A.antlers, 'common'), 1, 'a quick swing: as written');
  assert.ok(missCost(A.rush, 'common') >= 1.5, 'a charge with its line shown');
  assert.ok(missCost(A.stomp, 'common') >= 1.5, 'a slam with its ring shown');
  assert.equal(missCost(ENEMIES.sw_wolf.attacks.find((a) => a.kind === 'lunge'), 'common'), TELLS.missCost.common, 'a lunge with its line shown');
  assert.equal(missCost(ENEMIES.ar_gunner.attacks.find((a) => a.kind === 'shot'), 'common'), 1, 'a shot: as written');
  assert.ok(TELLS.missCost.boss > 1 && TELLS.missCost.legend > 1);
});
