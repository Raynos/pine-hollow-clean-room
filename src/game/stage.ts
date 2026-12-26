// Staging (lane R): where the third-person view looks when the game, not the player, has the best idea.
//  - Rides: each kind of ride has its own shot. The lift orbits slowly round the cage from outside it,
//    looking up as it leaves the ground and out over the forest as it nears the top; the cart looks past
//    its lantern pole from a quarter behind and above; the canoe and the zipline follow the way ahead.
//  - A conversation: the view swings round, gently, to look past the hunter's shoulder at the person
//    she talks to, and comes in a little, so both are in the picture.
//  - The foliage's sight line (shared.uSight): leaves on the line from the lens to the hunter thin out.
// The player can always look away: any turn of the view by hand lets go of the shot for a few seconds,
// after which it eases back. All moves are eased (never a cut); the camera rig keeps the lens out of
// walls as always. No three.js scene objects: it writes the rig's yaw, pitch and stageScale.
import { NPCS } from './data/npcs';
import { wrapAngle } from '../core/noise';
import type { CameraRig } from './rig';
import type { RideState } from './director';

interface V3 { x: number; y: number; z: number }

const yawTo = (dx: number, dz: number): number => Math.atan2(-dx, -dz);

/** How each kind of ride is shot. `side`: the yaw off the way ahead (radians); `pitch` from start to end;
 *  `scale` the arm; `orbit` a slow swing either side (radians) and its speed (radians of phase a second). */
export const RIDE_SHOT = {
  lift: { scale: 1.9, pitch: [0.16, -0.24], orbit: 0.45, speed: 0.22, rate: 1.1 },
  cart: { scale: 1.05, side: 0.62, pitch: [-0.24, -0.24], rate: 1.6 },
  canoe: { scale: 1.15, side: 0.18, pitch: [-0.14, -0.14], rate: 1.2 },
  zip: { scale: 1.1, side: 0.28, pitch: [-0.3, -0.3], rate: 2.6 },
} as const;

/** A conversation's shot: the arm's scale, the look's pitch, how fast the view swings round (1/s). */
export const TALK_SHOT = { scale: 0.82, pitch: -0.05, rate: 4.5, letGo: 2.6, ask: 0.5 } as const;
/** Lane U: the first moment after a ride: the view turns to where the hunter is seen clear (the rig's
 *  clearYaw), for `time` seconds, at `rate` (1/s) but never faster than `max` radians a second. */
export const LAND_SHOT = { time: 1.6, rate: 3.5, max: 1.8, pitch: 0.02 } as const;

/**
 * Lane U: where the leaves' sight line ends (shared.uSight): the hunter's chest (in the saddle the
 * rider's, 2 m over the body's feet), carried ahead along her way. The fade (src/core/gfx.ts nearFade)
 * thins leaves in a cone from the lens to this point but spares the end of it (from 0.82 of the way
 * on), and at a gallop the arm is 5.6 m long, so a metre of leaves right by the rider was never
 * thinned; with the point ahead of her she sits in the cone's thinned part, and leaves she is about
 * to pass are thinned before they cross her. Standing still, the point is her chest as before.
 */
export const SIGHT = { chest: 1.2, saddle: 2.0, ahead: 0.25, far: 3 } as const;
export function sightPoint(out: { x: number; y: number; z: number }, feet: V3, vel: V3 | undefined, mounted: boolean): typeof out {
  let ax = vel ? vel.x * SIGHT.ahead : 0, az = vel ? vel.z * SIGHT.ahead : 0;
  const l = Math.hypot(ax, az); if (l > SIGHT.far) { ax *= SIGHT.far / l; az *= SIGHT.far / l; }
  out.x = feet.x + ax; out.y = feet.y + (mounted ? SIGHT.saddle : SIGHT.chest); out.z = feet.z + az;
  return out;
}
const _sp = { x: 0, y: 0, z: 0 };

export class Stage {
  /** the person being talked to: their live position (the director's interactable) and ref */
  talk: { ref: string; pos: V3 } | null = null;
  private rideId = ''; private base = 0; private side = 1;
  /** seconds since the player last turned the view by hand */
  private hand = 99;
  /** 0..1: how firmly the shot holds the view (eases up after the player lets go) */
  private grip = 0;
  /** lane U: seconds left of the after-ride shot, its yaw, and the last ride's heading */
  private land = 0; private landYaw = 0; private rideYaw = 0;
  /** lane W: who the two-shot is of, its picked yaw, and seconds until it is asked again */
  private talkRef = ''; private talkPick = 0; private talkAsk = 0; private talkPitch: number = TALK_SHOT.pitch;

  constructor(private readonly rig: CameraRig, private readonly sight?: { value: { set(x: number, y: number, z: number, w: number): unknown } }) {}

  /**
   * Per frame, after the rig has updated. `look`: the turn the player gave the view this frame (radians).
   * `dest`: a ride's end, for its shot's bearing. Returns the yaw the hunter should face (talk), or null.
   */
  update(dt: number, o: { ride: RideState | null; feet: V3; vel?: V3; look: number; mounted: boolean; talking: boolean; dest?: (id: string) => V3 | null | undefined; clearYaw?: (prefer: number) => number; talkYaw?: (prefer: number, speaker: V3) => number }): number | null {
    const rig = this.rig;
    if (Math.abs(o.look) > 1e-4) { this.hand = 0; this.grip = 0; } else this.hand += dt;
    if (!o.talking) this.talk = null;
    rig.talkFocus = null;
    // the leaves' sight line: the hunter's middle, ahead along her way, while the third-person view sees her
    const sp = sightPoint(_sp, o.feet, o.ride ? undefined : o.vel, o.mounted);
    this.sight?.value.set(sp.x, sp.y, sp.z, rig.fp < 0.5 && rig.heroAlpha > 0.5 && !o.ride ? 1 : rig.fp < 0.5 && o.ride ? 0.8 : 0);
    let scale = 1, face: number | null = null;
    const r = o.ride;
    if (r) {
      const k = r.kind as keyof typeof RIDE_SHOT, s = RIDE_SHOT[k] ?? RIDE_SHOT.canoe;
      if (r.id !== this.rideId) {
        this.rideId = r.id; this.hand = 99; this.grip = 0;
        // the lift: shot across its way, so the giant it climbs is on one side and the open forest on the other
        const d = o.dest?.(r.id);
        this.base = d && Math.hypot(d.x - r.pos.x, d.z - r.pos.z) > 1 ? yawTo(d.x - r.pos.x, d.z - r.pos.z) + Math.PI / 2 : rig.yaw;
        this.side = 1;
      }
      const u = r.dur > 0 ? Math.min(1, r.t / r.dur) : 0;
      let yaw: number;
      if (k === 'lift') yaw = this.base + RIDE_SHOT.lift.orbit * Math.sin(r.t * RIDE_SHOT.lift.speed);
      else {
        // the side the shot sits on follows the bend ahead: on the outside of a turn the way stays in view
        yaw = r.yaw + this.side * ('side' in s ? s.side : 0);
      }
      const pitch = s.pitch[0] + (s.pitch[1] - s.pitch[0]) * u;
      this.rideYaw = r.yaw;
      this.pull(dt, yaw, pitch, s.rate);
      scale = s.scale;
    } else {
      // lane U: the ride is over: the view turns, eased, to where she is seen clear of the landing's frame
      if (this.rideId) { this.rideId = ''; this.land = LAND_SHOT.time; this.landYaw = o.clearYaw ? o.clearYaw(this.rideYaw) : rig.yaw; this.hand = 99; }
      if (this.land > 0) {
        this.land -= dt;
        if (this.hand < 0.05) this.land = 0;   // the player turned the view: theirs
        else {
          const k = Math.min(1, dt * LAND_SHOT.rate), dy = wrapAngle(this.landYaw - rig.yaw) * k, m = LAND_SHOT.max * dt;
          rig.yaw += Math.max(-m, Math.min(m, dy)); rig.pitch += (LAND_SHOT.pitch - rig.pitch) * k;
        }
      }
      if (this.talk) {
        const p = this.talk.pos, f = o.feet;
        const people = NPCS[this.talk.ref]?.people;
        rig.talkHeight = people === 'dwarf' ? 1.21 : people === 'elf' ? 1.69 : 1.63;
        face = yawTo(p.x - f.x, p.z - f.z);
        // from about where the lens sits (over the right shoulder, behind), toward the person
        const lx = f.x + Math.cos(rig.yaw) * 0.62 + Math.sin(rig.yaw) * 3.0, lz = f.z - Math.sin(rig.yaw) * 0.62 + Math.cos(rig.yaw) * 3.0;
        let yaw = yawTo(p.x - lx, p.z - lz) - 0.05;
        // Lane W: a two-shot. Pressing talk starts the shot at once (a look turned just before used to hold
        // it off for letGo seconds), and the yaw is the rig's pick (CameraRig.talkYaw) of the views near
        // that one: the speaker's face in the picture, clear of walls and of the hunter's own back. It is
        // asked again every TALK_SHOT.ask seconds, as the speaker may step about while talking.
        if (this.talkRef !== this.talk.ref) { this.talkRef = this.talk.ref; this.hand = 99; this.grip = 0; this.talkAsk = 0; }
        // Lane R4-A: with its pitch: under a porch roof the shot looks a little down so the roof does not fill it
        if (o.talkYaw) { if ((this.talkAsk -= dt) <= 0) { this.talkAsk = TALK_SHOT.ask; this.talkPick = o.talkYaw(face, p); this.talkPitch = rig.talkPitch ?? TALK_SHOT.pitch; } yaw = this.talkPick; }
        this.pull(dt, yaw, o.talkYaw ? this.talkPitch : TALK_SHOT.pitch, TALK_SHOT.rate);
        if (this.hand >= TALK_SHOT.letGo && o.talkYaw) rig.talkFocus = p;
        scale = TALK_SHOT.scale;
      } else this.talkRef = '';
    }
    // lane W: in a conversation the view is the shot's: the arm's own turn toward open space (made for a
    // hunter backed into a wall) swung it off the speaker under a low porch roof
    rig.autoTurn = !this.talk;
    rig.stageScale = scale;
    return face;
  }

  /** Ease the view toward (yaw, pitch), letting go while the player turns it by hand. */
  private pull(dt: number, yaw: number, pitch: number, rate: number): void {
    const rig = this.rig;
    this.grip = this.hand < TALK_SHOT.letGo ? 0 : Math.min(1, this.grip + dt * (this.talk ? 3 : 0.8));
    const k = Math.min(1, dt * rate) * this.grip * this.grip * (3 - 2 * this.grip);
    rig.yaw += wrapAngle(yaw - rig.yaw) * k;
    rig.pitch += (pitch - rig.pitch) * k;
  }
}
