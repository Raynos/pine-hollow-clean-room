// The lodge-as-home panel pages (lane Y), built from rows ./panels.ts already styles (no new
// layout): the stash chest (store and take), the daily board's three contracts on the hunting board,
// the journal's Trophies and Deeds pages, and the bag's Hunter sheet (numbers only). Every control
// is a tap (data-act, handled in Panels.act).
import { CAREERS } from '../game/expeditions';
import type { Game } from '../game/game';
import type { Rarity, WeaponId } from '../game/types';
import type { Bonuses } from '../game/combat';
import { hitDamage, weaponDamage } from '../game/combat';
import { ENEMIES, ITEMS, PLACE_NAMES, RIDE_BY_ID, WEAPONS, WEAPON_ORDER, ZONES } from '../game/data';
import { INVENTORY_SLOTS } from '../game/player';
import { LOADS, NODE_KINDS, UPGRADES, type NodeKind } from '../game/hobby/data';
import { REST_KILLS, REST_MULT, STASH_SLOTS, TROPHIES, type Contract, type TrophyDef } from '../game/home/data';
import { DEEDS } from '../game/home/deeds';
import { POIS } from '../world/layout';
import { GLYPH, itemIcon } from './itemicons';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'));
const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
const coin = (n: number): string => `<span class="pp-coin">${GLYPH.coin}${fmt(n)}</span>`;
const rc = (r: Rarity): string => `r-${r}`;
const pct = (v: number): string => `${Math.round(v * 100)}%`;
const WIDE = ' style="grid-column:1/-1"';
const RARITY_NAME: Record<Rarity, string> = { common: 'Common', fine: 'Fine', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
const REALM_NAME: Record<string, string> = { forest: 'the Forest Floor', mines: 'the Brakkenhold Mines', canopy: 'the Silverbough Canopy', heartwood: 'the Heartwood' };
/** "on the Forest Floor", "in the Brakkenhold Mines" */
const IN = (realm: string): string => `${realm === 'forest' || realm === 'canopy' ? 'on' : 'in'} ${REALM_NAME[realm] ?? realm}`;
const POI_NAME: Record<string, string> = Object.fromEntries(POIS.map((p) => [p.id, p.name]));
const placeName = (id: string): string => POI_NAME[id] ?? PLACE_NAMES[id] ?? '';
const km = (m: number): string => `${(m / 1000).toFixed(m < 10000 ? 2 : 1)} km`;
const hours = (s: number): string => { const m = Math.floor(s / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

// ------------------------------------------------------------------------------------------------
/** The stash chest: the bag's things to store, or the chest's to take. */
export function stashHtml(g: Game, tab: 'put' | 'take'): string {
  const p = g.player, h = g.home;
  const seg = `<div class="pp-seg">${([['put', 'Store'], ['take', 'Take']] as const).map(([k, l]) => `<button type="button" class="${k === tab ? 'on' : ''}" data-act="stab" data-arg="${k}">${l}</button>`).join('')}</div>`;
  const tally = new Map<string, number>();
  for (const s of tab === 'put' ? p.inventory : h.stash) tally.set(s.item, (tally.get(s.item) ?? 0) + s.count);
  let rows = '';
  for (const [id, n] of tally) {
    const d = ITEMS[id]; if (!d) continue;
    let btn: string;
    if (tab === 'put') {
      const ok = h.storable(id), room = h.room(id);
      btn = !ok ? `<span class="pp-tag">Stays in the bag</span>` : room < 1 ? `<span class="pp-tag warn">Chest full</span>`
        : `<button type="button" class="pp-btn sm gold" data-act="sput" data-arg="${id}">Store</button>${n > 1 ? `<button type="button" class="pp-btn sm" data-act="sputall" data-arg="${id}">All</button>` : ''}`;
    } else {
      const room = p.room(id);
      btn = room < 1 ? `<span class="pp-tag warn">Bags full</span>`
        : `<button type="button" class="pp-btn sm gold" data-act="stake" data-arg="${id}">Take</button>${n > 1 ? `<button type="button" class="pp-btn sm" data-act="stakeall" data-arg="${id}">All</button>` : ''}`;
    }
    const eq = tab === 'put' && p.charms.includes(id) ? '<em>Equipped</em> · ' : '';
    rows += `<div class="pp-vrow ${rc(d.rarity)}" data-row="${id}"><div class="pp-ic ${rc(d.rarity)}">${itemIcon(d)}${n > 1 ? `<b>${n}</b>` : ''}</div><div class="tx"><b class="${rc(d.rarity)}">${esc(d.name)}</b><small>${eq}${RARITY_NAME[d.rarity]} ${d.kind}${tab === 'put' && h.stashed(id) ? ` · ${h.stashed(id)} in the chest` : tab === 'take' && p.count(id) ? ` · ${p.count(id)} in the bag` : ''}</small></div>${btn}</div>`;
  }
  if (!rows) rows = `<div class="pp-empty"><div class="pp-orn"></div><p>${tab === 'put' ? 'Your bags are empty.' : 'The chest is empty. What you store here is safe and does not weigh on your bags.'}</p></div>`;
  return seg + `<div class="pp-vlist pp-scroll" data-sk="stash${tab}">${rows}</div><div class="pp-vfoot"><span>Chest <b>${h.stash.length}</b> / ${STASH_SLOTS} · Bag <b>${p.inventory.length}</b> / ${INVENTORY_SLOTS}</span><span>Quest things stay in the bag</span></div>`;
}

// ------------------------------------------------------------------------------------------------
/** What a contract asks, in a line. */
export function contractText(c: Contract): { title: string; what: string } {
  switch (c.kind) {
    case 'kill': { const e = ENEMIES[c.target]; return { title: `Cull: ${e?.name ?? c.target}`, what: `Kill ${c.need} ${e?.name ?? c.target}${c.need > 1 ? 's' : ''} in ${ZONES[e?.zone ?? 'stillwater'].name}.` }; }
    case 'harvest': { const k = NODE_KINDS[c.target as NodeKind]; return { title: `Gather: ${k?.name ?? c.target}`, what: `Gather from ${c.need} ${k?.name ?? c.target} ${IN(k?.realm ?? 'forest')}.` }; }
    case 'cache': return { title: 'Find a hidden cache', what: `Open a hidden cache ${IN(c.target)}. Ask around: people talk.` };
    case 'horn': return { title: 'Answer the horn', what: 'Win a horn event: when the horn sounds, go and help.' };
    case 'ride': { const r = RIDE_BY_ID[c.target]; return { title: `Ride the ${r?.name ?? c.target}`, what: `Take the ${r?.name ?? c.target} to its end.` }; }
  }
}

/** The day's three contracts, for the top of the hunting board. */
export function boardHtml(g: Game): string {
  const h = g.home, bd = h.board;
  if (!bd.list.length) return '';
  const bonus = h.nextBonus();
  const notes = bd.list.map((c, i) => {
    const t = contractText(c), have = Math.min(bd.have[i], c.need), done = have >= c.need;
    const foot = bd.claimed[i] ? `<div class="pp-state done">${GLYPH.check}Paid</div>`
      : done ? `<button type="button" class="pp-btn gold" data-act="hclaim" data-arg="${i}">Claim</button>`
      : `<div class="pp-state act">In progress · ${have} / ${c.need}</div>`;
    return `<article class="pp-note s-${bd.claimed[i] ? 'done' : done ? 'available' : 'active'}" style="--tilt:${((i * 53) % 7 - 3) * 0.25}deg"><i class="pin">${GLYPH.pin}</i>`
      + `<header><div class="lvl"><b>${i + 1}</b></div><div><small>Today's contract · day ${bd.day + 1}</small><h3>${esc(t.title)}</h3></div></header>`
      + `<p>${esc(t.what)}</p><div class="pp-rws"><span class="pp-rw xp"><b>${fmt(c.xp)}</b> XP</span><span class="pp-rw">${coin(c.coins)}</span></div><footer>${foot}</footer></article>`;
  }).join('');
  const streak = bd.streak > 0 && bd.last >= bd.day - 1 ? `Streak: ${bd.streak} day${bd.streak > 1 ? 's' : ''}` : 'No streak yet';
  return `<h4 class="pp-h">Today's contracts<small>${streak}${bonus ? ` · next claim adds ${fmt(bonus)} silver` : ''} · new contracts each day</small></h4><div class="pp-notes">${notes}</div><h4 class="pp-h">Bounties</h4>`;
}

// ------------------------------------------------------------------------------------------------
/** The journal's list rows for the trophies and the deeds. */
export function homeRows(g: Game, page: string): string {
  const h = g.home, t = h.trophies.size, d = h.deeds.size;
  const row = (id: string, title: string, sub: string, n: number, all: number): string => `<button type="button" class="pp-srow2${page === id ? ' sel' : ''}" data-act="hpage" data-arg="${id}"><div><b>${title}</b><small>${sub}</small></div><span class="n">${n}<small>/${all}</small></span><i class="pp-prog"><u style="width:${(n / all) * 100}%"></u></i></button>`;
  return `<h4 class="pp-h">Hollow Lodge</h4>`
    + row('careers', 'Careers & expeditions', g.expeditions.posting?.title ?? 'Tracker, Guide and Keeper pins', CAREERS.filter(c => g.expeditions.trained(c)).length, CAREERS.length)
    + row('trophies', `Trophies ${t} of ${TROPHIES.length}`, 'Bosses, legends and rare beasts on the lodge wall', t, TROPHIES.length)
    + row('deeds', `Deeds ${d} of ${DEEDS.length}`, 'Things done once, each worth a little', d, DEEDS.length);
}

const WHERE = (t: TrophyDef): string => t.loc && placeName(t.loc) ? `${placeName(t.loc)} · ${ZONES[t.zone].name}` : ZONES[t.zone].name;

export function trophiesHtml(g: Game): string {
  const h = g.home;
  let out = `<div class="pp-qd"><small class="pp-kicker">Hollow Lodge · the trophy wall</small><h2>Trophies ${h.trophies.size} of ${TROPHIES.length}</h2><div class="pp-orn"></div>`
    + `<p class="pp-sum">Each boss, legend and rare beast you bring down for the first time hangs on the wall inside Hollow Lodge. A name is written here once you have seen the beast.</p>`;
  for (const [kind, head] of [['boss', 'Bosses'], ['elite', 'Legends'], ['rare', 'Rare beasts']] as const) {
    const ts = TROPHIES.filter((t) => t.kind === kind), got = ts.filter((t) => h.trophies.has(t.id)).length;
    out += `<h4 class="pp-h">${head}<small>${got} / ${ts.length}</small></h4><ul class="pp-lore">`;
    for (const t of ts) {
      const won = h.trophies.has(t.id), seen = h.seen.has(t.id);
      out += won ? `<li class="got"><b>${esc(t.name)}</b><q>On the wall · ${esc(WHERE(t))}</q></li>` : `<li>${GLYPH.lock}<span>${seen ? `${esc(t.name)}, sighted` : 'Not yet sighted'} · ${esc(WHERE(t))}</span></li>`;
    }
    out += `</ul>`;
  }
  return out + `</div>`;
}

export function deedsHtml(g: Game): string {
  const h = g.home;
  let out = `<div class="pp-qd"><small class="pp-kicker">Hunter's notebook · deeds</small><h2>Deeds ${h.deeds.size} of ${DEEDS.length}</h2><div class="pp-orn"></div>`
    + `<p class="pp-sum">Things a hunter of Pine Hollow does once. Each one done pays a little silver and experience.</p><ul class="pp-obj">`;
  for (const d of DEEDS) {
    const done = h.deeds.has(d.id), [have, need] = d.progress(g), show = d.km ? `${km(Math.min(have, need))} / ${km(need)}` : `${Math.min(have, need)} / ${need}`;
    out += `<li class="${done ? 'done' : ''}"><i></i><span><b>${esc(d.name)}</b> · ${esc(d.text)}</span><b>${done ? 'Done' : show}</b>${!done && need > 1 ? `<em class="pp-prog"><u style="width:${(Math.min(have, need) / need) * 100}%"></u></em>` : ''}</li>`;
  }
  return out + `</ul></div>`;
}

// ------------------------------------------------------------------------------------------------
const BONUS_TEXT: [keyof Bonuses, (v: number) => string][] = [
  ['damage', (v) => `+${pct(v)} weapon damage`], ['crit', (v) => `+${pct(v)} critical damage`], ['reload', (v) => `${pct(v)} faster reload`],
  ['hp', (v) => `+${Math.round(v)} maximum health`], ['speed', (v) => `+${pct(v)} movement speed`], ['xp', (v) => `+${pct(v)} experience`],
  ['armor', (v) => `${pct(v)} less damage taken`],
];

/** The Hunter sheet: the numbers of the hunter, as combat reads them. */
export function sheetHtml(g: Game): string {
  const p = g.player, h = g.home, hb = g.hobby, lv = p.level, b = p.bonuses;
  const kv = (rows: [string, string][]): string => `<dl class="pp-kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const wait = h.restWait(g.playTime);
  const rested = h.rested ? `${h.rest.left} kill${h.rest.left > 1 ? 's' : ''} at +${pct(REST_MULT)} XP` : wait > 0 ? `No · the bed gives it again in ${Math.ceil(wait / 60)} min` : `No · sleep in the lodge bed (${REST_KILLS} kills at +${pct(REST_MULT)} XP)`;
  const hunter = kv([
    ['Level', `${lv}`], ['Experience', p.xpNext > 0 ? `${fmt(p.xp)} / ${fmt(p.xpNext)} <small>(${fmt(p.xpNext - p.xp)} to go)</small>` : 'Highest level'],
    ['Health', `${Math.ceil(p.hp)} / ${p.maxHp}`], ['Rested', rested], ['Silver', fmt(p.coins)],
  ]);
  // damage per shot: the same sums the hits use (main.ts: hitDamage × the hobby's damageMult)
  const ref = ENEMIES.sw_wolf;
  let weapons = '';
  for (const w of WEAPON_ORDER as WeaponId[]) {
    if (!p.owned.has(w)) continue;
    const def = WEAPONS[w], m = hb.damageMult(w), n = def.pellets ?? 1, tier = hb.tier(w);
    const body = hitDamage(def, lv, 0, 'body', ref, b) * m, weak = weaponDamage(def, lv, 0, true, b) * m;
    weapons += `<dt>${esc(def.name)}<small> · ${tier ? esc(UPGRADES[tier - 1].name) : 'as bought'}</small></dt><dd>${fmt(body)}${n > 1 ? ` ×${n}` : ''} <small>body</small> · ${fmt(weak)} <small>weak spot</small></dd>`;
  }
  const charms = BONUS_TEXT.filter(([k]) => (b[k] ?? 0) > 0).map(([k, f]) => f(b[k]));
  const load = hb.load ? `${LOADS[hb.load.id].name}: ${hb.load.left} shots at +${pct(LOADS[hb.load.id].mult - 1)}` : 'None';
  const tallies = kv([
    ['Kills', fmt(h.kills)], ['Falls', fmt(h.deaths)], ['Time played', hours(g.playTime)],
    ['Walked', km(h.walked)], ['Ridden', km(h.rode)], ['Trophies', `${h.trophies.size} / ${TROPHIES.length}`], ['Deeds', `${h.deeds.size} / ${DEEDS.length}`],
  ]);
  return `<div class="pp-set pp-scroll" data-sk="sheet">`
    + `<div class="pp-card"><h4 class="pp-h">Hunter</h4>${hunter}</div>`
    + `<div class="pp-card"><h4 class="pp-h">Damage per shot</h4>${weapons ? `<dl class="pp-kv">${weapons}</dl>` : '<p class="pp-hint">No weapons.</p>'}<p class="pp-hint">At close range, with upgrades, the load in the gun and charms applied.</p></div>`
    + `<div class="pp-card"><h4 class="pp-h">Charms and load</h4>${kv([['Load in the gun', load], ['Charms worn', `${p.charms.filter(Boolean).length} / ${p.charms.length}`]])}${charms.length ? `<ul class="pp-bonus">${charms.map((l) => `<li>${l}</li>`).join('')}</ul>` : '<p class="pp-hint">No charm bonuses.</p>'}</div>`
    + `<div class="pp-card"><h4 class="pp-h">Tallies</h4>${tallies}</div>`
    + `</div>`;
}
