// The reward card under a "Quest complete" banner: what the hand-in paid, one chip a line. A hand-in
// used to say only "Quest complete", and the xp, silver and things given went by in the feed
// unseen behind the talk (docs/REVIEW-R3-INTERIM.md, M4). Pure: it runs in the tests.
import { ITEMS, WEAPONS } from '../game/data';
import type { QuestReward } from '../game/types';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The card's HTML ('' when the quest paid nothing). */
export function rewardCard(rw: QuestReward): string {
  const out: string[] = [];
  if (rw.xp > 0) out.push(`<span class="xp"><b>+${rw.xp}</b> xp</span>`);
  if (rw.coins > 0) out.push(`<span class="ag"><b>+${rw.coins}</b> silver</span>`);
  // one chip a thing: a weapon's own bag item goes under its "New weapon" chip, two tonics are "× 2"
  const chips = new Map<string, { html: string; n: number }>();
  for (const id of [...(rw.unlock ?? []), ...(rw.items ?? [])]) {
    const w = Object.prototype.hasOwnProperty.call(WEAPONS, id) ? WEAPONS[id as keyof typeof WEAPONS] : null, it = ITEMS[id];
    const thing = w ?? it; if (!thing) continue;
    const c = chips.get(thing.name);
    if (c) { if (!w && !c.html.includes('New weapon')) c.n++; continue; }
    chips.set(thing.name, { html: `<span class="it ${thing.rarity}">${w ? 'New weapon: ' : ''}${esc(thing.name)}`, n: 1 });
  }
  for (const c of chips.values()) out.push(`${c.html}${c.n > 1 ? ` &times; ${c.n}` : ''}</span>`);
  return out.join('');
}
