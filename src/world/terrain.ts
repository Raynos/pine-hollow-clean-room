// Forest floor: chunked heightfield mesh with a four-layer, slope-aware ground material.
import * as THREE from 'three';
import { patchMaterial, texPair } from '../core/gfx';
import { heightfield, GRID_HALF, CRAG, MANA } from './layout';
import { noise2, smoothstep, clamp, fbm2 } from '../core/noise';

const STEP = 2; // metres per quad

export class Terrain {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;

  constructor() {
    const hf = heightfield();
    const need = texPair('ground_needles'), moss = texPair('ground_moss'), trail = texPair('ground_trail'), rock = texPair('rock_mossy');
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0 });
    this.material = patchMaterial(mat, {
      canopy: true, key: 'terrain',
      uniforms: {
        tNeedA: { value: need.map }, tNeedN: { value: need.nra }, tMossA: { value: moss.map }, tMossN: { value: moss.nra },
        tTrailA: { value: trail.map }, tTrailN: { value: trail.nra }, tRockA: { value: rock.map }, tRockN: { value: rock.nra },
      },
      vertexPars: /* glsl */ `attribute vec4 splat; varying vec4 vSplat; varying vec3 vTNormal;`,
      vertexMain: /* glsl */ `vSplat = splat; vTNormal = normal;`,
      fragmentPars: /* glsl */ `
        uniform sampler2D tNeedA; uniform sampler2D tNeedN; uniform sampler2D tMossA; uniform sampler2D tMossN;
        uniform sampler2D tTrailA; uniform sampler2D tTrailN; uniform sampler2D tRockA; uniform sampler2D tRockN;
        varying vec4 vSplat; varying vec3 vTNormal;
        vec3 phN; float phRough; float phAO;
        float phHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
        float phNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( phHash( i ), phHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( phHash( i + vec2( 0.0, 1.0 ) ), phHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
      `,
      fragmentColor: /* glsl */ `
        {
          vec3 wp = vPhWorld;
          vec3 gn = normalize( vTNormal );
          vec2 uv = wp.xz * 0.31;
          float macro = phNoise( wp.xz * 0.045 ) * 0.6 + phNoise( wp.xz * 0.17 + 7.0 ) * 0.4;
          float fine = phNoise( wp.xz * 1.9 );
          vec4 aN = texture2D( tNeedA, uv * 1.7 ); vec4 nN = texture2D( tNeedN, uv * 1.7 );   // litter is small: a leaf is a thumb long, not a hand
          vec4 aM = texture2D( tMossA, uv * 0.83 + 0.37 ); vec4 nM = texture2D( tMossN, uv * 0.83 + 0.37 );
          vec4 aT = texture2D( tTrailA, uv * 0.9 ); vec4 nT = texture2D( tTrailN, uv * 0.9 );
          // height-ish blend: bright litter pokes through moss
          float hN = dot( aN.rgb, vec3( 0.33 ) ), hM = dot( aM.rgb, vec3( 0.33 ) );
          // moss in cushions everywhere the ground is left alone, deepest in the damp shade the map marks
          float cush = smoothstep( 0.46, 0.74, phNoise( wp.xz * 0.8 + 13.0 ) * 0.6 + phNoise( wp.xz * 2.7 + 5.0 ) * 0.4 );
          float wM = smoothstep( 0.0, 0.28, vSplat.r + cush * 0.25 + ( macro - 0.5 ) * 0.5 + ( hM - hN ) * 0.6 - 0.16 );
          float wT = smoothstep( 0.0, 0.3, vSplat.g + ( fine - 0.5 ) * 0.35 - 0.3 );
          vec3 alb = mix( aN.rgb * vec3( 0.92, 0.86, 0.76 ) * ( 0.66 + 0.6 * macro ), aM.rgb * vec3( 0.64, 0.8, 0.44 ) * ( 0.62 + 0.6 * fine ), wM );
          vec4 nra = mix( nN, nM, wM );
          // a trodden track: damp earth, darker and smoother down its middle, stones standing pale in it
          float rut = smoothstep( 0.5, 0.95, vSplat.g ) * ( 0.55 + 0.45 * phNoise( wp.xz * 0.7 + 3.0 ) );
          float stone = smoothstep( 0.42, 0.6, dot( aT.rgb, vec3( 0.33 ) ) );
          alb = mix( alb, aT.rgb * mix( vec3( 0.86, 0.78, 0.7 ) * ( 1.0 - 0.34 * rut ), vec3( 1.1, 1.06, 1.0 ), stone ), wT );
          nra = mix( nra, nT, wT );
          // steep ground turns to granite (triplanar)
          float slope = 1.0 - gn.y;
          float wR = smoothstep( 0.2, 0.42, slope + vSplat.b * 0.5 + ( macro - 0.5 ) * 0.12 );
          vec3 bw = pow( abs( gn ), vec3( 5.0 ) ); bw /= ( bw.x + bw.y + bw.z );
          vec2 ux = wp.zy * 0.16, uy = wp.xz * 0.16, uz = wp.xy * 0.16;
          vec4 aR = texture2D( tRockA, ux ) * bw.x + texture2D( tRockA, uy ) * bw.y + texture2D( tRockA, uz ) * bw.z;
          vec4 nRx = texture2D( tRockN, ux ), nRy = texture2D( tRockN, uy ), nRz = texture2D( tRockN, uz );
          vec3 tx = vec3( nRx.xy * 2.0 - 1.0, 0.0 ), ty = vec3( nRy.xy * 2.0 - 1.0, 0.0 ), tz = vec3( nRz.xy * 2.0 - 1.0, 0.0 );
          vec3 rockN = normalize( vec3( 0.0, tx.y, tx.x ) * bw.x * 1.4 + vec3( ty.x, 0.0, ty.y ) * bw.y * 1.4 + vec3( tz.x, tz.y, 0.0 ) * bw.z * 1.4 + gn );
          vec2 gxy = nra.xy * 2.0 - 1.0;
          vec3 groundN = normalize( vec3( gn.x + gxy.x * 0.9, gn.y, gn.z + gxy.y * 0.9 ) );
          alb *= 0.78 + macro * 0.42;
          alb = mix( alb, aR.rgb * vec3( 0.9, 0.9, 0.86 ) * ( 0.8 + macro * 0.3 ), wR );
          phN = normalize( mix( groundN, rockN, wR ) );
          phRough = mix( nra.b, nRx.b * bw.x + nRy.b * bw.y + nRz.b * bw.z, wR );
          phAO = mix( nra.a, nRx.a * bw.x + nRy.a * bw.y + nRz.a * bw.z, wR );
          // damp ground near water
          float wet = vSplat.a;
          alb *= mix( 1.0, 0.55, wet );
          phRough = mix( phRough, 0.28, wet * 0.8 );
          phRough = mix( phRough, 0.46, wT * rut * ( 1.0 - stone ) * 0.7 );
          diffuseColor.rgb = alb;
        }
      `,
    });
    this.material.onBeforeCompile = ((orig) => (sh: Parameters<THREE.Material['onBeforeCompile']>[0], r: THREE.WebGLRenderer) => {
      orig.call(this.material, sh, r);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = phRough;')
        .replace('#include <normal_fragment_maps>', 'normal = normalize( mat3( viewMatrix ) * phN );')
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= phAO; reflectedLight.indirectSpecular *= phAO;');
    })(this.material.onBeforeCompile);

    const CH = 55; // quads per chunk side
    const total = (GRID_HALF * 2) / STEP;
    for (let cz = 0; cz < total; cz += CH) for (let cx = 0; cx < total; cx += CH) {
      const geo = this.chunk(cx, cz, Math.min(CH, total - cx), Math.min(CH, total - cz));
      const m = new THREE.Mesh(geo, this.material);
      m.receiveShadow = true; m.castShadow = false;
      m.matrixAutoUpdate = false;
      this.group.add(m);
    }
    void hf;
  }

  private chunk(cx: number, cz: number, nx: number, nz: number): THREE.BufferGeometry {
    const hf = heightfield();
    const H = (x: number, z: number) => hf.h[clamp(z + hf.half, 0, hf.n - 1) * hf.n + clamp(x + hf.half, 0, hf.n - 1)];
    const vx = nx + 1, vz = nz + 1;
    const pos = new Float32Array(vx * vz * 3), nor = new Float32Array(vx * vz * 3), spl = new Float32Array(vx * vz * 4);
    let p = 0, s = 0;
    for (let j = 0; j < vz; j++) for (let i = 0; i < vx; i++) {
      const x = -GRID_HALF + (cx + i) * STEP, z = -GRID_HALF + (cz + j) * STEP;
      const y = H(x, z);
      pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
      const dx = H(x + 1, z) - H(x - 1, z), dz = H(x, z + 1) - H(x, z - 1);
      const l = Math.hypot(dx, 2, dz);
      nor[p] = -dx / l; nor[p + 1] = 2 / l; nor[p + 2] = -dz / l;
      p += 3;
      const k = (z + hf.half) * hf.n + (x + hf.half);
      const rd = hf.riverDist[k], pd = hf.pathDist[k];
      const moist = smoothstep(22, 1, rd) * 0.75 + fbm2(x * 0.02 - 7, z * 0.02 + 21, 2) * 0.55 + 0.32;
      const dm = Math.hypot(x - MANA.x, z - MANA.z);
      spl[s] = clamp(moist + smoothstep(70, 30, dm) * 0.4, 0, 1);
      spl[s + 1] = smoothstep(1.4, -0.4, pd) * 0.95 + smoothstep(3.5, 0.6, rd) * 0.5;
      spl[s + 2] = smoothstep(60, 20, Math.hypot(x - CRAG.x, z - CRAG.z)) * 0.5 + Math.max(0, noise2(x * 0.03 + 50, z * 0.03) - 0.45);
      spl[s + 3] = smoothstep(1.6, -0.3, rd) * 0.9;
      s += 4;
    }
    const idx = Terrain.gridIndices(nx, nz);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('splat', new THREE.BufferAttribute(spl, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }

  /** Triangles of an nx by nz grid of quads, rows of nx + 1 vertices: every quad a-b / c-d is cut
   *  along its b-c diagonal. The drawn chunks and the physics trimesh both use this, so they agree. */
  static gridIndices(nx: number, nz: number): Uint32Array {
    const vx = nx + 1, idx = new Uint32Array(nx * nz * 6);
    let q = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * vx + i, b = a + 1, c = a + vx, d = c + 1;
      idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d;
    }
    return idx;
  }

  /** Metres per quad of the drawn and physics ground. */
  static readonly STEP = STEP;

  /** Height of the drawn (and physics) ground surface at (x, z): the 2 m triangles exactly, which
   *  differ from the 1 m bilinear `groundHeight` by up to a few centimetres on curved ground. */
  static heightAt(x: number, z: number): number {
    const hf = heightfield();
    const H = (gx: number, gz: number) => hf.h[clamp(gz + hf.half, 0, hf.n - 1) * hf.n + clamp(gx + hf.half, 0, hf.n - 1)];
    const x0 = Math.floor(x / STEP) * STEP, z0 = Math.floor(z / STEP) * STEP;
    const u = (x - x0) / STEP, v = (z - z0) / STEP;
    const ha = H(x0, z0), hb = H(x0 + STEP, z0), hc = H(x0, z0 + STEP), hd = H(x0 + STEP, z0 + STEP);
    // triangle a-c-b holds u + v <= 1; b-c-d the rest
    return u + v <= 1 ? ha + (hb - ha) * u + (hc - ha) * v : hd + (hc - hd) * (1 - u) + (hb - hd) * (1 - v);
  }

  /** Triangle soup of the walkable area for the physics trimesh. */
  static collider(extent = 262): { vertices: Float32Array; indices: Uint32Array } {
    const hf = heightfield();
    const n = Math.floor((extent * 2) / STEP), v = n + 1;
    const vertices = new Float32Array(v * v * 3);
    let p = 0;
    for (let j = 0; j < v; j++) for (let i = 0; i < v; i++) {
      const x = -extent + i * STEP, z = -extent + j * STEP;
      vertices[p++] = x; vertices[p++] = hf.h[(z + hf.half) * hf.n + (x + hf.half)]; vertices[p++] = z;
    }
    return { vertices, indices: Terrain.gridIndices(n, n) };
  }
}
