// Towns with people in them (lane R4-C): every person the game lets you talk to can be walked to from
// their settlement's arrival point; each hub holds eight people or more with days of their own (two
// idles at home, a task loop of stops joined by paths), keeps four or more out on their loops at any
// moment, and meets a player who walks up at home, facing them. The walk grids are baked from the real
// colliders (tests/hubworld.mjs).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { hubWorld, along } from './hubworld.mjs';

after(unload);

/** Talk range (src/game/director.ts REACH.npc), less a margin for the player's own step. */
const TALK = 3.4 - 0.25;

/** Can a player walk from the arrival point to talk range of a person standing at p? */
function reach(g, from, p) {
  g.bakeNow((from.x + p.x) / 2, (from.z + p.z) / 2, Math.hypot(from.x - p.x, from.z - p.z) / 2 + 20);
  const cells = [];
  for (let dz = -TALK; dz <= TALK; dz += 0.5) for (let dx = -TALK; dx <= TALK; dx += 0.5) {
    const x = p.x + dx, z = p.z + dz;
    if (!g.fits(x, z, 0.3)) continue;
    const d = Math.hypot(dx, g.height(x, z) - p.y, dz);
    if (d <= TALK) cells.push([d, x, z]);
  }
  cells.sort((a, b) => a[0] - b[0]);
  for (const [, x, z] of cells.slice(0, 12)) { const path = g.path(from.x, from.z, x, z, 0.3, 1.5); if (path) return path; }
  return null;
}

test('every person the game lets you talk to can be walked to from their settlement\'s arrival point', async () => {
  const W = await hubWorld();
  const bad = [], ok = [], waded = [];
  for (const n of Object.values(W.data.NPCS)) {
    const p = W.home(n.id); assert.ok(p, `${n.id}: placed`);
    const from = W.arrival(n.loc); if (!from) { bad.push(`${n.id} (${n.loc}): no arrival point`); continue; }
    const path = reach(W.playerGridOf(n.loc), from, p);
    if (!path) bad.push(`${n.name} (${n.loc}) at ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}: no walk from ${from.x.toFixed(1)}, ${from.z.toFixed(1)} to talk range`);
    else {
      ok.push(n.id);
      // a walk through the river (a player wades and swims; townsfolk do not)
      if (W.locs.loc(n.loc).realm === 'forest' && [...along(path)].some(([x, z]) => W.L.waterLevel(x, z) > W.L.groundHeight(x, z) + 0.3)) waded.push(n.id);
    }
  }
  if (process.env.REACH_LOG) console.log(ok.length, 'reached;', bad, 'waded:', waded);
  assert.deepEqual(bad, []);
  // only Jory, across the river from the old bridge's road, is reached by wading
  assert.deepEqual(waded, ['jory']);
  assert.ok(ok.length >= 29 + 13, `${ok.length} people reached`);
});

test('Agnes Pell stands on the mill yard floor, off the river bank\'s edge', async () => {
  const W = await hubWorld();
  const p = W.home('miller'), g = W.gridOf('mill'); g.bakeNow(p.x, p.z, 8);
  let worst = 0;
  for (let a = 0; a < 6.283; a += 0.39) for (const r of [1, 2, 3]) worst = Math.max(worst, Math.abs(W.L.groundHeight(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r) - p.y));
  assert.ok(worst < 0.4, `the ground within 3 m of her is level (${worst.toFixed(2)} m off)`);
  assert.ok(g.fits(p.x, p.z, 0.35), 'room to stand');
});

test('each hub has eight people or more with two idles and a task loop of stops a path joins, near home', async () => {
  const W = await hubWorld();
  const { planned } = await load('/src/game/life/life.ts');
  const { pathLen } = await load('/src/game/life/town.ts');
  const own = {};
  for (const hub of Object.values(W.HUBS)) {
    const g = W.gridOf(hub.loc), [cx, cz] = hub.centre;
    g.bakeNow(cx, cz, 45);
    const kept = [], fell = [];
    for (const plan of hub.plans) {
      const n = W.data.NPCS[plan.id]; assert.ok(n, `${plan.id}: a person`); assert.equal(n.loc, hub.loc, `${plan.id} lives at ${hub.loc}`);
      const h = W.home(plan.id); assert.ok(Math.hypot(h.x - cx, h.z - cz) < 40, `${plan.id}: home within 40 m of the centre`);
      assert.notEqual(plan.idles[0], plan.idles[1], `${plan.id}: two different idles`);
      const d = planned(hub, plan, { ref: plan.id, pos: h }, g);
      if (!d) { fell.push(plan.id); continue; }
      assert.ok(d.posts.length >= 2, `${plan.id}: a loop`);
      for (let i = 1; i < d.posts.length; i++) {
        const q = d.posts[i], p = d.posts[i - 1];
        assert.ok(Math.hypot(q.x - h.x, q.z - h.z) < 30, `${plan.id}: stop ${q.task} within 30 m of home`);
        const way = g.path(p.x, p.z, q.x, q.z, 0.3, 1); assert.ok(way, `${plan.id}: a way from ${p.task} to ${q.task}`);
        assert.ok(pathLen(way) < 70, `${plan.id}: ${q.task} a short walk`);
      }
      kept.push(plan.id);
    }
    own[hub.id] = { kept: kept.length, fell };
    assert.ok(kept.length >= 8, `${hub.id}: ${kept.length} people on planned loops (fell back: ${fell})`);
  }
  if (process.env.REACH_LOG) console.log(own);
  // every hub person plans their own loop (none falls back to the game's own rounds)
  for (const h of Object.values(own)) assert.deepEqual(h.fell, []);
});

test('the Market Hall\'s middle stands as the placement list says, solid, and the hall\'s people work round it', async () => {
  const W = await hubWorld();
  const { HALL_BUILT } = await load('/src/world/mines.ts');
  const { HALL_MIDDLE } = await load('/src/game/life/hubs.ts');
  const { planned } = await load('/src/game/life/life.ts');
  // every piece built (none left out for a way through, a stall, a pole or uneven floor)
  assert.deepEqual(HALL_BUILT.filter((q) => q.left).map((q) => `${q.kind} ${q.x},${q.z}: ${q.left}`), []);
  assert.equal(HALL_BUILT.length, HALL_MIDDLE.length);
  // solid: nobody's path crosses a piece's middle
  const hub = W.HUBS.market, g = W.gridOf('market'); g.bakeNow(62, -18, 32);
  const inside = (x, z) => HALL_MIDDLE.some((q) => Math.hypot(q.x - x, q.z - z) < Math.min(q.size[0], q.size[1]) / 2 - 0.1);
  let through = 0, cross = 0;
  for (const plan of hub.plans) {
    const d = planned(hub, plan, { ref: plan.id, pos: W.home(plan.id) }, g); assert.ok(d, plan.id);
    if (d.posts.some((q) => HALL_MIDDLE.some((m) => Math.hypot(m.x - q.x, m.z - q.z) < 3.2))) through++;
    for (let i = 0; i < d.posts.length; i++) {
      const a = d.posts[i], b = d.posts[(i + 1) % d.posts.length], way = g.path(a.x, a.z, b.x, b.z, 0.3, 1);
      for (const [x, z] of along(way)) if (inside(x, z)) cross++;
    }
  }
  assert.equal(cross, 0, 'no way runs through a piece');
  assert.ok(through >= 6, `${through} of the hall's people have a stop at a piece of its middle`);
});

const T = () => load('/src/game/life/town.ts');
const far = { x: 1e4, z: 1e4 };
const ctx = (o = {}) => ({ player: far, threats: [], business: new Set(), people: [], ...o });
const run = (town, secs, c, each) => { for (let t = 0; t < secs; t += 1 / 20) { town.tick(1 / 20, typeof c === 'function' ? c(t) : c); each?.(t); } };
/** a hub of n people in a row 4 m apart, each with home and two stops, as ./hubs.ts plans them */
const hubOf = (n, want) => Array.from({ length: n }, (_, i) => {
  const x = i * 4, z = 0;
  return { id: 'p' + i, home: { x, z }, idles: ['lean', 'bench'], group: 'h', want, posts: [
    { x, z, task: 'home', dur: [10, 22] },
    { x: x - 1.5, z: 5, task: 'sweep', dur: [2, 3], act: 'sweep', sweep: true },
    { x: x + 1.5, z: 7, task: 'store', dur: [4, 6], act: 'bench', carry: true, fx: x + 1.5, fz: 9 },
  ] };
});

test('a hub keeps its share of people out on their task loops at every moment, and they idle two ways at home', async () => {
  const { Town } = await T();
  const town = new Town(hubOf(9, 5), 3, null, undefined, true);
  let least = 99, most = 0; const acts = new Map(), out = new Set();
  run(town, 600, ctx(), () => {
    const n = town.folk.filter((f) => town.looping(f.id)).length;
    least = Math.min(least, n); most = Math.max(most, n);
    for (const f of town.folk) {
      if (town.looping(f.id)) out.add(f.id);
      if (f.post === 0 && f.target === 0 && f.act) { const s = acts.get(f.id) ?? new Set(); s.add(f.act); acts.set(f.id, s); }
    }
  });
  assert.ok(least >= 5, `at least 5 of 9 out at every moment (fewest ${least})`);
  assert.ok(most >= 5, `${most} at most`);
  assert.equal(out.size, 9, 'everyone takes a turn');
  for (const [id, s] of acts) assert.deepEqual([...s].sort(), ['bench', 'lean'], `${id}: both idles at home`);
  assert.equal(acts.size, 9);
});

test('on a loop they carry from a store and sweep on the way to a patch, slowly', async () => {
  const { Town, WALK } = await T();
  const town = new Town(hubOf(1, 1), 1, null, undefined, true), f = town.folk[0];
  let carried = false, swept = false, sweepTop = 0, wrong = 0;
  run(town, 200, ctx(), () => {
    if (f.speed > 0 && f.act === 'carry') { carried = true; if (f.target === 2) wrong++; }
    if (f.speed > 0 && f.act === 'sweep') { swept = true; sweepTop = Math.max(sweepTop, f.speed); }
  });
  assert.ok(carried, 'carries away from the store'); assert.ok(swept, 'sweeps toward the patch');
  assert.equal(wrong, 0, 'carries from the store, never to it');
  assert.ok(sweepTop <= WALK * 0.5, `sweeps slowly (${sweepTop.toFixed(2)} m/s)`);
});

test('a player walking up to someone on their loop finds them back at their post, facing the player', async () => {
  const { Town, MEET_R } = await T();
  for (const stop of [1, 2]) {
    const town = new Town(hubOf(1, 1), 1, null, undefined, true), f = town.folk[0];
    // out to the stop and working there
    let guard = 0;
    while (!(f.post === stop && f.target === stop && f.speed === 0) && guard++ < 20 * 300) town.tick(1 / 20, ctx());
    assert.equal(f.post, stop, 'at the stop');
    // the player comes up on the far side of home from the stop, to 4 m from home (5 to 8 m from them)
    const player = { x: 0, z: -4 };
    assert.ok(Math.hypot(player.x - f.x, player.z - f.z) < MEET_R + 6, `${Math.hypot(player.x - f.x, player.z - f.z)}`);
    // the player walks in from 20 m off, then stands
    for (let t = 0; t < 20; t += 1 / 20) { const k = Math.min(1, t / 8); town.tick(1 / 20, ctx({ player: { x: 0, z: -4 - 16 * (1 - k) }, people: [{ x: 0, z: -4 - 16 * (1 - k), r: 0.3 }] })); }
    assert.ok(Math.hypot(f.x, f.z) < 0.4, `back at the post (${f.x.toFixed(2)}, ${f.z.toFixed(2)})`);
    const want = Math.atan2(player.x - f.x, player.z - f.z), off = Math.abs(Math.atan2(Math.sin(f.yaw - want), Math.cos(f.yaw - want)));
    assert.ok(off < 0.2, `facing the player (${off.toFixed(2)} rad off)`);
    assert.equal(f.speed, 0); assert.equal(f.pose, 'look');
    assert.equal(town.looping(f.id), false, 'off their loop while the player is there');
    // and back to their day once the player walks off
    let away = false;
    run(town, 60, ctx(), () => { if (town.looping(f.id)) away = true; });
    assert.ok(away, 'back on their loop once the player has gone');
  }
});

test('on their loops nobody walks through another person', async () => {
  const { Town } = await T();
  // nine people whose loops cross: everyone's stops sit in the middle of the row
  const defs = hubOf(9, 6).map((d, i) => ({ ...d, posts: [d.posts[0], { ...d.posts[1], x: 16 - (i - 4) * 0.9, z: 6 }, { ...d.posts[2], x: 16 + (i - 4) * 1.2, z: 3 }] }));
  const town = new Town(defs, 5, null, undefined, true);
  let close = 9;
  run(town, 300, ctx(), () => {
    for (let i = 0; i < town.folk.length; i++) for (let j = i + 1; j < town.folk.length; j++) {
      const a = town.folk[i], b = town.folk[j]; close = Math.min(close, Math.hypot(a.x - b.x, a.z - b.z));
    }
  });
  assert.ok(close >= 0.45, `the nearest two people came within ${close.toFixed(2)} m`);
});

test('between horn calls two or three lodge hunters are home; the player by the fire sees one go by the road and come back', async () => {
  const H = await load('/src/game/life/hunters.ts');
  const { places } = await load('/src/game/life/places.ts');
  const fire = places().find((q) => q.kind === 'fire' && q.ref === 'lodge');
  const player = { x: fire.x + 9, z: fire.z + 8 };
  for (const seed of [1, 2, 3]) {
    const sim = new H.HunterSim({ seed, start: player });
    const atFire = () => sim.keepers('lodge').filter((h) => !h.leg.pts && Math.hypot(h.x - fire.x, h.z - fire.z) < 12).length;
    const tick = (secs, each) => { for (let t = 0; t < secs; t += 1 / 10) { sim.tick(1 / 10, player); each?.(); } };
    // a quiet spell: two or three at home at every moment after the first minute
    let lo = 9, hi = 0;
    tick(60); tick(240, () => { const n = atFire(); lo = Math.min(lo, n); hi = Math.max(hi, n); });
    assert.ok(lo >= 2 && hi <= 3, `seed ${seed}: ${lo} to ${hi} at the lodge's fire between calls`);
    // a horn call 220 m off: one of those at the fire goes, by the road
    const before = new Set(sim.keepers('lodge').map((h) => h.def.id));
    const went = sim.answer('call', fire.x + 160, fire.z - 150, 3).map((a) => a.id);
    const k = sim.hunters.find((h) => went.includes(h.def.id) && before.has(h.def.id));
    assert.ok(k, `seed ${seed}: a lodge keeper answers (${went})`);
    assert.ok(k.leg.pts && k.leg.pts.length > 2, 'by the road');
    // off out of the yard while the player watches
    tick(20);
    assert.ok(Math.hypot(k.x - fire.x, k.z - fire.z) > 20, `seed ${seed}: ${k.def.id} has left the yard`);
    // the call ends: home again, to the fire
    tick(120); sim.release('call');
    assert.ok(sim.atHome(k), `seed ${seed}: ${k.def.id} heads home`);
    let back = false; tick(400, () => { if (!k.leg.pts && Math.hypot(k.x - fire.x, k.z - fire.z) < 12) back = true; });
    assert.ok(back, `seed ${seed}: ${k.def.id} is back at the lodge's fire`);
    // and the yard is two or three again
    const n = atFire(); assert.ok(n >= 2 && n <= 3, `seed ${seed}: ${n} at the fire after the call`);
    assert.equal(sim.pops, 0, 'nobody popped in or out');
  }
});
