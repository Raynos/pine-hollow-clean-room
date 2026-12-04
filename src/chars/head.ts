// One head for every person (bible 7.1): horizontal sections of a skull, a forward relief for brow,
// sockets, nose, lips and chin, an eye opening cut as real edge loops with lids that lie on a sphere
// round the ball (7.12), and eyeballs on their own bones. A person's face is the numbers in `FaceLook`.
// All coordinates are relative to the eye line: x to the person's left, y up, z out of the face.
import { G, MAT, MeshB, clamp, hash3, lerp, mul, rgb, samp, sm, v3, w1, wmix, type RGB, type Skel, type V3 } from './build';

export interface FaceLook {
  /** eye opening scale */ eye: number; /** jaw width scale */ jaw: number; /** nose length and projection */ nose: number;
  /** lip fullness */ lips: number; /** brow ridge */ brow: number; /** cheekbone */ cheek: number; /** left-right difference, 0.02 = 2% */ asym: number;
}
export const FACE0: FaceLook = { eye: 1.08, jaw: 1, nose: 1, lips: 1, brow: 1, cheek: 1, asym: 0.02 };
/** The landmarks the shader also reads (material.ts uEyeA, uEyeB): one source for mesh and paint. */
export const FACE = { eyeX: 0.031, eyeW: 0.0138, hu: 0.0058, hl: 0.004, tilt: 0.0012, mouthY: -0.0758, lipHalf: 0.0255, browY: 0.0195, eyeR: 0.012, eyeLine: 0.075 };

// y, half width, front depth, back depth, squareness
const SECT = [
  [0.108, 0.02, 0.026, 0.03, 2], [0.1, 0.04, 0.05, 0.054, 2], [0.086, 0.056, 0.07, 0.074, 2.1], [0.066, 0.066, 0.084, 0.09, 2.2], [0.044, 0.0715, 0.0895, 0.097, 2.25],
  [0.022, 0.074, 0.091, 0.1, 2.25], [0, 0.074, 0.0885, 0.098, 2.2], [-0.02, 0.073, 0.088, 0.092, 2.15], [-0.04, 0.069, 0.0885, 0.085, 2.05], [-0.06, 0.063, 0.0885, 0.075, 1.95],
  [-0.075, 0.057, 0.0875, 0.068, 1.9], [-0.09, 0.049, 0.084, 0.06, 1.85], [-0.1, 0.04, 0.078, 0.052, 1.85], [-0.108, 0.03, 0.066, 0.045, 1.9], [-0.115, 0.024, 0.046, 0.04, 2],
];
const NOSE = [[0.014, 0.001, 0.0065], [0.002, 0.0055, 0.0068], [-0.016, 0.0125, 0.0078], [-0.032, 0.021, 0.0098], [-0.042, 0.0265, 0.0122], [-0.047, 0.024, 0.0128], [-0.052, 0.013, 0.0115], [-0.056, 0.004, 0.01], [-0.06, 0, 0.009]];

export class Face {
  readonly eye: [V3, V3];
  constructor(readonly f: FaceLook) {
    const z = this.z(FACE.eyeX, 0, false);
    this.eye = [v3(FACE.eyeX, 0, z - 0.0102), v3(-FACE.eyeX, 0, z - 0.0102)];
  }
  sect(y: number): { W: number; Zf: number; Zb: number; e: number } {
    const r = samp(SECT, clamp(y, -0.115, 0.108)); const jaw = lerp(1, this.f.jaw, sm(-0.02, -0.09, y));
    return { W: r[1] * jaw, Zf: r[2], Zb: r[3], e: 2 / r[4] };
  }
  /** upper and lower lid edge at dx from the eye centre; `out` is +1 toward the temple */
  lid(dx: number, out: number): [number, number] {
    const w = FACE.eyeW * this.f.eye, q = clamp(1 - (dx / w) ** 2, 0, 1), t = FACE.tilt * (dx / w) * out;
    return [FACE.hu * this.f.eye * q ** 0.8 + t, -FACE.hl * this.f.eye * q ** 0.65 + t];
  }
  /** forward relief of the face at (x, y), metres */
  relief(x: number, y: number): number {
    const f = this.f, ax = Math.abs(x) * (1 + (x > 0 ? f.asym : -f.asym)); let d = 0;
    d += 0.0042 * f.brow * G(y, 0.021, 0.0085) * sm(0.003, 0.013, ax) * (1 - sm(0.044, 0.064, ax)) + 0.002 * G(y, 0.024, 0.01) * G(ax, 0, 0.012);
    d -= 0.0105 * G(ax, FACE.eyeX, 0.0175) * G(y, 0.001, 0.0125);
    d -= 0.004 * G(ax, 0.058, 0.014) * G(y, 0.004, 0.02);                       // the temple side of the socket
    const n = samp(NOSE, clamp(y, -0.06, 0.014)); d += n[1] * f.nose * Math.exp(-Math.pow(ax / n[2], 2.4));
    d += 0.0058 * G(ax, 0.0138, 0.0058) * G(y, -0.0465, 0.0058);                 // the wings of the nose
    d -= 0.0022 * G(ax, 0.022, 0.006) * G(y, -0.05, 0.008);                      // the crease beside them
    d += 0.004 * f.cheek * G(ax, 0.05, 0.019) * G(y, -0.017, 0.016) + 0.0028 * G(ax, 0.031, 0.016) * G(y, -0.04, 0.015);
    d -= 0.0026 * G(ax, 0.045, 0.014) * G(y, -0.062, 0.02);                      // the hollow under the cheekbone
    d += 0.0042 * G(x, 0, 0.027) * G(y, -0.071, 0.018);                          // the teeth behind the lips
    const lw = 1 - sm(0.011, 0.027, ax), my = FACE.mouthY + 0.0012 * (1 - clamp(1 - (x / FACE.lipHalf) ** 2, 0, 1));
    d += 0.0032 * f.lips * G(y, my + 0.0052, 0.0042) * lw - 0.0012 * G(x, 0, 0.004) * G(y, -0.063, 0.006);
    d += 0.0038 * f.lips * G(y, my - 0.0058, 0.0046) * (1 - sm(0.009, 0.025, ax));
    d -= 0.0032 * G(y, my, 0.0017) * (1 - sm(0.016, 0.03, ax)) + 0.002 * G(ax, 0.0265, 0.005) * G(y, my, 0.005);
    d -= 0.003 * G(y, -0.0905, 0.005) * G(x, 0, 0.02);
    d += 0.005 * G(y, -0.102, 0.0085) * G(x, 0, 0.017);
    return d;
  }
  /** the face surface in front of the head; `lids` lays the skin round each eye on the lid sphere */
  z(x: number, y: number, lids = true): number {
    const s = this.sect(y), sn = clamp(Math.abs(x) / s.W, 0, 1), sinT = sn ** (1 / s.e), cosT = Math.sqrt(Math.max(0, 1 - sinT * sinT));
    let z = s.Zf * cosT ** s.e + this.relief(x, y) * sm(0.1, 0.45, cosT);
    if (lids) {
      const side = x > 0 ? 0 : 1, E = this.eye[side], dx = x - E.x, dy = y - E.y, w = FACE.eyeW * this.f.eye;
      const rho = Math.hypot(dx / (w * 1.18), dy / 0.0098), RL = FACE.eyeR + 0.0013, r2 = RL * RL - dx * dx - dy * dy;
      if (rho < 1.9 && r2 > 0) z = lerp(z, E.z + Math.sqrt(r2), 1 - sm(1.0, 1.9, rho));
    }
    return z;
  }
}

export interface HeadSpec { skin: RGB; hair: RGB; iris: RGB; hood: boolean; detail: number }

/** Builds the head, eyes and side locks round `origin` (the eye line, in body space). */
export function buildHead(B: MeshB, S: Skel, F: Face, o: HeadSpec, origin: V3): void {
  const head = S.i('head'), det = o.detail;
  const nf = det >= 1 ? 15 : 9, nb = det >= 1 ? 17 : 11, stepF = (48 / nf) * Math.PI / 180;
  // columns: k = -nf..nf across the face, then round the back
  const ang: number[] = []; for (let k = -nf; k <= nf; k++) ang.push(k * stepF);
  for (let k = 1; k <= nb; k++) ang.push(nf * stepF + (k / (nb + 1)) * (Math.PI * 2 - 2 * nf * stepF));
  const NC = ang.length, col = (k: number) => k + nf;
  const ysFull = [0.105, 0.095, 0.08, 0.065, 0.05, 0.038, 0.028, 0.0205, 0.0135, 0.007, 0, -0.007, -0.0135, -0.021, -0.029, -0.036, -0.042, -0.047, -0.0515, -0.056, -0.061, -0.066, -0.07, -0.073, -0.075, -0.0766, -0.079, -0.082, -0.0855, -0.0895, -0.094, -0.099, -0.104, -0.109, -0.114];
  const ys = det >= 1 ? ysFull : ysFull.filter((y, i) => (y <= 0.0135 && y >= -0.0135) || i % 2 === 0 || (y < -0.068 && y > -0.084));
  const jt = ys.indexOf(0.0135), jb = ys.indexOf(-0.0135);
  const w = FACE.eyeW * F.f.eye;
  // the eye blocks: columns whose x at the eye line bracket the opening
  const xAt = (k: number) => { const s = F.sect(0); return s.W * Math.sign(Math.sin(ang[col(k)])) * Math.abs(Math.sin(ang[col(k)])) ** s.e; };
  let k0 = 1, k1 = nf; while (xAt(k0 + 1) < FACE.eyeX - w - 0.005) k0++; while (xAt(k1 - 1) > FACE.eyeX + w + 0.006) k1--;
  const inBlock = (k: number, j: number) => j > jt && j < jb && Math.abs(k) > k0 && Math.abs(k) < k1;
  const hairline = (a: number) => { const aa = Math.abs(a > Math.PI ? a - Math.PI * 2 : a); return 0.064 - 0.05 * sm(0.5, 1.3, aa) - 0.09 * sm(1.3, 2.2, aa); };
  const vert = (x: number, y: number, z: number, front: boolean, a: number): number => {
    const hl = hairline(a), h = sm(hl - 0.004, hl + 0.007, y), d = o.hood ? clamp(sm(0.118, 0.02, z) * 0.6 + sm(-0.03, 0.09, y) * 0.4, 0, 1) : 0;
    const c: RGB = [lerp(o.skin[0], o.hair[0], h), lerp(o.skin[1], o.hair[1], h), lerp(o.skin[2], o.hair[2], h)];
    return B.v(v3(origin.x + x, origin.y + y, origin.z + z + (h > 0.5 ? 0.003 : 0)), w1(head), { c, m: MAT.skin, ao: 1 - 0.5 * d, hood: d, fx: x, fy: front && h < 0.3 ? y : -1 });
  };
  const grid: number[][] = [];
  for (let j = 0; j < ys.length; j++) {
    const y = ys[j], s = F.sect(y), row: number[] = [];
    for (let i = 0; i < NC; i++) {
      const k = i - nf; if (i <= 2 * nf && inBlock(k, j)) { row.push(-1); continue; }
      const a = ang[i], sa = Math.sin(a), ca = Math.cos(a), x = s.W * Math.sign(sa) * Math.abs(sa) ** s.e;
      row.push(vert(x, y, ca > 0 ? F.z(x, y) : -s.Zb * Math.abs(ca) ** s.e, ca > -0.1, a));
    }
    grid.push(row);
  }
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < NC; i++) {
    const i2 = (i + 1) % NC, a = grid[j][i], b = grid[j][i2], c = grid[j + 1][i], d = grid[j + 1][i2];
    if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    // columns run toward +x (the viewer's right), rows run down: seen from the front a, c, b is counter-clockwise
    B.quad(a, c, b, d);
  }
  B.cap(grid[0], v3(origin.x, origin.y + 0.111, origin.z - 0.004), w1(head), v3(0, 1, 0), { c: o.hair, m: MAT.skin, ao: 0.6 });
  B.cap(grid[ys.length - 1], v3(origin.x, origin.y - 0.119, origin.z), w1(head), v3(0, -1, 0), { c: o.skin, m: MAT.skin, ao: 0.5 });

  for (const side of [0, 1]) {
    const sg = side ? -1 : 1, E = F.eye[side], lid = S.i(side ? 'lidR' : 'lidL'), eyeB = S.i(side ? 'eyeR' : 'eyeL');
    const ka = side ? -k1 : k0, kb = side ? -k0 : k1;
    // the block's edge, counter-clockwise seen from the front
    const per: number[] = [];
    for (let k = ka; k <= kb; k++) per.push(grid[jb][col(k)]);
    for (let j = jb - 1; j >= jt; j--) per.push(grid[j][col(kb)]);
    for (let k = kb - 1; k >= ka; k--) per.push(grid[jt][col(k)]);
    for (let j = jt + 1; j < jb; j++) per.push(grid[j][col(ka)]);
    const P = per.length, K = 3, rings: number[][] = [], tmp = v3();
    const edge = (i: number): [number, number] => {
      B.p(per[i], tmp); const px = tmp.x - origin.x - E.x, py = tmp.y - origin.y - E.y;
      const al = Math.atan2(py / 0.0135, px / 0.021), dx = w * Math.cos(al), [yu, yl] = F.lid(dx, sg);
      return [dx, Math.sin(al) >= 0 ? yu : yl];
    };
    for (let r = -1; r < K; r++) {
      const ring: number[] = [];
      for (let i = 0; i < P; i++) {
        const [ex, ey] = edge(i); B.p(per[i], tmp); const px = tmp.x - origin.x - E.x, py = tmp.y - origin.y - E.y;
        let dx: number, dy: number, z: number; const up = ey > 0.0002 + FACE.tilt * (ex / w) * sg;
        if (r < 0) { dx = ex * 0.95; dy = ey * 0.9; z = E.z + Math.sqrt(Math.max(1e-8, (FACE.eyeR + 0.0002) ** 2 - dx * dx - dy * dy)); }
        else { const t = (r / K) ** 1.25; dx = lerp(ex, px, t); dy = lerp(ey, py, t); z = F.z(E.x + dx, E.y + dy); }
        const lw = !up ? 0 : r <= 0 ? 1 : r === 1 ? 0.62 : 0.26, x = E.x + dx, y = E.y + dy, d = o.hood ? clamp(sm(0.118, 0.02, z) * 0.6 + sm(-0.03, 0.09, y) * 0.4, 0, 1) : 0;
        ring.push(B.v(v3(origin.x + x, origin.y + y, origin.z + z), wmix([lid, lw], [head, 1 - lw]), { c: r < 0 ? mul(o.skin, 0.62) : o.skin, m: MAT.skin, ao: (r < 0 ? 0.55 : 1) * (1 - 0.5 * d), hood: d, fx: x, fy: y }));
      }
      rings.push(ring);
    }
    rings.push(per);
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < P; i++) { const i2 = (i + 1) % P; B.quad(rings[r][i2], rings[r][i], rings[r + 1][i2], rings[r + 1][i]); }
    // the ball: rings round the gaze axis, coloured pupil, iris, limbal ring, white
    const al = [5, 9, 11, 15, 20, 25, 28, 30.5, 36, 46, 60, 78, 96].map((d) => d * Math.PI / 180), NS = det >= 1 ? 14 : 10, eo = v3(origin.x + E.x, origin.y + E.y, origin.z + E.z);
    const white: RGB = [0.6, 0.57, 0.53], pupil: RGB = [0.008, 0.008, 0.01];
    const ball = al.map((a, ri) => {
      const pts: V3[] = [], rr = FACE.eyeR + (a < 0.52 ? 0.0007 * (1 - (a / 0.52) ** 2) : 0);
      for (let i = 0; i < NS; i++) { const b = (i / NS) * Math.PI * 2; pts.push(v3(eo.x + rr * Math.sin(a) * Math.cos(b), eo.y + rr * Math.sin(a) * Math.sin(b), eo.z + rr * Math.cos(a))); }
      return B.ring(pts, w1(eyeB), (p, i) => {
        const c: RGB = ri <= 1 ? pupil : ri <= 5 ? mul(o.iris, (ri === 2 ? 1.5 : 1.15) * (0.75 + 0.5 * hash3(i, ri, side))) : ri === 6 ? mul(o.iris, 0.45) : ri === 7 ? mul(white, 0.8) : mul(white, 1 - 0.3 * sm(0.8, 1.6, a));
        return { c, m: MAT.eye, ao: o.hood ? 0.75 : 1, hood: o.hood ? 0.35 : 0, fx: p.x - origin.x, fy: p.y - origin.y };
      });
    });
    B.loft(ball);
    B.cap(ball[0], v3(eo.x, eo.y, eo.z + FACE.eyeR + 0.0007), w1(eyeB), v3(0, 0, 1), { c: pupil, m: MAT.eye, fx: E.x, fy: 0 });
  }
  // hair that shows inside the hood: two locks down each cheek
  for (const sg of [1, -1]) for (const [x0, z0, len, r, ph] of [[0.066, 0.05, 0.15, 0.011, 0], [0.071, 0.028, 0.19, 0.012, 2.1], [0.058, 0.066, 0.1, 0.008, 4.2]]) {
    const path: V3[] = [];
    for (let i = 0; i <= 7; i++) { const t = i / 7; path.push(v3(origin.x + sg * (x0 + 0.004 * Math.sin(t * 5 + ph) - 0.006 * t * t), origin.y + 0.05 - len * t, origin.z + z0 + 0.006 * Math.sin(t * 4 + ph * 2) + 0.012 * t)); }
    B.tube(path, (t) => [r * (1 - 0.75 * t * t) * 0.55, r * (1 - 0.75 * t * t)], 5, w1(head), { up: v3(sg, 0, 0.3), caps: true, of: { c: o.hair, m: MAT.hair, ao: 0.8, hood: o.hood ? 0.4 : 0 } });
  }
}
