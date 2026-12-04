// Pure combat & progression formulas. No state, no events; randomness only through an injected rng.
import type { AttackDef, BossDef, EliteDef, EnemyDef, LootTable, WeaponDef } from './types';
import { LOOT } from './data';

export type Rng = () => number;

export const MAX_LEVEL = 15;

/** Everything charms can add. damage/crit/reload/speed/xp/armor are fractions (0.1 = 10%); hp is flat. */
export interface Bonuses { damage: number; crit: number; reload: number; hp: number; speed: number; xp: number; armor: number }
export const zeroBonuses = (): Bonuses => ({ damage: 0, crit: 0, reload: 0, hp: 0, speed: 0, xp: 0, armor: 0 });
/** Armor never removes more than this share of a hit. */
export const ARMOR_CAP = 0.6;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** The one power curve: enemy hp, weapon damage and xp all move 13% per level. */
export const levelScale = (level: number): number => 1.13 ** (level - 1);

/** XP needed to go from `level` to `level + 1`. Lane V pace: the old 90·L^1.6 plus a flat 70 (rounded
 *  to 5), so the first levels cost more (160 not 90 for level 2) and the last about the same. */
export const xpToNext = (level: number): number => (level >= MAX_LEVEL ? 0 : Math.round((90 * level ** 1.6 + 70) / 5) * 5);

/** Total xp from level 1 to reaching `level`. */
export function xpTotal(level: number): number {
  let t = 0;
  for (let l = 1; l < level; l++) t += xpToNext(l);
  return t;
}

/** 100 hp at level 1, +12 per level, plus flat charm hp. */
export const playerMaxHp = (level: number, b?: Bonuses): number => Math.round(100 + 12 * (level - 1) + (b ? b.hp : 0));

// ------------------------------------------------------------------------------------------------
// Weapons
//
// WeaponDef.damage is the per-projectile damage at WeaponDef.level. Enemy hp grows by levelScale,
// so a weapon must grow with the player too or it would fall off a cliff. The player's level is
// mapped to an "effective weapon level":
//   - above the weapon's level it climbs at 60% speed (OLD_WEAPON_RATE): the starter bow is still a
//     real weapon at 15 (about half the damage of a level-15 gun) but every new weapon is a jump;
//   - below the weapon's level it follows the player fully down, floored at weapon level - 4, so a
//     weapon gifted early is strong but not absurd.
// Range falloff is linear from full damage at falloff[0] to 50% at falloff[1] and beyond.
// Crits (weak-point hits) multiply by critMult * (1 + bonus crit).
const OLD_WEAPON_RATE = 0.6;
const EARLY_WEAPON_FLOOR = 4;

export function weaponLevelMult(def: WeaponDef, playerLevel: number): number {
  const d = playerLevel - def.level;
  const eff = d >= 0 ? d * OLD_WEAPON_RATE : Math.max(d, -EARLY_WEAPON_FLOOR);
  return 1.13 ** eff;
}

export function falloffMult(def: WeaponDef, distance: number): number {
  const [near, far] = def.falloff;
  if (distance <= near) return 1;
  if (distance >= far || far <= near) return 0.5;
  return 1 - 0.5 * ((distance - near) / (far - near));
}

export function weaponDamage(def: WeaponDef, playerLevel: number, distance: number, crit: boolean, b?: Bonuses): number {
  let dmg = def.damage * weaponLevelMult(def, playerLevel) * falloffMult(def, distance);
  if (b) dmg *= 1 + b.damage;
  if (crit) dmg *= def.critMult * (1 + (b ? b.crit : 0));
  return Math.max(1, Math.round(dmg));
}

/**
 * One projectile landing on an enemy: the weapon's damage at the hunter's level and range, and on a
 * weak point the enemy's own weak-point multiplier in place of the weapon's crit (so a wolf's head
 * is worth the same to every gun). The one formula the game and the tests share.
 */
export function hitDamage(def: WeaponDef, playerLevel: number, distance: number, part: 'body' | 'weak', enemy: EnemyDef, b?: Bonuses): number {
  const crit = part === 'weak';
  return weaponDamage(def, playerLevel, distance, crit, b) * (crit ? enemy.weakPoint.mult / def.critMult : 1);
}

/** Seconds for a full reload (or one round for per-round reloaders) with charm bonuses. */
export const reloadTime = (def: WeaponDef, b?: Bonuses): number => def.reload * clamp(1 - (b ? b.reload : 0), 0.4, 1.5);

// ------------------------------------------------------------------------------------------------
// Enemies. Normal enemies are defined at def.levels[0]; elites/bosses carry their own level.
export interface EnemyOpts { rare?: boolean; elite?: EliteDef; boss?: BossDef }

export const RARE_HP = 2.2;
export const RARE_DMG = 1.3;
export const RARE_XP = 2.5;
export const ELITE_XP = 8;
export const BOSS_XP = 25;

export function enemyHp(def: EnemyDef, level: number, o: EnemyOpts = {}): number {
  if (o.boss) return Math.round(o.boss.hp * levelScale(level) / levelScale(o.boss.level));
  let hp = def.hp * levelScale(level) / levelScale(def.levels[0]);
  if (o.elite) hp *= o.elite.hpMult;
  else if (o.rare) hp *= RARE_HP;
  return Math.round(hp);
}

// Enemy damage follows the player's hp curve (not levelScale), so a same-level enemy always takes
// the same share of the player's health per hit, at level 1 and at level 15.
const hpCurve = (level: number): number => 100 + 12 * (level - 1);

export function enemyDamage(attack: AttackDef, def: EnemyDef, level: number, o: EnemyOpts = {}): number {
  const base = o.boss ? o.boss.level : def.levels[0];
  let dmg = attack.damage * hpCurve(level) / hpCurve(base);
  if (o.elite) dmg *= o.elite.dmgMult;
  else if (o.rare) dmg *= RARE_DMG;
  return Math.max(1, Math.round(dmg));
}

/** Out-level penalty: full xp up to 2 levels above the enemy, -25% per level after, ~0 at 6+. */
export function levelGapMult(enemyLevel: number, playerLevel: number): number {
  const gap = playerLevel - enemyLevel;
  if (gap >= 6) return 0.02;
  if (gap >= 3) return 1 - (gap - 2) * 0.25;
  if (gap < 0) return 1 + Math.min(-gap, 4) * 0.1; // punching up pays a little extra
  return 1;
}

export function enemyXp(def: EnemyDef, level: number, playerLevel: number, o: EnemyOpts = {}): number {
  let xp = def.xp * levelScale(level) / levelScale(def.levels[0]);
  // Boss base defs (behavior 'boss') already carry boss-sized xp; a boss built on a plain enemy gets the bonus.
  if (o.boss) xp *= def.behavior === 'boss' ? 1 : BOSS_XP;
  else if (o.elite) xp *= ELITE_XP;
  else if (o.rare) xp *= RARE_XP;
  return Math.max(1, Math.round(xp * levelGapMult(level, playerLevel)));
}

// ------------------------------------------------------------------------------------------------
// Loot
export interface LootStack { item: string; count: number }
export interface LootDrop { items: LootStack[]; coins: number }

const rollInt = (rng: Rng, lo: number, hi: number): number => lo + Math.floor(rng() * (hi - lo + 1));

/** Roll a loot table. `luck` raises every chance proportionally (0.2 = +20%), capped at 100%. */
export function rollLoot(tableId: string, rng: Rng, luck = 0, tables: Record<string, LootTable> = LOOT): LootDrop {
  const t = tables[tableId];
  const out: LootDrop = { items: [], coins: 0 };
  if (!t) return out;
  out.coins = rollInt(rng, t.coins[0], t.coins[1]);
  for (const e of t.rolls) {
    if (rng() >= Math.min(1, e.chance * (1 + luck))) continue;
    const n = rollInt(rng, e.min ?? 1, e.max ?? e.min ?? 1);
    if (n > 0) out.items.push({ item: e.item, count: n });
  }
  return out;
}
