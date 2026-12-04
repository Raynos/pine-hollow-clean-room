// A model of a hunter's progress through the story (lane V), for the pace and economy tests and
// for printing the tables in the report (node tests/pacemodel.mjs [K]). Expected values, no dice.
//   main story: each main quest's own kills and bosses, K times over for what is met on the way,
//     its reward; on foot a hunter also finds about six places and three lore pages per quest
//   side content (opt-in): every side quest, hunt and happening open at that point (once each),
//     and the hobbies of the realm being walked: its caches, its puzzle, the first of each recipe
//     made there, and about twenty harvests
//   coins: rewards, the expected coins of every kill, and the drops sold
import { load } from './load.mjs';

export async function model() {
  const D = await load('/src/game/data/index.ts');
  const C = await load('/src/game/combat.ts');
  const G = await load('/src/game/game.ts');
  const H = await load('/src/game/hobby/data.ts');
  const { QUESTS, MAIN_QUEST_ORDER, ENEMIES, BOSSES, ELITES, LOOT, ITEMS } = D;
  const REALM_OF = { stillwater: 'forest', ashridge: 'forest', brakkenhold: 'mines', silverbough: 'canopy', hush: 'heartwood' };

  /** the expected coins and drop value of one kill of `def` at `level` */
  const purse = (table, base, level) => {
    const t = LOOT[table]; if (!t) return 0;
    let v = ((t.coins[0] + t.coins[1]) / 2) * C.levelScale(level) / C.levelScale(base);
    for (const r of t.rolls) { const d = ITEMS[r.item]; if (!d || d.kind === 'weapon' || d.kind === 'charm') continue; v += r.chance * (((r.min ?? 1) + (r.max ?? r.min ?? 1)) / 2) * (d.value ?? 0); }
    return v;
  };
  /** xp and coins of a quest's own kills, `k` times over, for a hunter of `pl` */
  const fights = (q, k, pl) => {
    let xp = 0, coins = 0;
    for (const s of q.steps) for (const o of s.objectives) {
      if (o.kind === 'kill') {
        const ids = Array.isArray(o.enemy) ? o.enemy : [o.enemy];
        const n = Math.round(o.count * k);
        for (let i = 0; i < n; i++) {
          const id = ids[i % ids.length], el = ELITES[id], def = ENEMIES[id] ?? (el && ENEMIES[el.base]); if (!def) continue;
          const lv = el ? el.level : Math.max(def.levels[0], Math.min(def.levels[1], q.level));
          xp += C.enemyXp(def, lv, pl, el ? { elite: el } : {});
          coins += purse(el?.loot ?? def.loot, el ? el.level : def.levels[0], lv);
        }
      }
      if (o.kind === 'boss') { const b = BOSSES[o.boss]; xp += C.enemyXp(ENEMIES[b.base], b.level, pl, { boss: b }); coins += purse(b.loot, b.level, b.level); }
    }
    return { xp, coins };
  };

  /** Walk the story. Returns one row per main quest: level on taking it up and on handing it in. */
  //   extra (lane Y, opt-in): (quest, level, killXp) => xp of the lodge's own content on the way to
  //     that quest (src/game/home: Rested, the daily board, deeds); counted as side xp
  function walk({ K = 2.5, side = false, explore = true, curve = C.xpToNext, extra = null } = {}) {
    let level = 1, xp = 0, coins = 0, sideXp = 0;
    const add = (n, fromSide = false) => {
      if (fromSide) sideXp += n;
      xp += n; while (level < C.MAX_LEVEL && xp >= curve(level)) { xp -= curve(level); level++; }
      if (level >= C.MAX_LEVEL) xp = 0;
    };
    const done = new Set(), rows = [];
    for (const id of MAIN_QUEST_ORDER) {
      const q = QUESTS[id];
      if (side) {
        for (const s of Object.values(QUESTS)) {
          if (s.kind === 'main' || done.has(s.id) || s.level > q.level || !(s.requires ?? []).every((r) => done.has(r))) continue;
          const f = fights(s, 1, level); add(f.xp, true); add(s.reward.xp ?? 0, true); coins += f.coins + (s.reward.coins ?? 0); done.add(s.id);
        }
        const realm = REALM_OF[q.zone];
        if (!done.has('hobby:' + realm)) {
          done.add('hobby:' + realm);
          for (const c of H.CACHES) if (c.realm === realm) { add(Math.round(H.CACHE_XP * C.levelScale(level)), true); coins += c.coins; }
          for (const p of H.PUZZLES) if (p.realm === realm) { add(Math.round(H.PUZZLE_XP * C.levelScale(level)), true); coins += p.reward.coins; }
          const benches = { forest: 'lodge', mines: 'forge', canopy: 'archive' }[realm];
          if (benches) for (const r of H.RECIPES) if (r.benches[0] === benches) add(Math.round(H.CRAFT_FIRST_XP * C.levelScale(level)), true);
        }
        for (let i = 0; i < 20; i++) add(Math.round(H.HARVEST_XP * C.levelScale(level)), true);
      }
      const start = level;
      if (explore) { add(6 * Math.round(G.DISCOVER_XP * C.levelScale(level))); add(3 * Math.round(G.COLLECTIBLE_XP * C.levelScale(level))); }
      const f = fights(q, K, level);
      if (extra) { const e = extra(q, level, fights(q, 1, level).xp); add(Math.round(e.xp ?? 0), true); coins += e.coins ?? 0; }
      add(f.xp); coins += f.coins;
      add(q.reward.xp); coins += q.reward.coins;
      done.add(id);
      rows.push({ id, design: q.level, start, end: level, coins: Math.round(coins), sideXp: Math.round(sideXp) });
    }
    return rows;
  }
  return { walk, D, C };
}

// node tests/pacemodel.mjs [K]: print the tables
if (import.meta.url === `file://${process.argv[1]}`) {
  const { unload } = await import('./load.mjs');
  const { walk, C } = await model();
  const K = Number(process.argv[2] ?? 2.5);
  console.log('xpToNext', Array.from({ length: 14 }, (_, i) => C.xpToNext(i + 1)).join(' '), '| total to 15', C.xpTotal(15));
  const a = walk({ K }), b = walk({ K, side: true });
  console.log('quest            design | main only: start end coins | with side: start end coins sideXp');
  a.forEach((r, i) => console.log(r.id.padEnd(16), String(r.design).padStart(6), '|', String(r.start).padStart(5), String(r.end).padStart(3), String(r.coins).padStart(6), '|', String(b[i].start).padStart(5), String(b[i].end).padStart(3), String(b[i].coins).padStart(6), String(b[i].sideXp).padStart(6)));
  await unload();
}
