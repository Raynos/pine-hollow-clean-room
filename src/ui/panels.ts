// Menu panels: bag + loadout, quest journal, world map, settings, vendors and the hunting board.
// One `.ph-panel` tree inside #ui. Sections are rebuilt only when opened, on the player's own
// actions and on relevant bus events (coalesced into the next update); the map canvas redraws
// at 30 Hz while it is the visible panel and not at all otherwise.
import './panels.css';
import type { Input, Sensitivity } from '../core/input';
import type { Game } from '../game/game';
import type { FireMode, ItemDef, ItemKind, QuestDef, Rarity, Realm, Vec3, WeaponClass, WeaponId } from '../game/types';
import type { Bonuses } from '../game/combat';
import { weaponDamage, reloadTime } from '../game/combat';
import { bus } from '../game/events';
import { COLLECTIBLES, COLLECTIBLE_SETS, ELITES, BOSSES, ENEMIES, HUNT_BOARD, ITEMS, NPCS, QUESTS, WEAPONS, WEAPON_ORDER, ZONES } from '../game/data';
import { CHARM_SLOTS, INVENTORY_SLOTS } from '../game/player';
import { PATHS, POIS } from '../world/layout';
import { audio, type SfxId, type Volumes } from '../audio/audio';
import { icon } from './icons';
import { GLYPH, itemIcon } from './itemicons';
import { forestSheet, SHEET_HALF, drawDiamond, drawFog, drawLinkIcon, drawPlayer, drawRoute, drawSheet, INK } from './mapview';
import { LAYERS, LINKS, NAV, layerMetres as layerMetresOf, layerVersion, layerXY, realmOf, registerMapLayer, seenAt, type MapBounds } from './atlas';
import { cluster, overlaps, placeLabels, type Box, type Mark } from './mapmarks';
import { BENCHES, RECIPE_BY_ID, type BenchId } from '../game/hobby/data';   // lane V: the hobbies' pages
import { buybackHtml, craftHtml, notebookHtml, notebookRow, stockHtml } from './hobbyui';
import { fieldPage, fieldRow, fieldSketches } from './fieldnotes';
import { HOBBY_MARKS, drawHobbyMark } from './hobbymarks';
import { compareItem } from './compare';
import { careersHtml, expeditionBoard } from './expeditionui';
import { boardHtml, deedsHtml, homeRows, sheetHtml, stashHtml, trophiesHtml } from './homeui';   // lane Y: the lodge as a home

export type PanelId = 'bag' | 'quests' | 'map' | 'gear' | 'vendor' | 'hunt' | 'craft' | 'stash';
type Layout = 'portrait' | 'landscape' | 'desktop';
export interface PanelDeps {
  /** the #ui element; one `.ph-panel` container is appended to it (construct after the Hud) */
  root: HTMLElement;
  input: Input; game: Game;
  layout: () => Layout;
  playerPos: () => Vec3; playerYaw: () => number;
  markers: () => { id: string; pos: Vec3; name: string; kind: string; mark?: string }[];
  questMarker: () => Vec3 | null;
  equip: (w: WeaponId | null) => void;
  onClose?: () => void;
  fieldView?: () => void;
  /** Settings > Journey > Unstuck: move the hunter to open ground nearby (pressed again soon: back to the last settlement). Says what it did, or null when it is not for now (the title). */
  unstuck?: () => string | null;
}

// ------------------------------------------------------------------------------------------------
// Map layers live in atlas.ts (shared with the minimap); the forest floor is painted by mapview.ts.
export { registerMapLayer, realmOf, type MapBounds } from './atlas';
registerMapLayer('forest', forestSheet, { minX: -SHEET_HALF, minZ: -SHEET_HALF, maxX: SHEET_HALF, maxZ: SHEET_HALF });

const REALMS: { id: Realm; name: string; short: string; blurb: string }[] = [
  { id: 'forest', name: 'Forest Floor', short: 'Forest', blurb: '' },
  { id: 'mines', name: 'Brakkenhold Mines', short: 'Mines', blurb: 'The dwarven halls run deep beneath the eastern woods. No surveyor has charted them yet.' },
  { id: 'canopy', name: 'Silverbough Canopy', short: 'Canopy', blurb: 'The elven decks hang in the crowns of the giants, a hundred metres above the moss.' },
  { id: 'heartwood', name: 'The Heartwood', short: 'Heartwood', blurb: 'The inside of the Heartpine. Few have walked it, and none have drawn it.' },
];
/** Faint region names painted across each realm's map (world x/z). */
const REGION_LABELS: Record<Realm, { text: string; x: number; z: number }[]> = {
  forest: [
    { text: ZONES.stillwater.name, x: 30, z: 168 }, { text: ZONES.ashridge.name, x: -168, z: -18 },
    { text: 'The Greywood', x: 10, z: -214 }, { text: 'Eastern Woods', x: 176, z: -12 },
  ],
  mines: [],   // the plan itself carries the hold's name
  canopy: [{ text: ZONES.silverbough.name, x: 0, z: 40 }],
  heartwood: [{ text: ZONES.hush.name, x: 0, z: 0 }],
};

// ------------------------------------------------------------------------------------------------
// Formatting helpers
const TABS: { id: PanelId; label: string; icon: string }[] = [
  { id: 'bag', label: 'Bag', icon: 'bag' }, { id: 'quests', label: 'Journal', icon: 'quests' },
  { id: 'map', label: 'Map', icon: 'map' }, { id: 'gear', label: 'Settings', icon: 'gear' },
];
const RARITY_NAME: Record<Rarity, string> = { common: 'Common', fine: 'Fine', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };
const RARITY_RANK: Record<Rarity, number> = { common: 0, fine: 1, rare: 2, epic: 3, legendary: 4 };
const KIND_NAME: Record<ItemKind, string> = { weapon: 'Weapon', charm: 'Charm', consumable: 'Consumable', material: 'Material', key: 'Quest item', collectible: 'Keepsake', currency: 'Currency' };
const KIND_ORDER: Record<ItemKind, number> = { consumable: 0, charm: 1, key: 2, collectible: 3, material: 4, weapon: 5, currency: 6 };
const CLS_NAME: Record<WeaponClass, string> = { bow: 'Longbow', crossbow: 'Crossbow', rifle: 'Rifle', auto: 'Carbine', pistol: 'Pistol', revolver: 'Revolver', dwarven: 'Dwarven arms', elven: 'Elven bow' };
const MODE_NAME: Record<FireMode, string> = { draw: 'Draw and loose', semi: 'Semi-automatic', auto: 'Fully automatic', charge: 'Charge and fire' };
const QKIND: Record<QuestDef['kind'], string> = { main: 'Main quest', side: 'Side quest', hunt: 'Hunt', happening: 'Event' };
const ROMAN = ['I', 'II', 'III', 'IV'];
const BAG_VIEWS: [string, string][] = [['items', 'Items'], ['loadout', 'Loadout'], ['hunter', 'Hunter']];
const ROAD_NAMES:Record<string,string>={south:'South Track',north:'North Track',east:'East Road',west:'West Road',ring:'Heartpine Ring'};
const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif';

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => (c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;'));
const fmt = (n: number): string => Math.round(n).toLocaleString('en-US');
const coin = (n: number, cls = ''): string => `<span class="pp-coin ${cls}">${GLYPH.coin}${fmt(n)}</span>`;
const pct = (v: number): string => `${Math.round(v * 100)}%`;
const BONUS_TEXT: [keyof Bonuses, (v: number) => string][] = [
  ['damage', (v) => `+${pct(v)} weapon damage`], ['crit', (v) => `+${pct(v)} critical damage`], ['reload', (v) => `${pct(v)} faster reload`],
  ['hp', (v) => `+${Math.round(v)} maximum health`], ['speed', (v) => `+${pct(v)} movement speed`], ['xp', (v) => `+${pct(v)} experience`],
  ['armor', (v) => `${pct(v)} less damage taken`],
];
const bonusLines = (b: Partial<Bonuses> | undefined): string[] => (b ? BONUS_TEXT.filter(([k]) => (b[k] ?? 0) > 0).map(([k, f]) => f(b[k]!)) : []);
const tackText = { gallop: 'gallop speed', turn: 'mounted turn rate', accel: 'mounted acceleration' };
const gearLines = (d: ItemDef): string[] => d.tack
  ? [`+${pct(d.tack.amount)} ${tackText[d.tack.stat]}`] : bonusLines(d.bonus);
const enemyName = (id: string): string => ELITES[id]?.name ?? BOSSES[id]?.name ?? ENEMIES[id]?.name ?? id;
const rc = (r: Rarity): string => `r-${r}`;
/** An item set against what the hunter has on (src/ui/compare.ts): '' when there is nothing to set it against. */
const cmpHtml = (d: ItemDef, p: Game['player']): string => {
  const c = compareItem(d, p); if (!c || !c.rows.length) return '';
  return `<div class="pp-cmp"><small>${esc(d.name)} against ${esc(c.against)}</small><dl>${c.rows.map((r) => `<dt>${r.label}</dt><dd>${r.now}<i>→</i><b class="${r.up === null ? 'eq' : r.up ? 'up' : 'dn'}">${r.then}${r.up === null ? '' : r.up ? ' ▲' : ' ▼'}</b></dd>`).join('')}</dl></div>`;
};
const sfx = (id: SfxId): void => { try { audio.play(id); } catch { /* audio not unlocked yet */ } };

// ================================================================================================
export class Panels {
  private _open: PanelId | null = null;
  get open(): PanelId | null { return this._open; }
  /** true for a moment after the panel closed (so an Escape that closed it is not also read as "open the menu") */
  get justClosed(): boolean { return performance.now() - this.closedAt < 250; }

  private readonly d: PanelDeps;
  private readonly el: HTMLElement;
  private readonly frame: HTMLElement; private readonly head: HTMLElement; private readonly tabs: HTMLElement; private readonly side: HTMLElement; private readonly body: HTMLElement;
  private readonly sec: Record<PanelId, HTMLElement>;
  private readonly map: MapPane;
  private dirty = false; private closedAt = -1e9;
  // transient UI state
  private bagView: 'items' | 'loadout' | 'hunter' = 'items'; private selItem = -1; private selItemId = '';
  private selWeapon: WeaponId | null = null; private assigning = false; private pickCharm = -1;
  private selQuest: string | null = null; private selSet: string | null = null; private qDetail = false; private abandonArm = '';
  private vendorNpc = ''; private vendTab: 'buy' | 'sell' | 'back' = 'buy'; private sellArm = ''; private flash = ''; private vendSel = '';
  private confirmNew = false; private note = '';
  private bench: BenchId = 'lodge'; private book = false;   // lane V: the bench open, the notebook page shown
  private sketch = '';
  private homePage = ''; private stashTab: 'put' | 'take' = 'put';   // lane Y: the journal's trophies or deeds page, the stash's side

  constructor(d: PanelDeps) {
    this.d = d;
    const el = this.el = document.createElement('div'); el.className = 'ph-panel';
    el.innerHTML = `<div class="pp-dim" data-act="close"></div><div class="pp-frame"><header class="pp-head"></header><nav class="pp-tabs"></nav><div class="pp-side"></div><div class="pp-body"></div></div>`;
    this.frame = el.querySelector('.pp-frame')!; this.head = el.querySelector('.pp-head')!; this.tabs = el.querySelector('.pp-tabs')!;
    this.side = el.querySelector('.pp-side')!; this.body = el.querySelector('.pp-body')!;
    this.tabs.innerHTML = TABS.map((t) => `<button type="button" class="pp-tab" data-act="tab" data-arg="${t.id}">${icon(t.icon)}<span>${t.label}</span></button>`).join('');
    const mk = (id: PanelId): HTMLElement => { const s = document.createElement('section'); s.className = 'pp-sec pp-' + id; this.body.appendChild(s); return s; };
    this.sec = { bag: mk('bag'), quests: mk('quests'), map: mk('map'), gear: mk('gear'), vendor: mk('vendor'), hunt: mk('hunt'), craft: mk('craft'), stash: mk('stash') };
    this.map = new MapPane(d, this.sec.map);
    d.root.appendChild(el);

    el.addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
      if (!t || !el.contains(t) || t.hasAttribute('disabled')) return;
      this.act(t.dataset.act!, t.dataset.arg ?? '');
    });
    // keep pointer events from reaching the game canvas listeners on window
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    // with a mouse, pointing at a shop row opens its compare (a tap does the same on touch)
    this.sec.vendor.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse' || this.vendTab !== 'buy' || (e.target as HTMLElement).closest('button')) return;
      const id = (e.target as HTMLElement).closest<HTMLElement>('.pp-vrow')?.dataset.row;
      if (id && id !== this.vendSel) { this.vendSel = id; this.render(); }
    });
    this.sec.gear.addEventListener('pointerdown', (e) => this.slideStart(e));
    addEventListener('keydown', (e) => { if (e.code === 'Escape' && this._open) { e.preventDefault(); this.close(); } });
    addEventListener('resize', () => { if (this._open) { this.el.dataset.l = this.d.layout(); this.map.resize(); } });

    const mark = (): void => { this.dirty = true; };
    for (const k of ['loot', 'coins', 'weaponUnlocked', 'weaponEquipped', 'levelUp', 'questStarted', 'questStep', 'questProgress', 'questDone', 'collectible', 'playerHealed'] as const) bus.on(k, mark);
    bus.on('discover', () => { this.map.refresh(); this.dirty = true; });
  }

  // ---------------------------------------------------------------------------------------------
  show(id: PanelId, arg?: string): void {
    if (id === 'vendor') {
      if (!arg || !NPCS[arg]?.vendor) return;
      if (arg !== this.vendorNpc) this.vendTab = 'buy';
      this.vendorNpc = arg;
      this.d.game.hear(arg);   // a merchant passes on the rumours they carry too
    }
    if (id === 'craft') { if (!arg || !(arg in BENCHES)) return; this.bench = arg as BenchId; }
    const was = this._open; this._open = id;
    this.note = ''; this.abandonArm = ''; this.sellArm = ''; this.confirmNew = false; this.pickCharm = -1; this.assigning = false;
    if (id === 'quests' && !this.selQuest && !this.selSet && !this.book && !this.homePage) this.selQuest = this.d.game.quests.tracked ?? this.d.game.quests.active()[0] ?? null;
    if (id === 'quests' && this.selQuest && this.d.game.quests.status(this.selQuest) !== 'active') this.selQuest = null;
    if (!was) {
      this.el.classList.add('on'); this.d.root.classList.add('cine'); this.d.input.uiMode = true; audio.setPaused(true); sfx('ui_open');
      this.frame.classList.remove('in'); void this.frame.offsetWidth; this.frame.classList.add('in');
    } else if (was !== id) sfx('ui_tap');
    this.el.dataset.l = this.d.layout(); this.el.dataset.p = id;
    this.el.classList.toggle('notabs', id === 'vendor' || id === 'hunt' || id === 'craft' || id === 'stash' || (id === 'gear' && arg === 'title'));
    for (const k in this.sec) this.sec[k as PanelId].classList.toggle('on', k === id);
    for (const b of this.tabs.children) (b as HTMLElement).classList.toggle('on', (b as HTMLElement).dataset.arg === id);
    this.render();
    if (id === 'map') this.map.open();
  }

  close(): void {
    if (!this._open) return;
    this._open = null; this.closedAt = performance.now();
    this.el.classList.remove('on'); this.d.root.classList.remove('cine'); this.d.input.uiMode = false;
    audio.setPaused(false); sfx('ui_close');
    this.d.onClose?.();
  }

  toggle(id: PanelId): void { if (this._open === id) this.close(); else this.show(id); }

  /** Add the painted map for a realm (same as the module-level registerMapLayer). */
  registerMapLayer(realm: Realm, canvas: () => HTMLCanvasElement, bounds: MapBounds): void { registerMapLayer(realm, canvas, bounds); this.map.refresh(); }

  update(dt: number): void {
    if (!this._open) return;
    if (this.dirty) { this.dirty = false; this.render(); }
    if (this._open === 'map') this.map.tick(dt);
  }

  // ---------------------------------------------------------------------------------------------
  private render(): void {
    const id = this._open; if (!id) return;
    const p = this.d.game.player;
    let title = '', sub = '';
    switch (id) {
      case 'bag': title = this.bagView === 'items' ? 'Inventory' : this.bagView === 'hunter' ? 'Hunter' : 'Loadout'; sub = `Level ${p.level} Ranger`; break;
      case 'quests': { const n = this.d.game.quests.active().length; title = 'Journal'; sub = `${n} active · ${this.completedCount()} completed`; break; }
      case 'map': title = 'Map'; sub = REALMS.find((r) => r.id === this.map.realm)?.name ?? ''; break;
      case 'gear': title = 'Settings'; sub = 'Controls · Graphics · Sound'; break;
      case 'vendor': { const n = NPCS[this.vendorNpc]; title = n?.name ?? 'Merchant'; sub = n?.title ?? ''; break; }
      case 'hunt': title = 'Hunting Board'; sub = 'Hollow Lodge · Aldo Fenn'; break;
      case 'craft': title = BENCHES[this.bench].name; sub = 'Crafting'; break;
      case 'stash': title = 'Lodge Stash'; sub = 'Hollow Lodge · your chest'; break;
    }
    this.head.innerHTML = `<h1>${esc(title)}</h1><small>${esc(sub)}</small>`;
    this.side.innerHTML = `${id === 'map' ? '' : coin(p.coins, 'purse')}<button type="button" class="pp-x" data-act="close" aria-label="Close">${icon('close')}</button>`;
    if (id === 'map') { this.map.refresh(); return; }
    const sec = this.sec[id];
    const html = id === 'stash' ? stashHtml(this.d.game, this.stashTab) : id === 'bag' ? (this.bagView === 'items' ? this.bagHtml() : this.bagView === 'hunter' ? this.seg('bagview', 'hunter', BAG_VIEWS) + sheetHtml(this.d.game) : this.loadoutHtml()) : id === 'quests' ? this.questsHtml() : id === 'gear' ? this.gearHtml() : id === 'vendor' ? this.vendorHtml() : id === 'craft' ? craftHtml(this.d.game, this.bench) : this.huntHtml();
    // keep scroll positions across rebuilds
    const keep: Record<string, number> = {};
    sec.querySelectorAll<HTMLElement>('[data-sk]').forEach((s) => { keep[s.dataset.sk!] = s.scrollTop; });
    sec.innerHTML = html;
    sec.querySelectorAll<HTMLElement>('[data-sk]').forEach((s) => { const v = keep[s.dataset.sk!]; if (v) s.scrollTop = v; });
    if (this.flash) { sec.querySelector(`[data-row="${this.flash}"]`)?.classList.add('flash'); this.flash = ''; }
  }

  private seg(act: string, cur: string, opts: [string, string][]): string {
    return `<div class="pp-seg">${opts.map(([k, l]) => `<button type="button" class="${k === cur ? 'on' : ''}" data-act="${act}" data-arg="${k}">${l}</button>`).join('')}</div>`;
  }
  private completedCount(): number {
    let n = 0; for (const id in QUESTS) if (QUESTS[id].kind !== 'happening' && this.d.game.quests.isDone(id)) n++;
    return n;
  }

  // ---------------------------------------------------------------------------------------------
  // Bag
  private bagHtml(): string {
    const p = this.d.game.player; const inv = p.inventory;
    if (this.selItem >= inv.length || (this.selItem >= 0 && inv[this.selItem].item !== this.selItemId)) {
      this.selItem = inv.findIndex((s) => s.item === this.selItemId);
    }
    let grid = '';
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const s = inv[i];
      if (!s) { grid += `<div class="pp-slot empty"></div>`; continue; }
      const def = ITEMS[s.item];
      const eq = p.charms.includes(s.item);
      grid += `<button type="button" class="pp-slot ${rc(def?.rarity ?? 'common')}${i === this.selItem ? ' sel' : ''}" data-act="item" data-arg="${i}">${itemIcon(def)}${s.count > 1 ? `<b>${s.count}</b>` : ''}${eq ? '<i class="eq"></i>' : ''}</button>`;
    }
    const used = inv.length;
    return this.seg('bagview', 'items', BAG_VIEWS)
      + `<div class="pp-bagwrap"><div class="pp-gridcol"><div class="pp-gridhead"><span>Slots <b>${used}</b> / ${INVENTORY_SLOTS}</span><button type="button" class="pp-link" data-act="sort"${used < 2 ? ' disabled' : ''}>Sort</button></div>`
      + `<div class="pp-grid pp-scroll" data-sk="grid">${grid}</div></div><div class="pp-detail">${this.itemDetail()}</div></div>`;
  }

  private itemDetail(): string {
    const p = this.d.game.player;
    const s = this.selItem >= 0 ? p.inventory[this.selItem] : undefined;
    if (!s) {
      let tonics = 0; for (const x of p.inventory) if (ITEMS[x.item]?.kind === 'consumable') tonics += x.count;
      const b = bonusLines(p.bonuses);
      return `<div class="pp-empty"><div class="pp-orn"></div><p>Select an item to inspect it.</p><dl class="pp-kv"><dt>Health</dt><dd>${Math.ceil(p.hp)} / ${p.maxHp}</dd><dt>Tonics</dt><dd>${tonics}</dd><dt>Charms</dt><dd>${p.charms.filter(Boolean).length} / ${CHARM_SLOTS}</dd></dl>${b.length ? `<ul class="pp-bonus">${b.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}</div>`;
    }
    const d = ITEMS[s.item]; if (!d) return '';
    let extra = '', acts = '';
    const sell = p.sellPrice(d.id);
    if (d.kind === 'charm') {
      extra = `<ul class="pp-bonus">${gearLines(d).map((l) => `<li>${l}</li>`).join('')}</ul>`;
      const at = p.charms.indexOf(d.id);
      acts = `<div class="pp-cbtns"><small>Charm slots</small>${p.charms.map((c, i) => i === at
        ? `<button type="button" class="pp-cb on" data-act="uncharm" data-arg="${i}"><b>${ROMAN[i]}</b><span>Remove</span></button>`
        : `<button type="button" class="pp-cb" data-act="charm" data-arg="${i}"><b>${ROMAN[i]}</b><span>${c ? esc(ITEMS[c]?.name ?? '') : 'Empty'}</span></button>`).join('')}</div>`;
    } else if (d.kind === 'consumable') {
      const heal = d.heal ?? 0;
      extra = `<ul class="pp-bonus"><li>Restores ${heal <= 1 ? pct(heal) + ' of' : Math.round(heal)} health</li></ul>`;
      acts = `<div class="pp-acts"><button type="button" class="pp-btn gold" data-act="use">Drink</button></div>`;
    }
    return `<div class="pp-it"><div class="pp-ic ${rc(d.rarity)}">${itemIcon(d)}</div><div><h3 class="${rc(d.rarity)}">${esc(d.name)}</h3><small>${RARITY_NAME[d.rarity]} ${KIND_NAME[d.kind].toLowerCase()}${s.count > 1 ? ` · ${s.count} carried` : ''}</small></div></div>`
      + `<p class="pp-desc">${esc(d.desc)}</p>${extra}${cmpHtml(d, p)}`
      + `<div class="pp-meta">${sell > 0 ? `<span>Sells for ${coin(sell)}</span>` : `<span class="mute">Cannot be sold</span>`}${d.kind === 'material' ? '<span class="mute">Trade goods</span>' : ''}</div>`
      + acts + (this.note ? `<div class="pp-msg">${esc(this.note)}</div>` : '');
  }

  // ---------------------------------------------------------------------------------------------
  // Loadout
  private loadoutHtml(): string {
    const p = this.d.game.player;
    const sel = this.selWeapon;
    const slots = p.loadout.map((w, i) => `<button type="button" class="pp-qslot${w ? ' ' + rc(WEAPONS[w].rarity) : ' empty'}${this.assigning ? ' target' : ''}${w && w === sel ? ' sel' : ''}" data-act="qslot" data-arg="${i}"><kbd>${i + 1}</kbd>${w ? icon(w) : ''}<span>${w ? esc(WEAPONS[w].name) : 'Empty'}</span></button>`).join('');
    const verb = this.d.input.promptTouch ? 'Tap' : 'Click';
    const hint = this.assigning && sel ? `${verb} a quick slot to place the <b>${esc(WEAPONS[sel].name)}</b>` : `${verb} a weapon, then a slot. ${verb} two slots to swap them.`;
    const charms = p.charms.map((c, i) => {
      const d = c ? ITEMS[c] : undefined;
      return `<button type="button" class="pp-cslot${d ? ' ' + rc(d.rarity) : ' empty'}${this.pickCharm === i ? ' sel' : ''}" data-act="cslot" data-arg="${i}"><kbd>${ROMAN[i]}</kbd>${d ? itemIcon(d) : ''}<span>${d ? esc(d.name) : 'Empty'}</span></button>`;
    }).join('');
    let picker = '';
    if (this.pickCharm >= 0) {
      const owned = [...new Set(p.inventory.filter((s) => ITEMS[s.item]?.kind === 'charm').map((s) => s.item))];
      const cur = p.charms[this.pickCharm];
      picker = `<div class="pp-picker"><div class="pp-pickhead">Charm slot ${ROMAN[this.pickCharm]}${cur ? `<button type="button" class="pp-link" data-act="cremove">Remove</button>` : ''}</div>`
        + (owned.length ? owned.map((id) => { const d = ITEMS[id]; const at = p.charms.indexOf(id); return `<button type="button" class="pp-prow ${rc(d.rarity)}${at === this.pickCharm ? ' on' : ''}" data-act="cpick" data-arg="${id}"><div class="pp-ic sm ${rc(d.rarity)}">${itemIcon(d)}</div><div><b class="${rc(d.rarity)}">${esc(d.name)}</b><small>${gearLines(d).join(' · ')}${at >= 0 && at !== this.pickCharm ? ` · in slot ${ROMAN[at]}` : ''}</small></div></button>`; }).join('')
          : `<p class="pp-hint">You carry no charms. Elites and merchants are the surest source.</p>`) + `</div>`;
    }
    const b = bonusLines(p.bonuses);
    const owned = WEAPON_ORDER.filter((w) => p.owned.has(w));
    const list = WEAPON_ORDER.map((w) => this.weaponCard(w)).join('');
    return this.seg('bagview', 'loadout', BAG_VIEWS)
      + `<div class="pp-load pp-scroll" data-sk="load"><div class="pp-lcol">`
      + `<div class="pp-sticky"><h4 class="pp-h">Quick slots</h4><div class="pp-qs">${slots}</div><p class="pp-hint">${hint}</p></div>`
      + `<h4 class="pp-h">Charms</h4><div class="pp-cs">${charms}</div>${picker}`
      + `<ul class="pp-bonus sum">${b.length ? b.map((l) => `<li>${l}</li>`).join('') : '<li class="mute">No charm bonuses</li>'}</ul></div>`
      + `<div class="pp-rcol pp-scroll" data-sk="arsenal"><h4 class="pp-h">Arsenal <small>${owned.length} / ${WEAPON_ORDER.length}</small></h4>${list}</div></div>`;
  }

  private weaponCard(w: WeaponId): string {
    const p = this.d.game.player; const def = WEAPONS[w];
    if (!p.owned.has(w)) return `<div class="pp-wcard locked"><div class="pp-ic">${icon(w)}</div><div class="tx"><b>Undiscovered</b><small>${CLS_NAME[def.cls]}</small></div>${GLYPH.lock}</div>`;
    const slot = p.loadout.indexOf(w); const sel = this.selWeapon === w;
    let html = `<button type="button" class="pp-wcard ${rc(def.rarity)}${sel ? ' sel' : ''}" data-act="weapon" data-arg="${w}"><div class="pp-ic ${rc(def.rarity)}">${icon(w)}</div><div class="tx"><b class="${rc(def.rarity)}">${esc(def.name)}</b><small>${RARITY_NAME[def.rarity]} ${CLS_NAME[def.cls].toLowerCase()}</small></div>${slot >= 0 ? `<span class="pp-badge">Slot ${slot + 1}</span>` : ''}</button>`;
    if (!sel) return html;
    const lv = p.level, bn = p.bonuses;
    const dmgOf = (x: WeaponId): number => weaponDamage(WEAPONS[x], lv, 0, false, bn) * (WEAPONS[x].pellets ?? 1);
    let maxDmg = 1; for (const x of WEAPON_ORDER) maxDmg = Math.max(maxDmg, dmgOf(x));
    const dmg = dmgOf(w); const rl = reloadTime(def, bn);
    const bar = (k: number): string => `<i><u style="width:${Math.round(Math.max(0.04, Math.min(1, k)) * 100)}%"></u></i>`;
    const traits: string[] = [MODE_NAME[def.mode]];
    if (def.drawTime) traits.push(`${def.drawTime.toFixed(2)} s draw`);
    if (def.pierce) traits.push(`Pierces ${def.pierce}`);
    if (def.splash) traits.push(`Bursts ${def.splash.radius} m`);
    if (def.reloadPerRound) traits.push('Loads by the round');
    traits.push(`Weak spot ×${def.critMult.toFixed(1)}`);
    html += `<div class="pp-wstats"><p class="pp-desc">${esc(def.desc)}</p><dl class="pp-stat">`
      + `<dt>Damage</dt><dd>${fmt(dmg)}${def.pellets ? ` <small>(${def.pellets} pellets)</small>` : ''}</dd>${bar(dmg / maxDmg)}`
      + `<dt>Fire rate</dt><dd>${def.rpm} <small>rpm</small></dd>${bar(Math.sqrt(def.rpm / 600))}`
      + `<dt>Magazine</dt><dd>${def.mag}</dd>${bar(Math.sqrt(def.mag / 30))}`
      + `<dt>Reload</dt><dd>${rl.toFixed(1)} <small>s${def.reloadPerRound ? ' / round' : ''}</small></dd>${bar(1 - rl / 4)}`
      + `<dt>Range</dt><dd>${def.falloff[0]}–${def.falloff[1]} <small>m</small></dd>${bar(def.falloff[1] / 150)}`
      + `</dl><div class="pp-traits">${traits.map((t) => `<span>${t}</span>`).join('')}</div>`
      + `<div class="pp-acts">${slot >= 0 ? `<button type="button" class="pp-btn gold" data-act="hand" data-arg="${w}">Take in hand</button><button type="button" class="pp-btn" data-act="clearslot" data-arg="${slot}">Clear slot ${slot + 1}</button>` : `<button type="button" class="pp-btn gold" data-act="assign" data-arg="${w}">Assign to a slot</button>`}</div>`
      + (this.note ? `<div class="pp-msg">${esc(this.note)}</div>` : '') + `</div>`;
    return html;
  }

  // ---------------------------------------------------------------------------------------------
  // Quests
  private questsHtml(): string {
    const q = this.d.game.quests; const act = q.active();
    const groups: [string, string[]][] = [
      ['Main story', act.filter((id) => QUESTS[id].kind === 'main')], ['Side quests', act.filter((id) => QUESTS[id].kind === 'side')],
      ['Hunts', act.filter((id) => QUESTS[id].kind === 'hunt')], ['Events', act.filter((id) => QUESTS[id].kind === 'happening')],
    ];
    if (this.selQuest && !act.includes(this.selQuest)) this.selQuest = null;
    const sketches = fieldSketches(q);
    const reading = sketches.length > 0 && (this.homePage === 'sketches' ||
      (!act.length && !this.homePage && !this.book && !this.selSet));
    let list = '';
    for (const [name, ids] of groups) {
      const field = name === 'Main story' ? fieldRow(sketches, reading) : '';
      if (!ids.length && !field) continue;
      list += `<h4 class="pp-h">${name}</h4>`;
      for (const id of ids) {
        const d = QUESTS[id]; const o = q.objectiveText(id).find((x) => !x.done);
        const line = o ? `${esc(o.text)}${o.need > 1 ? ` <em>${Math.min(o.have, o.need)}/${o.need}</em>` : ''}` : esc(d.steps[q.stepIndex(id)]?.title ?? '');
        list += `<button type="button" class="pp-qrow k-${d.kind}${id === this.selQuest ? ' sel' : ''}${q.tracked === id ? ' tracked' : ''}" data-act="quest" data-arg="${id}"><i class="mk"></i><div><b>${esc(d.name)}</b><small>${line}</small></div><span class="lv">${d.level}</span></button>`;
      }
      list += field;
    }
    if (!act.length) list += `<div class="pp-hint pad">No quests in hand. The people of the lodge always need something done.</div>`;
    list += `<h4 class="pp-h">Lore <small>${this.d.game.collected.size} / ${COLLECTIBLES.length}</small></h4>`;
    for (const k in COLLECTIBLE_SETS) {
      const set = COLLECTIBLE_SETS[k]; const all = COLLECTIBLES.filter((c) => c.set === k); const n = all.filter((c) => this.d.game.collected.has(c.id)).length;
      list += `<button type="button" class="pp-srow2${this.selSet === k ? ' sel' : ''}" data-act="set" data-arg="${k}"><div><b>${esc(set.name)}</b><small>${REALMS.find((r) => r.id === set.realm)?.name ?? ''}</small></div><span class="n">${n}<small>/${all.length}</small></span><i class="pp-prog"><u style="width:${(n / all.length) * 100}%"></u></i></button>`;
    }
    list += notebookRow(this.d.game, this.book);
    list += homeRows(this.d.game, this.homePage);
    list += `<div class="pp-done">${GLYPH.check}<span><b>${this.completedCount()}</b> quests completed</span></div>`;
    const det = reading ? fieldPage(sketches, this.sketch)
      : this.homePage === 'careers' ? careersHtml(this.d.game,this.abandonArm === 'expedition') : this.homePage === 'trophies' ? trophiesHtml(this.d.game) : this.homePage === 'deeds' ? deedsHtml(this.d.game) : this.book ? notebookHtml(this.d.game) : this.selSet ? this.setDetail(this.selSet) : this.selQuest ? this.questDetail(this.selQuest) : `<div class="pp-empty"><div class="pp-orn"></div><p>Choose a quest to read its entry.</p></div>`;
    return `<div class="pp-split${this.qDetail ? ' det' : ''}"><div class="pp-list pp-scroll" data-sk="qlist">${list}</div><div class="pp-det pp-scroll" data-sk="${reading ? 'sketch-' + this.sketch : 'qdet'}"><button type="button" class="pp-back" data-act="qback">${GLYPH.back}<span>Journal</span></button>${det}</div></div>`;
  }

  private rewardHtml(r: QuestDef['reward']): string {
    const chips: string[] = [];
    if (r.xp) chips.push(`<span class="pp-rw xp"><b>${fmt(r.xp)}</b> XP</span>`);
    if (r.coins) chips.push(`<span class="pp-rw">${coin(r.coins)}</span>`);
    // unlocks name weapons by WeaponId; items by item id. The same weapon can appear in both.
    const counts = new Map<string, number>();
    for (const id of r.items ?? []) if (ITEMS[id]) counts.set(id, (counts.get(id) ?? 0) + 1);
    for (const id of r.unlock ?? []) { const k = Object.prototype.hasOwnProperty.call(WEAPONS, id) ? 'w_' + id : id; if (ITEMS[k] && !counts.has(k)) counts.set(k, 1); }
    for (const [id, n] of counts) {
      const d = ITEMS[id];
      chips.push(`<span class="pp-rw item ${rc(d.rarity)}"><i class="pp-ic xs ${rc(d.rarity)}">${itemIcon(d)}</i>${esc(d.name)}${n > 1 ? ` ×${n}` : ''}</span>`);
    }
    return `<div class="pp-rws">${chips.join('')}</div>`;
  }

  private questDetail(id: string): string {
    const q = this.d.game.quests; const d = QUESTS[id]; const si = q.stepIndex(id); const st = d.steps[si];
    const objs = q.objectiveText(id);
    const giver = d.giver ? NPCS[d.giver]?.name : '';
    const obj = objs.map((o) => `<li class="${o.done ? 'done' : ''}"><i></i><span>${esc(o.text)}</span>${o.need > 1 ? `<b>${Math.min(o.have, o.need)} / ${o.need}</b><em class="pp-prog"><u style="width:${(Math.min(o.have, o.need) / o.need) * 100}%"></u></em>` : ''}</li>`).join('');
    const tracked = q.tracked === id;
    return `<div class="pp-qd k-${d.kind}"><small class="pp-kicker">${QKIND[d.kind]} · ${ZONES[d.zone].name} · Level ${d.level}</small><h2>${esc(d.name)}</h2><div class="pp-orn"></div>`
      + `<p class="pp-sum">${esc(d.summary)}</p>`
      + `<h4 class="pp-h">${esc(st?.title ?? '')}<small>Step ${si + 1} of ${d.steps.length}</small></h4><ul class="pp-obj">${obj}</ul>`
      + (giver ? `<p class="pp-giver">Given by <b>${esc(giver)}</b></p>` : '')
      + `<h4 class="pp-h">Rewards</h4>${this.rewardHtml(d.reward)}`
      + `<div class="pp-acts"><button type="button" class="pp-btn${tracked ? ' on' : ' gold'}" data-act="track" data-arg="${id}"${tracked ? ' disabled' : ''}>${tracked ? 'Tracking' : 'Track quest'}</button>`
      + (d.kind !== 'main' ? `<button type="button" class="pp-btn${this.abandonArm === id ? ' warn' : ''}" data-act="abandon" data-arg="${id}">${this.abandonArm === id ? (this.d.input.promptTouch ? 'Tap' : 'Click') + ' again to abandon' : 'Abandon'}</button>` : '') + `</div></div>`;
  }

  private setDetail(k: string): string {
    const set = COLLECTIBLE_SETS[k]; const all = COLLECTIBLES.filter((c) => c.set === k); const got = this.d.game.collected;
    const n = all.filter((c) => got.has(c.id)).length; const rw = ITEMS[set.reward];
    return `<div class="pp-qd"><small class="pp-kicker">Lore · ${REALMS.find((r) => r.id === set.realm)?.name ?? ''}</small><h2>${esc(set.name)}</h2><div class="pp-orn"></div>`
      + `<p class="pp-sum">${n} of ${all.length} pieces recovered.${rw ? ` The full set is worth a <b class="${rc(rw.rarity)}">${esc(rw.name)}</b>.` : ''}</p>`
      + `<ul class="pp-lore">${all.map((c) => got.has(c.id) ? `<li class="got"><b>${esc(c.name)}</b><q>${esc(c.text)}</q></li>` : `<li>${GLYPH.lock}<span>Undiscovered</span></li>`).join('')}</ul></div>`;
  }

  // ---------------------------------------------------------------------------------------------
  // Settings
  private gearHtml(): string {
    const s = this.d.input.sensitivity; const v = audio.volumes; const g = this.d.game;
    const q = (g.settings.quality as string) ?? 'auto';
    const slider = (key: string, label: string, val: number, min: number, max: number, step: number): string => {
      const k = (val - min) / (max - min);
      return `<div class="pp-srow"><label>${label}</label><div class="pp-sl" data-sl="${key}" data-min="${min}" data-max="${max}" data-step="${step}" data-v="${val}"><div class="tr"><i class="fi" style="width:${(k * 100).toFixed(1)}%"></i><i class="kn" style="left:${(k * 100).toFixed(1)}%"></i></div></div><output>${this.slFmt(key, val)}</output></div>`;
    };
    const play = Math.round(g.playTime / 60);
    return `<div class="pp-set pp-scroll" data-sk="set">`
      + `<div class="pp-card"><h4 class="pp-h">Controls</h4>${slider('s:touch', 'Touch look', s.touch, 0.2, 3, 0.05)}${slider('s:mouse', 'Mouse look', s.mouse, 0.2, 3, 0.05)}${slider('s:gamepad', 'Gamepad look', s.gamepad, 0.2, 3, 0.05)}`
      + `<div class="pp-srow tg"><label>Invert vertical look</label><button type="button" class="pp-tog${s.invertY ? ' on' : ''}" data-act="invert" aria-pressed="${s.invertY}"><i></i></button></div>`
      + `<div class="pp-srow col"><label>Sights and held actions (mouse, trackpad)</label>${this.seg('holdmode', this.d.input.holdMode, [['toggle', 'Click to toggle'], ['hold', 'Hold the button']])}</div>`
      + `<p class="pp-hint">Toggle suits a trackpad: right click (or a two-finger click, or ctrl + click) raises the sights and lowers them again; a click starts a bow's draw or a carbine's fire and the next click looses or stops. Hold is the classic mouse way. Touch and gamepads always hold.</p>`
      + `<div class="pp-srow col"><label>Aim help</label>${this.seg('aimhelp', g.settings.aimHelp === false ? 'off' : 'on', [['on', 'On'], ['off', 'Off']])}</div><div class="pp-srow col"><label>Fight view</label>${this.seg('fightview', g.settings.fightView === 'tp' ? 'tp' : 'fp', [['fp', 'Through the sights'], ['tp', 'Over the shoulder']])}</div>`
      + `<p class="pp-hint">Aim help slows the view a little on a beast and, with the sights raised, eases it the last few degrees onto one. Over the shoulder keeps the hunter in view while you fight.</p>`
      + `<div class="pp-srow col"><label>Minimap</label>${this.seg('minirot', g.settings.minimapRotate ? 'turn' : 'north', [['north', 'North up'], ['turn', 'Turn with view']])}</div></div>`
      + (this.d.fieldView && !this.el.classList.contains('notabs')
        ? `<div class="pp-card"><h4 class="pp-h">Field view</h4><p class="pp-hint">Put your weapon away and hide the interface. Drag to look. Tap or press U to return. Danger brings your controls back.</p><div class="pp-acts"><button type="button" class="pp-btn" data-act="fieldview">Watch the forest</button></div></div>`
        : '')
      + `<div class="pp-card"><h4 class="pp-h">${this.d.layout() === 'desktop' ? 'Keys' : 'Touch'}</h4>${this.controlsHtml()}</div>`
      + `<div class="pp-card"><h4 class="pp-h">Graphics</h4><div class="pp-srow col"><label>Quality</label>${this.seg('quality', q, [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</div><p class="pp-hint">Auto matches your device. A new quality takes effect the next time the forest loads.</p></div>`
      + `<div class="pp-card"><h4 class="pp-h">Sound</h4>${slider('v:master', 'Master', v.master, 0, 1, 0.01)}${slider('v:speech', 'Voices', v.speech, 0, 1, 0.01)}${slider('v:music', 'Music', v.music, 0, 1, 0.01)}${slider('v:sfx', 'Effects', v.sfx, 0, 1, 0.01)}${slider('v:ambience', 'Ambience', v.ambience, 0, 1, 0.01)}</div>`
      + `<div class="pp-card"><h4 class="pp-h">Journey</h4><dl class="pp-kv"><dt>Level</dt><dd>${g.player.level}</dd><dt>Time in the forest</dt><dd>${play >= 60 ? `${Math.floor(play / 60)} h ${play % 60} min` : `${play} min`}</dd><dt>Quests completed</dt><dd>${this.completedCount()}</dd></dl>`
      + (this.confirmNew
        ? `<div class="pp-confirm"><p>Begin again from the South Track? Your ranger, bags and journal will be <b>erased</b>. This cannot be undone.</p><div class="pp-acts"><button type="button" class="pp-btn" data-act="cancelnew">Keep playing</button><button type="button" class="pp-btn warn" data-act="confirmnew">Erase and begin</button></div></div>`
        : `<div class="pp-acts">${this.d.unstuck ? `<button type="button" class="pp-btn" data-act="unstuck">Unstuck</button>` : ''}<button type="button" class="pp-btn" data-act="newgame">New game</button></div>`
          + (this.d.unstuck ? `<p class="pp-hint">Caught in a rock, a wall or a crack? Unstuck moves you to open ground nearby; press it again to go back to the last settlement.</p>` : ''))
      + `</div></div>`;
  }

  /** The Controls page: every key (desktop) or gesture (touch), replacing the old on-screen key list. */
  private controlsHtml(): string {
    const tog = this.d.input.holdMode === 'toggle';
    const rows: [string, string][] = this.d.layout() === 'desktop' ? [
      ['W A S D', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump'], ['C|tap Ctrl', 'Crouch'], ['X|Alt', 'Dodge'],
      ['Click', tog ? 'Fire; a draw or automatic fire starts and stops by click' : 'Fire (hold to draw)'],
      [tog ? 'Right click|two-finger click|Ctrl + click' : 'Hold right click', tog ? 'Raise or lower the sights' : 'Aim down the sights'],
      ['R', 'Reload'], ['1 – 4|wheel', 'Weapons'], ['Q', 'Put the weapon away'], ['Z', 'Drink a tonic'], ['E', 'Talk, use, travel'],
      ['H', 'Call, ride or dismount'], ['G', 'Ride forward at a walk, trot, gallop, then stop'],
      ['M', 'Map'], ['J', 'Journal'], ['I|B', 'Bag'], ['U', 'Field view'], ['Esc', 'Close, cancel a draw, settings'],
    ] : [
      ['Drag left', 'Walk; push to the rim to run'], ['Drag right', 'Look'], ['Fire', 'Hold to draw or keep firing; drag it to aim'],
      ['Horseshoe', 'Call, ride or dismount'], ['Aim', 'Raise or lower the sights'], ['Dodge', 'A hop the way you walk, or back'], ['Reload|Jump|Crouch', 'As named'], ['Hand prompt', 'Talk, use, travel'], ['Minimap', 'Open the map'],
    ];
    return `<dl class="pp-keys">${rows.map(([k, v]) => `<dt>${k.split('|').map((x) => `<kbd>${esc(x)}</kbd>`).join(' ')}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`;
  }

  private slFmt(key: string, v: number): string { return key.startsWith('s:') ? `${v.toFixed(2)}×` : `${Math.round(v * 100)}`; }

  private slideStart(e: PointerEvent): void {
    const sl = (e.target as HTMLElement).closest<HTMLElement>('.pp-sl'); if (!sl) return;
    e.preventDefault();
    const tr = sl.querySelector<HTMLElement>('.tr')!; const r = tr.getBoundingClientRect();
    const min = Number(sl.dataset.min), max = Number(sl.dataset.max), step = Number(sl.dataset.step), key = sl.dataset.sl!;
    const out = sl.parentElement!.querySelector('output')!;
    const set = (x: number): void => {
      const k = Math.max(0, Math.min(1, (x - r.left) / r.width));
      const v = Math.round((min + k * (max - min)) / step) * step;
      const kk = (v - min) / (max - min);
      (sl.querySelector('.fi') as HTMLElement).style.width = `${(kk * 100).toFixed(1)}%`; (sl.querySelector('.kn') as HTMLElement).style.left = `${(kk * 100).toFixed(1)}%`;
      out.textContent = this.slFmt(key, v); sl.dataset.v = String(v);
      const [t, name] = key.split(':');
      if (t === 's') (this.d.input.sensitivity as Sensitivity)[name as 'touch' | 'mouse' | 'gamepad'] = v;
      else audio.setVolumes({ [name]: v } as Partial<Volumes>);
    };
    sl.classList.add('drag'); try { sl.setPointerCapture(e.pointerId); } catch { /* */ }
    set(e.clientX);
    const move = (ev: PointerEvent): void => { if (ev.pointerId === e.pointerId) set(ev.clientX); };
    const up = (ev: PointerEvent): void => {
      if (ev.pointerId !== e.pointerId) return;
      sl.classList.remove('drag'); sl.removeEventListener('pointermove', move); sl.removeEventListener('pointerup', up); sl.removeEventListener('pointercancel', up);
      const [t, name] = key.split(':');
      if (t === 's') this.d.input.saveSettings(); else { this.d.game.setSetting('vol_' + name, Number(sl.dataset.v)); sfx('ui_tap'); }
    };
    sl.addEventListener('pointermove', move); sl.addEventListener('pointerup', up); sl.addEventListener('pointercancel', up);
  }

  // ---------------------------------------------------------------------------------------------
  // Vendor
  private vendorHtml(): string {
    const p = this.d.game.player; const npc = NPCS[this.vendorNpc]; if (!npc?.vendor) return '';
    let rows = '';
    // lane V: the stock by level band and day (src/game/hobby/shop.ts), and the buy-back list
    if (this.vendTab === 'buy') rows = stockHtml(this.d.game, this.vendorNpc, (d) => this.vendLine(d), (d, owned) => (this.vendSel === d.id && !owned ? cmpHtml(d, p) : ''));
    else if (this.vendTab === 'back') rows = buybackHtml(this.d.game);
    else {
      const seen = new Map<string, number>(); for (const s of p.inventory) seen.set(s.item, (seen.get(s.item) ?? 0) + s.count);
      const ids = [...seen.keys()].sort((a, b) => (p.sellPrice(b) ? 1 : 0) - (p.sellPrice(a) ? 1 : 0) || KIND_ORDER[ITEMS[a].kind] - KIND_ORDER[ITEMS[b].kind]);
      for (const id of ids) {
        const d = ITEMS[id]; const n = seen.get(id)!; const price = p.sellPrice(id); const eq = p.charms.includes(id);
        const arm = this.sellArm === id;
        const btn = price <= 0 ? `<span class="pp-tag">Not for sale</span>`
          : `<button type="button" class="pp-btn sm${arm ? ' warn' : ''}" data-act="sell" data-arg="${id}">${arm ? 'Confirm' : 'Sell'}</button>${n > 1 && !arm ? `<button type="button" class="pp-btn sm" data-act="sellall" data-arg="${id}">All</button>` : ''}`;
        rows += `<div class="pp-vrow ${rc(d.rarity)}${price <= 0 ? ' dim' : ''}" data-row="${id}"><div class="pp-ic ${rc(d.rarity)}">${itemIcon(d)}${n > 1 ? `<b>${n}</b>` : ''}</div><div class="tx"><b class="${rc(d.rarity)}">${esc(d.name)}</b><small>${eq ? '<em>Equipped</em> · ' : ''}${RARITY_NAME[d.rarity]} ${KIND_NAME[d.kind].toLowerCase()}</small></div><div class="pr">${price > 0 ? coin(price) : ''}</div>${btn}</div>`;
      }
      if (!ids.length) rows = `<div class="pp-empty"><div class="pp-orn"></div><p>Your bags are empty.</p></div>`;
    }
    return this.seg('vtab', this.vendTab, [['buy', 'Buy'], ['sell', 'Sell'], ['back', 'Buy back']])
      + `<div class="pp-vlist pp-scroll" data-sk="v${this.vendTab}">${rows}</div><div class="pp-vfoot"><span>Bag <b>${p.inventory.length}</b> / ${INVENTORY_SLOTS}</span><span>${this.vendTab === 'buy' ? 'Stock grows with your level; rare goods change each day' : this.vendTab === 'back' ? 'Bought back at the price it fetched' : 'Charms in use are removed when sold'}</span></div>`;
  }

  private vendLine(d: ItemDef): string {
    if (d.weapon) { const w = WEAPONS[d.weapon]; return `${RARITY_NAME[d.rarity]} ${CLS_NAME[w.cls].toLowerCase()} · ${MODE_NAME[w.mode].toLowerCase()}`; }
    if (d.kind === 'charm') return gearLines(d).join(' · ');
    if (d.kind === 'consumable') return `Restores ${Math.round(d.heal ?? 0)} health`;
    return `${RARITY_NAME[d.rarity]} ${KIND_NAME[d.kind].toLowerCase()}`;
  }

  // ---------------------------------------------------------------------------------------------
  // Hunting board
  private huntHtml(): string {
    const q = this.d.game.quests;
    const notes = HUNT_BOARD.map((id, i) => {
      const d = QUESTS[id]; if (!d) return '';
      const st = q.status(id); const times = q.timesDone(id);
      const kill = d.steps[0]?.objectives.find((o) => o.kind === 'kill');
      const targets = kill && kill.kind === 'kill' ? (typeof kill.enemy === 'string' ? [kill.enemy] : kill.enemy) : [];
      const elite = targets.some((t) => !!ELITES[t]);
      const count = kill && kill.kind === 'kill' ? kill.count : 1;
      let foot = '';
      if (st === 'available') foot = `<button type="button" class="pp-btn gold" data-act="accept" data-arg="${id}">${times ? 'Take it again' : 'Accept'}</button>`;
      else if (st === 'active') {
        const o = q.objectiveText(id); const si = q.stepIndex(id);
        foot = `<div class="pp-state act">${si > 0 ? 'Return to Aldo for the bounty' : `In progress · ${o[0] ? Math.min(o[0].have, o[0].need) : 0} / ${count}`}</div>`;
      } else if (st === 'done') foot = `<div class="pp-state done">${GLYPH.check}Bounty claimed</div>`;
      else { const need = (d.requires ?? []).map((r) => QUESTS[r]?.name).filter(Boolean).join(', '); foot = `<div class="pp-state lock">${GLYPH.lock}<span>Opens after <b>${esc(need)}</b></span></div>`; }
      return `<article class="pp-note s-${st}${elite ? ' elite' : ''}" style="--tilt:${((i * 37) % 7 - 3) * 0.25}deg"><i class="pin">${GLYPH.pin}</i>`
        + `<header><div class="lvl"><b>${d.level}</b></div><div><small>${elite ? 'Elite bounty' : 'Bounty'} · ${ZONES[d.zone].name}</small><h3>${esc(d.name)}</h3></div></header>`
        + `<p>${esc(d.summary)}</p><div class="tg"><span>Target</span><b>${esc(targets.map(enemyName).join(' or '))}</b>${count > 1 ? `<em>× ${count}</em>` : ''}</div>`
        + `${this.rewardHtml(d.reward)}${times && st !== 'done' ? `<small class="times">Claimed ${times}×</small>` : ''}<footer>${foot}</footer></article>`;
    }).join('');
    return `<div class="pp-board pp-scroll" data-sk="board"><p class="pp-intro">“Board's fresh. Pick a notice, bring me proof.” <span>— Aldo Fenn, Huntmaster</span></p>${expeditionBoard(this.d.game,this.abandonArm === 'expedition')}${boardHtml(this.d.game)}<div class="pp-notes">${notes}</div></div>`;
  }

  // ---------------------------------------------------------------------------------------------
  private act(a: string, arg: string): void {
    const g = this.d.game, p = g.player;
    let ok = true;
    switch (a) {
      case 'close': this.close(); return;
      case 'tab': this.show(arg as PanelId); return;
      case 'bagview': this.bagView = arg as 'items' | 'loadout' | 'hunter'; this.note = ''; this.assigning = false; this.pickCharm = -1; break;
      case 'item': { const i = Number(arg); this.selItem = this.selItem === i ? -1 : i; this.selItemId = p.inventory[i]?.item ?? ''; this.note = ''; break; }
      case 'sort': {
        const inv = p.inventory;
        inv.sort((x, y) => { const a2 = ITEMS[x.item], b2 = ITEMS[y.item]; return KIND_ORDER[a2.kind] - KIND_ORDER[b2.kind] || RARITY_RANK[b2.rarity] - RARITY_RANK[a2.rarity] || a2.name.localeCompare(b2.name) || y.count - x.count; });
        this.selItem = inv.findIndex((s) => s.item === this.selItemId); g.touch(); break;
      }
      case 'use': {
        const id = this.selItemId;
        if (p.cooldown(id) > 0) { this.note = `Not yet. Ready in ${Math.ceil(p.cooldown(id))} s.`; ok = false; }
        else if (p.hp >= p.maxHp) { this.note = 'You are already at full health.'; ok = false; }
        else if (!p.useConsumable(id)) { this.note = 'You cannot drink that now.'; ok = false; }
        else { this.note = `Restored. ${Math.ceil(p.hp)} / ${p.maxHp} health.`; sfx('heal'); g.touch(); }
        break;
      }
      case 'charm': ok = p.equipCharm(Number(arg), this.selItemId); this.note = ''; g.touch(); break;
      case 'uncharm': ok = p.equipCharm(Number(arg), null); g.touch(); break;
      case 'weapon': {
        const w = arg as WeaponId;
        if (this.selWeapon === w && this.assigning) { this.assigning = false; }
        else if (this.selWeapon === w) { this.selWeapon = null; }
        else { this.selWeapon = w; this.assigning = true; }
        this.note = ''; break;
      }
      case 'assign': this.selWeapon = arg as WeaponId; this.assigning = true; break;
      case 'qslot': {
        const i = Number(arg); const w = p.loadout[i];
        if (this.assigning && this.selWeapon) { ok = p.setLoadout(i, this.selWeapon); this.assigning = false; this.note = ''; g.touch(); }
        else if (w) { this.selWeapon = w; this.assigning = true; }
        else { this.note = ''; ok = false; }
        break;
      }
      case 'clearslot': ok = p.setLoadout(Number(arg), null); this.assigning = false; g.touch(); break;
      case 'hand': this.d.equip(arg as WeaponId); this.note = `${WEAPONS[arg as WeaponId].name} in hand.`; break;
      case 'cslot': { const i = Number(arg); this.pickCharm = this.pickCharm === i ? -1 : i; break; }
      case 'cpick': ok = p.equipCharm(this.pickCharm, arg); this.pickCharm = -1; g.touch(); break;
      case 'cremove': ok = p.equipCharm(this.pickCharm, null); this.pickCharm = -1; g.touch(); break;
      case 'quest': this.selQuest = arg; this.selSet = null; this.book = false; this.homePage = ''; this.qDetail = true; this.abandonArm = ''; break;
      case 'set': this.selSet = arg; this.selQuest = null; this.book = false; this.homePage = ''; this.qDetail = true; break;
      case 'notebook': this.book = true; this.homePage = ''; this.selSet = null; this.selQuest = null; this.qDetail = true; break;
      case 'sketch': this.sketch = arg; this.homePage = 'sketches'; this.book = false; this.selSet = null; this.selQuest = null; this.qDetail = true; break;
      case 'qback': this.qDetail = false; break;
      case 'track': g.quests.track(arg); g.touch(); break;
      case 'abandon':
        if (this.abandonArm !== arg) { this.abandonArm = arg; break; }
        g.quests.abandon(arg); g.touch(); this.abandonArm = ''; this.selQuest = g.quests.tracked; this.qDetail = false; break;
      case 'realm': this.map.setRealm(arg as Realm); this.render(); return;
      case 'zoomin': this.map.zoom(1.5); return;
      case 'zoomout': this.map.zoom(1 / 1.5); return;
      case 'locate': this.map.locate(); this.render(); return;
      case 'fit': this.map.fit(); return;
      case 'invert': { const s = this.d.input.sensitivity; s.invertY = !s.invertY; this.d.input.saveSettings(); break; }
      case 'quality': g.setSetting('quality', arg); break;
      case 'holdmode': this.d.input.holdMode = arg === 'hold' ? 'hold' : 'toggle'; break;
      case 'minirot': g.setSetting('minimapRotate', arg === 'turn'); break;
      case 'fieldview': this.close(); this.d.fieldView?.(); return;
      case 'aimhelp': g.setSetting('aimHelp', arg === 'on'); break;
      case 'fightview': g.setSetting('fightView', arg === 'tp' ? 'tp' : 'fp'); break;
      case 'unstuck': { const said = this.d.unstuck?.(); if (said === null || said === undefined) break; this.close(); this.d.game.bus.emit('toast', { text: said, kind: 'info' }); return; }
      case 'newgame': this.confirmNew = true; break;
      case 'cancelnew': this.confirmNew = false; break;
      case 'confirmnew': g.newGame(); location.reload(); return;
      case 'vtab': this.vendTab = arg as 'buy' | 'sell' | 'back'; this.sellArm = ''; break;
      case 'hbuy': { const [id, price] = arg.split('|'); ok = g.hobby.buy(id, Number(price), p); if (ok) { this.flash = id; if (id.startsWith('recipe:')) this.note = `Learned: ${RECIPE_BY_ID[id.slice(7)]?.name ?? id}`; g.touch(); } break; }
      case 'hback': ok = g.hobby.buyBack(Number(arg), p); if (ok) { g.touch(); } break;
      case 'craft': { const r = RECIPE_BY_ID[arg]; ok = !!r && g.hobby.craft(r, this.bench, p); if (ok) { this.flash = arg; sfx('coin'); g.touch(); } break; }
      case 'upgrade': ok = g.hobby.upgrade(arg as WeaponId, this.bench, p); if (ok) { this.flash = arg; sfx('coin'); g.touch(); } break;
      case 'buy': ok = p.buy(arg); if (ok) { this.flash = arg; g.touch(); } break;
      case 'sell': {
        const d = ITEMS[arg];
        const risky = !!d && (RARITY_RANK[d.rarity] >= 3 || p.charms.includes(arg) || d.kind === 'charm');
        if (risky && this.sellArm !== arg) { this.sellArm = arg; break; }
        this.sellArm = ''; ok = g.hobby.sell(arg, p); if (ok) { this.flash = arg; g.touch(); }
        break;
      }
      case 'sellall': { let n = 0; while (g.hobby.sell(arg, p)) n++; ok = n > 0; if (ok) { g.touch(); } break; }
      case 'accept': ok = g.quests.start(arg); if (ok) { g.touch(); } break;
      case 'vsel': this.vendSel = this.vendSel === arg ? '' : arg; break;
      // lane Y: the journal's home pages, the stash, the daily board
      case 'hpage': this.homePage = arg; this.book = false; this.selSet = null; this.selQuest = null; this.qDetail = true; break;
      case 'stab': this.stashTab = arg === 'take' ? 'take' : 'put'; break;
      case 'sput': ok = g.home.deposit(arg, 1) > 0; if (ok) this.flash = arg; break;
      case 'sputall': ok = g.home.deposit(arg, p.count(arg)) > 0; break;
      case 'stake': ok = g.home.withdraw(arg, 1) > 0; if (ok) this.flash = arg; break;
      case 'stakeall': ok = g.home.withdraw(arg, g.home.stashed(arg)) > 0; break;
      case 'depart': {
        const [id, variant] = arg.split('-');
        ok = g.expeditions.start(id, Number(variant));
        if (ok) { this.close(); return; }
        break;
      }
      case 'retire':
        if (this.abandonArm !== 'expedition') { this.abandonArm = 'expedition'; break; }
        this.abandonArm = ''; g.expeditions.cancel(); break;
      case 'hclaim': ok = g.home.claim(Number(arg)) > 0; break;
      default: return;
    }
    if (a !== 'abandon' && a !== 'retire') this.abandonArm = '';
    if (a !== 'sell') this.sellArm = '';
    if (!ok) sfx('ui_error'); else if (a !== 'buy' && a !== 'hbuy' && a !== 'hback' && a !== 'craft' && a !== 'upgrade' && a !== 'sell' && a !== 'sellall' && a !== 'accept' && a !== 'use') sfx('ui_tap');
    this.render(); this.dirty = false;
  }
}

// ================================================================================================
// The full map: pan (drag), zoom (pinch / wheel / buttons), realm tabs, labels and live markers.
class MapPane {
  realm: Realm = 'forest';
  private readonly cv: HTMLCanvasElement; private readonly ctx: CanvasRenderingContext2D;
  private readonly chips: HTMLElement; private readonly unch: HTMLElement; private readonly scaleEl: HTMLElement; private readonly scaleTx: HTMLElement;
  private cx = 0; private cz = 0; private s = 1; private w = 0; private h = 0; private dpr = 1;
  private readonly ptrs = new Map<number, { x: number; y: number }>();
  private rect: DOMRect | null = null;
  private dirty = true; private t = 0; private acc = 0; private placed = false; private ver = -1; private scaleKey = '';
  private pois: { name: string; x: number; z: number; rank: number; home: boolean }[] = [];

  constructor(private readonly d: PanelDeps, host: HTMLElement) {
    const hobbyLegend = { bench: 'Bench', puzzle: 'Puzzle', cache: 'Hidden cache', 'cache-found': 'Opened cache' } as const;
    host.innerHTML = `<canvas class="pp-mapcv"></canvas>`
      + `<div class="pp-uncharted"><div class="pp-uc-in">${GLYPH.compass}<small>Uncharted</small><h3></h3><div class="pp-orn"></div><p></p></div></div>`
      + `<div class="pp-realms">${REALMS.map((r) => `<button type="button" data-act="realm" data-arg="${r.id}"><span>${r.short}</span></button>`).join('')}</div>`
      + `<div class="pp-mapctl"><button type="button" data-act="zoomin" aria-label="Zoom in">${GLYPH.plus}</button><button type="button" data-act="zoomout" aria-label="Zoom out">${GLYPH.minus}</button><button type="button" data-act="fit" aria-label="Whole map">${GLYPH.fit}</button><button type="button" data-act="locate" aria-label="Find me">${GLYPH.locate}</button></div>`
      + `<div class="pp-compass">${GLYPH.compass}<b>N</b></div>`
      + `<div class="pp-legend"><span><i class="lg-you"></i>You</span><span><i class="lg-quest"></i>Quest</span><span><i class="lg-npc"></i>Person</span><span><i class="lg-shop"></i>Merchant</span><span><i class="lg-poi"></i>Landmark</span><span><i class="lg-link"></i>Door or ride</span><span><i class="lg-route"></i>Route</span>${Object.entries(hobbyLegend).map(([kind,label]) => `<span><canvas data-legend="${kind}" width="14" height="16"></canvas>${label}</span>`).join('')}</div>`
      + `<div class="pp-scale"><i></i><span></span></div>`;
    for (const cv of host.querySelectorAll<HTMLCanvasElement>('canvas[data-legend]')) {
      const ctx = cv.getContext('2d');
      if (ctx) drawHobbyMark(ctx, {kind: cv.dataset.legend as keyof typeof hobbyLegend}, 7, 8, INK.gold);
    }
    this.cv = host.querySelector('canvas')!; this.ctx = this.cv.getContext('2d')!;
    this.chips = host.querySelector('.pp-realms')!; this.unch = host.querySelector('.pp-uncharted')!;
    this.scaleEl = host.querySelector('.pp-scale i')!; this.scaleTx = host.querySelector('.pp-scale span')!;
    const cv = this.cv;
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch { /* */ }
      this.rect = cv.getBoundingClientRect(); this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    cv.addEventListener('pointermove', (e) => {
      const pt = this.ptrs.get(e.pointerId); if (!pt) return;
      if (this.ptrs.size === 1) { this.cx -= (e.clientX - pt.x) / this.s; this.cz -= (e.clientY - pt.y) / this.s; pt.x = e.clientX; pt.y = e.clientY; }
      else {
        const [a, b] = [...this.ptrs.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y), mx0 = (a.x + b.x) / 2, my0 = (a.y + b.y) / 2;
        pt.x = e.clientX; pt.y = e.clientY;
        const d1 = Math.hypot(a.x - b.x, a.y - b.y), mx1 = (a.x + b.x) / 2, my1 = (a.y + b.y) / 2;
        const r = this.rect ?? cv.getBoundingClientRect();
        this.cx -= (mx1 - mx0) / this.s; this.cz -= (my1 - my0) / this.s;
        if (d0 > 4) this.zoomAt(mx1 - r.left, my1 - r.top, d1 / d0);
      }
      this.clamp(); this.dirty = true;
    });
    const up = (e: PointerEvent): void => { this.ptrs.delete(e.pointerId); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('lostpointercapture', up);
    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!e.ctrlKey && e.deltaMode === 0) {
        this.cx += e.deltaX / this.s; this.cz += e.deltaY / this.s;
        this.clamp(); this.dirty = true; return;
      }
      const r = cv.getBoundingClientRect();
      const k = Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0016));
      this.zoomAt(e.clientX - r.left, e.clientY - r.top, k); this.dirty = true;
    }, { passive: false });
  }

  /** Called when the map panel opens. */
  open(): void {
    const here = realmOf(this.d.playerPos());
    if (!this.placed || here !== this.realm) { this.realm = here; this.placed = false; }
    this.resize(); this.refresh();
    if (!this.placed) this.locate();
  }

  resize(): void {
    const w = this.cv.clientWidth, h = this.cv.clientHeight; if (!w || !h) return;
    this.dpr = Math.min(2, devicePixelRatio || 1); this.w = w; this.h = h;
    this.cv.width = Math.round(w * this.dpr); this.cv.height = Math.round(h * this.dpr);
    this.clamp(); this.dirty = true;
  }

  /** Rebuild label lists and overlay state (realm chips, uncharted card). */
  refresh(): void {
    const disc = this.d.game.player.discovered;
    const known = (id: string): boolean => { if (id === 'lodge' || id === 'mana' || disc.has(id)) return true; for (const k of disc) if (k.startsWith(id + '_')) return true; return false; };
    const order = ['lodge', 'mana', 'sawmill', 'mill', 'poachers', 'lookout', 'gate', 'camp2', 'liftbase', 'cabin', 'camp1', 'falls', 'maw', 'stones', 'start', 'dock'];
    this.pois = POIS.filter((p) => known(p.id)).map((p) => ({ name: p.name, x: p.x, z: p.z, rank: order.indexOf(p.id) < 0 ? 99 : order.indexOf(p.id), home: p.id === 'lodge' })).sort((a, b) => a.rank - b.rank);
    for (const b of this.chips.children) {
      const r = (b as HTMLElement).dataset.arg as Realm;
      b.classList.toggle('on', r === this.realm); b.classList.toggle('dim', !LAYERS.has(r));
      b.classList.toggle('here', r === realmOf(this.d.playerPos()));
    }
    const charted = LAYERS.has(this.realm);
    this.unch.classList.toggle('on', !charted);
    if (!charted) { const r = REALMS.find((x) => x.id === this.realm)!; this.unch.querySelector('h3')!.textContent = r.name; this.unch.querySelector('p')!.textContent = r.blurb; }
    if (this.ver !== layerVersion()) { this.ver = layerVersion(); this.clamp(); }
    this.dirty = true;
  }

  setRealm(r: Realm): void {
    if (r === this.realm) return;
    this.realm = r; this.placed = false; this.refresh();
    const L = LAYERS.get(r);
    if (L) { if (realmOf(this.d.playerPos()) === r) this.locate(); else this.fit(); }
  }

  locate(): void {
    const p = this.d.playerPos(); const here = realmOf(p);
    if (here !== this.realm) { this.realm = here; this.refresh(); }
    const L = LAYERS.get(this.realm); if (!L) return;
    this.s = this.clampS(Math.min(this.w, this.h) / (this.d.layout() === 'desktop' ? 360 : 240));
    this.cx = p.x; this.cz = p.z; this.placed = true; this.clamp(); this.dirty = true;
  }

  fit(): void {
    const L = LAYERS.get(this.realm); if (!L) return;
    const b = L.bounds; this.cx = (b.minX + b.maxX) / 2; this.cz = (b.minZ + b.maxZ) / 2; this.s = this.minS(); this.placed = true; this.dirty = true;
  }

  zoom(k: number): void { this.zoomAt(this.w / 2, this.h / 2, k); this.dirty = true; }

  private minS(): number {
    const L = LAYERS.get(this.realm); if (!L || !this.w) return 1;
    const b = L.bounds; return Math.min(this.w / (b.maxX - b.minX), this.h / (b.maxZ - b.minZ)) * 0.94;
  }
  private clampS(s: number): number { return Math.max(this.minS(), Math.min(7, s)); }
  private zoomAt(sx: number, sy: number, k: number): void {
    const wx = this.cx + (sx - this.w / 2) / this.s, wz = this.cz + (sy - this.h / 2) / this.s;
    this.s = this.clampS(this.s * k);
    this.cx = wx - (sx - this.w / 2) / this.s; this.cz = wz - (sy - this.h / 2) / this.s; this.clamp();
  }
  /** Keep the sheet filling the view (a little margin shows its frame); centre it when it is smaller. */
  private clamp(): void {
    const L = LAYERS.get(this.realm); if (!L || !this.w) return; const b = L.bounds;
    this.s = this.clampS(this.s);
    const m = 18 / this.s, hw = this.w / 2 / this.s - m, hh = this.h / 2 / this.s - m;
    const fit = (c: number, lo: number, hi: number, half: number): number => (hi - lo > half * 2 ? Math.max(lo + half, Math.min(hi - half, c)) : (lo + hi) / 2);
    this.cx = fit(this.cx, b.minX, b.maxX, hw); this.cz = fit(this.cz, b.minZ, b.maxZ, hh);
  }

  tick(dt: number): void {
    this.t += dt; this.acc += dt;
    if (!this.w) this.resize();
    if (this.dirty || this.acc >= 1 / 30) { this.acc = 0; this.dirty = false; this.draw(); }
  }

  /** Screen boxes of the map's own buttons and panels (names keep clear of them), in canvas css px. */
  private chrome(): Box[] {
    const host = this.cv.parentElement; if (!host) return [];
    const cr = this.cv.getBoundingClientRect(); const out: Box[] = [];
    for (const el of host.querySelectorAll<HTMLElement>('.pp-realms button, .pp-mapctl, .pp-legend, .pp-compass, .pp-scale')) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      out.push({ x: r.left - cr.left + r.width / 2, y: r.top - cr.top + r.height / 2, w: r.width + 8, h: r.height + 8 });
    }
    return out;
  }

  private draw(): void {
    const { ctx, w, h, s } = this; if (!w || !h) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#0d0b07'; ctx.fillRect(0, 0, w, h);
    const L = LAYERS.get(this.realm); if (!L) return;
    const realm = this.realm, b = L.bounds;
    const X = (x: number): number => w / 2 + (x - this.cx) * s, Y = (z: number): number => h / 2 + (z - this.cz) * s;
    const MP = (p: Vec3): [number, number] => { const q = layerXY(realm, p.x, p.y, p.z); return [X(q[0]), Y(q[1])]; };
    const x0 = X(b.minX), y0 = Y(b.minZ), bw = (b.maxX - b.minX) * s, bh = (b.maxZ - b.minZ) * s;
    // the sheet on the table, its shadow and a deckle of dark border
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 6; ctx.fillStyle = '#2a2316'; ctx.fillRect(x0 - 10, y0 - 10, bw + 20, bh + 20); ctx.restore();
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, bw, bh); ctx.clip();
    drawSheet(ctx, L, X, Y);
    // survey grid every 50 m (plan sheets), heavier every 250
    if (!L.project) {
      ctx.lineWidth = 1; ctx.beginPath(); ctx.strokeStyle = 'rgba(40,26,10,0.16)';
      for (let gx = Math.ceil(b.minX / 50) * 50; gx <= b.maxX; gx += 50) { const x = Math.round(X(gx)) + 0.5; ctx.moveTo(x, y0); ctx.lineTo(x, y0 + bh); }
      for (let gz = Math.ceil(b.minZ / 50) * 50; gz <= b.maxZ; gz += 50) { const y = Math.round(Y(gz)) + 0.5; ctx.moveTo(x0, y); ctx.lineTo(x0 + bw, y); }
      ctx.stroke();
    }
    const controls = this.chrome();
    const underControl = (x: number, y: number, width: number, height: number) =>
      controls.some(box => overlaps(box, { x, y, w: width, h: height }));
    if(realm==='forest' && s>=2.3){
      ctx.save();ctx.font='12px '+SERIF;ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle=INK.cream;ctx.strokeStyle=INK.dark;ctx.lineWidth=3;
      for(const road of PATHS){
        if(road.kind!=='track')continue;
        const name=ROAD_NAMES[road.id];if(!name)continue;
        const i=Math.floor(road.pts.length/2),a=road.pts[i-1],b=road.pts[i];
        const x=X((a[0]+b[0])/2),y=Y((a[1]+b[1])/2);
        let angle=Math.atan2(b[1]-a[1],b[0]-a[0]);if(Math.abs(angle)>Math.PI/2)angle+=Math.PI;
        const width = ctx.measureText(name).width + 4;
        if (underControl(x, y, Math.abs(Math.cos(angle))*width + 16, Math.abs(Math.sin(angle))*width + 16)) continue;
        ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.strokeText(name,0,0);ctx.fillText(name,0,0);ctx.restore();
      }
      ctx.restore();
    }
    drawFog(ctx, realm, X, Y);
    // region names, engraved across the sheet
    const ls = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const big = Math.max(12, Math.min(28, 12 * Math.sqrt(s) + 3));
    ctx.font = `italic 500 ${big.toFixed(1)}px ${SERIF}`; if ('letterSpacing' in ls) ls.letterSpacing = `${(big * 0.3).toFixed(1)}px`;
    for (const r of REGION_LABELS[realm]) {
      if (underControl(X(r.x), Y(r.z), ctx.measureText(r.text.toUpperCase()).width + 4, big * 1.4)) continue;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,22,10,0.35)'; ctx.strokeText(r.text.toUpperCase(), X(r.x), Y(r.z)); ctx.fillStyle = 'rgba(250,236,200,0.5)'; ctx.fillText(r.text.toUpperCase(), X(r.x), Y(r.z)); }
    if ('letterSpacing' in ls) ls.letterSpacing = '0px';
    // the route to the tracked quest
    if (NAV.route && NAV.realm === realm) drawRoute(ctx, NAV.route.pts, X, Y, 3.2, this.t);
    ctx.restore();
    // frame: an inked rule, a gold rule and corner marks
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(20,14,6,0.9)'; ctx.strokeRect(Math.round(x0) + 0.5, Math.round(y0) + 0.5, Math.round(bw) - 1, Math.round(bh) - 1);
    ctx.strokeStyle = 'rgba(227,194,122,0.75)'; ctx.strokeRect(Math.round(x0) - 3.5, Math.round(y0) - 3.5, Math.round(bw) + 7, Math.round(bh) + 7);
    ctx.strokeStyle = 'rgba(227,194,122,0.3)'; ctx.strokeRect(Math.round(x0) - 7.5, Math.round(y0) - 7.5, Math.round(bw) + 15, Math.round(bh) + 15);
    for (const [cx, cy] of [[x0, y0], [x0 + bw, y0], [x0, y0 + bh], [x0 + bw, y0 + bh]]) { ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.PI / 4); ctx.fillStyle = INK.gold; ctx.fillRect(-3.5, -3.5, 7, 7); ctx.restore(); }

    // ---- marks: gathered when they would overlap, then named where there is room
    type M = Mark & { draw: (x: number, y: number, n: number) => void };
    const marks: M[] = []; const names: { id: string; text: string; x: number; y: number; r: number; pri: number; font: string; fill: string }[] = [];
    const onSheet = (x: number, y: number, m = 20): boolean => x > -m && x < w + m && y > -m && y < h + m;
    const fs = Math.max(11.5, Math.min(15.5, 10.5 + s * 1.6));
    // landmarks found so far
    if (realm === 'forest') for (const p of this.pois) {
      const x = X(p.x), y = Y(p.z); if (!onSheet(x, y, 80)) continue;
      const r = p.home ? 5 : 3.8;
      marks.push({ id: 'poi:' + p.name, x, y, r: r + 2, pri: 40 - p.rank * 0.5, draw: (x2, y2) => {
        ctx.save(); ctx.translate(x2, y2); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = p.home ? INK.gold : 'rgba(22,18,10,0.92)'; ctx.strokeStyle = p.home ? '#2a2414' : INK.gold; ctx.lineWidth = 1.5;
        ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeRect(-r, -r, r * 2, r * 2); ctx.restore();
      } });
      names.push({ id: 'poi:' + p.name, text: p.name, x, y, r: r + 2, pri: 40 - p.rank * 0.5, font: `600 ${fs.toFixed(1)}px ${SERIF}`, fill: p.home ? '#f6dc9c' : '#f6efdc' });
    }
    // doors and rides, with where they lead
    const iz = Math.max(6, Math.min(9.5, 5 + s * 1.3));
    for (const l of LINKS) {
      if (l.realm !== realm || !seenAt(realm, l.x, l.y, l.z)) continue;
      const [x, y] = MP(l); if (!onSheet(x, y)) continue;
      const id = 'link:' + l.id;
      marks.push({ id, x, y, r: iz + 1, pri: 20, draw: (x2, y2) => drawLinkIcon(ctx, l.kind, x2, y2, iz, !!l.arrive) });
      if (s >= 1.1 && l.to) names.push({ id, text: (l.arrive ? 'from ' : 'to ') + l.to, x, y, r: iz + 1, pri: 12, font: `italic 500 ${(fs - 1.5).toFixed(1)}px ${SERIF}`, fill: '#e8d3a0' });
    }
    // people
    for (const m of this.d.markers()) {
      if (m.kind !== 'npc' || realmOf(m.pos) !== realm) continue;
      const [x, y] = MP(m.pos); if (!onSheet(x, y)) continue;
      const shop = !!NPCS[m.id]?.vendor, id = 'npc:' + m.id, r = shop ? 4.8 : 3.8;
      marks.push({ id, x, y, r: r + 1.5, pri: m.mark ? 30 : shop ? 18 : 10, draw: (x2, y2) => {
        ctx.beginPath(); ctx.arc(x2, y2, r, 0, 6.283);
        ctx.fillStyle = shop ? '#2a2414' : '#bfe59a'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = shop ? INK.gold : '#1b2616'; ctx.stroke();
        if (shop) { ctx.beginPath(); ctx.arc(x2, y2, 1.7, 0, 6.283); ctx.fillStyle = INK.gold; ctx.fill(); }
        if (m.mark) { ctx.font = `700 15px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffb648'; ctx.strokeStyle = 'rgba(8,10,8,0.85)'; ctx.lineWidth = 3; ctx.strokeText(m.mark, x2, y2 - 12); ctx.fillText(m.mark, x2, y2 - 12); }
      } });
      if (s >= 2.2) names.push({ id, text: m.name, x, y, r: r + 1.5, pri: 8, font: `500 11px ${SANS}`, fill: shop ? '#ead8a8' : '#d6ecc0' });
    }
    // the hobbies: benches, puzzles, hidden caches sensed or found (lane V, ./hobbymarks.ts)
    for (const hm of HOBBY_MARKS) {
      if (realmOf(hm) !== realm) continue;
      const [x, y] = MP(hm); if (!onSheet(x, y)) continue;
      const id = 'hobby:' + hm.id;
      marks.push({ id, x, y, r: 6, pri: hm.kind === 'cache' ? 26 : 14, draw: (x2, y2) => drawHobbyMark(ctx, hm, x2, y2, INK.gold) });
      if (s >= 1.6) names.push({ id, text: hm.name, x, y, r: 6, pri: 6, font: `italic 500 ${(fs - 1.5).toFixed(1)}px ${SERIF}`, fill: '#e8d3a0' });
    }
    // gather by overlap (a group shows its lead with a count)
    const groups = cluster(marks, 1.15);
    const blocked: Box[] = controls.slice();
    for (const g of groups) blocked.push({ x: g.x, y: g.y, w: g.r * 1.7, h: g.r * 1.7 });
    for (const g of groups) {
      (g.lead as M).draw(g.x, g.y, g.n);
      if (g.n > 1) {
        const bx = g.x + g.r * 0.9, by = g.y - g.r * 0.9, t = String(g.n);
        ctx.font = `700 9.5px ${SANS}`; const tw = Math.max(13, ctx.measureText(t).width + 7);
        ctx.fillStyle = '#e3c27a'; ctx.strokeStyle = '#17130b'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.roundRect(bx - tw / 2, by - 6.5, tw, 13, 6.5); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#17130b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, bx, by + 0.5);
        blocked.push({ x: bx, y: by, w: tw, h: 13 });
      }
    }
    // names: only for marks that lead their group, never over each other or the buttons
    const leads = new Set(groups.map((g) => g.lead.id));
    const items = names.filter((n) => leads.has(n.id)).map((n) => { ctx.font = n.font; return { ...n, w: ctx.measureText(n.text).width + 6, h: parseFloat(/([\d.]+)px/.exec(n.font)?.[1] ?? '12') * 1.3 }; });
    const placed = placeLabels(items, blocked, { w, h, pad: 6 });
    ctx.lineJoin = 'round'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const it of items) {
      const bx = placed.get(it.id); if (!bx) continue;
      ctx.font = it.font; ctx.lineWidth = 3.4; ctx.strokeStyle = 'rgba(16,12,6,0.88)'; ctx.strokeText(it.text, bx.x, bx.y); ctx.fillStyle = it.fill; ctx.fillText(it.text, bx.x, bx.y);
    }
    // the quest target, pinned to the edge when it is off screen
    const qm = this.d.questMarker();
    if (qm && realmOf(qm) === realm) {
      let [x, y] = MP(qm); const px = 30, top = 76, bot = 84; const off = x < px || x > w - px || y < top || y > h - bot;
      x = Math.max(px, Math.min(w - px, x)); y = Math.max(top, Math.min(bot > h ? h : h - bot, y));
      const k = (this.t * 0.8) % 1;
      ctx.beginPath(); ctx.arc(x, y, 8 + k * 18, 0, 6.283); ctx.strokeStyle = `rgba(255,214,120,${(0.8 * (1 - k)).toFixed(3)})`; ctx.lineWidth = 1.6; ctx.stroke();
      drawDiamond(ctx, x, y, 6.5, off ? 0.75 : 1);
    }
    // the hunter
    const pp = this.d.playerPos();
    if (realmOf(pp) === realm) { const [x, y] = MP(pp); drawPlayer(ctx, x, y, L.project ? 0 : -this.d.playerYaw(), 1.12, !L.project); }
    // scale bar (DOM, only when it changes); an elevation is drawn smaller than the world
    const per = layerMetresOf(realm);
    const target = (90 / s) * per; const pow = 10 ** Math.floor(Math.log10(target)); const n = target / pow;
    const m = (n >= 5 ? 5 : n >= 2 ? 2 : 1) * pow; const key = `${m}|${Math.round((m / per) * s)}`;
    if (key !== this.scaleKey) { this.scaleKey = key; this.scaleEl.style.width = `${Math.round((m / per) * s)}px`; this.scaleTx.textContent = `${m} m`; }
  }
}
