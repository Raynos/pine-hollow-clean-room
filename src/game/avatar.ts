// The ranger in the world: a Person (src/chars) with the hunter's look, her cloak, the gear she
// carries and the two contact shadows under her feet. Four draws: body, cloak, gear, contact.
// This file only joins the game to the character modules; the body, face, cloth and motion are
// all in src/chars and make any other person the same way.
import * as THREE from 'three';
import { shared } from '../core/gfx';
import { rgb, v3, type V3 } from '../chars/build';
import { Cloak, type Cap } from '../chars/cloth';
import { buildGear, holdOf, type Carry } from '../chars/gear';
import { charMaterial, syncCharLight, type CharFx } from '../chars/material';
import { Animator, type HandAim, type Ride } from '../chars/motion';
import { HUNTER, buildPerson, type Look, type Person } from '../chars/person';
import { ITEMS } from './data/items';

export interface AvatarPose { speed: number; moveYaw: number; grounded: boolean; crouch: boolean; swimming: boolean; vy: number; stride: number; /** on a ride: the heading to face, and how the body rides */ face?: number; /** on a mount: legs either side of the saddle */ astride?: boolean; ride?: 'hang' | 'paddle' | 'sit'; /** 0 to 1 through a climb over a log or low wall (controller.climbing); absent or negative otherwise */ climb?: number;
  /** enemy people (src/world/personrig.ts): hands placed in the body's frame, and a pose laid over the motion (chars/motion.ts MotionIn) */ hands?: readonly (HandAim | null)[]; post?: (b: Record<string, THREE.Bone>, root: THREE.Object3D) => void }
export type GroundProbe = (x: number, z: number, yHint: number, n?: V3) => number;

/**
 * Lane W: the hunter's floor probe (her feet, contact shadows and the cloak's hem read it). `floor` is
 * what the physics finds under a point: a ray from `reach[0]` over `y` down to `reach[1]` under it, or
 * null; `terrain` the open ground's height. With nothing under her in reach, the terrain was taken as
 * the floor; on a ride under the ground (the deep lift, the Glimmer cart: 60 to 230 m down, a cage or a
 * car with no floor in the ray's reach) that is the surface far overhead, and the cloak's hem, kept
 * above the floor, was pulled up to it: a green pole from her head to the top of the picture (review
 * R3, broken item 1). The terrain is her floor only when it is not above her; else no floor is known
 * and the lowest point the ray reached stands in for one.
 */
export const FLOOR_REACH = [0.6, 6.4] as const;
export function floorProbe(floor: (x: number, y: number, z: number) => number | null, terrain: (x: number, z: number) => number, normal: (x: number, z: number, n: V3) => void): GroundProbe {
  return (x, z, yHint, n) => {
    const g = terrain(x, z), hit = floor(x, yHint, z);
    const f = hit ?? (g <= yHint + FLOOR_REACH[0] ? g : yHint - FLOOR_REACH[1]);
    if (n) { if (Math.abs(f - g) < 0.08) normal(x, z, n); else n.set(0, 1, 0); }
    return f;
  };
}

let CONTACT: THREE.Texture | null = null;
/** one soft disc for every person's feet (shared: never disposed with an avatar) */
function contactTexture(): THREE.Texture {
  if (CONTACT) return CONTACT;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.3)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return (CONTACT = new THREE.CanvasTexture(c));
}

export class Avatar {
  readonly group = new THREE.Group();
  readonly person: Person; readonly anim: Animator; readonly cloak: Cloak;
  /** where the player looks, up positive; main sets it each frame */
  pitch = 0;
  /** set false to stop the head following the camera (the turntable looks at her face) */
  gaze = true;
  private readonly gear: THREE.SkinnedMesh; private readonly contact: THREE.Mesh; private readonly cpos: THREE.BufferAttribute; private readonly ccol: THREE.BufferAttribute;
  private readonly mats: THREE.Material[]; private readonly caps: Cap[] = []; private readonly capBones: [string, string, number, number][];
  private hidden = false; private carryKey = '?'; private carry: Carry = { loadout: [], drawn: null, charms: [] };
  private wasGround = true; private lastVy = 0; private readonly vel = v3(); private started = false; private readonly lastFeet = v3();
  private readonly ground: GroundProbe;

  private readonly worn: boolean;
  /** `look`: another person on the same rig (the lodge's hunters, src/game/life/crowd.ts). `cloak` false: no
   *  cloak on the back (townsfolk). `scale`: [girth, height] of the whole body (dwarves, elves). */
  constructor(o: { phone?: boolean; ground?: GroundProbe; look?: Look; cloak?: boolean; scale?: [number, number]; /** enemy people: hit flash, dissolve, glow on every material */ fx?: CharFx; /** false: no contact shadows under the feet */ contact?: boolean } = {}) {
    this.worn = o.cloak ?? true;
    const P = this.person = buildPerson(o.look ?? HUNTER, o.phone ? 0.5 : 1, o.fx); this.anim = new Animator(P);
    this.ground = o.ground ?? ((_x, _z, y, n) => { n?.set(0, 1, 0); return y; });
    this.group.add(P.root);
    const cm = charMaterial({ double: true, fx: o.fx });
    this.cloak = new Cloak(cm.mat, rgb(P.look.cloak), P.skel.at('chest'), P.skel.at('hips'), P.look === HUNTER); if (this.worn) this.group.add(this.cloak.mesh);
    if (o.scale) P.root.scale.set(o.scale[0], o.scale[1], o.scale[0]);
    this.gear = new THREE.SkinnedMesh(buildGear(P, this.carry), P.mat); this.gear.bind(P.mesh.skeleton, P.mesh.bindMatrix);
    this.gear.castShadow = true; this.gear.receiveShadow = true; P.root.add(this.gear);
    // bodies are culled by a sphere round the hips, not by their rest-pose box (bible 7.10)
    for (const m of [P.mesh, this.gear]) { m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.6); m.frustumCulled = true; }
    // two soft discs where the feet meet the ground
    const cg = new THREE.BufferGeometry(); this.cpos = new THREE.BufferAttribute(new Float32Array(24), 3); this.ccol = new THREE.BufferAttribute(new Float32Array(32), 4);
    cg.setAttribute('position', this.cpos); cg.setAttribute('color', this.ccol); cg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1]), 2)); cg.setIndex([0, 2, 1, 1, 2, 3, 4, 6, 5, 5, 6, 7]);
    const cmat = new THREE.MeshBasicMaterial({ map: contactTexture(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.contact = new THREE.Mesh(cg, cmat); this.contact.frustumCulled = false; this.contact.renderOrder = 1; if (o.contact !== false) this.group.add(this.contact);
    this.mats = [P.mat, cm.mat]; this.dbgU = [P.u.uDbg, cm.u.uDbg]; this.hoodU = [P.u.uHoodAxis, cm.u.uHoodAxis];
    this.capBones = [['hips', 'chest', 0.125, 0.07], ['hips', 'chest', 0.125, -0.07], ['hips', 'hips', 0.158, 0.055], ['hips', 'hips', 0.158, -0.055], ['thighL', 'shinL', 0.1, 0], ['thighR', 'shinR', 0.1, 0], ['shinL', 'footL', 0.075, 0], ['shinR', 'footR', 0.075, 0], ['upperL', 'foreL', 0.062, 0], ['upperR', 'foreR', 0.062, 0], ['foreL', 'handL', 0.05, 0], ['foreR', 'handR', 0.05, 0]];
    for (const c of this.capBones) this.caps.push({ a: v3(), b: v3(), r: c[2] });
  }
  private readonly dbgU: { value: number }[]; private readonly hoodU: { value: THREE.Vector3 }[];

  get tris(): { body: number; cloak: number; gear: number } { return { body: this.person.tris, cloak: this.cloak.tris, gear: (this.gear.geometry.index?.count ?? 0) / 3 }; }
  /** debug view: 0 off, 1 normals, 2 light only, 3 face masks, 4 skin weights */
  setDebug(n: number): void { for (const u of this.dbgU) u.value = n; }

  /** The fill and wrap light read the room's own sky and sun. */
  setLight(hemi: THREE.HemisphereLight, sun: THREE.Light): void { syncCharLight(hemi, sun); }

  /** In first person the body is not drawn but still casts its shadow. */
  setHidden(h: boolean): void {
    if (h === this.hidden) return;
    this.hidden = h; this.contact.visible = !h;
    for (const m of this.mats) { m.colorWrite = !h; m.depthWrite = !h; }
  }

  /** Career pins live in the existing gear draw. A new pin rebuilds it once. */
  insignia(badges: number): void {
    if ((this.carry.badges ?? 0) === badges) return;
    this.carry.badges = badges;
    this.gear.geometry.dispose(); this.gear.geometry = buildGear(this.person, this.carry);
  }

  /** What she carries: the loadout's weapons, the one drawn, and the charms worn. Rebuilds the gear mesh only on a change. */
  setCarry(loadout: readonly (string | null)[], drawn: string | null, charms: readonly (string | null)[], bandolier = false): void {
    const key = loadout.join() + '|' + drawn + '|' + charms.join() + (bandolier ? '|b' : '');
    if (key === this.carryKey) return;
    this.carryKey = key;
    this.carry = { badges: this.carry.badges, loadout: [...loadout], drawn, charms: charms.filter((c): c is string => !!c).map((c) => ITEMS[c]?.icon ?? 'charm'), bandolier };
    this.gear.geometry.dispose(); this.gear.geometry = buildGear(this.person, this.carry);
    this.cloak.tight = loadout.some((w) => w && holdOf(w) !== 'pistol') ? 1 : 0;
    this.tip = this.drawnTip();
  }

  /**
   * Where the drawn gun's muzzle is in the world (false with none in the right hand, or a bow): the
   * tip of the barrel as the gear mesh draws it, carried by the hand. The third-person tracer starts
   * here (src/game/arsenal.ts).
   */
  muzzle(out: THREE.Vector3): boolean {
    if (!this.tip) return false;
    out.copy(this.tip).applyMatrix4(this.person.bone.handR.matrixWorld); return true;
  }
  private tip: THREE.Vector3 | null = null;
  /** the drawn gun's barrel tip in the right hand's own frame: the gun runs down the fingers (-y) at rest (chars/gear.ts) */
  private drawnTip(): THREE.Vector3 | null {
    const h = holdOf(this.carry.drawn); if (h !== 'rifle' && h !== 'pistol') return null;
    const g = this.gear.geometry, pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight');
    const sk = this.gear.skeleton, hi = sk.bones.indexOf(this.person.bone.handR), inv = sk.boneInverses[hi];
    if (!pos || !si || !sw || hi < 0) return null;
    const pts: THREE.Vector3[] = []; let lo = Infinity;
    for (let i = 0; i < pos.count; i++) {
      if (si.getX(i) !== hi || sw.getX(i) < 0.99) continue;
      const p = v3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(inv); pts.push(p); lo = Math.min(lo, p.y);
    }
    // the bore: the middle of the ring of points at the very end of the barrel
    const end = pts.filter((p) => p.y < lo + 0.012); if (!end.length) return null;
    const c = v3(); for (const p of end) c.add(p); return c.divideScalar(end.length);
  }

  update(dt: number, feet: THREE.Vector3, camYaw: number, p: AvatarPose, aiming: boolean): void {
    const A = this.anim, moving = p.speed > 0.3, mine = this.started ? A.yaw - Math.PI : camYaw;
    if (!this.started || this.lastFeet.distanceTo(feet) > 3) this.cloak.reset();
    this.started = true; this.lastFeet.copy(feet);
    // face the way she travels; face the camera's heading with a weapon up; keep her own heading at rest
    const target = p.face !== undefined ? p.face : aiming ? camYaw : moving ? p.moveYaw : mine;
    this.vel.set(-Math.sin(p.moveYaw) * p.speed, p.vy, -Math.cos(p.moveYaw) * p.speed);
    const ride: Ride = p.astride ? 'astride' : p.ride === 'sit' ? (p.crouch ? 'sit' : 'stand') : p.ride ?? null;
    if (p.grounded && !this.wasGround && !ride && !p.swimming) A.landed(Math.max(0, -this.lastVy));
    this.wasGround = p.grounded; this.lastVy = p.vy;
    A.update({
      dt, pos: feet, yaw: target + Math.PI, vel: this.vel, grounded: p.grounded, crouch: p.crouch && !ride, swimming: p.swimming, ride, climb: p.climb,
      hold: aiming ? holdOf(this.carry.drawn) : null, look: this.gaze ? { yaw: camYaw + Math.PI, pitch: this.pitch } : null, ground: this.ground, hands: p.hands, post: p.post,
    });
    for (const u of this.hoodU) u.value.copy(A.headFwd);
    // cloak: capsules from the bones, the wind from the room
    const b = this.person.bone;
    for (let i = 0; i < this.caps.length; i++) {
      const c = this.capBones[i], cap = this.caps[i]; cap.a.setFromMatrixPosition(b[c[0]].matrixWorld); cap.b.setFromMatrixPosition(b[c[1]].matrixWorld);
      if (c[3]) {
        const e = b.chest.matrixWorld.elements, h = b.hips.matrixWorld.elements; cap.a.x += e[0] * c[3]; cap.a.z += e[2] * c[3]; cap.b.x += e[0] * c[3]; cap.b.z += e[2] * c[3];
        if (c[0] === c[1]) { cap.b.x -= h[4] * 0.2; cap.b.y -= h[5] * 0.2; cap.b.z -= h[6] * 0.2; } else cap.b.y += 0.12;   // the skirt of the jerkin under the hips; the ribs up to the shoulders
      }
    }
    const w = shared.uWind.value, ws = w.z * 4 + w.w * 3;
    const floor = this.ground(feet.x, feet.z, feet.y);
    if (this.worn) this.cloak.update(dt, b.chest.matrixWorld, this.caps, w.x * ws, w.y * ws, () => floor, b.hips.matrixWorld);
    // contact shadows: under each foot, fading as it lifts
    const cp = this.cpos.array as Float32Array, cc = this.ccol.array as Float32Array, n = _n, fx = _f, sx = _s;
    for (let i = 0; i < 2; i++) {
      const f = A.feet[i], on = !ride || ride === 'stand' ? 1 : 0, gy = this.ground(f.cx, f.cz, feet.y, n), lift = Math.max(0, f.cy - gy), a = on * (p.swimming ? 0 : 1) * Math.max(0, 1 - lift / 0.3), r = 0.17 + lift * 0.3;
      fx.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)).addScaledVector(n, -(n.x * Math.sin(f.yaw) + n.z * Math.cos(f.yaw))).normalize(); sx.crossVectors(n, fx);
      for (let k = 0; k < 4; k++) {
        const u = k & 1 ? 1 : -1, v = k & 2 ? 1 : -1, o = (i * 4 + k) * 3;
        cp[o] = f.cx + fx.x * (0.04 + v * r * 1.25) + sx.x * u * r + n.x * 0.012; cp[o + 1] = gy + fx.y * (0.04 + v * r * 1.25) + sx.y * u * r + n.y * 0.012; cp[o + 2] = f.cz + fx.z * (0.04 + v * r * 1.25) + sx.z * u * r + n.z * 0.012;
        cc[(i * 4 + k) * 4] = 1; cc[(i * 4 + k) * 4 + 1] = 1; cc[(i * 4 + k) * 4 + 2] = 1; cc[(i * 4 + k) * 4 + 3] = a;
      }
    }
    this.cpos.needsUpdate = true; this.ccol.needsUpdate = true;
  }
}
const _n = v3(), _f = v3(), _s = v3();
