// The hunter's hobbies as rules and saved state (lane V, src/game/hobby): gathering, the bench,
// weapon work and loads, hidden caches and rumours, the puzzles' state machines, and the vendors'
// stock by level band, the day's rares and buy-back. Pure: no world, no browser.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

async function setup() {
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const D = await load('/src/game/hobby/data.ts');
  const bus = new EventBus();
  const game = new Game({ bus, persist: false });
  game.newGame(false);
  return { game, bus, h: game.hobby, p: game.player, D };
}

test('every hobby definition names things that exist', async () => {
  const D = await load('/src/game/hobby/data.ts');
  const { ITEMS, NPCS, WEAPONS } = await load('/src/game/data/index.ts');
  const { SHOPS, priceOf } = await load('/src/game/hobby/shop.ts');
  const { rumourProblems } = await load('/src/game/hobby/hobby.ts');
  for (const k of Object.values(D.NODE_KINDS)) {
    assert.ok(ITEMS[k.item], k.id + ' item');
    if (k.bonus) assert.ok(ITEMS[k.bonus.item], k.id + ' bonus');
    assert.ok(k.yield[0] >= 1 && k.yield[1] >= k.yield[0] && k.respawn >= 120, k.id + ' yield and respawn');
  }
  const thing = (id) => (id.startsWith('recipe:') ? !!D.RECIPE_BY_ID[id.slice(7)] : !!ITEMS[id]);
  for (const r of D.RECIPES) {
    for (const [id, n] of r.needs) assert.ok(ITEMS[id] && n > 0, `${r.id} needs ${id}`);
    assert.ok('load' in r.makes ? D.LOADS[r.makes.load] : ITEMS[r.makes.item], r.id + ' makes');
    assert.ok(r.known || r.learn, r.id + ' says where it is learned');
    assert.ok(r.benches.length, r.id + ' bench');
  }
  for (const u of D.UPGRADES) for (const [id] of u.needs) assert.ok(ITEMS[id], 'upgrade needs ' + id);
  assert.deepEqual(rumourProblems(), []);
  for (const c of D.CACHES) { assert.ok(thing(c.item), c.id + ' pays ' + c.item); assert.ok(c.coins > 0 && c.rumour.text.length > 20); }
  for (const p of D.PUZZLES) for (const it of p.reward.items) assert.ok(thing(it), p.id + ' pays ' + it);
  // every learnable recipe can be learned somewhere: a cache, a puzzle or a shop
  const taught = new Set([...D.CACHES.map((c) => c.item), ...D.PUZZLES.flatMap((p) => p.reward.items), ...Object.values(SHOPS).flatMap((s) => [...s.stock, ...s.rares].map((e) => e.id))]);
  for (const r of D.RECIPES) if (!r.known) assert.ok(taught.has('recipe:' + r.id), r.id + ' is taught somewhere');
  // every shop: a vendor npc, everything in it for sale at a price
  for (const s of Object.values(SHOPS)) {
    assert.ok(NPCS[s.npc]?.vendor?.length, s.npc + ' is a vendor');
    for (const e of [...s.stock, ...s.rares]) assert.ok(thing(e.id) && priceOf(e.id) > 0, `${s.npc} sells ${e.id}`);
  }
  for (const n of Object.values(NPCS)) if (n.vendor?.length) assert.ok(SHOPS[n.id], n.id + ' has a shop');
  assert.ok(Object.keys(WEAPONS).length > 0);
  // counts the brief asks for
  for (const realm of ['forest', 'mines', 'canopy', 'heartwood']) {
    assert.equal(D.CACHES.filter((c) => c.realm === realm).length, 6, realm + ' caches');
    assert.equal(D.PUZZLES.filter((p) => p.realm === realm).length, 1, realm + ' puzzle');
  }
});

test('a harvest gives its yield, rests the node, and is the same every time', async () => {
  const { h, p, D } = await setup();
  const node = { id: 'node:forest:test:0', kind: 'herb' };
  const before = p.count('m_sage'), xp0 = p.xp;
  const got = h.harvest(node, 10, p);
  assert.equal(got[0].item, 'm_sage');
  assert.ok(got[0].n >= 1 && got[0].n <= 3);
  assert.equal(p.count('m_sage'), before + got[0].n);
  assert.ok(p.xp > xp0, 'a little xp');
  assert.ok(!h.ready(node.id, 10 + D.NODE_KINDS.herb.respawn - 1), 'resting');
  assert.deepEqual(h.harvest(node, 20, p), [], 'nothing while it rests');
  assert.ok(h.ready(node.id, 10 + D.NODE_KINDS.herb.respawn), 'back');
  // determinism: a fresh state picking the same node gets the same
  const again = await setup();
  assert.deepEqual(again.h.harvest(node, 10, again.p), got);
  // the bonus comes now and then: over many picks of resin, a few raw amber, never most
  let bonus = 0; const r = { id: 'node:forest:resin:1', kind: 'resin' };
  for (let i = 0; i < 400; i++) { const g = again.h.harvest(r, i * 1000, again.p); if (g.length > 1) bonus++; }
  assert.ok(bonus > 5 && bonus < 60, 'bonus ' + bonus);
});

test('the bench: known recipes make things, the rest wait to be learned; loads and upgrades raise damage', async () => {
  const { h, p, D } = await setup();
  const tonic = D.RECIPE_BY_ID.r_tonic, slugs = D.RECIPE_BY_ID.r_brakken_slugs, amber = D.RECIPE_BY_ID.r_amber_loads;
  assert.match(h.whyNot(tonic, 'lodge', p), /Needs/);
  p.give('m_sage', 2); p.give('m_resin', 1);
  assert.equal(h.whyNot(tonic, 'lodge', p), null);
  const t0 = p.count('tonic');
  assert.ok(h.craft(tonic, 'lodge', p));
  assert.equal(p.count('tonic'), t0 + 2);
  assert.equal(p.count('m_sage'), 0);
  assert.equal(h.whyNot(slugs, 'forge', p), 'Not learned yet');
  assert.equal(h.whyNot(D.RECIPE_BY_ID.r_stonebrew, 'lodge', p), 'Not at this bench');
  // a load: the next shots hit harder, then it is spent
  p.give('m_resin', 3); p.give('m_raw_amber', 1);
  assert.ok(h.craft(amber, 'lodge', p));
  assert.equal(h.load.left, D.LOADS.amber.shots);
  assert.equal(h.damageMult('revolver'), D.LOADS.amber.mult);
  for (let i = 0; i < D.LOADS.amber.shots; i++) h.spendShot();
  assert.equal(h.load, null);
  assert.equal(h.damageMult('revolver'), 1);
  // an upgrade step at the bench
  const w = [...p.owned][0];
  p.give('m_resin', 4); p.give('m_ore', 2); p.addCoins(60);
  assert.equal(h.whyNotUpgrade(w, 'archive', p).startsWith('Made at'), true);
  assert.equal(h.whyNotUpgrade(w, 'lodge', p), null);
  assert.ok(h.upgrade(w, 'lodge', p));
  assert.equal(h.tier(w), 1);
  assert.ok(Math.abs(h.damageMult(w) - 1.06) < 1e-9);
  assert.match(h.whyNotUpgrade(w, 'lodge', p), /forge/);
});

test('caches pay once, rumours are heard from the people who carry them, recipes in caches are learned', async () => {
  const { game, h, p, D } = await setup();
  const c = D.CACHES.find((x) => x.item.startsWith('recipe:'));
  const coins = p.coins;
  const got = h.openCache(c, p);
  assert.equal(p.coins, coins + c.coins);
  assert.ok(got.some((g) => g.item === c.item));
  assert.ok(h.knows(c.item.slice(7)));
  assert.deepEqual(h.openCache(c, p), [], 'only once');
  const item = D.CACHES.find((x) => !x.item.startsWith('recipe:'));
  const n0 = p.count(item.item); h.openCache(item, p); assert.equal(p.count(item.item), n0 + 1);
  // talking with someone: they say the rumour after their own lines, once, and it is kept
  const told = D.CACHES.find((x) => !h.caches.has(x.id) && x.rumour.npc === 'huntmaster');
  const lines = game.talk('huntmaster');
  assert.ok(lines.some((l) => l.text === told.rumour.text), 'the huntmaster tells it');
  assert.ok(h.heard.has(told.id));
  assert.ok(!game.talk('huntmaster').some((l) => l.text === told.rumour.text), 'only once');
  const teller = D.CACHES.find((x) => !h.caches.has(x.id) && !h.heard.has(x.id)).rumour.npc;
  const heard = h.talked(teller);
  assert.ok(heard.length >= 1 && heard.every((x) => x.rumour.npc === teller));
  assert.deepEqual(h.talked(teller), []);
});

test('the puzzles: each is solved by its note\'s answer, a wrong order starts again, a solved one stays solved', async () => {
  const D = await load('/src/game/hobby/data.ts');
  const P = await load('/src/game/hobby/puzzles.ts');
  for (const def of D.PUZZLES) {
    const st = P.freshPuzzle(def);
    assert.ok(!P.solved(def, st), def.id + ' not solved at the start');
    let last;
    if (def.kind === 'turn') {
      const n = def.faces.length;
      for (let i = 0; i < def.pieces.length; i++) while (st.s[i] !== def.target[i]) last = P.press(def, st, i);
      assert.equal(def.faceAt?.length ?? n, n);
      // the note names every face the answer needs (by its landmark or its word)
      const text = def.note.lines.map((l) => l.text).join(' ').toLowerCase();
      if (def.id === 'pz_rings') for (const t of def.target) assert.ok(text.includes(def.faces[t].replace('the ', '')), def.faces[t]);
    } else {
      // a wrong first press resets
      const wrong = def.target.findIndex((_, i) => i !== def.target[0]) >= 0 ? def.pieces.findIndex((_, i) => i !== def.target[0]) : -1;
      assert.equal(P.press(def, st, wrong), 'reset');
      assert.deepEqual(st.s, st.s.map(() => 0));
      for (const i of def.target) last = P.press(def, st, i);
      // the note gives the pieces in the right order
      const text = def.note.lines.map((l) => l.text).join(' ').toLowerCase();
      const at = def.target.map((i) => text.indexOf(def.pieces[i].split(' ')[0].toLowerCase()));
      assert.ok(at.every((x) => x >= 0) && at.every((x, k) => k === 0 || x > at[k - 1]), def.id + ' note order ' + at);
    }
    assert.equal(last, 'solved', def.id);
    assert.ok(st.done);
    assert.equal(P.press(def, st, 0), 'locked');
    // a save keeps it; junk starts afresh; a 'done' that does not match is mended
    assert.deepEqual(P.parsePuzzle(def, JSON.parse(JSON.stringify(st))), st);
    assert.deepEqual(P.parsePuzzle(def, 'junk'), P.freshPuzzle(def));
    assert.ok(P.solved(def, P.parsePuzzle(def, { s: P.freshPuzzle(def).s, done: true })));
  }
});

test('a solved puzzle pays its chest once, with xp for the solving', async () => {
  const { h, p, D } = await setup();
  const def = D.PUZZLE_BY_ID.pz_valves, xp0 = p.xp;
  assert.deepEqual(h.openPuzzle(def.id, p), [], 'shut until solved');
  for (const i of def.target) h.pressPiece(def.id, i, p);
  assert.ok(h.puzzle(def.id).done && p.xp > xp0);
  const coins = p.coins, got = h.openPuzzle(def.id, p);
  assert.equal(p.coins, coins + def.reward.coins);
  assert.ok(h.knows('r_thane_cog'));
  assert.ok(got.length >= 2);
  assert.deepEqual(h.openPuzzle(def.id, p), []);
});

test('vendors: stock grows with level, two rares change each day, a recipe page teaches, the last sold can be bought back', async () => {
  const { h, p } = await setup();
  const S = await load('/src/game/hobby/shop.ts');
  const low = S.stockFor('smith', 1, 0).map((r) => r.id), high = S.stockFor('smith', 12, 0).map((r) => r.id);
  assert.ok(high.length > low.length, 'more at a higher level');
  assert.ok(!low.includes('ch_thane_cog') && high.includes('ch_thane_cog'));
  const qm = S.stockFor('quartermaster', 1, 0).map((r) => r.id), qm12 = S.stockFor('quartermaster', 12, 0).map((r) => r.id);
  assert.ok(qm.includes('m_sage') && !qm12.includes('m_sage'), 'the lodge stops selling sage to a veteran');
  // rares: two, deterministic, and they change over days
  const days = new Set(); for (let d = 0; d < 10; d++) { const r = S.raresFor('archivist', 14, d); assert.equal(r.length, 2); assert.deepEqual(S.raresFor('archivist', 14, d), r); days.add(r.join()); }
  assert.ok(days.size >= 3, 'rares rotate: ' + days.size);
  for (const r of S.stockFor('archivist', 14, 3)) if (r.rare) assert.equal(r.price, Math.ceil(S.priceOf(r.id) * S.RARE_MARKUP));
  assert.equal(S.dayOf(S.DAY_SECONDS * 2.5), 2);
  // buy a recipe page
  p.addCoins(1000);
  const row = S.stockFor('quartermaster', 1, 0).find((r) => r.id === 'recipe:r_sage_sachet');
  assert.ok(h.buy(row.id, row.price, p));
  assert.ok(h.knows('r_sage_sachet'));
  assert.ok(!h.buy(row.id, row.price, p), 'not twice');
  // sell, then buy back at the price it fetched
  p.give('ch_wolf_fang', 1);
  const fetched = p.sellPrice('ch_wolf_fang'), c0 = p.coins;
  assert.ok(h.sell('ch_wolf_fang', p));
  assert.equal(p.coins, c0 + fetched);
  assert.equal(h.buyback[0].item, 'ch_wolf_fang');
  assert.ok(h.buyBack(0, p));
  assert.equal(p.coins, c0);
  assert.equal(p.count('ch_wolf_fang'), 1);
  assert.equal(h.buyback.length, 0);
  for (let i = 0; i < 12; i++) { p.give('m_sage', 1); h.sell('m_sage', p); }
  assert.equal(h.buyback.length, S.BUYBACK_SLOTS);
});

test('the hobbies save and load; an old save without them loads fresh; junk is dropped', async () => {
  const { game, h, p, D } = await setup();
  const { parseSave } = await load('/src/game/save.ts');
  h.harvest({ id: 'node:mines:crawl:1', kind: 'ore' }, 5, p);
  h.openCache(D.CACHES[0], p); h.talked(D.CACHES[7].rumour.npc); h.readNote('pz_stones');
  h.pressPiece('pz_lanterns', 0, p); h.learn('r_brakken_slugs');
  p.give('m_resin', 3); p.give('m_raw_amber', 1); h.craft(D.RECIPE_BY_ID.r_amber_loads, 'lodge', p); h.spendShot();
  p.give('ch_wolf_fang', 1); h.sell('ch_wolf_fang', p);
  const snap = JSON.parse(JSON.stringify(game.snapshot()));
  const want = h.toJSON();
  game.newGame(false);
  assert.equal(game.hobby.caches.size, 0, 'a new game starts empty');
  game.restore(parseSave(snap));
  assert.deepEqual(game.hobby.toJSON(), want);
  assert.equal(game.hobby.load.left, D.LOADS.amber.shots - 1);
  // an old save: no hobby field at all
  const old = { ...snap }; delete old.hobby;
  game.restore(parseSave(old));
  const fresh = game.hobby.toJSON();
  assert.equal(fresh.caches.length, 0); assert.equal(fresh.load, null); assert.deepEqual(fresh.nodes, {});
  // junk
  game.restore(parseSave({ ...snap, hobby: { nodes: { a: 'x', b: 4 }, caches: ['cache_nope', D.CACHES[1].id, 3], load: { id: 'gold', left: 9 }, upgrades: { revolver: 99, laser: 1 }, buyback: [['nope', 3], ['ch_wolf_fang', -1], ['tonic', 5]], puzzles: { pz_stones: { s: [9, 9] } } } }));
  const j = game.hobby.toJSON();
  assert.deepEqual(j.nodes, { b: 4 });
  assert.deepEqual(j.caches, [D.CACHES[1].id]);
  assert.equal(j.load, null);
  assert.deepEqual(j.upgrades, { revolver: D.UPGRADES.length });
  assert.deepEqual(j.buyback, [['tonic', 5]]);
  assert.equal(j.puzzles.pz_stones.s.length, 3);
});

test('saved identifiers and partial puzzle states remain playable after restore', async () => {
  const {Hobby} = await load('/src/game/hobby/hobby.ts');
  const {PUZZLES} = await load('/src/game/hobby/data.ts');
  const {press} = await load('/src/game/hobby/puzzles.ts');
  const def = PUZZLES.find(p=>p.kind==='order'), hobby = new Hobby();
  hobby.fromJSON({load:{id:'constructor',left:4},notes:['toString'],
    picked:{constructor:1},made:['constructor'],recipes:['toString'],
    upgrades:{constructor:2},buyback:[['constructor',4]],
    puzzles:{[def.id]:{s:[1,...def.pieces.map(()=>1)],done:false}}});
  assert.equal(hobby.damageMult(null),1);
  const j=hobby.toJSON();
  assert.deepEqual([j.notes,j.made,j.recipes,j.buyback],[[],[],[],[]]);
  assert.deepEqual(j.picked,{}); assert.deepEqual(j.upgrades,{});
  const st=hobby.puzzle(def.id);
  for (const piece of def.target.slice(1)) press(def,st,piece);
  assert.equal(st.done,true);
  const purse={coins:10,addCoins(){assert.fail('invalid purchase charged');}};
  assert.equal(hobby.buy('recipe:removed',5,purse),false);
});

test('full bags leave gatherings and one-time treasure available for another visit', async () => {
  const { h, p, D } = await setup();
  const { INVENTORY_SLOTS } = await load('/src/game/player.ts');
  const cache = D.CACHES.find(c => c.item.startsWith('ch_'));
  const puzzle = D.PUZZLES.find(def => def.reward.items.includes('tonic_resin'));
  const node = { id: 'test:full', kind: 'herb' };
  const { coins, xp } = p;
  p.inventory.length = 0;
  for (let i = 0; i < INVENTORY_SLOTS; i++) p.inventory.push({ item: 'ch_amber_eye', count: 1 });
  h.puzzle(puzzle.id).done = true;
  assert.deepEqual(h.harvest(node, 1, p), []);
  assert.ok(h.ready(node.id, 1));
  assert.deepEqual(h.openCache(cache, p), []);
  assert.ok(!h.caches.has(cache.id));
  p.inventory.pop();
  assert.deepEqual(h.openPuzzle(puzzle.id, p), [], 'two different items compete for one slot');
  assert.ok(!h.puzzle(puzzle.id).opened);
  assert.deepEqual([p.coins, p.xp], [coins, xp]);
  p.inventory.pop();
  assert.ok(h.openPuzzle(puzzle.id, p).length);
  assert.equal(p.count('tonic_resin'), 2);
  assert.deepEqual(h.openPuzzle(puzzle.id, p), []);
  p.inventory.shift();
  assert.ok(h.openCache(cache, p).length);
  assert.deepEqual(h.openCache(cache, p), []);
  p.inventory.shift();
  assert.ok(h.harvest(node, 2, p).length);
});
test('each world puzzle names its last piece and emits one solve and one open at their locations', async () => {
  const {HobbyView} = await load('/src/game/hobby/view.ts');
  const {pieceLabel} = await load('/src/game/hobby/puzzles.ts');
  const {game,bus,h,D}=await setup(), view=Object.create(HobbyView.prototype);
  Object.assign(view,{d:{game,bus},refresh(){},marks(){}});
  const solved=[],opened=[],toasts=[];
  bus.on('puzzleSolved',e=>solved.push(e));bus.on('treasureOpened',e=>opened.push(e));
  bus.on('toast',e=>toasts.push(e.text));
  for(const def of D.PUZZLES){
    const puzzle={def}, spot={x:12,y:3,z:4,puzzle,id:def.id};
    const turn=i=>{view.near={...spot,kind:'piece',piece:i};view.use();};
    if(def.kind==='order')def.target.forEach(turn);
    else for(let i=0;i<def.target.length;i++)while(h.puzzle(def.id).s[i]!==def.target[i])turn(i);
    const st=h.puzzle(def.id),piece=view.near.piece;
    assert.ok(toasts.at(-1).includes(pieceLabel(def,st,piece)),def.name+': '+toasts.at(-1));
    assert.ok(toasts.at(-1).includes('solved'));
    view.use();
    assert.deepEqual(solved.at(-1),{id:def.id,piece,pos:{x:12,y:3,z:4}});
    view.near={...spot,x:15,kind:'chest'};view.use();view.use();
    assert.deepEqual(opened.at(-1),{id:def.id,kind:'chest',pos:{x:15,y:3,z:4}});
  }
  const cache=D.CACHES[0];
  view.near={id:cache.id,kind:'cache',cache:{def:cache},x:-4,y:2,z:7};view.use();view.use();
  assert.deepEqual(opened.at(-1),{id:cache.id,kind:'cache',pos:{x:-4,y:2,z:7}});
  assert.equal(solved.length,4);assert.equal(opened.length,5);
});
test('three level-ten mount pieces spend silver and change only their advertised riding stat',async()=>{
  const {p,h,game}=await setup();
  const {rideStep,HORSE_SPEED}=await load('/src/game/mountlogic.ts');
  const ids=['tack_saddle','tack_reins','tack_shoes'];
  const stock=level=>h.stock('quartermaster',level,0).filter(row=>ids.includes(row.id));
  assert.equal(stock(9).length,0);assert.deepEqual(stock(10).map(r=>r.price),[2000,3200,4800]);
  p.level=10;p.coins=10000;
  for(const [i,row] of stock(10).entries()){
    assert.ok(h.buy(row.id,row.price,p));
    assert.ok(p.equipCharm(i,row.id));
  }
  assert.equal(p.coins,0);
  const ride=(speed,yaw,tack)=>rideStep(speed,0,yaw,1,true,0,0,true,.1,HORSE_SPEED,tack);
  assert.ok(ride(0,0,p.tack).speed>ride(0,0).speed);
  assert.ok(ride(6,2,p.tack).turn>ride(6,2).turn);
  assert.ok(ride(10,0,p.tack).target>ride(10,0).target);
  const snap=game.snapshot();game.restore(snap);
  assert.deepEqual(p.charms,ids);
  assert.equal(p.tack.gallop,.15);
  p.equipCharm(0,null);assert.equal(p.tack.gallop,0);
});
