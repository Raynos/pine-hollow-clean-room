// The fall (docs/REVIEW-R2-INTERIM.md, "Anything broken" 4): when the hunter goes down the game
// knows who did it and where they will wake, says so in one plain line, and wakes them there.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('a fall names who did it and where the hunter wakes, and they wake there', async () => {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Director, placeName } = await load('/src/game/director.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { flatWorld } = await load('/src/game/director.selftest.ts');
  const { deathWords } = await load('/src/ui/deathnote.ts');
  const { loc } = await load('/src/world/locs.ts');
  const bus = new EventBus();
  const game = new Game({ bus, persist: false });
  game.newGame(false);
  const world = flatWorld();
  const sim = new EnemySim(world, { bus });
  const dir = new Director({ game, sim, world });
  game.talk('warden');   // checked in at the lodge
  const den = loc('wolfden').pos;
  dir.update(0.1, den);
  const at = { ...den, y: den.y + 0.1 };
  sim.spawn('sw_wolf', { x: den.x + 3, y: den.y, z: den.z }, 2, {});
  let woke = null; dir.onRespawn = (p) => { woke = { ...p }; };
  game.player.damage(1e9, at, 'sw_wolf');
  assert.ok(game.player.dead);
  assert.equal(dir.fall.by, 'Hollowed Wolf');
  const w = deathWords(dir.fall.by, dir.fall.wake);
  assert.equal(w.line, `Hollowed Wolf brought you down. You will wake at ${dir.fall.wake}.`);
  assert.ok(w.title.length > 0);
  for (let t = 0; t < 5 && game.player.dead; t += 0.1) dir.update(0.1, at);
  assert.equal(game.player.dead, false, 'up again');
  assert.equal(dir.fall, null, 'the note is gone');
  assert.equal(placeName(game.player.safeLoc), w.line.match(/wake at (.*)\.$/)[1], 'woke where the line said');
  assert.ok(woke);
  assert.equal(deathWords('', 'Hollow Lodge').line, 'You went down. You will wake at Hollow Lodge.');
  dir.dispose(); game.dispose();
});
