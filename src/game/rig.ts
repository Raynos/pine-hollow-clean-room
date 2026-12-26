// Camera rig: third-person over-the-shoulder action camera that slides into first person
// whenever a ranged weapon is in hand. Owns recoil, shake, aim zoom and landing/step smoothing.
import * as THREE from 'three';
import { Layer, type Physics } from '../core/physics';
import { clamp, damp, noise2, smoothstep, wrapAngle } from '../core/noise';
import { AHEAD, ARM, HOLD, POST, armPlan, easeArm, heroAlpha, keepPitch, type ArmState } from './boom';
import { LENS_PROPS, type LensProps } from './lensprops';

/** The lens's ball, and the gap kept between it and what it meets, metres. */
const LENS = 0.24, SKIN = 0.05;
/** lane N: the shortest arm a tree's crown pulls the lens in to (the boughs have no colliders). Lane R4-A:
 *  1.3 m was the review's "snaps to point-blank behind the hood" running through the pines; the leaves
 *  now vanish within 45% of their fade's range of the lens (src/core/gfx.ts nearFade), so the arm need
 *  not dive into the hood to keep out of them. */
const CROWN_MIN = 1.8;
/** Lane R4-A: where the lens may end (CameraRig.keepClear): never within a small prop's clearance
 *  (src/game/lensprops.ts) nor inside a post or a trunk. Tried, in steps of `step`: shorter (down to
 *  `floor`), longer (up to the room the sweep found), or slid across the view (`sides`, metres); each way
 *  costs its distance times its weight, the way taken last frame `keep` times that (no flip-flop); the
 *  slide eases at `rate` (1/s). A post or a trunk is kept `bark` metres off where it is drawn (a trunk is
 *  drawn wider than its collider); the view's turn is looked ahead of by `look` seconds. The line from the
 *  lens to her chest (`chest` under the pivot, `lineN` points) must not pass through a prop over `hides`
 *  half-size (a hide on a stall's frame hid her whole). Running (over `run` m/s) the view never turns by itself: a turn of the
 *  view turns her run, and the review saw the view swing round in front of her. */
const CLEAR = { step: 0.1, floor: 1.2, sides: [0.25, 0.5, 0.75], costIn: 1, costOut: 3, costSide: 0.8, keep: 0.6, rate: 7, run: 1.2, bark: 0.3, look: 0.21, chest: 0.45, lineN: 10, hides: 0.2, cut: 0.15 } as const;
/** lane W: how far short of a crown's edge the lens is kept, metres. Half the lens's ball (lanes N to U)
 *  left the lens in the boughs on 79 frames of the camera bot's run, 72 of them at a gallop, and more
 *  once trunks no longer held the arm in among the trees; a margin past the ball buys the easing time. */
const CROWN_PAD = 0.36;
/** During talk the boom is a separate axis from the lens. A short shoulder orbit keeps
 * the view under porch roofs. Narrow the lens once the speaker is acquired. */
const TALK = { radius: 1.58, coverCost: 16, propHalf: 0.15, slender: 0.15 } as const;
/** lane U: the fastest the keep-the-hunter-in-view tilt turns the view, radians a second */
const TILT_RATE = 2.5;
/** lane U: how far the pivot may duck out of something solid (metres tried, the floor over the feet) and how fast */
const DUCK = { steps: [0, 0.3, 0.6, 0.9, 1.2], floor: 1.0, down: 5, up: 1.2 } as const;

export interface RigInput { feet: THREE.Vector3; crouch: boolean; speed: number; grounded: boolean; swimming: boolean; portrait: boolean; mounted?: boolean; exclude: number }

export class CameraRig {
  yaw = 0; pitch = 0.06;
  /** 0 = third person, 1 = first person (smoothed) */
  fp = 0;
  observing = false;
  private observation = 0;
  /** 0..1 aim-down-sights blend */
  ads = 0;
  wantFP = false; wantADS = false;
  /** aiming over the shoulder (third-person fighting): the sights zoom without going to first person */
  tpAim = false;
  adsZoom = 0.7; adsTime = 0.22;
  /** extra distance multiplier (rides, vistas) and optional override target for scripted moments */
  distScale = 1;
  /** Off indoors: under a roof the arm shortens straight back instead of craning up into the rafters. */
  craneOk = true;
  readonly eye = new THREE.Vector3();
  readonly forward = new THREE.Vector3();
  readonly right = new THREE.Vector3();
  /** base vertical fov after blends (weapon view uses its own) */
  fov = 60;
  bob = 0;
  private trauma = 0;
  private kickP = 0; private kickY = 0; private kickVP = 0; private kickVY = 0;
  private recoverP = 0;
  private fovPunch = 0;
  private dist = 3.6;
  private eyeH = 1.62;
  private smoothY = 0; private hasY = false;
  private landDip = 0; private landV = 0;
  private t = 0;
  private readonly pivot = new THREE.Vector3();
  private readonly tp = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');

  /** lane N: the trees' crowns (src/world/crowns.ts): the lens stops short of the boughs on its arm */
  crowns: { enter(o: THREE.Vector3, d: THREE.Vector3, len: number, pad?: number): number } | null = null;
  /** The view may turn by itself toward open space when the arm is shut in (off for scripted shots). */
  autoTurn = true;
  /** 0..1: how much of the hunter to draw; 0 when the lens is in the hood or in first person. */
  heroAlpha = 1;
  private crane = 0; private aside = 0; private tilt = 0; private duck = 0;
  /** lane R: the arm's length and how long it waits before it eases back out (boom.ts easeArm) */
  private readonly arm: ArmState = { dist: 3.6, hold: 0 };
  /** lane R: 0 on foot, 1 in the saddle, eased: the boom rises and lengthens as the rider does */
  private mountK = 0;
  /** lane R: a short jump of the feet (into the saddle, off it) is eased out of the pivot, not cut */
  private readonly lag = new THREE.Vector3(); private readonly lastFeet = new THREE.Vector3(); private hasFeet = false; private lastStep = 0;
  private readonly from = new THREE.Vector3(); private lastYaw = 0; private lastFeetX = 0; private lastFeetY = 0; private lastFeetZ = 0;
  /** lane R: scripted shots (a ride, a conversation) scale the arm by this, eased (src/game/stage.ts) */
  stageScale = 1; private stageK = 1; private scaleK = 1; private speedK = 0;
  private readonly probe = new THREE.Vector3(); private readonly at3 = new THREE.Vector3();
  /** What bound the arm this frame (for the camera bot's pop census, scripts/cambot.js): lengths, metres. */
  readonly why = { want: 0, free: 0, thin: 0, ahead: 0, crown: 0, target: 0, dist: 0, crane: 0, aside: 0, px: 0, py: 0, pz: 0 };
  private readonly cranes = ARM.cranes.map((a) => ({ a, free: 0 }));
  private readonly sides = ARM.sides.flatMap((a) => [{ turn: -1 as const, a, free: 0 }, { turn: 1 as const, a, free: 0 }]);
  private readonly thin = (h: number): boolean => this.physics.isThin(h, POST.radius);
  /** lane R4-A: the small built pieces the lens keeps off */
  props: LensProps = LENS_PROPS;
  /** lane R4-A: the way keepClear took last frame (0 none, 1 in, 2 out, 3 across), the slide it wants and has */
  private clearWay = 0; private slideWant = 0; private slide = 0;
  private readonly okP = new THREE.Vector3(); private readonly okD = new THREE.Vector3(); private readonly okD2 = new THREE.Vector3(); private clearYawLast = 0;
  /** lane R4-A: where the walk takes the pivot in CLEAR.look seconds (keepClear looks there too) */
  private readonly clearMove = new THREE.Vector3(); private readonly clearFeet = new THREE.Vector3(); private stuckIn = false;
  private okHit = false; private okEx = -1;
  private readonly okCb = (_t: unknown, h: number): void => {
    if (this.okHit || h === this.okEx || !this.physics.isThin(h, POST.radius)) return;
    const u = this.physics.upright(h);
    if (!u) { this.okHit = true; return; }
    const p = this.okP, drawn = u.label === 'tree' ? u.r * 1.35 + 0.06 : u.r + 0.05;
    if (p.y > u.y - u.hh - CLEAR.bark && p.y < u.y + u.hh + CLEAR.bark && Math.hypot(p.x - u.x, p.z - u.z) < drawn + CLEAR.bark) this.okHit = true;
  };
  private readonly solid = (h: number): boolean => !this.physics.isThin(h, POST.radius);

  constructor(private readonly camera: THREE.PerspectiveCamera, private readonly physics: Physics) {}

  /** The arm's direction from the pivot: back along the view at `yaw`, `crane` radians above it, over the shoulder. */
  private armDir(out: THREE.Vector3, yaw: number, pitch: number, crane: number, side: number, lift: number): THREE.Vector3 {
    const e = Math.min(1.5, crane - pitch), ce = Math.cos(e), sy = Math.sin(yaw), cy = Math.cos(yaw);
    return out.set(sy * ce + cy * side, Math.sin(e) + lift, cy * ce - sy * side).normalize();
  }
  /** Room for the lens along `dir` from the pivot, up to `want`, against walls, rock and ground (not trunks or posts). */
  private reach(dir: THREE.Vector3, want: number, exclude: number): number {
    const d = this.physics.sphereCastWhere(this.pivot, dir, LENS, want, Layer.World, exclude, this.solid);
    return d >= want ? want : Math.max(0, d - SKIN);
  }

  look(dx: number, dy: number): void {
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, -1.45, 1.45);
  }
  /** weapon recoil in degrees: `rise` kicks the view up (partly recovering), `side` is random horizontal */
  recoil(rise: number, side: number, recover: number): void {
    const r = rise * Math.PI / 180;
    this.kickVP += r * 22; this.kickVY += (Math.random() - 0.5) * 2 * side * Math.PI / 180 * 22;
    this.recoverP = recover;
  }
  shake(amount: number): void { this.trauma = Math.min(1, this.trauma + amount); }
  punch(fov: number): void { this.fovPunch = Math.max(this.fovPunch, fov); }
  land(impact: number): void { this.landV -= Math.min(impact, 16) * 0.22; }
  snap(feet: THREE.Vector3): void {
    this.hasY = false; this.smoothY = feet.y; this.lag.set(0, 0, 0); this.hasFeet = false; this.lastStep = 0; this.scaleK = this.distScale;
    this.talkFocus = null; this.talkK = this.talkOrbit = this.orbit = 0;
  }

  /**
   * Lane U: the yaw near `prefer` that shows the hunter best from where she stands: the arm has its room
   * behind her (the arm rule's own sweep) and the view ahead is not filled by something close (the
   * landing frame of a zipline, a wall). Used for the first moment after a ride.
   */
  clearYaw(feet: THREE.Vector3, prefer: number, exclude: number): number {
    const want = 3.5, lift = 0.11, side = 0.62 / want, pitch = 0.06;
    this.pivot.set(feet.x, feet.y + 1.62, feet.z);
    let best = prefer, bestS = -Infinity;
    for (let k = -8; k < 8; k++) {
      const yaw = prefer + k * Math.PI / 8;
      const room = this.reach(this.armDir(this.probe, yaw, pitch, 0, side, lift), want, exclude);
      const thin = this.thinHold(this.pivot, this.probe, room, exclude, POST.clear);
      // how far the view sees past her: a fan of rays across the middle of the picture, at hip and brow
      let open = 0;
      for (const da of [-0.5, -0.25, 0, 0.25, 0.5]) for (const dy of [-0.6, 0.2]) {
        this.at3.set(-Math.sin(yaw + da), 0, -Math.cos(yaw + da)); this.from.copy(this.pivot); this.from.y += dy;
        const h = this.physics.raycast(this.from, this.at3, 8, Layer.World, exclude);
        open += (h ? h.dist : 8) / 10;
      }
      const s = Math.min(room, thin) + open * 0.6 - Math.abs(k) * 0.1;
      if (s > bestS) { bestS = s; best = yaw; }
    }
    return best;
  }

  talkFocus: { x: number; y: number; z: number } | null = null;
  talkHeight = 1.63;
  talkPitch = 0;
  framingExchange = false;
  private talkOrbit = 0;
  private talkK = 0;
  private orbit = 0;
  private readonly subject = new THREE.Vector3();

  /** Choose the shoulder that leaves a clear view of the face and hands. In wide layouts
   * the hunter frames the edge of the shot. On a narrow phone favour a clean single. */
  talkYaw(feet: THREE.Vector3, speaker: { x: number; y: number; z: number }, prefer: number, exclude: number, want: number, portrait = false): number {
    const radius = Math.min(want, TALK.radius), aspect = this.camera.aspect;
    this.pivot.set(feet.x, feet.y + 1.62, feet.z);
    let best = 0, bestScore = -Infinity;
    for (const angle of [0.68, 0.54, 0.8, 0.4, 0.98, 1.2, 1.45]) for (const sign of [1, -1]) {
      const orbit = angle * sign, yaw = prefer + orbit;
      const room = this.reach(this.armDir(this.probe, yaw, 0, 0, 0, 0), radius, exclude);
      this.at3.copy(this.pivot).addScaledVector(this.probe, room);
      const dx = speaker.x - this.at3.x, dz = speaker.z - this.at3.z, depth = Math.hypot(dx, dz);
      const toFace = Math.atan2(-dx,-dz), rx = Math.cos(toFace), rz = -Math.sin(toFace);
      const clearance = Math.abs((feet.x - this.at3.x) * rx + (feet.z - this.at3.z) * rz);
      // Score the same framing we will render, including the wider miner shot.
      const rise = speaker.y + this.talkHeight - this.at3.y;
      const tanV = this.talkTan(portrait, depth, rise), tanH = tanV * aspect;
      const targetYaw = toFace + sign * Math.atan((portrait ? 0.08 : 0.27) * tanH);
      const pitch = Math.atan2(rise, depth) - Math.atan((this.talkHeight < 1.35 ? 0.24 : 0.36) * tanV);
      const cover = this.talkCover(this.at3, targetYaw, pitch, tanH, tanV, depth - 0.5, Math.min(feet.y, speaker.y) + 0.45, exclude);
      const preferred = this.framingExchange ? 0.98 : portrait ? 0.68 : 0.54;
      let score = -TALK.coverCost * cover - Math.abs(angle - preferred) * 2;
      if (!this.lensOk(this.at3.x,this.at3.y,this.at3.z,exclude)) score -= 6;
      score -= (radius - room) * 2 + Math.max(0,0.54 - clearance) * 12;
      // A small preference for the right shoulder and a larger one for keeping the current side.
      if (sign > 0) score += 0.12;
      if (this.talkK > 0.5 && Math.sign(this.talkOrbit) === sign) score += 0.4;
      for (const h of [0, -0.28, -0.55]) for (const x of [-0.12, 0, 0.12]) {
        this.from.set(speaker.x + rx * x, speaker.y + this.talkHeight + h, speaker.z + rz * x).sub(this.at3);
        const len = this.from.length();
        if (len < 0.05) continue;
        this.from.multiplyScalar(1 / len);
        // A shield or a stall valance can hide a face without having a body in the physics world.
        const prop = h === 0 && this.props.ray(this.at3.x, this.at3.y, this.at3.z,
          this.from.x, this.from.y, this.from.z, len - 0.12, TALK.propHalf) < Infinity;
        if (prop || this.physics.sphereCastWhere(this.at3, this.from, 0.03, len - 0.05, Layer.World, exclude, this.solid) < len - 0.05)
          score -= h === 0 ? 6 : 1;
      }
      if (score > bestScore) { bestScore = score; best = orbit; }
    }
    this.talkOrbit = best;
    return prefer;
  }

  private talkTan(portrait: boolean, depth: number, dy: number): number {
    const halfHeight = portrait ? 1.02 : this.talkHeight < 1.35 ? 0.84 : 0.64;
    return clamp(halfHeight / Math.max(0.5, Math.hypot(depth, dy)), 0.14, 0.6);
  }

  /** Lane R4-A: the share of a view from `lens` (yaw, pitch) whose rays meet something solid nearer than
   *  `far` and higher than `floorY` (not the floor it stands on), on a 6 by 5 grid across the frame. */
  private talkCover(lens: THREE.Vector3, yaw: number, pitch: number, tanH: number, tanV: number, far: number, floorY: number, exclude: number): number {
    if (far < 0.3) return 0;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    const fx = -sy * cp, fy = sp, fz = -cy * cp, rx = cy, rz = -sy, ux = sy * sp, uy = cp, uz = cy * sp;
    let n = 0, hit = 0;
    for (const a of [-0.83, -0.5, -0.17, 0.17, 0.5, 0.83]) for (const b of [-0.8, -0.4, 0, 0.4, 0.8]) {
      const dx = fx + rx * a * tanH + ux * b * tanV, dy = fy + uy * b * tanV, dz = fz + rz * a * tanH + uz * b * tanV, l = Math.hypot(dx, dy, dz);
      this.okD.set(dx / l, dy / l, dz / l); n++;
      const len = far / Math.max(0.2, (dx * fx + dy * fy + dz * fz) / l);
      const h = this.physics.raycast(lens, this.okD, len, Layer.World, exclude);
      if (h && h.point.y > floorY && !this.physics.isThin(h.collider, POST.radius) && !this.physics.isSlender(h.collider, TALK.slender)) { hit++; continue; }
      // an awning, a cloth roof, a beam: drawn with no collider, listed in the lens props
      const d = this.okD, t = this.props.ray(lens.x, lens.y, lens.z, d.x, d.y, d.z, h ? h.dist : len, TALK.propHalf);
      if (t < Infinity && lens.y + d.y * t > floorY) hit++;
    }
    return hit / n;
  }

  /** where the last thinHold first met a thin thing on its arm (Infinity: none) */
  private thinFirst = Infinity;
  /** Lane R: the length a trunk or a post leaves the arm: passed while it stays well in front of the lens,
   *  else the lens stops short of it; every thin thing on the arm is asked, not only the first (a second
   *  trunk behind the first used to hold the lens inside it). Lane U: from any origin along any direction. */
  private thinHold(o: THREE.Vector3, dir: THREE.Vector3, free: number, exclude: number, clear: number): number {
    let from = 0; this.thinFirst = Infinity;
    for (let k = 0; k < 5 && from < free; k++) {
      this.at3.copy(o).addScaledVector(dir, from);
      const at = from + this.physics.sphereCastWhere(this.at3, dir, LENS + POST.pad, free - from, Layer.World, exclude, this.thin);
      if (k === 0) this.thinFirst = at;
      if (at >= free) return free;
      if (free - at < clear) return at;
      from = at + 2 * (POST.radius + LENS + POST.pad);
    }
    return free;
  }

  /** Lane R4-A: may the lens sit at (x, y, z): clear of every small prop's clearance and of posts and trunks? */
  private lensOk(x: number, y: number, z: number, exclude: number): boolean {
    if (this.props.at(x, y, z)) return false;
    this.okHit = false; this.okEx = exclude;
    this.physics.overlapSphere(this.okP.set(x, y, z), 0.6 * 0.35 + 0.06 + CLEAR.bark, Layer.World, this.okCb);
    return !this.okHit;
  }

  /** Lane R4-A: is the line from the lens (`L` along the arm, `s` across) to the hunter's chest free of a
   *  prop big enough to hide her (posts and trunks fade there; a hide or a sign does not)? */
  private seesHer(L: number, s: number): boolean {
    const P = this.pivot, d = this.dir, R = this.right;
    const lx = P.x + d.x * L + R.x * s, ly = P.y + d.y * L, lz = P.z + d.z * L + R.z * s, cy = P.y - CLEAR.chest;
    for (let k = 1; k < CLEAR.lineN; k++) {
      const t = k / CLEAR.lineN;
      if (this.props.blocks(lx + (P.x - lx) * t, ly + (cy - ly) * t, lz + (P.z - lz) * t, CLEAR.hides)) return false;
    }
    return true;
  }

  /**
   * Lane R4-A: the arm's length when its end at `want` would be inside a small prop's clearance or a post
   * or a trunk (a thin thing far along the arm is looked past; only the lens's own place is asked): the
   * nearest clear place by CLEAR's costs, shorter, longer (no further than `free`, the room before a
   * wall) or slid across the view (sets slideWant). Nothing clear near: `want` as it was.
   */
  private keepClear(want: number, free: number, exclude: number, ahead: THREE.Vector3 | null): number {
    const P = this.pivot, d = this.dir, R = this.right;
    // the view turning: where the arm will point in a moment; a prop met there is eased in for now
    if (ahead) {
      const m = this.clearMove;
      const a = (L: number): boolean => this.lensOk(P.x + m.x + ahead.x * L, P.y + m.y + ahead.y * L, P.z + m.z + ahead.z * L, exclude);
      if (!a(want)) for (let L = want - CLEAR.step; L >= CLEAR.floor; L -= CLEAR.step) if (a(L)) { want = L; break; }
    }
    const ok = (L: number, s = 0): boolean => this.lensOk(P.x + d.x * L + R.x * s, P.y + d.y * L, P.z + d.z * L + R.z * s, exclude) && this.seesHer(L, s);
    if (ok(want)) { this.clearWay = 0; this.slideWant = 0; return want; }
    let inL = -1, outL = -1, side = 0;
    for (let L = want - CLEAR.step; L >= CLEAR.floor; L -= CLEAR.step) if (ok(L)) { inL = L; break; }
    for (let L = want + CLEAR.step; L <= free + 1e-6; L += CLEAR.step) if (ok(L)) { outL = L; break; }
    this.okD.copy(P).addScaledVector(d, want);
    const first = this.slide < 0 ? -1 : 1;
    across: for (const s of CLEAR.sides) for (const sg of [first, -first]) {
      this.probe.copy(R).multiplyScalar(sg);
      if (this.physics.sphereCastWhere(this.okD, this.probe, LENS, s + SKIN, Layer.World, exclude, this.solid) < s + SKIN) continue;
      if (ok(want, s * sg)) { side = s * sg; break across; }
    }
    const k = (way: number): number => (way === this.clearWay ? CLEAR.keep : 1);
    let best = Infinity, way = 0;
    if (inL >= 0 && (want - inL) * CLEAR.costIn * k(1) < best) { best = (want - inL) * CLEAR.costIn * k(1); way = 1; }
    if (outL >= 0 && (outL - want) * CLEAR.costOut * k(2) < best) { best = (outL - want) * CLEAR.costOut * k(2); way = 2; }
    if (side !== 0 && Math.abs(side) * CLEAR.costSide * k(3) < best) { best = Math.abs(side) * CLEAR.costSide * k(3); way = 3; }
    this.clearWay = way; this.slideWant = way === 3 ? side : 0;
    if (way === 2) this.arm.hold = 0;   // out of a post's way: at once, not after the arm's wait
    return way === 1 ? inL : way === 2 ? outL : want;
  }

  update(dt: number, i: RigInput): void {
    this.t += dt;
    const cam = this.camera;
    if (i.mounted) { this.wantFP = false; this.wantADS = false; this.fp = this.ads = 0; }
    const watching = this.observing && !i.mounted;
    const atEye = this.wantFP || watching;
    this.observation = damp(this.observation, watching ? 1 : 0, watching ? 5.8 : 11, dt);
    this.fp = damp(this.fp, atEye ? 1 : 0, 9, dt);
    if (Math.abs(this.fp - (atEye ? 1 : 0)) < 0.002) this.fp = atEye ? 1 : 0;
    this.ads = clamp(this.ads + (!watching && this.wantADS && (this.wantFP || this.tpAim) ? dt : -dt) / Math.max(0.08, this.adsTime), 0, 1);
    const fp = smoothstep(0, 1, this.fp), ads = smoothstep(0, 1, this.ads);

    // recoil spring: fast kick, the view keeps most of the rise (the player pulls down), the rest settles
    this.kickP += this.kickVP * dt; this.kickY += this.kickVY * dt;
    this.kickVP = damp(this.kickVP, 0, 26, dt); this.kickVY = damp(this.kickVY, 0, 26, dt);
    const settle = 1 - Math.exp(-this.recoverP * 3.2 * dt);
    const giveP = this.kickP * settle, giveY = this.kickY * settle;
    this.kickP -= giveP; this.kickY -= giveY;
    this.pitch = clamp(this.pitch + giveP * 0.45, -1.45, 1.45); this.yaw += giveY * 0.6;

    // vertical smoothing of steps and landings
    if (!this.hasY) { this.smoothY = i.feet.y; this.hasY = true; }
    this.smoothY = i.grounded ? damp(this.smoothY, i.feet.y, 18, dt) : i.feet.y;
    if (Math.abs(this.smoothY - i.feet.y) > 1.2) this.smoothY = i.feet.y;
    this.landV += (-this.landDip * 120 - this.landV * 14) * dt; this.landDip += this.landV * dt;
    this.eyeH = damp(this.eyeH, i.swimming ? 0.5 : i.crouch ? 1.08 : 1.62, 12, dt);

    // head bob (first person only, restrained)
    const run = clamp(i.speed / 5.4, 0, 1.4) * (i.grounded ? 1 : 0);
    this.bob += dt * (5.2 + run * 5.4) * (run > 0.05 ? 1 : 0);
    const bobY = Math.sin(this.bob * 2) * 0.028 * run * (1 - ads * 0.8), bobX = Math.cos(this.bob) * 0.02 * run * (1 - ads * 0.8);

    // Release the orbit and focus together on a manual look or the end of a conversation.
    // Keep the gameplay heading independent so closing the dialogue still faces the speaker.
    if (this.talkFocus) this.subject.set(this.talkFocus.x, this.talkFocus.y + this.talkHeight, this.talkFocus.z);
    this.talkK = damp(this.talkK, this.talkFocus ? 1 : 0, this.talkFocus ? 4 : 9, dt);
    if (this.talkK < 0.001) this.talkK = 0;
    const focus = smoothstep(0, 1, this.talkK);
    this.orbit = damp(this.orbit, this.talkFocus ? this.talkOrbit : 0, this.talkFocus ? 4 : 9, dt);
    if (Math.abs(this.orbit) < 0.001) this.orbit = 0;
    const pitch = this.pitch + this.kickP, yaw = this.yaw + this.kickY + this.orbit;
    const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw);
    this.forward.set(-sy * cp, sp, -cy * cp);
    this.right.set(cy, 0, -sy);

    // first-person eye
    this.eye.set(i.feet.x, this.smoothY + this.eyeH + this.landDip + bobY * fp, i.feet.z).addScaledVector(this.right, bobX * fp);

    // third-person boom
    const shoulder = (i.portrait ? 0.34 : 0.62) * (1 - focus);
    this.mountK = damp(this.mountK, i.mounted ? 1 : 0, 3.2, dt); const mk = smoothstep(0, 1, this.mountK);
    this.stageK = damp(this.stageK, this.stageScale, 2.2, dt);
    // lane U: the room's and the speed's share of the arm are eased too: set at once, a door or the end of a
    // gallop shortened the arm in one frame (the sweep only looks as far as the arm wants)
    this.scaleK = damp(this.scaleK, this.distScale, 3, dt); this.speedK = damp(this.speedK, clamp(i.speed - 5.5, 0, 3) * 0.05, 2, dt);
    const travel = (i.portrait ? 4.3 : 3.5) * this.scaleK * this.stageK * (1 + 0.45 * mk) * (1 + this.speedK);
    const want = travel + (Math.min(TALK.radius, travel) - travel) * focus;
    const lift = (i.portrait ? 0.2 : 0.11) * (1 - focus), side = shoulder / want;
    if (this.hasFeet) {
      const jx = i.feet.x - this.lastFeet.x, jz = i.feet.z - this.lastFeet.z, j = Math.hypot(jx, jz);
      // lane U: a step no longer than the last one is the walk or a ride going on, not a jump (a ride
      // moves the feet by teleport, with no speed: at 30 fps its every step was read as a jump)
      if (j > Math.max(i.speed * dt, this.lastStep * 1.5) + 0.35 && j < 6) { this.lag.x -= jx; this.lag.z -= jz; }
      this.lastStep = j;
    }
    this.lastFeet.copy(i.feet); this.hasFeet = true;
    // lane U: eased out of the pivot no faster than ARM's own pace in (a 3 m step onto a ride was 15 m/s)
    { const l = this.lag.length(), k = Math.max(Math.exp(-5 * dt), l > 0 ? 1 - HOLD.vIn * dt / l : 0); this.lag.multiplyScalar(Math.max(0, k)); }
    if (this.lag.lengthSq() < 1e-6) this.lag.set(0, 0, 0);
    this.pivot.set(i.feet.x + this.lag.x, this.smoothY + (i.crouch && !i.mounted ? 1.25 : 1.62) + (2.15 - 1.62) * mk + this.landDip * 0.5, i.feet.z + this.lag.z);
    // lane U: the pivot itself is never left in something solid: in the saddle it rides half a metre higher
    // than on foot, where a giant's root flare can hang over the road (the crag road at -104, -141), and with
    // the pivot in the wood the arm had no room at all and the lens sat in the trunk. It ducks, eased, to
    // the highest clear point no lower than a metre over the feet, and comes back up slowly.
    if (this.fp < 0.5) {
      let drop = 0;
      for (const d of DUCK.steps) {
        if (this.pivot.y - d < i.feet.y + DUCK.floor) break;
        let hit = false;
        this.probe.set(this.pivot.x, this.pivot.y - d, this.pivot.z);
        this.physics.overlapSphere(this.probe, LENS, Layer.World, (_t, h) => { if (h !== i.exclude && !hit && this.physics.labels.get(h) !== 'terrain') hit = true; });
        drop = d; if (!hit) break;
      }
      this.duck += clamp(drop - this.duck, -DUCK.up * dt, DUCK.down * dt);
    } else this.duck = 0;
    this.pivot.y -= this.duck;
    // The arm is swept with the lens's own ball against everything solid (rules in boom.ts). Shut in, it
    // cranes up over the hood; with no room up either, the view turns along the wall to a side with room.
    const third = this.fp < 0.5;
    let craneWant = 0;
    const straight = this.reach(this.armDir(this.dir, yaw, pitch, 0, side, lift), want, i.exclude);
    if (third && !this.talkFocus && this.craneOk && straight < Math.min(want, ARM.craneAt)) {
      for (const c of this.cranes) c.free = this.reach(this.armDir(this.probe, yaw, pitch, c.a, side, lift), want, i.exclude);
      for (const s of this.sides) s.free = this.reach(this.armDir(this.probe, yaw + s.turn * s.a, pitch, ARM.cranes[0], side, lift), want, i.exclude);
      const plan = armPlan({ want, straight, cranes: this.cranes, sides: this.sides });
      craneWant = plan.crane;
      if (plan.turn && this.autoTurn && i.speed < CLEAR.run) this.yaw += plan.turn * (this.dist < 1 ? ARM.turnHurry : ARM.turnRate) * dt;
    }
    this.crane = damp(this.crane, craneWant, craneWant > this.crane ? (this.dist < 1.5 ? 24 : 12) : 2.5, dt);
    if (this.crane < 0.002) this.crane = 0;
    this.armDir(this.dir, yaw, pitch, this.crane, side, lift);
    const free = this.reach(this.dir, want, i.exclude);
    // Lane W: a trunk or a post on the arm no longer stops the lens: lanes R and U stopped it short of one
    // within 2 m of the lens, which pulled the view in onto the hunter by every post of the lodge porch
    // and every trunk of the first walk, and one nearer her than that stood in the middle of the picture.
    // Now the arm passes them and they fade where they cross the line to her (src/game/occluders.ts); a
    // lens inside one sees nothing of it (its faces all point away), and one right at the lens is cut.
    let target = free;
    const w = this.why; w.want = want; w.free = free; w.thin = target; w.ahead = w.crown = want;
    const hard = target;
    // lane R: where the arm will be a moment from now (the view turning, the hunter moving): a wall coming
    // is met by easing in ahead of it, so the hard stop below seldom has to cut the arm short.
    // Lane U: the walk is looked ahead of at any speed (a gallop used to switch it off), and the look ahead
    // asks crowns as well as walls, so the arm is already in when one swings onto it.
    if (third) {
      const rate = clamp(wrapAngle(yaw - this.lastYaw) / Math.max(dt, 1e-3), -6, 6), idt = 1 / Math.max(dt, 1e-3);
      const vx = (i.feet.x - this.lastFeetX) * idt, vy = (i.feet.y - this.lastFeetY) * idt, vz = (i.feet.z - this.lastFeetZ) * idt;
      for (const h of AHEAD.horizons) {
        const turn = rate * h.turn;
        let mx = vx * h.move, my = vy * h.move, mz = vz * h.move;
        const ml = Math.hypot(mx, my, mz);
        if (ml > h.far * 4) mx = my = mz = 0; else if (ml > h.far) { mx *= h.far / ml; my *= h.far / ml; mz *= h.far / ml; }
        this.from.copy(this.pivot); this.from.x += mx; this.from.y += my; this.from.z += mz;
        if (Math.abs(turn) < 0.02 && this.from.distanceToSquared(this.pivot) < 1e-4) break;
        const d = this.armDir(this.probe, yaw + turn, pitch, this.crane, side, lift);
        const room = this.physics.sphereCastWhere(this.from, d, LENS + AHEAD.wallMargin, want, Layer.World, i.exclude, this.solid);
        // lane R4-A: a wall met only where the walk will take her is eased toward, not dived for: from a
        // pivot moved ahead the arm comes in no shorter than ARM.min unless the room now is shorter (the
        // review's sprint sideways into the pines pulled it to 1.1 m off a giant she slid along)
        const floor = mx !== 0 || my !== 0 || mz !== 0 ? Math.min(ARM.min, free) : ARM.min * 0.5;
        let ahead = room < want ? Math.max(floor, room - SKIN) : want;
        if (this.crowns && ahead > CROWN_MIN) { const c = this.crowns.enter(this.from, d, ahead, CROWN_PAD); if (c < ahead) ahead = Math.max(CROWN_MIN, c - SKIN); }
        if (ahead < w.ahead) { w.ahead = ahead; target = Math.min(target, ahead); }
      }
    }
    this.lastYaw = yaw; this.lastFeetX = i.feet.x; this.lastFeetY = i.feet.y; this.lastFeetZ = i.feet.z;
    // lane N: a crown on the arm: the lens stops at its edge, not among the needles (down to CROWN_MIN).
    // Lane U: eased in like the look-ahead (boughs have no collider to keep out of): cutting the arm at a
    // crown was nine in ten of the view's jumps at a gallop.
    if (third && this.crowns && target > CROWN_MIN) { const c = this.crowns.enter(this.pivot, this.dir, target, CROWN_PAD); if (c < target) target = w.crown = Math.max(CROWN_MIN, c - SKIN); }
    // lane R4-A: the lens never ends in a small prop, a post or a trunk (keepClear)
    if (third) {
      const turn = clamp(wrapAngle(yaw - this.clearYawLast) / Math.max(dt, 1e-3), -6, 6) * CLEAR.look;
      this.clearYawLast = yaw;
      this.clearMove.set(i.feet.x - this.clearFeet.x, 0, i.feet.z - this.clearFeet.z).multiplyScalar(CLEAR.look / Math.max(dt, 1e-3));
      if (this.clearMove.lengthSq() > 4) this.clearMove.set(0, 0, 0);   // a teleport, not a walk
      this.clearFeet.copy(i.feet);
      const moving = this.clearMove.lengthSq() > 1e-4;
      target = this.keepClear(target, free, i.exclude, Math.abs(turn) > 0.02 || moving ? this.armDir(this.okD2, yaw + turn, pitch, this.crane, side, lift) : null);
    } else { this.clearWay = 0; this.slideWant = 0; }
    // lane R: eased in, held, eased out; never past what the sweep found clear (boom.ts easeArm)
    const was = this.dist;
    this.arm.dist = this.dist; this.dist = easeArm(this.arm, target, Math.min(free, hard), dt);
    // lane R4-A: a lens already in a post or a prop's clearance comes out of it within a few frames, in or
    // out, by steps no longer than CLEAR.cut (the arm's wait before it goes out is for flickers, not this)
    this.stuckIn = false;
    if (third && !this.lensOk(this.pivot.x + this.dir.x * was + this.right.x * this.slide, this.pivot.y + this.dir.y * was, this.pivot.z + this.dir.z * was + this.right.z * this.slide, i.exclude)) {
      this.stuckIn = true;
      if (target < was) this.dist = Math.min(this.dist, Math.max(target, was - CLEAR.cut));
      else if (target > was) { this.dist = Math.max(this.dist, Math.min(target, free, was + CLEAR.cut)); this.arm.hold = 0; }
    }
    w.target = target; w.dist = this.dist; w.crane = this.crane; w.px = this.pivot.x; w.py = this.pivot.y; w.pz = this.pivot.z;
    this.tp.copy(this.pivot).addScaledVector(this.dir, this.dist);
    // a wall at the lens's elbow fills that side of the picture: the lens steps away as far as the other side has room
    let asideWant = 0;
    if (third) {
      const R = 0.9;
      const r = this.physics.sphereCastWhere(this.tp, this.right, LENS, R, Layer.World, i.exclude, this.solid);
      const l = this.physics.sphereCastWhere(this.tp, this.probe.copy(this.right).negate(), LENS, R, Layer.World, i.exclude, this.solid);
      if (r < R && l > r) asideWant = -Math.min(R - r, l - SKIN) * 0.5;
      else if (l < R && r > l) asideWant = Math.min(R - l, r - SKIN) * 0.5;
    }
    this.aside = damp(this.aside, asideWant, 6, dt); w.aside = this.aside;
    this.slide = damp(this.slide, this.slideWant, this.stuckIn ? CLEAR.rate * 3 : CLEAR.rate, dt); if (Math.abs(this.slide) < 0.002 && this.slideWant === 0) this.slide = 0;
    const across = this.aside + this.slide;
    if (Math.abs(across) > 0.002) {
      this.probe.copy(this.right).multiplyScalar(Math.sign(across));
      const room = this.physics.sphereCastWhere(this.tp, this.probe, LENS, Math.abs(across) + SKIN, Layer.World, i.exclude, this.solid) - SKIN;
      this.tp.addScaledVector(this.probe, Math.max(0, Math.min(Math.abs(across), room)));
    }

    cam.position.lerpVectors(this.tp, this.eye, fp);
    // the hunter fades out when the lens is in the hood
    // Lane W: by the lens's distance from her body (feet to the top of the head), not across the ground
    // only: a lens craned up over her (a giant's root flare at her back, on a tall phone screen most of
    // all) is a metre above the hood, yet it stood less than 0.55 m out across the ground and hid her
    const top = this.pivot.y + 0.15, ly = cam.position.y, dy = ly > top ? ly - top : ly < i.feet.y ? i.feet.y - ly : 0;
    this.heroAlpha = third ? heroAlpha(Math.hypot(cam.position.x - i.feet.x, dy, cam.position.z - i.feet.z)) : 0;
    // a craned lens looks down just enough to keep the hunter in the picture; aim (forward) is untouched
    let tilt = 0;
    if (this.crane > 0 && fp < 1) {
      const elev = Math.atan2(this.pivot.y - 0.55 - this.tp.y, Math.max(0.2, Math.hypot(this.tp.x - this.pivot.x, this.tp.z - this.pivot.z)));
      tilt = (keepPitch(pitch, elev, cam.fov * Math.PI / 360) - pitch) * Math.min(1, this.crane / ARM.cranes[0]);
    }
    // lane U: that tilt follows the lens's place, which can move fast in a tight spot: it is eased, and
    // turns the view no faster than TILT_RATE (a lens shut in under a metre tipped it a radian in a frame)
    this.tilt += clamp((tilt - this.tilt) * (1 - Math.exp(-10 * dt)), -TILT_RATE * dt, TILT_RATE * dt);
    const viewPitch = pitch - 0.14 * mk + this.tilt * (1 - fp);   // in first person the view is the aim

    // shake
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    const s = this.trauma * this.trauma;
    const n = this.t * 34;
    const shP = (noise2(n, 1.3) - 0.5) * 0.09 * s, shY = (noise2(n, 7.7) - 0.5) * 0.09 * s, shR = (noise2(n, 13.1) - 0.5) * 0.11 * s;
    // Aim from the actual swept position, even when a nearby wall shortened the boom.
    let lensYaw = yaw, lensPitch = viewPitch, fov = 0;
    if (focus > 0) {
      const dx = this.subject.x - cam.position.x, dy = this.subject.y - cam.position.y, dz = this.subject.z - cam.position.z;
      const depth = Math.hypot(dx, dz), sign = clamp(this.orbit * 3, -1, 1) * (1 - fp);
      // Keep headroom above the short miners for helmets and the returning hand.
      const tanV = this.talkTan(i.portrait, depth, dy);
      fov = 360 / Math.PI * Math.atan(tanV);
      const aimYaw = Math.atan2(-dx, -dz) + sign * Math.atan((i.portrait ? 0.08 : 0.27) * tanV * cam.aspect);
      const aimPitch = Math.atan2(dy, depth) - Math.atan((this.talkHeight < 1.35 ? 0.24 : 0.36) * tanV);
      lensYaw += wrapAngle(aimYaw - yaw) * focus;
      lensPitch += (aimPitch - viewPitch) * focus;
      // Closing a conversation hands back firing immediately, even during
      // the pull-out. Keep the aiming ray aligned through that transition.
      this.forward.set(-Math.sin(lensYaw) * Math.cos(lensPitch), Math.sin(lensPitch), -Math.cos(lensYaw) * Math.cos(lensPitch));
      this.right.set(Math.cos(lensYaw), 0, -Math.sin(lensYaw));
    }
    this.e.set(lensPitch + shP, lensYaw + shY, shR + bobX * 0.3 * fp, 'YXZ');
    cam.quaternion.setFromEuler(this.e);

    // field of view
    this.fovPunch = damp(this.fovPunch, 0, 9, dt);
    const tpFov = i.portrait ? 84 : 60, fpFov = i.portrait ? 94 : 68;
    const base = tpFov + (fpFov - tpFov) * fp;
    const zoomed = 2 * Math.atan(Math.tan(base * Math.PI / 360) * this.adsZoom) * 180 / Math.PI;
    this.fov = base + (zoomed - base) * ads + this.fovPunch + clamp(i.speed - 5.6, 0, 2.2) * 2.2 * (1 - ads);
    // Cross the shoulder before tightening the lens. Use the same eye and
    // sight line as play so a wall or a bent knee still determines the view.
    this.fov += ((i.portrait ? 72 : 43) - this.fov) * smoothstep(0, 1, this.observation) * fp;
    this.fov += (fov - this.fov) * focus;
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
}
