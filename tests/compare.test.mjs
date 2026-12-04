// Item compare in the shop and bag (src/ui/compare.ts): a thing set against what the hunter has on.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const hunter = (over = {}) => ({
  level: 5, bonuses: { damage: 0, crit: 0, reload: 0, hp: 0, speed: 0, xp: 0, armor: 0 },
  loadout: ['rifle', null, null, null], active: 0, charms: [null, null, null], inventory: [], ...over,
});

test('a gun is set against the one in hand, better and worse marked, and not against itself', async () => {
  const { compareItem } = await load('/src/ui/compare.ts');
  const { ITEMS, WEAPONS } = await load('/src/game/data/index.ts');
  const guns = Object.values(ITEMS).filter((d) => d.weapon && d.weapon !== 'rifle' && WEAPONS[d.weapon]);
  assert.ok(guns.length > 2, 'guns for sale');
  for (const d of guns) {
    const c = compareItem(d, hunter());
    assert.ok(c, d.id);
    assert.equal(c.against, `your ${WEAPONS.rifle.name}`);
    assert.deepEqual(c.rows.map((r) => r.label), ['Damage', 'Fire rate', 'Magazine', 'Reload', 'Range']);
    const a = WEAPONS.rifle, b = WEAPONS[d.weapon];
    const rpm = c.rows[1];
    assert.equal(rpm.up, a.rpm === b.rpm ? null : b.rpm > a.rpm, `${d.id} rpm`);
    const rl = c.rows[3];
    if (rl.up !== null) assert.equal(rl.up, b.reload < a.reload, `${d.id}: a shorter reload is better`);
  }
  const own = Object.values(ITEMS).find((d) => d.weapon === 'rifle');
  if (own) assert.equal(compareItem(own, hunter()), null, 'not against itself');
  assert.equal(compareItem(guns[0], hunter({ loadout: [null, null, null, null], active: null })), null, 'nothing in the slots: nothing to compare');
});

test('a charm fills an empty slot, or swaps out the worn charm nearest in kind; a tonic is set against the best carried', async () => {
  const { compareItem } = await load('/src/ui/compare.ts');
  const { ITEMS } = await load('/src/game/data/index.ts');
  const charms = Object.values(ITEMS).filter((d) => d.kind === 'charm' && d.bonus);
  const a = charms[0], b = charms.find((d) => d.id !== a.id);
  const one = compareItem(a, hunter());
  assert.match(one.against, /empty slot/);
  assert.ok(one.rows.length > 0 && one.rows.every((r) => r.up === true), 'all gain into an empty slot');
  const full = compareItem(b, hunter({ charms: [a.id, a.id, a.id] }));
  assert.match(full.against, /swapped out/);
  assert.equal(compareItem(a, hunter({ charms: [a.id, null, null] })), null, 'worn already');
  const tonics = Object.values(ITEMS).filter((d) => d.kind === 'consumable' && d.heal).sort((x, y) => x.heal - y.heal);
  if (tonics.length > 1) {
    const lo = tonics[0], hi = tonics.at(-1);
    const c = compareItem(hi, hunter({ inventory: [{ item: lo.id, count: 2 }] }));
    assert.equal(c.against, `your ${lo.name}`); assert.equal(c.rows[0].up, true);
    assert.equal(compareItem(hi, hunter()), null, 'no tonic carried');
  }
});
