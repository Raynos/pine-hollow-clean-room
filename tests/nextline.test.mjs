// The tracker's "next" line (src/ui/next.ts): something always points on when no main step is open.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

async function log() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const game = new Game({ bus: new EventBus(), rng: Math.random, persist: false });
  game.quests.autoStartMain();
  return game;
}

test('no line while the main step is the one tracked; the story\'s step when another quest is', async () => {
  const { nextLine } = await load('/src/ui/next.ts');
  const { QUESTS } = await load('/src/game/data/index.ts');
  const g = await log(), q = g.quests;
  assert.equal(nextLine(q, 'mq1_tracks', 1), '');
  const side = Object.values(QUESTS).find((d) => d.kind === 'side' && !d.requires);
  assert.ok(side && q.start(side.id), 'a side quest taken');
  assert.match(nextLine(q, side.id, 1), /^Next in the story: Follow the south track/);
});

test('with the story done, it names a quest in reach and who gives it, and never goes blank', async () => {
  const { nextLine } = await load('/src/ui/next.ts');
  const { MAIN_QUEST_ORDER } = await load('/src/game/data/quests.ts');
  const g = await log(), q = g.quests;
  // finish the main story, step by step
  for (const id of MAIN_QUEST_ORDER) for (let k = 0; k < 40 && q.status(id) === 'active'; k++) q.completeObjective(id, 0);
  assert.ok(MAIN_QUEST_ORDER.every((id) => q.isDone(id)), 'story done');
  const line = nextLine(q, null, 15);
  assert.match(line, /^Next: .+(, from .+|, at the hunting board)$/, line);
  // with nothing left to take, it still points somewhere
  const none = { active: () => [], available: () => [], objectiveText: () => [] };
  assert.equal(nextLine(none, null, 15), 'Next: the hunting board at Hollow Lodge');
});
