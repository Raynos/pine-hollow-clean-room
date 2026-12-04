// Player locomotion on top of CharacterBody: speeds, acceleration, jumping, landing, slopes,
// wading/swimming, footsteps. No rendering, no camera. Allocation-free per frame.
import * as THREE from 'three';
import { clamp, smoothstep } from '../core/noise';
import { CHARACTER, type CharacterBody, type Physics } from '../core/physics';
import { CLAMBER, ROUND, blocked, chooseSide, clamberAt, clamberable, roundStep, sideSpot, slideStep, tickHold, type RoundHold } from './footing';

export interface MoveIntent {
  /** -1..1 strafe (right +) and forward (+); analog magnitude picks walk vs run. */
  x: number;
  y: number;
  /** Camera yaw: forward = (-sin(yaw), 0, -cos(yaw)). */
  yaw: number;
  sprint: boolean;
  /** Edge: true on the frame jump was pressed. */
  jump: boolean;
  jumpHeld?: boolean;
  crouch: boolean;
  aiming: boolean;
  /** Smoothed speed from the mount's steering model. */
  mountSpeed?: number;
  /** The forest river has no water below its bed in the mines. */
  dry?: boolean;
}

export type FootSurface = 'ground' | 'water' | 'wood' | 'stone';

export interface ControllerEvents {
  jumped: boolean;
  /** Impact speed (m/s, positive) on the frame we landed, else 0. */
  landed: number;
  footstep: boolean;
  footSurface: FootSurface;
  splash: boolean;
}

/** Tunables (shared by all controllers; tweak live from a debug panel if wanted). */
export const MOVE = {
  radius: 0.35,
  height: 1.8,
  walk: 3.2,
  aimWalk: 2.4,
  run: 5.4,
  sprint: 7.6,
  crouch: 1.8,
  swim: 2.6,
  /** Stick magnitude where walk ends and the walk→run blend starts. */
  walkStick: 0.55,
  accel: 38,
  decel: 46,          // slowing toward a smaller target speed
  turnDecel: 80,      // target points against current velocity (quick turn-around)
  stopDecel: 50,      // no input
  airControl: 0.3,
  airDrag: 1.5,       // m/s² horizontal slow-down in the air with no input (momentum kept)
  slideControl: 0.15, // fraction of accel available while sliding down steep ground
  swimAccel: 9,
  jumpHeight: 1.15,
  gravityUp: 22,
  gravityDown: 30,
  maxFall: 55,
  coyote: 0.12,
  jumpBuffer: 0.12,
  /** Landing recovery: speed dip = clamp((impact - landSoft) / landHard, 0, landMaxDip). */
  landSoft: 6,
  landHard: 14,
  landMaxDip: 0.55,
  /** Recovery duration = min(max, base + impact * perImpact) seconds. */
  landRecoverBase: 0.12,
  landRecoverPerImpact: 0.02,
  landRecoverMax: 0.45,
  /** Uphill slowdown: factor = 1 - slopeSlow * (grade / tan(maxSlope))^1.2, grade = rise/run. */
  slopeSlow: 0.6,
  /** Steep (> 50°) ground: slide acceleration along the fall line. */
  slideAccel: 14,
  wadeStart: 0.5,
  swimDepth: 1.3,
  /** Feet depth below the surface while swimming. */
  swimFeet: 1.15,
  wadeMinFactor: 0.55,
  bobAmp: 0.045,
  bobFreq: 1.6,     // Hz
  swimJump: 5.2,    // hop out of water onto a bank/dock
  /** Footstep stride: strideBase * (strideMin + (1 - strideMin) * speed / run). */
  strideBase: 2.1,
  strideMin: 0.6,
  swimStride: 2.4,
  splashSpeed: 3,
  bound: 249,
  boundSoft: 3,
  killY: -260,
};

const SLOPE_TAN = Math.tan(CHARACTER.maxSlope);

export class PlayerController {
  readonly body: CharacterBody;
  /** Velocity after collision this frame (m/s). */
  readonly velocity = new THREE.Vector3();
  grounded = false;
  swimming = false;
  crouching = false;
  sprinting = false;
  /** Water depth at the feet (m, 0 when dry). (addition) */
  waterDepth = 0;
  /** External speed modifier (buffs/slows). */
  speedScale = 1;
  /** Ignore intent; position is driven externally via body.teleport. */
  frozen = false;
  /** Horizontal velocity a dodge holds this frame (m/s), or null (set by game/fight.ts). */
  dash: { x: number; z: number } | null = null;
  /** Lane U: metres to put the hunter back by on the next move (a body that cannot give ground holds her off: EnemySim.hold), then cleared. */
  readonly push = { x: 0, z: 0 };
  readonly events: ControllerEvents = { jumped: false, landed: 0, footstep: false, footSurface: 'ground', splash: false };
  surfaceTagHook?: (tag: unknown) => 'ground' | 'wood' | 'stone';

  private readonly physics: Physics;
  private readonly waterLevel: (x: number, z: number) => number;
  private readonly vel = new THREE.Vector3(); // internal intended velocity
  private readonly disp = new THREE.Vector3();
  private readonly lastSafe = new THREE.Vector3();
  private sinceGrounded = 1;
  private jumpBuf = 0;
  private jumping = false;
  private landT = 0; private landDur = 0; private landDip = 0;
  private stride = 0;
  private swimT = 0;
  private wasWet = false;
  /** Uphill slow-down factor now (1 on the flat, 0 at the slope limit). */
  slopeK = 1;
  /** Ground speed the controller is asking for this frame (m/s), before collision: what a snag is measured against. */
  wishSpeed = 0;
  /** Stepping round something: +1 left, -1 right, 0 not. */
  rounding: -1 | 0 | 1 = 0;
  private readonly round: RoundHold = { side: 0, t: 0 };
  private readonly face = new THREE.Vector3();
  /** Climbing over a log or a low wall (0..1 of the way; -1 when not): the rig may show a clamber. */
  climbing = -1;
  /** Normalised vault progress for the avatar, or -1 while on ordinary footing. */
  get vaultPhase(): number { return this.climb.vault ? this.climbing : -1; }
  private readonly climb = { x: 0, y: 0, z: 0, dx: 0, dz: 0, up: 0, fwd: 0, speed: 0, landing: 0, duration: .48, vault: false };

  /** lane R: the side held going round a giant met head on (+1: its tangent (-nz, nx)), and how long */
  private giantSide = 1; private giantT = 0;
  constructor(physics: Physics, waterLevel: (x: number, z: number) => number) {
    this.physics = physics;
    this.waterLevel = waterLevel;
    this.body = physics.createCharacter(MOVE.radius, MOVE.height);
    this.lastSafe.copy(this.body.position);
  }

  update(dt: number, intent: MoveIntent): void {
    const ev = this.events;
    ev.jumped = false; ev.landed = 0; ev.footstep = false; ev.splash = false;
    if (dt <= 0) return;
    dt = Math.min(dt, 0.05);
    const body = this.body, pos = body.position, v = this.vel;

    if (this.climbing >= 0 && !this.frozen) { this.clamber(dt); return; }
    if (this.frozen) {
      v.set(0, 0, 0);
      this.climbing = -1;
      this.velocity.set(0, 0, 0);
      this.grounded = this.swimming = this.sprinting = false;
      this.jumping = false; this.jumpBuf = 0; this.sinceGrounded = 1;
      return;
    }

    // ---- water
    const surface = intent.dry ? -Infinity : this.waterLevel(pos.x, pos.z);
    const depth = surface > -Infinity ? Math.max(0, surface - pos.y) : 0;
    this.waterDepth = depth;
    const wasSwimming = this.swimming;
    if (!this.swimming && depth > MOVE.swimDepth) this.swimming = true;
    // Leave swimming when the bottom reaches our floating feet, or we're out of the water.
    else if (this.swimming && ((body.grounded && depth < MOVE.swimDepth - 0.02) || depth < 0.3)) this.swimming = false;
    if (this.swimming && !wasSwimming) {
      this.swimT = 0;
      if (!body.grounded) ev.splash = true; // fell/jumped in (wading in deeper is quiet)
      if (v.y < 0 && body.grounded) v.y = 0;
    }
    const wet = depth > 0.05;
    if (wet && !this.wasWet && v.y < -MOVE.splashSpeed) ev.splash = true;
    this.wasWet = wet;
    body.setSnap(!this.swimming);

    // ---- stance
    this.crouching = intent.crouch && !this.swimming;
    const ix = intent.x, iy = intent.y;
    let mag = Math.hypot(ix, iy);
    const s = Math.sin(intent.yaw), c = Math.cos(intent.yaw);
    // world wish direction: right = (cos, 0, -sin), forward = (-sin, 0, -cos)
    let wx = ix * c - iy * s, wz = -ix * s - iy * c;
    if (mag > 1e-4) { wx /= mag; wz /= mag; mag = Math.min(1, mag); } else { wx = wz = 0; mag = 0; }

    const wading = smoothstep(MOVE.wadeStart, MOVE.swimDepth, depth);
    this.sprinting = intent.sprint && mag > 0.5 && !intent.aiming && !this.swimming && wading < 0.5;
    if (this.sprinting) this.crouching = false;

    let top: number;
    if (this.swimming) top = MOVE.swim;
    else if (this.crouching) top = MOVE.crouch;
    else if (intent.aiming) top = MOVE.aimWalk;
    else if (this.sprinting) top = MOVE.sprint;
    else top = MOVE.run;
    // Analog stick: low deflection walks, high deflection runs.
    let speed: number;
    if (this.sprinting || this.swimming || this.crouching || intent.aiming) speed = top * Math.min(1, mag / 0.9);
    else if (mag <= MOVE.walkStick) speed = MOVE.walk * (mag / MOVE.walkStick);
    else speed = MOVE.walk + (top - MOVE.walk) * ((mag - MOVE.walkStick) / (1 - MOVE.walkStick));

    if (body.grounded && intent.mountSpeed === undefined && !this.crouching && !intent.aiming &&
      !this.swimming && speed > MOVE.walk + .2 && body.vault(wx,wz,this.waterLevel,!!intent.dry,this.climb)) {
      Object.assign(this.climb,{x:pos.x,y:pos.y,z:pos.z,dx:wx,dz:wz,speed,vault:true,duration:intent.jumpHeld ? .32 : .48});
      this.climbing=0; this.jumpBuf=0; this.clamber(dt); return;
    }
    // ---- modifiers
    speed *= this.speedScale;
    if (!this.swimming) speed *= 1 - (1 - MOVE.wadeMinFactor) * wading;
    if (this.landT > 0) {
      this.landT = Math.max(0, this.landT - dt);
      speed *= 1 - this.landDip * (this.landT / this.landDur);
    }
    // Uphill slowdown from the ground normal along the wish direction.
    let slopeTarget = 1;
    if (body.grounded && mag > 0) {
      const n = body.groundNormal;
      const grade = -(n.x * wx + n.z * wz) / Math.max(n.y, 0.2); // rise per metre travelled
      if (grade > 0) slopeTarget = Math.max(0, 1 - MOVE.slopeSlow * Math.pow(Math.min(grade / SLOPE_TAN, 1), 1.2));
      if (grade >= SLOPE_TAN) slopeTarget = 0;
    }
    this.slopeK += (slopeTarget - this.slopeK) * (1 - Math.exp(-12 * dt));
    speed *= this.slopeK;
    speed = intent.mountSpeed ?? speed;
    this.wishSpeed = speed;

    // ---- horizontal velocity
    const tx = wx * speed, tz = wz * speed;
    const onGround = body.grounded && !this.swimming;
    let rate: number;
    if (this.swimming) rate = MOVE.swimAccel;
    else {
      const vh = Math.hypot(v.x, v.z), ts = speed;
      if (ts < 0.01) rate = MOVE.stopDecel;
      else if (v.x * tx + v.z * tz < 0) rate = MOVE.turnDecel;
      else if (ts < vh - 0.05) rate = MOVE.decel;
      else rate = MOVE.accel;
      if (body.sliding) rate = MOVE.accel * MOVE.slideControl;
      else if (!onGround) rate = ts < 0.01 ? MOVE.airDrag : rate * MOVE.airControl;
    }
    const dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz);
    const step = rate * dt;
    if (dl <= step) { v.x = tx; v.z = tz; } else { v.x += (dx / dl) * step; v.z += (dz / dl) * step; }
    if (this.dash) { v.x = this.dash.x; v.z = this.dash.z; }   // a dodge holds its own speed (game/dodge.ts); collision below still stops it

    if (intent.mountSpeed !== undefined) { v.x = tx; v.z = tz; }

    // Sliding down steep ground.
    if (body.sliding && !this.swimming) {
      const n = body.groundNormal, hl = Math.hypot(n.x, n.z);
      if (hl > 1e-4) { v.x += (n.x / hl) * MOVE.slideAccel * dt; v.z += (n.z / hl) * MOVE.slideAccel * dt; }
    }

    // ---- jumping
    if (intent.jump) this.jumpBuf = MOVE.jumpBuffer; else this.jumpBuf = Math.max(0, this.jumpBuf - dt);
    this.sinceGrounded = body.grounded ? 0 : this.sinceGrounded + dt;
    if (this.jumpBuf > 0 && !this.jumping) {
      if (!this.swimming && this.sinceGrounded <= MOVE.coyote && !body.sliding) {
        // + half a step of gravity so the discrete integration still reaches jumpHeight.
        v.y = Math.sqrt(2 * MOVE.gravityUp * MOVE.jumpHeight) + 0.5 * MOVE.gravityUp * dt;
        this.doJump();
      } else if (this.swimming && this.swimT > 0.3) {
        v.y = MOVE.swimJump;
        this.swimming = false;
        body.setSnap(true);
        this.doJump();
      }
    }

    // ---- vertical
    if (this.swimming) {
      this.swimT += dt;
      const bob = Math.sin(this.swimT * Math.PI * 2 * MOVE.bobFreq) * MOVE.bobAmp;
      const targetY = surface - MOVE.swimFeet + bob;
      const want = clamp((targetY - pos.y) * 5, -3, 2.2);
      v.y += (want - v.y) * (1 - Math.exp(-8 * dt)); // buoyancy + water drag
    } else if (onGround && !this.jumping) {
      v.y = -2; // keep pressed onto the ground (snap handles the rest)
    } else {
      v.y -= (v.y > 0 ? MOVE.gravityUp : MOVE.gravityDown) * dt;
      if (v.y < -MOVE.maxFall) v.y = -MOVE.maxFall;
      if (wading > 0) v.y *= 1 - 0.6 * wading * dt * 4; // water drag on falls/jumps in deep water
    }

    // ---- soft world bounds
    const B = MOVE.bound, soft = MOVE.boundSoft;
    if (pos.x > B - soft && v.x > 0) v.x *= clamp((B - pos.x) / soft, 0, 1);
    if (pos.x < -B + soft && v.x < 0) v.x *= clamp((pos.x + B) / soft, 0, 1);
    if (pos.z > B - soft && v.z > 0) v.z *= clamp((B - pos.z) / soft, 0, 1);
    if (pos.z < -B + soft && v.z < 0) v.z *= clamp((pos.z + B) / soft, 0, 1);

    // ---- move
    const vyBefore = v.y;
    const wasGrounded = body.grounded;
    this.disp.set(
      clamp(pos.x + v.x * dt + this.push.x, -B, B) - pos.x,
      v.y * dt,
      clamp(pos.z + v.z * dt + this.push.z, -B, B) - pos.z);
    this.push.x = 0; this.push.z = 0;
    body.save();
    let a = body.move(this.disp);
    // Stopped by something narrow (a trunk, a post, a boulder, a corner): step round it, the way a
    // walker would, holding the chosen side for a moment (game/footing.ts).
    tickHold(this.round, dt);
    if (wasGrounded && !this.swimming && mag > 0.3 && speed > 0.5) {
      const asked = Math.hypot(this.disp.x, this.disp.z), made = Math.hypot(a.x, a.z);
      // Asked is what the velocity tried this frame; after a stop the velocity has been cut to
      // what was made, so the wish (wx, wz) sets the way round, at the speed wanted.
      let side: -1 | 0 | 1 = 0;
      const want = speed * dt;
      if (body.blockedBy >= 0 && (blocked(asked, made) || (this.round.t > 0 && blocked(want, made)))) {
        // a fresh stop is probed; while a side is held, a body still grinding against the same thing
        // (sliding along it under what is wanted) keeps stepping round on that side
        if (this.round.t > 0 && !blocked(asked, made)) side = this.round.side;
        else {
          const left = body.sideRoom(wx, wz, 1, ROUND.lateral, ROUND.ahead, sideSpot);
          const right = body.sideRoom(wx, wz, -1, ROUND.lateral, ROUND.ahead, sideSpot);
          side = chooseSide(this.round, left, right);
        }
        if (side !== 0) {
          const r = roundStep(wx, wz, side, Math.max(asked, speed * dt));
          body.restore();
          this.disp.set(r.x, this.disp.y, r.z);
          a = body.move(this.disp);
          this.rounding = side;
        }
      }
      // Too wide to go round, and held up along the way wanted (squarely, or slid along its face):
      // climb over it if it is no higher than the chest (a fallen log, a low wall). Terrain is never climbed.
      if (side === 0 && !this.crouching && blocked(speed * dt, a.x * wx + a.z * wz)) {
        const up = intent.mountSpeed === undefined ? body.ledge(wx,wz,MOVE.radius+CLAMBER.reach,CLAMBER.high) : -1;
        const endWater = up > 0 && !intent.dry ? this.waterLevel(pos.x+wx*body.ledgeReach,pos.z+wz*body.ledgeReach) : -Infinity;
        if (clamberable(up) && endWater <= pos.y+up+.02) {
          Object.assign(this.climb,{x:pos.x,y:pos.y,z:pos.z,dx:wx,dz:wz,up,fwd:body.ledgeReach,speed,vault:false,duration:CLAMBER.time});
          this.climbing=0;
        } else if (body.faceNormal(wx, wz, MOVE.radius, this.face) && (body.blockedBy >= 0 || body.faceRound)) {
          // too big to see past and too high to climb (a giant's trunk, a boulder): carry the wish
          // along its face at the speed wanted, instead of grinding slowly round it. A giant (lane R)
          // is read as round, and met head on the hunter goes round it on the side held, at a walk
          let s = slideStep(wx, wz, this.face.x, this.face.z, want);
          if (!s && body.faceRound) {
            const cr = wx * this.face.z - wz * this.face.x;
            if (this.giantT <= 0) this.giantSide = cr >= 0 ? 1 : -1;
            const g = this.giantSide, l = Math.min(want, MOVE.walk * dt);
            s = { x: -this.face.z * g * l, z: this.face.x * g * l };
          }
          if (body.faceRound) this.giantT = 0.6;
          if (s) { body.restore(); this.disp.set(s.x, this.disp.y, s.z); a = body.move(this.disp); }
        }
      }
    }
    this.giantT -= dt;
    if (this.round.t === 0) this.rounding = 0;
    if (Math.abs(pos.x) > B + 0.05 || Math.abs(pos.z) > B + 0.05) { // slid past the hard clamp
      body.teleport(clamp(pos.x, -B, B), pos.y, clamp(pos.z, -B, B));
    }

    // Collision feedback: don't keep pushing into walls / ceilings.
    const ah = Math.hypot(a.x, a.z), dh = Math.hypot(this.disp.x, this.disp.z);
    if (dh > 1e-6 && ah < dh * 0.98) {
      v.x = a.x / dt; v.z = a.z / dt;
    }
    if (v.y > 0 && a.y < this.disp.y * 0.5) v.y = a.y / dt; // bonked a ceiling
    this.grounded = body.grounded;
    if (body.sliding) v.y = Math.min(0, a.y / dt); // ride the slope, don't bank fall speed
    if (body.grounded) {
      if (v.y < 0) v.y = 0;
      this.jumping = false;
      if (!wasGrounded) {
        const impact = Math.max(0, -vyBefore);
        ev.landed = impact;
        this.landDip = clamp((impact - MOVE.landSoft) / MOVE.landHard, 0, MOVE.landMaxDip);
        this.landDur = this.landT = Math.min(MOVE.landRecoverMax, MOVE.landRecoverBase + impact * MOVE.landRecoverPerImpact);
        if (this.landDip <= 0) this.landT = 0;
        this.stride = 0;
        ev.footSurface = this.surface(depth);
      }
      if (depth < 0.3 && body.groundNormal.y > 0.8) this.lastSafe.copy(pos);
    } else if (this.jumping && v.y <= 0) {
      this.jumping = false; // apex: allow coyote logic again on the way down
    }
    this.velocity.set(a.x / dt, a.y / dt, a.z / dt);

    // ---- footsteps (stride accumulator; never airborne)
    const hs = Math.hypot(this.velocity.x, this.velocity.z);
    if ((body.grounded || this.swimming) && hs > 0.3) {
      const len = this.swimming ? MOVE.swimStride
        : MOVE.strideBase * (MOVE.strideMin + (1 - MOVE.strideMin) * hs / MOVE.run);
      this.stride += hs * dt;
      if (this.stride >= len) {
        this.stride -= len;
        ev.footstep = true;
        ev.footSurface = this.surface(this.swimming ? 2 : depth);
      }
    } else if (body.grounded) {
      // Standing still: the first step after starting comes after half a stride.
      this.stride = MOVE.strideBase * 0.5;
    }

    // ---- fall-safe
    if (pos.y < MOVE.killY) {
      body.teleport(this.lastSafe.x, this.lastSafe.y + 0.5, this.lastSafe.z);
      v.set(0, 0, 0);
      this.velocity.set(0, 0, 0);
      this.swimming = false;
    }
  }

  /** One frame of a climb over a log or low wall: up onto the top, then on, along a fixed path. */
  private clamber(dt: number): void {
    const c = this.climb, body = this.body, pos = body.position;
    const t = Math.min(1,this.climbing + dt/c.duration);
    const rise = smoothstep(0,.28,t), across = smoothstep(.26,.75,t), down = smoothstep(.75,1,t);
    const move = c.vault ? { f: c.fwd*across, y: c.up*rise+(c.landing-c.up)*down } : clamberAt(t,c.up,c.fwd);
    const x = c.x+c.dx*move.f, z = c.z+c.dz*move.f, y = c.y+move.y;
    this.velocity.set((x-pos.x)/dt,(y-pos.y)/dt,(z-pos.z)/dt);
    body.teleport(x,y,z);
    this.climbing = t;
    this.grounded = true; this.jumping = false; this.sinceGrounded = 0;
    if (t >= 1) {
      // on top: walk on at the speed the climb began with, pressed onto what is underfoot
      this.climbing = -1;
      this.vel.set(c.dx * c.speed * 0.6, -2, c.dz * c.speed * 0.6);
      this.disp.set(0, -0.05, 0);
      body.move(this.disp);
      this.grounded = body.grounded;
      if (body.grounded) this.lastSafe.copy(pos);
    }
  }

  /** Teleport the player (resets motion state). */
  teleport(x: number, y: number, z: number): void {
    this.body.teleport(x, y, z);
    this.climbing = -1;
    this.vel.set(0, 0, 0);
    this.velocity.set(0, 0, 0);
    this.lastSafe.set(x, y, z);
    this.jumping = false; this.swimming = false; this.landT = 0;
  }

  private doJump(): void {
    this.jumping = true;
    this.jumpBuf = 0;
    this.sinceGrounded = 1;
    this.events.jumped = true;
    this.landT = 0;
  }

  private surface(depth: number): FootSurface {
    if (depth > 0.05) return 'water';
    const h = this.body.groundCollider;
    if (h >= 0 && this.surfaceTagHook) return this.surfaceTagHook(this.physics.tagOf(h));
    return 'ground';
  }
}
