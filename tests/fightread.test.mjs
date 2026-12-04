// Reading the fight and the bosses (lane D stage 2, steps 5 and 7): fixed wind-ups and shapes for
// big attacks, con colours, pack flanks, legend tricks, and every boss fight its length (BOSSFIGHT).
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

test('Garrick Vane takes under four minutes with the lever rifle, the gun before the pistol (the model in BOSSFIGHT)', async () => {
  const { fightSeconds, BOSSFIGHT } = await load('/src/game/ai/bosses.ts');
  const { weaponDamage, enemyHp } = await load('/src/game/combat.ts');
  const { BOSSES, ENEMIES, WEAPONS } = await load('/src/game/data/index.ts');
  const b = BOSSES.bs_chief, def = ENEMIES[b.base];
  const hp = enemyHp(def, b.level, { boss: b });
  const lever = WEAPONS.lever;
  const s = fightSeconds(hp, lever, weaponDamage(lever, b.level, 15, false), def.weakPoint.mult) * BOSSFIGHT.pace.bs_chief;
  assert.ok(s >= BOSSFIGHT.story[0] && s <= 240, `${(s / 60).toFixed(1)} min`);
});

/**
 * The weapon a hunter fights a boss with: the best (by the model) of the starting rifle and every
 * weapon the main story has handed over before the quest with that boss in it. A world boss comes
 * after the whole story. The hunter is at the boss's level.
 */
async function expected(bossId) {
  const { fightSeconds } = await load('/src/game/ai/bosses.ts');
  const { weaponDamage, enemyHp } = await load('/src/game/combat.ts');
  const { BOSSES, ENEMIES, WEAPONS, QUESTS, MAIN_QUEST_ORDER, WORLD_BOSSES } = await load('/src/game/data/index.ts');
  const { STARTER_WEAPON } = await load('/src/game/game.ts');
  const b = BOSSES[bossId], def = ENEMIES[b.base], hp = enemyHp(def, b.level, { boss: b });
  const owned = [STARTER_WEAPON];
  for (const id of MAIN_QUEST_ORDER) {
    const q = QUESTS[id];
    if (!WORLD_BOSSES.includes(bossId) && q.steps.some((s) => s.objectives.some((o) => o.kind === 'boss' && o.boss === bossId))) break;
    for (const w of q.reward.unlock ?? []) owned.push(w);
  }
  // the model's seconds times the boss's measured pace in its own arena (BOSSFIGHT.pace)
  const { BOSSFIGHT } = await load('/src/game/ai/bosses.ts');
  const pace = BOSSFIGHT.pace[bossId];
  const secs = (w) => fightSeconds(hp, WEAPONS[w], weaponDamage(WEAPONS[w], b.level, 15, false), def.weakPoint.mult) * pace;
  const best = owned.filter((w) => WEAPONS[w].level <= b.level).sort((x, y) => secs(x) - secs(y))[0];
  return { best, s: secs(best), owned, secs, band: WORLD_BOSSES.includes(bossId) ? BOSSFIGHT.world : BOSSFIGHT.story, pace };
}

for (const [id, name, weapon, span] of [
  ['bs_chief', 'Garrick Vane', 'pistol', '2 to 3.5'], ['bs_engine', 'The Taproot Engine', 'starstring', '2 to 3.5'], ['bs_king', 'The Hollow King', 'starstring', '2 to 3.5'],
  ['bs_ashmantle', 'Ashmantle', 'starstring', '3.5 to 5'], ['bs_tarnmother', 'The Tarnmother', 'starstring', '3.5 to 5'], ['bs_stormcrest', 'Stormcrest', 'starstring', '3.5 to 5'],
]) {
  test(`${name} takes ${span} minutes with the best weapon the story has given by then (${weapon})`, async () => {
    const r = await expected(id);
    assert.ok(r.pace > 0.5 && r.pace < 2, `a measured pace for ${id}`);
    assert.equal(r.best, weapon, `the hunter holds ${r.owned.join(', ')}`);
    assert.ok(r.s >= r.band[0] && r.s <= r.band[1], `${(r.s / 60).toFixed(1)} min with ${r.best}`);
    // and no weapon the hunter holds makes it a rout
    for (const w of r.owned) assert.ok(r.secs(w) >= r.band[0] * 0.9, `${w}: ${(r.secs(w) / 60).toFixed(1)} min`);
  });
}

test('the Taproot Engine with the carbine, as the review fought it, is still under four minutes', async () => {
  const r = await expected('bs_engine');
  assert.ok(r.owned.includes('ar15'));
  assert.ok(r.secs('ar15') <= 240, `${(r.secs('ar15') / 60).toFixed(1)} min`);
});

test('an edge arrow for a shot in flight: one that reaches the hunter within edgeLead, not one going wide, away or still far off', async () => {
  const { shotIncoming, TELLS } = await load('/src/game/ai/tells.ts');
  // a 30 m/s bullet 12 m behind the hunter, coming straight on: 0.4 s out
  assert.ok(Math.abs(shotIncoming(0, 12, 0, -30, 0, 0, 0.8) - 0.4) < 1e-9);
  // the same bullet 25 m out is past the lead (0.83 s)
  assert.equal(shotIncoming(0, 25, 0, -30, 0, 0, 0.8), null);
  assert.ok(25 / 30 > TELLS.edgeLead);
  // passing 3 m wide, or flying away, is no threat
  assert.equal(shotIncoming(3, 12, 0, -30, 0, 0, 0.8), null);
  assert.equal(shotIncoming(0, 12, 0, 30, 0, 0, 0.8), null);
  // a lobbed orb with a 2.5 m splash coming down 2 m to the side still is
  assert.ok(shotIncoming(2, 6, 0, -14, 0, 0, 0.3 + 2.5 + 0.6) !== null);
});
