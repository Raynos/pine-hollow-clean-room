// Test page for the SDF cave mesher: http://localhost:5199/src/world/cavetest.html
//   ?lite        authored demo only (no benchmark cavern network)
//   ?cell=0.75   lattice spacing          ?workers=0   force main-thread meshing
//   ?view=hall   start view (overview, hall, gallery, cavern, shaft, trunk, tunnel)
//   ?nochecks    skip the automatic checks
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { meshField, chunkGeometry, colliderData, heightUnder, lastMeshStats, type CaveChunk } from './cavemesh';
import { demoScene } from './cavetest.scene';
import { runChecks } from './cavetest.checks';

const qs = new URLSearchParams(location.search);
const hud = document.getElementById('hud') as HTMLDivElement;
const lines: string[] = [];
const log = (s: string): void => { lines.push(s); hud.innerHTML = lines.join('\n'); };
const fmt = (n: number): string => n.toLocaleString('en-US');

// ---------------------------------------------------------------- renderer
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);
const scene3 = new THREE.Scene();
scene3.background = new THREE.Color(0x07090a);
scene3.fog = new THREE.FogExp2(0x07090a, 0.0028);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 3000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- material
const uniforms = {
  uLight: { value: new THREE.Vector3() },
  uLightCol: { value: new THREE.Color(1.0, 0.8, 0.58).multiplyScalar(1.5) },
  uLightRange: { value: 45 },
  uMode: { value: 0 },
};
const material = new THREE.ShaderMaterial({
  uniforms,
  vertexShader: /* glsl */ `
    attribute vec2 aCave;
    varying vec3 vW; varying vec3 vN; varying vec2 vCave; varying vec4 vMatW; varying float vMat4;
    void main() {
      vec4 w = modelMatrix * vec4(position, 1.0);
      vW = w.xyz; vN = normal; vCave = aCave;
      // one-hot material weights so ids blend smoothly instead of banding between vertices
      float m = floor(aCave.x + 0.5);
      vMatW = vec4(m == 0.0, m == 1.0, m == 2.0, m == 3.0); vMat4 = float(m >= 4.0);
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uLight; uniform vec3 uLightCol; uniform float uLightRange; uniform int uMode;
    varying vec3 vW; varying vec3 vN; varying vec2 vCave; varying vec4 vMatW; varying float vMat4;
    float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float n3(vec3 x) {
      vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n3(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
    // rock, masonry, wet rock, heartwood, crystal
    vec3 palette() {
      return vMatW.x * vec3(0.42, 0.40, 0.37) + vMatW.y * vec3(0.55, 0.50, 0.43) + vMatW.z * vec3(0.33, 0.36, 0.36)
           + vMatW.w * vec3(0.45, 0.32, 0.21) + vMat4 * vec3(0.36, 0.42, 0.55);
    }
    void main() {
      vec3 n = normalize(vN);
      if (!gl_FrontFacing) { gl_FragColor = vec4(0.9, 0.1, 0.6, 1.0); return; } // back faces would be a winding bug
      float ao = vCave.y;
      if (uMode == 1) { gl_FragColor = vec4(n * 0.5 + 0.5, 1.0); return; }
      if (uMode == 2) { gl_FragColor = vec4(vec3(ao), 1.0); return; }
      // triplanar-ish procedural albedo
      vec3 w = pow(abs(n), vec3(4.0)); w /= dot(w, vec3(1.0));
      float tx = fbm(vW.yzx * 0.9) * w.x + fbm(vW.zxy * 0.9 + 3.0) * w.y + fbm(vW * 0.9 + 9.0) * w.z;
      float strata = 0.5 + 0.5 * sin(vW.y * 2.1 + fbm(vW * 0.15) * 6.0);
      vec3 alb = palette() * (0.8 + 0.3 * tx) * (0.92 + 0.1 * strata);
      if (vMatW.y > 0.01) { // masonry: block joints on walls/floors
        vec3 q = vW * vec3(0.9, 1.6, 0.9);
        vec3 fq = abs(fract(q + vec3(0.5 * floor(q.y), 0.0, 0.5 * floor(q.y))) - 0.5);
        float joint = smoothstep(0.47, 0.5, max(max(fq.x * (1.0 - w.x), fq.z * (1.0 - w.z)), fq.y * (1.0 - w.y)));
        alb *= 1.0 - 0.35 * joint * vMatW.y;
      }
      vec3 Lv = uLight - vW; float d = length(Lv); vec3 L = Lv / d;
      float att = 1.0 / (1.0 + d * d / (uLightRange * uLightRange * 0.05));
      float diff = max(dot(n, L), 0.0);
      vec3 hemi = mix(vec3(0.05, 0.05, 0.06), vec3(0.11, 0.12, 0.13), n.y * 0.5 + 0.5);
      vec3 col = alb * (hemi * (0.35 + 0.65 * ao) + uLightCol * diff * att * (0.55 + 0.45 * ao) + vec3(0.16, 0.17, 0.2) * max(dot(n, normalize(vec3(0.4, 0.8, 0.3))), 0.0) * (0.4 + 0.6 * ao));
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  fog: false,
  side: THREE.FrontSide,
});
const wire = new THREE.MeshBasicMaterial({ color: 0x9fe0ff, wireframe: true, transparent: true, opacity: 0.35 });
const group = new THREE.Group();
const wireGroup = new THREE.Group();
wireGroup.visible = false;
scene3.add(group, wireGroup);
const lightMarker = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0 }));
scene3.add(lightMarker);
let lightFollows = true;

// ---------------------------------------------------------------- views
type View = { pos: [number, number, number]; target: [number, number, number] };
const views: Record<string, View> = {
  overview: { pos: [260, 260, 330], target: [-10, -20, 30] },
  hall: { pos: [-10, 2.2, 4.5], target: [12, 1.2, -1] },
  gallery: { pos: [-64, 2.0, -9.0], target: [-28, 1.6, -3.5] },
  cavern: { pos: [6, 1, 58], target: [14, 6, 110] },
  shaft: { pos: [96, -10, -44], target: [101, -48, -38] },
  trunk: { pos: [-140, -34, 62], target: [-128, 60, 74] },
  tunnel: { pos: [50.5, 2.4, 16], target: [60, -2.5, 36] },
  hallb: { pos: [37, 2.2, 1], target: [52, 2.5, 14] },
};
function setView(name: string): void {
  const v = views[name] ?? views.overview;
  camera.position.set(...v.pos);
  controls.target.set(...v.target);
  controls.update();
  lightFollows = true;
}
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  const names = Object.keys(views);
  if (/^Digit[1-8]$/.test(e.code)) setView(names[Number(e.code.slice(5)) - 1]);
  if (e.code === 'KeyL') lightFollows = !lightFollows;
  if (e.code === 'KeyF') wireGroup.visible = !wireGroup.visible;
  if (e.code === 'KeyN') uniforms.uMode.value = uniforms.uMode.value === 1 ? 0 : 1;
  if (e.code === 'KeyC') uniforms.uMode.value = uniforms.uMode.value === 2 ? 0 : 2;
  if (e.code === 'KeyB') { material.side = material.side === THREE.FrontSide ? THREE.DoubleSide : THREE.FrontSide; material.needsUpdate = true; }
});
addEventListener('keyup', (e) => keys.delete(e.code));
(window as unknown as Record<string, unknown>).__cave = {
  setView,
  views: Object.keys(views),
  mode: (m: number) => { uniforms.uMode.value = m; },
  wire: (on: boolean) => { wireGroup.visible = on; },
  light: (x: number, y: number, z: number) => { lightFollows = false; uniforms.uLight.value.set(x, y, z); },
};
setView(qs.get('view') ?? 'overview');

// ---------------------------------------------------------------- build + mesh
async function main(): Promise<void> {
  const lite = qs.has('lite');
  const cell = Number(qs.get('cell') ?? 1);
  let t0 = performance.now();
  const scene = demoScene({ network: !lite });
  const field = scene.build();
  const tBuild = performance.now() - t0;
  log(`<b>scene</b> ${scene.count} primitives${lite ? ' (lite)' : ' (authored + benchmark network)'}, field build ${tBuild.toFixed(1)} ms`);
  const b = field.bounds;
  log(`bounds ${b.min.map((v) => v.toFixed(0)).join(',')} .. ${b.max.map((v) => v.toFixed(0)).join(',')}`);

  // main-thread responsiveness probe: longest gap between message-loop turns while meshing
  let maxGap = 0, maxGapAt = 0, probing = true, last = performance.now();
  const probeStart = last;
  const ch = new MessageChannel();
  ch.port1.onmessage = (): void => {
    const now = performance.now();
    if (now - last > maxGap) { maxGap = now - last; maxGapAt = now - probeStart; }
    last = now;
    if (probing) ch.port2.postMessage(0);
  };
  ch.port2.postMessage(0);

  let progress = '';
  const prog = setInterval(() => { if (progress) hud.innerHTML = lines.join('\n') + `\nmeshing ${progress}`; }, 100);
  const workersQ = qs.get('workers');
  t0 = performance.now();
  const chunks: CaveChunk[] = await meshField(field, {
    cell, chunk: 24, ao: true,
    workers: workersQ !== null ? Number(workersQ) : undefined,
    onProgress: (d, t) => { progress = `${d}/${t}`; },
  });
  const tMesh = performance.now() - t0;
  probing = false;
  clearInterval(prog);
  const st = lastMeshStats;
  log(`<b>mesh</b> cell ${cell} m: ${tMesh.toFixed(0)} ms on ${st.workers ? st.workers + ' workers' : 'main thread (time-sliced)'}; ` +
    `${st.chunks}/${st.candidates} candidate chunks had surface`);
  log(`main thread longest block while meshing: <span class="${maxGap < 16 ? 'ok' : 'bad'}">${maxGap.toFixed(1)}ms</span> at +${maxGapAt.toFixed(0)} ms${st.workers ? '' : ` (longest mesher slice ${st.maxSliceMs.toFixed(1)} ms)`}`);

  t0 = performance.now();
  let tris = 0;
  for (const c of chunks) {
    const g = chunkGeometry(c);
    tris += c.indices.length / 3;
    group.add(new THREE.Mesh(g, material));
    wireGroup.add(new THREE.Mesh(g, wire));
  }
  const cd = colliderData(chunks);
  log(`<b>${fmt(tris)}</b> triangles, ${chunks.length} chunks, geometry upload ${(performance.now() - t0).toFixed(0)} ms, ${cd.length} trimesh colliders`);
  const hu = [heightUnder(field, 0, 5, 0, 20), heightUnder(field, 10, 20, 80, 60), heightUnder(field, -130, 50, 70, 120)];
  log(`heightUnder: hall ${hu[0]?.toFixed(3)}  cavern ${hu[1]?.toFixed(3)}  trunk ${hu[2]?.toFixed(3)}  (expect 0, -6, -40)`);

  if (!qs.has('nochecks')) {
    await new Promise((r) => setTimeout(r, 50));
    const r = runChecks(scene, field, chunks);
    const ok = (c: boolean): string => (c ? 'ok' : 'bad');
    log(`<b>checks</b> (${r.ms.toFixed(0)} ms)`);
    log(` watertight: <span class="${ok(r.openEdges === 0)}">${r.openEdges} open/crack edges</span>, <span class="${ok(r.badEdges === 0)}">${r.badEdges - r.openEdges} non-manifold</span> of ${fmt(r.edges)} edges (welded ${fmt(r.vertices)} -> ${fmt(r.weldedVertices)} verts)`);
    log(` NaN: <span class="${ok(r.nan === 0)}">${r.nan}</span>   degenerate tris: <span class="${ok(r.degenerate === 0)}">${r.degenerate}</span>`);
    log(` normal orientation probe fails: <span class="${ok(r.normalProbeFail < r.vertices * 1e-3)}">${r.normalProbeFail} (${((r.normalProbeFail / r.vertices) * 100).toFixed(3)}%)</span>`);
    log(` winding vs SDF normal mismatches: <span class="${ok(r.windingMismatch < r.triangles * 1e-3)}">${r.windingMismatch} (${((r.windingMismatch / r.triangles) * 100).toFixed(3)}%)</span>`);
    log(` floor flatness: <span class="${ok(r.floorMaxDev < 0.03)}">max ${(r.floorMaxDev * 100).toFixed(2)} cm over ${fmt(r.floorChecked)} floor verts</span> ${JSON.stringify(Object.fromEntries(Object.entries(r.floorMaxDevByKind).map(([k, v]) => [k, +(v * 100).toFixed(2)])))}`);
    (window as unknown as Record<string, unknown>).__caveChecks = { ...r, meshMs: tMesh, maxGap, triangles: tris };
  }
  (window as unknown as Record<string, unknown>).__caveReady = true;
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), mv = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 40 : 10) * dt;
  camera.getWorldDirection(fwd);
  right.crossVectors(fwd, camera.up).normalize();
  mv.set(0, 0, 0);
  if (keys.has('KeyW')) mv.add(fwd);
  if (keys.has('KeyS')) mv.sub(fwd);
  if (keys.has('KeyD')) mv.add(right);
  if (keys.has('KeyA')) mv.sub(right);
  if (keys.has('KeyE')) mv.y += 1;
  if (keys.has('KeyQ')) mv.y -= 1;
  if (mv.lengthSq() > 0) {
    mv.normalize().multiplyScalar(sp);
    camera.position.add(mv);
    controls.target.add(mv);
  }
  controls.update();
  if (lightFollows) uniforms.uLight.value.copy(camera.position).addScaledVector(fwd, 2.5).addScaledVector(right, 2.2).add(new THREE.Vector3(0, 1.6, 0));
  lightMarker.position.copy(uniforms.uLight.value);
  lightMarker.visible = !lightFollows;
  renderer.render(scene3, camera);
});

main().catch((e) => log(`<span class="bad">error: ${String((e as Error)?.stack ?? e)}</span>`));
