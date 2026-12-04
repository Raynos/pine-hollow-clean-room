// Happenings that are seen coming, and the first one guaranteed: on the way from Hollow Lodge to the
// first hunt, within the first ten minutes of a new game. docs/V2-PLAN.md lane F step 4;
// src/game/life/herald.ts and the herald phase in src/game/happenings.ts.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the first happening\'s rule', async () => {
  const { firstDue, FIRST, bearing } = await load('/src/game/life/herald.ts');
  const s = { played: 60, reached: true, dist: 80, done: false, busy: false };
  assert.equal(firstDue(s), true, 'past the warden and near the reed turn');
  assert.equal(firstDue({ ...s, reached: false }), false, 'not before the warden has sent the player out');
  assert.equal(firstDue({ ...s, dist: 300 }), false, 'not far from the reed turn...');
  assert.equal(firstDue({ ...s, dist: 300, played: FIRST.deadline }), true, '...until the deadline');
  assert.equal(firstDue({ ...s, done: true }), false);
  assert.equal(firstDue({ ...s, busy: true }), false);
  assert.ok(FIRST.deadline + 30 < 600, 'heralded and begun inside ten minutes');
  assert.equal(bearing(0, 0, 0, -10), 'north');
  assert.equal(bearing(0, 0, 10, 0), 'east');
  assert.equal(bearing(0, 0, -10, 10), 'south-west');
});

async function newGame() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Herald } = await load('/src/game/life/herald.ts');
  const { locPos } = await load('/src/world/locs.ts');
  const { routeOf } = await load('/src/game/life/places.ts');
  let s = 5; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const game = new Game({ bus, rng, persist: false });
  let next = 1; const live = new Set();
  game.setHost({ spawnWave: (loc, def, n) => { const ids = []; for (let i = 0; i < n; i++) { ids.push(next); live.add(next++); } return ids; }, alive: (ids) => ids.filter((i) => live.has(i)).length, despawn: (ids) => ids.forEach((i) => live.delete(i)) });
  const lines = [];
  const herald = new Herald({ game, look: locPos, line: (t) => lines.push(t) });
  const events = [];
  bus.on('happeningHerald', (e) => events.push(['herald', game.playTime, e.id]));
  bus.on('happeningStart', (e) => events.push(['start', game.playTime, e.id]));
  game.quests.autoStartMain();
  return { game, herald, locPos, routeOf, lines, events, live };
}

/** Walk the player along the roads from a to b at a walker's pace, ticking the game. */
function walker(w) {
  const pos = { x: 0, y: 0, z: 0 };
  const tick = (dt) => { w.game.update(dt, pos, w.locPos); w.herald.update(dt, pos); };
  return {
    pos, tick,
    at(id) { const p = w.locPos(id); pos.x = p.x; pos.y = p.y; pos.z = p.z; },
    walk(to, speed = 2.2, stopIf = () => false) {
      const p = w.locPos(to), r = w.routeOf(pos.x, pos.z, p.x, p.z);
      for (let i = 1; i < r.pts.length; i++) {
        const [x0, z0] = r.pts[i - 1], [x1, z1] = r.pts[i], len = Math.hypot(x1 - x0, z1 - z0);
        for (let d = 0; d < len; d += speed * 0.25) { pos.x = x0 + (x1 - x0) * d / len; pos.z = z0 + (z1 - z0) * d / len; tick(0.25); if (stopIf()) return; }
      }
      pos.x = p.x; pos.z = p.z; pos.y = p.y;
    },
    wait(s) { for (let t = 0; t < s; t += 0.25) tick(0.25); },
  };
}

test('a new game meets its first happening once its first hunt is done, inside ten minutes', async () => {
  const w = await newGame(), p = walker(w), q = w.game.quests;
  p.at('start');
  p.walk('lodge');                       // the south track up to Hollow Lodge
  p.wait(20);                            // look about
  q.completeObjective('mq1_tracks', 0);  // (arrived)
  if (q.stepIndex('mq1_tracks') === 1) q.completeObjective('mq1_tracks', 0);   // the warden's talk
  p.wait(30);                            // reading her lines
  assert.equal(q.stepIndex('mq1_tracks'), 2, 'sent down past the dock to the reeds');
  p.walk('dock');
  p.walk('reed_pack');                   // the pond step ends here, at the first pack
  q.completeObjective('mq1_tracks', 0);
  p.wait(40);                            // the first fight
  assert.ok(!w.events.some((e) => e[0] === 'herald'), 'the first fight is the hunter\'s own: no horn calls her away from it');
  q.completeObjective('mq1_tracks', 0);  // (the wolves down)
  p.walk('lodge');                       // back up to the root on the north shore
  p.walk('reed_turn', 2.2, () => w.events.some((e) => e[0] === 'start'));
  p.wait(40);
  const her = w.events.find((e) => e[0] === 'herald'), start = w.events.find((e) => e[0] === 'start');
  assert.ok(her, 'heralded');
  assert.equal(her[2], 'hp_first_howl');
  assert.ok(start && start[2] === 'hp_first_howl', 'and begun');
  assert.ok(start[1] < 600, `inside ten minutes (began at ${Math.round(start[1])} s)`);
  assert.ok(start[1] - her[1] >= 29, 'seen coming: heralded half a minute before it began');
  assert.ok(w.lines.some((l) => /^Horn to the (north|south|east|west|north-east|north-west|south-east|south-west), \d+ m: Wolves at the Reed Turn/.test(l)), 'a HUD line with the distance and the direction');
  assert.ok(w.herald.mark && w.herald.mark.id === 'hp_first_howl', 'a mark on the map');
  // and the defence runs when the player reaches it
  p.walk('reed_turn');
  p.tick(0.25);
  assert.ok(w.game.happenings.join(), 'the hunter answers the defence prompt');
  p.wait(10);
  assert.equal(w.game.happenings.defense.running, true, 'the waves come');
});

test('a player who dawdles at the lodge still meets it before ten minutes are up', async () => {
  const w = await newGame(), p = walker(w);
  p.at('lodge');
  p.wait(600);
  const start = w.events.find((e) => e[0] === 'start' && e[2] === 'hp_first_howl');
  assert.ok(start && start[1] < 600, `began at ${start && Math.round(start[1])} s`);
});

test('every happening is heralded before it starts, and a lost one scars its place', async () => {
  const w = await newGame(), p = walker(w), hp = w.game.happenings;
  w.herald.firstAt = 0;                                   // the first one is not wanted here
  for (let i = 0; i < 4; i++) w.game.quests.completeObjective('mq1_tracks', 0);   // past the first fight: none comes by chance before it
  w.game.player.level = 2;
  p.at('dock');
  p.wait(60);
  const her = w.events.find((e) => e[0] === 'herald'), start = w.events.find((e) => e[0] === 'start');
  assert.ok(her && her[2] === 'hp_dock_howl', 'the dock\'s howl is heralded');
  assert.ok(!start || start[1] - her[1] >= 29, 'and only begins half a minute later');
  p.wait(40);
  assert.ok(hp.active && hp.active.id === 'hp_dock_howl');
  // walk away from it: it is lost, and the dock keeps the mark of it
  p.at('mill');
  p.wait(30);
  assert.equal(hp.active, null);
  assert.ok(hp.scars.has('hp_dock_howl'));
  const { coldFires, scarsOf } = await load('/src/game/life/scars.ts');
  assert.equal(scarsOf(hp.scars)[0].loc, 'dock');
  assert.equal(coldFires(hp.scars).size, 0);
  assert.deepEqual(hp.toJSON().scars, ['hp_dock_howl'], 'saved with the game');
});

test('the shutter and cart events require the surface and break on different conditions', async () => {
  const {Game}=await load('/src/game/game.ts'), {EventBus}=await load('/src/game/events.ts');
  const {HAPPENINGS}=await load('/src/game/data/index.ts'), {cartRoadLength}=await load('/src/game/roadcart.ts');
  const bus=new EventBus(),g=new Game({bus,persist:false});g.newGame(false);
  const hp=g.happenings, gate=HAPPENINGS.findIndex(h=>h.id==='hp_mill_shutters'),cart=HAPPENINGS.findIndex(h=>h.id==='hp_road_cart');
  hp.surfaceOpen=()=>false;assert.equal(hp.begin(gate),false);
  hp.surfaceOpen=()=>true;bus.emit('bossStart',{boss:'bs_king'});assert.equal(hp.begin(cart),false);
  bus.emit('bossEnd',{boss:'bs_king',win:false});assert.ok(hp.begin(gate));
  for(let i=0;i<3;i++)g.quests.interact('mill_shutters');
  const look=()=>({x:-54,y:0,z:121});hp.update(.1,look(),look);assert.ok(g.quests.isDone('hq_mill_shutters'));
  assert.ok(hp.begin(cart));hp.update(2,{x:0,y:0,z:0},look);assert.equal(hp.cartMetres,0);
  for(let i=0;i<480&&hp.active;i++)hp.update(.2,{...hp.wagon,y:0},look);
  assert.equal(hp.cartMetres,cartRoadLength);assert.ok(g.quests.isDone('hq_road_cart'));g.dispose();
});
