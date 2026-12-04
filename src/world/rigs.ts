// Procedural skinned creatures. A Rig is one SkinnedMesh (one draw call) whose bones are posed
// every frame from simulation state. Rigs are modelled facing +Z; all bones rest world-aligned,
// so rotation.x pitches (negative swings a hanging limb forward), .y yaws, .z rolls.
import * as THREE from 'three';
import { envMap, patchMaterial, texPair } from '../core/gfx';
import type { Archetype, Vec3 } from '../game/types';
import { BEAR, BOAR, KING, STAG, WOLF, buildBeast } from './beasts';
import { buildCrawler } from './crawlers';
import { buildPersonRig } from './personrig';

export type RGB = [number, number, number];
export interface Ring { p: THREE.Vector3; r: number; b0: number; b1: number; w1: number; sx: number; sy: number; c?: RGB; g?: number }
const X = new THREE.Vector3(1, 0, 0), Yv = new THREE.Vector3(0, 1, 0);
const _t = new THREE.Vector3(), _s = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3();
export const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** what a point of a panel hangs from: one bone, or two and the second's share */
export type Bind = string | [a: string, b: string, w: number];

export class RigBuilder {
  readonly bones: THREE.Bone[] = [];
  readonly by: Record<string, THREE.Bone> = {};
  private readonly rest: THREE.Vector3[] = [];
  private readonly pos: number[] = []; private readonly uv: number[] = []; private readonly col: number[] = []; private readonly glow: number[] = [];
  private readonly si: number[] = []; private readonly sw: number[] = []; private readonly idx: number[] = [];
  /** vertices lit with a normal borrowed from the skin under them (a lock of fur), not their own face: index, x, y, z */
  private readonly lent: number[] = [];
  color: RGB = [1, 1, 1];

  bone(name: string, parent: string | null, x: number, y: number, z: number): THREE.Bone {
    const b = new THREE.Bone(); b.name = name;
    const pi = parent ? this.bones.indexOf(this.by[parent]) : -1;
    const pr = pi >= 0 ? this.rest[pi] : V(0, 0, 0);
    b.position.set(x - pr.x, y - pr.y, z - pr.z);
    if (pi >= 0) this.bones[pi].add(b);
    this.bones.push(b); this.rest.push(V(x, y, z)); this.by[name] = b;
    return b;
  }
  at(name: string): THREE.Vector3 { return this.rest[this.bones.indexOf(this.by[name])]; }
  private bi(name: string): number { return this.bones.indexOf(this.by[name]); }

  /** Loft a skin through rings. */
  rings(rs: Ring[], seg = 8, o: { capStart?: boolean; capEnd?: boolean; vScale?: number; flat?: boolean; /** colour by side: up is 1 on the ring's dorsal side, -1 on its underside */ shade?: (up: number, ring: number) => RGB } = {}): void {
    const start = this.pos.length / 3;
    let vv = 0;
    for (let i = 0; i < rs.length; i++) {
      const r = rs[i];
      _t.copy(rs[Math.min(rs.length - 1, i + 1)].p).sub(rs[Math.max(0, i - 1)].p).normalize();
      if (Math.abs(_t.dot(X)) > 0.93) _s.copy(Yv); else _s.copy(X);
      _u.crossVectors(_t, _s).normalize(); _s.crossVectors(_u, _t).normalize();
      if (i > 0) vv += r.p.distanceTo(rs[i - 1].p);
      const c = r.c ?? this.color;
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2;
        _p.copy(r.p).addScaledVector(_s, Math.cos(a) * r.r * r.sx).addScaledVector(_u, Math.sin(a) * r.r * r.sy);
        this.pos.push(_p.x, _p.y, _p.z); this.uv.push((k / seg) * (o.flat ? 1 : 2), vv * (o.vScale ?? 1.6));
        const cc = o.shade ? o.shade(Math.sin(a), i) : c;
        this.col.push(cc[0], cc[1], cc[2]); this.glow.push(r.g ?? 0);
        this.si.push(r.b0, r.b1, 0, 0); this.sw.push(1 - r.w1, r.w1, 0, 0);
      }
    }
    const row = seg + 1;
    for (let i = 0; i < rs.length - 1; i++) for (let k = 0; k < seg; k++) {
      const a = start + i * row + k, b = a + 1, c = a + row, d = c + 1;
      this.idx.push(a, b, c, b, d, c);
    }
    const cap = (i: number, flip: boolean) => {
      const r = rs[i], c = r.c ?? this.color; const ci = this.pos.length / 3;
      this.pos.push(r.p.x, r.p.y, r.p.z); this.uv.push(0.5, 0); this.col.push(c[0], c[1], c[2]); this.glow.push(r.g ?? 0); this.si.push(r.b0, r.b1, 0, 0); this.sw.push(1 - r.w1, r.w1, 0, 0);
      for (let k = 0; k < seg; k++) { const a = start + i * row + k; if (flip) this.idx.push(ci, a + 1, a); else this.idx.push(ci, a, a + 1); }
    };
    if (o.capStart !== false) cap(0, true);
    if (o.capEnd !== false) cap(rs.length - 1, false);
  }

  /** Jointed limb through a bone chain; skin blends across each joint. `radii` has one more entry than `chain` (the tip). */
  limb(chain: string[], tip: THREE.Vector3, radii: number[], o: { seg?: number; sx?: number; sy?: number; c?: RGB; g?: number; pre?: [THREE.Vector3, number]; sub?: number } = {}): void {
    const pts = chain.map((n) => this.at(n)); pts.push(tip);
    const rs: Ring[] = []; const sx = o.sx ?? 1, sy = o.sy ?? 1, sub = o.sub ?? 3;
    const b = chain.map((n) => this.bi(n));
    if (o.pre) rs.push({ p: o.pre[0], r: o.pre[1], b0: b[0], b1: b[0], w1: 0, sx, sy, c: o.c, g: o.g });
    for (let i = 0; i < chain.length; i++) {
      for (let k = 0; k < sub; k++) {
        const t = k / sub;
        const p = pts[i].clone().lerp(pts[i + 1], t);
        const r = radii[i] + (radii[i + 1] - radii[i]) * t;
        // at the joint itself blend half with the parent segment
        const w1 = k === 0 && i > 0 ? 0.5 : 0;
        rs.push({ p, r, b0: b[i], b1: i > 0 ? b[i - 1] : b[i], w1, sx, sy, c: o.c, g: o.g });
      }
    }
    rs.push({ p: tip.clone(), r: radii[chain.length], b0: b[chain.length - 1], b1: b[chain.length - 1], w1: 0, sx, sy, c: o.c, g: o.g });
    this.rings(rs, o.seg ?? 8);
  }

  /** Single-bone shape lofted from a to b with a radius profile [[t, r], ...]. */
  blob(bone: string, a: THREE.Vector3, b: THREE.Vector3, profile: [number, number][], o: { seg?: number; sx?: number; sy?: number; c?: RGB; g?: number; flat?: boolean } = {}): void {
    const bi = this.bi(bone);
    this.rings(profile.map(([t, r]) => ({ p: a.clone().lerp(b, t), r, b0: bi, b1: bi, w1: 0, sx: o.sx ?? 1, sy: o.sy ?? 1, c: o.c, g: o.g })), o.seg ?? 8, { flat: o.flat });
  }
  /** flat two-sided panel (wings, ears, leaves) between four points, bound per-corner: to one bone, or to
   *  two with a weight ([a, b, w]: w is b's share), as the skin under it is, so it stays on the skin in a bend */
  panel(pts: [THREE.Vector3, Bind][], c?: RGB, g = 0, lend?: THREE.Vector3): void {
    const s = this.pos.length / 3; const col = c ?? this.color;
    if (lend) for (let i = 0; i < pts.length; i++) this.lent.push(s + i, lend.x, lend.y, lend.z);
    pts.forEach(([p, bn], i) => { this.pos.push(p.x, p.y, p.z); this.uv.push(i % 2, i > 1 ? 1 : 0); this.col.push(col[0], col[1], col[2]); this.glow.push(g); if (typeof bn === 'string') { this.si.push(this.bi(bn), 0, 0, 0); this.sw.push(1, 0, 0, 0); } else { this.si.push(this.bi(bn[0]), this.bi(bn[1]), 0, 0); this.sw.push(1 - bn[2], bn[2], 0, 0); } });
    if (pts.length === 3) this.idx.push(s, s + 1, s + 2);
    else this.idx.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
  }

  /** cloth sheet: rows of points sharing vertices, so it shades as one smooth surface */
  sheet(rows: [THREE.Vector3, string][][], c?: RGB): void {
    const s = this.pos.length / 3, n = rows[0].length; const col = c ?? this.color;
    rows.forEach((row, j) => row.forEach(([p, bn], i) => { this.pos.push(p.x, p.y, p.z); this.uv.push(i / (n - 1), j / (rows.length - 1)); const k = 0.82 + 0.18 * Math.cos(i * 2.6 + j); this.col.push(col[0] * k, col[1] * k, col[2] * k); this.glow.push(0); this.si.push(this.bi(bn), 0, 0, 0); this.sw.push(1, 0, 0, 0); }));
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = s + j * n + i, b = a + 1, d = a + n, e = d + 1; this.idx.push(a, b, d, b, e, d); }
  }
  build(mat: THREE.Material): THREE.SkinnedMesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aRest', new THREE.Float32BufferAttribute(this.pos.slice(), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.idx); g.computeVertexNormals();
    { const n = g.getAttribute('normal') as THREE.BufferAttribute; for (let i = 0; i < this.lent.length; i += 4) n.setXYZ(this.lent[i], this.lent[i + 1], this.lent[i + 2], this.lent[i + 3]); }
    const mesh = new THREE.SkinnedMesh(g, mat);
    mesh.add(this.bones[0]); mesh.bind(new THREE.Skeleton(this.bones));
    mesh.frustumCulled = false; mesh.castShadow = true;
    return mesh;
  }
}

// ---------------------------------------------------------------------------------------------
// Material: bark / cloth / bronze skins with mana veins, hit flash and dissolve.
export type Skin = 'bark' | 'fur' | 'cloth' | 'bronze' | 'pale' | 'spirit';
export interface SkinUniforms { uGlow: { value: THREE.Color }; uGlowAmt: { value: number }; uFlash: { value: number }; uDissolve: { value: number }; uVein: { value: number }; uH: { value: number }; /** rest z beyond which no bark grows: a beast keeps its face */ uFace: { value: number }; /** a short sleek coat (a horse): 1 takes the streaks of long fur out */ uSleek: { value: number } }
const GLSL_NOISE = /* glsl */ `
  float phH( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
  float phN( vec3 x ) { vec3 i = floor( x ); vec3 f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
    return mix( mix( mix( phH( i ), phH( i + vec3( 1, 0, 0 ) ), f.x ), mix( phH( i + vec3( 0, 1, 0 ) ), phH( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
                mix( mix( phH( i + vec3( 0, 0, 1 ) ), phH( i + vec3( 1, 0, 1 ) ), f.x ), mix( phH( i + vec3( 0, 1, 1 ) ), phH( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }`;
export function skinMaterial(skin: Skin): { mat: THREE.MeshStandardMaterial; u: SkinUniforms } {
  const u: SkinUniforms = { uGlow: { value: new THREE.Color(1, 0.55, 0.15) }, uGlowAmt: { value: 1 }, uFlash: { value: 0 }, uDissolve: { value: 0 }, uVein: { value: skin === 'cloth' ? 0 : 1 }, uH: { value: 1 }, uFace: { value: 1e3 }, uSleek: { value: 0 } };
  const tp = skin === 'bark' || skin === 'pale' ? texPair('bark_old') : skin === 'bronze' ? texPair('metal_plate') : null;
  const mat = new THREE.MeshStandardMaterial({
    map: tp ? tp.map : null, normalMap: tp ? tp.nra : null, vertexColors: true,
    roughness: skin === 'bronze' ? 0.62 : skin === 'cloth' ? 0.92 : 1, metalness: skin === 'bronze' ? 0.7 : 0, side: THREE.DoubleSide, envMap: skin === 'bronze' ? envMap() : null, envMapIntensity: 0.22,
  });
  if (skin === 'spirit') { mat.transparent = false; }
  patchMaterial(mat, {
    key: 'skin6-' + skin, nra: !!tp, canopy: true, uniforms: u as unknown as Record<string, THREE.IUniform>,
    vertexPars: 'attribute vec3 aRest; attribute float aGlow; varying vec3 vRest; varying float vGlow;',
    vertexMain: 'vRest = aRest; vGlow = aGlow;',
    fragmentPars: `uniform vec3 uGlow; uniform float uGlowAmt; uniform float uFlash; uniform float uDissolve; uniform float uVein; uniform float uH; uniform float uFace; uniform float uSleek; varying vec3 vRest; varying float vGlow;\n${GLSL_NOISE}`,
    fragmentColor: /* glsl */ `
      float phDn = phN( vRest * 7.0 ) * 0.7 + phN( vRest * 19.0 ) * 0.3;
      if ( uDissolve > 0.0 && phDn < uDissolve * 1.15 - 0.08 ) discard;
      // a beast against the lens thins out to nothing: at 30 cm its fur tufts were a wall of paper strips (not a mount under its rider)
      { float phNd = length( vViewPosition ), phNr = 0.85 * ( 1.0 - uSleek ); if ( phNd < phNr ) { float phIg = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ); if ( phIg > smoothstep( 0.3 * phNr, phNr, phNd ) ) discard; } }
      float phBark = 1.0, phSeam = 0.0;
${skin === 'fur' ? `
      {
        float st = phN( vec3( vRest.x * 46.0, vRest.y * 46.0, vRest.z * 9.0 ) ) * 0.3 + phN( vRest * 90.0 ) * 0.16 + phN( vec3( vRest.x * 320.0, vRest.y * 320.0, vRest.z * 42.0 ) ) * 0.26 + phN( vec3( vRest.x * 900.0, vRest.y * 900.0, vRest.z * 80.0 ) ) * 0.28;   // locks, then strands
        float mott = phN( vRest * 4.0 + 5.0 );
        vec3 fur = diffuseColor.rgb * mix( ( 0.22 + 1.75 * st * st ) * ( 0.7 + 0.6 * mott ), 0.46 * ( 0.9 + 0.2 * phN( vRest * vec3( 300.0, 300.0, 60.0 ) ) ) * ( 0.9 + 0.2 * mott ), uSleek );
        phBark = smoothstep( 0.5, 0.64, phN( vRest * 3.4 + 11.0 ) * 0.75 + ( vRest.y / uH - 0.55 ) * 0.55 + 0.1 ) * ( 1.0 - smoothstep( uFace - 0.12, uFace + 0.04, vRest.z ) );
        // the bark lies in plates like shingles, each lapping the next toward the tail; some seams between them are lit
        float pz = vRest.z * 10.0, prow = floor( pz ), pf = fract( pz );
        float py = atan( vRest.x, max( vRest.y - 0.3 * uH, 0.02 ) ) * 2.6 + prow * 0.47, pcol = floor( py ), pg = fract( py );
        float pid = phN( vec3( prow * 3.7, pcol * 2.3, 1.7 ) );
        float lap = smoothstep( 0.0, 0.14, pf ) * smoothstep( 0.0, 0.1, min( pg, 1.0 - pg ) );
        phSeam = ( 1.0 - lap ) * smoothstep( 0.52, 0.7, phN( vec3( prow * 0.9, pcol * 0.7, 4.0 ) ) );
        vec3 bark = vec3( 0.2, 0.17, 0.14 ) * ( 0.5 + 0.8 * pid ) * mix( 0.22, 1.0, lap ) * ( 0.6 + 0.6 * pf ) * ( 0.6 + 0.7 * phN( vec3( vRest.x * 120.0, vRest.y * 120.0, vRest.z * 22.0 ) ) );
        diffuseColor.rgb = mix( fur * mix( 1.55, 2.4, uSleek ), bark, phBark );   // a coat in full sun is still a dark coat
        // a bark plate built as its own piece (aGlow below zero marks it): grooved along its length, lichen-pale in patches
        if ( vGlow < -0.5 ) { phBark = 1.0; phSeam = 0.0; float gr = phN( vec3( vRest.x * 150.0, vRest.y * 150.0, vRest.z * 26.0 ) ), bl = phN( vRest * 31.0 + 2.0 ); float fis = smoothstep( 0.05, 0.0, abs( phN( vRest * vec3( 85.0, 85.0, 30.0 ) + 5.0 ) - 0.5 ) ) + smoothstep( 0.035, 0.0, abs( phN( vRest * vec3( 210.0, 210.0, 60.0 ) + 9.0 ) - 0.5 ) ) * 0.6; diffuseColor.rgb = vColor.rgb * ( 0.5 + 1.2 * gr ) * ( 0.7 + 0.6 * bl ) * ( 1.0 - 0.72 * min( fis, 1.0 ) ) + vec3( 0.05, 0.055, 0.045 ) * smoothstep( 0.62, 0.8, phN( vRest * 60.0 ) ); }
      }` : 'diffuseColor.rgb *= 2.3 * ( 0.8 + 0.4 * phDn ) * ( 0.82 + 0.36 * phN( vRest * vec3( 210.0, 60.0, 210.0 ) ) );'}`,
    fragmentEnd: /* glsl */ `
      {
        float vn = abs( phN( vRest * 5.5 + 3.1 ) - 0.5 ) + abs( phN( vRest * 13.0 ) - 0.5 ) * 0.35;
        float veins = smoothstep( 0.05, 0.0, vn ) * smoothstep( 0.35, 0.6, phN( vRest * 2.3 + 7.0 ) ) * uVein;
        ${skin === 'fur' ? 'veins = smoothstep( 0.1, 0.0, abs( phBark - 0.5 ) ) * 0.3 * uVein;' : ''}
        float pulse = 0.7 + 0.3 * sin( uTime * 2.2 + vRest.y * 3.0 + vRest.z * 2.0 );
        float edge = uDissolve > 0.0 ? smoothstep( 0.12, 0.0, phDn - ( uDissolve * 1.15 - 0.08 ) ) : 0.0;
        outgoingLight += uGlow * ( veins * pulse * 2.6 * uGlowAmt + max( vGlow, 0.0 ) * 3.0 * uGlowAmt + edge * 9.0 );
        // black hair and black points on a groomed coat take no shine: a sunlit mane went pale as the coat
        ${skin === 'fur' ? '{ float dk = uSleek * smoothstep( 0.02, 0.008, dot( diffuseColor.rgb, vec3( 0.3333 ) ) ); outgoingLight = mix( outgoingLight, min( outgoingLight, diffuseColor.rgb * 6.0 + 0.003 ), dk ); }' : ''}
        float rim = pow( 1.0 - abs( dot( normal, normalize( vViewPosition ) ) ), 3.0 );
        outgoingLight += rim * vec3( 0.3, 0.34, 0.36 ) * ${skin === 'fur' ? '( 0.34 - 0.2 * phBark ) * ( 1.0 - 0.75 * uSleek )' : '0.22'};   // a breath of sky on the fuzz, never a plastic sheen
        outgoingLight += vec3( 1.0, 0.82, 0.6 ) * uFlash * 0.5;
      }`,
  });
  return { mat, u };
}

// ---------------------------------------------------------------------------------------------
export interface Pose {
  /** accumulated gait phase (radians) */ gait: number;
  /** 0..~1.5 speed relative to this creature's run speed */ pace: number;
  state: string; t: number; dur: number; atk: string;
  /** seconds since spawn, for idle motion */ time: number;
  hit: number; phase: number; aggro: boolean; dying: number;
  /** rigs that stand in the world themselves (people, `RigInst.world`): the enemy as the sim has it, read-only */ body?: PoseBody;
  /** the attack's own id (the kind is `atk`) */ atkId?: string;
  /** seconds since the last pose, and metres from the camera (for detail) */ dt?: number; camD?: number;
  /** where the one it fights stands (feet), when the view knows */ focus?: Vec3 | null;
}
/** What a person needs of an enemy to stand, aim and fall in the world (src/game/ai/types.ts Enemy fits it). */
export interface PoseBody {
  readonly id: number; readonly pos: Vec3; readonly yaw: number; readonly vel: Vec3; readonly scale: number;
  readonly attackTarget: Vec3; readonly lastHitDir: Vec3; readonly groundNormal: Vec3;
}
/** One skinned mesh posed from the sim (beasts, crawlers, the old bipeds, mounts): one draw. */
export interface SkinRig { mesh: THREE.SkinnedMesh; u: SkinUniforms; pose(p: Pose): void; height: number; radius: number; head: THREE.Bone; kind: string }
/** What the enemy view (src/world/creatures.ts) needs of a rig. */
export interface RigInst {
  /** the thing to add to the scene: one skinned mesh, or a person's group of meshes */ mesh: THREE.Object3D;
  u: SkinUniforms; pose(p: Pose): void; height: number; radius: number; head: THREE.Object3D; kind: string;
  /** frees its geometry and materials */ dispose(): void;
  /** true: the rig places itself from `Pose.body` (the view leaves its transform alone) */ world?: boolean;
  /** shadow casting on or off (default: the mesh's own flag) */ shadow?(on: boolean): void;
  /** share of the dying time the body takes to fall before the dissolve starts (default 0.45) */ settle?: number;
  /** where a gun's muzzle is in the world, if one is in its hands */ muzzle?(out: THREE.Vector3): boolean;
  /** where a burning thing in its hand is (a fire pot), if it holds one */ hot?(out: THREE.Vector3): boolean;
}
/** Which enemy a rig is for, beyond its archetype (people take their look from it). */
export interface RigFor { def?: string; rare?: boolean; elite?: boolean; seed?: number }

const S = Math.sin, C = Math.cos;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const hex = (h: number, k = 1): RGB => { const c = new THREE.Color(h); return [c.r * k, c.g * k, c.b * k]; };

export interface QuadSpec { len: number; h: number; chest: number; belly: number; neck: number; neckUp: number; head: number; skull: number; snout: number; leg: number; tail: number; ears: number; antlers?: number; tusks?: number; hump?: number; mane?: boolean; bulk?: number; ruff?: number; spikes?: number; bushy?: number }
export const QUADS: Record<string, QuadSpec> = {
  wolf: { len: 1.1, h: 0.8, chest: 0.215, belly: 0.14, neck: 0.34, neckUp: 0.42, head: 0.38, skull: 0.115, snout: 0.056, leg: 0.05, tail: 0.55, ears: 0.14, ruff: 1, spikes: 6, bushy: 1.9 },
  boar: { len: 1.0, h: 0.7, chest: 0.3, belly: 0.27, neck: 0.16, neckUp: 0.12, head: 0.42, skull: 0.16, snout: 0.085, leg: 0.065, tail: 0.18, ears: 0.08, tusks: 0.14, hump: 0.1 },
  bear: { len: 1.5, h: 1.05, chest: 0.42, belly: 0.4, neck: 0.3, neckUp: 0.2, head: 0.46, skull: 0.2, snout: 0.095, leg: 0.12, tail: 0.08, ears: 0.07, hump: 0.16 },
  stag: { len: 1.35, h: 1.25, chest: 0.26, belly: 0.2, neck: 0.62, neckUp: 1.05, head: 0.4, skull: 0.105, snout: 0.055, leg: 0.045, tail: 0.14, ears: 0.13, antlers: 0.8 },
  king: { len: 1.65, h: 1.45, chest: 0.44, belly: 0.31, neck: 0.62, neckUp: 0.82, head: 0.52, skull: 0.155, snout: 0.078, leg: 0.088, tail: 0.2, ears: 0.15, antlers: 1.5, mane: true, hump: 0.13, ruff: 1 },
};

export function buildQuad(q: QuadSpec, base: RGB, skin: Skin): SkinRig {
  const R = new RigBuilder(); R.color = base;
  const dark: RGB = [base[0] * 0.55, base[1] * 0.55, base[2] * 0.55], light: RGB = [Math.min(1, base[0] * 1.35), Math.min(1, base[1] * 1.3), Math.min(1, base[2] * 1.2)];
  const zb = -q.len * 0.5, zf = q.len * 0.5, h = q.h;
  R.bone('root', null, 0, h, 0);
  R.bone('hips', 'root', 0, h, zb + q.belly * 0.6); R.bone('spine', 'root', 0, h + (q.hump ?? 0) * 0.3, 0); R.bone('chest', 'spine', 0, h + (q.hump ?? 0) * 0.6, zf - q.chest * 0.7);
  const nb = V(0, h + q.chest * 0.45, zf - q.chest * 0.15);
  const ne = V(0, nb.y + S(q.neckUp) * q.neck, nb.z + C(q.neckUp) * q.neck);
  R.bone('neck', 'chest', nb.x, nb.y, nb.z); R.bone('head', 'neck', ne.x, ne.y, ne.z);
  R.bone('jaw', 'head', 0, ne.y - q.skull * 0.5, ne.z + q.skull * 0.4);
  const t0 = V(0, h + q.belly * 0.5, zb - q.belly * 0.2);
  R.bone('tail', 'hips', t0.x, t0.y, t0.z); R.bone('tail2', 'tail', 0, t0.y - q.tail * 0.3, t0.z - q.tail * 0.5);
  // legs: upper, lower, foot
  const legs: string[] = [];
  for (const [n, z, wide, par] of [['fl', zf - q.chest * 0.75, q.chest * 0.62, 'chest'], ['fr', zf - q.chest * 0.75, -q.chest * 0.62, 'chest'], ['rl', zb + q.belly * 0.5, q.belly * 0.7, 'hips'], ['rr', zb + q.belly * 0.5, -q.belly * 0.7, 'hips']] as [string, number, number, string][]) {
    const rear = n[0] === 'r';
    const top = h - (rear ? q.belly : q.chest) * 0.25;
    R.bone(n + '0', par, wide, top, z); R.bone(n + '1', n + '0', wide, top * 0.5, z + (rear ? 0.1 : -0.03) * h); R.bone(n + '2', n + '1', wide, top * 0.2, z + (rear ? -0.13 : 0.02) * h);
    R.limb([n + '0', n + '1', n + '2'], V(wide, 0, z + (rear ? -0.04 : 0.07) * h), [q.leg * (rear ? 2.6 : 2.0), q.leg * (rear ? 1.5 : 1.2), q.leg * 0.8, q.leg * 1.1], { c: dark, seg: 10, sub: 4 });
    legs.push(n);
  }
  // torso
  R.limb(['hips', 'spine', 'chest'], nb.clone().add(V(0, -q.chest * 0.25, q.chest * 0.25)), [q.belly * 0.95, q.belly * 1.05 + (q.hump ?? 0) * 0.5, q.chest * 1.05 + (q.hump ?? 0) * 0.5, q.chest * 0.62], { pre: [V(0, h + q.belly * 0.15, zb - q.belly * 0.45), q.belly * 0.5], sx: 0.8, sy: 1.1, seg: 18, sub: 5 });
  // ruff of fur tufts around the neck and shards of bark breaking through the spine
  if (q.ruff) for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, rr = q.chest * 0.78; const p = nb.clone().lerp(ne, 0.22 + (i % 3) * 0.16).add(V(S(a) * rr * 0.8, C(a) * rr * 0.9, 0)); R.panel([[p.clone().add(V(-C(a) * 0.05, S(a) * 0.05, 0.02)), 'neck'], [p.clone().add(V(C(a) * 0.05, -S(a) * 0.05, 0.02)), 'neck'], [p.clone().add(V(S(a) * 0.07, C(a) * 0.07, -0.2)), 'chest']], [dark[0] * (i % 2 ? 0.6 : 0.9), dark[1] * (i % 2 ? 0.6 : 0.9), dark[2] * (i % 2 ? 0.6 : 0.9)]); }
  if (q.spikes) for (let i = 0; i < q.spikes; i++) { const t = i / (q.spikes - 1); const z = zb + q.len * (0.18 + t * 0.62); const y = h + (q.belly + (q.chest - q.belly) * t) * 1.08; const hh = 0.07 + 0.08 * S(t * 3.1) + (i % 2) * 0.03; const p = V((i % 2 ? 1 : -1) * 0.02, y, z); R.panel([[p.clone().add(V(0, -0.05, -0.07)), 'spine'], [p.clone().add(V(0, -0.05, 0.06)), 'spine'], [p.clone().add(V((i % 2 ? 1 : -1) * 0.03, hh, -0.1)), 'spine']], [0.05, 0.04, 0.03], 0.1); }
  // neck + head
  R.limb(['neck'], ne.clone(), [q.chest * 0.62, q.skull * 1.15], { seg: 14, sub: 4, sx: 0.85, c: q.mane ? light : undefined });
  const hf = V(0, ne.y - q.head * 0.22, ne.z + q.head);
  R.blob('head', ne.clone().add(V(0, 0.01, -q.skull * 0.7)), hf, [[0, q.skull * 0.5], [0.18, q.skull * 1.0], [0.42, q.skull * 0.95], [0.7, q.snout * 1.25], [0.94, q.snout], [1, q.snout * 0.5]], { sx: 0.9, seg: 14 });
  R.blob('jaw', ne.clone().add(V(0, -q.skull * 0.6, q.skull * 0.2)), hf.clone().add(V(0, -q.snout * 0.9, -q.snout * 0.3)), [[0, q.skull * 0.5], [0.5, q.snout * 0.9], [1, q.snout * 0.5]], { sx: 0.85, sy: 0.55, c: dark, seg: 7 });
  // eyes (glow) and ears
  for (const sx of [-1, 1]) {
    const e = ne.clone().add(V(sx * q.skull * 0.72, q.skull * 0.28, q.skull * 0.55));
    R.blob('head', e.clone().add(V(0, 0, -0.02)), e.clone().add(V(sx * 0.012, 0, 0.03)), [[0, 0.011], [0.5, 0.017], [1, 0.008]], { seg: 6, g: 1, c: [0.1, 0.06, 0.02] });
    const eb = ne.clone().add(V(sx * q.skull * 0.6, q.skull * 0.8, -q.skull * 0.2));
    R.panel([[eb.clone().add(V(-0.03, 0, 0)), 'head'], [eb.clone().add(V(0.03, 0, 0)), 'head'], [eb.clone().add(V(sx * q.ears * 0.5, q.ears, -q.ears * 0.25)), 'head']], dark);
    if (q.tusks) R.blob('jaw', hf.clone().add(V(sx * q.snout * 0.8, -q.snout * 0.5, -q.snout * 1.2)), hf.clone().add(V(sx * q.snout * 1.7, q.tusks * 0.75, -q.snout * 0.2)), [[0, 0.022], [0.6, 0.016], [1, 0.003]], { seg: 5, c: [0.85, 0.8, 0.68] });
    if (q.antlers) {
      const a = q.antlers; const b0 = ne.clone().add(V(sx * q.skull * 0.45, q.skull * 0.85, -q.skull * 0.1));
      const main = [b0, b0.clone().add(V(sx * a * 0.22, a * 0.3, -a * 0.12)), b0.clone().add(V(sx * a * 0.5, a * 0.62, -a * 0.05)), b0.clone().add(V(sx * a * 0.52, a * 0.98, a * 0.18))];
      for (let i = 0; i < main.length - 1; i++) R.blob('head', main[i], main[i + 1], [[0, 0.03 * a * (1 - i * 0.25) + 0.008], [1, 0.03 * a * (1 - (i + 1) * 0.27) + 0.006]], { seg: 5, c: light, g: i === 2 ? 0.25 : 0 });
      if (a > 1.2) {
        const back = [main[1], main[1].clone().add(V(sx * a * 0.3, a * 0.2, -a * 0.3)), main[1].clone().add(V(sx * a * 0.44, a * 0.58, -a * 0.4))];
        for (let i = 0; i < 2; i++) R.blob('head', back[i], back[i + 1], [[0, 0.022 * a * (1 - i * 0.3) + 0.006], [1, 0.014 * a * (1 - i * 0.5) + 0.004]], { seg: 5, c: light, g: i ? 0.3 : 0 });
        R.blob('head', back[1], back[1].clone().add(V(sx * a * 0.2, a * 0.18, -a * 0.02)), [[0, 0.014 * a], [1, 0.003]], { seg: 4, c: light, g: 0.35 });
        R.blob('head', b0.clone().lerp(main[1], 0.35), b0.clone().add(V(sx * a * 0.16, a * 0.12, a * 0.36)), [[0, 0.018 * a], [1, 0.003]], { seg: 4, c: light, g: 0.35 });
        for (let i = 0; i < 4; i++) { const p = (i < 2 ? main[1].clone().lerp(main[2], 0.2 + i * 0.4) : back[0].clone().lerp(back[1], 0.3 + (i - 2) * 0.5)); const d = 0.2 + 0.1 * (i % 2); R.panel([[p.clone().add(V(0, 0, -0.07)), 'head'], [p.clone().add(V(0, 0, 0.07)), 'head'], [p.clone().add(V(0, -d, 0.01)), 'head']], [0.2, 0.3, 0.14]); }
      }
      for (let i = 1; i < 4; i++) { const p = main[Math.min(3, i)].clone().lerp(main[i - 1], 0.3); R.blob('head', p, p.clone().add(V(sx * a * 0.1 * (i % 2 ? 1 : -0.4), a * 0.26, a * 0.2)), [[0, 0.016 * a + 0.005], [1, 0.003]], { seg: 4, c: light, g: 0.35 }); }
    }
  }
  if (q.mane) for (let i = 0; i < 9; i++) { const p = nb.clone().lerp(ne, i / 9).add(V(0, q.chest * 0.5, -0.05)); R.panel([[p.clone().add(V(-0.12, 0, 0)), 'neck'], [p.clone().add(V(0.12, 0, 0)), 'neck'], [p.clone().add(V((i % 2 ? 1 : -1) * 0.1, 0.34, -0.2)), 'neck']], [0.25, 0.5, 0.2], 0.12); }
  if (q.hump) for (let i = 0; i < 7; i++) { const z = zb + q.len * (0.25 + i * 0.1); const p = V(0, h + q.chest * 0.95 + q.hump * 0.4, z); R.panel([[p.clone().add(V(0, -0.06, -0.05)), 'spine'], [p.clone().add(V(0, -0.06, 0.05)), 'spine'], [p.clone().add(V(0, 0.1 + (i % 2) * 0.05, -0.04)), 'spine']], dark); }
  R.limb(['tail', 'tail2'], V(0, t0.y - q.tail * 0.75, t0.z - q.tail * 0.75), [q.belly * 0.28 * (q.bushy ?? 1), q.belly * 0.24 * (q.bushy ?? 1), 0.012], { seg: 7, c: dark });
  const { mat, u } = skinMaterial(skin);
  const mesh = R.build(mat);
  const B = R.by; const lp = [0, Math.PI, Math.PI, 0]; // trot pairs by default
  const rest = { rootY: h };
  return {
    mesh, u, height: ne.y + q.skull, radius: q.len * 0.5, head: B.head, kind: 'quad',
    pose(p) {
      const gallop = clamp01((p.pace - 0.55) * 3); const amp = Math.min(1.25, p.pace * 1.6);
      const g = p.gait;
      let pitch = 0, rootY = 0, headP = 0, jaw = 0, crouch = 0, roll = 0, lungeZ = 0, rear = 0;
      const k = p.dur > 0 ? clamp01(p.t / p.dur) : clamp01(p.t * 2);
      const breathe = S(p.time * 1.8) * 0.012;
      if (p.state === 'windup') {
        if (p.atk === 'slam') { rear = ease(k) * 0.75; }
        else if (p.atk === 'charge') { crouch = 0.18 * ease(k * 2); headP = 0.55 * ease(k * 2); }
        else { crouch = 0.28 * ease(k * 1.5); headP = 0.2; jaw = 0.25 * k; lungeZ = -0.12 * ease(k); }
      } else if (p.state === 'attack') {
        if (p.atk === 'slam') { rear = 0.75 * (1 - ease(k * 3)); crouch = 0.2 * S(Math.min(1, k * 3) * Math.PI); }
        else if (p.atk === 'charge') { headP = 0.5; }
        else { lungeZ = 0.3 * S(Math.min(1, k * 1.6) * Math.PI); jaw = 0.7; headP = -0.25; pitch = -0.12; }
      } else if (p.state === 'recover') { jaw = 0.2 * (1 - k); headP = 0.25 * (1 - k); crouch = 0.08 * (1 - k); }
      else if (p.state === 'stagger') { const s = S(k * Math.PI); pitch = -0.28 * s; headP = -0.5 * s; roll = 0.2 * s; crouch = 0.12 * s; }
      else if (p.state === 'alert') { headP = -0.3 * ease(k * 3); }
      else if (p.state === 'idle' || p.state === 'wander') { headP = 0.25 + S(p.time * 0.6) * 0.15; }
      if (p.dying > 0) { const d = ease(p.dying * 1.6); roll = d * 1.35; crouch = d * 0.5; headP = d * 0.6; jaw = 0.4 * d; }
      rootY = -crouch * h + (gallop * S(g * 2) * 0.05 + (1 - gallop) * Math.abs(S(g)) * 0.015) * amp * h;
      B.root.position.set(0, rest.rootY + rootY, lungeZ);
      B.root.rotation.set(pitch - rear + gallop * S(g * 2 + 1) * 0.07 * amp, 0, roll);
      B.spine.rotation.x = gallop * S(g * 2) * 0.1 * amp + breathe;
      B.chest.rotation.set(-gallop * S(g * 2) * 0.12 * amp + rear * 0.2, S(g) * 0.05 * amp * (1 - gallop), 0);
      B.hips.rotation.set(gallop * S(g * 2 + 0.6) * 0.14 * amp, -S(g) * 0.06 * amp * (1 - gallop), 0);
      B.neck.rotation.x = headP * 0.7 + rear * 0.5 - gallop * S(g * 2) * 0.08 * amp;
      B.head.rotation.set(headP * 0.5 + (p.aggro ? 0 : S(p.time * 0.9) * 0.05), p.state === 'idle' ? S(p.time * 0.5) * 0.35 : 0, 0);
      B.jaw.rotation.x = jaw;
      B.tail.rotation.set(-0.3 + gallop * 0.9 + S(p.time * 3 + g) * 0.12, S(p.time * 2.2) * 0.25, 0); B.tail2.rotation.x = 0.3 - gallop * 0.5;
      for (let i = 0; i < 4; i++) {
        const n = legs[i], rearL = i > 1;
        // trot: diagonal pairs; gallop: fronts then rears
        const ph = g + (gallop > 0.5 ? (rearL ? Math.PI * 0.9 : 0) + (i % 2) * 0.5 : lp[i]);
        const sw = S(ph), lift = Math.max(0, C(ph));
        const stride = (0.55 + gallop * 0.4) * amp;
        let up = -sw * stride, lo = lift * (0.9 + gallop * 0.5) * amp, ft = -lift * 0.5 * amp;
        if (rearL) lo = -lo * 0.9; else lo = lo * 1.0;
        if (rear > 0 && !rearL) { up = -1.3 * rear + S(p.time * 14 + i) * 0.1 * rear; lo = 1.1 * rear; }
        if (p.state === 'windup' && p.atk === 'charge' && i === 0) { const paw = S(p.t * 13); up = -0.5 + paw * 0.35; lo = 0.8 - paw * 0.4; }
        if (p.state === 'attack' && p.atk !== 'slam' && p.atk !== 'charge' && !rearL) { up = -0.9 * S(Math.min(1, k * 1.6) * Math.PI); }
        const cr = crouch * 1.6;
        if (p.dying > 0) { const d = ease(p.dying * 1.6); up = up * (1 - d) + (rearL ? 0.5 : -0.5) * d; lo = lo * (1 - d) + (rearL ? -0.9 : 0.9) * d; }
        B[n + '0'].rotation.x = up + (rearL ? cr * 0.5 : -cr * 0.5) + (rearL ? -rear * 0.2 : 0);
        B[n + '1'].rotation.x = (rearL ? -1 : 1) * (Math.abs(lo) + cr) * (rearL ? 1 : 1);
        B[n + '2'].rotation.x = ft + (rearL ? cr * 0.6 : -cr * 0.6);
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
export interface BipedSpec { h: number; shoulder: number; limb: number; torso: number; head: number; style: 'human' | 'automaton' | 'sentinel' | 'treant' | 'engine'; gun?: boolean; hood?: boolean; cloak?: boolean; hat?: boolean; beard?: boolean; ears?: boolean; pack?: boolean; eyes?: number; accent?: RGB; hair?: RGB; skin?: RGB }
export const BIPEDS: Record<string, BipedSpec> = {
  human: { h: 1.78, shoulder: 0.22, limb: 0.055, torso: 0.17, head: 0.11, style: 'human', gun: true, hood: true, cloak: true, eyes: 1, accent: [0.2, 0.045, 0.02] },
  automaton: { h: 1.5, shoulder: 0.3, limb: 0.085, torso: 0.26, head: 0.14, style: 'automaton', gun: true },
  sentinel: { h: 2.25, shoulder: 0.26, limb: 0.05, torso: 0.15, head: 0.1, style: 'sentinel' },
  treant: { h: 3.6, shoulder: 0.7, limb: 0.19, torso: 0.5, head: 0.3, style: 'treant' },
  engine: { h: 4.4, shoulder: 1.15, limb: 0.3, torso: 0.9, head: 0.42, style: 'engine' },
};
/** A dressed figure: long coat, shoulder mantle, boots, hood or hat. Colours are albedo / 2.3 (the cloth shader lifts them). */
function human(R: RigBuilder, s: BipedSpec, base: RGB, hip: number, sh: number): void {
  const T = s.torso, L = s.limb, Hd = s.head, H = s.h, armLen = H * 0.36;
  const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
  const coat = base, dark = mul(base, 0.5);
  const cloth: RGB = [0.036, 0.032, 0.03], leather: RGB = [0.07, 0.042, 0.024], boot: RGB = [0.02, 0.017, 0.015];
  const skinC: RGB = s.skin ?? [0.26, 0.17, 0.115], hair: RGB = s.hair ?? [0.035, 0.026, 0.018], acc = s.accent ?? leather;
  for (const sx of [-1, 1]) {
    const n = sx < 0 ? 'l' : 'r', lx = sx * T * 0.55, ax = sx * (s.shoulder + 0.03);
    R.limb(['l' + n + '0', 'l' + n + '1'], V(lx, 0.07, 0), [L * 1.8, L * 1.42, L * 1.1], { seg: 8, c: cloth });
    R.blob('l' + n + '1', V(lx, hip * 0.4, 0.012), V(lx, 0.05, 0), [[0, L * 1.5], [0.1, L * 1.58], [0.7, L * 1.25], [1, L * 1.32]], { seg: 8, c: boot });
    R.blob('l' + n + '1', V(lx, 0.06, -L * 1.2), V(lx, 0.042, L * 3.3), [[0, L * 1.0], [0.4, L * 1.32], [0.85, L * 1.12], [1, L * 0.5]], { seg: 6, sy: 0.62, c: boot });
    R.limb(['a' + n + '0', 'a' + n + '1'], V(ax, sh - armLen * 0.9, 0.02), [L * 1.4, L * 1.12, L * 0.95], { seg: 8, c: mul(coat, 0.82) });
    R.blob('a' + n + '1', V(ax, sh - armLen * 0.66, 0.02), V(ax, sh - armLen * 0.9, 0.02), [[0, L * 1.16], [1, L * 1.04]], { seg: 8, c: leather });
    R.blob('a' + n + '1', V(ax, sh - armLen * 0.9, 0.02), V(ax, sh - armLen * 1.09, 0.035), [[0, L * 0.85], [0.5, L * 0.98], [1, L * 0.5]], { seg: 6, sx: 0.72, c: boot });
  }
  // body: pelvis to collar, coat skirt, belt, strap, pouch
  R.limb(['root', 'spine', 'chest'], V(0, sh + 0.03, 0), [T * 1.0, T * 0.94, T * 1.14, T * 0.6], { sy: 0.68, seg: 10, c: coat, pre: [V(0, hip - 0.09, 0), T * 0.8] });
  const N = 14, y0 = hip + 0.05, y1 = hip * 0.58;
  const legBone = (p: THREE.Vector3) => (p.z > -0.03 && Math.abs(p.x) > 0.03 ? (p.x < 0 ? 'll0' : 'lr0') : 'root');
  const ringAt = (y: number, r: number, bound: boolean): [THREE.Vector3, string][] => { const o: [THREE.Vector3, string][] = []; for (let i = 0; i <= N; i++) { const a = (i / N) * 6.2832, w = 1 + (bound ? 0.07 * C(i * 3.1416) : 0); const p = V(S(a) * T * r * w, y, C(a) * T * r * 0.72 * w - (bound ? 0.01 : 0)); o.push([p, bound ? legBone(p) : 'root']); } return o; };
  R.sheet([ringAt(y0, 1.03, false), ringAt((y0 + y1) / 2, 1.22, true), ringAt(y1, 1.42, true)], mul(coat, 0.88));
  R.blob('root', V(0, hip + 0.03, 0), V(0, hip + 0.1, 0), [[0, T * 1.07], [1, T * 1.03]], { sy: 0.71, seg: 10, c: leather });
  R.blob('root', V(0, hip + 0.065, T * 0.72), V(0, hip + 0.065, T * 0.79), [[0, 0.032], [1, 0.03]], { seg: 4, c: [0.2, 0.15, 0.06] });
  R.blob('root', V(-T * 1.0, hip + 0.03, 0.03), V(-T * 1.02, hip - 0.13, 0.03), [[0, 0.04], [0.2, 0.06], [1, 0.055]], { seg: 4, c: leather });
  R.panel([[V(-T * 0.8, sh - 0.03, T * 0.7), 'chest'], [V(-T * 0.5, sh - 0.02, T * 0.76), 'chest'], [V(T * 0.72, hip + 0.1, T * 0.8), 'root'], [V(T * 0.98, hip + 0.1, T * 0.66), 'root']], leather);
  // mantle over the shoulders
  R.blob('chest', V(0, sh - T * 1.0, -0.012), V(0, sh + 0.06, 0), [[0, s.shoulder * 1.24], [0.45, s.shoulder * 1.22], [0.8, s.shoulder * 0.82], [1, T * 0.45]], { sy: 0.66, seg: 10, c: dark });
  if (s.cloak) {
    const row = (y: number, rx: number, rz: number, back: number, bone: string): [THREE.Vector3, string][] => { const o: [THREE.Vector3, string][] = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.56 + (i / 10) * 0.88), w = 1 + 0.06 * C(i * 3.1416) * back; o.push([V(S(a) * rx * w, y, C(a) * rz * w - back * 0.05), bone]); } return o; };
    R.sheet([row(sh + 0.01, s.shoulder * 1.2, 0.2, 0, 'chest'), row(sh - T * 1.2, s.shoulder * 1.36, 0.25, 0.4, 'chest'), row(hip + 0.02, 0.36, 0.3, 0.8, 'root'), row(hip * 0.5, 0.42, 0.36, 1, 'root')], dark);
  }
  if (s.pack) R.blob('chest', V(-T * 0.95, sh - T * 1.35, -T * 0.98), V(T * 0.95, sh - T * 1.35, -T * 0.98), [[0, 0.06], [0.08, 0.085], [0.92, 0.085], [1, 0.06]], { seg: 7, c: leather });
  // head
  R.blob('chest', V(0, sh, 0), V(0, sh + Hd * 0.6, 0.01), [[0, Hd * 0.5], [1, Hd * 0.42]], { seg: 6, c: skinC });
  R.blob('head', V(0, sh + Hd * 0.35, 0.012), V(0, sh + Hd * 2.3, 0), [[0, Hd * 0.5], [0.22, Hd * 0.82], [0.55, Hd * 0.95], [0.82, Hd * 0.78], [1, Hd * 0.2]], { seg: 10, sx: 0.86, c: skinC });
  R.blob('head', V(0, sh + Hd * 1.3, Hd * 0.84), V(0, sh + Hd * 1.1, Hd * 1.07), [[0, Hd * 0.09], [1, Hd * 0.13]], { seg: 4, c: skinC });
  for (const sx of [-1, 1]) R.blob('head', V(sx * Hd * 0.33, sh + Hd * 1.46, Hd * 0.78), V(sx * Hd * 0.33, sh + Hd * 1.46, Hd * 0.9), [[0, Hd * 0.1], [1, Hd * 0.055]], { seg: 5, c: s.eyes ? [0.5, 0.2, 0.05] : [0.015, 0.015, 0.015], g: s.eyes ?? 0 });
  if (s.hood) {
    R.blob('head', V(0, sh - Hd * 0.1, -Hd * 0.5), V(0, sh + Hd * 2.64, -Hd * 0.5), [[0, Hd * 1.36], [0.3, Hd * 1.2], [0.62, Hd * 1.25], [0.86, Hd * 0.95], [1, Hd * 0.2]], { seg: 10, c: dark });
    R.blob('head', V(0, sh + Hd * 1.92, Hd * 0.2), V(0, sh + Hd * 2.24, -Hd * 0.12), [[0, Hd * 0.98], [1, Hd * 0.86]], { seg: 10, c: mul(dark, 0.8) });
    if (s.accent) R.blob('head', V(0, sh + Hd * 0.42, Hd * 0.15), V(0, sh + Hd * 1.2, Hd * 0.13), [[0, Hd * 0.74], [0.5, Hd * 0.93], [1, Hd * 0.87]], { seg: 10, sx: 0.9, c: acc });
  } else {
    R.blob('head', V(0, sh + Hd * 1.2, -Hd * 0.2), V(0, sh + Hd * 2.42, -Hd * 0.07), [[0, Hd * 0.82], [0.5, Hd * 0.98], [0.85, Hd * 0.76], [1, Hd * 0.2]], { seg: 10, sx: 0.9, c: hair });
    if (s.accent) R.blob('chest', V(0, sh - 0.01, 0.01), V(0, sh + Hd * 0.5, 0.012), [[0, Hd * 0.74], [1, Hd * 0.62]], { seg: 8, c: acc });
  }
  if (s.hat) {
    R.blob('head', V(0, sh + Hd * 2.02, 0), V(0, sh + Hd * 2.1, 0), [[0, Hd * 1.95], [1, Hd * 1.9]], { seg: 12, c: leather });
    R.blob('head', V(0, sh + Hd * 2.08, 0), V(0, sh + Hd * 2.8, -Hd * 0.05), [[0, Hd * 1.0], [0.8, Hd * 0.9], [1, Hd * 0.55]], { seg: 10, c: leather });
  }
  if (s.beard) R.blob('head', V(0, sh + Hd * 1.12, Hd * 0.5), V(0, sh - Hd * 0.5, Hd * 0.8), [[0, Hd * 0.82], [0.4, Hd * 0.74], [1, Hd * 0.14]], { seg: 8, sy: 0.7, c: hair });
  if (s.ears) for (const sx of [-1, 1]) R.panel([[V(sx * Hd * 0.78, sh + Hd * 1.3, 0), 'head'], [V(sx * Hd * 0.8, sh + Hd * 1.62, Hd * 0.1), 'head'], [V(sx * Hd * 1.25, sh + Hd * 2.15, -Hd * 0.35), 'head']], skinC);
}

export function buildBiped(s: BipedSpec, base: RGB, skin: Skin): SkinRig {
  const R = new RigBuilder(); R.color = base;
  const dark: RGB = [base[0] * 0.5, base[1] * 0.5, base[2] * 0.5], light: RGB = [Math.min(1, base[0] * 1.4), Math.min(1, base[1] * 1.4), Math.min(1, base[2] * 1.3)];
  const H = s.h, hip = H * 0.52, sh = H * 0.82, boxy = s.style === 'automaton' || s.style === 'engine';
  const seg = boxy ? 4 : 8, hum = s.style === 'human';
  R.bone('root', null, 0, hip, 0); R.bone('spine', 'root', 0, hip + (sh - hip) * 0.45, 0); R.bone('chest', 'spine', 0, sh - s.torso * 0.3, 0); R.bone('head', 'chest', 0, sh + s.head * 0.9, 0);
  for (const sx of [-1, 1]) {
    const n = sx < 0 ? 'l' : 'r';
    const armLen = H * (s.style === 'treant' || s.style === 'engine' ? 0.44 : 0.36);
    R.bone('a' + n + '0', 'chest', sx * s.shoulder, sh, 0); R.bone('a' + n + '1', 'a' + n + '0', sx * (s.shoulder + 0.02), sh - armLen * 0.5, 0);
    if (!hum) R.limb(['a' + n + '0', 'a' + n + '1'], V(sx * (s.shoulder + 0.03), sh - armLen, 0.02), [s.limb * 1.25, s.limb, s.limb * (s.style === 'treant' ? 1.6 : boxy ? 1.3 : 0.8)], { seg, c: s.style === 'human' ? base : dark });
    R.bone('l' + n + '0', 'root', sx * s.torso * 0.55, hip, 0); R.bone('l' + n + '1', 'l' + n + '0', sx * s.torso * 0.55, hip * 0.5, 0.02);
    if (!hum) R.limb(['l' + n + '0', 'l' + n + '1'], V(sx * s.torso * 0.55, 0.02, 0), [s.limb * 1.6, s.limb * 1.2, s.limb * (boxy || s.style === 'treant' ? 1.7 : 1.0)], { seg, c: dark });
    if (!hum) R.blob('l' + n + '1', V(sx * s.torso * 0.55, 0.06, -s.limb), V(sx * s.torso * 0.55, 0.04, s.limb * 2.6), [[0, s.limb * 0.9], [0.5, s.limb * 1.2], [1, s.limb * 0.7]], { seg: boxy ? 4 : 6, sy: 0.6, c: dark });
  }
  // torso
  if (hum) {
    human(R, s, base, hip, sh);
  } else if (s.style === 'treant') {
    R.limb(['root', 'spine', 'chest'], V(0, sh + s.torso * 0.5, 0), [s.torso * 0.8, s.torso, s.torso * 1.15, s.torso * 0.6], { seg: 10, sy: 0.85 });
    R.blob('head', V(0, sh + 0.1, 0.1), V(0, sh + s.head * 2.4, 0.16), [[0, s.head * 1.1], [0.5, s.head], [1, s.head * 0.5]], { seg: 8 });
    for (const sx of [-1, 1]) R.blob('head', V(sx * s.head * 0.45, sh + s.head * 1.2, s.head * 0.95), V(sx * s.head * 0.5, sh + s.head * 1.25, s.head * 1.12), [[0, 0.05], [1, 0.03]], { g: 1, seg: 6, c: [0.1, 0.06, 0.02] });
    let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    for (let i = 0; i < 16; i++) { const a = rnd() * 6.28, r = 0.3 + rnd() * 0.9, y = sh + s.head * 1.6 + rnd() * 1.1; const p = V(S(a) * r * 0.6, y, C(a) * r * 0.6 - 0.1);
      R.blob('head', V(S(a) * 0.1, sh + s.head * 1.6, C(a) * 0.1), p, [[0, 0.07], [1, 0.02]], { seg: 4, c: dark });
      for (let k = 0; k < 3; k++) { const q = p.clone().add(V((rnd() - 0.5) * 0.5, rnd() * 0.3, (rnd() - 0.5) * 0.5)); R.panel([[q.clone().add(V(-0.3, 0, 0)), 'head'], [q.clone().add(V(0.3, 0, 0.1)), 'head'], [q.clone().add(V(0, 0.2, -0.45)), 'head'], [q.clone().add(V(0.1, 0.5, 0.3)), 'head']], [0.07 + rnd() * 0.04, 0.14 + rnd() * 0.06, 0.05], 0); } }
    // the hollowing: an amber-lit cavity eaten into the chest, broken boughs on the shoulders, twig hands, root feet, moss
    R.blob('chest', V(0, sh - s.torso * 0.45, s.torso * 0.74), V(0, sh - s.torso * 0.45, s.torso * 1.0), [[0, s.torso * 0.36], [1, s.torso * 0.2]], { seg: 8, sy: 1.6, g: 1, c: [0.12, 0.05, 0.01] });
    for (const sx of [-1, 1]) {
      const n = sx < 0 ? 'l' : 'r', ax = sx * (s.shoulder + 0.03), ay = sh - H * 0.44, lx = sx * s.torso * 0.55;
      R.blob('chest', V(sx * s.shoulder * 0.85, sh + 0.05, -0.08), V(sx * s.shoulder * (1.35 + rnd() * 0.3), sh + 0.55 + rnd() * 0.4, -0.3), [[0, 0.17], [0.6, 0.1], [1, 0.06]], { seg: 6, c: dark });
      R.blob('chest', V(sx * s.shoulder * 0.5, sh + 0.2, -0.2), V(sx * s.shoulder * 0.7, sh + 0.8 + rnd() * 0.3, -0.5), [[0, 0.12], [1, 0.03]], { seg: 5, c: dark });
      for (let k = 0; k < 4; k++) { const f = (k - 1.5) * 0.11; R.blob('a' + n + '1', V(ax + f * 0.5, ay + 0.06, 0.02), V(ax + f * 1.6 + sx * 0.05, ay - 0.42 - rnd() * 0.18, 0.16 + rnd() * 0.12), [[0, 0.075], [0.5, 0.05], [1, 0.012]], { seg: 5, c: dark }); }
      for (let k = 0; k < 4; k++) { const a = (k / 4) * 3.6 - 1.8 + (rnd() - 0.5) * 0.4; R.blob('l' + n + '1', V(lx, 0.16, 0.05), V(lx + S(a) * (0.5 + rnd() * 0.25), 0.02, 0.1 + C(a) * (0.55 + rnd() * 0.25)), [[0, 0.15], [0.6, 0.09], [1, 0.03]], { seg: 5, sy: 0.7, c: dark }); }
      for (let k = 0; k < 5; k++) { const q = V(sx * s.shoulder * (0.5 + rnd() * 0.5), sh + 0.16 + rnd() * 0.1, -0.25 + rnd() * 0.5), w = 0.2 + rnd() * 0.16;
        R.panel([[q.clone().add(V(-w, 0, -w)), 'chest'], [q.clone().add(V(w, 0.03, -w)), 'chest'], [q.clone().add(V(-w, 0.03, w)), 'chest'], [q.clone().add(V(w, -0.05, w)), 'chest']], [0.05 + rnd() * 0.03, 0.11 + rnd() * 0.05, 0.03], 0); }
    }
  } else if (s.style === 'sentinel') {
    R.limb(['root', 'spine', 'chest'], V(0, sh + 0.04, 0), [s.torso * 0.7, s.torso * 0.6, s.torso * 1.1, s.torso * 0.5], { sy: 0.7, seg: 8 });
    R.blob('head', V(0, sh, 0), V(0, sh + s.head * 2.6, 0.02), [[0, s.head * 0.6], [0.4, s.head], [0.8, s.head * 0.8], [1, s.head * 0.2]], { seg: 8, c: light });
    R.blob('head', V(0, sh + s.head * 1.2, s.head * 0.7), V(0, sh + s.head * 1.25, s.head * 0.98), [[0, 0.05], [1, 0.03]], { g: 1, seg: 6, sx: 2.2, c: [0.02, 0.06, 0.06] });
    for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28; R.panel([[V(S(a) * 0.05, sh + s.head * 2.2, C(a) * 0.05), 'head'], [V(S(a + 0.5) * 0.05, sh + s.head * 2.2, C(a + 0.5) * 0.05), 'head'], [V(S(a) * 0.4, sh + s.head * 3.4, C(a) * 0.4), 'head']], [0.25, 0.5, 0.3], 0.1); }
    for (const sx of [-1, 1]) R.blob('a' + (sx < 0 ? 'l' : 'r') + '1', V(sx * (s.shoulder + 0.03), sh - H * 0.36, 0.02), V(sx * (s.shoulder + 0.03), sh - H * 0.36 - 0.65, 0.3), [[0, 0.04], [0.7, 0.03], [1, 0.004]], { seg: 5, c: light, g: 0.3 });
  } else {
    // automaton / engine: riveted drum body, lantern head, furnace core
    R.limb(['root', 'spine', 'chest'], V(0, sh + s.torso * 0.3, 0), [s.torso * 0.85, s.torso * 1.05, s.torso * 1.15, s.torso * 0.7], { seg: 8, sy: 0.85 });
    R.blob('chest', V(0, sh - s.torso * 0.55, s.torso * 0.78), V(0, sh - s.torso * 0.55, s.torso * 1.0), [[0, s.torso * 0.42], [1, s.torso * 0.34]], { seg: 8, g: 1, c: [0.1, 0.05, 0.02] });
    R.blob('head', V(0, sh + s.torso * 0.2, 0), V(0, sh + s.torso * 0.2 + s.head * 1.9, 0), [[0, s.head * 0.8], [0.2, s.head], [0.8, s.head], [1, s.head * 0.5]], { seg: 6, c: light });
    R.blob('head', V(0, sh + s.torso * 0.2 + s.head * 0.95, s.head * 0.7), V(0, sh + s.torso * 0.2 + s.head * 0.95, s.head * 1.0), [[0, s.head * 0.5], [1, s.head * 0.4]], { seg: 6, sy: 0.35, g: 1, c: [0.1, 0.05, 0.02] });
    for (const sx of [-1, 1]) R.blob('chest', V(sx * s.shoulder * 0.95, sh + 0.02, 0), V(sx * s.shoulder * 1.25, sh + 0.04, 0), [[0, s.limb * 1.9], [1, s.limb * 1.7]], { seg: 6, c: light });
    if (s.style === 'engine') { for (const sx of [-1, 1]) R.blob('chest', V(sx * s.torso * 0.5, sh + s.torso * 0.2, -s.torso * 0.6), V(sx * s.torso * 0.6, sh + s.torso * 1.5, -s.torso * 0.9), [[0, 0.22], [0.9, 0.18], [1, 0.24]], { seg: 6, c: dark }); }
  }
  if (s.gun && hum) {
    // long gun: stock, receiver, barrel
    const hx = s.shoulder + 0.03, hy = sh - H * 0.36;
    R.blob('ar1', V(hx, hy - 0.02, -0.34), V(hx, hy + 0.035, -0.02), [[0, 0.03], [0.15, 0.04], [1, 0.028]], { seg: 5, sx: 0.55, c: [0.07, 0.04, 0.02] });
    R.blob('ar1', V(hx, hy + 0.035, -0.04), V(hx, hy + 0.05, 0.3), [[0, 0.03], [0.85, 0.028], [1, 0.02]], { seg: 5, sx: 0.6, c: [0.02, 0.02, 0.022] });
    R.blob('ar1', V(hx, hy + 0.058, 0.28), V(hx, hy + 0.066, 0.86), [[0, 0.014], [1, 0.012]], { seg: 5, c: [0.015, 0.015, 0.018] });
    R.blob('ar1', V(hx, hy + 0.03, 0.26), V(hx, hy + 0.036, 0.6), [[0, 0.024], [1, 0.02]], { seg: 5, sx: 0.7, c: [0.07, 0.04, 0.02] });
  } else if (s.gun) {
    const hx = s.shoulder + 0.03, hy = sh - H * 0.36;
    R.blob('ar1', V(hx, hy + 0.02, -0.25), V(hx, hy + 0.06, 0.75), [[0, 0.035], [0.3, 0.03], [0.32, 0.018], [1, 0.016]], { seg: 5, c: [0.08, 0.07, 0.06] });
  }
  const { mat, u } = skinMaterial(skin);
  const mesh = R.build(mat); const B = R.by;
  const heavy = s.style === 'treant' || s.style === 'engine';
  return {
    mesh, u, height: H * 1.05, radius: s.shoulder * 1.4, head: B.head, kind: 'biped',
    pose(p) {
      const g = p.gait, amp = Math.min(1.2, p.pace * 1.5 + (p.pace > 0.02 ? 0.25 : 0));
      const k = p.dur > 0 ? clamp01(p.t / p.dur) : clamp01(p.t * 2);
      let lean = 0.04 + amp * 0.1, armL = 0, armR = 0, foreL = 0.2, foreR = 0.2, rise = 0, twist = 0, roll = 0, headP = 0, sideL = 0.08, sideR = -0.08;
      const aim = s.gun && p.aggro;
      if (aim) { armR = -1.25; foreR = -0.25; armL = -1.05; foreL = -0.7; sideL = 0.3; twist = -0.25; }
      const ranged = p.atk === 'shot' || p.atk === 'burst' || p.atk === 'lob' || p.atk === 'beam';
      if (p.state === 'windup') {
        if (ranged) { armR = -1.5; foreR = 0; armL = -1.3; foreL = -0.45; sideL = 0.35; twist = -0.3; lean = 0.02; }
        else if (p.atk === 'slam' || p.atk === 'nova') { const e = ease(k); armL = armR = -2.9 * e; foreL = foreR = -0.4 * e; lean = -0.25 * e; rise = 0.04 * e * s.h; }
        else { const e = ease(k * 1.4); armR = -2.4 * e; foreR = -0.9 * e; twist = 0.5 * e; lean = -0.1 * e; }
      } else if (p.state === 'attack') {
        if (ranged) { armR = -1.5 + S(Math.min(1, k * 4) * Math.PI) * 0.25; foreR = 0; armL = -1.3; foreL = -0.45; sideL = 0.35; twist = -0.3; lean = -0.03; }
        else if (p.atk === 'slam' || p.atk === 'nova') { const e = ease(k * 3.5); armL = armR = -2.9 + 2.5 * e; foreL = foreR = -0.4; lean = -0.25 + 0.75 * e; rise = -0.08 * e * s.h; }
        else { const e = ease(k * 3); armR = -2.4 + 2.6 * e; foreR = -0.9 + 0.7 * e; twist = 0.5 - 1.1 * e; lean = 0.3 * e; }
      } else if (p.state === 'stagger') { const e = S(k * Math.PI); lean = -0.4 * e; armL = armR = -0.6 * e; sideL = 0.7 * e; sideR = -0.7 * e; headP = -0.4 * e; }
      else if (p.state === 'recover' && (p.atk === 'slam' || p.atk === 'nova')) { lean = 0.5 * (1 - ease(k)); armL = armR = -0.4 * (1 - k); }
      if (p.dying > 0) { const d = ease(p.dying * 1.5); lean = lean * (1 - d) - 1.45 * d; rise = -hip * 0.72 * d; armL = armR = -0.5 * d; sideL = 0.9 * d; sideR = -0.9 * d; }
      const bob = Math.abs(C(g)) * (heavy ? 0.03 : 0.02) * amp * s.h;
      B.root.position.set(0, hip + rise + bob - (heavy ? 0 : amp * 0.02), 0);
      B.root.rotation.set(lean * 0.5, twist * 0.4 + S(g) * 0.08 * amp, roll + (heavy ? S(g) * 0.06 * amp : 0));
      B.spine.rotation.set(lean * 0.5 + S(p.time * 1.7) * 0.012, twist * 0.6, 0);
      B.chest.rotation.set(0, -S(g) * 0.14 * amp, 0);
      B.head.rotation.set(headP - lean * 0.6, p.state === 'idle' ? S(p.time * 0.45) * 0.5 : -twist, 0);
      const swing = S(g) * 0.7 * amp;
      const noSwing = aim || p.state === 'windup' || p.state === 'attack';
      B.al0.rotation.set(armL + (noSwing ? 0 : swing), 0, sideL); B.al1.rotation.x = foreL - (noSwing ? 0 : Math.max(0, swing) * 0.5 + amp * 0.3);
      B.ar0.rotation.set(armR + (noSwing ? 0 : -swing), 0, sideR); B.ar1.rotation.x = foreR - (noSwing ? 0 : Math.max(0, -swing) * 0.5 + amp * 0.3);
      for (const [n, o] of [['l', 0], ['r', Math.PI]] as [string, number][]) {
        const sw = S(g + o), lift = Math.max(0, C(g + o));
        let up = -sw * 0.62 * amp, lo = lift * 1.05 * amp + 0.04;
        if (p.dying > 0) { const d = ease(p.dying * 1.5); up = up * (1 - d) - 1.2 * d; lo = lo * (1 - d) + 2.2 * d; }
        B['l' + n + '0'].rotation.x = up - lean * 0.5; B['l' + n + '1'].rotation.x = lo;
      }
    },
  };
}

// ---------------------------------------------------------------------------------------------
export function buildFlyer(base: RGB, skin: Skin, owl: boolean): SkinRig {
  const R = new RigBuilder(); R.color = base; const dark: RGB = [base[0] * 0.5, base[1] * 0.5, base[2] * 0.5];
  const k = owl ? 1.5 : 0.6, span = owl ? 1.5 : 0.75;
  R.bone('root', null, 0, 0, 0); R.bone('head', 'root', 0, 0.06 * k, 0.26 * k);
  R.blob('root', V(0, 0, -0.34 * k), V(0, 0.03 * k, 0.26 * k), [[0, 0.03 * k], [0.35, 0.15 * k], [0.75, 0.17 * k], [1, 0.1 * k]], { seg: 8, sy: 0.85 });
  R.blob('head', V(0, 0.06 * k, 0.2 * k), V(0, 0.07 * k, 0.48 * k), [[0, 0.1 * k], [0.5, owl ? 0.15 * k : 0.11 * k], [0.9, 0.08 * k], [1, 0.02 * k]], { seg: 8, c: dark });
  for (const sx of [-1, 1]) {
    R.blob('head', V(sx * 0.07 * k, 0.1 * k, 0.4 * k), V(sx * 0.075 * k, 0.1 * k, 0.455 * k), [[0, 0.028 * k], [1, 0.02 * k]], { g: 1, seg: 6, c: [0.1, 0.05, 0.02] });
    R.panel([[V(sx * 0.05 * k, 0.16 * k, 0.26 * k), 'head'], [V(sx * 0.11 * k, 0.16 * k, 0.3 * k), 'head'], [V(sx * 0.1 * k, (owl ? 0.3 : 0.36) * k, 0.24 * k), 'head']], dark);
    const n = sx < 0 ? 'l' : 'r';
    R.bone('w' + n + '0', 'root', sx * 0.1 * k, 0.05 * k, 0.08 * k); R.bone('w' + n + '1', 'w' + n + '0', sx * span * 0.5, 0.07 * k, 0.1 * k);
    const a = V(sx * 0.1 * k, 0.05 * k, 0.14 * k), a2 = V(sx * 0.1 * k, 0.04 * k, -0.2 * k), m = V(sx * span * 0.5, 0.07 * k, 0.16 * k), m2 = V(sx * span * 0.5, 0.05 * k, -0.24 * k), t = V(sx * span, 0.05 * k, 0.02 * k), t2 = V(sx * span * 0.92, 0.04 * k, -0.22 * k);
    R.panel([[a, 'w' + n + '0'], [a2, 'w' + n + '0'], [m, 'w' + n + '1'], [m2, 'w' + n + '1']], base);
    R.panel([[m, 'w' + n + '1'], [m2, 'w' + n + '1'], [t, 'w' + n + '1'], [t2, 'w' + n + '1']], dark, owl ? 0.05 : 0);
    R.limb(['w' + n + '0', 'w' + n + '1'], t.clone(), [0.03 * k, 0.022 * k, 0.006], { seg: 4, c: dark });
  }
  R.panel([[V(-0.06 * k, 0, -0.3 * k), 'root'], [V(0.06 * k, 0, -0.3 * k), 'root'], [V(-0.14 * k, -0.02, -0.58 * k), 'root'], [V(0.14 * k, -0.02, -0.58 * k), 'root']], dark);
  const { mat, u } = skinMaterial(skin); const mesh = R.build(mat); const B = R.by;
  return {
    mesh, u, height: 0.4 * k, radius: span * 0.7, head: B.head, kind: 'flyer',
    pose(p) {
      const diving = p.state === 'attack'; const kk = p.dur > 0 ? clamp01(p.t / p.dur) : 0;
      const rate = diving ? 3 : p.state === 'windup' ? 15 : owl ? 6.5 : 13;
      const f = S(p.time * rate), amp = diving ? 0.15 : 0.85;
      const d = ease(p.dying * 1.6);
      B.root.rotation.set(diving ? 0.9 : p.state === 'windup' ? -0.5 * ease(kk) : -0.12 + f * 0.05, 0, d * 2.4 + (p.state === 'stagger' ? S(kk * Math.PI) * 0.9 : 0));
      B.root.position.y = -f * 0.05 * k * (diving ? 0 : 1);
      B.head.rotation.x = diving ? -0.6 : 0.15;
      const fold = diving ? 1.0 : 0;
      B.wl0.rotation.set(0, fold * 0.9, -(f * amp + 0.15) - fold * 0.3 + d); B.wr0.rotation.set(0, -fold * 0.9, f * amp + 0.15 + fold * 0.3 - d);
      B.wl1.rotation.z = -(S(p.time * rate - 0.9) * amp * 0.7) + fold * 0.6; B.wr1.rotation.z = S(p.time * rate - 0.9) * amp * 0.7 - fold * 0.6;
    },
  };
}

export function buildWisp(base: RGB): SkinRig {
  const R = new RigBuilder(); R.color = [0.05, 0.05, 0.05];
  R.bone('root', null, 0, 0, 0); R.bone('head', 'root', 0, 0, 0); R.bone('ring', 'root', 0, 0, 0); R.bone('ring2', 'root', 0, 0, 0);
  R.blob('head', V(0, -0.2, 0), V(0, 0.2, 0), [[0, 0.02], [0.2, 0.15], [0.5, 0.2], [0.8, 0.15], [1, 0.02]], { seg: 10, g: 1.4 });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, r = 0.42; const p = V(C(a) * r, S(a * 2) * 0.1, S(a) * r);
    R.panel([[p.clone().add(V(0, 0.13, 0)), i % 2 ? 'ring' : 'ring2'], [p.clone().add(V(C(a + 1.5) * 0.06, 0, S(a + 1.5) * 0.06)), i % 2 ? 'ring' : 'ring2'], [p.clone().add(V(0, -0.15, 0)), i % 2 ? 'ring' : 'ring2']], [base[0] * 0.5, base[1] * 0.5, base[2] * 0.5], 0.35); }
  const { mat, u } = skinMaterial('spirit'); u.uVein.value = 0; const mesh = R.build(mat); const B = R.by; mesh.castShadow = false;
  return {
    mesh, u, height: 0.5, radius: 0.45, head: B.head, kind: 'wisp',
    pose(p) {
      const kk = p.dur > 0 ? clamp01(p.t / p.dur) : 0;
      const sc = 1 + S(p.time * 4) * 0.08 + (p.state === 'windup' ? ease(kk) * 0.6 : 0) - ease(p.dying * 1.4) * 0.9;
      B.head.scale.setScalar(Math.max(0.05, sc));
      B.ring.rotation.set(S(p.time * 0.7) * 0.4, p.time * (p.aggro ? 2.6 : 1.1), 0); B.ring2.rotation.set(C(p.time * 0.6) * 0.5, -p.time * (p.aggro ? 2.1 : 0.8), 0.4);
      B.root.position.y = S(p.time * 1.6) * 0.07;
    },
  };
}

/** A skinned rig as the view takes it: it frees its one mesh. */
export function viewRig(r: SkinRig): RigInst {
  r.u.uH.value = r.height * ((r.mesh.userData.barkH as number | undefined) ?? 1);
  return { ...r, pose: r.pose, dispose: () => { r.mesh.geometry.dispose(); (r.mesh.material as THREE.Material).dispose(); } };
}
/** Pick and build the rig for an enemy archetype. People (`human`) are the person rig (src/world/personrig.ts), their look from `o`. */
export function buildRig(a: Archetype, tint: number, boss: boolean, o: RigFor = {}): RigInst {
  if (a === 'human') return buildPersonRig(tint, boss, o);
  return viewRig(buildRig0(a, tint, boss));
}
function buildRig0(a: Exclude<Archetype, 'human'>, tint: number, boss: boolean): SkinRig {
  const c = hex(tint, 1.9); const f = hex(tint, 1.0);
  switch (a) {
    case 'wolf': return buildBeast(WOLF, f);
    case 'boar': return buildBeast(BOAR, f);
    case 'bear': return buildBeast(BEAR, f);
    case 'stag': return buildBeast(STAG, f);
    case 'king': return buildBeast(KING, c);
    case 'automaton': return buildBiped(BIPEDS.automaton, hex(tint, 1.6), 'bronze');
    case 'engine': return buildBiped(BIPEDS.engine, hex(tint, 1.6), 'bronze');
    case 'sentinel': return buildBiped(BIPEDS.sentinel, c, 'pale');
    case 'treant': return buildBiped(BIPEDS.treant, c, 'bark');
    case 'crawler': return buildCrawler(c, boss ? 2.4 : 1);
    case 'bat': return buildFlyer(f, 'fur', false);
    case 'owl': return buildFlyer(f, 'fur', true);
    case 'wisp': return buildWisp(c);
  }
}
