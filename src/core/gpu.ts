// SPIKE, not for merge (docs/REMASTER-PLAN.md row 3, graphics bible 11.4): the `?gpu` path.
// Constructs three's WebGPURenderer beside the untouched WebGL path and records what does not port.
//   ?gpu            WebGPU backend            ?gpu=gl   WebGPURenderer on its WebGL2 backend (forceWebGL)
//   &post=0         no pipeline: the scene straight to the canvas
//   &bridge=0       no node bridge for patchMaterial (materials exactly as three converts them)
//   &noshadow       sun shadow off          &nosky  leave the sky unported
// Everything unported is listed in window.__gpu.
import * as G from 'three/webgpu';
import {
  Fn, abs, attribute, cameraPosition, diffuseColor, dot, exp, float, floor, fract, length, max, mix, mrt, normalMap, normalView, normalWorldGeometry, normalize, output, packNormalToRGB, pass,
  positionGeometry, positionWorld, pow, sample, screenUV, sin, smoothstep, sqrt, saturate, texture, transformNormalToView, uniform, unpackRGBToNormal, vec2, vec3, vec4, velocity,
} from 'three/tsl';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

import { PhSunLightNode, SITE_RULES, alphaOpts, grade, gradeU, shafts, syncShared, twinPoints } from './gpu-sites';

const q = new URLSearchParams(location.search);
export const GPU = q.has('gpu');
const BRIDGE = q.get('bridge') !== '0';
/** &sites2=0: without gpu-sites.ts (wind, leaf light, alpha options, canopy shade, the room's grade) */
const SITES2 = q.get('sites2') !== '0';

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
  const uni = (o as { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {};
  const site = SITES[key]; const rule = SITES2 ? SITE_RULES.find(([re]) => re.test(key)) : undefined;
  if (site) { for (const k of site(m, uni)) delete e.unported[k]; e.bridged.push('site'); }
  else if (rule) { for (const k of rule[1](m, uni, o)) delete e.unported[k]; e.bridged.push('site'); }
  else if (SITES2 && (o.softAlpha || o.nearFade)) { alphaOpts(m, o); delete e.unported.softAlpha; delete e.unported.nearFade; e.bridged.push('alpha'); }
  if (SITES2 && o.canopy) { m.phCanopy = 1; delete e.unported.canopy; e.bridged.push('canopy'); }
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

// ---- one call site ported whole, to time the rate: the terrain splat (terrain.ts, 47 lines of GLSL in fragmentColor
// plus its three chunk replaces). Written as one shared expression graph, no toVar, so every slot reads the same nodes.
const hash2 = Fn(([p]: [ReturnType<typeof vec2>]) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453)));
const noise2 = Fn(([p]: [ReturnType<typeof vec2>]) => {
  const i = floor(p), f0 = fract(p); const f = f0.mul(f0).mul(f0.mul(-2).add(3));
  return mix(mix(hash2(i), hash2(i.add(vec2(1, 0))), f.x), mix(hash2(i.add(vec2(0, 1))), hash2(i.add(vec2(1, 1))), f.x), f.y);
});
type Site = (m: G.MeshStandardMaterial & Record<string, unknown>, u: Record<string, { value: unknown }>) => string[];
const SITES: Record<string, Site> = q.has('nosite') ? {} : {
  terrain: (m, u) => {
    const t = (k: string, uv: unknown) => texture(u[k].value as G.Texture, uv as never);
    const wp = positionWorld, gn = normalize(normalWorldGeometry), sp = attribute('splat', 'vec4');
    const uv0 = wp.xz.mul(0.31), uvM = uv0.mul(0.83).add(0.37), uvT = uv0.mul(0.9);
    const macro = noise2(wp.xz.mul(0.045)).mul(0.6).add(noise2(wp.xz.mul(0.17).add(7)).mul(0.4));
    const fine = noise2(wp.xz.mul(1.9));
    const aN = t('tNeedA', uv0), nN = t('tNeedN', uv0), aM = t('tMossA', uvM), nM = t('tMossN', uvM), aT = t('tTrailA', uvT), nT = t('tTrailN', uvT);
    const hN = dot(aN.rgb, vec3(0.33)), hM = dot(aM.rgb, vec3(0.33));
    const wM = smoothstep(0, 0.28, sp.x.add(macro.sub(0.5).mul(0.5)).add(hM.sub(hN).mul(0.6)).sub(0.22));
    const wT = smoothstep(0, 0.3, sp.y.add(fine.sub(0.5).mul(0.35)).sub(0.3));
    const alb1 = mix(mix(aN.rgb.mul(vec3(1.25, 1.12, 0.96)), aM.rgb.mul(vec3(0.9, 1.1, 0.7)), wM), aT.rgb.mul(vec3(1.2, 1.08, 0.92)), wT);
    const nra = mix(mix(nN, nM, wM), nT, wT);
    const wR = smoothstep(0.2, 0.42, float(1).sub(gn.y).add(sp.z.mul(0.5)).add(macro.sub(0.5).mul(0.12)));
    const bw0 = pow(abs(gn), vec3(5)); const bw = bw0.div(bw0.x.add(bw0.y).add(bw0.z));
    const ux = wp.zy.mul(0.16), uy = wp.xz.mul(0.16), uz = wp.xy.mul(0.16);
    const aR = t('tRockA', ux).mul(bw.x).add(t('tRockA', uy).mul(bw.y)).add(t('tRockA', uz).mul(bw.z));
    const nRx = t('tRockN', ux), nRy = t('tRockN', uy), nRz = t('tRockN', uz);
    const tx = nRx.xy.mul(2).sub(1), ty = nRy.xy.mul(2).sub(1), tz = nRz.xy.mul(2).sub(1);
    const rockN = normalize(vec3(0, tx.y, tx.x).mul(bw.x.mul(1.4)).add(vec3(ty.x, 0, ty.y).mul(bw.y.mul(1.4))).add(vec3(tz.x, tz.y, 0).mul(bw.z.mul(1.4))).add(gn));
    const gxy = nra.xy.mul(2).sub(1);
    const groundN = normalize(vec3(gn.x.add(gxy.x.mul(0.9)), gn.y, gn.z.add(gxy.y.mul(0.9))));
    const alb2 = mix(alb1.mul(macro.mul(0.42).add(0.78)), aR.rgb.mul(vec3(0.9, 0.9, 0.86)).mul(macro.mul(0.3).add(0.8)), wR);
    const tri = (c: 'z' | 'w') => nRx[c].mul(bw.x).add(nRy[c].mul(bw.y)).add(nRz[c].mul(bw.z));
    const wet = sp.w;
    m.colorNode = vec4(alb2.mul(mix(1.0, 0.55, wet)), 1);
    m.roughnessNode = mix(mix(nra.z, tri('z'), wR), 0.28, wet.mul(0.8));
    m.aoNode = mix(nra.w, tri('w'), wR);
    m.normalNode = transformNormalToView(normalize(mix(groundN, rockN, wR)));
    return ['vertexPars', 'vertexMain', 'fragmentPars', 'fragmentColor'];
  },
};

// ---- the frame
interface Frame { scene: G.Scene; camera: G.Camera; fog: G.Fog; sun: G.Light; exposure: number; width: number; height: number; fx: { bloom: number; vignette: number; saturation: number; damage: number; fade: number; rays: number; tint: G.Color }; quality: { msaa: number } }
let pipeline: G.RenderPipeline | null = null;
const exposureU = uniform(1.3);

export async function initGpu(r: G.WebGPURenderer, f: Frame, sunDir: G.Vector3): Promise<void> {
  SUN = sunDir;
  addEventListener('error', (ev) => gpuLog.errors.push(String(ev.message).slice(0, 200)));
  addEventListener('unhandledrejection', (ev) => gpuLog.errors.push(String(ev.reason).slice(0, 200)));
  await r.init();
  gpuLog.backend = (r.backend as unknown as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPURenderer/WebGPU' : 'WebGPURenderer/WebGL2';
  (SunLight as unknown as { registerNode(n: unknown): void }).registerNode(SITES2 ? PhSunLightNode : SunLightNode);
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
  if (SITES2 && q.has('full')) {
    // &full: what the port is for. The scene writes normal and velocity beside its colour; GTAO at half size laid
    // over the lit picture, TRAA, then bloom, shafts and the room's grade (brasscap's 'one' road, no veil).
    r.toneMapping = G.NoToneMapping; r.outputColorSpace = G.LinearSRGBColorSpace; pipeline.outputColorTransform = false;
    const sp = pass(f.scene, f.camera);
    sp.setMRT(mrt({ output, normal: packNormalToRGB(normalView), velocity }));
    const depth = sp.getTextureNode('depth'), lit = sp.getTextureNode('output'), nrm = sp.getTextureNode('normal');
    const occN = ao(depth, sample((uv: unknown) => unpackRGBToNormal(nrm.sample(uv as never).rgb)), f.camera);
    occN.resolutionScale = 0.5; occN.useTemporalFiltering = !q.has('notraa'); occN.radius.value = 1.2; occN.thickness.value = 1.5;
    const occ = occN.getTextureNode().sample(screenUV).r;
    let h: unknown = vec4(lit.rgb.mul(q.has('noao') ? float(1) : occ), lit.a);
    if (!q.has('notraa')) h = traa(h as never, depth, sp.getTextureNode('velocity'), f.camera);
    const glow2 = bloom(h as never, 1, 0.6, 0.75);
    pipeline.outputNode = grade(h, glow2, shafts(glow2.getTextureNode()));
    gpuLog.notes.push('post &full: MRT (normal, velocity) + GTAO half size + TRAA + BloomNode + grade + shafts; no MSAA');
    return;
  }
  if (SITES2) {
    // the room's own grade writes display colour, as the old final pass does
    r.toneMapping = G.NoToneMapping; r.outputColorSpace = G.LinearSRGBColorSpace; pipeline.outputColorTransform = false;
    const glow = bloom(hdr, 1, 0.6, 0.75);
    pipeline.outputNode = grade(hdr, glow, q.has('norays') ? vec3(0) : shafts(glow.getTextureNode()));
    gpuLog.notes.push('post: pass(MSAA ' + f.quality.msaa + ') + three BloomNode + the room grade and shafts as nodes. Not ported: the old bloom kernel, chroma, grain, the view-model scene');
    return;
  }
  const glow = bloom(hdr, 0.085, 0.6, 0.75);
  pipeline.outputNode = hdr.add(glow).mul(exposureU);
  gpuLog.notes.push('post: pass(MSAA ' + f.quality.msaa + ') + three BloomNode + three AgX. Not ported: light shafts, split-tone, saturation, vignette, damage, chroma, grain, fade, the view-model scene');
}

const _s = new G.Vector3(), _d = new G.Vector3();
let twinned = false;

export function gpuRender(r: G.WebGPURenderer, f: Frame): void {
  r.info.reset();
  fogU.color.value.copy(f.fog.color); fogU.scatter.value = f.fog.near; fogU.density.value = f.fog.far;
  exposureU.value = f.exposure;
  if (SITES2) {
    if (!twinned) { twinned = true; const n = twinPoints(f.scene); gpuLog.notes.push('points twinned as instanced sprites: ' + n); }
    syncShared();
    const u = gradeU, x = f.fx;
    u.exposure.value = f.exposure; u.bloom.value = 0.085 * x.bloom; u.vignette.value = x.vignette; u.sat.value = x.saturation; u.damage.value = x.damage; u.fade.value = x.fade; u.tint.value.copy(x.tint);
    _s.copy(f.camera.position).addScaledVector(SUN, 500).project(f.camera);
    const fwd = f.camera.getWorldDirection(_d).dot(SUN);
    u.sunUv.value.set(_s.x * 0.5 + 0.5, 0.5 - _s.y * 0.5); // screenUV runs top to bottom
    u.rays.value = (fwd > 0 ? G.MathUtils.smoothstep(fwd, 0.05, 0.5) : 0) * x.rays * 1.6;
    u.aspect.value = f.width / f.height;
  }
  if (pipeline) pipeline.render();
  else { r.setRenderTarget(null); r.render(f.scene, f.camera); }
}
