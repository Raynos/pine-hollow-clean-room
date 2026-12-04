// The townsfolk's rounds (docs/V2-PLAN.md lane F, step 6): they keep posts, walk between them and work
// there; they look at a player who comes close, flinch and take cover from a fight, say a word to each
// other, and a quest giver the player has business with goes home and stays there.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const T = () => load('/src/game/life/town.ts');
const far = { x: 1e4, z: 1e4 };
const ctx = (o = {}) => ({ player: far, threats: [], business: new Set(), ...o });
const run = (town, secs, c, each) => { for (let t = 0; t < secs; t += 1 / 20) { town.tick(1 / 20, typeof c === 'function' ? c(t) : c); each?.(t); } };

test('each townsperson at the lodge, the mill and the sawmill gets a home and more posts on open ground', async () => {
  const { roundsFor, standable, TASKS } = await T();
  const { locPos } = await load('/src/world/locs.ts');
  const homes = { warden: 'lodge', huntmaster: 'lodge', quartermaster: 'lodge', miller: 'mill', sawyer: 'sawmill' };
  for (const id of Object.keys(TASKS)) {
    const p = locPos(homes[id]); assert.ok(p, homes[id]);
    // home a few metres off the site's centre, as the NPC anchors are
    const home = { x: p.x + 3, z: p.z + 3 };
    const a = roundsFor(id, home, 1), b = roundsFor(id, home, 1);
    assert.deepEqual(a, b, `${id}: the same rounds from the same seed`);
    assert.ok(a.posts.length >= 2, `${id}: ${a.posts.length} posts`);
    assert.deepEqual([a.posts[0].x, a.posts[0].z], [home.x, home.z], 'the first post is home');
    for (const q of a.posts.slice(1)) {
      assert.ok(standable(q.x, q.z, 0.8), `${id}: post ${q.x.toFixed(1)},${q.z.toFixed(1)} on open ground`);
      const d = Math.hypot(q.x - home.x, q.z - home.z); assert.ok(d >= 4 && d <= 12, `${id}: post ${d.toFixed(1)} m from home`);
      assert.ok(q.task, 'each post has a task');
    }
  }
});

const square = (id, x, z) => ({ id, home: { x, z }, posts: [{ x, z, task: 'mind the stall', dur: [6, 8] }, { x: x + 8, z, task: 'count the crates', dur: [6, 8] }] });

test('on their rounds they walk at a walk from post to post and work at each', async () => {
  const { Town, WALK } = await T();
  const town = new Town([square('quartermaster', 0, 0)]);
  const f = town.folk[0], poses = new Set(), posts = new Set(); let top = 0;
  run(town, 120, ctx(), () => { poses.add(f.pose); posts.add(f.post); top = Math.max(top, f.speed); });
  assert.ok(posts.has(0) && posts.has(1), 'visits both posts');
  for (const p of ['stand', 'walk', 'work']) assert.ok(poses.has(p), `pose ${p} seen (${[...poses]})`);
  assert.ok(top <= WALK + 1e-6, `walks, never runs (${top.toFixed(2)} m/s)`);
});

test('they look at a player who comes close, and stop walking for one in their way', async () => {
  const { Town } = await T();
  const town = new Town([square('miller', 0, 0)]);
  const f = town.folk[0];
  run(town, 1, ctx({ player: { x: 0, z: 4 } }));
  assert.equal(f.pose, 'look');
  assert.ok(Math.abs(f.yaw - 0) < 0.01, `faces the player (yaw ${f.yaw.toFixed(2)})`);   // sim yaw: +z is 0
  // walking to the next post when the player steps up beside them: they stop and look
  let n = 0; while (f.pose !== 'walk' && n++ < 4000) town.tick(1 / 20, ctx());
  assert.equal(f.pose, 'walk', 'on the way between posts');
  const at = { x: f.x, z: f.z };
  run(town, 2, ctx({ player: { x: f.x, z: f.z + 1.5 } }));
  assert.equal(f.speed, 0); assert.equal(f.pose, 'look');
  assert.ok(Math.hypot(f.x - at.x, f.z - at.z) < 0.2, 'stood still');
});

test('a fight near makes them flinch, take cover away from it, and later go back to their rounds', async () => {
  const { Town } = await T();
  const { locPos } = await load('/src/world/locs.ts');
  const p = locPos('lodge');
  const town = new Town([square('warden', p.x + 3, p.z + 3)]);
  const f = town.folk[0];
  const threat = { x: f.x - 10, z: f.z };
  const poses = [];
  run(town, 6, ctx({ threats: [threat] }), () => { if (poses.at(-1) !== f.pose) poses.push(f.pose); });
  assert.equal(poses[0], 'flinch', `flinches first (${poses})`);
  assert.ok(poses.includes('cover') || (f.x === p.x + 3 && f.z === p.z + 3), `takes cover (${poses})`);
  const d0 = Math.hypot(p.x + 3 - threat.x, p.z + 3 - threat.z), d1 = Math.hypot(f.x - threat.x, f.z - threat.z);
  assert.ok(d1 >= d0 - 0.01, `not toward the fight (${d0.toFixed(1)} -> ${d1.toFixed(1)} m)`);
  // the fight is over: a few seconds more in cover, then back to work
  const back = new Set(); run(town, 60, ctx(), () => back.add(f.pose));
  assert.ok(back.has('walk') && (back.has('work') || back.has('stand')), `back on the rounds (${[...back]})`);
});

test('two standing near each other say a word to each other', async () => {
  const { Town, CHATTER } = await T();
  const town = new Town([square('warden', 0, 0), square('huntmaster', 2, 1)]);
  const said = [];
  run(town, 90, ctx(), () => { for (const f of town.folk) if (f.say && !said.includes(f.id + f.say)) said.push(f.id + f.say); });
  const [a, b] = town.folk;
  assert.ok(said.some((s) => s.startsWith('warden')) && said.some((s) => s.startsWith('huntmaster')), `both spoke (${said})`);
  assert.ok(said.every((s) => CHATTER.some((c) => s.endsWith(c))), 'lines from the chatter list');
  assert.ok(a.talkCd > 0 && b.talkCd > 0, 'and wait a while before the next word');
});

test('a quest giver with business for the player goes home and stays there while the player is about', async () => {
  const { Town } = await T();
  const town = new Town([square('huntmaster', 0, 0)]);
  const f = town.folk[0];
  // send them off to the far post first
  run(town, 200, ctx(), () => {}); let n = 0;
  while (f.post !== 1 && n++ < 4000) town.tick(1 / 20, ctx());
  assert.equal(f.post, 1, 'at the far post');
  const biz = ctx({ player: { x: -15, z: 0 }, business: new Set(['huntmaster']) });
  run(town, 12, biz);
  assert.ok(Math.hypot(f.x, f.z) < 0.2, `home (${f.x.toFixed(2)}, ${f.z.toFixed(2)})`);
  let left = 0; run(town, 120, biz, () => { left = Math.max(left, Math.hypot(f.x, f.z)); });
  assert.ok(left < 0.2, `stays home while the player has business (${left.toFixed(2)} m)`);
  // business done: back on the rounds
  let moved = 0; run(town, 60, ctx({ player: { x: -15, z: 0 } }), () => { moved = Math.max(moved, Math.hypot(f.x, f.z)); });
  assert.ok(moved > 2, 'goes back to the rounds');
});
