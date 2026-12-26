// The fight, heard: creature voices, wind-up cues, impacts by surface, hit feedback, the player's
// hurt and heartbeat, and the threat level the music reads. Listens to the game bus and is fed
// the live enemy list once a frame by audio.watch() (one call in main.ts).
import type { EventBus } from '../game/events';
import type { AttackDef, EnemyDef, HitInfo, Vec3 } from '../game/types';
import type { Enemy } from '../game/ai/types';
import { ENEMIES } from '../game/data/enemies';
import { creaturePitch } from './sfx-creatures';
import type { Creature, SfxId } from './types';

/** the engine calls this module needs */
export interface CombatOut {
  play(id: SfxId, opts?: { pos?: Vec3; volume?: number; pitch?: number; delay?: number; len?: number }): void;
  listenerPos(): Vec3;
  setThreat(threat: number): void;
}

/** which wind-up cue an attack kind gives */
export function cueOf(kind: AttackDef['kind']): SfxId {
  switch (kind) {
    case 'melee': case 'lunge': return 'windup_melee';
    case 'charge': case 'dive': return 'windup_charge';
    case 'shot': case 'burst': case 'lob': case 'beam': return 'windup_ranged';
    default: return 'windup_slam'; // slam, nova, summon
  }
}

/** what a bullet sounds like going into this creature */
export function surfaceOf(a: Creature): SfxId {
  switch (a) {
    case 'treant': case 'sentinel': return 'bullet_hit_bark';
    case 'automaton': case 'engine': return 'bullet_hit_metal';
    case 'wisp': return 'bullet_hit_spirit';
    default: return 'bullet_hit_flesh';
  }
}

/** attack sounds from the data that are effects (guns, bursts), not voices: these still play */
const EFFECT_IDS: ReadonlySet<string> = new Set([
  'lever_fire', 'pistol_fire', 'revolver_fire', 'dwarven_fire', 'dwarven_vent', 'construct_charge',
  'wisp_burst', 'elven_charge', 'arrow_fly', 'boss_slam', 'boss_phase',
]);

interface Memo { state: string; atk: string; nextIdle: number; lastHurt: number; seen: number }

const BOW = new Set(['bow', 'crossbow', 'starstring']);
const IDLE = new Set(['idle', 'wander']);
const BUSY = new Set(['windup', 'attack', 'recover']);
const HOT = new Set(['alert', 'chase', 'strafe', 'flee', 'stagger']);

export class CombatAudio {
  private memo = new Map<number, Memo>();
  private now = 0;
  private frame = 0;
  private nextIdleAny = 0;
  private lastPack = -99;
  private lastHurtTaken = -99;
  private heart = 0;
  private hp = 1;
  private maxHp = 100;

  /** unsubscribers for the bus handlers */
  private offs: (() => void)[] = [];
  dispose(): void { for (const off of this.offs) off(); this.offs = []; }

  constructor(private out: CombatOut, bus: EventBus) {
    this.offs.push(bus.on('enemyHit', ({ enemyId, info }) => this.onHit(enemyId, info)));
    this.offs.push(bus.on('enemyKilled', ({ def, pos, boss }) => {
      if (boss==='bs_king') {
        this.out.play('horn_elven',{pos,volume:0.68,pitch:0.78});
        return;
      }
      const a = archOf(def);
      if (a) this.out.play(`${a}_death`, { pos, pitch: rnd(0.95, 1.05) });
      this.out.play('enemy_death_dissolve', { pos, volume: 0.45 });
    }));
    this.offs.push(bus.on('enemyAlert', ({ def, pos }) => {
      const d = ENEMIES[def];
      const a = archOf(def);
      if (a) this.out.play(`${a}_alert`, { pos, pitch: rnd(0.93, 1.07) });
      // a pack that has seen you howls, once in a while, from where it stands
      if (d?.behavior === 'pack' && this.now - this.lastPack > 25) { this.lastPack = this.now; this.out.play('wolf_pack_howl', { pos, delay: 0.6 }); }
    }));
    this.offs.push(bus.on('enemyAttack', ({ def, attack, pos }) => {
      const d = ENEMIES[def];
      const a = archOf(def);
      const at = d?.attacks.find((x) => x.id === attack);
      if (a) this.out.play(`${a}_attack`, { pos, pitch: rnd(0.94, 1.06) });
      if (!at) return;
      if (at.sfx && EFFECT_IDS.has(at.sfx)) this.out.play(at.sfx as SfxId, { pos, volume: 0.9 });
      else if (at.kind === 'slam' || at.kind === 'nova') this.out.play('slam_impact', { pos, pitch: a ? creaturePitch(a) : 1 });
      else if (at.kind === 'charge' || at.kind === 'dive') this.out.play('charge_rush', { pos });
      else if (at.kind === 'melee' || at.kind === 'lunge') this.out.play('claw_swipe', { pos });
    }));
    this.offs.push(bus.on('playerHurt', ({ amount }) => {
      this.lastHurtTaken = this.now;
      if (amount / Math.max(1, this.maxHp) >= 0.18) this.out.play('hurt_heavy');
    }));
  }

  private onHit(id: number, info: HitInfo): void {
    const m = this.memo.get(id);
    const e = this.live.get(id);
    const a = e ? (e.def.archetype as Creature) : null;
    const pos = info.pos;
    // the impact, where it lands
    const surf = a ? surfaceOf(a) : 'bullet_hit_flesh';
    this.out.play(surf === 'bullet_hit_flesh' && BOW.has(info.weapon) ? 'arrow_hit_flesh' : surf, { pos, volume: 0.75 });
    if (info.crit && info.damage > 0) this.out.play('impact_crit', { pos, volume: 0.8 });
    // the confirmation, in your ear
    if (!info.by) this.out.play(info.damage <= 0 ? 'hit_armor' : info.killed ? 'hit_kill' : info.crit ? 'hit_crit' : 'hit_confirm');
    // the creature answers
    if (a && m && !info.killed && info.damage > 0 && this.now - m.lastHurt > 0.6 && Math.random() < 0.55) {
      m.lastHurt = this.now;
      this.out.play(`${a}_hurt`, { pos, volume: 0.8, pitch: rnd(0.95, 1.1) });
    }
  }

  private live = new Map<number, Enemy>();

  update(dt: number, enemies: readonly Enemy[], hp: number, maxHp: number): void {
    this.now += dt;
    this.frame++;
    this.hp = maxHp > 0 ? hp / maxHp : 1;
    this.maxHp = maxHp;
    const L = this.out.listenerPos();
    let threat = 0;
    this.live.clear();
    for (const e of enemies) {
      this.live.set(e.id, e);
      let m = this.memo.get(e.id);
      if (!m) { m = { state: e.state, atk: '', nextIdle: this.now + rnd(2, 10), lastHurt: -9, seen: 0 }; this.memo.set(e.id, m); }
      m.seen = this.frame;
      const a = e.def.archetype as Creature;
      const d = Math.hypot(e.pos.x - L.x, e.pos.y - L.y, e.pos.z - L.z);
      // the wind-up: starts with the telegraph, stretched to land as the attack does
      const atk = e.attack?.id ?? '';
      if (e.state === 'windup' && (m.state !== 'windup' || m.atk !== atk) && e.attack && d < 70) {
        const pos = { x: e.pos.x, y: e.pos.y + e.def.height * e.scale * 0.6, z: e.pos.z };
        this.out.play(cueOf(e.attack.kind), { pos, len: Math.max(0.2, e.stateDur - e.stateTime), pitch: creaturePitch(a) * (e.boss ? 0.85 : 1) });
      }
      m.state = e.state; m.atk = atk;
      // idle voices, now and then, near enough to hear
      if (IDLE.has(e.state) && d < 32 && this.now > m.nextIdle && this.now > this.nextIdleAny) {
        m.nextIdle = this.now + rnd(7, 15); this.nextIdleAny = this.now + 1.2;
        this.out.play(`${a}_idle`, { pos: e.pos, pitch: rnd(0.92, 1.08) });
      }
      // threat: aggro creatures near you, more when they are mid-attack; bosses are always a fight
      if (e.aggro && e.state !== 'dying' && e.state !== 'dead' && e.state !== 'return') {
        const near = d < 14 ? 1 : d > 42 ? 0 : 1 - (d - 14) / 28;
        threat += near * (BUSY.has(e.state) ? 1.5 : HOT.has(e.state) ? 1 : 0.5) * (e.def.archetype === 'bear' || e.elite ? 1.6 : 1);
        if (e.boss) threat += 3;
      }
    }
    for (const [id, m] of this.memo) if (m.seen !== this.frame) this.memo.delete(id);
    if (this.now - this.lastHurtTaken < 5) threat += 1.5;
    this.out.setThreat(threat);
    // the heartbeat bed under a quarter of health and a little more: faster and louder as it falls
    const low = 0.35;
    if (this.hp > 0 && this.hp < low) {
      this.heart -= dt;
      if (this.heart <= 0) {
        const k = this.hp / low;
        this.heart = 0.55 + 0.4 * k;
        this.out.play('heartbeat', { volume: 0.55 + (1 - k) * 0.45 });
      }
    } else this.heart = 0;
  }
}

function archOf(def: string): Creature | null {
  const d: EnemyDef | undefined = ENEMIES[def];
  return d ? (d.archetype as Creature) : null;
}

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
