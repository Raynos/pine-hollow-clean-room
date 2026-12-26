// The lodge as a home (lane Y), as saved state and rules: the stash chest, the bed and the Rested
// bonus, the trophies won and the beasts sighted, the daily board's contracts and streak, the deeds
// done, and the hunter's tallies (kills, deaths, distance). Pure (no three.js, no DOM): ./view.ts
// is the world side, src/ui/homeui.ts the panels. Game owns one Home and saves it as `home`.
import type { Game } from '../game';
import type { GameEvents, Realm } from '../types';
import type { Stack } from '../player';
import { BOSSES, ELITES, ENEMIES, ITEMS, QUESTS, RIDE_BY_ID } from '../data';
import { enemyXp, levelScale } from '../combat';
import { CACHES, NODE_KINDS, type NodeKind } from '../hobby/data';
import {
  CONTRACT_COINS, DEED_COINS, DEED_XP, HOME_LOC, REST_COOLDOWN, REST_KILLS, REST_MULT, STASH_SLOTS, TROPHY_BY_ID,
  contractsFor, dayOf, rideBase, streakBonus, trophyOf, type BoardCan, type Contract,
} from './data';
import { DEEDS, DEED_BY_ID } from './deeds';

export interface BoardState {
  /** the in-game day the contracts were written for (-1: none yet) */
  day: number;
  list: Contract[];
  /** progress of each contract, and the count it started from (harvests and caches are read from Hobby) */
  have: number[]; base: number[];
  claimed: boolean[];
  /** consecutive days with a claim, the last such day, the best run, every claim ever */
  streak: number; last: number; best: number; claims: number;
}

export interface HomeJSON {
  stash: [string, number][];
  rest: { left: number; at: number; n: number };
  trophies: string[]; seen: string[];
  board: BoardState;
  deeds: string[];
  ridden: string[];
  stats: { kills: number; deaths: number; walked: number; rode: number };
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const fin = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const stackOf = (id: string): number => { const d = ITEMS[id]; return d ? d.stack ?? (d.kind === 'charm' ? 1 : 99) : 0; };
/** Things a quest asks to be gathered: they stay in the bag. */
const QUEST_ITEMS = new Set(Object.values(QUESTS).flatMap((q) => q.steps.flatMap((s) => s.objectives.flatMap((o) => (o.kind === 'collect' ? [o.item] : [])))));
const freshBoard = (): BoardState => ({ day: -1, list: [], have: [], base: [], claimed: [], streak: 0, last: -99, best: 0, claims: 0 });

export type RestResult = { rested: boolean; wait: number };

export class Home {
  readonly stash: Stack[] = [];
  /** Rested: kills left on it, play time of the last night that gave it (-1e9: never), nights slept */
  rest = { left: 0, at: -1e9, n: 0 };
  readonly trophies = new Set<string>();
  readonly seen = new Set<string>();
  board: BoardState = freshBoard();
  readonly deeds = new Set<string>();
  /** rides ridden (the base id: a way there and its way back are one ride) */
  readonly ridden = new Set<string>();
  kills = 0; deaths = 0;
  /** metres on foot and on horseback */
  walked = 0; rode = 0;
  /** called whenever something worth saving changes (Game sets it to its touch) */
  onChange: () => void = () => {};
  private game: Game | null = null;
  private deedT = 0;

  get rests(): number { return this.rest.n; }

  reset(): void {
    this.stash.length = 0; this.rest = { left: 0, at: -1e9, n: 0 };
    this.trophies.clear(); this.seen.clear(); this.board = freshBoard(); this.deeds.clear(); this.ridden.clear();
    this.kills = 0; this.deaths = 0; this.walked = 0; this.rode = 0; this.deedT = 0;
  }

  /** Listen to the game's bus (Game calls this once). Returns the unsubscribers. */
  attach(g: Game): (() => void)[] {
    this.game = g;
    const b = g.bus;
    return [
      b.on('enemyKilled', (e) => this.onKill(e)),
      b.on('playerDied', () => { this.deaths++; this.onChange(); }),
      b.on('rideEnd', (e) => { const id = rideBase(e.ride); if (!RIDE_BY_ID[id]) return; this.ridden.add(id); this.count('ride', id); this.onChange(); }),
      b.on('happeningEnd', (e) => { if (e.success) { this.count('horn', ''); this.onChange(); } }),
      b.on('bossStart', (e) => this.see(e.boss)),
    ];
  }

  // ---------------------------------------------------------------------------------------------
  // The stash
  /** How many of `id` the stash can still take. */
  room(id: string): number {
    const size = stackOf(id); if (!size) return 0;
    let r = (STASH_SLOTS - this.stash.length) * size;
    for (const s of this.stash) if (s.item === id) r += size - s.count;
    return r;
  }
  /** Can this go in the chest at all (quest items stay in the bag, where the quests count them). */
  storable(id: string): boolean { const d = ITEMS[id]; return !!d && d.kind !== 'key' && d.kind !== 'weapon' && d.kind !== 'currency' && !QUEST_ITEMS.has(id); }
  /** An event counts toward today's contracts of its kind (kill, ride, horn). */
  private count(kind: Contract['kind'], target: string): void {
    const bd = this.board;
    bd.list.forEach((c, i) => { if (c.kind === kind && (c.target === '' || c.target === target) && bd.have[i] < c.need) { bd.have[i]++; this.doneToast(); } });
  }
  /** Put up to `n` of `id` from the bag into the chest. Returns how many went in. */
  deposit(id: string, n: number): number {
    const g = this.game; if (!g || !this.storable(id)) return 0;
    const p = g.player, k = Math.min(n, p.count(id), this.room(id));
    if (k <= 0 || !p.removeItem(id, k)) return 0;
    this.add(id, k); this.onChange();
    return k;
  }
  /** Take up to `n` of `id` from the chest into the bag. Returns how many came out. */
  withdraw(id: string, n: number): number {
    const g = this.game; if (!g) return 0;
    const have = this.stashed(id), k = Math.min(n, have, g.player.room(id));
    if (k <= 0) return 0;
    const added = g.player.addItem(id, k);
    this.take(id, added); this.onChange();
    return added;
  }
  stashed(id: string): number { let n = 0; for (const s of this.stash) if (s.item === id) n += s.count; return n; }
  private add(id: string, n: number): number {
    const size = stackOf(id); let left = n;
    for (const s of this.stash) { if (left <= 0) break; if (s.item !== id || s.count >= size) continue; const k = Math.min(left, size - s.count); s.count += k; left -= k; }
    while (left > 0 && this.stash.length < STASH_SLOTS) { const k = Math.min(left, size); this.stash.push({ item: id, count: k }); left -= k; }
    return n - left;
  }
  private take(id: string, n: number): void {
    let left = n;
    for (let i = this.stash.length - 1; i >= 0 && left > 0; i--) {
      const s = this.stash[i]; if (s.item !== id) continue;
      const k = Math.min(left, s.count); s.count -= k; left -= k;
      if (s.count <= 0) this.stash.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // The bed
  /** Seconds of play until the bed gives Rested again (0: now). */
  restWait(now: number): number { return Math.max(0, this.rest.at + REST_COOLDOWN - now); }
  get rested(): boolean { return this.rest.left > 0; }
  /** Sleep in the lodge bed: full health and the lodge as the place to wake after a fall, always;
   *  Rested (REST_KILLS kills at REST_MULT extra xp) once per in-game day. */
  sleep(): RestResult {
    const g = this.game; if (!g) return { rested: false, wait: 0 };
    const p = g.player, now = g.playTime;
    g.setSafe(HOME_LOC);
    if (!p.dead) p.heal(p.maxHp);
    const wait = this.restWait(now);
    if (wait > 0) { this.onChange(); return { rested: false, wait }; }
    this.rest = { left: REST_KILLS, at: now, n: this.rest.n + 1 };
    this.onChange();
    return { rested: true, wait: 0 };
  }

  // ---------------------------------------------------------------------------------------------
  // Kills: tallies, Rested, trophies, kill contracts
  private onKill(e: GameEvents['enemyKilled']): void {
    if (e.by) return;
    const g = this.game; if (!g) return;
    this.kills++;
    const elite = e.elite ? ELITES[e.elite] : undefined, boss = e.boss ? BOSSES[e.boss] : undefined;
    const def = ENEMIES[e.def] ?? (elite && ENEMIES[elite.base]) ?? (boss && ENEMIES[boss.base]);
    if (def && this.rest.left > 0) {
      this.rest.left--;
      const xp = Math.round(REST_MULT * enemyXp(def, e.level, g.player.level, { rare: e.rare, elite, boss }));
      if (xp > 0) g.player.addXp(xp, 'Rested', e.pos);
      if (this.rest.left === 0) g.bus.emit('toast', { text: 'You are no longer rested.', kind: 'info' });
    }
    const t = trophyOf(e);
    if (t) {
      this.seen.add(t);
      if (!this.trophies.has(t)) { this.trophies.add(t); g.bus.emit('toast', { text: `Trophy won: ${TROPHY_BY_ID[t].name}. It hangs in Hollow Lodge.`, kind: 'good' }); }
    }
    this.count('kill', e.def);
    this.onChange();
  }

  /** A trophy beast was sighted (the journal names it from now on). */
  see(id: string): void { if (TROPHY_BY_ID[id] && !this.seen.has(id)) { this.seen.add(id); this.onChange(); } }

  // ---------------------------------------------------------------------------------------------
  // The daily board
  /** What the world allows the board to ask today. */
  can(): BoardCan {
    const g = this.game;
    return {
      cache: (realm: Realm) => !!g && CACHES.some((c) => c.realm === realm && !g.hobby.caches.has(c.id)),
      ride: (id: string) => {
        if (!g) return false;
        if (this.ridden.has(id) || (g.expeditions.trained('guide') && (id === 'canoe_run' || id === 'zip_crag'))) return true;
        const [q, step] = (RIDE_BY_ID[id]?.unlock ?? '').split(':');
        if (!q) return false;
        if (g.quests.isDone(q)) return true;
        const def = g.quests.status(q) === 'active' ? g.quests.stepIndex(q) : -1;
        return def >= 0 && def >= stepIdx(q, step);
      },
    };
  }
  /** The current numbers a harvest or cache contract counts from. */
  private baseOf(c: Contract): number {
    const g = this.game; if (!g) return 0;
    if (c.kind === 'harvest') return g.hobby.picked[c.target as NodeKind] ?? 0;
    if (c.kind === 'cache') return CACHES.filter((x) => x.realm === c.target && g.hobby.caches.has(x.id)).length;
    return 0;
  }
  /** Turn the board over when the in-game day changes: finished contracts not yet claimed are paid. */
  private roll(day: number): void {
    const g = this.game; if (!g) return;
    const bd = this.board;
    if (bd.day === day && bd.list.length) return;
    let paid = 0;
    if (bd.day >= 0) bd.list.forEach((c, i) => { if (!bd.claimed[i] && bd.have[i] >= c.need) { this.payContract(i, bd.day); paid++; } });
    if (paid) g.bus.emit('toast', { text: `The board turned over: Aldo paid you for ${paid === 1 ? 'a finished contract' : paid + ' finished contracts'}.`, kind: 'good' });
    const list = contractsFor(day, g.player.level, this.can());
    this.board = { ...bd, day, list, have: list.map(() => 0), base: list.map((c) => this.baseOf(c)), claimed: list.map(() => false) };
    this.onChange();
  }
  private doneToast(): void { this.game?.bus.emit('toast', { text: 'Contract done: claim it at the hunting board in Hollow Lodge.', kind: 'good' }); }
  /** Contract i is finished and not yet claimed. */
  ready(i: number): boolean { const bd = this.board, c = bd.list[i]; return !!c && !bd.claimed[i] && bd.have[i] >= c.need; }
  /** Claim contract i at the board: its pay, and the streak's bonus with the day's first claim. Returns the silver paid or 0. */
  claim(i: number): number {
    if (!this.ready(i)) return 0;
    const coins = this.payContract(i, this.board.day);
    this.onChange();
    return coins;
  }
  private payContract(i: number, day: number): number {
    const g = this.game!, bd = this.board, c = bd.list[i];
    bd.claimed[i] = true; bd.claims++;
    let coins = c.coins, bonus = 0;
    if (bd.last !== day) {
      bd.streak = bd.last === day - 1 ? bd.streak + 1 : 1;
      bd.last = day; bd.best = Math.max(bd.best, bd.streak);
      bonus = Math.round(streakBonus(bd.streak) * levelScale(g.player.level));
      coins += bonus;
    }
    g.player.addCoins(coins);
    g.player.addXp(c.xp, 'a contract');
    return coins;
  }
  /** The streak bonus the next first claim of a day would pay (for the board's line). */
  nextBonus(): number {
    const g = this.game, bd = this.board; if (!g) return 0;
    if (bd.last === bd.day) return 0;
    const s = bd.last === bd.day - 1 ? bd.streak + 1 : 1;
    return Math.round(streakBonus(s) * levelScale(g.player.level));
  }

  // ---------------------------------------------------------------------------------------------
  // Deeds
  /** Check every deed not yet done; pay and announce the newly done (several at once: one line). Returns their ids. */
  checkDeeds(): string[] {
    const g = this.game; if (!g) return [];
    const got: string[] = [];
    for (const d of DEEDS) {
      if (this.deeds.has(d.id)) continue;
      const [have, need] = d.progress(g);
      if (have < need) continue;
      this.deeds.add(d.id); got.push(d.id);
      const s = levelScale(g.player.level);
      g.player.addCoins(Math.round(DEED_COINS * s));
      g.player.addXp(Math.round(DEED_XP * s), 'a deed');
    }
    if (got.length === 1) g.bus.emit('toast', { text: `Deed done: ${DEED_BY_ID[got[0]].name}. Written in your notebook.`, kind: 'good' });
    else if (got.length > 1) g.bus.emit('toast', { text: `${got.length} deeds done: written in your notebook.`, kind: 'good' });
    if (got.length) this.onChange();
    return got;
  }

  // ---------------------------------------------------------------------------------------------
  /** Per frame (Game.update): the board's day, harvest and cache contracts, the deeds (once a second). */
  update(dt: number): void {
    const g = this.game; if (!g) return;
    this.roll(dayOf(g.playTime));
    const bd = this.board;
    bd.list.forEach((c, i) => {
      if ((c.kind !== 'harvest' && c.kind !== 'cache') || bd.have[i] >= c.need) return;
      const h = Math.min(c.need, Math.max(0, this.baseOf(c) - bd.base[i]));
      if (h !== bd.have[i]) { bd.have[i] = h; if (h >= c.need) this.doneToast(); this.onChange(); }
    });
    if ((this.deedT -= dt) <= 0) { this.deedT = 1; this.checkDeeds(); }
  }

  /** The hunter moved this far (metres, on the ground, not by teleport or ride): on foot or mounted. */
  travel(m: number, mounted: boolean): void { if (!(m > 0)) return; if (mounted) this.rode += m; else this.walked += m; }

  // ---------------------------------------------------------------------------------------------
  toJSON(): HomeJSON {
    const bd = this.board;
    return {
      stash: this.stash.map((s): [string, number] => [s.item, s.count]),
      rest: { ...this.rest, at: Math.round(this.rest.at) },
      trophies: [...this.trophies], seen: [...this.seen],
      board: { ...bd, list: bd.list.map((c) => ({ ...c })), have: bd.have.slice(), base: bd.base.slice(), claimed: bd.claimed.slice() },
      deeds: [...this.deeds], ridden: [...this.ridden],
      stats: { kills: this.kills, deaths: this.deaths, walked: Math.round(this.walked), rode: Math.round(this.rode) },
    };
  }

  /** Restore from untrusted data (an old save has none: an empty chest, nothing won yet). */
  fromJSON(raw: unknown): void {
    this.reset();
    if (!isObj(raw)) return;
    if (Array.isArray(raw.stash)) for (const s of raw.stash) if (Array.isArray(s) && typeof s[0] === 'string' && this.storable(s[0])) this.add(s[0], Math.max(0, Math.floor(fin(s[1]))));
    if (isObj(raw.rest)) this.rest = { left: Math.max(0, Math.min(REST_KILLS, Math.floor(fin(raw.rest.left)))), at: fin(raw.rest.at, -1e9), n: Math.max(0, Math.floor(fin(raw.rest.n))) };
    for (const t of strs(raw.trophies)) if (TROPHY_BY_ID[t]) { this.trophies.add(t); this.seen.add(t); }
    for (const t of strs(raw.seen)) if (TROPHY_BY_ID[t]) this.seen.add(t);
    for (const d of strs(raw.deeds)) if (DEED_BY_ID[d]) this.deeds.add(d);
    for (const r of strs(raw.ridden)) if (RIDE_BY_ID[r]) this.ridden.add(rideBase(r));
    if (isObj(raw.stats)) { const s = raw.stats; this.kills = Math.max(0, Math.floor(fin(s.kills))); this.deaths = Math.max(0, Math.floor(fin(s.deaths))); this.walked = Math.max(0, fin(s.walked)); this.rode = Math.max(0, fin(s.rode)); }
    if (isObj(raw.board)) this.board = parseBoard(raw.board);
  }
}

/** The index of a quest's step by id (Infinity when it has none). */
function stepIdx(quest: string, step: string): number { const i = QUESTS[quest]?.steps.findIndex((s) => s.id === step) ?? -1; return i < 0 ? Infinity : i; }

const KINDS = new Set(['kill', 'harvest', 'cache', 'horn', 'ride']);
function validTarget(c: Contract): boolean {
  switch (c.kind) {
    case 'kill': return !!ENEMIES[c.target];
    case 'harvest': return c.target in NODE_KINDS;
    case 'cache': return CACHES.some((x) => x.realm === c.target);
    case 'horn': return c.target === '';
    case 'ride': return !!RIDE_BY_ID[c.target];
  }
}
function parseBoard(b: Record<string, unknown>): BoardState {
  const out = freshBoard();
  const list: Contract[] = [];
  if (Array.isArray(b.list)) for (const c of b.list.slice(0, 3)) {
    if (!isObj(c) || typeof c.kind !== 'string' || !KINDS.has(c.kind) || typeof c.target !== 'string') continue;
    const k: Contract = { kind: c.kind as Contract['kind'], target: c.target, need: Math.max(1, Math.floor(fin(c.need, 1))), coins: Math.max(0, Math.floor(fin(c.coins, CONTRACT_COINS))), xp: Math.max(0, Math.floor(fin(c.xp))) };
    if (validTarget(k)) list.push(k);
  }
  const nums = (v: unknown): number[] => list.map((_, i) => Math.max(0, Math.floor(fin(Array.isArray(v) ? v[i] : 0))));
  out.list = list;
  out.day = list.length ? Math.floor(fin(b.day, -1)) : -1;
  out.have = nums(b.have).map((h, i) => Math.min(h, list[i].need));
  out.base = nums(b.base);
  out.claimed = list.map((_, i) => Array.isArray(b.claimed) && b.claimed[i] === true);
  out.streak = Math.max(0, Math.floor(fin(b.streak))); out.last = Math.floor(fin(b.last, -99));
  out.best = Math.max(out.streak, Math.floor(fin(b.best))); out.claims = Math.max(0, Math.floor(fin(b.claims)));
  return out;
}
