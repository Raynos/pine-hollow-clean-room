# How to make a three.js world look top tier

> **State:** this room's copy, made at `fe7c0daa` of its source. Never
> edit it here; when it is wrong, say what failed in `NEXT.md`.
> This room's starting point is `docs/REMASTER.md`; the notes it
> cites are beside it in `docs/reference/`.

The bar, Jake, 2026-11-11: *"feel like a real PS5 game polished, 60 fps
running full feature, full graphics quality in the browser."* Each
room keeps its own art style (its `docs/LOOK.md`); this file is
technique, not a look. Target: three.js 0.187, `WebGPURenderer` with
its WebGL2 path, desktop and an iPhone 17 Pro at 60 fps.

## How to read this

1. Read **the ten laws** below.
2. Find a section with `grep -n '^## \|^### ' <this file>` and read it
   by offset. Cite entries by § number, never by line.
3. Before an area's first commit, read **that area's section whole**,
   then add one line per technique to the receipt at the top of
   `docs/LOOK.md`: `§2.8 | API | starting values`. No receipt, no
   build. A target image or review list never stands in for one.
4. Every look commit names its entry: `look(§6.10): …`, or
   `look(no entry): …`.
5. A lane brief names its entries by § and pastes only the laws and
   those entries' *Values* and *Trap* lines, never a whole section.
   Engine lanes that change what is drawn, culled or seen get theirs
   too (§11.3).
6. For depth, an entry's *Source* line points into `reference/`.

Status words: **proven** (built, kept, and a blind critic agreed it
helped), **built** (kept, not yet judged), **failed** (a failed value
is always marked "failed" beside it), **untried** (API and cost only).

## The ten laws

1. **Shape lives in the mesh; shaders do light and material.** A tilted
   normal casts no shadow and changes no silhouette. Ledges, outcrops,
   far peaks and rubble are geometry.
2. **Fix the function, not the dressing.** A fault named twice is a
   cause in code: before a third fix, open a debug view (normals,
   light only, masks) and find it.
3. **Light first, colour last, and never to a painting's RGB.** Set
   the key, the sky and the fill as physical light; grade once at the
   end. Never match a frame's colour, fog or exposure to a generated
   target (§11.9): it swings with every new picture.
4. **Construct, don't hope noise finds a shape.** Build clouds as lobes
   on a level base, lit by thickness. Value noise and hashed grids show
   their lattice; warp the domain first.
5. **Detail must be several pixels at the distance you ship.** Below a
   pixel at the game's cameras it moves nothing.
6. **Know your lever, and count the shadow pass apart.** On
   `WebGPURenderer` it is draw count: about 7 µs of processor time a
   draw, against about 3 µs on WebGL. On WebGL with dense instanced
   grass or forest it is triangles, and the sun's cascades can draw
   half of them. Count draws and triangles per pass at the worst view
   before choosing a cut.
7. **Bake what does not move.** Lamp pools, sky visibility and vertex
   AO are bakes. Spend the frame on what moves.
8. **One atmosphere for everything.** Fog, aerial perspective, sky and
   the far land read one function. A storm as one colour mixed into
   all of it is mud.
9. **Emitters are lamps, not neon.** Bloom tight and high (threshold
   1.15, strength 0.22 at a sunset exposure); bounded emitter colours;
   a brightest point in every frame. In a bright, low-contrast picture
   a sunlit wall reaches a flame's value: mark the emitters (a mask or
   scene alpha) and bloom only what is marked (§10.5).
10. **Every tier shows every read.** Shoot the phone tier with every
    change. A headless browser has a mouse and picks the desktop tier
    even at 402×874: force `?tier=phone`, read before the world is
    built, and check the frame reports it.

## An entry

**Look** (what it buys), **API** (three.js 0.187, both renderers),
**Code** (proven and built entries), **Values**, **Cost** (draws,
triangles, ms), **Status**, **Trap**, **Source** (`reference/`).

## Index

1. [Render base, budget and the
   phone](#1-render-base-budget-and-the-phone)
2. [Light](#2-light)
3. [Atmosphere and sky](#3-atmosphere-and-sky)
4. [Surfaces](#4-surfaces)
5. [Form, terrain and far distance](#5-form-terrain-and-far-distance)
6. [Vegetation and water](#6-vegetation-and-water)
7. [Characters](#7-characters)
8. [Motion](#8-motion)
9. [Effects and camera](#9-effects-and-camera)
10. [The image, the HUD, a stylised look](#10-the-image-and-the-hud)
11. [Running a remaster](#11-running-a-remaster)

## 1. Render base, budget and the phone

The frame everything else sits on. The Western room shipped on
`WebGPURenderer`; The industrial town room stayed on `WebGLRenderer`.
Both paths are here.

### 1.1 `WebGPURenderer` with a node post chain

- **API**: `THREE.WebGPURenderer` from `three/webgpu` (`forceWebGL` for
  its WebGL2 path), `await renderer.init()`; `THREE.RenderPipeline` with
  a TSL `outputNode`; `pass`, `mrt`, `ao`, `traa`, `bloom`, `fxaa` from
  `three/tsl` and `three/addons/tsl/display/`. Aerial perspective
  everywhere:
  `scene.fogNode = Fn(() => vec4(mix(output.rgb, f.rgb, f.a), output.a))()`
  with `f = fogAmount(positionWorld, cameraPosition)`.
- **Values**: `toneMapping = NoToneMapping`, tone map once at the end
  of the graph; `antialias: false` (AA is TRAA or MSAA in the pass);
  `bloom(hdr, 0.22, 0.7, 1.15)`; desktop `ClusteredLighting(256, 32,
  24, 32)`. AO and TRAA: sections 2 and 10.
- **Cost / status**: 944 draws 9.0 ms CPU vs 3.3 ms on WebGL; after
  1.4, 2.7 to 3.6 ms, 60 fps desktop; no phone timing. Proven.
- **Trap**: a draw costs 2 to 3× the CPU of WebGL. Plan the draw count
  before the effects: four cascades redrawn each frame with a depth
  prepass gave 4,810 draws and 27 ms.
- **Source**: `reference/threejs-ecosystem.md` §1.5;
  `reference/max-ladders.md` §20.

### 1.2 Two tiers chosen once

- **Look**: the phone keeps the six reads (light, scale, air, weight,
  no breaks, choice) with fewer passes.
- **API**: one plain config object every system reads, picked by
  `?tier=` or else `isTouch && min(innerWidth, innerHeight) < 600`;
  `pass()` with `samples` for MSAA on the phone.
- **Values**: `maxDpr` 2. Cascades as radius/size/every-n/bias/
  normalBias: phone 40 m/2048/2/-0.0004/0.06, zone 2048/once/-0.0006/
  0.6; desktop 24 m/2048/1/-0.0003/0.04, 100 m/2048/5/-0.0004/0.14,
  zone 4096/once/-0.0006/0.45.

| Setting       | Phone                 | Desktop                     |
|---------------|-----------------------|-----------------------------|
| Screen passes | none                  | one (MRT normal, velocity)  |
| AA            | MSAA 4, then FXAA     | TRAA                        |
| Point lights  | 12 + baked pool map   | 48, clustered               |
| GTAO, shafts  | off                   | on                          |
| Far rock      | simplified 0.15/0.3 m | full                        |

- **Cost / status**: worst lens phone (402×874, dpr 2) 299 draws /
  1.02M triangles, desktop 412 / 1.65M; ceilings phone 314 / 1.075M,
  desktop 600 / 2.65M. Proven on desktop only. Jake's iPhone 17 Pro on
  WebGL: 58 to 60 fps at 671k triangles, 184 draws.
- **Trap**: the phone is a second picture with no GTAO contact shadow
  (§2.4). Guard every MRT output with the tier (a `normal` target the
  phone lacks drew no rock), and shoot it with every change.
- **Trap**: headless browsers are not touch, and grass and draw
  distance are fixed at build. Read `?tier=` before the world is
  built, and pass it from every shot script.
- **Trap**: a lane never raises the phone ceiling above the iPhone
  reading (671k, 184). Run the check, hub interiors included, with
  every look commit (§11.2).

### 1.3 Materials as node materials

- **Look**: one lit material, so light, fog and shadow (sections 2 to
  5) behave the same on everything.
- **API**: `MeshStandardNodeMaterial` with `colorNode`,
  `roughnessNode`, `emissiveNode`, `positionNode` (wind), `maskNode`;
  `uniform(...).onRenderUpdate(...)` for per-frame game values. Keep
  the old factory API (`litBase.make = litNode`) and its `m.uniforms`
  so game code still writes tint, flash and opacity. WebGL path:
  `MeshStandardMaterial` with named `onBeforeCompile` patches.
- **Cost / status**: none beyond 1.1. Proven (whole game, 30 min).
- **Trap**: a `toVar()` set in `colorNode` reads zero in
  `emissiveNode` or `metalnessNode`. Compute shared values in a plain
  `Fn` and call it from each node.
- **Source**: `reference/threejs-ecosystem.md` §1.

### 1.4 Fewer draws: blocks, a phone LOD, bone-sphere culling

- **API**: static pieces merged into 100 m and 200 m blocks, each one
  index range past 75 m and 150 m; three's bundled `MeshoptSimplifier`
  for the phone's far rock, `S.simplify(idx, pos, 3, 0, err,
  ['LockBorder', 'ErrorAbsolute'])` then `setIndex`; a sphere round a
  skinned body's bones for culling.
- **Values**: blocks at 100 and 200 m (600 m gained nothing); simplify
  error 0.15 m past 75 m, 0.3 m past 150 m, borders locked.
- **Cost / status**: desktop 1,179 → 601 draws, triangles ×1.41; phone
  over 19 lenses 6,534 → 4,240 draws, 31.26M → 10.25M. Proven.
- **Trap**: a whole block draws even half off screen, so draws halve
  and triangles rise. Right on WebGPU; on WebGL, measure.
- **Trap**: call `updateWorldMatrix(true, false)` before taking a cull
  sphere, or it sits at the origin and the object never draws.
- **Trap**: `frustumCulled = false` draws an `InstancedMesh` whole in
  every pass and cascade, and never culls a skinned rig (1.4b).
- **Source**: `reference/max-ladders.md` §20.

### 1.4b Per-instance and per-cascade culling on WebGL

- **API**: plain `InstancedMesh`. Each frame write matrices ordered
  [in view | casters whose shadow reaches the view | rest] and set
  `mesh.count` to the prefix a pass needs; rewrite only on a change.
  Per-cascade shadow copies on layer 30, drawn by `SunLight` (§2.1).
  Caster test: clip the segment from the centre `SHADOW_RUN` along the
  light by the 8 view planes pushed out by r; it casts if any survives.
- **Values**: spheres grown 1.5 m for sway; `SHADOW_RUN` 500 m; tall
  trees in 8 height bands; rigs by the rest sphere grown by half plus
  1.5 m (§7.10); fur thinned past 35 m (§7.12).
- **Cost / status**: first frame desktop 767 / 4.53M → 339 / 1.90M,
  phone tier (in a desktop browser) 576 / 3.50M → 300 / 1.25M. Per
  cut: batches −1.60M triangles, rig spheres −310k, per-cascade sweep
  −130k, height bands −211k on the phone tier. Built; pixels unchanged.
- **Trap**: cascade slices come from private
  `SunLightShadow._cascadeData`; pin the three version. Give each cut a
  `?nocull=<cut>` switch to measure it.

### 1.4c `BatchedMesh` per material, and terrain that slides between levels

- **API**: one `THREE.BatchedMesh` per material, filled with 24 m
  chunks of static dressing, each culled in view and per cascade.
  Terrain: 60 m chunks at full and half density in one `BatchedMesh`;
  from 120 to 160 m the vertex shader slides full-density vertices onto
  the half surface; 0.6 m skirt.
- **Cost / status**: town 610 / 2.35M → 555 / 2.09M; sites 555 → 361
  draws; terrain 26 draws / 157k → 1 / 60k. Built; pixels unchanged.
- **Trap**: far figures stand on the collider, up to 86.5 cm off the
  drawn ground. Offset them, render only, by the same three morphed
  vertices the shader reads (error at 200 m: ±0.87 m → 4 µm).

### 1.5 Warm-up that compiles what the frame uses

- **API**: override `renderer.compileAsync`. three's version compiles
  for the canvas, which a `RenderPipeline` frame never draws to, so the
  first frame still stalls. WebGPU: `async () => { this.adopt();
  this.pipeline.render(); }`. WebGL: `compileAsync` into the pass's
  own target, the view-model scene with shadows off, then `render(0)`.
- **Cost / status**: WebGL first draw 3,025 → 38.5 ms; no frame over
  50 ms in the first 30 s. Proven (WebGPU), built (WebGL).
- **Trap**: HUD (327 ms), rigs (233 ms) and minimap stall too. Log
  peak ms and frames over 33 ms per phase, warm again behind every
  fade, and hold the loading screen until warm-up ends (§10.8).
- **Trap**: request the next frame first and guard each system; one
  throw stopped a loop for good.

### 1.6 Old `ShaderMaterial`s: a bridge, never a home

- **API**: `renderer.library.addMaterial(ShaderPort,
  'ShaderMaterial')`; `ShaderPort extends THREE.NodeMaterial`, and its
  `setup()` matches a `[phrase, port]` list on the GLSL. For a patched
  `MeshStandardMaterial`, `NodeLibrary.fromMaterial` copies its node
  slots across. `Points` need a real twin (§9.2).
- **Cost / status**: 41 of 59 material keys in 45 minutes. Proven as a
  bridge, failed as a home: new effects kept landing as dead GLSL.
- **Trap**: an unmatched shader silently draws nothing; make it an
  error. Port each effect to nodes and delete its GLSL in one commit.

### 1.7 Porting traps, from three rooms

- **Points are one pixel on WebGPU**: use instanced quads. Instanced
  counts are sized on first draw: hide spares at scale 0.
- **MRT blending**: `targets.setBlendMode('normal', new
  THREE.BlendMode(THREE.MaterialBlending))`, or dust overwrites
  normals and GTAO draws dark discs.
- **`positionLocal` on `InstancedMesh`** includes the instance matrix;
  use `positionGeometry`. Take wind phase from `instanceIndex`.
- **Reversed `smoothstep` edges are undefined**: write
  `1 - smoothstep(a, b, x)`; grep before any port.
- **`onBeforeCompile` never runs on WebGPU, silently**: patches,
  packed maps and `ShaderChunk` rewrites vanish. Each patch is a row.
- **`renderer.capabilities` throws**: use `getMaxAnisotropy()`.
  `info.render.calls` is a running total: read `drawCalls`. PMREM
  needs the node `PMREMGenerator` after `await init()`.
- **Sun shadow node**: subclass `SunShadowNode` and override
  `_setupCascades`; wrapping it fails ("No stack defined").
- **The spike leaves `tsc` errors**; fix before merge. Never
  `// @ts-nocheck` the base: missing TSL imports fail at runtime.
- **Far flat shading** from screen derivatives fails 30 km out on the
  phone; give the far mesh normals.
- **Freed CPU arrays** hand WebGPU empty buffers (538 chunks blank,
  page hung 100 s). Keep or rebuild them before porting.
- **Integer and float positions** share a program (keyed by name and
  size); give each type its own attribute name or material.
- **No RGB8 textures, no 2× MSAA**: keep RGBA copies, use 4 samples.

### 1.8 The WebGL path, when the port is not this session's

- **API**: `MeshStandardMaterial` with named `onBeforeCompile`
  patches; three's `EffectComposer` for post.
- **Order**: fix the data (1.7's last traps); turn every `.replace()`
  on a three chunk into a named GLSL function in one module (the port
  checklist); port lighting as a TSL `PhysicalLightingModel` subclass
  (untried); bridge hand-written materials with 1.6.
- **Cost / status**: the industrial town room's port: 18 to 22 sessions
  (123 programs, ~600 lines in lighting); its WebGPU CPU 2.0 vs 2.2 ms.
- **Trap**: size a port by what reaches into lighting. Replaces that
  map to node slots port in minutes; 24 replaces with one in lighting
  was 2 to 3 sessions. Run the spike (§11.4).
- **Trap**: a patch aimed at an already-replaced chunk does nothing.
  Make the helper throw on no match; prove each with a debug view.
  New shading goes only in the named module; count patches at the
  start and end of night in `NEXT.md`.

### 1.8b A room whose look is hand-written `ShaderMaterial`s

- **What worked** (the moss room, 25 shaders, own `Pass` chain): every
  new look term in one module as GLSL strings spliced first into the
  shared chunks (`shade()`, `applyFog()`), empty when off, so
  `?look=old` compiles byte for byte; diff the shader text to prove it.
  0 draws.
- **Porting**: renderer-free code (§2.8 bake, culling, governor) moves
  as is; write GLSL for TSL-only entries from their *Values*. Skip the
  spike past ~15 such shaders with no phone tonight; log a departure.

### 1.8c A frame-time governor that waits for the GPU

- **API**: frame-time EMA driving render scale, then grass share
  (`instanceCount`), then scale again; `fenceSync` after the last pass.
- **Values**: EMA weight 0.05, decided every 1.5 s. Over 21 ms: scale
  −0.1 to 0.8, then grass −0.125 to 0.5, then scale to 0.6. Under
  17.2 ms: back up by +0.05 and +0.0625. Alt: −0.08 after 1.25 s over
  19.5 ms, +0.13 after 0.35 s; floor 0.55 phone, 0.75 desktop.
- **Cost / status**: built in two rooms; never measured on a phone.
- **Trap**: resizing a busy buffer stalls 56 to 118 ms. Poll
  `clientWaitSync(fence, 0, 0)` every 4 ms; resize once it signals,
  within 250 ms. Shuffle grass at build so a share thins evenly.
- **Trap**: in a shared headless browser it reads others' load. Pin
  `?res=1` for every capture, critic and review.

### 1.8d Measuring cost honestly

- Desktop rAF sits at vsync (16.7 ms): every option "costs" the same.
- Report draws and triangles per pass (`drawCalls` on WebGPU), render
  ms as `render()` + `gl.finish()`, GPU ms from
  `EXT_disjoint_timer_query_webgl2`. Under 0.3 ms is noise. Label ms
  *desktop, capped* or *uncapped*. For post, count reads per pixel.
- Wrap `renderBufferDirect` and shadow `render` to attribute draws.
  Give each cut a `?nocull=<cut>` switch, so its saving is measured
  alone. Keep two scripts from the first night: one that shoots fixed
  views with counters, one that pixel-diffs two runs. Prove no picture
  change: fixed 60 Hz clock, seeded `Math.random`,
  frozen frame, pixel diff ×8, noise floor from two base runs.
- Never time frames while another lane shoots or builds.

### 1.9 Untried here

- **Phone measurement**: none yet. Say so in `NEXT.md`, label numbers
  "desktop viewport, `?tier=`"; the phone reading is Jake's (§11.2).
- **Canopy occlusion queries** (WebGL):
  `ANY_SAMPLES_PASSED_CONSERVATIVE` over 6 m cells, ~4% off a still
  frame, nothing while walking.

## 2. Light

### 2.1 Sun shadows in tiers, redrawn only when needed

- **API**: a `THREE.ShadowBaseNode` subclass holding several
  `DirectionalLight` shadow cameras, `shadow.autoUpdate = false`,
  `shadow.needsUpdate` on a cadence. Stock: `CSMShadowNode`, or the
  `SunLight` addon (three 0.187, both renderers); a forest room ships
  it with two cascades, phone 1024 px/70 m, desktop 2048/110 m.

```ts
// the Western room: snap the centre to whole texels in light space, no swim
const texel = (2 * r) / t.def.size;
_c.copy(centre).applyMatrix4(_oi);
_c.x = Math.round(_c.x / texel) * texel;
_c.y = Math.round(_c.y / texel) * texel;
```

- **Values**: desktop 24 m at 2048 every frame (bias -0.0003, normal
  0.04), 100 m at 2048 every 5th (-0.0004, 0.14), zone at 4096 once
  (-0.0006, 0.45); phone 40 m every 2nd, zone at 2048. Redraw a tier
  when the focus moves 22% of its radius; blend `smoothstep(0.84,
  0.98)`. Grazing banks: filter ×`mix(0.75, 2.1, graze)` plus 4 taps
  at 0.62 t, `graze = 1 - smoothstep(0.08, 0.5, N·L)`.
- **Cost / status**: 944 draws, 9.0 ms (four cascades: 4,810, 27 ms);
  proven.
- **Trap**: draw the zone map once only under a static sun; else
  redraw the far tier slowly. Cut a per-frame far cascade first.
- **Trap**: give discarding materials a `customDepthMaterial` and
  `customDistanceMaterial` with the same discard, or tips cast solid.
- **Source**: `reference/max-ladders.md` §1.

### 2.2 A near map that holds only near casters

- **API**: a `THREE.ShadowNode` subclass sharing the zone map's render
  target, sampling it at the receiver slid toward the sun.

```ts
setupRenderTarget(sh, builder) {  // the Western room
  return (this.pool.rt ??= super.setupRenderTarget(sh, builder));
}
setupShadowPosition({ context, material }) {
  const p = material.receivedShadowPositionNode
    || context.shadowPositionWorld || positionWorld;
  shadowPositionWorld.assign(this.slide ? this.slide(p) : p);
}
```

- **Values**: casters within 40 m sunward, 60 m behind; 2 m overlap.
- **Cost / status**: phone 392 → 311 draws, 2.59M → 1.26M triangles;
  proven (RMSE 0.008 to 0.018 against the full map).
- **Trap**: call `builder.addSequentialNode(this)` in `build()`, or
  `updateBefore` runs after the maps are drawn.

### 2.3 A lit side in cliff shade (the evening glow)

- **API**: in the shadow node's `setup`, where near maps say lit and
  far maps say shadowed, add part of the sun back:
  `lit += (1 - lit) * local * glow`.
- **Values**: glow (2.8, 3.0, 3.7) at a 14° sun; (1.05, 1.05, 2.15) was
  weak.
- **Cost / status**: none, it reads maps already drawn; proven.
- **Trap**: over 1 only at a low sun, or shade outshines sun. Needs 2.2.

### 2.4 Contact: GTAO, and a disc under every figure

- **API**: `ao()` from `three/addons/tsl/display/GTAONode.js` at half
  resolution, fed from the scene pass's MRT; one `InstancedMesh` of
  `CircleGeometry` discs. WebGL: `GTAOPass` or half-res obscurance.

```ts
const targets = mrt({ output, normal: veiledNormal(normalView), velocity });
targets.setBlendMode('normal', new THREE.BlendMode(THREE.MaterialBlending));
hdr = vec4(lit.rgb.mul(mix(occ, float(1),
  max(smoothstep(0.35, 1.6, luma).mul(0.75), nrm.a))), lit.a);
```

- **Values**: GTAO radius 1.2, thickness 1.5, temporal on. Disc radius
  `clamp(half * 1.3 + 0.2, 0.42, 1.8)` m, 0.78 under rock, gone by 2.5
  m up; 0.35 under open sky **failed**. Without GTAO, multiply the disc
  (`DstColor × src`): 0.62 open sky, 0.8 under hills, core `1 -
  smoothstep(0.04, 0.5, r)`. Under grass, pass the 8 nearest bodies
  (`uBodies[8]`) to grass and terrain, tint (0.4, 0.46, 0.62).
- **Cost / status**: 944 draws, 9.0 ms against 1,674 and 15.8 ms with a
  prepass; discs one draw. Proven on desktop; failed on the phone.
- **Trap**: feed GTAO the flat normal, not a tilted rock normal (soot on
  cliffs). Haze, dust and water write coverage into the normal's alpha.
- **Trap**: on WebGL with hand-written shaders, or on alpha-cut card
  forests, GTAO fails; use the disc or an ink line (§10.12, §10.1).
- **Trap**: use `positionGeometry` on instanced discs; pool records.
- **Source**: `reference/max-ladders.md` §3.

### 2.5 Fill light as a light, not a pile of terms

- **API**: a custom `THREE.Light` whose `AnalyticLightNode` adds to
  `builder.context.irradiance` (`registerNode`). Stock, untried:
  `HemisphereLight`, `LightProbe`, `LightProbeGrid`.

```ts
// the Western room: canyon fill, gated by baked sky visibility
const fillK = ground ? pow(float(1).sub(skyVis), 3).mul(30)
                     : pow(float(1).sub(skyVis), 1.5).mul(5.2);
```

- **Values**: sky (0.62, 0.41, 0.54), canyon fill (0.85, 0.66, 0.42),
  ambient ×1.8π. A meadow held on two numbers: sky `mix(ground, sky,
  up) * 1.55`, shade 40% toward grey, sun ×(0.99, 0.9, 0.74).
- **Cost / status**: proven, but eleven special cases swung the shade.
- **Trap**: law 3. Set the hero's light once, never frame by frame:
  shade floor `luma(sun) * 0.62 + luma(sky) * 0.6` × (0.70, 0.67,
  0.64), 45% of the night wash, mist cut 62% from 38 to 110 m.
- **Source**: `reference/max-ladders.md` §2.

### 2.6 Baked sky visibility: one switch for "underground"

- **API**: per-vertex hemisphere rays (vertex AO as `aoNode`) and a 3D
  grid of sky visibility read with `texture3D` as `skyVis`.
- **Values**: 10 rays out 15 m; 10 m cells. `skyVis` turns sun off,
  cave fill on, varnish off, exposure up.
- **Trap**: fade `skyVis` to 1 outside the grid (else a black tower).
  Cave fill: violet, from below and one side; warm makes mines orange.

### 2.6b Indoors: one eased switch

- **API**: one uniform `iw`, eased 0 → 1 under a roof, read by light
  rig, fog, weather and windows.
- **Values**: hemisphere ×(1 − 0.74 iw); sky toward (0.62, 0.5, 0.36);
  fill ×(1 − 0.8 iw); exposure ×(1 + 0.3 iw); rain, mist off, fog −75%.
- **Cost / status**: built, unjudged. Mask lamp bakes by room (2.8).

### 2.6c Characters in the dark: a fill that grows as the sky dims

- **Values**: `uCharLift = (1.0, 0.8, 0.58) × max(0, 1 − hemi) × 0.9`,
  × `0.6 + 0.4 · normal.y`; a belt lantern underground. Built.

### 2.7 Many lamps: a fixed pool, clustered

- **API**: fixed `THREE.PointLight`s assigned to the nearest lamps each
  frame; `renderer.lighting = new ClusteredLighting(256, 32, 24, 32)`.

```ts
p.intensity = 0.44 * (l.radius / 3) ** 2 * Math.PI * 2.2 * k  // the Western room
  * LAMP_GAIN * Math.pow(Math.max(l.radius, 2) / 2, LAMP_DECAY - 2);
```

- **Values**: 48 desktop, 12 phone; gain 2.4, decay 1.6 (2 burns the
  post); `k` fades from 100 to 150 m; flicker sines 11 and 23.7 rad/s.
- **Cost / status**: every slot used, not timed alone; proven.
- **Trap**: never add or remove lights (recompiles). No lamp shadows.

### 2.8 Fixed lamps baked into a map: zero draws

- **API**: a top-down `THREE.DataArrayTexture` baked on the CPU, read
  per fragment as irradiance.

```ts
const win = 1 - (d / r) ** 4;  // the Western room bake, d includes lamp height
const e = ((l.power * win * win) / Math.pow(Math.max(d, 1), l.decay)) * (hang / d);
// read: floor height in alpha, layers by height band
const near = float(1).div(dy.mul(dy).mul(0.012).add(1));
const facing = mix(0.4, 1, smoothstep(-0.7, 0.7, normalWorld.y));
```

- **Values**: 512² × 6 layers over 500 m, or 250² at 2 m × 4, half
  float; one hue per yard (`0xffb866`, `0xd6ecff`, `0x7fe3cf`,
  `0xffd49a`); a flood mast as three pools, radius 13, 9 m up. RGBA8:
  store `v / (1 + 0.25 v) * 127.5`; reach 12 m lamps, 15 fires, 40 a
  beacon. Per-vertex form: an `aLampLit` attribute.
- **Cost / status**: no draws, no programs; proven.
- **Trap**: keep pools narrower than twice their height; warm pools
  against a blue moon. A 40 m pool on night grass goes chartreuse.
- **Trap**: the map has no walls: mask or bake per room. Bake each prop
  at placement, in world space, or it draws black underground.

### 2.9 The sun desaturated, the colour put in the sky

- **Values**: the sun (5.4, 3.0, 1.25) lerped 35% toward its own grey
  (luma 0.3/0.5/0.2); pale albedos drawn in above luma 0.3 by
  `1 / ((pale - 0.3) * 2 + 1)`; real paint is rarely over 0.6.
- **Cost / status**: proven. A deep-gold sun turns every albedo orange.

### 2.10 Wrap light and a grey fill for leaves, cloth, skin

```ts
const round = clamp(ndl.add(u.uWrap).div(u.uWrap.add(1)), 0, 1).sub(max(ndl, 0));
const fill = mix(fill0, vec3(dot(fill0, LUMA)), 0.5).mul(u.uWrap).mul(1.7);
const lift = mix(base, sqrt(base), 0.5);  // fill0 = sky*0.55 + ground*0.6
glow = glow.add(base.mul(air.sunCol.mul(round).mul(0.35)).add(lift.mul(fill)));
```

- **Cost / status**: proven; a black saguaro went green.
- **Trap**: grey the fill; violet on green gives black. ×1.7 is a
  desert's number; a forest held at grey 0.7, fill ×0.75, lift 0.22.

### 2.11 Hero light for one prop: additive spill meshes

- **API**: open cylinders and rings, `MeshBasicMaterial` with vertex
  colours, `AdditiveBlending`, no depth write, not tone mapped.
- **Values**: bands 0.6/0.3/0.17/0.1, falloff squared, `c / (1 + c)`.
  Wall-lantern wash: a 6 m quad ×`1 + f` (`DstColor`, `One`), `f =
  0.512 / pow(0.64 + r², 1.5)`, faded 1.5 to 3 m, tint (1, 0.6, 0.27)×5.
- **Cost / status**: 16 small meshes; proven for one prop.
- **Trap**: it lights shadow and sun alike: one prop, not a system.
  Halo only visible sources; over an emissive a halo washes to cream.

### 2.12 Failed or unproven here

- **Face reflector light**: blew a white shirt out (§10.4).
- **Cloud shadows**: invisible in stills, stripes past 1.2 km.
- **Global night lamp gain**: 0.85 → 1.5 moved nothing; add lamps.
- **Mine light by values alone**: six passes, still "murky" (§11.6).

### 2.13 Untried here

- **Reflections** (all costs here estimated): `ssr()` (full-screen),
  a rarely refreshed `CubeCamera`, or a planar `Reflector`.
- **Lamp shadows**: one to three shadowed `PointLight`s in caves.
- **Probe light**: `LightProbeGrid` or `ssgi()`, replacing 2.5's cases.
- **Wall light from baked lamps**: a low-res 3D irradiance grid.
- **Source**: `reference/max-ladders.md` §1–4,
  `reference/threejs-ecosystem.md` §2.2–2.6.

## 3. Atmosphere and sky

Build the sky and the haze as one set of node functions that every
material reads, before any cloud. Give weather value structure, not a
tint: a storm of one colour mixed into everything failed (3.6).

### 3.1 The sky as `scene.backgroundNode`: one analytic gradient

- **API**: `scene.backgroundNode = Fn(() => ...)()`, one `horizon(d)`
  that haze, clouds and far land also read; direction from
  `normalize(normalWorldGeometry)`, game values as `uniform()`s. WebGL:
  a dome `Mesh` with a `ShaderMaterial`. Preetham: `Sky` / `SkyMesh`.
- **Code** (// the Western room):

```ts
const az = sunAz(d); // 1 toward the sun's compass bearing, 0 away
// dusk lavender, not night indigo: a deep blue lid made frames heavier
const mid = mix(vec3(0.4, 0.26, 0.5), vec3(0.98, 0.38, 0.36), pow(az, 1.4));
const zen = mix(vec3(0.15, 0.115, 0.34), vec3(0.27, 0.15, 0.36), az).mul(1.3);
const c = mix(horizon(d), mid, smoothstep(0, 0.12, h)).toVar();
c.assign(mix(c, zen, smoothstep(0.12, 0.7, h)));
c.addAssign(vec3(1.4, 0.52, 0.14).mul(pow(sd, 7)).mul(0.12)); // stays orange
c.addAssign(vec3(2.4, 0.95, 0.24).mul(pow(sd, 60)).mul(0.3));
c.addAssign(vec3(34, 20, 7).mul(smoothstep(0.99966, 0.9998, sd))); // disc
c.addAssign(vec3(5, 2.4, 0.7).mul(pow(sd, 900)));
```

- **Values**: horizon (0.4, 0.25, 0.4) to (0.95, 0.44, 0.33) by
  `smoothstep(0.05, 0.62, az)`, plus (1.55, 0.72, 0.2) by `pow(az, 4)`.
  Colours mixed by the sun's bearing, not its elevation. Disc over 1
  so bloom (threshold 1.15) takes it; at 2.5 degrees it was a pale
  plate. Top of sky near (180, 115, 125), not indigo (92, 61, 124).
- **Cost / status**: one full-screen fragment, about 40 texture reads
  per sky pixel with 3.3 and 3.4 (counted); proven.
- **Trap**: keep the sun's halo orange and small, or the tone curve
  turns a quarter of the sky cream. Give the sun a hot core.
- **Trap**: WGSL leaves reversed `smoothstep` edges undefined: write
  `1 - smoothstep(a, b, x)`, never `smoothstep(b, a, x)`.
- **Trap**: a horizon over about 1.6 clips white at exposure 1.3 under
  AgX: (0.66, 0.76, 0.90) × 1.6, zenith (0.16, 0.36, 0.80) × 1.3 held;
  0.86 × 2.0 did not. Same for canopy fog at 1.25× the fog colour.
- **Source**: `reference/max-ladders.md` §6 rung 1.

### 3.2 Aerial perspective: one fog function in every material

- **API**: `scene.fogNode`, read by every node material with `fog:
  true`. Stock: `fog(color, exponentialHeightFogFactor(density,
  height))`. WebGL: replace `THREE.ShaderChunk.fog_fragment`, add the
  uniforms to every `THREE.ShaderLib` entry with `fogColor`; there,
  additive materials only dim by `1 - fog`, they take no colour.
- **Code** (// the Western room; height fog integrated along the ray):

```ts
scene.fogNode = Fn(() => {
  const f = fogAmount(positionWorld, cameraPosition);
  return vec4(mix(output.rgb, f.rgb, f.a), output.a); })();
// in fogAmount(): the first 12 m stay clear
const far = max(dist.sub(12), 0), od = dens.mul(0.45).mul(far).toVar();
const t = dy.div(46); // dy = d.y * dist; if |dy| < 0.01, k = 1
const k = float(1).sub(exp(t.negate())).div(t);
od.addAssign(dens.mul(1.485)
  .mul(exp(max(cam.y.sub(8), -30).div(46).negate())).mul(far).mul(k));
col.assign(mix(col, horizon(d).mul(0.92), smoothstep(350, 2600, dist)));
// never whole: a far mesa keeps a little of its own colour
return vec4(col, clamp(float(1).sub(exp(od.negate())), 0, 0.86));
```

- **Values**: density 0.00046; scale height 46 m from 8 m; gold above
  30 to 240 m, `mix((0.7, 0.4, 0.25), (1.0, 0.54, 0.2), pow(az, 2.2))`,
  dusk (0.44, 0.27, 0.32) below; sun lobe `pow(sd, 12)` × 0.3; cap
  0.86. WebGL: `FogExp2` × weather `fogMul` (1 to 2.9), each ridge
  bluer with distance; far range × 1.55, cap 0.94 (5.1). Forest:
  `near = d² / (d + 24) · 1.22`; densities 0.0047, 0.0026, 0.0016.
- **Values, regional air** (proven): multipliers into the one function,
  blended by where the eye stands. Bog haze 2.4, fog colour × (.98,
  .97, .78); ridge haze 0.5, sky × (.82, .97, 1.26); thicket haze 1.7.
- **Cost / status**: a few `exp` and one texture read per fragment,
  once more in the normal veil (2.4); proven for colour in three rooms,
  failed at the haze edge: "a hard top edge".
- **Trap**: law 8: the far land calls the same `fogAmount()` and
  `horizon()` as the sky; a far plane hazed by its own `outputNode`
  draws a ruled line against the sky (5.10).
- **Trap**: cap fog below 1, or far rock is a flat card. Write haze
  into the normal's alpha, or GTAO creases show through (2.4).
- **Trap**: put regional air in as multipliers, never as a colour
  mixed over the result (3.6). Keep a fog the room note says to keep
  (law 3, §11.9).
- **Source**: `reference/max-ladders.md` §5 rungs 1–2;
  `reference/threejs-ecosystem.md` §2.10.

### 3.3 Evening cloud: a deck lit by its thickness toward the sun

- **API**: in the `backgroundNode`, a tiling cloud `DataTexture` via
  `texture()`, on a dome as `d.xz / (d.y + lift)`, rotated into the
  sun's frame; two reads toward the sun for thickness, `exp(-k*thick)`.
- **Code** (// the Western room):

```ts
const field = (uv) => C(uv).r.mul(0.56)
  .add(C(uv.mul(vec2(2.6, 3.4)).add(vec2(0.31, 0.17))).g.mul(0.3))
  .add(C(uv.mul(vec2(7.3, 9.1)).add(vec2(0.11, 0.53))).r.mul(0.14));
// four times as long as deep, across the sun line: round puffs are blots
const uv = deck(0.4, 0.8, 0.33, 1, 0), den = field(uv), th = 0.48;
const body = smoothstep(th + 0.02, th + 0.22, den);
// cloud between here and the sun; lit by one step it was a paper shape
const thick = max(field(uv.add(vec2(0.03, 0.0))).sub(th), 0)
  .add(max(field(uv.add(vec2(0.085, 0.006))).sub(th), 0));
const light = exp(thick.mul(-22)).mul(float(1).sub(body.mul(0.35)));
const cl = mix(darkC, litC, light);
```

- **Values**: threshold 0.48, cover `smoothstep(th, th + 0.09)` ×
  0.96, faded in at elevation 0.008 to 0.1; stretch 0.8 × 0.33; warp
  from channel b × 0.22; drift `time * 0.0022`. Lit (1.15, 0.6, 0.52)
  to (1.75, 0.95, 0.46), dark (0.3, 0.2, 0.42) to (0.62, 0.29, 0.38)
  by `pow(az, 1.2)`, dark 30% sky. Fibres: lift 0.22, alpha 0.46.
  Texture 512² RGBA (r billow, g ridged, b warp), six octaves quintic
  value noise 4 to 128 cells, repeat, mipmaps, anisotropy 8.
- **Cost / status**: about 15 texture reads per sky pixel (counted);
  proven, "painterly".
- **Trap**: law 4: a 2D noise field on a dome has no shape grammar;
  start from this construction and 3.4. Keep fibres short and broken:
  ten times longer than wide, they read as searchlight beams.
- **Source**: `reference/max-ladders.md` §6 rung 3.

### 3.4 Cumulus as ranks of round lobes on a level base

- **API**: cells by bearing (`atan(d.z, d.x)`), a whole number per turn
  so no seam; two circles per cell on a base; `texture(tex, uv,
  float(0))`, mip 0 because the bearing's derivatives jump at the seam.
- **Code** (// the Western room, one rank k, per nearby cell; r is lobe
  radius):

```ts
for (let l = 0; l < 2; l++) { // the second lobe rides the first's shoulder
  const rr = l ? r.mul(0.62) : r;
  const lx = l ? cx.add(rnd(cw, k * 5.3 + 9.7).sub(0.5).mul(0.8)) : cx;
  const ly = l ? r.mul(0.95).add(y0) : r.mul(0.3).add(y0);
  const dd = length(vec2(u.sub(lx).mul(w), d.y.sub(ly)));
  best.assign(max(best, float(1).sub(dd.div(max(rr, 1e-4)))));
}
// noise on the edge, no outline; lit by height in the heap, not per lobe
const inside = smoothstep(0, 0.1, best.add(lump.mul(smoothstep(-0.45, 0.05, best))));
const lightK = clamp(clamp(d.y.sub(y0).div(w * 1.3), 0, 1).mul(0.95)
  .add(lump.mul(0.7)).add(bill.mul(0.5)).sub(0.02), 0, 1);
```

- **Values**: ranks of 120, 80, 48 cells (`w = 2π / N`); bases 0.05,
  0.105, 0.2; cover `smoothstep(0.46, 0.62)`; radius 0.45 to 1.2 cells;
  edge noise at 24 and 72 per turn (× 0.6, × 0.3); colour under (0.4,
  0.24, 0.47), mid (0.98, 0.47, 0.46) from lightK 0 to 0.5, top (1.48,
  0.8, 0.46) from 0.45 to 1, each warmer sunward; alpha 0.95.
- **Cost / status**: 18 texture reads per sky pixel (counted); proven,
  though a few big lobes can still read as flat discs.
- **Trap**: level bars read as streaks, a height line as mountains,
  plain circles as soap bubbles. Shading each lobe alone draws every
  lower arc across the cloud. In a stylised room follow the style
  (§10.13).
- **Source**: `reference/max-ladders.md` §6 rungs 3–4.

### 3.5 Sun shafts in screen space

- **API**: a TSL `Fn` with `Loop(24)` reading the scene pass's depth
  (`pass(...).getTextureNode('depth')`), added in linear before
  exposure. WebGL: three `ShaderMaterial` passes into two quarter-res
  HalfFloat targets. Stock, untried: `radialBlur()`, `godrays()` (3.7).
- **Code** (// the Western room):

```ts
Loop(24, ({ i }) => {
  const at = screenUV.add(dv.mul(float(i).add(jit).div(24)).mul(0.96));
  const open = smoothstep(0.999985, 0.999999, skyDepth.sample(at).r);
  acc.addAssign(open.mul(w)
    .mul(fall(0.0, 0.42, length(at.sub(u.sunUv).mul(asp)))));
  ws.addAssign(w); w.mulAssign(0.965);
});
// CPU: u.god = fx.god * smoothstep(camForward · sunDir, 0.05, 0.45)
```

- **Values**: 24 taps, decay 0.965, jitter, `fx.god` 0.28, gain 0.7,
  colour (1.0, 0.62, 0.26); desktop only. WebGL: sky mask × sun glow,
  two 8-tap radial blurs; strength `0.074 + 0.18 * sunset + 0.05 *
  rain`. No depth target (phone too): 32-tap radial blur of HDR > 0.7,
  decay 0.975, soft knee, gain 1.6, × `(1 − 0.5 · smoothstep(0.55,
  0.92, facing))`; proven.
- **Cost / status**: 24 depth reads per pixel while active; proven.
- **Trap**: they exist only with the sun near the frame; keep strength
  low, "a low sun at the top of an upright frame lays its shafts over
  everything". Use cards (3.7) where the composition wants shafts.
- **Source**: `reference/max-ladders.md` §5 rungs 3–4;
  `reference/threejs-ecosystem.md` §2.10.

### 3.6 Failed or unproven here

- **Dust storm as one uniform** (failed): one peach colour at 0.85 in
  sky, fog, clouds and far land, "one muddy value. No sky, no depth".
  Build depth bands of dust (near dark and dense, far bright), a
  sunward in-scatter lobe and a sky gap; fog volumes (3.7) fit.
- **Weather table** (unjudged): `cover`, `fogMul`, `sunMul`, `rain`,
  `wind`, `wet`, `dim` per state; storm slate under a cold key.
- **Dusk stars** (unjudged): hashed `floor(d * 190)`, threshold 0.9975.
- **Cumulus atlas** (unjudged): eight volumes, six light responses.
- **Haze top edge**: 3.2. **Cloud shadows**: 2.12. **Far mesas**: 5.12.

### 3.7 Untried here

- Costs are estimates. **Night sky**: moon lights the scene, Purkinje
  tone map; free; draw stars after TAA or they swim. §6 rung 5.
- **Rain**: `instancedArray` + `.compute()`, `softParticles()`; medium;
  width and alpha by depth, or it is "scratches of one width".
- **Dapple**: canopy shadow × patches and coins of sun. Built, unjudged.
- **Fog volumes**: `VolumeNodeMaterial`, `RaymarchingBox`; §5 rung 6.
- **Froxel fog**: storage textures, `texture3D`; phone 64 × 32 × 32.
- **Shadow-map god rays**: `godrays()` (60 steps); medium; §5 rung 4.
- **Shaft cards**: additive, depth fade; cheap; sun off screen too.
- **LUT atmosphere**: `@takram/three-atmosphere`; small; §6 rung 2.
- **Volumetric clouds**: `@takram/three-clouds`; 1.5 to 3 ms desktop.
- **One wind field**: grass, cloth, particles and clouds; free.
- **Source**: `reference/max-ladders.md` §5–6,
  `reference/threejs-ecosystem.md` §2.10, §2.11, §2.15, §3.3.

## 4. Surfaces

What worked kept law 1 and law 5: the shader does colour, gloss and
light, the mesh does shape, and every mark is several pixels wide at
the shipped camera. Shader relief and built-surface multipliers failed.

### 4.1 Rounded normals beside the facets

- **API**: a load-time pass writes a normalized `Int8` `vec4`
  `BufferAttribute` (`sn`): area-weighted face normals summed per
  vertex, pooled by place (to 1/16 m) so chunks show no seam. The node
  material reads `varying(attribute('sn', 'vec4').xyz)` in `normalNode`
  and wherever it picks a material; WebGL reads it in `onBeforeCompile`.
- **Code** (the Western room):

```ts
const upOf = (n) => mix(n.y, normalize(vSn).y, 0.85);
const grazed = (n) => {
  const sn = normalize(vSn);
  const a = dot(n, air.sunDir), b = dot(sn, air.sunDir);
  const k = float(1).sub(smoothstep(0.1, 0.42, abs(b)));
  // a triangle on the other side of the sun from its slope
  const lone = float(1).sub(smoothstep(-0.08, 0.14, a)).mul(smoothstep(0.02, 0.24, b))
    .add(smoothstep(-0.14, 0.08, a).mul(float(1).sub(smoothstep(-0.24, -0.02, b))));
  return normalize(mix(n, sn, max(k, lone)));
};
```

- **Values**: "up" 85% rounded; walls take the rounded normal where the
  sun angle is under 0.1 to 0.42; sand and scree 85%; crags 60% on the
  sides, 90% on top (section 5).
- **Cost / status**: load-time pass, 4 bytes a vertex; proven twice.
- **Trap**: never decide per facet on a voxel or surface-nets mesh
  (sand or rock, block pattern, lit or not); it shows as a harlequin.
  Flat-shaded normals at 5 m read as a mesh from across a valley.

### 4.2 Rock: colour from blocks and beds; relief in the shader failed

- **API**: terrain `MeshPhysicalNodeMaterial`: `colorNode` from a
  strata `DataTexture` by warped height plus a procedural block grid;
  `normalNode` tilting each block (desktop only; the failed half).
- **Code** (the Western room):

```ts
const warp = N(vec2(along.div(190), y.div(150))).rg.sub(0.5);
const u = along.div(11).add(warp.x.mul(2.2));          // columns 11 m wide
const col = floor(u), tall = h(vec2(col, 9.1)).mul(8).add(5);  // courses 5-13 m
const v = y.div(tall).add(warp.y.mul(0.8)).add(h(vec2(col, 3.7)).mul(5.3));
// edge: distance to the nearest joint from fract(u), fract(v)
// a joint never under about a pixel at any range
const jointW = max(float(0.3), length(wp.sub(cameraPosition)).mul(0.0035));
rock.mulAssign(float(1).sub(fall(0.0, jointW, edge).mul(0.4).mul(faceC)));
```

- **Values**: tint (0.86, 0.65, 0.78), then a pale-bed split; joint 40%
  dark; lamination 20% at `sin(sy * 5.5)`, partings 38%, varnish 14%;
  failed normal: facet 0.9, tilt cap 0.55.
- **Cost / status**: not measured; proven as tone, failed as form
  ("a cellular 'flagstone' pattern").
- **Trap**: law 1: a tilted normal makes no silhouette and no shadow.
  The grid is projected along x or z, so any turning wall shows cells.
  Put ledges in the bake (section 5). Feed GTAO the flat normal (2.4).
- **Source**: `reference/max-ladders.md` §8 rung 2, §11 rung 2.

### 4.3 Near ground: stones with a lit edge and a shadow

- **API**: a 512² detail `DataTexture` made in code (Voronoi joints,
  cell tone, stones as discs, grain), read at several tilings in
  `colorNode`; the sunward edge is one more tap offset toward the sun.
- **Code** (the Western room):

```ts
// x: pale stone, y: dark stone, z: its sunward edge, w: the shadow it throws
const stone = (scale: number, shift: number, reach: number) => {
  const uv = wp.xz.div(scale).add(shift);
  const here = D(uv).b.sub(0.5), body = abs(here);
  const toSun = abs(D(uv.add(sunXZ.mul(reach))).b.sub(0.5));
  return vec4(smoothstep(0.06, 0.12, here), smoothstep(0.06, 0.12, here.negate()),
    max(body.sub(toSun), 0), max(toSun.sub(body), 0));
};
alb.mulAssign(float(1).add(clamp(st.z, 0, 0.5).mul(0.9))
  .sub(clamp(st.w, 0, 0.5).mul(0.9)));
```

- **Values**: tiles 21, 8, 5.1, 2.7 m, reach 0.004 to 0.006; small
  stones fade 14 to 60 m, plates 50 to 170 m; gate by
  `smoothstep(0.8, 0.93, up)` and `smoothstep(0.55, 0.8, n.y)`. Ruts
  0.74 m and 2.7 m off the road centre, 36% dark; berms +12%.
- **Cost / status**: not measured; proven near, failed past ~60 m.
- **Trap**: layers fade before sub-pixel, so far ground is one tone;
  add the mid scale (4.4, 4.12). Gate stones by both normals, or they
  run down banks "in long streaks, like rain on a cave wall".

### 4.4 Ground material by use, at 10 to 100 m

- **API**: zone masks (`smoothstep` boxes in world xz) branch the
  terrain shader; every feature reads one noise texture. GLSL in
  `onBeforeCompile`; in TSL, the same `mix` chain in `colorNode`.
- **Code** (the industrial town room, inside the works mask):

```glsl
vec3 w1 = texture2D(uNoise, vWPos.xz * 0.0085 + 0.31).rgb;  // ~100 m features
vec2 w2 = texture2D(uNoise, vWPos.zx * 0.034 + 0.13).rg;
float lum = dot(alb, vec3(.3, .55, .15));
float clinker = smoothstep(0.5, 0.58, w1.g + (w2.x - 0.5) * 0.2);
vec3 ground = mix(lum * vec3(1.24, 1.17, 1.06) + 0.03,
                  lum * vec3(1.18, 0.66, 0.44), clinker * 0.85);
float d = abs(w1.r - 0.5 + (w2.y - 0.5) * 0.015);   // road: iso-line band
float road = 1.0 - smoothstep(0.014, 0.022, d);
float rut = 1.0 - smoothstep(0.0015, 0.004, abs(d - 0.009));
ground = mix(ground, lum * vec3(0.46, 0.45, 0.48), road * 0.88)
       * (1.0 - rut * 0.38 * road);
```

- **Values**: road roughness 0.6. Yards: noise 0.0125 /m, damp ×(0.7,
  0.63, 0.56), dry ×(1.1, 1.08, 1.03), scuffs ×(0.5, 0.43, 0.37), chalk
  (0.8, 0.78, 0.72) at 42%.
- **Cost / status**: a branch in an existing shader, no draws; proven
  on the works floor, unproven in the yards.
- **Trap**: iso-lines of noise give paths that go nowhere ("the tracks
  follow noise, not the routes"). Make a path a distance field to
  authored polylines between the places people walk between.
- **Source**: `reference/max-ladders.md` §8 rungs 2 and 3.

### 4.5 Almost no mirror on dry ground and rock

- **API**: `MeshPhysicalNodeMaterial.specularIntensityNode` (scales
  F0; stock is 4%): `mix(float(0.03), float(1), glossV)`, with
  `roughnessNode = 1 - glossV * 0.75`.
- **Values**: 0.03 dry, rising to 1 with gloss; dry sand and sandstone
  want about 1% F0; rock gloss near zero; wet river bed gloss up to
  0.25 within 2.6 m of the waterline.
- **Cost / status**: none; proven, it stopped the low-sun burn to white.
- **Trap**: a 14° sun is a grazing angle, where Fresnel turns 4% F0
  into a mirror. The albedo rule is in 2.9.

### 4.6 Wet ground: darker, glossier, puddles, and the streak map

- **Look**: every lamp a long streak on wet cobbles; with 2.8 and god
  rays, the frames every critic ranked best.
- **API**: a 512 × 32 `DataTexture` (`RGBAFormat`, `UnsignedByteType`,
  linear, clamped) filled on the CPU per frame in the camera's polar
  frame (columns tan of azimuth, rows log distance). Per lamp: mirror
  point `rStar = D * He / (He + h)`, rows `rStar / 3.4` to
  `min(D * 0.985, rStar * 3)`, a gaussian across columns weighted
  `amp * (0.06 + 1.3 * g1^3) / (1 + tilt^2)^1.5`, `g1 = 1 - sinA`.
  Read once per floor pixel in a `ShaderChunk` patch; no TSL twin.
- **Code** (the industrial town room, floor shader):

```glsl
float yGl = uYard[4].x * smoothstep(0.6, 0.92, gYardN.y);      // up faces only
yPud = smoothstep(yThr, yThr + 0.028, yN) * yLevel * step(0.5, yGl + uYardW[0].y);
material.roughness = mix(max(material.roughness * mix(1.0, 0.42, yGl), 0.08),
                         uYardW[0].w, yPud);
material.diffuseColor *= (1.0 - 0.56 * yGl) * mix(1.0, 0.52, yPud);  // + rain term
vec2 yUv = vec2(0.5 + (yX / max(yZ, 0.5) + dot(gYardN.xz, ySd) * 0.07) * uYardW[1].z,
  (log2(max(length(yE.xz), 0.01)) - log2(R0)) / (log2(R1) - log2(R0))
  - dot(gYardN.xz, yFw) * 0.22);                 // slid by the surface's own bumps
vec3 yT = texture2D(uYardMap[2], yUv).rgb;
reflectedLight.directSpecular += yT * yT * (4.0 * uYard[4].y * yShine * yBreak);
```

- **Values**: rows 0.75 to 96 m, peak 4 stored as sqrt; lobe 0.085
  rad, side 0.03, gain 1.25; lamps fade 52 to 84 m. Puddle threshold
  0.74 → 0.46; gloss 0.85 night, 1 indoors; puddles 0.3 night, 1 rain;
  water roughness 0.1 to 0.34; darken 56% (45% more in rain), puddles
  48% more; `yBreak` 0.25 to 1.5 slab by slab; turf never shines.
- **Cost / status**: one fetch per floor pixel, a 512 × 32 upload per
  frame only while the floor has gloss; proven.
- **Trap**: ray test lamps (48 new a frame, re-test 14, ease 0.6), or
  a lamp behind a wall still streaks. Indoors, hold panels back (gain
  1.6, minus 85% at 5 to 8.5 m) or the floor turns to milk.
- **Trap**: wetness that only darkens reads as dirt.
- **Source**: `reference/max-ladders.md` §11 rung 4, §4.

### 4.7 Signs as extruded stroke geometry

- **API**: a `BufferGeometry` per glyph, cached, merged into the
  static chunk; no font, no texture. Glyphs are strokes: `['l', x1, y1,
  x2, y2]` or `['a', cx, cy, rx, ry, from, to]` (A: three lines; C: an
  arc 40 to 320°). An arc steps every 20° (at least 3), pushes outer and
  inner rims at radius ± half weight, faces front and back at z ±0.5,
  and walls with the ellipse normal `(c / rx, s / ry)` normalized.
- **Values**: 26 letters, condensed grotesque; stroke 0.17 cap height;
  tracking 0.13; one unit tall and deep, scaled per sign.
- **Cost / status**: merged into chunk buffers, no draws; proven.
- **Trap**: route every sign, interior and floor stencil through one
  helper; leftovers on a pixel helper stay as blocks.
- **Source**: `reference/max-ladders.md` §11 rung 5.

### 4.8 Floor paint and wear as 2 cm slabs

- **API**: thin boxes (`TH = 0.02`) merged into the static chunk
  geometry, no collider, on a flat layer; dashes are a loop of boxes.
- **Values**: lines 14 to 18 cm wide (10 cm showed nothing); dashes
  1.4 m, gaps 1.6 m; cream 0xe6dcc4, orange 0xc2733a, teal 0x4f7f80;
  wear one tone under the slab, not near-black ("read as drawn lines").
- **Cost / status**: 12 triangles a stripe, no draws; proven as slabs,
  unproven as wear (thin at distance, faint by day).
- **Trap**: work out the line's screen height at the critic's camera
  first (law 5). 2 cm of height beats z-fighting; decals (4.12) would
  add soft edges and fade.

### 4.9 No two the same: boards and ladles

- **API**: per-piece variation from a hash of the piece's index, or an
  RNG seeded from a value the prop already has, into merged geometry.
- **Values**: boards: two or three butted lengths, first joint
  0.13 to 0.22, second (60%) 0.45 to 0.75; six tones, four worn, a pale
  new board in 6%, 0.012 m thick. Ladles: `Rng((tilt + 2) * 7.3e4)`,
  30% cold, 16% tipped, height ±18%, radius 0.9 to 1.07, cold heat
  0.12; 3 courses of 16 sides, 9 to 14 crust lumps on the lip.
- **Cost / status**: board park 503k → 538k triangles (+7%); proven.
- **Trap**: seed from the prop's own dice, or every later prop moves.
  Give emissive on a lit material a gradient, not an even band.
- **Trap**: grain from world position and normal gives "fine moire
  rings on any round timber". Lay bark strips by the angle round the
  grain, 14 to a turn, sized with `fwidth`, switched on curvature
  (built, the moss room):

```glsl
float bent = step(2e-5, dot(fwidth(N), vec3(1.0)));
float turn = atan(dot(N, cross(gd, gu)), dot(N, gu)) * (14.0 / 6.2832);
float girth = length(fwidth(vWp)) / max(fwidth(turn), 1e-5);
float across = bent > 0.5 ? turn + wander : dot(vWp, sd) / 0.23;
```

### 4.10 Emitters from albedo over 1; a room behind lit windows

- **API**: in the shared lit material, `emissiveNode =
  max(alb - 1, 0) * 5`; the room is a few quads 6 cm behind the glass.
- **Values**: room quads by vertex colour: floor band to 30 to 40% of
  the height, 0.2 → 0.44; wall 0.78 → 1.08 up; lamp side ×1.1, other
  ×0.8. Windows (2.05, 1.02, 0.3) lit ((2.5, 1.45, 0.52) was flat
  yellow), (1.2, 0.58, 0.19) dim; lanterns (3.0, 2.05, 1.05).
  Aim for about R:G:B = 3 : 2 : 1 through the tone curve. Forest room:
  (2.5, 1.12, 0.3) at opacity 0.62, glow mottled at two scales, glass
  clearing from inside via the eased `uIndoors` (2.6b).
- **Cost / status**: vertex colour, no draws; unproven in the desert
  (windows stayed "flat"), built in the forest ("lit lodge windows").
- **Trap**: no blue clips to saturated yellow; too much goes white.
  A room 6 cm deep has no parallax; interior mapping adds it (4.12).
- **Source**: `reference/procedural-authoring.md` §1 "Interiors without
  geometry"; `reference/max-ladders.md` §11 rung 6.

### 4.11 Failed or unproven here

- **Paint mottle in model space**: 2.3 m ±15%, 0.47 m ±10%; unproven.
- **A grain attribute**: per-vertex streaks and cracks; sub-pixel (law
  5).
- **Flat floor marks**: under ~1 m across is gone by 15 m; use 4.4.
- **Rock texture re-read at 3×** (0.031 /m): same grain, bigger; failed.
- **Lattice noise**: shows its grid under a tight `smoothstep`; warp it.

### 4.12 Untried here

Costs are estimates.

- **Hex tiling**: 3 taps a hex cell, random offset (Mikkelsen); §8 rung
  2.
- **Rock detail normal at 1 to 2 m**: `triplanarTexture()`; cheap.
- **Ground mid scale**: 5 to 30 m patches to 300 m; one or two taps.
- **Parallax occlusion**: `parallaxUV()`, 8 to 32 steps, near only.
- **Specular AA**: Toksvig into `roughnessNode`; cheap; §11 rung 2.
- **Identity lobes**: `clearcoatNode`, `sheenNode`; phone hero only.
- **Wear masks with a cause**: dirt, streaks, dust, rust; §11 rung 4.
- **Decals**: `DecalGeometry`; cheap, phone tens; soft paint for 4.8.
- **Interior mapping**: ray vs room planes, 3 × 3 × 4 m; a few ALU.
- **Wet, the rest**: ripples, `ssr()` (full pass); TSL twin of 4.6.
- **Source**: `reference/max-ladders.md` §4, §8, §11;
  `reference/procedural-authoring.md` §1, §5 ("Hiding repeats");
  `reference/threejs-ecosystem.md` §2.13, §2.16.

## 5. Form, terrain and far distance

Shape lives in the mesh. Every form built as geometry worked; every
form painted in a shader failed (sky mesas, far scrub, rock relief).
Before any form work, find which height term makes the shape (5.2).

### 5.1 The far range as a real mesh

- **API**: peaks that parallax and take the sun, not a card: one CPU
  height function sampled into a `BufferGeometry` (position, normal,
  color) on a grid following the zone outline, in 12 culled sectors;
  its own haze (`fogNode`/`outputNode`, see 3).
- **Code** (the industrial town room; `arete` is ridged fbm, each octave
  weighted by `prev = 0.35 + 0.65 * n`, so detail gathers on the
  crests):

```ts
// d = metres outside the zone, lat = metres to the nearest exit road
const wx = x + 70 * (fbm(x * 0.0035, z * 0.0035, 2, 211) - 0.5); // bend ridges
const wz = z + 70 * (fbm(x * 0.0035 + 7.3, z * 0.0035 - 2.1, 2, 223) - 0.5);
const massif = smooth(0.28, 0.72, fbm(wx * 0.0019, wz * 0.0019, 2, 401));
const crest = arete(wx * 0.0046, wz * 0.0046, 5, 433);
const rise = smooth(215, 365, d), back = 1 - 0.7 * smooth(485, 610, d);
const pass = 1 - 0.42 * smooth(170, 30, lat);   // roads leave through passes
const tall = (255 + 150 * massif) * pass;
return -14 + rise * back * tall * (0.42 + 0.58 * Math.pow(crest, 1.2))
  + rise * (fbm(x * 0.02, z * 0.02, 3, 457) - 0.5) * 10;
```

- **Values**: normals by central differences 3 m apart; sky openness
  `clamp(0.8 + (y - around) * 0.045, 0.5, 1.12)` in vertex colour,
  `around` = mean height 26 m away on four sides. Summits 440 to 510 m
  out, 160 to 330 m high; rows every 7 m to 481 m, then 494, 510, 530,
  554, 580, 610; 64 columns a side, 80 per corner. Snow line
  `204 + 44 * fbm - 24 * north`; haze ×1.55, cap 0.94; far 1500.
- **Cost / status**: about 51k tris, no texture, shadow or collider;
  proven.
- **Trap**: vary each peak's shape at constant peak height; noise on
  height dropped summits "below the foothills". Vertex colour on 7 m
  cells gives soft faceted snow edges (fix untried, 5.13).
- **Source**: `reference/max-ladders.md` §8;
  `reference/threejs-ecosystem.md` §2.16 (`TerrainGenerator`).

### 5.2 Fix the height function, not the dressing

- **API**: a debug habit: sample each additive height term along the
  view before touching dressing. A 20 m ridge run up a 37 m rim wall
  summed with it into a straight-edged pyramid; fading the ridge by
  `smooth(4, 32, HALF - x)` near the wall fixed it.
- **Cost / status**: free; proven. Levelling the crest and refining
  the far land (25k triangles) first had changed nothing.
- **Trap**: a height cut changes where players can go; re-run 5.5's
  test.
- **Write the fault as a test first** (the moss room, proven). A ford's
  water hung as a slab: land at a ribbon edge sat up to 4.33 m below
  it (test: at most 0.15 m). Fix: `streamBank` only raises land (0.4 m
  over the water from 3.6 m out, 31° face, 2.5 m crest, 18° shoulder);
  `waterAt` reads the drawn triangles. Brief such a fault to an engine
  lane as "geometry only, not the shader".
- **Trap**: if shader paint ends a band fault in a painted look, say
  so in `LOOK.md` with the light-only debug frame first.

### 5.3 Far land: bicubic reads, band-limited relief, rows near the edge

- **API**: CPU Catmull-Rom over a coarse survey, along x on four rows
  then along z (linear reads give flat cells and ruled creases);
  relief no finer than two mesh cells; ring rows packed near camera.
- **Code** (the industrial town room):

```ts
const curve = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3
    + t * (3 * (p1 - p2) + p3 - p0)));
m += (fbm(x * 0.024, z * 0.024, 2, 71) - 0.5) * 13 * smooth(8, 60, d);
```

- **Values**: survey 100 m a cell; relief ±6.5 m, nothing under about
  20 m, faded in 8 to 60 m out. Rows every 4 m (8 m failed) from 16 to
  96 m out, then every 8 m to 215 m; segments per side 140 under
  100 m, 96 under 220 m, else 72; corner segments every 4, 6, 7.5 m.
- **Cost / status**: about 18,000 triangles, drawn once; proven.
- **Trap**: measure heights along a few bearings first (the peak was
  three triangle rows tall). Relief under two mesh cells is aliasing.

### 5.4 One bedding function for paint, ledges and outcrops

- **API**: one `strike(x, z)` shared by the CPU (heightfield cut,
  outcrop placement) and the fragment shader (shelf paint), so lips,
  ledges and outcrops line up; on WebGPU a TSL `Fn` in `colorNode`.
- **Code** (the industrial town room, GLSL; `strike` is the same sum on
  the CPU):

```glsl
float strike = 2.6*sin(p.x*.021 + p.z*.013) + 3.1*sin(p.z*.017 - p.x*.009)
  + 0.13*p.z - 0.08*p.x;                      // the beds dip
float shelfB = (p.y - strike) / 11.0          // edges step in and out
  + (texture2D(uNoise, p.xz*.019 + p.y*.004).r - .5) * .3;
float shelfF = fract(shelfB);
float shelfOn = smoothstep(.36, .46, texture2D(uNoise, vec2(dot(p.xz,
  vec2(.0087, .0061)), floor(shelfB) * .173 + .31)).g) * wallK;
float lip = smoothstep(0.875, 0.89, shelfF);
c *= 1.0 - shelfOn * 0.42 * smoothstep(.3, .875, shelfF) * (1.0 - lip);
c = mix(c, c * vec3(1.46, 1.38, 1.22) + .02, shelfOn * lip);
```

- **Values**: bed 11 m, dip about 7°; `wallK` = slope 0.40 to 0.58; a
  second edge noise 0.12 at `xz*.083`; lip ×1.46 warm, root −42%.
- **Cost / status**: ALU and three noise reads; proven. Stronger beds
  on a 40° turf slope failed: "could not be told apart".
- **Trap**: always dip the beds; level bands read as contour lines.
  Paint does not turn with the sun; it works only because the same
  beds exist as form (5.5, 5.6). Share one function across shaders.

### 5.5 Ledges cut into the heightfield, out of reach only

- **API**: CPU, on the grid before mesh and collider: flood player
  reach (from town, outposts, grapple hooks; up rises under `STAND =
  1.3` per metre, down anything), step the heights, then up to 12
  rounds re-flood and reset the 5×5 cells round anything newly reached.
- **Code** (the industrial town room):

```ts
const w = ease(CLEAR, CLEAR + FADE, far[i])     // clear of reach
  * ease(HALF - 1, HALF - 8, Math.max(Math.abs(x), Math.abs(z)))
  * ease(0.55, 0.85, steep);                    // only on real slope
const bed = (before[i] - strike) / BED, q = Math.floor(bed), f = bed - q;
// a broad tread (0.08), a tall riser, and spurs so a face is not a plane
H[i] = before[i] + w * ((q + 0.08 * f + 0.92 * ease(0.4, 0.72, f)) * BED
  + strike - before[i] + spur(x, z, steep));
```

- **Values**: `BED = 11` m on 2 m cells; `CLEAR = 1`, `FADE = 2`
  cells; fade over the last 7 m to the zone edge (14 m left "one
  smooth fold"); spurs 26 m apart ×`min(3, steep)`, a 10 m break.
- **Cost / status**: ≤13 floods at load; partly proven (upper walls).
- **Trap**: draw and collide one grid; a drawn-only step sank the hero
  "to the shoulders". On walls over about 60° an 11 m bed spans under
  three cells and a cut only flutes it; use real meshes (5.6, 5.13).

### 5.6 Outcrops: bedded block runs standing out of the wall

- **API**: CPU walks over the height function; `jointBlock`s (5.7)
  merged into the static chunk mesh, no collider.
- **Values**: faces of 36° and up; lip at bed fraction 0.88 of
  `strike`, 9 m up or more, 7.7 m over the last; ground 6 and 14 m in
  must stand 3 and 5 m over it. Runs 10 to 20 m; blocks 2.8 to 5.4 m
  wide, 4.2 to 6.8 tall, 6 to 8.5 deep, 12% missing; second course on
  42%; 4 to 8 fallen stones; wall stone `0x6e695f`, `0x655f56`.
- **Cost / status**: no visible cost; proven.
- **Trap**: only on the zone's own walls and off crests, or a bed
  hangs "like a claw". Never paler, bluer stone: it reads "as a slab
  laid against it". Fallen-stone fans do not show at 60 m.

### 5.7 Big rock from many weathered blocks, blended normals

- **API**: a cached `BufferGeometry` per block variant; per vertex,
  `normalize(k * flat + (1 - k) * smooth)`, flat from `toNonIndexed()`
  then `computeVertexNormals()`, smooth from the indexed mesh first.
- **Values**: `k` 0.4 sides, 0.1 top; crown jitter ×0.25; crags over
  3.5 m are runs of 2.6 to 5.2 m blocks, 10% missing, second course on
  40%; darker foot (`grad 0.5`); rim stone `0xc6c2b4`/`0xb6b2a5`.
- **Cost / status**: about 2× the blocks per crag, 235 crags; proven.
- **Trap**: never scale a hand-sized model 10×: its chips turn into
  facets. Flat normals at 5 m read as a mesh from across a valley.

### 5.8 No blades: test curvature before draping

- **API**: a CPU placement test: at three points along a panel
  (t = −0.89, 0, 0.89), reject if `|h(p + n d) + h(p - n d) - 2 h(p)|`
  passes 2.4 m for d = 3, 6 or 9 m.
- **Values**: no level bed on slope over 0.3; outcrops off crests.
- **Cost / status**: fewer blocks drawn; proven (claws, slabs gone).
- **Trap**: never drape geometry over a stepped heightfield.

### 5.9 Buildings and props as geometry in vertex colour

- **API**: a mesh builder writing position and vertex colour into
  merged static cell meshes; no textures, no extra draws.
- **Values**: courses 0.21 m; boards 2.2 to 4.8 m, each a quad out
  0.03 m at its foot, ×1.04 there, ×0.66 under the lap; 7% paler, 6%
  ×0.74; dark sheathing behind; shingles 0.44 m; `tbox` 12 tris.
- **Cost / status**: +0.7% to +2.8% triangles, +0 draws; proven near.
  Failed from above: "chequer roofs", "oversized shingles".
- **Trap**: shingles at 100 m want a mip-safe texture or normal map.
  Seed variation from the prop's own values (`hash(i, k)`), never the
  shared random stream: one fix there moved every plant in the world.

### 5.10 A far plain pinned to the far plane, hazed to the horizon

- **API**: `MeshStandardNodeMaterial`, `fog = false`, `outputNode`
  haze ending on the horizon colour, `vertexNode` depth pinned near
  the far plane, `depthWrite = false`, a stated `normalNode`.
- **Code** (the Western room):

```ts
m.outputNode = Fn(() => {
  const f = fogAmount(positionWorld, cameraPosition);
  const dist = length(positionWorld.sub(cameraPosition));
  const hz = horizon(normalize(positionWorld.sub(cameraPosition))).mul(0.92);
  const hazed = mix(output.rgb, mix(f.rgb, hz, 0.6),
    max(f.a, smoothstep(900, 7000, dist)));
  return vec4(mix(hazed, hz, smoothstep(5000, 24000, dist)), 1);
})();
m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
m.vertexNode = Fn(() => { const p = modelViewProjection;
  return vec4(p.xy, p.w.mul(0.99999), p.w); })();  // behind all real rock
```

- **Values**: plain 30 km out; ground tone from summed sines at 120,
  310 and 900 m, not the noise texture.
- **Cost / status**: one draw; proven for the seam. Failed for
  content: "The far land is empty" (detail 1.29 vs painting 3.47).
- **Trap**: never stretch a noise texture over kilometres (ruled
  texels) or derive normals far out (blocks); fill with geometry.

### 5.11 Interiors: one-sided dressing, beds and veins

- **API**: dressing per side of a room; a cave node shader with beds
  by angle round the chamber, veins as distance to a noise contour.
- **Code** (the Western room; slope over three texels: screen slope
  hatched):

```ts
const e = 1.5 / 256;
const rise = vec2(N(vuv.add(vec2(e, 0))).r.sub(N(vuv.sub(vec2(e, 0))).r),
  N(vuv.add(vec2(0, e))).r.sub(N(vuv.sub(vec2(0, e))).r));
const slope = length(rise).mul(5 / (2 * e)).div(mix(float(75), float(65), plan));
const dist = abs(fract(F).sub(0.5)).div(max(slope, 0.05)); // metres to line
const wide = N(vuv.mul(5.5)).b.mul(0.09).add(0.02); // varies along the vein
const core = fall(wide.mul(0.35), wide, dist).mul(run);
const halo = fall(wide, 0.6, dist);
```

- **Values**: veins 0.02 to 0.11 m wide, halo to 0.6 m; field at 75 m
  (walls), 65 m (floors). Cave fill light: 2.6.
- **Cost / status**: proven for one-sided rooms; partly for the cave
  ("a diamond chequer ... lighter and flatter than painted").
- **Trap**: dress what the phone frame holds, not the long walls. A
  TSL `toVar` set in `colorNode` reaches `emissiveNode` as zero;
  recompute in the emissive. Warp value noise before cutting it tight.

### 5.12 Failed or unproven here

- **Far mesas in the sky background**: unfogged trapezoids. Failed.
- **Far scrub in the ground shader**: 1 to 2 px dots (law 5). Failed.
- **Rock relief from tilted normals**: no silhouette; tone worked (4).
- **Joints, faults, leaning blocks in paint**: gone in shade. Unproven.
- **A larger second read of the rock texture**: no new band. Unproven.
- **2,100 firs on a hazed hill**: 80k tris bought nothing. Failed.
- **Dressing yard backs**: a 60 m pad's middle needs a feature.
  Unproven.

### 5.13 Untried here

Costs are estimates.

- **Ledges in the bake's density**: 7.5 m beds, push out
  `max(0, hard - 0.6) * 4.2` m, undercut `max(0, 0.3 - hard) * 1.6` m.
- **Real cliff meshes over 60°**: columns 0.85 m, rows 0.8 m apart.
- **Far mesas as impostors**: `RenderTarget` cards or 1 to 2k tris.
- **Far scatter, HLOD**: instanced cards to 2 km; draws per species.
- **Dithered LOD cross-fades**: `LOD` + `alphaHash`, 0.3 s; needs TAA.
- **Snow and rock by fragment on the far range** (5.1).
- **Erosion at build**: hydraulic, compute, 200 to 2,000 iterations.
- **Ground that takes a mark**: depth-stamped texture, 2048 / 512.
- **A world laid out on purpose**: landmarks first for the skyline.
- **Silhouette first**: objects black; proven halves 5.2 and 5.8.
- **Source**: `reference/max-ladders.md` §8, §10, §18;
  `reference/threejs-ecosystem.md` §2.14, §2.16, §3.4.

## 6. Vegetation and water

Desert plants and river failed; painted grass and lobed crowns held
(6.1, 6.3); forest cards keep cover far off (6.11) but fail at arm's
length. No room has proven water.

### 6.1 Grass as instanced tufts on a jittered grid

- **Look**: got "one kind of yellow spike tuft ... spaced like a grid".
- **API**: one modelled tuft per kind, an `InstancedMesh` per kind per
  ground square; wind (6.4), wrap (6.5), `side: THREE.DoubleSide`.
- **Code** (the Western room):

```ts
// n flat two-sided blades fanned round the root, dark to light
const a = (i / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
const hh = h * rng.range(0.55, 1.12) * (1 - lean * 0.25);
// sown: one candidate per 0.85 m cell, thinned by the fields
const x = gx + R(0, 0.85), z = gz + R(0, 0.85);
```

- **Values**: tuft 0.5 m, 11 blades 2.8 to 4.6% as wide as tall;
  sizes 25% 0.45 to 0.7, 65% 0.75 to 1.15, 10% 1.2 to 1.6; to 42 m in
  25 m squares, unshadowed; straw `0xb8a268`, root `0x75633f`.
- **Cost / status**: all plants, phone, per view: 49k to 54k
  triangles, 49 to 56 draws; near sun map 2k to 8k, 7 to 12; failed.
- **Trap**: use more than one tuft mesh, and clump by cells (Voronoi,
  or parents with many children), not by thinning a jittered grid.
- **Trap**: blades of one flat triangle with flat normals read as
  shards. Under an edge pass, grass writes 0 to the line mask (§10.12).
- **Trap**: a cream tuft (`0xd0bd84`) in rose light reads lit from
  inside: check colour before light.
- **Painted room**: three-value combed swaths held; 1M triangles per
  hill, half the frame (1.8c).
- **Source**: `reference/max-ladders.md` §9 rungs 1 and 2.

### 6.2 An ecosystem from fields, big things first

- **Look**: wanted six or more species per biome; got one on screen.
- **API**: CPU fields on a 2 m grid (height, slope, zone, rim, river,
  road, sun); sow landmarks, trees, rock, scrub, then grass and stones.
  Big things keep later layers off their ground.
- **Code** (the Western room):

```ts
tuft = (0.2 + 1.3 * meadow) * fine * (shadeK ? 1.35 : 1) * (1 - 0.6 * rim);
stonesD = 0.045 + 0.5 * stony + 0.6 * rim + 0.7 * talus;
// bare and thick patches, a few strides across
const fine = 0.3 + 1.4 * smoothstep(-0.25, 0.45, noise2(x / 6.5, z / 6.5));
```

- **Values**: meadow and stony masks `smoothstep(0.4, 0.68)` and
  `(0.48, 0.74)`; patch noise 6.5 m. **Status**: failed, one tuft seen.
- **Trap**: vary species, not one tuft's count; count species in one
  hero frame. Give each sown feature its own random stream, or
  reshaping one plant moves every plant and stone.
- **Source**: `reference/max-ladders.md` §9 rung 2.

### 6.3 Trees and bushes as faceted solid crowns

- **Look**: got "olive pyramids ... Flat faces, razor edges".
- **API**: code meshes (`lump`, `sprays`, `tube`) merged into one
  `BufferGeometry` per kind, drawn instanced; one lit leaf material.
- **Code** (the Western room):

```ts
lump(m, rng, e[0], e[1] - 0.25, e[2], r, r * rng.range(1.2, 1.5),
  r * rng.range(0.85, 1.1), shade(G, rng.range(0.8, 1.0)), D, L);
```

- **Values**: trees cast shadows, drawn per own square; willows 260 m.
- **Cost / status**: 2,100 firs on a hazed hill cost 80k triangles,
  nothing seen; failed in two rooms, lobed crowns held in a third.
- **Trap**: a faceted crown with flat normals shades like stone under
  a low sun; use cut-out cards or normals bent from the crown's centre
  (6.10); `ForestGenerator`'s crown is the same shape. Compute screen
  size first: size × sin(grazing) / distance, at 402 px wide.
- **Lobed crown** (the moss room): 3 to 4 icospheres at 0.58 to 0.78 of
  the radius, squashed 0.74, plus `3 + rad` small lit lobes on top. Far
  crowns need more than 20 faces or they show as hexagons.
- **Source**: `reference/max-ladders.md` §9 rungs 4 to 6.

### 6.4 Wind in `positionNode`

- **API**: `material.positionNode`, `positionLocal`,
  `positionGeometry`, `modelWorldMatrix`.
- **Code** (the Western room):

```ts
const wp = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz;
const hgt = max(positionGeometry.y, 0);
const ph = wp.x.mul(0.13).add(wp.z.mul(0.17));
const gust = sin(t.mul(1.3).add(ph)).mul(0.6)
  .add(sin(t.mul(2.9).add(ph.mul(1.7))).mul(0.4));
const flutter = sin(t.mul(7).add(wp.x.mul(2.1)).add(wp.z.mul(1.7))).mul(0.12);
const amt = amount.mul(hgt).mul(hgt).mul(0.5);
m.positionNode = positionLocal.add(vec3(gust.add(flutter).mul(amt).mul(0.8),
  0, gust.mul(0.6).add(flutter).mul(amt).mul(-0.5)));
```

- **Values**: `wind` 0.5 grass, 0.035 leaves, 0.006 cactus; 5 cm at
  a 0.5 m tuft's tip; a gust front about 29 m long at about 6 m/s.
- **Cost / status**: vertex only; unproven, short grass stays still.
- **Trap**: sway goes with height squared; give each plant size its
  own amount (0.035 moved a 0.5 m tuft 4 mm). Height comes from
  `positionGeometry`, since `positionLocal` is instanced (2.4).
- **Source**: `reference/max-ladders.md` §9 rung 3.

### 6.5 Leaves lit by wrap and a grey fill

- **API and Code**: 2.10's `litNode`; leaves and grass `wrap: 0.35`,
  cactus `0.3`, all `rim: 0.3`. Buys green, not black, shaded sides.
  Proven on a cactus; it does not save a flat crown (6.3).
- **Cheap leaf light on cards** (Pine Hollow, built): `normal += upV ·
  max(0.5 − dot(normal, upV), 0)`; `rgb *= min(0.62 + 11 · luma,
  1.5)`; light from behind (1.0, 0.96, 0.42) × 0.78.

### 6.6 The river as a node shader

- **API**: custom `outputNode` (1.6); depth from a baked bed texture;
  a `flow` attribute; `mrt` writes normal and a full GTAO veil;
  `depthWrite = true`.
- **Code** (the Western room):

```ts
const d = max(float(6.5).sub(bedTex.sample(bedUv).r.mul(8)), 0);
const fres = pow(float(1).sub(max(dot(n, V), 0)), 5).mul(0.97).add(0.03);
const body = mix(vec3(0.34, 0.56, 0.36), vec3(0.02, 0.25, 0.2),
  smoothstep(0.2, 3.2, d));
col.addAssign(air.sunCol.mul(pow(nh, 220)).mul(sh).mul(2.2));
```

- **Values**: ripple noise 0.55, 1.7, 4.3 (weights 0.55, 0.3, 0.15),
  normal by difference at 0.35 m; reflect off `mix(up, n, 0.45)` at
  `fres * 1.1 + 0.03` × 0.8; glitter at noise > 0.985; own fog.
- **Cost / status**: one draw; unproven: lum 0.22 against 0.39, "a
  static pattern of repeated white strokes".
- **Trap**: write depth and veil the normal, or GTAO blackens it from
  the bed (2.4). Foam from a baked bed misses rocks and banks not in
  the bake. It reflects the sky only.
- **Source**: `reference/max-ladders.md` §7 rungs 1 and 3.

### 6.7 Foam and crests: warp the field before you cut it

- **API**: value noise cut by a tight `smoothstep`, domain bent first.
- **Code** (the Western room):

```ts
const bent = cq.mul(2.2).add(vec2(vnoise(cq.mul(1.3).add(7.7)),
  vnoise(cq.yx.mul(1.1).add(2.3))).sub(0.5).mul(1.6));
const ridge = float(1).sub(abs(vnoise(bent).mul(2).sub(1)));
const crest = smoothstep(0.9, 0.97, ridge).mul(patch)
  .mul(smoothstep(0.4, 1.4, d)).mul(0.55);
```

- **Values / status**: warp 1.6 at scale 1.3, band 0.9 to 0.97, over
  0.4 to 1.4 m depth, weight 0.55; failed: "white zigzags".
- **Trap**: cut thin, value noise shows its lattice (law 4); warping
  hides right angles, not sameness. Give crests a cause (depth change,
  rock, flow speed) and a decay, not a noise threshold.

### 6.8 Wet ground: lamp streaks from a map the CPU fills

- **API**: a 512 × 32 `DataTexture` filled on the CPU each frame
  (azimuth × log ground distance), read per floor pixel in a
  `lights_fragment_begin` patch (WebGL). Full entry: sections 2 and 4.
- **Code** (the industrial town room):

```glsl
vec2 yUv = vec2( 0.5 + ( yX / max( yZ, 0.5 ) + dot( gYardN.xz, ySd ) * 0.07 )
  * uYardW[1].z, ( log2( length( yE.xz ) ) - LOG_R0 ) * INV_SPAN
  - dot( gYardN.xz, yFw ) * 0.22 );   // bumps break the streak
vec3 yT = texture2D( uYardMap[2], yUv ).rgb;
reflectedLight.directSpecular += yT * yT * ( 4.0 * yShine * yBreak );
```

- **Values**: rows 0.75 m to 96 m; strength max 4. **Cost / status**:
  1 read a pixel, 64 KB upload a frame; proven in a best frame.
- **Trap**: mirrors lamps only; WebGPU needs a lighting-model port.

### 6.9 Failed or unproven here

- **Far scrub as dots in the ground shader**: under a pixel (§5).
- **Grass tiles** (unjudged): 64k tufts in 46 m tiles, 70k in 160 m.
- **Leaf cards from a Blender atlas** (unjudged): alpha cut at 0.4.
- **Coolant mirror** (unjudged): `Reflector` 256², fades 36 to 64 m.

### 6.10 Untried here

Costs are estimates. Water (`reference/max-ladders.md` §7):

- **Scene-depth foam** (rung 3): `viewportDepthTexture`; medium.
- **Planar reflection**: `reflector({ resolutionScale: 0.5 })`; 2×.
- **Screen-space reflection**: `ssr()` (desktop); 2.13.
- **Flow-mapped river** (rung 4): `Water2Mesh` `flowMap`; medium.
- **Gerstner waves** (rungs 1, 2): 4 to 12 in `positionNode`; cheap.
- **Ripples** (rung 4): heightfield sim, 128² on the phone.

Vegetation (`reference/max-ladders.md` §9):

- **Blades in rings** (rung 2): GPU-placed blades round the player.
- **SSS crowns** (rung 4): `MeshSSSNodeMaterial`; cheap.
- **Far groves** (rungs 5, 6): `LOD` with dither, `BatchedMesh`.
- **Source**: `reference/threejs-ecosystem.md` §2.4, §3.4 to §3.6.

### 6.11 Cut-out cards that keep their cover far off

- **API**: sharp `fwidth` alpha near, averaged alpha far, by mip;
  `alphaTest 0.42`, `alphaToCoverage`, MSAA 4.
- **Code** (Pine Hollow):

```glsl
float phSharp = clamp((phA - 0.34) / max(fwidth(phA), 1e-4) + 0.5, 0.0, 1.0);
vec2 phTx = vMapUv * vec2(textureSize(map, 0));
float phLod = 0.5 * log2(max(max(dot(dFdx(phTx), dFdx(phTx)),
                                 dot(dFdy(phTx), dFdy(phTx))), 1e-8));
diffuseColor.a = mix(phSharp, clamp(phA * 1.3, 0.0, 1.0),
                     smoothstep(3.4, 5.2, phLod));
```

- **Values / status**: edge 0.34, far × 1.3, mip 3.4 to 5.2; built.
- **Trap**: cards read as paper up close; dither out from 3 m, gone
  inside 45% (not 20%). TRAA and GTAO outline cards (§10.1).
- **Far crowns**: half triangles past 120 m; phone radii 70, 90, 200 m.

### 6.12 Conifer boughs as sprays on a limb; atlases drawn by script

- **Values** (Pine Hollow): limb with paired sprays, 5 to 2 pairs near,
  2 far; shading 0.36 trunk to 1.24 tips; 7.5k triangles near.
- **Atlases / status**: PIL script draws crowns as many small masses;
  built, but "card-fan trees" still seen.

## 7. Characters

Faces were the most judged and least settled thing. What worked was
geometry and skin weights built in Blender; what failed was shader
paint standing in for geometry and light. Fix mesh and rig, then judge.

### 7.1 One face model for every resident

- **Look**: one cast sharing skull, skin and shading: no seam or
  second style in a close-up.
- **API**: one Blender-built `SkinnedMesh`; skin from a four-row cast
  atlas through a second UV (`aSkinChart`); a person is a row of
  numbers (`skin`, `eyes`, `hat`, `face: { smile, eye, lidDrop, jawL,
  nose, browTilt }`, `height`, `build`).
- **Status**: proven; the collar seam and second style went.
- **Trap**: it fixes consistency, not quality: photo-derived skin on a
  simple skull still reads "plain and doll-like up close".
- **Source**: `reference/procedural-authoring.md` §2.

### 7.2 Silhouette rings where a close-up sees a curve

- **API**: more loft sections in the Blender build script.
- **Values**: hard hat 14 → 26 segments, 6 → 11 rings; cap brim
  9 → 17 angles; shoulder caps 3 → 6 rings; sleeves 10 → 14 sides;
  elbow 4 → 8 rings (residents only). LOD 2 keeps 6 rings.
- **Cost / status**: 3 KB on the model; proven.
- **Trap**: rings do not fix intersections. After every rebuild, look
  for cloth holes in the dialogue camera.
- **Trap**: a seam vertex doubled for UVs keeps two normals: a hard lit
  line down the limb. Average them.

### 7.3 Fix the skin weights before any pose

- **Look**: a smile lifts the cheek, brows move, lips part with no row
  of teeth. None of it showed until the weights were right.
- **API**: per-vertex weights computed in Blender into `skinIndex` /
  `skinWeight`; poses set on `Bone` positions at runtime.

```python
# the industrial town room: corner bone at the fitted mouth's real corner,
# falling off further toward the cheek than toward the lip
dx, dy = (x - k * corner_x) * k, y - Y_MOUTH
w = 0.85 * math.exp(-(dx / (0.03 if dx > 0 else 0.019)) ** 2
                    - (dy / (0.027 if dy > 0 else 0.016)) ** 2)
# brow weight held along its whole length, or the inner end stays still
wb = 0.8 * sm(0.0, 0.02, ax) * (1 - sm(0.088, 0.118, ax)) \
     * G(y, 0.019, 0.014) * sm(0.3, 0.7, ca)
```

- **Values**: corner bones 43 mm out (not 33); lower teeth 5 mm down
  behind the lip (not 3 mm over it).
- **Status**: proven. Every earlier pose failure (tooth row, pinched
  smile, dead cheek, still brows) was the weights.
- **Trap**: weights for a base skeleton break when a wider fitted head
  is skinned to it. Test each face bone with a large pose (30 mm cheek
  lift, difference image) before tuning any expression.

### 7.4 A character's own eye colour and size

- **Values**: iris pale khaki → dark brown `0x4a3524`; eye scale
  1.0 → 1.1; `lidDrop` 0.105 (per-look numbers, 7.1). **Status**:
  proven: the gaze reads at first glance at phone size.
- **Trap**: a pale iris vanishes into the white at phone size. Pick
  iris value contrast first.

### 7.5 Face regions in the shader, measured in the rest pose

- **Look**: red wet lips, glossy lids, flushed matt cheeks, an oily
  nose, fixed shade in the sockets and under nose, lip and cheekbone.
- **API**: Gaussian blobs in rest-pose model space (`vRest`) about a
  head-centre uniform, in the skin branch (`onBeforeCompile`; on
  `WebGPURenderer`, `colorNode` / `roughnessNode`).

```glsl
vec3 q = vRest - vec3(0.0, uHeadY, 0.0);
float ax = abs(q.x), front = smoothstep(.03, .075, q.z);
float socket = front*exp(-pow((ax-.056)/.036,2.)-pow((q.y-.008)/.015,2.));
gTA.rgb *= mix(vec3(1.), vec3(.56,.5,.52), min(1., .62*socket + ...));
gTA.a = clamp(gTA.a - .3*lips - .2*lid - .14*oily + .1*cheek, .2, 1.);
```

- **Values**: `uHeadY` = head joint read in the rest pose, before
  `applyFit` moves it 2 cm, + 0.15 m; lip line q.y = -0.0925 m,
  half-width 0.042 m; socket ×0.56; lips ×(0.9, 0.66, 0.64),
  roughness -0.3; pores from a grain texture, 52× and 17×, 1.1 to 3.2 m.
- **Status**: failed until that fix (lip red lay above the lip, socket
  shade on the brows); unproven since.
- **Trap**: model-space masks need a reference that cannot drift; or
  bake region masks into the atlas or a vertex attribute. Debug with
  false colour (magenta sockets, green lips), not a beauty render.
  Before a third fix on one face fault, render the masks (law 2).
- **Source**: `reference/max-ladders.md` §12 rung 1.

### 7.6 Eyes: glint, iris lift, whites, lid shade

- **API**: a fragment-shader branch found by roughness < 0.16 and
  metalness < 0.1; whites also darkened in the baked texture.
- **Values**: glint `pow(N·dir, 260)` toward view-space
  (-0.2, 0.08, 0.98), mixed 0.65 to (0.95, 0.93, 0.9); dark irises
  +0.3 × own colour; whites -26%; lid shade 50%, gone by mid-iris.
- **Status**: unproven; five partial tries ("pinprick lights").
- **Trap**: a painted glint ignores the sun. Give the eye its own
  material slot; found by roughness, any glossy surface is an eye.
  Lids that are shells on a large shallow ball are geometry (7.12).

### 7.7 Brim shade as a baked height band

- **API**: skin above a rest-pose height multiplied by a warm dark; a
  `uBrim` uniform (height, depth) per hat.
- **Values**: `BRIM_SHADE` hard hat 0.9, straw 1, felt 0.85, cap 0.6;
  brim at head joint + 0.21 m; skin ×(0.27, 0.22, 0.24) over 13 cm;
  the eye takes about half (×0.52) and its glint -62%.
- **Status**: unproven; four partial tries.
- **Trap**: painted shade "does not move with the hour", and a 2048
  map over 120 m cannot resolve a 5 cm brim: use light (7.12). Shade
  the eyes too, or dark sockets hold two white glints.

### 7.8 Expression and lid values

- **Look**: brows lift, lids open, a one-sided smile takes the cheek,
  a head cock, parted lips that breathe; bones driven by `attend`.
- **Values**: `attend` 0 → 1 at `dt * 3` (about 0.3 s); squint 1.15
  leaning side, 0.45 other; corner lift `0.0075 + 0.042 *
  clamp(smile, -0.1, 0.1)` × 1.28 / 0.74 by side; `lidDrop` floor
  0.06; `browRest` -0.22 levels brows painted in a V.
- **Status**: unproven; critics wanted opposite lids, "a held grimace".
- **Trap**: judged on 7.5's offset masks and 7.3's dead brows.
  Re-judge first; tuning by eye on a broken rig is noise.

### 7.9 Character light: wrap and a grey fill

- **Status**: proven for a face under a brim and dark cloth in sun;
  entry and code in 2.10. Talk reflector 2.12; underground 2.6c.
- **Trap**: a saturated complementary fill on skin or dark cloth gives
  black. Grey the fill.

### 7.10 Bone-sphere culling for skinned bodies

- **Look**: none; it buys draws. Unculled, every body drew in every
  pass and cast into the near shadow map from far away.
- **API**: set `SkinnedMesh.boundingSphere` from the bones each frame,
  then `frustumCulled = true`. `computeBoundingSphere()` skins every
  vertex on the CPU: too slow per frame.

```ts
// the Western room
_box.makeEmpty();
for (const b of m.skeleton.bones)
  _box.expandByPoint(_p.setFromMatrixPosition(b.matrixWorld));
_box.getBoundingSphere(s = m.boundingSphere!);
s.radius += pad + 0.5;            // bones are one frame old
s.applyMatrix4(_inv.copy(m.matrixWorld).invert());
```

- **Values**: pad = max(1, 0.35 × bind-pose radius) m, plus 0.5;
  rescan every 30 frames; worn things under 1.5 m use the body's.
- **Cost / status**: camp at 72 draws, 108k triangles; proven (1.4).
- **Trap**: the same pass gives each footprint (lowest bone, half
  breadth) for 2.4's contact disc.
- **Variant** (built, no per-frame cost): one fixed sphere, the rest
  shape's grown by half plus 1.5 m; −310k triangles, −23 draws.

### 7.11 Failed or unproven here

- **Bodies in code**: one night gave "the same mannequin"; use a rig.
- **Painted face shadow** (failed): on "smooth eggs"; shape first.
- **Patterns on skinned bodies** (worked): in `vRest`, projected on
  the normal's dominant axis.
- **Verlet cape** (failed): a 17 × 14 sheet "will not hold pleats".
- **Horse coat**: long fur reads as wood, sleek as plastic; go matte.
- **Spring coat tails** (partial): at a sprint "two stiff boards".

### 7.12 Untried here

Costs are estimates.

- **Lids that wrap the eye**: thick, occluding the sclera, in Blender.
- **Refractive eye**: `refract(V, N, 1/1.336)` × iris depth. Cheap.
- **Face shadow**: dialogue-only shadowed `SpotLight`; replaces 7.7.
- **Skin**: pre-integrated, curvature by `fwidth`; then SSS. §12 1-2.
- **Hair**: `alphaHash` cards; same `alphaTest` in
  `customDepthMaterial`.
- **Fur locks** (built, "toy bear"): ~400 tufts, 15.5k tris; wolf 0.17
  width per length (0.11 reads as quills); past 35 m keep `(35/d)^1.5`.
- **Cloth**: `sheen`, `sheenRoughness`; capes by XPBD or springbone.
- **People as numbers**: ~130 named offsets plus age, build, seed.
- **Enemies as shapes**: a silhouette per kind at 30 m; elites by shape,
  not tint.
- **Crowds**: instanced skinning (WebGPU only) or bone textures. §13.
- **Source**: `reference/max-ladders.md` §12, §13;
  `reference/threejs-ecosystem.md` §2.17, §3.8.

## 8. Motion

No critic has judged motion; reviews saw stills. One entry is proven,
one measured, the rest a ladder. No room uses `AnimationMixer`: bones
are posed in code every frame.

### 8.1 Gaze: the head takes 86%, the eyes snap to the rest

- **Look**: a resident spoken to turns and holds eye contact, with no
  stare left after a camera cut.
- **API**: `Bone.quaternion` on the head times a Y aim; eye `rotation`
  from the target in the head's frame after `updateWorldMatrix`.

```ts
// the industrial town room
head.updateWorldMatrix(true, false);        // this frame's pose
_a.copy(target).applyMatrix4(_inv.copy(head.matrixWorld).invert());
const want = clamp(Math.atan2(_a.x, _a.z) * 0.86, -0.8, 0.8);
headAim += (want - headAim) * Math.min(1, dt * 6);
// ...then the eyes, again in the head's frame as posed this frame
ey = clamp(Math.atan2(_a.x, _a.z) * 0.8 + glance * 0.05, -.4, .4);
const focus = Math.atan2(halfEyeSpacing, Math.max(eyeAt ? 3 : .7, dist));
if (eyeAt) gazeYaw = ey;                     // held: snap, or it lags a cut
else gazeYaw += (ey - gazeYaw) * (1 - Math.exp(-dt * 36));
```

- **Values**: head 0.86, ±0.8 rad, `dt * 6`; eyes 0.8 of the rest,
  ±0.4 rad; vergence for 3 m; free gaze `dt * 36`; glance every 1.5
  to 5 s. **Status**: proven.
- **Trap**: aim from this frame's pose, not the last drawn one.
  Vergence on a camera at 0.7 m is cross-eyed: clamp the focus. Take
  stills with open lids and the head toward the lens.
- **Source**: `reference/max-ladders.md` §13 rung 2.

### 8.2 Planted feet: the stride as long as the ground covered

- **API**: none in three (only iterative `CCDIKSolver`). A per-body
  stride in the body's frame, then a closed-form two-bone solve.

```ts
// the Western room: the ground a planted foot can cover sets the duty
const duty = moving ? Math.min(0.62, Math.max(0.2, (reach * hz) / speed)) : 0.6;
const S = moving ? (speed * duty) / hz : 0;   // stride length
if (f.down) {                                 // ground carries it back,
  const x = f.x - dx * speed * dt, z = f.z - dz * speed * dt;
  f.x = x * cy + z * sy; f.z = -x * sy + z * cy;  // still while turning
}
// two-bone IK, law of cosines
const d = clamp(dist, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
mid = Math.PI - Math.acos(clamp((l1*l1 + l2*l2 - d*d) / (2*l1*l2), -1, 1));
root = Math.acos(clamp((l1*l1 + d*d - l2*l2) / (2*l1*d), -1, 1));
```

- **Values**: reach `0.86 - 0.07 * run`; cadence `0.86 + 0.13 *
  min(speed, 7.5) + 0.12 * sprint` Hz; strikes at phase 0.25 and 0.75;
  duty 0.2 to 0.62 (walks overlap, runs fly); heel `(0.38 - 0.08 *
  run) * S` ahead of the hip; hips drop at most 0.1 m; a standing foot
  0.09 m off its mark steps back in 0.22 s; travel direction is the
  median of three frames (single frames read 70° off).
- **Cost / status**: a dozen sines per body, no allocation; measured,
  not judged. Sole slide as share of speed, off → on: walk 84 → 3%,
  run 41 → 13%, sprint 69 → 20%, townsperson 124 → 26%, swing 104 → 45%.
- **Trap**: flat-plane feet float or sink on stairs and slopes (8.4)
  and on terrain LOD without 1.4c's offset. Tell a knocked-back body
  its speed, or it slides. Keep a `planted` switch for before/after.
- **Another body**: cadence `1.0 + 0.185 · min(v, 7.6)`, reach
  `0.74 − 0.04 · run`, slip 0.8 to 2.3 cm/m. Measure; don't copy.
- **Quadrupeds: measure the stride from the rig**: sum planted hoof
  backswing over 360 phases; phase += `speed · dt / cycle · 2π`. Walk/
  trot/gallop m: horse 1.039, 2.506, 6.519; ram 0.869, 2.108, 5.647.
- **Source**: `reference/max-ladders.md` §13 rungs 1 to 2;
  `reference/procedural-authoring.md` §7.

### 8.3 Failed or unproven here

Built, judged only by the builder on its own strips.

- **Heads that look**: the player's at the camera's look. Unjudged.
- **Weight**: landing spring 90, damping 13 (critical ~19). Partial.
- **Blends**: first-order eases (`1 - exp(-dt * k)`), not springs.
- **Attack anatomy**: the cut steps in; the second has no wind-up.
- **Hit chain**: hit-stop `0.04 + 0.07 heavy + 0.03 crit + 0.04 kill`
  s; the flash hid the held frames: use a rim (§9).
- **Idle**: breath 1.7 rad/s, shift ~9 s; still "no fidget".

### 8.4 Untried here

`reference/max-ladders.md` §13, three.js 0.187. CPU work on bones,
same on WebGPU and WebGL2. Costs are estimates; most are cheap.

- **Clip blending** (rung 1): `crossFadeTo`, `syncWith`; fades pop.
- **Feet on slopes** (rung 2): a height probe per foot, pelvis lowered.
- **Distance matching** (rung 2): starts and stops by distance left.
- **Inertial blending** (rung 3): decay offsets by a damped spring.
- **Weight** (rung 3): lean from acceleration; landing spring 120/0.89.
- **Secondary motion** (rung 3): `@pixiv/three-vrm-springbone` chains.
- **Attack anatomy**: enemy tell + strike ≥ 1/3 s, end pose ≥ 1/6 s.
- **Powered ragdoll** (rung 5): `RapierPhysics.js`; 2 or 3 on phone.
- **Motion matching** (rung 4): score gait poses against a trajectory.
- **Faces in motion** (rung 6): visemes on jaw bones; timed blinks.
- **Crowds** (rung 6): `computeBoneTexture()`; far bodies pose less.
- **Response**: under 50 ms press to pixel; no frame over 20 ms.
- **A motion board**: strips, not stills, with 8.2's slide number.
- **Source**: `reference/max-ladders.md` §13;
  `reference/procedural-authoring.md` §7.

## 9. Effects and camera

What a fight looks like and where the lens stands. Two techniques are
proven: a hit drawn as a rim, and one warning per spot. The particle
port only made particles draw again. The camera's biggest win was
moving the spawn point. Most top rungs are untried.

### 9.1 A hit drawn as a hot rim, not a white body

- **API**: a fresnel term in the lit material's `emissiveNode`, mixed
  in by a `uniform` the game writes per hit. On WebGL, patch
  `outgoingLight` in `onBeforeCompile`.

```ts
// the Western room
const edge = pow(float(1).sub(max(dot(normalView,
  positionViewDirection), 0)), 2.6);
m.emissiveNode = mix(glow, u.uFlashCol.mul(edge.mul(0.9).add(0.015)),
  u.uFlash);   // uFlashCol = (3, 1.9, 1.1), amber over 1
```

- **Values**: the Western room rim power 2.6, gain 0.9, middle 0.015.
  The industrial town room (WebGL) power 3.0, gain 0.8, middle 0.04 with
  the body ×1.3, colour per state. Pine Hollow body ×(1 + 1.1 · flash),
  rim (1.0, 0.5, 0.2) · (0.012 + 0.14 · fr²). Failed: a flash of (3,
  2.6, 2.2), near white.
- **Cost / status**: none, one term in a drawn material; proven.
- **Trap**: keep the middle near zero. A pale albedo has no room above
  its colour, so a whole-body lift still reads as "white paper".
- **Trap**: keep the flash short and under the bloom threshold
  (law 9), or phone frames wash pale through a fight.
- **Trap**: put this entry in every fight lane's brief (§11.3).
- **Source**: `reference/max-ladders.md` §14.

### 9.1b Prove an effect draws before tuning it

- **Failure**: additive tells wrote zero alpha, and `AdditiveBlending`
  is `SRC_ALPHA, ONE`, so they drew nothing. A canvas `destination-in`
  mask cleared the atlas's glow and smoke cells, so every flame, spark
  and ember sampled an empty texture. Recipes went 3 to 6× over white.
- **Rule**: in the baseline (§11.2), stage every effect once and count
  the pixels it changes against a frame without it. Clip canvas masks
  to their cell. Status: built.

### 9.2 Points on WebGPU: an instanced quad twin

- **API**: `InstancedBufferGeometry` (one quad) whose
  `InstancedBufferAttribute`s wrap the `Points` cloud's own arrays
  (`DynamicDrawUsage`); a `vertexNode` that sizes the quad in pixels;
  `CustomBlending` with `OneFactor`, `OneMinusSrcAlphaFactor`
  (premultiplied; negative alpha marks additive glow); an `mrtNode`
  that writes dust coverage as the GTAO veil.

```ts
// the Western room
m.vertexNode = Fn(() => {
  const mv = cameraViewMatrix.mul(vec4(iPos, 1));
  const px = iSize.mul(scale).div(max(mv.z.negate(), 0.05)).min(420);
  const clip = cameraProjectionMatrix.mul(mv);
  return vec4(clip.xy.add(corner.mul(px).div(screenSize).mul(clip.w)),
    clip.z, clip.w);
})();
// a puff is a cut stone of dust, not a coin: five to seven sides
const seg = float(Math.PI * 2).div(floor(seed.mul(3)).add(5));
```

- **Values**: quad capped at 420 px; fades in from 0.5 to 1.6 m off the
  lens. Dust lit 0.62 at foot to 1.06 at top, colour 75% toward the
  ground's hue, ×0.7 light, never brighter than sunlit sand. A glow
  (alpha < 0) is round, `(1 - r²)³`, no veil. MRT:
  `normal: vec4(0, 0, 0, veil)`, `velocity: vec4(0)`.
- **Cost / status**: one instanced draw per cloud, not timed; proven as
  a port (without it every particle is one pixel), unproven as a look.
- **Trap**: adopt new `Points` every frame; adopting every 20 frames
  hides a mid-play cloud for up to 20 frames.
- **Trap**: write the veil and use the MRT blend mode (1.7), or GTAO
  draws each puff as a dark disc. Zero velocity means TRAA and blur
  treat particles as still.
- **Source**: `reference/max-ladders.md` §14 rung 1;
  `reference/threejs-ecosystem.md` §2.15.

### 9.3 One warning per spot

- **API**: none in three; a check in the code that packs the rings
  into one instanced draw.

```ts
// the industrial town room: two warnings for one spot are one warning
for (let k = 0; k < n && twin < 0; k++) {
  const p = k * 4;
  if (B[p + 2] === 0 && C[p + 1] === t.u.uInner.value
    && Math.abs(A[p] - m.position.x) < 0.5
    && Math.abs(A[p + 2] - m.position.z) < 0.5
    && Math.abs(B[p] - m.scale.x) < 0.15 * m.scale.x) twin = p;
}
if (twin >= 0) B[twin + 3] = Math.max(B[twin + 3], t.u.uT.value),
  C[twin + 2] = Math.max(C[twin + 2], t.u.uFade.value);  // fold in
```

- **Values**: same shape and inner radius, centres within 0.5 m, scale
  within 15%.
- **Cost / status**: fewer instances, no new draw; proven ("fill is
  half as heavy"), though the ring still reads stronger than the fight.
- **Trap**: additive overlays stack silently; dedupe when you pack.
  Never make a warning brighter than the fight (9.6).

### 9.4 A screen-door mask for posts before the lens

- **API**: `maskNode` (or `discard`) against `uniform`s the camera
  writes each frame (lens, hero), on an interleaved-gradient dither of
  the screen position. Use it where a blocker is merged into its
  cell's draw (1.4) and cannot fade by opacity.

```glsl
// the moss room: cut in the hero's shape, every non-living material
vec3 toH = uPlayer.xyz + vec3(0.0, 0.95, 0.0) - uCamPos;
float hl = length(toH); vec3 hd = toH / max(hl, 0.001);
vec3 toF = vWp - uCamPos; float along = dot(toF, hd);
if (hl < 15.0 && hl > 2.0 && along > 0.0 && along < hl - 0.45) {
  vec3 atH = uCamPos + toF * (hl / max(along, 0.001));
  float hy = clamp(atH.y - uPlayer.y, 0.3, 1.5);
  float off = length(atH - vec3(uPlayer.x, uPlayer.y + hy, uPlayer.z));
  float th = fract(dot(gl_FragCoord.xy, vec2(0.7548777, 0.5698403)));
  if (off < mix(0.42, 0.74, smoothstep(0.3, 0.8, hy)) * (0.78 + 0.22 * th)) discard;
}
```

- **Values**: hero 2 to 15 m off; cut ends 0.45 m before the hero. The
  Western room's timber-only form: gone within 0.45 m of the
  lens-to-chest line, back by 0.8 m, band ends 0.9 to 0.45 m before the
  chest, and anything within 0.5 to 1.0 m of the lens. Never cut walls:
  a hole shows the empty house.
- **Foliage**: drop whole clumps, never dither (under an edge pass
  every hole is an edge). Cut a clump whose centre is within 3 m of
  the lens-to-hero line, and anything within 0.9 m of the lens. In a
  lineless photoreal room a leaf dither works if fully gone inside 45%
  of its fade range (6.11).
- **Unmerged meshes** (Pine Hollow, built): dither uprights up to
  0.6 m radius inside a lens-to-hero cone; hidden-hero frames 58 → 0.
- **Cost / status**: a few ALU ops per fragment, no draw; the
  hero-shaped cut is proven (composition 5 → 8), timber-only unproven.
- **Trap**: a mask keyed on one material misses everything else on
  the line; plants and folk need their own fade. Keep the mask out of
  the shadow pass.
- **Trap**: make the camera's pass-through list and the masked list
  one list, or unmasked posts push the boom (wall pops 21 → 6). A
  sweep that skips thin cylinders (0.72 m) also passes through folk.
- **Source**: `reference/max-ladders.md` §17 rung 1.

### 9.5 A composed first frame

- **Look**: a street with a vanishing point, a landmark, a person at
  10 m, sun on the ground.
- **API**: none; a spawn constant used only for a fresh game, then
  `cameraRig.snap(player.yaw + Math.PI, 0.16)`.
- **Values**: the industrial town room's spawn moved 22 m west, off the
  fountain in a building's shadow, yaw down the street, a quest giver at
  10 m.
- **Cost / status**: none; proven, "the largest single move on a hero
  frame so far".
- **Trap**: shoot the hero frame first, move the camera before any
  shader, and dress what the frame holds on a phone.
- **Trap**: update the camera rig once before the first render, or it
  starts at the origin (a first frame came out 236 m underground).
- **Source**: `reference/max-ladders.md` §17 rung 4.

### 9.5b Travel framing as numbers, and a boom that respects walls

- **Framing**: boom / feet at (screen height) / shoulder: portrait
  6.6 m / 0.15 / 0.5 m, landscape 5.7 / 0.10 / 0.6, desktop 6.1 /
  0.20 / 0.7. Solve tilt from depth:
  `tilt = atan(-(feetNdc · tan(vfov / 2) + anchor / depth))`. Lens is a
  0.22 m ball. Measure the hero's share of screen height per layout
  with a projection script first.
- **Boom**: swings tried cheapest first, `[shoulder kept, swing up
  rad]` = `[[1,0],[1,0.15],[0,0],[1,0.3],[0,0.15],[1,0.45],[0,0.3],
  [1,0.6],[0,0.45],[1,0.75],[0,0.6],[0,0.75]]`. Looks 1.3× further
  than it reaches; in at damp 25 (at most 8.5 m/s), out at 1.6 (at most
  2.6 m/s). Look-ahead 0.18 and 0.45 s of turn, 0.3 and 0.6 s of walk;
  tilt at most 2.5 rad/s; 0.36 m pad round crowns; a beast dithers out
  from 85 to 25 cm off the lens; mounted pivot 0.53 m higher.
- **Cost / status**: built, not closed; arm pops 494 → 55, but 8 walk
  frames in a solid and 14 of 102 talk scenes still bad.
- **Trap**: in Rapier `castShape`, pass `!leaving` as
  `stopAtPenetration`; `true` makes a touching boom slam in and out.
- **Trap**: put hero-only colliders in a group the camera ignores.
- **Trap**: judge by bots, not stills. Replay the critic's input, log
  boom and hero visibility every 0.25 s, count pops, lens-in-solid
  frames and blocked talk shots (§11.6).

### 9.5c The first-person weapon layer, lit by the world

- **Values**: own scene and light. Sun copies the world sun's
  direction at 0.10 + 0.62 × (canopy shade at the hero) of its
  intensity; hemisphere copies sky and ground colours at 1.45 to 1.8×;
  a `0xffcf9a` lantern point light underground. Failed: a fixed sun
  3.6 and fill 2.6 glowed in the dark. Patchy wear; sleeves match.
- **Cost / status**: built; "handguns have no hand".
- **Trap**: no reflection map with a saturated zenith (blue barrel);
  metal without reflections draws black. Keep sights off the target,
  the hand on screen at every aspect, and a warm-up pass (1.5).

### 9.6 Failed or unproven here

- **Attacker carries warning red**: `0xff2a1a`, 0.3 + 0.4 × charge.
- **Duel lean by foe count** (1 to 2, ×1.12 past two): failed; frame
  on the threat's screen position instead.
- **Hit light**: 0.1 s, `0xffc37a`/`0xff6a48`, 4.2 m, 1.6; too short.
- **Effect shapes** (ray stars, facet arcs, cut-star muzzle): unjudged.
- **ShaderPort for effects**: unmatched effects draw nothing (1.6).
- **Flame near lens**: a lens-faced flare sized to the flame; failed.

### 9.7 Untried here

Costs here are estimates.

- **Spring arm**: three-mesh-bvh `shapecast`, 9.4's dither; cheap.
- **Hit-stop** (ms): light 50, heavy 90, kill 80, boss 260; 4% speed.
- **A real lens**: `dof()`, `motionBlur()`, `lensflare()`; heavy.
- **Top-rung particles**: `softParticles()`, `instancedArray()`; medium.
- **Heat and glass**: `viewportSharedTexture()` offset reads; cheap.
- **Lit effects at scale**: `ClusteredLighting`; §14 rung 4.
- **The world answers**: `DecalGeometry`, `ConvexObjectBreaker`; cheap.
- **Sound follows picture**: `PositionalAudio`, one event per hit.
- **Directed moments**: `CatmullRomCurve3` rails, letterbox; free.
- **Source**: `reference/max-ladders.md` §14, §17, §18;
  `reference/threejs-ecosystem.md` §2.7, §2.8, §2.15.

## 10. The image and the HUD

The last passes: anti-aliasing, tone map, grade, exposure, bloom, grain,
sharpening, loading screen, HUD. Build the chain early; tune the world
under it.

### 10.1 Edges: TRAA on desktop, MSAA 4 plus FXAA in tones on the phone

- **API**: desktop `traa(beauty, depth, velocity, camera)` from
  `three/addons/tsl/display/TRAANode.js`, fed by a `velocity` target in
  the scene pass's `mrt()`; needs MSAA off. Phone:
  `pass(scene, camera, { samples: 4 })`, grade without grain, `fxaa()`
  (`FXAANode.js`) on `pow(rgb, 1/2.2)`, back with `pow(2.2)`, then
  grain. WebGL: `WebGLRenderTarget({ samples })` 4 high/ultra, 2 medium,
  0 low; no TAA.
- **Cost / status**: not measured; proven, it ended phone stair-steps.
- **Trap**: MSAA averages linear HDR (a sunlit edge on shade is 10:1),
  so more samples do not help; a pass in display tones does. WebGPU has
  no 2× MSAA; use 4. Run FXAA after any post-drawn line (10.12).
- **Trap**: GTAO's temporal filter rides on TRAA: set
  `occ.useTemporalFiltering` from the same switch as `traa()`.
- **Trap**: over alpha-cut forest cards TRAA loses their soft edges
  and GTAO outlines each; keep MSAA 4 with 6.11's `fwidth` alpha, or
  try `alphaHash` under TRAA (untried).
- **Source**: `reference/max-ladders.md` §15, `threejs-ecosystem.md`
  §2.1.

### 10.2 A hue-preserving tone map, contrast by luma in the darks

- **API**: `renderer.toneMapping = THREE.NoToneMapping`; one TSL `Fn`
  as the `RenderPipeline`'s `outputNode`, reading scene, bloom and
  shafts in linear; `filmic()` is the ACES fit.
- **Code** (the Western room):

```ts
const peak = max(col.r, max(col.g, col.b));     // map peak, scale rest
col.assign(mix(filmic(col),
  col.mul(filmic(peak).div(max(peak, 1e-4))), 0.55));
const byChannel = col.mul(col).mul(col.mul(-2).add(3));
const lc = dot(col, LUMA);
const byLight = col.mul(lc.mul(lc.mul(-2).add(3)));
const dark = float(1).sub(smoothstep(0.16, 0.42, lc));
col.assign(mix(col, mix(byChannel, byLight, dark), 0.5));
// the curve tops out near 0.9: carry the brightest tenth to white
col.mulAssign(max(dot(col, LUMA).sub(0.66), 0).add(1));
```

- **Values**: exposure × 0.58 first; before contrast, saturation 1.1,
  shadow lift +(0.01, 0, 0.0225) fading by luma 0.35, highlight tint
  ×(1.05, 1, 0.92) from luma 0.4 to 1; vignette `1 - r² × 0.75`.
- **Cost / status**: one full-screen pass; proven: ended magenta
  shade, frame peaks 0.85–0.93 to 0.89–0.97 (paintings 0.95–1.0).
- **Trap**: an S-curve per channel turns dark reds magenta; use luma in
  the darks. The top lift burns small pale things: give a coin a dark
  edge. The very top is still short (a sun at 0.90 against 0.97).
- **Source**: max-ladders §16 rung 2, threejs-ecosystem §2.9.

### 10.3 the industrial town room's chain: peak-channel ACES, pivot contrast, a toe

- **API**: 10.2's aims on WebGL. `NoToneMapping`; scene into a
  `HalfFloatType` `WebGLRenderTarget` with a `DepthTexture`; full-screen
  `ShaderMaterial` passes: half-res obscurance, 6-mip bloom (10.5),
  quarter-res ray blurs (section 3), one final pass that sharpens
  (10.7), shades, tone maps, grades, lifts and dithers.
- **Code** (the industrial town room):

```glsl
float m = max(col.r, max(col.g, col.b));    // peak keeps hue; sources
col = mix(col * (aces(vec3(m)).r / max(m, 1e-4)), aces(col),
          0.4 + 0.45 * smoothstep(2.5, 6.0, m));    // still burn white
// pivot contrast round 0.18: a linear offset clips dark channels to 0
float grey = 0.18, value = clamp(l, 1e-5, 1.0 - 1e-5);
float odds = pow(value * (1.0 - grey) / ((1.0 - value) * grey), uContrast);
col *= (grey * odds / (1.0 - grey + grey * odds)) / value;
col = linearToOutputTexel(vec4(max(col, 0.0), 1.0)).rgb;
float k = 1.0 - clamp(dot(col, LUMA), 0.0, 1.0);  // toe: darks sit
k *= k; col += uLift.rgb * (uLift.a * k * k);     // on a coloured floor
```

- **Values** (eased by night and interior; tints by `smoothstep(0, 0.8,
  l)`; vibrance `uVib * (1 - (mx-mn)/mx) * smoothstep(0.02, 0.3, l)`):

| Grade           | Day               | Night            | Indoors          |
|-----------------|-------------------|------------------|------------------|
| Toe rgb, height | .62 .66 .69, .045 | .30 .55 1.0, .10 | .42 .60 1.0, .09 |
| Saturation      | 0.98              | 1.05             | as night         |
| Vibrance        | 0.09              | 0.30             | as night         |
| Pivot contrast  | 1.06              | 1.04             | as night         |
| Shadow tint     | .92 1.0 1.08      | .84 .96 1.16     | by hour          |
| Highlight tint  | 1.05 1.0 .93      | 1.0 1.0 1.04     | by hour          |
| Exposure gain   | 1.1               | 0.9              | as night         |

  Obscurance fades 0.55 to 2.5, to 48 m, max 0.56, 7/9/12 taps; vignette
  0.42.
- **Cost / status**: not measured; kept, not isolated, credited with
  the room's two best frames.
- **Trap**: the toe goes on after output encoding: its numbers are
  display values. An emitter's shader falloff above 1.0 vanishes in
  the clip: scale it with luminance or apply it after exposure.
- **Source**: max-ladders §16 rung 2.

### 10.4 Exposure: a light meter underground, a constant per key outdoors

- **API**: a 16×9 `THREE.RenderTarget` of mean log luma (16 taps a
  cell) via `THREE.QuadMesh`, read by `readRenderTargetPixelsAsync`
  every 8th frame into an exposure `uniform`. Or a constant per key.
- **Code** (the Western room, CPU; middle cells count double, `seen` =
  2^mean, `seenTop` = 2^mean of the brightest eighth):

```ts
const dark = 1 - smoothstep(skyAtPoint(camera.position), 0.02, 0.3);
const open = seen > 0 ? clamp(Math.min(0.16 / (seen * fx.exposure),
  0.24 / (seenTop * fx.exposure)), 0.65, 1.7) : 1.6;
// outdoors: stop down for sunlit sand, never in a storm
const day = seen > 0 ? 1 - (1 - clamp(0.42 / (seen * fx.exposure),
  0.66, 1)) * (1 - Math.min(1, air.dust.value * 2)) : 1;
eye += ((1 + dark * (open - 1)) * (1 + (1 - dark) * (day - 1)) - eye)
  * Math.min(1, dt * 1.5);
```

- **Values**: keys 0.16 (mean), 0.24 (top), 0.42 outdoors down to
  0.66; eye 0.65 to 1.7 by baked sky visibility (2.6); ~0.7 s; start
  1.6. The industrial town room `k.exposure × lerp(1.1, 0.9, night)`.
- **Cost / status**: a draw and readback per 8 frames; unproven: fixed
  caves (lum 0.261 to 0.298, painting 0.297), suspected in blown frames.
- **Trap**: the meter cannot tell a white shirt in close-up from a
  bright scene: clamp exposure for talk shots or meter the face.
- **Trap**: under eye adaptation a darker albedo barely shows; scale
  the lit result in the material (10.13), judge with exposure locked.
- **Source**: max-ladders §16 rung 1.

### 10.5 Bloom tight and high: only emitters glow

- **API**: `bloom(input, strength, radius, threshold)` from
  `three/addons/tsl/display/BloomNode.js` (5 mips), added in linear
  before exposure, on the TRAA output. WebGL: own mips or
  `UnrealBloomPass`.
- **Values**: the Western room `bloom(hdr, 0.22, 0.7, 1.15)`. The
  industrial town room: 6 mips from half res, 4-tap prefilter clamped at
  10, soft knee 0.5 at 1.0 on the peak channel, upsamples added at 0.49
  (tight glow), strength 0.32.
- **Cost / status**: not measured; proven: lanterns got panes, detail
  1.60 to 2.84, saturated yellow 1.14% to 0.25%, with the emitter fix.
- **Trap**: bloom needs bounded emitters: glass at (6.5, 3.4, 1.0)
  clipped to saturated yellow, (3.15, 2.3, 2.0) read white; aim near
  R:G:B 3 : 2 : 1 (section 4). Halos only on visible sources (2.11).
- **Trap**: a room that keeps its old bloom logs it as a departure with
  a before/after frame, or a glow fault can never rule it out.
- **Source**: max-ladders §16 rung 4, threejs-ecosystem §2.7.

### 10.6 Grain and dither scaled by brightness

- **API**: a hash `fract(sin(dot(screenCoordinate + fract(time) × 61,
  (12.9898, 78.233))) × 43758.5453)` in the output node.
- **Values**: `(g - 0.5) × (luma × 0.012 + 0.005)` in linear, new each
  frame; phone after FXAA. WebGL: same hash on `gl_FragCoord` after
  encoding, ±0.75 of an 8-bit step.
- **Cost / status**: a few instructions; proven, skies without bands.
- **Trap**: constant-amplitude grain speckles the darks. Grain before
  FXAA makes every speck an edge (10.1).
- **Source**: max-ladders §16 rung 4.

### 10.7 Contrast-adaptive sharpening, scaled by the canvas stretch

- **API**: WebGPU `sharpen()` from `SharpenNode.js` (untried). WebGL:
  AMD's CAS in the final pass, on scene colour before bloom.
- **Code** (the industrial town room; `e`, `b h d f`: `sEnc` of pixel
  and neighbours):

```glsl
// reversible tone map so the weights see what the eye sees
vec3 sEnc(vec3 c) { c *= uExposure; return sqrt(c / (1.0 + max(c.r, max(c.g, c.b)))); }
vec3 mn = min(e, min(min(b, h), min(d, f)));
vec3 mx = max(e, max(max(b, h), max(d, f)));
vec3 w = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-4), 0.0, 1.0))
       * (-1.0 / mix(8.0, 5.0, uSharp));
// clamp to the local range: no overshoot, no halo
vec3 s = min(clamp((e + (b + h + d + f) * w) / (1.0 + 4.0 * w), mn, mx), 0.999);
s *= s; return s / (1.0 - max(s.r, max(s.g, s.b))) / max(uExposure, 1e-4);
```

- **Values**: 1 low/medium, 0.7 high, 0.5 ultra, × `0.5 + 0.5 ×
  clamp(dpr / pixelRatio - 1, 0, 1)`; off under speed blur. Dynamic
  res over 45 frames: >1/50 s scale × 0.9, <1/58 s × 1.06, 0.55 to 1,
  at most every 1.5 s; drop a tier if 0.55 fails for 10 s.
- **Cost / status**: four taps; kept, not isolated. Texture aliasing
  needs TAA; sharpening cannot fix it.
- **Trap**: sharpen in a tone-mapped space and clamp to the local
  range, or every HDR emitter gets a dark ring.
- **Source**: max-ladders §15 rung 4.

### 10.8 The loading screen is a game frame

- **API**: none in three: a capture of the running game as the CSS
  background, landscape and portrait (`max-aspect-ratio: 3/4`), under a
  dark gradient (alpha .52 to .86) for the type. Webp, 227 / 178 KB.
- **Cost / status**: none; proven in three rooms (a painted backdrop
  read "like AI concept art"). Also worked: the title shot re-baked by
  script, held until every shader compiled; or a live dissolve.
- **Trap**: a promise the renderer cannot keep, or a stale still, reads
  as a downgrade. Run the bake script after every look commit. Holding
  the still until warm-up ends (1.5) may cure a light pop (untried).
- **Source**: max-ladders §19 rung 4.

### 10.9 Live look dials, then baked

- **API**: `dial(name, default)` reads `?k=exposure:0.8,fog:0.7` from
  `URLSearchParams` at module load into the TSL graph as constants.
- **Values**: baked at `exposure` 0.58, `sat` 1.1, `contrast` 0.5,
  `peak` 1, `god` 0.7, `key` 0.16, `keytop` 0.24.
- **Cost / status**: none at runtime; proven as a tool.
- **Trap**: bake and delete dials before shipping; `@ts-nocheck` hides
  bad imports.
- **A style spike is a dial of whole looks** (worked): `?look=ink|paint`
  on three fixed cameras, desktop and `?tier=phone`, with a cost table;
  Jake picked within the hour. Delete the losers with the switch; a
  kept `?look=old` goes in `NEXT.md` with a removal date (§11.4).

### 10.10 Failed or unproven here

- **Auto exposure from the frame**: unproven, blind to subject (10.4).
- **The very top of the range**: the lift only scales; tops at ~0.9.
- **Grain at constant amplitude**: failed, speckle in the dark (10.6).

### 10.11 Untried here

Costs are estimates.

- **HUD in the world's language**: MSDF atlases, room palette. Cheap.
- **Interface in motion**: eased, edge-clamped world markers. Cheap.
- **Feedback with a hierarchy**: under six feed lines a minute. Free.
- **The rest of the first ten seconds**: `TransitionNode` fade (1.5).
- **Temporal upscaling**: `taau()`; saves below 0.75 scale. §15.
- **Histogram exposure and a local tone map**: compute. §16; medium.
- **A stock tone curve**: `AgXToneMapping`, `lut3D()`, vs 10.2. Free.
- **Lens bloom without a threshold**: 5 to 6 mips at a few %. Cheap.
- **HDR output**: `outputType: HalfFloatType`; Chrome only. Free.
- **A colour script**: one hue, one accent per place. Free.

### 10.12 A stylised look: an ink line from depth alone

A room may declare a non-photoreal look. Jake asked the moss room to
"double down on some kind of unique art style"; a style spike
(§11.4b) chose ink and wash. Laws 1 to 10 still bite in paint.

- **API**: a `DepthTexture` on the scene target; scene alpha as the
  line's mask, the "veil"; the line after tone curve and grade, before
  vignette, paper tooth, sRGB and dither. No normal pass, no MRT.
- **Code** (the moss room; `dx`, `dy` are `r` css px, 1.25 far to 3
  near):

```glsl
// w = near/z is linear on any plane: its second difference is 0
// except at a silhouette or a crease
float invDepth(vec2 uv){ return 1.0 - texture2D(tDepth, uv).r * (1.0 - uNearFar.x / uNearFar.y); }
float lx = (invDepth(uvw - dx) + invDepth(uvw + dx) - 2.0 * wc) / wc;
float ly = (invDepth(uvw - dy) + invDepth(uvw + dy) - 2.0 * wc) / wc;
float sil = smoothstep(0.022, 0.05, max(-lx, -ly));      // nearer side only
float line = max(sil, crease * 0.75) * pressure;
line *= clamp(sc.a, 0.0, 1.0) * (1.0 - smoothstep(3.0, 6.0, max(sc.r, max(sc.g, sc.b)))); // veil
vec3 ink = min(vec3(0.085, 0.045, 0.062) + col * 0.12, col * 0.42);
col = mix(col, ink, line * 0.92);
```

- **Values**: wobble 2.6 px; crease at a turn over ~35°, all four veil
  taps 0.5 to 0.9, faded 110 to 340 m; pressure 0.72 to 1.22. Veil:
  grass and glow write 0, water its opacity; blended effects set
  `blendSrcAlpha = ZeroFactor`,
  `blendDstAlpha = OneMinusSrcAlphaFactor`.
- **Cost / status**: zero draws, 10 reads a pixel, 1.8 to 1.9 ms with
  or without; built, not proven. Jake: "ok i think ink and wick looks
  cool"; the critic was not blind (§11.5).
- **Trap**: 24-bit depth turns creases to noise past ~400 m: fade
  them. Drawing both sides of a silhouette rings every grass blade.
- **Trap**: a crease needs all four taps veiled, or a meadow turns to
  grey stipple; brightness cannot stand in for the veil (law 9).
- **Trap**: ink lighter than a dark scene glows orange at night: cap it
  at 42%. Dither holes under a line are edges (9.4).

### 10.13 A paint model: a palette that follows the world's state

- **Look**: a "picture book that colours itself in": asleep land is
  bare paper, woken land painted, the living always painted.
- **Values** (the moss room): paper (0.86, 0.79, 0.64); paint 0.7 of
  paper white, the living `mix(0.7, 1.0, 0.55)`; chroma ≤ 0.86; asleep
  land a fixed step under paper; night an indigo wash, not a lamp gain;
  tooth `col *= 1 + (tooth - 0.5) * 0.11`; wake front ±0.17 noise,
  `smoothstep(0.455, 0.5)`, edge 30% darker.
- **Cost / status**: free; built. Strokes take a bearing and distance
  from the eye, never world axes (world-axis sky strokes became hairs).
- **Trap**: law 3 again in paint (asleep land read as snow, firelight
  turned grass lime). Change state in pigment and value, not light
  colour; exempt the living; shoot a new save's first frame.

### 10.14 A quiet HUD, as rules with tests

- **Values** (the moss room): at most five elements at rest, four on a
  phone; the middle 30 to 70% across, 22 to 75% down is the game's; one
  notice lane, 2.5 s an item, repeats folded with a count; tips once.
- **Check**: the rules are pure functions with tests; `hud.check()`
  measures boxes in three layouts and fails on any overlap.
- **Cost / status**: free; built, HUD score 6 to 8. A layout or style
  change is still Jake's call: board first.

## 11. Running a remaster

### 11.1 Two ends, kept apart

- **Handed over** (the session stops here itself): slice built (11.3),
  critic passed or capped (11.5), board and proof frames published,
  all committed or reverted and pushed; `NEXT.md` lists what is owed
  (phone reading, sign-off, open fault ids) and has **"Bible: what was
  wrong or missing"**, a line per entry with its commit, even if empty.
- **Signed** (Jake's end): the phone holds 60 fps in the worst view and
  Jake signs the board. A `/goal` names the hand-over, never this:
  `/goal hand over the remaster of <room> per the bible's §11`.
- **Start the hand-over** at the first of: bar met, two hours before
  the twelfth, a quarter of the usage budget left (Jake: "You have to
  finish and commit what you have also"). Refresh `NEXT.md` and the
  board at every publish, so a cut-off night still hands over.

### 11.2 Before any code

1. **Baseline**: fixed cameras plus a scripted first-play (two to six
   minutes, real input, on sheets); stage each effect, see it draw
   (9.1b).
2. **Declare the look** atop `docs/LOOK.md`: style, time, weather,
   palette, brightest point, what must not change. Open look: 11.4b.
3. **References**: no light, fog or grade change before real references
   give five numbers each in `LOOK.md`: shadow length to height,
   horizon height, brightness steps near to far, far-hill saturation,
   share of sky. Form, material and composition come from 11.9.
4. **Read receipt** (How to read this, 3 and 4): a line per technique
   before an area's first commit; look commits name §; gaps to
   `NEXT.md`.
5. **Phone and tiers**: the phone reading is owed in `NEXT.md`, never
   asked mid-night; shot scripts pass `?tier=` and check the frame says
   so (law 10). Keep old render paths until one phone reading. **Budget
   gate**: §1.2's ceilings in the room note; draws and triangles per
   pass, worst view, both tiers, every look commit.

### 11.3 One night, and who does what

- About 12 hours: 11.2, spikes (11.4), weakest areas in room-note
  order, critic, hand-over. At most three hours on one area before a
  critic round; the slice, not the critic, picks the work. Swap-proof
  work starts beside the spikes: §5, §8, §9, §10, code assets.
- **Staffing** (Jake, 2026-12-22: "opus 5.6 is the new king and
  replaces fable 5.2 for graphics everywhere"). **Opus 5.6** does it
  all, graphics first; start no Fable lane. One lead, at most 3
  subagents, up to two of them look lanes, and one Codex buddy.
  The **lead** builds or merges every look change, judging none
  (11.5). A **look lane** owns one thing; its first commit is a note:
  baseline, design, starting values, traps. **Other lanes**: engine,
  backend, tests, perf, review; a form fault with a numeric test may go as
  "geometry only, not the shader" (5.2); perf works under "the picture
  must not change" (1.8d). **Codex**: 11.10. One lane plays the game
  by real input, sending faults with coordinates and a frame.
- **Briefs** that touch what is drawn, culled or seen paste their §
  *Values* and *Trap* lines first: fight 9.1, camera 9.4 and 9.5b,
  frame 1.2, 1.4, 1.4b, 2.1, 7.10. Lanes wrap up, never killed:
  checkpoint, commit, report (Jake, 2026-12-03); resume, not restart.
- Each lane shoots its own `git archive HEAD` copy, own port, hot
  reload off, one browser; nobody times frames while another shoots
  (1.8d). No merges while a board is shot; read hook results first.

### 11.4 The renderer spike

- Two hours at most: does `WebGPURenderer` run the room, at what draw
  cost in the worst view (§1.1, §1.7)? Size the port first by counting
  `onBeforeCompile` uses and `.replace()`s into three's lighting (1.8).
  It runs headless. Brief: one question, six steps, a paste-ready
  answer.
- **Pass** (about 400 draws desktop, 300 phone, §1.2): swap next row,
  before any shading work. **Over**: draw work on WebGL first (1.4b,
  1.4c, 2.1), then swap. **Fail, or over a session of port**:
  `WebGLRenderer` (1.8, 1.8b); new shading only in the named module,
  patch count in `NEXT.md`. Skip it with over about 15 hand-written
  shaders and no phone reading tonight (1.8b); log it. Push the branch
  that night; tell Jake in a line within the hour, or he asks "ok did
  the webgpu spike fail". A shim is a bridge. Done: every lit material
  a node material (or a `MeshStandardMaterial` with named patches on
  WebGL), unknown shaders error, render base typed, no game imports.

### 11.4b The style spike

An open look gets the first two hours: two or three render-level looks
behind `?look=a|b|c`, default unchanged (10.9); three mechanic-chosen
fixed cameras, desktop and `?tier=phone`, with draws, triangles, pixel
reads; one board to Jake with the lead's pick ("pick and go": build it).

### 11.5 The critic

- **A fresh agent every round, never the builder or painter**, nor the
  rubric or code reviewer; Codex is cheap. Knowing history, it scores
  up. A returning tester may keep the saved route and fault ids to
  recheck faults; the scorer is someone else, with an isolated brief
  and unlabelled frames. Name both on the staffing sheet.
- **Gets** the frames, first-play sheets, an orbit walk, a slow-motion
  strip, one close-up at most, the declared look, laws 1 to 10, 11.9
  targets beside. **Never** the plan, rest of `LOOK.md`, this file,
  past scores, the bar, fix list, `git log` or commit subjects; check
  for leaks. Before-and-after: unlabelled, random order. It plays a
  named commit's archive by real input (CDP touch), `?tier=`, `?res=1`,
  fixed clock and seed; no fps from frame callbacks; lists what it
  could not measure ("need a handset").
- **Severity 3** breaks the picture at a glance, **2** a player sees in
  a minute, **1** only up close; the lead keeps fault ids. **Pass**: two
  rounds running, none at 3, at most two at 2 ("five worst" never hits
  zero). Cap: eight rounds an area, then open faults go to `NEXT.md`.

### 11.6 Stop rules

- A round **moves** the board if the severity-3 count falls or a fault
  stays off two rounds. Two still rounds on one system: change the
  approach, not the values. Count a fault across every source (critic,
  gap note, review, lane, Jake), in the plan. Named three times: debug
  view, cause found in code and written in `LOOK.md` before the next
  fix (law 2); fixes that paint shade or suit one camera are rejected.
  Views: shape (normals, light only, masks, false colour); post pass
  (split screen, off on one half); interiors (luminance false colour,
  exposure meter); camera or motion (replay the critic's input, log
  boom and hero visibility every 0.25 s); many systems on one pixel
  (A/B each). **Proof cameras are fixed for the night**; a request to
  move one is a fault to its writer.

### 11.7 Assets

- Made in code: geometry, materials, bakes, script-drawn foliage
  atlases (6.12). One licensed font family is the only outside file.
  Shipped CC0 scans stay, desaturated before tinting ("a tint only
  darkens that"); code bodies must match them, not "toys in a
  photo-textured wood". A Blender pipeline ports props, scatter,
  townsfolk, hero, one timeboxed row each; until then, severity-3 only.

### 11.8 Where things go

- Plan: `docs/REMASTER-PLAN.md` and atop `docs/LOOK.md`, updated in the
  work's commit; three hours behind `git log` is a fault. Media in
  `docs/media/`, critic evidence copied into `docs/look/critic/r<N>/`
  with the report's links rewritten to it before committing (no
  `/private/tmp` links), boards as claude.ai artifacts, URL in the plan.
  Commit small by pathspec, push each; briefs name a trailer. Log
  departures in the plan, the bible's errors in `NEXT.md` (11.1).

### 11.9 The target loop (Jake's method)

Jake, 2026-12-03: *"the best way to remaster anything is to make
target mockups / codex img generation of what the ultimate AAA PS5
version is and to loop in that direction."* Under law 3:

1. **A target is a registered edit of the game's own frame**, one per
   fixed camera, from the `now` frame. Start from:

   > Edit the single supplied game screenshot directly. Use it as a
   > registered layout plate, like replacing shaders and meshes over
   > the same depth buffer. Preserve this exact lens, perspective,
   > crop, horizon, subject scale, pose, overlap, and screen positions
   > of all major trunks, terrain contours, props and architecture. Do
   > not redesign, reframe, zoom, populate, add paths or buildings, or
   > move the viewpoint to make it more cinematic. Spend the detail
   > budget inside the existing silhouettes.

   Add the look, three to five screen-percent anchors ("the hunter at x
   39%, head at y 56%"), game state, HUD off. Flip each target against
   its capture before accepting it; redo one that drifted.
2. **A target steers form, material, density, dressing and
   composition. It never sets a light number**: no frame-mean RGB,
   luma or saturation matching, no fog, exposure or grade moved for a
   colour gap. Light moves only for a fault the real references
   (11.2 step 3) and play confirm, never for a gap to a target. No
   variants.
3. **The gap list is the work list**: up to five things to build, sized
   in screen pixels, never an RGB value or camera move.
4. **Proof cameras never move** to match a target (11.6).
5. **Three rounds per frame, then a board to Jake**; "stop looping"
   ends a frame; gap lists use a fresh capture.
6. **The painter never scores**; the critic judges by severity, never
   likeness.
7. Targets are committed as JPEGs when they arrive (11.8).

### 11.10 The Codex worker

One Codex session (gpt-6.2-astra) under `hc` with its own brief (Jake:
"astra has lots of usage left you csn delegage more to him").
- **Does** targets, gap lists, blind play on both layouts, critic
  rounds (a new process each), perf and engine batches. **Never** the
  look's hands (graphics are Opus 5.6's, 11.3) or judging its paint.
- **Batches**: fresh worktree from main, "never push, never merge", one
  `hc send` per job, a report file; numeric targets ("no frame over 50
  ms", "1.0M triangles and 300 draws"); near rendering, "the picture
  must not change" (1.8d). Merge within minutes of "done"; that reply
  carries the next brief, naming merge SHA and conflicts. It plays a
  named commit's archive; check PATH on first launch.
