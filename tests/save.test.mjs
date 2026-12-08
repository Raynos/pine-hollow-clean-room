// The save and Continue (docs/REVIEW-R2-INTERIM.md, M11 and "Anything broken" 1): a reload keeps
// the quest step, the xp gained seconds before leaving and the hunter's place; Continue stands the
// hunter on the safe ground they saved on, or at the settlement they last checked in at, never at
// the new-game spawn.
import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

// node has no localStorage: a Map stands in for it
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
beforeEach(() => store.clear());

async function mods() {
  const save = await load('/src/game/save.ts');
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Director } = await load('/src/game/director.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { flatWorld } = await load('/src/game/director.selftest.ts');
  const { loc } = await load('/src/world/locs.ts');
  return { ...save, Game, EventBus, Director, EnemySim, flatWorld, loc };
}

/** A game bound to the save slot, its own bus; `where` set like main.ts sets it. */
async function fresh(m, place = { x: -60, y: 1, z: 130, yaw: 0.5 }) {
  const bus = new m.EventBus();
  const game = new m.Game({ bus });
  game.newGame();
  game.where = () => place && { ...place };
  return { game, bus };
}

test('a saved place survives the round trip, and junk is dropped', async () => {
  const { parseSave } = await mods();
  assert.deepEqual(parseSave({ v: 2, at: { x: 1, y: 2, z: 3, yaw: 0.5 } }).at, { x: 1, y: 2, z: 3, yaw: 0.5 });
  assert.equal(parseSave({ v: 2, at: { x: 1, y: 'a', z: 3, yaw: 0 } }).at, null);
  assert.equal(parseSave({ v: 2, at: { x: 1, y: 2, z: NaN, yaw: 0 } }).at, null);
  assert.equal(parseSave({ v: 2 }).at, null, 'a save with no place has none');
});

test('xp gained seconds before the page goes is kept, with the place and the quest step', async () => {
  const m = await mods();
  const { game } = await fresh(m);
  game.player.addXp(50, 'debug');   // the reviewer's case: plain xp, no level up
  const xp = game.player.xp;
  assert.ok(xp >= 50);
  m.Save.hide();                    // the page is hidden or reloaded before the 5 s autosave
  game.dispose();
  const again = new m.Game({ bus: new m.EventBus() });
  assert.ok(again.continueGame(), 'there is a save to continue');
  assert.equal(again.player.xp, xp, 'the xp is kept');
  assert.deepEqual(again.resumeAt, { x: -60, y: 1, z: 130, yaw: 0.5 }, 'the place is kept');
  assert.equal(again.quests.status('mq1_tracks'), 'active');
  again.dispose();
});

test('every event that matters marks the save to be written', async () => {
  const m = await mods();
  const { game, bus } = await fresh(m);
  const dirty = () => m.Save.dirty;
  const cases = [
    ['xp', () => game.player.addXp(5, 'debug')],
    ['quest step', () => bus.emit('questStep', { quest: 'mq1_tracks', step: 1 })],
    ['pickup', () => game.player.give('tonic', 1)],
    ['purchase', () => { game.player.addCoins(500); m.Save.save(); assert.ok(game.player.buy('tonic')); }],
    ['discovery', () => bus.emit('discover', { loc: 'dock', name: 'Stillwater Dock' })],
    ['lore', () => bus.emit('collectible', { id: 'jn_1' })],
    ['checking in at a settlement', () => game.setSafe('lodge')],
  ];
  for (const [what, act] of cases) {
    m.Save.save();
    assert.equal(dirty(), false, `clean before ${what}`);
    act();
    assert.equal(dirty(), true, `${what} marks the save`);
  }
  game.dispose();
});

test('on page hide the place is written even when nothing else changed; never while on the title', async () => {
  const m = await mods();
  const place = { x: 10, y: 2, z: 20, yaw: 1 };
  const { game } = await fresh(m, place);
  m.Save.save();
  place.x = 33;                     // walked on; nothing marked
  m.Save.hide();
  assert.equal(m.Save.peek().at.x, 33, 'the hunter\'s place is written on hide');
  // a fresh profile idling on the title writes nothing
  store.clear();
  game.quiet = true;
  m.Save.hide();
  assert.equal(store.size, 0);
  // not in play (dead, riding, the title): the last place is kept, not lost
  game.quiet = false; game.where = () => null; m.Save.save();
  assert.equal(m.Save.peek().at.x, 33);
  // a new game forgets the old place
  game.newGame();
  assert.equal(m.Save.peek().at, null);
  game.dispose();
});

test('Continue stands the hunter on safe ground they saved on, else at their last settlement, else the spawn', async () => {
  const m = await mods();
  const bus = new m.EventBus();
  const game = new m.Game({ bus, persist: false });
  game.newGame(false);
  const world = m.flatWorld();
  const sim = new m.EnemySim(world, { bus });
  const dir = new m.Director({ game, sim, world });
  const lodge = m.loc('lodge').pos, start = m.loc('start').pos, den = m.loc('wolfden').pos;

  // never checked in anywhere: the new-game spawn
  let r = dir.resumePoint(null);
  assert.equal(r.from, 'start');
  assert.ok(Math.hypot(r.x - start.x, r.z - start.z) < 1);

  // saved at the dock, on the lodge's safe ground: right there, facing the same way
  const dock = m.loc('dock').pos;
  r = dir.resumePoint({ x: dock.x, y: dock.y, z: dock.z, yaw: 1.2 });
  assert.equal(r.from, 'saved');
  assert.deepEqual([r.x, r.z, r.yaw], [dock.x, dock.z, 1.2]);

  // saved out in the woods, having talked to Maren: back at the lodge, not the spawn
  game.talk('warden');
  assert.equal(game.player.safeLoc, 'lodge');
  r = dir.resumePoint({ x: den.x, y: den.y, z: den.z, yaw: 0 });
  assert.equal(r.from, 'safe');
  assert.ok(Math.hypot(r.x - lodge.x, r.z - lodge.z) < 45, `at the lodge (${r.x.toFixed(0)}, ${r.z.toFixed(0)})`);
  assert.ok(Number.isFinite(r.yaw));

  // walking onto a settlement's safe ground checks the hunter in
  game.quiet = true;
  bus.emit('safeGround', { loc: 'camp1', inside: true });
  assert.equal(game.player.safeLoc, 'lodge', 'the title cannot change a loaded checkpoint');
  game.quiet = false;
  bus.emit('safeGround', { loc: 'camp1', inside: true });
  assert.equal(game.player.safeLoc, 'camp1');
  const camp = m.loc('camp1').pos;
  r = dir.resumePoint(null);
  assert.ok(Math.hypot(r.x - camp.x, r.z - camp.z) < 30, 'at Tanner\'s Camp');
  dir.dispose();
  game.dispose();
});

test('the live journey and kill history survive cooldown expiry and older saves', async () => {
  const m = await mods(), game = new m.Game({ bus: new m.EventBus(), persist: false });
  game.newGame(false);
  game.liveJourney = () => ({ weapon: 'rifle', ride: { id: 'canoe_run', seconds: 4.5 } });
  game.beaten.add('bs_chief'); game.defeated.set('bs_chief', 1);
  game.player.ammo.rifle = 2;
  const save = m.parseSave(JSON.parse(JSON.stringify(game.snapshot())));
  game.restore(save);
  assert.deepEqual(game.journey, game.liveJourney());
  assert.equal(game.player.magazine('rifle'), 2);
  assert.ok(game.beaten.has('bs_chief'));
  assert.equal(game.isDefeated('bs_chief'), false);
  const legacy = m.parseSave({ v: 2, defeated: { el_whitemuzzle: 1000 }, player: { hp: 0 } });
  game.restore(legacy);
  assert.ok(game.player.dead);
  game.respawn();
  assert.equal(game.player.hp, game.player.maxHp);
  assert.deepEqual([...game.beaten], ['el_whitemuzzle']);
  assert.equal(game.journey, undefined);
  game.dispose();
});

test('Continue resumes a running happening with its counters and time left', async () => {
  const m = await mods(), game = new m.Game({ bus: new m.EventBus(), persist: false });
  const { HAPPENINGS } = await load('/src/game/data/index.ts');
  game.newGame(false);
  const index = HAPPENINGS.findIndex(e => e.id === 'hp_first_howl');
  assert.ok(game.happenings.begin(index));
  game.happenings.update(14, {x:0,y:0,z:0}, () => undefined);
  const slot = JSON.parse(JSON.stringify(game.snapshot()));
  assert.ok(slot.happenings.active.remaining < HAPPENINGS[index].duration);
  game.restore(slot);
  assert.deepEqual(game.quests.toJSON(), slot.quests);
  assert.equal(game.happenings.active.timeLeft, slot.happenings.active.remaining);
  game.newGame(false);
  assert.equal(game.happenings.active, null);
  game.dispose();
});

test('a save taken in the step notification contains the new counters', async () => {
  const m = await mods(), bus = new m.EventBus();
  const g = new m.Game({ bus, persist: false });
  g.newGame(false);
  let step;
  bus.on('questStep', ({ quest }) => {
    step = g.snapshot().quests.active.find(q => q.id === quest);
  });
  g.quests.completeObjective('mq1_tracks', 0);
  assert.equal(step.step, 1);
  assert.deepEqual(step.have, [0]);
  g.dispose();
});

test('Continue reopens the unfinished King objective from an older step checkpoint', async () => {
  const m=await mods(), g=new m.Game({bus:new m.EventBus(),persist:false});
  g.newGame(false);
  const d=g.snapshot();
  d.quests={active:[{id:'mq9_king',step:8,have:[1]}],done:{},tracked:'mq9_king'};
  g.restore(d);
  assert.equal(g.quests.objectiveOpen('mq9_king',0),true);
  g.restore({...d,beaten:['bs_king']});
  assert.equal(g.quests.stepIndex('mq9_king'),9);
  assert.equal(g.quests.objectiveOpen('mq9_king',0),true);
  g.dispose();
});

test('quest replies survive Continue and a skipped reply leaves the scene unmarked', async () => {
  const m=await mods(), g=new m.Game({bus:new m.EventBus(),persist:false});
  g.newGame(false);
  g.quests.notifyReach('lodge');
  const reply=g.talk('warden').find(l=>l.reply)?.reply;
  assert.ok(reply);
  const skip=g.snapshot();assert.equal(skip.quests.replies,undefined);
  g.quests.replies.set(reply.scene,1);
  const saved=g.snapshot();g.restore(saved);
  assert.equal(g.quests.replies.get(reply.scene),1);
  g.restore(skip);assert.equal(g.quests.replies.size,0);
  g.dispose();
});
