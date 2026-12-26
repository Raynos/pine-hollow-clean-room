// A person: a skeleton, a body and its clothes as one skinned mesh (one draw). The hunter is one
// `Look`; townsfolk and the other hunters are other rows of the same numbers. Faces +Z, y up, the
// person's left is +x, metres; bones rest world-aligned. Clothes are layers with edges: a tunic under a
// leather jerkin, belt and pouches, bracers, trousers tucked into cuffed boots, a hood whose cowl runs
// out into a mantle over the shoulders. The cloak is cloth (cloth.ts); weapons and charms are gear.ts.
import * as THREE from 'three';
import { AX, AY, AZ, G, MAT, MeshB, Skel, clamp, ell, lerp, mul, rgb, samp, sm, v3, vnoise, w1, wJoint, wmix, type RGB, type V3, type VOpt, type W } from './build';
import { FACE, FACE0, Face, buildHead, type FaceLook, type HairStyle } from './head';
import { charMaterial, type CharFx, type CharU } from './material';

export interface Look {
  skin: number; hair: number; eyes: number;
  cloak: number; tunic: number; jerkin: number; trousers: number; boots: number; belt: number; metal: number;
  hood: boolean; face: FaceLook;
  /** a bare head's hair (src/chars/head.ts), and a beard: 0 none, 0.3 short, 1 to the chest */
  hairStyle?: HairStyle; beard?: number;
  /** another build of the same body: a dwarf's, an elf's */
  frame?: Frame;
  /** what is worn over the tunic in place of the hunter's jerkin, bracers and pouches. robe: to the knee, a cloth
   *  sash, sleeves that flare at the wrist, a circlet. coat: to above the knee under a wide belt. apron: a smith's
   *  leather apron over the jerkin, from the breast to the knee. */
  garb?: 'robe' | 'coat' | 'apron';
  /** ears that come to a point and stand through the hair */
  ears?: boolean;
  /** a wide felt hat of this colour on a bare head, with a hide band and two feathers */
  hat?: number;
  /** Warden's rolled mantle, amber brooch and swept-back hair */
  warden?: boolean;
  /** Short shoulder-length work cape, worn without a trailing cloth panel. */
  mantle?: boolean;
  /** a cartridge belt slung across the chest (worn by src/chars/gear.ts) */
  bandolier?: boolean;
}
/** How a body differs from the hunter's, as factors: leg and torso length, the trunk's girth and the legs', the
 *  head's size, the arm's length and thickness, the hand's size, the foot's height. Applied to the skin and the
 *  bones together when the person is built, so the skeleton is truly that shape and nothing is scaled at run time. */
export interface Frame { leg: number; torso: number; girth: number; legGirth: number; head: number; arm: number; armGirth: number; hand: number; foot: number }
export const DWARF_FRAME: Frame = { leg: 0.6, torso: 0.92, girth: 1.34, legGirth: 1.35, head: 1.14, arm: 0.84, armGirth: 1.2, hand: 1.3, foot: 0.92 };
export const ELF_FRAME: Frame = { leg: 1.07, torso: 1.0, girth: 0.9, legGirth: 0.92, head: 0.96, arm: 1.05, armGirth: 0.9, hand: 1.0, foot: 1 };
export const HUNTER: Look = {
  skin: 0xb98a68, hair: 0x2c1d13, eyes: 0x5e4426,
  cloak: 0x486056, tunic: 0x917456, jerkin: 0x70452d, trousers: 0x39322c, boots: 0x563923, belt: 0x372620, metal: 0xa08040,
  hood: true, face: FACE0,
};

/** The lodge's hunters (src/game/life/roster.ts): the same rig, their own cloaks, jerkins and skin. */
export const LIFE_LOOKS: Record<string, Look> = {
  tamsin: { ...HUNTER, hood: false, hairStyle: 'tied', skin: 0xc89a78, hair: 0x6a3a1c, eyes: 0x4a5a3a, cloak: 0x5a3a2a, tunic: 0x7a6e58, jerkin: 0x5c3e26, face: { ...FACE0, eye: 1.12, jaw: 0.94, lips: 1.08, asym: 0.03 } },
  oskar: { ...HUNTER, skin: 0xa67c5c, hair: 0x1e1610, eyes: 0x3a2a1a, cloak: 0x2e3a3e, tunic: 0x5e5a50, jerkin: 0x3a2a20, trousers: 0x2c2a26, hood: false, hairStyle: 'crop', beard: 0.3, face: { ...FACE0, eye: 0.98, jaw: 1.12, brow: 1.15, nose: 1.08 } },
  edda: { ...HUNTER, skin: 0xd4ab8a, hair: 0x8a6a40, eyes: 0x4e6a78, cloak: 0x6a5226, tunic: 0x8a7a5a, jerkin: 0x6a4a2a, face: { ...FACE0, eye: 1.1, jaw: 0.92, cheek: 1.08 } },
  corin: { ...HUNTER, skin: 0x8e6448, hair: 0x241a12, eyes: 0x3a2a1c, cloak: 0x3a2c22, tunic: 0x6a5e4a, jerkin: 0x4a3a2e, boots: 0x2a2018, face: { ...FACE0, jaw: 1.08, nose: 1.1, brow: 1.1 } },
  hesk: { ...HUNTER, skin: 0xb08060, hair: 0x5a3a22, eyes: 0x4a3a24, cloak: 0x5e4a30, tunic: 0x6e5a40, jerkin: 0x3e2c1e, trousers: 0x40362a, hood: false, hairStyle: 'shag', beard: 0.5, face: { ...FACE0, eye: 0.96, jaw: 1.16, nose: 1.12, brow: 1.18, asym: 0.04 } },
  wren: { ...HUNTER, hood: false, hairStyle: 'shag', skin: 0xd8b090, hair: 0xa06a30, eyes: 0x5a6a3a, cloak: 0x6a5a34, tunic: 0x8e8268, jerkin: 0x5a4430, face: { ...FACE0, eye: 1.16, jaw: 0.9, nose: 0.94, cheek: 1.05 } },
  pell: { ...HUNTER, skin: 0x7a5440, hair: 0x14100c, eyes: 0x2a2018, cloak: 0x34302a, tunic: 0x5a5244, jerkin: 0x2e241c, belt: 0x1e1610, hood: false, hairStyle: 'crop', face: { ...FACE0, eye: 0.95, jaw: 1.18, brow: 1.2, lips: 0.92 } },
  ysolde: { ...HUNTER, skin: 0xc29070, hair: 0x3a2414, eyes: 0x5a4a30, cloak: 0x4e2e30, tunic: 0x7e705a, jerkin: 0x54382a, face: { ...FACE0, eye: 1.12, jaw: 0.93, lips: 1.1, cheek: 1.1 } },
  mattias: { ...HUNTER, skin: 0xb48868, hair: 0x9a948a, eyes: 0x5a5a50, cloak: 0x3c4434, tunic: 0x6a6656, jerkin: 0x46382a, hood: false, hairStyle: 'thin', beard: 0.4, face: { ...FACE0, eye: 0.94, jaw: 1.05, nose: 1.14, brow: 1.2, cheek: 0.94, asym: 0.04 } },
  bryn: { ...HUNTER, hood: false, hairStyle: 'crop', skin: 0x9a6e50, hair: 0x2a1a10, eyes: 0x3a2a18, cloak: 0x6a4a22, tunic: 0x7a6a4e, jerkin: 0x4e3424, face: { ...FACE0, eye: 1.06, jaw: 1.02, lips: 1.04 } },
};

/** The zone's named folk (src/world/actors.ts), by trade: the same rig in their own clothes. `cloak`: the
 *  trade wears one. `scale`: [girth, height] of the whole body, for the dwarves and the elves. */
export interface NpcLook { look: Look; cloak: boolean; scale?: [number, number] }
const TOWN: Look = { ...HUNTER, hood: false };
/** Maren's silver tied hair, russet mantle and fir-green tunic stay the same across trades and LODs. */
export const MAREN: Look = {
  ...TOWN, warden: true, hairStyle: 'tied', beard: 0, hair: 0x695e55, eyes: 0x496254, skin: 0xc18a70,
  cloak: 0x792f1b, tunic: 0x475848, jerkin: 0x56311d, metal: 0xc39954, trousers: 0x34362f,
  face: { ...FACE0, jaw: 1.08, eye: 1.01, nose: .89, brow: 1.02, lips: 1.07, cheek: 1.04, asym: 0.05 },
};
const DWARF: Look = { ...TOWN, frame: DWARF_FRAME, garb: 'coat', hairStyle: 'shag', beard: 1.45, skin: 0xb07a5a, hair: 0x5a3018, eyes: 0x3a2a1a, boots: 0x2a1e16, face: { ...FACE0, eye: 0.96, jaw: 1.2, nose: 1.2, brow: 1.2, cheek: 1.08 } };
const ELF: Look = { ...HUNTER, frame: ELF_FRAME, garb: 'robe', ears: true, hood: false, hairStyle: 'long', skin: 0xdcc0a4, hair: 0xc8c0a0, eyes: 0x6a8a7a, boots: 0x3a382e, belt: 0x3a3426, metal: 0xb8b8a8, face: { ...FACE0, eye: 1.15, jaw: 0.9, nose: 0.92, cheek: 1.05, asym: 0.01 } };
export const NPC_LOOKS: Record<string, NpcLook> = {
  hunter: { look: { ...TOWN, tunic: 0x6e6450, jerkin: 0x4a3524, trousers: 0x3a3126 }, cloak: false },
  ranger: { look: { ...TOWN, hairStyle: 'tied', cloak: 0x4a3626, tunic: 0x6c6250, jerkin: 0x3e3020 }, cloak: true },   // the green hood is the hero's alone
  trader: { look: { ...TOWN, tunic: 0x8a7248, jerkin: 0x4e3622, trousers: 0x3c2e24, belt: 0x33200f }, cloak: false },
  miller: { look: { ...TOWN, hairStyle: 'thin', beard: 0.35, hair: 0x6e6a62, tunic: 0x9a927c, jerkin: 0x6a6048, trousers: 0x4a4436 }, cloak: false },
  sawyer: { look: { ...TOWN, hairStyle: 'crop', beard: 0.45, hair: 0x20140c, tunic: 0x6e4a38, jerkin: 0x4e2c20, trousers: 0x33291f }, cloak: false },
  dwarf_miner: { look: { ...DWARF, garb: 'apron', beard: 1.2, tunic: 0x5c4a3a, jerkin: 0x3a2c20, trousers: 0x2e2822 }, cloak: false },
  dwarf_smith: { look: { ...DWARF, garb: 'apron', hairStyle: 'crop', beard: 1.05, hair: 0x2a1a10, tunic: 0x6a3e28, jerkin: 0x2e2420, trousers: 0x2a2420 }, cloak: false },
  dwarf_trader: { look: { ...DWARF, hairStyle: 'tied', beard: 1.3, tunic: 0x7a5a26, jerkin: 0x2c4a4e, trousers: 0x33281f, belt: 0x3a2412 }, cloak: false },
  dwarf_keeper: { look: { ...DWARF, hairStyle: 'long', beard: 0, hair: 0x7a4a22, tunic: 0x8a8068, jerkin: 0x6e2c22, trousers: 0x3a2e26 }, cloak: false },
  dwarf_thane: { look: { ...DWARF, hairStyle: 'tied', beard: 1.7, hair: 0x9a8a70, tunic: 0x6a4a24, jerkin: 0x7a5a2a, trousers: 0x33281c, metal: 0xc09a40, cloak: 0x4a1e18 }, cloak: false },   // (the cloak is cut for the hunter's frame and stands off a dwarf's back)
  elf_archer: { look: { ...ELF, cloak: 0x4a6052, tunic: 0x8a9a88, jerkin: 0x4e5a48, trousers: 0x3a4238 }, cloak: true },
  elf_keeper: { look: { ...ELF, cloak: 0x6a7480, tunic: 0x9aa6b0, jerkin: 0x5a6470, trousers: 0x40464e }, cloak: true },
  elf_speaker: { look: { ...ELF, hair: 0xe0dcc8, cloak: 0xa8a894, tunic: 0xc8ccb8, jerkin: 0x8a8c78, trousers: 0x5a5c50 }, cloak: true },
};
/** One person of a trade: the trade's clothes, their own skin, hair and face (from `seed`, any integer). A bare
 *  head with no style of its trade gets one, and one in three of those a short beard. */
export function varyLook(base: Look, seed: number, keepHair = false): Look {
  let s = (seed * 2654435761) >>> 0;
  const r = (): number => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const tone = (hex: number, k: number): number => new THREE.Color(hex).multiplyScalar(k).getHex();
  const HAIR = [0x2c1d13, 0x3a2416, 0x4a3320, 0x1a120c, 0x5a4a38, 0x4a2414];
  const f = base.face, j = (v: number, a: number): number => v * (1 + (r() - 0.5) * a);
  return {
    ...base, skin: tone(base.skin, 0.8 + r() * 0.32), hair: keepHair ? base.hair : HAIR[Math.floor(r() * HAIR.length)],
    tunic: tone(base.tunic, 0.88 + r() * 0.24), jerkin: tone(base.jerkin, 0.88 + r() * 0.24),
    face: { eye: j(f.eye, 0.14), jaw: j(f.jaw, 0.2), nose: j(f.nose, 0.2), lips: j(f.lips, 0.16), brow: j(f.brow, 0.2), cheek: j(f.cheek, 0.12), asym: 0.01 + r() * 0.04 },
    hairStyle: base.hairStyle ?? (['crop', 'shag', 'tied', 'crop', 'shag'] as const)[Math.floor(r() * 5)],
    beard: base.beard !== undefined ? base.beard * (0.8 + r() * 0.35) : !base.hood && r() < 0.34 ? 0.22 + r() * 0.3 : 0,
  };
}

export interface Person {
  root: THREE.Group; mesh: THREE.SkinnedMesh; skel: Skel; bone: Record<string, THREE.Bone>; look: Look; face: Face;
  mat: THREE.MeshStandardMaterial; u: CharU; tris: number; detail: number;
  /** a point on the jerkin at height y and angle a from the front (toward the left), pushed out by `off` */
  torso(y: number, a: number, off?: number): V3;
  /** the weights the jerkin has at a point, for straps and anything else worn on the trunk */
  torsoW(p: V3): W;
  /** limb lengths for the leg and arm solves */
  dim: { thigh: number; shin: number; upper: number; fore: number; hipY: number; ankle: number };
}

// y, half width, front depth, back depth, centre z: the jerkin over the tunic
const TORSO = [[0.755, 0.2, 0.15, 0.15, 0], [0.8, 0.196, 0.146, 0.148, 0], [0.86, 0.187, 0.138, 0.142, 0], [0.93, 0.176, 0.128, 0.134, 0], [0.985, 0.157, 0.114, 0.12, 0], [1.02, 0.144, 0.106, 0.11, 0],
  [1.06, 0.14, 0.105, 0.107, 0.002], [1.12, 0.146, 0.113, 0.11, 0.004], [1.2, 0.161, 0.131, 0.116, 0.006], [1.28, 0.173, 0.141, 0.121, 0.008], [1.34, 0.178, 0.134, 0.123, 0.006], [1.39, 0.176, 0.12, 0.118, 0.002], [1.43, 0.16, 0.105, 0.108, 0], [1.465, 0.1, 0.085, 0.09, -0.004]];
function hpt(y: number, a: number, cz: number, rx: number, rzF: number, rzB: number, p = 2.3, k = 1): V3 {
  const e = 2 / p, sa = Math.sin(a), ca = Math.cos(a);
  return v3(Math.sign(sa) * Math.abs(sa) ** e * rx * k, y, cz + Math.sign(ca) * Math.abs(ca) ** e * (ca > 0 ? rzF : rzB) * k);
}
function torsoPt(y: number, a: number, off = 0): V3 {
  const r = samp(TORSO, clamp(y, 0.755, 1.465)), p = hpt(y, a, r[4], r[1] + off, r[2] + off, r[3] + off);
  return p;
}
const thin = <T>(a: T[], det: number): T[] => det >= 1 ? a : a.filter((_, i) => i === 0 || i === a.length - 1 || i % 2 === 0);
const sides = (n: number, det: number): number => det >= 1 ? n : Math.max(6, Math.round(n * 0.6 / 2) * 2);

// Finger bases across the convex palm, lengths, pad radii and two joint offsets.
const fingers = [
  ['index', .0290,.068,.0092,.027,.047], ['grip',.0105,.077,.0096,.030,.054],
  ['ring', -.0092,.070,.0090,.028,.049], ['little',-.0265,.054,.0078,.021,.038],
] as const;
export function skeleton(F: Face): Skel {
  const S = new Skel();
  S.add('root', null, 0, 0, 0); S.add('hips', 'root', 0, 0.985, 0); S.add('spine', 'hips', 0, 1.1, -0.004); S.add('chest', 'spine', 0, 1.25, -0.008);
  S.add('neck', 'chest', 0, 1.47, -0.012); S.add('head', 'neck', 0, 1.555, 0);
  const ey = 1.555 + FACE.eyeLine;
  for (const [n, e] of [['L', F.eye[0]], ['R', F.eye[1]]] as [string, V3][]) { S.add('eye' + n, 'head', e.x, ey + e.y, 0.004 + e.z); S.add('lid' + n, 'head', e.x, ey + e.y, 0.004 + e.z); }
  S.add('hoodTip', 'head', 0, 1.65, -0.11);
  S.add('sling', 'chest', .1, 1.43, -.2);
  S.add('prop', 'chest', 0, 1.47, 0.28);
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    S.add('clav' + n, 'chest', 0.03 * s, 1.435, 0); S.add('upper' + n, 'clav' + n, 0.178 * s, 1.425, -0.012);
    S.add('elbow' + n, 'upper' + n, 0.212 * s, 1.145, -0.02); S.add('fore' + n, 'upper' + n, 0.212 * s, 1.145, -0.02); S.add('hand' + n, 'fore' + n, 0.24 * s, 0.895, 0);
    const hx = 0.24 * s, ky = 0.895 - 0.088;
    S.add('thumb1' + n, 'hand' + n, hx - 0.004 * s, 0.865, 0.028); S.add('thumb2' + n, 'thumb1' + n, hx - 0.012 * s, 0.845, 0.052);
    for (const [name,z,,,j,k] of fingers) {
      S.add(name+'1'+n,'hand'+n,hx,ky,z);
      S.add(name+'2'+n,name+'1'+n,hx,ky-j,z);
      S.add(name+'3'+n,name+'2'+n,hx,ky-k,z);
    }
    S.add('thigh' + n, 'hips', 0.092 * s, 0.93, 0); S.add('knee' + n, 'thigh' + n, 0.097 * s, 0.5, 0.012); S.add('shin' + n, 'thigh' + n, 0.097 * s, 0.5, 0.012);
    S.add('foot' + n, 'shin' + n, 0.1 * s, 0.085, -0.015); S.add('toe' + n, 'foot' + n, 0.1 * s, 0.02, 0.105);
  }
  return S;
}

/** `fx`: the enemy people's hit flash, dissolve and glow (src/chars/material.ts CharFx); unset for everyone else */
export function buildPerson(look: Look = HUNTER, detail = 1, fx?: CharFx): Person {
  const F = new Face(look.face), S = skeleton(F), B = new MeshB(), det = detail;
  const skin = rgb(look.skin), tunic = rgb(look.tunic), jerkin = rgb(look.jerkin), trousers = rgb(look.trousers), boots = rgb(look.boots), belt = rgb(look.belt), metal = rgb(look.metal), cloak = rgb(look.cloak), hair = rgb(look.hair);
  const hips = S.i('hips'), spine = S.i('spine'), chest = S.i('chest'), neck = S.i('neck'), head = S.i('head');
  const fold = (a: number, y: number, seed: number, amp: number) => 1 + amp * (vnoise(a * 1.7 + seed, y * 21, seed) - 0.5) * 2;

  // ---- legs: trousers into boots
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', thigh = S.i('thigh' + n), kneeB = S.i('knee' + n), shin = S.i('shin' + n), foot = S.i('foot' + n), toe = S.i('toe' + n);
    const H = S.at('thigh' + n), K = S.at('shin' + n), A = S.at('foot' + n), nl = sides(12, det);
    const cx = (y: number) => y > K.y ? lerp(K.x, H.x, (y - K.y) / (H.y - K.y)) : lerp(A.x, K.x, (y - A.y) / (K.y - A.y));
    const cz = (y: number) => y > K.y ? lerp(K.z, H.z, (y - K.y) / (H.y - K.y)) : lerp(A.z, K.z, (y - A.y) / (K.y - A.y));
    const wLeg = (y: number, x: number): W => {
      if (y > 0.84) { const k = sm(0.84, 0.97, y) * (0.45 + 0.4 * sm(0.07, 0.0, Math.abs(x))); return wmix([hips, k], [thigh, 1 - k]); }
      return wJoint(thigh, kneeB, shin, K.y - y, 0.075);
    };
    // trousers: y, rx, rz, forward shift
    const TR = [[0.95, 0.094, 0.108, 0], [0.86, 0.089, 0.1, 0], [0.74, 0.081, 0.089, 0.004], [0.62, 0.07, 0.076, 0.006], [0.545, 0.063, 0.067, 0.006], [0.5, 0.06, 0.064, 0.004], [0.455, 0.057, 0.061, 0], [0.4, 0.054, 0.06, -0.004]];
    B.c = trousers; B.m = MAT.cloth; B.ao = 1;
    const tr = thin([0.95, 0.9, 0.86, 0.8, 0.74, 0.68, 0.62, 0.58, 0.555, 0.535, 0.515, 0.5, 0.485, 0.465, 0.445, 0.42, 0.4], det).map((y) => {
      const r = samp(TR, y), amp = 0.02 + 0.045 * G(y, 0.46, 0.05) + 0.035 * G(y, 0.56, 0.04) + 0.03 * G(y, 0.88, 0.07);
      return B.ring(ell(v3(cx(y), y, cz(y) + r[3]), AX, AZ, r[1], r[2], nl, 2, (a) => fold(a, y, s * 3 + 9, amp)), (p) => wLeg(y, p.x), { ao: y > 0.74 ? 0.55 : y < 0.47 ? 0.75 : 1 });
    });
    B.loft(tr);
    // boots: a turned-down cuff, the shaft, then the foot as its own loft toward the toe
    B.c = boots; B.m = MAT.leather;
    const BS = [[0.33, 0.055, 0.061, -0.006], [0.24, 0.048, 0.054, -0.004], [0.16, 0.043, 0.05, 0], [0.1, 0.042, 0.053, 0.004]];
    const wSh = (y: number): W => { const k = sm(0.135, 0.06, y); return wmix([shin, 1 - k], [foot, k]); };
    const br = (y: number, rx: number, rz: number, dz: number, o?: { c?: RGB; ao?: number }) => B.ring(ell(v3(cx(y), y, cz(y) + dz), AX, AZ, rx, rz, nl, 2, (a) => fold(a, y, s * 5 + 2, 0.012 + 0.03 * G(y, 0.13, 0.04))), wSh(y), o);
    B.loft([br(0.415, 0.058, 0.063, -0.004, { ao: 0.45 }), br(0.449, 0.061, 0.066, -0.004, { ao: 0.6 }), br(0.452, 0.0685, 0.0735, -0.004, { c: mul(boots, 1.25) }), br(0.392, 0.0665, 0.072, -0.005, { c: mul(boots, 1.15) }), br(0.386, 0.062, 0.067, -0.005, { ao: 0.6 })], { flip: true });
    B.loft([br(0.392, 0.0585, 0.0645, -0.006, { ao: 0.55 }), ...thin([0.33, 0.28, 0.24, 0.2, 0.16, 0.13, 0.1], det).map((y) => { const r = samp(BS, y); return br(y, r[1], r[2], r[3]); })]);
    // z, half width, top; the sole is flat
    const FT = [[-0.078, 0.022, 0.07], [-0.066, 0.034, 0.112], [-0.03, 0.041, 0.132], [0.01, 0.0435, 0.122], [0.05, 0.046, 0.094], [0.09, 0.0495, 0.071], [0.13, 0.048, 0.057], [0.163, 0.04, 0.047], [0.183, 0.026, 0.036]];
    const fr = thin(FT, det).map(([z, hw, top]) => {
      const pts: V3[] = [], nf = sides(12, det);
      for (let i = 0; i < nf; i++) {
        const a = (i / nf) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), up = sa >= 0;
        const sole = !up && sa < -0.35;
        pts.push(v3(A.x + Math.sign(ca) * Math.abs(ca) ** 0.8 * hw * (sole ? 1.05 : 1), up ? 0.022 + sa ** 0.9 * (top - 0.022) : Math.max(0, 0.022 + sa * 0.06), A.z + 0.015 + z));
      }
      return B.ring(pts, (p) => { const k = sm(0.095, 0.135, p.z - A.z - 0.015); return wmix([foot, 1 - k], [toe, k]); }, (p) => p.y < 0.016 ? { c: mul(boots, 0.45), ao: 0.6 } : p.y > 0.05 && z > 0.06 ? { c: mul(boots, 1.2) } : undefined);
    });
    B.loft(fr); B.cap(fr[0], v3(A.x, 0.04, A.z + 0.015 - 0.084), w1(foot), v3(0, 0, -1)); B.cap(fr[fr.length - 1], v3(A.x, 0.022, A.z + 0.015 + 0.192), w1(toe), v3(0, 0, 1));
  }

  // ---- the tunic's skirt under the jerkin, then the jerkin
  const nt = sides(24, det);
  const wSkirt = (p: V3): W => {
    if (p.y > 1.0) return wTorso(p);
    const t = sm(1.0, 0.8, p.y) * 0.72, l = t * sm(-0.07, 0.09, p.x), r = t * sm(0.07, -0.09, p.x);
    return wmix([S.i('thighL'), l], [S.i('thighR'), r], [hips, 1 - l - r]);
  };
  const wTorso = (p: V3): W => {
    const y = p.y;
    if (y < 1.04) return w1(hips);
    if (y < 1.16) { const k = sm(1.04, 1.16, y); return wmix([hips, 1 - k], [spine, k]); }
    if (y < 1.3) { const k = sm(1.16, 1.3, y); return wmix([spine, 1 - k], [chest, k]); }
    const sh = sm(0.13, 0.2, Math.abs(p.x)) * sm(1.33, 1.42, y) * 0.5;
    return wmix([chest, 1 - sh], [S.i(p.x > 0 ? 'clavL' : 'clavR'), sh]);
  };
  const tring = (y: number, off: number, wf: (p: V3) => W, o?: { c?: RGB; ao?: number; m?: number }, amp = 0) => {
    const pts: V3[] = []; for (let i = 0; i < nt; i++) { const a = (i / nt) * Math.PI * 2; const p = torsoPt(y, a, off); if (amp) { const k = fold(a, y, 4, amp); p.x *= k; p.z *= k; } pts.push(p); }
    return B.ring(pts, wf, o);
  };
  const garb = look.garb, long = garb === 'robe' || garb === 'coat', hemY = garb === 'robe' ? 0.47 : 0.57, stout = (look.frame?.girth ?? 1) > 1.15;
  /** a ring of a garment that hangs below the trunk's last row: it falls from there, flaring a little */
  const lring = (y: number, off: number, o?: { c?: RGB; ao?: number; m?: number }, amp = 0) => {
    const pts: V3[] = []; for (let i = 0; i < nt; i++) { const a = (i / nt) * Math.PI * 2, p = torsoPt(0.755, a, off + (0.755 - y) * 0.07); p.y = y; if (amp) { const k = fold(a, y * 0.4, 4, amp); p.x *= k; p.z *= k; } pts.push(p); }
    return B.ring(pts, wSkirt, o);
  };
  B.c = tunic; B.m = MAT.cloth;
  if (!long) B.loft([tring(0.77, -0.022, wSkirt, { ao: 0.4 }), tring(0.706, -0.012, wSkirt, { ao: 0.5 }), tring(0.7, -0.002, wSkirt, undefined, 0.03), tring(0.76, -0.006, wSkirt, undefined, 0.02), tring(0.8, -0.008, wSkirt, { ao: 0.6 })], { flip: true });
  B.c = jerkin; B.m = garb === 'robe' ? MAT.cloth : MAT.leather;
  const jys = thin([0.8, 0.86, 0.93, 0.985, 1.02, 1.06, 1.12, 1.2, 1.28, 1.34, 1.39, 1.43, 1.465], det);
  const trim = mul(tunic, 1.1), lys: number[] = []; for (let y = hemY + 0.09; y < 0.74; y += 0.055) lys.push(y);
  const hem = long
    ? [lring(hemY + 0.03, -0.016, { ao: 0.4 }), lring(hemY + 0.002, -0.006, { c: mul(trim, 0.7) }), lring(hemY, 0.002, { c: trim }, 0.035), lring(hemY + 0.04, 0.002, { c: trim }, 0.035), lring(hemY + 0.045, 0, { c: mul(jerkin, 0.85) }, 0.035), ...lys.map((y) => lring(y, 0, undefined, 0.035)), tring(0.755, 0, wSkirt, undefined, 0.02)]
    : [tring(0.775, -0.012, wSkirt, { ao: 0.45 }), tring(0.757, -0.004, wSkirt, { c: mul(jerkin, 0.8) }), tring(0.755, 0.002, wSkirt, { c: mul(jerkin, 1.2) }, 0.012)];
  B.loft([...hem, ...jys.map((y) => tring(y, 0, y < 1.0 ? wSkirt : wTorso, { ao: y > 1.3 ? 0.6 : 1 }, 0.01))], { flip: true });
  if (garb === 'apron') {
    // a smith's apron: a bib on the breast, a skirt of hide to the knee, tied under the belt, hung from the neck
    const hide = mul(belt, 1.7), NA = 9, rows: number[][] = [];
    for (const y of [1.35, 1.3, 1.22, 1.14, 1.08, 1.045, 0.995, 0.93, 0.86, 0.79, 0.72, 0.65, 0.58, 0.53]) {
      const A = lerp(1.02, 0.5, sm(1.03, 1.12, y)) * (y < 0.6 ? 0.94 : 1), off = y > 0.99 && y < 1.05 ? 0.005 : 0.013, row: number[] = [];
      for (let i = 0; i <= NA; i++) { const a = lerp(-A, A, i / NA), q = y >= 0.755 ? torsoPt(y, a, off) : torsoPt(0.755, a, off + (0.755 - y) * 0.05); q.y = y + (y < 0.54 ? 0.012 * Math.cos((i / NA - 0.5) * Math.PI) - 0.012 : 0);
        row.push(B.v(q, y < 1.0 ? wSkirt(q) : wTorso(q), { c: mul(hide, (y < 0.8 ? 0.75 : 1) * (0.9 + 0.2 * vnoise(a * 5, y * 9, 3))), m: MAT.leather, ao: i === 0 || i === NA ? 0.75 : 1 })); }
      rows.push(row);
    }
    B.loft(rows, { open: true });
    for (const sg of [1, -1]) B.tube([torsoPt(1.345, sg * 0.5, 0.013), torsoPt(1.4, sg * 0.46, 0.012), torsoPt(1.44, sg * 0.55, 0.011), torsoPt(1.458, sg * 1.2, 0.009)], () => [0.003, 0.013], 5, (q) => wTorso(q), { up: AZ, caps: true, of: { c: mul(hide, 0.8), m: MAT.leather } });
  }
  // ---- belt, buckle, pouches
  const sash = garb === 'robe', bw = stout ? 0.016 : 0, bc = sash ? mul(cloak, 1.25) : belt;
  B.c = bc; if (sash) B.m = MAT.cloth;
  const bl = (y: number, off: number, c?: RGB) => tring(y, off, wTorso, c ? { c } : undefined);
  B.loft([bl(0.998 - bw, 0.001), bl(1.002 - bw, 0.0075, mul(bc, 1.35)), bl(1.041 + bw, 0.0075, mul(bc, 1.35)), bl(1.045 + bw, 0.001)]);
  B.m = MAT.leather;
  if (sash) {
    // the sash is knotted at the left hip and its two ends hang
    for (const [a0, len, dx] of [[0.62, 0.3, 0.012], [0.74, 0.24, -0.006]]) { const path = [0, 0.3, 0.65, 1].map((t) => { const q = torsoPt(1.02 - len * t > 0.755 ? 1.02 - len * t : 0.755, a0 + dx * t * 8, 0.012 + 0.006 * t); q.y = 1.02 - len * t; return q; });
      B.tube(path, (t) => [0.003, 0.021 * (1 + 0.25 * t)], 6, w1(hips), { up: AZ, caps: true, of: { c: mul(bc, 1.1), m: MAT.cloth } }); }
    const kn = torsoPt(1.022, 0.68, 0.014); B.tube([v3(kn.x - 0.016, kn.y, kn.z + 0.004), v3(kn.x + 0.016, kn.y, kn.z - 0.004)], (t) => { const k = 0.6 + 0.4 * Math.sin(t * Math.PI); return [0.017 * k, 0.02 * k]; }, 6, w1(hips), { up: AZ, caps: true, of: { c: mul(bc, 1.3), m: MAT.cloth } });
  } else { // the buckle: a brass loop, and the belt's tail through it
    const c = torsoPt(1.0215, 0, 0.012), path: V3[] = [];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); path.push(v3(c.x + Math.sign(ca) * Math.abs(ca) ** 0.6 * 0.027 * (stout ? 1.25 : 1), c.y + Math.sign(sa) * Math.abs(sa) ** 0.6 * (stout ? 0.04 : 0.025), c.z + 0.002)); }
    B.tube(path, () => stout ? [0.0055, 0.0075] : [0.0042, 0.0042], 5, w1(hips), { closed: true, up: AZ, of: { c: metal, m: MAT.metal } });
    B.tube([v3(c.x - 0.02, c.y, c.z), v3(c.x + 0.022, c.y, c.z + 0.001)], () => [0.0025, 0.0025], 4, w1(hips), { up: AZ, caps: true, of: { c: metal, m: MAT.metal } });
    const tail = [0.02, 0.05, 0.085, 0.11].map((a, i) => { const p = torsoPt(1.0215 - i * i * 0.004, a * 4.2, 0.011 - i * 0.001); return p; });
    B.tube(tail, (t) => [0.0028, 0.016 * (1 - 0.4 * t * t)], 6, w1(hips), { up: AZ, caps: true, of: { c: mul(belt, 1.2), m: MAT.leather } });
  }
  for (const [a, w, h, d] of (sash ? [] : garb === 'apron' ? [[2.25, 0.046, 0.075, 0.03]] : [[-0.95, 0.052, 0.085, 0.034], [2.25, 0.046, 0.075, 0.03], [0.9, 0.034, 0.06, 0.024]])) {
    // a pouch: a rounded bag under a flap, hung from the belt
    if (look === HUNTER && a > 2) continue;
    const at = torsoPt(0.985, a, 0.004), nrm = v3(Math.sin(a), 0, Math.cos(a)), tan = v3(Math.cos(a), 0, -Math.sin(a)), np = sides(10, det);
    const bag = [[0.012, 0.55, 0.5], [0.0, 0.92, 0.9], [-0.035, 1, 1], [-0.07, 0.96, 1.05], [-0.086, 0.7, 0.8]].map(([dy, kw, kd]) =>
      B.ring(ell(v3(at.x, at.y + dy * (h / 0.085), at.z).addScaledVector(nrm, d * kd * 0.55), tan, nrm, w * kw, d * kd, np, 3), w1(hips), { c: mul(jerkin, 0.9), m: MAT.leather, ao: dy > 0 ? 0.6 : 1 }));
    B.loft(bag); B.cap(bag[0], v3(at.x, at.y + 0.016, at.z).addScaledVector(nrm, d * 0.3), w1(hips), AY); B.cap(bag[bag.length - 1], v3(at.x, at.y - 0.094 * (h / 0.085), at.z).addScaledVector(nrm, d * 0.5), w1(hips), v3(0, -1, 0));
    const flap = [[0.016, 0.5, 0.3], [0.004, 0.98, 1.0], [-0.02, 1.04, 1.1], [-0.042, 0.8, 1.14]].map(([dy, kw, kd]) =>
      B.ring(ell(v3(at.x, at.y + dy * (h / 0.085), at.z).addScaledVector(nrm, d * 0.55 * kd), tan, nrm, w * kw * 1.04, d * kd * 1.06, np, 3), w1(hips), { c: mul(jerkin, 1.2), m: MAT.leather }));
    B.loft(flap); B.cap(flap[flap.length - 1], v3(at.x, at.y - 0.05 * (h / 0.085), at.z).addScaledVector(nrm, d * 1.6), w1(hips), nrm, { c: mul(jerkin, 1.2), m: MAT.leather });
  }

  // ---- arms: sleeve, bracer, hand
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R', clav = S.i('clav' + n), upper = S.i('upper' + n), elbow = S.i('elbow' + n), fore = S.i('fore' + n), hand = S.i('hand' + n);
    const Sh = S.at('upper' + n), E = S.at('fore' + n), Wr = S.at('hand' + n), Lu = Sh.distanceTo(E), Lf = E.distanceTo(Wr), na = sides(12, det);
    const du = E.clone().sub(Sh).normalize(), df = Wr.clone().sub(E).normalize();
    // distance from the shoulder, radius sideways, radius fore and aft (sleeve over the arm)
    const AR = [[-0.05, 0.022, 0.024], [-0.035, 0.044, 0.048], [-0.015, 0.056, 0.06], [0.02, 0.06, 0.064], [0.08, 0.057, 0.062], [0.16, 0.051, 0.054], [0.23, 0.047, 0.049], [Lu, 0.045, 0.046], [Lu + 0.04, 0.046, 0.047], [Lu + 0.09, 0.045, 0.046], [Lu + 0.16, 0.039, 0.038], [Lu + 0.215, 0.03, 0.032], [Lu + Lf, 0.0235, 0.03]];
    const at = (u: number) => u <= Lu ? Sh.clone().addScaledVector(du, u) : E.clone().addScaledVector(df, u - Lu);
    const wArm = (u: number): W => {
      if (u < 0.04) { const k = sm(-0.07, 0.04, u); return wmix([clav, 1 - k], [upper, k]); }
      if (u > Lu + Lf - 0.03) { const k = sm(Lu + Lf - 0.03, Lu + Lf + 0.012, u); return wmix([fore, 1 - k], [hand, k]); }
      return wJoint(upper, elbow, fore, u - Lu, 0.055);
    };
    const aring = (u: number, off: number, o?: { c?: RGB; ao?: number; m?: number }, amp = 0) => {
      const r = samp(AR, u), T = u <= Lu ? du : df, U = v3(s, 0, 0).addScaledVector(T, -T.x * s).normalize(), Vv = v3().crossVectors(T, U);
      return B.ring(ell(at(u), U, Vv, r[1] + off, r[2] + off, na, 2, amp ? (a) => fold(a, u * 1.3, s * 7 + 1, amp) : undefined), wArm(u), o);
    };
    B.c = tunic; B.m = MAT.cloth;
    const us = thin([-0.035, -0.015, 0.02, 0.06, 0.1, 0.14, 0.18, 0.21, 0.235, 0.255, 0.27, Lu, Lu + 0.015, Lu + 0.03, Lu + 0.045, Lu + 0.062], det);
    // A matching facing runs under the mantle where the arm lifts the edge.
    const faced = look.warden || look===HUNTER;
    const sl = us.map((u) => aring(u, faced ? -.008*sm(.132,.025,u) : 0,
      { c: faced && u<.115 ? mul(cloak,.91) : tunic, ao: u < 0.03 ? 0.6 : 1 }, 0.02 + 0.05 * G(u, Lu, 0.05) + 0.03 * G(u, 0.1, 0.05)));
    B.loft(sl); B.cap(sl[0], at(-0.052), wArm(-0.05), du.clone().negate());
    B.loft([aring(Lu + 0.04, 0.004, { ao: 0.6 }), aring(Lu + 0.07, 0.003, undefined, 0.05), aring(Lu + 0.075, -0.004, { ao: 0.5 })]);   // the sleeve bunched over the bracer
    B.c = jerkin; B.m = MAT.leather;
    const bu = thin([0.07, 0.1, 0.135, 0.17, 0.205, 0.232], det), bt = (u: number, off: number, o?: { c?: RGB; ao?: number }) => aring(Lu + u, off, o);
    if (garb === 'robe') { B.c = tunic; B.m = MAT.cloth; B.loft([bt(0.06, 0.002), bt(0.11, 0.007), bt(0.16, 0.014), bt(0.205, 0.022), bt(0.236, 0.029, { c: mul(tunic, 1.12) }), bt(0.243, 0.027, { c: mul(tunic, 1.12) }), bt(0.236, 0.02, { ao: 0.6, c: mul(tunic, 0.8) }), bt(0.2, 0.004, { ao: 0.5, c: mul(tunic, 0.7) })]); }
    else B.loft([bt(0.062, -0.002, { ao: 0.5 }), bt(0.064, 0.0045, { c: mul(jerkin, 1.25) }), ...bu.map((u) => bt(u, 0.0055)), bt(0.236, 0.0045, { c: mul(jerkin, 1.25) }), bt(0.238, -0.002, { ao: 0.5 })]);
    if (garb !== 'robe') for (const u of [0.09, 0.15, 0.21]) B.loft([bt(u - 0.008, 0.0055, { c: belt }), bt(u - 0.006, 0.0085, { c: belt }), bt(u + 0.006, 0.0085, { c: belt }), bt(u + 0.008, 0.0055, { c: belt })]);
    B.c = tunic; B.m = MAT.cloth;
    B.loft([bt(0.232, 0.001, { ao: 0.6 }), bt(0.246, 0.003), bt(0.2505, 0.002), bt(0.2515, -0.004, { ao: 0.4 })]);
    // the hand: palm, four fingers, thumb
    B.c = skin; B.m = MAT.skin;
    const PA = [[0, 0.0125, 0.0255, 0], [0.02, 0.0135, 0.031, 0.003], [0.05, 0.014, 0.039, 0.004], [0.078, 0.0122, 0.041, 0.002], [0.09, 0.0085, 0.038, 0.001]];
    const wH = w1(hand), np = sides(10, det);
    const palm = [B.ring(ell(v3(Wr.x, Wr.y + 0.014, Wr.z), AX, AZ, 0.012, 0.0235, np), wmix([hand, 0.5], [fore, 0.5])), ...PA.map(([d, hx, hz, zc]) => B.ring(ell(v3(Wr.x, Wr.y - d, Wr.z + zc), AX, AZ, hx, hz, np, 2.6), wH))];
    B.loft(palm); B.cap(palm[palm.length - 1], v3(Wr.x, Wr.y - 0.094, Wr.z), wH, v3(0, -1, 0));
    const ky = Wr.y - 0.088, nfg = sides(6, det);
    for (const [name,zo,len,r0,jo,tip] of fingers) {
      const i1=S.i(name+'1'+n), i2=S.i(name+'2'+n), i3=S.i(name+'3'+n);
      const ds=det>=1 ? [-.012,-.005,.003,jo-.007,jo,jo+.007,tip-.006,tip,tip+.006,len-.007,len-.003,len] : [-.01,0,jo,tip,len-.006,len];
      const path=ds.map(d=>v3(Wr.x,ky-d,Wr.z+zo*(1+.06*d/len)));
      const wf = (_:V3,i:number) => {
        const d=ds[i];
        if(d<.007) { const k=sm(-.009,.007,d); return wmix([hand,1-k],[i1,k]); }
        if(d<jo+.008) { const k=sm(jo-.008,jo+.008,d); return wmix([i1,1-k],[i2,k]); }
        const k=sm(tip-.006,tip+.006,d); return wmix([i2,1-k],[i3,k]);
      };
      B.tube(path, (_,i) => {
        const d=ds[i], r=r0*(1-.2*d/len+.09*G(d,jo,.005)+.05*G(d,tip,.004))*(1-.73*sm(len-.006,len,d));
        return [r,r*.97];
      }, nfg,wf,{up:AX,caps:true,of:(_,i)=>({c:mul(skin,.97-.18*G(ds[i],jo,.005)-.12*G(ds[i],tip,.004)),ao:.74+.26*sm(0,jo,ds[i])})});
    }
    { const t1 = S.i('thumb1' + n), t2 = S.i('thumb2' + n), a = S.at('thumb1' + n), dir = v3(-0.26 * s, -0.6, 0.76).normalize(), path: V3[] = [];
      for (let i = 0; i <= 6; i++) path.push(a.clone().addScaledVector(dir, -0.012 + 0.07 * (i / 6)));
      B.tube(path, (t) => { const r = 0.0112 * (1 - 0.28 * t) * (1 + 0.1 * G(t, 0.55, 0.08)); return [r * 0.9, r]; }, nfg, (p) => { const d = p.clone().sub(a).dot(dir); if (d < 0.006) { const k = sm(-0.012, 0.006, d); return wmix([hand, 1 - k], [t1, k]); } const k = sm(0.024, 0.04, d); return wmix([t1, 1 - k], [t2, k]); }, { up: AX, caps: true });
    }
  }

  // ---- neck, head
  B.c = skin; B.m = MAT.skin; B.ao = 0.6; B.hood = look.hood ? 0.6 : 0;
  B.loft([[1.45, 0.056, -0.012], [1.49, 0.051, -0.01], [1.53, 0.048, -0.006], [1.565, 0.05, -0.002]].map(([y, r, z]) => B.ring(ell(v3(0, y, z), AZ, AX, r * 1.02, r, sides(12, det)), wmix([chest, sm(1.5, 1.45, y)], [neck, 1], [head, sm(1.5, 1.565, y) * 1.4]))));
  B.ao = 1; B.hood = 0;
  const HO = v3(0, 1.555 + FACE.eyeLine, 0.004);
  buildHead(B, S, F, { skin, hair, iris: rgb(look.eyes), hood: look.hood, detail: det, style: look.hairStyle, beard: look.beard, beardOut: stout ? 0.085 : 0, pointed:look.ears }, HO);

  if (look.warden || look.mantle) {
    // A waxed wool mantle, pulled into a clasp at the throat. The outer folds
    // sit on the upper arms, the rim of the collar follows the base of the neck.
    const rows = [
      // height, half width, front, back, droop at clasp, value
      [1.30, .287, .18, .18, .047, .52], [1.312, .291, .181, .183, .048, .74],
      [1.32, .291, .181, .183, .048, 1], [1.35, .282, .172, .18, .042, .93],
      [1.435, .266, .151, .16, .045, 1], [1.465, .208, .133, .14, .038, .80],
      [1.48, .15, .114, .124, .041, .55], [1.495, .142, .125, .124, .043, .90],
      [1.518, .122, .116, .110, .045, 1.13], [1.52, .102, .096, .106, .044, .67],
      [1.537, .100, .092, .104, .036, .92], [1.53, .074, .077, .104, .036, .48],
      [1.47, .057, .058, .084, .02, .34],
    ];
    const bind = (p: V3): W => {
      const side = p.x > 0 ? 'L' : 'R', stretch = sm(.112,.216,Math.abs(p.x));
      // Raise the hem with the reach, keeping the collar anchored at the clavicle.
      const lift = (look.warden ? .61 : .49) * sm(1.483,1.33,p.y);
      return wmix([chest, 1 - stretch], [S.i('clav' + side), stretch * (1-lift)], [S.i('upper' + side), stretch * lift]);
    };
    const mantle = rows.map(([y, rw, rf, rb, sag, value], j) => {
      const pts = Array.from({length: det === 1 ? 44 : 24}, (_, i) => {
        const a = i * Math.PI * 2 / (det === 1 ? 44 : 24), side = Math.sin(a);
        const fold = Math.sin(9*a + .2*j) + Math.cos(5*a) * .47;
        return hpt(y - sag*Math.max(0,Math.cos(a))**4 + .006*fold + .008*side, a, 0,
          rw + .009*sm(1.505,1.445,y) + (look.warden ? .015 : 0)*G(y,1.447,.024), rf, rb, 2.5, 1 + .024*fold);
      });
      return B.ring(pts, bind, { c: j === 1 ? mul(metal,.76) : mul(cloak,value), m: MAT.cloth });
    });
    B.loft(mantle);
  }
  if (look.warden) {
    const center = v3(-.018, 1.353, .184), gold = { c: metal, m: MAT.metal };
    const gem = B.ring(ell(center, AX, AY, .027, .031, 12), w1(chest), { c: rgb(0x943404), m: MAT.metal });
    B.cap(gem, v3(center.x, center.y, center.z+.016), w1(chest), AZ, { c: rgb(0xffbf54), m: MAT.metal });
    B.tube(ell(center, AX, AY, .029, .033, 16), () => [.004,.005], 6, w1(chest), { closed:true, up:AZ, of:gold });
    wardenLocks(B,HO,w1(head),hair,det);
  }
  if (look.ears) for (const sg of [1, -1]) {
    // an ear that comes to a point, standing back and out through the hair
    const path = [[0.07, -0.03, -0.004], [0.079, -0.012, -0.012], [0.087, 0.012, -0.024], [0.094, 0.04, -0.04], [0.098, 0.066, -0.056]].map(([x, y, z]) => v3(sg * x, HO.y + y, HO.z + z));
    B.tube(path, (t) => [0.0036 * (1 - 0.4 * t), 0.018 * (0.55 + 0.7 * Math.sin(Math.min(1, t * 1.7) * Math.PI * 0.5)) * (1 - 0.86 * t * t)], 6, w1(head), { up: v3(sg, 0, 0.35).normalize(), caps: true, of: { c: mul(skin, 1.04), m: MAT.skin } });
  }
  if (garb === 'robe') {
    // a circlet: a thin band of metal round the brow that dips to a point between the eyes
    const path: V3[] = [], nc = 28;
    for (let i = 0; i < nc; i++) { const a = (i / nc) * Math.PI * 2, q = hpt(HO.y + 0.05 - 0.014 * Math.exp(-((a > Math.PI ? a - Math.PI * 2 : a) ** 2) / 0.05), a, HO.z, 0.079, 0.097, 0.108, 2.2); path.push(q); }
    B.tube(path, () => [0.003, 0.0045], 5, w1(head), { closed: true, up: AY, of: { c: metal, m: MAT.metal } });
  }
  if (look.hat !== undefined && !look.hood) {
    // A felt hat: a crown pinched along its top, a wide brim that dips fore and aft and curls at the sides, a hide
    // band, two feathers in it. It is what says "the chief" from across a clearing, where a bare head said "a man".
    const felt: VOpt = { c: rgb(look.hat), m: MAT.cloth }, under: VOpt = { c: rgb(look.hat, 0.55), m: MAT.cloth, ao: 0.5 }, nh = sides(22, det), hw = w1(head), yb = HO.y + 0.064, cz = HO.z - 0.006;
    const round = (y: number, kk: number, f?: (a: number) => number): V3[] => { const pts: V3[] = []; for (let i = 0; i < nh; i++) { const a = (i / nh) * Math.PI * 2, q = hpt(y, a, cz, 0.088, 0.106, 0.117, 2.2, kk); if (f) q.y += f(a); pts.push(q); } return pts; };
    const sag = (amt: number) => (a: number) => amt * (-0.042 * Math.cos(a) ** 2 + 0.03 * Math.sin(a) ** 2);
    // the crown, creased fore and aft
    const crease = (a: number) => -0.02 * Math.exp(-(Math.sin(a) ** 2) / 0.1);
    B.loft([round(yb, 1.0), round(yb + 0.035, 0.99), round(yb + 0.08, 0.94), round(yb + 0.115, 0.86, (a) => crease(a) * 0.3), round(yb + 0.13, 0.68, (a) => crease(a) * 0.7)].map((r) => B.ring(r, hw, felt)));
    { const top = B.ring(round(yb + 0.13, 0.68, (a) => crease(a) * 0.7), hw, felt); B.cap(top, v3(0, yb + 0.108, cz), hw, AY, felt); }
    // the brim: above, then below
    B.loft([round(yb - 0.002, 2.55, sag(1.3)), round(yb + 0.002, 1.8, sag(0.6)), round(yb + 0.004, 1.0)].map((r) => B.ring(r, hw, felt)));
    B.loft([round(yb - 0.002, 0.98), round(yb - 0.008, 1.8, sag(0.6)), round(yb - 0.012, 2.5, sag(1.3))].map((r) => B.ring(r, hw, under)), { flip: true });
    // the band, its buckle, the feathers
    B.tube(round(yb + 0.016, 1.008), () => [0.003, 0.012], 5, hw, { closed: true, up: AY, of: { c: mul(rgb(look.belt), 1.3), m: MAT.leather } });
    B.tube([v3(0.085, yb + 0.004, 0.03), v3(0.092, yb + 0.03, 0.03)], () => [0.004, 0.011], 4, hw, { caps: true, up: AZ, of: { c: metal, m: MAT.metal } });
    for (const [dz, len, c] of [[0, 1, 0.5], [-0.02, 0.78, 0.36]] as const)
      B.tube([v3(-0.09, yb + 0.012, -0.01 + dz), v3(-0.105, yb + 0.05 * len, -0.06 + dz), v3(-0.1, yb + 0.1 * len, -0.13 + dz), v3(-0.085, yb + 0.13 * len, -0.2 * len + dz)], (t) => [0.0016, 0.004 + 0.017 * Math.sin(Math.min(1, t * 1.3) * Math.PI) * (1 - 0.3 * t)], 5, hw, { up: v3(-1, 0.2, 0).normalize(), caps: true, of: { c: [c, c * 0.92, c * 0.8], m: MAT.hair } });
  }
  // ---- the hood, its cowl and the mantle over the shoulders: one cloth shell with an opening for the face
  if (look.hood) {
    // y, half width, front depth, back depth, centre z
    const HR = [[1.2, 0.27, 0.163, 0.18, -0.004], [1.275, 0.262, 0.158, 0.172, -0.004],   // (the first row is the mantle's ragged edge, hanging over the upper arms)
      [1.325, 0.262, 0.154, 0.167, -0.004], [1.385, 0.258, 0.145, 0.156, -0.004], [1.43, 0.25, 0.132, 0.144, -0.004], [1.467, 0.215, 0.114, 0.126, -0.003], [1.492, 0.14, 0.101, 0.109, -0.002], [1.512, 0.098, 0.101, 0.104, 0],
      [1.528, 0.092, 0.1, 0.11, 0.002], [1.55, 0.094, 0.103, 0.118, 0.002], [1.575, 0.098, 0.107, 0.125, 0.002], [1.605, 0.103, 0.112, 0.131, 0.002], [1.635, 0.106, 0.117, 0.134, 0.002], [1.665, 0.107, 0.122, 0.134, 0.002], [1.695, 0.106, 0.127, 0.13, 0.002], [1.72, 0.102, 0.131, 0.124, 0.002], [1.742, 0.096, 0.133, 0.116, 0.002],
      [1.762, 0.085, 0.118, 0.104, 0], [1.778, 0.066, 0.092, 0.085, -0.004], [1.789, 0.04, 0.058, 0.055, -0.008]];
    const jb = 8, jt = 16, nh = det >= 1 ? 28 : 18, half = nh / 2, m = det >= 1 ? 3 : 2, uni = (m / half) * Math.PI;
    const psi = (y: number) => 0.733 * Math.sqrt(Math.max(0.01, 1 - ((y - 1.632) / 0.118) ** 2));
    const rowPsi = (j: number) => j < jb ? lerp(uni, psi(HR[jb][0]), sm(jb - 4, jb, j)) : j > jt ? lerp(psi(HR[jt][0]), uni * 0.7, sm(jt, jt + 3, j)) : psi(HR[j][0]);
    const hoodTip = S.i('hoodTip');
    const ranger = look === HUNTER;
    const wHood = (p: V3): W => {
      const y = p.y;
      if (y >= 1.56) { const t = sm(-0.05, -0.125, p.z) * sm(1.56, 1.62, y) * (1 - sm(1.73, 1.79, y)) * 0.75; return wmix([head, 1 - t], [hoodTip, t]); }
      if (y >= 1.5) { const k = sm(1.5, 1.56, y); return wmix([neck, 1 - k], [head, k]); }
      if (y >= 1.45) { const k = sm(1.45, 1.5, y); return wmix([chest, 1 - k], [neck, k]); }
      const sd = p.x > 0 ? 'L' : 'R', ax = Math.abs(p.x), cl = sm(0.13, 0.21, ax) * 0.55, up = sm(0.13, 0.23, ax) * sm(1.47, 1.33, y) * (ranger ? 1.04 : .62);
      return wmix([chest, 1 - cl - up], [S.i('clav' + sd), cl], [S.i('upper' + sd), up]);
    };
    const shell = (inner: boolean): number[][] => {
      const rows: number[][] = [];
      for (let j = inner ? jb - 1 : 0; j < HR.length; j++) {
        const [y0, rx, rzF, rzB, cz] = HR[j], ps = rowPsi(j), row: number[] = [], off = inner ? -0.009 : 0;
        for (let i = 0; i < nh; i++) {
          const k = i <= half ? i : i - nh, ak = Math.abs(k);
          if (j > jb && j < jt && ak < m) { row.push(-1); continue; }
          const a = Math.sign(k) * (ak <= m ? ps * ak / m : ps + ((ak - m) / (half - m)) * (Math.PI - ps));
          const mant = j < 6, back = sm(1.9, 2.7, Math.abs(a));
          const kf = mant ? 1 + (0.05 * Math.sin(a * 9 + j * 1.7) + 0.035 * Math.sin(a * 5 + 1.3 + j * 0.6)) * sm(1.46, 1.25, y0) : j < jb ? fold(a, y0, 5, 0.07) : fold(a, y0, 8, 0.012) * (1 + 0.028 * Math.sin(a * 7 + y0 * 9) * back * sm(1.78, 1.7, y0));
          const y = y0 - (j === 0 ? 0.022 * Math.sin(a) ** 2 + 0.008 * Math.sin(a * 9) : 0) - (j >= jt - 1 && j <= jt ? 0.012 * sm(0.5, 0, Math.abs(a)) : 0);
          const p = hpt(y, a, cz, rx + off, rzF + off, rzB + off + (inner ? 0 : 0.02 * G(y0, 1.63, 0.05) * sm(2.2, 3.1, Math.abs(a)) + 0.028 * G(y0, 1.735, 0.03) * sm(2.5, 3.14, Math.abs(a))), lerp(3.1, 2.2, sm(1.43, 1.5, y0)), kf);
          if (ranger && !inner) {
            // Bias-cut yoke and a gathered peak hanging low at the nape.
            const tip = back * G(y0,1.645,.065);
            p.z -= .058*tip + .009*back*Math.sin(5*a + j*.57);
            p.x += .032*tip + .021*Math.sin(a)*sm(1.49,1.4,y0);
            p.y -= .046*tip + .055*(1-sm(0,5,j))*(back-.75*Math.sin(a));
          }
          row.push(B.v(p, wHood(p), inner ? { c: mul(cloak, 0.5), ao: 0.4, hood: 0.75 } : { c: mul(cloak, j === 0 ? 0.62 : j === 1 ? 0.88 : 1), ao: j < 2 ? 0.9 : 1, ...(j < 2 ? { fx: j === 0 ? 1 : 0.55, fy: -2 } : {}) }));   // fx, fy: the hem tears in the material, as the cloak's does
        }
        rows.push(row);
      }
      for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < nh; i++) {
        const i2 = (i + 1) % nh, a = rows[j][i], b = rows[j][i2], c = rows[j + 1][i], d = rows[j + 1][i2];
        if (a < 0 || b < 0 || c < 0 || d < 0) continue;
        if (inner) B.quad(a, c, b, d); else B.quad(b, d, a, c);
      }
      return rows;
    };
    B.c = cloak; B.m = MAT.cloth;
    const out = shell(false), inn = shell(true), top = HR.length - 1;
    B.cap(out[top], v3(0, 1.796, -0.012), w1(head), AY); B.cap(inn[inn.length - 1], v3(0, 1.787, -0.012), w1(head), v3(0, -1, 0), { c: mul(cloak, 0.5), ao: 0.4 });
    // the rim: outer to inner shell round the opening, a rolled edge
    const loopOf = (rows: number[][], j0: number): number[] => {
      const l: number[] = [], at = (j: number, k: number) => rows[j - j0][(k + nh) % nh];
      for (let k = -m; k <= m; k++) l.push(at(jb, k));
      for (let j = jb + 1; j < jt; j++) l.push(at(j, m));
      for (let k = m; k >= -m; k--) l.push(at(jt, k));
      for (let j = jt - 1; j > jb; j--) l.push(at(j, -m));
      return l;
    };
    const lo = loopOf(out, 0), li = loopOf(inn, jb - 1), tmp = v3(), tmp2 = v3();
    const mid = lo.map((a, i) => { B.p(a, tmp); B.p(li[i], tmp2); const c = tmp.clone().add(tmp2).multiplyScalar(0.5); c.z += 0.008; return B.v(c, wHood(c), { c: mul(cloak, 0.9), ao: 0.8 }); });
    for (let i = 0; i < lo.length; i++) { const i2 = (i + 1) % lo.length; B.quad(lo[i], lo[i2], mid[i], mid[i2]); B.quad(mid[i], mid[i2], li[i], li[i2]); }
    // What makes it a made thing, from behind: a seam sewn down the middle of the hood and the mantle, a hide
    // binding sewn round the mantle above its ragged hem, and a hide binding round the opening for the face.
    // (From behind she was one smooth green dome: "at level 1 the hood is a green blob".)
    {
      const at = (j: number, a: number, lift: number): V3 => { const [y0, rx, rzF, rzB, cz] = HR[j]; return hpt(y0, a, cz, rx + lift, rzF + lift, rzB + lift + 0.02 * G(y0, 1.63, 0.05) * sm(2.2, 3.1, Math.abs(a)) + 0.028 * G(y0, 1.735, 0.03) * sm(2.5, 3.14, Math.abs(a)), lerp(3.1, 2.2, sm(1.43, 1.5, y0))); };
      const thread: VOpt = { c: mul(cloak, ranger ? 1.42 : 0.5), m: MAT.cloth, ao: 0.7 }, bind: VOpt = { c: mul(rgb(look.jerkin), 0.9), m: MAT.leather };
      const seam: V3[] = []; for (let j = 1; j < HR.length; j++) seam.push(ranger ? B.p(out[j][half]).add(v3(0,0,-.002)) : at(j, Math.PI, 0.002));
      seam.push(v3(0, 1.797, -0.012)); for (let j = HR.length - 1; j >= jt; j--) seam.push(at(j, 0, 0.002));
      B.tube(seam, () => [0.0042, 0.0085], 5, wHood, { up: AX, of: thread });
      if (det >= 1 || ranger) {
        const hem: V3[] = [];
        if (ranger) {
          // Rolled storm collar and saddle stitching follow the actual shell.
          for (let i = 0; i < nh; i++) hem.push(B.p(out[0][i]).lerp(B.p(out[1][i]),.33));
          for (const j of [4,5,6]) {
            const band = out[j].map((v,i) => {
              const p = B.p(v), a = i / nh * Math.PI * 2;
              p.x *= j===4 ? .91 : 1.045;
              p.y += .013 * Math.sin(3*a + j*.55) - .018 * Math.cos(a-.7);
              p.z *= j===4 ? 1.14 : 1.22;
              return p;
            });
            B.tube(band, () => [j===4 ? .012 : .022, .019], 7, wHood, {closed:true,up:AY,of:{c:rgb(j===6 ? 0xa14e24 : j===5 ? 0x73311f : 0x49261c),m:MAT.cloth}});
          }
          B.tube(hem, () => [.011,.005], 5, wHood, {closed:true,up:AY,of:{c:rgb(0xcf9454),m:MAT.cloth}});
        } else for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 - Math.PI, q = at(1, a, 0.003); q.y -= 0.03; hem.push(q); }
        B.tube(hem, () => [0.003, 0.011], 5, wHood, { closed: true, up: AY, of: bind });
        const face: V3[] = lo.map((i) => { const q = B.p(i, v3()); q.z += 0.004; return q; });
        B.tube(face, () => [0.0035, 0.0075], 5, wHood, { closed: true, up: AZ, of: bind });
      }
    }
    // the clasp at the throat
    { const c = hpt(1.452, 0, -0.003, 0.16, 0.112, 0.118), rr = [[0.02, 0], [0.0185, 0.004], [0.012, 0.0075]].map(([r, z]) => B.ring(ell(v3(c.x, c.y, c.z + z), AX, AY, r, r, 10), w1(chest), { c: metal, m: MAT.metal }));
      B.loft(rr); B.cap(rr[2], v3(c.x, c.y, c.z + 0.0095), w1(chest), AZ, { c: metal, m: MAT.metal }); }
  } else {
    // bare-headed: the tunic's collar stands round the neck and a kerchief lies on the shoulders under it
    const cw = (y: number): W => wmix([chest, sm(1.5, 1.45, y)], [neck, 1]);
    const cr = (y: number, r: number, z: number, o: VOpt) => B.ring(ell(v3(0, y, z), AZ, AX, r * 1.06, r, sides(14, det), 2, (a) => fold(a, y, 6, 0.02)), cw(y), o);
    B.loft([cr(1.405, 0.118, -0.016, { c: mul(tunic, 0.72), m: MAT.cloth, ao: 0.8 }), cr(1.44, 0.094, -0.014, { c: mul(tunic, 0.8), m: MAT.cloth }), cr(1.468, 0.074, -0.012, { c: mul(tunic, 0.86), m: MAT.cloth }), cr(1.502, 0.064, -0.01, { c: mul(tunic, 0.92), m: MAT.cloth }), cr(1.508, 0.059, -0.01, { c: mul(tunic, 0.8), m: MAT.cloth }), cr(1.49, 0.053, -0.01, { c: mul(tunic, 0.45), m: MAT.cloth, ao: 0.5 })]);
  }

  { // the canoe paddle rides a prop bone and is folded away to a point until the river
    const pb = S.i('prop'), o = S.at('prop'), wood: RGB = [0.1, 0.065, 0.04], of = { c: wood, m: MAT.wood };
    B.tube([0.3, 0.1, -0.3, -0.7, -0.97].map((y) => v3(o.x, o.y + y, o.z)), () => [0.015, 0.015], 6, w1(pb), { caps: true, of });
    B.tube([0.285, 0.3, 0.315].map((y) => v3(o.x, o.y + y, o.z)), (t) => [0.016 + 0.014 * Math.sin(t * Math.PI), 0.02 + 0.03 * Math.sin(t * Math.PI)], 6, w1(pb), { caps: true, of });
    B.tube([-0.93, -1.0, -1.12, -1.3, -1.4, -1.43].map((y) => v3(o.x, o.y + y, o.z)), (t) => [0.02 + 0.058 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5) * (t > 0.92 ? 0.8 : 1), 0.012 - 0.006 * t], 8, w1(pb), { caps: true, of });
  }
  // ---- the frame: a dwarf or an elf is this body re-proportioned. Each bone's part moves as one piece (the trunk
  // and legs by height, an arm about its shoulder, a hand about its wrist, the head about the neck), and a vertex
  // goes where its bones' parts take it, blended by its skin weights, so the seams stay closed.
  if (look.frame) {
    const f = look.frame, yHip = 0.93, yFoot = 0.14, hipY = yFoot * f.foot + (yHip - yFoot) * (yHip * f.leg - yFoot * f.foot) / (yHip - yFoot);
    const T = (p: V3, o: V3): V3 => { const g = lerp(f.legGirth, f.girth, sm(0.82, 1.0, p.y)); return o.set(p.x * g, p.y <= yFoot ? p.y * f.foot : p.y <= yHip ? yFoot * f.foot + (p.y - yFoot) * (hipY - yFoot * f.foot) / (yHip - yFoot) : hipY + (p.y - yHip) * f.torso, p.z * g); };
    const N = S.at('neck').clone(), N1 = T(N, v3());
    const arms = ['L', 'R'].map((n) => { const Sh = S.at('upper' + n).clone(), Wr = S.at('hand' + n).clone(), Sh1 = T(Sh, v3()), Wr1 = Sh1.clone().addScaledVector(Wr.clone().sub(Sh), f.arm); return { Sh, Wr, Sh1, Wr1 }; });
    const A = (k: number, p: V3, o: V3): V3 => { const a = arms[k], t = (a.Sh.y - p.y) / (a.Sh.y - a.Wr.y), ax = a.Sh.x + (a.Wr.x - a.Sh.x) * t, az = a.Sh.z + (a.Wr.z - a.Sh.z) * t; return o.set(ax + (p.x - ax) * f.armGirth - a.Sh.x, p.y - a.Sh.y, az + (p.z - az) * f.armGirth - a.Sh.z).multiplyScalar(f.arm).add(a.Sh1); };
    const Hn = (k: number, p: V3, o: V3): V3 => o.copy(p).sub(arms[k].Wr).multiplyScalar(f.arm * f.hand).add(arms[k].Wr1);
    const Hd = (p: V3, o: V3): V3 => o.copy(p).sub(N).multiplyScalar(f.head).add(N1);
    // which part each bone belongs to: 0 trunk and legs, 1 2 arms, 3 4 hands, 5 head
    const part = S.bones.map((b) => { const n = b.name, k = n.endsWith('L') ? 0 : 1; return /^(upper|elbow|fore)[LR]$/.test(n) ? 1 + k : /^(hand|thumb\d|index\d|grip\d|ring\d|little\d)[LR]$/.test(n) ? 3 + k : /^(head|eye[LR]|lid[LR]|hoodTip)$/.test(n) ? 5 : 0; });
    const by = (g: number, p: V3, o: V3): V3 => g === 0 ? T(p, o) : g < 3 ? A(g - 1, p, o) : g < 5 ? Hn(g - 3, p, o) : Hd(p, o);
    const p0 = v3(), q = v3(), acc = v3();
    for (let i = 0; i < B.count; i++) {
      B.p(i, p0); acc.set(0, 0, 0); let ws = 0;
      for (let k = 0; k < 4; k++) { const w = B.sw[i * 4 + k]; if (w > 0) { acc.addScaledVector(by(part[B.si[i * 4 + k]], p0, q), w); ws += w; } }
      if (ws > 0) { acc.multiplyScalar(1 / ws); B.pos[i * 3] = acc.x; B.pos[i * 3 + 1] = acc.y; B.pos[i * 3 + 2] = acc.z; }
    }
    const rest1 = S.rest.map((r, i) => by(part[i], r, v3()));
    S.rest.forEach((r, i) => r.copy(rest1[i]));
    S.bones.forEach((b, i) => { const pa = b.parent as THREE.Bone | null; if (pa && S.idx[pa.name] !== undefined) b.position.copy(S.rest[i]).sub(S.rest[S.idx[pa.name]]); else b.position.copy(S.rest[i]); });
  }
  const { mat, u } = charMaterial({ fx });
  u.uWeathered.value = look.warden ? 1 : look.beard ? .54 : .16;
  u.uHair.value.setRGB(hair[0], hair[1], hair[2]);
  u.uEyeA.value.set(FACE.eyeX, FACE.eyeW * look.face.eye, FACE.hu * look.face.eye, FACE.hl * look.face.eye);
  u.uEyeB.value.set(FACE.tilt, FACE.mouthY, FACE.lipHalf, FACE.browY);
  const mesh = new THREE.SkinnedMesh(B.geometry(), mat);
  mesh.add(S.bones[0]); mesh.bind(new THREE.Skeleton(S.bones));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const root = new THREE.Group(); root.add(mesh);
  return {
    root, mesh, skel: S, bone: S.by, look, face: F, mat, u, tris: B.tris, detail: det, torso: torsoPt, torsoW: wTorso,
    dim: { thigh: S.at('thighL').distanceTo(S.at('shinL')), shin: S.at('shinL').distanceTo(S.at('footL')), upper: S.at('upperL').distanceTo(S.at('foreL')), fore: S.at('foreL').distanceTo(S.at('handL')), hipY: S.at('thighL').y, ankle: S.at('footL').y },
  };
}

/** Maren pulls her hair from a low left part into a knot. Lay overlapping
 * sweeps over the opaque scalp. Each sweep contains narrower silver strands. */
function wardenLocks(B: MeshB, origin: V3, w: W, hair: RGB, detail: number): void {
  const near = detail>=1;
  const pt=(x:number,y:number,z:number)=>v3(x,y,z).add(origin);
  const strand = (path:V3[],r:number,tint:RGB,normal:V3) =>
    B.tube(path,t=>[r*.52*(1-.92*t*t),r*(1-.91*t*t)],r>.003?6:4,w,{up:normal,caps:true,
      of:(_,i)=>({m:MAT.hair,c:mul(tint,.57+.48*Math.sin(Math.PI*i/(path.length-1))),ao:.86})});
  for(const side of [-1,1]){
    const n = near ? 16 : 7;
    for(let j=0;j<n;j++){
      const u=j/n, seed= Math.sin(j*7.29+side*6);
      const wave=.003*seed;
      const path=[
        pt(.017+wave, .057+.042*u,.073-.046*u),
        pt(.017+.028*side, .071+.037*u+wave,.08-.04*u+wave),
        pt(.009+.051*side, .072+.029*u,.076-.047*u),
        pt(.068*side, .048+.042*u+wave,.063-.039*u),
        pt(.079*side, .027+.043*u+wave,.032-.029*u),
        pt(.084*side, .012+.046*u+wave,-.014-.019*u),
        pt(.073*side,.013+.031*u,-.064),
        pt(.046*side,.022*u,-.101),
        pt(0,.004,-.115)
      ];
      // Smooth the individual sweeps into the crown.
      const comb=path.flatMap((p,i)=> i===path.length-1 ? [] : [p.clone().lerp(path[i+1],.22),p.clone().lerp(path[i+1],.78)]);
      strand(comb, j%3===1 ? .008 : .004, mul(hair,.93+.25*seed),v3(side,.15,1));
      if(near && j%2) strand(comb.map((p,i)=>p.clone().add(v3(.0028*side,.0025,.004*(1-i/10)))),.0009, rgb(j%3===1 ? 0x9b8b77:0x70625a),AY);
    }
    // A curled temple lock and the finer hairs that come free of it.
    for(let j=0;j<(near?5:2);j++){
      const k=j*.0018;
      strand([pt(side*.056,.065,.067),pt(side*(.07+k),.034,.061-k),
        pt(side*(.077+k),-.002,.045-k),pt(side*(.071+k),-.028,.046-k),
        pt(side*(.070+k),-.047-.003*j,.055),pt(side*(.077+k),-.062-.005*j,.049+k)],
        j===0?.005:.0012,mul(hair,j===3?2.1:.65+.21*j),AZ);
    }
    B.tube(ell(pt(.082*side,-.042,.007),AY,AZ,.009,.007,10),()=>[.0016,.0016],4,w,{closed:true,up:AX,of:{c:rgb(0xd39c50),m:MAT.metal}});
  }
  // Short brass pin through the bound knot.
  const knot=pt(.009,.008,-.119);
  B.tube(ell(knot,AX,AY,.026,.025,16),()=>[.024,.021],8,w,{closed:true,up:AZ,of:{c:hair,m:MAT.hair}});
  B.tube([pt(-.058,.022,-.122),pt(.067,-.006,-.121)],()=>[.003,.003],6,w,{up:AZ,caps:true,of:{c:rgb(0xb68852),m:MAT.metal}});
}
