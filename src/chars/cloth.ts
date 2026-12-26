// The cloak: a small Verlet sheet on the CPU (bible 7.12), hung from the shoulders under the mantle.
// The top row is pinned to the chest, the next rows are tethered to their hang so straps and a quiver
// can sit over them, the rest swings free: it trails a run, lifts in a fall, takes the wind, and is
// pushed out of the body's capsules. Drawn as one two-sided mesh in world space, smoothed 2x.
import * as THREE from 'three';
import { MAT, clamp, lerp, sm, v3, type RGB, type V3 } from './build';

export interface Cap { a: V3; b: V3; r: number }
const COLS = 17, ROWS = 14, H = 1 / 60;
/** the hang at rest, in the person's own space: u across the back from the left shoulder, v down */
export function cloakRest(u: number, v: number, out: V3 = v3()): V3 {
  // more cloth at the hem than the hang needs, so it falls in folds
  const spread = (66 + 10 * v) * Math.PI / 180, a = Math.PI + (u - 0.5) * 2 * spread;
  return out.set(Math.sin(a) * (0.23 + 0.1 * v), 1.335 - v * 0.98, -0.004 + Math.cos(a) * (0.16 + 0.11 * v));
}
/** The folds the cloth falls in: drawn, not simulated (a free hem will not hold a pleat). Signed depth in metres along the sheet's normal. */
function fold(u: number, v: number): number {
  const w = Math.pow(v, 0.75);
  return (Math.sin(u * Math.PI * 2 * 4.5 + 0.8 * Math.sin(v * 3.1) + 0.4) * 0.058 + Math.sin(u * Math.PI * 2 * 8 + 1.3 + v * 2) * 0.012) * w * (0.35 + 0.65 * Math.sin(u * Math.PI));
}

/** How much of the hang rides the hips rather than the chest, down the sheet (v): the still cape's skin weights, and the hang the cloth settles to. */
export function cloakHips(v: number): number { return sm(0.12, 0.55, v); }
/** The sheet's colour at (u, v): the folds and the hem darken it (the cloth and the still cape alike). */
export function cloakColor(color: RGB, u: number, v: number): RGB {
  const sh = (1 - 0.25 * sm(0.8, 1, v)) * (0.92 + 0.1 * Math.sin(u * 17) * Math.sin(v * 5 + u * 3)) * (0.56 + 7.4 * (fold(u, v) + 0.05 * Math.pow(v, 0.75)));
  return [color[0] * sh, color[1] * sh, color[2] * sh * (1 - 0.15 * sm(0.8, 1, v))];
}

export class Cloak {
  readonly mesh: THREE.Mesh;
  /** how closely the upper cloak keeps to the back: 1 with gear strapped over it */
  tight = 0;
  /**
   * 0: the cloth swings free. 1: it lies in its still hang (the rest, on the chest and the hips), as
   * the far body's still cape does, so the one can hand over to the other without a pop (the enemy
   * people ease it in over the detail band, src/world/personrig.ts).
   */
  settle = 0;
  private readonly n = COLS * ROWS;
  private readonly p = new Float32Array(this.n * 3); private readonly q = new Float32Array(this.n * 3); private readonly nr = new Float32Array(this.n * 3);
  private readonly rest: V3[] = []; private readonly con: number[] = [];
  private readonly pos: THREE.BufferAttribute; private readonly sub: Float32Array; private readonly SC = COLS * 2 - 1; private readonly SR = ROWS * 2 - 1;
  private acc = 0; private fresh = true; private t = 0; private readonly fd: Float32Array; private readonly chord: number[];

  /** `chestRest`, `hipsRest`: where those bones stand in the person's own space at rest (the hang rides them) */
  constructor(mat: THREE.Material, color: RGB, private readonly chestRest: V3, private readonly hipsRest: V3 | null = null, ranger = false) {
    // The ranger cuts the coat short over her holster. Draft the cloth before
    // building the length constraints so the hem can trail freely in a turn.
    const cut = (u: number, v: number, p = v3()) => {
      cloakRest(u, v, p);
      if (ranger) {
        p.y += v * (0.075 + 0.195 * sm(.45, .98, u) + .08 * sm(.32, 0, u) + .026 * Math.sin(12*u));
        p.x *= 1 - .13 * sm(.1,.67,v);
        p.z += .044 * v;
      }
      return p;
    };
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) this.rest.push(cut(i / (COLS - 1), j / (ROWS - 1)));
    const id = (i: number, j: number) => j * COLS + i, link = (a: number, b: number, k: number) => { this.con.push(a, b, this.rest[a].distanceTo(this.rest[b]), k); };
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      if (i < COLS - 1) link(id(i, j), id(i + 1, j), 1); if (j < ROWS - 1) link(id(i, j), id(i, j + 1), 1);
      if (i < COLS - 1 && j < ROWS - 1) { link(id(i, j), id(i + 1, j + 1), 0.6); link(id(i + 1, j), id(i, j + 1), 0.6); }
      if (i < COLS - 2) link(id(i, j), id(i + 2, j), 0.25); if (j < ROWS - 2) link(id(i, j), id(i, j + 2), 0.35);
    }
    const SC = this.SC, SR = this.SR, g = new THREE.BufferGeometry(), nv = SC * SR, col = new Float32Array(nv * 3), rst = new Float32Array(nv * 3), mt = new Float32Array(nv), msk = new Float32Array(nv * 4), idx: number[] = [], tmp = v3();
    for (let j = 0; j < SR; j++) for (let i = 0; i < SC; i++) {
      const k = j * SC + i, u = i / (SC - 1), v = j / (SR - 1), c = cloakColor(color, u, v);
      col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
      cut(u, v, tmp); rst[k * 3] = tmp.x; rst[k * 3 + 1] = tmp.y; rst[k * 3 + 2] = tmp.z; mt[k] = MAT.cloth;
      msk[k * 4] = lerp(0.55, 1, sm(0, 0.12, v)); msk[k * 4 + 2] = v; msk[k * 4 + 3] = -2;   // z, w: how far down the sheet, and that this is the cloak (the hem tears in the material)
      if (ranger) msk[k * 4 + 3] = -4 + u;
      if (i < SC - 1 && j < SR - 1) idx.push(k, k + SC, k + 1, k + 1, k + SC, k + SC + 1);
    }
    this.fd = new Float32Array(nv); this.chord = [];
    for (let j = 0; j < SR; j++) { this.chord.push(cut(0, j / (SR - 1)).distanceTo(cut(1, j / (SR - 1)))); for (let i = 0; i < SC; i++) this.fd[j * SC + i] = fold(i / (SC - 1), j / (SR - 1)) * (ranger ? .65 : 1); }
    this.sub = new Float32Array(nv * 3); this.pos = new THREE.BufferAttribute(this.sub, 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aRest', new THREE.BufferAttribute(rst, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(mt, 1)); g.setAttribute('aMsk', new THREE.BufferAttribute(msk, 4));
    g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = true; this.mesh.matrixAutoUpdate = false;
  }
  get tris(): number { return (this.SC - 1) * (this.SR - 1) * 2; }
  reset(): void { this.fresh = true; }

  /** `chest`, `hips`: those bones' world matrices. `wind`: m/s. `ground(x, z)`: height to stay above. */
  update(dt: number, chest: THREE.Matrix4, caps: Cap[], wx: number, wz: number, ground: (x: number, z: number) => number, hips: THREE.Matrix4 | null = null): void {
    const p = this.p, q = this.q, n = this.n, cr = this.chestRest, tmp = _t, e = chest.elements;
    const toWorld = (r: V3, o: V3) => o.set(r.x - cr.x, r.y - cr.y, r.z - cr.z).applyMatrix4(chest);
    // the still hang: the rest carried by the chest, the lower sheet more and more by the hips (as the still cape is skinned)
    const hr = this.hipsRest, hang = (k: number, o: V3): V3 => {
      toWorld(this.rest[k], o);
      const w = hips && hr ? cloakHips(((k / COLS) | 0) / (ROWS - 1)) : 0;
      if (w > 0) { const r = this.rest[k]; _h.set(r.x - hr!.x, r.y - hr!.y, r.z - hr!.z).applyMatrix4(hips!); o.lerp(_h, w); }
      return o;
    };
    if (this.fresh) { for (let k = 0; k < n; k++) { hang(k, tmp); p[k * 3] = q[k * 3] = tmp.x; p[k * 3 + 1] = q[k * 3 + 1] = tmp.y; p[k * 3 + 2] = q[k * 3 + 2] = tmp.z; } this.fresh = false; this.acc = 0; }
    this.acc = Math.min(this.acc + dt, H * 3.01);
    const bx = -e[8], by = -e[9], bz = -e[10];   // the way the back faces
    while (this.acc >= H) {
      this.acc -= H; this.t += H; this.normals(bx, bz);
      const gust = 0.6 + 0.6 * Math.sin(this.t * 1.3) * Math.sin(this.t * 0.37 + 1.7);
      for (let k = COLS; k < n; k++) {
        const x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2], vx = (x - q[k * 3]) / H, vy = (y - q[k * 3 + 1]) / H, vz = (z - q[k * 3 + 2]) / H;
        // air: the cloth feels the wind and its own motion along its normal, and a little drag along itself
        const fl = Math.sin(this.t * 5.1 + k * 0.7) * 0.5, ax = wx * gust + fl * wz * 0.3 - vx, ay = -vy, az = wz * gust - fl * wx * 0.3 - vz;
        const nx = this.nr[k * 3], ny = this.nr[k * 3 + 1], nz = this.nr[k * 3 + 2], dn = (ax * nx + ay * ny + az * nz) * 1.1;
        const fx = nx * dn + ax * 0.3, fy = ny * dn + ay * 0.3 - 9.4, fz = nz * dn + az * 0.3;
        q[k * 3] = x; q[k * 3 + 1] = y; q[k * 3 + 2] = z;
        p[k * 3] = x + vx * H * 0.985 + fx * H * H; p[k * 3 + 1] = y + vy * H * 0.985 + fy * H * H; p[k * 3 + 2] = z + vz * H * 0.985 + fz * H * H;
      }
      for (let it = 0; it < 6; it++) {
        // pins and tethers: the top row rides the chest; the rows under it may stray only so far from their hang
        for (let k = 0; k < n; k++) {
          const j = (k / COLS) | 0, v = j / (ROWS - 1); if (v > 0.62) break;
          toWorld(this.rest[k], tmp);
          if (j === 0) { p[k * 3] = tmp.x; p[k * 3 + 1] = tmp.y; p[k * 3 + 2] = tmp.z; continue; }
          const lim = (0.02 + 0.55 * v * v) * lerp(1, 0.45, this.tight) + (v > 0.45 ? (v - 0.45) * 1.2 : 0), dx = p[k * 3] - tmp.x, dy = p[k * 3 + 1] - tmp.y, dz = p[k * 3 + 2] - tmp.z, d = Math.hypot(dx, dy, dz);
          if (d > lim) { const s = lim / d; p[k * 3] = tmp.x + dx * s; p[k * 3 + 1] = tmp.y + dy * s; p[k * 3 + 2] = tmp.z + dz * s; }
          if (this.tight > 0 && v < 0.55) {   // under the quiver and the slung gun the cloth may not balloon out through them
            const ox = p[k * 3] - tmp.x, oy = p[k * 3 + 1] - tmp.y, oz = p[k * 3 + 2] - tmp.z, pr = ox * bx + oy * by + oz * bz, mx = 0.004 + 0.3 * v * v * v;
            if (pr > mx) { const ex = (pr - mx) * this.tight; p[k * 3] -= bx * ex; p[k * 3 + 1] -= by * ex; p[k * 3 + 2] -= bz * ex; }
          }
        }
        const c = this.con;
        for (let m = 0; m < c.length; m += 4) {
          const a = c[m] * 3, b = c[m + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
          const r = c[m + 2]; if (c[m + 3] < 1 && d < r) continue;   // shear and bend links only resist stretch
          const s = ((d - r) / d) * 0.5 * c[m + 3], pa = c[m] < COLS ? 0 : 1, pb = c[m + 1] < COLS ? 0 : 1, wa = pa && pb ? 1 : 2;
          if (pa) { p[a] += dx * s * wa; p[a + 1] += dy * s * wa; p[a + 2] += dz * s * wa; } if (pb) { p[b] -= dx * s * wa; p[b + 1] -= dy * s * wa; p[b + 2] -= dz * s * wa; }
        }
        if (it >= 3) for (let k = COLS; k < n; k++) {
          let x = p[k * 3], y = p[k * 3 + 1], z = p[k * 3 + 2];
          for (const cp of caps) {
            const abx = cp.b.x - cp.a.x, aby = cp.b.y - cp.a.y, abz = cp.b.z - cp.a.z, t = clamp(((x - cp.a.x) * abx + (y - cp.a.y) * aby + (z - cp.a.z) * abz) / (abx * abx + aby * aby + abz * abz || 1), 0, 1);
            const dx = x - cp.a.x - abx * t, dy = y - cp.a.y - aby * t, dz = z - cp.a.z - abz * t, d2 = dx * dx + dy * dy + dz * dz;
            if (d2 < cp.r * cp.r && d2 > 1e-10) { const d = Math.sqrt(d2), s = (cp.r - d) / d; x += dx * s; y += dy * s; z += dz * s; q[k * 3] += (x - q[k * 3]) * 0.25; q[k * 3 + 2] += (z - q[k * 3 + 2]) * 0.25; }
          }
          const g = ground(x, z) + 0.03; if (y < g) { y = g; q[k * 3] = x; q[k * 3 + 2] = z; }
          p[k * 3] = x; p[k * 3 + 1] = y; p[k * 3 + 2] = z;
        }
      }
    }
    // settling: drawn toward the still hang, the swing bled off with it (at 1, exactly the hang)
    const s = clamp(this.settle, 0, 1);
    if (s > 0) for (let k = COLS; k < n; k++) {
      hang(k, tmp);
      p[k * 3] += (tmp.x - p[k * 3]) * s; p[k * 3 + 1] += (tmp.y - p[k * 3 + 1]) * s; p[k * 3 + 2] += (tmp.z - p[k * 3 + 2]) * s;
      q[k * 3] += (tmp.x - q[k * 3]) * s; q[k * 3 + 1] += (tmp.y - q[k * 3 + 1]) * s; q[k * 3 + 2] += (tmp.z - q[k * 3 + 2]) * s;
    }
    this.draw(e[12], e[13], e[14]);
  }

  /**
   * The drawn sheet in its still hang, in the person's own space: the grid the cloth is drawn as
   * (smoothed and folded the same way), `cols` x `rows`, for the far body's still cape.
   */
  static hangSheet(chestRest: V3, hipsRest: V3): { pos: Float32Array; cols: number; rows: number } {
    const c = new Cloak(new THREE.MeshBasicMaterial(), [1, 1, 1], chestRest, hipsRest);
    const mc = new THREE.Matrix4().makeTranslation(chestRest.x, chestRest.y, chestRest.z), mh = new THREE.Matrix4().makeTranslation(hipsRest.x, hipsRest.y, hipsRest.z);
    c.settle = 1; c.update(0, mc, [], 0, 0, () => -1e9, mh);
    const out = { pos: new Float32Array(c.sub), cols: c.SC, rows: c.SR };
    c.mesh.geometry.dispose(); (c.mesh.material as THREE.Material).dispose();
    return out;
  }

  private normals(bx: number, bz: number): void {
    const p = this.p, nr = this.nr;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const k = j * COLS + i, l = j * COLS + Math.max(0, i - 1), r = j * COLS + Math.min(COLS - 1, i + 1), u = Math.max(0, j - 1) * COLS + i, d = Math.min(ROWS - 1, j + 1) * COLS + i;
      const ax = p[r * 3] - p[l * 3], ay = p[r * 3 + 1] - p[l * 3 + 1], az = p[r * 3 + 2] - p[l * 3 + 2], cx = p[d * 3] - p[u * 3], cy = p[d * 3 + 1] - p[u * 3 + 1], cz = p[d * 3 + 2] - p[u * 3 + 2];
      let nx = ay * cz - az * cy, ny = az * cx - ax * cz, nz = ax * cy - ay * cx; const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len; if (len < 1e-9) { nx = bx; ny = 0; nz = bz; }
      nr[k * 3] = nx; nr[k * 3 + 1] = ny; nr[k * 3 + 2] = nz;
    }
  }

  /** Catmull-Rom through the particles, twice as fine each way, then normals */
  private draw(cx: number, cy: number, cz: number): void {
    const p = this.p, s = this.sub, SC = this.SC, SR = this.SR;
    const cr = (a: number, b: number, c: number, d: number) => (-a + 9 * b + 9 * c - d) / 16;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < SC; i++) {
      const o = (j * 2 * SC + i) * 3, i0 = i >> 1;
      if (i % 2 === 0) { const k = (j * COLS + i0) * 3; s[o] = p[k]; s[o + 1] = p[k + 1]; s[o + 2] = p[k + 2]; }
      else { const a = (j * COLS + Math.max(0, i0 - 1)) * 3, b = (j * COLS + i0) * 3, c = (j * COLS + i0 + 1) * 3, d = (j * COLS + Math.min(COLS - 1, i0 + 2)) * 3; for (let m = 0; m < 3; m++) s[o + m] = cr(p[a + m], p[b + m], p[c + m], p[d + m]); }
    }
    for (let j = 1; j < SR; j += 2) for (let i = 0; i < SC; i++) {
      const o = (j * SC + i) * 3, a = (Math.max(0, j - 3) * SC + i) * 3, b = ((j - 1) * SC + i) * 3, c = ((j + 1) * SC + i) * 3, d = (Math.min(SR - 1, j + 3) * SC + i) * 3;
      for (let m = 0; m < 3; m++) s[o + m] = cr(s[a + m], s[b + m], s[c + m], s[d + m]);
    }
    // the drawn folds: along the sheet's own normal, shallower where the cloth is pulled wide
    const g = this.mesh.geometry; g.computeVertexNormals(); const nn = (g.getAttribute('normal') as THREE.BufferAttribute).array as Float32Array;
    for (let j = 0; j < SR; j++) {
      const a = (j * SC) * 3, b = (j * SC + SC - 1) * 3, wide = Math.hypot(s[b] - s[a], s[b + 1] - s[a + 1], s[b + 2] - s[a + 2]) / this.chord[j], k = clamp(2.2 - 1.2 * wide, 0.25, 1.15);
      for (let i = 0; i < SC; i++) { const o = (j * SC + i) * 3, d = this.fd[j * SC + i] * k; s[o] += nn[o] * d; s[o + 1] += nn[o + 1] * d; s[o + 2] += nn[o + 2] * d; }
    }
    this.pos.needsUpdate = true; g.computeVertexNormals(); g.boundingSphere!.center.set(cx, cy - 0.3, cz); g.boundingSphere!.radius = 1.7;
  }
}
const _t = v3(), _h = v3();
