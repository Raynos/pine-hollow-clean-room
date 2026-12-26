import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);

test('field sketches follow witnessed milestones, survive Continue and reveal no later chapter', async () => {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { MAIN_QUEST_ORDER, QUESTS } = await load('/src/game/data/quests.ts');
  const { fieldSketches, fieldPage, fieldRow } = await load('/src/ui/fieldnotes.ts');
  const game = new Game({ bus: new EventBus(), persist: false });
  game.newGame(false);
  const milestones = ['wolves', 'stag', 'clear', 'seal', 'thane', 'hold', 'moonwell', 'seed', 'home'];
  const earned = [];
  for (const [chapter, id] of MAIN_QUEST_ORDER.entries()) {
    if (game.quests.status(id) !== 'active') game.quests.start(id, true);
    while (game.quests.status(id) === 'active') {
      const q = game.quests;
      const step = QUESTS[id].steps[q.stepIndex(id)];
      const before = q.toJSON();
      if (step.id === milestones[chapter]) earned.push(id + ':' + step.id);
      const pages = fieldSketches(q);
      assert.deepEqual(pages.map(p => p.step), earned);
      assert.deepEqual(before, q.toJSON());
      const html = fieldPage(pages, 'mq9_king:home') + fieldPage(pages, 'index') + fieldRow(pages, true);
      if (!pages.length) assert.equal(html, '');
      if (pages.length < 9) assert.doesNotMatch(html, /Bone again|Heartpine · Crown|mq9_king/);
      if (step.id === milestones[chapter]) {
        game.restore(game.snapshot());
        assert.deepEqual(fieldSketches(game.quests), pages);
      }
      const open = step.objectives.findIndex((_, i) => game.quests.objectiveOpen(id, i));
      assert.ok(open >= 0);
      game.quests.completeObjective(id, open);
    }
  }
  const pages = fieldSketches(game.quests);
  assert.equal(new Set(pages.map(p => p.ink)).size, 9);
  for (const p of pages) {
    const html = fieldPage(pages, p.step);
    assert.ok(html.includes(p.title) && html.includes(p.ink) && html.includes(p.lesson));
  }
  game.newGame(false);
  assert.deepEqual(fieldSketches(game.quests), []);
  game.dispose();
});
