// Townsfolk on their rounds (lane F step 6): the lodge's, the mill's and the sawmill's people stand at
// a post, walk to the next, and do a task there a while. They look at the player who comes close,
// flinch and take cover from a fight nearby, and say a word to each other. A quest giver the player
// has business with keeps short rounds near home while the player is about, and is home, waiting,
// when the player walks up (or tracks their marker); their marker follows them.
// Lane N: with a walk grid (./walkgrid.ts) they walk paths round posts, crates, fences, stalls and
// rails instead of straight lines, take cover behind something, and keep out of each other and the
// player: one blocked waits, then steps aside; one stood into steps back.
// Lane R4-C: the hubs' people have days (./hubs.ts): two idles at home that take turns, and a task loop
// of stops (a pose at each, carrying between some, sweeping on the way to others); a hub keeps `want` of
// its people out on their loops at any moment, and anyone the player walks up to goes back home to meet
// them there, facing them.
// Rules only: positions, a facing and a pose. Pure (no three.js); src/game/life/life.ts moves the
// NPCs' world positions with it and the lead moves the bodies to the new person builder.
import type { Activity } from './stations';
import type { Act } from './hubs';
import { groundHeight, riverDistance, waterLevel } from '../../world/layout';
import { keepOut } from '../../world/plan';
import type { WalkGrid } from './walkgrid';

/** Off the forest floor (the mines, the crowns) the forest's buildings and river say nothing: only the walk grid does. */
let floorOnly = false;
/** May a townsperson stand here: not in or against a building or its door, not in water. Roads and
 *  the settlement's own clearing are fine (src/world/placement.ts `free` keeps scatter off both). */
export function standable(x: number, z: number, pad = 0.5): boolean {
  if (floorOnly) return true;
  return !keepOut(x, z, pad) && riverDistance(x, z) >= pad && waterLevel(x, z) <= groundHeight(x, z) - 0.05;
}

export type TownPose = 'stand' | 'walk' | 'work' | 'look' | 'flinch' | 'cover' | 'talk';

export interface Post {
  x: number; z: number; task: string; dur: [number, number];
  /** lane R4-C: what they do here (else the game's duty list), what they face, a seat to sit on */
  act?: Act; fx?: number; fz?: number; seat?: [number, number];
  /** walk on from here carrying; walk here sweeping */
  carry?: boolean; sweep?: boolean;
}
export interface TownDef {
  id: string; home: { x: number; z: number }; posts: Post[];
  /** lane R4-C: two idles that take turns at home */
  idles?: [Act, Act];
  /** the hub they belong to: a hub keeps `want` of its people out on their loops */
  group?: string; want?: number;
}

/** What the townsfolk walk on: the walk grid, or anything that answers the same questions. */
export type TownNav = Pick<WalkGrid, 'path' | 'nearest' | 'fits' | 'cover' | 'line' | 'known'>;

export interface TownState {
  serving?:boolean; activity: Activity; phase: number;
  id: string; x: number; z: number; yaw: number; speed: number; pose: TownPose;
  /** the task at the current post (for the lead's animation) */
  task: string;
  /** a word said to a neighbour, and the seconds it stays up */
  say: string; sayT: number;
  /** who they talk with */
  with: string;
  post: number; t: number; target: number;
  coverX: number; coverZ: number; calm: number; talkCd: number;
  /** the path being walked (lane N), its next point, and where it goes */
  path: [number, number][] | null; pi: number; gx: number; gz: number;
  /** seconds held up by someone in the way; a step aside being taken */
  wait: number; aside: [number, number] | null;
  /** at the path's end for the goal (gx, gz) */
  done: boolean;
  /** lane R4-C: what they do now ('' when the game's duty list says), which idle is up and for how long,
   *  carrying, the seat they sit on, and whether the player has come up to them */
  act: Act | ''; idle: number; idleT: number; carry: boolean; seat: [number, number] | null; met: boolean;
  /** on their task loop (away from home or on the way out) */
  out: boolean;
  /** held at home this tick (the player is near, business): not sent out on a loop */
  held: boolean; short: boolean;
}

/** Someone else a townsperson keeps out of: the player, a hunter's body. */
export interface Person { x: number; z: number; r: number }

export interface TownCtx {
  player: { x: number; z: number };
  /** where fighting is: roused enemies, shots, the player with a gun up */
  threats: readonly { x: number; z: number }[];
  /** NPC ids the player has business with (a quest to give or to hand in, a shop) */
  business: ReadonlySet<string>;
  /** the NPC whose marker the player tracks, if any */
  tracked?: string;
  /** other people to keep out of (the player first) */
  people?: readonly Person[];
  /** lane R: the townsperson the player is talking with: they stop, face the player and hold until it ends */
  talkWith?: string | null;
}

/** Per townsperson: the tasks at their posts (the first post is their home, where they meet the player). */
export const TASKS: Record<string, string[]> = {
  warden: ['keep watch on the road', 'read the notices', 'warm her hands at the fire'],
  huntmaster: ['look over the board', 'hang the pelts', 'check the snares'],
  quartermaster: ['mind the stall', 'count the crates', 'sweep the yard'],
  miller: ['mind the door', 'shift the sacks', 'watch the wheel'],
  sawyer: ['mind the saw', 'stack the planks', 'split kindling'],
};

/** What they say to each other in passing. */
export const CHATTER = [
  'Wolves again last night.', 'Mind the river road.', 'Fire\'s low. I\'ll fetch wood.', 'Quiet morning.',
  'The hunters are late back.', 'Smell that? Rain coming.', 'Have you eaten?', 'That new ranger looks able.',
];

export const WALK = 1.15;
/** A townsperson's body radius, for keeping out of others. */
export const BODY_R = 0.3;
const LOOK_R = 6, THREAT_R = 24, TALK_R = 4.5, BUSINESS_R = 30;
/** lane R: a giver with business waits where they stand for a player this near them */
export const WAIT_R = 9;
/** A giver with business is home when the player is this near home (or tracks them)... */
export const HOME_R = 10;
/** ...and otherwise keeps to posts this near home while the player is about. */
export const SHORT_R = 8;
/** Seconds held up before stepping aside. */
const WAIT = 1.0;
/** lane R4-C: the player this near someone away from home: they go home to meet them there (if home is
 *  within MEET_HOME of them), and face them; they let go when the player is MEET_R + 2 m off. */
export const MEET_R = 6, MEET_HOME = 12;
/** the pace home to meet the player, and the pace of a sweep */
const BRISK = 1.4, SWEEP = 0.45;

/** Rounds for a townsperson: home, then up to two more posts 4 to 12 m away (the first within
 *  SHORT_R) on open ground. `clear`: the game's own check that a post is in sight of home;
 *  `avoid`: other people's homes and posts, kept 2.5 m away. With a walk grid (`nav`), home is
 *  snapped to where a person fits and each post must be a short walk by a path; without one, by a
 *  clear straight line. */
export function roundsFor(id: string, home: { x: number; z: number }, seed = 1, clear?: (x: number, z: number) => boolean, avoid: readonly { x: number; z: number }[] = [], nav?: TownNav, offFloor = false): TownDef {
  floorOnly = offFloor;
  try { return rounds(id, home, seed, clear, avoid, nav); } finally { floorOnly = false; }
}
function rounds(id: string, home: { x: number; z: number }, seed: number, clear: ((x: number, z: number) => boolean) | undefined, avoid: readonly { x: number; z: number }[], nav: TownNav | undefined): TownDef {
  const tasks = TASKS[id] ?? ['stand about', 'look about', 'stretch'];
  const h = nav?.nearest(home.x, home.z, undefined, 1.5) ?? [home.x, home.z];
  const hx = h[0], hz = h[1];
  const posts: Post[] = [{ x: hx, z: hz, task: tasks[0], dur: [14, 26] }];
  let s = (seed * 9301 + id.length * 49297 + id.charCodeAt(0) * 233) % 233280;
  const rnd = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let tries = 0; tries < 80 && posts.length < Math.min(3, tasks.length); tries++) {
    const a = rnd() * Math.PI * 2, r = 4 + rnd() * (posts.length === 1 ? SHORT_R - 4 : 8), x = hx + Math.sin(a) * r, z = hz + Math.cos(a) * r;
    if (!standable(x, z, 0.8)) continue;
    if (posts.some((p) => Math.hypot(p.x - x, p.z - z) < 3) || avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 2.5)) continue;
    if (nav) {
      if (!nav.fits(x, z, 0.5)) continue;
      const p = nav.path(hx, hz, x, z, undefined, 0.3);
      if (!p || pathLen(p) > r * 1.6 + 2) continue;
    } else {
      // the walk from home: clear from 1.5 m out (home may stand on a porch or by a wall)
      let ok = true;
      for (let d = 1.5; d < r; d += 1) { const px = hx + Math.sin(a) * d, pz = hz + Math.cos(a) * d; if (!standable(px, pz, 0.3)) { ok = false; break; } }
      if (!ok) continue;
    }
    if (clear && !clear(x, z)) continue;
    posts.push({ x, z, task: tasks[posts.length], dur: [8, 18] });
  }
  return { id, home: { x: hx, z: hz }, posts };
}

export const pathLen = (p: readonly [number, number][]): number => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

export class Town {
  readonly folk: TownState[];
  private s: number;
  /** times someone stepped aside (for logs and tests) */
  asides = 0;

  /** what they say to each other in passing (lane R4-C: each hub its own) */
  readonly chatter: readonly string[];
  /** lane R4-C: the hubs' groups and how many of each are to be out on their loops */
  private readonly groups = new Map<string, { want: number; folk: number[] }>();

  constructor(readonly defs: TownDef[], seed = 1, readonly nav: TownNav | null = null, chatter: readonly string[] = CHATTER, readonly offFloor = false) {
    this.s = seed * 7919 + 13;
    this.chatter = chatter;
    this.folk = defs.map((d, i) => ({ id: d.id, activity: 'bench' as Activity, phase: 0, x: d.posts[0].x, z: d.posts[0].z, yaw: 0, speed: 0, pose: 'stand' as TownPose, task: d.posts[0].task, say: '', sayT: 0, with: '', post: 0, t: 4 + i * 3, target: 0, coverX: 0, coverZ: 0, calm: 99, talkCd: 10 + i * 7, path: null, pi: 0, gx: NaN, gz: NaN, wait: 0, aside: null, done: false,
      act: '' as Act | '', idle: i % 2, idleT: 5 + (i % 4) * 2, carry: false, seat: null, met: false, out: false, held: false, short: false }));
    defs.forEach((d, i) => { if (!d.group) return; let g = this.groups.get(d.group); if (!g) this.groups.set(d.group, g = { want: d.want ?? 0, folk: [] }); g.want = Math.max(g.want, d.want ?? 0); g.folk.push(i); });
  }

  private rnd(): number { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }

  state(id: string): TownState | undefined { return this.folk.find((f) => f.id === id); }

  /** Replace a worker's post between chapters, discarding paths and idles
   * that belonged to the old site. Keep the same person and interaction. */
  repost(i: number, def: TownDef): void {
    this.defs[i] = def;
    const f = this.folk[i], home = def.posts[0];
    f.x = home.x; f.z = home.z; f.task = home.task; f.post = f.target = 0;
    f.speed = f.wait = f.pi = 0; f.path = f.aside = f.seat = null;
    f.gx = f.gz = NaN; f.pose = 'stand'; f.calm = 99; f.t = 8;
    f.with = f.say = f.act = ''; f.carry = f.done = f.met = f.out = false;
  }

  tick(dt: number, ctx: TownCtx): void {
    floorOnly = this.offFloor;
    try {
      for (let i = 0; i < this.folk.length; i++) this.one(this.folk[i], this.defs[i], dt, ctx);
      this.send();
      this.talk(dt);
      for (const f of this.folk) if (f.speed === 0) this.room(f, dt, ctx);
    } finally { floorOnly = false; }
  }

  /** lane R4-C: a hub's people at home whose turn is up go out on their loops while fewer than want + 2
   *  are out; and while fewer than `want` are out, the one at home nearest their turn goes now. */
  private send(): void {
    for (const g of this.groups.values()) {
      let out = 0;
      for (const i of g.folk) { const f = this.folk[i]; f.out = f.post !== 0 || f.target !== 0; if (f.out) out++; }
      for (const i of g.folk) {
        const f = this.folk[i], d = this.defs[i];
        if (f.out || f.held || f.t > 0 || d.posts.length < 2) continue;
        if (out < g.want + 2) { f.carry = false; f.target = this.next(d, 0, f.short); if (f.target !== 0) { f.out = true; out++; } }
        else f.t = 3 + this.rnd() * 5;
      }
      while (out < g.want) {
        let best = -1, bt = Infinity;
        for (const i of g.folk) { const f = this.folk[i]; if (!f.out && !f.held && this.defs[i].posts.length > 1 && f.calm >= 4 && f.t < bt) { bt = f.t; best = i; } }
        if (best < 0) break;
        const f = this.folk[best]; f.target = this.next(this.defs[best], 0, f.short);
        if (f.target === 0) { f.held = true; continue; }
        f.out = true; out++;
      }
    }
  }

  /** Is this one out on their task loop (lane R4-C)? */
  looping(id: string): boolean { const f = this.state(id); return !!f && (f.post !== 0 || f.target !== 0); }

  private one(f: TownState, d: TownDef, dt: number, ctx: TownCtx): void {
    if (f.sayT > 0 && (f.sayT -= dt) <= 0) f.say = '';
    f.talkCd -= dt;
    const home = d.posts[0];
    // a fight near: flinch, then take cover away from it
    let tx = 0, tz = 0, near = Infinity;
    for (const t of ctx.threats) { const dd = Math.hypot(t.x - f.x, t.z - f.z); if (dd < near) { near = dd; tx = t.x; tz = t.z; } }
    if (near < THREAT_R) {
      if (f.calm > 3) {   // the moment it starts: a flinch, and pick the cover spot
        f.pose = 'flinch'; f.t = 0.6; f.with = '';
        // behind something, by a way there (the walk grid); else five metres away from it if open
        const c = this.nav?.cover(f.x, f.z, tx, tz) ?? null;
        if (c) { f.coverX = c[0]; f.coverZ = c[1]; }
        else {
          const ax = f.x - tx, az = f.z - tz, l = Math.hypot(ax, az) || 1;
          let cx = f.x + (ax / l) * 5, cz = f.z + (az / l) * 5;
          const ok = this.nav ? this.nav.known(cx, cz) && this.nav.fits(cx, cz) && !!this.nav.path(f.x, f.z, cx, cz) : standable(cx, cz, 0.5);
          if (!ok) { cx = home.x; cz = home.z; }   // nowhere open that way: home, by the wall
          f.coverX = cx; f.coverZ = cz;
        }
      }
      f.calm = 0;
      if (f.pose === 'flinch' && (f.t -= dt) > 0) { f.speed = 0; f.yaw = Math.atan2(tx - f.x, tz - f.z); return; }
      const arrived = this.walkTo(f, f.coverX, f.coverZ, dt, WALK * 2.2, ctx);
      f.pose = arrived ? 'cover' : 'walk';
      if (arrived) f.yaw = Math.atan2(tx - f.x, tz - f.z);
      return;
    }
    if (f.calm < 4) { f.calm += dt; if (f.pose === 'cover') { f.speed = 0; return; } } else f.calm += dt;   // a while in cover after
    const pd = Math.hypot(ctx.player.x - f.x, ctx.player.z - f.z), face = (): void => { f.yaw = Math.atan2(ctx.player.x - f.x, ctx.player.z - f.z); };
    f.held = false;
    // lane R: spoken to: stop, face the player, hold; the round resumes where it was when the talk ends
    if (ctx.talkWith === f.id) { f.speed = 0; f.pose = 'talk'; f.with = ''; f.say = ''; face(); f.t = Math.max(f.t, 4); f.held = true; return; }
    const hd = Math.hypot(f.x - home.x, f.z - home.z);
    /** lane R4-C: go home to meet the player (true once there) */
    const meetHome = (pace: number): boolean => {
      f.with = ''; f.target = 0; f.task = home.task; f.carry = false; f.act = '';
      if (!this.walkTo(f, home.x, home.z, dt, pace, ctx)) { f.pose = 'walk'; return false; }
      f.post = 0; f.t = Math.max(f.t, 6); return true;
    };
    // business with the player: home when the player is near home or tracks them; else short rounds
    let short = false;
    if (ctx.business.has(f.id)) {
      const ph = Math.hypot(ctx.player.x - home.x, ctx.player.z - home.z);
      // the player coming up to them away from home: back to their post to meet them there (lane R4-C), unless
      // the player is already at their elbow or home is far (then they wait where they are, facing the player)
      // (a hub person with a day of their own: the meeting rule below does it, so the market keeps moving round a
      // player at a stall; only a tracked marker calls them home from farther)
      if (!d.group && pd < WAIT_R && (hd < 0.3 || hd > MEET_HOME || pd < 2.6)) { f.speed = 0; f.with = ''; f.pose = 'look'; face(); f.t = Math.max(f.t, 6); f.held = true; return; }
      if (ctx.tracked === f.id || (!d.group && (pd < WAIT_R || ph < HOME_R))) {
        f.held = true;
        if (!meetHome(WALK * BRISK)) return;
        f.pose = pd < LOOK_R ? 'look' : 'stand';
        if (pd < LOOK_R) face();
        return;
      }
      short = ph < BUSINESS_R;
    }
    f.short = short;
    if (f.pose === 'talk' && f.sayT > 0) { f.speed = 0; return; }
    // lane R4-C: the player walking up to someone, or to their post: they go back to the post to meet them
    // there (unless the player is already at their elbow away from it), and face them
    const close = Math.min(pd, Math.hypot(ctx.player.x - home.x, ctx.player.z - home.z));
    const meet = !!d.idles && hd < MEET_HOME && (close < MEET_R || (f.met && close < MEET_R + 2));
    f.met = meet;
    if (meet && hd > 0.15 && (pd >= 2.6 || hd < 4)) { f.held = true; if (!meetHome(WALK * BRISK)) return; }
    if (meet && hd <= 0.15) { f.post = 0; f.target = 0; f.carry = false; }
    // someone walking up to them: they stop and look, wherever they are
    if (pd < 2.6 || meet) { f.speed = 0; f.pose = 'look'; face(); f.held = true; f.act = ''; return; }
    // on the way to the next post (carrying from the last, or sweeping toward this one)
    if (f.target !== f.post) {
      const p = d.posts[f.target];
      if (!this.walkTo(f, p.x, p.z, dt, p.sweep ? WALK * SWEEP : WALK, ctx)) {
        f.pose = p.sweep ? 'work' : 'walk'; f.act = p.sweep ? 'sweep' : f.carry ? 'carry' : ''; f.seat = null;
        return;
      }
      f.post = f.target; f.task = p.task; f.t = p.dur[0] + this.rnd() * (p.dur[1] - p.dur[0]); f.carry = false;
    }
    // at a post: work at the task (home: the two idles in turn); look at a player who comes close
    f.speed = 0;
    const at = d.posts[f.post], idle = f.post === 0 && d.idles;
    if (idle && (f.idleT -= dt) <= 0) { f.idle ^= 1; f.idleT = 7 + this.rnd() * 5; }
    f.act = idle ? d.idles![f.idle] : at.act ?? '';
    f.seat = f.act === 'sit' ? at.seat ?? null : null;
    if (pd < LOOK_R) { f.pose = 'look'; face(); f.t += dt * 0.5; }
    else {
      f.pose = f.act === 'stand' ? 'stand' : idle ? 'work' : f.t < 1.4 ? 'stand' : 'work';
      if (at.fx !== undefined && at.fz !== undefined && Math.hypot(at.fx - f.x, at.fz - f.z) > 0.2) f.yaw = Math.atan2(at.fx - f.x, at.fz - f.z);
    }
    if ((f.t -= dt) <= 0 && d.posts.length > 1 && !(d.group && f.post === 0)) {
      f.carry = !!at.carry;
      f.target = this.next(d, f.post, short);
    }
  }

  /** The next post: round them all, or (short rounds) only home and those within SHORT_R of it. */
  private next(d: TownDef, at: number, short: boolean): number {
    const n = d.posts.length, h = d.posts[0];
    for (let k = 1; k <= n; k++) {
      const i = (at + k) % n, p = d.posts[i];
      if (!short || i === 0 || Math.hypot(p.x - h.x, p.z - h.z) <= SHORT_R + 1e-6) return i;
    }
    return 0;
  }

  /** Two townsfolk standing near each other say a word. */
  private talk(dt: number): void {
    void dt;
    for (let i = 0; i < this.folk.length; i++) {
      const a = this.folk[i];
      if (a.talkCd > 0 || a.speed > 0 || a.pose === 'cover' || a.pose === 'flinch' || a.pose === 'look' || a.pose === 'talk') continue;
      for (let j = i + 1; j < this.folk.length; j++) {
        const b = this.folk[j];
        if (b.talkCd > 0 || b.speed > 0 || b.pose === 'cover' || b.pose === 'flinch' || b.pose === 'look' || b.pose === 'talk') continue;
        if (Math.hypot(a.x - b.x, a.z - b.z) > TALK_R) continue;
        a.pose = b.pose = 'talk'; a.with = b.id; b.with = a.id;
        a.yaw = Math.atan2(b.x - a.x, b.z - a.z); b.yaw = Math.atan2(a.x - b.x, a.z - b.z);
        const C = this.chatter;
        a.say = C[(this.rnd() * C.length) | 0]; a.sayT = 4;
        b.say = C[(this.rnd() * C.length) | 0]; b.sayT = 4.5;
        a.talkCd = b.talkCd = 40 + this.rnd() * 40;
        break;
      }
    }
  }

  /** The people f keeps out of: the other townsfolk and ctx.people. Calls back with each. */
  private each(f: TownState, ctx: TownCtx, cb: (x: number, z: number, r: number) => boolean | void): boolean {
    for (const o of this.folk) if (o !== f && cb(o.x, o.z, BODY_R)) return true;
    if (ctx.people) for (const o of ctx.people) if (cb(o.x, o.z, o.r)) return true;
    return false;
  }

  /** Someone stood into a townsperson who is not walking: they step back, onto ground that fits. */
  private room(f: TownState, dt: number, ctx: TownCtx): void {
    let px = 0, pz = 0;
    this.each(f, ctx, (x, z, r) => {
      const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz), want = BODY_R + r + 0.08;
      if (d >= want) return;
      const l = d > 1e-3 ? d : 1, ux = d > 1e-3 ? dx / l : 1, uz = d > 1e-3 ? dz / l : 0;
      px += ux * (want - d); pz += uz * (want - d);
    });
    const l = Math.hypot(px, pz); if (l < 1e-4) return;
    const s = Math.min(l, 1.2 * dt), nx = f.x + (px / l) * s, nz = f.z + (pz / l) * s;
    if (this.nav && this.nav.known(nx, nz) && !this.nav.fits(nx, nz, 0.31)) return;
    f.x = nx; f.z = nz; f.path = null; f.done = false;
  }

  /** Step toward a point by a path round what stands in the way; true once there. */
  private walkTo(f: TownState, x: number, z: number, dt: number, speed: number, ctx?: TownCtx): boolean {
    const nav = this.nav;
    if (f.gx !== x || f.gz !== z) { f.gx = x; f.gz = z; f.done = false; f.path = null; f.aside = null; }
    if (f.done || Math.hypot(x - f.x, z - f.z) < 0.15) { f.speed = 0; f.path = null; f.wait = 0; f.aside = null; f.done = true; return true; }
    if (nav && !f.path && !f.aside) { f.pi = 0; f.path = nav.path(f.x, f.z, x, z); }
    // the point to head for: a step aside, the path's next point, or straight at the goal
    let wx = x, wz = z;
    if (f.aside) { wx = f.aside[0]; wz = f.aside[1]; }
    else if (f.path) {
      while (f.pi < f.path.length - 1 && Math.hypot(f.path[f.pi][0] - f.x, f.path[f.pi][1] - f.z) < 0.12) f.pi++;
      wx = f.path[f.pi][0]; wz = f.path[f.pi][1];
    }
    const dx = wx - f.x, dz = wz - f.z, l = Math.hypot(dx, dz);
    if (l < 0.12) {
      if (f.aside) { f.aside = null; f.path = null; f.speed = 0; return false; }
      if (!f.path || f.pi >= f.path.length - 1) { f.speed = 0; f.path = null; f.done = true; return true; }
    }
    const s = Math.min(l, speed * dt), ux = dx / (l || 1), uz = dz / (l || 1), nx = f.x + ux * s, nz = f.z + uz * s;
    // someone in the way: wait a moment, then step aside (to the right of the way, else the left)
    if (ctx && this.blocked(f, nx, nz, ctx)) {
      f.speed = 0; f.yaw = Math.atan2(dx, dz);
      if ((f.wait += dt) > WAIT) { f.wait = 0; this.stepAside(f, ux, uz, ctx); }
      return false;
    }
    f.wait = Math.max(0, f.wait - dt);
    f.x = nx; f.z = nz; f.speed = s / dt; f.yaw = Math.atan2(dx, dz);
    return false;
  }

  /** Would f at (nx, nz) be inside someone, and nearer them than now? */
  private blocked(f: TownState, nx: number, nz: number, ctx: TownCtx): boolean {
    return this.each(f, ctx, (x, z, r) => {
      const want = BODY_R + r + 0.1, d1 = Math.hypot(nx - x, nz - z);
      return d1 < want && d1 < Math.hypot(f.x - x, f.z - z);
    });
  }

  private stepAside(f: TownState, ux: number, uz: number, ctx: TownCtx): void {
    for (const side of [1, -1]) for (const k of [0.9, 1.4]) {
      const ax = f.x + (uz * side) * k + ux * 0.3, az = f.z + (-ux * side) * k + uz * 0.3;
      if (this.nav ? !(this.nav.fits(ax, az) && this.nav.line(f.x, f.z, ax, az, 0.31)) : !standable(ax, az, 0.3)) continue;
      if (this.each(f, ctx, (x, z, r) => Math.hypot(ax - x, az - z) < BODY_R + r + 0.15)) continue;
      f.aside = [ax, az]; this.asides++; return;
    }
  }
}
