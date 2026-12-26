// The hobbies' panel pages (lane V), built from the vendor and journal rows that ./panels.ts
// already styles (no new layout): the crafting bench, a vendor's stock by level band with the
// day's rares and recipe pages, the buy-back list, and the journal's Hunter's Notebook (caches
// found n of N with the rumours heard, the puzzles, what has been gathered, the recipe book).
// Every control is a tap (data-act, handled in Panels.act).
import type { Game } from '../game/game';
import type { ItemDef, Rarity, WeaponId } from '../game/types';
import { ITEMS, NPCS, WEAPONS, WEAPON_ORDER } from '../game/data';
import { BENCHES, CACHES, LOADS, NODE_KINDS, PUZZLES, RECIPES, UPGRADES, upgradeMult, type BenchId, type NodeKind, type RecipeDef } from '../game/hobby/data';
import { recipePageName } from '../game/hobby/shop';
import { GLYPH, itemIcon } from './itemicons';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'));
const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
const coin = (n: number): string => `<span class="pp-coin">${GLYPH.coin}${fmt(n)}</span>`;
const rc = (r: Rarity): string => `r-${r}`;
/** a heading or line across both columns of the vendor grid */
const WIDE = ' style="grid-column:1/-1"';
const RARITY_NAME: Record<Rarity, string> = { common: 'Common', fine: 'Fine', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
const PAGE: ItemDef = { id: 'page', name: 'Recipe page', kind: 'key', rarity: 'fine', icon: 'page', value: 0 } as unknown as ItemDef;

function needsLine(needs: [string, number][], coins: number | undefined, g: Game): string {
  const p = g.player;
  const parts = needs.map(([id, n]) => { const have = p.count(id); return `<span${have < n ? ' class="poor"' : ''}>${esc(ITEMS[id]?.name ?? id)} ${Math.min(have, n)}/${n}</span>`; });
  if (coins) parts.push(`<span${p.coins < coins ? ' class="poor"' : ''}>${fmt(coins)} silver</span>`);
  return parts.join(' · ');
}
function makesName(r: RecipeDef): string { return 'item' in r.makes ? `${ITEMS[r.makes.item]?.name ?? r.makes.item}${r.makes.n > 1 ? ' ×' + r.makes.n : ''}` : LOADS[r.makes.load].name; }
function makesDef(r: RecipeDef): ItemDef | undefined { return 'item' in r.makes ? ITEMS[r.makes.item] : ITEMS.m_raw_amber; }

// ------------------------------------------------------------------------------------------------
/** The bench: recipes made here, the weapon upgrades, the load in the gun. */
export function craftHtml(g: Game, bench: BenchId): string {
  const h = g.hobby, p = g.player, b = BENCHES[bench];
  let rows = `<p class="pp-intro"${WIDE}>${esc(b.blurb)}</p>`;
  if (h.load) rows += `<div class="pp-vrow r-fine"><div class="pp-ic r-fine">${itemIcon(ITEMS.m_raw_amber)}</div><div class="tx"><b class="r-fine">In the gun: ${esc(LOADS[h.load.id].name)}</b><small>${h.load.left} shots left · ${Math.round((LOADS[h.load.id].mult - 1) * 100)}% harder</small></div></div>`;
  rows += `<h4 class="pp-h"${WIDE}>Recipes</h4>`;
  for (const r of RECIPES) {
    if (!r.benches.includes(bench)) continue;
    const known = h.knows(r.id), why = h.whyNot(r, bench, p), d = makesDef(r), rar = d?.rarity ?? 'common';
    const sub = known ? needsLine(r.needs, r.coins, g) + ('load' in r.makes ? ` · ${esc(LOADS[r.makes.load].desc)}` : '') : esc(r.learn ?? 'Not yet learned');
    const btn = !known ? `<span class="pp-tag">Locked</span>` : `<button type="button" class="pp-btn sm gold" data-act="craft" data-arg="${r.id}"${why ? ' disabled' : ''}>Make</button>`;
    rows += `<div class="pp-vrow ${rc(rar)}${known ? '' : ' dim'}" data-row="${r.id}"><div class="pp-ic ${rc(rar)}">${itemIcon(d)}</div><div class="tx"><b class="${rc(rar)}">${esc(known ? makesName(r) : r.name)}</b><small>${sub}</small></div>${btn}</div>`;
  }
  const rate = h.labourShare(bench) < 1 ? `<small>${bench === 'lodge' ? 'Mill timber' : 'Hot forge'} · 25% off</small>` : '';
  rows += `<h4 class="pp-h"${WIDE}>Weapon work${rate}</h4>`;
  let any = false;
  for (const w of WEAPON_ORDER as WeaponId[]) {
    if (!p.owned.has(w)) continue;
    any = true;
    const t = h.tier(w), u = UPGRADES[t], why = h.whyNotUpgrade(w, bench, p), d = ITEMS['w_' + w];
    const now = t ? `${UPGRADES[t - 1].name} · +${Math.round((upgradeMult(t) - 1) * 100)}% damage` : 'As bought';
    const sub = u ? `${now} → <em>${esc(u.name)}</em>: ${needsLine(u.needs, h.workPrice(u.coins, bench), g)}${why && !why.startsWith('Needs') ? ` · ${esc(why)}` : ''}` : `${now} · fully worked`;
    const btn = u ? `<button type="button" class="pp-btn sm gold" data-act="upgrade" data-arg="${w}"${why ? ' disabled' : ''}>Work</button>` : `<span class="pp-tag">Done</span>`;
    rows += `<div class="pp-vrow ${rc(d?.rarity ?? 'common')}" data-row="${w}"><div class="pp-ic ${rc(d?.rarity ?? 'common')}">${itemIcon(d)}</div><div class="tx"><b>${esc(WEAPONS[w].name)}</b><small>${sub}</small></div>${btn}</div>`;
  }
  if (!any) rows += `<div class="pp-hint pad">No weapons to work on.</div>`;
  return `<div class="pp-vlist pp-scroll" data-sk="craft">${rows}</div><div class="pp-vfoot"><span>Bag <b>${p.inventory.length}</b></span><span>Gather herbs, resin, ore and crystal in the wilds</span></div>`;
}

// ------------------------------------------------------------------------------------------------
/** A vendor's buy list: the stock for the hunter's level, the day's rares, recipe pages. */
export function stockHtml(g: Game, npc: string, vendLine: (d: ItemDef) => string, compare?: (d: ItemDef, owned: boolean) => string): string {
  const p = g.player, h = g.hobby;
  let rows = '';
  for (const s of h.stock(npc, p.level, g.playTime)) {
    if (s.id.startsWith('recipe:')) {
      const known = h.knows(s.id.slice(7)), poor = p.coins < s.price;
      const btn = known ? `<span class="pp-tag">Known</span>` : `<button type="button" class="pp-btn sm gold" data-act="hbuy" data-arg="${s.id}|${s.price}"${poor ? ' disabled' : ''}>Buy</button>`;
      rows += `<div class="pp-vrow r-fine${known ? ' dim' : ''}" data-row="${s.id}"><div class="pp-ic r-fine">${itemIcon(PAGE)}</div><div class="tx"><b class="r-fine">${esc(recipePageName(s.id))}</b><small>A page for your recipe book${s.rare ? ' · <em>today only</em>' : ''}</small></div><div class="pr${poor && !known ? ' poor' : ''}">${coin(s.price)}</div>${btn}</div>`;
      continue;
    }
    const d = ITEMS[s.id]; if (!d) continue;
    const owned = d.kind === 'weapon' && !!d.weapon && p.owned.has(d.weapon);
    const poor = p.coins < s.price, full = !owned && p.room(s.id) < 1;
    const btn = owned ? `<span class="pp-tag">Owned</span>` : full ? `<span class="pp-tag warn">Bags full</span>` : `<button type="button" class="pp-btn sm gold" data-act="hbuy" data-arg="${s.id}|${s.price}"${poor ? ' disabled' : ''}>Buy</button>`;
    const cmp = compare ? compare(d, owned) : '';
    rows += `<div class="pp-vrow ${rc(d.rarity)}${owned ? ' dim' : ''}${cmp ? ' open' : ''}" data-row="${s.id}" data-act="vsel" data-arg="${s.id}"><div class="pp-ic ${rc(d.rarity)}">${itemIcon(d)}</div><div class="tx"><b class="${rc(d.rarity)}">${esc(d.name)}</b><small>${s.rare ? '<em>Today only</em> · ' : ''}${vendLine(d)}</small></div><div class="pr${poor && !owned ? ' poor' : ''}">${coin(s.price)}</div>${btn}</div>${cmp}`;
  }
  if (!rows) rows = `<div class="pp-empty"><div class="pp-orn"></div><p>Nothing for sale today.</p></div>`;
  return rows;
}

/** What the hunter sold lately, at the price it fetched. */
export function buybackHtml(g: Game): string {
  const p = g.player, h = g.hobby;
  let rows = '';
  h.buyback.forEach((b, i) => {
    const d = ITEMS[b.item]; if (!d) return;
    const poor = p.coins < b.price, full = p.room(b.item) < 1;
    const btn = full ? `<span class="pp-tag warn">Bags full</span>` : `<button type="button" class="pp-btn sm gold" data-act="hback" data-arg="${i}"${poor ? ' disabled' : ''}>Buy back</button>`;
    rows += `<div class="pp-vrow ${rc(d.rarity)}" data-row="bb${i}"><div class="pp-ic ${rc(d.rarity)}">${itemIcon(d)}</div><div class="tx"><b class="${rc(d.rarity)}">${esc(d.name)}</b><small>${RARITY_NAME[d.rarity]} · sold lately</small></div><div class="pr${poor ? ' poor' : ''}">${coin(b.price)}</div>${btn}</div>`;
  });
  return rows || `<div class="pp-empty"><div class="pp-orn"></div><p>Nothing sold lately. What you sell can be bought back here at the price it fetched.</p></div>`;
}

// ------------------------------------------------------------------------------------------------
/** The journal's list row for the notebook. */
export function notebookRow(g: Game, sel: boolean): string {
  const n = g.hobby.caches.size, all = CACHES.length;
  return `<h4 class="pp-h">Hunter's notebook</h4><button type="button" class="pp-srow2${sel ? ' sel' : ''}" data-act="notebook" data-arg=""><div><b>Caches found ${n} of ${all}</b><small>Puzzles ${PUZZLES.filter((p) => g.hobby.puzzle(p.id).done).length} / ${PUZZLES.length} · Recipes ${g.hobby.knownRecipes().length} / ${RECIPES.length}</small></div><span class="n">${n}<small>/${all}</small></span><i class="pp-prog"><u style="width:${(n / all) * 100}%"></u></i></button>`;
}

const REALM_NAME: Record<string, string> = { forest: 'Forest Floor', mines: 'Brakkenhold Mines', canopy: 'Silverbough Canopy', heartwood: 'The Heartwood' };

/** The notebook's page: caches (found, rumoured, unknown), puzzles, gathering, the recipe book. */
export function notebookHtml(g: Game): string {
  const h = g.hobby;
  let out = `<div class="pp-qd"><small class="pp-kicker">Hunter's notebook</small><h2>Caches found ${h.caches.size} of ${CACHES.length}</h2><div class="pp-orn"></div>`
    + `<p class="pp-sum">Hidden caches lie off the roads. People talk about them, and when you are within forty metres of one your map marks it.</p>`;
  for (const realm of ['forest', 'mines', 'canopy', 'heartwood']) {
    const cs = CACHES.filter((c) => c.realm === realm); if (!cs.length) continue;
    const found = cs.filter((c) => h.caches.has(c.id)).length;
    out += `<h4 class="pp-h">${REALM_NAME[realm]}<small>${found} / ${cs.length}</small></h4><ul class="pp-obj">`;
    for (const c of cs) {
      const got = h.caches.has(c.id), heard = h.heard.has(c.id);
      const text = got ? `${esc(c.name)}: found` : heard ? `${esc(c.rumour.text)} <em>(${esc(NPCS[c.rumour.npc]?.name ?? '')})</em>` : 'Not yet heard of';
      out += `<li class="${got ? 'done' : ''}"><i></i><span>${text}</span></li>`;
    }
    out += `</ul>`;
  }
  out += `<h4 class="pp-h">Puzzles<small>${PUZZLES.filter((p) => h.puzzle(p.id).done).length} / ${PUZZLES.length}</small></h4><ul class="pp-obj">`;
  for (const p of PUZZLES) { const st = h.puzzle(p.id); out += `<li class="${st.done ? 'done' : ''}"><i></i><span>${esc(p.name)} · ${REALM_NAME[p.realm]}${st.done ? (st.opened ? ': solved, chest opened' : ': solved, the chest waits') : h.notes.has(p.id) ? ': note read' : ''}</span></li>`; }
  out += `</ul><h4 class="pp-h">Gathered</h4><ul class="pp-obj">`;
  for (const k of Object.keys(NODE_KINDS) as NodeKind[]) { const n = h.picked[k] ?? 0; out += `<li class="${n ? 'done' : ''}"><i></i><span>${esc(NODE_KINDS[k].name)}</span>${n ? `<b>${n}</b>` : ''}</li>`; }
  out += `</ul><h4 class="pp-h">Recipe book<small>${h.knownRecipes().length} / ${RECIPES.length}</small></h4><ul class="pp-obj">`;
  for (const r of RECIPES) { const k = h.knows(r.id); out += `<li class="${k ? 'done' : ''}"><i></i><span>${esc(r.name)}${k ? ` · ${r.benches.map((b) => BENCHES[b].name).join(', ')}` : r.learn ? ` · ${esc(r.learn)}` : ''}</span></li>`; }
  return out + `</ul></div>`;
}
