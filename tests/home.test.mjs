// The lodge as a home (lane Y, src/game/home): the stash chest, the bed and Rested, the trophies,
// the daily board and its streak, the deeds, and what all of it does to the pace of the story.
// Pure: no world, no browser.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { model } from './pacemodel.mjs';

after(unload);

async function setup() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const H = await load('/src/game/home/data.ts');
  const { parseSave } = await load('/src/game/save.ts');
  const bus = new EventBus();
  const toasts = [];
  bus.on('toast', (t) => toasts.push(t.text));
  const game = new Game({ bus, persist: false, rng: () => 0.99 });
  game.newGame(false);
  return { game, bus, home: game.home, p: game.player, H, toasts, parseSave };
}
const kill = (bus, def, o = {}) => bus.emit('enemyKilled', { enemyId: 1, def, level: o.level ?? 2, rare: !!o.rare, elite: o.elite, boss: o.boss, pos: { x: 0, y: 0, z: 0 }, zone: 'stillwater', by: o.by });
const round = (game, parseSave) => { const snap = JSON.parse(JSON.stringify(game.snapshot())); game.restore(parseSave(snap)); return snap; };

test('the stash: stores apart from the bag, stacks, has a fixed number of slots, keeps quest things out', async () => {
  const { game, home, p, H } = await setup();
  p.give('m_sage', 150);
  assert.equal(home.deposit('m_sage', 120), 120);
  assert.equal(p.count('m_sage'), 30);
  assert.equal(home.stashed('m_sage'), 120);
  assert.equal(home.stash.length, 2, '99 + 21: two stacks');
  assert.equal(home.withdraw('m_sage', 50), 50);
  assert.equal(home.stashed('m_sage'), 70); assert.equal(p.count('m_sage'), 80);
  // charms stack one to a slot: the chest fills
  const charm = 'ch_wolf_fang';
  for (let i = 0; i < H.STASH_SLOTS + 2; i++) p.addItem(charm, 1);
  const before = p.count(charm);
  const put = home.deposit(charm, before);
  assert.equal(home.stash.length, H.STASH_SLOTS, 'full');
  assert.equal(put, H.STASH_SLOTS - 1, 'one slot was the sage');
  assert.equal(home.room(charm), 0);
  assert.equal(home.deposit(charm, 1), 0, 'no room');
  // quest items and weapons stay in the bag
  assert.equal(home.storable('w_revolver'), false);
  const key = Object.values((await load('/src/game/data/index.ts')).ITEMS).find((d) => d.kind === 'key');
  if (key) { p.addItem(key.id, 1); assert.equal(home.deposit(key.id, 1), 0); }
  // nothing more than is carried, nothing more than is stashed
  assert.equal(home.withdraw('tonic_moonwell', 1), 0);
  void game;
});

test('the stash and every other home state survive a save, and an old save loads with an empty chest', async () => {
  const { game, home, p, bus, parseSave } = await setup();
  p.give('m_resin', 7); home.deposit('m_resin', 5);
  kill(bus, 'sw_wolf', { elite: 'el_whitemuzzle' });
  home.see('rare:sw_boar');
  home.travel(1234, false); home.travel(321, true);
  bus.emit('rideEnd', { ride: 'whisper_lift_down' });
  game.playTime = 30; game.update(0.016, { x: 0, y: 0, z: 0 }, () => undefined);
  home.sleep();
  const snap = round(game, parseSave);
  assert.deepEqual(home.toJSON(), snap.home, 'the same after a load');
  assert.equal(home.stashed('m_resin'), 5);
  assert.ok(home.trophies.has('el_whitemuzzle'));
  assert.ok(home.seen.has('rare:sw_boar'));
  assert.ok(home.ridden.has('whisper_lift'), 'the way back counts as the ride');
  assert.equal(Math.round(home.walked), 1234); assert.equal(Math.round(home.rode), 321);
  assert.equal(home.kills, 1);
  assert.ok(home.rested);
  // an old save: no `home` at all
  const old = { ...snap }; delete old.home;
  game.restore(parseSave(old));
  assert.equal(home.stash.length, 0); assert.equal(home.trophies.size, 0); assert.equal(home.board.day, -1); assert.equal(home.deeds.size, 0);
  // junk is dropped
  game.restore(parseSave({ ...snap, home: { stash: [['nope', 3], ['m_sage', -2], ['m_sage', 4], ['w_bow', 1]], trophies: ['x', 'bs_king'], deeds: ['nope', 'level_5'], rest: { left: 99, at: 'x' }, board: { list: [{ kind: 'kill', target: 'nobody', need: 3 }, { kind: 'horn', target: '', need: 1, coins: 5, xp: 2 }], day: 4, have: [9, 9] } } }));
  assert.deepEqual(home.stash, [{ item: 'm_sage', count: 4 }]);
  assert.deepEqual([...home.trophies], ['bs_king']);
  assert.deepEqual([...home.deeds], ['level_5']);
  assert.equal(home.rest.left, 6);
  assert.equal(home.board.list.length, 1); assert.equal(home.board.have[0], 1);
});

test('the bed: mends, binds to the lodge, and gives Rested once a day; Rested pays a capped number of kills', async () => {
  const { game, home, p, bus, H } = await setup();
  const C = await load('/src/game/combat.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  p.safeLoc = 'sawmill'; p.hp = 10;
  game.playTime = 100;
  const r = home.sleep();
  assert.ok(r.rested);
  assert.equal(p.safeLoc, 'lodge');
  assert.equal(p.hp, p.maxHp);
  assert.equal(home.rest.left, H.REST_KILLS);
  // a second night the same day: mended, not rested again
  home.rest.left = 2;
  const again = home.sleep();
  assert.equal(again.rested, false); assert.ok(again.wait > 0 && again.wait <= H.REST_COOLDOWN);
  assert.equal(home.rest.left, 2);
  game.playTime = 100 + H.REST_COOLDOWN;
  assert.ok(home.sleep().rested, 'the next day');
  // each Rested kill pays REST_MULT more, for REST_KILLS kills, and not a kill more
  p.level = 3; p.xp = 0;
  const base = C.enemyXp(ENEMIES.sw_wolf, 3, 3, {});
  let paid = 0;
  for (let i = 0; i < H.REST_KILLS + 4; i++) { const xp0 = p.xp, l0 = p.level; kill(bus, 'sw_wolf', { level: 3 }); if (p.level === l0) paid += p.xp - xp0; }
  const plain = base * (H.REST_KILLS + 4), extra = Math.round(H.REST_MULT * base) * H.REST_KILLS;
  assert.ok(Math.abs(paid - (plain + extra)) <= H.REST_KILLS + 4, `paid ${paid}, expected ${plain + extra}`);
  assert.equal(home.rest.left, 0);
  assert.equal(home.rested, false);
  // a lodge hunter's kill counts for nothing
  home.sleep(); const left = home.rest.left;
  game.playTime += H.REST_COOLDOWN; home.sleep();
  kill(bus, 'sw_wolf', { by: 'hesk' });
  assert.equal(home.rest.left, H.REST_KILLS, 'not spent by another\'s kill');
  void left;
});

test('Rested and the lodge\'s other xp stay inside the side-content budget, and Rested adds about a level at most', async () => {
  const { walk, C, D } = await model();
  const H = await load('/src/game/home/data.ts');
  const { DEEDS } = await load('/src/game/home/deeds.ts');
  // the xp of one plain kill on a quest: its kill objectives' beasts at the quest's level (legends and bosses aside)
  const perKill = (q, pl) => {
    let xp = 0, n = 0;
    for (const s of q.steps) for (const o of s.objectives) if (o.kind === 'kill') for (const id of [o.enemy].flat()) {
      const def = D.ENEMIES[id]; if (!def) continue;
      xp += C.enemyXp(def, Math.max(def.levels[0], Math.min(def.levels[1], q.level)), pl, {}); n++;
    }
    return n ? xp / n : 0;
  };
  // one night in the bed per main quest (the bed gives Rested once a day, a quest takes about a day),
  // the day's three contracts once per quest, and the deeds spread over the nine quests
  const rested = (q, level) => ({ xp: H.REST_MULT * H.REST_KILLS * perKill(q, level) });
  const board = (q, level) => ({ xp: 3 * H.CONTRACT_XP * C.levelScale(level), coins: 3 * H.CONTRACT_COINS * C.levelScale(level) });
  const deeds = (q, level) => ({ xp: (DEEDS.length / 9) * H.DEED_XP * C.levelScale(level), coins: (DEEDS.length / 9) * H.DEED_COINS * C.levelScale(level) });
  const all = (q, l, k) => { const a = rested(q, l, k), b = board(q, l), d = deeds(q, l); return { xp: a.xp + b.xp + d.xp, coins: b.coins + d.coins }; };
  const main = walk({ K: 2 }), withRest = walk({ K: 2, extra: rested });
  let most = 0; for (let i = 0; i < main.length; i++) most = Math.max(most, withRest[i].start - main[i].start);
  assert.ok(most <= 1, 'Rested moves a quest\'s start by a level at most: ' + most);
  const restXp = withRest.at(-1).sideXp;
  assert.ok(restXp < 0.1 * C.xpTotal(15), `Rested is under a tenth of the story's xp: ${restXp} of ${C.xpTotal(15)}`);
  // with every side thing and every lodge thing, the hunter is still one to three levels ahead
  const side = walk({ K: 2, side: true, extra: all });
  for (let i = 1; i < 8; i++) { const gap = side[i].start - main[i].start; assert.ok(gap >= 1 && gap <= 3, `${main[i].id}: ${gap} levels ahead`); }
  const mid = side.slice(3, 8).reduce((a, r, i) => a + r.start - main[i + 3].start, 0) / 5;
  assert.ok(mid <= 2.6, 'about two levels: ' + mid);
  // the main story with the lodge's things alone keeps each quest within a level of its design
  for (const r of walk({ K: 2, extra: all })) assert.ok(r.start - r.design <= 1, `${r.id} at ${r.start}, made for ${r.design}`);
});

test('trophies: the first kill of each boss, legend and rare unlocks one, once; a plain beast unlocks none', async () => {
  const { home, bus, H, toasts } = await setup();
  const { ELITES, BOSSES } = await load('/src/game/data/index.ts');
  assert.equal(H.TROPHIES.length, Object.keys(ELITES).length + Object.keys(BOSSES).length + H.TROPHIES.filter((t) => t.kind === 'rare').length);
  assert.ok(H.TROPHIES.filter((t) => t.kind === 'rare').length >= 10);
  assert.equal(new Set(H.TROPHIES.map((t) => t.id)).size, H.TROPHIES.length);
  kill(bus, 'sw_wolf');
  assert.equal(home.trophies.size, 0);
  kill(bus, 'sw_wolf', { rare: true });
  kill(bus, 'b_king', { boss: 'bs_king' });
  kill(bus, 'sw_wolf', { elite: 'el_whitemuzzle', rare: true });
  kill(bus, 'sw_wolf', { elite: 'el_whitemuzzle' });
  kill(bus, 'sw_boar', { rare: true, by: 'hesk' });
  assert.deepEqual([...home.trophies].sort(), ['bs_king', 'el_whitemuzzle', 'rare:sw_wolf']);
  assert.equal(toasts.filter((t) => t.startsWith('Trophy won')).length, 3, 'one toast each');
  // the wall has a place for every trophy
  const W = await load('/src/world/homeplan.ts');
  const spots = W.trophySpots();
  assert.equal(spots.length, H.TROPHIES.length);
  assert.equal(new Set(spots.map((s) => `${s.u},${s.up}`)).size, spots.length, 'no two on one spot');
  for (const s of spots) assert.ok(s.u > -3.3 && !(s.u > 0.8 && s.u < 2.2), 'clear of the stair and the doorway: ' + s.u);
});

test('the daily board: three contracts of different kinds, the same for the same day, new the next day', async () => {
  const { game, home, p, bus, H } = await setup();
  for (const L of [1, 4, 8, 11, 14]) for (let d = 0; d < 40; d++) {
    const a = H.contractsFor(d, L), b = H.contractsFor(d, L);
    assert.deepEqual(a, b, 'deterministic');
    assert.equal(a.length, 3, `day ${d} level ${L}`);
    assert.equal(new Set(a.map((c) => c.kind)).size, 3, 'three kinds');
    for (const c of a) assert.ok(c.need >= 1 && c.coins > 0 && c.xp > 0);
  }
  let differ = 0; for (let d = 0; d < 20; d++) if (JSON.stringify(H.contractsFor(d, 5)) !== JSON.stringify(H.contractsFor(d + 1, 5))) differ++;
  assert.ok(differ >= 15, 'the days change: ' + differ);
  // the kinds all come up
  const seen = new Set(); for (let d = 0; d < 60; d++) for (const c of H.contractsFor(d, 12, { ride: () => true })) seen.add(c.kind);
  assert.deepEqual([...seen].sort(), ['cache', 'harvest', 'horn', 'kill', 'ride']);
  // a ride is never asked of a hunter who cannot ride it; a cache never in a realm with none left
  for (let d = 0; d < 60; d++) for (const c of H.contractsFor(d, 12, { ride: () => false, cache: () => false })) assert.ok(c.kind !== 'ride' && c.kind !== 'cache');
  // the board rolls with the in-game day
  game.playTime = 5; game.update(0.016, { x: 0, y: 0, z: 0 }, () => undefined);
  assert.equal(home.board.day, 0);
  const first = JSON.stringify(home.board.list);
  game.playTime = H.DAY_SECONDS + 1; game.update(0.016, { x: 0, y: 0, z: 0 }, () => undefined);
  assert.equal(home.board.day, 1);
  assert.notEqual(JSON.stringify(home.board.list), first);
  void p; void bus;
});

test('contracts count, are claimed once, and a streak of days pays a growing bonus up to its cap', async () => {
  const { game, home, p, bus, H } = await setup();
  const C = await load('/src/game/combat.ts');
  const tick = () => game.update(0.016, { x: 0, y: 0, z: 0 }, () => undefined);
  // force a known board: a kill contract
  const day = (d) => { game.playTime = d * H.DAY_SECONDS + 1; tick(); home.board.list = [{ kind: 'kill', target: 'sw_wolf', need: 2, coins: 20, xp: 10 }, { kind: 'horn', target: '', need: 1, coins: 30, xp: 10 }]; home.board.have = [0, 0]; home.board.base = [0, 0]; home.board.claimed = [false, false]; };
  day(0);
  assert.equal(home.claim(0), 0, 'not done');
  kill(bus, 'sw_wolf'); kill(bus, 'sw_boar'); kill(bus, 'sw_wolf', { by: 'hesk' });
  assert.equal(home.board.have[0], 1);
  kill(bus, 'sw_wolf');
  assert.ok(home.ready(0));
  const c0 = p.coins;
  assert.equal(home.claim(0), 20, 'the first day: no bonus');
  assert.equal(p.coins, c0 + 20);
  assert.equal(home.claim(0), 0, 'once');
  assert.equal(home.board.streak, 1);
  // the horn: a won event counts, a lost one does not
  bus.emit('happeningEnd', { id: 'hp_dock_howl', success: false }); assert.equal(home.board.have[1], 0);
  bus.emit('happeningEnd', { id: 'hp_dock_howl', success: true }); assert.equal(home.board.have[1], 1);
  assert.equal(home.claim(1), 30, 'the day\'s second claim: no second bonus');
  // the next days: the bonus grows by a step a day, then stops at the cap
  const bonuses = [], want = [];
  for (let d = 1; d <= H.STREAK_CAP + 3; d++) {
    day(d); kill(bus, 'sw_wolf'); kill(bus, 'sw_wolf');
    want.push(Math.round(H.STREAK_STEP * Math.min(H.STREAK_CAP, d) * C.levelScale(p.level)));
    bonuses.push(home.claim(0) - 20);
  }
  assert.deepEqual(bonuses, want);
  assert.equal(home.board.best, H.STREAK_CAP + 4);
  // a day missed starts the run again
  day(H.STREAK_CAP + 6); kill(bus, 'sw_wolf'); kill(bus, 'sw_wolf');
  assert.equal(home.claim(0), 20); assert.equal(home.board.streak, 1);
  // a finished contract left unclaimed is paid when the board turns over
  kill(bus, 'sw_wolf'); bus.emit('happeningEnd', { id: 'x', success: true });
  const c1 = p.coins; game.playTime += H.DAY_SECONDS; tick();
  assert.equal(p.coins, c1 + 30);
});

test('harvest and cache contracts count from the day they were written', async () => {
  const { game, home, H } = await setup();
  const tick = () => game.update(0.016, { x: 0, y: 0, z: 0 }, () => undefined);
  game.hobby.picked.herb = 7;
  tick();
  home.board.list = [{ kind: 'harvest', target: 'herb', need: 3, coins: 10, xp: 5 }, { kind: 'cache', target: 'forest', need: 1, coins: 10, xp: 5 }];
  home.board.base = [7, 0]; home.board.have = [0, 0]; home.board.claimed = [false, false];
  game.hobby.picked.herb = 9; tick(); assert.equal(home.board.have[0], 2);
  game.hobby.picked.herb = 12; tick(); assert.equal(home.board.have[0], 3, 'capped at need');
  const { CACHES } = await load('/src/game/hobby/data.ts');
  game.hobby.openCache(CACHES.find((c) => c.realm === 'forest'), game.player); tick();
  assert.ok(home.ready(1));
  void H;
});

test('deeds: thirty or so, each done once with a reward and a toast, progress readable', async () => {
  const { game, home, p, toasts } = await setup();
  const { DEEDS } = await load('/src/game/home/deeds.ts');
  assert.ok(DEEDS.length >= 28 && DEEDS.length <= 34, 'about thirty: ' + DEEDS.length);
  assert.equal(new Set(DEEDS.map((d) => d.id)).size, DEEDS.length);
  for (const d of DEEDS) { const [have, need] = d.progress(game); assert.ok(need >= 1 && have >= 0 && have <= need, d.id); }
  assert.deepEqual(home.checkDeeds(), []);
  p.level = 5;
  const c0 = p.coins;
  assert.deepEqual(home.checkDeeds(), ['level_5']);
  assert.ok(p.coins > c0, 'paid');
  assert.equal(toasts.filter((t) => t.startsWith('Deed done')).length, 1);
  assert.deepEqual(home.checkDeeds(), [], 'once');
  home.travel(5001, false);
  game.update(1.1, { x: 0, y: 0, z: 0 }, () => undefined);
  assert.ok(home.deeds.has('walk_5000'));
  game.update(1.1, { x: 0, y: 0, z: 0 }, () => undefined);
  assert.equal(toasts.filter((t) => t.includes('Kilometres on Foot')).length, 1, 'one toast for it');
  // several at once: one line
  p.level = 15; home.sleep();
  const n = toasts.length; const got = home.checkDeeds();
  assert.ok(got.length >= 3);
  assert.equal(toasts.length, n + 1);
});
