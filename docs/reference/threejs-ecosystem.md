# three.js ecosystem for a "AAA PS5" remaster: verified map, 2026-12-02

> Written by: Claude (lane fable-gfx-three)

> **State:** research notes, 2026-12-02, behind [HOW-TO-GRAPHICS-BIBLE.md](../HOW-TO-GRAPHICS-BIBLE.md) (first written for the old remaster manual) and the
> audit. Not maintained after that date.

How to read this file:

- Each bullet runs
  `technique → what exists → backend → phone cost → source`.
- Backend: `GL2` means it works with `WebGLRenderer` (the rooms'
  renderer today). `WGPU` means `WebGPURenderer` with the WebGPU
  backend. `WGPU+fb` means `WebGPURenderer` on either backend, including
  its WebGL2 fallback.
- Phone cost is my estimate unless a number with a source follows it:
  cheap / medium / heavy / unknown. Read every estimate as
  `(unverified)`.
- `(unverified)` marks a claim I could not check against a primary
  source. `(inferred from source)` means I read the code but did not run
  it.
- "Ground truth" means the file is on disk in the rooms' installed
  three.

## 0. Five facts that change the plan

1. **The rooms already run the latest three.** All nine clean rooms
   install `three@0.187.0`. That is npm `latest`, r187, published
   2026-10-30. No r188 had shipped as of 2026-12-02 (npm registry).
2. **The rooms use `WebGLRenderer`, not `WebGPURenderer`.**
   `showcase-zone-clean-room/src/gfx/renderer.ts:107` makes a
   `THREE.WebGLRenderer` with `antialias:false, depth:false`. Every new
   look feature from r182 to r187 is a TSL node, and TSL nodes need
   `WebGPURenderer`. Exceptions: `SunLight`, `LightProbeGridWebGL` and
   the limited `WebGLNodesHandler`.
3. **`WebGPURenderer` is still officially "experimental".** It also
   costs about 2x the CPU per draw call of `WebGLRenderer` on many-mesh
   scenes, on both of its backends. Issue #30560 is open and high
   priority. Batching and instancing are mandatory if you switch.
4. **WebGPU is on by default in iOS 26 Safari.** About 90% of iOS
   reports return a working adapter. The bad iOS 26.0 to 26.3 WebGPU
   bugs (canvas flicker, a crash that grows with mesh count) are fixed
   in 26.4.
5. **The best temporal and GI stack is TSL-only:** TRAA, TAAU, SSGI,
   stochastic SSR with a recurrent denoiser, VXGI and probe grids. On
   `WebGLRenderer` the best you have is pmndrs/postprocessing and N8AO.
   There is no maintained motion-vector TAA (realism-effects died in
   2023).

## 1. three.js itself

### 1.1 Versions and cadence (npm registry, verified)

- r181 2025-10-31, r182 2025-12-10, r183 2026-02-18, r184 2026-04-16.
- r185 2026-06-25 (r185.1 on 07-01), r186 2026-09-08 (r186.1 on 09-24).
- **r187 2026-10-30**, the latest as of today. The rooms install
  0.187.0, so installed equals latest: everything below is on disk.
- Source: `curl registry.npmjs.org/three`. Release notes:
  https://github.com/mrdoob/three.js/releases

### 1.2 What r182 to r187 added that matters for look

r182 (Dec 2025): https://github.com/mrdoob/three.js/releases
- Standard and Physical materials got energy-conservation and
  furnace-test fixes, and better sheen.
- The PMREM GGX VNDF now matches Blender roughness.
- PCF shadows now use a Vogel disk with interleaved gradient noise
  (IGN).
- Point shadows use a native cube depth texture.
- `WebGLRenderer` got `outputBufferType` and `setEffects()`, which runs
  a post chain with automatic tone mapping on a HalfFloat buffer.
- A WebGPU contact-shadows example was added.

r183 (Feb 2026):
- Lambert and Phong honour `scene.environment` IBL.
- New `LightShadow.biasNode` and `exponentialHeightFogFactor()` in TSL.
- `BatchedMesh` gained per-instance opacity.
- WebGPU gained basic reversed-depth support and per-attachment MRT
  blending.
- **`PostProcessing` was renamed `RenderPipeline`.** The old name warns
  (`src/renderers/common/PostProcessing.js`, ground truth).
- `Clock` is deprecated.

r184 (Apr 2026):
- New `TAAUNode` (TAA plus upscaling) and `FSR1Node`.
- New `LightProbeGrid` (position-dependent diffuse GI) and Dynamic
  Lights.
- TSL compiles about 3x faster. `compileAsync()` no longer blocks.
- A `WEBGL_multi_draw` fallback for the WebGPU renderer.
- `WebGLRenderer` gained packed normal maps and the NodeMaterial
  compatibility layer (`WebGLNodesHandler`).

r185 (Jun 2026): https://github.com/mrdoob/three.js/releases/tag/r185
- Forward+ `ClusteredLighting`.
- SSGI on half float and RG11B10 (less bandwidth).
- A spatiotemporal denoiser for SSR environment misses.
- `CityGenerator`, plus the terrain and forest generators in the
  custom-fog example.
- A Nanite-style compute rasterizer example (later folded into
  meshlets).
- New `webgpu_skinning_instancing_individual`.

r186 (Sep 2026): https://github.com/mrdoob/three.js/releases/tag/r186
- **`SunLight`, a two-cascade CSM sun, in BOTH renderers.**
- `VXGINode` (voxel cone traced GI).
- `LightProbeGrid` on WebGPU, plus `LightProbeGridWebGL`.
- `OITPassNode` (weighted blended order-independent transparency).
- `GaussianSplat` with SPZ v4 and view-dependent SH.
- `softParticles()`, `webgpu_deferred`, a volumetric fog post example.
- PMREM switched to a spiral blur. Retroreflection added.
- **`PCFSoftShadowMap` removed.** It now warns and uses `PCFShadowMap`
  (ground truth: `WebGLShadowMap.js:99`).

r187 (Oct 2026): https://github.com/mrdoob/three.js/releases/tag/r187
- `LightMapper`, a GPU diffuse lightmap baker fed by probe grids or
  VXGI.
- `unwrapUVs`, an in-browser lightmap UV atlas.
- **Meshlet pipelines:** `MeshletDrawingPipeline` and
  `VisibilityBufferDrawingPipeline`, plus `MeshletGeometryUtils`.
- SSR defaults to the full GGX lobe. `lensDirt()`.
- `ClusteredLighting` got spot lights and a WebGL2 fallback.
- `TileShadowNode` improvements.
- The PMREM moved from the CubeUV atlas to cube render targets.
- Physical material got the EON rough-diffuse BRDF.
- Consecutive `BatchedMesh` draws now merge. `ArrayCamera` culls per
  sub-camera.
- Code deprecated in r177 was removed.

### 1.3 WebGPURenderer and TSL status

- **The official line** (manual `webgpurenderer.html`, dev branch,
  https://github.com/mrdoob/three.js/blob/dev/manual/pages/webgpurenderer.html):
  - It is "designed to be the modern alternative". It "can automatically
    fall back to using a WebGL 2 backend" (`forceWebGL: true` forces
    it).
  - "The renderer itself is still in an experimental state."
  - `WebGLRenderer` "is still maintained and the recommended choice for
    pure WebGL 2 applications", with "no plans to add larger new
    features".
  - New effects (SSGI, SSS, the better DoF) exist "exclusively for the
    new renderer".
- **What breaks on migration** (same page):
  - `ShaderMaterial`, `RawShaderMaterial` and `onBeforeCompile()` are
    not supported: port to node materials and TSL.
  - `EffectComposer` and all its passes are not supported: use
    `RenderPipeline` with TSL nodes.
  - Init is async. Use `setAnimationLoop` or `await renderer.init()`.
  - Import from `three/webgpu` and `three/tsl`.
- **CPU overhead** (verified):
  - https://github.com/mrdoob/three.js/issues/30560 is OPEN and high
    priority. Per-object UBO binding dominates the cost.
  - At 4,000 meshes: `WebGLRenderer` 4.5 ms CPU, `WebGPURenderer` 9.7 ms
    (WebGPU backend), 10.3 ms (`forceWebGL`). First frame: 32 / 167 /
    344 ms. Measured on r183, desktop RTX 4090.
    https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904
  - On 2026-09-15 a user reported the WebGL2 fallback in r186 makes
    about 80% more GL calls (same issue).
  - Mitigations in r187: `compileAsync()` compiles pipelines in
    parallel, instanced builds are shared, and adjacent BatchedMesh
    draws merge.
- **Backend-only pieces** (ground truth: source checks):
  - Need the WebGPU backend: VXGI, the meshlet and visibility-buffer
    pipelines, compute-only work (`.compute()`, storage buffers).
  - Have a WebGL2 path: `GaussianSplat` (`forceWebGL` supported),
    `ClusteredLightsNode` (transform-feedback path).
  - Pure fragment passes with no backend check: GTAO, SSR, SSGI (except
    one RG11B10 feature check), TRAA, TAAU, bloom, DoF, godrays, LUT,
    motion blur. These should run on the fallback (inferred from
    source).
- **`WebGLNodesHandler`** (ground truth:
  `examples/jsm/tsl/WebGLNodesHandler.js`):
  - It runs TSL node materials inside `WebGLRenderer`
    (`renderer.setNodesHandler(new WebGLNodesHandler())`).
  - Its listed limits: no VSM, no MRT, no transmission, no WebGPU post
    stack, no storage textures, and fog and environment do not
    auto-update.
  - It is the only way to share TSL materials while staying on
    `WebGLRenderer`. Post effects still do not come along.

### 1.4 WebGPU on phones

- **iOS and iPadOS 26 Safari:** WebGPU is on by default.
  https://github.com/gpuweb/gpuweb/wiki/Implementation-Status
  https://web.dev/blog/webgpu-supported-major-browsers
  - WKWebView lacks GPU access (Apple forums 770862, 781602; unverified
    for 26.x).
- **Adoption** (https://web3dsurvey.com/webgpu, undated snapshot): a
  working adapter on 90.33% of iOS, 71.72% of Android, 84.87% of Safari
  and 84.31% of Chrome reports.
- **iOS 26 bugs** (WebKit Bugzilla):
  - 301627: the canvas flickers under WebGPU. Seen on 26.0.1 to 26.3,
    fixed in 26.4 (confirmed 2026-03-26).
    https://bugs.webkit.org/show_bug.cgi?id=301627
  - 302711: a crash on iPhone 15 Pro and 16 Pro Max on 26.0 and 26.1
    that grows with mesh count. Fixed in WebKit in Dec 2025 and shipped
    in 26.4. https://bugs.webkit.org/show_bug.cgi?id=302711
  - 311598: compute queue hangs with several command buffers in flight.
    Still OPEN. WebKit advises one command buffer per submit and
    combining compute passes.
    https://bugs.webkit.org/show_bug.cgi?id=311598
  - Safari lacks read-write storage textures. Maxime Heckel ping-pongs
    two textures instead (blog "Shading Motion", 2026-08-18).
- **iOS WebGPU features** (web3dsurvey, iOS platform pages):
  - `timestamp-query` 99.99%: real GPU timings on the phone.
  - `shader-f16` 99.99%.
  - `rg11b10ufloat-renderable` 100%: cheap HDR targets.
  - `float32-filterable` only 61.89%: never rely on filtered fp32.
- **iOS WebGL2 extensions** (web3dsurvey):
  - `EXT_disjoint_timer_query_webgl2` 0.22%: **no GPU timer on iOS
    WebGL**.
  - `OES_texture_float_linear` 58.17%.
  - `EXT_color_buffer_float` 99.99%. `WEBGL_multi_draw` 99.99%, so
    BatchedMesh runs native.
- **Android Chrome:**
  - On by default since Chrome 121 for Android 12+ on Qualcomm and ARM.
    https://developer.chrome.com/blog/new-in-webgpu-121
  - Chrome 146 (Feb 2026) added compatibility mode on GLES 3.1 for older
    devices. https://developer.chrome.com/blog/new-in-webgpu-146
  - The exact device list for 2026: the search found none.

### 1.5 Ground truth: what ships in the installed 0.187.0

Path: `showcase-zone-clean-room/node_modules/three/examples/jsm/`.

- `tsl/display/`:
  - AfterImage, Anaglyph, BilateralBlur, BleachBypass, Bloom, boxBlur.
  - ChromaticAberration, CRT, Denoise, depthAwareBlend, depthAwareBlur.
  - DepthOfField, DotScreen, Film, FSR1, FXAA, GaussianBlur, Godrays.
  - GTAO, hashBlur, ImportanceSampledEnvironment, lensDirt, Lensflare.
  - Lut3D, MotionBlur, OITPass, Outline, ParallaxBarrier,
    PixelationPass.
  - radialBlur, RecurrentDenoise, RetroPass, RGBShift, Sepia, Shape.
  - Sharpen, SMAA, SobelOperator, SSAAPass, SSAO, SSGI, SSR, SSS
    (screen-space shadows), Stereo, TAAU, TemporalReproject, TRAA,
    Transition.
- `tsl/lighting/`: ClusteredLightsNode, DynamicLightsNode,
  LightProbeGridNode.
- `tsl/shadows/`: TileShadowNode.
- `tsl/utils/`: GroundedSkybox, Raymarching, RNoise, SoftParticles,
  SpecularHelpers, TAAUtils.
- `tsl/math/`: Bayer, curlNoise, voronoiNoise.
- `lighting/`: ClusteredLighting, DynamicLighting, LightMapper,
  LightProbeGrid, LightProbeGridWebGL, `vxgi/` (VXGINode, VXGIVolume,
  VXGIIrradiance, VXGIConeTracer, VXGISceneCollector).
- `lights/`: SunLight, SunLightShadow, SunLightNode, SunShadowNode,
  LightProbeGenerator, RectAreaLight libs.
- `csm/`: CSM, CSMShader (`WebGLRenderer`), CSMShadowNode (WebGPU).
- `postprocessing/` (`WebGLRenderer` only):
  - EffectComposer, RenderPass, OutputPass.
  - UnrealBloomPass, BloomPass, BokehPass, GTAOPass, SAOPass, SSAOPass.
  - SSRPass, SMAAPass, FXAAPass, TAARenderPass, SSAARenderPass, LUTPass.
  - FilmPass, OutlinePass, AfterimagePass, plus others.
- `objects/`: GaussianSplat, GroundedSkybox, Lensflare, LensflareMesh,
  MarchingCubes, Reflector, Refractor, ShadowMesh, Sky, SkyMesh, Water,
  Water2, WaterMesh, Water2Mesh.
- `generators/`: TerrainGenerator, ForestGenerator, TreeGenerator,
  CityGenerator (+ `city/`). All TSL, `three/webgpu` only.
- `pipelines/`: MeshletDrawingPipeline, VisibilityBufferDrawingPipeline.
- `utils/`: MeshletGeometryUtils, unwrapUVs, SkeletonUtils,
  BufferGeometryUtils, SceneOptimizer, GaussianSplatUtils, SortUtils.
- `misc/`: GPUComputationRenderer (GL2 GPGPU), ProgressiveLightMap
  (GL2), ProgressiveLightMapGPU, Sculptor, ConvexObjectBreaker.
- `animation/`: CCDIKSolver, AnimationClipCreator. There is no two-bone
  IK and no spring bones.
- `physics/`: RapierPhysics, JoltPhysics, AmmoPhysics. `gpgpu/`:
  BitonicSort, CountingSort.
- Node materials (`src/materials/nodes/`): MeshSSSNodeMaterial
  (thickness-based SSS), VolumeNodeMaterial, ShadowNodeMaterial, and all
  the usual `Mesh*NodeMaterial`s.
- `materials/WoodNodeMaterial`: procedural wood.

## 2. Built-in look features

### 2.1 Anti-aliasing and upscaling

- TRAA (temporal reprojection AA) → `tsl/display/TRAANode.js` `traa()` →
  WGPU+fb → medium (est.). Needs a velocity MRT, and MSAA must be off.
- TAAU (TAA plus upscale, "alternative to FSR2/3") → `TAAUNode.js`
  `taau()` → WGPU+fb → medium; it saves fragment cost by rendering below
  native. Example `webgpu_upscaling_taau` pairs it with SharpenNode.
- FSR 1 (EASU plus RCAS spatial upscale) → `FSR1Node.js` → WGPU+fb →
  cheap. The doc warns: use it only when fragment-bound, on an AA'd
  input.
- SMAA / FXAA → `SMAANode`, `FXAANode`; `SMAAPass`, `FXAAPass` → both →
  cheap.
- TAARenderPass → `postprocessing/TAARenderPass.js` → GL2 → only
  accumulates over a static camera. It is not game TAA (unverified that
  it handles motion; the name and history suggest it does not).
- Motion-vector TAA for `WebGLRenderer`: none maintained.
  realism-effects TRAA is dead (last npm 2023-05). pmndrs/postprocessing
  has an unreleased `velocity` branch (gh branch list).

### 2.2 Ambient occlusion and contact shadows

- GTAO → `GTAONode.js` `ao()` → WGPU+fb → medium. Pair it with
  `DenoiseNode` or TRAA. On GL2 use `GTAOPass`.
- SSAO / SAO → `SSAONode`; `SSAOPass`, `SAOPass` → both → medium.
- N8AO → https://github.com/N8python/n8ao v2.1.0 (2026-11-15) → GL2
  only ("not yet compatible with WebGPU") → cheap to medium. M5 Max
  1080p: Medium 0.70 ms, Ultra 2.0 ms. halfRes is 2 to 4x faster. Mobile
  preset: "Performance" (8 samples).
- Screen-space shadows (contact shadows) → `SSSNode.js` `sss()` →
  WGPU+fb → medium. One directional light only, best under 1 m. Example:
  `webgpu_postprocessing_sss`.
- Baked contact shadow → example `webgl_shadow_contact` (a blurred
  ortho-depth plane) → GL2 → cheap. `webgpu_shadow_contact` is its twin.

### 2.3 Global illumination

- SSGI (screen-space GI, visibility-bitmask method) → `SSGINode.js`
  `ssgi()` → WGPU+fb → heavy. Doc presets: with temporal, Low = 1 slice
  x 12 steps. Examples: `webgpu_postprocessing_ssgi`,
  `webgpu_postprocessing_ssgi_ballpool`.
- VXGI (voxel cone tracing; indirect diffuse plus AO) →
  `lighting/vxgi/VXGINode.js` → **WGPU backend only** → heavy. The
  geometry must be static (re-voxelize on change). Examples:
  `webgpu_vxgi`, `webgpu_vxgi_sponza`.
- Light probe grid (L2 SH irradiance volume, baked on the GPU) →
  `LightProbeGrid` (WebGPU) or `LightProbeGridWebGL` (GL2) → both →
  cheap at runtime. The bake runs in-browser with multi-bounce.
  Examples: `webgl_lightprobes_complex`, `webgpu_lightprobes_sponza`.
- Lightmap bake in the browser → `lighting/LightMapper.js` +
  `utils/unwrapUVs.js` → WGPU only → free at runtime; it samples a
  `lightMap`. It bakes from a probe grid or VXGI, up to 256 samples.
  Example: `webgpu_lightmap_baking`.
- Progressive shadow lightmap → `misc/ProgressiveLightMap.js` (GL2),
  `ProgressiveLightMapGPU.js` (WGPU) → bake → free at runtime.
- Single probe / IBL → `LightProbe`, `LightProbeGenerator`,
  `PMREMGenerator` → both → cheap.
- Hand-rolled probe GI: Maxime Heckel, "Lighting That Feels Just Right"
  (2026-11-17). Six-lobe probes, 3x3x3 sampling, hysteresis 0.95,
  compute → WGPU.
  https://blog.maximeheckel.com/posts/lighting-that-feels-just-right/
- `webgl_simple_gi` example → GL2 → a toy bake, not production (from
  reading the example list only).

### 2.4 Reflections

- SSR → `SSRNode.js` `ssr()` → WGPU+fb → heavy. A `stochastic` GGX mode
  takes material F0/F90 from MRT. Environment misses take an
  equirect HDR with importance sampling. Example
  `webgpu_postprocessing_ssr_denoise` chains SSR → TemporalReproject →
  RecurrentDenoise (REBLUR-style) → Sharpen → TRAA.
- SSRPass → `postprocessing/SSRPass.js` + `ReflectorForSSRPass` → GL2 →
  heavy; an old design.
- Planar mirror → `Reflector` (GL2) / `ReflectorNode` (`reflector()` in
  TSL) → both → heavy: a second scene render. Examples:
  `webgpu_reflection_roughness`, `webgpu_reflection_blurred`.
- Box-projected env maps → example `webgpu_materials_envmaps_bpcem` →
  WGPU+fb → cheap.

### 2.5 Shadows

- Shadow types: `PCFShadowMap` (Vogel disk plus IGN soft PCF since
  r182), `VSMShadowMap`, `BasicShadowMap`. **`PCFSoftShadowMap` is
  removed** (r186). Use `shadow.radius` with PCF.
- `SunLight` (two-cascade CSM with blended cascades, 1024² per cascade
  by default) → `lights/SunLight.js` → **both** renderers.
  `SunLight.registerNode(SunLightNode)` on WebGPU → medium. Its doc
  warns it is not for small, bounded scenes. Examples:
  `webgl_lights_sunlight`, `webgpu_lights_sunlight`.
- Classic CSM → `csm/CSM.js` (GL2), `CSMShadowNode` (WGPU) → medium to
  heavy. Example: `webgpu_shadowmap_csm`.
- Tiled shadow atlas → `tsl/shadows/TileShadowNode.js` → WGPU+fb (no
  VSM).
- PCSS (soft contact-hardening shadows) → example `webgl_shadowmap_pcss`
  (shader-chunk injection) → GL2 → heavy. No WebGPU node found.
- `LightShadow.biasNode` (r183) and `ShadowNodeMaterial` (a shadow
  catcher) → WGPU+fb.
- Shadow from an opacity texture → example `webgpu_shadowmap_opacity`.

### 2.6 Lights at scale

- Forward+ clustered → `lighting/ClusteredLighting.js`
  (`renderer.lighting = new ClusteredLighting()`; 1,024 lights, 32 px
  tiles, 24 z-slices) → WGPU+fb (WebGL2 fallback since r187) → medium.
  Example: `webgpu_lights_clustered_city`.
- Batched uniform lights (no recompile when the count changes) →
  `lighting/DynamicLighting.js` → WGPU+fb → cheap.
- IES spot profiles → `IESSpotLight` (`webgpu_lights_ies_spotlight`).
  Projector light → `ProjectorLight`. RectArea → both.

### 2.7 Bloom, lens and film

- Bloom → `BloomNode.js` `bloom()` (mip-chain; `_nMips` tunable) →
  WGPU+fb → cheap to medium. Selective bloom via an `emissive` MRT
  (`webgpu_postprocessing_bloom_emissive`). GL2: `UnrealBloomPass`.
- Lens flare (bloom-based pseudo flare) → `LensflareNode.js` → WGPU+fb →
  cheap. Sprite flare: `Lensflare` (GL2), `LensflareMesh` (WGPU).
- Lens dirt → `lensDirt.js` (r187) → WGPU+fb → cheap.
- Chromatic aberration → `ChromaticAberrationNode` → cheap. Anamorphic
  streaks → example `webgpu_postprocessing_anamorphic`.
- Film grain → `FilmNode` / `FilmPass` → both → cheap.
- Vignette → `VignetteShader` (GL2); in TSL, a few nodes by hand.

### 2.8 Depth of field and motion blur

- DoF (bokeh, Doom-2016 style) → `DepthOfFieldNode.js` `dof()` →
  WGPU+fb → medium to heavy. Bruno Simon turns DoF off on phones.
  GL2: `BokehPass`.
- Motion blur from velocity → `MotionBlur.js` `motionBlur(input,
  velocity, 16)` → WGPU+fb → medium. Example:
  `webgpu_postprocessing_motion_blur`.
- Radial blur → `radialBlur.js` → cheap.

### 2.9 Colour, tone mapping and grading

- Tone mappers (ground truth `constants.js`): Linear, Reinhard, Cineon,
  ACESFilmic, AgX, Neutral, Custom → both → cheap. The r187 ACES fit
  denominator was corrected.
- 3D LUT → `Lut3DNode` `lut3D()`; `LUTPass` (GL2). Loaders:
  `LUTCubeLoader`, `LUT3dlLoader`, `LUTImageLoader` → cheap. Examples:
  `webgpu_postprocessing_3dlut`, `webgpu_color_grading`.
- TSL colour helpers in `ColorAdjustment.js` (saturation, vibrance, hue,
  luminance) → WGPU+fb.
- HDR output buffer: `WebGLRenderer.outputBufferType = HalfFloatType` +
  `setEffects()` (r182, ground truth) → GL2.

### 2.10 Fog, volumetrics and god rays

- Height fog → TSL `exponentialHeightFogFactor()` (r183) → WGPU+fb →
  cheap. Example: `webgpu_fog_height`.
- Custom fog and scattering → examples `webgpu_custom_fog`,
  `webgpu_custom_fog_background`, `webgpu_custom_fog_scattering` (with
  TreeGenerator) → cheap to medium.
- Volumetric lights (raymarched froxel-like volume, Bayer-dithered) →
  `VolumeNodeMaterial` + examples `webgpu_volume_lighting`,
  `webgpu_volume_lighting_traa`, `webgpu_volume_lighting_rectarea` →
  WGPU+fb → heavy.
- Volumetric fog as a post pass → added r186 (the example name was not
  captured; unverified).
- God rays (shadow-map raymarched) → `GodraysNode.js` `godrays()` →
  WGPU+fb → medium. It needs a full shadow setup, then `bilateralBlur` +
  `depthAwareBlend`. Ported from three-good-godrays.
- God rays for GL2 → https://github.com/Ameobea/three-good-godrays
  v0.12.2 (2026-11-05, pmndrs/postprocessing) → medium.
- Screen-space sun shafts (radial sky-mask march) → the old example
  `webgl_postprocessing_godrays`, and MengTo's `3d-sky-rays` skill
  (24 to 48 samples at half res) → cheap to medium.
- Soft particles → `softParticles()` in `tsl/utils/SoftParticles.js` →
  WGPU+fb (WebGL compile fixed in r187) → cheap.

### 2.11 Sky, atmosphere and clouds

- Preetham sky → `Sky` (GL2), `SkyMesh` (WGPU) → cheap.
- Bruneton precomputed atmosphere → takram `@takram/three-atmosphere`
  (see 3.3) → GL2, with a WebGPU build in progress.
- Hillaire LUT sky (transmittance 250x64, sky-view, aerial perspective)
  → Maxime Heckel, "On Rendering the Sky, Sunsets, and Planets"
  (2026-05-12), GLSL → GL2 → medium.
  https://blog.maximeheckel.com/posts/on-rendering-the-sky-sunsets-and-planets/
- Volumetric cloud in a box → `tsl/utils/Raymarching.js` + example
  `webgpu_volume_cloud` → WGPU+fb → heavy.
- Volumetric clouds at scale → `@takram/three-clouds` → GL2 → heavy.
- Grounded HDR skybox → `GroundedSkybox` → cheap.

### 2.12 Water

- Flat reflective water → `Water` (GL2), `WaterMesh` (WGPU) → medium (a
  planar render at 0.5 scale). Example `webgpu_ocean` = WaterMesh +
  SkyMesh
  + bloom. It is NOT an FFT ocean.
- Flow-map water with refraction → `Water2` (GL2), `Water2Mesh` (WGPU) →
  medium to heavy.
- GPU heightfield ripples → `webgl_gpgpu_water`, `webgpu_compute_water`.
- Caustics → `webgpu_caustics`, `webgpu_volume_caustics`.
- FFT oceans are libraries, not core: see 3.6.

### 2.13 Materials

- Clearcoat, sheen (cloth), iridescence (thickness min/max in r187),
  transmission, dispersion, anisotropy, diffuse roughness (EON BRDF in
  r187), retroreflection (r186) → `MeshPhysicalMaterial` /
  `MeshPhysicalNodeMaterial` → both → cheap to medium. Transmission adds
  a scene copy, so it is heavy.
- SSS (fast thickness approximation) → `MeshSSSNodeMaterial` (thickness
  colour, distortion, power, scale nodes) → WGPU+fb → cheap. GL2:
  `SubsurfaceScatteringShader`. Example: `webgpu_materials_sss`.
- Hair and anisotropy → physical `anisotropy` + `anisotropyMap` → both.
  No dedicated Marschner hair model found in core.
- Order-independent transparency → `OITPassNode` → WGPU+fb (MSAA only on
  WebGPU) → medium.
- Alpha-hash and alpha-to-coverage → `alphaHash`
  (`*_materials_alphahash`).
- Procedural texture in TSL → `webgpu_procedural_texture`,
  `webgpu_tsl_wood`, `WoodNodeMaterial`, `mx_noise_*` (MaterialX noise).
- Parallax UV → example `webgpu_parallax_uv`.
- Occlusion dither (fade objects that block the camera) → example
  `webgpu_tsl_occlusion_dither` (r187) → cheap.

### 2.14 Geometry at scale

- InstancedMesh → core → both → cheap. Instance uniforms →
  `webgpu_instance_uniform`.
- BatchedMesh (multi-draw; per-instance opacity since r183; draws merged
  in r187) → core → both → cheap. `WEBGL_multi_draw` is on 99.99% of
  iOS. Example `webgl_batch_lod_bvh`.
- LOD → core `LOD` → both. Per-instance LOD → InstancedMesh2 (3.4).
- Impostors → none in core (see 3.4).
- Meshlets with LOD chains, culling and visibility buffer (Nanite-like)
  → `pipelines/MeshletDrawingPipeline.js` + `MeshletGeometryUtils`
  (64-tri meshlets, uses meshoptimizer) → **WGPU backend only** →
  unknown on phones. Examples: `webgpu_meshlets`, `_city`, `_instanced`,
  `_materials`, `_ibl`, `_meshes`. One phone data point is in 4.6.
- GPU occlusion → example `webgpu_occlusion`. Render bundles →
  `webgpu_performance_renderbundle`.
- Indirect draws → `IndirectStorageBufferAttribute`,
  `webgpu_struct_drawindirect`.
- 3D Tiles → `3d-tiles-renderer` v0.5.4 (2026-11-03) +
  `TileCreasedNormalsPlugin`.

### 2.15 Particles and compute

- Compute particles → `instancedArray` + `.compute()` → **WGPU backend**
  → medium. Examples: `webgpu_compute_particles`, `_rain`, `_snow`,
  `_fluid`, `webgpu_tsl_compute_attractors_particles`,
  `webgpu_tsl_vfx_flames`, `_tornado`, `_linkedparticles`.
- GL2 GPGPU → `misc/GPUComputationRenderer.js` (ping-pong FBO) → medium.
  Examples: `webgl_gpgpu_birds`, `webgl_gpgpu_protoplanet`.
- GPU sort → `gpgpu/BitonicSort.js` (single dispatch in r187),
  `CountingSort.js` → WGPU.
- Cloth on compute → example `webgpu_compute_cloth` → WGPU.
- Particle systems for GL2 → three.quarks v0.18.0 (2026-11-17) and
  three-nebula v13.3.0 (2026-09-19) (npm; features unverified).

### 2.16 Terrain, foliage and procedural generators (new in core)

- `generators/TerrainGenerator.js`: domain-warped, derivative-damped
  noise plus thermal erosion, baked to one mesh, with a TSL material
  (grass, rock, snow by altitude and slope) and `sampleHeight()` →
  `three/webgpu` only.
- `generators/ForestGenerator.js`: carpets the terrain with trees in ONE
  instanced draw; the doc example uses `count: 500000`. Each tree is a
  distorted icosphere with a baked crown gradient.
- `generators/TreeGenerator.js`: a branch skeleton (pipe-model forks,
  golden-angle roll, droop), branches only, seeded.
- `generators/CityGenerator.js`: blocks, towers, sidewalks. Examples:
  `webgpu_generator_city`, `webgpu_meshlets_city`.
- Example `webgpu_tsl_procedural_terrain` (HDR-lit TSL terrain).
- Decals → `DecalGeometry` (projected mesh) → both → cheap.
- Splat or texture-array terrain → no core class. Arrays:
  `webgpu_textures_2d-array`.

### 2.17 Animation and skinning

- GPU skinning → `SkinnedMesh` with a bone texture (no fixed bone cap on
  GL2; ground truth `Skeleton.boneTexture`). Instanced skinning →
  `webgpu_skinning_instancing`, `_individual` (WGPU).
- IK → `animation/CCDIKSolver.js` only (`webgl_animation_skinning_ik`).
  No two-bone, FABRIK or full-body solver in core.
- Retargeting → `SkeletonUtils.retarget`;
  `webgpu_animation_retargeting`.
- Physics → `physics/RapierPhysics.js` + `helpers/RapierHelper.js`;
  `JoltPhysics.js`.

## 3. Libraries beyond core (npm and GitHub, checked 2026-12-02)

### 3.1 Post-processing

- **pmndrs/postprocessing** https://github.com/pmndrs/postprocessing
  - v6.39.6, 2026-11-01. It "Requires three ≥ 0.168.0 < 0.188.0", so it
    works with the rooms' r187.
  - GL2 only. A `v7` branch exists, unreleased.
  - Effects: bloom, DoF, LUT, god rays, SSAO, tone mapping, outline,
    SMAA.
  - `frameBufferType: HalfFloatType` is needed for HDR.
- **N8AO** https://github.com/N8python/n8ao: v2.1.0 (2026-11-15), GL2,
  CC0. Covered in 2.2.
- **realism-effects** https://github.com/0beqz/realism-effects (SSGI,
  TRAA, motion blur): **abandoned**. Last npm 1.1.2 on 2023-05-12, last
  push 2024-02. Expect breakage on r187 (unverified).
- **three-good-godrays**: v0.12.2 (2026-11-05). Maintained.

### 3.2 BVH and path tracing

- **three-mesh-bvh** https://github.com/gkjohnson/three-mesh-bvh:
  v0.10.0 (2026-11-24). `BVHComputeData` packs the BVH for GPU shaders
  (`raycastAnyHit` for shadow and AO rays). Use it for fast raycasts,
  in-shader ray queries and bake tools.
- **three-gpu-pathtracer**: v0.0.28 (2026-11-02). The README now says it
  is **built on WebGPU compute and "not yet stable"**. Pin
  three-mesh-bvh. It has no lightmap or AO bake utility (README). Use it
  as an offline reference render, not a baker.
- **three-bvh-csg** v0.0.19 (2026-11-24): CSG for procedural modelling.

### 3.3 Atmosphere and clouds (takram three-geospatial)

- https://github.com/takram-design-engineering/three-geospatial (MIT).
- Versions: `@takram/three-atmosphere` 0.19.1, `three-clouds` 0.7.6,
  `three-geospatial` 0.9.1, `three-geospatial-effects` 0.6.4. All
  published 2026-05-06; last push 2026-05-27.
- Atmosphere = Bruneton precomputed scattering. Clouds = geospatial
  raymarched volumetric clouds. Both are beta.
- WebGPU: `@takram/three-atmosphere/webgpu` (`AtmosphereLight`,
  `AtmosphereContext`) is "work-in-progress" and needs three ≥ 0.182.
  The clouds port is still in progress.
- Risk: the README says the original contributor's involvement
  "concluded in March 2025", and there has been no release since May.
- Phone cost: atmosphere LUTs cheap once baked (est.); clouds heavy.

### 3.4 Instancing, impostors and LOD

- **InstancedMesh2** (`@three.ez/instanced-mesh`) v0.3.16 (2026-07-26),
  last push 2026-10.
  https://github.com/agargaro/instanced-mesh
  - Per-instance frustum culling and a BVH, sorting, visibility and
    opacity, per-instance uniforms, LOD, **shadow LOD**, skinning.
  - GL2 (WebGPU support unverified).
- **batched-mesh-extensions** (`@three.ez/batched-mesh-extensions`)
  v0.0.12 (2026-06-23): BatchedMesh BVH culling, per-instance uniforms,
  LOD.
- **`@three.ez/simplify-geometry`** v1.0.0 (2026-11-12): LOD generation
  (details unverified).
- **Octahedral impostors:**
  - agargaro/octahedral-impostor: the repo description is "wip", not on
    npm, last push 2025-11-03. Forum demo "A forest of octahedral
    impostors" (hemi-octahedron option).
    https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735
  - Ctrlmonster/three-octahedral-impostor: 15 stars, stale (search
    result only).
  - meep-engine has an octahedral impostor system (README on unpkg).
  - Cinevva's write-up has numbers: 5x5 az/el grid, then a 12x12
    hemi-octahedral atlas (about 9 MB vs 1.6 MB, 288 bake passes), 8
    texture taps at runtime.
    https://app.cinevva.com/blog/2026-05-04-open-world-browser-part-19-imposters
  - **vladkrutenyuk / "kvyverse": nothing found.** His GitHub has
    `three-kvy-core` ("Game world for Three.js", 2026-05) and
    `three-start` (2026-11), with no impostor repo.

### 3.5 Terrain and foliage

- three-landscape (splat terrain, R3F): **abandoned**, npm 2023-03.
- three.terrain.js v3.1.1 (2026-08-27): heightmap generators (features
  unverified).
- Core `TerrainGenerator` / `ForestGenerator` (2.16) are the maintained
  path, but WebGPU only.
- Grass worth reading:
  - Bruno Simon folio-2025 `sources/Game/World/Grass.js`: 280² = 78,400
    single-triangle blades in one geometry, looped around the player,
    TSL.
  - Bruno Infinite World `View/Grass.js` + `shaders/grass/*.glsl`
    (GLSL, GL2).
  - owenyuwono/gaia (deterministic procedural grass, 2026-08).
  - CK42BB/procedural-grass-threejs (WebGPU compute with a WebGL2
    fallback).
  - matthew-kissinger/threejs-field-grass (TSL, body wakes).
  - Grassworks (paid; LOD with dithered blends, influence map).
    https://discourse.threejs.org/t/high-performance-grass-rendering-in-three-js-webgpu/94175
- MengTo `texture-3d-game-landscapes` skill: blend by physical cause
  (waterline distance, slope, traffic, exposure) at three detail scales.

### 3.6 FFT ocean

- **Humpalumps/Ultra-Water** (697★, 2026-11-02), **WebGL2**: the best
  fit for the rooms. https://github.com/Humpalumps/Ultra-Water
  - Tessendorf FFT, 4 cascades (600 / 85 / 12 / 2.1 m) at 256² in one
    atlas, JONSWAP spectrum, Jacobian foam, LEAN-style slope variance.
  - A camera-centred polar grid of about 190k vertices.
  - Phone profile numbers are in section 5.
- owenyuwono/poseidon (326★): WebGPU compute only, no fallback.
- reed-soul/SeedOcean v0.6.0-alpha: WebGPU-first with a WebGL2 fallback,
  20 presets.
- squall01337/abyssal-ocean: WebGL2, JONSWAP/TMA, 3 cascades, one file.
- 2600th/web-ocean-3d: TSL/WebGPU, shore break, caustics.
- jbouny/fft-ocean: 2015, dead.
- MengTo `3d-ultra-realistic-water`: 8-wave Gerstner with per-pixel
  analytic normals and a footprint fade, three r169 GLSL. A full
  constant table is in its SKILL.md.

### 3.7 Hair, fur and cloth

- Shell fur: **no maintained library found.** Only tiny repos
  (edkhv/3D-cat, Lulzx/rat-runner with alpha-to-coverage shells).
- gokayfem/glsl-studies: 10 fur and 10 fibre studies as fragment
  shaders, with a fibre-scattering report (`fur/FUR_REPORT.md`).
- Cloth: core `webgpu_compute_cloth` (WGPU). MengTo `3d-cloth-material`
  skill (contents not read).

### 3.8 IK, procedural animation and secondary motion

- three-ik (FABRIK): **abandoned**, npm 0.1.0 from 2018.
- CCDIKSolver: in core.
- Closed-form two-bone IK: **no maintained three.js package found.**
  Write it by hand (law of cosines plus a pole vector). References: ozz
  foot-IK sample; Vulkan tutorial "Procedural Animation IK".
  https://guillaumeblanc.github.io/ozz-animation/samples/foot_ik
- **Spring bones:** `@pixiv/three-vrm-springbone` v3.6.1 (2026-12-01).
  It works on ANY bones: the example builds
  `new VRMSpringBoneJoint(boneA, boneB, { hitRadius })` +
  `VRMSpringBoneManager`. Sphere, capsule and plane colliders; cone,
  hinge and spherical limits. GL2 and WebGPU (it is CPU-side).
- Ragdoll: Rapier (`@dimforge/rapier3d(-compat)` v0.21.0, 2026-09-25) +
  mattvb91/rapierjs-ragdoll (sync bodies to bones each frame).
  https://dev.to/mattvb91/realistic-ragdoll-physics-in-threejs-1pko
- Procedural leg IK with Rapier (forum, 2026).
  https://discourse.threejs.org/t/procedural-leg-ik-in-three-js-rapier/91203

### 3.9 Asset pipeline (for anything not made in code)

- KTX2/Basis: core `KTX2Loader` + `KTX2Exporter`; ktx2-encoder v0.6.0
  (2026-07-19, in-browser encode). Bruno ships ETC1S and UASTC.
- meshoptimizer / gltfpack v1.3.0 (2026-09-25); `@gltf-transform/core`
  v4.5.1 (2026-09-28). Meshlet utils in core depend on meshoptimizer.
- Draco: `DRACOLoader`/`DRACOExporter`.
- Texture memory rule of thumb (MengTo `3d-high-resolution-textures`): a
  4096² RGBA8 texture with mips is about 85.3 MiB on the GPU.

### 3.10 Gaussian splats for backdrops

- **Spark** (`@sparkjsdev/spark`) v2.4.0 (2026-10-20), World Labs, MIT.
  https://github.com/sparkjsdev/spark
  - **WebGL2** (claims "98%+ WebGL2 support"). Mixes with meshes, with
    correct sorting across splat objects.
  - Formats: PLY, SPZ, SPLAT, KSPLAT, SOG.
  - Budgets (https://sparkjs.dev/docs/performance/): "iPhone: 1-3
    million splats", Android 1 to 2M, desktop 1 to 5M. Keep
    `antialias:false`.
- Core `GaussianSplat` (r186): WebGPURenderer, including the
  `forceWebGL` fallback; SPZ v4, SH. It calls itself "minimal".

### 3.11 Agent-skill repos

- **MengTo/Skills** (8.9k★, pushed 2026-12-02).
  https://github.com/MengTo/Skills
  - `agent-skills/game-development/` has 30 skills, mostly process.
    Mobile: real-device QA, adaptive quality. Optimize: measure first,
    pool, cap particles. VFX: pooled, capped, reduced-motion variants.
    Landscapes: blend by physical cause. Interiors: lock a comparison
    view, score composition 3, lighting 3, materials 3, detail 1.
  - `agent-skills/3d/` is the graphics meat:
    - `3d-ultra-realistic-water`: a full Gerstner ocean with constants.
    - `3d-sky-rays`: radial sky-mask god rays, 24 to 48 samples at half
      res.
    - `3d-retina-resolution`: keep the renderer, composer and custom
      target sizes in sync. Auto DPR capped at 2.
    - `3d-high-resolution-textures`: texel density, aniso,
      alpha-coverage mips, progressive loading.
    - `3d-kasumidera-ultra-realism`: model the geometry where the camera
      lingers, Poly Haven scans at measured scale, a fixed-camera A/B
      review loop.
    - Also: `3d-wood-material`, `3d-metal-material`,
      `3d-cloth-material`, `3d-four-seasons`, `3d-falling-leaves`,
      `animate-procedural-birds`, `3d-underwater-god-rays` (not read).
  - `agent-skills/game-combat/` has fire/smoke, ice, lightning and water
    skill-VFX, shipped with a three r170 demo.
- **gokayfem/glsl-studies** (1.1k★, pushed 2026-11-30, MIT).
  https://github.com/gokayfem/glsl-studies
  - 454 GLSL ES 3.00 (WebGL2) studies, each a fragment shader or a
    function module with a preview.
  - Collections: sculpt (terraces, mud cracks, fracture, weld, peeling
    paint), materials (feather, brocade, wax, leather, Damascus), fur,
    fibres, leaves (ginkgo with a wind loop).
  - 30 terrain biomes (badlands, karst, tundra, salt marsh, redwood
    ravine...).
  - 40 volume studies (backlit cumulus, valley inversion, crepuscular
    "slatted window", cirrus halo, sundogs).
  - Also wear and ageing, snow and ice, minerals, skin, ceramics,
    metals, urban paving, and 40 game-VFX studies.
  - Mostly full-screen SDF/raymarch demos. Mine them for material
    FUNCTIONS (noise, wear masks, layering), not as drop-in mesh
    materials.
- **dgreenheck/webgpu-claude-skill** (1.3k★). README "Last updated:
  April 1, 2026 — aligned with Three.js r183+". Covers WebGPU setup,
  TSL, node materials, compute, post and WGSL. It predates r184 to r187,
  so it lacks TAAU, VXGI, SunLight and meshlets.
- Makio64/advanced-threejs-tsl-webgpu-rendering (23★, 2025-11): TSL
  optimisation patterns (not read).

## 4. Showcase projects with source or write-ups

### 4.1 Bruno Simon, folio 2025

- Source: https://github.com/brunosimon/folio-2025, which pins three
  ^0.187.0 and Rapier 0.19.
- Case study: https://www.awwwards.com/brunos-portfolio-case-study.html
- Techniques:
  1. `WebGPURenderer` with automatic WebGL fallback; everything in TSL;
     bloom via `RenderPipeline`.
  2. Grass: 78,400 one-triangle blades, looped around the player. The
     same looping trick covers water, terrain and rain.
  3. Trees: real trunks plus camera-facing foliage cards that use an SDF
     leaf texture (leaves shrink in front of the car). Wind drives
     grass, leaves and "wind lines".
  4. Shared day/night and season cycles; rain to snow; water freezes;
     snow accumulates; lightning.
  5. One palette texture for all colours, sampled by UV. KTX2 ETC1S and
     UASTC. Draco quantisation. Hidden-face removal and merging.
  6. Quality tiers (`Quality.js`, `Ligthing.js`, `Rendering.js`): a
     phone regex picks level 1, with shadow 512 vs 2048, PCF radius 2 vs
     3, bloom mips 2 vs 5, and no cheap DoF. The pixel ratio is capped
     at 2; MSAA only when DPR < 2.

### 4.2 Bruno Simon, Infinite World

- https://github.com/brunosimon/infinite-world (2023, GL2, GLSL).
  1. A quadtree chunk LOD (`State/Chunk.js`: split and unsplit by
     depth).
  2. Terrain heights in a Web Worker (`Workers/Terrain.js`; 40
     subdivisions, lacunarity 2.05).
  3. A grass field that follows the player, with distance attenuation.
  4. A custom sky sphere with sun shade and reflection partials, stars,
     and a gradient terrain colour ramp.
  5. A State and View split, so simulation and render are decoupled.

### 4.3 Maxime Heckel (blog.maximeheckel.com)

- "Field Guide to TSL and WebGPU" (2025-10-14): `Fn`, uniforms,
  varyings, `wgslFn`, compute (`instancedArray`, `computeAsync`), the
  pass/MRT post chain, custom `TempNode`. The 256-thread workgroup cap.
  Compute scenes have no WebGL path.
- "Lighting That Feels Just Right" (2026-11-17): SSGI with temporal
  accumulation; a probe grid with 6 lobes and hysteresis; sky misses.
- "On Rendering the Sky, Sunsets, and Planets" (2026-05-12): Rayleigh,
  Mie, ozone, then Hillaire LUTs (GLSL).
- "Shading Motion" (2026-08-18): velocity-buffer motion blur, frame
  differencing (WebGPU, compute).
- "On Shaping Light" (2025-06-10): volumetric light. Also
  "Post-Processing Shaders as a Creative Medium" (2025-02) and "On
  Crafting Painterly Shaders" (2024-10). Neither was read.

### 4.4 Official `webgpu_*` examples that best show "AAA"

- `webgpu_postprocessing_ssr_denoise`: SSR, reprojection, recurrent
  denoise, sharpen, TRAA. The modern reflection stack.
- `webgpu_postprocessing_ssgi` / `_ssgi_ballpool`: SSGI plus TRAA.
- `webgpu_vxgi_sponza`: VXGI on Sponza.
- `webgpu_lightprobes_sponza`, `webgpu_lightprobes_complex`: baked probe
  grid GI.
- `webgpu_lightmap_baking`: probes or VXGI, then LightMapper, unwrapUVs.
- `webgpu_lights_sunlight`: SunLight CSM, SkyMesh, first-person.
- `webgpu_generator_city`: CityGenerator, LightProbeGrid, bloom,
  SkyMesh.
- `webgpu_meshlets_city`: meshlets, visibility buffer, TRAA, bloom.
- `webgpu_lights_clustered_city`: Forward+ with bloom.
- `webgpu_custom_fog_scattering`: TreeGenerator forest with fog
  scattering.
- `webgpu_volume_lighting_traa`: volumetric light cleaned by TRAA.
- `webgpu_upscaling_taau`: TAAU plus Sharpen on a glTF.
- `webgpu_postprocessing_sss`, `webgpu_shadow_contact`: contact shadows.
- `webgpu_tsl_procedural_terrain`, `webgpu_tsl_raging_sea`,
  `webgpu_volume_cloud`, `webgpu_compute_particles_rain` and `_snow`:
  procedural set dressing.
- `webgpu_postprocessing_motion_blur`, `_dof`, `_lensflare`,
  `_anamorphic`, `_3dlut`, `webgpu_color_grading`: the lens and grade.
- (Example list from https://threejs.org/examples/files.json; imports
  read from the r187 example HTML on GitHub.)

### 4.5 Open-world write-ups (2026)

- **Cinevva, "Building an open world in the browser"** (Oleg Sidorkin,
  Feb to May 2026).
  https://app.cinevva.com/blog/2026-02-25-open-world-browser-part-01-risk-first
  1. Part 1: spike the render budget first (512 m terrain, water, fog,
     ACES, 500 instanced objects, shadows off; desktop only, no fps
     given).
  2. Part 2: physics in a worker.
  3. Part 8: WebGPU integration.
  4. Parts 18 to 20: scatter brush, impostors (above), fake depth on
     planes.
  5. In June 2026 they built their own WebGPU-only engine for compute
     terrain (SDF plus marching cubes), sculpting and scatter. No
     three.js failure is cited.
     https://app.cinevva.com/blog/2026-06-08-why-we-built-our-own-webgpu-engine
- **Forest Environment, three.js + WebGPU** (forum, 2026-10-30 and
  11-03).
  https://discourse.threejs.org/t/forest-environment-built-with-three-js-and-webgpu/96126
  1. The meshlet pipeline for everything but grass and leaves.
  2. Six EZTree models across about 500 instances.
  3. Custom grass, falling leaves, spores.
  4. Fake god-ray cards placed at canopy gaps from a top-down map, one
     instanced mesh.
  5. Grade, bloom, grain, vignette, slight fisheye; quality presets.
  6. 11.7 MB total. **iPhone 16 Pro: 40 to 50 fps at high settings**;
     M1 at 1080p: 30 to 35 fps.
- **Codrops "False Earth: From WebGL Limits to a WebGPU-Driven World"**
  (2026-04-21): compute plus indirect draw for "millions" of grass
  blades. The page returned 403, so only the search summary was read
  (unverified detail).
  https://tympanus.net/codrops/2026/04/21/false-earth-from-webgl-limits-to-a-webgpu-driven-world/
- Codrops 2026 TSL pieces, titles only: "Exploring Procedural Geometry
  with Three.js and WebGPU" (08-11), "Garden Anomaly" (08-06), "Infinite
  Liquid Glass Grid" (09-08).
- **Renaud Rohlinger "three-blocks": nothing found.** His GitHub shows a
  three.js fork, `stats-gl` (GPU timing panel, 2026-07) and `node-webgl`
  (headless WebGL for Node via ANGLE, 2026-09). His 2024 Utsubo WebGPU
  showcase is on the forum.

## 5. Mobile budget facts (measured, with sources)

Controlled iPhone benchmarks with shadows and post isolated: **the
search found none.** Every number below is a real measurement or a
shipped setting.

### 5.1 Phone settings that shipped

- **Bruno folio-2025** (source code): shadow map 512 on phones (2048 on
  desktop), bloom 2 mips (5 on desktop), no DoF, DPR capped at 2, MSAA
  only when DPR < 2.
- **Ultra-Water, Android phone** (OnePlus Nord 4, Snapdragon 7+ Gen 3,
  Chrome, portrait 424x782 CSS):
  - Phone profile: resolution 0.6 of DPR (DPR capped at 2), 2x MSAA,
    reflections at 0.35 scale, no bloom.
  - Result: 60 fps live in every shot with 0% missed frames; 95 to 142
    fps uncapped.
  - With desktop settings (708x1304, 4x MSAA, bloom): 41 to 50 fps, up
    to a third of frames missed.
  - The author: phone cost is "mostly the number of render passes".
    Numbers were taken warm.
  - Desktop RTX 3060 at 3.3 MP: water 1.90 ms, opaque 1.63, post 0.38,
    caustics 0.22, FFT about 0.45 ms. Fence-timed; earlier readPixels
    timings were 2 to 4x too low.
- **Forest environment** (WebGPU, meshlets): iPhone 16 Pro 40 to 50 fps
  at high settings.
- **Spark splats**: iPhone 1 to 3 M splats. Bigger DPR costs blending.
- **N8AO**: "Performance" (8 AO and 4 denoise samples) for mobile; "Low"
  for high-end mobile.

### 5.2 Draw calls, shadows and thermals

- **PlayCanvas** (primary docs): 100 to 200 draw calls is a rough target
  for low-end mobile. Each shadow-casting omni light renders the scene 6
  more times.
  https://developer.playcanvas.com/user-manual/optimization/guidelines/
- **Draw-call merging, iPhone 12** (Chrome): 387 to 42 draw calls took
  8 to 12 fps up to about 30 fps (blog, member-only; numbers from the
  search summary).
- **Thermals**: an iPhone 16 Verge3D scene held 60 fps for about 30 s,
  then about 20 to 25 fps (an anecdote; the cause is unknown).
  https://www.soft8soft.com/?p=84978
- **WebGPURenderer CPU per draw**: about 2x WebGLRenderer (desktop
  numbers in 1.3). Phone CPUs feel this first (inference).

### 5.3 Local measurements

- iOS kills the iPhone 17 Pro tab near **2,147 MB**. Pine plays at about
  1.43 GB. Model accuracy is about ±15% (J445, a budget
  appendix kept elsewhere).
- Jake's bar (J343): "60 fps desktop, 30 fps or more on iPhone 17 Pro".
  The coast room phone-low floor is 60 fps (J464).

### 5.4 Measuring on the phone itself

- WebGL on iOS has **no GPU timer queries** (0.22%).
- WebGPU on iOS has `timestamp-query` on 99.99%. GPU time per pass is
  only measurable on iOS through WebGPU.
- Tools: `stats-gl` (Renaud Rohlinger) and the core Inspector addon (GPU
  time, memory and timeline tabs, plus mobile fixes in r185).

### 5.5 Rules from primary docs

- Apple TBDR: tile memory makes overdraw and MSAA resolve cheap. Every
  full-screen pass that round-trips to memory costs bandwidth. Chain
  passes and avoid needless loads and stores.
  https://developer.apple.com/documentation/metal/tailor-your-apps-for-apple-gpus-and-tile-based-deferred-rendering
  No browser-specific numbers were found.
- Use RG11B10 / half float for HDR targets (`rg11b10ufloat-renderable`
  on 100% of iOS WebGPU). SSGI switched to RG11B10 in r185 to save
  bandwidth.
- Bake what does not move: the probe grid at runtime, lightmaps via
  `LightMapper` or `ProgressiveLightMap`. Runtime GI (SSGI, VXGI) has no
  phone measurement anywhere I looked.

## 6. Searches that found nothing

- No three.js GitHub issue specific to WebGPURenderer on iOS 26 (only
  WebKit bugs).
- No controlled iPhone 15, 16 or 17 benchmark of three.js post chains or
  shadow sizes.
- No maintained shell-fur or two-bone-IK package for three.js.
- No "three-blocks" (Renaud Rohlinger) and no "kvyverse" impostor work
  (vladkrutenyuk).
- No published octahedral impostor package on npm. agargaro's is a WIP
  repo.
- No PCSS or contact-hardening shadow node for WebGPURenderer (GL2
  example only).
- No maintained motion-vector TAA, SSGI or SSR stack for WebGLRenderer.
