// Enemy people: the Ashcloak poachers and trappers and Garrick Vane, built as every other person is
// (src/chars: buildPerson, the Animator, an Avatar with its gear and cloak) and driven by the enemy sim.
// The Animator walks, plants the feet on the ground and turns the head; this file names the pose for
// the sim's state (personpose.ts), puts the hands on the gun, the pot, the knife or the keg, and lays
// the recoil, the flinch, the kick and the fall over the motion. Every material of a person carries
// the creature skin's hit flash, dissolve and glow (chars/material.ts CharFx), so all of it goes together.
//
// Detail: a full body with a simulated cloak near the camera, the phone body with a still cloak and no
// shadow beyond NEAR, updated every 2nd frame past MID and every 4th past FAR. At most one body is built
// per frame (`personBuild`), so a camp streaming in never builds five in one frame.
//
// Looks are at the top, in one place, to tune.
import * as THREE from 'three';
import { MAT, MeshB, clamp, lerp, mul, rgb, sm, v3, w1, wmix, type RGB, type V3 } from '../chars/build';
import { Cloak, cloakColor, cloakHips } from '../chars/cloth';
import { FACE0 } from '../chars/head';
import type { CharFx } from '../chars/material';
import type { HandAim } from '../chars/motion';
import { HUNTER, varyLook, type Look, type Person } from '../chars/person';
import { Avatar, type AvatarPose } from '../game/avatar';
import { heldFor, poseKey, type PoseKey } from './personpose';
import type { Pose, PoseBody, RigFor, RigInst, SkinUniforms } from './rigs';

// =============================================================================================
// Looks

export interface EnemyLook {
  look: Look;
  /** [girth, height] of the body before the enemy's own scale */ build: [number, number];
  /** weapons carried (src/chars/gear.ts ids): the first is the one in hand, the second the sidearm */ kit: [string, string?];
  /** how much of the enemy's tint dyes the cloak (0: the look's own colour) */ tint: number;
  /** each one their own skin, hair, face and build from a seed (varyLook); false for a named man */ vary: boolean;
}
/** ash-grey hooded cloaks over grey-brown wool and old leather */
const ASH: Look = { ...HUNTER, hood: true, skin: 0xb08664, hair: 0x2c2118, eyes: 0x4a4434, cloak: 0x5a5650, tunic: 0x5c564c, jerkin: 0x3a3129, trousers: 0x35312b, boots: 0x2b241d, belt: 0x211a14, metal: 0x76716a };
export const ENEMY_LOOKS: Record<string, EnemyLook> = {
  /** Ashcloak Poacher: the lever rifle */
  ar_gunner: { look: ASH, build: [1, 1], kit: ['lever'], tint: 0.5, vary: true },
  /** Ashcloak Trapper: a brace of pistols, fire pots and a knife; a leather apron over the wool */
  ar_skirm: { look: { ...ASH, cloak: 0x524f47, tunic: 0x5a4f40, jerkin: 0x4a3622, trousers: 0x3a3227, belt: 0x2a1c10 }, build: [0.95, 0.98], kit: ['pistol', 'revolver'], tint: 0.5, vary: true },
  /** Garrick Vane: broad and tall under a wide ash hat, a long ash greatcoat and cloak over black leather, a
   *  cartridge belt across the chest, a short grey beard. (Bare-headed in a jerkin, the review took him for a townsman.) */
  b_chief: {
    look: { ...HUNTER, hood: false, garb: 'coat', hat: 0x2e2a26, bandolier: true, hairStyle: 'crop', beard: 0.3, skin: 0xa87a5a, hair: 0x4a443e, eyes: 0x3a3a30, cloak: 0x3c3833, tunic: 0x3d3833, jerkin: 0x34302b, trousers: 0x2a241e, boots: 0x1c150f, belt: 0x140f09, metal: 0xb08a3a, face: { ...FACE0, eye: 0.94, jaw: 1.22, nose: 1.14, brow: 1.22, cheek: 1.04, lips: 0.94, asym: 0.03 } },
    build: [1.15, 1.03], kit: ['lever', 'revolver'], tint: 0, vary: false,
  },
};
/** rare ones (Ashcloak Marksman, Firebrand): a dyed cloak and amber in the weave (uVein) */
export const RARE_LOOKS: Record<string, Partial<Look>> = {
  ar_gunner: { cloak: 0x5c2620, jerkin: 0x2e2018 },
  ar_skirm: { cloak: 0x6e3616, tunic: 0x6a4a30 },
};
/** how strongly the amber shows in the cloth: commons none */
const VEIN = { common: 0, rare: 1, elite: 0.8, boss: 0.3 };   // (at 0.7 the chief's ash cloak was an orange cape)

/** The look of one enemy person: its def's row, dyed by its tint, rare colours, then its own face and build from the seed. */
export function enemyLook(def: string, tint: number, rare: boolean, seed: number): { look: Look; build: [number, number]; kit: [string, string?] } {
  const L = ENEMY_LOOKS[def] ?? ENEMY_LOOKS.ar_gunner;
  let look: Look = { ...L.look };
  if (L.tint > 0) { const c = new THREE.Color(look.cloak).lerp(new THREE.Color(tint).multiplyScalar(1.1), L.tint); look.cloak = c.getHex(); }
  if (rare && RARE_LOOKS[def]) look = { ...look, ...RARE_LOOKS[def] };
  let build = L.build;
  if (L.vary) {
    look = varyLook(look, seed);
    const h = (k: number) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
    build = [L.build[0] * (0.94 + 0.13 * h(1)), L.build[1] * (0.965 + 0.07 * h(2))];
  }
  return { look, build, kit: L.kit };
}

// =============================================================================================
// Detail

/** metres from the camera: the full body nearer than NEAR (a band above it so it does not flicker); fewer updates past MID and FAR */
export const DETAIL = { near: 16, band: 3, mid: 26, far: 45 };
/** bodies that may still be built this frame; the view (creatures.ts) sets it each frame, unset means no limit */
export const personBuild = { budget: Infinity };

// =============================================================================================
// Props in the hand: built on the person's own skeleton, bound to the right hand, shown when held

type Prop = 'pot' | 'knife' | 'keg';
/** the keg's centre from the right wrist, along the hand's own x: the hands hold its two ends */
const KEG_HALF = 0.27;
function propGeometry(P: Person, kind: Prop): THREE.BufferGeometry {
  const B = new MeshB(), hand = P.skel.i('handR'), W = P.skel.at('handR'), wf = w1(hand);
  if (kind === 'pot') {
    // a fat clay pot in the palm, a cord round its neck and an oil rag in its mouth
    const c = v3(W.x + 0.04, W.y - 0.1, W.z + 0.01), clay: RGB = [0.36, 0.2, 0.11];
    const prof: [number, number][] = [[-0.07, 0.025], [-0.06, 0.05], [-0.02, 0.068], [0.03, 0.06], [0.06, 0.032], [0.075, 0.026], [0.085, 0.03]];
    B.tube(prof.map(([y]) => v3(c.x, c.y + y, c.z)), (_t, i) => [prof[i][1], prof[i][1]], 10, wf, { caps: true, up: v3(1, 0, 0), of: { c: clay, m: MAT.leather } });
    B.tube([v3(c.x, c.y + 0.055, c.z), v3(c.x, c.y + 0.06, c.z)], () => [0.036, 0.036], 8, wf, { caps: true, up: v3(1, 0, 0), of: { c: [0.3, 0.25, 0.18], m: MAT.cloth } });
    B.tube([v3(c.x, c.y + 0.08, c.z), v3(c.x + 0.01, c.y + 0.13, c.z + 0.01), v3(c.x - 0.005, c.y + 0.155, c.z)], (t) => [0.018 * (1 - 0.6 * t), 0.014 * (1 - 0.6 * t)], 5, wf, { caps: true, up: v3(1, 0, 0), of: { c: [0.85, 0.5, 0.18], m: MAT.cloth } });
  } else if (kind === 'knife') {
    // a skinning knife: the grip in the fist, the blade out past the knuckles along the fingers
    const x = W.x + 0.02, z = W.z + 0.005;
    B.tube([v3(x, W.y - 0.03, z), v3(x, W.y - 0.12, z)], () => [0.012, 0.016], 6, wf, { caps: true, up: v3(0, 0, 1), of: { c: [0.14, 0.08, 0.04], m: MAT.wood } });
    B.tube([v3(x, W.y - 0.12, z), v3(x, W.y - 0.128, z)], () => [0.008, 0.026], 4, wf, { caps: true, up: v3(0, 0, 1), of: { c: [0.3, 0.28, 0.25], m: MAT.metal } });
    B.tube([v3(x, W.y - 0.128, z), v3(x, W.y - 0.24, z + 0.006), v3(x, W.y - 0.33, z - 0.004)], (t) => [0.003, 0.018 * (1 - t * t * 0.95)], 4, wf, { caps: true, up: v3(0, 0, 1), of: { c: [0.55, 0.55, 0.56], m: MAT.metal } });
  } else {
    // a powder keg, its axis across the hands: the right hand on one end, the left on the other
    const c = v3(W.x + KEG_HALF, W.y, W.z), staves: RGB = [0.24, 0.15, 0.08], hoop: RGB = [0.16, 0.15, 0.14];
    const prof: [number, number][] = [[-0.25, 0.16], [-0.2, 0.18], [-0.1, 0.2], [0, 0.205], [0.1, 0.2], [0.2, 0.18], [0.25, 0.16]];
    B.tube(prof.map(([x]) => v3(c.x + x, c.y, c.z)), (_t, i) => [prof[i][1], prof[i][1]], 14, wf, { caps: true, up: v3(0, 1, 0), of: { c: staves, m: MAT.wood } });
    for (const x of [-0.2, -0.09, 0.09, 0.2]) B.tube([v3(c.x + x - 0.012, c.y, c.z), v3(c.x + x + 0.012, c.y, c.z)], () => [0.2 - Math.abs(x) * 0.12, 0.2 - Math.abs(x) * 0.12], 14, wf, { caps: false, up: v3(0, 1, 0), of: { c: hoop, m: MAT.metal } });
  }
  return B.geometry();
}

/**
 * A still cloak for the far body: the cloth cloak's own sheet in its still hang (chars/cloth.ts
 * Cloak.hangSheet: the same rest, smoothing, folds and colour), skinned to the chest and hips as the
 * cloth settles to them (cloakHips), both faces. The near body's cloth eases into that same hang
 * across the detail band, so the hand-over at DETAIL.near + band does not pop (lane K's note).
 * Every column of the drawn grid (the folds run across it), every other row.
 */
function capeGeometry(P: Person, color: RGB): THREE.BufferGeometry {
  const B = new MeshB(), chest = P.skel.i('chest'), hips = P.skel.i('hips'), out: number[][] = [], inn: number[][] = [], q = v3();
  const S = Cloak.hangSheet(P.skel.at('chest'), P.skel.at('hips')), C = S.cols, rows: number[] = [];
  for (let j = 0; j < S.rows; j += 2) rows.push(j);
  if (rows[rows.length - 1] !== S.rows - 1) rows.push(S.rows - 1);
  const R = rows.length;
  for (const j of rows) {
    const v = j / (S.rows - 1), ro: number[] = [], ri: number[] = [];
    const w = wmix([chest, 1 - cloakHips(v)], [hips, cloakHips(v)]);
    for (let i = 0; i < C; i++) {
      const u = i / (C - 1), o = (j * C + i) * 3; q.set(S.pos[o], S.pos[o + 1], S.pos[o + 2]);
      const nx = q.x, nz = q.z + 0.004, nl = Math.hypot(nx, nz) || 1, col = cloakColor(color, u, v);
      // fx, fy: how far down the sheet, and that it is a cloak (its hem tears and its weave takes the amber, chars/material.ts)
      ro.push(B.v(q, w, { c: col, m: MAT.cloth, ao: lerp(0.7, 1, sm(0, 0.2, v)), fx: v, fy: -2 }));
      ri.push(B.v(v3(q.x - (nx / nl) * 0.008, q.y, q.z - (nz / nl) * 0.008), w, { c: mul(col, 0.55), m: MAT.cloth, ao: 0.5, fx: v, fy: -2 }));
    }
    out.push(ro); inn.push(ri);
  }
  for (let j = 0; j < R - 1; j++) for (let i = 0; i < C - 1; i++) {
    B.quad(out[j][i + 1], out[j][i], out[j + 1][i + 1], out[j + 1][i]);
    B.quad(inn[j][i], inn[j][i + 1], inn[j + 1][i], inn[j + 1][i + 1]);
  }
  return B.geometry();
}

// =============================================================================================
// Hands and the weapon: frames in the body's own space (x the person's left, y up, z forward, from the feet)

const PIV = v3(0, 1.42, 0);
/** the lever rifle's grip with the stock in the shoulder and the gun level (chars/motion.ts, the 'rifle' hold) */
const G0 = v3(-0.128, 1.374, 0.305);
/** the gun's grip from the right wrist, and the left wrist on the fore-end, in the gun's frame (chars/gear.ts places the drawn gun) */
const GRIP_R = v3(0.022, 0.004, 0.105), FORE_L = v3(0.028, -0.014, 0.215);
/** a pistol's grip from the wrist; the two-handed hold's right wrist and the left's offset from it */
const PW0 = v3(-0.07, 1.41, 0.5), PSUP = v3(0.035, -0.025, -0.03);
/** muzzles in the right hand's own frame (rest axes: fingers down -y) */
const MUZZLE: Record<string, V3> = { lever: v3(0.022, -0.845, 0.04), pistol: v3(0.022, -0.26, 0.08), revolver: v3(0.022, -0.33, 0.086) };
const POT_TOP = v3(0.035, -0.23, 0.01);
const GRIP_Q = new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), -Math.PI / 2);
const LEFT_RIFLE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, -1.35));
const LEFT_PISTOL = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0.5, 0));
const POLE_R = v3(-0.8, -0.6, -0.2), POLE_L = v3(0.5, -0.85, 0), POLE_RP = v3(-0.7, -0.7, 0), POLE_LP = v3(0.7, -0.7, 0);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _v = v3(), _w = v3(), _m = new THREE.Matrix4();
const ease = (x: number): number => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const k01 = (t: number, a: number, b: number): number => clamp((t - a) / (b - a), 0, 1);
/** a quick rise and slower fall, peak 1 at `at` seconds */
const kickOf = (t: number, at = 0.035, fall = 0.22): number => t < 0 ? 0 : t < at ? Math.sin((t / at) * Math.PI * 0.5) : Math.exp(-(t - at) / fall);

/** gun frame rotation: yaw (to the left +), pitch (muzzle up +), roll */
function gunQ(yaw: number, pitch: number, roll: number, out: THREE.Quaternion): THREE.Quaternion { return out.setFromEuler(_e.set(-pitch, yaw, roll, 'YXZ')); }

/** a wanted hand: where, how turned, the elbow's pole, and how much */
interface Want { p: V3; q: THREE.Quaternion; pole: V3; k: number; curl: number }
const want = (): Want => ({ p: v3(), q: new THREE.Quaternion(), pole: v3(), k: 0, curl: 1 });
/** the pose laid over the motion: spine and chest (x forward, y to the left, z roll), the head, and how much of the leg work is ours */
interface Over { x: number; y: number; z: number; hx: number; hy: number; kick: number }

/** One enemy person in the world. */
class PersonRig implements RigInst {
  readonly mesh = new THREE.Group();
  readonly u: SkinUniforms; readonly kind = 'person'; readonly world = true; readonly settle = 0.56;
  readonly height: number; readonly radius = 0.42;
  get head(): THREE.Object3D { return this.cur ? this.cur.av.person.bone.head : this.mesh; }
  private readonly fx: CharFx;
  private near: Body | null = null; private far: Body | null = null; private cur: Body | null = null;
  private readonly look: Look; private readonly build: [number, number]; private readonly kit: [string, string?];
  private readonly boss: boolean; private readonly seed: number;
  private shadowOn = true; private bodyId = -1; private skip = 0; private acc = 0;
  // the pose's own state
  private key: PoseKey = 'watch'; private keyT = 0; private shotT = 9; private shots = 0; private glance = 0; private glanceT = 0; private time = 0;
  private readonly W: Want[] = [want(), want()]; private readonly H: HandAim[] = [want(), want()];
  private fresh = true;
  private readonly ov: Over = { x: 0, y: 0, z: 0, hx: 0, hy: 0, kick: 0 }; private readonly ovT: Over = { x: 0, y: 0, z: 0, hx: 0, hy: 0, kick: 0 };
  private crouchK = 0;
  private readonly feet = v3(); private readonly gp = v3(); private readonly gn = v3(0, 1, 0);
  private readonly ap: AvatarPose = { speed: 0, moveYaw: 0, grounded: true, crouch: false, swimming: false, vy: 0, stride: 0 };
  private dying = 0; private fallSide = 0;
  private hitF = 0; private hitS = 0; private fallBack = false;
  private readonly post = (b: Record<string, THREE.Bone>, root: THREE.Object3D): void => this.lay(b, root);

  constructor(tint: number, boss: boolean, o: RigFor) {
    const def = o.def ?? (boss ? 'b_chief' : 'ar_gunner');
    this.seed = o.seed ?? 1; this.boss = boss;
    const L = enemyLook(def, tint, !!o.rare, this.seed); this.look = L.look; this.build = L.build; this.kit = L.kit;
    this.height = 1.8 * this.build[1];
    const vein = boss ? VEIN.boss : o.elite ? VEIN.elite : o.rare ? VEIN.rare : VEIN.common;
    this.fx = { uGlow: { value: new THREE.Color(1, 0.55, 0.15) }, uGlowAmt: { value: 1 }, uFlash: { value: 0 }, uDissolve: { value: 0 }, uVein: { value: vein } };
    this.u = { ...this.fx, uH: { value: this.height }, uFace: { value: 1e3 }, uSleek: { value: 0 } };
    this.mesh.name = 'enemy-person:' + def;
    this.mesh.userData.humanEnemy = true;
  }

  // ---- bodies: built when first wanted, one per frame across all people
  private body(near: boolean): Body | null {
    const have = near ? this.near : this.far;
    if (have) return have;
    if (personBuild.budget <= 0) return null;
    personBuild.budget--;
    const b = new Body(this.look, this.build, this.kit, near, this.fx, this.gp, this.gn);
    this.mesh.add(b.av.group); b.av.group.visible = false;
    if (near) this.near = b; else this.far = b;
    b.shadow(near && this.shadowOn);
    return b;
  }
  shadow(on: boolean): void { this.shadowOn = on; this.near?.shadow(on); }
  dispose(): void { for (const b of [this.near, this.far]) b?.dispose(); this.near = this.far = this.cur = null; this.mesh.clear(); }

  muzzle(out: THREE.Vector3): boolean {
    const b = this.cur; if (!b || !b.drawn || !MUZZLE[b.drawn]) return false;
    out.copy(MUZZLE[b.drawn]).applyMatrix4(b.av.person.bone.handR.matrixWorld); return true;
  }
  hot(out: THREE.Vector3): boolean {
    const b = this.cur; if (!b || !b.props.pot?.visible) return false;
    out.copy(POT_TOP).applyMatrix4(b.av.person.bone.handR.matrixWorld); return true;
  }

  pose(p: Pose): void {
    const e = p.body ?? STILL, dt = Math.min(0.25, p.dt ?? 1 / 60), camD = p.camD ?? 0;
    if (e.id !== this.bodyId) { this.bodyId = e.id; this.fresh = true; this.dying = 0; this.near?.av.anim.reset(); this.far?.av.anim.reset(); this.key = 'watch'; this.keyT = 0; this.shotT = 9; }
    this.prime(p, e);
    // ---- which body: near or far (never swapped while falling)
    const wantNear = p.dying > 0 && this.cur ? this.cur === this.near : camD < DETAIL.near + (this.cur && this.cur === this.near ? DETAIL.band : 0);
    let b = this.body(wantNear) ?? (wantNear ? this.far : this.near);
    if (!b) b = this.body(!wantNear);
    if (b !== this.cur) {
      if (this.cur) this.cur.av.group.visible = false;
      // the cloth comes back in its still hang, where the far body's cape left it
      if (b) { b.av.group.visible = true; b.av.anim.reset(); this.fresh = true; if (b.near) b.av.cloak.reset(); }
      this.cur = b;
    }
    if (!b) return;
    // across the detail band the cloth eases into its still hang, which is the far body's still cape:
    // the hand-over at DETAIL.near + band shows no pop (a falling body keeps its cloth free)
    if (b.near) b.av.cloak.settle = p.dying > 0 ? 0 : sm(DETAIL.near, DETAIL.near + DETAIL.band, camD);
    // ---- far bodies move on fewer frames
    this.acc += dt; this.time += dt;
    const every = p.dying > 0 || camD < DETAIL.mid ? 1 : camD < DETAIL.far ? 2 : 4;
    if (!this.fresh && ++this.skip % every !== 0) return;
    const step = this.fresh ? 1 / 60 : this.acc; this.acc = 0;
    this.drive(b, p, e, step);
    this.fresh = false;
  }

  /** one step of the body: the pose by name, the hands, the Animator */
  private drive(b: Body, p: Pose, e: PoseBody, dt: number): void {
    const key = poseKey({ state: p.state, atk: p.atk, atkId: p.atkId ?? '', aggro: p.aggro, boss: this.boss, dying: p.dying });
    if (key !== this.key) { this.key = key; this.keyT = 0; if (key === 'fire' || key === 'pistolFire' || key === 'fan') { this.shotT = 0; this.shots = 0; } }
    else this.keyT += dt;
    this.shotT += dt;
    const sy = this.build[1] * e.scale;
    b.av.person.root.scale.set(this.build[0] * e.scale, sy, this.build[0] * e.scale);
    // ---- what is in the hands
    const held = heldFor(key), pistolKit = this.kit[0] !== 'lever';
    const relaxed = key === 'watch' || key === 'patrol' || (key === 'fall' && pistolKit);
    const drawn = held === 'main' ? (pistolKit && relaxed ? null : this.kit[0]) : held === 'side' ? this.kit[1] ?? this.kit[0] : null;
    if (key === 'fall') b.carry(b.drawn, false, false, false);   // whatever was in the hand stays there
    else b.carry(drawn, held === 'pot', held === 'knife', held === 'keg' && !(key === 'kegSlam' && this.keyT > 0.3));
    // ---- where it looks and aims
    this.feet.set(e.pos.x, e.pos.y, e.pos.z); this.gp.copy(this.feet); this.gn.set(e.groundNormal.x, e.groundNormal.y, e.groundNormal.z);
    if (this.gn.y < 0.3) this.gn.set(0, 1, 0);
    const aimed = p.state === 'windup' || p.state === 'attack' || p.state === 'recover';
    const tgt = aimed ? e.attackTarget : p.focus && p.aggro ? _w.set(p.focus.x, p.focus.y + 1.1, p.focus.z) : null;
    const eyeY = e.pos.y + 1.42 * sy;
    let lookYaw = e.yaw, pitch = 0;
    if (tgt) { const dx = tgt.x - e.pos.x, dz = tgt.z - e.pos.z, d = Math.hypot(dx, dz); if (d > 0.5) { lookYaw = Math.atan2(dx, dz); pitch = clamp(Math.atan2(tgt.y - eyeY, d), -0.9, 0.9); } }
    else if (!p.aggro && p.dying <= 0) {
      // standing watch: a look one way, then the other, now and then
      this.glanceT -= dt;
      if (this.glanceT <= 0) { const r = Math.sin((this.seed + this.time) * 91.7) * 0.5 + 0.5; this.glanceT = 2.2 + 3 * r; this.glance = (r - 0.5) * 2.2 * (key === 'patrol' ? 0.4 : 1); }
      lookYaw = e.yaw + this.glance; pitch = key === 'watch' ? -0.08 : -0.12;
    }
    // ---- the hands and the overlay for this pose
    const gunUp = this.plan(key, p, pitch, dt, b);
    // ---- the Animator: feet planted on the ground plane, the facing from the sim, our hands, our overlay
    const A = this.ap, falling = key === 'fall';
    const vx = falling ? 0 : e.vel.x, vz = falling ? 0 : e.vel.z;
    A.speed = Math.hypot(vx, vz); A.moveYaw = Math.atan2(-vx, -vz); A.face = e.yaw - Math.PI;
    A.crouch = this.crouchK > 0.5; A.hands = this.H; A.post = this.post;
    b.av.pitch = falling ? 0 : pitch;
    b.av.gaze = !falling;
    b.av.update(dt, this.feet, lookYaw - Math.PI, A, gunUp);
  }

  /** Wanted hands and overlay for a pose; smooths them into the hand aims. Returns whether a gun is up (the Animator squares the shoulders). */
  private plan(key: PoseKey, p: Pose, pitch: number, dt: number, b: Body): boolean {
    const W = this.W, R = W[1], L = W[0], o = this.ovT, kt = this.keyT;
    const k = p.dur > 0 ? clamp(p.t / p.dur, 0, 1) : 0;
    o.x = 0; o.y = 0; o.z = 0; o.hx = 0; o.hy = 0; o.kick = 0;
    let rate = 12, crouch = false, gunUp = false;
    // a long gun, shouldered and turned: the right hand on the grip, the left on the fore-end
    const rifle = (yaw: number, pit: number, roll = 0, ox = 0, oy = 0, oz = 0, left = 1): void => {
      gunQ(yaw, pit, 0, _q2); gunQ(yaw, pit, roll, _q);
      _v.copy(G0).sub(PIV).applyQuaternion(_q2).add(PIV); _v.x += ox; _v.y += oy; _v.z += oz;
      R.p.copy(GRIP_R).applyQuaternion(_q).negate().add(_v); R.q.copy(_q).multiply(GRIP_Q); R.pole.copy(POLE_R); R.k = 1; R.curl = 1.2;
      L.p.copy(FORE_L).applyQuaternion(_q).add(_v); L.q.copy(_q).multiply(LEFT_RIFLE); L.pole.copy(POLE_L); L.k = left; L.curl = 0.9;
      gunUp = true;
    };
    // a handgun: two hands, or the right alone low
    const pistol = (pit: number, two: boolean, yaw = 0): void => {
      gunQ(yaw, pit, 0, _q);
      if (two) { _v.copy(PW0).sub(PIV).applyQuaternion(_q).add(PIV); }
      else { _v.set(-0.2, 1.06, 0.3); }
      R.p.copy(_v); R.q.copy(_q).multiply(GRIP_Q); R.pole.copy(POLE_RP); R.k = 1; R.curl = 1.2;
      L.p.copy(PSUP).applyQuaternion(_q).add(_v); L.q.copy(_q).multiply(LEFT_PISTOL); L.pole.copy(POLE_LP); L.k = two ? 1 : 0; L.curl = 1.1;
      gunUp = true;
    };
    const hand = (h: Want, x: number, y: number, z: number, ex: number, ey: number, ez: number, curl = 1.2, pole?: V3): void => {
      h.p.set(x, y, z); h.q.setFromEuler(_e.set(ex, ey, ez, 'YXZ')); h.pole.copy(pole ?? (h === R ? POLE_R : POLE_L)); h.k = 1; h.curl = curl;
    };
    const free = (h: Want): void => { h.k = 0; };
    const main = this.kit[0] === 'lever' ? 'rifle' : 'pistol';
    const ready = (): void => { if (main === 'rifle') rifle(0.04, pitch - 0.3); else pistol(pitch - 0.45, false); };
    const low = (yaw = 0.25, pit = -0.62): void => { if (main === 'rifle') rifle(yaw, pit); else { free(R); free(L); } };
    switch (key) {
      case 'watch': low(); o.hx = 0.05; break;
      case 'patrol': low(0.3, -0.68); break;
      case 'run': low(0.4, -0.8); rate = 16; break;
      case 'notice': {
        // the start: the head snaps round, the body checks back a little, the gun comes up
        const e1 = ease(kt / 0.3), j = Math.sin(clamp(kt / 0.25, 0, 1) * Math.PI);
        if (main === 'rifle') rifle(lerp(0.25, 0.04, e1), lerp(-0.62, pitch - 0.25, e1)); else pistol(lerp(-0.9, pitch - 0.3, e1), false);
        o.x = -0.14 * j; o.hx = -0.12 * j; rate = 20; break;
      }
      case 'taunt': {
        // Garrick: chest out, the rifle held up and out in his right hand, the left arm wide
        const e1 = ease(kt / 0.4), s = Math.sin(this.time * 2.2) * 0.04;
        if (main === 'rifle') rifle(0.5, lerp(-0.6, 0.95, e1), 0.4, 0.05, 0.12 * e1, 0, 1 - e1); else ready();
        if (e1 > 0.2) hand(L, 0.46, 1.3 + s, 0.2, -0.3, 0.4, 1.2, 0.3);
        o.x = -0.16 * e1; o.hx = -0.25 * e1; break;
      }
      case 'ready': ready(); break;
      case 'aim': {
        // the tell: the stock into the shoulder, the cheek down on it, the barrel still on the target
        const e1 = ease(kt / 0.28), sway = (1 - k) * 0.02 * Math.sin(this.time * 7.3);
        rifle(lerp(0.04, 0, e1), lerp(pitch - 0.3, pitch, e1) + sway, 0, 0, 0, 0);
        o.x = 0.06 * e1; o.hx = 0.14 * e1; o.z = 0.06 * e1; rate = 18; break;
      }
      case 'fire': case 'work': {
        // the shot kicks the muzzle up and the shoulder back; then the lever is worked off the shoulder, twice
        const r = kickOf(this.shotT), w = key === 'work' ? ease(kt / 0.12) * (1 - ease((kt - 0.42) / 0.16)) : 0, pump = Math.sin(kt * Math.PI * 2 * 3.2) * w;
        rifle(0.2 * w, pitch + 0.28 * r + 0.32 * w + 0.1 * pump, 0.25 * w + 0.15 * pump, 0, 0.02 * r - 0.08 * w, -0.06 * r - 0.03 * w);
        o.x = -0.12 * r + 0.06 * (1 - w); o.hx = 0.14 * (1 - w) - 0.08 * r; o.z = 0.06 * (1 - w); rate = key === 'fire' ? 40 : 16; break;
      }
      case 'pistolAim': { const e1 = ease(kt / 0.22); pistol(lerp(pitch - 0.45, pitch, e1), e1 > 0.3); o.hx = 0.08 * e1; rate = 18; break; }
      case 'pistolFire': {
        // three shots across the burst, each its own kick
        const n = Math.min(2, Math.floor(kt / Math.max(0.05, p.dur / 3)));
        if (n > this.shots) { this.shots = n; this.shotT = 0; }
        const r = kickOf(this.shotT, 0.025, 0.12); pistol(pitch + 0.35 * r, true); o.x = -0.06 * r; rate = 40; break;
      }
      case 'pistolDown': { const e1 = ease(kt / 0.35); pistol(lerp(pitch, pitch - 0.45, e1) + 0.3 * kickOf(this.shotT, 0.025, 0.12), e1 < 0.6); break; }
      case 'fanWind': {
        // Garrick crouches, the revolver at his hip, the left hand flat over its hammer
        const e1 = ease(kt / 0.3); crouch = true;
        gunQ(-0.05, pitch * 0.6 - 0.05, 0, _q); hand(R, -0.17, 1.02 - 0.12, 0.3, 0, 0, 0); R.q.copy(_q).multiply(GRIP_Q); R.pole.copy(POLE_RP);
        hand(L, -0.11, 1.12 - 0.1 + 0.02 * Math.sin(this.time * 9), 0.3 - 0.02 * e1, -0.2, 0, -1.4, 0.3, POLE_LP);
        o.x = 0.18 * e1; o.y = -0.2 * e1; gunUp = true; rate = 16; break;
      }
      case 'fan': {
        crouch = true; const s = Math.sin(kt * Math.PI * 2 * 15);
        if (s > 0.95 && this.shotT > 0.05) this.shotT = 0;
        gunQ(-0.05, pitch * 0.6 - 0.05 + 0.12 * kickOf(this.shotT, 0.02, 0.06), 0, _q); hand(R, -0.17, 0.9, 0.3, 0, 0, 0); R.q.copy(_q).multiply(GRIP_Q); R.pole.copy(POLE_RP);
        hand(L, -0.11, 0.99 + 0.025 * s, 0.31 - 0.05 * s, -0.2, 0, -1.4, 0.3, POLE_LP);
        o.x = 0.2; o.y = -0.2; gunUp = true; rate = 40; break;
      }
      case 'throwWind': {
        // the pot comes off the belt and back behind the head; the left arm points the way; the body coils
        const e1 = ease(kt / Math.max(0.2, p.dur * 0.75));
        hand(R, lerp(-0.22, -0.3, e1), lerp(1.02, 1.62, e1), lerp(0.16, -0.26, e1), lerp(0, 2.5, e1), 0, lerp(0, -0.4, e1), 1.15, v3(-0.9, -0.2, -0.3));
        hand(L, 0.2, lerp(1.0, 1.46, e1), lerp(0.2, 0.44, e1), lerp(0, -1.45, e1), 0, 0, 0.3, v3(0.8, -0.4, 0));
        o.y = -0.55 * e1; o.x = -0.1 * e1; o.hy = 0.25 * e1; rate = 14; break;
      }
      case 'throw': {
        // over the top and through: the arm whips forward and down, the body unwinds and bends
        const s1 = ease(kt / 0.16), s2 = ease((kt - 0.12) / 0.3), back = ease((kt - 0.55) / 0.35);
        hand(R, lerp(lerp(-0.3, -0.06, s1), 0.06, s2), lerp(lerp(1.62, 1.5, s1), 1.0, s2), lerp(lerp(-0.26, 0.5, s1), 0.36, s2), lerp(lerp(2.5, -0.8, s1), -0.3, s2), 0, 0, 0.6, v3(-0.9, -0.1, -0.2));
        hand(L, lerp(0.2, 0.26, s1), lerp(1.46, 1.0, s1), lerp(0.44, 0.0, s1), lerp(-1.45, 0, s1), 0, 0, 0.5);
        o.y = lerp(lerp(-0.55, 0.45, s1), 0, back); o.x = lerp(lerp(-0.1, 0.3, s1), 0, back); rate = 30;
        if (back > 0) { R.k = 1 - back; L.k = 1 - back; }
        break;
      }
      case 'buttWind': {
        // the rifle turned end for end at the right shoulder, the butt toward the target
        const e1 = ease(kt / Math.max(0.15, p.dur));
        rifle(lerp(0.25, -0.35, e1), lerp(-0.62, 1.25, e1), lerp(0, -0.3, e1), 0, lerp(0, -0.15, e1), lerp(0, -0.12, e1));
        o.y = -0.45 * e1; o.x = -0.08 * e1; rate = 16; break;
      }
      case 'butt': {
        const s1 = ease(kt / 0.12), back = ease((kt - 0.35) / 0.4);
        rifle(lerp(-0.35, -0.1, s1), lerp(1.25, 1.55, s1), -0.3, lerp(0, 0.06, s1), lerp(-0.15, 0.0, s1), lerp(-0.12, 0.28, s1));
        o.y = lerp(lerp(-0.45, 0.45, s1), 0, back); o.x = lerp(lerp(-0.08, 0.25, s1), 0, back); rate = 34; break;
      }
      case 'knifeWind': {
        const e1 = ease(kt / Math.max(0.15, p.dur));
        hand(R, lerp(-0.22, -0.36, e1), lerp(1.05, 1.5, e1), lerp(0.2, -0.04, e1), lerp(-1.2, 2.4, e1), lerp(0, -0.5, e1), 0, 1.25, v3(-0.9, 0, -0.3));
        hand(L, 0.16, 1.22, 0.3, -1.2, -0.3, 0, 1.0, v3(0.8, -0.5, 0));
        o.y = -0.5 * e1; o.x = 0.05 * e1; rate = 18; break;
      }
      case 'knife': {
        const s1 = ease(kt / 0.14), back = ease((kt - 0.4) / 0.35);
        hand(R, lerp(-0.36, 0.2, s1), lerp(1.5, 1.0, s1), lerp(-0.04, 0.46, s1), lerp(2.4, -1.4, s1), lerp(-0.5, 0.8, s1), 0, 1.25, v3(-0.9, -0.2, 0));
        hand(L, 0.16, 1.22, 0.24, -1.2, -0.3, 0, 1.0, v3(0.8, -0.5, 0));
        o.y = lerp(lerp(-0.5, 0.55, s1), 0, back); o.x = lerp(lerp(0.05, 0.28, s1), 0, back); rate = 36;
        if (back > 0) { R.k = 1 - back; L.k = 1 - back; }
        break;
      }
      case 'kickWind': { const e1 = ease(kt / Math.max(0.15, p.dur)); low(0.4, -0.3); o.kick = 0.55 * e1; o.x = -0.14 * e1; rate = 16; break; }
      case 'kick': { const s1 = ease(kt / 0.1), back = ease((kt - 0.3) / 0.4); low(0.4, -0.3); o.kick = lerp(lerp(0.55, 1, s1), 0, back); o.x = lerp(-0.14, -0.24 * s1, 1 - back); rate = 30; break; }
      case 'kegWind': {
        // down to the keg, up with it, and held high over the head, shaking with the weight
        const t = kt / Math.max(0.3, p.dur), g = ease(t / 0.28), up = ease((t - 0.3) / 0.4), shake = Math.sin(this.time * 31) * 0.01 * up;
        crouch = t < 0.42;
        const y = lerp(lerp(1.0, 0.58, g), 1.98, up) + shake, z = lerp(lerp(0.3, 0.42, g), 0.02, up), rx = lerp(0, Math.PI, up);
        hand(R, -KEG_HALF, y, z, rx, 0, 0, 1.0, v3(-0.9, -0.4, 0)); hand(L, KEG_HALF, y, z, rx, 0, 0, 1.0, v3(0.9, -0.4, 0));
        o.x = lerp(0.35 * g, -0.22, up); o.hx = -0.25 * up; rate = 14; break;
      }
      case 'kegSlam': {
        const s1 = ease(kt / 0.2), back = ease((kt - 0.6) / 0.8);
        crouch = kt < 0.9;
        const y = lerp(1.98, 0.55, s1), z = lerp(0.02, 0.62, s1), rx = lerp(Math.PI, 0.3, s1);
        hand(R, -KEG_HALF, y, z, rx, 0, 0, 1.0, v3(-0.9, -0.4, 0)); hand(L, KEG_HALF, y, z, rx, 0, 0, 1.0, v3(0.9, -0.4, 0));
        o.x = lerp(lerp(-0.22, 0.6, s1), 0, back); o.hx = 0.2 * s1 * (1 - back); rate = 40;
        if (back > 0) { R.k = 1 - back; L.k = 1 - back; }
        break;
      }
      case 'flinch': {
        // knocked along the shot: the torso rocks away from it, the head snaps, then it comes back
        const e1 = Math.sin(clamp(kt / 0.08, 0, 1) * Math.PI * 0.5) * (1 - ease((k - 0.25) / 0.75));
        ready();
        o.x = 0.32 * this.hitF * e1; o.z = -0.3 * this.hitS * e1; o.hx = 0.25 * this.hitF * e1 - 0.15 * e1; o.y = 0.2 * this.hitS * e1; rate = 30; break;
      }
      case 'fall': R.k = 0; L.k = 0; rate = 10; break;
      default: { const never: never = key; void never; ready(); }
    }
    // ---- into the hand aims: smoothed, the first frame snapped; crouched, the hands go down with the hips (not on the keg)
    const a = this.fresh ? 1 : 1 - Math.exp(-rate * dt), H = this.H, dropK = key === 'kegWind' || key === 'kegSlam' ? 0 : 0.3 * this.crouchK;
    for (let i = 0; i < 2; i++) {
      const w = W[i], h = H[i]; w.p.y -= dropK;
      if (w.k > 0 && h.k > 0.01) { h.p.lerp(w.p, a); h.q.slerp(w.q, a); h.pole.lerp(w.pole, a); }
      else if (w.k > 0) { h.p.copy(w.p); h.q.copy(w.q); h.pole.copy(w.pole); }
      h.k += (w.k - h.k) * (this.fresh ? 1 : 1 - Math.exp(-(w.k > h.k ? rate : rate * 0.6) * dt)); h.curl = w.curl;
    }
    this.crouchK += ((crouch ? 1 : 0) - this.crouchK) * (1 - Math.exp(-dt / 0.09));
    const ob = this.ov, ao = this.fresh ? 1 : 1 - Math.exp(-rate * dt);
    ob.x += (o.x - ob.x) * ao; ob.y += (o.y - ob.y) * ao; ob.z += (o.z - ob.z) * ao; ob.hx += (o.hx - ob.hx) * ao; ob.hy += (o.hy - ob.hy) * ao; ob.kick += (o.kick - ob.kick) * ao;
    void b;
    return gunUp && key !== 'fall';
  }

  /** the overlay, after the Animator's own pose: spine and chest, head, the kick, and the fall */
  private lay(b: Record<string, THREE.Bone>, root: THREE.Object3D): void {
    const o = this.ov;
    b.spine.rotation.x += o.x * 0.45; b.spine.rotation.y += o.y * 0.45; b.spine.rotation.z += o.z * 0.45;
    b.chest.rotation.x += o.x * 0.55; b.chest.rotation.y += o.y * 0.55; b.chest.rotation.z += o.z * 0.55;
    b.neck.rotation.x += o.hx * 0.4; b.head.rotation.x += o.hx * 0.6; b.neck.rotation.y += o.hy * 0.4; b.head.rotation.y += o.hy * 0.6;
    if (o.kick > 0.01) {
      // the right leg: knee up, then the boot driven out; the left stays where the Animator planted it
      const k = o.kick, ext = sm(0.55, 1, k);
      _q.setFromEuler(_e.set(lerp(0, -1.35, Math.min(1, k / 0.55)) - 0.25 * ext, 0, 0)); b.thighR.quaternion.slerp(_q, Math.min(1, k * 2));
      _q.setFromEuler(_e.set(lerp(1.7 * Math.min(1, k / 0.55), 0.1, ext), 0, 0)); b.shinR.quaternion.slerp(_q, Math.min(1, k * 2));
      _q.setFromEuler(_e.set(-0.3 * ext, 0, 0)); b.footR.quaternion.slerp(_q, Math.min(1, k * 2));
      b.kneeR.quaternion.copy(b.shinR.quaternion).slerp(_q2.identity(), 0.5);
    }
    if (this.key === 'fall') { if (this.fallBack) this.fallOver(b, root); else this.fall(b, root); }
  }

  /**
   * Killed by a shot from in front: it goes away from the shot, over backwards. The knees give, the
   * arms fly up and it topples back about its heels onto its back, lying on the slope of the ground,
   * twisted a little to the side the shot came across.
   */
  private fallOver(b: Record<string, THREE.Bone>, root: THREE.Object3D): void {
    const d = this.dying, kn = ease(d / 0.16), fl = Math.pow(k01(d, 0.06, 0.4), 1.9), land = k01(d, 0.4, 0.48), bounce = Math.sin(land * Math.PI) * 0.08 * (1 - land);
    const side = this.fallSide, th = (Math.PI / 2 - 0.1) * fl - bounce;
    const hp = lerp(0.12, 0.28, fl) * kn;   // a little bent at the hips, more as it lands
    b.hips.quaternion.slerp(_q.setFromEuler(_e.set(hp, side * 0.2 * fl, side * 0.25 * fl, 'YXZ')), kn);
    for (const n of ['L', 'R']) {
      const s = n === 'L' ? 1 : -1;
      // the knees give first, then the legs go out along the ground
      const thighA = lerp(-0.42, -0.2, fl) - (n === 'L' ? 0.06 : -0.04) * fl, shinW = lerp(0.75, 0.3, fl);
      b['thigh' + n].quaternion.slerp(_q.setFromEuler(_e.set(thighA - hp, 0, s * lerp(0.04, 0.14, fl))), kn);
      b['shin' + n].quaternion.slerp(_q.setFromEuler(_e.set(shinW, 0, 0)), kn);
      b['knee' + n].quaternion.copy(b['shin' + n].quaternion).slerp(_q2.identity(), 0.5);
      b['foot' + n].quaternion.slerp(_q.setFromEuler(_e.set(lerp(-0.2, 0.5, fl), 0, s * 0.15)), kn);
      // the arms fly up and out as it goes, and lie loose above the shoulders
      const ux = lerp(lerp(-0.3, -2.3, fl), -2.0, land), uz = s * lerp(0.2, 0.75, fl);
      b['upper' + n].quaternion.slerp(_q.setFromEuler(_e.set(ux, 0, uz, 'YXZ')), kn);
      b['fore' + n].quaternion.slerp(_q.setFromEuler(_e.set(lerp(-0.2, -0.65, fl), 0, 0)), kn);
      b['elbow' + n].quaternion.copy(b['fore' + n].quaternion).slerp(_q2.identity(), 0.5);
      b['hand' + n].quaternion.slerp(_q.setFromEuler(_e.set(0.2, 0, s * 0.3)), kn);
    }
    b.spine.quaternion.slerp(_q.setFromEuler(_e.set(lerp(0.12, 0.02, fl), 0, 0)), kn); b.chest.quaternion.slerp(_q.setFromEuler(_e.set(lerp(0.1, 0, fl), 0, 0)), kn);
    b.neck.quaternion.slerp(_q.setFromEuler(_e.set(lerp(0.35, 0.05, fl), side * 0.35 * fl, 0, 'YXZ')), kn);
    b.head.quaternion.slerp(_q.setFromEuler(_e.set(lerp(0.25, -0.1, fl), side * 0.45 * fl, 0, 'YXZ')), kn);
    // the whole body topples back about the heels, then lies on the slope under it
    const sc = root.scale.z, pz = -0.12 * sc;
    _q.setFromAxisAngle(_v.set(1, 0, 0), -th);
    _w.set(0, 0, pz).applyQuaternion(_q);   // the heel after the turn; move the root so it stays put
    _v.set(0, -_w.y, pz - _w.z).applyQuaternion(root.quaternion);
    root.position.add(_v);
    root.quaternion.multiply(_q);
    _q.setFromUnitVectors(_v.set(0, 1, 0), this.gn); root.quaternion.premultiply(_q2.identity().slerp(_q, kn));
  }

  /** Killed: down onto the knees, then forward onto the face, lying on the slope of the ground. */
  private fall(b: Record<string, THREE.Bone>, root: THREE.Object3D): void {
    const d = this.dying, kn = ease(d / 0.2), fl = Math.pow(k01(d, 0.12, 0.42), 2.2), land = k01(d, 0.42, 0.5), bounce = Math.sin(land * Math.PI) * 0.06 * (1 - land);
    const phiEnd = Math.PI / 2 - 0.06, phi = phiEnd * fl, side = this.fallSide;
    // knees on the ground ahead of the feet; the thighs swing forward about them
    const K = _v.set(0, lerp(0.06, 0.115, fl), 0.13), thigh = 0.43;
    const hp = lerp(0.3, phiEnd, fl) - bounce;   // the trunk's pitch, forward
    const J = _w.set(0, K.y + thigh * Math.cos(phi), K.z + thigh * Math.sin(phi));
    const hipsKneel = v3(0, J.y + 0.055 * Math.cos(hp), J.z + 0.055 * Math.sin(hp));
    b.hips.position.lerp(hipsKneel, kn);
    b.hips.quaternion.slerp(_q.setFromEuler(_e.set(hp, side * 0.25 * fl, side * 0.35 * fl, 'YXZ')), kn);
    for (const n of ['L', 'R']) {
      const s = n === 'L' ? 1 : -1;
      const thighW = lerp(0, phi, 1), shinW = lerp(1.47, 1.5, fl), footW = 2.85;
      b['thigh' + n].quaternion.slerp(_q.setFromEuler(_e.set(thighW - hp, 0, s * 0.08)), kn);
      b['shin' + n].quaternion.slerp(_q.setFromEuler(_e.set(shinW - thighW, 0, 0)), kn);
      b['knee' + n].quaternion.copy(b['shin' + n].quaternion).slerp(_q2.identity(), 0.5);
      b['foot' + n].quaternion.slerp(_q.setFromEuler(_e.set(footW - shinW, 0, s * 0.2)), kn);
      // the arms: limp on the knees, flung out as it goes down, bent at the sides on the ground
      const ux = lerp(lerp(0.15, -1.1, fl), -0.55, land), uz = s * lerp(0.08, 0.55, fl), fx = lerp(-0.25, -0.9, fl);
      b['upper' + n].quaternion.slerp(_q.setFromEuler(_e.set(ux, 0, uz, 'YXZ')), kn);
      b['fore' + n].quaternion.slerp(_q.setFromEuler(_e.set(fx, 0, 0)), kn);
      b['elbow' + n].quaternion.copy(b['fore' + n].quaternion).slerp(_q2.identity(), 0.5);
      b['hand' + n].quaternion.slerp(_q.setFromEuler(_e.set(0.3, 0, s * 0.4)), kn);
    }
    const slump = lerp(0.2, -0.05, fl);
    b.spine.quaternion.slerp(_q.setFromEuler(_e.set(slump, 0, 0)), kn); b.chest.quaternion.slerp(_q.setFromEuler(_e.set(slump, 0, 0)), kn);
    b.neck.quaternion.slerp(_q.setFromEuler(_e.set(lerp(0.35, -0.25, fl), lerp(0, 0.5, fl) * (side >= 0 ? 1 : -1), 0, 'YXZ')), kn);
    b.head.quaternion.slerp(_q.setFromEuler(_e.set(lerp(0.3, -0.15, fl), lerp(0, 0.75, fl) * (side >= 0 ? 1 : -1), 0, 'YXZ')), kn);
    // the whole body lies down on the slope under it
    _q.setFromUnitVectors(_v.set(0, 1, 0), this.gn); root.quaternion.premultiply(_q2.identity().slerp(_q, kn));
  }

  /** the knock of the last hit, in the body's frame: forward and to its left */
  knock(e: PoseBody): void {
    const fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), d = e.lastHitDir;
    this.hitF = clamp(d.x * fx + d.z * fz, -1, 1); this.hitS = clamp(d.x * fz - d.z * fx, -1, 1);
  }
  /** the dying share, and the knock of a hit while it is fresh */
  private prime(p: Pose, e: PoseBody): void {
    if (p.state === 'stagger' || p.dying > 0) { if (p.t < 0.05 || this.dying === 0) this.knock(e); }
    // it falls away from the shot: over backwards when shot from in front, on its face from behind
    if (p.dying > 0 && this.dying === 0) { this.fallSide = this.hitS; this.fallBack = this.hitF < -0.3; }
    this.dying = p.dying > 0 ? p.dying : p.state === 'dead' ? 1 : 0;
  }
}

/** One built body of a person (near or far): an Avatar, its props in the hand, and on the far one a still cloak. */
class Body {
  readonly av: Avatar; readonly props: Partial<Record<Prop, THREE.SkinnedMesh>> = {};
  drawn: string | null = '?';
  private readonly cape: THREE.SkinnedMesh | null = null;
  private readonly kit: [string, string?]; private readonly bandolier: boolean;
  constructor(look: Look, build: [number, number], kit: [string, string?], readonly near: boolean, fx: CharFx, gp: V3, gn: V3) {
    this.kit = kit; this.bandolier = !!look.bandolier;
    const ground = (x: number, z: number, _y: number, n?: V3): number => { n?.copy(gn); return gp.y - (gn.x * (x - gp.x) + gn.z * (z - gp.z)) / Math.max(0.3, gn.y); };
    this.av = new Avatar({ phone: !near, look, cloak: near, scale: build, fx, ground, contact: near });
    const P = this.av.person;
    if (!near) {
      this.cape = new THREE.SkinnedMesh(capeGeometry(P, rgb(look.cloak)), P.mat); this.cape.bind(P.mesh.skeleton, P.mesh.bindMatrix);
      this.cape.boundingSphere = new THREE.Sphere(v3(0, 0.95, 0), 1.6); P.root.add(this.cape);
    }
    this.carry(kit[0] === 'lever' ? kit[0] : null, false, false, false);
  }
  /** the gun in hand (gear.ts id or null: slung or holstered) and which prop shows */
  carry(drawn: string | null, pot: boolean, knife: boolean, keg: boolean): void {
    if (drawn !== this.drawn) { this.drawn = drawn; this.av.setCarry(this.kit.filter((w): w is string => !!w), drawn, [], this.bandolier); }
    this.show('pot', pot); this.show('knife', knife); this.show('keg', keg);
  }
  private show(kind: Prop, on: boolean): void {
    let m = this.props[kind];
    if (!m) {
      if (!on) return;
      const P = this.av.person;
      m = new THREE.SkinnedMesh(propGeometry(P, kind), P.mat); m.bind(P.mesh.skeleton, P.mesh.bindMatrix);
      m.boundingSphere = new THREE.Sphere(v3(0, 1.1, 0), 2.2); m.castShadow = this.near; P.root.add(m); this.props[kind] = m;
    }
    m.visible = on;
  }
  shadow(on: boolean): void { this.av.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = on && this.near && (o as THREE.Mesh).material !== undefined && !((o as THREE.Mesh).material as THREE.Material).transparent; }); }
  dispose(): void {
    const seen = new Set<unknown>();
    this.av.group.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      if (!seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); }
      const mat = m.material as THREE.Material; if (!seen.has(mat)) { seen.add(mat); mat.dispose(); }
    });
    this.av.group.removeFromParent();
  }
}

/** a body standing still at the origin, for a pose with none (the zoo) */
const STILL: PoseBody = { id: 0, pos: { x: 0, y: 0, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: 0 }, scale: 1, attackTarget: { x: 0, y: 1.2, z: 10 }, lastHitDir: { x: 0, y: 0, z: 1 }, groundNormal: { x: 0, y: 1, z: 0 } };

/** The rig for an enemy person (rigs.ts buildRig, archetype 'human'). */
export function buildPersonRig(tint: number, boss: boolean, o: RigFor): RigInst {
  return new PersonRig(tint, boss, o);
}
void _m;
