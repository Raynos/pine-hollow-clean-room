// What a person carries, as one skinned mesh on the person's own skeleton (one draw): the quiver and
// bow across the back, a long gun slung on the other diagonal, sidearms holstered at the hips, charms
// on the belt, and the drawn weapon in the hands. Each piece is modelled once in its own space
// (+z the way it points, +y its top, the grip at the origin) and bound rigidly to one bone.
import * as THREE from 'three';
import { MAT, MeshB, v3, w1, type RGB, type V3, type VOpt } from './build';
import type { Hold } from './motion';
import { HUNTER, type Person } from './person';

export interface Carry { badges?: number; /** weapon ids in loadout order */ loadout: (string | null)[]; /** the one in hand, or null */ drawn: string | null; /** charm icons on the belt */ charms: string[]; /** a cartridge belt across the chest */ bandolier?: boolean }
export const holdOf = (id: string | null): Hold => id === null ? null : id === 'bow' || id === 'starstring' ? 'bow' : id === 'revolver' || id === 'pistol' ? 'pistol' : 'rifle';

const WOOD: RGB = [0.16, 0.095, 0.05], DARKWOOD: RGB = [0.075, 0.05, 0.035], STEEL: RGB = [0.2, 0.2, 0.215], BLACK: RGB = [0.035, 0.036, 0.04], BRASS: RGB = [0.5, 0.36, 0.14], HIDE: RGB = [0.2, 0.115, 0.06], CORD: RGB = [0.5, 0.45, 0.36];
const W0 = w1(0);
const wood = (c: RGB = WOOD): VOpt => ({ c, m: MAT.wood }), metal = (c: RGB = STEEL): VOpt => ({ c, m: MAT.metal }), hide = (c: RGB = HIDE): VOpt => ({ c, m: MAT.leather });
/** a bar through points, section rx across, ry up; capped */
function bar(B: MeshB, pts: number[][], of: VOpt, sides = 8, up: V3 = v3(1, 0, 0)): void {
  B.tube(pts.map((p) => v3(p[0], p[1], p[2])), (_t, i) => [pts[i][3], pts[i][4] ?? pts[i][3]], sides, W0, { caps: true, of, up });
}

function bowModel(B: MeshB, star: boolean): void {
  const c: RGB = star ? [0.32, 0.36, 0.4] : WOOD, n = 12, pts: number[][] = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1, a = Math.abs(t), k = 1 - 0.55 * a;
    pts.push([0, t * 0.62, 0.03 - 0.2 * t * t + 0.07 * t ** 4, (a < 0.12 ? 0.015 : 0.0165) * k, (a < 0.12 ? 0.017 : 0.0095) * (1 - 0.35 * a)]);
  }
  B.tube(pts.map((p) => v3(p[0], p[1], p[2])), (_t, i) => [pts[i][3], pts[i][4]], 8, W0, { caps: true, of: (_p, i) => Math.abs(i - n / 2) <= 1 ? hide([0.1, 0.06, 0.035]) : star ? metal(c) : wood(c) });
  const tz = 0.03 - 0.2 + 0.07;
  bar(B, [[0, -0.615, tz, 0.0022], [0, 0, tz, 0.0022], [0, 0.615, tz, 0.0022]], { c: star ? [0.6, 0.75, 0.9] : CORD, m: MAT.cloth }, 3);
}
function handgun(B: MeshB, revolver: boolean): void {
  if (revolver) {
    bar(B, [[0, 0.052, 0.04, 0.0085], [0, 0.052, 0.2, 0.008]], metal(), 8);
    bar(B, [[0, 0.038, -0.022, 0.019], [0, 0.038, -0.016, 0.022], [0, 0.038, 0.034, 0.022], [0, 0.038, 0.04, 0.019]], metal([0.26, 0.26, 0.275]), 10);
    bar(B, [[0, 0.03, -0.05, 0.011, 0.022], [0, 0.036, 0.0, 0.012, 0.03], [0, 0.04, 0.06, 0.009, 0.02]], metal(), 8);
    bar(B, [[0, 0.03, -0.03, 0.013, 0.02], [0, -0.02, -0.045, 0.0145, 0.022], [0, -0.075, -0.07, 0.016, 0.024], [0, -0.095, -0.085, 0.014, 0.02]], wood(DARKWOOD), 8);
    bar(B, [[0, 0.075, -0.05, 0.004, 0.006], [0, 0.06, -0.035, 0.005, 0.008]], metal(), 4);
  } else {
    bar(B, [[0, 0.046, -0.06, 0.0135, 0.017], [0, 0.046, 0.0, 0.0135, 0.017], [0, 0.046, 0.13, 0.013, 0.016]], metal(BLACK), 8);
    bar(B, [[0, 0.024, -0.035, 0.012, 0.012], [0, 0.024, 0.11, 0.011, 0.01]], metal([0.07, 0.07, 0.075]), 6);
    bar(B, [[0, 0.03, -0.03, 0.013, 0.021], [0, -0.03, -0.045, 0.0135, 0.021], [0, -0.09, -0.062, 0.0135, 0.02]], hide([0.05, 0.045, 0.04]), 8);
  }
  bar(B, [[0, 0.012, 0.012, 0.003], [0, -0.012, 0.022, 0.003], [0, -0.014, 0.045, 0.003], [0, 0.012, 0.055, 0.003]], metal(), 4);
}
/** The Lodge handoff uses the player's actual weapon, held by the barrel. */
export function revolverGeometry(): THREE.BufferGeometry {
  const b = new MeshB();
  handgun(b, true);
  return b.geometry(false);
}
function longgun(B: MeshB, id: string): void {
  if (id === 'crossbow') {
    bar(B, [[0, -0.045, -0.36, 0.019, 0.05], [0, -0.02, -0.22, 0.018, 0.036], [0, 0, -0.06, 0.017, 0.026], [0, 0.008, 0.12, 0.019, 0.024], [0, 0.008, 0.36, 0.016, 0.02]], wood(DARKWOOD), 8);
    const n = 8, pts: V3[] = [];
    for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1; pts.push(v3(t * 0.3, 0.02, 0.34 - 0.11 * t * t)); }
    B.tube(pts, (t) => [0.011 * (1 - 0.5 * Math.abs(t * 2 - 1)), 0.007], 6, W0, { caps: true, of: metal(), up: v3(0, 0, 1) });
    bar(B, [[-0.297, 0.022, 0.232, 0.002], [0, 0.03, 0.02, 0.002], [0.297, 0.022, 0.232, 0.002]], { c: CORD, m: MAT.cloth }, 3);
    bar(B, [[0, 0.03, 0.02, 0.006, 0.005], [0, 0.03, 0.33, 0.004, 0.004]], wood([0.3, 0.22, 0.12]), 4);
    bar(B, [[0, 0.03, 0.33, 0.007, 0.007], [0, 0.03, 0.39, 0.001]], metal(), 4);
    return;
  }
  const ar = id === 'ar15', th = id === 'thunderbore', wc = th ? DARKWOOD : WOOD;
  if (ar) {
    bar(B, [[0, 0.02, -0.34, 0.016, 0.045], [0, 0.03, -0.3, 0.017, 0.04], [0, 0.036, -0.1, 0.012, 0.016]], metal(BLACK), 8);
    bar(B, [[0, 0.03, -0.1, 0.017, 0.034], [0, 0.03, 0.14, 0.017, 0.034]], metal([0.06, 0.06, 0.065]), 8);
    bar(B, [[0, 0.036, 0.14, 0.021, 0.022], [0, 0.036, 0.42, 0.02, 0.021]], metal(BLACK), 8);
    bar(B, [[0, 0.036, 0.42, 0.008], [0, 0.036, 0.6, 0.008], [0, 0.036, 0.605, 0.011], [0, 0.036, 0.65, 0.011]], metal(), 6);
    bar(B, [[0, 0.0, -0.02, 0.012, 0.018], [0, -0.09, -0.05, 0.012, 0.017]], metal(BLACK), 6);
    bar(B, [[0, 0.0, 0.07, 0.011, 0.025], [0, -0.07, 0.085, 0.011, 0.024], [0, -0.14, 0.12, 0.011, 0.023]], metal([0.08, 0.08, 0.085]), 6);
    bar(B, [[0, 0.07, -0.06, 0.006, 0.006], [0, 0.085, -0.04, 0.007, 0.008], [0, 0.085, 0.08, 0.007, 0.008], [0, 0.07, 0.1, 0.006, 0.006]], metal(BLACK), 4);
    return;
  }
  bar(B, [[0, -0.065, -0.4, 0.017, 0.055], [0, -0.06, -0.385, 0.02, 0.06], [0, -0.03, -0.22, 0.019, 0.044], [0, 0.002, -0.06, 0.017, 0.026], [0, 0.012, 0.0, 0.017, 0.026]], wood(wc), 8);
  bar(B, [[0, 0.02, -0.03, 0.017, 0.03], [0, 0.022, 0.16, 0.0175, 0.031], [0, 0.022, 0.17, 0.016, 0.026]], metal(th ? [0.3, 0.24, 0.14] : STEEL), 8);
  bar(B, [[0, 0.01, 0.16, 0.019, 0.022], [0, 0.012, 0.42, 0.016, 0.018]], wood(wc), 8);
  if (th) { for (const x of [-0.016, 0.016]) bar(B, [[x, 0.036, 0.16, 0.0165], [x, 0.036, 0.62, 0.0165], [x, 0.036, 0.626, 0.019], [x, 0.036, 0.66, 0.02]], metal(), 8); }
  else { bar(B, [[0, 0.036, 0.16, 0.0105], [0, 0.036, 0.74, 0.0095]], metal(), 8); bar(B, [[0, 0.014, 0.42, 0.008], [0, 0.014, 0.66, 0.008]], metal(), 6); }
  if (!th) {
    // The rifle's brass butt plate, bound cheek piece, barrel bands and rear sight.
    bar(B, [[0,-.065,-.409,.017,.054],[0,-.065,-.398,.019,.057]],metal(BRASS));
    for (let i=0;i<4;i++) {
      const z = -.334+.02*i, y = -.05+.004*i;
      bar(B, [[0,y,z,.022,.057-i*.002],[0,y+.003,z+.015,.022,.056-i*.002]],hide(i===2?HIDE:DARKWOOD));
    }
    for (const z of [.195,.38,.605]) {
      const small = z > .42;
      bar(B, [[0,.02,z,small?.012:.021,small?.026:.033],[0,.02,z+.017,small?.012:.021,small?.026:.033]],metal(z===.38?BRASS:BLACK));
    }
    bar(B, [[0,.045,.142,.013,.014],[0,.055,.17,.01,.012]],metal(BLACK),5);
    for (const x of [-.017,.017]) for (const z of [-.01,.115])
      bar(B, [[x,.018,z,.007],[x*1.27,.018,z,.006]], metal(BRASS),6,v3(0,1,0));
  }
  // the lever loop, or the big gun's guard
  bar(B, [[0, 0.0, -0.01, 0.0035], [0, -0.035, 0.0, 0.0035], [0, -0.04, 0.07, 0.0035], [0, -0.03, 0.1, 0.0035], [0, 0.0, 0.11, 0.0035]], metal(), 4);
}
/** A load-bearing strap over the shoulder, slackening back toward the butt.
 * The outer edge is rolled over contrasting hide and runs through a brass keeper. */
function sling(B: MeshB, offset: number): void {
  const points = [
    [.086,1.445,-.179],[.133,1.49,-.11],[.163,1.502,-.038],
    [.183,1.46,-.093],[.182,1.416,-.143],[.162,1.35,-.179],
    [.126,1.254,-.201],[.083,1.163,-.215],[.012,1.064,-.224],
    [-.075,.958,-.222],[-.128,.88,-.215],
  ].map(([x,y,z],i)=>v3(x,y,z-offset*Math.max(0,(i-4)/6)));
  B.tube(points,()=>[.029,.007],8,W0,{of:hide([.26,.096,.038])});
  for (const side of [-1,1]) {
    const hem = points.map((p,i)=>p.clone().add(v3(side*.022, i<5?0:-side*.01,-.005)));
    B.tube(hem,()=>[.002,.002],4,W0,{of:hide([.55,.31,.13])});
  }
  const keeper = [.032,-.032].flatMap((h,i)=>(i?[1,-1]:[-1,1]).map(w=>points[6].clone().add(v3(w*.034+h*.43,h-w*.014,-.014+h*.18))));
  B.tube(keeper,()=>[.004,.005],6,W0,{closed:true,up:v3(0,0,1),of:metal(BRASS)});
  for (const i of [5,7,8,9]) {
    const p=points[i];
    bar(B,[[p.x,p.y,p.z-.005,.007],[p.x,p.y,p.z-.013,.006]],metal(i===8?BLACK:BRASS),6);
  }
}
function quiver(B: MeshB, len: number): void {
  const pts = [[0, 0, 0.004, 0.03, 0.026], [0, 0, 0.02, 0.043, 0.036], [0, 0, 0.12, 0.045, 0.038], [0, 0, len - 0.05, 0.05, 0.042], [0, 0, len - 0.03, 0.054, 0.045], [0, 0, len, 0.053, 0.044]];
  B.tube(pts.map((p) => v3(p[0], p[1], p[2])), (_t, i) => [pts[i][3], pts[i][4]], 10, W0, { of: (_p, i) => hide(i >= 4 || i === 1 ? [0.07, 0.04, 0.022] : [0.115, 0.064, 0.033]) });
  B.cap(B.ring([v3(0.03, 0, 0.004), v3(0, 0.026, 0.004), v3(-0.03, 0, 0.004), v3(0, -0.026, 0.004)], W0, hide([0.11, 0.065, 0.035])), v3(0, 0, 0), W0, v3(0, 0, -1), hide([0.11, 0.065, 0.035]));
  // the dark of its mouth, then the arrows standing in it
  B.cap(B.ring([0, 1, 2, 3, 4, 5, 6, 7].map((k) => v3(Math.cos(k * 0.785) * 0.048, Math.sin(k * 0.785) * 0.04, len - 0.012)), W0, { c: [0.02, 0.015, 0.01], m: MAT.leather, ao: 0.3 }), v3(0, 0, len - 0.02), W0, v3(0, 0, 1), { c: [0.02, 0.015, 0.01], m: MAT.leather, ao: 0.3 });
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, r = 0.012 + (i % 3) * 0.008, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.8, top = len + 0.15 + (i % 2) * 0.03 + (i % 3) * 0.012, lean = 0.02 * Math.cos(a), ly = 0.016 * Math.sin(a);
    bar(B, [[x, y, len - 0.04, 0.0036], [x + lean, y + ly, top, 0.0036]], wood([0.42, 0.33, 0.2]), 4);
    const fc: RGB = i % 2 ? [0.5, 0.47, 0.4] : [0.34, 0.2, 0.12];
    for (let f = 0; f < 3; f++) {
      const fa = a + f * 2.094, dx = Math.cos(fa) * 0.014, dy = Math.sin(fa) * 0.014, px = x + lean * 0.8, py = y + ly * 0.8;
      B.fin([[v3(px, py, top - 0.095), v3(px + dx * 0.6, py + dy * 0.6, top - 0.09)], [v3(px, py, top - 0.05), v3(px + dx, py + dy, top - 0.045)], [v3(px, py, top - 0.012), v3(px + dx * 0.9, py + dy * 0.9, top - 0.02)]], W0, { c: fc, m: MAT.cloth });
    }
  }
}
function charm(B: MeshB, icon: string): void {
  // hangs down -y from the origin on a thong
  bar(B, [[0, 0, 0, 0.0022], [0, -0.05, 0.004, 0.0022]], hide([0.09, 0.06, 0.04]), 3);
  if (icon === 'feather') { B.fin([[v3(0, -0.045, 0.004), v3(0, -0.045, 0.005)], [v3(-0.014, -0.08, 0.004), v3(0.012, -0.075, 0.008)], [v3(-0.012, -0.13, 0.008), v3(0.01, -0.125, 0.012)], [v3(0, -0.165, 0.012), v3(0.001, -0.165, 0.012)]], W0, { c: [0.55, 0.5, 0.42], m: MAT.cloth }); }
  else if (icon === 'coin' || icon === 'gear') bar(B, [[0, -0.072, 0.0, 0.004, 0.004], [0, -0.072, 0.003, 0.02, 0.02], [0, -0.072, 0.007, 0.02, 0.02], [0, -0.072, 0.01, 0.004, 0.004]], metal(icon === 'coin' ? [0.62, 0.6, 0.55] : BRASS), icon === 'gear' ? 6 : 10);
  else if (icon === 'crystal') bar(B, [[0, -0.05, 0.004, 0.001], [0, -0.068, 0.004, 0.012], [0, -0.1, 0.004, 0.01], [0, -0.125, 0.004, 0.001]], { c: [0.35, 0.6, 0.7], m: MAT.metal }, 5);
  else if (icon === 'relic') bar(B, [[0, -0.05, 0.004, 0.006], [0, -0.06, 0.004, 0.013, 0.008], [0, -0.1, 0.004, 0.015, 0.009], [0, -0.112, 0.004, 0.008, 0.005]], metal(BRASS), 6);
  else bar(B, [[0, -0.05, 0.004, 0.0075], [0.002, -0.075, 0.005, 0.0065], [0.008, -0.098, 0.006, 0.004], [0.017, -0.112, 0.006, 0.001]], { c: [0.72, 0.68, 0.56], m: MAT.wood }, 6);
}
/** a matrix that puts a model's origin at `o`, its +z along `z` and its +y as near `y` as it can */
function place(o: V3, z: V3, y: V3): THREE.Matrix4 {
  const Z = z.clone().normalize(), X = v3().crossVectors(y, Z).normalize(), Y = v3().crossVectors(Z, X);
  return new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(o);
}
/** a strap round the trunk: over one shoulder and under the other arm */
function strap(B: MeshB, P: Person, hi: number, lo: number, side: number, c: RGB, w = 0.017): void {
  const n = 28, a: number[] = [], b: number[] = [], o1: number[] = [], o2: number[] = [], ymid = (hi + lo) / 2, amp = (hi - lo) / 2;
  for (let i = 0; i < n; i++) {
    const an = (i / n) * Math.PI * 2, y = ymid + amp * Math.sin(an) * side, p = P.torso(y, an, 0.004), q = P.torso(y, an, 0.011), wgt = P.torsoW(p);
    // the band lies along the slope of its own path
    const dy = amp * Math.cos(an) * side, up = v3(-Math.sin(an) * dy * 0.2, 1, 0).normalize().multiplyScalar(w);
    a.push(B.v(v3().copy(p).add(up), wgt, hide(c))); b.push(B.v(v3().copy(p).sub(up), wgt, hide(c)));
    o1.push(B.v(v3().copy(q).addScaledVector(up, 0.7), wgt, hide(c))); o2.push(B.v(v3().copy(q).addScaledVector(up, -0.7), wgt, hide(c)));
  }
  B.loft([a, o1, o2, b]);
}

/** Build the carried gear for a person. Returns the mesh's geometry and how many triangles it has. */
export function buildGear(P: Person, carry: Carry): THREE.BufferGeometry {
  const B = new MeshB(), S = P.skel, chest = S.i('chest'), hips = S.i('hips'), lod = P.detail < 1;
  const has = (id: string) => carry.loadout.includes(id) && carry.drawn !== id;
  const bowId = ['bow', 'starstring'].find((w) => carry.loadout.includes(w)), longId = ['lever', 'ar15', 'crossbow', 'thunderbore', 'rifle'].find(has), sides = carry.loadout.filter((w): w is string => !!w && (w === 'revolver' || w === 'pistol') && w !== carry.drawn);
  const part = (f: (b: MeshB) => void, m: THREE.Matrix4, bone: number) => { const b = new MeshB(); f(b); B.merge(b, m, bone); };
  const back = v3(0, 0, -1);
  void back;
  // The three lodge pins sit on the left shoulder. Gold rims, a different cut stone per career.
  if (carry.badges) for (let i = 0; i < 3; i++) {
    if (!(carry.badges & (1 << i))) continue;
    const an = 0.42 + i * 0.21, p = P.torso(1.39, an, 0.023);
    const out = P.torso(1.39, an, 0.055).sub(p).normalize();
    part(b => {
      bar(b, [[0,-0.008,0,0.011], [0,0.002,0,0.018], [0,0.006,0,0.016]], metal(BRASS), 8);
      bar(b, [[0,0.006,0,0.013], [0,0.011,0,0.009], [0,0.012,0,0.002]], metal(i === 0 ? [0.8,0.72,0.47] : i === 1 ? [0.72,0.16,0.07] : [0.08,0.46,0.39]), 4 + i);
    }, place(p, out, v3(0,1,0)), chest);
  }
  if (bowId) {
    // the quiver over the right shoulder, on the cloak; its strap crosses the chest
    const base = v3(-0.035, 1.03, -0.222), mouth = v3(-0.15, 1.5, -0.212), ax = v3().copy(mouth).sub(base);
    part((b) => quiver(b, ax.length()), place(base, ax, back), chest);
    strap(B, P, 1.435, 1.1, -1, [0.13, 0.08, 0.045]);
    if (has(bowId)) part((b) => bowModel(b, bowId === 'starstring'), place(v3(0.075, 1.23, -0.212), v3(1, 0.28, 0), v3(-0.28, 1, 0.0)), chest);
  }
  if (longId) {
    // slung muzzle up over the left shoulder, lying flat on the back
    const own = P.look === HUNTER, shift = bowId ? .056 : 0;
    const dir = v3(own ? .55 : .33, 1, own ? .09 : .045).normalize();
    const o = v3(-.05, own ? 1.145 : 1.08, (own ? -.24 : -.208) - shift);
    if (own) part(b => sling(b,shift),new THREE.Matrix4(),chest);
    part((b) => longgun(b, longId), place(o, dir, v3(-1, 0.3, 0)), own ? S.i('sling') : chest);
    strap(B, P, 1.44, 1.12, 1, [0.1, 0.075, 0.05], 0.013);
  }
  if (carry.bandolier) {
    // a cartridge belt from the left shoulder to the right hip: a wide hide band, brass in loops across the chest
    const hi = 1.43, lo = 1.06, ymid = (hi + lo) / 2, amp = (hi - lo) / 2;
    strap(B, P, hi, lo, 1, [0.085, 0.05, 0.03], 0.027);
    if (!lod) for (let i = 0; i < 13; i++) {
      const an = -1.0 + i * 0.165, y = ymid + amp * Math.sin(an), p = P.torso(y, an, 0.017), q = P.torso(y, an, 0.05), out = v3().copy(q).sub(p).normalize();
      part((b) => { bar(b, [[0, -0.019, 0, 0.0052], [0, 0.011, 0, 0.0052], [0, 0.021, 0, 0.003]], metal(BRASS), 6); bar(b, [[0, -0.008, 0, 0.0066], [0, 0.002, 0, 0.0066]], hide([0.06, 0.036, 0.022]), 6); }, place(p, out, v3(-Math.cos(an) * 0.35, 1, 0)), chest);
    }
  }
  sides.slice(0, 2).forEach((id, k) => {
    // a holster on the thigh side of the belt, the grip up and back
    const s = k === 0 ? -1 : 1, hp = P.torso(0.9, s * 1.75, 0.03);
    part((b) => {
      handgun(b, id === 'revolver');
      bar(b, [[0, 0.07, -0.01, 0.02, 0.026], [0, 0.045, 0.03, 0.023, 0.028], [0, 0.04, 0.12, 0.02, 0.022], [0, 0.04, id === 'revolver' ? 0.2 : 0.14, 0.014, 0.016]], hide([0.14, 0.085, 0.045]), 8);
    }, place(v3(hp.x + s * 0.012, 0.955, hp.z), v3(0, -1, 0.14), v3(0, 0.14, 1)), hips);
  });
  if (!lod) carry.charms.slice(0, 4).forEach((icon, k) => {
    const an = 0.75 + k * 0.3, p = P.torso(0.985, an, 0.012);
    part((b) => charm(b, icon), new THREE.Matrix4().makeRotationY(an).setPosition(p), hips);
  });
  if (carry.drawn) {
    // in the hand: the model's +z runs along the fingers' rest direction turned to the aim (motion.ts GRIP)
    const h = holdOf(carry.drawn), n = h === 'bow' ? 'L' : 'R', s = h === 'bow' ? 1 : -1, hand = S.at('hand' + n);
    const along = h === 'pistol' ? 0.045 : h === 'rifle' ? 0.02 : -0.03, upz = h === 'pistol' ? 0.03 : 0;
    const o = v3(hand.x - s * 0.022, hand.y - 0.085 - along, hand.z + 0.004 + upz), m = place(o, v3(0, -1, 0), v3(0, 0, 1));
    part((b) => h === 'bow' ? bowModel(b, carry.drawn === 'starstring') : h === 'pistol' ? handgun(b, carry.drawn === 'revolver') : longgun(b, carry.drawn!), m, S.i('hand' + n));
  }
  if (!B.count) B.v(v3(), w1(0));
  return B.geometry();
}
