// The first minutes do not kill a new hunter (docs/REVIEW-R2-INTERIM.md, W1 and "Fix first" 1).
//
// The new hunter's ground is everything within START_R of the new-game spawn and within TRACK_R of
// the South Track from the spawn to Hollow Lodge. A camp whose centre is on it holds plain beasts:
// one or two, level 2 at most, never a rare. No legend (elite) stands within LEGEND_START of the
// spawn or LEGEND_TRACK of the track. One or two plain level-1 wolves wait in the first 100 m, so
// the first fight still happens.
//
// The places the first quests send a hunter of level 1 to 2 (every marker and objective place of
// the main quests of level 2 and below) hold the same rule, scaled by the quest's level: within
// PLACE_R of each, no legend, nothing above the quest's level + 1, packs of at most level + 1, and
// no rare where the quest is level 1.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { zone } from './camps.mjs';

after(unload);

const START_R = 120, TRACK_R = 60, PLACE_R = 60, LEGEND_START = 150, LEGEND_TRACK = 120;

const size = (c) => c.enemies.reduce((a, e) => a + e.count, 0);

async function ground() {
  const { locs, layout, data } = await zone();
  const start = locs.loc('start').pos, lodge = locs.loc('lodge').pos;
  const south = layout.PATHS.find((p) => p.id === 'south'), trail = layout.PATHS.find((p) => p.id === 'lodge');
  // the South Track from the spawn north to where the lodge trail leaves it, then the trail
  const join = trail.pts[0][1];
  const track = [...layout.resample(south.pts, 2).filter((p) => p[1] <= start.z + 10 && p[1] >= join), ...layout.resample(trail.pts, 2), [lodge.x, lodge.z]];
  const toTrack = (p) => Math.min(...track.map((q) => Math.hypot(q[0] - p.x, q[1] - p.z)));
  const toStart = (p) => Math.hypot(p.x - start.x, p.z - start.z);
  const forest = (id) => { const l = locs.loc(id); return l && l.realm === 'forest' ? l.pos : null; };
  return { data, locs, track, toTrack, toStart, forest };
}

test('the new hunter\'s ground holds plain wolves in ones and twos, and no legend', async () => {
  const { data, toTrack, toStart, forest } = await ground();
  const bad = [];
  for (const c of data.CAMPS) {
    const p = forest(c.loc); if (!p) continue;
    const ds = toStart(p), dt = toTrack(p);
    if (ds >= START_R && dt >= TRACK_R) continue;
    const at = `${c.id} (${ds.toFixed(0)} m from the spawn, ${dt.toFixed(0)} m from the track)`;
    if (size(c) > 2) bad.push(`${at}: a pack of ${size(c)}`);
    if (c.level[1] > 2) bad.push(`${at}: level ${c.level[1]}`);
    if (c.rareChance > 0) bad.push(`${at}: rare chance ${c.rareChance}`);
  }
  for (const e of Object.values(data.ELITES)) {
    const p = forest(e.loc); if (!p) continue;
    const ds = toStart(p), dt = toTrack(p);
    if (ds < LEGEND_START || dt < LEGEND_TRACK) bad.push(`${e.name} (${e.id}) ${ds.toFixed(0)} m from the spawn, ${dt.toFixed(0)} m from the track`);
  }
  assert.deepEqual(bad, []);
});

test('the first fight still happens: plain level-1 wolves in the first 100 m', async () => {
  const { data, toStart, forest } = await ground();
  const first = data.CAMPS.filter((c) => { const p = forest(c.loc); return p && toStart(p) < 100; });
  assert.ok(first.length >= 1, 'a camp in the first 100 m');
  for (const c of first) {
    assert.deepEqual(c.level, [1, 1], `${c.id} is level 1`);
    assert.ok(c.enemies.every((e) => e.def === 'sw_wolf'), `${c.id} is wolves`);
    assert.equal(c.rareChance, 0, `${c.id} is never a rare`);
  }
  const n = first.reduce((a, c) => a + size(c), 0);
  assert.ok(n >= 1 && n <= 2, `one or two wolves in the first 100 m, not ${n} (${first.map((c) => c.id)})`);
});

test('the first quests\' places hold nothing above the quest and no legend', async () => {
  const { data, locs, forest } = await ground();
  const places = new Map();   // loc id -> lowest quest level that sends a hunter there
  const put = (id, lvl, why) => { if (!id || !forest(id)) return; const o = places.get(id); if (!o || lvl < o.lvl) places.set(id, { lvl, why }); };
  for (const q of Object.values(data.QUESTS)) {
    if (q.kind !== 'main' || q.level > 2) continue;
    for (const s of q.steps) {
      const why = `${q.id}:${s.id}`;
      put(s.marker && (locs.loc(s.marker) ? s.marker : data.NPCS[s.marker]?.loc), q.level, why);
      for (const o of s.objectives) {
        if (o.kind === 'reach' || o.kind === 'defend') put(o.loc, q.level, why);
        if (o.kind === 'talk') put(data.NPCS[o.npc]?.loc, q.level, why);
        if (o.kind === 'interact') for (const [l] of data.TARGETS[o.target].at) put(l, q.level, why);
      }
    }
  }
  assert.ok(places.size >= 6, `the first quests' places (${[...places.keys()]})`);
  const bad = [];
  for (const [id, { lvl, why }] of places) {
    const at = forest(id);
    for (const c of data.CAMPS) {
      const p = forest(c.loc); if (!p) continue;
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d >= PLACE_R) continue;
      const w = `${c.id} ${d.toFixed(0)} m from ${id} (${why}, level ${lvl})`;
      if (c.level[1] > lvl + 1) bad.push(`${w}: level ${c.level[1]}`);
      if (size(c) > lvl + 1) bad.push(`${w}: a pack of ${size(c)}`);
      if (lvl <= 1 && c.rareChance > 0) bad.push(`${w}: rare chance ${c.rareChance}`);
    }
    for (const e of Object.values(data.ELITES)) {
      const p = forest(e.loc); if (!p) continue;
      const d = Math.hypot(p.x - at.x, p.z - at.z);
      if (d < PLACE_R) bad.push(`${e.name} ${d.toFixed(0)} m from ${id} (${why})`);
    }
  }
  assert.deepEqual(bad, []);
});

// No legend within aggro reach (its aggro radius and QUEST_ROAM for a hunter about the place) of a
// place a main quest below its level sends a hunter to, unless it only walks once that quest is
// done (EliteDef.after). Rook Halloran (level 6) stood 37 m from the poachers' camp (main quest 3,
// level 4) and on the foot of the crag (main quest 4, level 5); he now comes down after the lookout.
const QUEST_ROAM = 25;
test('no legend within aggro reach of a main-quest objective below its level', async () => {
  const { data, locs, forest } = await ground();
  const order = data.MAIN_QUEST_ORDER, bad = [];
  let looked = 0;
  for (const q of Object.values(data.QUESTS)) {
    if (q.kind !== 'main') continue;
    for (const s of q.steps) {
      const ids = new Set([s.marker && (locs.loc(s.marker) ? s.marker : data.NPCS[s.marker]?.loc)]);
      for (const o of s.objectives) {
        if (o.kind === 'reach' || o.kind === 'defend') ids.add(o.loc);
        if (o.kind === 'talk') ids.add(data.NPCS[o.npc]?.loc);
        if (o.kind === 'interact') for (const [l] of data.TARGETS[o.target].at) ids.add(l);
      }
      for (const id of ids) {
        const at = id && forest(id); if (!at) continue;
        looked++;
        for (const e of Object.values(data.ELITES)) {
          const p = forest(e.loc); if (!p || e.level <= q.level) continue;
          if (e.after && order.indexOf(e.after) >= order.indexOf(q.id)) continue;
          const d = Math.hypot(p.x - at.x, p.z - at.z), reach = data.ENEMIES[e.base].aggro + QUEST_ROAM;
          if (d < reach) bad.push(`${e.name} (level ${e.level}) ${d.toFixed(0)} m from ${id} (${q.id}:${s.id}, level ${q.level}; reach ${reach} m)`);
        }
      }
    }
  }
  assert.ok(looked > 40, `main-quest places looked at: ${looked}`);
  assert.deepEqual(bad, []);
  // the gate is a quest that exists and is a main one
  for (const e of Object.values(data.ELITES)) if (e.after) assert.ok(order.includes(e.after), `${e.id} waits on ${e.after}`);
});

test('a gated legend walks only once its quest is done', async () => {
  const D = await load('/src/game/data/index.ts');
  const { Game } = await load('/src/game/game.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { Director } = await load('/src/game/director.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { flatWorld } = await load('/src/game/director.selftest.ts');
  const bus = new EventBus(), game = new Game({ bus, persist: false });
  game.newGame(false);
  const sim = new EnemySim(flatWorld(), { bus }), dir = new Director({ game, sim, world: flatWorld() }), qs = game.quests;
  const finish = (id) => { if (qs.status(id) !== 'active') qs.start(id, true); for (let n = 0; n < 200 && qs.status(id) === 'active'; n++) for (let i = 0; i < 8; i++) qs.completeObjective(id, i); };
  const gated = Object.values(D.ELITES).filter((e) => e.after);
  assert.ok(gated.some((e) => e.id === 'el_longshot'), 'Rook Halloran waits');
  for (const e of Object.values(D.ELITES)) if (!e.after) assert.equal(sim.uniqueEnabled(e.id), true, `${e.id} walks from the start`);
  for (const q of D.MAIN_QUEST_ORDER) {
    for (const e of gated) assert.equal(sim.uniqueEnabled(e.id), qs.isDone(e.after), `${e.id} with ${e.after} ${qs.isDone(e.after) ? 'done' : 'not done'}`);
    finish(q);
  }
  for (const e of gated) assert.equal(sim.uniqueEnabled(e.id), true);
  dir.dispose(); game.dispose();
});
