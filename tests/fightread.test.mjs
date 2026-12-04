// Reading the fight and the bosses (lane D stage 2, steps 5 and 7): fixed wind-ups and shapes for
// big attacks, con colours, pack flanks, legend tricks, and a Garrick Vane fight of 3 to 5 minutes.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('big attacks wind up for a fixed time: 0.8 s on commons, 1.4-2.2 s on legends and bosses', async () => {
  const { tellWindup, tellShape, isBig, TELLS } = await load('/src/game/ai/tells.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  let n = 0;
  for (const d of Object.values(ENEMIES)) for (const a of d.attacks) {
    const tier = d.behavior === 'boss' ? 'boss' : 'common';
    const w = tellWindup(a, tier);
    if (!isBig(a, tier)) { assert.equal(w, null); continue; }
    n++;
    if (tier === 'common') assert.equal(w, TELLS.common, `${d.id}.${a.id}`);
    else assert.ok(w >= TELLS.bigMin && w <= TELLS.bigMax, `${d.id}.${a.id} ${w}`);
    assert.ok(['circle', 'cone', 'line'].includes(tellShape(a)));
  }
  assert.ok(n > 10, `${n} big attacks`);
  // a legend's or boss's wide swing is a cone; a common's bite is not big
  assert.equal(isBig({ kind: 'melee', range: [0, 2.5], damage: 20 }, 'boss'), true);
  assert.equal(tellShape({ kind: 'melee', range: [0, 2.5] }), 'cone');
  assert.equal(isBig({ kind: 'melee', range: [0, 2.5], damage: 20 }, 'common'), false);
});

test('a cone covers what is in front within reach, not what is behind or beside it', async () => {
  const { inCone } = await load('/src/game/ai/tells.ts');
  assert.equal(inCone(0, 2, 0, 1, 3), true);
  assert.equal(inCone(1, 2, 0, 1, 3), true);      // 27 deg off
  assert.equal(inCone(2, 1, 0, 1, 3), false);     // 63 deg off
  assert.equal(inCone(0, -2, 0, 1, 3), false);
  assert.equal(inCone(0, 4, 0, 1, 3), false);
});

test('a pack closes in from three sides', async () => {
  const { flankAngle, TELLS } = await load('/src/game/ai/tells.ts');
  const a = new Set([0, 1, 2].map((id) => Math.round(flankAngle(id) * 180 / Math.PI)));
  assert.deepEqual([...a].sort((x, y) => x - y), [-TELLS.flank, 0, TELLS.flank]);
});

test('con colours by the level gap', async () => {
  const { conOf } = await load('/src/game/con.ts');
  const at = (d) => conOf(10 + d, 10);
  assert.deepEqual([-6, -5, -4, -2, -1, 0, 1, 2, 3, 9].map(at), ['grey', 'grey', 'green', 'green', 'white', 'white', 'yellow', 'orange', 'red', 'red']);
});

test('every legend has one trick, set off once as its health crosses the mark', async () => {
  const { LEGEND_TRICKS, trickDue } = await load('/src/game/ai/bosses.ts');
  const { ELITES, ENEMIES } = await load('/src/game/data/index.ts');
  for (const id of Object.keys(ELITES)) {
    const t = LEGEND_TRICKS[id]; assert.ok(t, id);
    if (t.enemy) assert.ok(ENEMIES[t.enemy], `${id} calls ${t.enemy}`);
    assert.equal(trickDue(id, t.at + 0.05, t.at - 0.01), t);
    assert.equal(trickDue(id, t.at - 0.01, t.at - 0.1), null, 'only once');
  }
});

test('Garrick Vane takes 3 to 5 minutes with the lever rifle at level 6 (the model in BOSSFIGHT)', async () => {
  const { fightSeconds, BOSSFIGHT } = await load('/src/game/ai/bosses.ts');
  const { weaponDamage, enemyHp } = await load('/src/game/combat.ts');
  const { BOSSES, ENEMIES, WEAPONS } = await load('/src/game/data/index.ts');
  const b = BOSSES.bs_chief, def = ENEMIES[b.base];
  const hp = enemyHp(def, b.level, { boss: b });
  const lever = WEAPONS.lever;
  const s = fightSeconds(hp, lever, weaponDamage(lever, b.level, 15, false), def.weakPoint.mult);
  assert.ok(s >= BOSSFIGHT.minSec && s <= BOSSFIGHT.maxSec, `${(s / 60).toFixed(1)} min`);
});
