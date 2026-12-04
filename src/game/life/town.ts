// Townsfolk on their rounds (lane F step 6): the lodge's, the mill's and the sawmill's people stand at
// a post, walk to the next, and do a task there a while. They look at the player who comes close,
// flinch and take cover from a fight nearby, and say a word to each other. A quest giver the player
// has business with goes back to their post and stays there, and their marker follows them.
// Rules only: positions, a facing and a pose. Pure (no three.js); src/game/life/life.ts moves the
// NPCs' world positions with it and the lead moves the bodies to the new person builder.
import { groundHeight, riverDistance, waterLevel } from '../../world/layout';
import { keepOut } from '../../world/plan';

/** May a townsperson stand here: not in or against a building or its door, not in water. Roads and
 *  the settlement's own clearing are fine (src/world/placement.ts `free` keeps scatter off both). */
export function standable(x: number, z: number, pad = 0.5): boolean {
  return !keepOut(x, z, pad) && riverDistance(x, z) >= pad && waterLevel(x, z) <= groundHeight(x, z) - 0.05;
}

export type TownPose = 'stand' | 'walk' | 'work' | 'look' | 'flinch' | 'cover' | 'talk';

export interface Post { x: number; z: number; task: string; dur: [number, number] }
export interface TownDef { id: string; home: { x: number; z: number }; posts: Post[] }

export interface TownState {
  id: string; x: number; z: number; yaw: number; speed: number; pose: TownPose;
  /** the task at the current post (for the lead's animation) */
  task: string;
  /** a word said to a neighbour, and the seconds it stays up */
  say: string; sayT: number;
  /** who they talk with */
  with: string;
  post: number; t: number; target: number;
  coverX: number; coverZ: number; calm: number; talkCd: number;
}

export interface TownCtx {
  player: { x: number; z: number };
  /** where fighting is: roused enemies, shots, the player with a gun up */
  threats: readonly { x: number; z: number }[];
  /** NPC ids the player has business with (a quest to give or to hand in, a shop) */
  business: ReadonlySet<string>;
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
const LOOK_R = 6, THREAT_R = 24, TALK_R = 4.5, BUSINESS_R = 30;

/** Rounds for a townsperson: home, then up to two more posts 4 to 12 m away on open ground with a
 *  clear straight walk from home. `clear`: the game's own check of the walk (props, fences);
 *  `avoid`: other people's homes and posts, kept 2.5 m away. */
export function roundsFor(id: string, home: { x: number; z: number }, seed = 1, clear?: (x: number, z: number) => boolean, avoid: readonly { x: number; z: number }[] = []): TownDef {
  const tasks = TASKS[id] ?? ['stand about', 'look about', 'stretch'];
  const posts: Post[] = [{ x: home.x, z: home.z, task: tasks[0], dur: [14, 26] }];
  let s = (seed * 9301 + id.length * 49297 + id.charCodeAt(0) * 233) % 233280;
  const rnd = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let tries = 0; tries < 60 && posts.length < Math.min(3, tasks.length); tries++) {
    const a = rnd() * Math.PI * 2, r = 4 + rnd() * 8, x = home.x + Math.sin(a) * r, z = home.z + Math.cos(a) * r;
    if (!standable(x, z, 0.8)) continue;
    if (posts.some((p) => Math.hypot(p.x - x, p.z - z) < 3) || avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 2.5)) continue;
    // the walk from home: clear from 1.5 m out (home may stand on a porch or by a wall)
    let ok = true;
    for (let d = 1.5; d < r; d += 1) { const px = home.x + Math.sin(a) * d, pz = home.z + Math.cos(a) * d; if (!standable(px, pz, 0.3)) { ok = false; break; } }
    if (!ok || (clear && !clear(x, z))) continue;
    posts.push({ x, z, task: tasks[posts.length], dur: [8, 18] });
  }
  return { id, home, posts };
}

export class Town {
  readonly folk: TownState[];
  private s: number;

  constructor(readonly defs: TownDef[], seed = 1) {
    this.s = seed * 7919 + 13;
    this.folk = defs.map((d, i) => ({ id: d.id, x: d.home.x, z: d.home.z, yaw: 0, speed: 0, pose: 'stand' as TownPose, task: d.posts[0].task, say: '', sayT: 0, with: '', post: 0, t: 4 + i * 3, target: 0, coverX: 0, coverZ: 0, calm: 99, talkCd: 10 + i * 7 }));
  }

  private rnd(): number { this.s = (this.s * 16807) % 2147483647; return this.s / 2147483647; }

  state(id: string): TownState | undefined { return this.folk.find((f) => f.id === id); }

  tick(dt: number, ctx: TownCtx): void {
    for (let i = 0; i < this.folk.length; i++) this.one(this.folk[i], this.defs[i], dt, ctx);
    this.talk(dt);
  }

  private one(f: TownState, d: TownDef, dt: number, ctx: TownCtx): void {
    if (f.sayT > 0 && (f.sayT -= dt) <= 0) f.say = '';
    f.talkCd -= dt;
    // a fight near: flinch, then take cover away from it
    let tx = 0, tz = 0, near = Infinity;
    for (const t of ctx.threats) { const dd = Math.hypot(t.x - f.x, t.z - f.z); if (dd < near) { near = dd; tx = t.x; tz = t.z; } }
    if (near < THREAT_R) {
      if (f.calm > 3) {   // the moment it starts: a flinch, and pick the cover spot
        f.pose = 'flinch'; f.t = 0.6; f.with = '';
        const ax = f.x - tx, az = f.z - tz, l = Math.hypot(ax, az) || 1;
        let cx = f.x + (ax / l) * 5, cz = f.z + (az / l) * 5;
        if (!standable(cx, cz, 0.5)) { cx = d.home.x; cz = d.home.z; }   // nowhere open that way: home, by the wall
        f.coverX = cx; f.coverZ = cz;
      }
      f.calm = 0;
      if (f.pose === 'flinch' && (f.t -= dt) > 0) { f.speed = 0; f.yaw = Math.atan2(tx - f.x, tz - f.z); return; }
      const arrived = this.walkTo(f, f.coverX, f.coverZ, dt, WALK * 2.2);
      f.pose = arrived ? 'cover' : 'walk';
      if (arrived) f.yaw = Math.atan2(tx - f.x, tz - f.z);
      return;
    }
    if (f.calm < 4) { f.calm += dt; if (f.pose === 'cover') { f.speed = 0; return; } } else f.calm += dt;   // a while in cover after
    // business with the player: back to the home post, and stay
    const pd = Math.hypot(ctx.player.x - f.x, ctx.player.z - f.z);
    if (ctx.business.has(f.id) && Math.hypot(ctx.player.x - d.home.x, ctx.player.z - d.home.z) < BUSINESS_R) {
      f.with = ''; f.target = 0; f.task = d.posts[0].task;
      if (!this.walkTo(f, d.home.x, d.home.z, dt, WALK * 1.3)) { f.pose = 'walk'; return; }
      f.post = 0; f.t = Math.max(f.t, 6);
      f.pose = pd < LOOK_R ? 'look' : 'stand';
      if (pd < LOOK_R) f.yaw = Math.atan2(ctx.player.x - f.x, ctx.player.z - f.z);
      return;
    }
    if (f.pose === 'talk' && f.sayT > 0) { f.speed = 0; return; }
    // someone walking up to them: they stop and look, wherever they are
    if (pd < 2.6) { f.speed = 0; f.pose = 'look'; f.yaw = Math.atan2(ctx.player.x - f.x, ctx.player.z - f.z); return; }
    // on the way to the next post
    if (f.target !== f.post) {
      const p = d.posts[f.target];
      if (!this.walkTo(f, p.x, p.z, dt, WALK)) { f.pose = 'walk'; return; }
      f.post = f.target; f.task = p.task; f.t = p.dur[0] + this.rnd() * (p.dur[1] - p.dur[0]);
    }
    // at a post: work at the task; look at a player who comes close
    f.speed = 0;
    if (pd < LOOK_R) { f.pose = 'look'; f.yaw = Math.atan2(ctx.player.x - f.x, ctx.player.z - f.z); f.t += dt * 0.5; }
    else f.pose = f.post === 0 ? 'stand' : 'work';
    if ((f.t -= dt) <= 0 && d.posts.length > 1) f.target = (f.post + 1) % d.posts.length;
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
        a.say = CHATTER[(this.rnd() * CHATTER.length) | 0]; a.sayT = 4;
        b.say = CHATTER[(this.rnd() * CHATTER.length) | 0]; b.sayT = 4.5;
        a.talkCd = b.talkCd = 40 + this.rnd() * 40;
        break;
      }
    }
  }

  /** Step toward a point; true once there. */
  private walkTo(f: TownState, x: number, z: number, dt: number, speed: number): boolean {
    const dx = x - f.x, dz = z - f.z, l = Math.hypot(dx, dz);
    if (l < 0.15) { f.speed = 0; return true; }
    const s = Math.min(l, speed * dt);
    f.x += (dx / l) * s; f.z += (dz / l) * s; f.speed = s / dt; f.yaw = Math.atan2(dx, dz);
    return false;
  }
}
