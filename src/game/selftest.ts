// Dev-only data & progression check. Run `selftest()` from the browser console.
// 1. Referential integrity across every data table.
// 2. Every main-quest objective can be completed with what the data provides at that point.
// 3. A headless playthrough of MAIN_QUEST_ORDER on a private bus (the live game is untouched),
//    reporting the player's level at each main quest and at the final boss, plus the global xp
//    multiplier that would put the final boss at level 15 if the curve is off.
import type { CampDef, LocId, Objective, QuestDef, Vec3, ZoneId } from './types';
import {
  BOSSES, CAMPS, COLLECTIBLES, ELITES, ENEMIES, HAPPENINGS, HUNT_BOARD, ITEMS, LOOT, MAIN_QUEST_ORDER,
  NPCS, QUESTS, WEAPONS, ZONES,
} from './data';
import { EventBus } from './events';
import { Game } from './game';
import { MAX_LEVEL, xpToNext, type Rng } from './combat';
import type { HappeningHost } from './happenings';
import { needOf } from './quests';
import { directorSelftest } from './director.selftest';

export { directorSelftest };

/** Enemies a player kills between objectives of one main quest (travel, detours). */
export const TRAVEL_KILLS = 8;

export interface SelftestOptions { locExists?: (id: LocId) => boolean; seed?: number; log?: boolean; /** false = skip the director walk (4. below) */ director?: boolean }

export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const ids = (spec: string | string[]): string[] => (typeof spec === 'string' ? [spec] : spec);

// Once imported (e.g. `await import('/src/game/selftest.ts')` in the dev console), `selftest()` is global.
if (typeof window !== 'undefined') (window as unknown as { selftest: typeof selftest }).selftest = selftest;

export function selftest(o: SelftestOptions = {}): string[] {
  const problems: string[] = [];
  const info: string[] = [];
  integrity(problems, o.locExists);
  completable(problems);
  playthrough(problems, info, o.seed ?? 1337);
  // 4. Director: every quest completable through director.resolve()/use(), rides and kills; validate() clean.
  if (o.director !== false) {
    for (const l of directorSelftest({ log: false })) {
      if (l.startsWith('PROBLEM ')) problems.push(`director: ${l.slice(8)}`); else info.push(`director: ${l.slice(5)}`);
    }
  }
  const out = [...problems.map((p) => `PROBLEM ${p}`), ...info.map((i) => `info ${i}`)];
  if (o.log !== false && typeof console !== 'undefined') {
    console.log(`[selftest] ${problems.length} problem(s)\n${out.join('\n')}`);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------
// 1. Referential integrity
function integrity(P: string[], locExists?: (id: LocId) => boolean): void {
  const loc = (where: string, id: string | undefined): void => {
    if (!id) P.push(`${where}: empty location id`);
    else if (locExists && !locExists(id)) P.push(`${where}: unknown location '${id}'`);
  };
  const keyed = (table: string, rec: Record<string, { id: string }>): void => {
    for (const k in rec) if (rec[k].id !== k) P.push(`${table}.${k}: id '${rec[k].id}' does not match key`);
  };
  keyed('ZONES', ZONES); keyed('WEAPONS', WEAPONS); keyed('ENEMIES', ENEMIES); keyed('ELITES', ELITES);
  keyed('BOSSES', BOSSES); keyed('ITEMS', ITEMS); keyed('LOOT', LOOT); keyed('NPCS', NPCS); keyed('QUESTS', QUESTS);

  for (const z of Object.values(ZONES)) if (z.levels[0] > z.levels[1]) P.push(`zone ${z.id}: levels reversed`);
  for (const w of Object.values(WEAPONS)) {
    const it = ITEMS[`w_${w.id}`];
    if (!it) P.push(`weapon ${w.id}: no item w_${w.id}`);
    else if (it.kind !== 'weapon' || it.weapon !== w.id) P.push(`item w_${w.id}: kind/weapon mismatch`);
    if (w.falloff[0] > w.falloff[1]) P.push(`weapon ${w.id}: falloff reversed`);
  }
  if (ITEMS.coin?.kind !== 'currency') P.push(`item 'coin' missing or not currency`);
  if (ITEMS.tonic?.kind !== 'consumable') P.push(`item 'tonic' missing or not consumable`);
  for (const it of Object.values(ITEMS)) {
    if (it.weapon && !WEAPONS[it.weapon]) P.push(`item ${it.id}: unknown weapon ${it.weapon}`);
    if (it.kind === 'charm' && !it.bonus && !(it.tack && it.tack.amount > 0)) P.push(`item ${it.id}: charm without bonus`);
    if (it.kind === 'consumable' && !it.heal) P.push(`item ${it.id}: consumable without heal`);
  }
  for (const t of Object.values(LOOT)) {
    if (t.coins[0] > t.coins[1]) P.push(`loot ${t.id}: coins reversed`);
    for (const r of t.rolls) {
      if (!ITEMS[r.item]) P.push(`loot ${t.id}: unknown item ${r.item}`);
      if (!(r.chance > 0 && r.chance <= 1)) P.push(`loot ${t.id}: chance ${r.chance} for ${r.item}`);
    }
  }
  for (const e of Object.values(ENEMIES)) {
    const z = ZONES[e.zone];
    if (!z) P.push(`enemy ${e.id}: unknown zone ${e.zone}`);
    else if (e.levels[0] < z.levels[0] - 1 || e.levels[1] > z.levels[1] + 1) P.push(`enemy ${e.id}: levels ${e.levels} outside zone ${e.zone} ${z.levels}`);
    if (!LOOT[e.loot]) P.push(`enemy ${e.id}: unknown loot ${e.loot}`);
    if (!e.attacks.length) P.push(`enemy ${e.id}: no attacks`);
    if (!(e.hp > 0) || !(e.xp > 0)) P.push(`enemy ${e.id}: hp/xp must be > 0`);
  }
  for (const e of Object.values(ELITES)) {
    if (!ENEMIES[e.base]) P.push(`elite ${e.id}: unknown base ${e.base}`);
    if (!LOOT[e.loot]) P.push(`elite ${e.id}: unknown loot ${e.loot}`);
    if (e.level < 1 || e.level > MAX_LEVEL) P.push(`elite ${e.id}: level ${e.level}`);
    loc(`elite ${e.id}`, e.loc);
  }
  for (const b of Object.values(BOSSES)) {
    const base = ENEMIES[b.base];
    if (!base) P.push(`boss ${b.id}: unknown base ${b.base}`);
    if (!LOOT[b.loot]) P.push(`boss ${b.id}: unknown loot ${b.loot}`);
    if (!b.phases.length) P.push(`boss ${b.id}: no phases`);
    for (const ph of b.phases) {
      if (base) for (const a of ph.attacks) if (!base.attacks.some((x) => x.id === a)) P.push(`boss ${b.id}: phase attack '${a}' not on ${b.base}`);
      if (ph.summon && !ENEMIES[ph.summon.enemy]) P.push(`boss ${b.id}: summons unknown ${ph.summon.enemy}`);
    }
    loc(`boss ${b.id}`, b.arena);
  }
  const campIds = new Set<string>();
  for (const c of CAMPS) {
    if (campIds.has(c.id)) P.push(`camp ${c.id}: duplicate id`);
    campIds.add(c.id);
    if (!ZONES[c.zone]) P.push(`camp ${c.id}: unknown zone ${c.zone}`);
    for (const e of c.enemies) if (!ENEMIES[e.def]) P.push(`camp ${c.id}: unknown enemy ${e.def}`);
    if (c.requires && !stepRef(c.requires)) P.push(`camp ${c.id}: requires '${c.requires}' does not resolve to questId:stepId`);
    loc(`camp ${c.id}`, c.loc);
  }
  for (const n of Object.values(NPCS)) {
    for (const v of n.vendor ?? []) {
      if (!ITEMS[v]) P.push(`npc ${n.id}: sells unknown ${v}`);
      else if (!ITEMS[v].value) P.push(`npc ${n.id}: sells ${v} without value`);
    }
    if (!n.barks.length) P.push(`npc ${n.id}: no barks`);
    loc(`npc ${n.id}`, n.loc);
  }
  for (const q of Object.values(QUESTS)) {
    const at = `quest ${q.id}`;
    if (q.giver && !NPCS[q.giver]) P.push(`${at}: unknown giver ${q.giver}`);
    if (!ZONES[q.zone]) P.push(`${at}: unknown zone ${q.zone}`);
    for (const r of q.requires ?? []) if (!QUESTS[r]) P.push(`${at}: requires unknown ${r}`);
    if (!q.steps.length) P.push(`${at}: no steps`);
    const stepIds = new Set<string>();
    for (const s of q.steps) {
      if (stepIds.has(s.id)) P.push(`${at}: duplicate step ${s.id}`);
      stepIds.add(s.id);
      if (!s.objectives.length) P.push(`${at}:${s.id}: no objectives`);
      if (s.marker) loc(`${at}:${s.id} marker`, s.marker);
      for (const ob of s.objectives) objectiveRefs(P, `${at}:${s.id}`, ob, loc);
    }
    for (const it of q.reward.items ?? []) if (!ITEMS[it]) P.push(`${at}: reward unknown item ${it}`);
    for (const u of q.reward.unlock ?? []) if (!has(WEAPONS, u) && !ITEMS[u]) P.push(`${at}: unlock unknown ${u}`);
  }
  const mains = Object.values(QUESTS).filter((q) => q.kind === 'main').map((q) => q.id);
  for (const id of mains) if (!MAIN_QUEST_ORDER.includes(id)) P.push(`main quest ${id} missing from MAIN_QUEST_ORDER`);
  MAIN_QUEST_ORDER.forEach((id, i) => {
    const q = QUESTS[id];
    if (!q) { P.push(`MAIN_QUEST_ORDER: unknown ${id}`); return; }
    if (q.kind !== 'main') P.push(`MAIN_QUEST_ORDER: ${id} is kind ${q.kind}`);
    for (const r of q.requires ?? []) {
      const j = MAIN_QUEST_ORDER.indexOf(r);
      if (j < 0) P.push(`main ${id}: requires non-main ${r} (the playthrough will not do it)`);
      else if (j >= i) P.push(`main ${id}: requires ${r} which comes later in the order`);
    }
    if (i > 0 && !(q.requires ?? []).length) P.push(`main ${id}: no requires; it would auto-start alongside ${MAIN_QUEST_ORDER[0]}`);
  });
  for (const h of HAPPENINGS) {
    if (!ZONES[h.zone]) P.push(`happening ${h.id}: unknown zone ${h.zone}`);
    const q = QUESTS[h.quest];
    if (!q) P.push(`happening ${h.id}: unknown quest ${h.quest}`);
    else if (q.kind !== 'happening') P.push(`happening ${h.id}: quest ${q.id} is kind ${q.kind}`);
    if (!(h.duration > 0)) P.push(`happening ${h.id}: duration`);
    loc(`happening ${h.id}`, h.loc);
  }
  for (const id of HUNT_BOARD) {
    if (!QUESTS[id]) P.push(`HUNT_BOARD: unknown ${id}`);
    else if (QUESTS[id].kind !== 'hunt') P.push(`HUNT_BOARD: ${id} is kind ${QUESTS[id].kind}`);
  }
  const col = new Set<string>();
  for (const c of COLLECTIBLES) {
    if (col.has(c.id)) P.push(`collectible ${c.id}: duplicate id`);
    col.add(c.id);
    loc(`collectible ${c.id}`, c.loc);
  }
}

function stepRef(ref: string): { quest: QuestDef; step: number } | undefined {
  const [q, s] = ref.split(':');
  const quest = QUESTS[q];
  const step = quest ? quest.steps.findIndex((x) => x.id === s) : -1;
  return quest && step >= 0 ? { quest, step } : undefined;
}

function objectiveRefs(P: string[], at: string, ob: Objective, loc: (w: string, id: string) => void): void {
  switch (ob.kind) {
    case 'talk':
      if (!NPCS[ob.npc]) P.push(`${at}: talk to unknown npc ${ob.npc}`);
      if (!ob.lines.length) P.push(`${at}: talk ${ob.npc} has no lines`);
      break;
    case 'kill':
      for (const e of ids(ob.enemy)) if (!ENEMIES[e] && !ELITES[e] && !BOSSES[e]) P.push(`${at}: kill unknown ${e}`);
      if (ob.zone && !ZONES[ob.zone]) P.push(`${at}: kill in unknown zone ${ob.zone}`);
      if (ob.camp && !CAMPS.some((c) => c.id === ob.camp)) P.push(`${at}: kill in unknown camp ${ob.camp}`);
      if (!(ob.count > 0)) P.push(`${at}: kill count ${ob.count}`);
      break;
    case 'reach': loc(`${at} reach`, ob.loc); if (!(ob.radius > 0)) P.push(`${at}: reach radius`); break;
    case 'interact': if (!ob.target) P.push(`${at}: interact without target`); break;
    case 'collect': if (!ITEMS[ob.item]) P.push(`${at}: collect unknown item ${ob.item}`); break;
    case 'boss': if (!BOSSES[ob.boss]) P.push(`${at}: unknown boss ${ob.boss}`); break;
    case 'defend':
      loc(`${at} defend`, ob.loc);
      if (!ob.waves.length) P.push(`${at}: defend without waves`);
      for (const w of ob.waves) if (!ENEMIES[w.enemy]) P.push(`${at}: defend wave unknown ${w.enemy}`);
      break;
    case 'ride': if (!ob.ride) P.push(`${at}: ride without id`); break;
  }
}

// ------------------------------------------------------------------------------------------------
// 2. Completable by construction (main quests): enemies to kill exist somewhere they can be
//    fought at that point in the story; items to collect drop from something reachable or are sold.
function completable(P: string[]): void {
  const done = new Set<string>();
  for (const qid of MAIN_QUEST_ORDER) {
    const q = QUESTS[qid];
    if (!q) continue;
    q.steps.forEach((s, si) => {
      const at = `main ${qid}:${s.id}`;
      const campOpen = (c: CampDef): boolean => {
        if (!c.requires) return true;
        const r = stepRef(c.requires);
        if (!r) return false;
        return done.has(r.quest.id) || (r.quest.id === qid && r.step <= si);
      };
      const killable = (e: string, zone?: ZoneId, camp?: string): boolean => {
        if (ELITES[e] || BOSSES[e]) return true;
        if (s.objectives.some((x) => x.kind === 'defend' && x.waves.some((w) => w.enemy === e))) return true;
        if (Object.values(BOSSES).some((b) => b.phases.some((ph) => ph.summon?.enemy === e))) return true;
        return CAMPS.some((c) => campOpen(c) && (!camp || c.id === camp) && (!zone || c.zone === zone) && c.enemies.some((x) => x.def === e));
      };
      for (const ob of s.objectives) {
        if (ob.kind === 'kill') {
          if (!ids(ob.enemy).some((e) => killable(e, ob.zone, ob.camp))) {
            P.push(`${at}: no open camp/wave spawns ${ids(ob.enemy).join('|')}${ob.zone ? ' in ' + ob.zone : ''}${ob.camp ? ' at camp ' + ob.camp : ''}`);
          }
        } else if (ob.kind === 'collect') {
          const dropsFrom = (table: string): boolean => !!LOOT[table]?.rolls.some((r) => r.item === ob.item);
          const fromEnemy = Object.values(ENEMIES).some((e) => dropsFrom(e.loot) && killable(e.id));
          const fromElite = Object.values(ELITES).some((e) => dropsFrom(e.loot)) || Object.values(BOSSES).some((b) => dropsFrom(b.loot));
          const sold = Object.values(NPCS).some((n) => n.vendor?.includes(ob.item));
          const given = [...done].some((d) => QUESTS[d].reward.items?.includes(ob.item));
          if (!fromEnemy && !fromElite && !sold && !given) P.push(`${at}: nothing drops, sells or gives ${ob.item} (unless the world hands it out on interact)`);
        }
      }
    });
    done.add(qid);
  }
}

// ------------------------------------------------------------------------------------------------
// 3. Headless playthrough
interface SimResult { starts: { quest: string; want: number; level: number; frac: number; kills: number }[]; bossLevel: number; bossFrac: number; kills: number; questXp: number; totalXp: number; problems: string[] }

const ORIGIN: Vec3 = { x: 0, y: 0, z: 0 };

function simulate(xpMult: number, seed: number): SimResult {
  const bus = new EventBus();
  const game = new Game({ bus, rng: mulberry32(seed), persist: false, xpMult });
  const { player, quests } = game;
  const res: SimResult = { starts: [], bossLevel: 0, bossFrac: 0, kills: 0, questXp: 0, totalXp: 0, problems: [] };
  let nextId = 1;
  const alive = new Set<number>();
  const waves: { def: string; level: number; ids: number[] }[] = [];
  const host: HappeningHost = {
    spawnWave(_loc, def, count, level) {
      const out: number[] = [];
      for (let i = 0; i < count; i++) { const id = nextId++; alive.add(id); out.push(id); }
      waves.push({ def, level, ids: out });
      return out;
    },
    alive(list) { let n = 0; for (const id of list) if (alive.has(id)) n++; return n; },
  };
  game.setHost(host);
  bus.on('xp', (e) => { res.totalXp += e.amount; });
  game.newGame();

  const frac = (): number => player.level + (player.level >= MAX_LEVEL ? 0 : player.xp / xpToNext(player.level));
  const kill = (def: string, level: number, extra: { elite?: string; boss?: string; camp?: string; zone?: ZoneId; enemyId?: number } = {}): void => {
    const d = ENEMIES[def];
    if (!d) return;
    res.kills++;
    bus.emit('enemyKilled', {
      enemyId: extra.enemyId ?? nextId++, def, level, rare: false, elite: extra.elite, boss: extra.boss,
      pos: ORIGIN, zone: extra.zone ?? d.zone, camp: extra.camp,
    });
  };
  const levelIn = (lo: number, hi: number): number => clamp(player.level, lo, hi);
  const campOpen = (c: CampDef): boolean => !c.requires || quests.isStepReached(c.requires);

  const travel = (zone: ZoneId): void => {
    const camps = CAMPS.filter((c) => c.zone === zone && campOpen(c));
    const pool = camps.length ? camps.flatMap((c) => c.enemies.map((e) => ({ def: e.def, lo: c.level[0], hi: c.level[1], camp: c.id })))
      : Object.values(ENEMIES).filter((e) => e.zone === zone).map((e) => ({ def: e.id, lo: e.levels[0], hi: e.levels[1], camp: undefined }));
    for (let i = 0; i < TRAVEL_KILLS && pool.length; i++) {
      const p = pool[i % pool.length];
      kill(p.def, levelIn(p.lo, p.hi), { camp: p.camp });
    }
  };

  const killFor = (enemy: string, zone?: ZoneId, camp?: string): void => {
    if (ELITES[enemy]) { const e = ELITES[enemy]; kill(e.base, e.level, { elite: enemy, zone, camp }); return; }
    if (BOSSES[enemy]) { const b = BOSSES[enemy]; kill(b.base, b.level, { boss: enemy, zone, camp }); return; }
    const c = CAMPS.find((x) => (!camp || x.id === camp) && (!zone || x.zone === zone) && x.enemies.some((e) => e.def === enemy));
    const d = ENEMIES[enemy];
    if (!d) return;
    kill(enemy, c ? levelIn(c.level[0], c.level[1]) : levelIn(d.levels[0], d.levels[1]), { zone: zone ?? c?.zone, camp: camp ?? c?.id });
  };

  const lastMain = MAIN_QUEST_ORDER[MAIN_QUEST_ORDER.length - 1];

  const act = (q: QuestDef, ob: Objective, i: number): void => {
    const step = quests.stepIndex(q.id);
    const open = (): boolean => quests.stepIndex(q.id) === step && quests.objectiveOpen(q.id, i);
    switch (ob.kind) {
      case 'talk': game.talk(ob.npc); break;
      case 'reach': quests.notifyReach(ob.loc); break;
      case 'ride': quests.rideDone(ob.ride); break;
      case 'interact': for (let k = 0; k < needOf(ob) && open(); k++) quests.interact(ob.target); break;
      case 'kill': {
        const list = ids(ob.enemy);
        for (let k = 0; k < 500 && open(); k++) killFor(list[k % list.length], ob.zone, ob.camp);
        break;
      }
      case 'collect': {
        const droppers = Object.values(ENEMIES).filter((e) => LOOT[e.loot]?.rolls.some((r) => r.item === ob.item));
        const near = droppers.filter((e) => e.zone === q.zone);
        const pool = near.length ? near : droppers;
        for (let k = 0; k < 400 && pool.length && open(); k++) killFor(pool[k % pool.length].id);
        if (open()) {
          res.problems.push(`sim ${q.id}: '${ob.item}' did not drop in 400 kills; granted directly`);
          player.give(ob.item, needOf(ob));
        }
        break;
      }
      case 'boss': {
        const b = BOSSES[ob.boss];
        if (!b) break;
        if (q.id === lastMain) { res.bossLevel = player.level; res.bossFrac = frac(); }
        bus.emit('bossStart', { boss: b.id });
        b.phases.forEach((ph, n) => {
          bus.emit('bossPhase', { boss: b.id, phase: n, say: ph.say });
          if (ph.summon) for (let k = 0; k < ph.summon.count; k++) killFor(ph.summon.enemy);
        });
        kill(b.base, b.level, { boss: b.id });
        bus.emit('bossEnd', { boss: b.id, win: true });
        break;
      }
      case 'defend': {
        game.happenings.reset();
        const look = (id: LocId): Vec3 | undefined => (id === ob.loc ? ORIGIN : undefined);
        for (let t = 0; t < 400 && open(); t++) {
          game.update(1, ORIGIN, look);
          for (const w of waves.splice(0)) for (const id of w.ids) { alive.delete(id); kill(w.def, w.level, { enemyId: id }); }
        }
        break;
      }
    }
  };

  for (const qid of MAIN_QUEST_ORDER) {
    const q = QUESTS[qid];
    if (!q) continue;
    if (quests.status(qid) !== 'active') {
      res.problems.push(`sim: ${qid} was not auto-started (status ${quests.status(qid)}); forcing`);
      quests.start(qid, true);
    }
    const entry = { quest: qid, want: q.level, level: player.level, frac: frac(), kills: res.kills };
    res.starts.push(entry);
    res.questXp += q.reward.xp;
    travel(q.zone);
    for (let guard = 0; guard < 80 && quests.status(qid) === 'active'; guard++) {
      const step = quests.stepIndex(qid);
      const objs = q.steps[step].objectives;
      for (let i = 0; i < objs.length && quests.stepIndex(qid) === step && quests.status(qid) === 'active'; i++) {
        if (quests.objectiveOpen(qid, i)) act(q, objs[i], i);
      }
      if (quests.status(qid) === 'active' && quests.stepIndex(qid) === step) {
        res.problems.push(`sim ${qid}:${q.steps[step].id}: step did not complete from its objectives; forcing`);
        for (let i = 0; i < objs.length; i++) quests.completeObjective(qid, i);
      }
    }
    if (quests.status(qid) === 'active') res.problems.push(`sim ${qid}: never completed`);
    entry.kills = res.kills - entry.kills;
  }
  if (!res.bossLevel) { res.bossLevel = player.level; res.bossFrac = frac(); }
  game.dispose();
  return res;
}

function playthrough(P: string[], I: string[], seed: number): void {
  let r: SimResult;
  try { r = simulate(1, seed); } catch (e) { P.push(`sim crashed: ${e instanceof Error ? e.stack ?? e.message : String(e)}`); return; }
  P.push(...r.problems);
  I.push(`playthrough: ${r.kills} kills (incl. ${TRAVEL_KILLS} travel kills per main quest), ${r.totalXp} xp total, ${r.questXp} from main quest rewards`);
  for (const s of r.starts) {
    const tag = s.level < s.want - 1 || s.level > s.want + 2 ? '  <-- off band' : '';
    I.push(`  ${s.quest.padEnd(22)} quest lvl ${String(s.want).padStart(2)}  player ${s.frac.toFixed(2)}  (${s.kills} kills)${tag}`);
    if (tag) P.push(`level curve: ${s.quest} (level ${s.want}) starts at player level ${s.level}`);
  }
  I.push(`final boss at player level ${r.bossFrac.toFixed(2)}`);
  const ok = r.bossLevel >= MAX_LEVEL || (r.bossLevel === MAX_LEVEL - 1 && r.bossFrac - r.bossLevel >= 0.7);
  if (ok) return;
  P.push(`level curve: final boss reached at ${r.bossFrac.toFixed(2)}; target 15 (or 14.7+)`);
  // Find the global xp multiplier (all enemy xp and quest xp) that lands the final boss at ~14.9.
  let lo = 0.1, hi = 10;
  for (let n = 0; n < 24; n++) {
    const mid = Math.sqrt(lo * hi);
    if (simulate(mid, seed).bossFrac < 14.9) lo = mid; else hi = mid;
  }
  const k = Math.sqrt(lo * hi);
  const fixed = simulate(k, seed);
  I.push(`recommended: scale all xp (EnemyDef.xp and QuestReward.xp) by x${k.toFixed(2)}; with it:`);
  for (const s of fixed.starts) I.push(`  ${s.quest.padEnd(22)} quest lvl ${String(s.want).padStart(2)}  player ${s.frac.toFixed(2)}`);
  I.push(`  final boss at ${fixed.bossFrac.toFixed(2)}`);
}
