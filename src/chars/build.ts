// People made in code: the geometry kit. A skeleton whose bones rest world-aligned, and a mesh builder
// that lofts rings of shared vertices (smooth normals; a repeated ring is a hard crease) with skin
// weights, a base colour, a material id and a few baked masks per vertex. Nothing here knows about
// the renderer: the output is a plain BufferGeometry and THREE.Bones.
import * as THREE from 'three';

export type RGB = [number, number, number];
export type V3 = THREE.Vector3;
/** Flat pairs: bone, weight, bone, weight ... (at most four pairs). */
export type W = number[];
export const v3 = (x = 0, y = 0, z = 0): V3 => new THREE.Vector3(x, y, z);
/** Material ids, read by the character shader (src/chars/material.ts). */
export const MAT = { cloth: 0, leather: 1, skin: 2, metal: 3, eye: 4, hair: 5, wood: 6 } as const;
export const rgb = (hex: number, k = 1): RGB => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };
export const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const clamp = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sm = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const G = (x: number, c: number, s: number): number => Math.exp(-(((x - c) / s) ** 2));
const fr = (x: number): number => x - Math.floor(x);
export const hash3 = (x: number, y: number, z: number): number => fr(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
/** Smooth value noise, 0..1. */
export function vnoise(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let xf = x - xi, yf = y - yi, zf = z - zi; xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
  const h = (a: number, b: number, c: number) => hash3(xi + a, yi + b, zi + c);
  return lerp(lerp(lerp(h(0, 0, 0), h(1, 0, 0), xf), lerp(h(0, 1, 0), h(1, 1, 0), xf), yf), lerp(lerp(h(0, 0, 1), h(1, 0, 1), xf), lerp(h(0, 1, 1), h(1, 1, 1), xf), yf), zf);
}
/** Catmull-Rom through the rows of a table sorted on column 0 (either direction); returns a whole row. */
export function samp(t: number[][], x: number): number[] {
  const asc = t[t.length - 1][0] > t[0][0]; let i = 0;
  while (i < t.length - 2 && (asc ? x > t[i + 1][0] : x < t[i + 1][0])) i++;
  const a = t[Math.max(0, i - 1)], b = t[i], c = t[i + 1], d = t[Math.min(t.length - 1, i + 2)];
  const u = clamp((x - b[0]) / (c[0] - b[0] || 1), 0, 1), out = [x];
  for (let k = 1; k < b.length; k++) {
    // tangents scaled by the spacing, so uneven tables do not overshoot
    const m1 = (c[k] - a[k]) / ((c[0] - a[0]) || 1) * (c[0] - b[0]), m2 = (d[k] - b[k]) / ((d[0] - b[0]) || 1) * (c[0] - b[0]);
    const u2 = u * u, u3 = u2 * u;
    out.push((2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * c[k] + (u3 - u2) * m2);
  }
  return out;
}

export class Skel {
  readonly bones: THREE.Bone[] = []; readonly by: Record<string, THREE.Bone> = {}; readonly rest: V3[] = []; readonly idx: Record<string, number> = {};
  add(name: string, parent: string | null, x: number, y: number, z: number): number {
    const b = new THREE.Bone(); b.name = name;
    if (parent) { const pr = this.rest[this.idx[parent]]; b.position.set(x - pr.x, y - pr.y, z - pr.z); this.by[parent].add(b); } else b.position.set(x, y, z);
    this.idx[name] = this.bones.length; this.bones.push(b); this.rest.push(v3(x, y, z)); this.by[name] = b;
    return this.bones.length - 1;
  }
  i(name: string): number { const k = this.idx[name]; if (k === undefined) throw new Error('bone ' + name); return k; }
  at(name: string): V3 { return this.rest[this.i(name)]; }
}

export const w1 = (b: number): W => [b, 1];
/** Normalised blend of [bone, weight] pairs; keeps the four largest. */
export function wmix(...p: [number, number][]): W {
  const acc = new Map<number, number>();
  for (const [b, w] of p) if (w > 1e-4) acc.set(b, (acc.get(b) ?? 0) + w);
  const l = [...acc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const s = l.reduce((a, e) => a + e[1], 0) || 1; const out: W = [];
  for (const [b, w] of l) out.push(b, w / s);
  return out.length ? out : [0, 1];
}
/** Weights along a two-bone limb with a half-angle helper at the joint: `d` is the signed distance past the joint. */
export function wJoint(upper: number, helper: number, lower: number, d: number, band: number): W {
  if (d <= -band) return [upper, 1];
  if (d >= band) return [lower, 1];
  if (d < 0) { const k = sm(-band, 0, d); return wmix([upper, 1 - k], [helper, k]); }
  const k = sm(0, band, d); return wmix([helper, 1 - k], [lower, k]);
}

export interface VOpt { c?: RGB; m?: number; ao?: number; hood?: number; fx?: number; fy?: number }
type WF = W | ((p: V3, i: number) => W);
type OF = VOpt | undefined | ((p: V3, i: number) => VOpt | undefined);
const _a = v3(), _b = v3(), _c = v3(), _n = v3();

export class MeshB {
  readonly pos: number[] = []; readonly col: number[] = []; readonly mat: number[] = []; readonly msk: number[] = [];
  readonly si: number[] = []; readonly sw: number[] = []; readonly idx: number[] = [];
  /** defaults for vertices that do not say otherwise */
  c: RGB = [1, 1, 1]; m = 0; ao = 1; hood = 0;
  get count(): number { return this.pos.length / 3; }
  get tris(): number { return this.idx.length / 3; }
  p(i: number, out: V3 = v3()): V3 { return out.set(this.pos[i * 3], this.pos[i * 3 + 1], this.pos[i * 3 + 2]); }

  v(p: V3, w: W, o?: VOpt): number {
    const c = o?.c ?? this.c;
    this.pos.push(p.x, p.y, p.z); this.col.push(c[0], c[1], c[2]); this.mat.push(o?.m ?? this.m);
    this.msk.push(o?.ao ?? this.ao, o?.hood ?? this.hood, o?.fx ?? 0, o?.fy ?? -1);
    for (let k = 0; k < 4; k++) { this.si.push(w[k * 2] ?? 0); this.sw.push(w[k * 2 + 1] ?? 0); }
    return this.count - 1;
  }
  ring(pts: V3[], wf: WF, of?: OF): number[] {
    return pts.map((p, i) => this.v(p, typeof wf === 'function' ? wf(p, i) : wf, typeof of === 'function' ? of(p, i) : of));
  }
  tri(a: number, b: number, c: number): void { this.idx.push(a, b, c); }
  quad(a: number, b: number, c: number, d: number): void { this.idx.push(a, b, c, b, d, c); }
  /** Join consecutive rings with quads. Faces point away from the first ring's centre; `flip` turns them in. */
  loft(rings: number[][], o: { open?: boolean; flip?: boolean } = {}): void {
    if (rings.length < 2) return;
    const r0 = rings[0], n = r0.length; _c.set(0, 0, 0);
    for (const i of r0) _c.add(this.p(i, _a)); _c.multiplyScalar(1 / n);
    let vote = 0;
    for (let k = 0; k < n; k += Math.max(1, n >> 3)) {
      this.p(r0[k], _a); this.p(r0[(k + 1) % n], _b).sub(_a); this.p(rings[1][k], _n).sub(_a);
      vote += _b.cross(_n).dot(_a.sub(_c));
    }
    const fl = (vote < 0) !== !!o.flip;
    for (let j = 0; j < rings.length - 1; j++) {
      const A = rings[j], Bq = rings[j + 1], m = o.open ? n - 1 : n;
      for (let i = 0; i < m; i++) { const a = A[i], b = A[(i + 1) % n], c = Bq[i], d = Bq[(i + 1) % n]; if (fl) this.quad(b, a, d, c); else this.quad(a, b, c, d); }
    }
  }
  /** Close a ring to a point; faces point along `out`. */
  cap(ring: number[], apex: V3, w: W, out: V3, o?: VOpt): number {
    const ai = this.v(apex, w, o), n = ring.length;
    this.p(ring[0], _a); this.p(ring[1], _b).sub(_a); _n.copy(apex).sub(_a);
    const fl = _b.cross(_n).dot(out) < 0;
    for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; if (fl) this.tri(b, a, ai); else this.tri(a, b, ai); }
    return ai;
  }
  /** A two-sided flat strip through rows of points (feathers, flaps): both faces drawn. */
  fin(rows: V3[][], w: W, o?: VOpt): void {
    for (const side of [0, 1]) {
      const r = rows.map((row) => row.map((p) => this.v(p, w, o)));
      for (let j = 0; j < r.length - 1; j++) for (let i = 0; i < r[j].length - 1; i++) { const a = r[j][i], b = r[j][i + 1], c = r[j + 1][i], d = r[j + 1][i + 1]; if (side) this.quad(b, a, d, c); else this.quad(a, b, c, d); }
    }
  }
  /** Sweep an elliptical section along a path. `rad(t, i)` gives the radii across `up` and across the other axis. */
  tube(path: V3[], rad: (t: number, i: number) => [number, number], sides: number, wf: WF, o: { closed?: boolean; up?: V3; of?: OF; caps?: boolean; twist?: number } = {}): number[][] {
    const n = path.length, rings: number[][] = []; const T = v3(), U = v3(), Vv = v3(), up = o.up ?? v3(1, 0, 0);
    for (let i = 0; i < n; i++) {
      const a = path[o.closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = path[o.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      T.copy(b).sub(a).normalize();
      U.copy(up).addScaledVector(T, -up.dot(T)); if (U.lengthSq() < 1e-6) U.set(0, 0, 1).addScaledVector(T, -T.z); U.normalize();
      Vv.crossVectors(T, U);
      const t = n > 1 ? i / (n - 1) : 0, [ru, rv] = rad(t, i), pts: V3[] = [];
      for (let k = 0; k < sides; k++) { const an = (k / sides) * Math.PI * 2 + (o.twist ?? 0); pts.push(path[i].clone().addScaledVector(U, Math.cos(an) * ru).addScaledVector(Vv, Math.sin(an) * rv)); }
      rings.push(this.ring(pts, typeof wf === 'function' ? (p) => wf(p, i) : wf, typeof o.of === 'function' ? ((p) => (o.of as (p: V3, i: number) => VOpt | undefined)(p, i)) : o.of));
    }
    if (o.closed) rings.push(rings[0]);
    this.loft(rings);
    if (o.caps && !o.closed) {
      const wA = typeof wf === 'function' ? wf(path[0], 0) : wf, wB = typeof wf === 'function' ? wf(path[n - 1], n - 1) : wf;
      const oA = typeof o.of === 'function' ? o.of(path[0], 0) : o.of, oB = typeof o.of === 'function' ? o.of(path[n - 1], n - 1) : o.of;
      this.cap(rings[0], path[0], wA, v3().copy(path[0]).sub(path[1]), oA); this.cap(rings[n - 1], path[n - 1], wB, v3().copy(path[n - 1]).sub(path[n - 2]), oB);
    }
    return rings;
  }
  /** Append another builder's mesh, moved by `m` and bound rigidly to one bone. */
  merge(o: MeshB, m: THREE.Matrix4, bone: number): void {
    const base = this.count;
    for (let i = 0; i < o.count; i++) {
      o.p(i, _a).applyMatrix4(m); this.pos.push(_a.x, _a.y, _a.z);
      this.col.push(o.col[i * 3], o.col[i * 3 + 1], o.col[i * 3 + 2]); this.mat.push(o.mat[i]);
      this.msk.push(o.msk[i * 4], o.msk[i * 4 + 1], o.msk[i * 4 + 2], o.msk[i * 4 + 3]);
      this.si.push(bone, 0, 0, 0); this.sw.push(1, 0, 0, 0);
    }
    const flip = m.determinant() < 0;
    for (let i = 0; i < o.idx.length; i += 3) { if (flip) this.idx.push(base + o.idx[i], base + o.idx[i + 2], base + o.idx[i + 1]); else this.idx.push(base + o.idx[i], base + o.idx[i + 1], base + o.idx[i + 2]); }
  }
  geometry(skinned = true): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aRest', new THREE.Float32BufferAttribute(this.pos.slice(), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aMat', new THREE.Float32BufferAttribute(this.mat, 1)); g.setAttribute('aMsk', new THREE.Float32BufferAttribute(this.msk, 4));
    if (skinned) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4)); }
    g.setIndex(this.idx); g.computeVertexNormals();
    return g;
  }
}

/** Points of a section: centre + U cos a ru + V sin a rv, squared off by `p` (2 is an ellipse, 4 a rounded box). `f` scales each radius. */
export function ell(c: V3, U: V3, Vv: V3, ru: number, rv: number, n: number, p = 2, f?: (a: number, i: number) => number): V3[] {
  const out: V3[] = [], e = 2 / p;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = f ? f(a, i) : 1;
    out.push(c.clone().addScaledVector(U, Math.sign(ca) * Math.abs(ca) ** e * ru * k).addScaledVector(Vv, Math.sign(sa) * Math.abs(sa) ** e * rv * k));
  }
  return out;
}
export const AX = v3(1, 0, 0), AY = v3(0, 1, 0), AZ = v3(0, 0, 1);
