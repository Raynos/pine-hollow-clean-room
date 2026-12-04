// The world's events know where the hunter is (docs/REVIEW-R3-INTERIM.md, W11 and "Anything broken"
// 5): "Horn to the south, 100 m: Wolves at the Reed Turn", then "Quest accepted" and "failed", came
// 222 m underground in the Taproot Engine's fight. A happening, its herald, its horn lines and its
// toasts, and the hunters' sighting calls wait while the hunter is in another realm, indoors, on a
// ride or in a boss fight: nothing starts, counts down or fails until she is back.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the rule: away from the realm, indoors, riding or at a boss, events wait', async () => {
  const { eventsWait } = await load('/src/game/happenings.ts');
  const out = { realm: 'forest', indoors: false, riding: false, boss: false };
  assert.equal(eventsWait(null, 'forest'), false, 'no whereabouts (a test, a bot): free');
  assert.equal(eventsWait(out, 'forest'), false, 'out on the forest floor');
  assert.equal(eventsWait(out, undefined), false, 'a place of no known realm');
  assert.equal(eventsWait({ ...out, realm: 'mines' }, 'forest'), true, 'underground, a surface happening waits');
  assert.equal(eventsWait({ ...out, realm: 'mines' }, 'mines'), false, 'a mine happening does not');
  assert.equal(eventsWait({ ...out, indoors: true }, 'forest'), true, 'indoors');
  assert.equal(eventsWait({ ...out, riding: true }, 'forest'), true, 'on a ride');
  assert.equal(eventsWait({ ...out, boss: true }, 'forest'), true, 'at a boss');
});

async function world() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Herald } = await load('/src/game/life/herald.ts');
  const { loc, locPos } = await load('/src/world/locs.ts');
  let s = 11; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const game = new Game({ bus, rng, persist: false });
  let next = 1; const live = new Set();
  game.setHost({ spawnWave: (l, def, n) => { const ids = []; for (let i = 0; i < n; i++) { ids.push(next); live.add(next++); } return ids; }, alive: (ids) => ids.filter((i) => live.has(i)).length, despawn: (ids) => ids.forEach((i) => live.delete(i)) });
  const where = { realm: 'forest', indoors: false, riding: false, boss: false };
  game.happenings.where = where; game.happenings.realmOf = (id) => loc(id)?.realm;
  const lines = [], toasts = [], events = [];
  const herald = new Herald({ game, look: locPos, line: (t) => lines.push(t) });
  bus.on('toast', (e) => toasts.push(e.text));
  for (const k of ['happeningHerald', 'happeningStart', 'happeningEnd']) bus.on(k, (e) => events.push([k, game.playTime, e.id, e.success]));
  game.quests.autoStartMain();
  const pos = { x: 0, y: 0, z: 0 };
  const at = (id) => { const p = locPos(id); pos.x = p.x; pos.y = p.y; pos.z = p.z; };
  const wait = (secs) => { for (let t = 0; t < secs; t += 0.25) { game.update(0.25, pos, locPos); herald.update(0.25, pos); } };
  // the first happening done and the first fight behind her: happenings come by chance
  const free = () => { herald.firstAt = 0; for (let i = 0; i < 4; i++) game.quests.completeObjective('mq1_tracks', 0); };
  return { game, herald, where, lines, toasts, events, pos, at, wait, free, hp: game.happenings };
}

test('a hunter underground past the first happening\'s deadline hears nothing until she is back on the surface', async () => {
  const w = await world(), q = w.game.quests;
  q.completeObjective('mq1_tracks', 0); q.completeObjective('mq1_tracks', 0);   // arrived, spoke with the warden
  w.at('deep_arena'); w.where.realm = 'mines';
  w.wait(12 * 60);
  assert.deepEqual(w.events, [], 'no herald, start or end below');
  assert.deepEqual(w.lines.filter((l) => /^Horn/.test(l)), [], 'no horn line');
  assert.deepEqual(w.toasts.filter((t) => /Reed Turn|failed/.test(t)), [], 'no quest toast');
  // up again, by the lodge: the first happening comes, heralded
  w.at('lodge'); w.where.realm = 'forest';
  w.wait(45);
  assert.ok(w.events.some((e) => e[0] === 'happeningHerald' && e[2] === 'hp_first_howl'), 'heralded once she is up');
  assert.ok(w.events.some((e) => e[0] === 'happeningStart'), 'and begun');
});

test('a heralded happening holds its count while the hunter is indoors or on a ride', async () => {
  const w = await world();
  w.free(); w.game.player.level = 2;
  w.at('dock'); w.wait(60);
  const her = w.hp.heralding;
  assert.ok(her && her.id === 'hp_dock_howl', 'the dock\'s howl is heralded');
  const inS = her.inS, said = w.lines.length;
  w.where.indoors = true; w.wait(120);
  assert.ok(w.hp.heralding && Math.abs(w.hp.heralding.inS - inS) < 1e-9, 'its count held indoors');
  assert.equal(w.lines.length, said, 'no horn line indoors');
  w.where.indoors = false; w.where.riding = true; w.at('mill'); w.wait(60);
  assert.ok(w.hp.heralding, 'not dropped as she rides off past it');
  assert.equal(w.hp.active, null, 'nor begun');
  w.where.riding = false; w.at('dock'); w.wait(40);
  assert.ok(w.hp.active && w.hp.active.id === 'hp_dock_howl', 'it begins once she is back');
});

test('a running happening neither counts down nor fails while the hunter is in a boss fight', async () => {
  const w = await world();
  w.free(); w.game.player.level = 2;
  w.at('dock'); w.wait(100);
  assert.ok(w.hp.active && w.hp.active.id === 'hp_dock_howl');
  const left = w.hp.active.timeLeft;
  w.where.boss = true; w.at('mill'); w.wait(400);
  assert.ok(w.hp.active, 'still running after 400 s at a boss far off');
  assert.ok(Math.abs(w.hp.active.timeLeft - left) < 1e-9, 'its clock held');
  assert.ok(!w.events.some((e) => e[0] === 'happeningEnd'), 'not failed');
  assert.ok(!w.toasts.some((t) => /failed/.test(t)));
  // the boss down and the hunter still far away: now it can be lost
  w.where.boss = false; w.wait(30);
  assert.ok(w.events.some((e) => e[0] === 'happeningEnd' && e[3] === false), 'lost once she is free and still away');
});

test('the hunters\' sighting calls wait while the hunter is away from the forest floor', async () => {
  const { Chat } = await load('/src/game/life/chat.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { CAMPS } = await load('/src/game/data/index.ts');
  const { locPos } = await load('/src/world/locs.ts');
  const camp = CAMPS.find((c) => locPos(c.loc)), cp = locPos(camp.loc);
  const h = { def: { id: 'tamsin', name: 'Tamsin Reed' }, x: cp.x, z: cp.z, leg: { kind: 'hunt', to: 'camp:' + camp.id }, answering: '' };
  const chat = new Chat({ hunters: [h], sendTo() { return 1; } }, new EventBus(), () => 0.5);
  const me = { x: cp.x + 120, y: 0, z: cp.z };
  for (let t = 0; t < 600; t += 0.1) chat.update(0.1, me, true);
  assert.equal(chat.msgs.length, 0, 'no call in ten minutes away');
  for (let t = 0; t < 30; t += 0.1) chat.update(0.1, me, false);
  assert.ok(chat.msgs.some((m) => m.from === 'tamsin'), 'the first call soon after she is back');
});

test('Wisp Bloom stays an invitation until answered, then hides outside its area', async () => {
  const w = await world(), { HAPPENINGS } = await load('/src/game/data/index.ts');
  w.free(); w.at('moonwell'); w.where.realm = 'canopy';
  const i = HAPPENINGS.findIndex(h => h.id === 'hp_wisp_bloom');
  assert.ok(w.hp.warn(i, w.pos, 1)); w.wait(3);
  assert.equal(w.hp.active.id, 'hp_wisp_bloom');
  assert.notEqual(w.game.quests.status('hq_wisp_bloom'), 'active');
  assert.equal(w.hp.visibleQuest, null);
  assert.ok(w.hp.join());
  assert.equal(w.hp.visibleQuest, 'hq_wisp_bloom');
  w.pos.x += 40; w.wait(1);
  assert.equal(w.hp.visibleQuest, null);
  w.at('moonwell'); w.where.realm = 'forest'; w.wait(1);
  assert.equal(w.hp.visibleQuest, null);
});
