// Item glyphs for the menus: 32x32 stroke icons in the same hand as icons.ts, keyed by ItemDef.icon.
import type { ItemDef } from '../game/types';
import { ICON, icon } from './icons';

const svg = (d: string, extra = ''): string => `<svg viewBox="0 0 32 32" aria-hidden="true">${d.split('|').map((p) => `<path d="${p}"/>`).join('')}${extra}</svg>`;
const dot = (x: number, y: number, r = 1.4): string => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`;

export const ITEM_ICON: Record<string, string> = {
  coin: svg('M16 10.5l-3.2 5h2l-2.4 4.2h7.2l-2.4-4.2h2z|M16 19.7v2.3', '<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="8" stroke-opacity=".45"/>'),
  charm: svg('M8 3c0 6 3 9.5 8 11.5|M24 3c0 6-3 9.5-8 11.5|M16 14.5l5.5 6.5-5.5 7.5-5.5-7.5z|M13 21h6', dot(16, 21, 1.2)),
  feather: svg('M25 4C15 6 9 14 7.5 27|M25 4c1 9-4 16.5-14.5 19.5|M7.5 27l-2 2.5|M11 21l7-2.2|M13.5 15.5l7-2.4|M17 10.5l5.5-2'),
  crystal: svg('M14 4l6 6-1.6 17h-8.8L8 10z|M8 10h12|M14 4v23|M21 15l4-3 3 4-2.2 11H20', ''),
  gear: ICON.gear,
  relic: svg('M8 5h16v12c0 6-4 9.2-8 11-4-1.8-8-5-8-11z|M16 9.5v13|M12 13.5l4 3.2 4-3.2|M12 19.5l4-3'),
  claw: svg('M7 27c1.5-8.5 5.5-15 12.5-19.5|M12.5 28c1.6-7 5-12.5 10.5-16|M18 29c1.6-5 4-8.5 8.5-11|M19.5 7.5l2.5-3.5|M23 12l3-2.6|M26.5 18l2.6-1.4'),
  tonic: ICON.tonic,
  key: svg('M15.5 16H29|M25 16v4.5|M29 16v5.5', '<circle cx="10" cy="16" r="5.5"/><circle cx="10" cy="16" r="2"/>'),
  seed: svg('M16 4c6.5 4 9.5 10.5 7.5 16.5-1.2 4-4 6.5-7.5 6.5s-6.3-2.5-7.5-6.5C6.5 14.5 9.5 8 16 4z|M16 4v23|M16 12l-4 3|M16 17.5l4.2 3'),
  pelt: svg('M10 4l2 4.5h8L22 4l3.5 6.5-2.2 4 3.2 8.5-5.5 4.5-5-2-5 2L5.5 23l3.2-8.5-2.2-4z|M16 12v8'),
  tusk: svg('M6 27c0-10.5 7-18.5 20-22-4.5 4.5-7.5 9.5-8.6 16|M6 27l4 1.5c1-5.5 3.4-9.6 7.4-13.5|M11 21l3 1.4'),
  page: svg('M9 4h11.5L25 8.5V28H9z|M20.5 4v4.5H25|M12.5 13.5h9|M12.5 17.5h9|M12.5 21.5h6'),
  gun: icon('revolver'), rifle: icon('lever'), bow: icon('bow'), pistol: icon('pistol'), crossbow: icon('crossbow'),
};

/** Glyph for an item: weapons use their weapon silhouette, everything else its ItemDef.icon. */
export function itemIcon(d: ItemDef | undefined): string {
  if (!d) return ITEM_ICON.relic;
  if (d.weapon) return icon(d.weapon);
  return ITEM_ICON[d.icon] ?? (d.kind === 'consumable' ? ICON.tonic : d.kind === 'charm' ? ITEM_ICON.charm : ITEM_ICON.relic);
}

/** Small UI glyphs used inside the panels. */
export const GLYPH: Record<string, string> = {
  coin: `<svg class="g-coin" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.6"/><circle cx="8" cy="8" r="4.2"/></svg>`,
  back: svg('M20 6L10 16l10 10'),
  plus: svg('M16 7v18|M7 16h18'),
  minus: svg('M7 16h18'),
  locate: svg('M16 3v6|M16 23v6|M3 16h6|M23 16h6', '<circle cx="16" cy="16" r="7"/><circle cx="16" cy="16" r="2" fill="currentColor" stroke="none"/>'),
  fit: svg('M5 11V5h6|M21 5h6v6|M27 21v6h-6|M11 27H5v-6'),
  lock: svg('M10 14V10a6 6 0 0 1 12 0v4|M8 14h16v13H8z|M16 19v3'),
  check: svg('M7 17l6 6 12-13'),
  pin: svg('M16 18v11|M11 4h10l-2 4 3 7H10l3-7z'),
  quest: svg('M16 5l9 11-9 11-9-11z|M16 12v5', dot(16, 21)),
  compass: svg('M16 4l3 12-3 12-3-12z|M4 16l12-3 12 3-12 3z'),
  skull: svg('M8 15a8 8 0 1 1 16 0v4l-2 2v4H10v-4l-2-2z|M13 25v-3|M19 25v-3', '<circle cx="12.5" cy="15" r="2"/><circle cx="19.5" cy="15" r="2"/>'),
};
