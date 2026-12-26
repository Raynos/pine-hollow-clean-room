import { counters } from '../game/ai/counters';
// In-play HUD: vitals, crosshair, touch controls, name plates, damage numbers, minimap, quest
// tracker, banners, loot feed, prompts and dialogue. One DOM tree, three layouts (see hud.css).
import { conOf } from '../game/con';
import * as THREE from 'three';
import './hud.css';
import type { Button, Input } from '../core/input';
import type { Game } from '../game/game';
import type { Arsenal } from '../game/arsenal';
import type { EnemySim } from '../game/ai/sim';

import type { Creatures } from '../world/creatures';
import { repliesFor } from '../game/data/replies';
import { recording, speech } from '../audio/speech';
import type { DialogueLine, Vec3, WeaponId } from '../game/types';
import { bus } from '../game/events';
import { ITEMS, NPCS, QUESTS, WEAPONS, ZONES, BOSSES } from '../game/data';
import { icon } from './icons';
import { drawMinimap } from './mapview';
import { NAV, navUpdate, realmOf, fogStep } from './atlas';
import { Hints, aimedTell, hintText, type FireKind } from './hints';
import { rewardCard } from './reward';
import { handInReward } from '../game/quests';
import { routeLine } from './expeditionui';
import { nextLine } from './next';

export type Layout = 'portrait' | 'landscape' | 'desktop';
/** A labelled thing in the world: NPCs, interactables. `mark` is the quest glyph above the head. */
export interface Marker { id: string; pos: Vec3; name: string; title?: string; kind: 'npc' | 'thing'; mark?: '!' | '?' | ''; range?: number; aimable?: boolean }
export interface HudDeps {
  root: HTMLElement; input: Input; game: Game; arsenal: Arsenal; sim: EnemySim; creatures: Creatures; camera: THREE.PerspectiveCamera;
  /** resolve a quest marker id (loc / npc / interact target / ride) to a world position */
  resolve: (id: string) => Vec3 | undefined;
  equip: (w: WeaponId | null) => void;
  /** line of sight through world geometry (name plates hide behind trunks and walls) */
  los: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean;
  layout?: Layout;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, html = '', parent?: HTMLElement): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; if (parent) parent.appendChild(e); return e;
};
const _v = new THREE.Vector3();
interface Num { el: HTMLDivElement; x: number; y: number; z: number; t: number; life: number; dx: number; live: boolean }
interface Plate { el: HTMLDivElement; nm: HTMLDivElement; ttl: HTMLDivElement; hb: HTMLDivElement; fill: HTMLElement; mark: HTMLDivElement; key: string; hp: number; cls: string }

export class Hud {
  layout: Layout = 'desktop';
  private readonly mkXY = new Float32Array(32);
  /** this frame's foe plates: x, y, half width */
  private readonly epXY = new Float32Array(72);
  /** context action shown above the controls; tap / E runs `onUse` */
  prompt: string | null = null;
  onUse?: () => void;
  onMenu?: (which: 'map' | 'bag' | 'quests' | 'gear') => void;
  markers: Marker[] = [];
  /** true while a blocking conversation is on screen */
  talking = false;
  get unsafeToWatch(): boolean { return this.combatT > 0 || this.talking || this.d.game.player.dead; }
  /** extra dots for the minimap (set by the game: camps, vendors) */
  w = 0; h = 0;

  private readonly d: HudDeps;
  private readonly root: HTMLElement;
  private readonly hpFill: HTMLElement; private readonly hpLag: HTMLElement; private readonly xpFill: HTMLElement; private readonly lvl: HTMLElement; private readonly hpNum: HTMLElement;
  private miniCss = 104;
  private readonly mini: HTMLCanvasElement; private readonly miniN: HTMLElement; private readonly zone: HTMLElement;
  private readonly quest: HTMLElement; private readonly cross: HTMLElement; private readonly crossParts: HTMLElement[]; private readonly arc: HTMLElement;
  private readonly hit: HTMLElement; private readonly dmgDir: HTMLElement; private readonly plates: HTMLElement;
  private readonly boss: HTMLElement; private readonly bossName: HTMLElement; private readonly bossSub: HTMLElement; private readonly bossFill: HTMLElement; private readonly bossLag: HTMLElement;
  private readonly banner: HTMLElement; private readonly feed: HTMLElement; private readonly promptEl: HTMLElement; private readonly promptText: HTMLElement;
  private readonly more: HTMLElement;
  private readonly replay: HTMLButtonElement;
  private readonly talk: HTMLElement; private readonly talkWho: HTMLElement; private readonly talkText: HTMLElement; private readonly sub: HTMLElement; private readonly catcher: HTMLElement;
  private readonly weap: HTMLElement; private readonly slots: HTMLElement[] = []; private readonly ammo: HTMLElement; private readonly reload: HTMLElement; private readonly reloadFill: HTMLElement;
  private readonly stick: HTMLElement; private readonly knob: HTMLElement; private readonly way: HTMLElement; private readonly wayText: HTMLElement;
  private readonly btn: Record<string, HTMLElement> = {};
  private readonly tonicCt: HTMLElement; private readonly tonicCd: HTMLElement;
  private readonly nums: Num[] = []; private numI = 0;
  private readonly plateEls: Plate[] = [];
  private readonly bannerQ: [string, string, string?][] = []; private bannerT = 0;
  private lines: DialogueLine[] = []; private lineI = 0; private lineT = 0; private modal = false; private typed = 0;
  private aimToggle = false; private slow = 0; private mapT = 0; private dmgT = 0; private dmgFrom: Vec3 | null = null;
  private questHtml = ''; private slotKey = ''; private ammoKey = ''; private zoneKey = ''; private bossId = -1; private promptKey = '';
  private readonly cache: Record<string, number | string> = {};
  private readonly markerPos = { x: 0, y: 0, z: 0 }; private hasMarker = false;
  private readonly seen = new Map<number, number>(); private frame = 0; private plateCut = 60; private plateN = 0;
  /** the HUD's own panels (minimap, place name, menu, tracker, horn panel, hotbar) as screen boxes
   *  [left, top, right, bottom], re-read every few frames: a name plate never draws over them */
  private readonly keepOut: number[][] = []; private menuEl!: HTMLElement;
  /** first-use hints (shown once each) */
  readonly hints: Hints;
  mounted = false;
  setMountOwned(owned: boolean): void {
    this.btn.mount.classList.toggle('hide', !owned);
    if (owned) this.hints.want('mount');
  }
  private readonly caption: HTMLElement; private captionT = 0; private readonly vit: HTMLElement;
  // vitals shown only when they matter: health in a fight or when hurt, experience when it moves
  private hurtT = 0; private combatT = 0; private xpT = 0; private xpSeen = -1; private playT = 0; private moved = 0; private armedT = 0; private lastX = 0; private lastZ = 0;
  // one toast at a time, the rest wait their turn
  private readonly toasts: { text: string; cls: string; n: number }[] = []; private toastT = 0; private toastCur: { text: string; cls: string; n: number } | null = null;

  constructor(d: HudDeps) {
    this.d = d; const r = this.root = d.root; r.innerHTML = '';
    // vitals
    const vit = this.vit = el('div', 'ph-vitals hp-off xp-off', '', r);
    this.lvl = el('b', '', '1', el('div', 'ph-level', '', vit));
    const bars = el('div', 'ph-bars', '', vit);
    const hp = el('div', 'ph-bar', '', bars); this.hpLag = el('i', 'lag', '', hp); this.hpFill = el('i', '', '', hp);
    const xp = el('div', 'ph-bar xp', '', bars); this.xpFill = el('i', '', '', xp);
    this.hpNum = el('div', 'ph-hpnum', '', bars);
    // minimap + zone + menu
    const mini = el('div', 'ph-mini', '<canvas></canvas><div class="n">N</div>', r); this.mini = mini.querySelector('canvas')!; this.miniN = mini.querySelector('.n')!;
    mini.addEventListener('pointerup', () => this.onMenu?.('map'));
    this.zone = el('div', 'ph-zone', '', r);
    const menu = this.menuEl = el('div', 'ph-menu', '', r);
    for (const m of ['bag', 'quests', 'gear'] as const) { const b = el('div', 'ph-ib', icon(m), menu); b.addEventListener('pointerup', (e) => { e.stopPropagation(); this.onMenu?.(m); }); this.btn['m_' + m] = b; }
    this.quest = el('div', 'ph-quest', '', r);
    this.quest.addEventListener('pointerup', () => this.onMenu?.('quests'));
    // world-space layer
    this.plates = el('div', 'ph-plates', '', r);
    this.way = el('div', 'ph-way', '<i></i><span></span>', this.plates); this.wayText = this.way.querySelector('span')!;
    for (let i = 0; i < 28; i++) this.nums.push({ el: el('div', 'ph-num hide', '', this.plates), x: 0, y: 0, z: 0, t: 0, life: 0, dx: 0, live: false });
    // crosshair
    this.cross = el('div', 'ph-cross', '<i class="d"></i><i class="l"></i><i class="r"></i><i class="t"></i><i class="b"></i><div class="arc"></div>', r);
    this.crossParts = ['l', 'r', 't', 'b'].map((c) => this.cross.querySelector('.' + c) as HTMLElement); this.arc = this.cross.querySelector('.arc') as HTMLElement;
    this.hit = el('div', 'ph-hit', '', r); this.dmgDir = el('div', 'ph-dmgdir', '', r);
    this.reload = el('div', 'ph-reload', '', r); this.reloadFill = el('i', '', '', this.reload);
    // boss
    this.boss = el('div', 'ph-boss hide', '<h3></h3><small></small><div class="bb"><i class="lag"></i><i class="f"></i></div>', r);
    this.bossName = this.boss.querySelector('h3')!; this.bossSub = this.boss.querySelector('small')!; this.bossLag = this.boss.querySelector('.lag')!; this.bossFill = this.boss.querySelector('.f')!;
    this.banner = el('div', 'ph-banner', '<h2 class="serif"></h2><p></p><div class="rw"></div>', r);
    this.feed = el('div', 'ph-feed', '', r);
    this.sub = el('div', 'ph-sub hide', '', r);
    // weapons + ammo
    this.weap = el('div', 'ph-weap', '', r);
    for (let i = 0; i < 4; i++) { const s = el('div', 'ph-slot', '', this.weap); const k = i; s.addEventListener('pointerdown', (e) => { e.preventDefault(); const w = this.d.game.player.loadout[k]; if (w) this.d.equip(this.d.arsenal.current === w ? null : w); }); this.slots.push(s); }
    this.ammo = el('div', 'ph-ammo', '', r);
    // touch controls
    const touch = el('div', 'ph-touch', '', r);
    this.stick = el('div', 'ph-stick', `<i></i><div class="run">${icon('run')}</div>`, touch); this.knob = this.stick.querySelector('i')!;
    const mk = (cls: string, ic: string, label = '') => { const b = el('div', 'ph-btn ' + cls, icon(ic) + (label ? `<small>${label}</small>` : ''), touch); this.btn[cls] = b; return b; };
    this.hold(mk('fire', 'fire'), 'fire', true); this.hold(mk('fire2', 'fire'), 'fire', false);
    this.tap(mk('aim', 'aim'), () => { this.aimToggle = !this.aimToggle; d.input.setButton('aim', this.aimToggle); });
    this.hold(mk('jump', 'jump'), 'jump', false); this.hold(mk('reload', 'reload'), 'reload', false); this.hold(mk('crouch', 'crouch'), 'crouch', false);
    this.hold(mk('swap', 'swap'), 'weaponNext', false); this.hold(mk('draw', 'holster'), 'holster', false);
    const mount = mk('mount', 'mount');
    mount.title = 'Call, ride or dismount';
    this.hold(mount, 'mount', false); mount.classList.add('hide');
    const tonic = mk('tonic', 'tonic'); this.tonicCd = el('div', 'cd', '', tonic); this.tonicCt = el('div', 'ct', '', tonic);
    this.tap(tonic, () => this.useTonic());
    // prompt + talk
    this.promptEl = el('div', 'ph-prompt hide', '<kbd>E</kbd><span></span>', r); this.promptText = this.promptEl.querySelector('span')!;
    this.tap(this.promptEl, () => { this.hints.done('interact'); this.onUse?.(); });
    this.catcher = el('div', 'ph-catch hide', '', r); this.catch(this.catcher);
    this.talk = el('div', 'ph-talk hide', '<h5></h5><p></p><div class="more"></div>', r); this.talkWho = this.talk.querySelector('h5')!; this.talkText = this.talk.querySelector('p')!; this.more = this.talk.querySelector('.more')!;
    this.tap(this.talk, () => this.advance());
    this.replay = el('button', 'ph-replay', '', this.talk);
    this.replay.type = 'button';
    this.replay.onpointerdown = e => e.stopPropagation();
    this.replay.onclick = () => {
      if (this.replay.hidden || !this.talking) return;
      if (this.lines[this.lineI].reply) this.lineI--;
      this.replay.blur();
      this.show();
    };
    this.caption = el('div', 'ph-caption', '', r);
    this.hints = new Hints(r, (id) => hintText(id, d.input.promptTouch, d.input.toggles, this.fireKind()));
    addEventListener('keydown', (e) => {
      const reply = this.lines[this.lineI]?.reply;
      if (reply && /^[1-3]$/.test(e.key)) {
        if (!e.repeat) this.chooseReply(Number(e.key)-1);
        e.preventDefault(); return;
      }
      if (e.repeat && this.talking) return;
      if (this.talking && !this.replay.hidden && !d.input.uiMode && e.code === 'KeyP' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        this.replay.click(); e.preventDefault(); return;
      }
      if (this.talking && e.target instanceof HTMLButtonElement && this.talk.contains(e.target)) return;
      if (this.lines.length && (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter')) { this.advance(); e.preventDefault(); }
      else if (e.code === 'KeyE' || e.code === 'KeyF') { if (this.prompt && !d.input.uiMode) { this.hints.done('interact'); this.onUse?.(); } }
    });
    addEventListener('mousedown', e => { if (this.modal && this.lines.length && e.target instanceof Element && !e.target.closest('.ph-talk,.lf-chat,.ph-panel')) this.advance(); });
    this.listen();
    this.resize(); addEventListener('resize', () => this.resize());
  }

  // ------------------------------------------------------------------ controls
  private hold(e: HTMLElement, b: Button, look: boolean): void {
    let id = -1, lx = 0, ly = 0, lt = 0;
    e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); if (id >= 0) return; id = ev.pointerId; try { e.setPointerCapture(id); } catch { /* */ } lx = ev.clientX; ly = ev.clientY; lt = ev.timeStamp; e.classList.add('down'); this.d.input.setButton(b, true); });
    e.addEventListener('pointermove', (ev) => { if (ev.pointerId !== id || !look) return; this.d.input.addLook(ev.clientX - lx, ev.clientY - ly, ev.timeStamp - lt); lx = ev.clientX; ly = ev.clientY; lt = ev.timeStamp; });
    const up = (ev: PointerEvent) => { if (ev.pointerId !== id) return; id = -1; e.classList.remove('down'); this.d.input.setButton(b, false); };
    e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
  }
  private tap(e: HTMLElement, fn: () => void): void {
    e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); e.classList.add('down'); fn(); });
    const up = () => e.classList.remove('down'); e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up); e.addEventListener('pointerleave', up);
  }
  /** Lane R: the screen while someone talks: a tap goes on to the next line, a drag turns the view. */
  private catch(e: HTMLElement): void {
    let id = -1, x0 = 0, y0 = 0, lx = 0, ly = 0, lt = 0, moved = false;
    e.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (id >= 0) return; id = ev.pointerId; try { e.setPointerCapture(id); } catch { /* */ } x0 = lx = ev.clientX; y0 = ly = ev.clientY; lt = ev.timeStamp; moved = false; });
    e.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== id) return;
      if (!moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 12) moved = true;
      if (moved && ev.pointerType !== 'mouse') this.d.input.addLook(ev.clientX - lx, ev.clientY - ly, ev.timeStamp - lt);
      lx = ev.clientX; ly = ev.clientY; lt = ev.timeStamp;
    });
    const up = (ev: PointerEvent): void => { if (ev.pointerId !== id) return; id = -1; if (!moved && ev.type === 'pointerup' && ev.pointerType !== 'mouse') this.advance(); };
    e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
  }
  useTonic(): void {
    const p = this.d.game.player;
    for (const id of ['tonic_stonebrew', 'tonic_resin', 'tonic']) if (p.hasItem(id) && p.useConsumable(id)) return;
    for (const s of p.inventory) if (ITEMS[s.item]?.kind === 'consumable' && p.useConsumable(s.item)) return;
  }

  resize(): void {
    this.w = innerWidth; this.h = innerHeight;
    const forced = this.d.layout;
    this.layout = forced ?? (this.d.input.isTouch || this.w < 700 ? (this.w > this.h ? 'landscape' : 'portrait') : 'desktop');
    this.root.dataset.layout = this.layout;
    // the move stick owns the lower-left of the screen
    this.d.input.setMoveZone(this.layout === 'portrait' ? { x: 0, y: this.h * 0.42, w: this.w * 0.5, h: this.h * 0.58 } : { x: 0, y: this.h * 0.25, w: this.w * 0.42, h: this.h * 0.75 });
    const dpr = Math.min(2, devicePixelRatio || 1); const s = this.mini.clientWidth || 104;
    this.miniCss = s;
    this.mini.width = this.mini.height = Math.round(s * dpr);
    if (this.talking) this.sizeConversation();
  }

  // ------------------------------------------------------------------ events
  private listen(): void {
    const g = this.d.game;
    bus.on('enemyHit', ({ info }) => {
      if (info.by) return; // a lodge hunter's hit (src/game/life): no marker or number for the player
      if (info.damage <= 0) { this.number(info.pos, 'Evade', ''); return; }
      this.number(info.pos, String(Math.round(info.damage)), info.crit ? 'crit' : '');
      const h = this.hit; h.className = 'ph-hit' + (info.killed ? ' kill' : info.part === 'weak' ? ' crit weak' : ' body');   // the crosshair hit marker: body, weak point, kill (hud.css .ph-hit) void h.offsetWidth; h.classList.add('go');
    });
    bus.on('xp', ({ amount, pos }) => { if (pos && amount > 0) this.number({ x: pos.x, y: pos.y + 1.4, z: pos.z }, `+${Math.round(amount)} XP`, 'xp', 1.5); });
    bus.on('playerHurt', ({ from }) => { this.combatT = 8; this.hurtT = 10; if (from) { this.dmgFrom = { x: from.x, y: from.y, z: from.z }; this.dmgT = 1.1; } });
    bus.on('discover', () => { if (this.playT > 3) this.hints.want('map'); });   // lane R: walking first
    // Safe ground (lane D's bus event 'safe', payload a boolean; also read { safe } / { on }). Until the
    // bus carries it this listener simply never fires.
    (bus as unknown as { on(k: string, f: (p: unknown) => void): void }).on('safe', (p) => {
      const on = typeof p === 'boolean' ? p : !!(p && typeof p === 'object' && ((p as { safe?: boolean }).safe ?? (p as { on?: boolean }).on));
      this.showCaption(on ? 'Safe ground' : 'Leaving safe ground', on ? 'safe' : 'wild');
    });
    bus.on('loot', ({ item, count, rarity }) => { const it = ITEMS[item]; if (it && it.kind !== 'currency') this.line(`${count > 1 ? count + ' × ' : ''}${it.name}`, rarity === 'common' ? '' : rarity); });
    bus.on('coins', ({ amount }) => { if (amount > 0) this.line(`+${amount} silver`, ''); });
    bus.on('toast', ({ text, kind }) => { if (kind === 'area' && text.length <= 30) this.announce(text, ''); else this.line(text, kind === 'good' ? 'good' : kind === 'warn' ? 'warn' : ''); });
    bus.on('levelUp', ({ level }) => this.announce(`Level ${level}`, 'Level up'));
    bus.on('questStarted', ({ quest }) => { const q = QUESTS[quest]; if (q) this.announce(q.name, q.kind === 'main' ? 'Main quest' : q.kind === 'hunt' ? 'Hunt accepted' : 'Quest accepted'); });
    bus.on('questDone', ({ quest }) => { const q = QUESTS[quest]; if (q) this.bannerQ.unshift([q.name, 'Quest complete', rewardCard(handInReward(q))]); });   // ahead of the level-up its xp set off
    bus.on('zoneEntered', ({ zone }) => { const z = ZONES[zone]; this.announce(z.name, `Levels ${z.levels[0]} – ${z.levels[1]}`); });
    bus.on('discover', ({ name }) => { if (this.playT > 3) this.line(`Discovered: ${name}`, 'good'); });   // lane R: the first frame has the place title
    bus.on('bossStart', () => { this.bannerQ.length = 0; });   // the boss bar is its own announcement
    bus.on('bossPhase', ({ boss, say }) => { if (say) this.say([{ who: BOSSES[boss]?.name ?? '', text: say }], false); });
    bus.on('weaponUnlocked', ({ weapon }) => { this.line(`New weapon: ${WEAPONS[weapon].name}`, WEAPONS[weapon].rarity); if (weapon === 'bow' && g.playTime > 1) this.hints.want('bow'); });
    bus.on('happeningStart', ({ id }) => { const q = g.happenings.active; this.announce(q?.name ?? id, 'Something is happening nearby'); });
    bus.on('dialogue', ({ lines, npc }) => this.say(lines, !!npc && !this.d.sim.enemies.some((e) => e.aggro)));
    bus.on('playerDied', () => { this.aimToggle = false; this.d.input.setButton('aim', false); });
  }

  /** Floating combat text at a world position. */
  number(p: Vec3, text: string, cls: string, life = 0.85): void {
    const n = this.nums[this.numI = (this.numI + 1) % this.nums.length];
    n.el.textContent = text; n.el.className = 'ph-num ' + cls; n.x = p.x; n.y = p.y; n.z = p.z; n.t = 0; n.life = life; n.dx = (Math.random() - 0.5) * 46; n.live = true;
  }
  /** A toast. One shows at a time; the rest queue. Repeats fold into one line (× n, silver summed). */
  line(text: string, cls: string): void {
    const silver = /^\+(\d+) silver$/.exec(text);
    const last = this.toasts[this.toasts.length - 1];
    if (last && silver) { const m = /^\+(\d+) silver$/.exec(last.text); if (m) { last.text = `+${Number(m[1]) + Number(silver[1])} silver`; return; } }
    if (last && last.text === text && last.cls === cls) { last.n++; return; }
    if (this.toasts.length >= 8) this.toasts.shift();   // a flood keeps only the latest
    this.toasts.push({ text, cls, n: 1 });
  }
  /** A short caption under the place name (safe ground, leaving it). */
  showCaption(text: string, cls: string): void { this.caption.textContent = text; this.caption.className = 'ph-caption on ' + cls; this.captionT = 2.6; }
  private fireKind(): FireKind { const w = this.d.arsenal.current ?? this.d.game.player.loadout.find(Boolean); return w ? WEAPONS[w].mode : 'draw'; }
  announce(title: string, sub: string): void { this.bannerQ.push([title, sub]); }

  /** Show dialogue. Blocking conversations hide the HUD and wait for taps; others run as subtitles. */
  say(lines: DialogueLine[], modal: boolean): void {
    if (!lines.length) return;
    if (this.lines.length && this.modal && !modal) { this.lines = this.lines.concat(lines); this.sizeConversation(); return; }
    this.lines = lines.slice(); this.lineI = 0; this.modal = modal; this.show();
    if (modal) this.sizeConversation();
  }
  private sizeConversation(): void {
    const content = Array.from(this.talkText.childNodes);
    this.talkText.style.minHeight = '';
    let height = this.talkText.offsetHeight;
    for (const line of this.lines) {
      if (line.reply) {
        this.talkText.replaceChildren(); this.replyButtons(line.reply);
        height = Math.max(height,this.talkText.offsetHeight);
        for (const [,answer] of repliesFor(line.reply.scene,line.reply.npc)) {
          this.talkText.textContent=answer;
          height=Math.max(height,this.talkText.offsetHeight);
        }
      }
      this.talkText.textContent = line.text;
      height = Math.max(height,Math.ceil(this.talkText.getBoundingClientRect().height));
    }
    this.talkText.style.minHeight = height + 'px';
    this.talkText.replaceChildren(...content);
  }

  private show(): void {
    const l = this.lines[this.lineI]; this.lineT = 0; this.typed = 0;
    const voiced = speech.play(l, this.lines[this.lineI + 1]);
    if (this.modal) {
      // lane R: the hunter stands still, but the view still turns (input.still, not uiMode): the player may look away
      this.talking = true; this.d.input.still = true; this.d.input.choosingReply = !!l.reply; this.root.classList.add('cine');
      this.more.textContent = this.d.input.promptTouch ? 'Tap' : 'E';
      this.replay.hidden = !speech.enabled || !recording(l.reply ? this.lines[this.lineI - 1] : l);
      this.replay.textContent = this.d.input.promptTouch ? 'Replay' : 'Replay  ·  P';
      this.talk.classList.remove('hide'); this.catcher.classList.remove('hide'); this.sub.classList.add('hide');
      this.talkWho.textContent = l.who; this.talkText.textContent = '';
      if (l.reply) this.replyButtons(l.reply);
      else if (voiced) { this.typed = l.text.length; this.talkText.textContent = l.text; }
    } else {
      this.sub.classList.remove('hide'); this.sub.innerHTML = ''; const b = el('b', '', '', this.sub); b.textContent = l.who; this.sub.append(' ' + l.text);
    }
  }
  private replyButtons(reply: NonNullable<DialogueLine['reply']>): void {
    const choices = repliesFor(reply.scene,reply.npc);
    choices.forEach(([text], index) => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'pp-btn sm';
      button.textContent = (index + 1) + '. ' + text;
      button.onpointerdown = e => e.stopPropagation();
      button.onclick = e => { e.stopPropagation(); this.chooseReply(index); };
      this.talkText.append(button, ' ');
    });
  }
  private chooseReply(index: number): void {
    const reply = this.lines[this.lineI]?.reply;
    if (!reply) return;
    const pair = repliesFor(reply.scene,reply.npc)[index];
    if (!pair) return;
    this.d.game.quests.replies.set(reply.scene,index);
    this.d.game.touch();
    const question = { who: 'You', text: pair[0] };
    this.lines.splice(this.lineI+1,0,...(recording(question) ? [question] : []),{ who: NPCS[reply.npc].name, text: pair[1] });
    this.advance();
  }
  private advance(): void {
    if (!this.lines.length) return;
    const l = this.lines[this.lineI];
    if (this.modal && this.typed < l.text.length) { this.typed = l.text.length; this.talkText.textContent = l.text; return; }
    if (++this.lineI >= this.lines.length) {
      speech.stop();
      this.lines = []; this.talk.classList.add('hide'); this.catcher.classList.add('hide'); this.sub.classList.add('hide'); this.root.classList.remove('cine');
      if (this.talking) { this.talking = false; this.d.input.still = false; this.d.input.choosingReply = false; }
    } else this.show();
  }

  // ------------------------------------------------------------------ per frame
  private set(key: string, v: number | string): boolean { if (this.cache[key] === v) return false; this.cache[key] = v; return true; }
  private project(x: number, y: number, z: number): boolean {
    _v.set(x, y, z).project(this.d.camera);
    const behind = _v.z > 1;
    _v.x = (_v.x * 0.5 + 0.5) * this.w; _v.y = (-_v.y * 0.5 + 0.5) * this.h;
    return !behind;
  }

  update(dt: number, pos: Vec3, yaw: number): void {
    const { game, arsenal, input, sim, camera } = this.d; const p = game.player;
    // ---- vitals
    const hpK = Math.max(0, p.hp / p.maxHp);
    if (this.set('hp', Math.round(hpK * 400))) { this.hpFill.style.transform = this.hpLag.style.transform = `scaleX(${hpK.toFixed(3)})`; }
    if (this.set('hpn', Math.ceil(p.hp) + '/' + p.maxHp + '/' + p.coins)) this.hpNum.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    const xpK = p.xpNext > 0 ? p.xp / p.xpNext : 1;
    if (this.set('xp', Math.round(xpK * 300))) this.xpFill.style.transform = `scaleX(${Math.min(1, xpK).toFixed(3)})`;
    if (this.set('lvl', p.level)) this.lvl.textContent = String(p.level);
    // health shows in a fight or when hurt and fades at rest; experience shows when it moves
    this.playT += dt; this.combatT = Math.max(0, this.combatT - dt); this.hurtT = Math.max(0, this.hurtT - dt); this.xpT = Math.max(0, this.xpT - dt);
    if (arsenal.sinceShot < 0.3) this.combatT = Math.max(this.combatT, 6);
    if ((this.frame & 7) === 0) for (const e of sim.enemies) if (e.aggro && e.state !== 'dying' && e.state !== 'dead' && Math.abs(e.pos.x - pos.x) + Math.abs(e.pos.z - pos.z) < 60) { this.combatT = Math.max(this.combatT, 5); break; }
    const xpKey = p.level * 1e7 + p.xp; if (xpKey !== this.xpSeen) { if (this.xpSeen >= 0 && this.playT > 3) this.xpT = 4.5; this.xpSeen = xpKey; }
    const hpOn = this.combatT > 0 || p.hp < p.maxHp - 0.5 || p.dead, xpOn = this.xpT > 0;
    if (this.set('vit', (hpOn ? 1 : 0) + (xpOn ? 2 : 0))) { this.vit.classList.toggle('hp-off', !hpOn); this.vit.classList.toggle('xp-off', !xpOn); }

    // ---- crosshair
    const armed = !!arsenal.current && !p.dead && !this.talking;
    if (this.set('armed', armed ? 1 : 0)) this.cross.classList.toggle('hide', !armed);
    if (armed) {
      const def = WEAPONS[arsenal.current!];
      const px = Math.max(4, (Math.tan((arsenal.spread * Math.PI) / 180) / Math.tan((camera.fov * Math.PI) / 360)) * (this.h / 2) + 3);
      const g = Math.round(px);
      if (this.set('gap', g)) { const [l, r, t, b] = this.crossParts; l.style.left = `${-g - 8}px`; r.style.left = `${g}px`; t.style.top = `${-g - 8}px`; b.style.top = `${g}px`; }
      if (this.set('tgt', arsenal.onTarget ? 1 : 0)) this.cross.classList.toggle('target', arsenal.onTarget);
      const bowish = def.mode === 'draw' || def.mode === 'charge';
      const drawK = bowish ? arsenal.draw : 0;
      if (this.set('arc', Math.round(drawK * 40))) { this.arc.style.opacity = drawK > 0.02 ? '0.95' : '0'; this.arc.style.transform = `rotate(${-45 + drawK * 0}deg) scale(${(1.5 - drawK * 0.75).toFixed(2)})`; this.arc.style.borderColor = drawK >= 0.99 ? 'var(--gold)' : 'transparent'; this.arc.style.borderTopColor = 'var(--gold)'; }
      const rl = arsenal.reloading ? 1 : 0;
      if (this.set('rl', rl)) this.reload.style.opacity = String(rl);
      if (rl) this.reloadFill.style.transform = `scaleX(${Math.min(1, arsenal.reloadT).toFixed(2)})`;
      const mag = arsenal.ammo[arsenal.current!] ?? def.mag;
      const key = arsenal.current + ':' + mag;
      if (key !== this.ammoKey) { this.ammoKey = key; this.ammo.innerHTML = def.mag > 1 ? `<small>${def.name}</small><b>${mag}</b><span> / ${def.mag}</span>` : `<small>${def.name}</small>`; this.ammo.classList.toggle('low', def.mag > 1 && mag <= Math.ceil(def.mag * 0.25)); }
    } else if (this.ammoKey !== '') { this.ammoKey = ''; this.ammo.innerHTML = ''; this.reload.style.opacity = '0'; this.cache.rl = 0; }

    // ---- weapon bar
    const sk = p.loadout.join(',') + '|' + arsenal.current;
    if (sk !== this.slotKey) {
      this.slotKey = sk;
      p.loadout.forEach((w, i) => { const s = this.slots[i]; s.innerHTML = (w ? icon(w) : '') + `<kbd>${i + 1}</kbd>`; s.classList.toggle('on', !!w && w === arsenal.current); s.classList.toggle('hide', !w); });
      this.btn.swap.classList.toggle('hide', p.loadout.filter(Boolean).length < 2);
    }
    // touch buttons depend on what is in hand
    if (this.set('arm2', Number(armed) + 2*Number(this.mounted))) {
      for (const k of ['fire', 'fire2', 'aim']) this.btn[k].classList.toggle('hide', !armed && !this.mounted);
      this.btn.reload.classList.toggle('hide', !armed);
      this.btn.draw.innerHTML = icon(armed ? 'holster' : 'draw');
      this.btn.draw.classList.toggle('on', !armed);
      if (!armed && !this.mounted && this.aimToggle) { this.aimToggle = false; input.setButton('aim', false); }
    }
    if (this.set('aimT', this.aimToggle ? 1 : 0)) this.btn.aim.classList.toggle('on', this.aimToggle);

    // ---- move stick
    const st = input.stick;
    if (this.layout !== 'desktop') {
      const rest = this.layout === 'portrait' ? [92, this.h - 158] : [128, this.h - 112];
      const sx = st.active ? st.originX : rest[0], sy = st.active ? st.originY : rest[1];
      if (this.set('stk', Math.round(sx) + ',' + Math.round(sy) + ',' + (st.active ? 1 : 0) + (input.sprintLatched ? 's' : ''))) {
        this.stick.style.left = sx + 'px'; this.stick.style.top = sy + 'px'; this.stick.classList.toggle('live', st.active); this.stick.classList.toggle('sprint', input.sprintLatched);
      }
      this.knob.style.transform = st.active ? `translate(${(st.x * 44).toFixed(1)}px,${(st.y * 44).toFixed(1)}px)` : '';
    }

    // ---- world-space: numbers
    for (const n of this.nums) {
      if (!n.live) continue;
      n.t += dt; const k = n.t / n.life;
      if (k >= 1 || !this.project(n.x, n.y, n.z)) { n.live = false; n.el.classList.add('hide'); continue; }
      const pop = k < 0.12 ? 0.6 + (k / 0.12) * 0.6 : 1.2 - Math.min(1, (k - 0.12) * 4) * 0.2;
      n.el.style.transform = `translate3d(${(_v.x + n.dx * Math.min(1, k * 2)).toFixed(1)}px,${(_v.y - 18 - k * 44).toFixed(1)}px,0) translate(-50%,-50%) scale(${pop.toFixed(2)})`;
      n.el.style.opacity = k > 0.7 ? ((1 - k) / 0.3).toFixed(2) : '1';
    }

    // ---- world-space: plates (enemies then markers)
    let pi = 0; const boss = sim.encounter(); this.frame++;
    // a crowd shows only its nearest names
    this.plateCut = this.plateN > 7 ? Math.max(8, this.plateCut * 0.94) : Math.min(60, this.plateCut * 1.03); this.plateN = 0;
    if (this.frame % 600 === 0) this.seen.clear();
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    if (this.frame % 6 === 1) this.readKeepOut();   // often enough to follow the horn panel opening and fading
    const em = this.layout === 'desktop' ? 4.1 : 3.4;   // px per letter of a plate's name, about
    // The hanging target and its timing cue need a clear patch through a
    // crowded sightline. Allow incoming threats to keep a health bar above it.
    let aimX=Infinity, aimTop=0, aimBottom=0;
    if (!this.talking) for (const m of this.markers) {
      if (!m.aimable) continue;
      const a=m.pos;
      if (Math.hypot(a.x-cx,a.y-cy,a.z-cz) > (m.range ?? 26) ||
          !this.project(a.x,a.y+0.9,a.z) || !this.d.los(cx,cy,cz,a.x,a.y,a.z)) continue;
      aimX=_v.x; aimTop=_v.y-35;
      aimBottom=this.project(a.x,a.y-0.55,a.z)?_v.y+6:aimTop+95;
      break;
    }
    let ep = 0;
    for (const e of sim.enemies) {
      if (e.state === 'dying' || e.state === 'dead') continue;
      if (e === boss && e.boss) continue;
      const dx = e.pos.x - cx, dy = e.pos.y - cy, dz = e.pos.z - cz; const dist = Math.hypot(dx, dy, dz);
      const hurt = e.hp < e.maxHp;
      if (dist > 60 || !(e.aggro || hurt || dist < 18 || e.elite)) continue;
      if (dist > this.plateCut && !e.elite) continue;
      if (!e.aggro && !hurt && Math.abs(dy) > 4.5) continue;
      this.d.creatures.headPos(e, _v);
      // visibility is re-tested a few enemies per frame; value = last frame seen (negative = hidden)
      let sv = this.seen.get(e.id);
      if (sv === undefined || (this.frame + e.id) % 9 === 0) { sv = this.d.los(cx, cy, cz, _v.x, _v.y - 0.3, _v.z) ? 1 : -1; this.seen.set(e.id, sv); }
      if (sv < 0) continue;
      if (!this.project(_v.x, _v.y, _v.z)) continue;
      if (_v.x < -60 || _v.x > this.w + 60 || _v.y < -20 || _v.y > this.h + 20) continue;
      const name = e.elite ? e.elite.name : e.rare && e.def.rareName ? e.def.rareName : e.def.name;
      const sc = Math.max(0.72, Math.min(1.1, 14 / dist)), hw = Math.min(60, 8 + (name.length + 3) * em) * sc;
      // two foes on one spot: the later plate steps up a line, so the names never print over each other
      const lh = (this.layout === 'desktop' ? 26 : 22) * sc;
      if (Math.abs(aimX-_v.x)<hw+78 && _v.y>aimTop && _v.y-lh<aimBottom) {
        if (!e.aggro && !e.elite && !hurt) continue;
        _v.y=aimTop;
      }
      let clash = false;
      for (let n = 0; n < 3; n++) {
        clash=false;
        for (let k = 0; k < ep; k += 3) if (Math.abs(this.epXY[k] - _v.x) < this.epXY[k + 2] + hw && Math.abs(this.epXY[k + 1] - _v.y) < lh-0.5) { clash = true; break; }
        if (!clash) break;
        _v.y -= lh;
      }
      if (clash && !e.elite) continue;
      if (this.covered(_v.x, _v.y, hw, (e.elite ? 48 : 36) * sc)) continue;
      if (ep < this.epXY.length) { this.epXY[ep++] = _v.x; this.epXY[ep++] = _v.y; this.epXY[ep++] = hw; }
      const pl = this.plate(pi++); this.plateN++;
      const con = conOf(e.level,p.level);
      const key = `e${e.id}:${e.level}:${con}`;
      if (pl.key !== key) {
        pl.key = key; pl.hp = -1;
        pl.nm.innerHTML = `<small>${e.level}</small>`; pl.nm.append(name);
        pl.ttl.textContent = e.elite ? 'Legend of the forest' : ''; pl.mark.textContent = '';
        const cls = 'ph-plate' + (e.elite ? ' elite' : e.rare ? ' rare' : '') + ' con-' + con; if (pl.cls !== cls) pl.el.className = pl.cls = cls;
      }
      const hk = Math.round((e.hp / e.maxHp) * 64);
      if (hk !== pl.hp) { pl.hp = hk; pl.fill.style.transform = `scaleX(${(hk / 64).toFixed(3)})`; pl.hb.style.display = e.aggro || hurt ? '' : 'none'; }
      pl.el.style.transform = `translate3d(${_v.x.toFixed(1)}px,${_v.y.toFixed(1)}px,0) scale(${sc.toFixed(2)})`;
      pl.el.style.opacity = dist > 45 ? ((60 - dist) / 15).toFixed(2) : '1';
    }
    let mk = 0;
    if (!this.talking) for (const m of this.markers) {
      const dx = m.pos.x - cx, dz = m.pos.z - cz, dy = m.pos.y - cy; const dist = Math.hypot(dx, dy, dz);
      if (dist > (m.range ?? (m.mark ? 70 : 26))) continue;
      if (!this.project(m.pos.x, m.pos.y + (m.kind === 'npc' ? 2.08 : 0.9), m.pos.z)) continue;
      if (_v.x < -60 || _v.x > this.w + 60 || _v.y < -20 || _v.y > this.h + 20) continue;
      // names only for those in plain sight, and never two on top of each other
      let named = dist < 26 && (dist < 6 || this.d.los(cx, cy, cz, m.pos.x, m.pos.y + (m.aimable ? 0 : 1.6), m.pos.z));
      const sc = Math.max(0.75, Math.min(1.1, 12 / dist));
      const hw = named ? Math.min(75, 8 + Math.max(m.name.length * em, (m.title?.length ?? 0) * 3.3)) : 12;
      if (this.covered(_v.x, _v.y, hw * sc, ((m.mark ? 22 : 0) + (named ? 30 : 0)) * sc)) continue;
      const pl = this.plate(pi++);
      if (named) { for (let k = 0; k < mk; k += 2) if (Math.abs(this.mkXY[k] - _v.x) < 96 && Math.abs(this.mkXY[k + 1] - _v.y) < 30) { named = false; break; } }
      if (named && mk < 32) { this.mkXY[mk++] = _v.x; this.mkXY[mk++] = _v.y; }
      const key = 'm' + m.id + (m.mark ?? '') + (named ? 'n' : 'f');
      if (pl.key !== key) { pl.key = key; pl.hp = -1; pl.nm.textContent = named ? m.name : ''; pl.ttl.textContent = named ? m.title ?? '' : ''; pl.mark.textContent = m.mark ?? ''; pl.hb.style.display = 'none'; const cls = 'ph-plate ' + m.kind; if (pl.cls !== cls) pl.el.className = pl.cls = cls; }
      pl.el.style.transform = `translate3d(${_v.x.toFixed(1)}px,${_v.y.toFixed(1)}px,0) scale(${sc.toFixed(2)})`; pl.el.style.opacity = '1';
    }
    for (let i = pi; i < this.plateEls.length; i++) { const pl = this.plateEls[i]; if (pl.key) { pl.key = ''; pl.el.style.transform = 'translate3d(-999px,-999px,0)'; } }

    // ---- boss bar
    if ((boss?.id ?? -1) !== this.bossId) {
      this.bossId = boss?.id ?? -1; this.boss.classList.toggle('hide', !boss); if (boss) this.banner.classList.remove('go'); this.d.root.toggleAttribute('data-boss', !!boss);
      this.bossName.textContent = boss ? boss.boss?.name ?? boss.elite?.name ?? boss.def.name : '';
      this.bossSub.textContent = boss ? boss.boss?.title ?? 'Legend of the forest' : '';
    }
    if (boss) {
      const knot=sim.knots.get(boss), rule=boss.boss && counters[boss.boss.id];
      const prop=sim.counters.get(boss);
      const hint=knot ? (knot.side===-1?'Free the stag · Shoot the bright knot':'One bond left · The other antler') :
        rule && prop && sim.time>=prop.next ? rule.hint : boss.boss?.title ?? 'Legend of the forest';
      if(this.bossSub.textContent!==hint) this.bossSub.textContent=hint;
      const con = conOf(boss.level,p.level);
      if (this.set('bossCon',con)) this.boss.className = 'ph-boss con-' + con;
    }
    if (boss && this.set('bhp', Math.round((boss.hp / boss.maxHp) * 500))) this.bossFill.style.transform = this.bossLag.style.transform = `scaleX(${Math.max(0, boss.hp / boss.maxHp).toFixed(3)})`;

    // ---- damage direction
    if (this.dmgT > 0 && this.dmgFrom) {
      this.dmgT -= dt;
      const a = Math.atan2(this.dmgFrom.x - pos.x, this.dmgFrom.z - pos.z); // world bearing (0 = +z)
      const rel = Math.PI - a + yaw; // screen rotation, 0 = ahead
      this.dmgDir.style.transform = `rotate(${(-rel).toFixed(3)}rad)`; this.dmgDir.style.opacity = this.dmgT > 0.4 ? '1' : '0';
    }

    // ---- banner queue
    this.bannerT -= dt;
    if (this.bannerT <= 0 && this.bannerQ.length && !this.talking && this.boss.classList.contains('hide')) {   // a zone's name waits its turn under a boss bar
      const [t, s, rw] = this.bannerQ.shift()!; const b = this.banner;
      (b.children[0] as HTMLElement).textContent = t; (b.children[1] as HTMLElement).textContent = s; (b.children[2] as HTMLElement).innerHTML = rw ?? '';
      // a reward card stays long enough to read its lines
      b.style.animationDuration = rw ? '5.4s' : ''; b.classList.toggle('reward', !!rw);
      b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); this.bannerT = rw ? 4.8 : 3.0;
    }

    // ---- dialogue
    if (this.lines.length) {
      const l = this.lines[this.lineI]; this.lineT += dt;
      if (this.modal && !speech.enabled && !this.replay.hidden) this.replay.hidden = true;
      if (speech.finished) this.advance();
      else if (this.modal) { if (this.typed < l.text.length) { this.typed = Math.min(l.text.length, this.typed + dt * 70); this.talkText.textContent = l.text.slice(0, Math.floor(this.typed)); } }
      else if (!speech.busy && this.lineT > 2.2 + l.text.length * 0.055) this.advance();
    }

    // ---- prompt
    const pk = this.talking || p.dead ? '' : this.prompt ?? '';
    if (pk !== this.promptKey) { this.promptKey = pk; this.promptEl.classList.toggle('hide', !pk); this.promptText.textContent = pk; }
    // the prompt's glyph fits the device: a key cap on desktop, the hand on touch
    if (this.set('pglyph', Number(input.promptTouch))) { this.more.textContent = input.promptTouch ? 'Tap' : 'E'; this.hints.refresh(); const kb = this.promptEl.querySelector('kbd')!; kb.innerHTML = input.promptTouch ? icon('use') : 'E'; kb.classList.toggle('touch', input.promptTouch); }

    // ---- toasts: one slot, a queue behind it
    // The spoken line owns the bottom band. Preserve the discovery
    // message and its full reading time until speech has stopped.
    const reading = this.lines.length > 0;
    this.feed.classList.toggle('hide', reading);
    if (!reading) this.toastT -= dt;
    if (this.toastT <= 0 && this.toastCur) { this.toastCur = null; this.feed.firstElementChild?.classList.add('out'); const old = this.feed.firstElementChild; setTimeout(() => old?.remove(), 260); this.toastT = 0.12; }
    if (!reading && this.toastT <= 0 && !this.toastCur && this.toasts.length) {
      const t = this.toastCur = this.toasts.shift()!;
      const e = el('div', t.cls, '', this.feed); e.textContent = t.n > 1 ? `${t.text}  ×${t.n}` : t.text;
      while (this.feed.childElementCount > 2) this.feed.firstElementChild!.remove();
      this.toastT = this.toasts.length > 2 ? 1.3 : this.toasts.length ? 2 : 3;
    }
    // ---- caption
    if (this.captionT > 0) { this.captionT -= dt; if (this.captionT <= 0) this.caption.classList.remove('on'); }

    // ---- first-use hints
    this.moved += Math.hypot(pos.x - this.lastX, pos.z - this.lastZ) < 2 ? Math.hypot(pos.x - this.lastX, pos.z - this.lastZ) : 0; this.lastX = pos.x; this.lastZ = pos.z;
    const H = this.hints;
    if (this.playT > 1.5 && this.moved < 3) H.want('move');
    if (this.moved > 6) H.done('move');
    this.armedT = armed ? this.armedT + dt : 0;
    if (armed) { H.done('draw'); if (this.armedT > 0.6) H.want('fire'); }
    else if (p.loadout.some(Boolean) && (this.playT > 25 || this.combatT > 0) && H.has('move')) H.want('draw');
    if (arsenal.sinceShot < 0.2) { H.done('fire'); if (armed) H.want('aim'); }
    if (input.down('aim')) H.done('aim');
    if (armed) { const def = WEAPONS[arsenal.current!]; const mag = arsenal.ammo[arsenal.current!] ?? def.mag; if (def.mag > 1 && mag <= Math.ceil(def.mag * 0.34)) H.want('reload'); }
    if (arsenal.reloading) H.done('reload');
    if (this.playT > 150) H.want('map');
    // lane R: one hint at a time, and never with a prompt, a line of talk or in a fight
    // (nor over a reward card, which would cover it on a phone)
    H.update(dt, !!pk || this.talking || p.dead || !!this.d.input.uiMode || this.lineI < this.lines.length, this.hurtT > 0 || (this.bannerT > 0 && this.banner.classList.contains('reward')),
      (!H.has('dodge') || H.showing === 'dodge') && aimedTell(sim,pos,this.d.los));

    // ---- slow updates: quest tracker, zone, tonic, waypoint target
    this.slow -= dt;
    if (this.slow <= 0) {
      this.slow = 0.2;
      const showQuest = (id: string) => QUESTS[id]?.kind !== 'happening' || game.happenings.visibleQuest === id;
      const tracked = game.quests.tracked;
      const qid = tracked && showQuest(tracked) ? tracked : game.quests.active().find(showQuest);
      let html = ''; this.hasMarker = false;
      const e = game.expeditions, r = e.run;
      if (r) {
        html = `<h4><small>${e.trail!.name} · ${r.step + 1}/${e.trail!.stops.length}${r.clean ? ' ★' : ''}</small>${e.posting!.title}</h4><p>${routeLine(game)}</p>`;
        const mp = e.nearSite ?? this.d.resolve(e.marker!);
        if (mp) { Object.assign(this.markerPos, mp); this.hasMarker = true; }
      } else if (qid && QUESTS[qid]) {
        const q = QUESTS[qid]; const objs = game.quests.objectiveText(qid);
        html = `<h4><small>${q.kind === 'main' ? 'Main quest' : q.kind === 'hunt' ? 'Hunt' : 'Quest'}</small>${q.name}</h4>` + objs.map((o) => `<p class="${o.done ? 'done' : ''}">${o.text}${o.need > 1 ? ` <b>${Math.min(o.have, o.need)}/${o.need}</b>` : ''}</p>`).join('');
        const mid = game.quests.currentMarker(qid); const mp = mid ? this.d.resolve(mid) : undefined;
        if (mp) { this.markerPos.x = mp.x; this.markerPos.y = mp.y; this.markerPos.z = mp.z; this.hasMarker = true; }
      }
      const nx = r ? '' : nextLine(game.quests, qid ?? null, p.level);
      if (nx) html += `<p class="next">${nx}</p>`;
      navUpdate(pos, this.hasMarker ? this.markerPos : null, performance.now());
      fogStep(pos, realmOf(pos));
      const hp2 = game.happenings.visibleQuest ? game.happenings.active : null;
      if (hp2) html += `<div class="ph-happen"><h4><small>Happening · ${Math.ceil(hp2.timeLeft)}s</small>${hp2.name}</h4>${hp2.waves > 0 ? `<p>Wave ${Math.min(hp2.wave + 1, hp2.waves)} of ${hp2.waves} · ${hp2.alive} left</p>` : ''}</div>`;
      const df = game.happenings.defense;
      if (df.running && !hp2 && QUESTS[df.quest]?.kind !== 'happening') html += `<div class="ph-happen"><p>Wave ${Math.min(df.wave + 1, df.waves)} of ${df.waves} · ${df.alive} left</p></div>`;
      if (html !== this.questHtml) { this.questHtml = html; this.quest.innerHTML = html; }
      let tonics = 0, cd = 0; for (const s of p.inventory) if (ITEMS[s.item]?.kind === 'consumable') { tonics += s.count; cd = Math.max(cd, p.cooldown(s.item)); }
      if (this.set('ton', tonics)) { this.tonicCt.textContent = String(tonics); this.btn.tonic.classList.toggle('hide', tonics === 0); }
      const fill = Math.min(1, cd / 8).toFixed(2);
      if (this.set('tonicCd',fill)) this.tonicCd.style.transform = `scaleY(${fill})`;
    }
    // waypoint
    let showWay = false;
    if (this.hasMarker && !this.talking && !game.expeditions.watching) {
      // the diamond points along the route (a road node ahead, round water), the distance is what is left to walk
      const m = NAV.next ?? this.markerPos; const dist = NAV.next && NAV.route ? Math.max(NAV.left, Math.hypot(this.markerPos.x - pos.x, this.markerPos.z - pos.z)) : Math.hypot(m.x - pos.x, m.y - pos.y, m.z - pos.z);
      if (dist > 9) {
        const front = this.project(m.x, m.y + 2.4, m.z);
        let x = _v.x, y = _v.y; const padX = 34, top = this.layout === 'portrait' ? 190 : 70, bot = this.h - (this.layout === 'desktop' ? 150 : 300);
        if (!front) { x = this.w - x; y = bot; }
        x = Math.max(padX, Math.min(this.w - padX, x)); y = Math.max(top, Math.min(bot, y));
        // never on the hunter: a mark that falls on her body in third person sits over her head instead
        if (this.project(pos.x, pos.y + 1.95, pos.z) && Math.abs(x - _v.x) < 84 && y > _v.y - 40) y = Math.max(top, _v.y - 52);
        const transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
        if (this.set('wayPos', transform)) this.way.style.transform = transform;
        if (this.set('wd', Math.round(dist))) this.wayText.textContent = `${Math.round(dist)} m`;
        showWay = true;
      }
    }
    if (this.set('way', showWay ? 1 : 0)) this.way.classList.toggle('hide', !showWay);

    // ---- minimap (10 Hz)
    this.mapT -= dt;
    if (this.mapT <= 0) {
      this.mapT = 0.1;
      const rotate = game.settings.minimapRotate === true, realm = realmOf(pos);
      drawMinimap(this.mini, { cssWidth: this.miniCss, pos, yaw, level: p.level, realm, rotate, scale: this.layout === 'desktop' ? 0.62 : this.layout === 'portrait' ? 0.5 : 0.46, enemies: sim.enemies, markers: this.markers, quest: this.hasMarker ? this.markerPos : null, t: performance.now() / 1000 });
      const nr = rotate && realm !== 'heartwood' ? yaw : 0;
      if (this.set('nrot', Math.round(nr * 100))) { const st = this.miniN.style; st.left = `${(50 + Math.sin(nr) * 50).toFixed(2)}%`; st.top = `calc(${(50 - Math.cos(nr) * 50).toFixed(2)}% + 3px)`; st.transform = 'translate(-50%, -50%)'; }
      const zk = (this.cache.zoneName as string) ?? '';
      if (zk !== this.zoneKey) { this.zoneKey = zk; const zh = zk.replace(/^[^<]{12,}?, ([^<]+)/, '$1'); this.zone.innerHTML = zh; this.zone.classList.toggle('long', zh.indexOf('<') > 19); }   // "Cinder Lookout, Second Landing" names its landing
    }
  }
  /** set the place name under the minimap */
  setPlace(name: string, sub: string): void { this.cache.zoneName = `${name}<small>${sub}</small>`; }

  private readKeepOut(): void {
    this.keepOut.length = 0;
    const o = this.d.root.getBoundingClientRect();
    const chat = this.d.root.querySelector<HTMLElement>('.lf-chat') ?? document.querySelector<HTMLElement>('.lf-chat');
    for (const e of [this.mini.parentElement, this.zone, this.menuEl, this.quest, chat, this.weap]) {
      if (!e) continue;
      const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
      this.keepOut.push([r.left - o.left - 4, r.top - o.top - 4, r.right - o.left + 4, r.bottom - o.top + 4]);
    }
  }
  /** does a plate standing on (x, y), `hw` either side and `h` tall, touch the HUD's own panels? */
  private covered(x: number, y: number, hw: number, h: number): boolean {
    for (const b of this.keepOut) if (x + hw > b[0] && x - hw < b[2] && y > b[1] && y - h < b[3]) return true;
    return false;
  }

  private plate(i: number): Plate {
    let p = this.plateEls[i];
    if (!p) {
      const e = el('div', 'ph-plate', '', this.plates); const inner = el('div', '', '', e);
      const mark = el('div', 'mark', '', inner), nm = el('div', 'nm', '', inner), ttl = el('div', 'ttl', '', inner), hb = el('div', 'hb', '', inner), fill = el('i', '', '', hb);
      p = this.plateEls[i] = { el: e, nm, ttl, hb, fill, mark, key: '', hp: -1, cls: 'ph-plate' };
    }
    return p;
  }
}
