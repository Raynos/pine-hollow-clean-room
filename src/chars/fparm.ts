// A person's own arm as the first-person camera sees it, dressed as the body is (person.ts): a bare
// hand closed on a grip, a linen cuff, the leather bracer with its three straps, and the tunic sleeve
// running back toward the body. One static mesh on the character material. Origin = the palm.
import * as THREE from 'three';
import { MAT, MeshB, ell, mul, rgb, w1, type RGB } from './build';
import { charMaterial } from './material';
import type { Look } from './person';

let ARM_MAT: THREE.Material | null = null;
/** `toward` is the forearm's direction; `rot` only turns the hand. */
export function fpArm(look: Look, toward: THREE.Vector3, rot: [number, number, number] = [0, 0, 0]): THREE.Mesh {
  const K = new MeshB(), W0 = w1(0);
  const skin = rgb(look.skin), tunic = rgb(look.tunic), jerkin = rgb(look.jerkin), belt = rgb(look.belt), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // the hand: a palm, four fingers bent over the grip with the tips tucked under, the thumb laid along the top
  const H = new MeshB(), sk = { c: skin, m: MAT.skin }, nail = { c: mul(skin, 1.12), m: MAT.skin };
  const palm = [-1, -0.92, -0.7, -0.35, 0, 0.4, 0.75, 0.94, 1].map((t) => { const k = Math.sqrt(Math.max(0.003, 1 - t * t)); return H.ring(ell(V(0, 0, t * 0.049), V(1, 0, 0), V(0, 1, 0), 0.043 * k, 0.022 * k, 10, 2.4), W0, sk); });
  H.loft(palm);
  for (let i = 0; i < 4; i++) {
    const x = -0.033 + i * 0.022, s = i === 0 || i === 3 ? 0.9 : 1, r = 0.0108 * s, taper = [0.95, 1.04, 0.98, 1.0, 0.9, 0.82, 0.45];
    const path = [V(x, 0.01, -0.026), V(x, -0.001, -0.039), V(x, -0.017, -0.05), V(x, -0.029, -0.052), V(x, -0.04, -0.041), V(x, -0.048, -0.031), V(x, -0.05, -0.026)];
    H.tube(path, (_t, k) => [taper[k] * r, taper[k] * r * 0.94], 7, W0, { caps: true, of: (_p, k) => (k >= 5 ? nail : sk) });
  }
  { const r = 0.0125, taper = [1.15, 1.05, 0.98, 0.88, 0.5], path = [V(-0.034, 0.004, 0.012), V(-0.043, 0.008, -0.004), V(-0.049, 0.009, -0.024), V(-0.047, 0.007, -0.041), V(-0.045, 0.006, -0.046)];
    H.tube(path, (_t, k) => [taper[k] * r, taper[k] * r * 0.92], 7, W0, { caps: true, of: sk, up: V(0, 1, 0) }); }
  K.merge(H, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])), 0);
  // the forearm, running down -y before it is turned toward the body
  const F = new MeshB(), fr = (y: number, r: number, o: { c: RGB; m: number; ao?: number }, amp = 0) =>
    F.ring(ell(V(0, y, 0), V(1, 0, 0), V(0, 0, 1), r, r * 0.92, 12, 2, amp ? (a) => 1 + amp * Math.sin(a * 5 + y * 40) : undefined), W0, o);
  const cl = { c: tunic, m: MAT.cloth }, le = { c: jerkin, m: MAT.leather }, st = { c: belt, m: MAT.leather }, edge = { c: mul(jerkin, 1.25), m: MAT.leather };
  F.loft([fr(0.004, 0.02, sk), fr(-0.012, 0.0245, sk), fr(-0.034, 0.0265, sk)]);
  F.loft([fr(-0.026, 0.0262, { ...cl, ao: 0.5 }), fr(-0.028, 0.0295, cl), fr(-0.045, 0.0315, cl, 0.02), fr(-0.062, 0.0325, cl)]);
  F.loft([fr(-0.054, 0.032, { ...le, ao: 0.5 }), fr(-0.056, 0.0362, edge), fr(-0.1, 0.0385, le), fr(-0.16, 0.042, le), fr(-0.22, 0.0452, le), fr(-0.262, 0.0468, edge), fr(-0.264, 0.043, { ...le, ao: 0.5 })]);
  for (const y of [-0.088, -0.158, -0.228]) { const r = 0.0375 + (-y - 0.056) * 0.05; F.loft([fr(y + 0.008, r, st), fr(y + 0.006, r + 0.0032, st), fr(y - 0.006, r + 0.0034, st), fr(y - 0.008, r, st)]); }
  F.loft([fr(-0.25, 0.044, { ...cl, ao: 0.5 }), fr(-0.254, 0.0505, cl, 0.05), fr(-0.275, 0.054, cl, 0.06), fr(-0.33, 0.0535, cl, 0.03), fr(-0.41, 0.056, cl, 0.03), fr(-0.5, 0.06, cl, 0.02)]);
  K.merge(F, new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), toward.clone().normalize())), 0);
  ARM_MAT ??= charMaterial({ canopy: false }).mat;
  return new THREE.Mesh(K.geometry(false), ARM_MAT);
}
