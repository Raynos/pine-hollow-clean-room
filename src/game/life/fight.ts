// The lodge's hunters fight and are helped. Each hunter with a body who is hunting at a camp, answering
// a happening, or set upon, picks an animal they may shoot (./claims.ts: never the player's kill),
// raises their weapon, and fires at a hunter's pace through the sim's own damage path
// (EnemySim.damage with `by`). Their kills count for nobody's quest, xp or loot. Animals turn on whoever
// hurt them most (the sim's `foe` hook). A hunter brought to nothing sits wounded until the player
// helps them up with the interact key, for a thank-you and a few coins.
// Drawn here, for the lead to restyle: the tracer or arrow streak (fx.tracerLine) and the muzzle flash.
// Lane N: the enemies' shots meet the hunters (./volley.ts), and a hunt beyond the player's sight is
// settled by rule (./farfight.ts).
import * as THREE from 'three';
import type { EnemySim } from '../ai/sim';
import type { Enemy, FoeTarget } from '../ai/types';
import type { EventBus } from '../events';
import type { Game } from '../game';
import type { Fx } from '../../fx/fx';
import { audio } from '../../audio/audio';
import type { SfxId } from '../../audio/types';
import { CAMPS, QUESTS, WEAPONS } from '../data';
import type { CampDef } from '../types';
import type { WeaponId } from '../types';
import { Claims, PLAYER } from './claims';
import type { Hunter, HunterSim } from './hunters';
import type { Crowd } from './crowd';
import { Volley, type Shield } from './volley';
import { FarFights, type FarHunter } from './farfight';

/** How far each weapon reaches for a hunter, its time between shots, and a damage factor. */
const ARMS: Record<string, { range: number; every: number; k: number; arrow: boolean }> = {
  rifle: { range: 42, every: 2.5, k: 1, arrow: false },
  lever: { range: 40, every: 2.1, k: 1, arrow: false },
  revolver: { range: 24, every: 1.7, k: 0.72, arrow: false },
  bow: { range: 30, every: 2.6, k: 0.95, arrow: true },
  crossbow: { range: 32, every: 3.3, k: 1.35, arrow: true },
};
const ARM0 = ARMS.rifle;
/** A hunter's hit: a third of the animal's full health (less if it outranks them), four shots in five
 *  land. So one hunter takes a wolf down in about nine seconds; the player, with any gun, in two or
 *  three. The player stays the one who clears a camp; the hunters help. */
export const hunterHit = (level: number, weapon: string, e: { maxHp: number; level: number }): number =>
  e.maxHp * 0.34 * (ARMS[weapon] ?? ARM0).k * Math.min(1, Math.pow(1.13, level - e.level));
const AIM = 0.9, HIT = 0.8, SAFE_STOP = true;

interface Fighter {
  h: Hunter;
  /** what enemy shots meet (./volley.ts): the body's capsule */
  shield: Shield;
  foe: FoeTarget & { pos: THREE.Vector3 };
  target: Enemy | null;
  aimT: number; coolT: number; calm: number;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();
const CAMP_BY_ID = new Map(CAMPS.map((c) => [c.id, c]));
const matchId = (spec: string | string[], id: string | undefined): boolean => !!id && (Array.isArray(spec) ? spec.includes(id) : spec === id);

export interface FightDeps {
  sim: EnemySim; bus: EventBus; game: Game; fx: Fx;
  los(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean;
}

export class Fight {
  readonly claims = new Claims();
  private readonly f = new Map<string, Fighter>();
  private wanted: { enemy: string | string[]; zone?: string; camp?: string }[] = [];
  private wantT = 0; private purgeT = 0;
  private readonly offs: (() => void)[] = [];
  /** the down hunter the player stands by, if any (for the interact prompt) */
  near: Hunter | null = null;
  /** lane N: enemy shots against the hunters, and hunts settled by rule out of sight */
  readonly volley = new Volley();
  readonly far = new FarFights();
  private time = 0; private payT = 0;
  private readonly shields: Shield[] = [];
  private readonly fh: FarHunter = { id: '', level: 1, weapon: 'rifle', hp: 1, maxHp: 1 };

  constructor(private readonly hs: HunterSim, private readonly crowd: Crowd, private readonly d: FightDeps) {
    for (const h of hs.hunters) {
      const pos = new THREE.Vector3(h.x, 0, h.z);
      const fi: Fighter = { h, target: null, aimT: 0, coolT: 0, calm: 99, foe: { pos, radius: 0.35, height: 1.75, sinceShot: 99, hurt: (n, _from, enemy) => this.hurt(fi, n, enemy) },
        // what enemy shots meet: the body's capsule, where fi.foe.pos is (copied from the body each frame)
        shield: { id: h.def.id, get x() { return pos.x; }, get y() { return pos.y; }, get z() { return pos.z; }, r: 0.35, h: 1.75, hurt: (n, _from, enemy) => this.hurt(fi, n, enemy) } };
      this.f.set(h.def.id, fi);
    }
    this.crowd.shotTarget=h=>h.answering&&h.answering===this.helpCamp&&this.helpTarget?.hp ? this.helpTarget.pos : undefined;
    // every hit on an enemy, the player's and the hunters', goes on its tally
    this.offs.push(d.bus.on('enemyHit', ({ enemyId, info }) => { if (info.damage <= 0) return;
      this.claims.hit(enemyId, info.by ?? PLAYER, info.damage);
      if (info.by) return;
      const e=d.sim.enemies.find(e=>e.id===enemyId);
      if(!e?.camp?.startsWith('c_')||!['stillwater','ashridge'].includes(e.def.zone))return;
      if(e.camp===this.helpCamp){this.helpTarget=e;this.helpUntil=this.time+12;return;}
      if(this.helpCamp||this.time<this.helpAgain)return;
      this.helpAgain=this.time+5;
      const helpers=hs.assist(e.camp,this.px,this.pz,e.pos.x,e.pos.z);
      if(helpers.length){this.helpCamp=e.camp;this.helpTarget=e;this.helpUntil=this.time+22;
        d.bus.emit('campAssist',{camp:e.camp,helpers});} }));
    this.offs.push(d.bus.on('enemyKilled', ({ enemyId }) => this.claims.forget(enemyId)));
    // lane F hook in src/game/ai/sim.ts: an enemy fights the hunter who hurt it most
    d.sim.foe = (e) => this.foeOf(e);
  }

  dispose(): void { for (const o of this.offs) o(); this.offs.length = 0; if (this.d.sim.foe) this.d.sim.foe = null; }

  /** Is this enemy one an open quest objective of the player's wants killed? */
  quest(e: Enemy): boolean {
    for (const o of this.wanted) {
      if (o.zone && o.zone !== e.def.zone) continue;
      if (o.camp && o.camp !== e.camp) continue;
      if (matchId(o.enemy, e.def.id) || matchId(o.enemy, e.elite?.id) || matchId(o.enemy, e.boss?.id)) return true;
    }
    return false;
  }

  private refreshWanted(): void {
    const q = this.d.game.quests, out: typeof this.wanted = [];
    for (const id of q.active()) {
      // the open kills of the step in hand, and every kill of the steps still to come (a hunter
      // who clears a camp before the player's step opens leaves the player waiting for it to refill)
      const def = QUESTS[id], at = q.stepIndex(id);
      if (!def) continue;
      for (let k = at; k < def.steps.length; k++) def.steps[k].objectives.forEach((o, i) => { if (o.kind === 'kill' && (k > at || q.objectiveOpen(id, i))) out.push({ enemy: o.enemy, zone: o.zone, camp: o.camp }); });
    }
    this.wanted = out;
  }

  private foeOf(e: Enemy): FoeTarget | null {
    const top = this.claims.top(e.id);
    if (top === PLAYER) return null;
    if (top) { const fi = this.f.get(top); return fi && this.able(fi) ? fi.foe : null; }
    // nobody has hurt it yet: a roused animal goes for whoever is nearer, the player or a hunter in the fight
    if (!e.aggro || this.quest(e)) return null;   // the player's quarry stays on the player
    const pd = this.playerD(e);
    let best: Fighter | null = null, bd = Math.min(18, pd * 0.7);
    for (const fi of this.f.values()) {
      if (!this.able(fi) || !fi.target) continue;
      const dd = Math.hypot(fi.foe.pos.x - e.pos.x, fi.foe.pos.z - e.pos.z);
      if (dd < bd) { bd = dd; best = fi; }
    }
    return best ? best.foe : null;
  }
  private helpCamp = ''; private helpTarget?:Enemy; private helpUntil = 0; private helpAgain = 0;
  private px = 0; private pz = 0;
  private playerD(e: Enemy): number { return Math.hypot(this.px - e.pos.x, this.pz - e.pos.z); }

  /** A hunter who can be fought: drawn, on their feet, off any safe ground. */
  private able(fi: Fighter): boolean {
    const b = this.crowd.body(fi.h.def.id);
    return !!b?.shown && fi.h.body && fi.h.leg.kind !== 'down' && !(b.seated);
  }

  private hurt(fi: Fighter, n: number, enemy: string): void {
    const h = fi.h;
    if (h.leg.kind === 'down') return;
    h.hp -= n; fi.calm = 0; h.hold = Math.max(h.hold, 4);
    if (h.hp > 0) return;
    this.hs.fell(h); fi.target = null;
    const b = this.crowd.body(h.def.id); if (b) b.aim = null;
    this.d.bus.emit('hunterDown', { id: h.def.id, pos: { x: fi.foe.pos.x, y: fi.foe.pos.y, z: fi.foe.pos.z } });
    this.d.bus.emit('toast', { text: `${h.def.name} is down. Help them up.`, kind: 'warn' });
    void enemy;
  }

  /** Per frame, after the hunters and their bodies moved. */
  update(dt: number, feet: THREE.Vector3): void {
    if(this.helpCamp && this.time>=this.helpUntil){
      this.hs.release(this.helpCamp);this.helpCamp='';this.helpAgain=this.time+25;
    }
    this.px = feet.x; this.pz = feet.z; this.time += dt;
    const shields = this.shields; shields.length = 0;
    if ((this.wantT -= dt) <= 0) { this.wantT = 1; this.refreshWanted(); }
    if ((this.purgeT -= dt) <= 0) { this.purgeT = 5; this.purge(); }
    this.near = null;
    let nd = 2.4;
    for (const fi of this.f.values()) {
      const h = fi.h, b = this.crowd.body(h.def.id);
      fi.calm += dt; fi.foe.sinceShot += dt;
      // out of a fight a while, a hunter's wounds close
      if (fi.calm > 10 && h.leg.kind !== 'down' && h.hp < h.maxHp) h.hp = Math.min(h.maxHp, h.hp + h.maxHp * 0.03 * dt);
      if (!b?.shown || !h.body) { fi.target = null; if (b) b.aim = null; this.farHunt(fi, dt); continue; }
      this.far.stop(h.def.id);
      fi.foe.pos.copy(b.pos);
      if (h.leg.kind === 'down') {
        const dd = Math.hypot(b.pos.x - feet.x, b.pos.z - feet.z);
        if (dd < nd && Math.abs(b.pos.y - feet.y) < 2) { nd = dd; this.near = h; }
        continue;
      }
      shields.push(fi.shield);
      this.fight(fi, dt, b);
    }
    // the sim moved its shots this frame (it updates before life): those that meet a hunter stop there
    this.volley.update(dt, this.d.sim, shields);
    if ((this.payT -= dt) <= 0) { this.payT = 0.5; this.payOwed(); }
  }

  /** A camp one of the player's open kills wants: the far rule leaves it to the player. */
  private questCamp(c: CampDef): boolean {
    for (const o of this.wanted) {
      if (o.camp && o.camp !== c.id) continue;
      if (o.zone && o.zone !== c.zone) continue;
      if (c.enemies.some((en) => matchId(o.enemy, en.def))) return true;
    }
    return false;
  }

  /** A hunter with no body: a hunt at a camp out there goes on by rule (./farfight.ts). */
  private farHunt(fi: Fighter, dt: number): void {
    const h = fi.h, c = h.leg.kind === 'hunt' && h.leg.to.startsWith('camp:') ? CAMP_BY_ID.get(h.leg.to.slice(5)) : undefined;
    if (!c) { this.far.stop(h.def.id); return; }
    const f = this.fh; f.id = h.def.id; f.level = h.def.level; f.weapon = h.def.weapon; f.hp = h.hp; f.maxHp = h.maxHp;
    const r = this.far.step(dt, this.time, f, { id: c.id, n: c.enemies.reduce((n, en) => n + en.count, 0), level: c.level, respawn: c.respawn }, this.questCamp(c));
    h.hp = f.hp;
    if (r) fi.calm = 0;
    if (r !== 'fell') return;
    this.hs.fell(h);
    this.d.bus.emit('hunterDown', { id: h.def.id, pos: { x: h.x, y: 0, z: h.z } });
  }

  /** Animals the far rule took, owed by a camp that has filled: out of the sim, out of sight. */
  private payOwed(): void { this.far.payOut(this.d.sim, this.time, this.px, this.pz); }

  private fight(fi: Fighter, dt: number, b: NonNullable<ReturnType<Crowd['body']>>): void {
    const h = fi.h, arm = ARMS[h.def.weapon] ?? ARM0;
    const busy = h.leg.kind === 'hunt' || h.leg.kind === 'answer' || fi.calm < 6;
    if (b.seated || (h.leg.kind === 'walk' && !busy)) { this.drop(fi, b); return; }
    if (SAFE_STOP && this.d.sim.safeAt(b.pos.x, b.pos.y, b.pos.z) && fi.calm > 6) { this.drop(fi, b); return; }
    // keep the target while it may still be shot and is in reach; else pick the best one
    const t = fi.target;
    if (!t || !this.shootable(fi, t, arm.range * 1.15)) {
      fi.target = this.pick(fi, arm.range, busy);
      fi.aimT = 0;
      if (!fi.target) { this.drop(fi, b); return; }
    }
    const e = fi.target!;
    const ey = e.pos.y + e.def.height * e.scale * 0.6;
    b.aim = b.aim ?? { x: 0, y: 0, z: 0 };
    b.aim.x = e.pos.x; b.aim.y = ey; b.aim.z = e.pos.z;
    h.hold = Math.max(h.hold, 1.5);
    fi.aimT += dt; fi.coolT -= dt;
    if (fi.aimT < AIM || fi.coolT > 0) return;
    fi.coolT = arm.every * (0.85 + h.rng() * 0.3);
    this.shoot(fi, e, ey, arm.arrow);
  }

  private drop(fi: Fighter, b: { aim: { x: number; y: number; z: number } | null }): void { fi.target = null; b.aim = null; fi.aimT = 0; }

  private shootable(fi: Fighter, e: Enemy, range: number): boolean {
    if (e.hp <= 0 || e.state === 'dying' || e.state === 'dead' || e.boss || e.elite) return false;
    if (this.d.sim.enemies.indexOf(e) < 0) return false;
    const p = fi.foe.pos, dd = Math.hypot(e.pos.x - p.x, e.pos.z - p.z);
    if (dd > range) return false;
    if (this.helpCamp && fi.h.answering===this.helpCamp && (e===this.helpTarget || e.camp!==this.helpCamp || this.quest(e))) return false;
    if (!this.claims.mayShoot(fi.h.def.id, e.id, this.quest(e))) return false;
    return this.d.los(p.x, p.y + 1.45, p.z, e.pos.x, e.pos.y + e.def.height * e.scale * 0.6, e.pos.z);
  }

  private pick(fi: Fighter, range: number, busy: boolean): Enemy | null {
    let best: Enemy | null = null, bs = Infinity;
    const id = fi.h.def.id, p = fi.foe.pos;
    for (const e of this.d.sim.enemies) {
      const mine = this.claims.top(e.id) === id;
      // an animal on the hunter is always theirs to answer; else only when out hunting or in a fight
      if (!mine && !busy) continue;
      if (!mine && !e.aggro && fi.h.leg.kind !== 'hunt' && fi.h.leg.kind !== 'answer') continue;
      if (!this.shootable(fi, e, range)) continue;
      const s = Math.hypot(e.pos.x - p.x, e.pos.z - p.z) - (mine ? 20 : 0) - (this.claims.harm(e.id, id) > 0 ? 10 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  private shoot(fi: Fighter, e: Enemy, ey: number, arrow: boolean): void {
    const h = fi.h, p = fi.foe.pos, w = h.def.weapon as WeaponId;
    _a.set(p.x, p.y + 1.42, p.z);
    _d.set(e.pos.x - p.x, ey - _a.y, e.pos.z - p.z).normalize();
    _a.addScaledVector(_d, 0.5);
    const hit = h.rng() < HIT;
    _b.set(e.pos.x, ey, e.pos.z);
    // a miss goes past, a little wide
    if (!hit) { _b.addScaledVector(_d, 6); _b.x += (h.rng() - 0.5) * 2.5; _b.y += (h.rng() - 0.2) * 1.5; _b.z += (h.rng() - 0.5) * 2.5; }
    if (arrow) this.d.fx.tracerLine(_a, _b, 0.75, 0.62, 0.45, 0.018, 55, 1.4);
    else { this.d.fx.tracerLine(_a, _b, 1.6, 1.25, 0.8, 0.022, 380, 9); this.d.fx.muzzle(_a, _d, 0.7, [3, 2, 0.9], false, 0.6); }
    const sfx = WEAPONS[w]?.sfx.fire;
    if (sfx) audio.play(sfx as SfxId, { pos: { x: p.x, y: p.y + 1.4, z: p.z }, volume: 0.55, pitch: 0.94 + h.rng() * 0.1 });
    this.d.bus.emit('hunterShot', { id: h.def.id, weapon: w, pos: { x: p.x, y: p.y + 1.4, z: p.z } });
    fi.foe.sinceShot = 0; fi.calm = 0;
    if (!hit) return;
    const amount = hunterHit(h.def.level, w, e);
    const forPlayer = amount >= e.hp && this.claims.credit(e.id, h.def.id, amount) === null;
    this.d.sim.damage(e, amount, { weapon: w, crit: false, part: 'body', point: { x: e.pos.x, y: ey, z: e.pos.z }, dir: { x: _d.x, y: _d.y, z: _d.z }, stagger: 0.25, by: h.def.id, forPlayer });
  }

  private purge(): void {
    const live = new Set(this.d.sim.enemies.map((e) => e.id));
    for (const id of this.claims.ids()) if (!live.has(id)) this.claims.forget(id);
  }

  /** The interact prompt by a wounded hunter, if any. */
  get prompt(): string | null { return this.near ? `Help ${this.near.def.name.split(' ')[0]} up` : null; }

  /** The player helps the wounded hunter up: a thank-you and a few coins. True if there was one. */
  use(): boolean {
    const h = this.near; if (!h) return false;
    this.hs.helped(h); this.near = null;
    const fi = this.f.get(h.def.id)!;
    fi.calm = 0;
    const coins = 3 + h.def.level * 2;
    const pos = { x: fi.foe.pos.x, y: fi.foe.pos.y, z: fi.foe.pos.z };
    this.d.bus.emit('hunterHelped', { id: h.def.id, pos });
    this.d.bus.emit('toast', { text: `${h.def.name}: "${THANKS[(h.rng() * THANKS.length) | 0]}"`, kind: 'good' });
    this.d.game.player.addCoins(coins);   // the HUD says "+n silver"
    return true;
  }
}

const THANKS = [
  'Thank you. I owe you a drink at the lodge.',
  'That was close. Thanks for the hand.',
  'Good of you to stop. Take this for your trouble.',
  'I will not forget it. Mind the brush out there.',
];
