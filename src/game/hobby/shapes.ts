// What a gathering node looks like. Each kind is a thing a hunter would stop for and can tell from the road:
// a clump of sage in flower, a tapped pine with its tin cup, a seam of ore in an outcrop, a spray of crystal,
// a silverleaf plant, a sap pail on its spile, a burl beaded with amber. Kit pieces in the world's own
// materials, drawn from dice of their own (the kit's dice are left as they were).
import * as THREE from 'three';
import { Kit, kitHold, type MatId } from '../../world/kit';
import type { NodeKind } from './data';

type P3 = [number, number, number];
const dice = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
const mix = (a: P3, b: P3, t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function nodeShape(kind: NodeKind): THREE.Group {
  const k = new Kit(0, 0, 0, 0), D = dice(kind.length * 977 + kind.charCodeAt(0) * 131);
  /** a pointed leaf from p, pointing along yaw, `len` long and `w` to each side, its tip lifted by `lift` */
  const leaf = (c: P3, p: P3, yaw: number, len: number, w: number, lift: number): void => {
    const dx = Math.sin(yaw), dz = Math.cos(yaw), m: P3 = [p[0] + dx * len * 0.45, p[1] + lift * 0.7, p[2] + dz * len * 0.45], t: P3 = [p[0] + dx * len, p[1] + lift, p[2] + dz * len];
    const dk: P3 = [c[0] * 0.72, c[1] * 0.72, c[2] * 0.72];
    paint.push([p, [m[0] + dz * w, m[1] - w * 0.3, m[2] - dx * w], t, c], [p, t, [m[0] - dz * w, m[1] - w * 0.3, m[2] + dx * w], dk]);
  };
  /** a three-sided spike from b to t, r across at its foot */
  const spike = (c: P3, b: P3, t: P3, r: number): void => {
    const q = [0, 1, 2].map((i): P3 => [b[0] + Math.cos(i * 2.094) * r, b[1], b[2] + Math.sin(i * 2.094) * r]);
    for (let i = 0; i < 3; i++) paint.push([q[i], q[(i + 1) % 3], t, [c[0] * (0.8 + i * 0.12), c[1] * (0.8 + i * 0.12), c[2] * (0.8 + i * 0.12)]]);
  };
  const points: [P3, P3, number][] = [], paint: [P3, P3, P3, P3][] = [];
  const lump = (mat: MatId, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0): void => { k.menhir(mat, x, y, z, w, h, d, { yaw, dome: true, draws: 2, solid: false }); };
  kitHold(() => {
    switch (kind) {
      case 'herb': {   // sage: a knee-high clump of leafy stems, each ending in a pale flower spike
        for (let i = 0; i < 14; i++) {
          const f = i / 13, a = i * 2.4, lean = 0.06 + 0.3 * Math.sqrt(f), h = 0.56 - 0.24 * f + D() * 0.08, r0 = 0.05 * Math.sqrt(i);
          const b: P3 = [Math.sin(a) * r0, 0, Math.cos(a) * r0], t: P3 = [b[0] + Math.sin(a) * lean, h, b[2] + Math.cos(a) * lean];
          k.log('mosswood', ...b, ...t, 0.011, { seg: 4, r2: 0.006, solid: false });
          for (let j = 1; j <= 4; j++) { const u = j / 5.2, p = mix(b, t, u); for (const sd of [-1, 1]) leaf(SAGE, p, a + sd * (1.2 + j * 0.25), 0.16 * (1 - u * 0.45), 0.04, 0.035); }
          const top: P3 = [t[0] + Math.sin(a) * lean * 0.22, t[1] + 0.15, t[2] + Math.cos(a) * lean * 0.22];
          spike(BLOOM, t, top, 0.028); spike(BLOOM, mix(t, top, 0.3), [top[0] + 0.03, top[1] - 0.02, top[2] + 0.02], 0.02);
        }
        break;
      }
      case 'resin': {  // a tapped pine: the bark cut back to pale wood in a herringbone, resin run down to a tin cup
        k.box('bark', 0, 1.14, -0.06, 0.4, 0.86, 0.07, { solid: false });
        k.box('pale', 0, 1.2, -0.02, 0.2, 0.5, 0.03, { solid: false });
        for (const sd of [-1, 1]) k.beam('bark', sd * 0.135, 0.92, 0, sd * 0.125, 1.48, 0, 0.075, 0.06, { solid: false });
        k.beam('bark', -0.13, 1.47, 0, 0.13, 1.47, 0, 0.06, 0.06, { solid: false });
        for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) k.beam('dark', sd * 0.095, 1.42 - i * 0.09, 0.0, 0, 1.36 - i * 0.09, 0.004, 0.018, 0.012, { solid: false });
        k.beam('bronze', 0, 1.36, 0.002, 0, 0.99, 0.012, 0.022, 0.012, { solid: false });                 // the run down the centre groove
        for (const [x, y, r] of [[-0.05, 1.21, 0.016], [0.045, 1.12, 0.019], [-0.03, 1.03, 0.014], [0.0, 0.985, 0.02]]) k.log('glow', x, y + r, 0.012, x, y - r * 1.6, 0.016, r, { seg: 6, r2: r * 0.35, solid: false });   // beads
        k.beam('steel', -0.03, 1.0, 0.0, 0.03, 0.985, 0.075, 0.07, 0.008, { solid: false });                // the tin lip that leads it out
        k.log('steel', 0, 0.84, 0.085, 0, 0.965, 0.085, 0.055, { seg: 9, r2: 0.07, solid: false });         // the cup
        k.log('glow', 0, 0.95, 0.085, 0, 0.958, 0.085, 0.064, { seg: 9, solid: false });                    // what has run into it
        k.beam('black', -0.07, 0.96, 0.085, -0.07, 1.02, 0.0, 0.008, 0.008, { solid: false }); k.beam('black', 0.07, 0.96, 0.085, 0.07, 1.02, 0.0, 0.008, 0.008, { solid: false });
        break;
      }
      case 'ore': {    // an outcrop split by a seam of red ore, copper glinting in it, broken lumps at its foot
        lump('rock', 0, -0.06, 0, 1.0, 0.72, 0.74, 0.3); lump('rock', 0.46, -0.05, -0.12, 0.6, 0.46, 0.52, 1.2); lump('char', -0.4, -0.05, 0.16, 0.52, 0.36, 0.46, 2.1);
        for (let i = 0; i < 9; i++) {
          const u = i / 8, x = -0.4 + u * 0.8, y = 0.16 + u * 0.3 + Math.sin(i * 1.9) * 0.035, z = 0.33 * Math.sqrt(Math.max(0.05, 1 - (y / 0.7) ** 2 - (x / 0.56) ** 2));
          k.box('rust', x, y, z, 0.15, 0.085, 0.1, { yaw: i * 0.9, roll: 0.5 + Math.sin(i) * 0.3, pitch: -0.5, solid: false });
          if (i % 2 === 0) k.box('bronze', x + 0.03, y + 0.02, z + 0.045, 0.05, 0.04, 0.04, { yaw: i * 1.7, roll: i, pitch: 0.4, solid: false });
        }
        for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.5 + D() * 0.2, r = 0.5 + D() * 0.22, w = 0.1 + D() * 0.09; lump(i % 2 ? 'rust' : 'char', Math.sin(a) * r, -0.02, Math.cos(a) * r * 0.9, w, w * 0.7, w, D() * 6); }
        break;
      }
      case 'crystal': { // a spray of six-sided points growing from a crust on the rock
        lump('rock', 0, -0.05, 0, 0.86, 0.3, 0.74, 1.1); lump('char', 0.3, -0.04, 0.2, 0.4, 0.2, 0.36, 0.4);
        for (let i = 0; i < 11; i++) {
          const f = i / 10, a = i * 2.4, lean = 0.1 + 0.62 * f, h = 0.86 - 0.52 * f + D() * 0.1, r = 0.078 - 0.036 * f, r0 = 0.045 * Math.sqrt(i);
          const b: P3 = [Math.sin(a) * r0, 0.12, Math.cos(a) * r0], t: P3 = [b[0] + Math.sin(a) * lean * h, 0.12 + h, b[2] + Math.cos(a) * lean * h], s = mix(b, t, 0.8);
          points.push([b, t, r]);
          k.log('silver', b[0], 0.1, b[2], ...mix(b, t, 0.16), r * 1.25, { seg: 6, r2: r * 1.02, solid: false });   // the dull root each point grows from
        }
        break;
      }
      case 'silverleaf': { // a small arching plant, its leaves in pairs, silver on both faces
        for (let s = 0; s < 5; s++) {
          const a = s * 1.26 + 0.3, lean = 0.2 + (s % 2) * 0.1, h = 0.62 - (s % 3) * 0.1;
          let p: P3 = [Math.sin(a) * 0.03, 0, Math.cos(a) * 0.03];
          for (let j = 0; j < 6; j++) {
            const u = (j + 1) / 6, q: P3 = [Math.sin(a) * lean * u * (0.5 + u * 0.9), h * Math.sin(u * 1.35) / Math.sin(1.35), Math.cos(a) * lean * u * (0.5 + u * 0.9)];
            k.log('mosswood', ...p, ...q, 0.018 - j * 0.002, { seg: 5, r2: 0.016 - j * 0.002, solid: false });
            for (const sd of [-1, 1]) leaf(SILVER, q, a + sd * 1.35, 0.25 * (1 - u * 0.5), 0.075 * (1 - u * 0.4), 0.03);
            p = q;
          }
          leaf(SILVER, p, a, 0.2, 0.06, -0.02);
        }
        break;
      }
      case 'sap': {    // a sap pail: a bough stub with a spile driven in, a pail hung under it, a bead about to fall
        k.log('logs', 0, 0, 0, 0.03, 1.12, -0.02, 0.15, { seg: 9, r2: 0.12, solid: false });
        k.log('pale', 0.03, 1.12, -0.02, 0.031, 1.135, -0.02, 0.118, { seg: 9, solid: false });             // the cut top
        for (const [a, y] of [[0.8, 0.5], [-1.5, 0.8], [2.6, 0.32]]) lump('bark', Math.sin(a) * 0.13, y, Math.cos(a) * 0.13, 0.12, 0.08, 0.1, a);   // knots
        k.log('steel', 0, 0.86, 0.12, 0, 0.83, 0.25, 0.016, { seg: 6, r2: 0.012, solid: false });           // the spile
        k.log('glow', 0, 0.822, 0.252, 0, 0.775, 0.252, 0.013, { seg: 6, r2: 0.018, solid: false });        // the bead on its lip
        k.log('planks', 0, 0.42, 0.25, 0, 0.66, 0.25, 0.1, { seg: 10, r2: 0.125, solid: false });           // the pail
        for (const y of [0.47, 0.61]) k.log('rust', 0, y, 0.25, 0, y + 0.022, 0.25, 0.105 + (y - 0.42) * 0.105, { seg: 10, r2: 0.107 + (y - 0.42) * 0.105, solid: false });
        k.log('glow', 0, 0.625, 0.25, 0, 0.632, 0.25, 0.112, { seg: 10, solid: false });                    // sap to the brim
        k.rope(-0.12, 0.65, 0.25, 0, 0.9, 0.11, 0.02, 0.008); k.rope(0.12, 0.65, 0.25, 0, 0.9, 0.11, 0.02, 0.008);
        break;
      }
      case 'amber': {  // a burl of the inner wood, split, beaded with amber; the deepest bead is lit from within
        lump('bark', 0, -0.05, 0, 0.72, 0.6, 0.56, 0.7); lump('bark', -0.3, -0.04, 0.12, 0.4, 0.34, 0.36, 2.0); lump('mosswood', 0.3, -0.04, -0.14, 0.36, 0.26, 0.34, 1.1);
        k.box('black', 0.02, 0.31, 0.2, 0.42, 0.13, 0.16, { yaw: 0.1, roll: 0.55, solid: false });                // the split
        for (let i = 0; i < 7; i++) {
          const u = i / 6, x = -0.16 + u * 0.34, y = 0.2 + u * 0.22 + Math.sin(i * 2.3) * 0.03, r = 0.045 + (i % 3) * 0.014, z = 0.31 - Math.abs(u - 0.5) * 0.1;
          k.log(i % 2 ? 'glow' : 'bronze', x, y + r * 0.9, z, x, y - r * 0.9, z + 0.01, r, { seg: 7, r2: r * 0.45, solid: false });
          k.log(i % 2 ? 'glow' : 'bronze', x, y + r * 0.9, z, x, y + r * 1.5, z - 0.005, r, { seg: 7, r2: r * 0.3, solid: false });
        }
        break;
      }
    }
  });
  const g = k.finish(null, 'hobby:node:' + kind);
  if (points.length) g.add(crystalMesh(points));
  if (paint.length) g.add(paintMesh(paint));
  return g;
}

const SAGE: P3 = [0.1, 0.15, 0.085], BLOOM: P3 = [0.34, 0.22, 0.52], SILVER: P3 = [0.36, 0.42, 0.41];
let paintMat: THREE.Material | null = null;
/** Leaves and flower spikes: flat-toned triangles seen from both sides, lit by the realm. */
function paintMesh(tris: [P3, P3, P3, P3][]): THREE.Mesh {
  const pos: number[] = [], col: number[] = [];
  for (const [a, b, c, k] of tris) { pos.push(...a, ...b, ...c); col.push(...k, ...k, ...k); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  paintMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7, metalness: 0 });
  const m = new THREE.Mesh(g, paintMat); m.name = 'hobby:leaves'; return m;
}
let crystalMat: THREE.Material | null = null;
/** Crystal points as one mesh: six-sided shafts ending in a point, each face its own flat tone (lit from a fixed
 *  side, dull at the root and bright past white at the tip), so the spray reads as cut faces in any realm's light. */
function crystalMesh(points: [P3, P3, number][]): THREE.Mesh {
  const pos: number[] = [], col: number[] = [], L = new THREE.Vector3(0.45, 0.75, 0.5).normalize();
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3(), E = new THREE.Vector3();
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ta: number, tb: number, tc: number): void => {
    N.copy(b).sub(a).cross(E.copy(c).sub(a)).normalize();
    const sh = 0.3 + 0.7 * Math.max(0, 0.5 + 0.5 * N.dot(L)) ** 1.6;
    for (const [v, t] of [[a, ta], [b, tb], [c, tc]] as [THREE.Vector3, number][]) {
      const u = t ** 1.4; pos.push(v.x, v.y, v.z); col.push((0.04 + 0.7 * u) * sh, (0.2 + 1.5 * u) * sh, (0.3 + 1.75 * u) * sh);
    }
  };
  for (const [b, t, r] of points) {
    const ax = new THREE.Vector3(t[0] - b[0], t[1] - b[1], t[2] - b[2]), len = ax.length(); ax.normalize();
    const u = new THREE.Vector3(1, 0, 0).cross(ax).normalize(), v = ax.clone().cross(u);
    const ring = (h: number, rr: number): THREE.Vector3[] => Array.from({ length: 6 }, (_, i) => new THREE.Vector3(b[0], b[1], b[2]).addScaledVector(ax, h).addScaledVector(u, Math.cos(i * 1.0472 + 0.3) * rr).addScaledVector(v, Math.sin(i * 1.0472 + 0.3) * rr));
    const r0 = ring(0, r), r1 = ring(len * 0.78, r * 0.9), tip = new THREE.Vector3(t[0], t[1], t[2]);
    for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; A.copy(r0[i]); B.copy(r0[j]); C.copy(r1[j]); tri(A, B, C, 0, 0, 0.7); tri(r0[i], r1[j], r1[i], 0, 0.7, 0.7); tri(r1[i], r1[j], tip, 0.7, 0.7, 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  crystalMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, fog: true });
  const m = new THREE.Mesh(g, crystalMat); m.name = 'hobby:crystal'; return m;
}
