// The trophy wall's pieces: a plaque board and, once the beast is taken, what a hunter would hang
// from it. One mount per kind of creature (a wolf's head, a rack of antlers, an owl's mask, a brass
// faceplate, a wisp in a cage...), drawn from kit pieces. A cell on the wall is 0.55 m wide and
// 0.45 m high, so every mount stays inside 0.5 by 0.42 and stands at most 0.36 off the wall.
// Local frame: x right, y up, z out of the wall into the hall.
import type * as THREE from 'three';
import { Kit, type MatId } from '../../world/kit';
import { BOSSES, ELITES, ENEMIES } from '../data';
import type { TrophyDef } from './data';

type V = [number, number, number];
const N = { solid: false } as const;

/** The kind of creature a trophy is of. */
export function trophyKind(t: TrophyDef): string {
  const id = t.id.startsWith('rare:') ? t.id.slice(5) : ELITES[t.id]?.base ?? BOSSES[t.id]?.base ?? t.id;
  return ENEMIES[id]?.archetype ?? 'wolf';
}

/** A small dice of the trophy's own, so two wolves on the wall are not one wolf twice. */
function dice(id: string): () => number {
  let h = 2166136261; for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

const cone = (k: Kit, mat: MatId, a: V, b: V, r: number, r2 = 0.003, seg = 6): void => { k.log(mat, a[0], a[1], a[2], b[0], b[1], b[2], r, { r2, seg, solid: false }); };
const ear = (k: Kit, mat: MatId, x: number, y: number, z: number, w: number, h: number, lean: number): void => {
  k.tri(mat, [[x - w, y, z], [x + w, y, z - 0.01], [x + lean, y + h, z - 0.015]], true);
  k.tri(mat, [[x - w, y, z], [x + lean, y + h, z - 0.015], [x + w * 0.2, y, z - 0.05]], true);
};

function board(k: Kit, big: number, tier: TrophyDef['kind'], won: boolean): void {
  const w = 0.36 * big, h = 0.38 * big;
  k.box('dark', 0, 0, 0.012, w + 0.04, h + 0.04, 0.024, N);                 // the backing board
  k.box('planks', 0, 0.01, 0.036, w, h - 0.03, 0.026, N);                   // the face
  k.tri('dark', [[-w / 2 - 0.02, -h / 2 - 0.02, 0.024], [w / 2 + 0.02, -h / 2 - 0.02, 0.024], [0, -h / 2 - 0.075, 0.024]], true);   // a shield's point
  k.box(won ? 'bronze' : 'rust', 0, -h / 2 + 0.035, 0.054, 0.2 * big, 0.034, 0.012, N);   // the name strip
  if (tier !== 'rare') for (const sx of [-1, 1]) for (const sy of [-1, 1]) cone(k, 'bronze', [sx * (w / 2 - 0.02), sy * (h / 2 - 0.035) + 0.01, 0.045], [sx * (w / 2 - 0.02), sy * (h / 2 - 0.035) + 0.01, 0.062], 0.012, 0.007);
  if (tier === 'boss') {                                                    // a boss's board is bound in bronze
    k.box('bronze', 0, h / 2 + 0.012, 0.03, w + 0.05, 0.016, 0.034, N);
    for (const sx of [-1, 1]) k.box('bronze', sx * (w / 2 + 0.016), 0.01, 0.03, 0.016, h - 0.02, 0.034, N);
  }
  if (!won) { cone(k, 'steel', [0, 0.05, 0.045], [0, 0.065, 0.1], 0.011, 0.009); cone(k, 'steel', [0, 0.065, 0.1], [0, 0.085, 0.104], 0.014, 0.012); }   // the peg that waits
}

/** A furred head on a neck: wolf, boar and bear share the build. */
function head(k: Kit, fur: MatId, s: number, o: { r: number; len: number; snoutR: number; snout: number; drop: number }): V {
  const z0 = 0.05, zn = z0 + 0.09 * s, zh = zn + o.len * s, zs = zh + o.snout * s;
  cone(k, fur, [0, 0.0, z0], [0, 0.02 * s, zn], o.r * 1.12 * s, o.r * s, 8);                 // the neck out of the board
  cone(k, fur, [0, 0.02 * s, zn - 0.01], [0, 0.015 * s, zh], o.r * s, o.snoutR * 1.25 * s, 8);   // the skull
  cone(k, fur, [0, 0.015 * s, zh - 0.01], [0, (0.015 - o.drop) * s, zs], o.snoutR * 1.2 * s, o.snoutR * 0.8 * s, 7);   // the muzzle
  k.box('black', 0, (0.03 - o.drop) * s, zs, o.snoutR * 0.9 * s, o.snoutR * 0.6 * s, 0.014, N);   // the nose
  for (const sx of [-1, 1]) k.box('black', sx * o.r * 0.62 * s, 0.062 * s, zn + o.len * 0.55 * s, 0.014, 0.012, 0.014, N);   // eyes
  return [0, (0.015 - o.drop) * s, zs];
}

function mount(k: Kit, kind: string, t: TrophyDef, s: number, D: () => number): void {
  const elite = t.kind !== 'rare';
  switch (kind) {
    case 'wolf': {
      const fur: MatId = D() < 0.5 ? 'hide' : 'old';
      head(k, fur, s, { r: 0.075, len: 0.09, snoutR: 0.036, snout: 0.085, drop: 0.03 });
      for (const sx of [-1, 1]) ear(k, fur, sx * 0.052 * s, 0.085 * s, 0.15 * s, 0.026 * s, 0.075 * s, sx * 0.012);
      for (const sx of [-1, 1]) cone(k, 'canvas', [sx * 0.02 * s, -0.035 * s, 0.3 * s], [sx * 0.02 * s, -0.062 * s, 0.305 * s], 0.006, 0.001, 4);   // the fangs
      break;
    }
    case 'boar': {
      const tip = head(k, D() < 0.5 ? 'old' : 'hide', s, { r: 0.092, len: 0.08, snoutR: 0.046, snout: 0.07, drop: 0.035 });
      for (const sx of [-1, 1]) {
        ear(k, 'hide', sx * 0.075 * s, 0.08 * s, 0.15 * s, 0.024 * s, 0.045 * s, sx * 0.03);
        cone(k, 'canvas', [sx * 0.04 * s, tip[1] - 0.03 * s, tip[2] - 0.035 * s], [sx * 0.075 * s, tip[1] + 0.02 * s, tip[2] - 0.01 * s], 0.013 * s, 0.009 * s, 5);   // the tusks curl up and out
        cone(k, 'canvas', [sx * 0.075 * s, tip[1] + 0.02 * s, tip[2] - 0.01 * s], [sx * 0.082 * s, tip[1] + 0.07 * s, tip[2] - 0.03 * s], 0.009 * s, 0.002, 5);
      }
      k.box('black', 0, 0.105 * s, 0.13 * s, 0.03 * s, 0.03 * s, 0.11 * s, { ...N, pitch: -0.25 });   // the bristle ridge
      break;
    }
    case 'bear': {
      const fur: MatId = D() < 0.5 ? 'logs' : 'hide';
      head(k, fur, s * 1.08, { r: 0.1, len: 0.085, snoutR: 0.048, snout: 0.06, drop: 0.03 });
      for (const sx of [-1, 1]) cone(k, fur, [sx * 0.085 * s, 0.1 * s, 0.14 * s], [sx * 0.085 * s, 0.1 * s, 0.165 * s], 0.03 * s, 0.026 * s, 7);   // round ears
      for (const sx of [-1, 1]) cone(k, 'canvas', [sx * 0.022 * s, -0.045 * s, 0.26 * s], [sx * 0.022 * s, -0.07 * s, 0.263 * s], 0.007, 0.001, 4);
      break;
    }
    case 'stag': {
      const tips: MatId = t.id.includes('amber') ? 'glow' : 'canvas';
      k.box('canvas', 0, -0.02 * s, 0.075, 0.07 * s, 0.1 * s, 0.05, N);                         // the skull plate
      cone(k, 'canvas', [0, -0.05 * s, 0.07], [0, -0.13 * s, 0.085], 0.028 * s, 0.014 * s, 6);
      for (const sx of [-1, 1]) {
        const a: V = [sx * 0.028 * s, 0.03 * s, 0.085], b: V = [sx * 0.12 * s, 0.1 * s, 0.13], c: V = [sx * 0.19 * s, 0.17 * s, 0.11];
        cone(k, 'pale', a, b, 0.016 * s, 0.012 * s); cone(k, 'pale', b, c, 0.012 * s, 0.006 * s);
        cone(k, tips, [sx * 0.06 * s, 0.055 * s, 0.105], [sx * 0.045 * s, 0.15 * s, 0.15], 0.009 * s);        // the brow tine
        cone(k, tips, b, [sx * 0.11 * s, 0.2 * s, 0.15], 0.009 * s);
        cone(k, tips, [sx * 0.155 * s, 0.135 * s, 0.12], [sx * 0.165 * s, 0.215 * s, 0.14], 0.008 * s);
        cone(k, tips, c, [sx * 0.225 * s, 0.2 * s, 0.09], 0.006 * s);
      }
      break;
    }
    case 'bat': {
      cone(k, 'dark', [0, -0.07 * s, 0.07], [0, 0.03 * s, 0.085], 0.03 * s, 0.038 * s, 6);       // hung by its feet, wings spread
      cone(k, 'dark', [0, 0.03 * s, 0.085], [0, 0.075 * s, 0.1], 0.036 * s, 0.022 * s, 6);
      for (const sx of [-1, 1]) {
        ear(k, 'dark', sx * 0.022 * s, 0.085 * s, 0.1, 0.014 * s, 0.05 * s, sx * 0.012);
        const sh: V = [sx * 0.03 * s, 0.03 * s, 0.075], el: V = [sx * 0.13 * s, 0.1 * s, 0.07], wr: V = [sx * 0.23 * s, 0.06 * s, 0.062];
        cone(k, 'old', sh, el, 0.008, 0.006, 4); cone(k, 'old', el, wr, 0.006, 0.004, 4);
        const f: V[] = [[sx * 0.24 * s, -0.08 * s, 0.058], [sx * 0.16 * s, -0.13 * s, 0.058], [sx * 0.08 * s, -0.11 * s, 0.06]];
        for (const p of f) cone(k, 'old', el, p, 0.004, 0.002, 4);
        k.tri('black', [el, wr, f[0]], true); k.tri('black', [el, f[0], f[1]], true); k.tri('black', [el, f[1], f[2]], true); k.tri('black', [sh, el, f[2]], true);
        k.tri('black', [sh, f[2], [0, -0.07 * s, 0.065]], true);
      }
      break;
    }
    case 'owl': {
      for (const sx of [-1, 1]) {
        cone(k, 'canvas', [sx * 0.05 * s, 0.03 * s, 0.07], [sx * 0.05 * s, 0.03 * s, 0.1], 0.062 * s, 0.052 * s, 9);      // the face's two discs
        cone(k, 'bronze', [sx * 0.05 * s, 0.035 * s, 0.1], [sx * 0.05 * s, 0.035 * s, 0.112], 0.024 * s, 0.02 * s, 8);
        cone(k, 'black', [sx * 0.05 * s, 0.035 * s, 0.112], [sx * 0.05 * s, 0.035 * s, 0.118], 0.011 * s, 0.009 * s, 6);
        k.tri('old', [[sx * 0.02 * s, 0.085 * s, 0.1], [sx * 0.1 * s, 0.075 * s, 0.09], [sx * 0.14 * s, 0.185 * s, 0.07]], true);   // the horned brow
        for (let i = 0; i < 4; i++) {                                                                                            // a fan of wing feathers
          const a = 0.5 + i * 0.3, r = (0.21 - i * 0.012) * s;
          k.tri(i % 2 ? 'old' : 'hide', [[sx * 0.05 * s, -0.04 * s, 0.062 + i * 0.003], [sx * (0.05 * s + Math.sin(a) * r), -0.04 * s - Math.cos(a) * r, 0.058], [sx * (0.05 * s + Math.sin(a + 0.34) * r * 0.94), -0.04 * s - Math.cos(a + 0.34) * r * 0.94, 0.058]], true);
        }
      }
      cone(k, 'dark', [0, 0.01 * s, 0.1], [0, -0.04 * s, 0.135], 0.02 * s, 0.002, 5);            // the beak
      break;
    }
    case 'crawler': {
      cone(k, 'char', [0, 0.01 * s, 0.05], [0, 0.01 * s, 0.11], 0.11 * s, 0.07 * s, 8);          // the head plate
      cone(k, 'black', [0, 0.01 * s, 0.11], [0, 0.0, 0.135], 0.07 * s, 0.03 * s, 8);
      for (const sx of [-1, 1]) {
        cone(k, 'black', [sx * 0.04 * s, -0.04 * s, 0.11], [sx * 0.065 * s, -0.1 * s, 0.17], 0.017 * s, 0.011 * s, 5);   // the jaws reach out and close in
        cone(k, 'canvas', [sx * 0.065 * s, -0.1 * s, 0.17], [sx * 0.012 * s, -0.15 * s, 0.15], 0.011 * s, 0.002, 5);
        for (let i = 0; i < 3; i++) {
          const a = 0.5 + i * 0.6, kx = sx * Math.sin(a), ky = Math.cos(a);
          cone(k, 'dark', [kx * 0.09 * s, 0.01 * s + ky * 0.09 * s, 0.07], [kx * 0.17 * s, 0.01 * s + ky * 0.16 * s + 0.02, 0.14], 0.011 * s, 0.008 * s, 5);
          cone(k, 'dark', [kx * 0.17 * s, 0.01 * s + ky * 0.16 * s + 0.02, 0.14], [kx * 0.23 * s, 0.01 * s + ky * 0.19 * s - 0.035, 0.07], 0.008 * s, 0.002, 5);
        }
        for (let i = 0; i < 3; i++) k.box('moon', sx * (0.018 + i * 0.019) * s, (0.045 - i * 0.012) * s, 0.132 - i * 0.006, 0.01, 0.01, 0.008, N);   // a row of cold eyes
      }
      break;
    }
    case 'automaton': {
      k.box('bronze', 0, 0.015 * s, 0.085, 0.15 * s, 0.19 * s, 0.07, N);                         // the faceplate
      k.box('plate', 0, -0.1 * s, 0.08, 0.12 * s, 0.05 * s, 0.06, N);                            // the jaw guard
      k.box('black', 0, 0.045 * s, 0.121, 0.115 * s, 0.03 * s, 0.006, N);
      k.box('ember', 0, 0.045 * s, 0.124, 0.1 * s, 0.012 * s, 0.006, N);                         // the visor slit, still warm
      k.box('rust', 0, 0.12 * s, 0.08, 0.17 * s, 0.022 * s, 0.085, N);                           // the brow band
      for (const sx of [-1, 1]) {
        cone(k, 'rust', [sx * 0.085 * s, -0.06 * s, 0.075], [sx * 0.085 * s, 0.09 * s, 0.075], 0.017 * s, 0.017 * s, 6);   // the neck pipes
        for (const y of [-0.035, 0.09]) cone(k, 'steel', [sx * 0.055 * s, y * s, 0.12], [sx * 0.055 * s, y * s, 0.127], 0.008, 0.006, 5);
      }
      for (let i = 0; i < 4; i++) k.box('black', (-0.036 + i * 0.024) * s, -0.03 * s, 0.121, 0.008 * s, 0.045 * s, 0.006, N);   // the grille
      break;
    }
    case 'engine': {
      const R = 0.13 * s;
      cone(k, 'bronze', [0, 0.01, 0.05], [0, 0.01, 0.085], R, R, 14);                            // a drive gear off the Engine
      for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; k.box('bronze', Math.sin(a) * (R + 0.012), 0.01 + Math.cos(a) * (R + 0.012), 0.0675, 0.034 * s, 0.03 * s, 0.035, { ...N, roll: -a }); }
      cone(k, 'black', [0, 0.01, 0.085], [0, 0.01, 0.088], R * 0.74, R * 0.74, 14);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 + 0.3; k.beam('rust', 0, 0.01, 0.094, Math.sin(a) * R * 0.74, 0.01 + Math.cos(a) * R * 0.74, 0.094, 0.022 * s, 0.014, N); }
      cone(k, 'steel', [0, 0.01, 0.085], [0, 0.01, 0.125], 0.034 * s, 0.028 * s, 8);
      cone(k, 'ember', [0, 0.01, 0.125], [0, 0.01, 0.13], 0.015 * s, 0.012 * s, 6);               // the bearing never cooled
      break;
    }
    case 'sentinel': {
      for (const sx of [-1, 1]) {                                                                // crossed glaives behind the helm
        k.beam('logs', sx * 0.17 * s, -0.16 * s, 0.062, -sx * 0.1 * s, 0.1 * s, 0.062, 0.016, 0.016, N);
        k.tri('steel', [[-sx * 0.1 * s, 0.1 * s, 0.066], [-sx * 0.2 * s, 0.14 * s, 0.066], [-sx * 0.15 * s, 0.2 * s, 0.066]], true);
        k.tri('steel', [[-sx * 0.1 * s, 0.1 * s, 0.066], [-sx * 0.15 * s, 0.2 * s, 0.066], [-sx * 0.085 * s, 0.15 * s, 0.066]], true);
      }
      cone(k, 'steel', [0, -0.09 * s, 0.1], [0, 0.06 * s, 0.1], 0.062 * s, 0.07 * s, 8);         // the helm: tall, narrow, a point for a crown
      cone(k, 'steel', [0, 0.06 * s, 0.1], [0, 0.19 * s, 0.085], 0.07 * s, 0.004, 8);
      k.box('black', 0, 0.01 * s, 0.158, 0.012 * s, 0.11 * s, 0.03, N);                          // the one slit, and the moon still in it
      k.box('moon', 0, 0.02 * s, 0.168, 0.006 * s, 0.07 * s, 0.012, N);
      k.box('black', 0, 0.045 * s, 0.16, 0.075 * s, 0.012 * s, 0.03, N);
      k.box('bronze', 0, -0.085 * s, 0.1, 0.13 * s, 0.018 * s, 0.13 * s, N);
      break;
    }
    case 'treant': {
      k.box('bark', 0, 0.0, 0.085, 0.15 * s, 0.25 * s, 0.075, { ...N, roll: 0.05 });             // a slab of its face
      for (const sx of [-1, 1]) {
        k.box('black', sx * 0.036 * s, 0.045 * s, 0.123, 0.034 * s, 0.022 * s, 0.01, { ...N, roll: sx * -0.35 });   // hollow eyes under a heavy brow
        k.box('glow', sx * 0.036 * s, 0.043 * s, 0.127, 0.009, 0.009, 0.006, N);
        cone(k, 'bark', [sx * 0.005, 0.075 * s, 0.125], [sx * 0.085 * s, 0.095 * s, 0.13], 0.016 * s, 0.01 * s, 5);
        cone(k, 'logs', [sx * 0.05 * s, 0.12 * s, 0.09], [sx * 0.11 * s, 0.2 * s, 0.1], 0.012 * s, 0.006 * s, 5);          // a crown of broken twigs
        cone(k, 'logs', [sx * 0.085 * s, 0.165 * s, 0.096], [sx * 0.16 * s, 0.185 * s, 0.09], 0.007 * s, 0.002, 4);
      }
      cone(k, 'logs', [0.01, 0.12 * s, 0.09], [-0.015, 0.205 * s, 0.11], 0.011 * s, 0.003, 5);
      k.box('black', 0.004, -0.06 * s, 0.123, 0.05 * s, 0.014 * s, 0.01, { ...N, roll: 0.1 });   // the mouth: a split
      k.box('mosswood', -0.05 * s, 0.105 * s, 0.1, 0.07 * s, 0.03 * s, 0.06, N);                 // moss that outlived it
      k.box('mosswood', 0.055 * s, -0.1 * s, 0.1, 0.05 * s, 0.035 * s, 0.05, N);
      break;
    }
    case 'wisp': {
      const core: MatId = t.id.includes('heart') ? 'glow' : 'moon';
      cone(k, 'steel', [0, 0.15 * s, 0.045], [0, 0.15 * s, 0.13], 0.008, 0.008, 5);              // a hook, and a cage for what cannot be skinned
      cone(k, 'steel', [0, 0.15 * s, 0.13], [0, 0.11 * s, 0.13], 0.006, 0.006, 5);
      cone(k, 'bronze', [0, 0.085 * s, 0.13], [0, 0.11 * s, 0.13], 0.058 * s, 0.02 * s, 8);
      cone(k, 'bronze', [0, -0.1 * s, 0.13], [0, -0.085 * s, 0.13], 0.05 * s, 0.058 * s, 8);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.4; cone(k, 'steel', [Math.sin(a) * 0.054 * s, -0.085 * s, 0.13 + Math.cos(a) * 0.054 * s], [Math.sin(a) * 0.054 * s, 0.085 * s, 0.13 + Math.cos(a) * 0.054 * s], 0.004, 0.004, 4); }
      cone(k, core, [0, -0.035 * s, 0.13], [0, 0.0, 0.13], 0.012 * s, 0.03 * s, 7);              // the light itself, a pointed drop
      cone(k, core, [0, 0.0, 0.13], [0, 0.055 * s, 0.13], 0.03 * s, 0.003, 7);
      break;
    }
    case 'king': {
      k.box('dyeR', 0, -0.075 * s, 0.11, 0.2 * s, 0.035 * s, 0.11, N);                           // the crown, on a red cushion on a shelf
      k.box('logs', 0, -0.1 * s, 0.11, 0.24 * s, 0.018 * s, 0.13, N);
      cone(k, 'bronze', [0, -0.055 * s, 0.11], [0, -0.01 * s, 0.11], 0.085 * s, 0.09 * s, 10);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283, x = Math.sin(a) * 0.088 * s, z = 0.11 + Math.cos(a) * 0.088 * s, tall = (i % 2 ? 0.07 : 0.12) * s;
        cone(k, i % 2 ? 'bronze' : 'logs', [x, -0.012 * s, z], [x * 1.12, -0.012 * s + tall, 0.11 + (z - 0.11) * 1.12], 0.014 * s, 0.002, 5);   // root and bronze by turns
        if (i % 2) k.box('ember', x * 1.04, -0.032 * s, 0.11 + (z - 0.11) * 1.04, 0.014, 0.014, 0.014, { ...N, yaw: a });
      }
      break;
    }
    default: {                                                                                   // an outlaw: what he carried, crossed, and his colours
      k.beam('logs', -0.17 * s, -0.13 * s, 0.07, -0.03 * s, 0.0, 0.07, 0.03 * s, 0.022, N);      // a rifle: stock, lock, barrel
      k.beam('steel', -0.045 * s, -0.012 * s, 0.072, 0.18 * s, 0.17 * s, 0.072, 0.013, 0.013, N);
      k.box('steel', -0.03 * s, 0.0, 0.074, 0.05 * s, 0.03 * s, 0.022, { ...N, roll: 0.72 });
      k.beam('steel', 0.16 * s, -0.14 * s, 0.085, -0.15 * s, 0.15 * s, 0.085, 0.022 * s, 0.006, N);   // a sabre across it
      k.box('bronze', 0.115 * s, -0.098 * s, 0.085, 0.07 * s, 0.014, 0.03, { ...N, roll: -0.76 });
      k.beam('logs', 0.16 * s, -0.14 * s, 0.085, 0.2 * s, -0.178 * s, 0.085, 0.018, 0.018, N);
      k.tri('dyeR', [[-0.07 * s, -0.045 * s, 0.095], [0.07 * s, -0.045 * s, 0.095], [0, -0.16 * s, 0.092]], true);   // the neckerchief
      k.box('dyeR', 0, -0.04 * s, 0.096, 0.15 * s, 0.022 * s, 0.014, N);
      if (elite) { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283; k.tri('bronze', [[Math.sin(a) * 0.045 * s, 0.06 * s + Math.cos(a) * 0.045 * s, 0.1], [Math.sin(a + 2.513) * 0.045 * s, 0.06 * s + Math.cos(a + 2.513) * 0.045 * s, 0.1], [0, 0.06 * s, 0.104]], true); } }   // a chief's star
    }
  }
}

/** A trophy's place on the wall: the board alone, or the board with the beast's mount on it. Built
 *  where it hangs (x, y, z, facing yaw), since the lamp bake reads its vertices as world points. */
export function trophyShape(t: TrophyDef, won: boolean, x = 0, y = 0, z = 0, yaw = 0): THREE.Group {
  const k = new Kit(x, y, z, yaw), big = t.kind === 'boss' ? 1.12 : 1;
  board(k, big, t.kind, won);
  if (won) mount(k, trophyKind(t), t, t.kind === 'boss' ? 1.12 : t.kind === 'elite' ? 1 : 0.9, dice(t.id));
  return k.finish(null, (won ? 'home:trophy:' : 'home:plaque:') + t.id);
}
