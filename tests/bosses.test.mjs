// No boss is ever passive while it takes damage (docs/REVIEW-R2-INTERIM.md, W5 and "Anything
// broken" 5: Garrick Vane, met before his quest, showed a boss bar, took 1500 damage and never
// struck back). One rule for every boss, walked over every BossDef:
//   - it is in its arena only once the story sends the hunter there: a story boss from the step of
//     its quest that names it (and after, for re-runs), a world boss once the main quest is done;
//   - wherever the hunter stands in its arena, once shot it strikes back;
//   - the floor of its arena is ground a creature may walk on, so it can close in or back off (Vane
//     stood rooted on the lookout's top deck, which was not a walk surface, between his kick's reach
//     and his rifle's least range).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { forestWorld } from './forestworld.mjs';
import { realmWorld } from './realmworld.mjs';
import { zone } from './camps.mjs';

after(unload);

async function data() { return load('/src/game/data/index.ts'); }

test('every boss is in its arena only from the step that sends the hunter to it', async () => {
  const D = await data();
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Director, BOSS_GATE } = await load('/src/game/director.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { flatWorld } = await load('/src/game/director.selftest.ts');
  const bus = new EventBus();
  const game = new Game({ bus, persist: false });
  game.newGame(false);
  const world = flatWorld(), sim = new EnemySim(world, { bus }), dir = new Director({ game, sim, world });
  const qs = game.quests;
  const finish = (id) => { if (qs.status(id) !== 'active') qs.start(id, true); for (let n = 0; n < 200 && qs.status(id) === 'active'; n++) for (let i = 0; i < 8; i++) qs.completeObjective(id, i); };
  const stepTo = (id, ix) => { if (qs.status(id) !== 'active') qs.start(id, true); for (let n = 0; n < 200 && qs.stepIndex(id) < ix; n++) for (let i = 0; i < 8; i++) if (qs.stepIndex(id) < ix) qs.completeObjective(id, i); };
  const on = (id) => sim.uniqueEnabled(id);
  const ids = Object.keys(D.BOSSES);
  assert.ok(ids.length >= 6, `${ids.length} bosses`);
  for (const id of ids) {
    if (D.WORLD_BOSSES.includes(id)) continue;
    assert.ok(BOSS_GATE[id], `${id} is named by a quest step (else nothing ever sends the hunter to it)`);
    assert.equal(on(id), false, `${id} is not there in a new game`);
  }
  // play the main quest in order: each story boss appears at its own step, not before
  for (const q of D.MAIN_QUEST_ORDER) {
    const gated = ids.filter((id) => BOSS_GATE[id]?.startsWith(q + ':'));
    for (const id of gated) {
      const ix = D.QUESTS[q].steps.findIndex((s) => BOSS_GATE[id] === `${q}:${s.id}`);
      stepTo(q, ix - 1);
      assert.equal(qs.stepIndex(q), ix - 1);
      assert.equal(on(id), false, `${id} not yet there one step before ${BOSS_GATE[id]}`);
      stepTo(q, ix);
      assert.equal(on(id), true, `${id} there at ${BOSS_GATE[id]}`);
    }
    for (const id of D.WORLD_BOSSES) assert.equal(on(id), false, `${id} waits for the end of the main quest`);
    finish(q);
    for (const id of gated) assert.equal(on(id), true, `${id} stays for re-runs once ${q} is done`);
  }
  for (const id of D.WORLD_BOSSES) assert.equal(on(id), true, `${id} after the main quest`);
  dir.dispose(); game.dispose();
});

test('every boss, shot from anywhere in its arena, strikes back', async () => {
  const D = await data();
  const { EventBus } = await load('/src/game/events.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const flat = { floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }) };
  const bad = [];
  for (const [id, B] of Object.entries(D.BOSSES)) {
    for (const d of [1.5, 3, 4.5, 6, 9, 14, 20].filter((r) => r < B.arenaRadius)) {
      const sim = new EnemySim(flat, { bus: new EventBus(), rng: mulberry(7 + d * 13), camps: [] });
      sim.uniqueEnabled = () => false;   // only the one spawned here
      let hits = 0; sim.onPlayerHit = () => { hits++; };
      const m = sim.spawn(B.base, { x: 0, y: 0, z: 0 }, B.level, { boss: id });
      const probe = { pos: { x: d, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: B.level, crouching: false, sinceShot: 0 };
      sim.update(1 / 30, probe);
      sim.damage(m, 1, { weapon: 'rifle', crit: false, part: 'body', point: { x: 0, y: 1, z: 0 }, dir: { x: -1, y: 0, z: 0 }, stagger: 0 });
      let t = 0; for (; t < 20 && !hits; t += 1 / 30) sim.update(1 / 30, probe);
      if (!hits) bad.push(`${id} (${B.name}) shot from ${d} m: no blow in 20 s`);
    }
  }
  assert.deepEqual(bad, []);
});

test('every boss arena\'s floor is ground a creature may walk on', async () => {
  const D = await data();
  const THREE = await load('three');
  const { DECKS } = await load('/src/world/kit.ts');
  const { locs } = await zone();   // the realm locations moved onto their built floors
  const o = new THREE.Vector3(), dn = new THREE.Vector3(0, -1, 0);
  const bad = [];
  for (const [id, B] of Object.entries(D.BOSSES)) {
    const l = locs.loc(B.arena);
    const { ph } = l.realm === 'forest' ? await forestWorld() : await realmWorld(l.realm === 'heartwood' ? 'heartwood' : l.realm);
    let hit = 0, walk = 0;
    const R = Math.min(5, B.arenaRadius * 0.35);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, r = k < 8 ? R : R * 0.5;
      const h = ph.raycast(o.set(l.pos.x + Math.sin(a) * r, l.pos.y + 1.2, l.pos.z + Math.cos(a) * r), dn, 3, 1);
      if (!h || Math.abs(h.point.y - l.pos.y) > 1.2) continue;
      hit++;
      if (h.tag === 'ground' || DECKS.has(h.collider) || ph.isMesh(h.collider)) walk++;
    }
    if (hit < 8 || walk < hit * 0.75) bad.push(`${id} at ${B.arena}: ${walk} of ${hit} floor samples walkable (of 16)`);
  }
  assert.deepEqual(bad, []);
});

// Lane Q's note: on the lookout's small top deck Garrick Vane mostly backed away, his rifle and his
// firepots wanting 6 m the deck does not give. Cornered (no ground won for SIM.cornerT) he now shoots
// from where he stands and gives up a lob. On a deck the size of the top one (no floor past the rail),
// the hunter standing at four spots for a minute in each of his first two phases: before, he backed
// off for up to 37% of the time and began as few as 8 attacks; now at most 20% and 11 or more, some
// of them shots from inside his rifle's least range.
test('Garrick Vane on the lookout\'s small top deck stands and fights', async () => {
  const D = await data();
  const { EventBus } = await load('/src/game/events.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const B = D.BOSSES.bs_chief, H = 4.9, lo = D.ENEMIES[B.base].attacks.find((a) => a.id === 'vane_shot').range[0];
  const deck = { floorY: (x, _y, z) => (Math.abs(x) <= H && Math.abs(z) <= H ? 0 : null), los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }) };
  const bad = [];
  let close = 0;
  for (const [px, pz] of [[2.5, 1], [3.5, -3], [-3, 3.5], [1.5, 0]]) {
    for (const phase of [0, 1]) {
      const sim = new EnemySim(deck, { bus: new EventBus(), rng: mulberry(11 + px * 7 + phase), camps: [] });
      sim.uniqueEnabled = () => false;
      let hits = 0; sim.onPlayerHit = () => { hits++; };
      const m = sim.spawn(B.base, { x: -2, y: 0, z: 0 }, B.level, { boss: 'bs_chief' });
      if (phase) m.hp = m.maxHp * 0.5;
      const probe = { pos: { x: px, y: 0, z: pz }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: B.level, crouching: false, sinceShot: 0 };
      sim.update(1 / 30, probe);
      sim.damage(m, 1, { weapon: 'rifle', crit: false, part: 'body', point: { x: 0, y: 1, z: 0 }, dir: { x: -1, y: 0, z: 0 }, stagger: 0 });
      let flee = 0, n = 0, atk = 0, last = '';
      for (let t = 0; t < 60; t += 1 / 30) {
        sim.update(1 / 30, probe);
        for (const e of sim.enemies) if (e.boss) {
          n++; if (e.state === 'flee') flee++;
          if (e.state === 'windup' && last !== 'windup') { atk++; if (e.attack?.id === 'vane_shot' && e.gap < lo) close++; }
          last = e.state;
        }
      }
      const at = `hunter at ${px},${pz}, phase ${phase + 1}`;
      if (flee / n > 0.2) bad.push(`${at}: backing off ${(100 * flee / n).toFixed(0)}% of the time`);
      if (atk < 11) bad.push(`${at}: ${atk} attacks in a minute`);
      if (hits < 10) bad.push(`${at}: ${hits} blows landed`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(close >= 4, `rifle shots from inside ${lo} m when cornered: ${close}`);
});

// Lane U (lane S's note): Garrick Vane circled the hunter 7 m out between attacks, and the lookout's top
// deck is under 10 m across, so his circle ran off the deck and he spent his time pressed to the rail,
// sliding. His circle now fits the ground he has (EnemySim.fitOrbit, SIM.orbitRoom clear of the edge).
// The hunter at five spots, two phases, a minute each: before, 48% of his circling was at the rail and he
// made 80% of the way he meant to; now 13% and 91%, and he backs off less (he turns about to the roomier side).
test('Garrick Vane circles inside his deck, not along its rail', async () => {
  const D = await data();
  const { EventBus } = await load('/src/game/events.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const B = D.BOSSES.bs_chief, H = 4.9;
  const deck = { floorY: (x, _y, z) => (Math.abs(x) <= H && Math.abs(z) <= H ? 0 : null), los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }) };
  let strafe = 0, rail = 0, want = 0, got = 0;
  for (const [px, pz] of [[2.5, 1], [3.5, -3], [-3, 3.5], [1.5, 0], [0, 0]]) for (const phase of [0, 1]) {
    const sim = new EnemySim(deck, { bus: new EventBus(), rng: mulberry(11 + px * 7 + phase), camps: [] });
    sim.uniqueEnabled = () => false;
    const m = sim.spawn(B.base, { x: -2, y: 0, z: 0 }, B.level, { boss: 'bs_chief' });
    if (phase) m.hp = m.maxHp * 0.5;
    const probe = { pos: { x: px, y: 0, z: pz }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: B.level, crouching: false, sinceShot: 0 };
    sim.update(1 / 30, probe);
    sim.damage(m, 1, { weapon: 'rifle', crit: false, part: 'body', point: { x: 0, y: 1, z: 0 }, dir: { x: -1, y: 0, z: 0 }, stagger: 0 });
    let lx = m.pos.x, lz = m.pos.z;
    for (let t = 0; t < 60; t += 1 / 30) {
      sim.update(1 / 30, probe);
      const moved = Math.hypot(m.pos.x - lx, m.pos.z - lz); lx = m.pos.x; lz = m.pos.z;
      if (m.state !== 'strafe') continue;
      strafe++;
      if (Math.max(Math.abs(m.pos.x), Math.abs(m.pos.z)) > H - m.r - 0.1) rail++;
      if (m.desSpeed > 0.3) { want += m.desSpeed / 30; got += moved; }
    }
  }
  assert.ok(rail / strafe < 0.35, `circling at the rail ${(100 * rail / strafe).toFixed(0)}% of the time`);
  assert.ok(got / want > 0.88, `made ${(100 * got / want).toFixed(0)}% of the way he meant to`);
});

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
