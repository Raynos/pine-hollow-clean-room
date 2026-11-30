// Dev-only: drives a headless Game + EnemySim + Director on a private bus over a fake world whose
// floors sit at the location heights, and walks a simulated player through every main, side and hunt
// quest using only director.resolve(), director.use(), rides and simulated kills.
// Browser: `(await import('/src/game/director.selftest.ts')).directorSelftest()` (also on window).
import type { Objective, QuestDef, Realm, Vec3, ZoneId } from './types';
import { BOSSES, CAMPS, COLLECTIBLES, ELITES, ENEMIES, HUNT_BOARD, LOOT, MAIN_QUEST_ORDER, NPCS, QUESTS, RIDE_BY_ID, RIDES } from './data';
import { EventBus } from './events';
import { Game } from './game';
import { EnemySim, type WorldQuery } from './ai/sim';
import { Director } from './director';
import { needOf } from './quests';
import { allLocs, loc } from '../world/locs';

export interface DirectorSelftestOptions { log?: boolean; seed?: number }

function rng32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Flat fake world: the floor under any point is the height of the nearest location within the probe window. */
export function flatWorld(): WorldQuery {
  const locs = allLocs();
  return {
    floorY(x, yHint, z) {
      let best: number | null = null, bd = Infinity;
      for (const l of locs) {
        const y = l.pos.y;
        if (y > yHint + 1.5 || y < yHint - 5.5) continue;
        const d = Math.hypot(l.pos.x - x, l.pos.z - z);
        if (d < bd) { bd = d; best = y; }
      }
      return best;
    },
    los: () => true,
    waterY: () => -Infinity,
    loc: (id) => loc(id)?.pos,
  };
}

if (typeof window !== 'undefined') (window as unknown as { directorSelftest: typeof directorSelftest }).directorSelftest = directorSelftest;

const ids = (spec: string | string[]): string[] => (typeof spec === 'string' ? [spec] : spec);
const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function directorSelftest(o: DirectorSelftestOptions = {}): string[] {
  const P: string[] = [];
  const I: string[] = [];
  try { run(P, I, o.seed ?? 4242); } catch (e) { P.push(`crashed: ${e instanceof Error ? e.stack ?? e.message : String(e)}`); }
  const out = [...P.map((p) => `PROBLEM ${p}`), ...I.map((i) => `info ${i}`)];
  if (o.log !== false && typeof console !== 'undefined') console.log(`[director selftest] ${P.length} problem(s)\n${out.join('\n')}`);
  return out;
}

function run(P: string[], I: string[], seed: number): void {
  const bus = new EventBus();
  const rng = rng32(seed);
  const game = new Game({ bus, rng, persist: false });
  const world = flatWorld();
  const sim = new EnemySim(world, { bus, rng });
  const dir = new Director({ game, sim, world, rng });
  const { quests, player } = game;
  game.newGame();

  for (const p of dir.validate()) P.push(`validate: ${p}`);

  const zones = new Set<ZoneId>(), realms = new Set<Realm>();
  let discovered = 0, rideEvents = 0;
  bus.on('zoneEntered', (e) => zones.add(e.zone));
  bus.on('realmChanged', (e) => realms.add(e.realm));
  bus.on('discover', () => discovered++);
  bus.on('rideStart', () => rideEvents++);

  const look = (id: string): Vec3 | undefined => world.loc(id);
  const start = loc('start')!.pos;
  const pos: Vec3 = { x: start.x, y: start.y, z: start.z };
  const tick = (n = 6, dt = 0.05): void => { for (let i = 0; i < n; i++) { game.update(dt, pos, look); dir.update(dt, pos); } };
  const goto = (p: Vec3 | undefined, what: string): boolean => {
    if (!p) { P.push(`${what}: does not resolve`); return false; }
    pos.x = p.x; pos.y = p.y; pos.z = p.z;
    tick();
    return true;
  };

  // ---- kills (as selftest.ts simulates them)
  let nextId = 100000;
  const kill = (def: string, level: number, x: { elite?: string; boss?: string; camp?: string; zone?: ZoneId } = {}): void => {
    const d = ENEMIES[def];
    if (!d) return;
    bus.emit('enemyKilled', { enemyId: nextId++, def, level, rare: false, elite: x.elite, boss: x.boss, pos: { ...pos }, zone: x.zone ?? d.zone, camp: x.camp });
  };
  const killFor = (enemy: string, zone?: ZoneId, camp?: string): void => {
    if (ELITES[enemy]) { kill(ELITES[enemy].base, ELITES[enemy].level, { elite: enemy, zone, camp }); return; }
    if (BOSSES[enemy]) { kill(BOSSES[enemy].base, BOSSES[enemy].level, { boss: enemy, zone, camp }); return; }
    const c = CAMPS.find((x) => (!camp || x.id === camp) && (!zone || x.zone === zone) && x.enemies.some((e) => e.def === enemy));
    kill(enemy, c ? c.level[0] : ENEMIES[enemy]?.levels[0] ?? 1, { zone: zone ?? c?.zone, camp: camp ?? c?.id });
  };
  const killWaves = (): number => {
    let n = 0;
    for (const e of sim.enemies.slice()) {
      if (e.hp <= 0 || e.state === 'dying' || e.state === 'dead') continue;
      sim.damage(e, 1e9, { weapon: 'bow', crit: false, part: 'body', point: e.pos, dir: { x: 0, y: 0, z: 1 }, stagger: 0 });
      n++;
    }
    return n;
  };

  // ---- rides
  const rideTo = (id: string, at: string): boolean => {
    if (!goto(dir.resolve(id), `${at} ride ${id}`)) return false;
    if (dir.focus?.id !== 'ride:' + id) P.push(`${at}: at ride ${id} the focus is ${dir.focus?.id ?? 'nothing'} (active=${dir.interactables.find((x) => x.id === 'ride:' + id)?.active})`);
    const r = dir.use();
    if (r?.kind !== 'ride' || r.ride !== id) { P.push(`${at}: use() at ride ${id} gave ${JSON.stringify(r)}`); return false; }
    const rs = dir.ride;
    if (!rs) { P.push(`${at}: ride ${id} did not start`); return false; }
    const dur = rs.dur;
    let n = 0;
    while (dir.ride && n++ < 40000) {
      game.update(0.05, pos, look);
      dir.update(0.05, pos);
      pos.x = rs.pos.x; pos.y = rs.pos.y; pos.z = rs.pos.z;
      if (!Number.isFinite(rs.pos.x + rs.pos.y + rs.pos.z + rs.yaw + rs.pitch)) { P.push(`${at}: ride ${id} produced NaN`); break; }
    }
    if (dir.ride) { P.push(`${at}: ride ${id} never ended`); return false; }
    const def = RIDE_BY_ID[id], end = world.loc(def.to)!;
    const off = dist(pos, end);
    if (off > 35) P.push(`${at}: ride ${id} ended ${off.toFixed(1)} m from ${def.to}`);
    I.push(`ride ${id.padEnd(18)} ${dur.toFixed(1)} s, ends ${off.toFixed(1)} m from ${def.to}`);
    tick();
    return true;
  };

  // ---- one objective through the director
  const act = (q: QuestDef, ob: Objective, i: number): void => {
    const si = quests.stepIndex(q.id);
    const at = `${q.id}:${q.steps[si].id}`;
    const open = (): boolean => quests.stepIndex(q.id) === si && quests.objectiveOpen(q.id, i);
    switch (ob.kind) {
      case 'talk': {
        if (!goto(dir.resolve(ob.npc), `${at} npc ${ob.npc}`)) break;
        if (dir.focus?.id !== 'npc:' + ob.npc) P.push(`${at}: at ${ob.npc} the focus is ${dir.focus?.id ?? 'nothing'}`);
        if (dir.focus?.mark !== '?') P.push(`${at}: ${ob.npc} is not marked '?'`);
        const r = dir.use();
        if (r?.kind !== 'talk') P.push(`${at}: use() at ${ob.npc} gave ${r?.kind ?? 'null'}`);
        break;
      }
      case 'reach': goto(dir.resolve(ob.loc), `${at} reach ${ob.loc}`); break;
      case 'interact':
        for (let k = 0; k < needOf(ob) + 1 && open(); k++) {
          if (!goto(dir.resolve(ob.target), `${at} target ${ob.target}`)) break;
          const f = dir.focus;
          if (f?.kind !== 'target' || f.ref !== ob.target) { P.push(`${at}: at ${ob.target} the focus is ${f?.id ?? 'nothing'}`); break; }
          if (!f.prop) P.push(`${at}: ${f.id} has no prop`);
          const r = dir.use();
          if (r?.kind !== 'target' || r.target !== ob.target) P.push(`${at}: use() at ${ob.target} gave ${JSON.stringify(r)}`);
          else if (r.done === open()) P.push(`${at}: use() at ${ob.target} done=${r.done} but objective open=${open()}`);
        }
        break;
      case 'ride': rideTo(ob.ride, at); break;
      case 'kill': {
        if (ob.camp) {
          const c = CAMPS.find((x) => x.id === ob.camp);
          if (c && !sim.campEnabled(c)) P.push(`${at}: camp ${c.id} is gated off (requires ${c.requires})`);
        }
        for (const e of ids(ob.enemy)) if (ELITES[e] && !sim.uniqueEnabled(e)) P.push(`${at}: elite ${e} disabled`);
        const mk = quests.currentMarker(q.id);
        if (mk) goto(dir.resolve(mk), `${at} marker ${mk}`);
        const list = ids(ob.enemy);
        for (let k = 0; k < 500 && open(); k++) killFor(list[k % list.length], ob.zone, ob.camp);
        break;
      }
      case 'boss': {
        const b = BOSSES[ob.boss];
        if (!b) break;
        if (!sim.uniqueEnabled(b.id)) P.push(`${at}: boss ${b.id} disabled`);
        goto(dir.resolve(b.arena), `${at} arena ${b.arena}`);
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
        if (!goto(dir.resolve(ob.loc), `${at} defend ${ob.loc}`)) break;
        let spawned = 0;
        for (let t = 0; t < 4000 && open(); t++) { tick(1, 0.25); spawned += killWaves(); }
        if (!spawned) P.push(`${at}: defend at ${ob.loc} spawned nothing through the happening host`);
        break;
      }
      case 'collect': {
        const drop = Object.values(ENEMIES).find((e) => LOOT[e.loot]?.rolls.some((r) => r.item === ob.item));
        for (let k = 0; k < 400 && drop && open(); k++) killFor(drop.id);
        if (open()) player.give(ob.item, needOf(ob));
        break;
      }
    }
  };

  const play = (qid: string): void => {
    const q = QUESTS[qid];
    for (let guard = 0; guard < 80 && quests.status(qid) === 'active'; guard++) {
      const si = quests.stepIndex(qid), objs = q.steps[si].objectives;
      const mk = quests.currentMarker(qid);
      if (mk && !dir.resolve(mk)) P.push(`${qid}:${q.steps[si].id}: marker ${mk} does not resolve`);
      for (let i = 0; i < objs.length && quests.stepIndex(qid) === si && quests.status(qid) === 'active'; i++) {
        if (quests.objectiveOpen(qid, i)) act(q, objs[i], i);
      }
      if (quests.status(qid) === 'active' && quests.stepIndex(qid) === si) {
        P.push(`${qid}:${q.steps[si].id}: step not completable through the director; forcing`);
        for (let i = 0; i < objs.length; i++) quests.completeObjective(qid, i);
      }
    }
    if (quests.status(qid) === 'active') P.push(`${qid}: never completed`);
  };

  // ---- 1. the main quest
  tick();
  for (const qid of MAIN_QUEST_ORDER) {
    if (quests.status(qid) !== 'active') { P.push(`main ${qid} not auto-started (${quests.status(qid)}); forcing`); quests.start(qid, true); }
    play(qid);
  }
  I.push(`main quest done: ${MAIN_QUEST_ORDER.every((id) => quests.isDone(id))}, player level ${player.level}`);

  // ---- 2. travel rides stay usable both ways after the main quest
  for (const id of ['whisper_lift', 'whisper_lift_down', 'deep_lift', 'deep_lift_up', 'cart_glimmer', 'cart_glimmer_back']) rideTo(id, `free ${id}`);

  // ---- 3. side quests (accepted by talking to the giver) and hunts (from the board)
  const sides = Object.values(QUESTS).filter((q) => q.kind === 'side');
  for (let pass = 0; pass < 3; pass++) {
    for (const q of sides) {
      if (quests.status(q.id) !== 'available' || !q.giver) continue;
      if (!goto(dir.resolve(q.giver), `side ${q.id} giver`)) continue;
      if (dir.focus?.mark !== '!' && dir.focus?.mark !== '?') P.push(`side ${q.id}: giver ${q.giver} not marked '!' (mark '${dir.focus?.mark}')`);
      const r = dir.use();
      if (r?.kind !== 'talk' || quests.status(q.id) !== 'active') { P.push(`side ${q.id}: talking to ${q.giver} did not start it (${r?.kind})`); quests.start(q.id, true); }
      play(q.id);
    }
  }
  for (const q of sides) if (!quests.isDone(q.id)) P.push(`side ${q.id}: not done (${quests.status(q.id)})`);
  goto(dir.resolve('board:hunt'), 'hunt board');
  const br = dir.use();
  if (br?.kind !== 'board') P.push(`hunt board: use() gave ${br?.kind ?? 'null'}`);
  for (const id of HUNT_BOARD) {
    if (quests.status(id) !== 'available') { P.push(`hunt ${id}: ${quests.status(id)}`); continue; }
    quests.start(id);
    play(id);
    if (!quests.isDone(id)) P.push(`hunt ${id}: not done`);
  }

  // ---- 4. every quest reference resolves
  for (const q of Object.values(QUESTS)) {
    for (const st of q.steps) {
      if (st.marker && !dir.resolve(st.marker)) P.push(`${q.id}:${st.id}: marker ${st.marker} does not resolve`);
      for (const ob of st.objectives) {
        const ref = ob.kind === 'interact' ? ob.target : ob.kind === 'ride' ? ob.ride : ob.kind === 'talk' ? ob.npc : ob.kind === 'reach' || ob.kind === 'defend' ? ob.loc : undefined;
        if (ref && !dir.resolve(ref)) P.push(`${q.id}:${st.id}: ${ob.kind} ${ref} does not resolve`);
      }
    }
  }

  // ---- 5. collectibles, vendors, death
  for (const c of COLLECTIBLES) goto(dir.resolve(c.id), `collectible ${c.id}`);
  if (game.collected.size !== COLLECTIBLES.length) P.push(`collectibles: picked up ${game.collected.size}/${COLLECTIBLES.length} by walking over them`);
  for (const n of Object.values(NPCS)) {
    if (!n.vendor?.length) continue;
    goto(dir.resolve(n.id), `vendor ${n.id}`);
    const r = dir.use();
    if (r?.kind !== 'vendor') P.push(`vendor ${n.id}: use() gave ${r?.kind ?? 'null'} with no quest business`);
  }
  let hits = 0;
  dir.onPlayerHit = () => { hits++; };
  const hp0 = player.hp, v0 = { x: 0, y: 0, z: 0 };
  sim.onPlayerHit(5, v0, 'selftest', v0);
  if (!(player.hp < hp0) || hits !== 1) P.push(`hits: sim.onPlayerHit did not reach the player (hp ${hp0} -> ${player.hp}, callbacks ${hits})`);
  tick(10, 0.1); // hit invulnerability wears off
  let respawned: Vec3 | null = null;
  dir.onRespawn = (p) => { respawned = { ...p }; };
  player.damage(1e9, undefined, 'selftest');
  if (!player.dead) P.push('death: player did not die');
  if (Math.abs(dir.respawnIn - 3.5) > 1e-6) P.push(`death: respawnIn ${dir.respawnIn}, want 3.5`);
  tick(30, 0.1);
  if (!player.dead || respawned) P.push('death: respawned before 3.5 s');
  tick(10, 0.1);
  if (dir.respawnIn !== 0) P.push(`death: respawnIn still ${dir.respawnIn.toFixed(2)} after 4 s`);
  if (player.dead || !respawned) P.push('death: no respawn after 4 s');
  else I.push(`respawn at ${player.safeLoc} (${(respawned as Vec3).x.toFixed(0)}, ${(respawned as Vec3).y.toFixed(0)}, ${(respawned as Vec3).z.toFixed(0)})`);

  // ---- 6. places
  for (const z of ['stillwater', 'ashridge', 'brakkenhold', 'silverbough', 'hush'] as ZoneId[]) if (!zones.has(z)) P.push(`places: zone ${z} never entered`);
  for (const r of ['forest', 'mines', 'canopy', 'heartwood'] as Realm[]) if (!realms.has(r)) P.push(`places: realm ${r} never entered`);
  I.push(`places: ${discovered}/${allLocs().length} locations discovered, ${rideEvents} rides, ${dir.interactables.length} interactables`);
  for (const r of RIDES) if (!dir.interactables.find((x) => x.id === 'ride:' + r.id)?.active) P.push(`ride ${r.id}: not usable after every quest is done`);

  dir.dispose();
  game.dispose();
}
