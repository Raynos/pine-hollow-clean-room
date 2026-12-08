// The save never strands the hunter (docs/SAVES.md): the old builds' saves are dropped, a saved place
// is trusted only in the world it was saved in and only on open ground, every designed respawn is
// open ground, and the unstuck watcher frees a hunter buried, wedged, in a crease, out of the zone,
// fallen through, held under or NaN. All against the zone's real collision world (tests/gameworld.mjs).
import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { gameWorld } from './gameworld.mjs';

after(unload);

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
beforeEach(() => store.clear());

/** What the last shipped V1 build (fa35d80) wrote: raw place, no world stamp, under ph.save.v1. */
const V1_SAVE = '{"v":1,"savedAt":1796764756144,"playTime":0,"player":{"level":2,"xp":30,"hp":112,"coins":0,"inv":[["tonic",3]],"owned":["rifle"],"loadout":["rifle",null,null,null],"active":null,"ammo":{"rifle":5},"charms":[null,null,null],"discovered":[],"safeLoc":"lodge"},"quests":{"active":[{"id":"mq1_tracks","step":0,"have":[0]}],"done":{},"tracked":"mq1_tracks"},"happenings":{"cooldowns":{},"gap":45,"scars":[]},"mounts":[],"collected":[],"finds":[],"sights":[],"defeated":{},"safeLoc":"lodge","settings":{},"charts":{},"at":{"x":-60,"y":1,"z":130,"yaw":0.5}}';
/** In the Market Hall (the mines' settlement), on the floor V2's first pin had and inside a table the hall has had since (docs/SAVES.md audit). */
const IN_TABLE = { x: 50, y: -58.0, z: -28 };

let M = null;
async function mods() {
  if (M) return M;
  const w = await gameWorld();
  // the save listens for the page going away: the stub document and window take the listeners
  globalThis.document.addEventListener ??= () => {};
  globalThis.window.addEventListener ??= () => {};
  M = {
    ...w,
    U: await load('/src/game/unstuck.ts'),
    S: await load('/src/game/save.ts'),
    Game: (await load('/src/game/game.ts')).Game,
    PlayerController: (await load('/src/game/controller.ts')).PlayerController,
    EventBus: (await load('/src/game/events.ts')).EventBus,
    Director: (await load('/src/game/director.ts')).Director,
    EnemySim: (await load('/src/game/ai/sim.ts')).EnemySim,
    SAFE: (await load('/src/game/ai/safe.ts')).SAFE,
    BOSSES: (await load('/src/game/data/enemies.ts')).BOSSES,
    Layer: (await load('/src/core/physics.ts')).Layer,
    THREE: await import('three'),
  };
  return M;
}

/** A game bound to the save slot and the real world, as main.ts binds it: a new game (written), or `place` null: one to load into. */
function boundGame(m, place) {
  const g = new m.Game({ bus: new m.EventBus() });
  g.grounds = { open: (x, y, z) => m.U.isOpen(m.ground, x, y, z), stamp: (x, y, z) => m.U.stampAt(m.ground, x, y, z) };
  if (place === null) return g;
  g.newGame();
  g.where = () => place && { ...place };
  return g;
}

/** A spot of open ground on the forest floor at (x, z). */
function openAt(m, x, z) {
  const f = m.U.floorAt(m.ground, x, 200, z, 0, 400);
  assert.ok(f, `floor at ${x}, ${z}`);
  assert.equal(m.U.footing(m.ground, x, f.y, z), 'open', `open ground at ${x}, ${z}`);
  return { x, y: f.y, z };
}

const LODGE_YARD = [-60, 130];

// ------------------------------------------------------------------------------------ the stamp

test('the stamp is the world\'s: the same build gives the same stamp, the hunter, beasts and doors do not change it', async () => {
  const m = await mods(), g = m.ground, ph = m.ph;
  const spots = [openAt(m, ...LODGE_YARD), { x: 64, y: -58, z: -15 }, { x: -2.5, y: 130.5, z: 31.9 }];
  const before = spots.map((s) => m.U.stampAt(g, s.x, s.y, s.z));
  assert.deepEqual(spots.map((s) => m.U.stampAt(g, s.x, s.y, s.z)), before, 'deterministic');
  assert.ok(before.every((s) => /^[0-9a-f]{16}$/.test(s)));
  // a second build of the whole world, from scratch, stamps the same
  const again = (await gameWorld(true)).ph, L = m.layout;
  const g2 = { physics: again, height: L.groundHeight, water: g.water };
  assert.deepEqual(spots.map((s) => m.U.stampAt(g2, s.x, s.y, s.z)), before, 'the same build, built again');
  const s0 = spots[0];
  // the hunter's own capsule (Layer.Player, no body) and a beast's (Layer.Enemy), moved about
  const hunter = new m.PlayerController(ph, L.waterLevel);
  hunter.teleport(s0.x, s0.y, s0.z);
  const beast = ph.addCapsule(s0.x + 1, s0.y + 1, s0.z, 0.5, 0.4);
  ph.moveCollider(beast, s0.x + 1.5, s0.y + 1, s0.z + 1);
  hunter.teleport(s0.x + 0.5, s0.y, s0.z);
  assert.equal(m.U.stampAt(g, s0.x, s0.y, s0.z), before[0], 'not the hunter or a beast');
  ph.remove(beast); ph.remove(hunter.body.collider);
  // a door swinging open (its leaf and plug are Physics.moving)
  const { HINGES } = await load('/src/world/hinges.ts');
  assert.ok(HINGES.length > 0);
  const d = HINGES[0], dp = { x: d.hx, y: d.y, z: d.hz }, shut = m.U.stampAt(g, dp.x, dp.y, dp.z);
  ph.moveCollider(d.handle, d.hx + 0.4, d.y + d.h / 2, d.hz + 0.4); if (d.plug >= 0) ph.setEnabled(d.plug, false);
  assert.equal(m.U.stampAt(g, dp.x, dp.y, dp.z), shut, 'not a door swinging');
});

test('the stamp changes when a static collider is added, moved or resized near the spot, and not for one far off', async () => {
  const m = await mods(), g = m.ground, ph = m.ph, s = openAt(m, ...LODGE_YARD);
  const was = m.U.stampAt(g, s.x, s.y, s.z);
  const rock = ph.addBox(s.x + 2, s.y + 0.5, s.z, 0.6, 0.6, 0.6, undefined, 'stone');
  const added = m.U.stampAt(g, s.x, s.y, s.z);
  assert.notEqual(added, was, 'a rock grown beside the spot');
  ph.moveCollider(rock, s.x + 2.3, s.y + 0.5, s.z);
  const moved = m.U.stampAt(g, s.x, s.y, s.z);
  assert.notEqual(moved, added, 'the rock moved 30 cm');
  ph.remove(rock);
  assert.equal(m.U.stampAt(g, s.x, s.y, s.z), was, 'gone again: the world as it was');
  const big = ph.addBox(s.x + 2, s.y + 0.5, s.z, 0.6, 0.9, 0.6, undefined, 'stone');
  assert.notEqual(m.U.stampAt(g, s.x, s.y, s.z), was, 'resized');
  ph.remove(big);
  // a collider with default groups (member of every layer) is the world too
  const R = await import('@dimforge/rapier3d-compat');
  const raw = ph.world.createCollider(R.default.ColliderDesc.cuboid(0.5, 0.5, 0.5).setTranslation(s.x - 2, s.y + 0.5, s.z));
  assert.notEqual(m.U.stampAt(g, s.x, s.y, s.z), was, 'a default-group static cuboid');
  ph.world.removeCollider(raw, false);
  const far = ph.addBox(s.x + 60, s.y + 0.5, s.z, 1, 1, 1, undefined, 'stone');
  assert.equal(m.U.stampAt(g, s.x, s.y, s.z), was, 'a rock 60 m off is another place\'s world');
  ph.remove(far);
});

// ------------------------------------------------------------------------------------ the save

test('a pre-fix save (ph.save.v1, raw place, no stamp) is dropped and its key removed; the preferences stay', async () => {
  const m = await mods();
  store.set('ph.save.v1', V1_SAVE);
  for (const k of ['ph.hints', 'ph.hold', 'ph.input', 'ph.audio']) store.set(k, '"kept"');
  const g = new m.Game({ bus: new m.EventBus() });
  assert.equal(g.hasSave(), false, 'no stale Continue');
  assert.equal(store.has('ph.save.v1'), false, 'the old key is gone');
  assert.equal(g.continueGame(), false);
  for (const k of ['ph.hints', 'ph.hold', 'ph.input', 'ph.audio']) assert.equal(store.get(k), '"kept"', `${k} kept`);
  // and the old blob under the new key (a hand-copied save) is not this version either
  store.set(m.S.SAVE_KEY, V1_SAVE);
  assert.equal(m.S.Save.peek(), null);
  assert.equal(store.has(m.S.SAVE_KEY), false, 'dropped, not half-loaded');
  g.dispose();
});

test('a save of an older schema version, or not JSON, is dropped and its key removed', async () => {
  const m = await mods();
  // (an older version; a newer one is left alone: tests/unstuck.test.mjs)
  for (const bad of [JSON.stringify({ v: 1, player: {} }), JSON.stringify({ player: {} }), '{"v":2,', 'null', '[2]']) {
    store.set(m.S.SAVE_KEY, bad);
    assert.equal(m.S.Save.peek(), null, bad);
    assert.equal(store.has(m.S.SAVE_KEY), false, `removed: ${bad}`);
  }
});

test('a save keeps its place, stamped, in an unchanged world', async () => {
  const m = await mods(), s = openAt(m, ...LODGE_YARD), place = { ...s, yaw: 0.7 };
  const g = boundGame(m, place);
  g.player.addXp(40, 'debug');
  m.S.Save.save();
  const raw = JSON.parse(store.get(m.S.SAVE_KEY));
  assert.equal(raw.v, m.S.SAVE_VERSION);
  assert.equal(raw.world, m.U.stampAt(m.ground, s.x, s.y, s.z));
  g.dispose();
  const again = boundGame(m, null);
  assert.ok(again.continueGame());
  assert.deepEqual(again.resumeAt, place);
  assert.equal(again.placeFrom, 'kept');
  again.dispose();
});

test('a save from another world loads its progress but not its place (nor its mount\'s)', async () => {
  const m = await mods(), s = openAt(m, ...LODGE_YARD);
  const g = boundGame(m, { ...s, yaw: 0 });
  g.player.addXp(60, 'debug'); g.talk('warden');
  g.liveJourney = () => ({ weapon: 'rifle', mount: { id: 'horse', aboard: false, x: s.x + 3, y: s.y, z: s.z, yaw: 0, world: m.U.stampAt(m.ground, s.x + 3, s.y, s.z) } });
  m.S.Save.save();
  const xp = g.player.xp, step = g.quests.stepIndex('mq1_tracks');
  g.dispose();
  // the same save, written by a build whose world round the spot was different
  const d = JSON.parse(store.get(m.S.SAVE_KEY));
  d.world = '0123456789abcdef'; d.journey.mount.world = 'fedcba9876543210';
  store.set(m.S.SAVE_KEY, JSON.stringify(d));
  const again = boundGame(m, null);
  assert.ok(again.continueGame());
  assert.equal(again.player.xp, xp, 'xp kept');
  assert.equal(again.quests.stepIndex('mq1_tracks'), step, 'quest step kept');
  assert.equal(again.player.safeLoc, 'lodge', 'checkpoint kept');
  assert.equal(again.resumeAt, null, 'the place is dropped');
  assert.equal(again.placeFrom, 'world');
  assert.equal(again.journey.mount, undefined, 'the mount\'s place is dropped');
  assert.equal(again.journey.weapon, 'rifle');
  // so Continue stands the hunter at the checkpoint, on open ground
  const sim = new m.EnemySim(m.world, { bus: again.bus }), dir = new m.Director({ game: again, sim, world: m.world });
  const r = dir.resumePoint(again.resumeAt, (x, y, z) => m.U.nearestOpen(m.ground, x, y, z));
  assert.equal(r.from, 'safe');
  assert.equal(m.U.footing(m.ground, r.x, r.y + 0.02, r.z), 'open');
  dir.dispose(); again.dispose();
});

test('a saved place inside a solid (the Market Hall\'s table) loads onto open ground nearby', async () => {
  const m = await mods(), p = IN_TABLE;
  assert.equal(m.U.footing(m.ground, p.x, p.y, p.z), 'buried', 'the audit\'s spot is inside the table');
  const g = boundGame(m, undefined);
  const d = g.snapshot();
  d.at = { ...p, yaw: 1 }; d.world = m.U.stampAt(m.ground, p.x, p.y, p.z);   // the stamp matches: only the open-ground check stands between
  store.set(m.S.SAVE_KEY, JSON.stringify(d));
  g.dispose();
  const again = boundGame(m, null);
  assert.ok(again.continueGame());
  assert.deepEqual(again.resumeAt, { ...p, yaw: 1 }, 'the world is the same: the place is read');
  const sim = new m.EnemySim(m.world, { bus: again.bus }), dir = new m.Director({ game: again, sim, world: m.world });
  const r = dir.resumePoint(again.resumeAt, (x, y, z) => m.U.nearestOpen(m.ground, x, y, z));
  assert.equal(m.U.footing(m.ground, r.x, r.y + 0.02, r.z), 'open', `stood on open ground (${r.from})`);
  assert.notEqual(m.U.footing(m.ground, r.x, r.y + 0.02, r.z), m.U.footing(m.ground, p.x, p.y, p.z));
  if (r.from === 'saved') assert.ok(Math.hypot(r.x - p.x, r.z - p.z) <= 10, 'beside it');
  dir.dispose(); again.dispose();
});

test('save() never writes a place that is not open ground', async () => {
  const m = await mods(), p = IN_TABLE;
  const g = boundGame(m, { ...p, yaw: 0 });
  m.S.Save.save();
  const d = JSON.parse(store.get(m.S.SAVE_KEY));
  assert.equal(d.at, null, 'no place written: Continue goes to the checkpoint');
  assert.equal(d.world, null);
  // nor a place from the air or the water
  for (const bad of [{ x: -60, y: 60, z: 130 }, { x: 1e9, y: 0, z: 0 }]) {
    g.where = () => ({ ...bad, yaw: 0 }); m.S.Save.save();
    assert.equal(JSON.parse(store.get(m.S.SAVE_KEY)).at, null, JSON.stringify(bad));
  }
  g.dispose();
});

// ------------------------------------------------------------------------------------ designed respawns

test('every designed respawn and checkpoint in the current world is open ground', async () => {
  const m = await mods();
  const game = new m.Game({ bus: new m.EventBus(), persist: false });
  game.newGame(false);
  const sim = new m.EnemySim(m.world, { bus: game.bus }), dir = new m.Director({ game, sim, world: m.world });
  const ids = [...new Set([...m.SAFE.map((s) => s.loc), ...Object.values(m.BOSSES).map((b) => b.arena), 'start'])];
  const bad = [];
  for (const id of ids) {
    game.player.safeLoc = id;
    const r = dir.resumePoint(null), f = m.U.footing(m.ground, r.x, r.y + 0.02, r.z);
    if (f !== 'open') bad.push(`Continue at ${id}: ${f}`);
    // a death near it, from every side
    const c = dir.locOf(id);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      dir.fellAt.x = c.x + Math.sin(a) * 30; dir.fellAt.y = c.y; dir.fellAt.z = c.z + Math.cos(a) * 30;
      const p = dir.respawnPoint(), g = m.U.footing(m.ground, p.x, p.y + 0.02, p.z);
      if (g !== 'open') bad.push(`respawn at ${id} from ${k * 45} deg: ${g} (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(ids.length >= 20);
  dir.dispose(); game.dispose();
});

// ------------------------------------------------------------------------------------ the unstuck watcher

const still = (p, o = {}) => ({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, grounded: true, sliding: false, swimming: false, pushing: false, ...o });
/** Run the watcher at 60 fps for `secs` with the body held in state `s`; the first move it makes. */
function hold(w, s, secs) {
  for (let t = 0; t < secs; t += 1 / 60) { const f = w.update(1 / 60, s); if (f) return f; }
  return null;
}

test('unstuck: buried in a solid, pushed or not -> the nearest open ground', async () => {
  const m = await mods(), w = new m.U.Unstuck(m.ground), s = openAt(m, ...LODGE_YARD);
  const rock = m.ph.addBox(s.x, s.y + 1, s.z, 0.8, 1.2, 0.8, undefined, 'stone');
  assert.equal(hold(w, still(s), 0.3), null, 'not before half a second');
  const f = hold(w, still(s, { pushing: true }), 0.5);
  assert.equal(f?.why, 'buried');
  assert.ok(f.to, 'somewhere to go');
  assert.equal(m.U.footing(m.ground, f.to.x, f.to.y + 0.02, f.to.z), 'open', 'out of the rock');
  assert.ok(Math.hypot(f.to.x - s.x, f.to.z - s.z) <= 10);
  // the real controller set down deep in a boulder is never left inside it: its own ground probe lifts
  // it onto the top of a convex solid, and whatever it does the watcher stands it on open ground
  m.ph.remove(rock);
  const boulder = m.ph.addBox(s.x, s.y + 1, s.z, 4, 4, 4, undefined, 'stone');
  const pc = new m.PlayerController(m.ph, m.layout.waterLevel);
  pc.teleport(s.x, s.y + 0.05, s.z);
  assert.equal(m.U.footing(m.ground, s.x, s.y + 0.05, s.z), 'buried');
  const w2 = new m.U.Unstuck(m.ground);
  for (let i = 0; i < 90; i++) {
    pc.update(1 / 60, { x: 0, y: 0, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false });
    m.ph.step(1 / 60);
    const p = pc.body.position, v = pc.velocity;
    const fr = w2.update(1 / 60, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, grounded: pc.grounded, sliding: pc.body.sliding, swimming: pc.swimming, pushing: false });
    if (fr?.to) pc.teleport(fr.to.x, fr.to.y + 0.05, fr.to.z);
  }
  const p = pc.body.position;
  assert.equal(m.U.footing(m.ground, p.x, p.y + 0.02, p.z), 'open', `out (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`);
  m.ph.remove(boulder); m.ph.remove(pc.body.collider);
});

test('unstuck: wedged (pushing, not moving, no footing) and a crease (no footing, not moving) -> open ground', async () => {
  const m = await mods(), s = openAt(m, ...LODGE_YARD);
  const air = { ...s, y: s.y + 0.6 };
  let w = new m.U.Unstuck(m.ground);
  assert.equal(hold(w, still(air, { grounded: false, pushing: true }), 0.4), null);
  let f = hold(w, still(air, { grounded: false, pushing: true }), 0.4);
  assert.equal(f?.why, 'wedged');
  assert.equal(m.U.footing(m.ground, f.to.x, f.to.y + 0.02, f.to.z), 'open');
  w = new m.U.Unstuck(m.ground);
  f = hold(w, still(air, { grounded: false, sliding: true }), 1.2);
  assert.equal(f?.why, 'crease', 'held in a V with the stick let go');
  assert.equal(m.U.footing(m.ground, f.to.x, f.to.y + 0.02, f.to.z), 'open');
  // a jump is not a crease: the body moves
  w = new m.U.Unstuck(m.ground);
  let y = s.y, vy = 5, got = null;
  for (let i = 0; i < 60 && !got; i++) { vy -= 9.8 / 60; y = Math.max(s.y, y + vy / 60); got = w.update(1 / 60, still({ ...s, y }, { grounded: y <= s.y && vy < 0, vy })); }
  assert.equal(got, null);
});

/** Walk the watcher across open ground from `s` along +x for `secs` (0.5 m/s): the spots stood on and walked off become the last safe spot. */
function walk(m, w, s, secs) {
  for (let t = 0; t < secs; t += 1 / 60) {
    const x = s.x + t * 0.5, f = m.U.floorAt(m.ground, x, s.y + 3, s.z, 0, 8);
    const fr = w.update(1 / 60, still({ x, y: f.y, z: s.z }, { vx: 0.5, pushing: true, pushX: 1, pushZ: 0 }));
    if (fr) return fr;
  }
  return null;
}

test('unstuck: out of the zone, fallen through the world, NaN -> the last safe spot or the respawn', async () => {
  const m = await mods(), s = openAt(m, ...LODGE_YARD), w = new m.U.Unstuck(m.ground);
  w.reset(s);
  assert.equal(hold(w, still(s), 0.5), null);
  assert.equal(w.lastSafe, null, 'stood on, not walked off: not yet the last safe spot');
  assert.equal(walk(m, w, s, 1.6), null);
  assert.ok(w.lastSafe && Math.hypot(w.lastSafe.x - s.x, w.lastSafe.z - s.z) < 0.8, 'open ground stood on and walked off');
  const was = { ...w.lastSafe };
  let f = w.update(1 / 60, still({ x: 300, y: 5, z: s.z }));
  assert.equal(f?.why, 'out'); assert.deepEqual(f.to, was);
  // (a rescue is a teleport: it clears the last safe spot, which the next walk makes again)
  assert.equal(w.lastSafe, null);
  walk(m, w, s, 1.6); const was2 = { ...w.lastSafe };
  f = w.update(1 / 60, still({ ...s, y: -300 }, { grounded: false, vy: -40 }));
  assert.equal(f?.why, 'fell'); assert.deepEqual(f.to, was2);
  // falling with no floor anywhere below (under the terrain, outside the mines)
  walk(m, w, s, 1.6); const was3 = { ...w.lastSafe };
  f = null;
  for (let i = 0, y = -120; i < 120 && !f; i++, y -= 20 / 60) f = w.update(1 / 60, still({ x: -200, y, z: 200 }, { grounded: false, vy: -20 }));
  assert.equal(f?.why, 'fell'); assert.deepEqual(f.to, was3);
  f = w.update(1 / 60, still({ ...s, x: NaN }));
  assert.equal(f?.why, 'nan'); assert.equal(f.to, null, 'NaN: the respawn');
  f = w.update(1 / 60, still(s, { vy: Infinity }));
  assert.equal(f?.why, 'nan');
  // with no safe spot yet, out of the zone goes to the respawn
  f = new m.U.Unstuck(m.ground).update(1 / 60, still({ x: 0, y: 5, z: -400 }));
  assert.equal(f?.why, 'out'); assert.equal(f.to, null);
});

test('unstuck: held under water -> out onto dry open ground', async () => {
  const m = await mods(), L = m.layout;
  // a pool over the lodge yard, 5 m deep within 3 m of the spot, and the hunter held at its bottom
  const s = openAt(m, ...LODGE_YARD), deep = s;
  const g = { ...m.ground, water: (x, y, z) => (Math.hypot(x - s.x, z - s.z) < 3 ? s.y + 5 : m.ground.water(x, y, z)) };
  const w = new m.U.Unstuck(g);
  assert.equal(hold(w, still(deep, { grounded: false, swimming: true }), 3), null, 'not in the first seconds');
  const f = hold(w, still(deep, { grounded: false, swimming: true }), 1.5);
  assert.equal(f?.why, 'drowning');
  assert.ok(f.to, 'dry ground near');
  assert.equal(m.U.footing(g, f.to.x, f.to.y + 0.02, f.to.z), 'open', 'out of the pool, dry');
  assert.ok(L.waterLevel(f.to.x, f.to.z) <= f.to.y + 0.3);
});

test('unstuck: the last safe spot is only ever open ground', async () => {
  const m = await mods(), s = openAt(m, ...LODGE_YARD), w = new m.U.Unstuck(m.ground);
  walk(m, w, { ...s, x: s.x - 2 }, 2.4);
  const safe = { ...w.lastSafe };
  assert.ok(w.lastSafe);
  hold(w, still({ ...s, x: s.x + 1 }, { sliding: true }), 0.5);
  hold(w, still({ ...s, x: s.x + 2 }, { swimming: true, grounded: false }), 0.5);
  hold(w, still({ ...s, x: s.x + 3, y: s.y + 0.6 }, { grounded: false }), 0.5);
  const rock = m.ph.addBox(s.x + 4, s.y + 1, s.z, 0.8, 1.2, 0.8, undefined, 'stone');
  hold(w, still({ ...s, x: s.x + 4 }), 0.4);
  m.ph.remove(rock);
  assert.deepEqual(w.lastSafe, safe, 'not on a slide, in the water, in the air or buried');
  // the Unstuck button's first press: open ground away from where the hunter stands
  const e = w.escape(s, 1.5);
  assert.ok(e && Math.hypot(e.x - s.x, e.z - s.z) >= 1.4);
  assert.equal(m.U.footing(m.ground, e.x, e.y + 0.02, e.z), 'open');
});
