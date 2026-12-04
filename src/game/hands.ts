// The hunter's first-person hands: a gloved hand with jointed fingers on a sleeved forearm.
// Built as the right hand; the left is its mirror. Hand space: straight fingers point along -Z, the back of
// the hand faces +Y, the palm -Y, and the right thumb sits on -X. Metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface HandMats { leather: THREE.Material; hide: THREE.Material; sleeve: THREE.Material; dark: THREE.Material; brass: THREE.Material }

/** How far each joint of a finger bends toward the palm, radians: knuckle, middle joint, tip joint. */
export type Curl = [number, number, number];
export interface HandPose {
  /** the three fingers behind the index */
  curl: Curl;
  /** the index finger, when it does something else (a trigger, a pointing finger) */
  index?: Curl;
  /** the thumb: `wrap` lays it round the bar the fingers hold, `along` rests it beside the index, `up` stands it off */
  thumb: 'wrap' | 'along' | 'up';
}
/** A fist round a bar about 4 cm thick: a grip, a stock's wrist, a bow's handle. */
export const GRIP: HandPose = { curl: [1.2, 1.35, 0.8], thumb: 'wrap' };
/** The same fist with the index finger laid on a trigger. */
export const TRIGGER: HandPose = { curl: [1.2, 1.35, 0.8], index: [0.62, 0.95, 0.35], thumb: 'wrap' };
/** An open hand under a fore-end: the fingers come up the far side, the thumb the near side. */
export const CRADLE: HandPose = { curl: [1.15, 1.0, 0.5], index: [1.05, 0.95, 0.45], thumb: 'along' };
/** Where the middle of a fore-end held by `CRADLE` lies, in hand space: over the palm, toward the knuckles. */
export const REST = new THREE.Vector3(0, -0.038, -0.024);
/** Three fingers hooked on a bowstring. */
export const HOOK: HandPose = { curl: [0.12, 1.45, 1.1], thumb: 'up' };
/** Where the middle of the bar held by `GRIP` lies, in hand space. */
export const BAR = new THREE.Vector3(0, -0.035, -0.034);

export interface ArmSpec {
  left?: boolean;
  pose: HandPose;
  /** where straight fingers would point, and where the back of the hand faces, in the weapon's space */
  fingers: [number, number, number]; back: [number, number, number];
  /** the way from the wrist to the elbow, in the weapon's space */
  toward: [number, number, number];
  /** an archer's bracer laced over the sleeve */
  bracer?: boolean;
  /** put the held bar at the group's origin, not the palm */
  onBar?: boolean;
}

// index, middle, ring, little: knuckle x and z on the palm's front edge, the three bone lengths, the thickness
const FINGERS: [number, number, number, number, number, number][] = [
  [-0.0315, -0.046, 0.041, 0.026, 0.021, 0.0098],
  [-0.0105, -0.050, 0.045, 0.030, 0.022, 0.0102],
  [0.0105, -0.048, 0.041, 0.027, 0.021, 0.0096],
  [0.0305, -0.041, 0.032, 0.020, 0.018, 0.0086],
];
const X = new THREE.Vector3(), Yv = new THREE.Vector3(), Z = new THREE.Vector3(), M4 = new THREE.Matrix4(), DOWN = new THREE.Vector3(0, -1, 0);

function bone(mat: THREE.Material, r0: number, r1: number, len: number): THREE.Mesh {
  // a tapered capsule from the joint at the origin out along -Z
  const g = new THREE.CylinderGeometry(r1, r0, len, 10, 1).rotateX(-Math.PI / 2).translate(0, 0, -len / 2);
  const m = new THREE.Mesh(g, mat);
  const j = new THREE.Mesh(new THREE.SphereGeometry(r0 * 1.04, 10, 8), mat); m.add(j);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(r1, 10, 8), mat); tip.position.z = -len; m.add(tip);
  return m;
}
function finger(mat: THREE.Material, f: (typeof FINGERS)[number], c: Curl): THREE.Group {
  const [x, z, l1, l2, l3, r] = f;
  const a = new THREE.Group(); a.position.set(x, -0.002, z); a.rotation.x = -c[0];
  a.add(bone(mat, r, r * 0.94, l1));
  const b = new THREE.Group(); b.position.z = -l1; b.rotation.x = -c[1]; a.add(b);
  b.add(bone(mat, r * 0.94, r * 0.86, l2));
  const d = new THREE.Group(); d.position.z = -l2; d.rotation.x = -c[2]; b.add(d);
  d.add(bone(mat, r * 0.86, r * 0.74, l3));
  return a;
}
function stick(mat: THREE.Material, from: THREE.Vector3, dir: THREE.Vector3, r0: number, r1: number, len: number, into: THREE.Object3D): THREE.Vector3 {
  const m = bone(mat, r0, r1, len); m.position.copy(from);
  m.quaternion.setFromUnitVectors(Z.set(0, 0, -1), Yv.copy(dir).normalize()); into.add(m);
  return from.clone().addScaledVector(Yv, len);
}

/** A gloved hand on a sleeved forearm. The group's origin is the palm, or the held bar with `onBar`. */
export function arm(M: HandMats, s: ArmSpec): THREE.Group {
  const g = new THREE.Group();
  const hand = new THREE.Group(); g.add(hand);
  // the hand's axes in the weapon's space
  Z.set(-s.fingers[0], -s.fingers[1], -s.fingers[2]).normalize();
  Yv.set(s.back[0], s.back[1], s.back[2]); Yv.addScaledVector(Z, -Yv.dot(Z)).normalize();
  X.crossVectors(Yv, Z);
  hand.quaternion.setFromRotationMatrix(M4.makeBasis(X, Yv, Z));
  const shape = new THREE.Group(); hand.add(shape);
  if (s.left) shape.scale.x = -1;

  // palm, the heel of the thumb, a lighter panel on the back with a knuckle guard
  const palm = new THREE.Mesh(new RoundedBoxGeometry(0.084, 0.03, 0.098, 3, 0.013), M.leather); shape.add(palm);
  const heel = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 10).scale(1, 0.8, 1.5), M.leather); heel.position.set(-0.03, -0.008, 0.012); shape.add(heel);
  const back = new THREE.Mesh(new RoundedBoxGeometry(0.058, 0.006, 0.05, 2, 0.003), M.hide); back.position.set(0.002, 0.0135, 0.006); shape.add(back);
  for (const f of FINGERS) { const k = new THREE.Mesh(new THREE.SphereGeometry(f[5] * 1.18, 10, 8).scale(1, 0.8, 1.1), M.hide); k.position.set(f[0], 0.006, f[1] + 0.004); shape.add(k); }
  for (let i = 0; i < 3; i++) { const a = FINGERS[i], b = FINGERS[i + 1], x = (a[0] + b[0]) / 2, z = (a[1] + b[1]) / 2 + 0.012; const gr = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.004, 0.05), M.dark); gr.position.set(x * 0.92, 0.0128, z + 0.025); gr.rotation.y = -x * 4; shape.add(gr); }
  for (const z of [-0.012, 0.012]) { const seam = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.0016, 0.0018), M.dark); seam.position.set(0.002, 0.0168, 0.006 + z); shape.add(seam); }
  FINGERS.forEach((f, i) => shape.add(finger(M.leather, f, i === 0 && s.pose.index ? s.pose.index : s.pose.curl)));
  // thumb: from the heel, by pose
  const base = new THREE.Vector3(-0.04, -0.006, 0.018);
  const t = s.pose.thumb;
  const d1 = t === 'wrap' ? new THREE.Vector3(-0.1, -0.72, -0.68) : t === 'along' ? new THREE.Vector3(-0.42, -0.05, -0.9) : new THREE.Vector3(-0.75, 0.2, -0.62);
  const d2 = t === 'wrap' ? new THREE.Vector3(0.55, -0.5, -0.67) : t === 'along' ? new THREE.Vector3(-0.1, -0.2, -0.97) : new THREE.Vector3(-0.5, 0.25, -0.83);
  const mid = stick(M.leather, base, d1, 0.0125, 0.0112, 0.036, shape);
  stick(M.leather, mid, d2, 0.0112, 0.0092, 0.03, shape);
  if (s.onBar) shape.position.copy(s.pose === CRADLE ? REST : BAR).multiplyScalar(-1);

  // forearm: from the wrist toward the elbow
  const fore = new THREE.Group(); g.add(fore);
  fore.position.copy(shape.position).add(Z.set(0, 0, 0.046)).applyQuaternion(hand.quaternion);
  fore.quaternion.setFromUnitVectors(DOWN, Yv.set(s.toward[0], s.toward[1], s.toward[2]).normalize());
  const tube = (mat: THREE.Material, rTop: number, rBot: number, len: number, y: number, seg = 16): THREE.Mesh => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, seg).translate(0, -len / 2, 0), mat); m.position.y = -y; fore.add(m); return m; };
  tube(M.leather, 0.03, 0.039, 0.075, -0.012).scale.z = 0.8;       // the glove's gauntlet: narrower than the hand at the wrist
  tube(M.dark, 0.0398, 0.0405, 0.013, 0.048).scale.z = 0.8;        // its strap
  // a buckle is a frame and a tongue (a solid brass tile read as a yellow label)
  const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.0082, 0.0014, 6, 4), M.brass); buckle.position.set(0, -0.0545, 0.0335); buckle.rotation.z = Math.PI / 4; fore.add(buckle);
  { const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.0125, 0.0016, 0.0016), M.dark); tongue.position.set(0, -0.0545, 0.0342); fore.add(tongue); }
  tube(M.sleeve, 0.033, 0.044, 0.46, 0.055);                        // the sleeve (slimmer: at 10 cm across it read as a canvas tube)
  for (const [y, r] of [[0.1, 0.0372], [0.2, 0.0396]] as const) { const fold = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0045, 6, 18).rotateX(Math.PI / 2), M.sleeve); fold.position.y = -y; fold.rotation.z = 0.12; fore.add(fold); }
  if (s.bracer) {
    tube(M.leather, 0.039, 0.0425, 0.17, 0.085);
    for (const y of [0.105, 0.165, 0.225]) { const r = 0.0398 + (y - 0.085) * 0.021; tube(M.hide, r, r + 0.0003, 0.008, y); const b = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.01, 0.004), M.brass); b.position.set(0, -y - 0.004, r + 0.001); fore.add(b); }
  }
  g.userData.fore = fore;
  return g;
}

/** Swing an arm's forearm to run from the wrist toward this direction (the weapon's space), the hand staying put. */
export function aimForearm(armGroup: THREE.Object3D, x: number, y: number, z: number): void {
  (armGroup.userData.fore as THREE.Group).quaternion.setFromUnitVectors(DOWN, Yv.set(x, y, z).normalize());
}
