import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

async function camp() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { parseSave } = await load('/src/game/save.ts');
  const { routeLine } = await load('/src/ui/expeditionui.ts');
  const bus = new EventBus(), game = new Game({ bus, persist: false });
  game.newGame(false);
  game.player.level = 15;
  return { bus, game, e:game.expeditions, player:game.player, line:() => routeLine(game),
    resume:() => game.restore(parseSave(JSON.parse(JSON.stringify(game.snapshot())))) };
}

test('six trails each pay once after a clean run, repeated falls, and a clean replay with full bags', async () => {
  const { CAREERS, POSTINGS } = await load('/src/game/expeditions.ts');
  const { ITEMS } = await load('/src/game/data/items.ts');
  for (const id of CAREERS) for (const variant of [0, 1]) {
    const { game, e, player, bus, resume } = await camp();
    player.addItem('ch_wolf_fang', player.room('ch_wolf_fang'));
    const bag = JSON.stringify(player.inventory);
    const supply = POSTINGS[id].supply;
    assert.equal(player.room(supply), 0);
    const payments = [];
    bus.on('coins', ({amount}) => payments.push(amount));
    for (const clean of [true, false, true]) {
      const coins = player.coins;
      assert.ok(e.start(id, variant));
      if (!clean) {
        for (let i=0; i<2; i++) {
          player.update(30);
          player.damage(100000, undefined, 'wolf');
          assert.ok(player.dead);
          assert.equal(e.use(e.marker), false);
          game.respawn();
          resume();
          assert.equal(e.run.clean, false);
        }
      }
      for (const site of POSTINGS[id].trails[variant].stops) {
        assert.equal(e.marker, site);
        if (e.stalking) e.watch(2.5, false, false, true);
        else {
          if (id === 'guide') e.follow(3, false);
          if (id === 'keeper') e.tick(2);
          assert.ok(e.use(site));
        }
      }
      const expected = (clean ? 270 : 180) + ITEMS[supply].value;
      assert.equal(e.run, null);
      assert.equal(e.history[id].master, 1 << variant);
      resume();
      e.watch(3, false, false, true);
      assert.equal(e.use(POSTINGS[id].trails[variant].stops.at(-1)), false);
      assert.deepEqual(payments.splice(0), [expected]);
      assert.equal(player.coins, coins + expected);
      assert.equal(JSON.stringify(player.inventory), bag);
    }
    assert.equal(e.history[id].runs, 3);
  }
});

test('a cart ride costs escort mastery only after both lamps join the ranger', async () => {
  const {e, bus, player, resume} = await camp();
  const coins = player.coins;
  e.start('guide', 0);
  const ride = () => bus.emit('rideStart', { ride:'cart_glimmer' });
  ride();
  assert.ok(e.run.clean);
  assert.ok(e.use(e.marker));
  resume();
  assert.ok(e.run.clean);
  assert.equal(e.partyReady, false);
  e.follow(3, false);
  ride(); ride();
  resume();
  assert.equal(e.run.clean, false);
  for (const site of ['market','gatehall','gate']) {
    e.follow(3, false);
    assert.ok(e.use(site));
  }
  assert.equal(player.coins, coins + 180);
  assert.equal(e.history.guide.master, 0);
});

test('a saved star teaches both trails, a base clear alone teaches neither, readings need live samples', async () => {
  const {e, resume, line} = await camp();
  const history = {tracker:{runs:1, trails:2, master:2}, guide:{runs:1, trails:1, master:1}, keeper:{runs:1, trails:1, master:0}};
  e.fromJSON({history});
  e.start('tracker', 0);
  e.use(e.marker); e.use(e.marker);
  e.siteDistance=24.1;
  assert.match(line(),/Close to 24 m/);
  e.siteDistance=6;
  assert.match(line(),/Snowtip 6 m/);
  e.siteDistance=5.9;
  assert.match(line(),/Back off/);
  resume();
  assert.equal(e.siteDistance,undefined);
  assert.doesNotMatch(line(),/Back off/);
  e.cancel();
  e.start('guide', 1);
  e.use(e.marker);
  assert.doesNotMatch(line(),/Last lamp|Infinity/);
  e.follow(13,false);
  assert.match(line(),/Last lamp 13 m .* Stop/);
  assert.ok(e.run.clean);
  e.cancel();
  e.start('keeper', 0);
  e.siteDistance=3;
  assert.doesNotMatch(line(),/Green lasts/);
  assert.equal(e.springAction, 'Wait for green');
  for (const site of e.trail.stops) { e.tick(2); e.use(site); }
  resume();
  e.start('keeper', 1);
  e.siteDistance=3;
  assert.match(line(),/Green lasts 1.8 s/);
  assert.equal(e.springAction, 'Green in 1.8 s');
  e.tick(1.8);
  assert.equal(e.springAction, 'Wake the root • 1.8 s');
  assert.ok(e.use(e.marker));
  assert.doesNotMatch(line(),/Green lasts/);
  e.siteDistance=3;
  assert.match(line(),/Green lasts 1.64 s/);
  assert.equal(e.springAction, 'Green in 1.7 s');
});

test('eight clean clears from an empty purse buy a working Courier Saddle, seven cannot', async () => {
  const {game, player, e, resume} = await camp();
  player.coins = 0;
  const saddle = game.hobby.stock('quartermaster', player.level, 0).find(row => row.id === 'tack_saddle');
  assert.equal(saddle.price, 2000);
  for (let trip = 0; trip < 8; trip++) {
    assert.ok(e.start('tracker', trip % 2));
    assert.ok(e.use(e.marker));
    assert.ok(e.use(e.marker));
    e.watch(2.5, false, false, true);
    if (trip === 6) assert.equal(game.hobby.buy(saddle.id, saddle.price, player), false);
  }
  assert.equal(player.coins, 2160);
  assert.ok(game.hobby.buy(saddle.id, saddle.price, player));
  assert.ok(player.equipCharm(0, saddle.id));
  resume();
  assert.equal(player.coins, 160);
  assert.equal(player.tack.gallop, .15);
});
