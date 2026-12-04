// The starting kit (docs/V2-PLAN.md pillar 2, "The starter rifle"): a new hunter starts with the
// Lodge Rifle and tonics, the bow is won at level 3 (mq2_tanner), and the rifle kills the starter
// beasts in a few honest shots. The numbers come from the data through the one damage formula the
// game uses (combat.ts hitDamage), so a retune that breaks the promise fails here.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

/** Shots to kill: an enemy of `def` at `level` (not rare), the rifle in a hunter of `pl`, at 20 m. */
async function shots(defId, level, pl, part) {
  const { hitDamage, enemyHp } = await load('/src/game/combat.ts');
  const { WEAPONS } = await load('/src/game/data/weapons.ts');
  const { ENEMIES } = await load('/src/game/data/enemies.ts');
  const def = ENEMIES[defId], hp = enemyHp(def, level);
  return Math.ceil(hp / hitDamage(WEAPONS.rifle, pl, 20, part, def));
}

test('a new hunter holds the Lodge Rifle and tonics, not the bow', async () => {
  const { Game, STARTER_WEAPON } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  assert.equal(STARTER_WEAPON, 'rifle');
  const g = new Game({ bus: new EventBus(), persist: false, rng: () => 0.5 });
  g.newGame(false);
  assert.deepEqual([...g.player.owned], ['rifle']);
  assert.equal(g.player.loadout[0], 'rifle');
  assert.ok(g.player.hasItem('tonic'), 'tonics in the bag');
  assert.equal(g.player.owned.has('bow'), false);
  g.dispose();
});

test('the bow is the reward of mq2_tanner, the hand-in that brings the hunter to level 3', async () => {
  const { QUESTS } = await load('/src/game/data/quests.ts');
  const { xpTotal } = await load('/src/game/combat.ts');
  const r = QUESTS.mq2_tanner.reward;
  assert.ok(r.unlock.includes('bow'));
  // mq1 (160) and mq2 (520) alone carry a hunter past level 3's 363 xp
  assert.ok(QUESTS.mq1_tracks.reward.xp + r.xp >= xpTotal(3));
  for (const id of Object.keys(QUESTS)) if (id !== 'mq2_tanner') assert.ok(!(QUESTS[id].reward.unlock ?? []).includes('bow'), id + ' gives no bow');
});

test('an old save keeps what it owns (the bow stays, nothing is taken)', async () => {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const a = new Game({ bus: new EventBus(), persist: false });
  a.newGame(false); a.player.owned.clear(); a.player.loadout.fill(null);
  a.player.unlockWeapon('bow');
  const snap = JSON.parse(JSON.stringify(a.snapshot()));
  const b = new Game({ bus: new EventBus(), persist: false });
  b.restore(snap);
  assert.deepEqual([...b.player.owned], ['bow']);
  a.dispose(); b.dispose();
});

test('the first wolf (c_sw_start) dies to two body shots or one headshot at level 1', async () => {
  const { CAMPS } = await load('/src/game/data/enemies.ts');
  const c = CAMPS.find((x) => x.id === 'c_sw_start');
  assert.deepEqual(c.enemies.map((e) => e.def), ['sw_wolf']);
  assert.equal(c.rareChance, 0, 'never a rare (2.2x hp)');
  for (let lvl = c.level[0]; lvl <= c.level[1]; lvl++) {
    assert.equal(await shots('sw_wolf', lvl, 1, 'body'), 2, 'two body shots');
    assert.equal(await shots('sw_wolf', lvl, 1, 'weak'), 1, 'one headshot');
  }
});

// Every level 1-3 beast of Stillwater, for a hunter of level 1 to 3 (not counting rares):
//   wolf: at most 2 body shots or 1 headshot; boar: 3 or 2; stag: 4 or 2.
const BOUNDS = { sw_wolf: [2, 1], sw_boar: [3, 2], sw_stag: [4, 2] };

test('the rifle holds for every level 1-3 Stillwater beast, hunter level 1-3', async () => {
  const { ENEMIES } = await load('/src/game/data/enemies.ts');
  const beasts = Object.values(ENEMIES).filter((d) => d.zone === 'stillwater' && d.behavior !== 'boss' && d.levels[0] <= 3);
  assert.deepEqual(beasts.map((d) => d.id).sort(), Object.keys(BOUNDS).sort(), 'a new Stillwater beast needs a bound here');
  for (const d of beasts) {
    const [body, head] = BOUNDS[d.id];
    for (let lvl = d.levels[0]; lvl <= Math.min(3, d.levels[1]); lvl++) for (let pl = 1; pl <= 3; pl++) {
      assert.ok(await shots(d.id, lvl, pl, 'body') <= body, `${d.id} L${lvl} vs hunter L${pl}: body`);
      assert.ok(await shots(d.id, lvl, pl, 'weak') <= head, `${d.id} L${lvl} vs hunter L${pl}: head`);
    }
  }
});

test('a level-one rifle wolf takes 4-9 seconds at beginner accuracy and cadence', async () => {
  const { WEAPONS } = await load('/src/game/data/weapons.ts');
  const rifle = WEAPONS.rifle, hits = await shots('sw_wolf', 1, 1, 'body');
  const attempts = hits / 0.60;
  const seconds = attempts * 60 / rifle.rpm / 0.5;
  assert.ok(seconds >= 4 && seconds <= 9, seconds + ' s');
  assert.ok(Math.ceil(attempts) <= rifle.mag, 'one clip covers the expected misses');
  assert.ok(rifle.reload <= 2.5, 'reload fits in the rest window');
});
