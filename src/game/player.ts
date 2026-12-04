// The player's persistent state: level/xp, health, coins, bags, weapons, charms.
// Listens to enemyKilled on the bus to award xp and roll loot. No three.js, no DOM.
import type { GameEvents, ItemDef, RidingBonuses, LocId, Vec3, WeaponId } from './types';
import { bus as defaultBus, type EventBus } from './events';
import { BOSSES, ELITES, ENEMIES, ITEMS, WEAPONS } from './data';
import {
  ARMOR_CAP, MAX_LEVEL, enemyXp, levelScale, playerMaxHp, reloadTime, rollLoot, xpToNext, zeroBonuses,
  type Bonuses, type Rng,
} from './combat';

export const INVENTORY_SLOTS = 40;
export const LOADOUT_SLOTS = 4;
export const CHARM_SLOTS = 3;
export const INVULN_TIME = 0.35;
export const RESPAWN_INVULN = 2;
export const REGEN_DELAY = 6;
export const REGEN_RATE = 0.04;
export const CONSUMABLE_COOLDOWN = 8;
/** Vendors charge this many times ItemDef.value (which is the sell price). */
export const BUY_MARKUP = 4;
export const DEFAULT_STACK = 99;
export const DEFAULT_SAFE_LOC: LocId = 'start';
export const COIN = 'coin';

export interface Stack { item: string; count: number }

export interface PlayerOptions { bus?: EventBus; rng?: Rng; /** global xp multiplier (tuning/selftest) */ xpMult?: number; luck?: number }

export interface PlayerJSON {
  level: number; xp: number; hp: number; coins: number;
  inv: [string, number][]; owned: WeaponId[]; loadout: (WeaponId | null)[]; active: number | null;
  ammo: Partial<Record<WeaponId, number>>; charms: (string | null)[]; discovered: LocId[]; safeLoc: LocId;
}

const isWeapon = (w: unknown): w is WeaponId => typeof w === 'string' && Object.prototype.hasOwnProperty.call(WEAPONS, w);
const num = (v: unknown, d: number): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const stackSize = (d: ItemDef): number => d.stack ?? (d.kind === 'charm' ? 1 : DEFAULT_STACK);

export class PlayerState {
  level = 1;
  xp = 0;
  hp = 100;
  coins = 0;
  dead = false;
  readonly inventory: Stack[] = [];
  readonly owned = new Set<WeaponId>();
  readonly loadout: (WeaponId | null)[] = new Array<WeaponId | null>(LOADOUT_SLOTS).fill(null);
  /** index into loadout of the weapon in hand; null = holstered */
  active: number | null = null;
  /** rounds currently in each weapon's magazine (reserve ammo is infinite) */
  readonly ammo: Partial<Record<WeaponId, number>> = {};
  readonly charms: (string | null)[] = new Array<string | null>(CHARM_SLOTS).fill(null);
  readonly tack: RidingBonuses = { gallop: 0, turn: 0, accel: 0 };
  readonly bonuses: Bonuses = zeroBonuses();
  readonly discovered = new Set<LocId>();
  safeLoc: LocId = DEFAULT_SAFE_LOC;
  invuln = 0;
  sinceHurt = 1e9;
  luck: number;
  xpMult: number;

  private cdIds: string[] = [];
  private cdLeft: number[] = [];
  private readonly bus: EventBus;
  private readonly rng: Rng;
  private readonly offs: (() => void)[] = [];

  constructor(o: PlayerOptions = {}) {
    this.bus = o.bus ?? defaultBus;
    this.rng = o.rng ?? Math.random;
    this.xpMult = o.xpMult ?? 1;
    this.luck = o.luck ?? 0;
    this.offs.push(this.bus.on('enemyKilled', (e) => this.onKill(e)));
    this.reset();
  }

  dispose(): void { for (const f of this.offs) f(); this.offs.length = 0; }

  reset(): void {
    this.level = 1; this.xp = 0; this.coins = 0; this.dead = false;
    this.inventory.length = 0; this.owned.clear(); this.loadout.fill(null); this.active = null;
    for (const k of Object.keys(this.ammo) as WeaponId[]) delete this.ammo[k];
    this.charms.fill(null); this.discovered.clear(); this.safeLoc = DEFAULT_SAFE_LOC;
    this.invuln = 0; this.sinceHurt = 1e9; this.cdIds.length = 0; this.cdLeft.length = 0;
    this.recalcBonuses();
    this.hp = this.maxHp;
  }

  get maxHp(): number { return playerMaxHp(this.level, this.bonuses); }
  get xpNext(): number { return xpToNext(this.level); }
  get activeWeapon(): WeaponId | null { return this.active === null ? null : this.loadout[this.active]; }

  // ---------------------------------------------------------------------------------------------
  // Per-frame: timers and out-of-combat regen. Allocation-free.
  update(dt: number): void {
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    for (let i = 0; i < this.cdLeft.length; i++) if (this.cdLeft[i] > 0) this.cdLeft[i] = Math.max(0, this.cdLeft[i] - dt);
    if (this.dead) return;
    this.sinceHurt += dt;
    const max = this.maxHp;
    if (this.sinceHurt >= REGEN_DELAY && this.hp < max) this.hp = Math.min(max, this.hp + max * REGEN_RATE * dt);
  }

  // ---------------------------------------------------------------------------------------------
  // Health
  /** Apply incoming damage; returns hp actually lost (0 while invulnerable or dead). */
  damage(amount: number, from: Vec3 | undefined, source: string): number {
    if (this.dead || this.invuln > 0 || amount <= 0) return 0;
    const armor = Math.min(ARMOR_CAP, Math.max(0, this.bonuses.armor));
    const dmg = Math.min(this.hp, Math.max(1, Math.round(amount * (1 - armor))));
    this.hp -= dmg;
    this.invuln = INVULN_TIME;
    this.sinceHurt = 0;
    this.bus.emit('playerHurt', { amount: dmg, from, source });
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.bus.emit('playerDied', { source });
    }
    return dmg;
  }

  heal(amount: number): number {
    if (this.dead || amount <= 0) return 0;
    const h = Math.min(amount, this.maxHp - this.hp);
    if (h <= 0) return 0;
    this.hp += h;
    this.bus.emit('playerHealed', { amount: Math.round(h) });
    return h;
  }

  /** Back on your feet at the last safe location with full health. Nothing is lost. */
  respawn(): void {
    this.dead = false;
    this.hp = this.maxHp;
    this.invuln = RESPAWN_INVULN;
    this.sinceHurt = 1e9;
    this.bus.emit('playerRespawn', { loc: this.safeLoc });
  }

  // ---------------------------------------------------------------------------------------------
  // Progression
  /** Adds xp (after charm and global multipliers); handles multi-level-ups. Returns xp granted. */
  addXp(amount: number, source: string, pos?: Vec3): number {
    if (amount <= 0 || this.level >= MAX_LEVEL) return 0;
    const xp = Math.max(1, Math.round(amount * this.xpMult * (1 + this.bonuses.xp)));
    this.xp += xp;
    this.bus.emit('xp', { amount: xp, source, pos });
    while (this.level < MAX_LEVEL && this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      if (this.level >= MAX_LEVEL) this.xp = 0;
      this.dead = false;
      this.hp = this.maxHp;
      this.bus.emit('levelUp', { level: this.level });
    }
    return xp;
  }

  addCoins(amount: number): void {
    if (!amount) return;
    this.coins = Math.max(0, this.coins + Math.round(amount));
    this.bus.emit('coins', { amount: Math.round(amount) });
  }

  // ---------------------------------------------------------------------------------------------
  // Bags. Coins and weapon items never take a slot.
  count(id: string): number {
    if (id === COIN) return this.coins;
    let n = 0;
    for (const s of this.inventory) if (s.item === id) n += s.count;
    return n;
  }

  hasItem(id: string, n = 1): boolean {
    const d = ITEMS[id];
    if (d?.kind === 'weapon' && d.weapon) return this.owned.has(d.weapon);
    return this.count(id) >= n;
  }

  /** How many of `id` would fit right now. */
  room(id: string): number {
    const d = ITEMS[id];
    if (!d) return 0;
    if (id === COIN || d.kind === 'currency' || d.kind === 'weapon') return Number.MAX_SAFE_INTEGER;
    const size = stackSize(d);
    let r = (INVENTORY_SLOTS - this.inventory.length) * size;
    for (const s of this.inventory) if (s.item === id) r += size - s.count;
    return r;
  }

  /** Check a whole reward before consuming its source. Different items share empty slots. */
  canCarryAll(items: readonly { item: string; n: number }[]): boolean {
    const empty = INVENTORY_SLOTS - this.inventory.length;
    const totals = new Map<string, number>();
    for (const { item, n } of items) totals.set(item, (totals.get(item) ?? 0) + n);
    let needed = 0;
    for (const [id, n] of totals) {
      const def = ITEMS[id];
      if (!def) return false;
      if (def.kind === 'currency' || def.kind === 'weapon') continue;
      const size = stackSize(def);
      const partial = this.room(id) - empty * size;
      needed += Math.ceil(Math.max(0, n - partial) / size);
    }
    return needed <= empty;
  }

  /** Silent add (no loot event). Returns how many were added. */
  addItem(id: string, count = 1): number {
    const d = ITEMS[id];
    if (!d || count <= 0) return 0;
    if (id === COIN || d.kind === 'currency') { this.coins += count; return count; }
    if (d.kind === 'weapon') return d.weapon && this.unlockWeapon(d.weapon) ? 1 : 0;
    const size = stackSize(d);
    let left = count;
    for (const s of this.inventory) {
      if (left <= 0) break;
      if (s.item !== id || s.count >= size) continue;
      const n = Math.min(left, size - s.count);
      s.count += n; left -= n;
    }
    while (left > 0 && this.inventory.length < INVENTORY_SLOTS) {
      const n = Math.min(left, size);
      this.inventory.push({ item: id, count: n });
      left -= n;
    }
    return count - left;
  }

  removeItem(id: string, count = 1): boolean {
    if (id === COIN) { if (this.coins < count) return false; this.coins -= count; return true; }
    if (this.count(id) < count) return false;
    let left = count;
    for (let i = this.inventory.length - 1; i >= 0 && left > 0; i--) {
      const s = this.inventory[i];
      if (s.item !== id) continue;
      const n = Math.min(left, s.count);
      s.count -= n; left -= n;
      if (s.count <= 0) this.inventory.splice(i, 1);
    }
    if (!this.hasItem(id)) {
      const slot = this.charms.indexOf(id);
      if (slot >= 0) this.equipCharm(slot, null);
    }
    return true;
  }

  /** Add with feedback: emits `loot` (quests count it) or `coins`; warns when bags are full. */
  give(id: string, count = 1, pos?: Vec3): number {
    const d = ITEMS[id];
    if (!d || count <= 0) return 0;
    if (id === COIN || d.kind === 'currency') { this.addCoins(count); return count; }
    if (d.kind === 'weapon' && d.weapon && this.owned.has(d.weapon)) {
      this.addCoins(Math.max(1, d.value ?? 10));
      return 0;
    }
    const added = this.addItem(id, count);
    if (added > 0) this.bus.emit('loot', { item: id, count: added, rarity: d.rarity, pos });
    if (added < count) this.bus.emit('toast', { text: `Bags full: ${d.name} left behind`, kind: 'warn' });
    return added;
  }

  // ---------------------------------------------------------------------------------------------
  // Weapons
  unlockWeapon(w: WeaponId): boolean {
    if (!isWeapon(w) || this.owned.has(w)) return false;
    this.owned.add(w);
    this.ammo[w] = WEAPONS[w].mag;
    const free = this.loadout.indexOf(null);
    if (free >= 0) this.loadout[free] = w;
    this.bus.emit('weaponUnlocked', { weapon: w });
    return true;
  }

  /** Put an owned weapon (or nothing) in a quick slot. A weapon lives in one slot at most. */
  setLoadout(slot: number, w: WeaponId | null): boolean {
    if (slot < 0 || slot >= LOADOUT_SLOTS || (w !== null && !this.owned.has(w))) return false;
    const was = this.activeWeapon;
    const other = w === null ? -1 : this.loadout.indexOf(w);
    if (other >= 0) this.loadout[other] = this.loadout[slot];
    this.loadout[slot] = w;
    if (this.activeWeapon !== was) this.equip(this.active !== null && this.loadout[this.active] ? this.active : null);
    return true;
  }

  /** Draw the weapon in a quick slot, or holster with null. */
  equip(slot: number | null): boolean {
    if (slot !== null && (slot < 0 || slot >= LOADOUT_SLOTS || !this.loadout[slot])) return false;
    this.active = slot;
    this.bus.emit('weaponEquipped', { weapon: this.activeWeapon });
    return true;
  }

  magazine(w: WeaponId): number { return this.ammo[w] ?? WEAPONS[w].mag; }

  /** Spend rounds from the magazine; false = empty, reload first. */
  fire(w: WeaponId, n = 1): boolean {
    const m = this.magazine(w);
    if (m < n) return false;
    this.ammo[w] = m - n;
    return true;
  }

  /** Finish a reload: full magazine, or `rounds` more for per-round reloaders. */
  reload(w: WeaponId, rounds?: number): void {
    const max = WEAPONS[w].mag;
    this.ammo[w] = rounds === undefined ? max : Math.min(max, this.magazine(w) + rounds);
  }

  reloadSeconds(w: WeaponId): number { return reloadTime(WEAPONS[w], this.bonuses); }

  // ---------------------------------------------------------------------------------------------
  // Charms
  equipCharm(slot: number, id: string | null): boolean {
    if (slot < 0 || slot >= CHARM_SLOTS) return false;
    if (id !== null) {
      if (ITEMS[id]?.kind !== 'charm' || !this.hasItem(id)) return false;
      const other = this.charms.indexOf(id);
      if (other >= 0 && other !== slot) this.charms[other] = null;
    }
    this.charms[slot] = id;
    this.recalcBonuses();
    return true;
  }

  private recalcBonuses(): void {
    const b = this.bonuses;
    b.damage = b.crit = b.reload = b.hp = b.speed = b.xp = b.armor = 0;
    this.tack.gallop = this.tack.turn = this.tack.accel = 0;
    for (const id of this.charms) {
      const item = id ? ITEMS[id] : undefined;
      if (item?.tack) this.tack[item.tack.stat] += item.tack.amount;
      const bonus = item?.bonus;
      if (!bonus) continue;
      b.damage += bonus.damage ?? 0; b.crit += bonus.crit ?? 0; b.reload += bonus.reload ?? 0;
      b.hp += bonus.hp ?? 0; b.speed += bonus.speed ?? 0; b.xp += bonus.xp ?? 0; b.armor += bonus.armor ?? 0;
    }
    this.hp = Math.min(this.hp, this.maxHp);
  }

  // ---------------------------------------------------------------------------------------------
  // Consumables. ItemDef.heal <= 1 is a share of max hp, above 1 a flat amount.
  cooldown(id: string): number {
    const i = this.cdIds.indexOf(id);
    return i < 0 ? 0 : this.cdLeft[i];
  }

  useConsumable(id: string): boolean {
    const d = ITEMS[id];
    if (this.dead || d?.kind !== 'consumable' || !this.hasItem(id) || this.cooldown(id) > 0) return false;
    const heal = d.heal ?? 0;
    if (heal > 0 && this.hp >= this.maxHp) return false;
    this.removeItem(id, 1);
    if (heal > 0) this.heal(heal <= 1 ? heal * this.maxHp : heal);
    let i = this.cdIds.indexOf(id);
    if (i < 0) { i = this.cdIds.length; this.cdIds.push(id); this.cdLeft.push(0); }
    this.cdLeft[i] = CONSUMABLE_COOLDOWN;
    return true;
  }

  // ---------------------------------------------------------------------------------------------
  // Vendors: ItemDef.value is the sell price; vendors charge BUY_MARKUP times that.
  // Keys, weapons and currency can't be sold.
  sellPrice(id: string): number {
    const d = ITEMS[id];
    if (!d || !d.value || d.kind === 'key' || d.kind === 'weapon' || d.kind === 'currency') return 0;
    return Math.max(1, Math.floor(d.value));
  }

  buyPrice(id: string): number {
    const v = ITEMS[id]?.value ?? 0;
    return v > 0 ? Math.ceil(v * BUY_MARKUP) : 0;
  }

  buy(id: string): boolean {
    const d = ITEMS[id];
    const price = this.buyPrice(id);
    if (!d || price <= 0 || this.coins < price || this.room(id) < 1) return false;
    if (d.kind === 'weapon' && d.weapon && this.owned.has(d.weapon)) return false;
    this.addCoins(-price);
    this.give(id, 1);
    return true;
  }

  sell(id: string): boolean {
    const price = this.sellPrice(id);
    if (price <= 0 || !this.removeItem(id, 1)) return false;
    this.addCoins(price);
    return true;
  }

  // ---------------------------------------------------------------------------------------------
  private onKill(e: GameEvents['enemyKilled']): void {
    if (e.by) return; // a lodge hunter's kill (src/game/life): no xp or loot for the player
    const elite = e.elite ? ELITES[e.elite] : undefined;
    const boss = e.boss ? BOSSES[e.boss] : undefined;
    const def = ENEMIES[e.def] ?? (elite && ENEMIES[elite.base]) ?? (boss && ENEMIES[boss.base]);
    if (!def) return;
    const opts = { rare: e.rare, elite, boss };
    this.addXp(enemyXp(def, e.level, this.level, opts), boss?.name ?? elite?.name ?? def.name, e.pos);
    const drop = rollLoot(boss?.loot ?? elite?.loot ?? def.loot, this.rng, this.luck + (e.rare ? 0.5 : 0));
    for (const s of drop.items) this.give(s.item, s.count, e.pos);
    // Tables roll coins at the enemy's base level; scale them to the level it was killed at.
    const base = boss ? boss.level : elite ? elite.level : def.levels[0];
    if (drop.coins > 0) this.addCoins(drop.coins * (e.rare ? 2 : 1) * levelScale(e.level) / levelScale(base));
  }

  // ---------------------------------------------------------------------------------------------
  toJSON(): PlayerJSON {
    return {
      level: this.level, xp: this.xp, hp: Math.round(this.hp), coins: this.coins,
      inv: this.inventory.map((s): [string, number] => [s.item, s.count]),
      owned: [...this.owned], loadout: [...this.loadout], active: this.active, ammo: { ...this.ammo },
      charms: [...this.charms], discovered: [...this.discovered], safeLoc: this.safeLoc,
    };
  }

  /** Restore from untrusted data; unknown ids are dropped, numbers are clamped. */
  fromJSON(raw: unknown): void {
    this.reset();
    if (!raw || typeof raw !== 'object') return;
    const j = raw as Partial<Record<keyof PlayerJSON, unknown>>;
    this.level = Math.min(MAX_LEVEL, Math.max(1, Math.floor(num(j.level, 1))));
    this.xp = Math.max(0, Math.min(num(j.xp, 0), xpToNext(this.level)));
    this.coins = Math.max(0, Math.floor(num(j.coins, 0)));
    if (Array.isArray(j.owned)) for (const w of j.owned) if (isWeapon(w)) this.owned.add(w);
    if (Array.isArray(j.inv)) {
      for (const s of j.inv) {
        if (!Array.isArray(s) || typeof s[0] !== 'string' || !ITEMS[s[0]]) continue;
        this.addItem(s[0], Math.max(0, Math.floor(num(s[1], 0))));
      }
    }
    if (Array.isArray(j.loadout)) {
      for (let i = 0; i < LOADOUT_SLOTS; i++) {
        const w: unknown = j.loadout[i];
        this.loadout[i] = isWeapon(w) && this.owned.has(w) && this.loadout.indexOf(w) < 0 ? w : null;
      }
    }
    const act = j.active;
    this.active = typeof act === 'number' && act >= 0 && act < LOADOUT_SLOTS && this.loadout[act] ? act : null;
    if (j.ammo && typeof j.ammo === 'object') {
      const a = j.ammo as Record<string, unknown>;
      for (const w of this.owned) this.ammo[w] = Math.max(0, Math.min(WEAPONS[w].mag, Math.floor(num(a[w], WEAPONS[w].mag))));
    } else for (const w of this.owned) this.ammo[w] = WEAPONS[w].mag;
    if (Array.isArray(j.charms)) {
      for (let i = 0; i < CHARM_SLOTS; i++) {
        const c: unknown = j.charms[i];
        if (typeof c === 'string') this.equipCharm(i, c);
      }
    }
    if (Array.isArray(j.discovered)) for (const l of j.discovered) if (typeof l === 'string') this.discovered.add(l);
    if (typeof j.safeLoc === 'string' && j.safeLoc) this.safeLoc = j.safeLoc;
    this.recalcBonuses();
    this.dead = j.hp === 0;
    this.hp = this.dead ? 0 : Math.max(1, Math.min(this.maxHp, num(j.hp, this.maxHp)));
  }
}
