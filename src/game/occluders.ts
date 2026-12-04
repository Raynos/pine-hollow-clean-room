// Lane W: thin things between the lens and the hunter fade out instead of pulling the camera in.
// A porch post, a lamp post, a tree trunk or a lookout pillar (an upright cylinder up to 1.2 m across)
// that stands on the line from the third-person lens to the hunter, or to the person she talks to, is
// cut away by a screen-door dither where it crosses that line; one right at the lens goes altogether.
// The camera arm no longer stops for such things (src/game/rig.ts): walls and rock still pull it in.
// Each frame `ThinFade.update` picks the few uprights that matter and writes them, with the two sight
// lines, into shared uniforms; materials patched with `occ` (src/core/gfx.ts) discard their fragments
// inside those uprights by `occFade`, whose GLSL twin is OCC_GLSL. No three.js scene objects.

interface V3 { x: number; y: number; z: number }
export interface Upright { x: number; y: number; z: number; hh: number; r: number; handle: number; label: string }
interface Vec4Like { set(x: number, y: number, z: number, w: number): unknown }

/** An upright this narrow or narrower (collider radius, metres) is thin: faded, never a wall to the arm. */
export const THIN_R = 0.6;
/** How many uprights the shader is told about at once (nearest the lens first). */
export const OCC_MAX = 8;
/** The cut: within `near[0]` of the lens an upright is gone, by `near[1]` it is whole again; along a sight
 *  line the cut is an ellipse round the line, `kh` across and `kv` up and down (metres, at the lens and
 *  at the far end), that closes before the line's end (`end`, share of the way) so nothing behind her goes. */
export const OCC = { near: [0.7, 1.3], kh: [0.3, 0.45], kv: [0.35, 0.8], edge: 0.75, end: [0.88, 0.98] } as const;
/** Where the sight lines end: the middle of a standing body over its feet (in the saddle, the rider's). */
export const BODY = { foot: 0.9, saddle: 1.9 } as const;

/** The drawn radius of an upright from its collider: tree trunks are drawn wider than they collide
 *  (src/world/world.ts: the collider is 0.85 of the trunk, and the root flare is wider still). */
export function drawnR(u: Upright): number { return u.label === 'tree' ? u.r * 1.35 + 0.06 : u.r + 0.05; }

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** How much of the way to cut a point `p` on a listed upright, seen from `cam`, for one sight line
 *  ending at `s` with weight `w` (0..1). The shader's phOccCone, line for line. */
export function sightCut(p: V3, cam: V3, s: V3, w: number): number {
  if (w < 0.01) return 0;
  const lx = s.x - cam.x, ly = s.y - cam.y, lz = s.z - cam.z, L = lx * lx + ly * ly + lz * lz;
  if (L < 0.04) return 0;
  const t = ((p.x - cam.x) * lx + (p.y - cam.y) * ly + (p.z - cam.z) * lz) / L;
  if (t < 0 || t > OCC.end[1]) return 0;
  const ox = p.x - cam.x - lx * t, oy = p.y - cam.y - ly * t, oz = p.z - cam.z - lz * t;
  const e = Math.hypot(Math.hypot(ox, oz) / (OCC.kh[0] + (OCC.kh[1] - OCC.kh[0]) * t), oy / (OCC.kv[0] + (OCC.kv[1] - OCC.kv[0]) * t));
  return w * (1 - smooth(OCC.edge, 1, e)) * (1 - smooth(OCC.end[0], OCC.end[1], t));
}
/** The share of a listed upright's fragments at `p` that are discarded (0 whole, 1 gone). */
export function occCut(p: V3, cam: V3, a: { s: V3; w: number }, b: { s: V3; w: number } | null): number {
  const near = 1 - smooth(OCC.near[0], OCC.near[1], Math.hypot(p.x - cam.x, p.y - cam.y, p.z - cam.z));
  return Math.max(near, sightCut(p, cam, a.s, a.w), b ? sightCut(p, cam, b.s, b.w) : 0);
}

/** The shader side (for patchMaterial): uniforms and a function, and the discard for the fragment's start. */
export const OCC_GLSL = {
  pars: /* glsl */ `
uniform vec4 uOcc[ ${OCC_MAX} ];
uniform vec4 uOccS;
uniform vec4 uOccS2;
float phOccCone( vec4 s ) {
  if ( s.w < 0.01 ) return 0.0;
  vec3 sl = s.xyz - cameraPosition; float sL = dot( sl, sl ); if ( sL < 0.04 ) return 0.0;
  float t = dot( vPhWorld - cameraPosition, sl ) / sL; if ( t < 0.0 || t > ${OCC.end[1].toFixed(3)} ) return 0.0;
  vec3 o = vPhWorld - cameraPosition - sl * t;
  float e = length( vec2( length( o.xz ) / ( ${OCC.kh[0].toFixed(3)} + ${(OCC.kh[1] - OCC.kh[0]).toFixed(3)} * t ), o.y / ( ${OCC.kv[0].toFixed(3)} + ${(OCC.kv[1] - OCC.kv[0]).toFixed(3)} * t ) ) );
  return s.w * ( 1.0 - smoothstep( ${OCC.edge.toFixed(3)}, 1.0, e ) ) * ( 1.0 - smoothstep( ${OCC.end[0].toFixed(3)}, ${OCC.end[1].toFixed(3)}, t ) );
}`,
  main: /* glsl */ `
{ bool phIn = false;
  for ( int i = 0; i < ${OCC_MAX}; i ++ ) { vec4 c = uOcc[ i ]; if ( c.z <= 0.0 ) break; vec2 d = vPhWorld.xz - c.xy; if ( vPhWorld.y > c.w && dot( d, d ) < c.z * c.z ) { phIn = true; break; } }
  if ( phIn ) {
    float k = max( 1.0 - smoothstep( ${OCC.near[0].toFixed(3)}, ${OCC.near[1].toFixed(3)}, distance( vPhWorld, cameraPosition ) ), max( phOccCone( uOccS ), phOccCone( uOccS2 ) ) );
    if ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) < k ) discard;
  } }`,
};

/** Is the upright on the way from `cam` to `s` (within the cut's ellipse, padded by its drawn radius)? */
function onLine(u: Upright, rr: number, cam: V3, s: V3): boolean {
  const lx = s.x - cam.x, ly = s.y - cam.y, lz = s.z - cam.z, len = Math.hypot(lx, ly, lz);
  const n = Math.max(2, Math.ceil(len / 0.25)), y0 = u.y - u.hh, y1 = u.y + u.hh;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * OCC.end[1], px = cam.x + lx * t, py = cam.y + ly * t, pz = cam.z + lz * t;
    const kh = OCC.kh[0] + (OCC.kh[1] - OCC.kh[0]) * t, kv = OCC.kv[0] + (OCC.kv[1] - OCC.kv[0]) * t;
    if (py < y0 - kv || py > y1 + kv) continue;
    if (Math.hypot(px - u.x, pz - u.z) < rr + kh) return true;
  }
  return false;
}

/**
 * The uprights to cut this frame: thin ones within reach of the lens, or on either sight line, nearest
 * the lens first, at most OCC_MAX. Writes (x, z, drawn radius, the height under which it is whole: its
 * foot, so the ground and a deck round a post are never cut) into `out`.
 */
export function pickOccluders(list: readonly Upright[], cam: V3, a: V3 | null, b: V3 | null, out: Upright[]): Upright[] {
  out.length = 0;
  const pts = [cam, a, b].filter((p): p is V3 => !!p);
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const pad = OCC.near[1] + 1.2;
  const near: [Upright, number][] = [];
  for (const u of list) {
    if (u.r > THIN_R || u.x < x0 - pad || u.x > x1 + pad || u.z < z0 - pad || u.z > z1 + pad) continue;
    const rr = drawnR(u), dc = Math.hypot(u.x - cam.x, u.z - cam.z) - rr;
    const lensY = cam.y >= u.y - u.hh - OCC.near[1] && cam.y <= u.y + u.hh + OCC.near[1];
    if ((lensY && dc < OCC.near[1]) || (a && onLine(u, rr, cam, a)) || (b && onLine(u, rr, cam, b))) near.push([u, dc]);
  }
  near.sort((p, q) => p[1] - q[1]);
  for (let i = 0; i < Math.min(OCC_MAX, near.length); i++) out.push(near[i][0]);
  return out;
}

/** Per frame, from the game loop (src/main.ts) and the camera bots. */
export class ThinFade {
  readonly picked: Upright[] = [];
  readonly hunter = { s: { x: 0, y: 0, z: 0 }, w: 0 };
  readonly speaker = { s: { x: 0, y: 0, z: 0 }, w: 0 };
  constructor(private readonly list: readonly Upright[], private readonly u: { uOcc: { value: Vec4Like[] }; uOccS: { value: Vec4Like }; uOccS2: { value: Vec4Like } }) {}

  /** `see`: 0..1, how much of the hunter the third-person view shows (0 in first person: nothing is cut).
   *  `talk`: the feet of the person she talks to, or null. */
  update(cam: V3, feet: V3, mounted: boolean, see: number, talk: V3 | null): void {
    const h = this.hunter, sp = this.speaker;
    h.s.x = feet.x; h.s.y = feet.y + (mounted ? BODY.saddle : BODY.foot); h.s.z = feet.z; h.w = see;
    if (talk && see > 0) { sp.s.x = talk.x; sp.s.y = talk.y + BODY.foot; sp.s.z = talk.z; sp.w = 1; } else sp.w = 0;
    if (see > 0) pickOccluders(this.list, cam, h.s, sp.w > 0 ? sp.s : null, this.picked); else this.picked.length = 0;
    const arr = this.u.uOcc.value;
    for (let i = 0; i < OCC_MAX; i++) {
      const o = this.picked[i];
      if (o) arr[i].set(o.x, o.z, drawnR(o), o.y - o.hh + 0.12); else arr[i].set(0, 0, 0, 0);
    }
    this.u.uOccS.value.set(h.s.x, h.s.y, h.s.z, h.w);
    this.u.uOccS2.value.set(sp.s.x, sp.s.y, sp.s.z, sp.w);
  }
  /** The share of the upright `o` cut at `p` this frame (for the camera bots: the shader's own rule). */
  cutAt(p: V3, cam: V3): number { return occCut(p, cam, this.hunter, this.speaker.w > 0 ? this.speaker : null); }
}
