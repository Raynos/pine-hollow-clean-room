// SPIKE, not for merge: more of the `?gpu` path, each piece a sample of one kind of port so the whole can be sized.
//   - forest wind (a vertex patch on instanced trees) and the two-sided leaf light, soft alpha and near fade
//   - the baked canopy shade beyond the cascades (the one patch that reaches into three's shadow code)
//   - the room's own grade (AgX with its look, split tone, vignette, damage, fade) and screen-space sun shafts
import * as G from 'three/webgpu';
import {
  Fn, Loop, attribute, cameraPosition, cameraViewMatrix, clamp, cos, dot, faceDirection, float, fract, fwidth, instanceIndex, instancedBufferAttribute, length, log2, mat3, materialColor,
  materialReference, max, min, mix, mod, normalViewGeometry, normalize, positionGeometry, positionLocal, positionView, positionWorld, pow, renderGroup, screenCoordinate, screenDPR,
  screenUV, select, sin, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';
import { SunShadowNode } from 'three/addons/lights/SunShadowNode.js';

/* eslint-disable @typescript-eslint/no-explicit-any */
type N = any;
interface Shared { uTime: { value: number }; uCanopy: { value: G.Texture | null }; uCanopyScale: { value: G.Vector4 }; uWind: { value: G.Vector4 } }
let shared: Shared;
export const timeU = uniform(0);
let windU: N, canopyScaleU: N;
const canopyTex = texture(new G.Texture());
let SUN = new G.Vector3(0, 1, 0);
export function bindShared(s: Shared, sun: G.Vector3): void {
  shared = s; SUN = sun; windU = uniform(s.uWind.value); canopyScaleU = uniform(s.uCanopyScale.value);
  (G.Material.prototype as unknown as { phCanopy: number }).phCanopy = 0; // read by the shade below through materialReference
}
/** once a frame */
export function syncShared(): void { timeU.value = shared.uTime.value; if (shared.uCanopy.value && canopyTex.value !== shared.uCanopy.value) canopyTex.value = shared.uCanopy.value; }

// ---- patchMaterial's options
const soft = (a: N): N => clamp(a.sub(0.34).div(max(fwidth(a), 1e-4)).add(0.5), 0, 1);
const ign = (): N => fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
const nearMask = (): N => { const nd = length(positionView); return select(nd.lessThan(3).and(ign().greaterThan(smoothstep(0.6, 3.0, nd))), 0, 1); };
/** softAlpha and nearFade on the material's own colour; `rgb` lets a site tint it */
export function alphaOpts(m: N, o: { softAlpha?: boolean; nearFade?: boolean }, tint?: N): void {
  if (!o.softAlpha && !o.nearFade && !tint) return;
  let a: N = materialColor.a;
  if (o.softAlpha) { a = soft(a); m.alphaTest = 0.02; }
  if (o.nearFade) a = a.mul(nearMask());
  m.colorNode = vec4(tint ? materialColor.rgb.mul(tint) : materialColor.rgb, a);
}

// ---- forest.ts windMain. three applies positionNode after the instance matrix, so the sway is added in the mesh's
// space, not the tree's, and the tree's own origin is out of reach: the phase comes from the instance index instead.
const wind = (leaf: boolean, h: number): N => {
  const aWind = attribute('aWind', 'float'), g = positionGeometry, t = timeU, w = windU;
  const phase = float(instanceIndex).mul(0.37);
  const gust = sin(t.mul(0.55).add(phase)).mul(0.6).add(sin(t.mul(1.3).add(phase.mul(2.3))).mul(0.3));
  const hgt = clamp(g.y.div(h), 0, 1);
  let sway: N = hgt.mul(hgt).mul(gust).mul(w.z).mul(h * 0.012);
  let dy: N = float(0);
  if (leaf) {
    const fl = sin(t.mul(2.6).add(g.y.mul(0.8)).add(g.x.mul(1.1)).add(phase.mul(3))).add(sin(t.mul(4.3).add(g.z.mul(1.7)).add(phase)).mul(0.5));
    dy = fl.mul(aWind).mul(0.07).mul(w.z);
    sway = sway.add(fl.mul(aWind).mul(0.05).mul(w.z)).add(gust.mul(aWind).mul(0.12).mul(w.z));
  } else sway = sway.add(gust.mul(aWind).mul(0.1).mul(w.z));
  return positionLocal.add(vec3(sway.mul(w.x), dy, sway.mul(w.y)));
};
// gfx.ts LEAF_LIGHT: sun arriving on the far side of a leaf glows through
const leafLight = (m: N): N => {
  const sunV = cameraViewMatrix.transformDirection(vec3(SUN.x, SUN.y, SUN.z));
  const n = normalize(normalViewGeometry).mul(faceDirection);
  const ndl = dot(n, sunV);
  m.normalNode = select(ndl.lessThan(0), normalize(n.sub(sunV.mul(ndl.mul(2)))), n);
  return select(ndl.lessThan(0), vec3(1.0, 0.96, 0.42).mul(0.78), vec3(1));
};

type Site = (m: N, u: Record<string, { value: unknown }>, o: { softAlpha?: boolean; nearFade?: boolean }) => string[];
export const SITE_RULES: [RegExp, Site][] = [
  [/^leaf\d+$/, (m, u, o) => { m.positionNode = wind(true, u.uTreeH.value as number); alphaOpts(m, o, leafLight(m)); return ['vertexPars', 'vertexMain', 'fragmentNormal', 'softAlpha', 'nearFade']; }],
  [/^(bark.+\d+|birch)$/, (m, u) => { m.positionNode = wind(false, u.uTreeH.value as number); return ['vertexPars', 'vertexMain']; }],
];

// ---- the canopy shade. gfx.ts starts three's cascade walk from the baked shade instead of 1, so only the last
// cascade's fade band and everything beyond it see the bake. Same result here without touching SunShadowNode:
// take its value and subtract (1 - shade) weighted by how far the fragment is out of the last cascade.
class PhSunShadowNode extends (SunShadowNode as N) {
  static get type(): string { return 'PhSunShadowNode'; }
  _setupCascades(builder: N, filterFn: N): N {
    const shadow = (this as N).shadow;
    const base: N = super._setupCascades(builder, filterFn);
    const cas = uniform('vec4').setGroup(renderGroup).onRenderUpdate(() => shadow._cascadeData[shadow.getViewportCount() - 1]);
    const d = positionView.z.negate();
    const out = select(d.greaterThanEqual(cas.y), 1, select(d.greaterThanEqual(cas.x), smoothstep(cas.z, cas.y, d), 0));
    const shade = mix(1, canopyTex.sample(positionWorld.xz.mul(canopyScaleU.x).add(canopyScaleU.y)).r, materialReference('phCanopy', 'float'));
    return base.sub(out.mul(float(1).sub(shade)));
  }
}
export class PhSunLightNode extends SunLightNode {
  static get type(): string { return 'PhSunLightNode'; }
  setupShadowNode(): N { return new PhSunShadowNode((this as N).light); }
}

// ---- Points are one pixel on WebGPU: the motes (atmos.ts) become an instanced Sprite reading the same buffers.
// The bridge cannot do this from inside a material: the object itself changes, so the scene is searched once.
export function twinPoints(scene: G.Scene): number {
  const found: N[] = [];
  scene.traverse((o: N) => { if (o.isPoints && o.material.isShaderMaterial && String(o.material.vertexShader).includes('gl_PointSize')) found.push(o); });
  for (const p of found) {
    const u = p.material.uniforms, g = p.geometry;
    const ip = instancedBufferAttribute(new G.InstancedBufferAttribute(g.attributes.position.array, 3));
    const s = instancedBufferAttribute(new G.InstancedBufferAttribute(g.attributes.aSeed.array, 1));
    const m: N = new G.PointsNodeMaterial({ transparent: true, depthWrite: false, blending: G.AdditiveBlending, sizeAttenuation: false });
    m.fog = false;
    const t = timeU, box = vec3(26, 14, 26);
    const drift = vec3(sin(t.mul(0.21).add(s.mul(40))), -0.25, cos(t.mul(0.17).add(s.mul(31)))).mul(0.35);
    const p0 = ip.mul(box).add(drift.mul(t).mul(0.35)).add(vec3(sin(t.mul(0.6).add(s.mul(90))), cos(t.mul(0.5).add(s.mul(70))), 0).mul(0.25));
    const wp = mod(p0.sub(cameraPosition), box).sub(box.mul(0.5)).add(cameraPosition);
    const d = cameraViewMatrix.mul(vec4(wp, 1)).z.negate();
    const fwd = max(dot(normalize(wp.sub(cameraPosition)), vec3(SUN.x, SUN.y, SUN.z)), 0);
    const tw = sin(t.mul(s.mul(2).add(1)).add(s.mul(50))).mul(0.5).add(0.5);
    const vA = fwd.mul(fwd).mul(fwd).mul(0.9).add(0.12).mul(tw).mul(float(1).sub(smoothstep(6, 13, d))).mul(smoothstep(0.4, 1.6, d));
    const px = uniform(1).onRenderUpdate(() => u.uPx.value), amt = uniform(1).onRenderUpdate(() => u.uAmt.value);
    m.positionNode = wp;
    m.sizeNode = px.mul(s.mul(1.6).add(0.9)).div(max(d, 0.5)).div(screenDPR);
    const a = float(1).sub(smoothstep(0.05, 0.5, length(uv().sub(0.5))));
    const c = u.uColor.value as G.Color;
    m.colorNode = vec4(vec3(c.r, c.g, c.b).mul(a).mul(varying(vA)).mul(amt).mul(1.6), 1);
    const twin: N = new G.Sprite(m);
    twin.count = g.attributes.position.count; twin.frustumCulled = false; twin.renderOrder = p.renderOrder;
    p.parent.add(twin); p.visible = false;
  }
  return found.length;
}

// ---- the environment map (gfx.ts makeEnv): three's node PMREMGenerator and the sky-and-treeline sphere as nodes
export function gpuEnv(r: G.WebGPURenderer): G.Texture {
  const pm = new G.PMREMGenerator(r), sc = new G.Scene();
  const mat = new G.MeshBasicNodeMaterial({ side: G.BackSide });
  mat.colorNode = Fn(() => {
    const d = normalize(positionGeometry), up = d.y;
    const sky = mix(vec3(0.5, 0.58, 0.62), vec3(0.2, 0.36, 0.66), smoothstep(0.0, 0.9, up));
    const ground = mix(vec3(0.08, 0.066, 0.045), vec3(0.03, 0.05, 0.028), smoothstep(-0.25, 0.0, up));
    const c = mix(ground, sky, smoothstep(0.1, 0.42, up.add(sin(d.x.mul(14)).mul(sin(d.z.mul(11))).mul(0.1))));
    const sun = max(dot(d, normalize(vec3(0.5, 0.42, -0.6))), 0);
    return vec4(c.add(vec3(1.0, 0.78, 0.5).mul(pow(sun, 70).mul(7).add(pow(sun, 6).mul(0.5)))), 1);
  })();
  sc.add(new G.Mesh(new G.SphereGeometry(10, 32, 16), mat));
  const t = pm.fromScene(sc, 0.02).texture; pm.dispose(); mat.dispose();
  return t;
}

// ---- the room's final pass (gfx.ts mFinal) and its shafts (mRays), as nodes
export const gradeU = { exposure: uniform(1.3), bloom: uniform(0.085), vignette: uniform(0.32), sat: uniform(1), damage: uniform(0), fade: uniform(0), tint: uniform(new G.Color(1, 1, 1)), rays: uniform(0), sunUv: uniform(new G.Vector2(0.5, 0.5)), aspect: uniform(1) };
const LUMA = vec3(0.2126, 0.7152, 0.0722);
const agx = Fn(([c]: [N]) => {
  const m = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mi = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  const x: N = clamp(log2(max(m.mul(c), 1e-10)), -12.47393, 4.026069).add(12.47393).div(16.5);
  const x2 = x.mul(x), x4 = x2.mul(x2);
  const v0: N = x4.mul(x2).mul(15.5).sub(x4.mul(x).mul(40.14)).add(x4.mul(31.96)).sub(x2.mul(x).mul(6.868)).add(x2.mul(0.4298)).add(x.mul(0.1191)).sub(0.00232);
  const l = dot(v0, LUMA);
  const v = pow(max(v0, 0), vec3(1.34));
  return clamp(mi.mul(vec3(l).add(v.sub(l).mul(1.3))), 0, 1);
});
/** 32 taps toward the sun. The old chain reads its blurred eighth-size bloom level; this reads the bloom node's output. */
export const shafts = (src: N): N => Fn(() => {
  const d0 = gradeU.sunUv.sub(screenUV);
  const len = length(d0.mul(vec2(gradeU.aspect, 1)));
  const d = d0.mul(min(1, float(0.85).div(max(len, 1e-3)))).div(32);
  const uv = screenUV.add(d.mul(0.5)).toVar();
  const acc = vec3(0).toVar(), w = float(1).toVar(), tw = float(0).toVar();
  Loop(32, () => { acc.addAssign(max(src.sample(uv).rgb.sub(0.7), 0).mul(w)); tw.addAssign(w); w.mulAssign(0.975); uv.addAssign(d); });
  return acc.div(tw).mul(float(1).sub(smoothstep(0.05, 1.5, len))).mul(gradeU.rays);
})();
export const grade = (hdr: N, glow: N, rays: N): N => Fn(() => {
  const cc = screenUV.sub(0.5);
  const r = rays.div(dot(rays, vec3(0.34)).mul(0.9).add(1));
  const lit: N = hdr.rgb.add(glow.rgb.mul(gradeU.bloom)).add(r).mul(gradeU.exposure).mul(gradeU.tint);
  const toned = agx(lit.mul(mix(vec3(0.93, 1.0, 1.08), vec3(1.06, 1.0, 0.93), smoothstep(0.02, 0.9, dot(lit, LUMA)))));
  const g = dot(toned, LUMA);
  const r2 = dot(cc, cc);
  const c1 = mix(vec3(g), toned, gradeU.sat).mul(float(1).sub(gradeU.vignette.mul(smoothstep(0.12, 0.85, r2.mul(1.6)))));
  const c2 = mix(c1, vec3(0.55, 0.04, 0.02).mul(g.add(0.4)), gradeU.damage.mul(smoothstep(0.1, 0.62, r2.mul(1.5))));
  return vec4(c2.mul(float(1).sub(gradeU.fade)), 1);
})();
