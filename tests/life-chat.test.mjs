// The hunters' horn-talk (docs/V2-PLAN.md lane F, step 5): a quick reply is answered within ten
// seconds and acted on (a mark on the map, a hunter on the way to the player).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

async function setup() {
  const { Chat } = await load('/src/game/life/chat.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { CAMPS } = await load('/src/game/data/index.ts');
  const { locPos } = await load('/src/world/locs.ts');
  const camp = CAMPS.find((c) => locPos(c.loc));
  const cp = locPos(camp.loc);
  const h = { def: { id: 'tamsin', name: 'Tamsin Reed' }, x: cp.x, z: cp.z, leg: { kind: 'hunt', to: 'camp:' + camp.id }, answering: '' };
  const hs = { hunters: [h], sendTo(q, x, z) { q.sent = [x, z]; return 1; } };
  const bus = new EventBus(), calls = [];
  bus.on('hunterCall', (e) => calls.push(e));
  let s = 7; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const chat = new Chat(hs, bus, rng);
  // the player 120 m from the camp
  const me = { x: cp.x + 120, y: 0, z: cp.z };
  return { chat, h, calls, me, cp };
}
const run = (chat, me, secs) => { for (let t = 0; t < secs; t += 0.1) chat.update(0.1, me); };

test('a hunter calls a sighting; "Mark it" puts it on the map within ten seconds', async () => {
  const { chat, calls, me, cp } = await setup();
  run(chat, me, 30);
  const sight = chat.msgs.find((m) => m.from === 'tamsin');
  assert.ok(sight, 'a sighting was called');
  assert.ok(/west/i.test(sight.text), `with the way to go (${sight.text})`);
  assert.deepEqual(chat.replies, ['mark', 'thanks']);
  assert.equal(calls.length, 1, 'and the call is on the bus');
  chat.reply('mark');
  assert.equal(chat.msgs.at(-1).name, 'You');
  const t0 = chat.time; while (!chat.marks.length && chat.time - t0 < 12) chat.update(0.1, me);
  assert.ok(chat.marks.length === 1 && chat.time - t0 <= 10, `marked after ${(chat.time - t0).toFixed(1)} s`);
  assert.deepEqual([chat.marks[0].pos.x, chat.marks[0].pos.z], [cp.x, cp.z]);
  assert.equal(chat.msgs.at(-1).from, 'tamsin', 'and the hunter says so');
});

test('"Need a hand here" brings a hunter to the player within ten seconds', async () => {
  const { chat, h, me } = await setup();
  chat.reply('hand');
  const t0 = chat.time; while (!h.sent && chat.time - t0 < 12) chat.update(0.1, me);
  assert.ok(h.sent && chat.time - t0 <= 10, 'a hunter was sent');
  assert.deepEqual(h.sent, [me.x, me.z]);
  assert.equal(chat.msgs.at(-1).from, 'tamsin');
});

test('a happening\'s herald brings a call for help, answered with "On my way" or "Can\'t now"', async () => {
  const { chat, h, me, cp } = await setup();
  h.answering = 'hp_x';
  chat['bus'].emit('happeningHerald', { id: 'hp_x', pos: { x: cp.x, y: 0, z: cp.z }, inS: 30 });
  run(chat, me, 5);
  assert.deepEqual(chat.replies, ['coming', 'busy']);
  chat.reply('coming');
  run(chat, me, 10);
  assert.equal(chat.msgs.at(-1).from, 'tamsin', 'answered');
  assert.equal(chat.marks.length, 1, 'and the place marked');
  assert.deepEqual(chat.replies, ['hand', 'seen'], 'back to the general replies');
});
