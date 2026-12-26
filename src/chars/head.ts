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
export const FACE = { eyeX: 0.031, eyeW: 0.013, hu: 0.0052, hl: 0.0042, tilt: 0.00085, mouthY: -0.0758, lipHalf: 0.0255, browY: 0.0175, eyeR: 0.012, eyeLine: 0.075 };

// y, half width, front depth, back depth, squareness
const SECT = [
  [0.108, 0.02, 0.026, 0.03, 2], [0.1, 0.04, 0.05, 0.054, 2], [0.086, 0.056, 0.07, 0.074, 2.1], [0.066, 0.066, 0.084, 0.09, 2.2], [0.044, 0.0715, 0.0895, 0.097, 2.25],
  [0.022, 0.074, 0.091, 0.1, 2.25], [0, 0.074, 0.0885, 0.098, 2.2], [-0.02, 0.073, 0.088, 0.092, 2.15], [-0.04, 0.069, 0.0885, 0.085, 2.05], [-0.06, 0.061, 0.0885, 0.075, 1.95],
  [-0.075, 0.055, 0.0875, 0.068, 1.9], [-0.09, 0.0465, 0.084, 0.06, 1.85], [-0.1, 0.0375, 0.078, 0.052, 1.85], [-0.108, 0.030, 0.069, 0.045, 1.9], [-0.115, 0.017, 0.051, 0.04, 2],
];
const NOSE = [[0.014, 0.001, 0.0055], [0.002, 0.0048, 0.0056], [-0.016, 0.0112, 0.0064], [-0.031, 0.0195, 0.0082], [-0.041, 0.0258, 0.0112], [-0.046, 0.0238, 0.0122], [-0.051, 0.013, 0.0112], [-0.055, 0.004, 0.01], [-0.06, 0, 0.009]];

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
    return [FACE.hu * this.f.eye * q ** 0.62 + t, -FACE.hl * this.f.eye * q ** 0.55 + t];   // (fuller toward the corners: at 0.8 the opening was a slit for a third of its width)
  }
  /** forward relief of the face at (x, y), metres */
  relief(x: number, y: number): number {
    const f = this.f, ax = Math.abs(x) * (1 + (x > 0 ? f.asym : -f.asym)); let d = 0;
    d += 0.0062 * f.brow * G(y, 0.0205, 0.0072) * sm(0.003, 0.013, ax) * (1 - sm(0.044, 0.064, ax)) + 0.002 * G(y, 0.024, 0.01) * G(ax, 0, 0.012);
    d -= 0.0116 * G(ax, FACE.eyeX, 0.0175) * G(y, 0.0005, 0.0118) + 0.003 * G(ax, 0.0135, 0.006) * G(y, 0.002, 0.012);
    d += .0026 * G(ax, FACE.eyeX, .014) * G(y, -.011, .0038);
    d -= .0014 * G(ax, FACE.eyeX, .013) * G(y, -.014, .003);
    d -= 0.004 * G(ax, 0.058, 0.014) * G(y, 0.004, 0.02);                       // the temple side of the socket
    const n = samp(NOSE, clamp(y, -0.06, 0.014)); d += n[1] * f.nose * Math.exp(-Math.pow(ax / n[2], 2.05));
    d += 0.0068 * G(ax, 0.0142, 0.0052) * G(y, -0.0462, 0.0056);                 // the wings of the nose
    d -= .004 * G(ax,.0095,.0036) * G(y,-.053,.0028);
    d += .0017 * G(ax,.0048,.0026) * G(y,-.064,.006);
    d -= 0.0022 * G(ax, 0.022, 0.006) * G(y, -0.05, 0.008);                      // the crease beside them
    d += 0.0056 * f.cheek * G(ax, 0.051, 0.017) * G(y, -0.018, 0.013) + 0.0028 * G(ax, 0.031, 0.016) * G(y, -0.04, 0.015);
    d -= 0.0035 * G(ax, 0.047, 0.014) * G(y, -0.058, 0.02);
    d -= .0018 * G(ax,.021-.3*(y+.05),.0027) * G(y,-.064,.014);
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
      const E = this.eye[x > 0 ? 0 : 1], dx = x - E.x, dy = y - E.y;
      // Continue the curve into the socket instead of dropping off the
      // sphere at its tangent. The inner canthus sits in the nose plane.
      const r = Math.hypot(dx, dy);
      if (r < .023) {
        const globe = E.z + .0141 - 32 * r * r;
        const fold = .00065 * G(dy, .009, .0023) * G(dx, .001, .013);
        z = lerp(z, globe - fold, 1 - sm(.007, .021, r));
      }
    }
    return z;
  }
}

/** How a bare head wears its hair. crop: short all round. shag: a fringe and hair over the ears to the collar.
 *  tied: drawn back to a tail. long: down the back, a lock before each shoulder. thin: a receded, close crop. */
export type HairStyle = 'crop' | 'shag' | 'tied' | 'long' | 'thin';
export interface HeadSpec { /** how far a long beard is carried forward as it hangs, to lie on a deep chest */ beardOut?: number; skin: RGB; hair: RGB; iris: RGB; hood: boolean; detail: number; pointed?: boolean; /** hair for a bare head */ style?: HairStyle; /** 0 none, 0.3 short, 1 to the chest */ beard?: number }
// thickness, the edge's height at the brow, over the ear and at the nape, how ragged the edge is, the height below which it hangs instead of following the skull
const HAIRS: Record<HairStyle, [number, number, number, number, number, number]> = {
  crop: [0.011, 0.06, -0.024, -0.064, 0.005, -0.07],
  shag: [0.015, 0.04, -0.052, -0.09, 0.012, -0.012],
  tied: [0.009, 0.064, -0.022, -0.05, 0.003, -0.07],
  long: [0.012, 0.062, -0.058, -0.105, 0.006, -0.012],
  thin: [0.0055, 0.086, -0.02, -0.06, 0.004, -0.07],
};

/** The hair of a bare head: a shell that stands off the skull from the hairline to the nape, turned under at
 *  its edge so it has a thickness, then whatever the style adds. */
function buildHair(B: MeshB, S: Skel, F: Face, o: HeadSpec, origin: V3, style: HairStyle): void {
  const head = S.i('head'), chest = S.i('chest'), [T, front, side, back, chop, hang] = HAIRS[style];
  const NA = o.detail >= 1 ? 38 : 18, NT = o.detail >= 1 ? 9 : 6, seed = o.hair[0] * 91.7 + F.f.jaw * 37.1 + F.f.nose * 13.3;
  const n1 = (a: number, u: number): number => Math.sin(a * 5 + seed + u * 3) * 0.6 + Math.sin(a * 11 + seed * 2.3 + u * 7) * 0.4;
  const pt = (a: number, y: number, off: number, yq: number): V3 => {
    const q = F.sect(yq), sa = Math.sin(a), ca = Math.cos(a);
    return v3(origin.x + (q.W + off) * Math.sign(sa) * Math.abs(sa) ** q.e, origin.y + y + off * sm(0.04, 0.1, y), origin.z + (ca >= 0 ? (q.Zf + off) * ca ** q.e : -(q.Zb + off) * (-ca) ** q.e));
  };
  const rows: number[][] = []; for (let j = 0; j <= NT + 1; j++) rows.push([]);
  for (let i = 0; i < NA; i++) {
    const a = (i / NA) * Math.PI * 2, aa = a > Math.PI ? Math.PI * 2 - a : a, fr = 1 - sm(0.6, 1.0, aa);
    const t0 = style === 'shag' || style === 'long' ? 0.73 : 0.84;
    const e = (aa < 1.4 ? lerp(front + 0.005 * Math.cos(aa * 3.4) + 0.004 * Math.sin(a * 2 + seed), side, sm(t0, t0 + 0.34, aa)) : lerp(side, back, sm(1.45, 2.5, aa))) + chop * ((i % 2 ? 0.6 : -0.4) * (1 - fr) + (0.5 + 0.4 * fr) * Math.sin(i * 1.3 + seed) + 0.3 * fr * Math.sin(i * 0.57 + seed * 3)) * (style === 'shag' ? 1 : 1 - 0.6 * fr);
    for (let j = 0; j <= NT; j++) {
      const u = j / NT, y = 0.1 - (0.1 - e) * u ** 1.4;
      const vol = (1 - (0.45 + (style === 'shag' ? 0 : 0.47 * fr)) * sm(0.6, 1, u)) * (1 + 0.14 * n1(a, u));
      rows[j].push(B.v(pt(a, y, T * vol, Math.max(y, hang)), w1(head), { c: mul(o.hair, 0.84 + 0.2 * (0.5 + 0.5 * n1(a * 1.7, u + 2)) + 0.1 * u), m: MAT.hair, ao: 1 - 0.3 * sm(0.6, 1, u), fx: j === NT ? 0.74 : j === NT - 1 ? 0.3 : 0 }));
    }
    { const lip = style === 'shag' ? 1 : 1 - fr; rows[NT + 1].push(B.v(pt(a, e + 0.005, 0.0008, e + 0.005), w1(head), { c: mul(o.hair, 0.9 - 0.4 * lip), m: MAT.hair, ao: 0.95 - 0.5 * lip, fx: 0.8 })); }
  }
  B.loft(rows);
  B.cap(rows[0], v3(origin.x, origin.y + 0.111 + T, origin.z - 0.004), w1(head), v3(0, 1, 0), { c: mul(o.hair, 0.9), m: MAT.hair });
  // Shorter wisps turn into the temple. They meet the opaque hair mass
  // well below the crown so the silhouette stays continuous in profile.
  if (o.detail >= 1) for (const sign of [-1,1]) {
    for (let j=0; j<5; j++) {
      const u = j/5, wave = n1(sign*j,.38);
      const locks = [];
      for (let k=0; k<7; k++) {
        const t=k/6, a=sign*(.26+.86*u+.39*t+.09*wave);
        const y = front + .021 - .059*u*u - (.014+.018*u)*t + .006*Math.sin(t*4+wave);
        locks.push(pt(a,y,T*(.58+.36*Math.sin(Math.PI*t)-.55*t*t)+.0005,y));
      }
      B.tube(locks,t=>[.0021*(1-.92*t*t), .0035*(1-.9*t*t)],4,w1(head),
        {up:v3(sign,.21,1),of:{m:MAT.hair,c:mul(o.hair,.89+.36*wave),ao:.86}});
    }
  }
  if (style === 'tied') {
    // a tail from the back of the crown, bound once
    const path: V3[] = [], zb = F.sect(0.03).Zb;
    for (let i = 0; i <= 8; i++) { const t = i / 8; path.push(v3(origin.x + 0.004 * Math.sin(t * 4 + seed), origin.y + 0.03 - 0.17 * t, origin.z - zb - 0.004 - 0.024 * Math.sin(Math.min(1, t * 1.5) * Math.PI) + 0.02 * t)); }
    B.tube(path, (t) => { const r = (0.026 - 0.015 * t * t) * (1 - 0.32 * G(t, 0.13, 0.05)) * (1 - 0.5 * sm(0.85, 1, t)); return [r * 1.2, r * 0.85]; }, 10, (_p, i) => (i < 3 ? w1(head) : wmix([head, 1 - sm(2, 8, i)], [chest, sm(2, 8, i)])), { up: v3(1, 0, 0), caps: true, of: (_p, i) => (i === 1 ? { c: [0.1, 0.06, 0.035] as RGB, m: MAT.leather } : { c: mul(o.hair, 0.86 + 0.03 * i), m: MAT.hair, ao: 0.85 }) });
  }
  if (style === 'long') {
    // the fall down the back: a flat mass from the nape to the shoulder blades
    const path: V3[] = [];
    for (let i = 0; i <= 9; i++) { const t = i / 9; path.push(v3(origin.x, origin.y - 0.005 - 0.31 * t, origin.z + lerp(-0.07, -0.132, sm(0, 0.8, t) ** 0.7))); }
    B.tube(path, (t) => [0.088 * (1 - 0.3 * t * t) * (1 + 0.04 * Math.sin(t * 9 + seed)) * (0.25 + 0.75 * sm(0, 0.3, t)), (0.024 - 0.012 * t) * (1 - 0.6 * sm(0.85, 1, t)) * (0.3 + 0.7 * sm(0, 0.25, t))], 14, (_p, i) => wmix([head, 1 - sm(2, 7, i)], [chest, sm(2, 7, i)]), { up: v3(1, 0, 0), caps: true, of: (q) => ({ c: mul(o.hair, 0.82 + 0.2 * (0.5 + 0.5 * Math.sin(q.x * 160 + seed))), m: MAT.hair, ao: 0.85 }) });
  }
}

/** A beard from ear to ear under the mouth, a moustache, and for a long one the mass that hangs from the chin. */
function buildBeard(B: MeshB, S: Skel, F: Face, o: HeadSpec, origin: V3, len: number): void {
  // Carry each cheek column down to the tip. A separate tuft capped
  // against the jaw left a bright ledge across both cheeks in profile.
  const near = o.detail >= 1;
  const head = S.i('head'), NB = near ? 16 : 10, NR = near ? 5 : 4, A = 1.32, seed = o.hair[0] * 57.3 + F.f.jaw * 21.7;
  const col = (k: number): RGB => mul(o.hair, 0.95 + 0.3 * k);
  const L = .003 + .17 * len ** 1.5, n = len > .45 ? 7 : 5;
  const width = .035 + .012*len, depth = .024 + .010*len;
  const rows: number[][] = [], back: number[][] = [];
  for (let j = 0; j <= NR+n; j++) {
    const v = Math.min(1,j / NR), t = Math.max(0,(j-NR) / n), row: number[] = [];
    const taper = 1 - .94*t**(len > .45 ? 1.38 : 2.1);
    const centre = lerp(.056, .05 + .04*len, t) + (o.beardOut ?? 0) * sm(0, .55, t);
    const move = sm(.37,1,v);
    for (let i = 0; i <= NB; i++) {
      const u = 2*i/NB - 1, a = u*A, aa = Math.abs(a);
      const top = lerp(-.084, -.03, sm(.3, 1.26, aa) ** 2.3) - .004*G(aa,.42,.12);
      const y = lerp(top,-.109,v) - L*t;
      const q = F.sect(y), sa = Math.sin(a), ca = Math.cos(a), x = q.W * Math.sign(sa) * Math.abs(sa) ** q.e;
      const off = (.0012+(.005+.005*len)*sm(0,.66,v))*(1-.6*sm(.95,1.3,aa));
      const wave = 1 + .06*Math.sin(a*15+v*2+t*5+seed);
      const X = lerp(x+sa*off, width*taper*Math.sin(1.65*u)*wave, move);
      const Z = lerp(F.z(x,y,false)+ca*off, centre+depth*taper*Math.cos(1.65*u)*wave, move);
      const edge = sm(0,.36,v) * (1-.82*sm(1.04,1.32,aa)*(1-move));
      const hc = col(.5+.5*Math.sin(a*12+seed+t));
      row.push(B.v(v3(origin.x+X,origin.y+y,origin.z+Z),w1(head),
        {c:hc,m:MAT.hair,ao:.89-.16*v,fx:(1-edge)*.93}));
    }
    rows.push(row);
    if(j>=NR-2){
      // Turn the visible sideburn under the jaw before it reaches the
      // throat. Sink the first return into the head, then open the arc.
      const edge = B.p(row[NB]);
      const join = sm(NR-2,NR+1,j);
      const rear=[row[NB]];
      for(let i=1; i<6; i++){
        const a=1.65+(Math.PI-1.65)*i/3;
        const rw=lerp(.64,1,join)*(edge.x-origin.x);
        rear.push(B.v(v3(origin.x+rw*Math.sin(a),edge.y,
          lerp(origin.z+.002,origin.z+centre+depth*taper*Math.cos(a),join)),
          w1(head),{m:MAT.hair,c:col(.4),ao:.74}));
      }
      rear.push(row[0]);back.push(rear);
    }
  }
  for(const surface of [rows,back]) for(let j=1; j<surface.length; j++){
    const hi=surface[j-1],lo=surface[j];
    for(let i=0;i<hi.length-1;i++) B.quad(hi[i],lo[i],hi[i+1],lo[i+1]);
  }
  const rim = rows[NR+n].concat(back[back.length-1].slice(1,-1));
  B.cap(rim,v3(origin.x,origin.y-.111-L,origin.z+.05+.04*len+(o.beardOut??0)),
    w1(head),v3(0,-1,0),{m:MAT.hair,c:col(.25)});
  if(near) for(let j=0; j<7; j++) {
    const v = hash3(j,seed,2), a = (j-3)*.39;
    const start = 1+(j%3);
    const strands = rows.slice(start).map((row,i)=>{
      const t = i/(rows.length-start-1), p = B.p(row[2+j*2]);
      const lift = -.002 + .0035*sm(0,.45,t);
      return p.add(v3(Math.sin(a)*lift+.0015*Math.sin(5*t+j),t*t*L*(.032-.048*v),Math.cos(a)*lift));
    });
    B.tube(strands,t=>{
      const k=.13+.87*Math.sin(Math.PI*t)**.82;
      return [.0034*k,.0055*k];
    },4,w1(head),{up:v3(0,0,1),caps:true,of:{m:MAT.hair,c:col(v),ao:.9}});
  }
  // the moustache: a lock each way from under the nose, past the corner of the mouth
  for (const sg of [1, -1]) {
    const path: V3[] = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5, x = sg * (0.003 + 0.033 * t), y = -0.0625 - 0.003 * t - (0.012 + 0.012 * len) * t * t; path.push(v3(origin.x + x, origin.y + y, origin.z + F.z(x, y, false) + 0.0035)); }
    B.tube(path, (t) => [0.0062 * (1 - 0.55 * t), 0.0052 * (1 - 0.55 * t)], 6, w1(head), { up: v3(0, 1, 0), caps: true, of: { c: col(0.6), m: MAT.hair, ao: 0.9 } });
  }
}

/** Builds the head, eyes and side locks round `origin` (the eye line, in body space). */
export function buildHead(B: MeshB, S: Skel, F: Face, o: HeadSpec, origin: V3): void {
  const head = S.i('head'), det = o.detail;
  const nf = det >= 1 ? 19 : 9, nb = det >= 1 ? 16 : 10, stepF = (48 / nf) * Math.PI / 180;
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
  const hairline = (a: number) => {
    const aa = Math.abs(a > Math.PI ? a - Math.PI * 2 : a);
    const [,fr, side, back] = HAIRS[o.style ?? 'crop'];
    return lerp(lerp(fr + .005 * Math.cos(4*a), side, sm(.84, 1.34, aa)), back, sm(1.5, 2.55, aa));
  };
  const vert = (x: number, y: number, z: number, front: boolean, a: number): number => {
    const hl = hairline(a), h = sm(hl - 0.004, hl + 0.007, y), d = o.hood ? clamp(sm(0.118, 0.02, z) * 0.6 + sm(-0.03, 0.09, y) * 0.4, 0, 1) : 0;
    const c: RGB = [lerp(o.skin[0], o.hair[0], h), lerp(o.skin[1], o.hair[1], h), lerp(o.skin[2], o.hair[2], h)];
    return B.v(v3(origin.x + x, origin.y + y, origin.z + z), w1(head), { c, m: MAT.skin, ao: 1 - 0.5 * d, hood: d, fx: x, fy: front ? y : -1 });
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
  const lip = ys.indexOf(-.075);
  const corners = det >= 1 ? 9 : 4;
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < NC; i++) {
    const i2 = (i + 1) % NC, a = grid[j][i], b = grid[j][i2], c = grid[j + 1][i], d = grid[j + 1][i2];
    if (a < 0 || b < 0 || c < 0 || d < 0) continue;
    if (j===lip && i>=nf-corners && i<nf+corners) continue;
    // columns run toward +x (the viewer's right), rows run down: seen from the front a, c, b is counter-clockwise
    B.quad(a, c, b, d);
  }
  // Turn the lip edges inwards around a recessed mouth. The inner surface
  // stretches with the lower lip. A fixed tooth arc sits just under the top one.
  const lining: number[][] = [];
  for (const [row,dip,depth,colour] of [[lip,0,0,0x632b27],[lip,.0005,.003,0x481311],
    [lip,0,.008,0x1f0907],[lip+1,0,.008,0x280b09],[lip+1,0,.003,0x63221f],[lip+1,0,0,0x793831]]) {
    const ring:number[]=[];
    for(let i=nf-corners;i<=nf+corners;i++) {
      const p=B.p(grid[row][i]), x=p.x-origin.x, y=p.y-origin.y;
      p.z-=depth; p.y-=dip;
      // Positive fy distinguishes mouth lining from painted skin.
      ring.push(B.v(p,w1(head),{c:rgb(colour),m:MAT.skin,fx:x,fy:row===lip ? .2 : .3,ao:.72}));
    }
    lining.push(ring);
  }
  for(let j=1;j<lining.length;j++)for(let i=0;i<2*corners;i++)
    B.quad(lining[j-1][i],lining[j][i],lining[j-1][i+1],lining[j][i+1]);
  const teeth:number[][]=[];
  for(const y of [-.074,-.0787]){
    const row:number[]=[];
    for(let i=-8;i<=8;i++){
      const x=i*.0024, k=1-(x/.021)**2;
      row.push(B.v(v3(origin.x+x,origin.y+y+.001*(1-k),origin.z+F.z(x,FACE.mouthY)-.0047),
        w1(head),{c:mul(rgb(0xbda38c),(.44+.52*k)*(i%3===0?.83:1)),m:MAT.skin,ao:.54}));
    }
    teeth.push(row);
  }
  for(let i=0;i<16;i++) B.quad(teeth[0][i],teeth[1][i],teeth[0][i+1],teeth[1][i+1]);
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
        if (r < 0) { dx = ex * 0.95; dy = ey * 0.9; z = F.z(E.x+dx,dy) - .0014; }
        else { const t = (r / K) ** 1.25; dx = lerp(ex, px, t); dy = lerp(ey, py, t); z = F.z(E.x + dx, E.y + dy); }
        // Pin both corners. The moving rim meets the lower lid over the whole arc.
        const [top,bottom] = F.lid(ex,sg);
        const lw = !up ? 0 : (top-bottom)/(.0094*F.f.eye) * (r <= 0 ? 1 : r === 1 ? .73 : .4);
        const x = E.x + dx, y = E.y + dy, d = o.hood ? clamp(sm(0.118, 0.02, z) * 0.6 + sm(-0.03, 0.09, y) * 0.4, 0, 1) : 0;
        ring.push(B.v(v3(origin.x + x, origin.y + y, origin.z + z), wmix([lid, lw], [head, 1 - lw]), { c: r < 0 ? mul(o.skin, 0.62) : o.skin, m: MAT.skin, ao: (r < 0 ? 0.55 : 1) * (1 - 0.5 * d), hood: d, fx: x, fy: y }));
      }
      rings.push(ring);
    }
    rings.push(per);
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < P; i++) { const i2 = (i + 1) % P; B.quad(rings[r][i2], rings[r][i], rings[r + 1][i2], rings[r + 1][i]); }
    // the corners: past the ball's own width there is nothing behind the lids, and the wood showed through. A
    // dark wet fan from the inner rim to a point inside the ball closes them (the ball hides its middle).
    B.cap(rings[0], v3(origin.x + E.x, origin.y + E.y, origin.z + E.z + 0.003), w1(head), v3(0, 0, 1), { c: mul(o.skin, 0.42), m: MAT.skin, ao: 0.5, hood: o.hood ? 0.35 : 0, fx: E.x, fy: 0 });
    // the ball: rings round the gaze axis, coloured pupil, iris, limbal ring, white
    const al = [5, 9, 11, 15, 20, 25, 28, 30.5, 36, 46, 60, 78, 96].map((d) => d * Math.PI / 180), NS = det >= 1 ? 14 : 10, eo = v3(origin.x + E.x, origin.y + E.y, origin.z + E.z);
    const white: RGB = [0.42, 0.38, 0.34], pupil: RGB = [0.005, 0.006, 0.008];
    const ball = al.map((a, ri) => {
      const pts: V3[] = [], rr = FACE.eyeR + (a < 0.52 ? 0.0007 * (1 - (a / 0.52) ** 2) : 0);
      for (let i = 0; i < NS; i++) { const b = (i / NS) * Math.PI * 2; pts.push(v3(eo.x + rr * Math.sin(a) * Math.cos(b), eo.y + rr * Math.sin(a) * Math.sin(b), eo.z + rr * Math.cos(a))); }
      return B.ring(pts, w1(eyeB), (p, i) => {
        const c: RGB = ri <= 1 ? pupil : ri <= 5 ? mul(o.iris, (ri === 2 ? 1.25 : 0.95) * (0.75 + 0.5 * hash3(i, ri, side))) : ri === 6 ? mul(o.iris, 0.45) : ri === 7 ? mul(white, 0.8) : mul(white, 1 - 0.3 * sm(0.8, 1.6, a));
        return { c, m: MAT.eye, ao: o.hood ? 0.75 : 1, hood: o.hood ? 0.35 : 0, fx: p.x - origin.x, fy: p.y - origin.y };
      });
    });
    B.loft(ball);
    B.cap(ball[0], v3(eo.x, eo.y, eo.z + FACE.eyeR + 0.0007), w1(eyeB), v3(0, 0, 1), { c: pupil, m: MAT.eye, fx: E.x, fy: 0 });
  }
  const style = o.hood ? null : o.style ?? 'crop';
  if (style && !o.pointed) ears(B,head,origin,o);
  if (style) buildHair(B, S, F, o, origin, style);
  if (o.beard) buildBeard(B, S, F, o, origin, o.beard);
  // hair that shows inside the hood, or falls before the shoulders of long hair: locks down each cheek
  if (o.hood || style === 'long') for (const sg of [1, -1]) for (const [x0, z0, len, r, ph] of (o.hood ? [[0.066, 0.05, 0.15, 0.011, 0], [0.071, 0.028, 0.19, 0.012, 2.1], [0.058, 0.066, 0.1, 0.008, 4.2]] : [[0.079, 0.036, 0.24, 0.014, 0], [0.083, 0.012, 0.27, 0.015, 2.1]])) {
    const path: V3[] = [];
    for (let i = 0; i <= 7; i++) { const t = i / 7; path.push(v3(origin.x + sg * (x0 + 0.004 * Math.sin(t * 5 + ph) - 0.006 * t * t), origin.y + 0.05 - len * t, origin.z + z0 + 0.006 * Math.sin(t * 4 + ph * 2) + 0.012 * t)); }
    B.tube(path, (t) => [r * (1 - 0.75 * t * t) * 0.8, r * (1 - 0.75 * t * t)], 6, w1(head), { up: v3(sg, 0, 0.3), caps: true, of: { c: o.hair, m: MAT.hair, ao: 0.8, hood: o.hood ? 0.4 : 0 } });
  }
}

// Flared rim, antihelix and a warm recessed bowl. The lobe at the bottom
// shares the pin position of Maren's hoop. Dimensions here are millimetres.
function ears(B: MeshB, head: number, origin: V3, o: HeadSpec): void {
  const contour = [[7,21], [2,29], [-8,32], [-14,27], [-17,17],
    [-15,2], [-10,-11], [-8,-21], [-4,-28], [3,-31], [8,-29],
    [10,-22], [8,-12], [11,-7], [9,1], [6,6]];
  const near = o.detail >= 1, outline = near ? contour : contour.filter((_,i)=>i%2===0);
  const rings = near ? [[.78,-10,.59],[1,0,.75],[.92,3,1],[.68,2,.84],[.57,-2,.51],[.46,.7,.88],[.3,-1,.62]]
    : [[.72,-10,.54],[1,0,.76],[.8,2,1],[.52,-1,.62]];
  for (const side of [-1,1]) {
    const root = w1(head);
    const p = (x:number,y:number,z:number) =>
      v3(origin.x + side * (.079 + (x - z*.45 + y*.10)*.001),origin.y + (y-12)*.001,origin.z+z*.001);
    const rows = rings.map(([scale,depth,value]) =>
      B.ring(outline.map(([z,y])=>p(depth, y*scale, z*scale)),root, {
        c:mul(o.skin,value),m:MAT.skin,ao:.56+.44*value
      }));
    B.loft(rows);
    B.cap(rows[0],p(-15,0,0),root,v3(-side,0,0),{m:MAT.skin,c:mul(o.skin,.54)});
    B.cap(rows[rows.length-1],p(-5,-4,2),root,v3(side,0,0),{m:MAT.skin,c:mul(o.skin,.31),ao:.6});
  }
}
