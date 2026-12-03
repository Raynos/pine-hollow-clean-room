# Maximum ladders: from the cheap form to the console form, for every area of a three.js 0.187 remaster

> Written by: Claude

> **State:** current, 2026-12-02. A research note behind the second edition of
> [HOW-TO-GRAPHICS-BIBLE.md](../HOW-TO-GRAPHICS-BIBLE.md) (first written for the old remaster manual), which cites it as *max*. It builds on
> [threejs-ecosystem.md](threejs-ecosystem.md) (cited here as *eco*) and [reference-games.md](reference-games.md)
> (cited as *games*) and does not repeat them. Costs marked "estimate" are unmeasured.

How to read this note:

- Each area is a ladder of rungs, cheapest first. Each rung is one
  bullet with six fields in a fixed order: **Gain** (what an eye sees
  when you climb to it), **Games** (shipped games that use it),
  **three** (the class or node in the installed 0.187.0, or "write it:"
  with the core of the algorithm), **Cost** (rough, and whether a phone
  holds it at 60 fps), **Fails as** (the look when done badly),
  **Source** (one best source).
- Backend tags: `GL` works with `WebGLRenderer`, the rooms' renderer
  today. `WGPU+fb` works with `WebGPURenderer` on either backend, its
  WebGL2 fallback included. `WGPU` needs `WebGPURenderer` on the WebGPU
  backend. Every class named was checked on disk in
  `showcase-zone-clean-room/node_modules/three/` (0.187.0).
- Costs are `(estimate)` unless a sourced number follows; no iPhone
  benchmark of any three.js pass exists (*eco* §5). The phone is iPhone
  17 Pro, portrait.
- `(unverified)` marks a claim whose source I could not open or confirm.
  "Advances" is the SIGGRAPH course "Advances in Real-Time Rendering in
  Games"; its index pages for 2013 to 2025 were read, and every talk
  title cited from them was checked there.
- "Top rung for a browser today": the highest rung buildable in three
  0.187 in weeks. "Phone rung": what the phone tier holds at 60 fps
  (estimate).

## 1. Direct shadows

- **Rung 1: one shadow map with filtered edges.** One orthographic depth
  map from the sun fitted to the play area, sampled with
  percentage-closer filtering. Gain: objects stand on the ground; the
  sun's direction reads in every frame. Games: every 3D game; Bruno
  Simon's folio ships 512² on phones and 2048² on desktop (*eco* §4.1).
  three: `DirectionalLight.castShadow`, `PCFShadowMap` (a Vogel disk
  with interleaved gradient noise since r182) and `shadow.radius`;
  `VSMShadowMap` is softer but leaks; `PCFSoftShadowMap` is gone (r186).
  `GL` and `WGPU+fb`. Cost: one depth pass over the casters; a phone
  holds one 1024² to 2048² map (estimate). Fails as: edges that swim as
  the camera moves, acne, shadows detached from feet, mush over wide
  ground. Source: Microsoft, "Cascaded Shadow Maps":
  https://learn.microsoft.com/en-us/windows/win32/dxtecharts/cascaded-shadow-maps
- **Rung 2: cascaded shadow maps, snapped, blended and cached.** Two to
  eight maps of growing range, snapped to whole texels, blended over a
  band at each seam, far ones refreshed less often. Gain: crisp at the
  feet and still present on a hill 300 m away; long low-sun shadows
  across the frame. Games: Elden Ring uses five cascades; Genshin Impact
  eight, cascades 1 to 4 every frame and one of 5 to 8 in round robin
  (*games* §1, §3). three: `lights/SunLight.js` (two cascades, 1024²
  each, 10% fade band; `GL`, and `WGPU+fb` after
  `SunLight.registerNode( SunLightNode )`), `csm/CSM.js` (`GL`;
  `cascades`, `mode: 'practical'`, `fade`), `CSMShadowNode` (`WGPU+fb`).
  Cache by hand: `shadow.autoUpdate = false`, then
  `shadow.needsUpdate = true` on a far cascade every second to fourth
  frame. Cost: one caster pass per cascade; phone: two at 1024²
  (estimate). Fails as: a seam where resolution steps; a far cascade
  lagging a moving sun. Source: Matt Pettineo's shadow survey and
  sample: https://therealmjp.github.io/posts/shadow-maps/
- **Rung 3: contact-hardening soft shadows.** A blocker search estimates
  how far the caster is above the receiver and widens the filter with
  it, as a sun of 0.5° does. Gain: a post's shadow sharp at its base and
  soft at its tip; soft canopy dapples. Games: Call of Duty: Black Ops
  Cold War (dynamic-resolution shadow maps "that support plausible
  contact hardening" as the fallback to ray tracing); Unreal 5's
  shadow-map ray tracing. three: the `webgl_shadowmap_pcss` example
  (`GL`, chunk injection); on `WGPU+fb` plug a filter into
  `light.shadow.filterNode` (read in `ShadowNode.js`). Write it: 16
  Vogel blocker taps,
  `penumbra = (dReceiver - dBlocker) * lightSize / dBlocker`, then 16 to
  32 PCF taps at that radius, rotated per frame so TAA averages them.
  Cost: 32 to 48 taps per lit pixel, near cascade only; phone 8 + 8 taps
  if at all (estimate). Fails as: grainy penumbra without TAA; leaks
  where blockers overlap; shadows that never sharpen at contact. Source:
  Kevin Myers, "Shadows of Cold War: A Scalable Approach to Shadowing",
  GDC 2021:
  https://research.activision.com/publications/2021/10/shadows-of-cold-war--a-scalable-approach-to-shadowing
- **Rung 4: contact, capsule and distance-field shadows.** Three fills
  for what maps miss: a short screen-space march toward the sun through
  depth; soft analytic shadows from 10 to 20 bone capsules per character
  where no sun shadow reaches; wide soft shadows from a signed distance
  field or a terrain heightfield beyond the cascades. Gain: shadows
  under fingers, grass and pebbles; characters grounded in shade and
  indoors; valleys shadowed by far ridges at sunset. Games: Days Gone
  was first to use screen-space shadows for the sun; Guild Wars 2 added
  them in 2025 (*games* §5); The Last of Us (2013) cast capsule shadows
  onto lightmaps; Unreal ships contact, capsule and distance-field
  shadows. three: `sss()` in `tsl/display/SSSNode.js` (`WGPU+fb`; one
  directional light; `maxDistance`, `thickness`, `quality`,
  `resolutionScale`). Write the rest: on `GL`, 8 to 16 view-space steps
  within 0.1 to 1 m with a thickness test and noise-jittered start, half
  resolution; capsules as a uniform array, cone-sphere occlusion in the
  receiver; a 16-step heightfield march toward the sun. Cost: cheap to
  medium; phone holds capsules and the heightfield march, contact
  shadows at half resolution only if time is left (estimate). Fails as:
  contact shadows that vanish at screen edges or pass through thin
  fences; blobby oversized capsules; double darkening with AO. Source:
  Graham Aldridge, "Inside Bend: Screen Space Shadows" (code and
  slides):
  https://www.bendstudio.com/blog/inside-bend-screen-space-shadows/ ;
  Unreal capsule shadows:
  https://dev.epicgames.com/documentation/en-us/unreal-engine/capsule-shadows-overview-in-unreal-engine
- **Rung 5: shadowed local lights at scale.** Every lamp, torch and
  spell casts a shadow, picked by budget or stochastically. Gain: night
  towns and interiors with structure, each pool of light cut by the post
  and the passer-by. Games: Unreal 5's MegaLights ("orders of magnitude
  more dynamic and shadowed area lights"); HypeHype's stochastic
  tile-based lighting with shadows on low-end mobile (both Advances
  2025). three: `SpotLight` and `PointLight` shadows (native cube depth
  since r182); `ClusteredLighting` (Forward+, 1,024 lights, WebGL2
  fallback since r187) for unshadowed ones; cache static ones with
  `autoUpdate = false`. Write it: rank lights by screen influence, give
  the top two to four a map from a pool, fade shadows over half a second
  when swapping. Cost: a point light is six caster passes (*eco* §5.2);
  phone one spot at most (estimate). Fails as: shadows popping as lights
  swap budget; acne on cube seams. Source: Advances 2025:
  https://advances.realtimerendering.com/s2025/index.html
- **Rung 6: virtual shadow maps.** A 16k × 16k virtual map per light (a
  clipmap of them for the sun) in 128 × 128 pages; only pages visible
  pixels need are rendered, cached until something moves. Gain: one
  shadow, sharp from 1 cm to the horizon, no seams. Games: Unreal 5
  titles. three: none. Writing it (`WGPU` only: pages marked from depth,
  a physical pool, indirect page rasterisation, a page table) is months
  of work, and wind-blown foliage invalidates pages every frame. Cost:
  heavy; not a phone rung. Fails as: blur when the page pool overflows;
  spikes when the sun moves. Source: Unreal, "Virtual Shadow Maps":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/virtual-shadow-maps-in-unreal-engine
- **Top rung for a browser today:** desktop: three or four cascades at
  2048², snapped, far ones cached; a contact-hardening filter on the
  near cascade resolved by TAA; `sss()`; capsule shadows; a heightfield
  sun march for far terrain; two to four shadowed lights at night.
  Virtual shadow maps are out of reach.
- **Phone rung:** `SunLight` (two cascades at 1024²), far cascade every
  few frames, small-radius PCF, capsule shadows, baked contact darkening
  under props (estimate).

## 2. Indirect light

- **Rung 1: hemisphere and one probe.** Flat ambient is the floor; one
  step up, sky colour from above and ground colour from below, or one
  irradiance probe (nine SH numbers per channel) projected from the
  room's own sky. Gain: up-facing surfaces take the sky's blue,
  down-facing ones the ground's warmth; shade gets a hue. Games: Breath
  of the Wild relies on a dynamic cubemap and diffuse ambient, nothing
  baked (*games* §2). three: `AmbientLight`, `HemisphereLight`,
  `LightProbe` with `LightProbeGenerator.fromCubeRenderTarget`,
  `scene.environment` from `PMREMGenerator`; `GL` and `WGPU+fb`. Cost:
  cheap; phone holds it. Fails as: interiors lit like the open field;
  light under every roof. Source: Filament's lighting chapters:
  https://google.github.io/filament/Filament.md.html
- **Rung 2: irradiance probe grid with baked sky visibility, relit with
  time of day.** A 3D grid of SH probes baked with bounces, eight
  interpolated per pixel; the console form stores each probe's sky
  visibility so the grid follows a moving sun, and per-vertex or
  per-texel occlusion darkens it further. Gain: a pale wall beside red
  ground turns warm; a hut's inside is dim and coloured by its floor;
  shade under eaves is darker than open shade. Games: Ghost of Tsushima:
  "regular grid of quadratic SH probes, 16x16x3 per 200 m square tile,
  20x80 tiles", sky visibility in degree-2 SH, relit from the live sky;
  Genshin (SH probes with interior masks, *games* §1); Call of Duty's
  "Neural Light Grid" (Advances 2024). three: `LightProbeGridWebGL`
  (`GL`) and `LightProbeGrid` (`WGPU+fb`): L2 SH in one 3D atlas, baked
  on the GPU with multi-bounce; `lightProbeGridIrradiance()` for custom
  nodes. Write the relight: rebake one grid layer per frame when the sun
  key changes; bake vertex occlusion at load with three-mesh-bvh rays.
  Cost: eight 3D taps per pixel at runtime; phone holds it, bake behind
  the loader (estimate). Fails as: leaks through thin walls, blotches at
  grid seams, a noon grid wrong at dusk. Source: Jasmin Patry,
  "Real-Time Samurai Cinema", Advances 2021:
  https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html
- **Rung 3: lightmaps.** Per-texel irradiance, at the top with a
  dominant direction, on a second UV set. Gain: centimetre-sharp
  indirect shadows and colour bleeding in static architecture; the
  cleanest interiors. Games: Call of Duty ("Precomputed lighting in Call
  of Duty: Infinite Warfare", Advances 2017; an HHD lightmap model in
  "Hemispherical Lighting Insights", Advances 2024). three:
  `LightMapper` plus `unwrapUVs` (`WGPU+fb`; up to 256 samples from a
  probe grid or VXGI volume); `ProgressiveLightMap` (`GL`); material
  `lightMap`. Cost: free at runtime; phone holds it. Fails as: seams
  across UV charts; blotchy texels; a static world (bake per key, blend
  two). Source: Iwanicki and Sloan, Advances 2017:
  https://advances.realtimerendering.com/s2017/index.html
- **Rung 4: screen-space bounce.** Trace the depth buffer and gather the
  lit colour of what each ray hits; the visibility-bitmask form treats
  depth as slabs of finite thickness. Gain: moving bounce: a red cloak
  glows on the floor, an opened door floods a room. Games: Unreal and
  Unity HDRP screen-space GI; Lumen's first trace step. three: `ssgi()`
  (`WGPU+fb`; with temporal filtering Low 1 slice × 12 steps, Medium 2 ×
  8, High 3 × 16; AO in alpha). `GL`: port it. Cost: heavy at full
  resolution; not a phone rung (estimate). Fails as: bounce vanishing
  with its off-screen source; boiling noise; bleeding through walls.
  Source: Therrien et al., "Screen Space Indirect Lighting with
  Visibility Bitmask": https://arxiv.org/abs/2301.11376
- **Rung 5: dynamic probe and voxel methods.** DDGI ray-traces a sparse
  probe grid and stores irradiance and depth moments per probe in
  octahedral maps, with a Chebyshev test against leaks; voxel cone
  tracing marches cones through a voxelised scene's mips; surfels and
  radiance cascades are newer forms. Gain: off-screen bounce that
  follows the sun, lights and doors, with no leaks. Games: Frostbite
  ("Shipping Dynamic Global Illumination in Frostbite", Advances 2024);
  id Tech 8 (Advances 2025); Red Dead Redemption 2's sky irradiance
  probe grid fed by voxel raymarching (Advances 2019). three: `vxgi()`
  with `VXGIVolume` (`WGPU` only; up to 256 voxels; static geometry).
  Write DDGI on `WGPU`: 64 to 256 rays per probe against
  three-mesh-bvh's `BVHComputeData` or a coarse SDF, hysteresis near
  0.97. Cost: heavy; not a phone rung. Fails as: blotches, slow response
  to a door, voxel-sized leaks. Source: Majercik et al., JCGT 2019:
  https://jcgt.org/published/0008/02/01/
- **Rung 6: Lumen-class traced light.** Screen traces, then mesh
  distance fields for the first two metres and a merged global distance
  field beyond, shaded from a surface cache of cards, gathered in screen
  probes and denoised. Gain: everything bounces off everything, sky
  occlusion included. Games: Unreal 5 titles. three: none; the reachable
  ideas are screen traces, a coarse global SDF in a 3D texture and a
  probe grid relit per frame. Cost: Unreal traces to 200 m by default;
  not a browser budget. Fails as: surface-cache holes that "will not
  bounce light and will appear black in reflections"; GI catching up
  behind a turning camera. Source: Unreal, "Lumen Technical Details":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/lumen-technical-details-in-unreal-engine
- **Top rung for a browser today:** desktop: a multi-bounce probe grid
  with sky visibility relit per key, `LightMapper` lightmaps for static
  architecture, `ssgi()` at half resolution for near moving bounce, all
  under GTAO on indirect only; VXGI for small static rooms on WebGPU.
  DDGI and Lumen-class tracing are out of reach in weeks.
- **Phone rung:** the same grid and lightmaps, sampled only, with
  hemisphere fill as a floor; no screen-space bounce (estimate).

## 3. Ambient occlusion

- **Rung 1: baked, then screen-space AO.** Occlusion baked per vertex or
  texel (`aoMap`, three-mesh-bvh bakes) never flickers but is blind to
  moving things; on top, hemisphere samples tested against depth. Gain:
  corners and creases darken in the moving world. Games: Elden Ring runs
  half-resolution temporal SSAO (*games* §3). three: `SSAOPass`,
  `SAOPass` (`GL`), `SSAONode` (`WGPU+fb`), N8AO (`GL`; 0.70 ms Medium
  at 1080p on an M5 Max, *eco* §2.2). Cost: medium; phone holds N8AO
  "Performance" at half resolution (estimate). Fails as: halos round
  characters, a grey veil over flat ground, AO on sunlit faces. Source:
  N8AO: https://github.com/N8python/n8ao
- **Rung 2: ground-truth AO (GTAO).** Find the horizon angle in a few
  screen slices per pixel and integrate visibility against the cosine
  lobe analytically. Gain: occlusion that matches a ray-traced
  reference, without halos. Games: Call of Duty; Intel's XeGTAO port.
  three: `ao()` in `GTAONode` (`WGPU+fb`; `radius`, `thickness`,
  `samples`, temporal option) with `denoise()`; `GTAOPass` (`GL`). Cost:
  XeGTAO High "roughly 1.4 ms at 3840x2160 on RTX 3070, 0.56 ms at
  1920x1080 on RTX 2060"; the original ran at half resolution with one
  12-sample slice. Phone: half resolution, one slice, temporal
  (estimate). Fails as: crawling noise without temporal filtering; thin
  objects over-occluding. Source: XeGTAO:
  https://github.com/GameTechDev/XeGTAO
- **Rung 3: bent normals and multi-bounce colour.** GTAO also returns
  the mean open direction (the bent normal) for probe lookups and
  specular occlusion; a cubic fit brightens AO on bright albedo. Gain:
  creases lit from their open side; pale plaster corners stay pale;
  reflections stop glowing in cracks. Games: Call of Duty (the GTAO
  paper's multi-bounce fit and specular occlusion). three: write it:
  accumulate the bent direction in `GTAONode`'s slice loop; multi-bounce
  `max(ao, ((ao*a + b)*ao + c)*ao)` with `a, b, c` from albedo per the
  paper; feed the bent normal to `lightProbeGridIrradiance()`. Cost:
  bent normals add about 25% (XeGTAO); multi-bounce is free. Fails as:
  swimming bent normals when noisy. Source: Jimenez et al., the GTAO
  paper:
  https://www.activision.com/cdn/research/Practical_Real_Time_Strategies_for_Accurate_Indirect_Occlusion_NEW%20VERSION_COLOR.pdf
- **Rung 4: capsule and volume occlusion for characters.** Analytic
  occlusion from bone capsules onto the ground and the body; precomputed
  AO volumes for statics. Gain: soft pools under and between limbs,
  stable at any camera and off-screen. Games: Genshin Impact (capsules
  on arm, neck and torso; AO volumes; half-resolution HBAO, *games* §1);
  The Last of Us. three: write it as in area 1 rung 4, integrated over
  the hemisphere (`(r/d)²·max(N·L, 0)` per capsule end, summed and
  clamped). Cost: cheap; phone holds it. Fails as: blobs under jumping
  characters (fade with height). Source: Iwanicki, "Lighting Technology
  of The Last of Us", SIGGRAPH 2013:
  https://history.siggraph.org/learning/lighting-technology-of-the-last-of-us-by-iwanicki
- **Top rung for a browser today:** desktop: baked AO, full-resolution
  temporal GTAO with bent normals and multi-bounce (or `ssgi()`'s AO
  when SSGI runs), capsule occlusion; on indirect light only. The
  visibility-bitmask AO inside `ssgi()` (thin poles occlude correctly)
  replaces GTAO when SSGI runs.
- **Phone rung:** baked and capsule occlusion; half-resolution one-slice
  GTAO with TAA if the frame allows; N8AO "Performance" on `GL`
  (estimate).

## 4. Reflections

- **Rung 1: an environment map of the room's own sky.** A prefiltered
  cube (PMREM) rebuilt at each time-of-day key. Gain: metal and water
  show the sky; roughness reads as blur. Games: Breath of the Wild's
  dynamic cubemap (*games* §2). three: `PMREMGenerator.fromScene`,
  `scene.environment` (cube targets since r187); `GL` and `WGPU+fb`.
  Cost: cheap; phone holds it. Fails as: interiors reflecting bright
  sky; reflections floating off surfaces. Source: Karis, "Real Shading
  in Unreal Engine 4":
  https://blog.selfshadow.com/publications/s2013-shading-course/karis/s2013_pbs_epic_notes_v2.pdf
- **Rung 2: local probes, box-projected and relit.** Cubes captured in
  the world, looked up through a box so reflections line up with walls;
  the top form stores albedo, normal and depth and relights them as the
  sun moves. Gain: a tavern floor reflects the tavern, in the right
  place. Games: Ghost of Tsushima: 235 probes at 256², relit round robin
  one per frame in async compute, compressed to BC6H (Patry 2021).
  three: `CubeCamera` + `PMREMGenerator`; example
  `webgpu_materials_envmaps_bpcem` (`WGPU+fb`); on `GL` patch
  `envmap_physical_pars_fragment`. Cost: cheap to sample, a capture is
  six renders; phone blends two probes (estimate). Fails as: seams
  between probe volumes; reflections blind to moving things. Source:
  Lagarde, "Image-based Lighting approaches and parallax-corrected
  cubemap":
  https://seblagarde.wordpress.com/2012/09/29/image-based-lighting-approaches-and-parallax-corrected-cubemap/
- **Rung 3: planar reflections.** A second, mirrored scene render at
  reduced resolution, blurred by roughness; or the pixel-projected
  variant without a second render. Gain: mirror images in still water
  and polished floors, characters included. Games: Microsoft's
  "Optimized pixel-projected reflections for planar reflectors"
  (Advances 2017). three: `Reflector` (`GL`), `reflector()` (`WGPU+fb`;
  examples `webgpu_reflection_roughness`, `_blurred`). Cost: a second
  pass; Ultra-Water's phone profile runs it at 0.35 scale at 60 fps on
  an Android phone (*eco* §5.1). Fails as: one plane only; wrong on wavy
  surfaces unless distorted. Source: Cichocki, Advances 2017:
  https://advances.realtimerendering.com/s2017/index.html
- **Rung 4: stochastic screen-space reflections, denoised.** Sample a
  direction from the GGX lobe per pixel, march depth (hierarchical at
  the top), reuse neighbours' rays, accumulate over time, denoise, fall
  back to a probe on a miss. Gain: rough reflections stretching down wet
  streets; contact reflections at a pillar's foot. Games: Frostbite
  ("Stochastic Screen-Space Reflections", Advances 2015); AMD FidelityFX
  SSSR. three: `ssr()` (`WGPU+fb`; `stochastic` mode with F0 and F90
  from MRT, `mirrorBias`, `quality`, `resolutionScale`, env misses via
  `ImportanceSampledEnvironment`) → `temporalReproject()` →
  `recurrentDenoise()` (REBLUR-style) → `sharpen()` → `traa()`, as in
  `webgpu_postprocessing_ssr_denoise`. `GL`: `SSRPass`, an older
  non-stochastic design. Cost: heavy; phone at most mirror SSR on water
  at quarter resolution (estimate). Fails as: reflections vanishing at
  screen edges and behind the hero; boiling; trails behind movers.
  Source: Stachowiak, Advances 2015:
  https://advances.realtimerendering.com/s2015/index.html
- **Rung 5: a combined fallback chain.** Per pixel blend SSR hit, then
  local probe, then sky by hit confidence and roughness, with specular
  occlusion from the bent cone. Gain: no surface reflects the wrong
  thing; no visible switching. Games: Unreal (Lumen reflections fall
  back from screen traces to the scene). three: write it: replace
  `SSRNode`'s environment input with a probe lookup and blend by
  `smoothstep` on confidence. Cost: small. Fails as: glowing cracks
  without specular occlusion. Source: Unreal, "Lumen Technical Details",
  above.
- **Top rung for a browser today:** desktop: relit box-projected probes,
  half-scale planar reflection for the main water plane, stochastic SSR
  with the recurrent denoiser, blended by confidence with specular
  occlusion. Ray-traced reflections (Assassin's Creed Shadows, Advances
  2025) are out of reach: WebGPU has no ray-tracing API.
- **Phone rung:** sky PMREM plus one or two box-projected probes; planar
  water at 0.35 scale where water fills the frame; no SSR (estimate).

## 5. Fog and volumes

- **Rung 1: distance and height fog.** A fog factor from distance,
  thinning exponentially with altitude. Gain: depth planes; valleys that
  hold haze. Games: all; The Witcher 3 adds a 16-step height march
  (*games* §4). three: `scene.fog`; `rangeFogFactor`,
  `densityFogFactor`, `exponentialHeightFogFactor( density, height )`
  with `fog()` (`WGPU+fb`); on `GL` patch `fog_fragment`. Cost: free.
  Fails as: a grey wall; fog that ignores the sun or differs from the
  sky at the horizon. Source: Quílez, "Better fog":
  https://iquilezles.org/articles/fog/
- **Rung 2: analytic in-scattering.** Fog colour from a sun phase
  function (Henyey-Greenstein, g near 0.7) and per-channel extinction,
  front, middle and back colours relative to the sun, aerial perspective
  read from the sky's own model. Gain: haze warm toward the sun and cool
  away from it. Games: The Witcher 3 (three colours by view·sun); Elden
  Ring (fog colour by compass direction) (*games* §3, §4). three: write
  it in the fog chunk or node; the aerial-perspective LUT (area 6 rung
  2) is its top form. Cost: cheap; phone holds it. Fails as: fog
  brighter than the sky behind it; a hue shift that reads as a filter.
  Source: Unreal, "Exponential Height Fog":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/exponential-height-fog-in-unreal-engine
- **Rung 3: shafts as cards and meshes.** Additive soft cards or a
  textured cone where light passes a gap, faded by depth and view angle.
  Gain: art-directed rays exactly where the composition wants them.
  Games: Elden Ring's Erdtree rays are a mesh; a 2026 three.js forest
  places shaft cards at canopy gaps from a top-down map (*games* §3,
  *eco* §4.5). three: additive `Mesh` with a depth fade, or
  `softParticles()` (`WGPU+fb`). Cost: cheap; phone holds it. Fails as:
  shafts with no cause; hard intersections. Source: Mamoniem, Elden Ring
  frame study: https://mamoniem.com/behind-the-pretty-frames-elden-ring/
- **Rung 4: radial pass and shadow-map ray march.** Blur bright
  unoccluded sky pixels radially from the sun, or march each view ray
  through the sun's shadow map and sum lit fog. Gain: shafts that follow
  every tree and the hero. Games: The Witcher 3 (two radial blurs,
  *games* §4); Genshin keeps a sharper god-ray march beside its froxels
  (*games* §1). three: `radialBlur()`; `godrays()` (`WGPU+fb`;
  `raymarchSteps` 60, `density`, `maxDensity`; then `bilateralBlur()`
  and `depthAwareBlend()`); three-good-godrays on `GL`. Cost: medium at
  half resolution; phone radial at quarter resolution (estimate). Fails
  as: shafts through walls (radial form); banding without jitter.
  Source: https://github.com/Ameobea/three-good-godrays
- **Rung 5: froxel volumetric fog with shadowed lights.** A
  camera-aligned 3D grid holds density; each cell is lit by sun shadows,
  local lights and probes, reprojected over frames and integrated front
  to back; surfaces and transparents sample it. Gain: fog lit by every
  lamp and shadowed by every tree; one system for fog, shafts and lit
  smoke. Games: Assassin's Creed IV (Wronski, Advances 2014); Frostbite
  (Advances 2015); Ghost of Tsushima: 128 × 64 × 64 froxels from 10 cm
  to 100 km, each slice 1.2× the last, about 0.5 ms on base PS4 in async
  compute; Red Dead Redemption 2 (Advances 2019). three:
  `VolumeNodeMaterial` with examples `webgpu_volume_lighting` and
  `_traa` (a marched volume, `WGPU+fb`); a true froxel grid needs
  storage and `.compute()` (`WGPU`): inject per froxel, integrate along
  z, sample with `texture3D`. Cost: medium on desktop; phone a 64 × 32 ×
  32 grid at low rate, unproven (estimate). Fails as: froxel-sized leaks
  through walls; smears behind fast objects. Source: Patry, Advances
  2021:
  https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html
- **Rung 6: local fog volumes.** Placed boxes or spheres with their own
  density, noise and falloff, added to the froxel grid or marched alone.
  Gain: mist in one hollow, smoke from one chimney, a storm wall on one
  ridge. Games: Elden Ring (volumes on arches, storms from a scrolled
  volume texture, *games* §3); Unreal. three: `RaymarchingBox` and
  `VolumeNodeMaterial` (`WGPU+fb`); on `GL` a box mesh marching 16 to 32
  steps against depth. Cost: medium per volume; phone one or two small
  ones (estimate). Fails as: visible box edges; unlit volumes. Source:
  Unreal, "Local Fog Volumes":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/local-fog-volumes-in-unreal-engine
- **Top rung for a browser today:** desktop: one atmosphere for height
  fog and aerial perspective, WebGPU froxel fog with sun shadows and
  nearest lights, `godrays()` where shafts must be sharp, local volumes,
  shaft cards on hero frames.
- **Phone rung:** analytic height fog and in-scattering from the sky
  LUT, shaft cards, a quarter-resolution radial pass at sunset; froxels
  only if measured (estimate).

## 6. Sky and clouds

- **Rung 1: gradient dome, then analytic sky fits.** A gradient by
  elevation with a sun glow `pow(view·sun, k)` (The Witcher 3, *games*
  §4); then Preetham or Hosek-Wilkie closed-form radiance from turbidity
  and sun angle. Gain: physically shaped gradients, sun-side glow, the
  right zenith. Games: many 2010s games. three: `Sky` (`GL`; in 0.187 it
  also has `cloudScale`, `cloudCoverage`, `cloudDensity`,
  `cloudElevation`), `SkyMesh` (`WGPU+fb`). Cost: cheap. Fails as: wrong
  at sunset; dusk too dark (no multiple scattering). Source: Hosek and
  Wilkie: https://cgg.mff.cuni.cz/projects/SkylightModelling/
- **Rung 2: LUT-based physical atmosphere.** Precompute transmittance
  and multiple scattering into small textures; per frame build a
  sky-view LUT and an aerial-perspective volume; sky, fog, probes and
  sun colour all read them. Gain: true sunsets and twilight; far haze
  matching the sky; planet-scale mountain views. Games: Unreal's Sky
  Atmosphere (Hillaire's method, which "scales down to mobile", *games*
  Part 2); Bruneton's 4D scattering before it. three:
  `@takram/three-atmosphere` (Bruneton, `GL`; WebGPU work in progress,
  *eco* §3.3); or write Hillaire's four LUTs (sizes in the paper near
  256 × 64, 32 × 32, 192 × 108 and 32³; unverified). Cost: tiny
  per-frame LUTs; phone holds it (estimate). Fails as: oversaturated
  sunsets; fog and sky disagreeing. Source:
  https://github.com/sebh/UnrealEngineSkyAtmosphere
- **Rung 3: cloud cards and flow-mapped domes.** Noise-built cloud
  layers on a flattened dome, two layers for parallax, advected by a
  flow map, lit by a time-of-day gradient; billboard clouds hiding far
  cliffs. Gain: rich, directed skies for almost nothing. Games: Elden
  Ring (second dome, 8 cloud textures, flow maps); Genshin (drawn
  silhouettes baked to gradient and rim maps for 24 hours); The Witcher
  3 cirrus (*games* §1, §3, §4). three: a dome `Mesh` with two
  crossfaded flow phases; `GL` and `WGPU+fb`. Cost: cheap. Fails as:
  tiling; flow pulsing at phase reset; clouds that cast no shadow.
  Source: Mamoniem, Elden Ring, above.
- **Rung 4: ray-marched volumetric clouds with temporal upsampling.** A
  layer between two altitudes; density from low-frequency Perlin-Worley
  shapes eroded by Worley detail, shaped by a weather map and a height
  profile per cloud type; light marched toward the sun with Beer's law,
  a powder term and a two-lobe phase; rendered at quarter resolution,
  one pixel per 4 × 4 block per frame, the rest reprojected (unverified
  detail from memory). Gain: real cumulus with lit tops, dark bases and
  silver linings, forming, moving and shadowing the land. Games: Horizon
  Zero Dawn ("targeting GPU performance of 2 ms", Advances 2015), Nubis
  Evolved (2022) and voxel clouds (2023); Red Dead Redemption 2. three:
  `@takram/three-clouds` (`GL`, beta); `RaymarchingBox` and
  `webgpu_volume_cloud` as a start (`WGPU+fb`). Cost: heavy; desktop 1.5
  to 3 ms; phone only as a cube re-rendered every few seconds
  (estimate). Fails as: ghosting on fast turns; smoke-like clouds
  without erosion. Source: Schneider, Advances 2015:
  https://advances.realtimerendering.com/s2015/index.html
- **Rung 5: stars, moon and night.** Hashed star cells with twinkle, a
  moon phased by the sun direction, the Milky Way, and a blue
  desaturated Purkinje shift for night. Gain: night reads as night, not
  dark day. Games: The Witcher 3; Ghost of Tsushima (Purkinje shift,
  Patry 2021). three: write it in the sky shader and tone-map node.
  Cost: free. Fails as: stars swimming under TAA (draw after it); a
  black sky. Source: astralcode's Witcher 3 series:
  https://astralcode.blogspot.com/2018/11/reverse-engineering-rendering-of.html
- **Top rung for a browser today:** desktop: Hillaire LUTs shared by
  sky, fog, probes and sun; a quarter-resolution ray-marched cloud layer
  with 4 × 4 temporal update and ground shadows from its density;
  flow-mapped cirrus; stars and moon.
- **Phone rung:** the same LUT atmosphere; flow-mapped cloud domes;
  cloud shadows from scrolling noise; or a volumetric sky into a cube
  every few seconds (estimate).

## 7. Water

- **Rung 1: scrolling normals, then Gerstner sums.** The floor is two
  scrolling normal maps under a Fresnel sky blend; one step up, four to
  twelve trochoidal waves displace vertices with analytic per-pixel
  normals and short waves fading with distance. Gain: real wave shapes,
  sharp crests, and boats floating on the same function. Games:
  Assassin's Creed III onward; Crest samples Gerstner waves at multiple
  resolutions (Advances 2019). three: `Water`, `Water2.js` (`GL`),
  `WaterMesh`, `Water2Mesh.js` (`WGPU+fb`); write the sum in the vertex
  and fragment nodes. Cost: cheap; phone holds 8 waves (estimate). Fails
  as: crawling texture on a flat plane; looping patterns; crests folding
  when steepness sums above 1. Source: GPU Gems, "Effective Water
  Simulation from Physical Models":
  https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models
- **Rung 2: FFT ocean cascades.** A JONSWAP or Phillips spectrum evolved
  in frequency space and inverse-FFT'd each frame into displacement and
  slope at three or four tile sizes; Jacobian folding marks foam. Gain:
  an ocean that never repeats, with choppy crests and whitecaps from sea
  level to cliff top. Games: Sea of Thieves; Crimson Desert (*games* §7,
  Part 2). three: Ultra-Water (`GL`; cascades of 600, 85, 12 and 2.1 m
  at 256², about 0.45 ms FFT on an RTX 3060, 60 fps on an Android phone
  with its phone profile, *eco* §3.6, §5.1); `GPUComputationRenderer`
  (`GL`) or `.compute()` (`WGPU`). Cost: medium; phone two or three
  cascades at 128² to 256². Fails as: tiling from one cascade;
  shimmering highlights without slope-variance filtering. Source:
  Tessendorf, "Simulating Ocean Water":
  https://people.computing.clemson.edu/~jtessen/reports/papers_files/coursenotes2004.pdf
- **Rung 3: depth, shore, refraction, caustics, foam.** Colour by water
  depth with per-channel absorption; refraction by offsetting the scene
  colour with the normal; caustics on the bed; foam from shore distance,
  crest folding and a decaying texture; a wet band on the shore. Gain:
  the bed shows in the shallows and vanishes in the deep; surf foams on
  rocks; water belongs to the land. Games: Uncharted 4 ("Rendering
  Rapids in Uncharted 4", Advances 2016); Horizon Forbidden West
  (breaking waves from Houdini simulations, Advances 2022). three:
  `viewportSharedTexture()`, `viewportDepthTexture()` (`WGPU+fb`);
  `Refractor` (`GL`); examples `webgpu_caustics`,
  `webgpu_volume_caustics`. Cost: medium; phone holds depth colour, foam
  and texture caustics (estimate). Fails as: a hard line at the shore;
  refraction of things above water; caustics on dry ground. Source:
  Malan, Advances 2022:
  https://advances.realtimerendering.com/s2022/index.html ;
  https://madebyevan.com/webgl-water/
- **Rung 4: interaction ripples and river flow.** A wave-equation
  heightfield in a camera-centred texture, splatted by bodies and boats;
  rivers driven by flow fields that advect normals and foam. Gain: rings
  and wakes behind the hero; rivers that bend round rocks and foam below
  falls. Games: Uncharted 4 rivers (offline sims split into procedural
  parts); Crest's dynamic waves and flow. three: `webgl_gpgpu_water`
  (`GL`), `webgpu_compute_water` (`WGPU`), `Water2Mesh.js` flow maps.
  Cost: medium; phone a 256² sim (estimate). Fails as: ripples stopping
  at the sim edge; pulsing flow. Source: Crest:
  https://github.com/wave-harmonic/crest ; Vlachos, "Water Flow in
  Portal 2":
  https://alex.vlachos.com/graphics/Vlachos-SIGGRAPH10-WaterFlow.pdf
- **Rung 5: underwater.** A meniscus line across the screen from the
  wave function, absorption fog by depth, caustic light on everything,
  shafts through the surface, Snell's window. Gain: diving reads as
  diving. Games: Sea of Thieves (unverified). three: write it: test the
  wave height per screen column to place the meniscus; swap fog. Cost:
  medium (estimate). Fails as: a hard switch at the surface. Source:
  Crest's underwater feature, above.
- **Top rung for a browser today:** desktop: three FFT cascades with
  slope-variance filtering, depth colour, refraction, caustics, Jacobian
  and shore foam, a ripple sim, flow-mapped rivers, planar or SSR
  reflections over the sky probe, underwater.
- **Phone rung:** eight Gerstner waves or two 128² FFT cascades, depth
  colour, shore foam, texture caustics, a 128² ripple sim, sky-probe
  reflections plus planar at 0.35 scale where water fills the frame
  (estimate).

## 8. Terrain

- **Rung 1: heightfield with splat blending.** A displaced grid; a
  control map weights four to eight tiled materials. Gain: grass, dirt,
  rock and sand in their places. Games: every open world; Genshin uses
  up to 8 layers plus a regional hue (*games* §1). three: displaced
  `PlaneGeometry`, a `DataArrayTexture` of layers and a weights texture
  in a patched standard material; `TerrainGenerator` (`WGPU+fb`) as
  reading. Cost: cheap; phone holds 4 layers (estimate). Fails as: mushy
  blends, tiling, stretched slopes. Source: Gollent, "Landscape Creation
  and Rendering in REDengine 3", GDC 2014:
  https://www.gdcvault.com/play/1020394/Landscape-Creation-and-Rendering-in
- **Rung 2: height-blended layers, triplanar cliffs, macro variation.**
  Blend by each layer's height so pebbles poke through sand; project
  steep faces from three axes with swizzled normals; multiply a 50 to
  200 m tint and slope and curvature masks over all. Gain: crisp natural
  transitions, cliffs without stretch, no tiling from any hero camera.
  Games: The Witcher 3 (tint map, slope thresholds); Far Cry 5
  (rule-driven texturing) (*games* Part 2). three: write it in the
  material; `GL` and `WGPU+fb`. Cost: triplanar triples the taps, so
  only above a slope threshold (estimate). Fails as: blurry triplanar
  zones; normals lit from the wrong side. Source: Mishkinis, "Advanced
  Terrain Texture Splatting":
  https://www.gamedeveloper.com/programming/advanced-terrain-texture-splatting
  ; Golus on triplanar normals (refuses scripted fetches):
  https://bgolus.medium.com/normal-mapping-for-a-triplanar-shader-10bf39dca05a
- **Rung 3: erosion and rule-built geography.** Hydraulic and thermal
  erosion at load, its flow, sediment and wetness maps reused for
  texturing (wet gullies, bare ridges, scree at slope feet). Gain: land
  carved by water and time, not noise. Games: Far Cry 5 ("Procedural
  World Generation", GDC 2018). three: write a pipe-model erosion in
  `GPUComputationRenderer` (`GL`) or compute (`WGPU`), 200 to 2,000
  iterations; `TerrainGenerator` has thermal erosion. Cost: load time
  only. Fails as: terraces; erosion everywhere alike. Source: Mei et
  al., "Fast Hydraulic Erosion Simulation and Visualization on GPU":
  https://inria.hal.science/inria-00402079/document
- **Rung 4: relief: parallax occlusion, then tessellation.** March a
  height map per pixel to offset UVs, with self-shadowing; at the top,
  subdivide near terrain and displace it, the modern form being
  concurrent binary trees on the GPU. Gain: cobbles standing up at
  grazing angles; real silhouettes on rocks and ruts. Games: Far Cry 5
  (GPU quadtree, displaced cliffs); Unity's concurrent binary trees
  (Advances 2021). three: example `webgpu_parallax_uv` (`WGPU+fb`); on
  `GL` write POM with 8 to 32 steps and a binary refine. WebGPU has no
  tessellation stage: write a quadtree of patches with skirts and
  morphing, or concurrent binary trees in compute (`WGPU`). Cost: POM
  medium within 10 to 20 m; phone 8 steps or none (estimate). Fails as:
  swimming layers at grazing angles; cracks between levels. Source:
  Moore, "Terrain Rendering in Far Cry 5":
  https://www.gdcvault.com/play/1025480/Terrain-Rendering-in-Far-Cry ;
  Tatarchuk, POM:
  https://advances.realtimerendering.com/s2006/Tatarchuk-POM.pdf
- **Rung 5: virtual texturing.** Bake the fully blended terrain, decals
  and roads included, into a page cache round the camera, so each pixel
  samples one texture instead of eight layers. Gain: unlimited unique
  detail (tracks, puddles, paint) at constant cost. Games: Far Cry 4
  (GDC 2015); Call of Duty ("Large-Scale Terrain Rendering in Call of
  Duty", Advances 2023). three: none; write a clipmap of 2 to 4 render
  targets that re-bakes rings as the camera moves (`GL` and `WGPU+fb`).
  Cost: bakes spread over frames; phone two 2048² levels (estimate).
  Fails as: blurry pop while pages stream; seams between levels. Source:
  Ka Chen, "Adaptive Virtual Texture Rendering in Far Cry 4":
  https://www.gdcvault.com/play/1021761/Adaptive-Virtual-Texture-Rendering-in
- **Rung 6: deformable snow, sand and mud.** A camera-centred height
  texture stamped by feet and bodies, refilling slowly, displacing the
  ground and blending in a churned material. Gain: trails behind the
  player and enemies. Games: Batman: Arkham Origins; Red Dead Redemption
  2 (unverified). three: an orthographic depth render of characters from
  below into a ping-pong target; `GL` and `WGPU+fb`. Cost: cheap; phone
  holds 512² (estimate). Fails as: trails ending at the map edge; no
  raised rim. Source: Barré-Brisebois, "Deformable Snow Rendering in
  Batman: Arkham Origins":
  https://www.gdcvault.com/play/1020177/Deformable-Snow-Rendering-in-Batman
- **Top rung for a browser today:** desktop: eroded heightfield with
  flow and wetness maps, height-blended arrays with triplanar cliffs and
  macro tint, a texture clipmap, a morphing quadtree, POM within 20 m,
  deformable ground.
- **Phone rung:** the same heightfield and maps, four layers, triplanar
  only on steep faces, no POM, a 512² deformation map (estimate).

## 9. Vegetation

- **Rung 1: cards and crossed quads.** Alpha-tested quads of grass and
  leaves. Gain: cover at low cost. Games: all, for far cover. three:
  `InstancedMesh` of quads with `alphaTest`; `GL` and `WGPU+fb`. Cost:
  cheap but overdraw-heavy. Fails as: quads visible from above;
  shimmering edges; foliage thinning as mips lose alpha. Source: Golus,
  "Anti-aliased Alpha Test" (refuses scripted fetches):
  https://bgolus.medium.com/anti-aliased-alpha-test-the-esoteric-alpha-to-coverage-8b177335ae4f
- **Rung 2: instanced blades and GPU-placed fields.** Blades of one to
  seven triangles generated per tile, clumped by Voronoi cells, thinned
  by distance, widened when edge-on; everything else placed by GPU rules
  over terrain maps. Gain: grass that hides the ground at standing
  height, with clumps and colour variation. Games: Ghost of Tsushima
  (GDC 2021); Horizon Zero Dawn (GPU placement, GDC 2017); Bruno Simon's
  78,400 blades (*eco* §3.5). three: `InstancedMesh` or one indexed
  geometry; `ForestGenerator` (`WGPU+fb`, one draw); compute placement
  with `instancedArray` (`WGPU`). Cost: medium; phone tens of thousands
  of blades in rings (estimate). Fails as: a hard line where the field
  ends; carpet uniformity; visible rings. Source: Wohllaib, "Procedural
  Grass in Ghost of Tsushima":
  https://gdcvault.com/play/1027214/contactUs
- **Rung 3: wind hierarchies and interaction.** A global gust field,
  trunk bend, branch sway by per-vertex phase and stiffness, leaf
  flutter; one wind field shared with cloth, particles and clouds; a
  trample texture from bodies. Gain: gusts crossing a meadow and
  climbing a tree; grass parting round the player. Games: Crysis; God of
  War (3D wind simulation, boneless sway, ground-cover interaction,
  Advances 2019); Ghost of Tsushima's vorticle wind (*games* Part 2).
  three: write it in the vertex node, pivots and hierarchy levels in
  attributes; `GL` and `WGPU+fb`. Cost: cheap. Fails as: everything
  swaying in sync; rubbery stretch. Source: GPU Gems 3, chapter 16:
  https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis
- **Rung 4: two-sided and subsurface lighting.** Leaves take a
  translucent term from behind; normals bent outward from the crown so a
  tree shades as one mass; a light floor in shade. Gain: backlit meadows
  glow; trees read as volumes. Games: Crysis; Genshin's foliage floor
  (*games* §1). three: `MeshSSSNodeMaterial` thickness terms
  (`WGPU+fb`); on `GL` patch the lighting chunk. Cost: cheap. Fails as:
  black trees in shade; leaves glowing from the front. Source: GPU Gems
  3, chapter 16, above.
- **Rung 5: alpha handling and impostors.** Coverage-preserving mips;
  alpha-to-coverage under MSAA or hashed alpha under TAA; far trees as
  octahedral impostors (12 × 12 baked views with normals and depth,
  three blended per pixel). Gain: foliage that keeps density at distance
  and does not crawl; forests at a fraction of the triangles. Games:
  Fortnite (Brucks's impostors); God of War (card clusters as LODs and
  shadow proxies). three: `alphaToCoverage`, `alphaHash`; impostors are
  not in core (*eco* §3.4): write the atlas baker. Cost: one quad per
  far tree; phone holds them. Fails as: popping between views; impostors
  lit wrong (bake normals, not colour). Source: Brucks, "Octahedral
  Impostors": https://shaderbits.com/blog/octahedral-impostors ; Wyman
  and McGuire, "Hashed Alpha Testing":
  https://casual-effects.com/research/Wyman2017Hashed/index.html
- **Rung 6: hierarchical detail and geometric foliage.** Mesh,
  simplified mesh, card cluster, impostor, then merged patch impostors;
  at the top, leaves as real geometry in a virtualised pipeline. Gain:
  an unbroken forest to the horizon. Games: Unreal 5 HLOD (Nanite
  foliage in recent releases, unverified). three: `LOD` with dithered
  fades, InstancedMesh2 per-instance LOD (`GL`);
  `MeshletDrawingPipeline` (`WGPU`; a 2026 forest ran 40 to 50 fps on
  iPhone 16 Pro with it, *eco* §4.5). Cost: depends on the chain. Fails
  as: pops; far forests in another colour. Source: Unreal, "Hierarchical
  Level of Detail":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/hierarchical-level-of-detail-in-unreal-engine
- **Top rung for a browser today:** desktop: rule-placed GPU fields,
  clumped blades in rings, three-level shared wind with trampling,
  translucent leaves with bent normals, hashed alpha under TAA,
  octahedral impostors and merged patches.
- **Phone rung:** fewer blades in two rings, vertex wind, cards with
  coverage-preserving mips and alpha-to-coverage, impostors from 30 to
  40 m (estimate).

## 10. Geometry density

- **Rung 1: instancing and batching.** One draw per kind. Gain: hundreds
  of props for the cost of a few. Games: all. three: `InstancedMesh`,
  `BatchedMesh` (`WEBGL_multi_draw` on 99.99% of iOS; consecutive draws
  merge in r187); `GL` and `WGPU+fb`. Cost: cheap; the phone limit is
  draws (the Western room: 184 draws at 58 to 60 fps, manual §3). Fails
  as: no per-instance culling without InstancedMesh2 or a BVH. Source:
  *eco* §2.14.
- **Rung 2: discrete detail levels with dithered fades.** Three to five
  levels by screen size, a 0.3 s dither fade, lower levels for shadow
  casters. Gain: no popping on a walk. Games: Elden Ring dithers
  foliage, NPCs and enemies with an 8 × 8 pattern (*games* §3). three:
  `LOD` plus a dither node or `alphaHash`; InstancedMesh2 shadow LOD.
  Cost: cheap. Fails as: flicker bands without TAA. Source: Mamoniem,
  Elden Ring frame study:
  https://mamoniem.com/behind-the-pretty-frames-elden-ring/
- **Rung 3: GPU-driven culling.** Frustum and hierarchical-depth
  occlusion culling in compute, writing indirect draw arguments. Gain:
  dense cities and forests where hidden objects cost nothing. Games:
  Assassin's Creed Unity (Advances 2015). three:
  `IndirectStorageBufferAttribute`, example `webgpu_occlusion` (`WGPU`);
  on `GL`, CPU BVH culling with three-mesh-bvh. Cost: cheap compute.
  Fails as: one-frame-late pops (cull in two phases). Source: Haar and
  Aaltonen, "GPU-Driven Rendering Pipelines":
  https://advances.realtimerendering.com/s2015/aaltonenhaar_siggraph2015_combined_final_footer_220dpi.pdf
- **Rung 4: meshlets and virtualised geometry.** Meshes split into 64-
  to 128-triangle clusters in a simplification hierarchy; per frame cut
  it where error is under a pixel, cull clusters, rasterise tiny
  triangles in software into a visibility buffer, shade once. Gain:
  film-density rock and ruins with no LOD pops. Games: Unreal 5
  (Nanite). three: `MeshletDrawingPipeline` and
  `VisibilityBufferDrawingPipeline` (`WGPU`; "experimental"; 16-bit
  triangle ids), `MeshletGeometryUtils.js` (meshoptimizer). Cost: one
  phone data point (*eco* §4.5). Fails as: geometry-changing materials
  (wind) fall back to the hardware path; memory. Source: Karis, "A Deep
  Dive into Nanite Virtualized Geometry":
  https://advances.realtimerendering.com/s2021/Karis_Nanite_SIGGRAPH_Advances_2021_final.pdf
- **Rung 5: detail meshes and debris.** Rule-scattered stones, twigs,
  leaf litter and rubble by slope, wetness, path distance and wall
  contact, in camera-centred instanced rings. Gain: no bare ground;
  "every seen m²". Games: Horizon Zero Dawn placement; The Witcher 3
  brush layering (*games* §4). three: `InstancedMesh` rings; `GL` and
  `WGPU+fb`. Cost: cheap; thousands in the near ring on a phone
  (estimate). Fails as: even scatter; debris floating on slopes. Source:
  van Muijden, "GPU-Based Run-Time Procedural Placement in Horizon: Zero
  Dawn" (page timed out, unverified):
  https://www.guerrilla-games.com/read/gpu-based-procedural-placement-in-horizon-zero-dawn
- **Top rung for a browser today:** desktop: the meshlet pipeline for
  static rock and architecture on WebGPU, batching and instanced rings
  for the rest, dithered LOD, rule-scattered debris.
- **Phone rung:** BatchedMesh and InstancedMesh with CPU BVH culling,
  three dithered LODs, under about 200 draws and 700k triangles in the
  worst view (manual §3).

## 11. Surface shading

- **Rung 1: the standard physically based model done right.** GGX
  metallic-roughness with multiple-scattering energy compensation,
  plausible albedo (about 0.04 to 0.9 linear), F0 0.04 for dielectrics,
  dark metals in diffuse, roughness carrying identity. Gain: materials
  that answer light like the real thing at every time of day. Games:
  every PS4 and PS5 title. three: `MeshStandardMaterial`,
  `MeshPhysicalMaterial` (energy fixes r182, EON rough diffuse r187);
  `GL` and `WGPU+fb`. Cost: cheap. Fails as: plastic everything; bright
  grey metal; albedo darkened to fight exposure. Source: Lagarde and de
  Rousiers, "Moving Frostbite to PBR":
  https://seblagarde.wordpress.com/wp-content/uploads/2015/07/course_notes_moving_frostbite_to_pbr_v32.pdf
- **Rung 2: specular anti-aliasing, detail normals, parallax.** Widen
  roughness by per-pixel normal variance and normal-map mip variance
  (Toksvig); combine detail and base normals by reoriented normal
  mapping; parallax within 10 m. Gain: no glitter on roofs and water in
  motion; relief at 30 cm and 3 cm. Games: Uncharted 4 names shader
  aliasing as the problem PBR made worse (Advances 2016). three:
  geometric specular AA is built in (`getGeometryRoughness`); write
  Toksvig into roughness and RNM for detail. Cost: cheap. Fails as:
  vanished highlights (over-widened). Source: Tokuyoshi and Kaplanyan,
  "Improved Geometric Specular Antialiasing":
  https://www.jp.square-enix.com/tech/library/pdf/ImprovedGeometricSpecularAA.pdf
- **Rung 3: clearcoat, sheen, anisotropy, iridescence.** A varnish
  layer, a velvet lobe, stretched highlights, thin-film colour. Gain:
  lacquer, silk, brushed steel and beetle shells read without their
  colour. Games: Black Desert's metal and leather response (*games* §6);
  The Order: 1886 cloth (Advances 2015). three: `MeshPhysicalMaterial`
  `clearcoat`, `clearcoatRoughness`, `clearcoatNormalMap`, `sheen`,
  `sheenColor`, `sheenRoughness`, `anisotropy`, `anisotropyRotation`,
  `iridescence`, `dispersion`, `diffuseRoughness`; `GL` and `WGPU+fb`.
  Cost: cheap to medium per lobe. Fails as: clearcoat on everything;
  sheen on hard materials. Source: Filament material model:
  https://google.github.io/filament/Filament.md.html
- **Rung 4: layered materials and wetness.** Blend whole layers by
  occlusion, curvature, height and world-up masks (dust, moss, rust,
  snow, wet); wetness darkens porous albedo, lowers roughness, fills
  cracks first, then puddles with ripples; at the top a layered BSDF.
  Gain: surfaces that tell their history and weather. Games: Remember
  Me's dynamic rain (Lagarde); Unreal's Substrate ("Authoring Materials
  That Matter", Advances 2023). three: write it in the colour, roughness
  and normal nodes with global wetness, snow and wind uniforms. Cost:
  cheap to medium. Fails as: wet surfaces that only darken; layers with
  no cause. Source: Lagarde, "Water drop 2b: dynamic rain and its
  effects":
  https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/
- **Rung 5: decals, deferred and mesh.** Box decals that change albedo,
  normal and roughness of what lies beneath (deferred, or clustered in
  forward as in Doom 2016); mesh decals riding surfaces for trims,
  cracks and grime. Gain: stains, cracks, posters and tracks in the
  surface, not on it. Games: Doom 2016 (clustered decals from an atlas).
  three: `DecalGeometry` (`GL` and `WGPU+fb`); a screen-space box decal
  with `viewportDepthTexture()` (`WGPU+fb`); clustered decals written in
  the material. Cost: cheap; phone holds tens (estimate). Fails as:
  stretching on steep faces; z-fighting; ignoring the normal map below.
  Source: Courrèges, "DOOM (2016) Graphics Study":
  https://www.adriancourreges.com/blog/2016/09/09/doom-2016-graphics-study/
- **Rung 6: emissive done right.** Emitters in physical values far above
  white, with housings, lighting their surroundings through a light, a
  bake or the probe grid. Gain: lamps that glow and light; neon at
  night. Games: every night city at console tier. three: `emissive`,
  `emissiveIntensity`, an `emissive` MRT for selective bloom
  (`WGPU+fb`). Cost: cheap. Fails as: glow that casts no light;
  everything glowing. Source: "Moving Frostbite to PBR" (light and
  emissive units), above.
- **Top rung for a browser today:** desktop: the physical model with
  every lobe where it belongs, specular AA, detail normals, cause-driven
  layers and weather, decals, emissives in physical units.
- **Phone rung:** the same model, clearcoat and sheen on hero objects
  only, Toksvig roughness, two-layer masks, mesh decals (estimate).

## 12. Skin, eyes, hair, cloth

- **Rung 1: wrap and pre-integrated skin.** Wrap lighting tinted red at
  the terminator; at the top a lookup of diffusion against N·L and
  curvature, with blurred normals for diffuse. Gain: skin turns warm,
  not grey, away from the light. Games: the PS3 and PS4 era (Penner,
  Advances 2011). three: write it in the lighting node or
  `onBeforeCompile`, curvature from `fwidth(normal)/fwidth(position)`;
  `GL` and `WGPU+fb`. Cost: cheap; phone holds it. Fails as: orange
  skin; a hard red terminator line. Source: Penner, "Pre-Integrated Skin
  Shading", Advances 2011:
  https://advances.realtimerendering.com/s2011/index.html
- **Rung 2: screen-space subsurface scattering.** Blur skin's diffuse
  light in screen space with a separable profile (Burley's normalized
  diffusion at the top), plus transmission through ears from shadow-map
  thickness. Gain: soft, living faces; ears glowing red against the sun.
  Games: Activision (Jimenez); Unity HDRP ("Efficient screen-space
  subsurface scattering using Burley's normalized diffusion", Advances
  2018). three: `MeshSSSNodeMaterial` thickness terms for transmission
  (`WGPU+fb`); write the two 1D blur passes over a skin mask from MRT.
  Cost: medium for full-screen faces; phone keeps pre-integrated plus
  transmission (estimate). Fails as: wax; halos at the face's edge.
  Source: Jimenez, "Separable Subsurface Scattering":
  https://www.iryoku.com/separable-sss/
- **Rung 3: eyes, teeth and the wet line.** A cornea refracting the iris
  by a parallax offset, a sclera with lid occlusion, caustic brightening
  on the iris opposite the light, a tear-line mesh on the lower lid,
  socket occlusion; teeth and tongue occluded by the lips. Gain: wet,
  alive eyes holding a highlight; the dead stare goes. Games:
  Activision's character work; The Last of Us Part II overhauled its
  eyes (*games* links). three: write the eye material:
  `uv += refract(V, N, 1/1.336).xy * irisDepth`; highlight from the
  probe. Cost: cheap. Fails as: painted eyes; dry lid edges. Source:
  Jimenez, "Next-Generation Character Rendering":
  https://www.iryoku.com/stare-into-the-future/
- **Rung 4: hair cards, shells and strands.** Cards with alpha and a
  flow map, shaded with two shifted highlights (white primary, tinted
  secondary), dithered under TAA; shells, layered offset hulls with
  fins, for fur; at the top, strands rasterised in software. Gain: a
  moving highlight band and depth in hair; fur that reads as fur. Games:
  Frostbite ("Strand-based Hair Rendering", Advances 2019); Indiana
  Jones and the Great Circle (Advances 2025); Genshin's Kajiya-Kay
  highlights (*games* §1). three: `anisotropy` for one lobe; write the
  two-lobe model; shells as instanced hulls with `alphaHash` or
  `alphaToCoverage`; strands out of reach. Cost: cards cheap, 8 to 16
  shells cost overdraw; phone holds cards and 8 shells on the hero
  (estimate). Fails as: helmet hair; layer lines at shell silhouettes.
  Source: Scheuermann, "Hair Rendering and Shading":
  https://web.engr.oregonstate.edu/~mjb/cs519/Projects/Papers/HairRendering.pdf
  ; shells: https://hhoppe.com/fur.pdf
- **Rung 5: cloth sheen, peach fuzz and simulation.** A sheen lobe for
  velvet and wool; a fuzz rim term `(1 - N·V)^k` on skin and fabric;
  capes and banners by position-based dynamics with colliders and the
  wind field. Gain: fabric reads as fabric; capes fall and flap; faces
  get a soft rim. Games: The Order: 1886 cloth; Crimson Desert banners
  (*games* §7). three: `sheen`, `sheenColor`, `sheenRoughness`;
  `webgpu_compute_cloth` (`WGPU`), or a CPU XPBD solver of 100 to 400
  particles; spring chains via `@pixiv/three-vrm-springbone`. Cost: a
  CPU cape is cheap; phone one or two (estimate). Fails as: cloth
  through the body; rubber sheets. Source: Estevez and Kulla,
  "Production Friendly Microfacet Sheen BRDF":
  https://blog.selfshadow.com/publications/s2017-shading-course/imageworks/s2017_pbs_imageworks_sheen.pdf
  ; XPBD:
  https://matthias-research.github.io/pages/publications/XPBD.pdf
- **Top rung for a browser today:** desktop: pre-integrated skin with a
  Burley screen blur and transmission, a refractive eye with a tear
  line, two-lobe cards with hashed alpha under TAA, finned shell fur,
  sheen, XPBD capes in the shared wind.
- **Phone rung:** pre-integrated skin with transmission, the eye,
  two-lobe cards, spring-chain hair and capes (estimate).

## 13. Characters in motion

- **Rung 1: blend trees driven by distance.** Speed and direction blend
  gait cycles whose phase advances with distance travelled; for a
  clip-free game the cycles are pose functions. Gain: feet that do not
  skate. Games: all. three: `AnimationMixer` weights, or your own pose
  blend. Cost: cheap. Fails as: skating when speed changes. Source:
  Rosen, "An Indie Approach to Procedural Animation", GDC 2014:
  https://gdcvault.com/play/1020049/Animation-Bootcamp-An-Indie-Approach
- **Rung 2: distance matching, foot and hand IK, look-at.** Starts and
  stops picked by distance left; two-bone IK of feet onto ground and
  slope with the pelvis lowered, hands onto weapons and ledges; a
  limited head and spine look-at. Gain: stops land where the player
  stops; feet plant on stairs; heads find the speaker. Games: Unreal's
  distance matching; ozz foot IK. three: `CCDIKSolver` only; write the
  two-bone solve (law of cosines, pole vector). Cost: cheap. Fails as:
  knees snapping straight; feet sinking. Source: Unreal, "Distance
  Matching":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/distance-matching-in-unreal-engine
- **Rung 3: inertial blending and springs.** Switch pose at once and
  decay the old offset and velocity with a critically damped spring;
  springs for secondary motion and camera. Gain: no snaps when inputs
  are mashed; weight. Games: Gears of War 4 (Bollo, GDC 2018); Ubisoft's
  dead blending. three: write it per joint (offset quaternion plus
  angular velocity). Cost: cheap. Fails as: overshoot from
  under-damping. Source: Holden, "Dead Blending":
  https://theorangeduck.com/page/dead-blending
- **Rung 4: motion matching, and what a clip-free game takes.** Each
  frame, search a pose database for the best match to the desired future
  trajectory and current feet, then inertialise. Without capture data,
  keep the core: a trajectory predicted by a spring on the stick, a
  small set of parametric gait poses scored against it, inertial
  transitions. Gain: responsive locomotion that is never the same twice.
  Games: For Honor (Clavet, GDC 2016); The Last of Us Part II (GDC
  2021); Unreal's motion matching. three: write it; a few thousand
  candidates is a cheap CPU search. Fails as: jitter from switching
  every frame (add a switch cost). Source: Clavet, "Motion Matching and
  The Road to Next-Gen Animation":
  https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road ;
  Holden, "Learned Motion Matching":
  https://theorangeduck.com/page/learned-motion-matching
- **Rung 5: physics-driven reactions and ragdoll blending.** A powered
  ragdoll whose motors chase the animated pose so hits push and it
  recovers; blend to a free ragdoll on death. Gain: every hit lands
  differently; bodies fall onto the real ground. Games: EA ("Physics
  Driven Ragdolls and Animation at EA"); Star Wars Jedi: Fallen Order.
  three: `RapierPhysics` with bone-to-body sync (*eco* §3.8). Cost:
  medium CPU; phone two or three ragdolls (estimate). Fails as: jelly
  limbs; explosive interpenetration. Source: GDC Vault:
  https://gdcvault.com/play/1025210/Physics-Driven-Ragdolls-and-Animation
- **Rung 6: faces, lip sync and crowds.** Morphs or bones driven by
  visemes from text timing or audio level, blinks and saccades on
  timers, emotions as blended poses; crowds as instanced skinned meshes
  or vertex-animation textures with animation LOD (far ones update less,
  hidden ones keep moving). Gain: close-ups that act; a living town at
  30 m. Games: Assassin's Creed Unity crowds (GDC 2015); Genshin's AI
  LOD (*games* §1). three: morph targets, `SkinnedMesh`,
  `webgpu_skinning_instancing_individual` (`WGPU`). Cost: cheap per
  face; crowds bound by skinning (estimate). Fails as: flapping mouths;
  marching-in-step crowds. Source: "Massive Crowd on Assassin's Creed
  Unity":
  https://www.gdcvault.com/play/1022141/Massive-Crowd-on-Assassin-s ;
  lip-sync method unverified (no primary source read).
- **Top rung for a browser today:** desktop: distance-matched procedural
  locomotion with trajectory scoring, two-bone IK everywhere, inertial
  blends, powered ragdolls, spring chains and XPBD capes, viseme faces,
  crowd animation LOD.
- **Phone rung:** all of it, with two ragdolls and cloth on the hero
  only (estimate).

## 14. Particles and effects

- **Rung 1: sprites, then soft and lit particles with six-way
  lighting.** Flipbook quads are the floor (`Points`, `Sprite`,
  three.quarks). Fade by depth difference, light from sun, probes and
  lights; for smoke, six baked lightmaps (top, bottom, left, right,
  front, back) let a flipbook answer any light direction. Gain: smoke
  lit by a torch from the side and the sky from above. Games: Unity VFX
  Graph six-way smoke; Ghost of Tsushima's particles take the shared
  wind (*games* Part 2). three: `softParticles()` (`WGPU+fb`); six-way
  written: two RGBA textures dotted with the light direction. Cost:
  cheap to medium; phone at half resolution (estimate). Fails as: hard
  lines at the ground; glowing smoke at night. Source: Unity, "Realistic
  smoke with 6-way lighting in VFX Graph":
  https://unity.com/blog/engine-platform/realistic-smoke-with-6-way-lighting-in-vfx-graph
- **Rung 2: GPU-simulated particles with collisions.** Hundreds of
  thousands of particles in compute, colliding with depth or an SDF,
  sorted, pushed by curl noise and the wind field. Gain: dense rain,
  bouncing embers, dust flowing round rocks. Games: Destiny 2 ("The
  Destiny Particle Architecture", Advances 2017). three:
  `instancedArray` + `.compute()` (`WGPU`;
  `webgpu_compute_particles_rain`, `_snow`); `GPUComputationRenderer`
  (`GL`); `BitonicSort` (`WGPU`). Cost: medium; phone tens of thousands
  (estimate). Fails as: particles through off-screen walls. Source:
  Gareth Thomas, "Compute-Based GPU Particle Systems", GDC 2014:
  https://www.gdcvault.com/play/1020002/Advanced-Visual-Effects-with-DirectX
- **Rung 3: mesh particles, ribbons, distortion.** Instanced debris,
  ribbon trails from history points, heat haze and shockwaves from
  offset scene-colour lookups. Gain: sword arcs and blast rings with
  shape. Games: Doom 2016 (unverified detail). three: `InstancedMesh`,
  dynamic `BufferGeometry`, `viewportSharedTexture()` (`WGPU+fb`). Cost:
  cheap. Fails as: twisting ribbons; visible distortion edges. Source:
  Riot's VFX style guide (readability first):
  https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf
- **Rung 4: volumetric smoke, light-emitting effects, destruction.**
  Smoke and fire injected as density into the froxel fog; spells and
  blasts as short real lights; props pre-fractured into rigid pieces
  with dust. Gain: a blast lights the street and leaves smoke the sun
  shines through; walls break. Games: Frostbite (particles voxelised
  into its volumetrics, Advances 2015); Rainbow Six Siege (GDC 2016).
  three: froxel injection (area 5, `WGPU`); `ClusteredLighting` or
  `DynamicLighting`; `ConvexObjectBreaker` with Rapier. Cost: medium to
  heavy; phone one light per effect and pre-split pieces (estimate).
  Fails as: cube-like fragments; popping lights. Source: "The Art of
  Destruction in Rainbow Six: Siege":
  https://www.gdcvault.com/play/1023003/The-Art-of-Destruction-in
- **Top rung for a browser today:** desktop: compute particles with
  depth collision and wind, six-way lit soft smoke, ribbons and
  distortion, effects feeding light and density into the froxel fog,
  pre-fractured breakables.
- **Phone rung:** particles in the low thousands, six-way smoke at half
  resolution, one short light per large effect (estimate).

## 15. Anti-aliasing and reconstruction

- **Rung 1: multisampling and post filters.** MSAA takes several
  coverage samples per pixel (`antialias: true`; cheap on tile GPUs,
  resolved in tile memory); FXAA and SMAA blend across edges found in
  the final image. Gain: clean geometric edges at little cost. Games:
  forward renderers; Filmic SMAA (Advances 2016). three: `FXAAPass`,
  `SMAAPass` (`GL`), `FXAANode`, `SMAANode` (`WGPU+fb`). Cost: cheap.
  Fails as: no help with specular aliasing; crawl in motion. Source:
  Jimenez et al., SMAA: https://www.iryoku.com/smaa/
- **Rung 2: temporal anti-aliasing.** Sub-pixel Halton jitter, history
  reprojected by motion vectors, clipped to the neighbourhood's YCoCg
  colour box, about 10% new frame. Gain: stable edges, specular and
  foliage, and the denoiser every stochastic effect above needs. Games:
  Unreal 4 onward; Uncharted 4; INSIDE. three: `traa()` (`WGPU+fb`;
  velocity MRT, no MSAA); `TemporalReprojectNode`'s variance clipping;
  on `GL` nothing maintained: write it. Cost: medium; phone only if the
  rest is cheap (estimate). Fails as: ghost trails, blur, disocclusion
  shimmer. Source: Karis, "High Quality Temporal Supersampling",
  Advances 2014: https://advances.realtimerendering.com/s2014/index.html
- **Rung 3: temporal upscaling.** Render below output and reconstruct
  from jittered history. Gain: near-native sharpness at half the
  shading; Unreal reports 1080p to 4K "reducing GPU frame time by half".
  Games: Unreal 5 titles; Call of Duty ("Dynamic Temporal Antialiasing",
  Advances 2017). three: `taau()` (`WGPU+fb`; 9-tap Blackman-Harris
  resolve) with `setResolutionScale()`; `fsr1()` is spatial only. Cost:
  saves more than it costs below about 0.75 scale (estimate). Fails as:
  smeared particles (they lack motion vectors: write a reactive mask);
  thin-line shimmer. Source: Unreal, "Temporal Super Resolution":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/temporal-super-resolution-in-unreal-engine
- **Rung 4: sharpening and dynamic resolution.** Contrast-adaptive
  sharpening after the resolve; render scale from smoothed GPU time,
  hidden by the upscaler. Gain: crisp texture; a frame rate that does
  not drop. Games: Breath of the Wild (*games* §2); Call of Duty. three:
  `sharpen()` (`WGPU+fb`); GPU time from `timestamp-query` on `WGPU`
  (99.99% of iOS, *eco* §1.4); on `GL` iOS has no GPU timer, so use
  frame time. Cost: cheap. Fails as: halos; visible pumping. Source: AMD
  FidelityFX CAS: https://gpuopen.com/fidelityfx-cas/
- **Top rung for a browser today:** desktop: `taau()` from 0.67 to 1.0
  scale with velocity for every mover (skinned and wind-bent included),
  a reactive mask, `sharpen()`, dynamic resolution on GPU timings.
- **Phone rung:** MSAA 4× with alpha-to-coverage and specular AA, or
  TAAU at 0.6 to 0.75 on `WebGPURenderer` if temporal effects are
  wanted; measure both (estimate).

## 16. Exposure, tone and colour

- **Rung 1: auto exposure with metering.** Above a fixed exposure per
  key (`renderer.toneMappingExposure`): a centre-weighted log-luminance
  histogram, the darkest and brightest few percent dropped, separate up
  and down speeds, a clamp per zone. Gain: stepping inside feels like
  stepping inside; skies never blow out for long. Games: The Witcher 3
  (*games* §4); Ghost of Tsushima (illuminance-based exposure, Patry
  2021). three: write a 64-bin histogram in compute (`WGPU`) or a mip
  average (`GL`), read a frame late. Cost: cheap. Fails as: pumping;
  slow dark-to-light adaptation (Black Desert's complaint, *games* §6).
  Source: Opsenica, "Automatic Exposure Using a Luminance Histogram":
  https://bruop.github.io/exposure/
- **Rung 2: tone curves compared, and grading without fitted tables.**
  ACES (contrasty, skews hues, saturates highlights), AgX (desaturates
  to white, flatter, needs a look), Khronos PBR Neutral (keeps base
  colours), Hable (filmic toe and shoulder); grade in linear before the
  curve with white balance, lift, gamma, gain and saturation authored
  per key, not a LUT fitted to a target. Gain: highlights roll off; hues
  stay true; one look across keys. Games: Ghost of Tsushima (custom
  tone-mapping space and white balance); Frostbite (grade before the
  tone map, *games* Part 2). three: `ACESFilmicToneMapping`,
  `AgXToneMapping`, `NeutralToneMapping`, `CustomToneMapping`;
  `saturation()`, `vibrance()`; `lut3D()` for a table generated from
  parameters. Cost: free. Fails as: neon highlights (ACES); grey mush
  (AgX without a look). Source: Khronos PBR Neutral:
  https://github.com/KhronosGroup/ToneMapping/tree/main/PBR_Neutral
- **Rung 3: local tone mapping.** Compress large-scale contrast and keep
  local detail: a bilateral grid of log luminance (Ghost of Tsushima: 64
  × 32 × 64, about 250 µs on PS4 at 1080p) or exposure fusion. Gain: a
  bright sky and a shaded face readable in one frame. Games: Ghost of
  Tsushima. three: write a downsampled pyramid and a 3D-texture grid
  (`GL` or `WGPU+fb`). Cost: cheap to medium; phone a small grid
  (estimate). Fails as: halos at the skyline; an over-processed "HDR
  photo" look. Source: Wronski, "Exposure Fusion: Local Tonemapping for
  Real-time Rendering":
  https://bartwronski.com/2022/02/28/exposure-fusion-local-tonemapping-for-real-time-rendering/
- **Rung 4: bloom as a lens, flares, grain and dither.**
  Energy-conserving bloom from a downsample chain and tent upsample
  mixed at a few percent with no threshold (Call of Duty: Advanced
  Warfare; tap counts unverified); ghosts from bright points; grain near
  1.5%; blue-noise dither before 8-bit output. Gain: light glowing as
  through glass; no banding in skies and fog. Games: Call of Duty:
  Advanced Warfare; INSIDE. three: `bloom()` (`_nMips`), `lensflare()`,
  `lensDirt()`, `film()`, `chromaticAberration()` (`WGPU+fb`);
  `UnrealBloomPass`, `FilmPass` (`GL`); dither written. Cost: cheap;
  phones ship 2 bloom mips (Bruno). Fails as: everything glowing;
  visible grain on a phone. Source: Jimenez, Advances 2014:
  https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/
  ; Gjøl, "Banding in Games": https://loopit.dk/banding_in_games.pdf
- **Rung 5: wide colour and HDR output.** Grade wide, output above SDR
  white on HDR displays. Gain: suns and neon truly brighter than paper.
  Games: PS5 titles with HDR. three: `WebGPURenderer` with
  `outputType: HalfFloatType` configures the canvas
  `toneMapping: { mode: 'extended' }` (read in `WebGPUBackend.js`);
  Chrome ships the mode; Safari's state is in WebKit bug 272702 and is
  unverified for iOS 26; no HDR canvas on `GL`. Cost: free. Fails as:
  washed-out SDR fallback; clipped highlights. Source: "What's New in
  WebGPU (Chrome 129)":
  https://developer.chrome.com/blog/new-in-webgpu-129
- **Top rung for a browser today:** desktop: clamped histogram exposure,
  a bilateral-grid local tone map, AgX or a custom curve with per-key
  white balance and grade, lens-like bloom with dirt, grain and dither,
  HDR canvas on Chrome.
- **Phone rung:** per-key exposure with slow adaptation from a
  downsampled average, a fixed curve, 2 to 3 bloom mips, dither
  (estimate).

## 17. Camera and lens

- **Rung 1: collision and framing.** A sphere cast from the hero to the
  camera that pulls in smoothly and eases out, look-ahead, a horizon off
  the middle, a fight frame holding hero and target, dither fade of
  blockers. Gain: zero frames inside walls; every paused frame has a
  subject. Games: God of War's zone cameras; Epic's dynamic third-person
  camera (*games* Part 2). three: a raycast or three-mesh-bvh
  `shapecast`; dither fade per example `webgpu_tsl_occlusion_dither`.
  Cost: cheap. Fails as: pops when the cast hits; fighting the player's
  input. Source: John Nesky, "50 Camera Mistakes", GDC 2014:
  https://gdcvault.com/play/1020460/50-Camera
- **Rung 2: depth of field with real bokeh.** Circle of confusion from a
  physical lens model; near and far fields split, gathered at half
  resolution with a disc or hexagon kernel, the near field dilated so it
  blurs over sharp edges. Gain: cinematic close-ups and photo-mode
  frames with round, bright bokeh. Games: Call of Duty: Advanced
  Warfare; Doom 2016 (half-resolution bokeh, Courrèges). three: `dof()`
  in `DepthOfFieldNode` (`WGPU+fb`, after Doom 2016); `BokehPass`
  (`GL`). Cost: medium to heavy; phone only in cutscenes and photo mode
  (Bruno turns DoF off on phones, *eco* §2.8). Fails as: sharp halos
  around blurred foreground; bleeding of sharp subjects into the blur.
  Source: Jimenez 2014:
  https://www.iryoku.com/next-generation-post-processing-in-call-of-duty-advanced-warfare/
- **Rung 3: per-object and camera motion blur.** A velocity buffer, tile
  max-velocity and neighbour max, then a gather along velocity with
  depth-aware weights. Gain: weapon swings and fast turns with weight;
  30 fps-feeling smoothness at
  60. Games: Call of Duty; Uncharted. three: `velocity` MRT plus
      `motionBlur( input, velocity, 16 )` (`WGPU+fb`). Cost: medium
      (estimate); phone: off or 8 samples on hits only (estimate). Fails
      as: blur that smears the HUD-like reticle or the static background
      under a moving hero. Source: McGuire et al., "A Reconstruction
      Filter for Plausible Motion Blur":
      https://casual-effects.com/research/McGuire2012Blur/index.html
- **Rung 4: cinematic rails and photo mode.** Eased splines, letterbox,
  focal-length changes; a free camera with exposure, DoF, grade and
  time-of-day controls. Gain: directed reveals and boss entrances;
  shared screenshots. Games: Ghost of Tsushima, God of War (unverified).
  three: `CatmullRomCurve3` and a director in code. Cost: free. Fails
  as: rails fighting input; photo cameras clipping. Source: unverified
  (no primary source read).
- **Top rung for a browser today:** desktop: a composed spring camera
  with collision and occluder dither, gameplay motion blur, physical
  bokeh DoF for cutscenes and photo mode, directed rails.
- **Phone rung:** the same camera logic; DoF and motion blur only in
  cutscenes and photo mode (estimate).

## 18. World reaction

- **Rung 1: marks, trails, bending grass and ripples.** Pooled decals
  (`DecalGeometry`) for scorch, blood and cracks that fade over minutes;
  and a camera-centred interaction texture written by bodies (trample
  direction, footprint depth, water impulses) and read by grass, snow,
  sand and water. Gain: the player parts the meadow, leaves footprints
  in snow and rings in puddles. Games: Batman: Arkham Origins snow;
  Ghost of Tsushima grass (*games* Part 2); God of War vegetation
  interaction (Advances 2019). three: ping-pong render targets; `GL` and
  `WGPU+fb`. Cost: cheap; phone holds it. Fails as: trails that end at
  the texture edge; grass that never springs back. Source: Batman snow,
  GDC 2014:
  https://www.gdcvault.com/play/1020177/Deformable-Snow-Rendering-in-Batman
- **Rung 2: breakables, cloth and banners in wind.** Pre-fractured props
  swapped for rigid pieces on hit; banners and awnings as XPBD cloth fed
  by the shared wind field. Gain: a world that reacts physically. Games:
  Rainbow Six Siege; Crimson Desert banners (*games* §7). three:
  `ConvexObjectBreaker`, Rapier, an XPBD solver (area 12). Cost: medium
  (estimate). Fails as: pieces that vanish instantly; cloth tunnelling.
  Source: Rainbow Six destruction, GDC 2016:
  https://www.gdcvault.com/play/1023003/The-Art-of-Destruction-in
- **Rung 3: dynamic weather with accumulation and drying.** Global
  wetness, puddle, snow and dust levels that rise and fall over minutes;
  every material reads them (rung 4 of area 11); puddles fill in low
  spots from a height-derived mask; rain falls in several depth layers,
  splashes on surfaces and streaks down walls; snow gathers on up-facing
  surfaces by world normal and occlusion; wind rises before a storm.
  Gain: toggling weather changes every system on screen. Games: The
  Witcher 3 (wind before storms); Crimson Desert (wet NPCs); Breath of
  the Wild's 1,440 weather and time combinations (*games* §2, §4, §7).
  three: global uniforms read by every patched material; rain as
  instanced streaks near the camera plus distant rain cylinders. Cost:
  cheap; phone holds it. Fails as: wet ground under roofs (use the
  sky-visibility bake as an occlusion mask); snow on ceilings. Source:
  Lagarde, dynamic rain:
  https://seblagarde.wordpress.com/2013/01/03/water-drop-2b-dynamic-rain-and-its-effects/
- **Top rung for a browser today:** desktop: one interaction texture
  driving grass, snow, sand and water; pooled decals; pre-fractured
  breakables; XPBD banners; time-varying wetness, puddles and snow with
  sky-visibility masks; storm wind.
- **Phone rung:** the same, with fewer simulated cloths and smaller
  interaction textures (estimate).

## 19. Interface and presentation

- **Rung 1: a minimal, contextual HUD.** Elements appear when needed and
  fade when full or out of combat; one accent colour; one type family.
  Gain: the world fills the screen. Games: Breath of the Wild; Persona
  5's single accent (*games* Part 2). three: DOM or a canvas overlay.
  Cost: free. Fails as: corners full of meters. Source: Breath of the
  Wild UI talk notes:
  https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399
- **Rung 2: shader-drawn interface and motion design.** Interface
  elements drawn as signed distance fields or multi-channel SDF text, so
  they stay crisp at any pixel density and can animate (fills, glints,
  dissolves) with eased timing. Gain: a HUD that feels made of the
  world's materials and moves with intent. Games: Destiny's interface
  (GDC 2016, *games* Part 2). three: SDF text via msdfgen atlases and a
  custom material; `GL` and `WGPU+fb`. Cost: cheap. Fails as: blurry
  text when SDF range is too small; over-animated menus. Source: Chris
  Green (Valve), "Improved Alpha-Tested Magnification":
  https://steamcdn-a.akamaihd.net/apps/valve/2007/SIGGRAPH2007_AlphaTestedMagnification.pdf
  ; msdfgen: https://github.com/Chlumsky/msdfgen
- **Rung 3: diegetic and world-space markers.** Health on the
  character's back, markers that sit in the world with distance-based
  scale and occlusion fade, clamped to screen edges when off-screen.
  Gain: information that belongs to the place. Games: Dead Space
  (unverified as a primary source). three: sprites or meshes in a
  separate scene rendered after tone mapping; `GL` and `WGPU+fb`. Cost:
  cheap. Fails as: markers that jitter (snap to pixels after TAA).
  Source: "The Rise of Diegetic UI" (Game Developer):
  https://www.gamedeveloper.com/design/the-rise-of-diegetic-ui
- **Rung 4: loading, streaming with no pop, title and transitions.**
  Compile every pipeline behind the loading screen (`compileAsync`),
  stream by distance with hysteresis, fade new content in by dither, use
  a hero frame as the loading image, cross-fade or wipe between scenes.
  Gain: the first ten seconds look like the best frame; nothing pops
  after the fade. Games: Marvel's Spider-Man (Insomniac's streaming, GDC
  2019); Guild Wars 2 loading paintings (*games* §5). three:
  `renderer.compileAsync()`; `TransitionNode` (`WGPU+fb`);
  `RenderTransitionPass` (`GL`). Cost: load-time. Fails as:
  shader-compile hitches on the first spell; pop-in after the fade.
  Source: Elan Ruskin, "Marvel's Spider-Man: A Technical Postmortem",
  GDC 2019: https://gdcvault.com/play/1026496
- **Top rung for a browser today:** a quiet contextual SDF HUD,
  occlusion-faded world markers, every shader warmed behind a hero-frame
  loader, dithered fade-in of streamed content.
- **Phone rung:** the same, inside the safe areas of the 402 × 874
  portrait frame.

## 20. Performance engineering that makes the top rungs fit

- **Rung 1: tiers, measurement and dynamic resolution.** One code path
  with a phone tier and a desktop tier, each a list of passes and sizes,
  with GPU time per pass measured; render scale from smoothed GPU or
  frame time with a floor near 0.6, reconstructed by TAAU (area 15).
  Gain: the top rungs ship on desktop without sinking the phone; a held
  frame rate. Games: Bruno's `Quality.js` (*eco* §4.1); Breath of the
  Wild; Call of Duty. three: the Inspector and `timestamp-query` give
  per-pass GPU time on iOS under `WGPU`, none under `GL` (*eco* §5.4);
  `setResolutionScale`, `taau()`. Cost: saves time. Fails as: tuning by
  guesswork; visible pumping. Source: Unreal, "Dynamic Resolution":
  https://dev.epicgames.com/documentation/en-us/unreal-engine/dynamic-resolution-in-unreal-engine
- **Rung 2: half-resolution passes with depth-aware upsampling.** AO,
  SSGI, SSR, volumetrics, godrays and particles at half or quarter
  resolution, upsampled with depth and normal weights (joint bilateral).
  Gain: the expensive effects at a quarter of their cost with clean
  edges. Games: Genshin's half-resolution HBAO; Elden Ring's
  half-resolution SSAO (*games* §1, §3). three: `resolutionScale` on
  GTAO, SSGI, SSR, SSS nodes; `depthAwareBlend()`, `bilateralBlur()`
  (`WGPU+fb`). Cost: saves time. Fails as: halos at depth edges with a
  plain bilinear upsample. Source: three's `GodraysNode` docs (bilateral
  blur plus depth-aware blend) and the Ghost of Tsushima froxel pipeline
  (Patry 2021).
- **Rung 3: temporal amortisation.** Spread work over frames: far shadow
  cascades in round robin, one reflection probe relit per frame, clouds
  updated in 4 × 4 blocks, probe grid slices rebaked per frame, GTAO and
  SSGI one slice per frame with history. Gain: console-tier effects at a
  fraction of their per-frame cost. Games: Genshin (cascades), Ghost of
  Tsushima (probes), Horizon (clouds). three:
  `shadow.autoUpdate = false` plus `needsUpdate`; temporal options on
  the nodes; TRAA history. Cost: saves time. Fails as: lag visible when
  the sun or camera moves fast (raise rates on change). Source: Patry
  2021:
  https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html
- **Rung 4: pass merging on tile-based phone GPUs.** On Apple and Mali
  GPUs every full-screen pass that stores to memory and loads back costs
  bandwidth; fold post effects into one or two shaders (tone map, grade,
  bloom composite, vignette, grain and dither in one), keep MSAA resolve
  in tile memory, use RG11B10 or half float, avoid depth-buffer reads
  where a varying will do. WebGPU has no subpasses, so merging means
  writing fewer, fatter shaders. Gain: the phone frame fits. Games:
  HypeHype ("Mobile Rendering Architecture", Advances 2023). three:
  `RenderPipeline` composes nodes into the fewest passes when written as
  one graph; `setEffects()` on `GL` runs one chain on half float. Cost:
  saves time; Ultra-Water's author says phone cost is "mostly the number
  of render passes" (*eco* §5.1). Fails as: a dozen tiny passes each
  costing a full frame of bandwidth. Source: Sebastian Aaltonen,
  Advances 2023: https://advances.realtimerendering.com/s2023/index.html
  ; Apple TBDR:
  https://developer.apple.com/documentation/metal/tailor-your-apps-for-apple-gpus-and-tile-based-deferred-rendering
- **Rung 5: culling, draw-call budgets and memory.** Frustum and
  occlusion culling (area 10), one draw per kind, `BatchedMesh` merges,
  render bundles for static scenery on WebGPU, texture arrays and KTX2,
  and a memory ceiling below iOS's tab kill near 2,147 MB. Gain: dense
  scenes that hold 60 fps. Games: all; Tencent's adaptive LOD pipeline
  for mobile (Advances 2024). three: `BundleGroup` and
  `webgpu_performance_renderbundle` (`WGPU`), `BatchedMesh`,
  `KTX2Loader`. Cost: saves time. Fails as: `WebGPURenderer`'s per-draw
  CPU cost (about 2× `WebGLRenderer`, issue
  #30560) eating the frame on scenes with thousands of meshes. Source: three issue 30560:
  https://github.com/mrdoob/three.js/issues/30560
- **Top rung for a browser today:** a measured tier system with GPU
  timings, TAAU-backed dynamic resolution, every heavy effect at half
  resolution with depth-aware upsampling and temporal accumulation,
  amortised updates, one fused post shader, render bundles and batching
  under a draw budget.
- **Phone rung:** the same machinery with a tighter list: under about
  200 draws, about 700k triangles, one fused post pass, half-float
  targets, MSAA in tile memory or TAAU at 0.6 to 0.75 (manual §3
  numbers; the rest estimate).

## The renderer question

What the installed 0.187.0 says, read from its source:

- **Only on `WebGPURenderer` with the WebGPU backend:** `vxgi()` and
  `VXGIVolume` ("can only be used with `WebGPURenderer` and a WebGPU
  backend"), `MeshletDrawingPipeline` and
  `VisibilityBufferDrawingPipeline` (compute culling and software
  raster), anything using `.compute()` and storage buffers: compute
  particles, compute cloth, froxel volumetric fog written in compute,
  GPU culling, the histogram for auto exposure, FFT in compute. Also
  per-pass GPU timing on iOS (`timestamp-query`) and HDR canvas output
  (`toneMapping: 'extended'` when `outputType` is half float).
- **On `WebGPURenderer` with either backend (the WebGL2 fallback
  included):** `traa()`, `taau()`, `ao()` GTAO, `ssgi()`, `ssr()` with
  `temporalReproject()` and `recurrentDenoise()`, `sss()` contact
  shadows, `godrays()`, `dof()`, `motionBlur()`, `bloom()`,
  `lensflare()`, `lensDirt()`, `oitPass()` (MSAA only on WebGPU),
  `softParticles()`, `LightProbeGrid`, `LightMapper`,
  `ClusteredLighting` (WebGL2 fallback since r187), `SunLightNode`,
  `CSMShadowNode`, `TileShadowNode`, `MeshSSSNodeMaterial`,
  `VolumeNodeMaterial`, `RaymarchingBox`,
  `exponentialHeightFogFactor()`, custom `shadow.filterNode`, and the
  generators (`TerrainGenerator`, `ForestGenerator`, `TreeGenerator`).
  The post nodes among them are fragment passes with no backend check
  (*eco* §1.3, inferred from source).
- **On the old `WebGLRenderer`:** `SunLight`, `CSM`,
  `LightProbeGridWebGL`, `ProgressiveLightMap`, `Sky`, `Water`,
  `Water2.js`, `Reflector`, `Refractor`, the physical material with
  every lobe, `BatchedMesh`, `setEffects()` on a half-float buffer, and
  the `postprocessing/` passes (`GTAOPass`, `SAOPass`, `SSRPass` of the
  old design, `UnrealBloomPass`, `BokehPass`, `SMAAPass`, `FXAAPass`);
  plus N8AO, pmndrs/postprocessing, three-good-godrays, takram
  atmosphere and clouds, Ultra-Water and Spark. `WebGLNodesHandler` runs
  TSL materials here, but "no VSM, no MRT, no transmission, no WebGPU
  post stack" (its header).
- **What staying on `WebGLRenderer` gives up:** a maintained
  motion-vector TAA and TAAU (none exists for it, *eco* §2.1),
  stochastic SSR with a denoiser, SSGI, compute (froxel fog, GPU
  particles, culling, meshlets), GPU timers on iOS, HDR output. The team
  must hand-write TAA with velocity for skinned and wind-deformed
  meshes, SSR and SSGI (porting the node files), weeks of work each
  (manual §4.1 cites Nacre as proof it can be done).
- **What moving to `WebGPURenderer` costs:** the manual page still calls
  it "experimental"; CPU per draw is about 2× `WebGLRenderer` on
  many-mesh scenes on both backends (4,000 meshes: 4.5 ms against 9.7
  ms, first frame 32 ms against 167 ms, r183 on a desktop; issue #30560
  open), so batching and instancing become mandatory; `ShaderMaterial`,
  `RawShaderMaterial`, `onBeforeCompile` and `EffectComposer` do not
  work, so every custom shader is ported to node materials; init is
  async; a WebKit compute-queue hang (311598) is still open (*eco* §1.3,
  §1.4). The engine's renderer says "No TSL, no WebGPURenderer" and
  rooms are ported back into it (manual §4.1), so the engine's move is
  Jake's decision. A clean room chooses by the phone measurement in
  manual §4.1 and records that its port back needs that rule lifted.
- **Recommendation for a remaster whose goal is the maximum look:**
  build the desktop tier on `WebGPURenderer` with the WebGPU backend,
  because the top rungs of six areas (temporal reconstruction,
  screen-space bounce, stochastic reflections, froxel fog, GPU
  particles, meshlets) exist only there or exist there ready-made; keep
  the phone tier on the same renderer only if it measures 60 fps, else
  fall back to its WebGL2 backend with the compute rungs switched off.
  Manual §4.1 turns this into one measurement on the phone, taken in the
  first room. The main risk is CPU per draw on the phone: a scene that
  runs 184 draws on `WebGLRenderer` may lose its margin at 2× per-draw
  cost.
- **What to measure on the phone to confirm it:** on one room's worst
  view, the same scene on `WebGLRenderer` and on `WebGPURenderer`
  (WebGPU backend): CPU frame time per draw at 100, 200 and 400 draws;
  GPU time per pass via `timestamp-query`; time to first frame and
  first-spell hitch after `compileAsync()`; a five-minute thermal run at
  60 fps; memory against the 2,147 MB kill; and whether TAAU at 0.67
  scale plus GTAO at half resolution fits under 16.6 ms with a 2 ms
  margin.

## A "maximum tier" frame, pass by pass

Desktop, `WebGPURenderer` on the WebGPU backend, output 2560 × 1440,
internal scale 0.67 to 1.0 by dynamic resolution. Formats: RG11B10 or
RGBA16F for light, RGBA8 for material data.

1. Compute: particles, interaction texture (trails, trample, ripples),
   wind field, FFT ocean (3 × 256² RGBA16F), GPU culling and meshlet LOD
   into indirect draw arguments.
2. Shadow maps: sun cascades 3 to 4 at 2048² depth (far cascades cached,
   one refreshed per frame), 2 to 4 local-light maps from a 4096² atlas,
   character capsule list (uniforms).
3. Sky and atmosphere LUTs: sky-view 2D (about 192 × 108 RGBA16F) and
   aerial-perspective 3D (about 32³ RGBA16F) per frame; transmittance
   and multi-scattering only when the sun key changes.
4. Clouds: ray march at quarter resolution into RGBA16F, one of 16
   pixels per frame, reprojected history; cloud shadow map 512² from the
   same density.
5. Froxel volume: density and lighting injection into about 160 × 90 ×
   64 RGBA16F with sun shadows and nearest lights, temporal blend,
   front-to-back integration.
6. Depth prepass and main geometry pass at internal resolution: MRT of
   lit colour (RGBA16F; indirect from the relit probe grid and
   lightmaps), octahedral normals (RG16F), velocity (RG16F, skinned and
   wind-bent included), material F0, roughness and metalness (RGBA8),
   emissive (RG11B10); depth 32F.
7. Hierarchical depth mip chain (R32F) for culling and screen traces.
8. GTAO with bent normals at half resolution (RGBA8), denoised and
   temporally accumulated.
9. SSGI at half resolution (RG11B10), temporal; added to indirect only,
   multiplied by AO.
10. Contact shadows (`sss()`) at half resolution (R8), applied to the
    sun term.
11. Stochastic SSR at half resolution (RGBA16F with ray length),
    temporal reprojection, recurrent denoise, blended with relit
    box-projected probes by confidence, with specular occlusion.
12. Deferred-style composite: sun term with PCSS near cascade, indirect,
    reflections, fog from the froxel volume and aerial perspective,
    clouds and sky behind.
13. Transparent and particle pass: water with refraction (scene-colour
    copy), soft six-way smoke lit from the froxel volume, ribbons and
    distortion; order-independent where needed (`oitPass()`).
14. Temporal upscale (`taau()`) to output resolution with a reactive
    mask for particles; `sharpen()`.
15. Depth of field (cutscenes and photo mode) at half resolution, then
    motion blur (16 samples).
16. Luminance histogram (compute, 64 bins) and bilateral-grid local tone
    map (64 × 32 × 64).
17. Bloom mip chain (5 to 6 levels, RG11B10), lens flare ghosts and lens
    dirt.
18. One fused final shader: exposure, local tone map, tone curve, white
    balance and grade, bloom composite, chromatic fringe, vignette,
    grain, blue-noise dither, output in HDR (`extended`) or sRGB.
19. Interface: world-space markers and SDF HUD drawn after tone mapping
    at native resolution.

Phone tier, iPhone 17 Pro portrait 402 × 874 points at about 2× pixel
density, internal scale 0.6 to 0.75 (all estimates until measured):

1. CPU or small GPU work: interaction texture (256² to 512²), two FFT
   cascades at 128² or Gerstner waves in the vertex shader, particles in
   the low thousands.
2. Shadow maps: `SunLight` two cascades at 1024², far one refreshed
   every 2 to 4 frames; no local-light shadows, or one.
3. Sky: the same LUT atmosphere at reduced sizes; clouds as flow-mapped
   domes; cloud shadows from scrolling noise.
4. Main pass at internal resolution, MSAA 4× in tile memory or TAAU
   input with velocity: lit colour in RG11B10 or RGBA16F with baked
   probe grid and lightmaps, capsule shadows and occlusion, analytic
   height fog and aerial perspective in the material.
5. Optional, only if measured: GTAO at half resolution with one slice,
   folded into the indirect term next frame.
6. Transparents: water with depth colour and planar reflection at 0.35
   scale only when it fills the frame; soft six-way smoke at half
   resolution.
7. Temporal upscale (`taau()`) if on `WebGPURenderer`, else MSAA
   resolve.
8. Bloom with 2 to 3 mips at quarter resolution.
9. One fused final shader: exposure with slow adaptation, tone curve,
   grade, bloom composite, vignette, dither.
10. Interface at native resolution.
