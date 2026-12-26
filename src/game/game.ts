// Game: owns the simulation systems and the bus wiring between them and the save.
// No three.js; the only DOM use is localStorage + page-lifecycle listeners inside save.ts.
import type { DialogueLine, LocId, Vec3, WeaponId } from './types';
import { bus as defaultBus, type EventBus } from './events';
import { ELITES, NPCS } from './data';
import { levelScale, type Rng } from './combat';
import { PlayerState } from './player';
import { QuestLog, type LocLookup } from './quests';
import { Happenings, type HappeningHost } from './happenings';
import { MOUNTS } from './data/mounts';
import { Save, SAVE_VERSION, type Journey, type SavedPlace, type SaveData, type Settings } from './save';
import { Hobby } from './hobby/hobby';
import type { CacheDef } from './hobby/data';
import { labourShare } from './works';
import { Expeditions } from './expeditions';
import { Home } from './home/home';

export interface GameOptions {
  bus?: EventBus;
  rng?: Rng;
  /** false = never touch localStorage (headless sims, tests) */
  persist?: boolean;
  /** global xp multiplier (balancing) */
  xpMult?: number;
}

/** A new hunter's gun: the Lodge Rifle (flat, quick, two body shots a starter wolf). The bow is won at level 3 (mq2_tanner). */
export const STARTER_WEAPON: WeaponId = 'rifle';
export const STARTER_ITEMS: [string, number][] = [['tonic', 3]];
/** Bosses come back after this many seconds (dungeon re-runs). */
export const BOSS_RESPAWN = 15 * 60;
/** XP for discovering a location / picking up a collectible, at level 1 (scales with levelScale). */
export const DISCOVER_XP = 15;
export const COLLECTIBLE_XP = 30;

export class Game {
  readonly bus: EventBus;
  readonly player: PlayerState;
  readonly quests: QuestLog;
  readonly happenings: Happenings;
  /** lane V: gathering, the benches, caches, puzzles, buy-back (src/game/hobby) */
  readonly hobby = new Hobby();
  /** lane Y: the lodge as a home: stash, bed, trophies, the daily board, deeds (src/game/home) */
  readonly home = new Home();
  readonly expeditions = new Expeditions(this);
  readonly mounts = new Set<string>();
  readonly collected = new Set<string>();
  /** the caches on the walk opened, and the sights and hidden paths come upon (src/game/life/findsview.ts) */
  readonly finds = new Set<string>();
  readonly sights = new Set<string>();
  /** elite/boss id -> epoch ms when it is back */
  readonly beaten = new Set<string>();
  journey?: Journey;
  liveJourney?: () => Journey;
  readonly defeated = new Map<string, number>();
  playTime = 0;
  settings: Settings = {};
  private readonly persist: boolean;
  private readonly offs: (() => void)[] = [];

  constructor(o: GameOptions = {}) {
    const bus = this.bus = o.bus ?? defaultBus;
    const rng = o.rng ?? Math.random;
    this.persist = o.persist ?? true;
    this.player = new PlayerState({ bus, rng, xpMult: o.xpMult });
    this.quests = new QuestLog(this.player, { bus });
    this.happenings = new Happenings(this.player, this.quests, { bus, rng });

    const touch = (): void => this.touch();
    this.hobby.onChange = touch;
    this.home.onChange = touch;
    this.hobby.labourShare = bench => labourShare(this, bench);
    this.hobby.keeper = () => this.expeditions.trained('keeper');
    this.offs.push(...this.home.attach(this));
    this.offs.push(
      bus.on('discover', (e) => {
        if (this.player.discovered.has(e.loc)) return;
        this.player.discovered.add(e.loc);
        this.player.addXp(Math.round(DISCOVER_XP * levelScale(this.player.level)), e.name);
        touch();
      }),
      bus.on('collectible', (e) => {
        if (this.collected.has(e.id)) return;
        this.collected.add(e.id);
        this.player.addXp(Math.round(COLLECTIBLE_XP * levelScale(this.player.level)), 'collectible');
        touch();
      }),
      bus.on('enemyKilled', (e) => {
        if (!e.by && (e.elite || e.boss)) this.beaten.add((e.boss ?? e.elite)!);
        if (e.elite && ELITES[e.elite]) this.defeated.set(e.elite, Date.now() + ELITES[e.elite].respawn * 1000);
        if (e.boss) this.defeated.set(e.boss, Date.now() + BOSS_RESPAWN * 1000);
        if (e.elite || e.boss) touch();
      }),
      bus.on('playerDied', () => this.expeditions.fell()),
      bus.on('rideStart', () => this.expeditions.boardedRide()),
      bus.on('questStarted', touch), bus.on('questProgress', touch), bus.on('questStep', touch), bus.on('questDone', touch),
      bus.on('levelUp', touch), bus.on('loot', touch), bus.on('coins', touch), bus.on('weaponUnlocked', touch),
      bus.on('weaponEquipped', touch), bus.on('happeningEnd', touch), bus.on('playerRespawn', touch),
      // xp from a kill or a find is kept even when the page goes seconds later (written on hide at the latest)
      bus.on('xp', touch),
    );
    if (this.persist) Save.attach(this);
  }

  dispose(): void {
    for (const f of this.offs) f();
    this.offs.length = 0;
    this.player.dispose();
    this.quests.dispose();
    this.happenings.dispose();
    if (this.persist) Save.detach();
  }

  setHost(host: HappeningHost | null): void { this.happenings.setHost(host); }

  /** Fresh character: starter rifle + tonics, first main quest running. Overwrites the save unless `write` is false (the title screen of a fresh profile writes nothing until the player begins). */
  newGame(write = true): void {
    // The old world can still receive a pagehide while the new one loads.
    this.where = null; this.liveJourney = undefined;
    this.mounts.clear(); this.beaten.clear(); this.journey = undefined;
    this.player.reset();
    this.quests.reset();
    this.happenings.reset();
    this.collected.clear();
    this.finds.clear(); this.sights.clear();
    this.hobby.reset();
    this.home.reset();
    this.expeditions.fromJSON(null);
    this.defeated.clear();
    this.playTime = 0;
    this.player.unlockWeapon(STARTER_WEAPON);
    for (const [id, n] of STARTER_ITEMS) this.player.addItem(id, n);
    this.quests.autoStartMain();
    this.chartData = {}; this.charts?.load({});
    this.resumeAt = null;
    if (this.persist && write) Save.save();
  }

  /** Write the save now (the player chose Begin on the title). */
  saveNow(): void { this.quiet = false; if (this.persist) Save.save(); }

  /** Load the save. False when there is none (or it is unreadable); start a newGame() then. */
  continueGame(): boolean {
    if (!this.persist || !Save.load()) return false;
    this.quests.autoStartMain();
    if (this.player.dead) this.player.respawn();
    return true;
  }

  hasSave(): boolean { return this.persist && Save.exists(); }

  /** Where the hunter stands now, or null while not in play (the title, dead, on a ride): set by the world layer, written with every save. */
  where: (() => SavedPlace | null) | null = null;
  /** The place from the loaded save (then the last one written): Continue stands the hunter there when it is safe ground (Director.resumePoint). */
  resumeAt: SavedPlace | null = null;
  /**
   * The solid world as the save sees it (set by main.ts once the world is built; null in headless
   * sims): `open` says a spot is open ground, `stamp` gives the stamp of the world round it
   * (src/game/unstuck.ts). With it, a save only ever writes open ground, stamped, and a load drops
   * a saved place (the hunter's, the mount's) whose world has changed.
   */
  grounds: { open(x: number, y: number, z: number): boolean; stamp(x: number, y: number, z: number): string;
    /** the realm at (x, y, z) is built (a deep Continue builds the surface later): a place there can be judged */
    ready?(x: number, y: number, z: number): boolean } | null = null;
  /** The saved mount's place is kept: unchanged world round it, open ground (judged once its realm is built). */
  mountPlaceOk(m: SavedPlace & { world?: string }): boolean {
    const g = this.grounds;
    return !g || (m.world === g.stamp(m.x, m.y, m.z) && g.open(m.x, m.y, m.z));
  }
  /** What the last load did with the saved place: kept, dropped because the world round it changed, or there was none. */
  placeFrom: 'kept' | 'world' | 'none' = 'none';
  /** Write on page hide even if nothing was marked: the hunter is in play and has a place to keep. */
  wantsSave(): boolean { return this.persist && !this.quiet && (!!this.where?.() || !!this.liveJourney); }

  /** Per frame. Allocation-free. */
  update(dt: number, pos: Vec3, look: LocLookup): void {
    this.playTime += dt;
    this.player.update(dt);
    this.quests.update(dt, pos, look);
    this.happenings.update(dt, pos, look);
    this.home.update(dt);
    this.expeditions.tick(dt);
  }

  /** Willem returns to the racks when his camp is under attack. The completed
   * chapter keeps the workshop open on older saves without another save flag. */
  get tannerAtLodge(): boolean {
    return this.quests.isDone('mq2_tanner') && this.happenings.active?.id !== 'hp_tanner_raid';
  }

  /** Talk to an NPC: NPC hubs are safe spots, so this also sets the respawn location. */
  talk(npcId: string): DialogueLine[] {
    const npc = NPCS[npcId];
    if (npc) this.player.safeLoc = npcId === 'tanner' && this.tannerAtLodge ? 'lodge' : npc.loc;
    const lines = this.quests.talk(npcId);
    // lane V: they say what they know of a hidden cache, once, after their own lines
    const told = this.hear(npcId);
    this.touch();
    return told.length ? [...lines, ...told.map((c) => ({ who: npc?.name ?? '', text: c.rumour.text }))] : lines;
  }

  /** lane V: whoever the hunter talks or trades with tells what they know of hidden caches (into the journal). */
  hear(npcId: string): CacheDef[] {
    const told = this.hobby.talked(npcId);
    if (told.length) this.bus.emit('toast', { text: `Rumour${told.length > 1 ? 's' : ''} of a hidden cache: written in your journal`, kind: 'info' });
    return told;
  }

  setSafe(loc: LocId): void { this.player.safeLoc = loc; this.touch(); }

  respawn(): void { this.player.respawn(); }

  /** Elite/boss is dead and not back yet. */
  isDefeated(id: string): boolean {
    const t = this.defeated.get(id);
    return t !== undefined && Date.now() < t;
  }

  setSetting(k: string, v: number | string | boolean): void { this.settings[k] = v; this.touch(); }

  /** While true nothing is written (a fresh profile idling on the title screen). */
  quiet = false;
  touch(): void { if (this.persist && !this.quiet) Save.touch(); }

  onSaved(): void { this.bus.emit('saved', {}); }

  /** The maps' own state (fog of discovery), kept by the UI and saved with the game. */
  charts: { save(): Record<string, string>; load(c: Record<string, string>): void } | null = null;
  chartData: Record<string, string> = {};

  snapshot(): SaveData {
    const w = this.where?.(); if (w) this.resumeAt = { x: w.x, y: w.y, z: w.z, yaw: w.yaw };
    const defeated: Record<string, number> = {};
    const now = Date.now();
    for (const [k, t] of this.defeated) if (t > now) defeated[k] = t;
    return {
      journey: this.liveJourney?.() ?? this.journey, beaten: [...this.beaten],
      v: SAVE_VERSION, savedAt: now, playTime: Math.round(this.playTime),
      player: this.player.toJSON(), quests: this.quests.toJSON(), happenings: this.happenings.toJSON(),
      mounts: [...this.mounts], collected: [...this.collected], finds: [...this.finds], sights: [...this.sights], defeated, safeLoc: this.player.safeLoc, settings: { ...this.settings },
      charts: this.charts ? (this.chartData = this.charts.save()) : this.chartData,
      ...this.placeToWrite(),
      hobby: this.hobby.toJSON(),
      home: this.home.toJSON(),
      expeditions: this.expeditions.toJSON(),
    };
  }

  /** The place to write: open ground only, with the stamp of the world round it (null: Continue goes to the last settlement). */
  private placeToWrite(): { at: SavedPlace | null; world: string | null } {
    const at = this.player.dead ? null : this.resumeAt, g = this.grounds;
    if (!at || !g) return { at, world: null };
    if (!g.open(at.x, at.y, at.z)) return { at: null, world: null };
    return { at, world: g.stamp(at.x, at.y, at.z) };
  }

  restore(d: SaveData): void {
    this.mounts.clear();
    for (const def of MOUNTS) if (d.mounts?.includes(def.id)) this.mounts.add(def.id);
    this.journey = d.journey ? { ...d.journey } : undefined;
    // a saved place is trusted only in the world it was saved in (and only on open ground): the
    // progress loads either way, the place does not (Continue stands the hunter at the last settlement)
    // (a mount in a realm not built yet, the surface on a deep Continue, is judged when it is: main.ts)
    const g = this.grounds, m = this.journey?.mount;
    if (g && m && (!g.ready || g.ready(m.x, m.y, m.z)) && !this.mountPlaceOk(m)) delete this.journey!.mount;
    this.beaten.clear();
    for (const id of d.beaten ?? Object.keys(d.defeated)) this.beaten.add(id);
    this.player.fromJSON(d.player);
    this.quests.fromJSON(d.quests,this.beaten);
    this.happenings.fromJSON(d.happenings);
    this.collected.clear();
    for (const c of d.collected) this.collected.add(c);
    this.finds.clear(); for (const c of d.finds ?? []) this.finds.add(c);
    this.sights.clear(); for (const c of d.sights ?? []) this.sights.add(c);
    this.hobby.fromJSON(d.hobby);
    this.home.fromJSON(d.home);
    this.expeditions.fromJSON(d.expeditions);
    this.defeated.clear();
    for (const [k, t] of Object.entries(d.defeated)) this.defeated.set(k, t);
    if (d.safeLoc) this.player.safeLoc = d.safeLoc;
    this.playTime = d.playTime;
    this.settings = { ...d.settings };
    this.chartData = { ...(d.charts ?? {}) }; this.charts?.load(this.chartData);
    this.resumeAt = d.at ?? null;
    this.placeFrom = this.resumeAt ? 'kept' : 'none';
    if (this.resumeAt && g && d.world !== g.stamp(this.resumeAt.x, this.resumeAt.y, this.resumeAt.z)) { this.resumeAt = null; this.placeFrom = 'world'; }
  }
}
