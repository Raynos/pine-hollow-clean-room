// The hunter's hobbies, as saved state and rules (lane V): when each gathering node is back, what
// has been picked, the recipes known and made, the load in the gun, each weapon's upgrades, the
// caches opened and the rumours heard, the puzzles' states, and what a vendor would sell back.
// Pure (no three.js, no DOM): ./view.ts draws the world side, src/ui/hobbyui.ts the panels.
import type { WeaponId } from '../types';
import type { PlayerState } from '../player';
import { ITEMS, NPCS, WEAPONS } from '../data';
import { levelScale } from '../combat';
import {
  CACHES, CACHE_XP, CRAFT_FIRST_XP, HARVEST_XP, LOADS, NODE_KINDS, PUZZLES, PUZZLE_BY_ID, PUZZLE_XP, RECIPES, RECIPE_BY_ID, UPGRADES,
  upgradeMult, type BenchId, type CacheDef, type LoadId, type NodeKind, type RecipeDef,
} from './data';
import { freshPuzzle, parsePuzzle, press, type PressResult, type PuzzleState } from './puzzles';
import { BUYBACK_SLOTS, dayOf, priceOf, stockFor } from './shop';

export interface HobbyJSON {
  /** node id -> play time (s) when it can be picked again */
  nodes: Record<string, number>;
  picked: Partial<Record<NodeKind, number>>;
  caches: string[]; heard: string[]; notes: string[];
  puzzles: Record<string, PuzzleState>;
  recipes: string[]; made: string[];
  load: { id: LoadId; left: number } | null;
  upgrades: Partial<Record<WeaponId, number>>;
  buyback: [string, number][];
}

/** A node as Hobby needs to know it (./lay.ts lays them). */
export interface NodeRef { id: string; kind: NodeKind }
export interface Gift { item: string; n: number }

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const fin = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
/** A deterministic 0..1 from a string and a counter (what a harvest yields, never Math.random). */
export function roll(id: string, k: number): number {
  let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (k + 1) * 2654435761, 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

export class Hobby {
  readonly nodes = new Map<string, number>();
  readonly picked: Partial<Record<NodeKind, number>> = {};
  readonly caches = new Set<string>();
  readonly heard = new Set<string>();
  readonly notes = new Set<string>();
  readonly puzzles = new Map<string, PuzzleState>();
  readonly recipes = new Set<string>();
  readonly made = new Set<string>();
  load: { id: LoadId; left: number } | null = null;
  readonly upgrades = new Map<WeaponId, number>();
  readonly buyback: { item: string; price: number }[] = [];
  /** called whenever something worth saving changes (Game sets it to its touch) */
  onChange: () => void = () => {};
  labourShare: (bench: BenchId) => number = () => 1;
  keeper: () => boolean = () => false;

  reset(): void {
    this.nodes.clear(); for (const k of Object.keys(this.picked)) delete this.picked[k as NodeKind];
    this.caches.clear(); this.heard.clear(); this.notes.clear(); this.puzzles.clear();
    this.recipes.clear(); this.made.clear(); this.load = null; this.upgrades.clear(); this.buyback.length = 0;
  }

  // ---------------------------------------------------------------------------------------------
  // Gathering
  ready(id: string, now: number): boolean { const t = this.nodes.get(id); return t === undefined || now >= t; }
  /** Seconds until a node is back (0 = ready). */
  backIn(id: string, now: number): number { const t = this.nodes.get(id); return t === undefined ? 0 : Math.max(0, t - now); }

  /** Pick a ready node: the items go into the bags (with the loot event), the node rests. */
  harvest(node: NodeRef, now: number, player: PlayerState): Gift[] {
    if (!this.ready(node.id, now)) return [];
    const k = NODE_KINDS[node.kind], n0 = this.picked[node.kind] ?? 0;
    const n = k.yield[0] + Math.floor(roll(node.id, n0) * (k.yield[1] - k.yield[0] + 1));
    const out: Gift[] = [{ item: k.item, n }];
    if (k.bonus && roll(node.id + ':b', n0) < k.bonus.chance) out.push({ item: k.bonus.item, n: 1 });
    if (!player.canCarryAll(out)) return [];
    if ((node.kind === 'resin' || node.kind === 'amber') && this.keeper()) {
      out[0].n++;
      if (!player.canCarryAll(out)) out[0].n--;
    }
    for (const g of out) player.give(g.item, g.n);
    this.nodes.set(node.id, now + k.respawn);
    this.picked[node.kind] = n0 + 1;
    player.addXp(Math.round(HARVEST_XP * levelScale(player.level)), 'gathering');
    this.onChange();
    return out;
  }

  // ---------------------------------------------------------------------------------------------
  // Recipes and the bench
  knows(id: string): boolean { const r = RECIPE_BY_ID[id]; return !!r && (!!r.known || this.recipes.has(id)); }
  learn(id: string): boolean { if (!RECIPE_BY_ID[id] || this.knows(id)) return false; this.recipes.add(id); this.onChange(); return true; }
  knownRecipes(): RecipeDef[] { return RECIPES.filter((r) => this.knows(r.id)); }

  /** Why a recipe can't be made here and now, or null when it can. */
  whyNot(r: RecipeDef, bench: BenchId, player: PlayerState): string | null {
    if (!this.knows(r.id)) return 'Not learned yet';
    if (!r.benches.includes(bench)) return 'Not at this bench';
    for (const [id, n] of r.needs) if (player.count(id) < n) return `Needs ${n} ${ITEMS[id]?.name ?? id}`;
    if ((r.coins ?? 0) > player.coins) return `Needs ${r.coins} silver`;
    if ('item' in r.makes && player.room(r.makes.item) < r.makes.n) return 'Bags full';
    return null;
  }

  craft(r: RecipeDef, bench: BenchId, player: PlayerState): boolean {
    if (this.whyNot(r, bench, player)) return false;
    for (const [id, n] of r.needs) player.removeItem(id, n);
    if (r.coins) player.addCoins(-r.coins);
    if ('item' in r.makes) player.give(r.makes.item, r.makes.n);
    else {
      const L = LOADS[r.makes.load];
      this.load = this.load?.id === L.id ? { id: L.id, left: this.load.left + L.shots } : { id: L.id, left: L.shots };
    }
    if (!this.made.has(r.id)) { this.made.add(r.id); player.addXp(Math.round(CRAFT_FIRST_XP * levelScale(player.level)), 'crafting'); }
    this.onChange();
    return true;
  }

  tier(w: WeaponId): number { return this.upgrades.get(w) ?? 0; }
  workPrice(coins: number, bench: BenchId): number { return Math.ceil(coins * this.labourShare(bench)); }
  whyNotUpgrade(w: WeaponId, bench: BenchId, player: PlayerState): string | null {
    if (!player.owned.has(w)) return 'Not owned';
    const u = UPGRADES[this.tier(w)]; if (!u) return 'Fully upgraded';
    if (!u.benches.includes(bench)) return `Made at ${u.benches.map((b) => (b === 'lodge' ? 'the lodge' : b === 'forge' ? 'the forge' : 'the archive')).join(' or ')}`;
    for (const [id, n] of u.needs) if (player.count(id) < n) return `Needs ${n} ${ITEMS[id]?.name ?? id}`;
    const cost = this.workPrice(u.coins, bench);
    if (cost > player.coins) return `Needs ${cost} silver`;
    return null;
  }
  upgrade(w: WeaponId, bench: BenchId, player: PlayerState): boolean {
    if (this.whyNotUpgrade(w, bench, player)) return false;
    const u = UPGRADES[this.tier(w)];
    for (const [id, n] of u.needs) player.removeItem(id, n);
    player.addCoins(-this.workPrice(u.coins, bench));
    this.upgrades.set(w, u.tier);
    this.onChange();
    return true;
  }

  /** Every hit from weapon `w` is multiplied by this (its upgrades and the load in the gun). */
  damageMult(w: WeaponId | null | undefined): number {
    return (w ? upgradeMult(this.tier(w)) : 1) * (this.load && this.load.left > 0 ? LOADS[this.load.id].mult : 1);
  }
  /** A shot left the gun: the load has one fewer. */
  spendShot(): void {
    if (!this.load) return;
    if (--this.load.left <= 0) this.load = null;
    this.onChange();
  }

  // ---------------------------------------------------------------------------------------------
  // Caches and rumours
  /** The hunter talked with someone: the rumours they carry are heard. Returns the newly heard caches. */
  talked(npc: string): CacheDef[] {
    const out = CACHES.filter((c) => c.rumour.npc === npc && !this.heard.has(c.id));
    for (const c of out) this.heard.add(c.id);
    if (out.length) this.onChange();
    return out;
  }
  /** Open a cache: its silver and its one thing. False if already open. */
  openCache(c: CacheDef, player: PlayerState): Gift[] {
    if (this.caches.has(c.id) || !this.rewardFits([c.item], player)) return [];
    this.caches.add(c.id); this.heard.add(c.id);
    const out = this.pay(c.coins, [c.item], player);
    player.addXp(Math.round(CACHE_XP * levelScale(player.level)), 'a hidden cache');
    this.onChange();
    return out;
  }
  private rewardFits(items: string[], player: PlayerState): boolean {
    const goods = items.filter(id => !id.startsWith('recipe:')).map(item => ({ item, n: 1 }));
    return player.canCarryAll(goods);
  }

  private pay(coins: number, items: string[], player: PlayerState): Gift[] {
    const out: Gift[] = [];
    if (coins > 0) { player.addCoins(coins); out.push({ item: 'coin', n: coins }); }
    for (const it of items) {
      if (it.startsWith('recipe:')) { this.learn(it.slice(7)); out.push({ item: it, n: 1 }); }
      else if (ITEMS[it]) { player.give(it, 1); out.push({ item: it, n: 1 }); }
    }
    return out;
  }

  // ---------------------------------------------------------------------------------------------
  // Puzzles
  puzzle(id: string): PuzzleState {
    let st = this.puzzles.get(id);
    if (!st) { st = freshPuzzle(PUZZLE_BY_ID[id]); this.puzzles.set(id, st); }
    return st;
  }
  pressPiece(id: string, i: number, player: PlayerState): PressResult {
    const def = PUZZLE_BY_ID[id]; if (!def) return 'locked';
    const r = press(def, this.puzzle(id), i);
    if (r === 'solved') player.addXp(Math.round(PUZZLE_XP * levelScale(player.level)), def.name);
    if (r !== 'locked') this.onChange();
    return r;
  }
  readNote(id: string): boolean { if (this.notes.has(id)) return false; this.notes.add(id); this.onChange(); return true; }
  /** Open a solved puzzle's chest (once). */
  openPuzzle(id: string, player: PlayerState): Gift[] {
    const def = PUZZLE_BY_ID[id], st = this.puzzle(id);
    if (!def || !st.done || st.opened || !this.rewardFits(def.reward.items, player)) return [];
    st.opened = true;
    const out = this.pay(def.reward.coins, def.reward.items, player);
    this.onChange();
    return out;
  }

  // ---------------------------------------------------------------------------------------------
  // Vendors
  stock(npc: string, level: number, playTime: number) { return stockFor(npc, level, dayOf(playTime)); }
  /** Buy one of a stock row (an item, or a recipe page). */
  buy(id: string, price: number, player: PlayerState): boolean {
    if (!Number.isSafeInteger(price) || price <= 0 || player.coins < price) return false;
    if (id.startsWith('recipe:')) {
      const recipe = id.slice(7);
      if (!Object.hasOwn(RECIPE_BY_ID,recipe) || this.knows(recipe)) return false;
      player.addCoins(-price); this.learn(recipe); return true;
    }
    const d = ITEMS[id]; if (!d || player.room(id) < 1) return false;
    if (d.kind === 'weapon' && d.weapon && player.owned.has(d.weapon)) return false;
    player.addCoins(-price); player.give(id, 1); this.onChange();
    return true;
  }
  /** Sell one: the vendor keeps it a while for buy-back at the price paid. */
  sell(id: string, player: PlayerState): boolean {
    const price = player.sellPrice(id);
    if (!player.sell(id)) return false;
    this.buyback.unshift({ item: id, price });
    if (this.buyback.length > BUYBACK_SLOTS) this.buyback.length = BUYBACK_SLOTS;
    this.onChange();
    return true;
  }
  buyBack(index: number, player: PlayerState): boolean {
    const b = this.buyback[index]; if (!b || player.coins < b.price || player.room(b.item) < 1) return false;
    player.addCoins(-b.price); player.give(b.item, 1);
    this.buyback.splice(index, 1); this.onChange();
    return true;
  }
  /** The full price of a stock id (for tests and the economy check). */
  static price(id: string): number { return priceOf(id); }

  // ---------------------------------------------------------------------------------------------
  toJSON(): HobbyJSON {
    const puzzles: Record<string, PuzzleState> = {};
    for (const [k, v] of this.puzzles) puzzles[k] = { s: v.s.slice(), done: v.done, opened: v.opened };
    return {
      nodes: Object.fromEntries(this.nodes), picked: { ...this.picked },
      caches: [...this.caches], heard: [...this.heard], notes: [...this.notes], puzzles,
      recipes: [...this.recipes], made: [...this.made], load: this.load ? { ...this.load } : null,
      upgrades: Object.fromEntries(this.upgrades), buyback: this.buyback.map((b): [string, number] => [b.item, b.price]),
    };
  }

  /** Restore from untrusted data (an old save has none: everything starts fresh). */
  fromJSON(raw: unknown): void {
    this.reset();
    if (!isObj(raw)) return;
    if (isObj(raw.nodes)) for (const [k, v] of Object.entries(raw.nodes)) if (fin(v)) this.nodes.set(k, v);
    if (isObj(raw.picked)) for (const [k, v] of Object.entries(raw.picked)) if (Object.hasOwn(NODE_KINDS,k) && fin(v) && v >= 0) this.picked[k as NodeKind] = Math.floor(v);
    const cacheIds = new Set(CACHES.map((c) => c.id));
    for (const c of strs(raw.caches)) if (cacheIds.has(c)) this.caches.add(c);
    for (const c of strs(raw.heard)) if (cacheIds.has(c)) this.heard.add(c);
    for (const p of strs(raw.notes)) if (Object.hasOwn(PUZZLE_BY_ID,p)) this.notes.add(p);
    if (isObj(raw.puzzles)) for (const p of PUZZLES) if (raw.puzzles[p.id] !== undefined) this.puzzles.set(p.id, parsePuzzle(p, raw.puzzles[p.id]));
    for (const r of strs(raw.recipes)) if (Object.hasOwn(RECIPE_BY_ID,r)) this.recipes.add(r);
    for (const r of strs(raw.made)) if (Object.hasOwn(RECIPE_BY_ID,r)) this.made.add(r);
    if (isObj(raw.load) && typeof raw.load.id === 'string' && Object.hasOwn(LOADS,raw.load.id) && fin(raw.load.left) && raw.load.left >= 1) this.load = { id: raw.load.id as LoadId, left: Math.floor(raw.load.left) };
    if (isObj(raw.upgrades)) for (const [k, v] of Object.entries(raw.upgrades)) if (Object.hasOwn(WEAPONS,k) && fin(v) && v > 0) this.upgrades.set(k as WeaponId, Math.min(UPGRADES.length, Math.floor(v)));
    if (Array.isArray(raw.buyback)) for (const b of raw.buyback) if (Array.isArray(b) && typeof b[0] === 'string' && Object.hasOwn(ITEMS,b[0]) && fin(b[1]) && b[1] >= 0 && this.buyback.length < BUYBACK_SLOTS) this.buyback.push({ item: b[0], price: Math.floor(b[1]) });
  }
}

/** Every NPC a rumour names exists (for the self-test). */
export function rumourProblems(): string[] { return CACHES.filter((c) => !NPCS[c.rumour.npc]).map((c) => `cache ${c.id}: unknown npc ${c.rumour.npc}`); }
