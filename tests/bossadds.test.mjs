// Adds (lane R4-B, docs/REVIEW-R4-INTERIM.md W5: Garrick Vane "in a crowd of about 18 adds", a long
// trade). No boss fight has more than six adds alive, counting its own waves and every creature of
// the camps round its arena that joins in; the camps on its ground hold still while the fight is on;
// every add has half its health; a wave is announced (bossWave) before it comes in at one spot; and
// Vane's whole fight has eight adds at most (src/game/ai/tuning.ts SIM.maxBossAdds, BossDef.addBudget).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

function flat(locs) {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: (id) => locs[id],
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

/**
 * A boss in its arena at the origin with three camps round it (Vane's lookout landings: gunners,
 * trappers and hounds), the hunter beside the boss. `hits` takes the boss down by shares of its
 * health at the given seconds; every creature near the arena is roused at the start, as if the
 * hunter had fought up through the landings. Returns what was seen.
 */
async function fight(bossId, camps, hits, secs = 70) {
  const D = await load('/src/game/data/index.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const { SIM } = await load('/src/game/ai/tuning.ts');
  const b = D.BOSSES[bossId];
  const locs = { [b.arena]: { x: 0, y: 0, z: 0 } };
  camps.forEach((c, i) => { locs[c.loc] = c.at; });
  let s = 3; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const sim = new EnemySim(flat(locs), { rng, bus, safe: [], elites: {}, bosses: { [bossId]: b }, camps: camps.map((c, i) => ({ id: 'c' + i, loc: c.loc, radius: 6, zone: 'ashridge', level: [5, 5], respawn: 20, rareChance: 0, enemies: c.enemies })) });
  sim.onPlayerHit = () => {};
  const player = { pos: { x: 0, y: 0, z: 90 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: b.level, crouching: false, sinceShot: 99 };
  const waves = []; let ended = false;
  bus.on('bossWave', (w) => waves.push({ ...w, at: sim.time }));
  bus.on('bossEnd', () => { ended = true; });
  const dt = 1 / 30;
  let boss = null, peak = 0, roused = false;
  const joined = new Set(), halfHp = [];
  for (let i = 0; i < secs / dt; i++) {
    sim.update(dt, player);
    boss ??= sim.enemies.find((e) => e.boss);
    if (!boss) continue;
    // counted after each update while the boss fight is on (before it, the landings are a fight of their own)
    if (sim.encounter() === boss) {
      let alive = 0;
      for (const e of sim.enemies) {
        if (e === boss || e.state === 'dying' || !e.aggro || e.state === 'return') continue;
        if (Math.hypot(e.pos.x, e.pos.z) > b.arenaRadius + 10) continue;
        alive++;
        if (!joined.has(e.id)) { joined.add(e.id); halfHp.push([e.def.id, e.maxHp, e.level]); }
      }
      peak = Math.max(peak, alive);
    }
    if (sim.time > 2 && player.pos.z > 50) { player.pos.x = 4; player.pos.z = 4; }   // the camps are up: the hunter arrives
    if (!roused && sim.time > 3 && player.pos.z < 50) {
      roused = true;   // the camps heard the hunter fight up the stairs
      for (const e of sim.enemies.slice()) if (e !== boss) sim.damage(e, 0, { weapon: 'pistol', crit: false, part: 'body', point: e.pos, dir: { x: 0, y: 0, z: 1 }, stagger: 0 });
    }
    for (const [t, f] of hits) if (Math.abs(sim.time - t) < dt / 2 && boss.hp > 0) sim.damage(boss, boss.maxHp * f, { weapon: 'pistol', crit: false, part: 'body', point: boss.pos, dir: { x: 0, y: 0, z: 1 }, stagger: 0 });
  }
  const hushed = sim.enemies.filter((e) => e !== boss && !e.aggro && e.state !== 'dying').length;
  return { peak, joined: joined.size, halfHp, waves, ended, boss, SIM, D, hushed };
}

const LANDINGS = [
  { loc: 'l1', at: { x: 9, y: 0, z: 0 }, enemies: [{ def: 'ar_gunner', count: 3 }, { def: 'ar_hound', count: 2 }] },
  { loc: 'l2', at: { x: 0, y: 0, z: -11 }, enemies: [{ def: 'ar_gunner', count: 2 }, { def: 'ar_skirm', count: 3 }] },
  { loc: 'l3', at: { x: -10, y: 0, z: 5 }, enemies: [{ def: 'ar_gunner', count: 3 }, { def: 'ar_skirm', count: 2 }, { def: 'ar_hound', count: 1 }] },
];

test('Garrick Vane with the three landings roused: six adds alive at most, eight over the fight, each at half health', async () => {
  const r = await fight('bs_chief', LANDINGS, [[20, 0.42], [40, 0.3]]);
  const { enemyHp } = await load('/src/game/combat.ts');
  assert.ok(r.boss, 'the boss is there');
  assert.ok(r.peak <= r.SIM.maxBossAdds, `${r.peak} adds alive at once`);
  assert.ok(r.joined <= 8, `${r.joined} adds over the fight`);
  assert.ok(r.joined >= 4, `the fight still has adds (${r.joined})`);
  for (const [def, maxHp, level] of r.halfHp) {
    const full = enemyHp(r.D.ENEMIES[def], level);
    assert.ok(Math.abs(maxHp - Math.round(full * r.SIM.addHp)) <= 1, `${def}: ${maxHp} of ${full}`);
  }
  assert.ok(r.hushed >= 1, `the rest of the landings hold still (${r.hushed})`);
});

test('a boss\'s adds come as waves announced before they come in, at one spot in the hunter\'s sight', async () => {
  const r = await fight('bs_chief', [], [[10, 0.42], [30, 0.3]], 45);
  assert.equal(r.waves.length, 2, 'one wave a phase');
  for (const w of r.waves) {
    assert.ok(w.in >= 2, `announced ${w.in} s ahead`);
    assert.ok(Math.hypot(w.pos.x - 4, w.pos.z - 4) >= 8, 'not on top of the hunter');
    assert.ok(Math.hypot(w.pos.x, w.pos.z) <= r.D.BOSSES.bs_chief.arenaRadius, 'inside the arena');
  }
  assert.equal(r.waves[0].enemy, 'ar_hound');
});

test('the Tarnmother with her lake\'s bats: six adds alive at most though her phases call eleven', async () => {
  const camp = [{ loc: 'tarn', at: { x: 3, y: 0, z: 3 }, enemies: [{ def: 'bk_bat', count: 4 }] }];
  const r = await fight('bs_tarnmother', camp, [[10, 0.42], [30, 0.3]], 60);
  assert.ok(r.peak <= r.SIM.maxBossAdds, `${r.peak} adds alive at once`);
  assert.ok(r.peak >= 4, `there are adds (${r.peak})`);
});
