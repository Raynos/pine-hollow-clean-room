// The finds on the walk keep their own saved sets (lane N step 4): opened caches in game.finds, the
// sights and hidden paths come upon in game.sights. Older saves kept the caches among the
// collectibles as 'find:...' (which also threw off the Lore count); they move over on load.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('an old save: its find: entries move out of the collectibles into the finds', async () => {
  const { parseSave } = await load('/src/game/save.ts');
  const d = parseSave({ v: 2, collected: ['lore_1', 'find:old_road:4', 'lore_2', 'find:old_road:4:end'], defeated: {}, settings: {} });
  assert.deepEqual(d.collected, ['lore_1', 'lore_2']);
  assert.deepEqual(d.finds, ['find:old_road:4', 'find:old_road:4:end']);
  assert.deepEqual(d.sights, []);
  // a new save keeps them apart, and junk is dropped
  const e = parseSave({ v: 2, collected: ['lore_1'], finds: ['find:a:1', 7], sights: ['find:a:2', null], defeated: {}, settings: {} });
  assert.deepEqual(e.finds, ['find:a:1']);
  assert.deepEqual(e.sights, ['find:a:2']);
});

async function world() {
  const THREE = await load('three');
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { FindsView } = await load('/src/game/life/findsview.ts');
  const bus = new EventBus();
  const game = new Game({ bus, persist: false });
  game.newGame(false);
  const view = () => new FindsView(game, bus, () => 0, 1);
  return { THREE, game, bus, view };
}

test('a sight pays its xp once, and still once after a save and a load', async () => {
  const { THREE, game, bus, view } = await world();
  const v = view(), s = v.finds.find((f) => f.kind !== 'cache' && f.kind !== 'path');
  const toasts = []; bus.on('toast', (t) => toasts.push(t.text));
  const xp0 = game.player.xp, at = new THREE.Vector3(s.x, 0, s.z);
  v.update(at, true);
  assert.ok(game.sights.has(s.id), 'kept');
  const xp1 = game.player.xp;
  assert.ok(xp1 > xp0 && toasts.length === 1, 'paid and told');
  // save, load into a fresh game, walk past again: nothing more
  const snap = game.snapshot();
  assert.deepEqual(snap.sights, [s.id]);
  assert.ok(!snap.collected.some((c) => c.startsWith('find:')));
  game.newGame(false); game.restore(JSON.parse(JSON.stringify(snap)));
  const xpLoad = game.player.xp, v2 = view();
  v2.update(new THREE.Vector3(0, 0, 0), true); v2.update(at, true);
  assert.equal(game.player.xp, xpLoad, 'no xp the second time');
  assert.equal(toasts.filter((t) => t === toasts[0]).length, 1, 'no second line: ' + JSON.stringify(toasts));
});

test('an opened cache stays open through a save and a load, and is not a collectible', async () => {
  const { THREE, game, view } = await world();
  const v = view(), c = v.finds.find((f) => f.kind === 'cache');
  const lore = game.collected.size;
  v.update(new THREE.Vector3(c.x, 0, c.z), true);
  assert.equal(v.prompt, 'Open the cache');
  assert.equal(v.use(), true);
  assert.ok(game.finds.has(c.id) && game.collected.size === lore, 'in the finds, not the collectibles');
  const snap = JSON.parse(JSON.stringify(game.snapshot()));
  game.newGame(false); game.restore(snap);
  const v2 = view();
  v2.update(new THREE.Vector3(c.x, 0, c.z), true);
  assert.equal(v2.prompt, null, 'already open');
  // an old save with it among the collectibles: the same
  snap.collected.push(c.id); delete snap.finds;
  const { parseSave } = await load('/src/game/save.ts');
  game.newGame(false); game.restore(parseSave(snap));
  const v3 = view(); v3.update(new THREE.Vector3(c.x, 0, c.z), true);
  assert.equal(v3.prompt, null, 'already open (migrated)');
  assert.equal(game.collected.has(c.id), false);
});
