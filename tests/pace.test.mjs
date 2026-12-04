// The pace and the economy (lane V), on the model in ./pacemodel.mjs: the nine main quests carry a
// hunter from level 1 to 15 at each quest's own level, side content is worth about two levels,
// and in every level band the silver earned buys about one meaningful thing, never nothing and
// never everything.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { model } from './pacemodel.mjs';

after(unload);

test('the xp curve climbs every level and stops at 15', async () => {
  const C = await load('/src/game/combat.ts');
  for (let L = 1; L < 14; L++) assert.ok(C.xpToNext(L + 1) > C.xpToNext(L), 'level ' + L);
  assert.equal(C.xpToNext(15), 0);
  assert.ok(C.xpToNext(1) >= 150, 'level 2 is not a gift');
});

test('the main story alone keeps the hunter at each quest\'s level and ends at 15', async () => {
  const { walk } = await model();
  const rows = walk({ K: 2 });
  for (const r of rows) assert.equal(r.start, r.design, `${r.id} taken up at ${r.start}, made for ${r.design}`);
  assert.equal(rows.at(-1).end, 15);
  // a little more or less fighting on the way moves it a level at most
  for (const K of [1.5, 3]) for (const r of walk({ K })) assert.ok(Math.abs(r.start - r.design) <= 1, `K ${K}: ${r.id} at ${r.start}, made for ${r.design}`);
  // the first quest does not hand out level 3, and level 5 waits for the barrow
  assert.equal(rows[0].end, 2);
  assert.ok(rows[2].start < 5);
});

test('all the side content together is worth about two levels', async () => {
  const { walk } = await model();
  const main = walk({ K: 2 }), all = walk({ K: 2, side: true });
  // ahead by one to three levels through the middle of the story, never more
  for (let i = 1; i < 8; i++) {
    const gap = all[i].start - main[i].start;
    assert.ok(gap >= 1 && gap <= 3, `${main[i].id}: ${gap} levels ahead`);
  }
  const mid = all.slice(3, 8).reduce((a, r, i) => a + r.start - main[i + 3].start, 0) / 5;
  assert.ok(mid >= 1.5 && mid <= 2.6, 'about two levels: ' + mid);
});

test('in every level band the silver buys about one meaningful thing', async () => {
  const { walk, D } = await model();
  const S = await load('/src/game/hobby/shop.ts');
  const H = await load('/src/game/hobby/data.ts');
  const SHOP_REALM = { quartermaster: 'forest', sawyer: 'forest', smith: 'mines', brewer: 'mines', orefactor: 'mines', archivist: 'canopy', herbalist: 'canopy' };
  const BANDS = [{ lo: 1, hi: 3, realms: ['forest'] }, { lo: 4, hi: 6, realms: ['forest'] }, { lo: 7, hi: 9, realms: ['mines'] }, { lo: 10, hi: 12, realms: ['canopy'] }, { lo: 13, hi: 15, realms: ['mines', 'canopy'] }];
  // a weapon the story hands over is no purchase
  const given = new Set(Object.values(D.QUESTS).filter((q) => q.kind === 'main').flatMap((q) => q.reward.items ?? []).filter((id) => D.ITEMS[id]?.kind === 'weapon'));
  const rows = walk({ K: 2 });
  let prev = 0;
  for (const b of BANDS) {
    const inBand = rows.filter((r) => r.start >= b.lo && r.start <= b.hi);
    const income = inBand.at(-1).coins - prev; prev = inBand.at(-1).coins;
    const prices = [];
    for (const [npc, s] of Object.entries(S.SHOPS)) {
      if (!b.realms.includes(SHOP_REALM[npc])) continue;
      for (const e of s.stock) { const d = D.ITEMS[e.id]; if (d && (d.kind === 'charm' || d.kind === 'weapon') && !given.has(e.id) && e.from >= b.lo && e.from <= b.hi) prices.push(S.priceOf(e.id)); }
      for (const e of s.rares) { const d = D.ITEMS[e.id]; if (d && d.kind === 'charm' && e.from <= b.hi) prices.push(Math.ceil(S.priceOf(e.id) * S.RARE_MARKUP)); }
    }
    for (const u of H.UPGRADES) if ((u.tier === 1 && b.lo === 1) || (u.tier === 2 && b.lo === 7) || (u.tier === 3 && b.lo === 10)) prices.push(u.coins);
    prices.sort((x, y) => x - y);
    const cheapest = prices[0], dearest = prices.at(-1);
    assert.ok(income >= cheapest, `L${b.lo}-${b.hi}: ${income} silver buys nothing (cheapest ${cheapest})`);
    assert.ok(income <= dearest * 3, `L${b.lo}-${b.hi}: ${income} silver against at most ${dearest}: silver stops mattering`);
  }
});
