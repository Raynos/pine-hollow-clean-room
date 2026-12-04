// Tunables for the enemy sim: per-archetype locomotion feel and global combat pacing.
import type { Archetype, AttackDef } from '../types';

export interface Motion {
  /** max yaw rate, rad/s */
  turn: number;
  /** planar acceleration, m/s² */
  accel: number;
  /** true: moves in any direction while facing its target (bipeds, floaters); false: moves where it faces (beasts) */
  strafes: boolean;
  /** weak point sits forward of the capsule axis by this fraction of the radius (heads of quadrupeds) */
  headFwd: number;
  /**
   * The drawn body at scale 1, metres from the sim's centre: how far it reaches ahead at the peak of
   * its strike pose (a wolf's muzzle as it bites), how far behind (the tail), and half its width.
   * Measured from the rigs (src/world/rigs.ts, beasts.ts, personrig.ts) through every pose; the sim's
   * capsule radius is much smaller than a long beast (a wolf: 0.45 against a muzzle 1.3 m ahead).
   */
  body: Body;
  /**
   * Lane U: the drawn head at scale 1, metres from the sim's centre: how far ahead and how high its
   * middle is (the middle of the vertices skinned to the rig's head bone and its children, idle pose,
   * src/world/rigs.ts, beasts.ts). A weak point on the head (WEAK_ON_HEAD) is put here; a beast's
   * capsule radius times headFwd fell half a head short (a wolf's 0.41 m against its head at 0.84 m).
   */
  head?: { fwd: number; up: number };
  /** Centre of the head in a held attack pose, in unscaled rig metres. */
  attackHead?: { fwd:number; up:number };
  windupHead?: { fwd:number; up:number };
  /** Lane U: a boss of this kind is built this many times larger by its rig (the Tarnmother: a crawler at 2.4) */
  bossK?: number;
}
export interface Body { front: number; back: number; half: number }
/** Lane U: weak points that are on the head, and so sit on Motion.head (cores and hearts stay where they are). */
export const WEAK_ON_HEAD: ReadonlySet<string> = new Set(['head', 'eye cluster', 'antler crown']);

export const MOTION: Record<Archetype, Motion> = {
  wolf: { turn: 7.5, accel: 20, strafes: false, headFwd: 0.9, body: { front: 1.3, back: 1.1, half: 0.21 }, head: { fwd: 0.84, up: 0.77 } },
  boar: { turn: 2.6, accel: 11, strafes: false, headFwd: 0.9, body: { front: 1.37, back: 0.9, half: 0.25 }, head: { fwd: 0.74, up: 0.39 } },
  bear: { turn: 2.2, accel: 7, strafes: false, headFwd: 0.8, body: { front: 1.54, back: 1.1, half: 0.42 }, head: { fwd: 0.98, up: 0.76 } },
  stag: { turn: 4.5, accel: 13, strafes: false, headFwd: 0.8, body: { front: 1.64, back: 1.0, half: 0.5 }, head: { fwd: 0.97, up: 1.64 } },
  human: { turn: 6, accel: 11, strafes: true, headFwd: 0, body: { front: 0.6, back: 0.34, half: 0.35 } },
  crawler: { turn: 9, accel: 26, strafes: false, headFwd: 0.7, body: { front: 1.1, back: 1.15, half: 0.94 }, head: { fwd: 0.36, up: 0.29 }, bossK: 2.4 },
  bat: { turn: 5.5, accel: 15, strafes: true, headFwd: 0, body: { front: 0.5, back: 0.5, half: 0.5 }, head: { fwd: 0.23, up: 0.07 } },
  owl: { turn: 3.5, accel: 11, strafes: false, headFwd: 0.3, body: { front: 0.6, back: 0.6, half: 0.6 }, head: { fwd: 0.56, up: 0.18 }, attackHead: { fwd: 0.456, up: -0.181 }, windupHead: { fwd: .395, up: .408 } },
  automaton: { turn: 3, accel: 7, strafes: true, headFwd: 0, body: { front: 0.77, back: 0.74, half: 0.54 } },
  sentinel: { turn: 3.5, accel: 10, strafes: true, headFwd: 0, body: { front: 1.21, back: 0.73, half: 0.4 } },
  wisp: { turn: 6, accel: 13, strafes: true, headFwd: 0, body: { front: 0.4, back: 0.4, half: 0.4 } },
  treant: { turn: 1.4, accel: 4.5, strafes: false, headFwd: 0.2, body: { front: 1.61, back: 1.39, half: 1.22 } },
  engine: { turn: 1.2, accel: 4, strafes: false, headFwd: 0.3, body: { front: 1.66, back: 1.8, half: 1.59 } },
  king: { turn: 3, accel: 9, strafes: true, headFwd: 0, body: { front: 2.16, back: 1.55, half: 1.12 } },
};

export const SIM = {
  populateDist: 110,
  despawnDist: 150,
  /** nothing (re)appears closer than this to the hunter (measured at the spawn point; bosses excepted) */
  respawnMinDist: 26,
  lodDist: 70,
  lodStep: 0.2,
  maxDt: 0.1,
  /** perception checks per second while not aggro */
  senseHz: 4,
  /** within this the player is always noticed (no LOS needed) */
  closeSense: 6,
  crouchMult: 0.65,
  /** extra aggro radius right after the player fires, fading over `gunfireFade` s */
  gunfireBoost: 0.8,
  gunfireFade: 4,
  alertDelay: [0.2, 0.8] as [number, number],
  /** flyers: the most the floor under them may change in one step */
  maxStep: 1.2,
  /** walkers: step height for a wolf; scales with the square root of body height, clamped */
  stepWolf: 0.45,
  stepMin: 0.3,
  stepMax: 0.6,
  /** walkers: gap kept to walls by the body sweep */
  skin: 0.04,
  /** walkers: deepest drop they will walk off (a deck edge or a cliff is a wall) */
  maxDrop: 2.5,
  /** walkers: the most the feet move up or down in one tick (no pops) */
  maxDy: 0.45,
  /** walkers: how fast the feet ease up a step, m/s */
  riseRate: 3,
  /** a slot holder that cannot reach the hunter this long goes home on guard */
  cantReach: 3,
  /** ...and does not notice them again for this long (nor while they stay up out of reach) */
  guardTime: 10,
  deepWater: 0.8,
  stuckTime: 1,
  /** a detour lasts at least this long, then ends as soon as the way to the goal is open */
  detourTime: 1.5,
  /** wall following gives up (and tries the other side next time) after this long */
  detourMax: 15,
  detourDist: 40,
  /** aggro is dropped after this long without seeing the player */
  loseSight: 15,
  /** attack slots (slots.ts) cap the attackers; after an attack a holder rests this long before the next while others wait */
  tokenRest: [1.0, 2.2] as [number, number],
  commitTimeout: 4,
  staggerMax: 1,
  staggerDecay: 0.35,
  staggerDur: [0.5, 0.9] as [number, number],
  dyingDur: 1.5,
  hitFlashDecay: 8,
  maxShots: 160,
  maxTelegraphs: 64,
  returnHeal: 0.5,
  /**
   * Seconds a boss waits with the hunter out of its fight (beyond its leash, or unseen) before it
   * dismisses its adds and walks home. It never heals: its wounds and the phase it reached are kept
   * however the fight ends, so walking away buys nothing but the hunter's own breath. While the hunter
   * is beyond the leash the boss takes no damage, so it cannot be shot from where it cannot answer;
   * a short step out does not clear its adds. The hunter falling ends the fight at once (same rule).
   */
  bossOut: 30,
  /**
   * A boss or a legend whose gun wants more room than the hunter gives it backs off while that wins
   * ground; once this many seconds pass without cornerGain metres won (a small deck, a rail, a wall,
   * a hunter who keeps on its heels) it stands and shoots from where it is, and gives up a lob
   * (Garrick Vane on the lookout's top deck, tests/bosses.test.mjs).
   */
  cornerT: 0.6,
  /** lane U: the circle a boss walks between attacks, metres from the hunter (shrunk to fit its ground: EnemySim.fitOrbit) */
  bossOrbit: 7,
  /** lane U: metres of ground a boss's circle keeps past its body before the edge of its deck */
  orbitRoom: 0.5,
  cornerGain: 0.4,
  /**
   * Lane R4-B ("adds", docs/REVIEW-R4-INTERIM.md W5: Vane in a crowd of about 18): a boss fight never
   * has more than this many adds alive, counting its own waves and any creature that joins the fight
   * in its arena. Camps on the boss's ground (their centre within its arena plus `bossGround` metres,
   * 30 m up or down) hold still while the fight is on: they notice nothing and do not respawn; one
   * already roused joins as an add while there is room, else goes home. Every add has `addHp` of its
   * health. A wave is shown `waveIn` seconds before it comes, at one spot of the arena (the bossWave
   * event), and its creatures step in `waveGap` seconds apart.
   */
  maxBossAdds: 6,
  addHp: 0.5,
  bossGround: 25,
  waveIn: 2.5,
  waveGap: 0.4,
  bossRespawn: 300,
  shotGravity: 12,
  /** enemy bullets are capped so the player can still read and sidestep them on a phone */
  maxShotSpeed: 45,
  /** turret yaw rate (behaviour 'turret' never moves) */
  turretTurn: 1.6,
};

/**
 * The hunter's arm's length: the least gap, in metres, kept between the eye (on the hunter's axis)
 * and the nearest part of a grounded enemy's drawn body, for a body of sim radius r: a plain wolf
 * 0.79 m, Old Whitemuzzle 0.97, a boar 0.89, a bear 1.09, a person 0.76, the giants up to 1.6.
 * Bigger things keep a little more, or they are all chest.
 */
export function eyeClear(r: number): number { return Math.min(1.6, 0.5 + 0.65 * r); }
/**
 * Arm's length, centre to centre, head-on: a body of sim radius r whose drawn front reaches `front`
 * metres ahead of its centre (Body.front times its scale) is held this far from the hunter's feet,
 * so its muzzle, tusks or fists stop eyeClear(r) short of the eye at the peak of a strike. Side-on,
 * the sim holds the flank instead (EnemySim.hold); with no body known, the old radius-only rule.
 * A strike that travels (lunge, charge) lands when it comes within this reach plus STRIKE_REACH,
 * because a body at arm's length is as close as it will ever get.
 */
export function armsLength(r: number, front?: number): number {
  return front === undefined ? 1.25 + r + Math.max(0, r - 1) * 2.5 : front + eyeClear(r);
}
/** metres past arm's length that a lunge or a charge still connects at */
export const STRIKE_REACH = 0.2;

/** How a hit moves a creature (lane D stage 2, "The hit"). */
export const FLINCH = {
  /**
   * seconds a common enemy is held in its flinch (the stagger pose) by a hit, by body part; never
   * during a wind-up or a strike. Raised with the knocks below after a review that saw no weight in a
   * hit (docs/REVIEW-R3-INTERIM.md, M7): a weak-point hit now visibly rocks a wolf back a step.
   */
  body: 0.2,
  weak: 0.4,
  /** m/s the flinch knocks it back along the shot, by body part */
  knockBody: 1.8,
  knockWeak: 3.4,
  /**
   * A legend or a boss never staggers (it would be stun-locked), but a weak-point hit outside a
   * wind-up or a strike jerks it into the flinch pose for this long, at most once per `bigGap`
   * seconds, knocked along the shot at `knockBig` m/s.
   */
  big: 0.22,
  bigGap: 1.6,
  knockBig: 1.4,
  /** death: m/s added along the shot to the body's own momentum (less for a head shot: it drops), and the drag that bleeds it off (1/s) */
  deathKnock: 3.6,
  deathKnockWeak: 1.6,
  deathDrag: 3.5,
  /** seconds a falling body takes to come to rest on the ground; a presenter should begin the fade after this (src/world/creatures.ts fades from the first frame today) */
  settle: 0.55,
  /**
   * Lane R4-B ("hits land", docs/REVIEW-R4-INTERIM.md M7, A5): every hit drives Enemy.flinch, a 0..1
   * value the rigs read with Enemy.lastHitDir, by the share of health it took: base + share × k,
   * more on the weak point, decaying at `flinchDecay` per second. A body hit's flinch pose (the
   * 'stagger' state above, FLINCH.body) comes at most once per `bodyGap` seconds, so a fast gun
   * cannot hold a creature in its flinch; the value still jumps on every hit.
   */
  flinchBase: 0.2,
  flinchShare: 2.5,
  flinchWeak: 0.35,
  flinchDecay: 4,
  bodyGap: 0.6,
};

/**
 * Lane R4-B: a stagger is a flinch that costs the creature its attack. A weak-point hit on a common
 * creature staggers it (so does the old stagger meter, SIM.staggerMax): the attack it is winding up
 * or throwing is cut, its tell goes, and it loses `common` seconds; for `immune` seconds after it
 * recovers, a weak-point hit only flinches it, so it can never be stun-locked. A legend or a boss
 * staggers only when it loses `bossShare` (`legendShare`) of its health quickly: the loss fills a
 * bucket that drains at that share per `drain` seconds. Enemy.staggerT counts the stagger down.
 */
export const STAGGER = {
  common: 0.5,
  immune: 1.5,
  /** m/s it is knocked back along the shot */
  knock: 3.2,
  bossShare: 0.12,
  legendShare: 0.15,
  drain: 20,
  boss: 1.0,
  legend: 0.8,
  bossImmune: 4,
  knockBig: 1.4,
};

const MELEE_KINDS: Record<AttackDef['kind'], boolean> = {
  melee: true, lunge: true, charge: true, dive: true, slam: true, nova: true,
  shot: false, burst: false, lob: false, beam: false, summon: false,
};
export function isMelee(a: AttackDef): boolean { return MELEE_KINDS[a.kind]; }

/** default telegraph when the data leaves it out */
export function telegraphOf(a: AttackDef): 'ground' | 'line' | 'glow' | 'none' {
  // a gunner's shot shows its lane (a thin line from the muzzle), even where the data asked for a glow
  if ((a.kind === 'shot' || a.kind === 'burst') && (!a.telegraph || a.telegraph === 'glow')) return 'line';
  if (a.telegraph) return a.telegraph;
  switch (a.kind) {
    case 'charge': case 'dive': case 'beam': return 'line';
    case 'slam': case 'nova': case 'lob': return 'ground';
    case 'shot': case 'burst': case 'summon': return 'glow';
    default: return 'none';
  }
}

export function defaultProjectileSpeed(a: AttackDef): number {
  if (a.projectileSpeed) return a.projectileSpeed;
  return a.kind === 'lob' ? 14 : 30;
}
