// SPIKE, not for merge (docs/REMASTER-PLAN.md row 3, graphics bible 11.4): the `?gpu` path.
// Constructs three's WebGPURenderer beside the untouched WebGL path and records what does not port.
//   ?gpu            WebGPU backend            ?gpu=gl   WebGPURenderer on its WebGL2 backend (forceWebGL)
//   &post=0         no pipeline: the scene straight to the canvas
//   &bridge=0       no node bridge for patchMaterial (materials exactly as three converts them)
//   &noshadow       sun shadow off          &nosky  leave the sky unported
// Everything unported is listed in window.__gpu.
import * as G from 'three/webgpu';
import {
  Fn, attribute, cameraPosition, diffuseColor, dot, exp, float, length, max, mix, normalMap, normalize, output, pass, positionGeometry, positionWorld, smoothstep, sqrt, saturate,
  texture, uniform, vec3, vec4,
} from 'three/tsl';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

const q = new URLSearchParams(location.search);
export const GPU = q.has('gpu');
const BRIDGE = q.get('bridge') !== '0';

interface Log {
  backend: string;
  /** ShaderMaterials met by the renderer: a phrase from the shader, and whether a port exists */
  shaders: Record<string, { ported: boolean; lines: number; count: number }>;
  /** patchMaterial calls: per key, what the bridge covered and the GLSL lines it did not */
  patches: Record<string, { type: string; bridged: string[]; unported: Record<string, number> }>;
  notes: string[];
  errors: string[];
}
export const gpuLog: Log = { backend: '', shaders: {}, patches: {}, notes: [], errors: [] };
if (GPU) (window as unknown as Record<string, unknown>).__gpu = gpuLog;

export function makeGpuRenderer(canvas: HTMLCanvasElement): G.WebGPURenderer {
  return new G.WebGPURenderer({ canvas, antialias: false, alpha: false, forceWebGL: q.get('gpu') === 'gl', powerPreference: 'high-performance' });
}

// ---- the fog (gfx.ts FOG_COMMON, phFogEval) as one node function
const fogU = { color: uniform(new G.Color(0.47, 0.56, 0.62)), scatter: uniform(1), density: uniform(0.0044) };
let SUN: G.Vector3;
const phFog = Fn(([wp]: [ReturnType<typeof vec3>]) => {
  const to = wp.sub(cameraPosition);
  const dist = length(to);
  const rd = to.div(max(dist, 1e-4));
  const hc = exp(max(cameraPosition.y.sub(4), 0).mul(-0.02));
  const hf = exp(max(wp.y.sub(4), 0).mul(-0.02));
  const dens = fogU.density.mul(mix(0.14, 1.0, hc.add(hf).mul(0.5)));
  const far = dist.mul(fogU.density).mul(0.5);
  const f = float(1).sub(exp(dist.mul(dens).negate().sub(far.mul(far))));
  const s = max(dot(rd, vec3(SUN.x, SUN.y, SUN.z)), 0);
  const s2 = s.mul(s); const s8 = s2.mul(s2).mul(s2).mul(s2); const s32 = s8.mul(s8).mul(s8).mul(s8);
  const glow = vec3(1.0, 0.62, 0.3).mul(s8.mul(0.5).add(s32.mul(0.8))).mul(fogU.scatter);
  const c = fogU.color.add(glow).add(fogU.color.mul(0.35).mul(float(1).sub(hf)).mul(fogU.scatter));
  return vec4(c, f);
});

// ---- the bridge for old ShaderMaterials (bible 1.6): recognise by a phrase, rebuild as nodes, else draw nothing and say so
type Port = (m: G.NodeMaterial, u: Record<string, { value: unknown }>) => void;
const skyPort: Port = (m, u) => {
  // sky.ts without the cirrus (its hash noise is not ported)
  const fogC = uniform(u.uFogColor.value as G.Color); const scatter = uniform(1).onRenderUpdate(() => u.uScatter.value as number);
  m.colorNode = Fn(() => {
    const d = normalize(positionGeometry);
    const h = max(d.y, 0);
    const s = max(dot(d, vec3(SUN.x, SUN.y, SUN.z)), 0);
    const s2 = s.mul(s); const s8 = s2.mul(s2).mul(s2).mul(s2); const s32 = s8.mul(s8).mul(s8).mul(s8);
    const sky = mix(vec3(0.86, 0.88, 0.86).mul(2.0), vec3(0.2, 0.42, 0.86).mul(1.5), h.pow(0.42)).toVar();
    sky.addAssign(vec3(1.0, 0.62, 0.3).mul(s8.mul(0.8).add(s32.mul(2.2))).mul(scatter));
    sky.addAssign(vec3(40.0, 28.0, 15.0).mul(smoothstep(0.99955, 0.9998, s)).mul(scatter));
    const fc = fogC.add(vec3(1.0, 0.62, 0.3).mul(s8.mul(0.5).add(s32.mul(0.8))).mul(scatter));
    sky.assign(mix(sky, fc.mul(1.25), exp(h.mul(-5.5)).mul(0.92)));
    sky.assign(mix(sky, fc, float(1).sub(smoothstep(-0.12, 0.0, d.y))));
    return vec4(sky, 1);
  })();
  // the old vertex shader pinned the dome to the far plane round the camera
  m.positionNode = positionGeometry.mul(800).add(cameraPosition);
};
const PORTS: [string, Port][] = q.has('nosky') ? [] : [['// cirrus', skyPort]];
const nothing = (m: G.NodeMaterial): void => { m.vertexNode = vec4(2, 2, 2, 1); m.colorNode = vec4(0, 0, 0, 0); };

class ShaderPort extends G.NodeMaterial {
  declare fragmentShader?: string; declare vertexShader?: string; declare uniforms?: Record<string, { value: unknown }>;
  static get type(): string { return 'ShaderPort'; }
  setup(builder: unknown): unknown {
    const fs = this.fragmentShader ?? '', vs = this.vertexShader ?? '';
    const src = fs + vs;
    const hit = PORTS.find(([k]) => src.includes(k));
    const name = (fs.match(/uniform [a-z0-9]+ ([A-Za-z0-9_, ]+);/)?.[1] ?? fs.slice(0, 40)).slice(0, 60);
    const e = (gpuLog.shaders[name] ??= { ported: !!hit, lines: src.split('\n').length, count: 0 }); e.count++;
    this.lights = false; this.fog = false;
    if (hit) hit[1](this, this.uniforms ?? {}); else nothing(this);
    return (G.NodeMaterial.prototype as unknown as { setup(b: unknown): unknown }).setup.call(this, builder);
  }
}

// ---- patchMaterial on the node path: three copies every own property of a MeshStandardMaterial onto the node
// material it builds (NodeLibrary.fromMaterial), so nodes set here ride along. Only the options are bridged; the
// GLSL strings each call site passes (wind, splat, moss, leaf light...) are counted, not run.
interface Opts { nra?: boolean; canopy?: boolean; softAlpha?: boolean; nearFade?: boolean; key?: string; vertexPars?: string; vertexMain?: string; fragmentPars?: string; fragmentColor?: string; fragmentNormal?: string; fragmentEnd?: string }
const lines = (s?: string): number => (s ? s.split('\n').filter((l) => l.trim()).length : 0);
export function gpuPatch(mat: G.Material, o: Opts): void {
  const key = `${o.key ?? '(none)'}`;
  const e = (gpuLog.patches[key] ??= { type: mat.type, bridged: [], unported: {} });
  for (const k of ['vertexPars', 'vertexMain', 'fragmentPars', 'fragmentColor', 'fragmentNormal', 'fragmentEnd'] as const) if (o[k]) e.unported[k] = lines(o[k]);
  if (o.canopy) e.unported.canopy = 1;        // lives inside three's SunShadowNode: needs a subclass
  if (o.softAlpha) e.unported.softAlpha = 1;  // left to alphaTest + alphaToCoverage
  if (o.nearFade) e.unported.nearFade = 1;
  if (!BRIDGE) return;
  const m = mat as G.MeshStandardMaterial & Record<string, unknown>;
  if (o.nra && m.isMeshStandardMaterial && m.normalMap) {
    // packed normal.xy / roughness / ao in the normal map
    const t = texture(m.normalMap);
    const xy = t.xy.mul(2).sub(1);
    const z = sqrt(saturate(float(1).sub(dot(xy, xy))));
    m.normalNode = normalMap(vec3(t.x, t.y, z.mul(0.5).add(0.5)), uniform(m.normalScale));
    m.roughnessNode = uniform(m.roughness).mul(t.z);
    m.aoNode = t.w;
    // lamp light baked per vertex
    const lit = attribute('aLampLit', 'vec3');
    const ll = dot(lit, vec3(0.3333));
    m.emissiveNode = diffuseColor.rgb.mul(mix(vec3(1.12, 0.9, 0.66).mul(ll), lit, 0.3).div(ll.mul(0.5).add(1))).mul(0.6);
    e.bridged.push('nra', 'lampLit');
  }
}

// ---- the frame
interface Frame { scene: G.Scene; camera: G.Camera; fog: G.Fog; sun: G.Light; exposure: number; fx: { bloom: number }; quality: { msaa: number } }
let pipeline: G.RenderPipeline | null = null;
const exposureU = uniform(1.3);

export async function initGpu(r: G.WebGPURenderer, f: Frame, sunDir: G.Vector3): Promise<void> {
  SUN = sunDir;
  addEventListener('error', (ev) => gpuLog.errors.push(String(ev.message).slice(0, 200)));
  addEventListener('unhandledrejection', (ev) => gpuLog.errors.push(String(ev.reason).slice(0, 200)));
  await r.init();
  gpuLog.backend = (r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPURenderer/WebGPU' : 'WebGPURenderer/WebGL2';
  (SunLight as unknown as { registerNode(n: unknown): void }).registerNode(SunLightNode);
  r.library.addMaterial(ShaderPort as never, 'ShaderMaterial');
  r.autoClear = true;
  if (q.has('noshadow')) { r.shadowMap.enabled = false; f.sun.castShadow = false; }
  f.scene.fog = null; // gfx.fog stays the game's handle; its near/far carry scatter/density, which three's own fog would misread
  (f.scene as unknown as { fogNode: unknown }).fogNode = Fn(() => {
    const fg = phFog(positionWorld);
    return vec4(mix(output.rgb, fg.rgb, fg.a), output.a);
  })();
  if (q.get('post') === '0') {
    r.toneMapping = G.AgXToneMapping; r.toneMappingExposure = 1.3; r.outputColorSpace = G.SRGBColorSpace; r.autoClear = true;
    gpuLog.notes.push('post=0: scene straight to the canvas, three AgX, no bloom, no MSAA');
    return;
  }
  r.toneMapping = G.AgXToneMapping; r.outputColorSpace = G.SRGBColorSpace;
  pipeline = new G.RenderPipeline(r);
  const scenePass = pass(f.scene, f.camera, { samples: f.quality.msaa });
  const hdr = scenePass.getTextureNode('output');
  const glow = bloom(hdr, 0.085, 0.6, 0.75);
  pipeline.outputNode = hdr.add(glow).mul(exposureU);
  gpuLog.notes.push('post: pass(MSAA ' + f.quality.msaa + ') + three BloomNode + three AgX. Not ported: light shafts, split-tone, saturation, vignette, damage, chroma, grain, fade, the view-model scene');
}

export function gpuRender(r: G.WebGPURenderer, f: Frame): void {
  r.info.reset();
  fogU.color.value.copy(f.fog.color); fogU.scatter.value = f.fog.near; fogU.density.value = f.fog.far;
  exposureU.value = f.exposure;
  if (pipeline) pipeline.render();
  else { r.setRenderTarget(null); r.render(f.scene, f.camera); }
}
