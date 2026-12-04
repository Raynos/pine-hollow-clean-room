// The ranger: a hooded, cloaked figure seen from behind in third person. Rigid jointed parts
// with procedural locomotion; the cloak is a draped sheet animated in the vertex shader.
import * as THREE from 'three';
import { patchMaterial } from '../core/gfx';
import { clamp, damp } from '../core/noise';

function limb(r0: number, r1: number, len: number, seg = 10): THREE.BufferGeometry {
  // tapered capsule hanging down from the origin
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI * 0.5; pts.push(new THREE.Vector2(Math.sin(a) * r1, -len - Math.cos(a) * r1 * 0.9)); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI * 0.5; pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0 * 0.9)); }
  return new THREE.LatheGeometry(pts, seg);
}
function fabric(base: THREE.Color, weave: number, seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const img = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const w = ((x + y * 3) % 4 < 2 ? 1 : 0.86) * (1 - weave) + weave * (0.7 + rnd() * 0.5);
    const blot = 0.9 + 0.2 * Math.sin(x * 0.09 + Math.sin(y * 0.07) * 3) * Math.sin(y * 0.05);
    const i = (y * 128 + x) * 4;
    img.data[i] = Math.min(255, base.r * 255 * w * blot); img.data[i + 1] = Math.min(255, base.g * 255 * w * blot); img.data[i + 2] = Math.min(255, base.b * 255 * w * blot); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

export interface AvatarPose { speed: number; moveYaw: number; grounded: boolean; crouch: boolean; swimming: boolean; vy: number; stride: number; /** on a ride: the heading to face, and how the body rides */ face?: number; astride?: boolean; ride?: 'hang' | 'paddle' | 'sit' }

export class Avatar {
  readonly group = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly chest = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legs: { thigh: THREE.Group; shin: THREE.Group }[] = [];
  private readonly arms: { upper: THREE.Group; fore: THREE.Group }[] = [];
  private readonly cloakU = { uLean: { value: 0 }, uSide: { value: 0 }, uAir: { value: 0 } };
  private readonly mats: THREE.MeshStandardMaterial[] = [];
  private readonly base: THREE.Color[] = []; private fillK = -1;
  private yaw = 0; private lean = 0; private phase = 0; private air = 0; private crouch = 0; private hidden = false;
  private hang = 0; private pad = 0; private readonly paddle = new THREE.Group();

  constructor() {
    const m = (color: number, rough: number, map?: THREE.Texture): THREE.MeshStandardMaterial => {
      const mat = new THREE.MeshStandardMaterial({ color: map ? 0xffffff : color, roughness: rough, metalness: 0, map: map ?? null });
      mat.emissiveMap = map ?? null; mat.emissive.setScalar(0); this.mats.push(mat); this.base.push(map ? new THREE.Color(1, 1, 1) : new THREE.Color(color)); return mat;
    };
    const wool = m(0, 0.96, fabric(new THREE.Color(0x5d7048), 0.5, 7));
    wool.map!.repeat.set(3, 3); wool.side = THREE.DoubleSide;
    const skirt = m(0x3f2b1e, 0.78); skirt.side = THREE.DoubleSide;
    const leather = m(0, 0.74, fabric(new THREE.Color(0x5a3c28), 0.42, 23)), dark = m(0x241f1a, 0.85), cloth = m(0, 0.92, fabric(new THREE.Color(0x3d3b32), 0.35, 11)), skin = m(0xa87858, 0.6), metal = m(0x8a8578, 0.4);
    metal.metalness = 0.8;
    const add = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, y, z); mesh.castShadow = true; parent.add(mesh); return mesh;
    };
    this.group.add(this.hips);
    this.hips.position.y = 0.96;
    // pelvis + belt
    add(this.hips, new THREE.SphereGeometry(0.17, 12, 8).scale(1.05, 0.8, 0.82), cloth);
    add(this.hips, new THREE.CylinderGeometry(0.168, 0.172, 0.06, 14).scale(1.05, 1, 0.84), leather, 0, 0.07, 0);
    add(this.hips, new THREE.BoxGeometry(0.1, 0.12, 0.05), leather, 0.17, -0.02, 0.02);
    add(this.hips, new THREE.BoxGeometry(0.05, 0.045, 0.012), metal, 0, 0.07, -0.148);
    add(this.hips, new THREE.SphereGeometry(0.05, 8, 6).scale(1, 1.15, 0.6), leather, -0.16, -0.03, -0.05);
    // the jerkin's skirt: split front and back so the legs swing free
    for (const sx of [-1, 1]) add(this.hips, new THREE.LatheGeometry([[0.172, 0.05], [0.185, -0.08], [0.2, -0.22], [0.205, -0.3]].map(([x, y]) => new THREE.Vector2(x, y)), 8, sx > 0 ? 0.12 : Math.PI + 0.12, Math.PI - 0.24).scale(1.05, 1, 0.86), skirt);
    // legs
    for (const sx of [-1, 1]) {
      const thigh = new THREE.Group(); thigh.position.set(0.095 * sx, -0.04, 0); this.hips.add(thigh);
      add(thigh, limb(0.092, 0.07, 0.42), cloth);
      const shin = new THREE.Group(); shin.position.y = -0.44; thigh.add(shin);
      add(shin, limb(0.074, 0.06, 0.4), leather);
      add(shin, new THREE.SphereGeometry(0.06, 10, 8).scale(0.86, 0.72, 2.25).translate(0, -0.452, -0.06), dark);
      add(shin, new THREE.CylinderGeometry(0.084, 0.076, 0.07, 12).translate(0, -0.03, 0), dark);
      add(shin, new THREE.SphereGeometry(0.06, 10, 8).scale(0.95, 1.1, 0.7).translate(0, 0.0, -0.045), leather);
      for (const y of [-0.2, -0.3]) add(shin, new THREE.TorusGeometry(0.066 - (y + 0.2) * -0.03, 0.007, 5, 14).rotateX(Math.PI / 2).translate(0, y, 0), dark);
      this.legs.push({ thigh, shin });
    }
    // chest
    this.hips.add(this.chest); this.chest.position.y = 0.1;
    add(this.chest, new THREE.LatheGeometry([[0.15, 0], [0.165, 0.12], [0.185, 0.3], [0.17, 0.42], [0.09, 0.5], [0, 0.52]].map(([x, y]) => new THREE.Vector2(x, y)), 14).scale(1.1, 1, 0.78), leather);
    for (const sx of [-1, 1]) {
      const upper = new THREE.Group(); upper.position.set(0.215 * sx, 0.43, 0); this.chest.add(upper);
      add(upper, limb(0.066, 0.052, 0.27), wool);
      add(upper, new THREE.SphereGeometry(0.082, 10, 8).scale(1, 0.85, 1), leather);
      const fore = new THREE.Group(); fore.position.y = -0.29; upper.add(fore);
      add(fore, limb(0.05, 0.04, 0.24), leather);
      add(fore, new THREE.CylinderGeometry(0.054, 0.046, 0.15, 12).translate(0, -0.13, 0), dark);
      for (const y of [-0.08, -0.13, -0.18]) add(fore, new THREE.TorusGeometry(0.052 + (y + 0.13) * 0.05, 0.005, 5, 12).rotateX(Math.PI / 2).translate(0, y, 0), leather);
      add(fore, new THREE.SphereGeometry(0.046, 10, 8).scale(0.8, 1.25, 1.05).translate(0, -0.3, -0.006), dark);
      add(fore, new THREE.CapsuleGeometry(0.014, 0.03, 3, 6).translate(0.034 * -sx, -0.29, -0.02), dark);
      this.arms.push({ upper, fore });
    }
    // quiver strap across the chest, and the cloak's clasp
    { const strap = add(this.chest, new THREE.TorusGeometry(0.2, 0.014, 5, 24).scale(0.92, 1.25, 0.74), dark, 0, 0.26, 0); strap.rotation.z = -0.62; }
    add(this.chest, new THREE.SphereGeometry(0.022, 10, 8).scale(1, 1, 0.5), metal, 0, 0.47, -0.2);
    // head + hood
    this.chest.add(this.head); this.head.position.y = 0.56;
    add(this.head, new THREE.SphereGeometry(0.105, 12, 10).scale(0.92, 1.08, 1).translate(0, 0.1, -0.01), skin);
    // face: brow, eyes, nose, and a scarf pulled up over the chin
    add(this.head, new THREE.SphereGeometry(0.02, 8, 6).scale(0.9, 1.5, 1.3), skin, 0, 0.088, -0.108);
    add(this.head, new THREE.BoxGeometry(0.15, 0.022, 0.05), skin, 0, 0.135, -0.086);
    for (const sx of [-1, 1]) { add(this.head, new THREE.SphereGeometry(0.014, 8, 6).scale(1.5, 0.8, 0.6), dark, 0.037 * sx, 0.112, -0.097); add(this.head, new THREE.BoxGeometry(0.05, 0.012, 0.02), dark, 0.037 * sx, 0.139, -0.106); }
    add(this.head, new THREE.CylinderGeometry(0.105, 0.125, 0.11, 14).scale(1, 1, 1.02), wool, 0, 0.012, -0.004);
    add(this.head, new THREE.SphereGeometry(0.111, 14, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5).scale(0.93, 1.08, 1.02), cloth, 0, 0.101, -0.012);
    add(this.head, new THREE.SphereGeometry(0.026, 8, 6).scale(0.9, 1.3, 1.2), cloth, 0, 0.08, -0.106);
    // a paddle, in hand only on the river
    { const wood = m(0x3e2f22, 0.82);
      add(this.paddle, new THREE.CylinderGeometry(0.016, 0.016, 1.3, 6), wood, 0, -0.35, 0);
      add(this.paddle, new THREE.SphereGeometry(0.03, 8, 6).scale(1.6, 0.7, 0.8), wood, 0, 0.3, 0);
      add(this.paddle, new THREE.BoxGeometry(0.15, 0.46, 0.014), wood, 0, -1.2, 0);
      this.paddle.visible = false; this.chest.add(this.paddle); }
    const hoodPts = [[0.02, 0.27], [0.09, 0.25], [0.135, 0.18], [0.15, 0.08], [0.15, -0.02], [0.17, -0.09], [0.24, -0.15]].map(([x, y]) => new THREE.Vector2(x, y));
    const hood = new THREE.LatheGeometry(hoodPts, 14, Math.PI * 0.22 + Math.PI, Math.PI * 1.56);
    add(this.head, hood, wool, 0, 0.02, 0.012);
    // mantle over the shoulders
    add(this.chest, new THREE.LatheGeometry([[0.1, 0.56], [0.16, 0.53], [0.25, 0.44], [0.29, 0.33], [0.3, 0.27]].map(([x, y]) => new THREE.Vector2(x, y)), 16).scale(1, 1, 0.8), wool);
    // cloak: draped sheet behind the body, top row pinned at the shoulders
    {
      const W = 9, H = 9; const pos: number[] = [], uv: number[] = [], idx: number[] = [];
      for (let j = 0; j <= H; j++) for (let i = 0; i <= W; i++) {
        const u = i / W, v = j / H;
        const a = (u - 0.5) * Math.PI * (1.02 + v * 0.26);
        const r = 0.2 + v * 0.17 + Math.sin(u * Math.PI * 5) * 0.012 * v * 4;
        pos.push(Math.sin(a) * r * 1.12, 0.47 - v * 0.98, Math.cos(a) * r * 0.92 + 0.02);
        uv.push(u, 1 - v);
      }
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i; idx.push(a, a + W + 1, a + 1, a + 1, a + W + 1, a + W + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const cm = wool.clone(); cm.side = THREE.DoubleSide; this.mats.push(cm); this.base.push(new THREE.Color(1, 1, 1));
      patchMaterial(cm, {
        key: 'cloak', uniforms: this.cloakU,
        vertexPars: 'uniform float uLean; uniform float uSide; uniform float uAir;',
        vertexMain: /* glsl */ `{
          float w = ( 1.0 - uv.y ); w *= w;
          float flap = sin( uTime * 6.0 + uv.x * 5.0 + uv.y * 3.0 ) * 0.035 + sin( uTime * 2.3 + uv.x * 9.0 ) * 0.02;
          transformed.z += w * ( uLean * 0.5 + flap * ( 0.4 + uLean * 2.2 ) );
          transformed.y += w * ( uLean * 0.2 + uAir * 0.3 );
          transformed.x += w * ( uSide * 0.3 + flap * 0.5 );
        }`,
      });
      const mesh = add(this.chest, g, cm); mesh.frustumCulled = false;
    }
    // quiver and bow across the back
    const quiver = new THREE.Group(); quiver.position.set(0.1, 0.28, 0.2); quiver.rotation.set(0.12, 0, -0.42); this.chest.add(quiver);
    add(quiver, new THREE.CylinderGeometry(0.05, 0.042, 0.46, 10), leather);
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3; const ax = Math.cos(a) * 0.022, az = Math.sin(a) * 0.022;
      add(quiver, new THREE.CylinderGeometry(0.004, 0.004, 0.2, 4), dark, ax, 0.3, az);
      add(quiver, new THREE.BoxGeometry(0.03, 0.07, 0.002), cloth, ax, 0.37, az).rotation.y = a;
    }
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.62, 0.06), new THREE.Vector3(0, -0.36, -0.04), new THREE.Vector3(0, 0, -0.085), new THREE.Vector3(0, 0.36, -0.04), new THREE.Vector3(0, 0.62, 0.06)]);
    const bow = new THREE.Group(); bow.position.set(-0.06, 0.22, 0.23); bow.rotation.set(0, Math.PI, 0.5); this.chest.add(bow);
    add(bow, new THREE.TubeGeometry(curve, 16, 0.014, 6), leather);
    add(bow, new THREE.CylinderGeometry(0.0025, 0.0025, 1.24, 3), metal, 0, 0, 0.06);
  }

  /** Character fill: a little of the body's own colour whatever the light, so a backlit hero is a figure and not a hole.
   *  `k` follows the ambient level of the place (see main). */
  setFill(k: number, tint: THREE.Color): void {
    if (Math.abs(k - this.fillK) < 0.004) return;
    this.fillK = k;
    for (let i = 0; i < this.mats.length; i++) this.mats[i].emissive.copy(this.base[i]).multiply(tint).multiplyScalar(k);
  }

  /** In first person the body is not drawn but still casts its shadow. */
  setHidden(h: boolean): void {
    if (h === this.hidden) return;
    this.hidden = h;
    for (const m of this.mats) { m.colorWrite = !h; m.depthWrite = !h; }
  }

  update(dt: number, feet: THREE.Vector3, camYaw: number, p: AvatarPose, aiming: boolean): void {
    this.group.position.copy(feet);
    const moving = p.speed > 0.3;
    // face the direction of travel; face the camera heading when aiming or idle-turning
    const target = p.face !== undefined ? p.face : aiming || !moving ? (aiming ? camYaw : this.yaw) : p.moveYaw;
    let dy = target - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.yaw += dy * (1 - Math.exp(-12 * dt));
    this.group.rotation.y = this.yaw;
    const run = clamp(p.speed / 5.4, 0, 1.5);
    this.lean = damp(this.lean, run, 8, dt);
    this.air = damp(this.air, p.grounded || p.swimming ? 0 : 1, 12, dt);
    this.crouch = damp(this.crouch, p.crouch ? 1 : 0, 12, dt);
    this.hang = damp(this.hang, p.ride === 'hang' ? 1 : 0, 9, dt);
    this.pad = damp(this.pad, p.ride === 'paddle' ? 1 : 0, 6, dt);
    this.phase = p.stride;
    const ph = this.phase, sw = Math.sin(ph), cw = Math.cos(ph);
    const amp = clamp(run, 0, 1.2) * (1 - this.air);
    const t = performance.now() / 1000;
    const breathe = Math.sin(t * 1.6) * 0.012;
    this.hips.position.y = 0.96 - this.crouch * 0.3 + Math.abs(cw) * 0.045 * amp - 0.03 * amp + (p.swimming ? -0.25 : 0);
    this.hips.rotation.set(-0.06 - this.lean * 0.16 - this.crouch * 0.25 - (p.swimming ? 1.1 : 0), sw * 0.12 * amp, 0);
    this.chest.rotation.set(-0.02 - this.lean * 0.1 + breathe - this.crouch * 0.2, -sw * 0.2 * amp, 0);
    this.head.rotation.set(0.1 + this.lean * 0.2 + this.crouch * 0.35 + (p.swimming ? 0.9 : 0), 0, 0);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? 1 : -1;
      const a = Math.sin(ph + (i ? Math.PI : 0));
      const L = this.legs[i];
      const jump = this.air * (i ? 0.5 : -0.15);
      L.thigh.rotation.z = p.astride ? -s * 0.55 : 0;
      L.thigh.rotation.x = a * 0.75 * amp + this.crouch * 0.95 + jump + (p.swimming ? Math.sin(t * 5 + i * 3.1) * 0.35 : 0);
      L.shin.rotation.x = -(Math.max(0, -Math.cos(ph + (i ? Math.PI : 0))) * 1.25 * amp + 0.06) - this.crouch * 1.5 - this.air * 0.6;
      const A = this.arms[i];
      A.upper.rotation.x = -a * 0.6 * amp - this.air * 0.5 + (p.swimming ? Math.sin(t * 2.5 + i * 3.1) * 0.9 + 2.2 : 0);
      A.upper.rotation.z = s * (0.1 + this.air * 0.5);
      A.fore.rotation.x = 0.22 + Math.max(0, a) * 0.6 * amp + amp * 0.5;
    }
    if (this.hang > 0.01) {
      // hanging from the trolley: arms straight up to the bar, legs trailing and tucked a little, a slow sway
      const h = this.hang, sway = Math.sin(t * 1.7) * 0.07;
      this.hips.rotation.x += h * (0.2 + sway);
      this.head.rotation.x -= h * 0.25;
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? 1 : -1, A = this.arms[i], L = this.legs[i];
        A.upper.rotation.x += (3.02 - A.upper.rotation.x) * h; A.upper.rotation.z += (s * -0.1 - A.upper.rotation.z) * h; A.fore.rotation.x += (0.12 - A.fore.rotation.x) * h;
        L.thigh.rotation.x += ((i ? 0.55 : 0.2) + sway - L.thigh.rotation.x) * h; L.shin.rotation.x += ((i ? -0.95 : -0.5) - L.shin.rotation.x) * h;
      }
    }
    this.paddle.visible = this.pad > 0.3 && !this.hidden;
    if (this.pad > 0.01) {
      // kneeling in the canoe: three strokes a side, the blade dipping forward and pulling back
      const q = this.pad, cyc = t * 0.42, side = Math.floor(cyc) % 2 ? -1 : 1, st = Math.sin(t * 2.64), dip = Math.cos(t * 2.64);
      this.chest.rotation.y += q * side * -0.22; this.chest.rotation.x += q * (-0.12 + st * 0.1);
      this.paddle.position.set(side * 0.4, 0.22, -0.28 + st * 0.12);
      this.paddle.rotation.set(-st * 0.55, 0, side * (0.3 + Math.max(0, dip) * 0.08));
      for (let i = 0; i < 2; i++) {
        const s = i === 0 ? 1 : -1, A = this.arms[i], low = s === side;
        A.upper.rotation.x += ((low ? 0.75 : 1.5) - st * 0.35 - A.upper.rotation.x) * q;
        A.upper.rotation.z += (s * (low ? 0.2 : -0.45) - A.upper.rotation.z) * q;
        A.fore.rotation.x += ((low ? 0.5 : 0.85) - A.fore.rotation.x) * q;
      }
    }
    this.cloakU.uLean.value = this.lean * 0.9 + this.air * 0.5 + this.hang * 0.8;
    this.cloakU.uAir.value = this.air * clamp(-p.vy / 8, -0.5, 1);
    this.cloakU.uSide.value = damp(this.cloakU.uSide.value, clamp(dy * 3, -1, 1), 6, dt);
  }
}
