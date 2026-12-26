// Renderer, lighting rig, atmosphere and the HDR post chain (bloom, light shafts, AgX grade).
import {Resolution} from './resolution';
import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { OCC_GLSL, OCC_MAX } from '../game/occluders';
import { contactShader, forestLightShader } from './contact';

/** Direction from the world toward the sun: low morning sun in the north-east. */
export const SUN_DIR = new THREE.Vector3(0.46, 0.56, -0.79).normalize();
export const SUN_COLOR = new THREE.Color(1.0, 0.78, 0.52);

const glv = (v: THREE.Vector3 | THREE.Color) => ('isColor' in v ? `vec3(${v.r.toFixed(4)}, ${v.g.toFixed(4)}, ${v.b.toFixed(4)})` : `vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`);

// -------------------------------------------------------------------------------------------
// Global atmosphere: every lit material gets height fog with forward sun scattering.
// scene.fog is a THREE.Fog whose `near` carries the sun-scatter amount and `far` the density.
const FOG_COMMON = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  uniform float fogNear;
  uniform float fogFar;
  varying float vFogDepth;
  varying vec3 vFogWorld;
  #define PH_SUN_DIR ${glv(SUN_DIR)}
  vec4 phFogEval( vec3 wp ) {
    vec3 rd = wp - cameraPosition;
    float dist = length( rd );
    rd /= max( dist, 1e-4 );
    float hc = exp( - max( cameraPosition.y - 4.0, 0.0 ) * 0.02 );
    float hf = exp( - max( wp.y - 4.0, 0.0 ) * 0.02 );
    float dens = fogFar * mix( 0.14, 1.0, 0.5 * ( hc + hf ) );
    float far = dist * fogFar * 0.5;   // aerial perspective: the far distance hazes over whatever its height
    // the air is clear at arm's length: the first metres carry a third of the haze their length would, so near
    // trunks and boughs keep their darks (the targets' depth: crisp and dark near, pale far)
    float near = dist * dist / ( dist + 24.0 ) * 1.22;
    float f = 1.0 - exp( - near * dens - far * far );
    float s = max( dot( rd, PH_SUN_DIR ), 0.0 );
    float s2 = s * s; float s8 = s2 * s2 * s2 * s2;
    vec3 c = fogColor + vec3( 1.0, 0.62, 0.3 ) * ( s8 * 0.5 + s8 * s8 * s8 * s8 * 0.8 ) * fogNear;
    c += fogColor * 0.35 * ( 1.0 - hf ) * fogNear;
    return vec4( c, f );
  }
#endif
`;
THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogWorld;
#endif
`;
THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogWorld = cameraPosition + ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;
#endif
`;
THREE.ShaderChunk.fog_pars_fragment = FOG_COMMON;
THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  vec4 phFog = phFogEval( vFogWorld );
  gl_FragColor.rgb = mix( gl_FragColor.rgb, phFog.rgb, phFog.a );
#endif
`;
// Beyond the shadow cascades, direct light falls back to a baked canopy shade (see patchMaterial).
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /float shadow = 1\.0;(\s*\/\/ walk the cascades)/,
  'float shadow = PH_FAR_SHADE;$1',
).replace('#if NUM_SUN_LIGHT_SHADOWS > 0', '#ifndef PH_FAR_SHADE\n#define PH_FAR_SHADE 1.0\n#endif\n#ifndef PH_DAPPLE\n#define PH_DAPPLE( s ) ( s )\n#endif\n#if NUM_SUN_LIGHT_SHADOWS > 0')
  // the sun's shadow, near or far, is then broken by the boughs overhead where a realm has them (phDapple)
  .replace(/(smoothstep\( cascade\.z, cascade\.y, viewDepth \) \);[\s\S]*?)return shadow;/, '$1return PH_DAPPLE( shadow );');
if (!THREE.ShaderChunk.shadowmap_pars_fragment.includes('return PH_DAPPLE( shadow );')) throw new Error('gfx: the sun shadow chunk changed shape');

/** Uniforms shared by every patched material. */
export const shared = {
  uTime: { value: 0 },
  uCanopy: { value: null as THREE.Texture | null }, // r = canopy transmittance over the world footprint
  uCanopyScale: { value: new THREE.Vector4(1 / 660, 0.5, 0, 0) }, // uv = xz * x + y
  uWind: { value: new THREE.Vector4(1, 0, 0.35, 0) }, // dir.xz, strength, gust
  uWet: { value: 0 },
  uSoil: { value: 0.55 }, // retained surface moisture after the sky clears
  uCloud: { value: 0.18 },
  uIndoors: { value: 0 }, // 0 under the sky, 1 inside a building (eased): lit windows glow only from outside
  /** lane R: the hunter's chest (xyz) and how much the third-person view sees her (w, 0..1): foliage on the line from the lens to her thins out (nearFade) */
  uSight: { value: new THREE.Vector4(0, -1e4, 0, 0) },
  /** lane W: the thin uprights (x, z, drawn radius, foot height) cut where they cross the line from the lens to the
   *  hunter (uOccS: her middle, w how much the view sees her) or to the person she talks to (uOccS2); see src/game/occluders.ts */
  uOcc: { value: Array.from({ length: OCC_MAX }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uOccS: { value: new THREE.Vector4(0, -1e4, 0, 0) },
  uOccS2: { value: new THREE.Vector4(0, -1e4, 0, 0) },
};

export interface PatchOpts {
  /** normalMap holds packed normal.xy / roughness / ao */
  nra?: boolean;
  /** sample the baked canopy shade beyond the shadow cascades */
  canopy?: boolean;
  /** extra GLSL: [vertex pars, vertex main (after begin_vertex), fragment pars, fragment main (after map_fragment)] */
  vertexPars?: string; vertexMain?: string; fragmentPars?: string; fragmentColor?: string; fragmentNormal?: string; fragmentEnd?: string;
  /** foliage: map texture alpha straight to MSAA coverage so thin needles thin out softly instead of clumping into blobs */
  softAlpha?: boolean;
  /** foliage thins out (screen-door) within arm's reach of the lens, so a crown the camera backs into never blacks out the view;
   *  a number is how far out the thinning reaches, metres (3 when true). Lane R: it also thins on the line from the lens to the
   *  hunter (shared.uSight), so leaves between the two never hide her */
  nearFade?: boolean | number;
  /** Fade suspended bridge hardware together along its height, preserving a close first-person look. */
  rigging?: boolean;
  /** lane W: wood that thin uprights are made of (posts, trunks): cut where one crosses the third-person sight line (shared.uOcc) */
  occ?: boolean;
  uniforms?: Record<string, THREE.IUniform>;
  key?: string;
}

/** Geometry using this existing shader feature can admit the camera through a post. */
export const thinFadeMaterials = new WeakSet<THREE.Material>();

/** Extends a built-in three material with Pine Hollow's shared shading features. */
export function patchMaterial<T extends THREE.Material>(mat: T, o: PatchOpts = {}): T {
  if (o.occ) thinFadeMaterials.add(mat);
  else thinFadeMaterials.delete(mat);
  const key = `ph:${o.rigging ? 'r' : ''}${o.key ?? ''}:${o.nra ? 1 : 0}${o.canopy ? 1 : 0}${o.softAlpha ? 1 : 0}${o.nearFade ? String(o.nearFade) : 0}${o.occ ? 'o' : ''}:${(o.vertexMain ?? '').length}:${(o.fragmentColor ?? '').length}:${(o.fragmentNormal ?? '').length}:${(o.fragmentEnd ?? '').length}`;
  mat.customProgramCacheKey = () => key;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, o.uniforms ?? {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform vec4 uWind;\nvarying vec3 vPhWorld;\n${o.nra ? 'attribute vec3 aLampLit;\nvarying vec3 vLampLit;\n' : ''}${o.vertexPars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.nra ? 'vLampLit = aLampLit;\n' : ''}${o.vertexMain ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvPhWorld = cameraPosition + ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;`);
    let fs = sh.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform float uTime;
uniform float uWet;
uniform float uSoil;
uniform sampler2D uCanopy;
uniform vec4 uCanopyScale;
varying vec3 vPhWorld;
const vec3 phSunDir = ${glv(SUN_DIR)};
${o.canopy ? '#define PH_CANOPY\n#define PH_FAR_SHADE phCanopyShade()\n#define PH_DAPPLE( s ) phDapple( s )' : ''}
${o.fragmentPars ?? ''}`,
    );
    if (o.canopy) {
      fs = fs.replace('#include <shadowmap_pars_fragment>', `
float phDapH( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float phDapN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( phDapH( i ), phDapH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( phDapH( i + vec2( 0.0, 1.0 ) ), phDapH( i + vec2( 1.0, 1.0 ) ), f.x ), f.y ); }
float phCanopyShade() {
  vec2 uv = vPhWorld.xz * uCanopyScale.x + uCanopyScale.y;
  return texture2D( uCanopy, uv ).r;
}
// In the treetops the canopy map is clear (it is the crowns seen from below), but boughs overhead still break
// the sun into streaks that lie along it. uCanopyScale.z is how much of the light they take; .w is unused.
// A treetop deck also lies under its own tree, whose shadow was one flat dark sheet over most of a plaza:
// the crown is leaves, not a roof, so small coins of sun fall through that shadow too.
float phDapple( float s ) {
  if ( uCanopyScale.z <= 0.0 ) return s;
  // leaf light: patches a stride across, a little longer along the sun's lie, with small holes of sun inside
  // the shade and small leaves of shade inside the sun (it was long soft streaks, which read as one flat wedge)
  vec2 w = vPhWorld.xz + vPhWorld.y * vec2( 0.45, 0.3 ), q = vec2( dot( w, vec2( 0.83, 0.56 ) ) * 0.62, dot( w, vec2( - 0.56, 0.83 ) ) );
  float d = phDapN( q * 0.62 ) * 0.5 + phDapN( q * 1.7 + 17.0 ) * 0.32 + phDapN( q * 4.6 + 5.0 ) * 0.18;
  float coins = smoothstep( 0.6, 0.68, phDapN( q * 0.9 + 41.0 ) * 0.6 + phDapN( q * 2.6 + 9.0 ) * 0.4 );
  return s * ( 1.0 - uCanopyScale.z * ( 1.0 - smoothstep( 0.44, 0.56, d ) ) ) + ( 1.0 - s ) * uCanopyScale.z * 0.5 * coins;
}
#include <shadowmap_pars_fragment>`);
    }
    if (o.nra) {
      fs = fs
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness;
#ifdef USE_NORMALMAP
  vec4 phNRA = texture2D( normalMap, vNormalMapUv );
  roughnessFactor *= phNRA.b;
#else
  vec4 phNRA = vec4( 0.5, 0.5, 1.0, 1.0 );
#endif`)
        .replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP
  vec3 mapN = vec3( phNRA.xy * 2.0 - 1.0, 0.0 );
  mapN.xy *= normalScale;
  mapN.z = sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) );
  vec3 phNm = tbn * mapN;   // a face with no uv gradient has no tangent frame: keep its own normal
  if ( dot( phNm, phNm ) > 1e-8 ) normal = normalize( phNm );
#endif
${o.fragmentNormal ?? ''}`)
        .replace('#include <aomap_fragment>', `float ambientOcclusion = phNRA.a;
reflectedLight.indirectDiffuse *= ambientOcclusion;
reflectedLight.indirectSpecular *= ambientOcclusion * ambientOcclusion;`);
    }
    if (o.occ) fs = fs.replace('varying vec3 vPhWorld;', `varying vec3 vPhWorld;\n${OCC_GLSL.pars}`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${OCC_GLSL.main}`);
    if (o.fragmentColor) fs = fs.replace('#include <map_fragment>', `#include <map_fragment>\n${o.fragmentColor}`);
    if (o.fragmentNormal && !o.nra) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fragmentNormal}`);
    if (o.nearFade) {
      // gone inside 45% of the range: a bough a stride from the lens was still a fifth there, and a fifth of a card that
      // fills the screen is a screen of dots
      const far = typeof o.nearFade === 'number' ? o.nearFade : 3.0, near = far * 0.45;
      fs = fs.replace('#include <common>', '#include <common>\nuniform vec4 uSight;').replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
{ float phIg = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
  float phNd = length( vViewPosition );
  ${o.rigging ? `vec3 phDelta = vPhWorld - cameraPosition;
    float phNear = length(vec3(phDelta.xz, max(0.,abs(phDelta.y)-4.6)));
    phNd = mix(phNd * 6., phNear, uSight.w);` : ''}
  if ( phNd < ${far.toFixed(2)} && phIg > smoothstep( ${near.toFixed(2)}, ${far.toFixed(2)}, phNd ) ) discard;
  vec3 phSl = uSight.xyz - cameraPosition; float phSL = dot( phSl, phSl );
  if ( uSight.w > 0.01 && phSL > 0.25 ) {
    float phT = clamp( dot( vPhWorld - cameraPosition, phSl ) / phSL, 0.0, 1.0 );
    float phR = length( vPhWorld - cameraPosition - phSl * phT ), phK = 0.3 + 0.75 * phT;   // the cone from the lens to her whole body
    if ( phT < 0.94 && phIg < uSight.w * ( 1.0 - smoothstep( 0.55 * phK, phK, phR ) ) * ( 1.0 - smoothstep( 0.82, 0.94, phT ) ) ) discard;
  } }`);
    }
    // A cut-out card: a sharp edge one pixel wide near. Minified past its detail, the card's alpha averages to a
    // flat grey that the cut-off would draw as a solid slab (a bough as a paper shape): there it keeps its
    // averaged cover instead, which multisampling turns into see-through needles.
    if (o.softAlpha) fs = fs.replace('#include <alphatest_fragment>', `{
  float phA = diffuseColor.a;
  float phSharp = clamp( ( phA - 0.34 ) / max( fwidth( phA ), 0.0001 ) + 0.5, 0.0, 1.0 );
#ifdef USE_MAP
  vec2 phTx = vMapUv * vec2( textureSize( map, 0 ) );
  float phLod = 0.5 * log2( max( max( dot( dFdx( phTx ), dFdx( phTx ) ), dot( dFdy( phTx ), dFdy( phTx ) ) ), 1e-8 ) );
  diffuseColor.a = mix( phSharp, clamp( phA * 1.3, 0.0, 1.0 ), smoothstep( 3.4, 5.2, phLod ) );
#else
  diffuseColor.a = phSharp;
#endif
  if ( diffuseColor.a < 0.02 ) discard;
}`);
    if (o.fragmentEnd) fs = fs.replace('#include <opaque_fragment>', `${o.fragmentEnd}\n#include <opaque_fragment>`);
    // lamp light baked per vertex (underground halls): many lanterns, few live lights. Unset = none.
    if (o.nra) fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vLampLit;').replace('#include <opaque_fragment>', `{
  float phLl = dot( vLampLit, vec3( 0.3333 ) );
  vec3 phLit = mix( phLl * vec3( 1.12, 0.9, 0.66 ), vLampLit, 0.3 ) / ( 1.0 + phLl * 0.5 );
  outgoingLight += diffuseColor.rgb * phLit * 0.6;
}
#include <opaque_fragment>`);
    sh.fragmentShader = fs;
  };
  return mat;
}

// -------------------------------------------------------------------------------------------
const FS_TRI = new THREE.BufferGeometry();
FS_TRI.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const POST_VS = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

function postMat(fs: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false });
}

export interface Quality { pixelRatioCap: number; msaa: number; shadowSize: number; shadowFar: number; bloomLevels: number; phone: boolean }

/** A small prefiltered sky-and-treeline for metal to reflect (gun steel, brass, bronze automata). */
let ENV: THREE.Texture | null = null;
export function envMap(): THREE.Texture | null { return ENV; }
function makeEnv(r: THREE.WebGLRenderer): void {
  const pm = new THREE.PMREMGenerator(r); const sc = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: /* glsl */ `varying vec3 vD; void main() { vec3 d = normalize( vD ); float up = d.y;
      vec3 sky = mix( vec3( 0.52, 0.57, 0.58 ), vec3( 0.36, 0.44, 0.52 ), smoothstep( 0.0, 0.9, up ) );   // a misty morning under trees, not a blue noon
      vec3 c = mix( vec3( 0.08, 0.066, 0.045 ), vec3( 0.03, 0.05, 0.028 ), smoothstep( -0.25, 0.0, up ) );
      c = mix( c, sky, smoothstep( 0.1, 0.42, up + 0.1 * sin( d.x * 14.0 ) * sin( d.z * 11.0 ) ) );
      float sun = max( dot( d, normalize( vec3( 0.5, 0.42, -0.6 ) ) ), 0.0 );
      c += vec3( 1.0, 0.78, 0.5 ) * ( pow( sun, 70.0 ) * 7.0 + pow( sun, 6.0 ) * 0.5 );
      gl_FragColor = vec4( c, 1.0 ); }` });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat));
  ENV = pm.fromScene(sc, 0.02).texture; pm.dispose(); mat.dispose();
}

export class Gfx {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(60, 1, 0.12, 900);
  /** Rendered after the world with a cleared depth buffer (first-person weapon). */
  readonly viewScene = new THREE.Scene();
  readonly viewCamera = new THREE.PerspectiveCamera(52, 1, 0.01, 10);
  readonly sun: SunLight;
  readonly hemi: THREE.HemisphereLight;
  readonly fill: THREE.DirectionalLight;
  readonly fog: THREE.Fog;
  readonly quality: Quality;
  width = 1; height = 1; pixelRatio = 1;
  /** dynamic resolution multiplier (0.6..1) */
  resScale = 1;
  exposure = 1.3;
  /** post tweakables driven by the game (hit flash, low health, underground...) */
  fx = { vignette: 0.32, saturation: 1.0, damage: 0, rays: 1.0, bloom: 1.0, tint: new THREE.Color(1, 1, 1), chroma: 0, fade: 0 };

  private rtScene!: THREE.WebGLRenderTarget;
  private rtMips: THREE.WebGLRenderTarget[] = [];
  private rtUps: THREE.WebGLRenderTarget[] = [];
  private rtRays!: THREE.WebGLRenderTarget;
  private quad = new THREE.Mesh(FS_TRI);
  private postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mDown: THREE.ShaderMaterial; private mUp: THREE.ShaderMaterial; private mRays: THREE.ShaderMaterial; private mFinal: THREE.ShaderMaterial;
  private readonly resolution = new Resolution();
  private nextScale: number | null = null;
  private scaleDeadline = 0;
  private scaleFence: WebGLSync | null = null;
  private pollScale: ReturnType<typeof setTimeout> | undefined;
  private sunScreen = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    // ?tier=phone|desktop forces the tier: a headless browser has no coarse pointer, so a phone-sized shot would run the desktop tier
    const tierQ = new URLSearchParams(location.search).get('tier');
    const phone = tierQ ? tierQ === 'phone' : matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600;
    this.quality = phone
      ? { pixelRatioCap: 2.0, msaa: 4, shadowSize: 1024, shadowFar: 70, bloomLevels: 5, phone }
      : { pixelRatioCap: 1.5, msaa: 4, shadowSize: 2048, shadowFar: 110, bloomLevels: 6, phone };
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: 'high-performance' }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // the final pass encodes
    r.toneMapping = THREE.NoToneMapping;
    makeEnv(r);
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.autoClear = false;
    r.info.autoReset = false;
    this.quad.frustumCulled = false;

    // Lighting rig. Intensities are photometric-ish: sun ~ 10x sky fill, exposure applied in post.
    this.sun = new SunLight(SUN_COLOR, 5.2);
    this.sun.position.copy(SUN_DIR);
    this.sun.castShadow = true;
    const sh = this.sun.shadow;
    sh.mapSize.set(this.quality.shadowSize, this.quality.shadowSize);
    sh.camera.near = 1; sh.camera.far = this.quality.shadowFar;
    sh.bias = -0.0006; sh.normalBias = 0.06; sh.radius = 2.2;
    this.scene.add(this.sun);
    this.hemi = new THREE.HemisphereLight(new THREE.Color(0.57, 0.66, 0.72), new THREE.Color(0.21, 0.18, 0.1), 1.25);
    this.scene.add(this.hemi);
    // sky fill from above and behind the sun so shaded surfaces keep their relief
    this.fill = new THREE.DirectionalLight(new THREE.Color(0.62, 0.7, 0.84), 0.75);
    this.fill.position.set(-SUN_DIR.x * 0.6, 1, -SUN_DIR.z * 0.6);
    this.scene.add(this.fill);
    this.fog = new THREE.Fog(new THREE.Color(0.51, 0.56, 0.52), 1.0, 0.0044);
    this.scene.fog = this.fog;
    this.scene.background = null;

    // The viewmodel scene shares the light rig values but has its own instances (no shadows).
    // Each frame it takes the world's own light (see lightView): the sun from where it is, dimmed in shade.
    const vs = new THREE.DirectionalLight(SUN_COLOR, 3.6); vs.position.set(-0.5, 0.8, 0.45); this.viewScene.add(vs);
    this.viewHemi = new THREE.HemisphereLight(new THREE.Color(0.6, 0.72, 0.9), new THREE.Color(0.3, 0.27, 0.2), 2.6); this.viewScene.add(this.viewHemi);
    this.viewLamp = new THREE.PointLight(0xffcf9a, 0, 0, 2); this.viewLamp.position.set(0.25, 0.3, 0.15); this.viewScene.add(this.viewLamp);
    this.viewLight = vs;

    this.mDown = postMat(/* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
      vec3 s( vec2 o ) { return texture2D( tSrc, vUv + o * uTexel ).rgb; }
      float kar( vec3 c ) { return 1.0 / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
      void main() {
        vec3 a = s( vec2( -1.0, -1.0 ) ), b = s( vec2( 1.0, -1.0 ) ), c = s( vec2( -1.0, 1.0 ) ), d = s( vec2( 1.0, 1.0 ) ), e = s( vec2( 0.0 ) );
        vec3 col;
        if ( uFirst > 0.5 ) {
          float wa = kar( a ), wb = kar( b ), wc = kar( c ), wd = kar( d ), we = kar( e ) * 2.0;
          col = ( a * wa + b * wb + c * wc + d * wd + e * we ) / ( wa + wb + wc + wd + we );
          float l = max( col.r, max( col.g, col.b ) );
          col *= smoothstep( 0.75, 2.4, l ) / ( 1.0 + l * 0.55 ); // compress: a visible sun or bright haze must not veil the whole frame
        } else {
          col = ( a + b + c + d ) * 0.2 + e * 0.2;
        }
        gl_FragColor = vec4( max( col, 0.0 ), 1.0 );
      }`, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
    this.mUp = postMat(/* glsl */ `
      uniform sampler2D tSrc; uniform sampler2D tBase; uniform vec2 uTexel; uniform float uMix; varying vec2 vUv;
      void main() {
        vec3 c = texture2D( tSrc, vUv + vec2( -1.0, -1.0 ) * uTexel ).rgb + texture2D( tSrc, vUv + vec2( 1.0, -1.0 ) * uTexel ).rgb
               + texture2D( tSrc, vUv + vec2( -1.0, 1.0 ) * uTexel ).rgb + texture2D( tSrc, vUv + vec2( 1.0, 1.0 ) * uTexel ).rgb;
        c = c * 0.2 + texture2D( tSrc, vUv ).rgb * 0.2;
        gl_FragColor = vec4( mix( texture2D( tBase, vUv ).rgb, c, uMix ), 1.0 );
      }`, { tSrc: { value: null }, tBase: { value: null }, uTexel: { value: new THREE.Vector2() }, uMix: { value: 0.6 } });
    this.mRays = postMat(/* glsl */ `
      uniform sampler2D tSrc; uniform vec2 uSun; uniform float uAmt; uniform float uAspect; varying vec2 vUv;
      float ign( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
      void main() {
        vec2 d = ( uSun - vUv );
        float len = length( d * vec2( uAspect, 1.0 ) );
        d *= min( 1.0, 0.85 / max( len, 1e-3 ) ) / 32.0;
        vec2 uv = vUv + d * 0.5;
        vec3 acc = vec3( 0.0 ); float w = 1.0, tw = 0.0;
        for ( int i = 0; i < 32; i ++ ) {
          vec3 c = texture2D( tSrc, uv ).rgb;
          c = max( c - vec3( 0.7 ), vec3( 0.0 ) ); // only real highlights throw shafts; open hazy sky does not veil the frame
          acc += c * w; tw += w; w *= 0.975; uv += d;
        }
        float fall = ( 1.0 - smoothstep( 0.05, 1.5, len ) );
        gl_FragColor = vec4( acc / tw * fall * uAmt, 1.0 );
      }`, { tSrc: { value: null }, uSun: { value: new THREE.Vector2() }, uAmt: { value: 0 }, uAspect: { value: 1 } });
    this.mFinal = postMat(/* glsl */ `
      uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tRays;
      uniform float uExposure; uniform float uBloom; uniform float uVignette; uniform float uSat; uniform float uDamage; uniform float uTime;
      uniform vec3 uTint; uniform float uChroma; uniform float uFade; uniform vec2 uRes;
      varying vec2 vUv;
      vec3 agxCurve( vec3 x ) {
        vec3 x2 = x * x; vec3 x4 = x2 * x2;
        return 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
      }
      vec3 agx( vec3 v ) {
        const mat3 m = mat3( 0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104 );
        const mat3 mi = mat3( 1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116 );
        v = m * v;
        v = clamp( log2( max( v, 1e-10 ) ), -12.47393, 4.026069 );
        v = ( v + 12.47393 ) / 16.5;
        v = agxCurve( v );
        // look: gentle filmic punch
        v = pow( max( v, 0.0 ), vec3( 1.34 ) );
        float l = dot( v, vec3( 0.2126, 0.7152, 0.0722 ) );
        v = l + 1.23 * ( v - l );
        return clamp( mi * v, 0.0, 1.0 );
      }
      ${contactShader(phone)}
      ${forestLightShader(phone)}
      void main() {
        vec2 uv = vUv;
        vec2 cc = uv - 0.5;
        vec3 col;
        if ( uChroma > 0.001 ) {
          vec2 o = cc * uChroma * 0.012;
          col = vec3( texture2D( tScene, uv + o ).r, texture2D( tScene, uv ).g, texture2D( tScene, uv - o ).b );
        } else col = texture2D( tScene, uv ).rgb;
        float z = rangeAt(uv);
        col = surfaceLight(uv,col,z) + forestLight(uv,z);
        vec3 bloom = texture2D( tBloom, uv ).rgb;
        vec3 rays = texture2D( tRays, uv ).rgb;
        rays /= 1.0 + dot( rays, vec3( 0.34 ) ) * 0.9; // soft knee: shafts never white the frame out
        col += bloom * uBloom + rays * mix(.12,.88,smoothstep(.45,14.,z));
        col *= uExposure * uTint;
        // split-tone before the curve: cool shadows, warm highlights
        float lum = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
        col *= mix( vec3( 0.97, 1.0, 1.02 ), vec3( 1.03, 1.0, 0.9 ), smoothstep( 0.02, 0.9, lum ) );
        col = agx( col );
        float g = dot( col, vec3( 0.2126, 0.7152, 0.0722 ) );
        col = mix( vec3( g ), col, uSat );
        float r2 = dot( cc, cc );
        col *= 1.0 - uVignette * smoothstep( 0.12, 0.85, r2 * 1.6 );
        col = mix( col, vec3( 0.55, 0.04, 0.02 ) * ( 0.4 + g ), uDamage * smoothstep( 0.1, 0.62, r2 * 1.5 ) );
        // Sub-LSB screen dither keeps a motionless wall quiet.
        col += (fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715)))) - .5) / 255.0;
        col *= 1.0 - uFade;
        gl_FragColor = vec4( col, 1.0 );
      }`, {
      tScene: { value: null }, tBloom: { value: null }, tRays: { value: null }, uExposure: { value: 1 }, uBloom: { value: 0.1 }, uVignette: { value: 0.3 },
      uEyeToWorld: { value: this.camera.matrixWorld }, uSunDir: { value: SUN_DIR }, uCanopy: shared.uCanopy, uCanopyScale: shared.uCanopyScale, uAir: { value: 0 },
      tDepth: { value: null }, uLens: { value: new THREE.Vector3() }, uContact: { value: 1 },
      uSat: { value: 1 }, uDamage: { value: 0 }, uTime: shared.uTime, uTint: { value: this.fx.tint }, uChroma: { value: 0 }, uFade: { value: 0 }, uRes: { value: new THREE.Vector2() },
    });
    this.resize();
    addEventListener('resize', () => this.resize());
    addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', () => this.resize());
  }
  readonly viewLight: THREE.DirectionalLight;
  readonly viewHemi: THREE.HemisphereLight;
  /** the hunter's own lantern on the weapon, underground; the realm sets its strength */
  readonly viewLamp: THREE.PointLight;
  /** 0..1: how much of the sun reaches the hunter where they stand (the game sets it) */
  viewSun = 1;
  private viewSunK = 1;
  /** The weapon and hands stand in the world's light: the sun from where it really is, less of it in shade, the sky's own fill. */
  private lightView(): void {
    this.viewSunK += (this.viewSun - this.viewSunK) * 0.12;
    this.viewLight.position.copy(SUN_DIR).applyQuaternion(_q.copy(this.camera.quaternion).invert());
    this.viewLight.intensity = (this.sun as unknown as THREE.Light).intensity * (0.1 + 0.62 * this.viewSunK);
    this.viewHemi.color.copy(this.hemi.color); this.viewHemi.groundColor.copy(this.hemi.groundColor);
    this.viewHemi.intensity = this.hemi.intensity * (1.45 + 0.35 * this.viewSunK);
  }

  get portrait(): boolean { return this.height > this.width; }

  resize(): void {
    const w = Math.max(1, Math.floor(window.innerWidth)), h = Math.max(1, Math.floor(window.innerHeight));
    const pr = Math.min(window.devicePixelRatio || 1, this.quality.pixelRatioCap) * this.resScale;
    if (w === this.width && h === this.height && Math.abs(pr - this.pixelRatio) < 0.01) return;
    this.width = w; this.height = h; this.pixelRatio = pr;
    // setPixelRatio already resizes the canvas. Set both values together so
    // adapting resolution reallocates the browser drawing buffer only once.
    this.renderer.setDrawingBufferSize(w, h, pr);
    const pw = Math.max(2, Math.floor(w * pr)), ph = Math.max(2, Math.floor(h * pr));
    this.rtScene?.dispose();
    this.rtScene = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, samples: this.quality.msaa,
      depthTexture: new THREE.DepthTexture(pw, ph, THREE.UnsignedIntType), depthBuffer: true, stencilBuffer: false });
    this.rtScene.texture.minFilter = THREE.LinearFilter; this.rtScene.texture.magFilter = THREE.LinearFilter;
    this.rtMips.forEach((t) => t.dispose()); this.rtMips = [];
    this.rtUps.forEach((t) => t.dispose()); this.rtUps = [];
    let mw = pw, mh = ph;
    for (let i = 0; i < this.quality.bloomLevels; i++) {
      mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1);
      const t = new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false });
      t.texture.minFilter = THREE.LinearFilter; t.texture.magFilter = THREE.LinearFilter;
      this.rtMips.push(t);
      if (i < this.quality.bloomLevels - 1) {
        const u = new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false });
        u.texture.minFilter = THREE.LinearFilter; u.texture.magFilter = THREE.LinearFilter;
        this.rtUps.push(u);
      }
    }
    this.rtRays?.dispose();
    this.rtRays = new THREE.WebGLRenderTarget(Math.max(2, pw >> 2), Math.max(2, ph >> 2), { type: THREE.HalfFloatType, depthBuffer: false });
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    this.viewCamera.aspect = w / h; this.viewCamera.updateProjectionMatrix();
    (this.mFinal.uniforms.uRes.value as THREE.Vector2).set(pw, ph);
  }

  private pass(mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quad, this.postCam);
  }

  /** Compile with the render target and shadow settings used by each pass. */
  async warm(hiddenRoots?:THREE.Object3D[]): Promise<void> {
    const r = this.renderer, target = r.getRenderTarget(), shadows = r.shadowMap.enabled;
    let world, weapons;
    try {
      r.setRenderTarget(this.rtScene);
      // Three compiles invisible descendants too. Indoor entry needs the
      // hidden actor pools, but surface materials warm at the outdoor door.
      const source=hiddenRoots ? new THREE.Group() : this.scene;
      if(hiddenRoots)source.children=this.scene.children.filter(o=>!hiddenRoots.includes(o));
      world = r.compileAsync(source, this.camera, this.scene);
      r.shadowMap.enabled = false;
      weapons = r.compileAsync(this.viewScene, this.viewCamera);
    } finally {
      r.shadowMap.enabled = shadows;
      r.setRenderTarget(target);
    }
    await Promise.all([world,weapons]);
    // The composite, bloom pyramid, shadow maps and buffer uploads need a draw.
    this.render(0);
  }

  afterWorld?: (renderer: THREE.WebGLRenderer,camera: THREE.Camera) => void;

  // Resizing a canvas while the GPU owns its previous frame makes Chromium
  // synchronously drain the queue. Keep drawing and resize between frames
  // when the fence for the latest submission is signalled.
  private finishScale = (): void => {
    this.pollScale = undefined;
    if (this.nextScale === null || !this.scaleFence) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const status = gl.clientWaitSync(this.scaleFence, 0, 0);
    // A saturated GPU may never be idle between frames. Bound deferral so
    // a struggling device still gets its lower resolution.
    if (status === gl.TIMEOUT_EXPIRED && performance.now() < this.scaleDeadline) {
      this.pollScale = setTimeout(this.finishScale, 4);
      return;
    }
    gl.deleteSync(this.scaleFence); this.scaleFence = null;
    if (status !== gl.WAIT_FAILED) {
      this.resScale = this.nextScale;
      this.resize();
    }
    this.nextScale = null;
  };

  render(dt: number): void {
    const r = this.renderer;
    r.info.reset();
    const scale=this.resolution.sample(dt,this.resScale,this.quality.phone);
    if(scale!==this.resScale && this.nextScale===null){
      this.nextScale=scale;this.scaleDeadline=performance.now()+250;
    }
    r.setRenderTarget(this.rtScene);
    r.setClearColor(0x000000, 1);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);
    this.afterWorld?.(r,this.camera);
    if (this.viewScene.children.length > 3 && this.viewVisible) {
      this.lightView();
      // Keep the scene depth for contact shading. The weapon occupies a
      // separate near slice, ignored by all world-space depth samples.
      const gl = r.getContext(), sm = r.shadowMap.enabled;
      try {
        gl.depthRange(0, 0.0625);
        r.shadowMap.enabled = false;
        r.render(this.viewScene, this.viewCamera);
      } finally {
        gl.depthRange(0, 1);
        r.shadowMap.enabled = sm;
      }
    }
    // bloom pyramid
    const mips = this.rtMips;
    let src: THREE.Texture = this.rtScene.texture; let sw = this.rtScene.width, shh = this.rtScene.height;
    for (let i = 0; i < mips.length; i++) {
      this.mDown.uniforms.tSrc.value = src; (this.mDown.uniforms.uTexel.value as THREE.Vector2).set(1 / sw, 1 / shh);
      this.mDown.uniforms.uFirst.value = i === 0 ? 1 : 0;
      this.pass(this.mDown, mips[i]);
      src = mips[i].texture; sw = mips[i].width; shh = mips[i].height;
    }
    // light shafts from the quarter-res scene
    this.sunScreen.copy(this.camera.position).addScaledVector(SUN_DIR, 500).project(this.camera);
    const fwd = this.camera.getWorldDirection(_v).dot(SUN_DIR);
    // (staring into the sun the shafts cover the whole frame and wash it yellow: they ease off there)
    const onScreen = fwd > 0 ? THREE.MathUtils.smoothstep(fwd, 0.05, 0.5) * (1 - 0.5 * THREE.MathUtils.smoothstep(fwd, 0.55, 0.92)) : 0;
    this.mRays.uniforms.tSrc.value = mips[Math.min(2, mips.length - 1)].texture;
    (this.mRays.uniforms.uSun.value as THREE.Vector2).set(this.sunScreen.x * 0.5 + 0.5, this.sunScreen.y * 0.5 + 0.5);
    this.mRays.uniforms.uAmt.value = onScreen * this.fx.rays * 1.6;
    this.mRays.uniforms.uAspect.value = this.width / this.height;
    this.pass(this.mRays, this.rtRays);
    // upsample chain: up[i] = mix(down[i], blur(up[i+1]))
    const ups = this.rtUps;
    let prev = mips[mips.length - 1];
    for (let i = mips.length - 2; i >= 0; i--) {
      this.mUp.uniforms.tSrc.value = prev.texture; this.mUp.uniforms.tBase.value = mips[i].texture;
      (this.mUp.uniforms.uTexel.value as THREE.Vector2).set(1 / prev.width, 1 / prev.height);
      this.mUp.uniforms.uMix.value = 0.62;
      this.pass(this.mUp, ups[i]);
      prev = ups[i];
    }
    const u = this.mFinal.uniforms;
    u.uAir.value = this.fx.rays * (1 - shared.uWet.value*.48);
    u.tDepth.value = this.rtScene.depthTexture;
    u.uLens.value.set(this.camera.near, 1 - this.camera.near / this.camera.far,
      0.5 * this.rtScene.height * this.camera.projectionMatrix.elements[5]);
    u.tScene.value = this.rtScene.texture; u.tBloom.value = prev.texture; u.tRays.value = this.rtRays.texture;
    u.uExposure.value = this.exposure; u.uBloom.value = 0.085 * this.fx.bloom; u.uVignette.value = this.fx.vignette; u.uSat.value = this.fx.saturation;
    u.uDamage.value = this.fx.damage; u.uChroma.value = this.fx.chroma; u.uFade.value = this.fx.fade;
    this.pass(this.mFinal, null);
    if (this.nextScale !== null || this.scaleFence) {
      const gl = r.getContext() as WebGL2RenderingContext;
      if (this.scaleFence) gl.deleteSync(this.scaleFence);
      this.scaleFence = this.nextScale !== null ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (this.scaleFence) {
        gl.flush();
        if (!this.pollScale) this.pollScale = setTimeout(this.finishScale, 4);
      }
    }
  }
  viewVisible = false;
}
const _v = new THREE.Vector3(), _q = new THREE.Quaternion();

let CANOPY: Uint8ClampedArray | null = null, CANOPY_N = 0;
/** 0..1: how much sun the baked canopy lets through to the ground at a place (1 with no bake yet). */
export function canopyAt(x: number, z: number): number {
  const t = shared.uCanopy.value; if (!t) return 1;
  if (!CANOPY) { const c = t.image as HTMLCanvasElement; CANOPY_N = c.width; CANOPY = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; }
  const s = shared.uCanopyScale.value, u = x * s.x + s.y, v = z * s.x + s.y;
  if (u < 0 || u > 1 || v < 0 || v > 1) return 1;
  const px = Math.min(CANOPY_N - 1, Math.floor(u * CANOPY_N)), py = Math.min(CANOPY_N - 1, Math.floor(v * CANOPY_N));
  return CANOPY[(py * CANOPY_N + px) * 4] / 255;
}

// -------------------------------------------------------------------------------------------
// Texture loading helpers
const loader = new THREE.TextureLoader();
const texCache = new Map<string, THREE.Texture>();
let maxAniso = 4;
export function setMaxAnisotropy(n: number): void { maxAniso = n; }
export const pending: Promise<unknown>[] = [];

export function tex(path: string, srgb: boolean, repeat = true): THREE.Texture {
  const k = path + (srgb ? ':s' : ':l');
  let t = texCache.get(k);
  if (t) return t;
  let done!: () => void;
  pending.push(new Promise<void>((res) => (done = res)));
  const url = `./assets/${path}`;
  // Materials already hold this texture. Repair it in place if the connection
  // changed during the request, and keep the loading plate up until it settles.
  const texture = loader.load(url, done, undefined, () => {
    setTimeout(() => loader.load(url, retry => {
      texture.image = retry.image;
      texture.needsUpdate = true;
      done();
    }, undefined, () => { console.warn('texture failed after retry', path); done(); }), 250);
  });
  t = texture;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  texCache.set(k, t);
  return t;
}
/** Albedo + packed normal/roughness/ao pair. */
export function texPair(name: string, alpha = false): { map: THREE.Texture; nra: THREE.Texture } {
  return { map: tex(`tex/${name}_a.${alpha ? 'webp' : 'jpg'}`, true), nra: tex(`tex/${name}_n.webp`, false) };
}

/** Standard PBR material using the packed texture pair. */
export function pbr(name: string, o: { repeat?: number; color?: number; roughness?: number; metalness?: number; canopy?: boolean; normalScale?: number; side?: THREE.Side } = {}): THREE.MeshStandardMaterial {
  const p = texPair(name);
  const m = new THREE.MeshStandardMaterial({ map: p.map, normalMap: p.nra, roughness: o.roughness ?? 1, metalness: o.metalness ?? 0, color: o.color ?? 0xffffff, side: o.side ?? THREE.FrontSide });
  if (o.normalScale) m.normalScale.setScalar(o.normalScale);
  if ((o.metalness ?? 0) >= 0.5 && ENV) { m.envMap = ENV; m.envMapIntensity = 0.45; }
  return patchMaterial(m, { nra: true, canopy: o.canopy ?? true, occ: true, key: name + ((o.metalness ?? 0) >= 0.5 ? ':env' : '') });
}

/** Leaf lighting. Needles and leaves are thin: a spray seen from below is lit by the sky through it, not by the
 *  ground under it; sun arriving on the far side glows through; and the photo's own light and dark (pale needle
 *  tips over dark gaps) is widened so a bough reads as needles, not as one dark card. */
export const LEAF_LIGHT = /* glsl */ `
  {
    vec3 sunV = normalize( mat3( viewMatrix ) * phSunDir );
    vec3 upV = normalize( mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 ) );
    normal = normalize( normal + upV * max( 0.5 - dot( normal, upV ), 0.0 ) );
    float ndl = dot( normal, sunV );
    if ( ndl < 0.0 ) {
      normal = normalize( normal - 2.0 * ndl * sunV );
      diffuseColor.rgb *= vec3( 1.0, 0.96, 0.42 ) * 0.78;
    }
    #ifdef USE_MAP
      float phTl = dot( texture2D( map, vMapUv ).rgb, vec3( 0.3, 0.59, 0.11 ) );
      diffuseColor.rgb *= min( 0.62 + 11.0 * phTl, 1.5 );
    #endif
  }
`;
