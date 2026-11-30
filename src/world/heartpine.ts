// The Heartpine: the colossal mana tree at the centre of the zone, rising through every realm.
import * as THREE from 'three';
import { patchMaterial, texPair, tex, LEAF_LIGHT } from '../core/gfx';
import { Geo, tube, card, CELL } from './treegen';
import { MANA, groundHeight } from './layout';
import { mulberry32, lerp } from '../core/noise';

export const HEART = {
  /** trunk radius at height y (smooth part, without root lobes) */
  radius(y: number): number {
    const t = Math.min(1, Math.max(0, y) / 236);
    const base = lerp(MANA.trunkR, 4.5, Math.pow(t, 0.8));
    const flare = y < 26 ? 11 * Math.pow(1 - Math.max(y, 0) / 26, 2.2) : 0;
    return base + flare;
  },
  crownBase: 138,
  top: 246,
};

export class Heartpine {
  readonly group = new THREE.Group();
  readonly leafMat: THREE.MeshStandardMaterial;
  readonly barkMat: THREE.MeshStandardMaterial;
  /** root tubes for physics: [x,y,z,r] samples */
  readonly rootSamples: number[] = [];
  readonly limbTips: THREE.Vector3[] = [];

  constructor() {
    const rnd = mulberry32(4242);
    const bark = new Geo(), leaf = new Geo();
    const gy = groundHeight(MANA.x, MANA.z);
    const lob = 1.3;
    // --- trunk -------------------------------------------------------------------------------
    const ys = [-8, -3, 0, 2, 4, 7, 11, 16, 22, 30, 42, 56, 72, 90, 108, 124, 138, 152, 166, 180, 194, 208, 222, 236];
    const pts = ys.map((y) => new THREE.Vector3(Math.sin(y * 0.02) * 2.2 * (y / 240), y, Math.cos(y * 0.017) * 2.2 * (y / 240)));
    tube(bark, pts, ys.map((y) => HEART.radius(y)), {
      segs: 44, uRep: 12, vScale: 1 / 9, cap: true,
      shape: (a, _i, y) => {
        const f = y < 30 ? Math.pow(1 - Math.max(y, -2) / 30, 1.5) : 0;
        return 1 + f * (0.34 * Math.sin(a * 7 + lob) + 0.2 * Math.sin(a * 11 + lob * 2.1) + 0.1 * Math.sin(a * 17)) + 0.035 * Math.sin(a * 9 + y * 0.11) + 0.02 * Math.sin(a * 23 + y * 0.3);
      },
      color: (_i, y, c) => { const m = 0.6 + 0.4 * Math.min(1, Math.max(0, y) / 40); c[0] = m; c[1] = m; c[2] = m * 0.97; },
    });
    // --- great roots snaking over the ground ---------------------------------------------------
    for (let i = 0; i < 13; i++) {
      const a0 = (i / 13) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
      const L = 38 + rnd() * 34;
      const rp: THREE.Vector3[] = [], rr: number[] = [];
      let a = a0;
      const r0 = 3.4 + rnd() * 2.2;
      for (let k = 0; k <= 9; k++) {
        const u = k / 9;
        const d = MANA.trunkR * 0.75 + L * u;
        a += (rnd() - 0.5) * 0.22;
        const x = Math.sin(a) * d, z = Math.cos(a) * d;
        const rad = lerp(r0, 0.35, Math.pow(u, 0.75));
        const lift = k === 0 ? 9 : Math.sin(u * 9 + i) * 0.6 * (1 - u);
        const y = groundHeight(MANA.x + x, MANA.z + z) - gy + rad * (0.35 - 0.75 * u) + lift * (k === 0 ? 1 : 0.7) + (k === 1 ? 3.2 : 0);
        rp.push(new THREE.Vector3(x, y, z)); rr.push(rad);
        this.rootSamples.push(MANA.x + x, gy + y, MANA.z + z, rad);
      }
      tube(bark, rp, rr, { segs: 12, uRep: 2, vScale: 1 / 6, cap: true, color: (_j, _y, c) => { c[0] = 0.62; c[1] = 0.62; c[2] = 0.6; } });
    }
    // --- the crown: great boughs + foliage clouds ----------------------------------------------
    const tint = [0.58, 0.68, 0.42];
    const base = new THREE.Vector3(), radial = new THREE.Vector3(), tang = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3();
    const UP = new THREE.Vector3(0, 1, 0);
    const cloud = (c: THREE.Vector3, size: number, shade: number, n: number) => {
      for (let k = 0; k < n; k++) {
        const az = rnd() * 6.283, el = (rnd() - 0.35) * 0.9;
        dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
        side.crossVectors(UP, dir).normalize(); side.applyAxisAngle(dir, (rnd() - 0.5) * 1.2);
        nrm.copy(UP).multiplyScalar(0.7).addScaledVector(dir, 0.6).normalize();
        const s = size * (0.75 + rnd() * 0.5);
        card(leaf, c, dir, side, { cell: rnd() < 0.7 ? CELL.spruce : CELL.spruce, len: s, width: s * 0.9, bend: 0.22, segs: 2, nrm, tint, ao0: 0.42 * shade, ao1: shade, wind: 0.5 });
      }
    };
    const limbs = 22;
    for (let i = 0; i < limbs; i++) {
      const t = (i + rnd() * 0.6) / limbs;
      const y = lerp(HEART.crownBase - 14, HEART.top - 22, Math.pow(t, 0.85));
      const az = i * 2.399 + rnd() * 0.4;
      const L = lerp(96, 26, Math.pow(t, 0.9)) * (0.82 + rnd() * 0.36);
      const el = lerp(0.12, 0.7, t);
      radial.set(Math.sin(az), 0, Math.cos(az)); tang.crossVectors(UP, radial);
      const r0 = Math.min(HEART.radius(y) * 0.5, 4.4);
      const lp: THREE.Vector3[] = [], lr: number[] = [];
      const bendA = (rnd() - 0.5) * 0.7;
      for (let k = 0; k <= 7; k++) {
        const u = k / 7;
        const d = HEART.radius(y) * 0.4 + L * u;
        base.set(0, y, 0).addScaledVector(radial, d * Math.cos(el)).addScaledVector(tang, Math.sin(u * 2.4) * L * 0.16 * bendA);
        base.y += d * Math.sin(el) * (1 - 0.35 * u) - Math.sin(u * Math.PI) * L * 0.04 + u * u * L * 0.1;
        lp.push(base.clone()); lr.push(lerp(r0, 0.35, Math.pow(u, 0.6)));
      }
      tube(bark, lp, lr, { segs: 10, uRep: 2, vScale: 1 / 7, cap: true, color: (_j, _y, c) => { c[0] = 0.8; c[1] = 0.79; c[2] = 0.76; } });
      this.limbTips.push(lp[7].clone());
      const shade = lerp(0.6, 1.0, t);
      for (let k = 2; k <= 7; k++) {
        const u = k / 7;
        const size = lerp(15, 21, u) * (0.8 + rnd() * 0.4);
        cloud(lp[k].clone().add(new THREE.Vector3(0, 1.5, 0)), size, shade, k === 7 ? 9 : 6);
        // secondary branchlets
        for (const sgn of [-1, 1]) {
          if (rnd() < 0.25) continue;
          const sl = L * (0.16 + rnd() * 0.14) * (1.1 - u * 0.5);
          const p0 = lp[k].clone();
          const p1 = p0.clone().addScaledVector(tang, sgn * sl * 0.8).addScaledVector(radial, sl * 0.45).add(new THREE.Vector3(0, sl * 0.2, 0));
          tube(bark, [p0, p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(0, sl * 0.06, 0)), p1], [lr[k] * 0.55, lr[k] * 0.32, 0.18], { segs: 6, uRep: 1, vScale: 1 / 5, color: (_j, _y, c) => { c[0] = 0.8; c[1] = 0.79; c[2] = 0.76; } });
          cloud(p1, size * 0.85, shade * 0.95, 5);
          cloud(p0.clone().lerp(p1, 0.55), size * 0.7, shade * 0.85, 3);
        }
      }
    }
    cloud(new THREE.Vector3(0, HEART.top - 6, 0), 24, 1.05, 12);
    cloud(new THREE.Vector3(0, HEART.top - 20, 0), 22, 1.0, 10);

    // --- materials -----------------------------------------------------------------------------
    const bp = texPair('bark_old');
    const bm = new THREE.MeshStandardMaterial({ map: bp.map, normalMap: bp.nra, roughness: 1, vertexColors: true });
    bm.normalScale.setScalar(1.3);
    this.barkMat = patchMaterial(bm, {
      nra: true, canopy: true, key: 'heartbark',
      fragmentPars: /* glsl */ `
        float hpHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float hpNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( hpHash( i ), hpHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( hpHash( i + vec2( 0.0, 1.0 ) ), hpHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
        vec3 hpGlow;`,
      // two-scale bark: the giant unwrap carries the furrows, a fine repeat carries the grain up close
      fragmentColor: /* glsl */ `
        {
          vec3 fine = texture2D( map, vMapUv * 6.0 ).rgb;
          float lum = dot( diffuseColor.rgb, vec3( 0.333 ) );
          diffuseColor.rgb *= 0.55 + fine * 1.9;
          diffuseColor.rgb *= vec3( 0.86, 0.84, 0.8 );
          // moss creeping up the north side and the roots
          float moss = smoothstep( 0.35, 0.75, hpNoise( vMapUv * vec2( 3.0, 1.2 ) ) + ( 0.6 - lum ) ) * smoothstep( 70.0, 4.0, vPhWorld.y - ${gy.toFixed(1)} );
          diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.16, 0.24, 0.07 ) * ( 0.6 + fine.g ), moss * 0.7 );
          // mana: slow amber light breathing in the deepest furrows
          float furrow = smoothstep( 0.2, 0.05, lum ) * smoothstep( 0.35, 0.7, hpNoise( vMapUv * vec2( 5.0, 0.9 ) + vec2( 0.0, - uTime * 0.012 ) ) );
          float pulse = 0.6 + 0.4 * sin( uTime * 0.5 + vPhWorld.y * 0.05 );
          hpGlow = vec3( 1.0, 0.62, 0.2 ) * furrow * pulse * 2.4;
        }`,
      fragmentEnd: `outgoingLight += hpGlow;`,
    });
    const boughs = tex('tex/boughs.webp', true, false);
    const lm = new THREE.MeshStandardMaterial({ map: boughs, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.8 });
    lm.alphaToCoverage = true;
    this.leafMat = patchMaterial(lm, {
      softAlpha: true, key: 'heartleaf',
      vertexPars: `attribute float aWind;`,
      vertexMain: /* glsl */ `{ float g = sin( uTime * 0.4 + position.x * 0.05 + position.z * 0.04 ); transformed.x += g * aWind * 0.25 * uWind.z; transformed.y += sin( uTime * 1.7 + position.x * 0.3 ) * aWind * 0.12 * uWind.z; }`,
      fragmentNormal: LEAF_LIGHT,
    });
    const bMesh = new THREE.Mesh(bark.build(), this.barkMat);
    bMesh.castShadow = true; bMesh.receiveShadow = true;
    const lMesh = new THREE.Mesh(leaf.build(), this.leafMat);
    lMesh.castShadow = false; lMesh.receiveShadow = false;
    this.group.add(bMesh, lMesh);
    this.group.position.set(MANA.x, gy, MANA.z);
    this.group.updateMatrixWorld(true);
    for (const m of [bMesh, lMesh]) { m.matrixAutoUpdate = false; m.updateMatrix(); }
  }
}
