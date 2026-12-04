// The reward card on a hand-in (src/ui/reward.ts) names everything the quest pays.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('every quest\'s reward card shows its xp, its silver and each thing it gives', async () => {
  const { rewardCard } = await load('/src/ui/reward.ts');
  const { QUESTS, ITEMS, WEAPONS } = await load('/src/game/data/index.ts');
  let n = 0;
  for (const q of Object.values(QUESTS)) {
    const rw = q.reward, card = rewardCard(rw);
    if (rw.xp > 0) assert.ok(card.includes(`+${rw.xp}</b> xp`), `${q.id}: xp`);
    if (rw.coins > 0) assert.ok(card.includes(`+${rw.coins}</b> silver`), `${q.id}: silver`);
    for (const id of [...(rw.items ?? []), ...(rw.unlock ?? [])]) {
      const name = (WEAPONS[id] ?? ITEMS[id])?.name;
      assert.ok(name, `${q.id}: ${id} is a thing`);
      assert.ok(card.includes(name.replace(/&/g, '&amp;')), `${q.id}: names ${name}`);
    }
    if (rw.xp > 0 || rw.coins > 0) n++;
  }
  assert.ok(n > 10, 'quests pay');
  // a weapon is named once, under "New weapon", and two of a thing are one chip
  const mq1 = rewardCard(QUESTS.mq1_tracks.reward), gun = WEAPONS.revolver.name;
  assert.equal(mq1.split(gun.replace(/&/g, '&amp;')).length - 1, 1, `${gun} once: ${mq1}`);
  assert.ok(mq1.includes(`New weapon: ${gun}`));
  assert.ok(mq1.includes(`${ITEMS.tonic.name} &times; 2`), mq1);
  assert.equal(rewardCard({ xp: 0, coins: 0 }), '', 'nothing paid, no card');
});
