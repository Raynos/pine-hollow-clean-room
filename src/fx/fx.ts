// Effects: GPU-simulated particles (two draw calls), tracers, impact decals and a pooled flash light.
// Emitting writes a few floats into ring buffers; nothing is simulated on the CPU per frame.
import * as THREE from 'three';
import { disturbWater } from '../world/ripples';
import { shared } from '../core/gfx';

const CAP = 3072, TRACERS = 64, DECALS = 160;
export type Surface = 'ground' | 'wood' | 'stone' | 'metal' | 'water' | 'leaf' | 'flesh';

function atlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d')!;
  const cell = (i: number) => ({ x: (i % 2) * 128, y: (i >> 1) * 128 });
  // 0 soft glow
  { const { x, y } = cell(0); const r = g.createRadialGradient(x + 64, y + 64, 0, x + 64, y + 64, 62); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(x, y, 128, 128); }
  // 1 smoke puff
  { const { x, y } = cell(1); let s = 9; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 46; i++) { const px = x + 64 + (rnd() - 0.5) * 60, py = y + 64 + (rnd() - 0.5) * 60, rr = 14 + rnd() * 22; const r = g.createRadialGradient(px, py, 0, px, py, rr); r.addColorStop(0, 'rgba(255,255,255,0.16)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(px - rr, py - rr, rr * 2, rr * 2); }
    // fade to nothing before the cell edge, or the quad shows as a hard-edged plate
    g.save(); g.beginPath(); g.rect(x, y, 128, 128); g.clip(); g.globalCompositeOperation = 'destination-in'; const m = g.createRadialGradient(x + 64, y + 64, 18, x + 64, y + 64, 60); m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(x, y, 128, 128); g.restore(); g.globalCompositeOperation = 'source-over'; }
  // 2 streak (sparks, tracers)
  { const { x, y } = cell(2); const r = g.createLinearGradient(x, y + 52, x, y + 76); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(x + 6, y + 52, 116, 24);
    // (clipped to this cell: 'destination-in' clears the whole canvas outside what it fills, and it wiped the glow and smoke cells drawn above, so no glow, flame, spark, dust or smoke was ever drawn)
    g.save(); g.beginPath(); g.rect(x, y, 128, 128); g.clip(); g.globalCompositeOperation = 'destination-in'; const m = g.createLinearGradient(x, 0, x + 128, 0); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(0.75, 'rgba(0,0,0,1)'); m.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = m; g.fillRect(x, y, 128, 128); g.restore(); g.globalCompositeOperation = 'source-over'; }
  // 3 chip / leaf shard
  { const { x, y } = cell(3); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 30, y + 70); g.lineTo(x + 58, y + 34); g.lineTo(x + 100, y + 52); g.lineTo(x + 88, y + 86); g.lineTo(x + 50, y + 96); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; return t;   // cells are addressed top row first
}

const P_VS = /* glsl */ `
  attribute vec3 iPos; attribute vec4 iVel; attribute vec4 iTime; attribute vec4 iSize; attribute vec4 iColor;
  uniform float uTime; uniform float uFogDensity;
  varying vec2 vUv; varying vec4 vColor;
  void main() {
    float age = uTime - iTime.x; float t = age / iTime.y;
    if ( t < 0.0 || t > 1.0 ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
    float drag = iVel.w;
    float k = drag > 0.001 ? ( 1.0 - exp( -drag * age ) ) / drag : age;
    vec3 p = iPos + iVel.xyz * k; p.y -= iTime.z * age * age * 0.5 * ( drag > 0.001 ? 1.0 / ( 1.0 + drag * age * 0.35 ) : 1.0 );
    vec4 mv = viewMatrix * vec4( p, 1.0 );
    float size = mix( iSize.x, iSize.y, 1.0 - ( 1.0 - t ) * ( 1.0 - t ) );
    vec2 q = position.xy;
    float cellI = floor( iSize.z + 0.5 );
    if ( iSize.w > 0.0 ) {
      // stretch along the screen-space velocity
      vec3 vv = ( viewMatrix * vec4( iVel.xyz * exp( -drag * age ) - vec3( 0.0, iTime.z * age, 0.0 ), 0.0 ) ).xyz;
      vec2 d = normalize( vv.xy + vec2( 1e-5 ) );
      float len = 1.0 + iSize.w * length( vv ) * 0.05;
      q = d * q.x * len + vec2( -d.y, d.x ) * q.y;
    } else {
      float a = iTime.w * age + iTime.x * 37.0; float c = cos( a ), s = sin( a );
      q = vec2( c * q.x - s * q.y, s * q.x + c * q.y );
    }
    mv.xy += q * size;
    gl_Position = projectionMatrix * mv;
    vUv = ( position.xy + 0.5 ) * 0.5 + vec2( mod( cellI, 2.0 ), floor( cellI * 0.5 ) ) * 0.5;
    float fade = smoothstep( 0.0, 0.08, t ) * ( 1.0 - smoothstep( 0.55, 1.0, t ) );
    float fog = exp( -length( mv.xyz ) * uFogDensity * 0.8 );
    vColor = vec4( iColor.rgb, iColor.a * fade * fog );
  }`;
const P_FS = /* glsl */ `
  uniform sampler2D tMap; uniform float uAdd; varying vec2 vUv; varying vec4 vColor;
  void main() {
    float a = texture2D( tMap, vUv ).a * vColor.a;
    if ( a < 0.003 ) discard;
    gl_FragColor = vec4( vColor.rgb * mix( 1.0, a, uAdd ), mix( a, 0.0, uAdd ) );
  }`;

class Pool {
  readonly mesh: THREE.Mesh;
  private readonly aPos: THREE.InstancedBufferAttribute; private readonly aVel: THREE.InstancedBufferAttribute;
  private readonly aTime: THREE.InstancedBufferAttribute; private readonly aSize: THREE.InstancedBufferAttribute; private readonly aColor: THREE.InstancedBufferAttribute;
  private head = 0; private dirtyLo = CAP; private dirtyHi = -1;
  constructor(map: THREE.Texture, additive: boolean, fogDensity: THREE.IUniform) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(3); this.aVel = mk(4); this.aTime = mk(4); this.aSize = mk(4); this.aColor = mk(4);
    (this.aTime.array as Float32Array).fill(-1e6);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iVel', this.aVel); g.setAttribute('iTime', this.aTime); g.setAttribute('iSize', this.aSize); g.setAttribute('iColor', this.aColor);
    g.instanceCount = CAP;
    const mat = new THREE.ShaderMaterial({
      vertexShader: P_VS, fragmentShader: P_FS, transparent: true, depthWrite: false,
      uniforms: { tMap: { value: map }, uTime: shared.uTime, uAdd: { value: additive ? 1 : 0 }, uFogDensity: fogDensity },
      blending: THREE.CustomBlending, blendSrc: additive ? THREE.OneFactor : THREE.SrcAlphaFactor, blendDst: additive ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 11 : 10;
  }
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, r: number, g: number, b: number, a: number, cell: number, gravity: number, drag: number, stretch: number, spin: number, delay = 0): void {
    const i = this.head; this.head = (i + 1) % CAP;
    const p = this.aPos.array as Float32Array, v = this.aVel.array as Float32Array, t = this.aTime.array as Float32Array, s = this.aSize.array as Float32Array, c = this.aColor.array as Float32Array;
    p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    v[i * 4] = vx; v[i * 4 + 1] = vy; v[i * 4 + 2] = vz; v[i * 4 + 3] = drag;
    t[i * 4] = shared.uTime.value + delay; t[i * 4 + 1] = life; t[i * 4 + 2] = gravity; t[i * 4 + 3] = spin;
    s[i * 4] = s0; s[i * 4 + 1] = s1; s[i * 4 + 2] = cell; s[i * 4 + 3] = stretch;
    c[i * 4] = r; c[i * 4 + 1] = g; c[i * 4 + 2] = b; c[i * 4 + 3] = a;
    if (i < this.dirtyLo) this.dirtyLo = i; if (i > this.dirtyHi) this.dirtyHi = i;
  }
  flush(): void {
    if (this.dirtyHi < 0) return;
    for (const a of [this.aPos, this.aVel, this.aTime, this.aSize, this.aColor]) { a.clearUpdateRanges(); a.addUpdateRange(this.dirtyLo * a.itemSize, (this.dirtyHi - this.dirtyLo + 1) * a.itemSize); a.needsUpdate = true; }
    this.dirtyLo = CAP; this.dirtyHi = -1;
  }
}

const rnd = Math.random;
const sr = () => rnd() * 2 - 1;
const _n = new THREE.Vector3(), _t = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const Z = new THREE.Vector3(0, 0, 1);

export class Fx {
  readonly group = new THREE.Group();
  /** separate pool drawn in the weapon view (muzzle flash in first person) */
  readonly viewGroup = new THREE.Group();
  private readonly add: Pool; private readonly alpha: Pool; private readonly vAdd: Pool; private readonly vAlpha: Pool;
  private readonly fogDensity = { value: 0.0044 };
  /** the air's density this frame (for anything else that fades into it) */
  get haze(): number { return this.fogDensity.value; }
  private readonly tracer: THREE.Mesh; private readonly tA: THREE.InstancedBufferAttribute; private readonly tB: THREE.InstancedBufferAttribute; private readonly tT: THREE.InstancedBufferAttribute; private readonly tC: THREE.InstancedBufferAttribute;
  private tHead = 0;
  private readonly decals: THREE.InstancedMesh; private dHead = 0; private readonly dBirth = new Float32Array(DECALS);
  private readonly dAttr: THREE.InstancedBufferAttribute;
  readonly flash = new THREE.PointLight(0xffc080, 0, 14, 1.6);
  private flashT = 0; private flashDur = 0.06; private flashPeak = 0;

  constructor() {
    const map = atlas();
    this.add = new Pool(map, true, this.fogDensity); this.alpha = new Pool(map, false, this.fogDensity);
    this.vAdd = new Pool(map, true, { value: 0 }); this.vAlpha = new Pool(map, false, { value: 0 });
    this.group.add(this.alpha.mesh, this.add.mesh, this.flash);
    this.viewGroup.add(this.vAlpha.mesh, this.vAdd.mesh);
    // ---- tracers
    {
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const mk = (n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(TRACERS * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
      this.tA = mk(3); this.tB = mk(3); this.tT = mk(4); this.tC = mk(3); (this.tT.array as Float32Array).fill(-1e6);
      g.setAttribute('iA', this.tA); g.setAttribute('iB', this.tB); g.setAttribute('iT', this.tT); g.setAttribute('iC', this.tC); g.instanceCount = TRACERS;
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime },
        vertexShader: /* glsl */ `
          attribute vec3 iA; attribute vec3 iB; attribute vec4 iT; attribute vec3 iC; uniform float uTime; varying vec2 vUv; varying vec3 vC; varying float vA;
          void main() {
            float age = uTime - iT.x; float total = length( iB - iA ); float head = age * iT.z; float streak = min( iT.w, total );
            if ( age < 0.0 || head - streak > total ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
            vec3 dir = ( iB - iA ) / max( total, 1e-3 );
            float d = clamp( head - streak * ( 1.0 - position.x ), 0.0, total );
            vec3 p = iA + dir * d;
            vec3 toCam = normalize( cameraPosition - p );
            vec3 side = normalize( cross( dir, toCam ) );
            float w = iT.y * ( 1.0 + distance( cameraPosition, p ) * 0.02 );
            p += side * position.y * w;
            gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
            vUv = vec2( position.x, position.y + 0.5 ); vC = iC; vA = smoothstep( 0.0, 3.0, head );
          }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; varying vec3 vC; varying float vA;
          void main() { float e = 1.0 - abs( vUv.y - 0.5 ) * 2.0; float a = e * e * smoothstep( 0.0, 0.7, vUv.x ) * vA; gl_FragColor = vec4( vC * a, 1.0 ); }`,
      });
      this.tracer = new THREE.Mesh(g, mat); this.tracer.frustumCulled = false; this.tracer.renderOrder = 12;
      this.group.add(this.tracer);
    }
    // ---- decals
    {
      const g = new THREE.PlaneGeometry(1, 1);
      this.dAttr = new THREE.InstancedBufferAttribute(new Float32Array(DECALS * 2), 2); this.dAttr.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute('iD', this.dAttr);
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uTime: shared.uTime },
        vertexShader: /* glsl */ `attribute vec2 iD; uniform float uTime; varying vec2 vUv; varying float vA; varying float vK;
          void main() { vUv = uv; vK = iD.y; vA = 1.0 - smoothstep( 18.0, 26.0, uTime - iD.x ); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }`,
        fragmentShader: /* glsl */ `varying vec2 vUv; varying float vA; varying float vK;
          void main() { vec2 p = vUv - 0.5; float r = length( p ) * 2.0; float ang = atan( p.y, p.x );
            float rag = 0.72 + 0.2 * sin( ang * 5.0 + vK * 40.0 ) + 0.1 * sin( ang * 11.0 + vK * 13.0 );
            float hole = 1.0 - smoothstep( 0.2 * rag, 0.34 * rag, r ); float scorch = ( 1.0 - smoothstep( 0.3, 1.0 * rag, r ) ) * 0.55;
            float a = max( hole, scorch ) * vA; if ( a < 0.01 ) discard;
            gl_FragColor = vec4( mix( vec3( 0.05, 0.04, 0.03 ), vec3( 0.01 ), hole ), a ); }`,
      });
      this.decals = new THREE.InstancedMesh(g, mat, DECALS); this.decals.frustumCulled = false; this.decals.renderOrder = 2;
      _m.makeScale(0, 0, 0); for (let i = 0; i < DECALS; i++) this.decals.setMatrixAt(i, _m);
      this.group.add(this.decals);
    }
  }

  update(dt: number, fogDensity: number): void {
    this.fogDensity.value = fogDensity;
    this.add.flush(); this.alpha.flush(); this.vAdd.flush(); this.vAlpha.flush();
    if (this.flashT > 0) { this.flashT -= dt; this.flash.intensity = this.flashPeak * Math.max(0, this.flashT / this.flashDur); } else this.flash.intensity = 0;
  }

  light(pos: THREE.Vector3, color: number, intensity: number, dur = 0.07, dist = 16): void {
    this.flash.position.copy(pos); this.flash.color.setHex(color); this.flash.distance = dist; this.flashPeak = intensity; this.flashDur = dur; this.flashT = dur;
  }

  tracerLine(a: THREE.Vector3, b: THREE.Vector3, r: number, g: number, bl: number, width = 0.03, speed = 420, streak = 14): void {
    const i = this.tHead; this.tHead = (i + 1) % TRACERS;
    (this.tA.array as Float32Array).set([a.x, a.y, a.z], i * 3); (this.tB.array as Float32Array).set([b.x, b.y, b.z], i * 3);
    (this.tT.array as Float32Array).set([shared.uTime.value, width, speed, streak], i * 4); (this.tC.array as Float32Array).set([r, g, bl], i * 3);
    this.tA.needsUpdate = this.tB.needsUpdate = this.tT.needsUpdate = this.tC.needsUpdate = true;
  }

  decal(pos: THREE.Vector3, normal: THREE.Vector3, size: number): void {
    const i = this.dHead; this.dHead = (i + 1) % DECALS;
    _q.setFromUnitVectors(Z, normal); _s.set(size, size, size); _p.copy(pos).addScaledVector(normal, 0.012);
    _m.compose(_p, _q, _s); this.decals.setMatrixAt(i, _m); this.decals.instanceMatrix.needsUpdate = true;
    (this.dAttr.array as Float32Array).set([shared.uTime.value, rnd()], i * 2); this.dAttr.needsUpdate = true; this.dBirth[i] = shared.uTime.value;
  }

  /** Muzzle flash + smoke. `view` = emit into the first-person weapon layer (positions in view space). */
  muzzle(pos: THREE.Vector3, dir: THREE.Vector3, scale: number, hot: [number, number, number], view: boolean, smoke = 1): void {
    const A = view ? this.vAdd : this.add, S = view ? this.vAlpha : this.alpha;
    const k = view ? 0.34 : 1;
    A.spawn(pos.x, pos.y, pos.z, dir.x * 2 * k, dir.y * 2 * k, dir.z * 2 * k, 0.045, 0.17 * scale * k, 0.34 * scale * k, hot[0] * 1.9, hot[1] * 1.9, hot[2] * 1.9, 1, 0, 0, 0, 0, 0);   // (a glow sprite much brighter than 1.5 burns out to a flat disc)
    for (let i = 0; i < 5; i++) A.spawn(pos.x, pos.y, pos.z, (dir.x * (6 + rnd() * 9) + sr() * 2.4) * k, (dir.y * (6 + rnd() * 9) + sr() * 2.4) * k, (dir.z * (6 + rnd() * 9) + sr() * 2.4) * k, 0.04 + rnd() * 0.025, 0.16 * scale * k, 0.04 * scale * k, hot[0] * 2.2, hot[1] * 1.6, hot[2] * 1.0, 1, 2, 0, 0, 1.6, 0);
    for (let i = 0; i < 6 * smoke; i++) A.spawn(pos.x, pos.y, pos.z, (dir.x * (10 + rnd() * 22) + sr() * 6) * k, (dir.y * (10 + rnd() * 22) + sr() * 6) * k, (dir.z * (10 + rnd() * 22) + sr() * 6) * k, 0.12 + rnd() * 0.2, 0.03 * k, 0.008 * k, 2.2, 1.2, 0.4, 1, 2, 9, 3, 1.2, 0);
    for (let i = 0; i < 4 * smoke; i++) S.spawn(pos.x + dir.x * 0.1 * k, pos.y + dir.y * 0.1 * k, pos.z + dir.z * 0.1 * k, (dir.x * (1 + rnd() * 2.2) + sr() * 0.4) * k, (dir.y * (1 + rnd() * 2.2) + sr() * 0.4 + 0.3) * k, (dir.z * (1 + rnd() * 2.2) + sr() * 0.4) * k, 0.5 + rnd() * 0.7, 0.14 * scale * k, (0.6 + rnd() * 0.45) * scale * k, 0.6, 0.58, 0.55, 0.12, 1, -0.3, 2.2, 0, sr() * 0.8);
  }

  /** Bullet / arrow impact on the world. */
  impact(pos: THREE.Vector3, normal: THREE.Vector3, surface: Surface, power = 1): void {
    // lane R4-B: a shot into a creature now reaches here as 'flesh' (point, normal back along the shot).
    // No effect drawn for it yet (the lead's hook): the creature's own burst is hit(), from enemyHit.
    if (surface === 'flesh') return;
    _n.copy(normal); _t.set(_n.y, _n.z, _n.x).cross(_n).normalize(); _b.crossVectors(_n, _t);
    const vel = (out: THREE.Vector3, spread: number, sp: number) => out.copy(_n).multiplyScalar(sp * (0.5 + rnd() * 0.5)).addScaledVector(_t, sr() * spread * sp).addScaledVector(_b, sr() * spread * sp);
    const col = surface === 'wood' ? [0.42, 0.3, 0.17] : surface === 'stone' ? [0.5, 0.5, 0.48] : surface === 'metal' ? [0.5, 0.5, 0.52] : surface === 'leaf' ? [0.2, 0.34, 0.12] : [0.3, 0.25, 0.17];
    if (surface === 'water') {
      disturbWater(pos.x, pos.z, power);
      for (let i = 0; i < 10; i++) { vel(_p, 0.35, 5 * power); this.alpha.spawn(pos.x, pos.y, pos.z, _p.x, Math.abs(_p.y) + 2, _p.z, 0.5 + rnd() * 0.3, 0.05, 0.14, 0.8, 0.9, 1, 0.5, 0, 12, 0.6, 0.6, 0); }
      this.alpha.spawn(pos.x, pos.y + 0.05, pos.z, 0, 0.6, 0, 0.6, 0.2, 1.4, 0.85, 0.92, 1, 0.3, 1, 0, 1, 0, 0.4);
      return;
    }
    // dust / smoke puff
    for (let i = 0; i < 3; i++) { vel(_p, 0.5, 1.6 * power); this.alpha.spawn(pos.x, pos.y, pos.z, _p.x, _p.y + 0.3, _p.z, 0.55 + rnd() * 0.6, 0.12, (0.55 + rnd() * 0.4) * power, col[0] * 1.5, col[1] * 1.5, col[2] * 1.5, 0.32, 1, -0.2, 2.6, 0, sr()); }
    // chips
    const chips = surface === 'ground' ? 7 : 9;
    for (let i = 0; i < chips; i++) { vel(_p, 0.8, 5.5 * power); this.alpha.spawn(pos.x, pos.y, pos.z, _p.x, _p.y + 1.2, _p.z, 0.45 + rnd() * 0.45, 0.035 + rnd() * 0.05, 0.02, col[0] * (0.6 + rnd() * 0.7), col[1] * (0.6 + rnd() * 0.7), col[2] * (0.6 + rnd() * 0.7), 1, 3, 13, 0.8, 0, sr() * 14); }
    if (surface === 'stone' || surface === 'metal') {
      for (let i = 0; i < 10; i++) { vel(_p, 0.9, 11 * power); this.add.spawn(pos.x, pos.y, pos.z, _p.x, _p.y, _p.z, 0.12 + rnd() * 0.22, 0.03, 0.008, 2.4, 1.4, 0.5, 1, 2, 16, 1.5, 1.3, 0); }
      this.add.spawn(pos.x, pos.y, pos.z, 0, 0, 0, 0.06, 0.12, 0.3, 1.2, 0.8, 0.4, 1, 0, 0, 0, 0, 0);
    }
    if (surface !== 'ground' && surface !== 'leaf') this.decal(pos, normal, surface === 'wood' ? 0.11 : 0.09);
  }

  /** Non-gory hit feedback on a creature: a burst of amber mana sparks and bark-dust. */
  hit(pos: THREE.Vector3, dir: THREE.Vector3, crit: boolean, tint: [number, number, number] = [1, 0.62, 0.2]): void {
    const n = crit ? 16 : 8;
    for (let i = 0; i < n; i++) this.add.spawn(pos.x, pos.y, pos.z, -dir.x * (1 + rnd() * 3) + sr() * 3.2, -dir.y * 2 + rnd() * 3.5 + sr() * 2, -dir.z * (1 + rnd() * 3) + sr() * 3.2, 0.25 + rnd() * 0.35, 0.05 + rnd() * 0.04, 0.012, tint[0] * (crit ? 3.4 : 2.2), tint[1] * (crit ? 3.4 : 2.2), tint[2] * (crit ? 3.4 : 2.2), 1, 2, 9, 2.2, 1.1, 0);
    this.add.spawn(pos.x, pos.y, pos.z, 0, 0, 0, crit ? 0.14 : 0.09, 0.12, crit ? 0.6 : 0.36, tint[0] * 1.1, tint[1] * 1.1, tint[2] * 1.1, 1, 0, 0, 0, 0, 0);
    for (let i = 0; i < 3; i++) this.alpha.spawn(pos.x, pos.y, pos.z, sr() * 1.2 + dir.x, 0.5 + rnd(), sr() * 1.2 + dir.z, 0.4 + rnd() * 0.4, 0.1, 0.5, 0.2, 0.16, 0.1, 0.35, 1, -0.2, 2.5, 0, sr());
  }

  /** A defeated creature comes apart into rising motes of light. */
  dissolve(pos: THREE.Vector3, radius: number, height: number, tint: [number, number, number] = [1, 0.7, 0.3], dur = 1.2): void {
    const n = Math.min(90, Math.round(40 + radius * 30));
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * radius, y = rnd() * height;
      this.add.spawn(pos.x + Math.cos(a) * r, pos.y + y, pos.z + Math.sin(a) * r, Math.cos(a) * 0.5 + sr() * 0.3, 0.6 + rnd() * 1.6, Math.sin(a) * 0.5 + sr() * 0.3, 1.1 + rnd() * 1.4, 0.03 + rnd() * 0.05, 0.01, tint[0] * 2, tint[1] * 2, tint[2] * 2, 1, 0, -0.5, 0.8, 0, 0, rnd() * dur);
    }
    for (let i = 0; i < 8; i++) this.alpha.spawn(pos.x + sr() * radius * 0.6, pos.y + rnd() * height, pos.z + sr() * radius * 0.6, sr() * 0.4, 0.3 + rnd() * 0.5, sr() * 0.4, 1 + rnd(), 0.4, 1.3, 0.3, 0.26, 0.2, 0.22, 1, -0.1, 1.2, 0, sr() * 0.5, rnd() * dur * 0.6);
    this.add.spawn(pos.x, pos.y + height * 0.5, pos.z, 0, 0.4, 0, 0.5, radius * 0.6, radius * 2, tint[0] * 0.4, tint[1] * 0.4, tint[2] * 0.4, 1, 0, 0, 0, 0, 0, dur * 0.5);
  }

  dust(pos: THREE.Vector3, amount = 1, col: [number, number, number] = [0.42, 0.36, 0.27]): void {
    for (let i = 0; i < 4 * amount; i++) this.alpha.spawn(pos.x + sr() * 0.2, pos.y + 0.05, pos.z + sr() * 0.2, sr() * 1.2, 0.3 + rnd() * 0.5, sr() * 1.2, 0.6 + rnd() * 0.5, 0.15, 0.7 + rnd() * 0.4, col[0], col[1], col[2], 0.2, 1, -0.1, 2.4, 0, sr());
  }
  splash(pos: THREE.Vector3, power = 1): void {
    for (let i = 0; i < 16 * power; i++) this.alpha.spawn(pos.x + sr() * 0.2, pos.y, pos.z + sr() * 0.2, sr() * 2.2 * power, 2 + rnd() * 3.4 * power, sr() * 2.2 * power, 0.5 + rnd() * 0.4, 0.05, 0.16, 0.82, 0.9, 1, 0.5, 0, 12, 0.5, 0.7, 0);
    this.alpha.spawn(pos.x, pos.y + 0.03, pos.z, 0, 0.4, 0, 0.9, 0.3, 2.2 * power, 0.85, 0.92, 1, 0.25, 1, 0, 1, 0, 0.3);
  }
  /** generic glowing burst (level up, pickups, telegraph pops, boss effects) */
  burst(pos: THREE.Vector3, n: number, speed: number, life: number, size: number, col: [number, number, number], up = 0, gravity = 0): void {
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.283, e = Math.acos(sr());
      this.add.spawn(pos.x, pos.y, pos.z, Math.sin(e) * Math.cos(a) * speed * (0.4 + rnd()), Math.cos(e) * speed * (0.4 + rnd()) + up, Math.sin(e) * Math.sin(a) * speed * (0.4 + rnd()), life * (0.6 + rnd() * 0.8), size, size * 0.2, col[0], col[1], col[2], 1, 0, gravity, 1.6, 0, 0);
    }
  }
  /** continuous camp-fire flames: call every frame */
  flame(pos: THREE.Vector3, size: number, dt: number): void {
    this.flameAcc += dt * 34;
    while (this.flameAcc > 1) {
      this.flameAcc -= 1;
      const a = rnd() * 6.283, r = rnd() * 0.22 * size, hot = rnd();
      this.add.spawn(pos.x + Math.cos(a) * r, pos.y + rnd() * 0.1, pos.z + Math.sin(a) * r, sr() * 0.25, (1.1 + rnd() * 1.3) * size, sr() * 0.25, 0.45 + rnd() * 0.4, 0.42 * size, 0.07 * size, 1.3 + hot * 0.6, 0.27 + hot * 0.3, 0.025 + hot * 0.06, 0.9, 1, -0.6, 0.6, 0, sr() * 2);
      if (rnd() < 0.5) this.add.spawn(pos.x + sr() * 0.08 * size, pos.y + 0.06, pos.z + sr() * 0.08 * size, 0, 0.5 * size, 0, 0.3, 0.3 * size, 0.12 * size, 1.4, 0.58, 0.09, 0.8, 0, 0, 0, 0, 0);
      if (rnd() < 0.1) this.add.spawn(pos.x + sr() * 0.2, pos.y + 0.3, pos.z + sr() * 0.2, sr() * 0.8, 1.6 + rnd() * 2.2, sr() * 0.8, 0.9 + rnd() * 0.9, 0.03, 0.01, 4, 1.6, 0.3, 1, 0, -0.4, 0.5, 0, 0);
      if (rnd() < 0.06) this.alpha.spawn(pos.x, pos.y + 0.9 * size, pos.z, sr() * 0.2, 0.9, sr() * 0.2, 3.5, 0.4 * size, 1.8 * size, 0.2, 0.19, 0.18, 0.14, 1, -0.15, 0.4, 0, sr() * 0.4);
    }
  }
  private flameAcc = 0;
  /** single glow / smoke sprite for bespoke effects */
  glow(pos: THREE.Vector3, size0: number, size1: number, life: number, col: [number, number, number], vy = 0): void {
    // a big glow brighter than about 1.4 burns out to a flat disc: keep the hue, hold the peak (small ones may run hotter)
    const cap = Math.max(size0, size1) > 0.25 ? 1.4 : 2.4, k = Math.min(1, cap / Math.max(col[0], col[1], col[2], 1e-3));
    this.add.spawn(pos.x, pos.y, pos.z, 0, vy, 0, life, size0, size1, col[0] * k, col[1] * k, col[2] * k, 1, 0, 0, 0, 0, 0);
  }
  smoke(pos: THREE.Vector3, size: number, life: number, col: [number, number, number], alpha = 0.25, vy = 0.5): void { this.alpha.spawn(pos.x, pos.y, pos.z, sr() * 0.3, vy, sr() * 0.3, life, size * 0.4, size, col[0], col[1], col[2], alpha, 1, -0.1, 1, 0, sr() * 0.5); }
  /** ejected casing (view layer) */
  casing(pos: THREE.Vector3, vel: THREE.Vector3): void { this.vAlpha.spawn(pos.x, pos.y, pos.z, vel.x, vel.y, vel.z, 0.5, 0.012, 0.012, 0.85, 0.66, 0.3, 1, 3, 3.2, 0.2, 0, 24); }
}
