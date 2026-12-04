// What each vendor sells (lane V): stock by vendor and level band, two rare things that change with
// every in-game day, and the last things the hunter sold, to buy back at what was paid for them.
// Pure: prices and lists only. The vendor panel (src/ui/hobbyui.ts) draws it; Hobby keeps buy-back.
import { ITEMS } from '../data';
import { BUY_MARKUP } from '../player';
import { RECIPE_BY_ID } from './data';

/** One in-game day, in seconds of play (the rare stock turns over this often). */
export const DAY_SECONDS = 24 * 60;
export const dayOf = (playTime: number): number => Math.floor(Math.max(0, playTime) / DAY_SECONDS);
/** Rare stock is dearer than the vendor's own goods. */
export const RARE_MARKUP = 1.25;
/** How many sold things a vendor keeps for buy-back. */
export const BUYBACK_SLOTS = 8;

/** `id`: an item id, or 'recipe:<id>' (a recipe page: buying it teaches the recipe). Shown from
 *  level `from`, and up to level `to` when given (cheap goods a vendor stops carrying). */
export interface StockEntry { id: string; from: number; to?: number }
export interface ShopDef { npc: string; stock: StockEntry[]; rares: StockEntry[] }

const trailGear: StockEntry[] = ['tack_saddle','tack_reins','tack_shoes'].map(id => ({ id, from: 10 }));
const e = (id: string, from = 1, to?: number): StockEntry => (to === undefined ? { id, from } : { id, from, to });

export const SHOPS: Record<string, ShopDef> = {
  // Hollow Lodge: the first counter, everything a new hunter needs and a little luck on a string
  quartermaster: { npc: 'quartermaster', stock: [
    e('tonic'), e('tonic_resin', 3), e('tonic_stonebrew', 8), e('m_sage', 1, 7), e('m_resin', 1, 7), e('recipe:r_sage_sachet'),
    e('ch_bristle_knot', 1, 9), e('ch_wolf_fang', 2, 9), e('ch_sage_sachet', 1, 7), e('w_revolver'), e('w_pistol', 4), ...trailGear,
  ], rares: [e('ch_antler_tine', 2), e('ch_ash_fletch', 3), e('ch_ember_coin', 5), e('m_raw_amber', 3), e('ch_ore_band', 6)] },
  // Barrow Sawmill: Ashridge goods
  sawyer: { npc: 'sawyer', stock: [
    e('tonic', 1, 10), e('tonic_resin'), e('m_resin', 1, 9), e('m_raw_amber', 4), e('ch_antler_tine', 3, 11), e('ch_ash_fletch', 4),
    e('ch_ember_coin', 5), e('w_lever'),
  ], rares: [e('ch_wolf_fang', 3), e('ch_glimmerstone', 6), e('tonic_stonebrew', 5), e('ch_bristle_knot', 3)] },
  // The Great Forge
  smith: { npc: 'smith', stock: [
    e('tonic_stonebrew'), e('m_ore', 7), e('m_glimmer_raw', 7), e('ch_ore_band', 7), e('ch_ember_coin', 7, 11), e('ch_thane_cog', 8),
    e('ch_glimmerstone', 8), e('w_thunderbore'), ...trailGear,
  ], rares: [e('ch_greybark_rune', 9), e('m_deep_cog', 8), e('m_glimmer_shard', 7), e('ch_tarn_pearl', 13)] },
  // The Market Hall: the Deep Kettle and the Ore Factor
  brewer: { npc: 'brewer', stock: [
    e('tonic', 1, 9), e('tonic_resin', 1, 12), e('tonic_stonebrew'), e('m_sage', 1, 12), e('tonic_moonwell', 11),
  ], rares: [e('ch_sage_sachet', 6), e('ch_bristle_knot', 6), e('m_sap_pearl', 10)] },
  orefactor: { npc: 'orefactor', stock: [
    e('m_ore'), e('m_glimmer_raw'), e('m_brass_gear', 7), e('m_glimmer_shard', 8), e('recipe:r_brakken_slugs', 7), e('m_chitin', 7, 12),
  ], rares: [e('ch_thane_cog', 8), e('ch_ore_band', 7), e('m_deep_cog', 9), e('ch_glimmerstone', 8)] },
  // Silverbough: the archive and the plaza
  archivist: { npc: 'archivist', stock: [
    e('tonic_moonwell'), e('ch_moonleaf', 10), e('ch_bough_knot', 10), e('ch_heart_ring', 13), e('w_starstring'), ...trailGear,
  ], rares: [e('ch_greybark_rune', 11), e('ch_amber_eye', 12), e('ch_storm_plume', 14), e('m_heart_amber', 14)] },
  herbalist: { npc: 'herbalist', stock: [
    e('tonic_moonwell'), e('tonic_stonebrew', 1, 13), e('m_silverleaf'), e('m_bough_sap'), e('m_sage'), e('recipe:r_moonsilver', 10),
    e('m_heart_resin', 12),
  ], rares: [e('m_sap_pearl', 10), e('ch_sage_sachet', 10), e('ch_bough_knot', 10), e('ch_moonleaf', 11)] },
};

/** What a recipe page costs. */
export const RECIPE_PRICE: Record<string, number> = { r_sage_sachet: 60, r_brakken_slugs: 320, r_moonsilver: 640 };

export interface StockRow { id: string; price: number; rare: boolean }

const hash = (a: number, b: number): number => { let h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const strHash = (s: string): number => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; };

/** The full price of a stock id (an item at the vendor's markup, or a recipe page). 0 = not for sale. */
export function priceOf(id: string): number {
  if (id.startsWith('recipe:')) return RECIPE_PRICE[id.slice(7)] ?? 0;
  const v = ITEMS[id]?.value ?? 0;
  return v > 0 ? Math.ceil(v * BUY_MARKUP) : 0;
}

/** The rare things a vendor has on `day`: two from its pool (those the hunter is level for), changing daily. */
export function raresFor(npc: string, level: number, day: number): string[] {
  const s = SHOPS[npc]; if (!s) return [];
  const pool = s.rares.filter((r) => level >= r.from && (r.to === undefined || level <= r.to)).map((r) => r.id);
  const out: string[] = []; const seed = strHash(npc);
  for (let k = 0; out.length < 2 && pool.length; k++) {
    const i = Math.floor(hash(seed + day * 101, k) * pool.length);
    out.push(pool.splice(i, 1)[0]);
  }
  return out;
}

/** What `npc` sells to a hunter of `level` on in-game `day`: the stock in its band, then the rares. */
export function stockFor(npc: string, level: number, day: number): StockRow[] {
  const s = SHOPS[npc]; if (!s) return [];
  const rows: StockRow[] = [];
  for (const it of s.stock) {
    if (level < it.from || (it.to !== undefined && level > it.to)) continue;
    const price = priceOf(it.id); if (price > 0) rows.push({ id: it.id, price, rare: false });
  }
  for (const id of raresFor(npc, level, day)) {
    if (rows.some((r) => r.id === id)) continue;
    const price = Math.ceil(priceOf(id) * RARE_MARKUP); if (price > 0) rows.push({ id, price, rare: true });
  }
  return rows;
}

/** A recipe page's name, for the panels. */
export function recipePageName(id: string): string { const r = RECIPE_BY_ID[id.slice(7)]; return r ? `Recipe: ${r.name}` : id; }
