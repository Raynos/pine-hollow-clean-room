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
import { unload } from './load.mjs';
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
