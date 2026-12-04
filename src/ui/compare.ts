// Item compare in the shop and the bag: a thing set against what the hunter has on her now
// (docs/REVIEW-R3-INTERIM.md, U10: "item compare on hover"). A gun against the one in hand (or the
// first in the quick slots), a charm against the charms in her slots, a tonic against the best
// she carries. Pure numbers here, so the tests can read them; panels.ts draws them.
import { ITEMS, WEAPONS } from '../game/data';
import { weaponDamage, reloadTime, zeroBonuses, type Bonuses } from '../game/combat';
import type { ItemDef, WeaponId } from '../game/types';

export interface CmpRow { label: string; now: string; then: string; /** true: better, false: worse, null: the same */ up: boolean | null }
export interface Compare { against: string; rows: CmpRow[] }

/** What compare needs of the hunter. */
export interface CmpHunter {
  level: number; bonuses: Bonuses;
  loadout: readonly (WeaponId | null)[]; active: number | null;
  charms: readonly (string | null)[];
  inventory: readonly { item: string; count: number }[];
}

const r1 = (n: number): string => (Math.round(n * 10) / 10).toString();
const row = (label: string, now: number, then: number, show: (n: number) => string, lowBetter = false): CmpRow => {
  const d = then - now, same = Math.abs(d) < 1e-6 || show(now) === show(then);
  return { label, now: show(now), then: show(then), up: same ? null : (d > 0) !== lowBetter };
};
const BONUS: [keyof Bonuses, string, (v: number) => string][] = [
  ['damage', 'Weapon damage', (v) => `+${Math.round(v * 100)}%`], ['crit', 'Critical damage', (v) => `+${Math.round(v * 100)}%`],
  ['reload', 'Reload speed', (v) => `+${Math.round(v * 100)}%`], ['hp', 'Maximum health', (v) => `+${Math.round(v)}`],
  ['speed', 'Movement speed', (v) => `+${Math.round(v * 100)}%`], ['xp', 'Experience', (v) => `+${Math.round(v * 100)}%`],
  ['armor', 'Damage taken', (v) => `−${Math.round(v * 100)}%`],
];

/** The compare for an item, or null when there is nothing to set it against (or it is what she has on). */
export function compareItem(d: ItemDef, h: CmpHunter): Compare | null {
  if (d.weapon) {
    const inHand = h.active !== null ? h.loadout[h.active] : null;
    const mine = inHand ?? h.loadout.find((w): w is WeaponId => !!w) ?? null;
    if (!mine || mine === d.weapon) return null;
    const a = WEAPONS[mine], b = WEAPONS[d.weapon];
    const dmg = (w: typeof a): number => weaponDamage(w, h.level, 0, false, h.bonuses) * (w.pellets ?? 1);
    return {
      against: `your ${a.name}`,
      rows: [
        row('Damage', dmg(a), dmg(b), (n) => String(Math.round(n))),
        row('Fire rate', a.rpm, b.rpm, (n) => `${Math.round(n)} rpm`),
        row('Magazine', a.mag, b.mag, (n) => String(n)),
        row('Reload', reloadTime(a, h.bonuses), reloadTime(b, h.bonuses), (n) => `${r1(n)} s`, true),
        row('Range', a.falloff[1], b.falloff[1], (n) => `${n} m`),
      ],
    };
  }
  if (d.kind === 'charm' && d.bonus) {
    if (h.charms.includes(d.id)) return null;
    // into an empty slot if she has one, else in place of the worn charm nearest to it in kind
    const worn = h.charms.filter((c): c is string => !!c);
    const empty = worn.length < h.charms.length;
    const keys = (id: string): (keyof Bonuses)[] => Object.keys(ITEMS[id]?.bonus ?? {}) as (keyof Bonuses)[];
    const mineKeys = Object.keys(d.bonus) as (keyof Bonuses)[];
    const out = empty ? null : worn.find((c) => keys(c).some((k) => mineKeys.includes(k))) ?? worn[0];
    const now = { ...zeroBonuses() }, then = { ...zeroBonuses() };
    for (const c of worn) for (const k of keys(c)) { now[k] += ITEMS[c].bonus![k] ?? 0; if (c !== out) then[k] += ITEMS[c].bonus![k] ?? 0; }
    for (const k of mineKeys) then[k] += d.bonus[k] ?? 0;
    const rows = BONUS.filter(([k]) => now[k] > 0 || then[k] > 0).map(([k, label, show]) => row(label, now[k], then[k], show));
    return { against: out ? `your ${ITEMS[out].name} (swapped out)` : 'your charms (an empty slot)', rows };
  }
  if (d.kind === 'consumable' && d.heal) {
    let best: ItemDef | null = null;
    for (const s of h.inventory) { const t = ITEMS[s.item]; if (t?.kind === 'consumable' && t.heal && t.id !== d.id && (!best || t.heal > best.heal!)) best = t; }
    if (!best) return null;
    const show = (n: number): string => (n <= 1 ? `${Math.round(n * 100)}%` : String(Math.round(n)));
    return { against: `your ${best.name}`, rows: [row('Heals', best.heal!, d.heal, show)] };
  }
  return null;
}
