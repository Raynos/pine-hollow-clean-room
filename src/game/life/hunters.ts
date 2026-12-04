// The lodge's hunters as rules: where each one is and what they are doing, at any play time, as
// points on the forest floor. Pure: no three.js, no DOM (tests/life.test.mjs runs it in node).
//
// A hunter's day is a chain of legs: walk the roads to a camp, hunt there, walk on or back, rest at
// a settlement's fire, now and then answer a happening. Every hunter is always simulated, as a
// point that moves along its route (cheap: a cursor on a polyline). The scheduler steers their
// choices so that two to four of them are in the player's part of the forest (NEAR) without ever
// appearing or vanishing in the player's view: a hunter only gets one of the four bodies, or gives
// one up, beyond VIEW metres or out of sight. Same seed, same play time, same player track: same day.
import { mulberry32 } from '../../core/noise';
import { HUNTERS, SPEED, type HunterDef } from './roster';
import { places as allPlaces, routeOf, type Place } from './places';
import type { P2 } from '../../ui/route';

/** The player's part of the forest: two to four hunters are kept within this many metres. */
export const NEAR = 120;
/** No hunter gains or loses a body inside this range of the player, if the player could see it. */
export const VIEW = 90;
/** Bodies are handed out to hunters this close, nearest first. */
export const BODY = 118;
export const MAX_BODIES = 4;
/** How many hunters the player's part should hold. */
export const WANT: [number, number] = [2, 4];
/** The simulation advances in fixed steps, so a day is the same at any frame rate. */
export const STEP = 0.25;
/** Pace of a hunter with no body (out of everyone's sight), m/s. */
export const FAR_SPEED = 3.2;

export type LegKind = 'walk' | 'hunt' | 'rest' | 'answer' | 'down';
/** lane R4-C: between horn calls a settlement keeps this many of its own hunters at home, at its fire, its
 *  bench and its board (fewest, most); they answer a call by the road and come home after it. */
export const HOME_KEEP: Record<string, [number, number]> = { lodge: [2, 3] };
/** lane R4-C: a player this near a home's fire sees one of its keepers go to a call, and come back */
export const HOME_SEEN = 60;
export interface Leg {
  kind: LegKind;
  /** a place id, or 'happening:<id>' */
  to: string;
  t0: number;
  /** activity legs end at this play time; walks end on arrival; answers when released */
  until: number;
  /** the route (walks, and answers still on the way) */
  pts: P2[] | null; len: number; d: number; seg: number; segD: number;
  speed: number; mounted: boolean;
  /** the activity's centre and how far round it the hunter moves */
  cx: number; cz: number; r: number;
  /** what comes after the walk: the activity at its end */
  then: 'hunt' | 'rest' | 'answer';
}

export type Pose = 'walk' | 'run' | 'ride' | 'stand' | 'hunt' | 'sit' | 'down';

export interface Hunter {
  readonly def: HunterDef;
  x: number; z: number; yaw: number;
  /** metres per second right now */
  speed: number;
  leg: Leg;
  /** holds one of the four bodies */
  body: boolean;
  hp: number; maxHp: number;
  /** a spot inside an activity's circle, and the time to move on to the next one */
  sx: number; sz: number; sT: number;
  /** lane R4-C: at the board on their feet (else sat at a home fire) */
  stand?: boolean;
  /** the happening this hunter answers, if any */
  answering: string;
  /** seconds to stand and fight where they are (set by ./fight.ts); the day waits */
  hold: number;
  readonly rng: () => number;
}

export interface PlayerPoint { x: number; z: number }
export interface SchedOpts {
  seed?: number;
  places?: Place[];
  route?: (ax: number, az: number, bx: number, bz: number) => { pts: P2[]; len: number };
  /** where the player begins (the first frame may show hunters; after it, nothing pops) */
  start?: PlayerPoint;
  /** may the player see this point? (default: always; the world layer asks the terrain) */
  sees?: (x: number, z: number) => boolean;
  /** which hunters (default: the roster) */
  roster?: HunterDef[];
}

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const d2 = (ax: number, az: number, bx: number, bz: number): number => (ax - bx) ** 2 + (az - bz) ** 2;

export class HunterSim {
  readonly hunters: Hunter[] = [];
  time = 0;
  /** times a hunter appeared or vanished inside the player's view (should stay 0) */
  pops = 0;
  /** debug: called on each pop */
  onPop?: (h: Hunter, why: string) => void;
  /** body hand-overs (gained or lost), for logs */
  swaps = 0;
  private acc = 0;
  private recallT = 0;
  private homeT = 0;
  private cutNext = true;
  private readonly places: Place[];
  private readonly route: NonNullable<SchedOpts['route']>;
  private readonly sees: NonNullable<SchedOpts['sees']>;
  private readonly p: PlayerPoint = { x: 0, z: 0 };

  constructor(o: SchedOpts = {}) {
    const seed = o.seed ?? 1;
    this.places = o.places ?? allPlaces();
    this.route = o.route ?? routeOf;
    this.sees = o.sees ?? (() => true);
    const start = o.start ?? { x: 2, z: 226 };
    this.p.x = start.x; this.p.z = start.z;
    for (const def of o.roster ?? HUNTERS) {
      const rng = mulberry32((seed * 2654435761 + hash(def.id)) >>> 0);
      const home = this.fire(def.home) ?? this.places[0];
      const h: Hunter = { def, x: home.x, z: home.z, yaw: 0, speed: 0, leg: this.stay('rest', home, 0, 0), body: false, hp: 1, maxHp: 1, sx: home.x, sz: home.z, sT: 0, answering: '', hold: 0, rng };
      h.maxHp = h.hp = 60 + def.level * 22;
      h.leg.until = 20 + rng() * 80;
      this.hunters.push(h);
    }
    // the opening: three are already on their way into the player's part, out of sight beyond VIEW;
    // the rest are about their day elsewhere, at a camp or a fire outside it
    const order = this.hunters.slice().sort((a, b) => a.rng() - b.rng());
    // lane R4-C: each home that keeps its hunters starts with its fewest at its fire; they count toward the
    // player's part when it is near
    const kept = new Set<Hunter>();
    for (const [home, [lo]] of Object.entries(HOME_KEEP)) {
      if (!this.fire(home)) continue;
      for (const h of order) if (h.def.home === home && [...kept].filter((k) => k.def.home === home).length < lo) { kept.add(h); h.leg.until = 40 + h.rng() * 40; }
    }
    let n = [...kept].filter((h) => this.isEngaged(h, start)).length;
    for (const h of order) {
      if (kept.has(h)) continue;
      if (n < 3) {
        const dest = this.pickNear(h, start);
        if (dest) {
          this.walkTo(h, dest, 0);
          const L = h.leg;
          // set them back along the route until they are out of sight
          let d = L.len;
          while (d > 0 && this.at(L, d, start) < VIEW + 20) d -= 4;
          if (d <= 0) { h.x = dest.x; h.z = dest.z; this.stayAt(h, dest, 0); } else { L.d = d; this.seek(L, L.d); this.place(h, 0); }
          n++; continue;
        }
      }
      const far = this.places.filter((q) => d2(q.x, q.z, start.x, start.z) > (NEAR + 30) ** 2 && this.fits(h, q) && this.crowd(q) < 2);
      const home = this.fire(h.def.home);
      const pl = home && far.includes(home) && h.rng() < 0.4 ? home : far[Math.floor(h.rng() * far.length)] ?? home;
      if (!pl) continue;
      h.x = pl.x; h.z = pl.z; h.sx = h.x; h.sz = h.z;
      this.stayAt(h, pl, 0, undefined, 15 + h.rng() * 90);
    }
  }

  /** lane R4-C: the spots round a home's fire its keepers take (see homeSpots). */
  spotsFor(home: string, spots: [number, number, boolean][]): void { const f = this.fire(home); if (f) this.homeSpots[f.id] = spots; }

  /** Per frame: advance the day in fixed steps. */
  tick(dt: number, player: PlayerPoint): void {
    this.acc += Math.min(dt, 1);
    while (this.acc >= STEP) { this.acc -= STEP; this.step(STEP, player); }
  }

  /** The player was moved without walking (a respawn, a door, the end of a ride): no view to keep. */
  /** Counts cuts, so the drawn bodies know to take up their hunters' points at once. */
  cuts = 0;
  cut(): void { this.cutNext = true; this.cuts++; }

  /** lane R4-C: where a home's keepers stand or sit round its fire, by place id (a bench's seat, the
   *  hunt board): [x, z, stand]; stand: on their feet (the board), else sat. Set by ./life.ts. */
  readonly homeSpots: Record<string, [number, number, boolean][]> = {};

  /** lane R4-C: a hunter at their home's fire between calls (or on the road home to it). */
  atHome(h: Hunter): boolean {
    if (!HOME_KEEP[h.def.home] || h.answering || h.leg.kind === 'down') return false;
    const f = this.fire(h.def.home);
    return !!f && h.leg.to === f.id && (h.leg.kind === 'rest' || (h.leg.kind === 'walk' && h.leg.then === 'rest'));
  }
  /** lane R4-C: this hunter's home's keepers (at home or on their way there). */
  keepers(home: string): Hunter[] { return this.hunters.filter((h) => h.def.home === home && this.atHome(h)); }

  /** Hunters within r metres of a point. */
  within(x: number, z: number, r: number): Hunter[] { return this.hunters.filter((h) => d2(h.x, h.z, x, z) <= r * r); }

  /** How many hunters are in the player's part of the forest, or on their way there. */
  engaged(p: PlayerPoint = this.p): number { let n = 0; for (const h of this.hunters) if (this.isEngaged(h, p)) n++; return n; }

  pose(h: Hunter): Pose {
    const k = h.leg.kind;
    if (k === 'down') return 'down';
    if (h.speed > 0.2) return h.leg.mounted ? 'ride' : h.speed > SPEED.walk + 0.4 ? 'run' : 'walk';
    if (k === 'rest') return h.stand ? 'stand' : 'sit';
    if (k === 'hunt' || k === 'answer') return 'hunt';
    return 'stand';
  }

  // ---------------------------------------------------------------------------------------------
  /** Send up to `n` hunters to a happening at (x, z): the nearest who are up and free. Returns their
   *  ids and the seconds each needs to get there. */
  answer(id: string, x: number, z: number, n: number, reach = 420): { id: string; eta: number }[] {
    const free = this.hunters.filter((h) => h.leg.kind !== 'down' && !h.answering && d2(h.x, h.z, x, z) < reach * reach);
    free.sort((a, b) => d2(a.x, a.z, x, z) - d2(b.x, b.z, x, z));
    const go = free.slice(0, n);
    // lane R4-C: a player by a home's fire sees one of its keepers set off for the call (and, after it, come back)
    for (const home of Object.keys(HOME_KEEP)) {
      const f = this.fire(home); if (!f || d2(f.x, f.z, this.p.x, this.p.z) > HOME_SEEN * HOME_SEEN) continue;
      const k = free.find((h) => h.def.home === home && this.atHome(h));
      if (k && !go.includes(k) && go.length) go[go.length - 1] = k;
    }
    const out: { id: string; eta: number }[] = [];
    for (const h of go) {
      const r = this.route(h.x, h.z, x, z);
      const speed = h.def.rides && r.len > 120 ? SPEED.gallop : SPEED.run;
      h.answering = id; h.stand = false;
      h.leg = this.walkLeg(r, 'happening:' + id, speed, h.def.rides && r.len > 120, x, z, 9, 'answer');
      out.push({ id: h.def.id, eta: r.len / speed });
    }
    return out;
  }

  /** Dispatch a pair to opposite sides of the player's shot. Use real road
   * lengths to select partners who can arrive within twenty seconds. */
  assist(camp: string, px: number, pz: number, ex: number, ez: number): {id:string;eta:number}[] {
    const dx=ex-px,dz=ez-pz,len=Math.hypot(dx,dz)||1;
    const free=this.hunters.filter(h=>!h.answering && h.leg.kind!=='down')
      .sort((a,b)=>d2(a.x,a.z,px,pz)-d2(b.x,b.z,px,pz));
    const chosen: {h:Hunter;route:{pts:P2[];len:number};speed:number;x:number;z:number;entry?:P2}[]=[];
    for(const h of free){
      const side=((h.x-px)*dz-(h.z-pz)*dx)>=0?1:-1;
      const spread=7+chosen.length*2;
      const x=px+side*dz/len*spread-dx/len*3,z=pz-side*dx/len*spread-dz/len*3;
      const route=this.route(h.x,h.z,x,z),speed=h.def.rides?SPEED.gallop:SPEED.run;
      if(route.len>speed*19)continue;
      chosen.push({h,route,speed,x,z});
      if(chosen.length===3)break;
    }
    // Off-screen partners enter from behind the firing position. Visible
    // hunters always walk their existing road from their actual position.
    if(chosen.length<2 && free.some(h=>d2(h.x,h.z,px,pz)<NEAR*NEAR)){
      for(const h of free){
        if(h.body || chosen.some(c=>c.h===h))continue;
        const side=chosen.length%2?-1:1;
        const x=px+side*dz/len*9-dx/len*4,z=pz-side*dx/len*9-dz/len*4;
        const sx=x-dx/len*20,sz=z-dz/len*20;
        const pts:P2[]=[[sx,sz],[x,z]];
        chosen.push({h,route:{pts,len:20},speed:SPEED.run,x,z,entry:[sx,sz]});
        if(chosen.length===2)break;
      }
    }
    if(chosen.length<2)return [];
    return chosen.map(({h,route,speed,x,z,entry})=>{
      if(entry)this.placeAt(h,entry[0],entry[1],'hunt');
      h.answering=camp;
      h.leg=this.walkLeg(route,camp,speed,h.def.rides,x,z,1,'answer');
      return {id:h.def.id,eta:route.len/speed};
    });
  }

  /** The happening is over: those who answered it go and rest at the nearest fire (lane R4-C: a home that
   *  keeps its hunters takes its own back; one over its most then goes about their day, unseen). */
  release(id: string): void {
    for (const h of this.hunters) {
      if (h.answering !== id) continue;
      h.answering = '';
      if (h.leg.kind === 'down') continue;
      const home = HOME_KEEP[h.def.home] ? this.fire(h.def.home) : null;
      const f = home && d2(home.x, home.z, h.x, h.z) < 450 * 450 ? home : this.nearestFire(h.x, h.z);
      if (f) this.walkTo(h, f, this.time, 'rest');
    }
  }

  /** A hunter falls and sits wounded where they are, until helped (or until they can limp home). */
  fell(h: Hunter): void {
    h.leg = this.stay('down', null, this.time, 150); h.leg.cx = h.x; h.leg.cz = h.z; h.speed = 0; h.hp = 0;
  }

  /** Helped up: back on their feet with half their health; they rest at the nearest fire. */
  helped(h: Hunter): void {
    if (h.leg.kind !== 'down') return;
    h.hp = h.maxHp * 0.5;
    const f = this.nearestFire(h.x, h.z);
    if (f) this.walkTo(h, f, this.time, 'rest'); else h.leg = this.stay('rest', null, this.time, 60);
  }

  /** Debug and shots: put a hunter at a point, doing `kind` there for `dur` seconds (a cut: no view kept). */
  placeAt(h: Hunter, x: number, z: number, kind: 'hunt' | 'rest' = 'hunt', dur = 120): void {
    h.x = x; h.z = z; h.sx = x; h.sz = z; h.sT = 3;
    h.leg = this.stay(kind, null, this.time, dur); h.leg.cx = x; h.leg.cz = z; h.leg.r = 3;
    this.cut();
  }

  /** Walk this hunter to a point to do something there (a chat reply: come and help, come and see). */
  sendTo(h: Hunter, x: number, z: number, what: 'hunt' | 'rest' | 'answer' = 'hunt', run = true): number {
    if (h.leg.kind === 'down') return Infinity;
    const r = this.route(h.x, h.z, x, z);
    const speed = run ? (h.def.rides && r.len > 120 ? SPEED.gallop : SPEED.run) : SPEED.walk;
    h.leg = this.walkLeg(r, 'point', speed, h.def.rides && r.len > 120, x, z, 7, what);
    return r.len / speed;
  }

  // ---------------------------------------------------------------------------------------------
  private step(dt: number, p: PlayerPoint): void {
    this.time += dt; this.p.x = p.x; this.p.z = p.z;
    for (const h of this.hunters) this.advance(h, dt, p);
    if ((this.homeT -= dt) <= 0) { this.homeT = 3; this.keepHomes(p); }
    // keep the player's part at two to four: call one in from afar (cutting short a far hunt or rest),
    // or send one on its way (only one the player cannot see, so nobody turns on their heel in view)
    if ((this.recallT -= dt) <= 0) {
      this.recallT = 2.5;
      const n = this.engaged(p);
      if (n < WANT[0] + 1) {
        let best: Hunter | null = null, bd = Infinity;
        for (const h of this.hunters) {
          if (this.isEngaged(h, p) || h.answering || h.leg.kind === 'down' || this.atHome(h)) continue;
          const d = d2(h.x, h.z, p.x, p.z); if (d < bd) { bd = d; best = h; }
        }
        if (best) { const dest = this.pickNear(best, p); if (dest) this.walkTo(best, dest, this.time); }
      } else if (n > WANT[1]) {
        // the farthest first, and as many as it takes
        const out = this.hunters.filter((h) => this.isEngaged(h, p) && !h.answering && h.leg.kind !== 'down' && !this.inView(h, p) && !this.atHome(h) && !(h.leg.pts && d2(h.leg.cx, h.leg.cz, p.x, p.z) > (NEAR + 30) ** 2));
        out.sort((a, b) => d2(b.x, b.z, p.x, p.z) - d2(a.x, a.z, p.x, p.z));
        for (const h of out.slice(0, n - WANT[1])) this.leave(h, p, h.leg.kind);
      }
    }
    this.bodies(p);
  }

  /** lane R4-C: a home short of its fewest keepers calls one of its own home (the nearest free one, by the
   *  road); one over its most goes about their day (one the player cannot see). */
  private keepHomes(p: PlayerPoint): void {
    for (const [home, [lo, hi]] of Object.entries(HOME_KEEP)) {
      const f = this.fire(home); if (!f) continue;
      const k = this.keepers(home);
      // (not while every body near the fire is taken: one more there would have to show without one)
      const df = d2(f.x, f.z, p.x, p.z);
      if (k.length < lo && this.hunters.filter((h) => h.body && d2(h.x, h.z, p.x, p.z) <= df).length < MAX_BODIES) {
        let best: Hunter | null = null, bd = Infinity;
        for (const h of this.hunters) {
          if (h.def.home !== home || h.answering || h.leg.kind === 'down' || this.atHome(h)) continue;
          const d = d2(h.x, h.z, f.x, f.z); if (d < bd) { bd = d; best = h; }
        }
        if (best) this.walkTo(best, f, this.time, 'rest');
      } else if (k.length > hi) {
        const h = k.find((q) => !this.inView(q, p) && q.leg.kind === 'rest');
        if (h) { h.stand = false; h.leg.until = this.time; this.decide(h, p, true); }
      }
    }
  }

  private inView(h: Hunter, p: PlayerPoint): boolean { return d2(h.x, h.z, p.x, p.z) < VIEW * VIEW && this.sees(h.x, h.z); }

  /** No body for h: all four are held, and none by a farther hunter the player cannot see. */
  private bodiesFull(h: Hunter, p: PlayerPoint): boolean {
    let n = 0; const dh = d2(h.x, h.z, p.x, p.z);
    for (const o of this.hunters) {
      if (o === h || !o.body) continue;
      n++;
      if (d2(o.x, o.z, p.x, p.z) > dh && !this.inView(o, p)) return false;
    }
    return n >= MAX_BODIES;
  }

  private advance(h: Hunter, dt: number, p: PlayerPoint): void {
    const L = h.leg;
    if (h.hold > 0 && L.kind !== 'down') { h.hold -= dt; h.speed = 0; h.sx = h.x; h.sz = h.z; L.until += dt; return; }
    if (L.pts) {
      // on the road; one with no body to step into waits short of the player's sight
      const x0 = h.x, z0 = h.z;
      // (out of everyone's sight a hunter is a point and keeps a brisker pace)
      const dp = d2(h.x, h.z, p.x, p.z), wait = !h.body && dp < (BODY + 8) ** 2 && this.bodiesFull(h, p);
      if (wait && dp > (VIEW + 15) ** 2) { h.speed = 0; return; }
      let sp = h.body ? L.speed : Math.max(L.speed, FAR_SPEED);
      if (wait) {
        // too near with no body to take: unseen, it backs off fast whichever way along its road
        // gains distance, or turns off by another way when neither does
        const ahead = this.probe(L, L.d + 2, p), back = this.probe(L, L.d - 2, p);
        if (back > dp && back >= ahead && L.d > 0) sp = -8;
        else if (ahead > dp) sp = 8;
        else if (!h.answering && this.leave(h, p, 'walk')) { h.leg.speed = Math.max(h.leg.speed, FAR_SPEED); return; }
      }
      L.d = Math.max(0, Math.min(L.len, L.d + sp * dt)); this.seek(L, L.d); this.place(h, 0);
      h.speed = Math.hypot(h.x - x0, h.z - z0) / dt;
      if (h.speed > 0.05) h.yaw = Math.atan2(h.x - x0, h.z - z0);
      if (L.d >= L.len - 1e-6) this.arrive(h, p);
      return;
    }
    // at an activity: drift between spots in its circle at a walk, pausing at each
    if (L.kind === 'down') { h.speed = 0; return; }
    // the player is coming and every body is taken by someone nearer: slip away unseen
    if (!h.body && !h.answering && d2(h.x, h.z, p.x, p.z) < (VIEW + 20) ** 2 && this.bodiesFull(h, p) && this.leave(h, p, L.kind)) return;
    const dx = h.sx - h.x, dz = h.sz - h.z, dl = Math.hypot(dx, dz);
    if (dl > 0.05) {
      const s = Math.min(dl, SPEED.walk * 0.8 * dt);
      h.x += (dx / dl) * s; h.z += (dz / dl) * s; h.speed = s / dt; h.yaw = Math.atan2(dx, dz);
    } else {
      h.speed = 0;
      if ((h.sT -= dt) <= 0) {
        // round a fire they keep to a ring, out of the flames; on a hunt anywhere in the camp
        const a = h.rng() * Math.PI * 2, r = L.kind === 'rest' ? L.r * (0.75 + 0.25 * h.rng()) : L.r * Math.sqrt(h.rng());
        h.sx = L.cx + Math.sin(a) * r; h.sz = L.cz + Math.cos(a) * r; h.sT = L.kind === 'rest' ? 20 + h.rng() * 30 : 5 + h.rng() * 9;
        h.stand = false;
        // lane R4-C: at a home's fire: a bench's seat or the board, one keeper to a spot
        const spots = L.kind === 'rest' ? this.homeSpots[L.to] : undefined;
        if (spots?.length) {
          const free = spots.filter((q) => !this.hunters.some((o) => o !== h && o.leg.to === L.to && Math.hypot(o.sx - q[0], o.sz - q[1]) < 0.8));
          const q = free[Math.floor(h.rng() * free.length)];
          if (q) { h.sx = q[0]; h.sz = q[1]; h.stand = q[2]; }
        }
      }
    }
    if (this.time >= L.until) this.decide(h, p);
  }

  /** The end of a walk: begin what it was for. */
  private arrive(h: Hunter, p: PlayerPoint): void {
    const L = h.leg, pl = this.places.find((q) => q.id === L.to);
    h.speed = 0;
    if (L.then === 'answer') { h.leg = this.stay('answer', null, this.time, Infinity); h.leg.cx = L.cx; h.leg.cz = L.cz; h.leg.r = L.r; h.leg.to = L.to; h.sx = h.x; h.sz = h.z; h.sT = 2; return; }
    const dur = L.then === 'rest' ? 45 + h.rng() * 60 : 70 + h.rng() * 90;
    if (pl) { this.stayAt(h, pl, this.time, L.then, dur); return; }
    h.leg = this.stay(L.then, null, this.time, dur); h.leg.cx = L.cx; h.leg.cz = L.cz; h.leg.r = L.r; h.sx = h.x; h.sz = h.z;
    void p;
  }

  /** An activity is over: choose the next place. */
  private decide(h: Hunter, p: PlayerPoint, go = false): void {
    const prev = h.leg.kind;
    // lane R4-C: a keeper stays at home while the home has no more than its fewest
    const keep = HOME_KEEP[h.def.home];
    if (!go && keep && this.atHome(h) && h.leg.kind === 'rest' && this.keepers(h.def.home).length <= keep[0]) { h.leg.until = this.time + 40 + h.rng() * 40; return; }
    h.stand = false;
    if (prev === 'down') { const home = this.fire(h.def.home) ?? this.nearestFire(h.x, h.z); h.hp = h.maxHp * 0.4; if (home) { this.walkTo(h, home, this.time, 'rest'); return; } }
    if (prev === 'answer') { h.answering = ''; }
    let others = 0; for (const o of this.hunters) if (o !== h && this.isEngaged(o, p)) others++;
    let dest: Place | null = null;
    // fewer than three in the player's part: come over; four already: go elsewhere
    if (others < 3) dest = this.isEngaged(h, p) && h.rng() < 0.5 ? this.pickOwn(h, prev, p, false) : this.pickNear(h, p);
    else if (others >= WANT[1] || !this.isEngaged(h, p)) { if (this.leave(h, p, prev)) return; }
    else dest = this.pickOwn(h, prev, p, false);
    if (dest) this.walkTo(h, dest, this.time);
    else h.leg = this.stay('rest', null, this.time, 30 + h.rng() * 30);
  }

  private fits(h: Hunter, c: Place): boolean { return c.kind === 'fire' || (c.level[1] <= h.def.level + 1 && c.level[1] >= h.def.level - 5); }

  /** Count of hunters at or bound for a place. */
  private crowd(pl: Place): number { let n = 0; for (const o of this.hunters) if (o.leg.to === pl.id) n++; return n; }

  private pickNear(h: Hunter, p: PlayerPoint): Place | null {
    const r = NEAR * 0.75, list = this.places.filter((q) => d2(q.x, q.z, p.x, p.z) < r * r && this.fits(h, q) && this.crowd(q) < 2 && q.id !== h.leg.to);
    if (!list.length) return this.nearestFire(p.x, p.z);
    // camps over fires, two to one; the quieter places first
    let best: Place | null = null, bs = -Infinity;
    for (const q of list) { const s = (q.kind === 'camp' ? 2 : 1) - this.crowd(q) + h.rng() * 1.5; if (s > bs) { bs = s; best = q; } }
    return best;
  }

  /** Go about their day outside the player's part, by a way that does not lead through it: never
   *  nearer the player than they are now, nor nearer than NEAR * 0.8. Home first, then their own
   *  choice of camps and fires. False when there is nowhere to go. */
  private leave(h: Hunter, p: PlayerPoint, prev: LegKind): boolean {
    const far = (NEAR + 30) ** 2, home = this.fire(h.def.home);
    const cands = this.places.filter((q) => d2(q.x, q.z, p.x, p.z) > far && this.fits(h, q) && this.crowd(q) < 2 && d2(q.x, q.z, h.x, h.z) < 420 * 420);
    for (let i = cands.length - 1; i > 0; i--) { const j = Math.floor(h.rng() * (i + 1)); [cands[i], cands[j]] = [cands[j], cands[i]]; }
    if (home && cands.includes(home) && (prev === 'hunt' || h.rng() < 0.3)) { cands.splice(cands.indexOf(home), 1); cands.unshift(home); }
    const floor = Math.min(Math.sqrt(d2(h.x, h.z, p.x, p.z)) - 5, NEAR * 0.8);
    let best: { pl: Place; r: { pts: P2[]; len: number }; m: number } | null = null;
    for (const pl of cands.slice(0, 6)) {
      const r = this.route(h.x, h.z, pl.x, pl.z);
      let m = Infinity; for (const q of r.pts) m = Math.min(m, Math.hypot(q[0] - p.x, q[1] - p.z));
      if (!best || m > best.m) best = { pl, r, m };
      if (m >= floor) break;
    }
    if (!best) return false;
    const ride = h.def.rides && best.r.len > 140;
    h.leg = this.walkLeg(best.r, best.pl.id, ride ? SPEED.ride : SPEED.walk, ride, best.pl.x, best.pl.z, best.pl.r, best.pl.kind === 'fire' ? 'rest' : 'hunt');
    return true;
  }


  /** Their own choice: a fire after a hunt (often home), else a camp at their level within a walk.
   *  `far`: not in the player's part (it is full). */
  private pickOwn(h: Hunter, prev: LegKind, p: PlayerPoint, far: boolean): Place | null {
    const ok = (q: Place): boolean => !far || d2(q.x, q.z, p.x, p.z) > (NEAR + 30) ** 2;
    if (prev === 'hunt' && h.rng() < 0.55) {
      const home = this.fire(h.def.home), f = h.rng() < 0.6 && home ? home : this.nearestFire(h.x, h.z);
      if (f && ok(f)) return f;
    }
    const list = this.places.filter((q) => q.kind === 'camp' && this.fits(h, q) && q.id !== h.leg.to && d2(q.x, q.z, h.x, h.z) < 300 * 300 && this.crowd(q) < 2 && ok(q));
    if (!list.length) { const home = this.fire(h.def.home); return home && ok(home) ? home : null; }
    return list[Math.floor(h.rng() * list.length)];
  }

  private isEngaged(h: Hunter, p: PlayerPoint): boolean {
    if (d2(h.x, h.z, p.x, p.z) < NEAR * NEAR) return true;
    const L = h.leg;
    return !!L.pts && d2(L.cx, L.cz, p.x, p.z) < (NEAR * 0.8) ** 2;
  }

  // ---------------------------------------------------------------------------------------------
  /** Hand out the four bodies: nearest first, and only ever gained or given up out of the player's sight. */
  private bodies(p: PlayerPoint): void {
    const cut = this.cutNext; this.cutNext = false;
    const inView = (h: Hunter): boolean => d2(h.x, h.z, p.x, p.z) < VIEW * VIEW && this.sees(h.x, h.z);
    const dist = (h: Hunter): number => d2(h.x, h.z, p.x, p.z);
    let used = 0;
    for (const h of this.hunters) {
      if (!h.body) continue;
      if (dist(h) > BODY * BODY && (cut || !inView(h))) { h.body = false; this.swaps++; } else used++;
    }
    const want = this.hunters.filter((h) => !h.body && dist(h) <= BODY * BODY).sort((a, b) => dist(a) - dist(b));
    for (const h of want) {
      const seen = inView(h);
      if (used < MAX_BODIES) { h.body = true; used++; this.swaps++; if (seen && !cut) { this.pops++; this.onPop?.(h, 'late'); } continue; }
      // full: take the body of a farther one the player cannot see
      let give: Hunter | null = null;
      for (const o of this.hunters) if (o.body && dist(o) > dist(h) && (cut || !inView(o)) && (!give || dist(o) > dist(give))) give = o;
      if (give) { give.body = false; h.body = true; this.swaps += 2; if (seen && !cut) { this.pops++; this.onPop?.(h, 'swap'); } }
      else if (seen && !cut) { this.pops++; this.onPop?.(h, 'none'); }   // in plain sight without a body: counted, should never happen
    }
    // after a cut nobody saw anything: one left without a body near the player is already on its way out
    if (cut) for (const h of this.hunters) {
      if (h.body || h.answering || h.leg.kind === 'down' || dist(h) > (VIEW + 25) ** 2) continue;
      if (!this.leave(h, p, h.leg.kind)) continue;
      const L = h.leg; while (L.d < L.len && dist(h) < (VIEW + 25) ** 2) { L.d = Math.min(L.len, L.d + 2); this.seek(L, L.d); this.place(h, 0); }
    }
  }

  // ---------------------------------------------------------------------------------------------
  private fire(loc: string): Place | null { return this.places.find((q) => q.kind === 'fire' && q.ref === loc) ?? null; }
  private nearestFire(x: number, z: number): Place | null {
    let best: Place | null = null, bd = Infinity;
    for (const q of this.places) if (q.kind === 'fire') { const d = d2(q.x, q.z, x, z); if (d < bd) { bd = d; best = q; } }
    return best;
  }

  private walkTo(h: Hunter, pl: Place, t: number, then?: 'hunt' | 'rest'): void {
    const r = this.route(h.x, h.z, pl.x, pl.z), ride = h.def.rides && r.len > 140;
    h.leg = this.walkLeg(r, pl.id, ride ? SPEED.ride : SPEED.walk, ride, pl.x, pl.z, pl.r, then ?? (pl.kind === 'fire' ? 'rest' : 'hunt'));
    h.leg.t0 = t;
  }

  private walkLeg(r: { pts: P2[]; len: number }, to: string, speed: number, mounted: boolean, cx: number, cz: number, rad: number, then: Leg['then']): Leg {
    return { kind: 'walk', to, t0: this.time, until: Infinity, pts: r.pts, len: r.len, d: 0, seg: 0, segD: 0, speed, mounted, cx, cz, r: rad, then };
  }

  private stay(kind: LegKind, pl: Place | null, t: number, dur: number): Leg {
    return { kind, to: pl?.id ?? '', t0: t, until: t + dur, pts: null, len: 0, d: 0, seg: 0, segD: 0, speed: 0, mounted: false, cx: pl?.x ?? 0, cz: pl?.z ?? 0, r: pl?.r ?? 2, then: 'rest' };
  }

  private stayAt(h: Hunter, pl: Place, t: number, kind?: 'hunt' | 'rest', dur?: number): void {
    const k = kind ?? (pl.kind === 'fire' ? 'rest' : 'hunt');
    h.leg = this.stay(k, pl, t, dur ?? (k === 'rest' ? 45 + h.rng() * 60 : 70 + h.rng() * 90));
    const wait = 1 + h.rng() * 3; h.sx = h.x; h.sz = h.z; h.sT = k === 'rest' ? 0 : wait;   // at a fire: step out of it at once
  }

  /** Move a leg's cursor to distance d along its route. */
  private seek(L: Leg, d: number): void {
    const P = L.pts!;
    if (d < L.segD) { L.seg = 0; L.segD = 0; }
    while (L.seg < P.length - 2) {
      const l = Math.hypot(P[L.seg + 1][0] - P[L.seg][0], P[L.seg + 1][1] - P[L.seg][1]);
      if (L.segD + l >= d) break;
      L.segD += l; L.seg++;
    }
  }

  /** Position on the route at the leg's cursor (plus `ahead` metres). */
  private place(h: Hunter, ahead: number): void {
    const L = h.leg, P = L.pts!;
    if (P.length < 2) { h.x = P[0][0]; h.z = P[0][1]; return; }
    const a = P[L.seg], b = P[L.seg + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, t = Math.max(0, Math.min(1, (L.d + ahead - L.segD) / l));
    h.x = a[0] + (b[0] - a[0]) * t; h.z = a[1] + (b[1] - a[1]) * t;
  }

  /** Squared distance from the player to where a leg's route is at distance d (clamped to the route). */
  private probe(L: Leg, d: number, p: PlayerPoint): number { const r = this.at(L, Math.max(0, Math.min(L.len, d)), p); return r * r; }

  /** Distance from a point to where a leg's route is at distance d. */
  private at(L: Leg, d: number, p: PlayerPoint): number {
    const P = L.pts!; let acc = 0;
    for (let i = 1; i < P.length; i++) {
      const l = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
      if (acc + l >= d) { const t = (d - acc) / (l || 1); return Math.hypot(P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t - p.x, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t - p.z); }
      acc += l;
    }
    const e = P[P.length - 1]; return Math.hypot(e[0] - p.x, e[1] - p.z);
  }
}
