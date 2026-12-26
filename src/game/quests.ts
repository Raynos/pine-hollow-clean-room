// Quest log: state per quest (locked / available / active / done) and objective counters for the
// current step of each active quest. Driven by bus events (enemyKilled, loot, bossEnd, interact,
// rideEnd) plus a small API for things only the world knows (talk, reach, defend completion).
import type { DialogueLine, GameEvents, LocId, Objective, QuestDef, Vec3, WeaponId } from './types';
import { bus as defaultBus, type EventBus } from './events';
import { BOSSES, CAMPS, ELITES, ENEMIES, HAPPENINGS, ITEMS, MAIN_QUEST_ORDER, NPCS, QUESTS, WEAPONS } from './data';
import { enemyXp, MAX_LEVEL, xpTotal } from './combat';
import { stationAt, type Station } from './passages';
import { currentTactic } from './fieldwork';
import { OFFERS, repliesFor } from './data/replies';
import type { PlayerState } from './player';

export type QuestStatus = 'locked' | 'available' | 'active' | 'done';
export interface ObjectiveLine { text: string; have: number; need: number; done: boolean }
/** A defend objective that is currently active (see Happenings). */
export interface DefendRef { quest: string; objective: number; loc: LocId; waves: { enemy: string; count: number; level: number }[] }
export type LocLookup = (id: LocId) => Vec3 | undefined;

interface Run { def: QuestDef; step: number; have: number[] }
export interface QuestLogJSON { replies?: Record<string, number>; active: { id: string; step: number; have: number[] }[]; done: Record<string, number>; tracked: string | null }

export const needOf = (o: Objective): number =>
  o.kind === 'kill' || o.kind === 'collect' ? Math.max(1, o.count) : o.kind === 'interact' ? Math.max(1, o.count ?? 1) : 1;
/** The journal lists the whole chapter. Maren's final hand-in excludes
 * experience already earned while carrying the seed up to the crown. */
export const handInReward = (q: QuestDef): QuestDef['reward'] =>
  q.id === 'mq9_king' ? { ...q.reward, xp: 0 } : q.reward;

const matchId = (spec: string | string[], id: string | undefined): boolean =>
  id !== undefined && (typeof spec === 'string' ? spec === id : spec.indexOf(id) >= 0);

export class QuestLog {
  /** quest shown on the HUD; the active main quest unless the player picks another */
  tracked: string | null = null;
  private runs: Run[] = [];
  private done = new Map<string, number>();
  private lines: DialogueLine[] = [];
  private talking = false;
  readonly replies = new Map<string, number>();
  private barkIx = new Map<string, number>();
  private readonly bus: EventBus;
  private readonly offs: (() => void)[] = [];

  constructor(private readonly player: PlayerState, o: { bus?: EventBus } = {}) {
    const b = this.bus = o.bus ?? defaultBus;
    this.offs.push(
      b.on('enemyKilled', (e) => this.onKill(e)),
      b.on('loot', (e) => this.each('collect', (ob) => (ob.item === e.item ? e.count : 0))),
      b.on('bossEnd', (e) => { if (e.win) this.each('boss', (ob) => (ob.boss === e.boss ? 1 : 0)); }),
      b.on('interact', (e) => this.each('interact', (ob) => (ob.target === e.target ? 1 : 0))),
      b.on('rideEnd', (e) => this.each('ride', (ob) => (ob.ride === e.ride ? 1 : 0))),
    );
  }

  dispose(): void { for (const f of this.offs) f(); this.offs.length = 0; }

  reset(): void {
    this.runs.length = 0; this.done.clear(); this.replies.clear(); this.barkIx.clear(); this.lines.length = 0; this.tracked = null;
  }

  // ---------------------------------------------------------------------------------------------
  // Queries
  status(id: string): QuestStatus {
    const def = QUESTS[id];
    if (!def) return 'locked';
    if (this.run(id)) return 'active';
    if (this.timesDone(id) > 0 && !def.repeatable) return 'done';
    if (def.requires) for (const r of def.requires) if (this.timesDone(r) === 0) return 'locked';
    return 'available';
  }

  timesDone(id: string): number { return this.done.get(id) ?? 0; }
  isDone(id: string): boolean { return this.timesDone(id) > 0; }

  /** Quests an NPC (or, without npcId, anyone incl. the hunt board) can hand out right now. */
  available(npcId?: string): QuestDef[] {
    const out: QuestDef[] = [];
    for (const id in QUESTS) {
      const d = QUESTS[id];
      if (d.kind === 'happening' || d.kind === 'main') continue;
      if (npcId !== undefined && d.giver !== npcId) continue;
      if (this.status(id) === 'available') out.push(d);
    }
    return out;
  }

  /** Ids of active quests, main quest first. */
  active(): string[] {
    const out = this.runs.map((r) => r.def.id);
    return out.sort((a, b) => Number(QUESTS[b].kind === 'main') - Number(QUESTS[a].kind === 'main'));
  }

  stepIndex(id: string): number { return this.run(id)?.step ?? -1; }

  objectiveText(id: string): ObjectiveLine[] {
    const r = this.run(id);
    if (!r) return [];
    const step = r.def.steps[r.step];
    return step.objectives.map((o, i) => {
      const need = needOf(o);
      const station = stationAt(id, step.id, r.have[i]);
      return { text: station?.hint ?? o.text, have: r.have[i], need, done: r.have[i] >= need };
    });
  }

  /**
   * Where the compass should point for a quest: a LocId, or an NPC id for talk objectives
   * (resolve with NPCS[id].loc). Undefined when there is nothing to point at.
   */
  currentMarker(id: string): string | undefined {
    const r = this.run(id);
    if (!r) return undefined;
    const st = r.def.steps[r.step];
    for (let i = 0; i < st.objectives.length; i++) {
      const o = st.objectives[i];
      if (r.have[i] >= needOf(o)) continue;
      // An area's centre can be a whole building away from its speaker,
      // clue or boarding lever. Resolve those to their live positions.
      if (o.kind === 'talk') return o.npc;
      if (o.kind === 'interact') return o.target;
      if (o.kind === 'ride') return o.ride;
      const station = stationAt(id, st.id, r.have[i]);
      if (station) return station.site;
      if (o.kind === 'kill' && st.huntMarkers?.[r.have[i]]) return st.huntMarkers[r.have[i]];
      if (st.marker) return st.marker;
      switch (o.kind) {
        case 'reach': case 'defend': return o.loc;
        case 'boss': return BOSSES[o.boss]?.arena;
        case 'kill': {
          if (o.camp) return CAMPS.find((c) => c.id === o.camp)?.loc;
          const first = typeof o.enemy === 'string' ? o.enemy : o.enemy[0];
          if (ELITES[first]) return ELITES[first].loc;
          const camp = CAMPS.find((c) => (!o.zone || c.zone === o.zone) && c.enemies.some((e) => matchId(o.enemy, e.def)));
          return camp?.loc;
        }
        case 'collect': return undefined;
      }
    }
    return undefined;
  }

  /** "questId:stepId" — that step is the current step of an active quest. */
  isStepActive(ref: string): boolean {
    const [q, s] = ref.split(':');
    const r = this.run(q);
    return !!r && r.def.steps[r.step]?.id === s;
  }

  /** "questId:stepId" — that step is current or behind us (quest done counts too). */
  isStepReached(ref: string): boolean {
    const [q, s] = ref.split(':');
    if (this.isDone(q)) return true;
    const r = this.run(q);
    if (!r) return false;
    const ix = r.def.steps.findIndex((st) => st.id === s);
    return ix >= 0 && r.step >= ix;
  }

  /** Objective `i` of the quest's current step exists and is not complete yet. */
  objectiveOpen(id: string, i: number): boolean {
    const r = this.run(id);
    return !!r && i >= 0 && i < r.have.length && r.have[i] < needOf(r.def.steps[r.step].objectives[i]);
  }

  /** First active, unfinished defend objective; fills `out` (no allocation) and returns true. */
  activeDefend(out: DefendRef): boolean {
    for (const r of this.runs) {
      const objs = r.def.steps[r.step].objectives;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.kind !== 'defend' || r.have[i] >= 1) continue;
        out.quest = r.def.id; out.objective = i; out.loc = o.loc; out.waves = o.waves;
        return true;
      }
    }
    return false;
  }

  // ---------------------------------------------------------------------------------------------
  // Commands
  /** Accept a quest. `force` starts happening quests and ignores requirements (world events, debug). */
  start(id: string, force = false): boolean {
    const def = QUESTS[id];
    if (!def || this.run(id) || def.steps.length === 0) return false;
    if (!force && this.status(id) !== 'available') return false;
    const r: Run = { def, step: 0, have: def.steps[0].objectives.map(() => 0) };
    this.runs.push(r);
    if (this.tracked === null || def.kind === 'main') this.tracked = id;
    this.bus.emit('questStarted', { quest: id });
    this.bus.emit('toast', { text: `${def.kind === 'main' ? 'Main quest' : 'Quest accepted'}: ${def.name}`, kind: 'info' });
    this.beginStep(r);
    this.flush();
    return true;
  }

  /** Drop an active quest without reward (failed happenings, abandoned hunts). */
  abandon(id: string): boolean {
    const i = this.runs.findIndex((r) => r.def.id === id);
    if (i < 0) return false;
    this.runs.splice(i, 1);
    if (this.tracked === id) this.tracked = this.pickTracked();
    return true;
  }

  private weaponWords(text: string): string {
    if (!text.includes('{dryGear}') && !text.includes('{shots}')) return text;
    const w = this.player.activeWeapon ?? this.player.loadout.find(Boolean);
    const bow = w === 'bow' || w === 'starstring', crossbow = w === 'crossbow';
    const gear = !w ? 'kit' : bow ? 'bowstring' : crossbow ? 'crossbow string' : w === 'thunderbore' ? 'pressure chamber' : 'cartridges';
    return text.replace('{dryGear}',gear).replace('{shots}',bow ? 'arrows' : crossbow ? 'bolts' : 'shots');
  }

  track(id: string | null): void { if (id === null || this.run(id)) this.tracked = id; }

  /**
   * Talk to an NPC. Returns the lines to show: an active talk objective's lines (plus any
   * step-complete / next-step lines), else a side-quest offer (which accepts it), else a bark.
   */
  talk(npcId: string): DialogueLine[] {
    this.talking = true;
    this.lines.length = 0;
    let handled = false, scene = '';
    for (let k = this.runs.length - 1; k >= 0 && !handled; k--) {
      const r = this.runs[k];
      const objs = r.def.steps[r.step].objectives;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.kind !== 'talk' || o.npc !== npcId || r.have[i] >= 1) continue;
        scene = r.def.id + '/' + r.def.steps[r.step].id + '/' + npcId;
        this.lines.push(...o.lines.map(line => ({ ...line, text: this.weaponWords(line.text) })));
        this.progress(r, i, 1);
        handled = true;
        break;
      }
    }
    const npc = NPCS[npcId];
    if (!handled) {
      // Side quests are accepted by talking; hunts are taken from the board UI via start().
      const offer = this.available(npcId).find((d) => d.kind !== 'hunt');
      if (offer) {
        scene = offer.id + '/offer/' + npcId;
        this.lines.push({ who: npc?.name ?? npcId, text: OFFERS[offer.id] ?? offer.summary });
        this.bus.emit('questOffered', { quest: offer.id });
        this.start(offer.id);
        handled = true;
      }
    }
    if (!handled && npc && npc.barks.length) {
      const n = this.barkIx.get(npcId) ?? 0;
      this.barkIx.set(npcId, n + 1);
      this.lines.push({ who: npc.name, text: this.weaponWords(npc.barks[n % npc.barks.length]) });
    }
    if (!scene && npcId === 'huntmaster') scene = 'board/marks/huntmaster';
    if (scene && repliesFor(scene,npcId).length && !this.replies.has(scene))
      this.lines.splice(1, 0, { who: 'You', text: '', reply: { scene, npc: npcId } });
    this.talking = false;
    const out = this.lines.slice();
    this.lines.length = 0;
    return out;
  }

  /** The player arrived at a location (trigger volumes); completes matching reach objectives. */
  notifyReach(loc: LocId): void { this.each('reach', (o) => (o.loc === loc ? 1 : 0)); }

  /** Equivalent to the world emitting `interact`. */
  interact(target: string): void { this.bus.emit('interact', { target }); }

  /** Equivalent to the world emitting `rideEnd`. */
  rideDone(ride: string): void { this.bus.emit('rideEnd', { ride }); }

  /** Match only the uncompleted part of this leg. A kill just before a
   * projectile arrives can change the station or finish the step. */
  station(): Station | undefined {
    for (const r of this.runs) {
      const station = stationAt(r.def.id, r.def.steps[r.step].id, r.have[0]);
      if (station) return station;
    }
  }

  fieldCredit(quest: string, step: string, station?: Station): boolean {
    const r = this.run(quest);
    if (!r || this.player.dead || r.def.steps[r.step].id !== step) return false;
    const st = r.def.steps[r.step], o = st.objectives[0];
    if (o.kind !== 'kill' || stationAt(quest,step,r.have[0]) !== station) return false;
    if (!station && currentTactic(this)?.quest !== quest) return false;
    const end = station?.end ?? o.count;
    if (end <= r.have[0]) return false;
    // Use normal enemy XP at the encounter level, with neither loot nor
    // hunt/deed credit. Matching only the remainder also protects old saves.
    const ids = typeof o.enemy === 'string' ? [o.enemy] : o.enemy;
    const camp = CAMPS.find(c => c.id === (station?.camp ?? o.camp));
    let xp = 0;
    for (let n = r.have[0]; n < end; n++) {
      const def = ENEMIES[ids[n % ids.length]];
      const level = camp?.level[0] ?? Math.max(def.levels[0],Math.min(def.levels[1],r.def.level));
      xp += enemyXp(def,level,this.player.level);
    }
    this.progress(r,0,end-r.have[0]);
    this.player.addXp(xp,station?.name ?? st.title);
    this.flush();
    return true;
  }

  /** Mark one objective of the current step complete (defend runs, scripted moments). */
  completeObjective(questId: string, objective: number): void {
    const r = this.run(questId);
    if (r && objective >= 0 && objective < r.have.length) this.progress(r, objective, needOf(r.def.steps[r.step].objectives[objective]));
    this.flush();
  }

  /** Per frame: completes reach objectives by distance. Allocation-free. */
  update(_dt: number, pos: Vec3, look: LocLookup): void {
    for (let k = this.runs.length - 1; k >= 0; k--) {
      const r = this.runs[k];
      if (!r) continue;
      const objs = r.def.steps[r.step].objectives;
      for (let i = 0; i < objs.length; i++) {
        const o = objs[i];
        if (o.kind !== 'reach' || r.have[i] >= 1) continue;
        const p = look(o.loc);
        if (!p) continue;
        const dx = p.x - pos.x, dy = p.y - pos.y, dz = p.z - pos.z;
        if (dx * dx + dy * dy + dz * dz <= o.radius * o.radius) { this.progress(r, i, 1); break; }
      }
    }
    this.flush();
  }

  /** Start the next main quest(s) whose requirements are met. Called after every completion. */
  autoStartMain(): void {
    for (const id of MAIN_QUEST_ORDER) {
      if (this.status(id) !== 'available') continue;
      this.bus.emit('questOffered', { quest: id });
      this.start(id);
      return;
    }
  }

  // ---------------------------------------------------------------------------------------------
  private run(id: string): Run | undefined {
    for (const r of this.runs) if (r.def.id === id) return r;
    return undefined;
  }

  private pickTracked(): string | null {
    for (const r of this.runs) if (r.def.kind === 'main') return r.def.id;
    return this.runs[0]?.def.id ?? null;
  }

  /** Apply `amount(objective)` to every matching objective of every active quest's current step. */
  private each<K extends Objective['kind']>(kind: K, amount: (o: Extract<Objective, { kind: K }>) => number): void {
    for (let k = this.runs.length - 1; k >= 0; k--) {
      const r = this.runs[k];
      if (!r) continue;
      const objs = r.def.steps[r.step].objectives;
      const step = r.step;
      for (let i = 0; i < objs.length && r.step === step && this.runs[k] === r; i++) {
        const o = objs[i];
        if (o.kind !== kind) continue;
        const n = amount(o as Extract<Objective, { kind: K }>);
        if (n > 0) this.progress(r, i, n);
      }
    }
    this.flush();
  }

  private onKill(e: GameEvents['enemyKilled']): void {
    if (e.by) return; // a lodge hunter's kill (src/game/life) counts for nobody's quest
    this.each('kill', (o) => {
      if (o.zone && o.zone !== e.zone) return 0;
      if (o.camp && o.camp !== e.camp) return 0;
      return matchId(o.enemy, e.def) || matchId(o.enemy, e.elite) || matchId(o.enemy, e.boss) ? 1 : 0;
    });
  }

  private progress(r: Run, i: number, n: number): void {
    const o = r.def.steps[r.step].objectives[i];
    const need = needOf(o);
    if (r.have[i] >= need) return;
    r.have[i] = Math.min(need, r.have[i] + n);
    this.bus.emit('questProgress', { quest: r.def.id, objective: i, have: r.have[i], need });
    for (let j = 0; j < r.have.length; j++) if (r.have[j] < needOf(r.def.steps[r.step].objectives[j])) return;
    this.advance(r);
  }

  private beginStep(r: Run, notify = false): void {
    const st = r.def.steps[r.step];
    r.have.length = st.objectives.length;
    r.have.fill(0);
    if (notify && r.def.id === 'mq9_king') {
      // Pay the seed and rings before observers checkpoint the new step.
      // Maren keeps the physical rewards for the walk home.
      const previous = r.def.steps[r.step - 1];
      if (previous.id === 'plant') this.player.addXp(r.def.reward.xp * 0.4, previous.title);
      if (previous.id === 'rings') this.crownReward();
    }
    if (notify) this.bus.emit('questStep', { quest: r.def.id, step: r.step });
    if (st.onStart) this.lines.push(...st.onStart);
    if (st.objectives.length === 0) this.advance(r);
  }

  private advance(r: Run): void {
    const st = r.def.steps[r.step];
    if (st.onDone) this.lines.push(...st.onDone);
    if (r.step + 1 >= r.def.steps.length) { this.complete(r); return; }
    r.step++;
    this.beginStep(r, true);
  }

  private crownReward(): void {
    const p = this.player;
    if (p.level >= MAX_LEVEL) return;
    // A short route may have skipped almost all incidental fights. Clearing
    // the upper rings earns the rest of the final rank in the same XP event.
    const gap = xpTotal(MAX_LEVEL) - xpTotal(p.level) - p.xp;
    const credit = Math.max(QUESTS.mq9_king.reward.xp * 0.6, gap);
    p.addXp(credit, 'The Upper Rings');
  }

  private complete(r: Run): void {
    const id = r.def.id;
    const i = this.runs.indexOf(r);
    if (i >= 0) this.runs.splice(i, 1);
    this.done.set(id, this.timesDone(id) + 1);
    const rw = handInReward(r.def), p = this.player;
    if (rw.xp > 0) p.addXp(rw.xp, r.def.name);
    if (rw.coins > 0) p.addCoins(rw.coins);
    if (rw.items) for (const it of rw.items) p.give(it, 1);
    if (rw.unlock) {
      for (const u of rw.unlock) {
        if (Object.prototype.hasOwnProperty.call(WEAPONS, u)) p.unlockWeapon(u as WeaponId);
        else if (ITEMS[u]) p.give(u, 1);
      }
    }
    this.bus.emit('questDone', { quest: id });
    this.bus.emit('toast', { text: `Quest complete: ${r.def.name}`, kind: 'good' });
    if (this.tracked === id) this.tracked = this.pickTracked();
    this.autoStartMain();
  }

  private flush(): void {
    if (this.talking || this.lines.length === 0) return;
    this.bus.emit('dialogue', { lines: this.lines.slice() });
    this.lines.length = 0;
  }

  // ---------------------------------------------------------------------------------------------
  toJSON(): QuestLogJSON {
    const done: Record<string, number> = {};
    for (const [k, v] of this.done) done[k] = v;
    return { ...(this.replies.size ? { replies: Object.fromEntries(this.replies) } : {}), active: this.runs.map((r) => ({ id: r.def.id, step: r.step, have: [...r.have] })), done, tracked: this.tracked };
  }

  fromJSON(raw: unknown, beaten?: ReadonlySet<string>): void {
    this.reset();
    if (!raw || typeof raw !== 'object') return;
    const j = raw as Partial<Record<keyof QuestLogJSON, unknown>>;
    if (j.done && typeof j.done === 'object') {
      for (const [k, v] of Object.entries(j.done as Record<string, unknown>)) {
        if (QUESTS[k] && typeof v === 'number' && v > 0) this.done.set(k, Math.floor(v));
      }
    }
    if (j.replies && typeof j.replies === 'object') {
      for (const [key,value] of Object.entries(j.replies)) {
        const npc = key.split('/')[2];
        if (typeof value === 'number' && Number.isInteger(value) && repliesFor(key,npc)[value]) this.replies.set(key,value);
      }
    }
    let eventLoaded = false;
    if (Array.isArray(j.active)) {
      for (const a of j.active as unknown[]) {
        if (!a || typeof a !== 'object') continue;
        const { id, step, have } = a as { id?: unknown; step?: unknown; have?: unknown };
        const def = typeof id === 'string' ? QUESTS[id] : undefined;
        if (!def || this.run(def.id)) continue;
        if (def.kind === 'happening') {
          if (eventLoaded || !HAPPENINGS.some(h => h.quest === def.id)) continue;
          eventLoaded = true;
        }
        const s = typeof step === 'number' && step >= 0 && step < def.steps.length ? Math.floor(step) : 0;
        const objs = def.steps[s].objectives;
        const h = objs.map((o, i) => {
          const v = Array.isArray(have) ? (have as unknown[])[i] : 0;
          return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(needOf(o), Math.floor(v))) : 0;
        });
        // Older checkpoint writers saved the next step with the preceding
        // step's completed counters. A live step can never be fully satisfied.
        let current = s;
        if (objs.length && objs.every((o,i) => h[i] >= needOf(o))) {
          const first = objs[0];
          if (objs.length === 1 && first.kind === 'boss' && beaten?.has(first.boss) && s+1 < def.steps.length)
            current++;
          h.length = def.steps[current].objectives.length;
          h.fill(0);
        }
        this.runs.push({ def, step: current, have: h });
      }
    }
    this.tracked = typeof j.tracked === 'string' && this.run(j.tracked) ? j.tracked : this.pickTracked();
    // Older saves paid this XP only at the lodge. Preserve health on load
    // and do not replay an XP event, cutscene, loot roll or quest transition.
    if (this.isStepReached('mq9_king:crown') && this.player.level < MAX_LEVEL) {
      this.player.level = MAX_LEVEL;
      this.player.xp = 0;
    }
  }
}
