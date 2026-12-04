// Happenings that are seen coming (lane F step 4). A happening is heralded before it starts
// (Happenings.warn, src/game/happenings.ts): a horn (the bus event `happeningHerald`, and a horn call
// played here), a smoke column over the place (`column`, drawn by Life through fx), a HUD line with
// the distance and the direction, repeated as it nears, and a mark on both maps (`mark`). Two or three
// of the lodge's hunters answer it; the waves grow with each hunter who came. A lost happening leaves
// its place changed until it is won back (./scars.ts).
//
// The first happening is guaranteed: on the way from Hollow Lodge to the first hunt (the reed turn on
// the lodge road, between the dock and the wolves in the reeds), within the first ten minutes.
// No three.js here: it runs in the tests.
import { HAPPENINGS } from '../data';
import type { Game } from '../game';
import type { HappeningHost } from '../happenings';
import type { LocId, Vec3 } from '../types';
import type { LocLookup } from '../quests';
import type { HunterSim } from './hunters';

/** The first happening and its rule. */
export const FIRST = {
  id: 'hp_first_howl',
  /** it may be heralded once the first pack is down (mq1's step 'root' or later): heralded at 'pond',
   *  it called the hunter 110 m east to the reed turn in the middle of her first fight in the west
   *  reeds, and the walking bot, like a new player, missed both the happening and half the pack */
  quest: 'mq1_tracks', step: 4,
  /** ...and is within this many metres of the reed turn */
  near: 110,
  /** whatever else, it is heralded by this much play time, wherever the player is on the forest floor */
  deadline: 8 * 60,
};

export interface FirstState { played: number; reached: boolean; dist: number; done: boolean; busy: boolean }
/** Is the first happening due to be heralded now? */
export function firstDue(s: FirstState): boolean {
  if (s.done || s.busy) return false;
  return (s.reached && s.dist < FIRST.near) || s.played >= FIRST.deadline;
}

const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** The direction from a to b in words (x east, z south). */
export function bearing(ax: number, az: number, bx: number, bz: number): string {
  const a = Math.atan2(bx - ax, -(bz - az));            // 0 = north, clockwise
  return COMPASS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

export interface HeraldDeps {
  game: Game;
  look: LocLookup;
  hunters?: HunterSim | null;
  /** a HUD line (the toast line) */
  line(text: string, kind: 'info' | 'warn' | 'good'): void;
  /** the horn: played where the happening is */
  horn?(pos: Vec3): void;
}

export class Herald {
  /** where the column and the map mark stand, while a happening is heralded or running; else null */
  mark: { id: string; name: string; pos: Vec3; inS: number } | null = null;
  /** hunters answering the current happening */
  answering: string[] = [];
  /** the first happening's herald fired at this play time (for the bot and the tests) */
  firstAt = -1;
  private lineT = 0; private checkT = 0; private cur = '';
  private readonly offs: (() => void)[] = [];
  private host: HappeningHost | null = null;

  constructor(private readonly d: HeraldDeps) {
    const b = d.game.bus, q = d.game.quests;
    // no happening by chance before the first pack is down either: the dock howl, heralded in the
    // middle of the first fight, cost the walking bot a minute at the reeds
    d.game.happenings.quiet = () => !q.isDone(FIRST.quest) && q.stepIndex(FIRST.quest) < FIRST.step;
    this.offs.push(
      b.on('happeningHerald', (e) => this.heard(e.id, e.pos, e.inS)),
      b.on('happeningEnd', (e) => this.ended(e.id, e.success)),
    );
  }

  dispose(): void { for (const o of this.offs) o(); this.offs.length = 0; }

  /** Wrap the happenings' host so each wave grows by one animal for each hunter who came (up to three). */
  scale(near: (loc: LocId) => number): void {
    const h = this.d.game.happenings.host;
    if (!h || h === this.host) return;
    const wrapped: HappeningHost = {
      spawnWave: (loc, def, count, level) => h.spawnWave(loc, def, count + Math.min(3, near(loc)), level),
      alive: (ids) => h.alive(ids),
      despawn: h.despawn ? (ids) => h.despawn!(ids) : undefined,
    };
    this.host = wrapped;
    this.d.game.happenings.setHost(wrapped);
  }

  /** Per frame (or per tick in the tests). */
  update(dt: number, pos: Vec3): void {
    const g = this.d.game, hp = g.happenings;
    if ((this.checkT -= dt) <= 0) { this.checkT = 1; this.guarantee(pos); }
    const her = hp.heralding, act = hp.active;
    if (her) {
      this.mark = { id: her.id, name: her.name, pos: her.pos, inS: her.inS };
      // no horn line reaches a hunter the happening waits for (underground, indoors, riding, at a boss)
      if (!hp.held && (this.lineT -= dt) <= 0) { this.lineT = 10; this.say(pos, her.pos, her.name, her.inS); }
    } else if (act) {
      const p = this.d.look(act.loc);
      this.mark = p ? { id: act.id, name: act.name, pos: p, inS: 0 } : null;
    } else this.mark = null;
  }

  private guarantee(pos: Vec3): void {
    const g = this.d.game, hp = g.happenings, i = HAPPENINGS.findIndex((h) => h.id === FIRST.id);
    if (i < 0) return;
    const def = HAPPENINGS[i], p = this.d.look(def.loc);
    if (!p) return;
    const q = g.quests;
    const done = this.firstAt >= 0 || q.timesDone(def.quest) > 0 || hp.cooldown(def.id) > 0;
    const reached = q.isDone(FIRST.quest) || q.stepIndex(FIRST.quest) >= FIRST.step;
    const st: FirstState = { played: g.playTime, reached, dist: Math.hypot(p.x - pos.x, p.z - pos.z), done, busy: !!hp.active || !!hp.heralding || hp.defense.running || g.player.dead };
    if (firstDue(st) && hp.warn(i, p)) this.firstAt = g.playTime;
  }

  private heard(id: string, pos: Vec3, inS: number): void {
    this.cur = id; this.lineT = 0;   // the first line at once, then every ten seconds
    const def = HAPPENINGS.find((h) => h.id === id);
    // two or three hunters answer: three for the first, so the player sees them come
    this.answering = this.d.hunters ? this.d.hunters.answer(id, pos.x, pos.z, id === FIRST.id ? 3 : 2 + (Math.random() < 0.5 ? 1 : 0)).map((a) => a.id) : [];
    this.d.horn?.(pos);
    void inS; void def;
  }

  private say(from: Vec3, at: Vec3, name: string, inS: number): void {
    const dist = Math.round(Math.hypot(at.x - from.x, at.z - from.z) / 5) * 5;
    const when = inS > 1 ? ` in ${Math.ceil(inS)} s` : '';
    const who = this.answering.length ? `, ${this.answering.length} hunters on their way` : '';
    this.d.line(`Horn to the ${bearing(from.x, from.z, at.x, at.z)}, ${dist} m: ${name}${when}${who}`, 'warn');
  }

  private ended(id: string, success: boolean): void {
    if (id !== this.cur) return;
    this.d.hunters?.release(id);
    this.answering = []; this.cur = '';
    void success;
  }
}
