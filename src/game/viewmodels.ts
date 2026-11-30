// First-person weapon models, built procedurally. Local space: barrel along -Z, up +Y, right +X, metres.
import * as THREE from 'three';
import { envMap, pbr } from '../core/gfx';
import type { WeaponId } from './types';

export interface VMState { draw: number; cycle: number; reload: number; ammo: number; mag: number; charge: number; t: number; loaded: boolean }
export interface ViewModel {
  id: WeaponId; root: THREE.Group;
  /** muzzle / arrow tip, local */
  muzzle: THREE.Vector3;
  /** point on the sight line that sits on the view axis when aiming, local */
  sight: THREE.Vector3;
  /** hip-fire rest position (landscape; scaled in for portrait) and rotation */
  hip: THREE.Vector3; hipRot: THREE.Euler;
  /** distance from the eye to the sight point when aiming */
  adsDist: number;
  bow: boolean;
  /** parts that would sit inside the camera when aiming (stocks) */
  hide?: THREE.Object3D[];
  animate(s: VMState): void;
}

interface Mats { steel: THREE.Material; dark: THREE.Material; brass: THREE.Material; wood: THREE.Material; walnut: THREE.Material; polymer: THREE.Material; leather: THREE.Material; sleeve: THREE.Material; string: THREE.Material; ember: THREE.MeshStandardMaterial; moon: THREE.MeshStandardMaterial; silver: THREE.Material; pale: THREE.Material; feather: THREE.Material; dot: THREE.Material; iron: THREE.Material }
let MATS: Mats | null = null;
function mats(): Mats {
  if (MATS) return MATS;
  const std = (color: number, rough: number, metal: number) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMap: metal > 0.5 ? envMap() : null, envMapIntensity: 0.85 });
  const wood = (name: string, color: number, rough: number) => { const m = pbr(name, { color, roughness: rough, canopy: false }); return m; };
  MATS = {
    steel: std(0x53575c, 0.34, 0.9), dark: std(0x1c1d20, 0.42, 0.85), brass: std(0xb08a3c, 0.32, 0.95), iron: std(0x3a3632, 0.55, 0.85),
    wood: wood('wood_planks', 0xa8794c, 0.75), walnut: wood('wood_planks', 0x6e4226, 0.6), pale: wood('wood_planks', 0xe9e4d6, 0.5),
    polymer: std(0x1a1b1c, 0.7, 0.1), leather: std(0x4a3524, 0.7, 0), sleeve: std(0x38452e, 0.95, 0), string: std(0xd8d0b8, 0.8, 0),
    ember: new THREE.MeshStandardMaterial({ color: 0x1a0a04, emissive: 0xff5a14, emissiveIntensity: 1.5, roughness: 0.6 }),
    moon: new THREE.MeshStandardMaterial({ color: 0x9fd8e8, emissive: 0x7fe6ff, emissiveIntensity: 2.4, roughness: 0.4 }),
    silver: std(0xc9ccd0, 0.25, 0.95), feather: std(0xd9d2c0, 0.9, 0), dot: new THREE.MeshBasicMaterial({ color: 0xff2a1a }),
  };
  return MATS;
}

class B {
  readonly g = new THREE.Group();
  add<T extends THREE.Object3D>(o: T, parent: THREE.Object3D = this.g): T { parent.add(o); return o; }
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent: THREE.Object3D = this.g): THREE.Mesh { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; }
  box(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, parent: THREE.Object3D = this.g): THREE.Mesh { const m = this.mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z, parent); m.rotation.x = rx; return m; }
  /** cylinder along Z centred at (x,y,z) */
  cyl(mat: THREE.Material, r0: number, r1: number, len: number, x: number, y: number, z: number, seg = 14, parent: THREE.Object3D = this.g): THREE.Mesh { return this.mesh(new THREE.CylinderGeometry(r1, r0, len, seg).rotateX(-Math.PI / 2), mat, x, y, z, parent); }
  /** cylinder along Y */
  post(mat: THREE.Material, r: number, len: number, x: number, y: number, z: number, parent: THREE.Object3D = this.g): THREE.Mesh { return this.mesh(new THREE.CylinderGeometry(r, r, len, 8), mat, x, y, z, parent); }
  ring(mat: THREE.Material, r: number, tube: number, x: number, y: number, z: number, parent: THREE.Object3D = this.g): THREE.Mesh { return this.mesh(new THREE.TorusGeometry(r, tube, 6, 16), mat, x, y, z, parent); }
}

/** Gloved hand with a sleeved forearm running back toward the body. Origin = palm.
 *  `toward` is the forearm direction in weapon space; `rot` only turns the hand. */
function arm(M: Mats, toward: THREE.Vector3, rot: [number, number, number] = [0, 0, 0]): THREE.Group {
  const g = new THREE.Group();
  const hand = new THREE.Group(); hand.rotation.set(rot[0], rot[1], rot[2]); g.add(hand);
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8).scale(0.9, 0.46, 1), M.leather); hand.add(palm);
  const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.019, 0.058, 3, 8).rotateZ(Math.PI / 2), M.leather); fingers.position.set(0, -0.014, -0.045); hand.add(fingers);
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.04, 3, 6).rotateX(Math.PI / 2), M.leather); thumb.position.set(-0.044, 0.01, -0.018); hand.add(thumb);
  const dir = toward.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.043, 0.42, 10).translate(0, -0.23, 0), M.sleeve); fore.quaternion.copy(q); g.add(fore);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.036, 0.05, 10).translate(0, -0.055, 0), M.leather); cuff.quaternion.copy(q); g.add(cuff);
  return g;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
/** stretch a unit-height Y cylinder between two points */
function span(m: THREE.Mesh, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  _a.set(ax, ay, az); _b.set(bx, by, bz);
  const len = _a.distanceTo(_b);
  m.position.copy(_a).add(_b).multiplyScalar(0.5); m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(Y, _b.sub(_a).normalize());
}
function limbCurve(pts: [number, number, number][], r: number, mat: THREE.Material): THREE.Mesh {
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))), 20, r, 7), mat);
}
function arrowMesh(M: Mats, len: number, glow: boolean): THREE.Group {
  const g = new THREE.Group();
  const shaftMat = glow ? M.moon : M.wood;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.0042, len, 6).rotateX(Math.PI / 2).translate(0, 0, -len / 2), shaftMat); g.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.045, 4).rotateX(-Math.PI / 2).translate(0, 0, -len - 0.02), glow ? M.moon : M.steel); g.add(head);
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.001, 0.022, 0.07), glow ? M.moon : M.feather); f.position.set(0, 0, -0.05); f.rotation.z = (i / 3) * Math.PI * 2; f.translateY(0.012); g.add(f); }
  return g;
}

function buildBow(id: WeaponId, elven: boolean): ViewModel {
  const M = mats(), b = new B();
  const limbMat = elven ? M.pale : M.wood;
  const tipZ = 0.13, tipY = elven ? 0.58 : 0.64;
  const pts: [number, number, number][] = elven
    ? [[0, -tipY, tipZ - 0.05], [0, -tipY * 0.82, tipZ + 0.03], [0, -tipY * 0.45, 0.03], [0, -0.08, 0], [0, 0.08, 0], [0, tipY * 0.45, 0.03], [0, tipY * 0.82, tipZ + 0.03], [0, tipY, tipZ - 0.05]]
    : [[0, -tipY, tipZ], [0, -tipY * 0.6, 0.05], [0, -0.1, 0], [0, 0.1, 0], [0, tipY * 0.6, 0.05], [0, tipY, tipZ]];
  const limbs = b.add(limbCurve(pts, elven ? 0.011 : 0.013, limbMat));
  limbs.scale.set(1.5, 1, 1);
  b.cyl(M.leather, 0.018, 0.018, 0.001, 0, 0, 0); // placeholder for grip wrap (replaced below)
  b.g.children.pop();
  b.mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.13, 10), M.leather, 0, 0, 0.003);
  if (elven) { b.mesh(new THREE.OctahedronGeometry(0.018), M.moon, 0, 0.09, -0.012); b.mesh(new THREE.OctahedronGeometry(0.012), M.moon, 0, -0.09, -0.012); for (const s of [-1, 1]) b.ring(M.brass, 0.014, 0.003, 0, s * tipY * 0.5, 0.035).rotation.x = Math.PI / 2; }
  const strMat = elven ? M.moon : M.string;
  const s1 = b.mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 4), strMat), s2 = b.mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 1, 4), strMat);
  const len = elven ? 0.7 : 0.74;
  const arrow = b.add(arrowMesh(M, len, elven)); arrow.position.set(0.016, 0.012, tipZ);
  const left = b.add(arm(M, new THREE.Vector3(0.25, -0.55, 1), [0, 0, Math.PI / 2])); left.position.set(0, -0.005, 0.02);
  const right = b.add(arm(M, new THREE.Vector3(0.5, -0.35, 1), [0, 0, -1.2]));
  const stY = elven ? tipY - 0.02 : tipY, stZ = elven ? tipZ - 0.05 : tipZ;
  const pull = elven ? 0.4 : 0.44;
  const vm: ViewModel = {
    id, root: b.g, bow: true, muzzle: new THREE.Vector3(0.016, 0.012, tipZ - len), sight: new THREE.Vector3(0.045, 0.05, 0),
    hip: new THREE.Vector3(0.16, -0.2, -0.62), hipRot: new THREE.Euler(0.02, 0.06, -0.42), adsDist: 0.56,
    animate(s) {
      const d = s.draw * s.draw * (3 - 2 * s.draw);
      const nz = tipZ + d * pull;
      span(s1, 0, stY, stZ, 0.004, 0.012, nz); span(s2, 0, -stY, stZ, 0.004, 0.012, nz);
      arrow.visible = s.loaded; arrow.position.z = nz;
      vm.muzzle.z = nz - len;
      right.position.set(0.03, 0.0, nz + 0.05);
      right.visible = s.loaded || s.draw > 0.02;
      if (elven) M.moon.emissiveIntensity = 2.2 + d * 3.5 + Math.sin(s.t * 5) * 0.2;
    },
  };
  return vm;
}

function buildRevolver(): ViewModel {
  const M = mats(), b = new B();
  b.box(M.steel, 0.034, 0.052, 0.105, 0, 0.032, -0.025);
  b.box(M.steel, 0.02, 0.012, 0.07, 0, 0.066, -0.03);
  const cylG = b.add(new THREE.Group()); cylG.position.set(0, 0.04, -0.03);
  b.cyl(M.dark, 0.0245, 0.0245, 0.05, 0, 0, 0, 16, cylG);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; b.cyl(M.steel, 0.0065, 0.0065, 0.052, Math.cos(a) * 0.0165, Math.sin(a) * 0.0165, 0, 8, cylG); b.cyl(M.dark, 0.008, 0.008, 0.03, Math.cos(a + 0.52) * 0.026, Math.sin(a + 0.52) * 0.026, -0.006, 6, cylG); }
  b.cyl(M.steel, 0.0105, 0.0098, 0.19, 0, 0.052, -0.17, 12);
  b.cyl(M.steel, 0.0062, 0.0062, 0.13, 0, 0.031, -0.145, 8);
  b.box(M.steel, 0.004, 0.014, 0.014, 0, 0.068, -0.256);
  b.box(M.walnut, 0.034, 0.105, 0.046, 0, -0.04, 0.034, 0.34);
  b.box(M.brass, 0.012, 0.012, 0.05, 0, -0.092, 0.05, 0.34);
  b.ring(M.steel, 0.02, 0.003, 0, -0.006, -0.012).rotation.y = Math.PI / 2;
  const hammer = b.add(new THREE.Group()); hammer.position.set(0, 0.052, 0.03); b.box(M.dark, 0.009, 0.032, 0.012, 0, 0.012, 0.004, 0.3, hammer);
  const right = b.add(arm(M, new THREE.Vector3(0.35, -0.5, 1), [0.4, 0, Math.PI / 2 - 0.1])); right.position.set(0.004, -0.045, 0.045);
  return {
    id: 'revolver', root: b.g, bow: false, muzzle: new THREE.Vector3(0, 0.052, -0.27), sight: new THREE.Vector3(0, 0.0745, 0.02),
    hip: new THREE.Vector3(0.13, -0.13, -0.33), hipRot: new THREE.Euler(0.03, 0.05, 0), adsDist: 0.34,
    animate(s) {
      const c = s.cycle;
      cylG.rotation.z = (s.ammo + (1 - Math.min(1, c * 2.5))) * (Math.PI / 3);
      hammer.rotation.x = c < 0.12 ? 0 : Math.min(1, (c - 0.12) * 3) * 0.75 * (c < 1 ? 1 : 0) + (c >= 1 ? 0.75 : 0);
    },
  };
}

function buildLever(): ViewModel {
  const M = mats(), b = new B();
  b.box(M.brass, 0.036, 0.062, 0.17, 0, 0.036, -0.06);
  b.cyl(M.steel, 0.0098, 0.0092, 0.58, 0, 0.052, -0.43, 12);
  b.cyl(M.steel, 0.0082, 0.0082, 0.5, 0, 0.031, -0.39, 10);
  b.box(M.walnut, 0.04, 0.044, 0.25, 0, 0.034, -0.27);
  b.box(M.steel, 0.042, 0.012, 0.02, 0, 0.034, -0.4);
  const hide: THREE.Object3D[] = [b.box(M.walnut, 0.036, 0.085, 0.16, 0, 0.012, 0.1, -0.2), b.box(M.walnut, 0.036, 0.11, 0.2, 0, -0.022, 0.26, -0.14), b.box(M.steel, 0.038, 0.115, 0.012, 0, -0.03, 0.365, -0.14)];
  b.box(M.dark, 0.016, 0.012, 0.008, 0, 0.074, -0.2); b.box(M.dark, 0.004, 0.012, 0.008, 0.007, 0.082, -0.2); b.box(M.dark, 0.004, 0.012, 0.008, -0.007, 0.082, -0.2);
  b.box(M.brass, 0.004, 0.016, 0.008, 0, 0.07, -0.705);
  const lever = b.add(new THREE.Group()); lever.position.set(0, 0.004, -0.03);
  b.box(M.steel, 0.008, 0.008, 0.11, 0, -0.012, 0.055, 0, lever);
  const loop = b.ring(M.steel, 0.03, 0.0045, 0, -0.04, 0.11, lever); loop.rotation.y = Math.PI / 2; loop.scale.set(1.5, 1, 1);
  const hammer = b.add(new THREE.Group()); hammer.position.set(0, 0.066, 0.03); b.box(M.dark, 0.01, 0.026, 0.012, 0, 0.008, 0.004, 0.35, hammer);
  const right = b.add(arm(M, new THREE.Vector3(0.4, -0.5, 1), [0.25, 0, Math.PI / 2 - 0.1])); right.position.set(0.004, -0.028, 0.1); hide.push(right);
  const left = b.add(arm(M, new THREE.Vector3(-0.22, -0.8, 0.62), [0, 0, -Math.PI / 2 + 0.25])); left.position.set(-0.004, 0.0, -0.27);
  return {
    id: 'lever', root: b.g, bow: false, hide, muzzle: new THREE.Vector3(0, 0.052, -0.72), sight: new THREE.Vector3(0, 0.0805, 0.0),
    hip: new THREE.Vector3(0.16, -0.17, -0.4), hipRot: new THREE.Euler(0.02, 0.07, 0), adsDist: 0.3,
    animate(s) {
      // cycle: 0 fired .. 1 ready; the lever swings down-forward and back in the middle of the cycle
      const c = s.cycle; const k = c > 0.2 && c < 0.85 ? Math.sin(((c - 0.2) / 0.65) * Math.PI) : 0;
      lever.rotation.x = -k * 1.05; right.position.y = -0.028 - k * 0.06; right.position.z = 0.1 - k * 0.03; right.rotation.x = 0.25 - k * 0.7;
      hammer.rotation.x = c > 0.4 ? 0.6 : 0;
    },
  };
}

function buildPistol(): ViewModel {
  const M = mats(), b = new B();
  const slide = b.add(new THREE.Group());
  b.box(M.dark, 0.027, 0.03, 0.2, 0, 0.047, -0.06, 0, slide);
  for (let i = 0; i < 6; i++) b.box(M.steel, 0.028, 0.02, 0.003, 0, 0.047, 0.012 + i * 0.006, 0, slide);
  b.box(M.dark, 0.004, 0.008, 0.008, 0, 0.066, -0.15, 0, slide); b.box(M.dark, 0.018, 0.008, 0.008, 0, 0.066, 0.03, 0, slide);
  b.cyl(M.steel, 0.0075, 0.0075, 0.2, 0, 0.047, -0.064, 10);
  b.box(M.steel, 0.026, 0.022, 0.165, 0, 0.022, -0.05);
  b.box(M.walnut, 0.031, 0.11, 0.05, 0, -0.04, 0.034, 0.24);
  b.box(M.steel, 0.027, 0.115, 0.044, 0, -0.04, 0.034, 0.24);
  b.ring(M.steel, 0.019, 0.003, 0, 0.0, -0.02).rotation.y = Math.PI / 2;
  const right = b.add(arm(M, new THREE.Vector3(0.35, -0.5, 1), [0.35, 0, Math.PI / 2 - 0.1])); right.position.set(0.004, -0.045, 0.045);
  const left = b.add(arm(M, new THREE.Vector3(-0.55, -0.5, 1), [0.3, 0, -Math.PI / 2 + 0.5])); left.position.set(-0.012, -0.06, 0.03);
  return {
    id: 'pistol', root: b.g, bow: false, muzzle: new THREE.Vector3(0, 0.047, -0.165), sight: new THREE.Vector3(0, 0.0715, 0.03),
    hip: new THREE.Vector3(0.125, -0.125, -0.33), hipRot: new THREE.Euler(0.02, 0.04, 0), adsDist: 0.35,
    animate(s) { const c = s.cycle; slide.position.z = s.ammo === 0 && !s.reload ? 0.04 : c < 0.5 ? Math.sin(c * 2 * Math.PI) * 0.045 : 0; },
  };
}

function buildCrossbow(): ViewModel {
  const M = mats(), b = new B();
  b.box(M.walnut, 0.042, 0.05, 0.5, 0, 0.02, -0.1);
  const hide: THREE.Object3D[] = [b.box(M.walnut, 0.04, 0.11, 0.22, 0, -0.01, 0.25, -0.12)];
  b.box(M.steel, 0.02, 0.012, 0.46, 0, 0.049, -0.12);
  for (const sx of [-1, 1]) { const l = b.add(limbCurve([[0.02 * sx, 0.04, -0.34], [0.14 * sx, 0.04, -0.33], [0.27 * sx, 0.04, -0.28], [0.34 * sx, 0.04, -0.2]], 0.009, M.steel)); l.scale.set(1, 1.8, 1); l.position.y = -0.032; }
  b.box(M.steel, 0.07, 0.04, 0.05, 0, 0.035, -0.34);
  b.ring(M.steel, 0.035, 0.005, 0, 0.0, -0.39).rotation.x = Math.PI / 2;
  const s1 = b.mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 4), M.string), s2 = b.mesh(new THREE.CylinderGeometry(0.002, 0.002, 1, 4), M.string);
  const bolt = b.add(arrowMesh(M, 0.34, false)); bolt.position.set(0, 0.06, 0.02);
  b.cyl(M.dark, 0.015, 0.015, 0.2, 0, 0.1, -0.02, 12); b.cyl(M.dark, 0.02, 0.016, 0.04, 0, 0.1, -0.13, 12); b.cyl(M.dark, 0.016, 0.019, 0.03, 0, 0.1, 0.09, 12);
  b.box(M.steel, 0.012, 0.03, 0.02, 0, 0.076, -0.07); b.box(M.steel, 0.012, 0.03, 0.02, 0, 0.076, 0.04);
  b.box(M.walnut, 0.032, 0.09, 0.04, 0, -0.045, 0.07, 0.35);
  const right = b.add(arm(M, new THREE.Vector3(0.4, -0.5, 1), [0.3, 0, Math.PI / 2 - 0.1])); right.position.set(0.004, -0.05, 0.08); hide.push(right);
  const left = b.add(arm(M, new THREE.Vector3(-0.22, -0.8, 0.62), [0, 0, -Math.PI / 2 + 0.25])); left.position.set(-0.004, -0.012, -0.2);
  return {
    id: 'crossbow', root: b.g, bow: false, hide, muzzle: new THREE.Vector3(0, 0.06, -0.36), sight: new THREE.Vector3(0, 0.1, 0.11),
    hip: new THREE.Vector3(0.15, -0.19, -0.42), hipRot: new THREE.Euler(0.02, 0.06, 0), adsDist: 0.2,
    animate(s) {
      const cocked = s.loaded ? 1 : Math.max(0, (s.reload - 0.25) / 0.55);
      const k = Math.min(1, cocked); const nz = -0.2 + k * 0.22;
      span(s1, 0.34, 0.04, -0.2, 0, 0.056, nz); span(s2, -0.34, 0.04, -0.2, 0, 0.056, nz);
      bolt.visible = s.loaded || s.reload > 0.85;
      left.position.z = -0.2 + (s.reload > 0.2 && s.reload < 0.8 ? Math.sin(((s.reload - 0.2) / 0.6) * Math.PI) * 0.16 : 0);
    },
  };
}

function buildAR(): ViewModel {
  const M = mats(), b = new B();
  b.box(M.polymer, 0.04, 0.045, 0.2, 0, 0.05, -0.03);
  b.box(M.dark, 0.036, 0.04, 0.17, 0, 0.012, -0.02);
  b.box(M.dark, 0.026, 0.13, 0.058, 0, -0.075, -0.075, 0.16);
  b.box(M.polymer, 0.03, 0.095, 0.042, 0, -0.05, 0.055, 0.42);
  b.cyl(M.polymer, 0.026, 0.026, 0.31, 0, 0.05, -0.285, 8);
  for (let i = 0; i < 6; i++) b.box(M.dark, 0.054, 0.006, 0.02, 0, 0.05, -0.17 - i * 0.045);
  b.box(M.dark, 0.022, 0.012, 0.5, 0, 0.078, -0.19);
  b.cyl(M.steel, 0.0088, 0.0088, 0.18, 0, 0.05, -0.52, 10);
  b.cyl(M.dark, 0.012, 0.012, 0.05, 0, 0.05, -0.615, 8);
  const hide: THREE.Object3D[] = [b.cyl(M.dark, 0.015, 0.015, 0.2, 0, 0.05, 0.16, 10), b.box(M.polymer, 0.036, 0.1, 0.13, 0, 0.022, 0.26, -0.06)];
  // red-dot optic
  const tube = b.mesh(new THREE.CylinderGeometry(0.0215, 0.0215, 0.06, 20, 1, true).rotateX(Math.PI / 2), M.dark, 0, 0.115, -0.03); void tube;
  const tubeIn = b.mesh(new THREE.CylinderGeometry(0.0205, 0.0205, 0.06, 20, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6, side: THREE.BackSide }), 0, 0.115, -0.03); void tubeIn;
  b.box(M.dark, 0.026, 0.02, 0.05, 0, 0.09, -0.03);
  b.mesh(new THREE.CircleGeometry(0.0011, 8), M.dot, 0, 0.115, -0.03);
  const bolt = b.box(M.steel, 0.006, 0.014, 0.05, 0.021, 0.052, -0.02);
  const right = b.add(arm(M, new THREE.Vector3(0.4, -0.5, 1), [0.4, 0, Math.PI / 2 - 0.1])); right.position.set(0.004, -0.05, 0.065); hide.push(right);
  const left = b.add(arm(M, new THREE.Vector3(-0.22, -0.8, 0.62), [0, 0, -Math.PI / 2 + 0.25])); left.position.set(-0.004, 0.012, -0.3);
  const mag = b.g.children[2];
  return {
    id: 'ar15', root: b.g, bow: false, hide, muzzle: new THREE.Vector3(0, 0.05, -0.645), sight: new THREE.Vector3(0, 0.115, 0.0),
    hip: new THREE.Vector3(0.14, -0.2, -0.36), hipRot: new THREE.Euler(0.02, 0.06, 0), adsDist: 0.2,
    animate(s) {
      bolt.position.z = -0.02 + (s.cycle < 0.6 ? Math.sin((s.cycle / 0.6) * Math.PI) * 0.03 : 0);
      const r = s.reload; const out = r > 0.12 && r < 0.62 ? Math.sin(((r - 0.12) / 0.5) * Math.PI) : 0;
      mag.position.y = -0.075 - out * 0.16; mag.visible = !(r > 0.3 && r < 0.42);
      left.position.set(-0.004, 0.012 - out * 0.2, -0.3 + out * 0.2);
    },
  };
}

function buildThunderbore(): ViewModel {
  const M = mats(), b = new B();
  b.cyl(M.iron, 0.03, 0.028, 0.46, 0, 0.055, -0.4, 8);
  b.cyl(M.dark, 0.021, 0.021, 0.01, 0, 0.055, -0.632, 12);
  b.cyl(M.brass, 0.036, 0.04, 0.05, 0, 0.055, -0.61, 8);
  for (const z of [-0.2, -0.36, -0.52]) b.cyl(M.brass, 0.033, 0.033, 0.022, 0, 0.055, z, 8);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) b.box(M.ember, 0.004, 0.012, 0.09, 0.0285 * sx, 0.055, -0.28 - i * 0.16 + 0.08);
  b.box(M.iron, 0.07, 0.085, 0.2, 0, 0.04, -0.08);
  b.box(M.brass, 0.074, 0.014, 0.2, 0, 0.088, -0.08);
  b.mesh(new THREE.OctahedronGeometry(0.014), M.ember, 0, 0.1, -0.02);
  const drum = b.cyl(M.iron, 0.046, 0.046, 0.075, 0, -0.022, -0.08, 12);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.78; b.cyl(M.brass, 0.012, 0.012, 0.078, Math.cos(a) * 0.027, Math.sin(a) * 0.027, 0, 8, drum); }
  const hide: THREE.Object3D[] = [b.box(M.walnut, 0.05, 0.1, 0.18, 0, 0.005, 0.11, -0.2), b.box(M.walnut, 0.05, 0.13, 0.2, 0, -0.03, 0.28, -0.14), b.box(M.brass, 0.052, 0.135, 0.014, 0, -0.04, 0.385, -0.14)];
  b.box(M.iron, 0.006, 0.03, 0.006, 0, 0.11, -0.6); b.ring(M.iron, 0.014, 0.003, 0, 0.112, -0.1);
  const right = b.add(arm(M, new THREE.Vector3(0.4, -0.5, 1), [0.25, 0, Math.PI / 2 - 0.1])); right.position.set(0.004, -0.03, 0.11); hide.push(right);
  const left = b.add(arm(M, new THREE.Vector3(-0.22, -0.8, 0.62), [0, 0, -Math.PI / 2 + 0.25])); left.position.set(-0.004, 0.0, -0.3);
  return {
    id: 'thunderbore', root: b.g, bow: false, hide, muzzle: new THREE.Vector3(0, 0.055, -0.65), sight: new THREE.Vector3(0, 0.112, 0.0),
    hip: new THREE.Vector3(0.15, -0.2, -0.38), hipRot: new THREE.Euler(0.02, 0.07, 0), adsDist: 0.28,
    animate(s) {
      M.ember.emissiveIntensity = 0.9 + s.charge * 5 + Math.max(0, 1 - s.cycle) * 5 + Math.sin(s.t * 3) * 0.15;
      drum.rotation.z = (s.ammo + Math.min(1, s.cycle * 2)) * (Math.PI / 2);
    },
  };
}

export function buildViewModel(id: WeaponId): ViewModel {
  switch (id) {
    case 'bow': return buildBow('bow', false);
    case 'starstring': return buildBow('starstring', true);
    case 'revolver': return buildRevolver();
    case 'lever': return buildLever();
    case 'pistol': return buildPistol();
    case 'crossbow': return buildCrossbow();
    case 'ar15': return buildAR();
    case 'thunderbore': return buildThunderbore();
  }
}

/** A loose arrow / bolt for projectiles in flight (world scene). */
export function buildArrow(glow: boolean, len = 0.72): THREE.Group { return arrowMesh(mats(), len, glow); }
