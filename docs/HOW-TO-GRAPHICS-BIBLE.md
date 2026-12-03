# How to make a three.js world look top tier

> **State:** this room's copy, made at `f99ff825` of its source. Never
> edit it here; when it is wrong, say what failed in `NEXT.md`.
> This room's starting point is `docs/REMASTER.md`; the notes it
> cites are beside it in `docs/reference/`.

The bar, Jake, 2026-11-11: *"feel like a real PS5 game polished, 60 fps
running full feature, full graphics quality in the browser."* Each
room keeps its own art style (its `docs/LOOK.md`); this file is
technique, not a look. Target: three.js 0.187, `WebGPURenderer` with
its WebGL2 path, desktop and an iPhone 17 Pro at 60 fps.

## How to read this

1. Read **the ten laws** below. They are the whole of the lesson in
   one screen.
2. Before building an area, read **that area's section whole**, then
   write a read receipt at the top of the room's `docs/LOOK.md`: for
   each technique you will build, the entry name, the API and the
   values you start from. No receipt, no build.
3. A lane brief carries its area's section pasted in, not a link.
4. For depth beyond an entry, its *Source* line points into
   `reference/` (the ladders, the three.js notes, the games).

Every entry says where it stands in our rooms:

- **Proven**: built in a room, kept at head, and the frames, the
  critic and the blind re-review agree it helped. Code is from the
  room at the cited SHA.
- **Failed**: built and it did not help, or made things worse. The
  entry says why, so you build the thing that works instead.
- **Untried**: no room has built it. API, rung and cost only; no code
  until a room proves it.

The evidence: the Western room (`55cc218`, a sunset Western, moved to
`WebGPURenderer`) and the industrial town room (`f565b75`, a wet
industrial town on `WebGLRenderer`), remastered overnight 2026-12-02.
Their full ledgers are kept with the source.

## The ten laws

1. **Shape lives in the mesh; shaders do light and material.** A tilted
   normal casts no shadow and changes no silhouette. The Western room's
   rock relief in the shader was named in all eight critic rounds and
   its look score fell 8 to 7; the industrial town room's far range as a
   real mesh ended "flat painted card". Ledges, outcrops, far peaks and
   rubble are geometry.
2. **Fix the function, not the dressing.** the industrial town room's
   critics named "facets and planes" in 20 rounds; a 20 m ridge in the
   height function was the cause, and one edit to it (with a denser far
   mesh) ended the complaint. Its faces were judged for 30 rounds on
   masks 2 cm off. Before a third fix on one fault, open a debug view
   (normals, light only, masks) and find the cause in code.
3. **Light first, colour last, and never to a painting's RGB.** the
   Western room's shade colour swung violet to warm over eight commits
   because the ambient was eleven ad hoc terms tuned frame by frame. Set
   the key, the sky and the fill as physical light; grade once at the
   end.
4. **Construct, don't hope noise finds a shape.** Clouds read only
   when built as lobes on a level base, lit by thickness toward the
   sun, after eight commits of noise. Value noise and hashed grids show
   their lattice; warp the domain first.
5. **Detail must be several pixels at the distance you ship.** Grain
   attributes, far scrub dots and wear marks sat below a pixel at the
   game's cameras and moved nothing. The industrial town room's ground
   zones at 10 to 100 m worked where 150 flat floor props showed
   nothing.
6. **On `WebGPURenderer` the lever is draw count.** A draw costs two to
   three times the processor time of the old renderer. Every frame- time
   win in the Western room came from fewer draws: batching, far blocks,
   shadow tiers redrawn only when they must be.
7. **Bake what does not move.** Lamp pools baked into the existing
   lamp map cost zero draws and made night yards tell apart; sky
   visibility and vertex AO are bakes. Spend the frame on what moves.
8. **One atmosphere for everything.** Fog, aerial perspective, sky
   and the far land read one function, so the haze has no ruled edge
   and the far hills take the sky's colour. A storm as one colour
   mixed into all of it is mud.
9. **Emitters are lamps, not neon.** Bloom tight and high (threshold
   1.15, strength 0.22 in the Western room); emitter colours bounded; a
   brightest point in every frame.
10. **Every tier shows every read.** the Western room's phone drew no
    rock for five commits because a pass asked for a target the phone
    tier does not have, and the phone has no GTAO, so no contact shadow.
    Shoot the phone tier with every change, not only desktop.

## An entry

Each technique has these parts, in this order:

- **Look**: what it buys, in picture terms.
- **API**: the three.js 0.187 classes and functions, on
  `WebGPURenderer` and on its WebGL2 path.
- **Code**: the core, from the room that proved it (proven entries
  only), with its file and SHA.
- **Values**: the numbers that made it look right.
- **Cost**: draws, triangles, milliseconds; measured, or marked
  *estimate*.
- **Status**: proven, failed or untried, with the evidence.
- **Trap**: what went wrong last time.
- **Source**: where in `reference/` to read further.

## Index

| Area | Section | Old ids |
|---|---|---|
| Render base, phone | [1](#1-render-base-budget-and-the-phone) | L |
| Light | [2](#2-light) | B |
| Atmosphere and sky | [3](#3-atmosphere-and-sky) | C |
| Surfaces | [4](#4-surfaces) | D |
| Form, terrain, far distance | [5](#5-form-terrain-and-far-distance) | E |
| Vegetation and water | [6](#6-vegetation-and-water) | E |
| Characters | [7](#7-characters) | F |
| Motion | [8](#8-motion) | G |
| Effects and camera | [9](#9-effects-and-camera) | H, I |
| The image and the HUD | [10](#10-the-image-and-the-hud) | K, J |
| Running a remaster | [11](#11-running-a-remaster) | A, §6 |

## 1. Render base, budget and the phone

The frame everything else sits on. The Western room moved to
`WebGPURenderer` in one evening and shipped on it; the industrial town
room's port stalled on its data and stayed on `WebGLRenderer`. Both
paths are here.

### 1.1 `WebGPURenderer` with a node post chain (old B6)

- **Look**: the top rungs three.js ships (TRAA, GTAO, node bloom,
  clustered lights, `fogNode`) in one renderer for both tiers.
- **API**: `THREE.WebGPURenderer` from `three/webgpu`,
  `forceWebGL` for its WebGL2 path; `THREE.RenderPipeline` with a TSL
  `outputNode`; `pass`, `mrt`, `ao`, `traa`, `bloom`, `fxaa` from
  `three/tsl` and `three/addons/tsl/display/`.
- **Code** (the Western room `src/base/gfx.ts`, `55cc218`):

```ts
const renderer = new THREE.WebGPURenderer({ canvas, antialias: false,
  forceWebGL: q.has('gl'), powerPreference: 'high-performance' });
await renderer.init();
renderer.toneMapping = THREE.NoToneMapping; // tone map once, in the graph
renderer.shadowMap.enabled = true;
if (tier.clustered) renderer.lighting = new ClusteredLighting(256, 32, 24, 32);
scene.backgroundNode = skyBackground();
scene.fogNode = Fn(() => {               // aerial perspective everywhere
  const f = fogAmount(positionWorld, cameraPosition);
  return vec4(mix(output.rgb, f.rgb, f.a), output.a);
})();
const pipeline = new THREE.RenderPipeline(renderer);
const scenePass = pass(scene, camera,
  tier.screen === 'none' ? { samples: tier.samples } : {});
// ... occlusion and TRAA (sections 2 and 10) ...
const glow = bloom(hdr, 0.22, 0.7, 1.15);
pipeline.outputNode = graded(1);
```

- **Values**: tone mapping off on the renderer and done once at the
  end of the graph; `antialias: false` (AA is TRAA or MSAA in the
  pass); clustered lighting 256 lights in 32×24×32 cells on desktop.
- **Cost**: Main Street 1440×900: 944 draws at 9.0 ms CPU for the
  render call against 3.3 ms on the old `WebGLRenderer`; after the
  draw work of 1.4, 2.7 to 3.6 ms and 60 fps in a headless desktop
  browser. Never timed on a phone.
- **Status**: proven (the Western room: spike `7110063`, whole game
  `e93e78c` 28 minutes later, default `abd4b27`; re-review light score
  7 → 8).
- **Trap**: a draw costs two to three times the CPU of the old
  renderer. The first spike redrew four cascades every frame with a
  depth prepass: 4,810 draws, 27 ms. Plan the draw count before the
  effects.
- **Source**: `reference/threejs-ecosystem.md` §1.5;
  `reference/max-ladders.md` §20.

### 1.2 Two tiers chosen once (old L88, L90)

- **Look**: the desktop gets every screen pass; the phone keeps the
  six reads (light, scale, air, weight, no breaks, choice) with fewer
  passes.
- **API**: a plain config object read by every system; `pass()` with
  `samples` for MSAA on the phone; `?tier=` to force one.
- **Code** (the Western room `src/base/gfx.ts:57`):

```ts
export function pickTier(): Tier {
  const small = Math.min(innerWidth, innerHeight) < 600;
  const phone = q.get('tier') ? q.get('tier') === 'phone' : isTouch && small;
  if (phone) return { name: 'phone', maxDpr: 2,
    shadows: [
      { radius: 40, size: 2048, every: 2, bias: -0.0004, normalBias: 0.06 },
      { radius: 0, size: 2048, every: 0, bias: -0.0006, normalBias: 0.6 },
    ],
    screen: 'none', samples: 4, lamps: 12, clustered: false };
  return { name: 'desktop', maxDpr: 2,
    shadows: [
      { radius: 24, size: 2048, every: 1, bias: -0.0003, normalBias: 0.04 },
      { radius: 100, size: 2048, every: 5, bias: -0.0004, normalBias: 0.14 },
      { radius: 0, size: 4096, every: 0, bias: -0.0006, normalBias: 0.45 },
    ],
    screen: 'one', samples: 4, lamps: 48, clustered: true };
}
```

- **Values**:

| Setting | Phone | Desktop |
|---|---|---|
| Screen passes | none | one (MRT normal, velocity) |
| AA | MSAA 4, then FXAA | TRAA |
| Near shadow | 40 m, every 2nd frame | 24 m every frame, 100 m every 5th |
| Zone shadow | 2048, drawn once | 4096, drawn once |
| Point lights | 12, plus a baked pool map | 48, clustered |
| GTAO, shafts | off | on |
| Far rock | simplified 0.15 / 0.3 m | full |

- **Cost**: phone tier at 402×874, dpr 2: worst lens 299 draws and
  1.02M triangles; desktop worst 412 draws, 1.65M. Ceilings set in
  the room's `budget:check`: phone 314 draws and 1.075M triangles,
  desktop 600 and 2.65M.
- **Status**: proven on desktop (the Western room); the phone tier was
  only ever shot in a desktop browser at phone size. Jake's iPhone 17
  Pro baseline on the old renderer: 58 to 60 fps at 671k triangles and
  184 draws.
- **Trap**: the phone tier is a second picture. The Western room's phone
  drew no rock for five commits because the rock's `mrtNode` named a
  `normal` target the phone's pass does not have (fixed `63fa983`), and
  the phone has no GTAO, so it has no contact shadow (section 2.4).
  Guard every MRT output with the tier and shoot the phone with every
  change.

### 1.3 Materials as node materials

- **Look**: one lit material for the whole world, so light, fog and
  shadow behave the same on everything.
- **API**: `MeshStandardNodeMaterial` with `colorNode`,
  `roughnessNode`, `emissiveNode`, `positionNode` (wind), `maskNode`;
  `uniform(...).onRenderUpdate(...)` for values the game writes each
  frame; on the WebGL path, `MeshStandardMaterial` with named
  `onBeforeCompile` patches.
- **Code**: the Western room kept its old `makeLit()` API and swapped
  the factory behind it (`src/base/gfx.ts:528`):

```ts
litBase.make = litNode; // makeLit() now returns a MeshStandardNodeMaterial
```

  `litNode` (`src/base/mat.ts`) builds the node material and keeps
  `m.uniforms` so game code still writes tint, flash and opacity.
- **Values**: none of its own; it is the carrier for sections 2 to 5.
- **Cost**: none measured apart from 1.1.
- **Status**: proven (the Western room, the whole game in about 30
  minutes, `7110063` to `e93e78c`).
- **Trap**: a TSL variable set with `toVar()` in `colorNode` does not
  reach `emissiveNode` or `metalnessNode`: the Western room's vein light
  read zero and had to be recomputed (entry 41). Compute a shared value
  in a plain `Fn` and call it from each node.
- **Source**: `reference/threejs-ecosystem.md` §1.

### 1.4 Fewer draws: blocks, a phone LOD, bone-sphere culling (old L89)

- **Look**: none, by design; it buys the frame time the rest spends.
- **API**: static pieces merged into 100 m and 200 m blocks drawn as
  one index range past 75 m and 150 m; three's bundled
  `MeshoptSimplifier` for the phone's far rock; a bounding sphere
  round a skinned body's bones for culling.
- **Code** (the Western room `src/world/terrain.ts:178`):

```ts
const [out] = S.simplify(idx, pos, 3, 0, err,
  ['LockBorder', 'ErrorAbsolute']);
geo.setIndex(new THREE.BufferAttribute(out, 1));
geo.setDrawRange(0, Infinity);
```

- **Values**: blocks at 100 and 200 m (a 600 m level was a wash and
  was removed); simplify error 0.15 m past 75 m, 0.3 m past 150 m,
  borders locked.
- **Cost**: Main Street desktop 1,179 → 601 draws (triangles ×1.41);
  phone, all 19 lenses together, 6,534 → 4,240 draws and 31.26M →
  10.25M triangles.
- **Status**: proven (the Western room `b427d08`, `f96fd86`, `f463ddb`,
  `72a6643`).
- **Trap**: a block drawn whole is drawn even when half is off
  screen, so draws halve and triangles rise. On `WebGPURenderer` that
  trade is right; on the WebGL path, measure.
- **Source**: `reference/max-ladders.md` §20.

### 1.5 Warm-up that compiles what the frame uses

- **Look**: no hitch on the first spell or the first view of a new
  material.
- **API**: `renderer.compileAsync`, overridden.
- **Code** (the Western room `src/base/gfx.ts:269`):

```ts
// three's warm-up compiles for the canvas, which this frame never draws
// the scene to; drawing one whole frame compiles what is used.
renderer.compileAsync = async () => {
  this.adopt();
  this.pipeline.render();
};
```

- **Status**: proven (the Western room).
- **Trap**: with a `RenderPipeline`, three's own `compileAsync`
  compiles for the wrong target and the first real frame still
  stalls.

### 1.6 Old `ShaderMaterial`s: a bridge, never a home

- **Look**: the game runs on the new renderer the same evening,
  before every effect is ported.
- **API**: `renderer.library.addMaterial(ShaderPort,
  'ShaderMaterial')`: when the renderer meets a `ShaderMaterial` it
  builds a `NodeMaterial` subclass instead, which recognises the
  shader by a phrase in its GLSL and rebuilds it in TSL.
- **Code** (the Western room `src/base/ports.ts:209`):

```ts
const PORTS: [string, Port][] = [
  ['tBed', river],
  ['vC.rgb * vC.a', vertexGlow],
  // ...
];
class ShaderPort extends THREE.NodeMaterial {
  setup(builder) {
    const src = (this.fragmentShader ?? '') + (this.vertexShader ?? '');
    const hit = PORTS.find(([k]) => src.includes(k));
    if (hit) hit[1](this, this.uniforms ?? {});
    else { console.warn('base: no port ...'); nothing(this, {}); }
    return super.setup(builder);
  }
}
```

- **Status**: proven as a bridge, failed as a home. After the old
  renderer was deleted, new effects were still written as GLSL
  strings that never run (`8ab0bf3`); ten remain at head.
- **Trap**: an unmatched shader draws as nothing, silently, in a
  still frame. Port each effect into its own file as nodes and delete
  its GLSL in the same commit; make an unknown shader an error, not
  an empty draw.

### 1.7 Porting traps, from both rooms

Each cost a room hours; each has a fix.

- **Points are one pixel on WebGPU.** Every `Points` cloud becomes an
  instanced quad mesh reading the same buffers.
- **MRT blending.** Only the colour target blends unless told:
  `targets.setBlendMode('normal', new THREE.BlendMode(
  THREE.MaterialBlending))`. Without it every puff of dust overwrote
  the normal under it and GTAO drew each puff as a dark disc.
- **`positionLocal` on an `InstancedMesh`** already includes the
  instance matrix; use `positionGeometry` for the raw shape.
- **Reversed `smoothstep` edges are undefined in WGSL.** Write
  `1 - smoothstep(a, b, x)`.
- **Screen-derivative flat shading** loses precision 30 km out on the
  phone; give the far mesh its normal.
- **Instanced counts are sized on first draw.** Keep a fixed count
  and hide spares at scale 0.
- **`// @ts-nocheck` on the base** lets a missing TSL import pass
  `tsc` and fail at runtime. Keep the base type-checked.
- **Freed CPU arrays** (the industrial town room). A chunk system that
  frees vertex arrays after WebGL uploads them hands WebGPU empty
  buffers: 538 chunks drew nothing and the page hung over 100 s. Keep
  the CPU copies, or rebuild them, before porting.
- **Integer and float positions in one pipeline** (the industrial town
  room). three's WebGPU path keys a program by attribute name and size,
  not type; short-integer chunk positions and float positions shared a
  program and every frame failed validation. Give each type its own
  attribute name or material.
- **No RGB8 textures, no 2× MSAA on WebGPU.** Keep RGBA copies; use 4
  samples.

### 1.8 The WebGL path, when the port is not this session's

- **Look**: the room keeps improving on `WebGLRenderer` while the port
  waits.
- **API**: `MeshStandardMaterial` with named `onBeforeCompile`
  patches; three's `EffectComposer` passes for post.
- **Status**: the industrial town room stayed here (`327dd04`). Its port
  was sized at 18 to 22 sessions: 123 programs, a 388-line world
  material of `onBeforeCompile`, about 600 lines spliced into three's
  lighting chunks, 37 `ShaderMaterial`s.
- **What to do first**, from the industrial town room's branch
  (`c9ebd81`):
  1. Fix the data (the two traps above) before touching the renderer.
  2. Turn every `.replace()` on a three chunk into a named GLSL
     function in one module; that list is the port's checklist.
  3. Port the lighting as a `PhysicalLightingModel` subclass in TSL,
     not as patches (inference: the branch did not get this far).
  4. Use 1.6's bridge for the hand-written materials meanwhile.
- **Cost**: desktop CPU of the render call on the branch was the same
  or lower than WebGL (town 2.0 against 2.2 ms; gate 5.6 against
  5.8 ms). GPU time and the phone were never measured.

### 1.9 Untried here

- **Measure on the phone** (old L92): no number in either room came
  from a phone. The phone queue is
  `src/scripts/memory/iphone/phone-queue.mjs` in the engine checkout;
  without it, label every number "desktop viewport".
- **A frame-time governor** (old L91): built but never judged. The
  industrial town room's `Renderer.tickPerf` moves the render scale
  between 0.55 and 1 from measured frame time, and
  `src/core/autotier.ts` drops a tier when that is not enough; the sky
  room has `src/render/governor.ts`. Both predate the remasters; no run
  measured them on a phone. See 10.7.

## 2. Light

Light made the best screenshots in both rooms. The industrial town
room's two frames that every critic called best (the gate at night, the
storm beacon) are baked lamps, wet streaks and god rays; the Western
room's light score rose 7 to 8 on the tiers and the evening glow below.
Build light before any surface work, and set it as light, not as paint.

### 2.1 Sun shadows in tiers, redrawn only when needed (old B7)

- **Look**: long raking shadows near and far, without the cost of
  cascades redrawn every frame.
- **API**: a `THREE.ShadowBaseNode` subclass holding several
  `DirectionalLight` shadow cameras, `shadow.autoUpdate = false`,
  `shadow.needsUpdate` on a cadence; on the WebGL path,
  `DirectionalLight.shadow` the same way. (three's `CSMShadowNode` is
  the stock alternative; neither room used it.)
- **Code** (the Western room `src/base/light.ts:197`):

```ts
const moved = t.at.distanceTo(this.focus) > t.def.radius * 0.22;
const due = (this.tick + i * 3) % t.def.every === 0;
if (moved || due || !t.drawn) this.place(t, this.focus, t.def.radius, 560);
// snap the centre to whole texels in light space so it does not swim
const texel = (2 * r) / t.def.size;
_c.copy(centre).applyMatrix4(_oi);
_c.x = Math.round(_c.x / texel) * texel;
_c.y = Math.round(_c.y / texel) * texel;
```

- **Values**: desktop 24 m at 2048 every frame (bias -0.0003, normal
  bias 0.04), 100 m at 2048 every 5th frame (-0.0004, 0.14), the whole
  zone at 4096 drawn once (-0.0006, 0.45); phone 40 m every 2nd frame
  and the zone at 2048. Redraw when the focus moves 22% of a tier's
  radius. Blend tiers with `smoothstep(0.84, 0.98)` at each edge.
- **Cost**: four cascades every frame were 4,810 draws and 27 ms; the
  tiers 944 draws and 9.0 ms (Main Street, desktop).
- **Status**: proven (the Western room; r4 measured lit-to-shadow 0.70
  against the target's 0.68; re-review: "long raking late sun throws
  long shadows down the street").
- **Trap**: a static sun is what makes "draw the zone map once"
  legal. With a moving sun, redraw the far tier on a slow cadence.
- **Source**: `reference/max-ladders.md` §1.

### 2.2 A near map that holds only near casters (old B7)

- **Look**: the same picture at a third of the triangles in the sun
  pass; and it lets 2.3 tell a post's shadow from a cliff's.
- **API**: a `THREE.ShadowNode` subclass sharing the zone map's render
  target, sampling it at the receiver slid toward the sun.
- **Code** (the Western room `src/base/light.ts:161`):

```ts
class SharedMapShadow extends THREE.ShadowNode {
  setupRenderTarget(sh, builder) {
    return (this.pool.rt ??= super.setupRenderTarget(sh, builder));
  }
  setupShadowPosition({ context, material }) {
    const p = material.receivedShadowPositionNode
      || context.shadowPositionWorld || positionWorld;
    shadowPositionWorld.assign(this.slide ? this.slide(p) : p);
  }
  updateBefore(frame) { if (!this.slide) super.updateBefore(frame); }
}
```

- **Values**: casters within 40 m toward the sun and 60 m behind; 2 m
  overlap.
- **Cost**: phone, Main Street 392 → 311 draws and 2.59M → 1.26M
  triangles; the sun pass at camp 1.26M → 0.27M triangles.
- **Status**: proven (the Western room `5c81364`; RMSE 0.008 to 0.018
  against the full map, no visible change).
- **Trap**: `builder.addSequentialNode(this)` in `build()` is what
  makes `updateBefore` run before the maps are drawn.

### 2.3 A lit side in cliff shade (the evening glow) (old B11)

- **Look**: posts, riders and stakes inside a mesa's shadow still
  have a lit side and cast a shadow, so shade is not a flat wash.
- **API**: in the shadow node's `setup`, where the near maps say lit
  and the far maps say shadowed, add part of the sun back.
- **Code** (the Western room `src/base/light.ts:270`):

```ts
lit.assign(mix(lit, near.mul(far), inside(t.mat, true)));
local.assign(mix(local, near, inside(t.mat, true)));
// ...
const glow = vec4(2.8, 3.0, 3.7, 0);
lit.addAssign(float(1).sub(lit).mul(local).mul(glow));
return lit.mul(smoothstep(0, 0.03, skyVis)).mul(cloudShade(positionWorld));
```

- **Values**: shadow factor (2.8, 3.0, 3.7) where only far casters
  shade: brighter and bluer than the sun, which grazes at 14°.
  Reached in three steps: (1.05, 1.05, 2.15), (2.1, 2.1, 3.4), then
  these.
- **Cost**: none; it reads maps already drawn.
- **Status**: proven (the Western room `653a65f`, `57ba07b`; r7: "every
  figure and post has a dark line at the ground").
- **Trap**: a factor over 1 works only at a low sun, where N·L is
  small; at a high sun the shade would outshine the sun. It needs 2.2.

### 2.4 Contact: GTAO, and a disc under every figure (old B8, B9)

- **Look**: feet, crates and posts sit on the ground.
- **API**: `ao()` from `three/addons/tsl/display/GTAONode.js` at half
  resolution, fed from the scene pass's MRT; one `InstancedMesh` of
  `CircleGeometry` discs with a `MeshBasicNodeMaterial`. On the WebGL
  path, `GTAOPass` or the industrial town room's half-res obscurance.
- **Code** (the Western room `src/base/gfx.ts:145`, `:340`):

```ts
// occlusion over the lit picture, fading out of bright pixels and haze
const targets = mrt({ output, normal: veiledNormal(normalView), velocity });
targets.setBlendMode('normal', new THREE.BlendMode(THREE.MaterialBlending));
scenePass.setMRT(targets);
const occ = ao(depth, normal, camera);
occ.resolutionScale = 0.5; occ.radius.value = 1.2; occ.thickness.value = 1.5;
const luma = dot(lit.rgb, vec3(0.3, 0.5, 0.2));
hdr = vec4(lit.rgb.mul(mix(occ, float(1),
  max(smoothstep(0.35, 1.6, luma).mul(0.75), nrm.a))), lit.a);

// the disc: one draw for 16 bodies
m.colorNode = vec3(0.05, 0.02, 0.05);
m.opacityNode = float(1).sub(smoothstep(0.05, 1,
  length(positionGeometry.xz))).mul(attribute('k', 'float'));
k.setX(n, 0.78 * (1 - 0.55 * skyAtPoint(_footP.set(x, fy + 1, z))));
```

- **Values**: GTAO radius 1.2, thickness 1.5, half resolution,
  temporal filter on; fades out between luma 0.35 and 1.6. Disc radius
  `clamp(half * 1.3 + 0.2, 0.42, 1.8)` m, opacity 0.78 under rock and
  0.35 under open sky, gone by 2.5 m off the ground.
- **Cost**: GTAO in the one scene pass: 944 against 1,674 draws for a
  prepass (9.0 against 15.8 ms). The discs: one draw.
- **Status**: proven on desktop (r8 measured lum 0.203 under the boots
  against 0.335 beside). **Failed on the phone**: no GTAO, and a 35%
  disc under open sky is invisible (lum 0.346 against 0.340).
- **Trap**: the rock fed its tilted normal to GTAO and got soot on
  every cliff; feed the flat normal. Haze, dust and water must write
  coverage into the normal's alpha (the "veil") or GTAO blackens them.
  `positionLocal` on an instanced mesh already includes the instance
  matrix; the first disc was invisible until it used
  `positionGeometry`. On the phone, make the disc stronger or use
  capsule shadows (untried).
- **Source**: `reference/max-ladders.md` §3.

### 2.5 Fill light as a light, not a pile of terms (old B10)

- **Look**: shade with colour and direction; warm stone bounce, a
  lavender sky.
- **API**: a custom `THREE.Light` whose `AnalyticLightNode` adds to
  `builder.context.irradiance` (`registerNode`), so every node
  material gets it. Stock alternatives: `HemisphereLight`,
  `LightProbe`, `LightProbeGrid` (none tried).
- **Code** (the Western room `src/base/light.ts:60`):

```ts
const up = n.y.mul(0.5).add(0.5);
const a = mix(air.groundCol, vec3(0.62, 0.41, 0.54),
  up.mul(up).mul(up.mul(-2).add(3))).toVar();
// canyon fill, gated by baked sky visibility, stronger on walls
const fillK = ground ? pow(float(1).sub(skyVis), 3).mul(30)
                     : pow(float(1).sub(skyVis), 1.5).mul(5.2);
a.addAssign(mix(air.groundCol.mul(0.92).add(air.skyCol.mul(0.3)),
  fill, 0.85).mul(open).mul(fillK).mul(sideways).mul(relief));
builder.context.irradiance.addAssign(a.mul(skyEff)
  .add(vec3(0.01, 0.009, 0.016)).add(cave).mul(Math.PI * 1.8));
```

- **Values**: sky (0.62, 0.41, 0.54), canyon fill (0.85, 0.66, 0.42),
  the whole ambient ×1.8π. Measured: shaded walls within about 10 of
  the target's RGB.
- **Status**: proven, by churn: eight commits swung the shade violet
  to warm, because the ambient grew to eleven special cases, each
  fixing one frame.
- **Trap**: law 3. Build one sky term (from a probe or
  `LightProbeGrid`) and one bounce term (baked), and tune two numbers,
  not eleven. Never tune shade to a painting's RGB frame by frame.
- **Source**: `reference/max-ladders.md` §2.

### 2.6 Baked sky visibility: one switch for "underground" (old B10)

- **Look**: caves, mines and interiors light differently from the
  open air, with no seams.
- **API**: a bake of hemisphere rays per vertex (vertex AO in an
  attribute, read as `aoNode`) and a 3D grid of sky visibility at
  10 m, read with `texture3D`.
- **Code** (the Western room `src/base/light.ts:17`):

```ts
const probe = texture3D(blank);
const probeAt = positionWorld.sub(probeO).mul(probeInv);
const probeIn = smoothstep(-0.02, 0.0, min(min(probeAt.x,
  float(1).sub(probeAt.x)), min(probeAt.z, float(1).sub(probeAt.z))));
export const skyVis = mix(float(1), probe.sample(probeAt).r, probeIn);
```

- **Values**: 10 hemisphere rays out 15 m per vertex; 10 m grid cells.
  The Western room reads `skyVis` in 23 places: sun off, cave fill on,
  varnish off, exposure up.
- **Status**: proven (the Western room, from its bake).
- **Trap**: fade to 1 outside the grid, or the edge draws a black
  tower. A cave fill with direction (violet, stronger from below and
  one side) let lamps read; a warm cave fill made every mine one
  orange.

### 2.7 Many lamps: a fixed pool, clustered (old B12)

- **Look**: warm, small lamps with a visible source, many at once.
- **API**: a fixed set of `THREE.PointLight`s made once and assigned
  to the nearest lamps each frame; `renderer.lighting = new
  ClusteredLighting(256, 32, 24, 32)` on desktop.
- **Code** (the Western room `src/base/light.ts:383`):

```ts
const LAMP_GAIN = 2.4, LAMP_DECAY = 1.6;
p.intensity = 0.44 * (l.radius / 3) ** 2 * Math.PI * 2.2 * k
  * LAMP_GAIN * Math.pow(Math.max(l.radius, 2) / 2, LAMP_DECAY - 2);
// a far lamp fades in over 50 m, not at a line
let k = l.intensity * (1 - smoothstep(sc[i].d - l.radius, 100, 150));
```

- **Values**: 48 desktop, 12 phone; decay 1.6, not 2; fade between
  100 and 150 m; flicker from two sines at 11 and 23.7 rad/s.
- **Cost**: every slot in use in every frame shot; not timed alone.
- **Status**: proven (the Western room `3cb0848`; r8: "warm, small, with
  a visible source").
- **Trap**: a constant light count means no shader recompiles; never
  add and remove lights. Decay 2 burned out the lamp's own post and
  reached nowhere. Lamps cast no shadows; the pump house reads
  "evenly lit".

### 2.8 Fixed lamps baked into a map: zero draws (old B12)

- **Look**: hundreds of lamp pools, each yard its own colour, for the
  cost of one texture read.
- **API**: a `THREE.DataArrayTexture` over the zone (top-down), baked on
  the CPU, read per fragment as irradiance. The industrial town room
  uses it on WebGL through a chunk patch; the Western room on the phone
  through its fill light.
- **Code** (the industrial town room `src/gfx/lighting.ts:474`; the
  Western room `src/base/pools.ts:25`):

```ts
// the industrial town room: a pool with no visible source, into the same bake as lamps
export function addPool(x, y, z, r, g, b, power, reach) {
  const k = power / (Math.max(r, g, b, 1e-4) * 1.12);
  pools.push(x, y, z, r * k, g * k, b * k, reach);
}
// the Western room bake: per lamp, per texel in its radius
const d = Math.sqrt(dx * dx + dz * dz + hang * hang);
const win = 1 - (d / r) ** 4;
const e = ((l.power * win * win) / Math.pow(Math.max(d, 1), l.decay)) * (hang / d);
// the Western room read (TSL): floor height in alpha, layers by height band
const t = texture(map, wp.xz.div(ZONE)).depth(band(wp.y.add(0.4)));
const dy = wp.y.sub(t.a.mul(512));
const near = float(1).div(dy.mul(dy).mul(0.012).add(1));
const facing = mix(0.4, 1, smoothstep(-0.7, 0.7, normalWorld.y));
return t.rgb.mul(near).mul(facing).mul(poolsOn).mul(inside);
```

- **Values**: the industrial town room 512² × 6 layers over 500 m; one
  hue per yard (amber `0xffb866`, cold white `0xd6ecff`, teal
  `0x7fe3cf`, warm `0xffd49a`); a flood mast as three tight pools
  (radius 13 from 9 m up), not one wide one. The Western room 250² at 2
  m, 4 layers, half float.
- **Cost**: no draws, no programs ("thirteen more baked pools; no
  frame cost").
- **Status**: proven (the industrial town room: 7 of 8 experiments
  "yes", yards told apart at night, the vault's four rooms each nameable
  from one frame; the furnace glow in the re-review). The Western room's
  phone use is unjudged.
- **Trap**: the map is a plan of the ground, so walls get nothing from
  it; the industrial town room's wall bounce from it (two taps 11 and 24
  m out along the normal) was barely visible. Pools wider than about
  twice their height read as a wash: more, smaller pools. Warm pools
  against a blue moon; white pools drowned.

### 2.9 The sun desaturated, the colour put in the sky (old B11)

- **Look**: paint keeps its hue at sunset: red, mustard, green and
  blue fronts, not one orange.
- **Code** (the Western room `src/base/light.ts:359`):

```ts
const c = new THREE.Color(5.4, 3.0, 1.25);
const grey = c.r * 0.3 + c.g * 0.5 + c.b * 0.2;
return c.lerp(new THREE.Color(grey, grey, grey), 0.35);
```

- **Values**: the sun 35% toward its own grey; pale albedos drawn in
  above luma 0.3 (`1 / ((pale - 0.3) * 2 + 1)`), so whitewash stops
  glowing in shade; real paint is rarely over 0.6.
- **Status**: proven (the Western room `8187d8d`, `45a962b`; the palette
  is in every "holding up" list r3 to r8; re-review colour 7 → 8).
- **Trap**: a "correct" deep-gold sun turns every albedo the same
  orange. Lowering the industrial town room's midday sun from 59° to 41°
  changed nothing but put more of the frame in one shade (reverted).

### 2.10 Wrap light and a grey fill for leaves, cloth, skin (old B14)

- **Look**: a cactus or a cloak in full sun is green or red, not
  black.
- **Code** (the Western room `src/base/mat.ts:224`):

```ts
const round = clamp(ndl.add(u.uWrap).div(u.uWrap.add(1)), 0, 1).sub(max(ndl, 0));
const fill0 = air.skyCol.mul(0.55).add(air.groundCol.mul(0.6));
const fill = mix(fill0, vec3(dot(fill0, LUMA)), 0.5).mul(u.uWrap).mul(1.7);
const lift = mix(base, sqrt(base), 0.5);
glow = glow.add(base.mul(air.sunCol.mul(round).mul(0.35)
  .mul(smoothstep(0.5, 0.9, skyVis))).add(lift.mul(fill).mul(open)));
```

- **Status**: proven (the Western room `4f37697`; the black saguaro, lum
  0.128, left the fault list).
- **Trap**: a saturated complementary fill (violet on green) has
  nothing to multiply and gives black. Grey the fill.

### 2.11 Hero light for one prop: additive spill meshes

- **Look**: a glowing machine lights its plinth, floor and rims.
- **API**: open cylinders and rings with `MeshBasicMaterial({
  vertexColors: true, blending: THREE.AdditiveBlending, depthWrite:
  false, toneMapped: false })`, falloff in vertex colour, colour set
  each frame.
- **Code** (the industrial town room `src/world/vault.ts:523`):

```ts
const floor = new THREE.Mesh(fade(new THREE.RingGeometry(1.86, 4.4, 40, 4)
  .rotateX(-Math.PI / 2), (v) => 0.8 * clamp(1 -
  (Math.hypot(v.x, v.z) - 1.86) / 2.54, 0, 1)), this.bounce);
// per frame: nearest band most, then roll off so it never burns out
c.setRGB(c.r / (1 + c.r), c.g / (1 + c.g), c.b / (1 + c.b));
```

- **Values**: band weights 0.6/0.3/0.17/0.1; falloff squared;
  `c / (1 + c)` roll-off.
- **Cost**: 16 small meshes.
- **Status**: proven for one hero prop (the industrial town room, 3
  experiments; the regulator left the critic's list).
- **Trap**: it lights shadowed and lit parts alike. A tool for one
  prop, not a lighting system.

### 2.12 Failed or unproven here

- **A face reflector light** (F54, the Western room): a point light held
  to the speaker's face blew a white shirt out under auto exposure.
  Unproven; see 10.4 on exposure.
- **Cloud shadows** (B15, the Western room): drifting patches on mesa
  tops, invisible in stills; past 1.2 km they turn into stripes. Fade
  them out with distance.
- **A global night lamp gain** (the industrial town room): 0.85 → 1.5
  moved nothing visible; the target wanted more lamps, not brighter
  ones.

### 2.13 Untried here

- **Reflections** (B13). API: `ssr()` from
  `three/addons/tsl/display/SSRNode.js` on desktop; a cubemap from
  `CubeCamera` refreshed rarely; planar `Reflector` for one water
  plane. Cost: SSR is a full-screen pass. Both rooms' wet and river
  surfaces ask for it.
- **Lamp shadows**: one to three shadowed `PointLight`s near the
  camera in caves (the Western room's pump house).
- **Probe light** (B10, the stock way): `LightProbeGrid` or
  `ssgi()` for bounce; would replace 2.5's special cases.
- **Light on vertical surfaces from baked lamps**: a low-res 3D
  irradiance grid next to 2.8's map (the industrial town room's lit
  cliffs).
- **Source**: `reference/max-ladders.md` §1–4,
  `reference/threejs-ecosystem.md` §2.2–2.6.

## 3. Atmosphere and sky

The air ties the frame together. The Western room's sky, haze and clouds
are one set of node functions that every material reads, and after seven
rounds of cloud faults its critic said "The skies ... are painterly".
Its storm, built as one colour mixed into all of it, failed. Build the
sky and the haze as one function before any cloud, and give weather
value structure, not a tint.

### 3.1 The sky as `scene.backgroundNode`: one analytic gradient

- **Look**: a dusk sky with the right top colour, a warm horizon toward
  the sun, a small hot sun; and one `horizon(d)` that the haze, the
  clouds and the far land also read.
- **API**: `scene.backgroundNode = Fn(() => ...)()`, the view direction
  from `normalize(normalWorldGeometry)`; game values as `uniform()`s
  copied each frame. On the WebGL path, a dome `Mesh` with a
  `ShaderMaterial` (the industrial town room's `Sky`, `src/gfx/sky.ts`);
  stock `Sky` (WebGL) or `SkyMesh` (WebGPU) for Preetham.
- **Code** (the Western room `src/base/air.ts:61`, `:69`, `:187` at
  `55cc218`; storm terms cut):

```ts
export const horizon = Fn(([d]) => {
  const az = sunAz(d); // 1 toward the sun's compass bearing, 0 away
  const c = mix(vec3(0.4, 0.25, 0.4), vec3(0.95, 0.44, 0.33),
    smoothstep(0.05, 0.62, az)).toVar();
  return mix(c, vec3(1.55, 0.72, 0.2), pow(az, 4));
});
export const skyCol = Fn(([d]) => {
  const h = max(d.y, 0), az = sunAz(d);
  // dusk lavender, not night indigo: a deep blue lid made every frame heavier
  const mid = mix(vec3(0.4, 0.26, 0.5), vec3(0.98, 0.38, 0.36), pow(az, 1.4));
  const zen = mix(vec3(0.15, 0.115, 0.34), vec3(0.27, 0.15, 0.36), az).mul(1.3);
  const c = mix(horizon(d), mid, smoothstep(0, 0.12, h)).toVar();
  c.assign(mix(c, zen, smoothstep(0.12, 0.7, h)));
  const sd = max(dot(d, air.sunDir), 0);
  // the glow stays orange: brighter, the tone curve bleaches a quarter of the sky
  c.addAssign(vec3(1.4, 0.52, 0.14).mul(pow(sd, 7)).mul(0.12));
  c.addAssign(vec3(2.4, 0.95, 0.24).mul(pow(sd, 60)).mul(0.3));
  return c;
});
// in skyBackground(): a small hot disc; at 2.5 degrees it was a pale plate
col.addAssign(vec3(34, 20, 7).mul(smoothstep(0.99966, 0.9998, sd)));
col.addAssign(vec3(5, 2.4, 0.7).mul(pow(max(sd, 0), 900)));
```

- **Values**: horizon, mid and zenith blended at elevation 0 to 0.12
  and 0.12 to 0.7 (sine of elevation); every colour mixed by the
  sun's bearing, not its elevation. Glows `pow(sd, 7)` × 0.12 and
  `pow(sd, 60)` × 0.3. Disc `smoothstep(0.99966, 0.9998)` × (34, 20,
  7), over 1 so bloom (threshold 1.15) takes it.
- **Cost**: not measured. One full-screen fragment; with the clouds
  of 3.3 and 3.4 about 40 texture reads per sky pixel (my count from
  the code).
- **Status**: proven (old C16; the Western room `08fc756`). LOOK: the
  targets' top of sky is "near 180, 115, 125, ours was indigo (92, 61,
  124)". r5 holding: "Saloon sky (140,99,161) against (146,102,163)";
  r7 holding: "Main street sky (195,123,136) against (192,126,142)".
- **Trap**: a bright glow round the sun pushed a quarter of the sky
  to cream through the tone curve (`a2772ff`); keep the halo orange
  and small. r8 still finds Perdition's sun "a flat pale disc with no
  hot core". WGSL leaves `smoothstep` with reversed edges undefined:
  write `1 - smoothstep(a, b, x)` (the Western room's `fall()`), never
  `smoothstep(b, a, x)`.
- **Source**: `reference/max-ladders.md` §6 rung 1.

### 3.2 Aerial perspective: one fog function in every material

- **Look**: haze that keeps the play space crisp, thickens low, is
  gold toward the sun and dusky away, and ends in the sky's own
  horizon colour, so far rock takes the sky's colour.
- **API**: `scene.fogNode`, read by every node material with `fog:
  true`; `output` is the material's lit colour. Stock alternative:
  `fog(color, exponentialHeightFogFactor(density, height))`. On the
  WebGL path, replace `THREE.ShaderChunk.fog_fragment` and add the
  uniforms to every `THREE.ShaderLib` entry that has `fogColor`
  (the industrial town room `src/gfx/material.ts:120-135`).
- **Code** (the Western room `src/base/gfx.ts:129`, `src/base/air.ts:91`
  at `55cc218`; dust terms cut):

```ts
scene.fogNode = Fn(() => {
  const f = fogAmount(positionWorld, cameraPosition);
  return vec4(mix(output.rgb, f.rgb, f.a), output.a);
})();
// fogAmount: thin haze everywhere plus exponential height fog, integrated
const far = max(dist.sub(12), 0); // the first 12 m stay clear
const od = air.fogDensity.mul(0.45).mul(far).toVar();
const H = 46, dy = d.y.mul(dist);
const t = select(abs(dy).greaterThan(0.01), dy.div(H), float(1));
const k = select(abs(dy).greaterThan(0.01),
  float(1).sub(exp(t.negate())).div(t), float(1));
od.addAssign(air.fogDensity.mul(1.485)
  .mul(exp(max(cam.y.sub(8), -30).div(H).negate())).mul(far).mul(k));
const f = float(1).sub(exp(od.negate()));
const lit = smoothstep(30, 240, cam.y.add(dy.mul(0.5))).mul(0.8).add(0.2);
// away from the sun the haze is warm dust, not violet mist
const gold = mix(vec3(0.7, 0.4, 0.25), vec3(1.0, 0.54, 0.2), pow(az, 2.2));
const col = mix(vec3(0.44, 0.27, 0.32), gold, lit.mul(az.mul(0.7).add(0.3)))
  .toVar();
col.addAssign(vec3(1.3, 0.65, 0.2).mul(pow(sd, 12)).mul(0.3).mul(lit));
col.assign(mix(col, horizon(d).mul(0.92), smoothstep(350, 2600, dist)));
// never whole: a far mesa keeps a little of its own red and its beds
return vec4(col, clamp(f, 0, 0.86));
```

```glsl
// the industrial town room src/gfx/material.ts:98 at f565b75: the same idea on WebGL
float t = hf * fdir.y;
float integ = abs(t) > 1e-4 ? (1.0 - exp(-t * fd)) / t : fd;
float od = dens * exp(-hf * camH) * integ + uFogX[2].z * fd;
float f = min(1.0 - exp(-od), uFogX[2].y);
float s = pow(max(dot(fdir, uFogX[0].xyz), 0.0), uFogX[1].w);
// further off, more of the sky's blue lies in front: each ridge bluer
vec3 air = mix(fogColor, uFogX[3].rgb, 1.0 - exp(-fd * uFogX[3].w));
return vec4(mix(air, uFogX[1].rgb, s), f);
// fog_fragment: additive materials only dim, they do not take the colour
#ifdef FOG_ADDITIVE
  gl_FragColor.rgb *= 1.0 - yf.a;
#else
  gl_FragColor.rgb = mix(gl_FragColor.rgb, yf.rgb, yf.a);
#endif
```

- **Values**: the Western room density 0.00046 (the game drives it), ×
  0.45 everywhere plus × 1.485 in a height fog of scale height 46 m
  measured from 8 m; clear for 12 m; lit (gold) above 30 to 240 m, dusky
  below; a sun lobe `pow(sd, 12)` × 0.3; into `horizon()` × 0.92 between
  350 m and 2.6 km; capped at 0.86. The low haze was cut by a quarter
  (`442cca1`) so a chasm keeps its red. The industrial town room: a
  `FogExp2` whose density is the hour's key times the weather table's
  `fogMul` (1 to 2.9, see 3.6), height falloff `0.05 + 0.07 * rain`
  (`src/world/environment.ts:456-469`); its far range takes the haze at
  × 1.55 with a cap of 0.94 (see 5.1, the far range as a real mesh).
- **Cost**: not measured. Analytic: a few `exp` and one texture read per
  fragment. The Western room's desktop runs it twice, once more in the
  normal target's veil (see 2.4).
- **Status**: the Western room proven for colour, failed at the haze
  edge (old C17, C18). r5 holding: "Far mesas in haze in mission and
  high-rim. They sit in the sky's own colour." r6 "Far cliffs one flat
  tone" was fixed by the 0.86 cap (`d5b329e`). Failed: r7 "Haze of a
  colour the sky does not have, with a hard top edge"; r8 "the haze ends
  on a ruled line ... the blue channel falls from 124 to 100 between y
  152 and y 156". The industrial town room's version predates the run
  and was not judged on its own.
- **Trap**: the ruled line is where the far desert plane, hazed by its
  own `outputNode`, meets the sky background drawn by `horizon()`:
  two functions, not one (the ledger's inference from the code; see
  5.10, the far plain). Law 8: the far land must call the same
  `fogAmount()` and `horizon()` as the sky. Fogged to the full, far
  rock was a flat card: cap the fog below 1. Haze must also write its
  coverage into the normal's alpha, or GTAO draws creases through it
  (2.4). A fog colour by compass direction is art (old C18): the
  target kept a far mesa orange away from the sun, so the "away" side
  is warm dust, not violet.
- **Source**: `reference/max-ladders.md` §5 rungs 1–2;
  `reference/threejs-ecosystem.md` §2.10.

### 3.3 Evening cloud: a deck lit by its thickness toward the sun

- **Look**: torn evening cloud with a gold sunward edge and a mauve
  heart, plus high fibres that only catch colour.
- **API**: inside the `backgroundNode`: a tiling cloud `DataTexture`
  read through `texture()`, projected onto a dome as `d.xz / (d.y +
  lift)`, rotated into the sun's frame; two extra reads toward the sun
  for thickness, Beer-style `exp(-k * thick)`.
- **Code** (the Western room `src/base/air.ts:195-223` at `55cc218`;
  storm and disc terms cut):

```ts
const deck = (lift, sx, sy, speed, off) => {
  const p = d.xz.div(max(d.y, 0.0).add(lift));            // onto a dome
  const q = vec2(dot(p, s), dot(p, vec2(s.y.negate(), s.x))); // sun frame
  const warp = C(q.mul(vec2(sx * 0.31, sy * 0.27))
    .add(vec2(t.mul(speed * 0.4), off))).b.sub(0.5);
  return q.mul(vec2(sx, sy)).add(vec2(t.mul(speed), warp.mul(0.22).add(off)));
};
const field = (uv) => C(uv).r.mul(0.56)
  .add(C(uv.mul(vec2(2.6, 3.4)).add(vec2(0.31, 0.17))).g.mul(0.3))
  .add(C(uv.mul(vec2(7.3, 9.1)).add(vec2(0.11, 0.53))).r.mul(0.14));
// four times as long as deep, across the sun line: round puffs read as blots
const uv = deck(0.4, 0.8, 0.33, 1, 0);
const den = field(uv), th = 0.48;
const cover = smoothstep(th, th + 0.09, den);
const body = smoothstep(th + 0.02, th + 0.22, den);
// cloud between here and the sun; lit by one step it was a paper shape
const thick = max(field(uv.add(vec2(0.03, 0.0))).sub(th), 0)
  .add(max(field(uv.add(vec2(0.085, 0.006))).sub(th), 0));
const light = exp(thick.mul(-22)).mul(float(1).sub(body.mul(0.35)));
const litC = mix(vec3(1.15, 0.6, 0.52), vec3(1.75, 0.95, 0.46), pow(az, 1.2));
const darkC = mix(mix(vec3(0.3, 0.2, 0.42), vec3(0.62, 0.29, 0.38),
  pow(az, 1.2)), skyCol(d), 0.3);
const cl = mix(darkC, litC, light)
  .add(vec3(2.4, 1.1, 0.35).mul(pow(max(sd, 0), 6)).mul(float(1).sub(body)));
```

- **Values**: threshold 0.48; stretch 0.8 × 0.33; thickness taps 0.03
  and 0.085 toward the sun; `exp(-22 * thick)`; the body 35% darker;
  coverage × 0.96, faded in from elevation 0.008 to 0.1; drift `time *
  0.0022`. High fibres: lift 0.22, two ridged reads, alpha 0.46 above
  elevation 0.03 to 0.25. The texture (`src/base/detail.ts:101`): 512²
  RGBA, r billow, g ridged, b a second billow for warping; six octaves
  of quintic value noise from 4 to 128 cells, each channel stretched
  to the full range; `RepeatWrapping`, mipmaps, anisotropy 8.
- **Cost**: not measured; about 15 texture reads per sky pixel for
  the two decks (my count).
- **Status**: proven after churn (old C19). Eight commits: torn bars
  `a853459`, puffs `f1c45aa`, wisps `24d79dd`, bars again `eeddb8d`,
  lit by thickness `e852405`, cumulus `04964aa`, by height `84ea99a`,
  more cover `e27485a`. Critic faults r1 "smeared radial streaks", r2
  "ragged pink blots with dark cores", r3 "flat torn shards", r4 "flat
  rose cloud", r5 "thin pale streaks with no volume". r8 holding:
  "Clouds in saloon, depot, main-street and mission are painterly and
  sit well in the violet."
- **Trap**: law 4: a 2D noise field on a dome has no shape grammar;
  the construction above (and 3.4) could have been the first try.
  Fibres drawn ten times longer than wide ran ruler-straight across a
  phone's tall sky and read as searchlight beams: keep them short and
  broken.
- **Source**: `reference/max-ladders.md` §6 rung 3.

### 3.4 Cumulus as ranks of round lobes on a level base

- **Look**: heaped cloud toward the horizon, cream and gold crowns,
  mauve undersides, in ranks that recede.
- **API**: in the `backgroundNode`, cells by compass bearing
  (`atan(d.z, d.x)`), a whole number per turn so there is no seam;
  two circles per cell on a base height; `texture(tex, uv, float(0))`
  for the noise.
- **Code** (the Western room `src/base/air.ts:240-278` at `55cc218`,
  trimmed):

```ts
// brg: bearing 0..1; C0: cloud texture at mip 0; lump, bill: edge noise
for (let k = 0; k < 3; k++) {
  const N = [120, 80, 48][k], w = (2 * Math.PI) / N;
  const y0 = [0.05, 0.105, 0.2][k];              // the level base
  const u = brg.mul(N).add(t.mul(N * 0.02 * (1 + k * 0.5))).add(k * 13.7);
  const c0 = floor(u), best = float(-1).toVar();
  for (let jj = -1; jj <= 1; jj++) {
    const cell = c0.add(jj), cw = cell.sub(floor(cell.div(N)).mul(N));
    const m = smoothstep(0.46, 0.62, C0(vec2(cw.add(0.5).div(N), 0.13 + k * 0.31)).r);
    const r = m.mul(rnd(cw, k * 7.1 + 1.3).mul(0.75).add(0.45)).mul(w);
    const cx = cell.add(0.5).add(rnd(cw, k * 3.7 + 5.1).sub(0.5).mul(0.5));
    for (let l = 0; l < 2; l++) { // the second lobe rides the first's shoulder
      const rr = l ? r.mul(0.62) : r;
      const lx = l ? cx.add(rnd(cw, k * 5.3 + 9.7).sub(0.5).mul(0.8)) : cx;
      const ly = l ? r.mul(0.95).add(y0) : r.mul(0.3).add(y0);
      const dd = length(vec2(u.sub(lx).mul(w), d.y.sub(ly)));
      best.assign(max(best, float(1).sub(dd.div(max(rr, 1e-4)))));
    }
  }
  // noise on the edge and no outline: outlined, the lobes were soap bubbles
  const inside = smoothstep(0, 0.1, best.add(lump.mul(smoothstep(-0.45, 0.05, best))))
    .mul(smoothstep(0, 0.004 + k * 0.002, d.y.sub(y0)));
  // lit by height in the heap and by noise, never lobe by lobe
  const lightK = clamp(clamp(d.y.sub(y0).div(w * 1.3), 0, 1).mul(0.95)
    .add(lump.mul(0.7)).add(bill.mul(0.5)).sub(0.02), 0, 1);
  const heap = mix(mix(under, mid, smoothstep(0, 0.5, lightK)), top,
    smoothstep(0.45, 1, lightK));
  col.assign(mix(col, heap, inside.mul(0.95)));
}
```

- **Values**: ranks of 120, 80 and 48 cells; bases at 0.05, 0.105 and
  0.2 (sine of elevation); coverage threshold 0.46; lobe radius 0.45
  to 1.2 cell widths, the second 0.62 of it; edge noise from two reads
  at 24 and 72 per turn (× 0.6, × 0.3); three colours, under (0.4,
  0.24, 0.47), mid (0.98, 0.47, 0.46), top (1.48, 0.8, 0.46), each
  warmer toward the sun.
- **Cost**: not measured; 18 texture reads per sky pixel for the three
  ranks (my count).
- **Status**: proven (old C19; `04964aa`, `84ea99a`). r6 "Sky flat,
  clouds wisps" led to the lobes; r7 fault 1 "Clouds are made of
  visible discs" led to lighting by height; r8 holding "The skies". r8
  still finds, at the Needles, "two flat yellow blobs in the sky ...
  read as discs".
- **Trap**: from LOOK r6: "level bars were streaks, a height line over
  a base was a mountain range whatever the noise, plain circles were
  soap bubbles; what reads is a heap of round lobes on a level base
  with noise on the outline and no outline drawn." Shading each lobe
  on its own draws every lobe's lower arc across the cloud. The
  explicit mip level 0 is likely there because the bearing wraps and
  its derivatives jump at the seam (inference).
- **Source**: `reference/max-ladders.md` §6 rungs 3–4.

### 3.5 Sun shafts in screen space

- **Look**: rays round a low sun, with buttes, roofs and riders
  cutting their shapes out of the glow.
- **API**: the Western room, a TSL `Fn` with `Loop(24)` reading the
  scene pass's depth (`pass(...).getTextureNode('depth')`), added in
  linear before exposure. The industrial town room (WebGL), three
  full-screen `ShaderMaterial` passes into two quarter-resolution
  HalfFloat `WebGLRenderTarget`s. Stock, untried: `radialBlur()`, and
  `godrays()` (3.7).
- **Code** (the Western room `src/base/gfx.ts:194`, `:481` at `55cc218`;
  the industrial town room `src/gfx/renderer.ts:149` at `f565b75`):

```ts
Loop(24, ({ i }) => {
  const at = screenUV.add(dv.mul(float(i).add(jit).div(24)).mul(0.96));
  const open = smoothstep(0.999985, 0.999999, skyDepth.sample(at).r);
  acc.addAssign(open.mul(w)
    .mul(fall(0.0, 0.42, length(at.sub(u.sunUv).mul(asp)))));
  ws.addAssign(w);
  w.mulAssign(0.965);
});
rays.assign(acc.div(ws).mul(fall(0.1, 1.1, length(dv.mul(asp)))).mul(u.god));
lin.addAssign(vec3(1.0, 0.62, 0.26).mul(shafts()).mul(0.7));
// per frame, on the CPU: only when the camera faces the sun
const facing = camera.getWorldDirection(_fwd).dot(SUN_DIR);
u.god.value = facing > 0.05 && _sun.z < 1
  ? fx.god * THREE.MathUtils.smoothstep(facing, 0.05, 0.45) : 0;
```

```glsl
// the industrial town room mask, quarter resolution: open sky near the sun, by brightness
float sky = step(0.99999, texture2D(tDepth, vUv).x);
vec2 dv = (vUv - uSun.xy) * vec2(uAspect, 1.0);
float glow = exp(-dot(dv, dv) * 5.0) + 0.25 * exp(-dot(dv, dv) * 0.8);
float lum = min(dot(texture2D(tMap, vUv).rgb, vec3(0.3, 0.5, 0.2)), 4.0);
gl_FragColor = vec4(vec3(sky * glow * (0.35 + lum * 0.4)), 1.0);
// then two 8-tap radial blurs toward the sun, steps 0.085 and 0.085 / 8;
// final pass: col += texture2D(tRays, uv).rgb * uSunCol * uRays;
```

- **Values**: the Western room 24 taps, decay 0.965, per-pixel jitter,
  `fx.god` 0.28, gain 0.7, colour (1.0, 0.62, 0.26); on from camera·sun
  0.05, full at 0.45; desktop only. The industrial town room strength
  `0.074 + 0.18 * sunset + 0.05 * rain`, times a visibility that fades
  as the sun's screen position goes from 0.9 to 1.6 in NDC
  (`src/world/environment.ts:575`); off on its low tier.
- **Cost**: not measured. The Western room: 24 depth reads per pixel at
  full resolution while active. The industrial town room: three passes
  at quarter resolution.
- **Status**: proven, small (old C21). The Western room `d05de2c`: r6
  holding "Sun rays in the saloon and boot-hill skies", never named as a
  fault. The industrial town room's predate the run and were not
  changed; its ledger counts god rays among the three pieces in the two
  frames all 38 critics called best (the town gate at night, the storm
  beacon).
- **Trap**: screen-space shafts exist only with the sun on screen, so
  most frames get none; the industrial town room keeps them while the
  sun is just off the frame, and keeps the strength low because "a low
  sun at the top of an upright frame lays its shafts over everything".
  The Western room's phone tier has no depth target, so no shafts on the
  phone (law 10). For shafts where the composition wants them, use cards
  (3.7).
- **Source**: `reference/max-ladders.md` §5 rungs 3–4;
  `reference/threejs-ecosystem.md` §2.10.

### 3.6 Failed or unproven here

- **The dust storm as one uniform everywhere** (old C22, the Western
  room, failed). `air.dust` (0 to 1) mixed one peach `stormCol()` into
  horizon, sky, fog, clouds and far mesas at 0.85, added `dust * 0.007`
  to fog density, and added a sun-side dust term to the ambient
  (`air.ts:55`, `:96`; `light.ts:114`). Three passes over four commits
  (`1d15353`, `c0c2c8c`, `e852405`, `d5b329e`). r4 "Storm hides the
  butte", r6 "Storm is one tone", r8 "Storm is one muddy value. No sky,
  no depth ... sd F 0.082, P 0.105 ... Darkest one percent: F 0.318, P
  0.200". Cause: one colour at one weight compresses the whole frame
  into the dust's value, and density grows with distance only. Build
  instead: depth bands of dust with their own density and colour (near
  dark and dense, far bright), an in-scatter lobe toward the sun, a sky
  gap; local fog volumes (3.7) map onto it.
- **Weather as one table** (old C22). The Western room has one `dust`
  number, not a table. The industrial town room has a table from before
  the run (`src/world/environment.ts:81`): `cover`, `fogMul`, `sunMul`,
  `rain`, `wind`, `wet`, `dim` for clear, cloudy, rain and storm, and a
  storm that pulls to slate under a cold key, with a dark, rolled cloud
  deck and lightning that lights it toward the strike (`src/gfx/sky.ts`,
  `src/world/vista/weather.ts`). Its storm beacon frame is one of the
  two every critic called best, but the run never touched the weather,
  so the table is unjudged.
- **The haze's ruled top edge** (old C16, the Western room, failed). See
  3.2's trap and 5.10, the far plain.
- **Dusk stars** (old C20, the Western room, unjudged). Hashed cells of
  `floor(d * 190)`, threshold 0.9975, twinkle from one sine, only high
  in the sky and away from the sun (`air.ts:177-183`). No critic named
  them either way.
- **The industrial town room's cumulus atlas** (old C19, unjudged).
  Eight cumulus volumes share an atlas of coverage and six light
  responses, relit per pixel by sun or moon on one instanced draw
  (`src/gfx/sky.ts`). Predates the run; no entry judges it.
- **Cloud shadows**: see 2.12. **Far mesas painted into the sky**: see
  5.12.

### 3.7 Untried here

- **Night sky** (old C20). Stars from hashed cells with twinkle, a moon
  phased by the sun direction that lights the scene, a horizon glow, and
  a blue, desaturated (Purkinje) shift in the tone map. API: in the sky
  node and the tone-map node. Rung: `max-ladders.md` §6 rung 5. Cost:
  free. The industrial town room has stars, a lit moon and an aurora in
  its sky dome from before the run, unjudged. Its critics (R37, R38) ask
  for night depth: "Lock-up cliff as crisp as the far ridge"; that is
  distance haze in the moon's colour, not attempted. Draw stars after
  TAA or they swim.
- **Rain, snow and drying** (old C23). Rain lit only where a light is
  behind it, at several depths; surfaces darken, gloss, pool and dry
  from the edges. API: compute particles (`instancedArray` with
  `.compute()`, WebGPU backend only; examples
  `webgpu_compute_particles_rain`, `_snow`); `softParticles()`; wetness
  as a uniform every surface reads. Cost: medium. The industrial town
  room's rain predates the run (`src/gfx/rain.ts`): 6,500 instanced
  streak quads in a 28 × 22 × 28 m box round the camera, one draw, a
  512² roof height map so no rain falls under a roof, drops coloured by
  the hero lights they pass. R36: "Rain as scratches of one width"; the
  fix named is width and alpha by view depth, in two or three layers.
- **Fog volumes**. `VolumeNodeMaterial` (25 march steps by default,
  `scatteringNode`, `offsetNode`, lit by the scene's lights; examples
  `webgpu_volume_lighting`, `_traa`), and `RaymarchingBox(steps, fn)`
  from `three/addons/tsl/utils/Raymarching.js` for local boxes: mist in
  one hollow, a storm wall on one ridge. Rung: §5 rung 6. Cost: medium
  per volume; phone one or two small ones (estimate). Both the Western
  room's storm fault and the ledger's unused WebGPU list point here.
- **Froxel fog** with shadowed sun and lamps. Storage textures and
  `.compute()` (WebGPU backend only), integrated along z, sampled with
  `texture3D`. Rung: §5 rung 5. Cost: medium on desktop; a 64 × 32 ×
  32 grid on the phone, unproven (estimate).
- **Shadow-map god rays**. `godrays(depth, camera, light)` from
  `three/addons/tsl/display/GodraysNode.js` (`raymarchSteps` 60), then
  `bilateralBlur()` and `depthAwareBlend()`. Rung: §5 rung 4. Cost:
  medium at half resolution. It needs a standard shadow setup; whether
  it reads the Western room's custom tiered shadow node is unknown.
- **Shaft cards**. Additive meshes with a depth fade, or
  `softParticles()`, placed where light passes a gap. Rung: §5 rung 3.
  Cost: cheap, phone holds it. The only shafts that show with the sun
  off screen; the sibling study placed its shafts as geometry.
- **A LUT atmosphere** (old C16, full form). Hillaire's transmittance,
  multiple-scattering, sky-view and aerial-perspective LUTs, read by
  sky, fog and sun colour alike. API: `@takram/three-atmosphere`
  (WebGL; its WebGPU build is work in progress), or written by hand;
  `SkyMesh` for the Preetham fit. Rung: §6 rung 2. Cost: small
  per-frame LUTs (estimate). It would make 3.2's "one function" true
  by construction.
- **Volumetric clouds**. A marched layer, Perlin-Worley shapes, Beer
  plus powder toward the sun, quarter resolution with temporal
  reprojection. API: `@takram/three-clouds` (WebGL, beta);
  `webgpu_volume_cloud` with `RaymarchingBox`. Rung: §6 rung 4. Cost:
  heavy, 1.5 to 3 ms on desktop; phone only as a cube redrawn every
  few seconds (estimate).
- **One wind field** (old C22). One uniform set read by grass, cloth,
  particles and clouds. Cost: free. Neither room has it.
- **Source**: `reference/max-ladders.md` §5–6,
  `reference/threejs-ecosystem.md` §2.10, §2.11, §2.15, §3.3.

## 4. Surfaces

Surfaces are where the two rooms spent the most and got the least. The
ones that worked sat inside law 1 and law 5: the shader does colour,
gloss and light, the mesh does shape, and every mark is several pixels
wide at the camera you ship. The Western room's rock relief in the
shader and its built-surface multipliers failed on those two laws; The
industrial town room's ground zones at 10 to 100 m, extruded lettering
and wet streaks were the wins.

### 4.1 Rounded normals beside the facets

- **Look**: no harlequin of dark and lit triangles on banks, no
  zigzag sand edge, a soft terminator where a wall grazes the sun.
  The rock keeps its true facets for light. (old D29)
- **API**: a load-time pass writing a normalized `Int8` `vec4`
  `THREE.BufferAttribute` (`sn`); in the node material,
  `varying(attribute('sn', 'vec4').xyz)`, used inside `normalNode` and
  wherever the shader picks a material. The WebGL path: the same
  attribute read in an `onBeforeCompile` patch.
- **Code** (the Western room `src/world/terrain.ts:131`, `:280`;
  `src/base/mat.ts:277`, `:536`, at `55cc218`):

```ts
// load: area-weighted face normals summed per vertex, then pooled by place
// (to 1/16 m), so the baked chunks show no seam where they meet
for (const k of [a, b, d]) { acc[k*3] += nx; acc[k*3+1] += ny; acc[k*3+2] += nz; }
out[i * 4] = Math.round((x / l) * 127);  // y, z the same; 4 bytes a vertex
geo.setAttribute('sn', new THREE.BufferAttribute(sn.subarray(c.vo * 4,
  (c.vo + c.v) * 4), 4, true));

// shader: decide by the smooth normal, light by the facet
const vSn = varying(attribute('sn', 'vec4').xyz);
const upOf = (n) => mix(n.y, normalize(vSn).y, 0.85);
const grazed = (n) => {
  const sn = normalize(vSn);
  const a = dot(n, air.sunDir), b = dot(sn, air.sunDir);
  const k = float(1).sub(smoothstep(0.1, 0.42, abs(b)));
  // a triangle that disagrees with its slope about which side of the sun it is on
  const lone = float(1).sub(smoothstep(-0.08, 0.14, a)).mul(smoothstep(0.02, 0.24, b))
    .add(smoothstep(-0.14, 0.08, a).mul(float(1).sub(smoothstep(-0.24, -0.02, b))));
  return normalize(mix(n, sn, max(k, lone)));
};
```

- **Values**: "up" is 85% the rounded normal; the wall takes the
  rounded normal where the sun's angle to it is under about 0.1 to
  0.42; loose sand and scree take it at 85%.
- **Cost**: a load-time pass (logged in ms); 4 bytes a vertex.
- **Status**: proven (the Western room `a0bcb03` for r4's "Triangle
  faults on banks"; `43b2b79`, `e529798` for r5's "Dark triangles on
  walls", "White band in saw teeth", "Zigzag sand edge"; none came
  back). The industrial town room did the same on its crags (normals 60%
  smooth on the sides, 90% on the top; see section 5) and those were
  "Yes" too.
- **Trap**: any per-facet decision on a voxel or surface-nets mesh
  (sand or rock, block pattern, lit or not) comes out as a
  harlequin of triangles. Flat-shaded normals at 5 m read as a mesh
  from across a valley.

### 4.2 Rock: colour from blocks and beds; relief in the shader failed

- **Look**: wanted: a cliff of laid beds and jointed blocks, each
  block taking the sun its own way. Got: the right sunlit tone, and a
  "cellular flagstone pattern" instead of form. (old D24, D28)
- **API**: the terrain's `MeshPhysicalNodeMaterial`: `colorNode`
  from a strata `DataTexture` read by warped height and a procedural
  block grid; `normalNode` tilting each block (desktop only).
- **Code** (the Western room `src/base/mat.ts:40`, `:350`, `:563`, at
  `55cc218`):

```ts
const blockOf = (along, y) => {
  const warp = N(vec2(along.div(190), y.div(150))).rg.sub(0.5);
  const u = along.div(11).add(warp.x.mul(2.2));          // columns 11 m wide
  const col = floor(u);
  const tall = h(vec2(col, 9.1)).mul(8).add(5);          // courses 5 to 13 m
  const v = y.div(tall).add(warp.y.mul(0.8)).add(h(vec2(col, 3.7)).mul(5.3));
  const cell = vec2(col, floor(v));
  const fu = fract(u), fv = fract(v);
  const edge = min(min(fu, float(1).sub(fu)).mul(11),
    min(fv, float(1).sub(fv)).mul(tall));
  return vec3(h(cell), h(cell.add(vec2(17.7, 5.1))), edge);  // z: 0 at the joint
};
// colour (kept): a joint never under a pixel or so at any range
const jointW = max(float(0.3), length(wp.sub(cameraPosition)).mul(0.0035));
rock.mulAssign(float(1).sub(fall(0.0, jointW, blk.z).mul(0.4).mul(faceC)));
// normal (the failed half): each block tilts its own way
const cap = 0.55;
const tilt = side.mul(clamp(turn, -cap, cap)).add(vec3(0, clamp(lean, -cap, cap), 0));
const nw = normalize(n.add(tilt.mul(face).mul(facet * 2)
  .mul(smoothstep(0, 0.3, skyVis).mul(0.65).add(0.35))));
```

- **Values**: rock tint (0.86, 0.65, 0.78) then a pale-bed split;
  blocks 11 m by 5 to 13 m (courses since `ef0a4fe`); joint 0.3 m or
  0.35% of distance, 40% dark; lamination 20% at `sin(sy * 5.5)`,
  partings 38%, varnish 14%; facet 0.9, tilt cap 0.55, eased
  underground.
- **Cost**: the normal is desktop only (`surface.rich`); the phone
  keeps the block colours. Not measured.
- **Status**: **proven as tone**: detail on widows-needle-d 2.30 →
  3.94, canyon-d 2.81 → 3.77, perdition-d 2.17 → 3.19; r4 "the Main
  Street mesa 181,89,63 against 158,80,67 (it was 203,81,47)"; r7
  holding: "The near mesas and buttes in sun ... carry the look".
  **Failed as form**: named in all eight critic rounds (r1 "crack net
  on rock", r2 "Soot on cliffs", r3 "Blotchy cliffs", r7 "The cliff
  reads as wood grain", r8 "Rock faces are smeared where the
  paintings cut clean blocks" in 14 frames). R2 look fell 8 → 7 on
  it: "a cellular 'flagstone' pattern that reads as a tiled stencil,
  not layered rock". 8+ commits on blocks and beds alone.
- **Trap**: law 1. A tilted normal makes no silhouette and casts no
  shadow, and a cliff's form is both. `LOOK` r8: the near cliffs "want
  ledges and rubble in the mesh, which no shader gives". The grid is
  projected along x or z by the rounded normal, so any wall that turns
  shows it as a regular cell pattern (the ledger's inference). Feed
  GTAO the flat normal, not the tilted one (2.4). Put ledges in the
  bake's density function; section 5 has what worked.
- **Source**: `reference/max-ladders.md` §8 rung 2, §11 rung 2.

### 4.3 Near ground: stones with a lit edge and a shadow

- **Look**: under the camera, red earth with stones, ruts, prints and
  trodden plates, each stone lit on its sun side, in place of a cream
  sheet. (old D24, near scale)
- **API**: a 512² detail `DataTexture` made in code (Voronoi joints,
  per-cell tone, stones as flat discs, grain; `src/base/detail.ts`),
  read several times at different tiles in the terrain `colorNode`.
  The sunward edge is one more tap, offset toward the sun.
- **Code** (the Western room `src/base/mat.ts:488`, `:498`, at
  `55cc218`):

```ts
// x: a pale stone here, y: a dark one, z: its sunward edge, w: the shadow it throws
const stone = (scale: number, shift: number, reach: number) => {
  const uv = wp.xz.div(scale).add(shift);
  const here = D(uv).b.sub(0.5);
  const toSun = abs(D(uv.add(sunXZ.mul(reach))).b.sub(0.5));
  const body = abs(here);
  return vec4(smoothstep(0.06, 0.12, here), smoothstep(0.06, 0.12, here.negate()),
    max(body.sub(toSun), 0), max(toSun.sub(body), 0));
};
const mid2 = fall(50, 170, length(wp.sub(cameraPosition)));
const cobble = stone(21, 0.63, 0.004).mul(patch.mul(0.85).add(0.15)).mul(mid2);
const big = stone(8, 0, 0.005).mul(patch.mul(0.75).add(0.25)).add(cobble);
const mid = stone(5.1, 0.27, 0.006).mul(patch);
const small = stone(2.7, 0.41, 0.006).mul(near);
const st = big.add(mid).add(small).mul(quiet).mul(flatness).mul(level).mul(lie)
  .mul(step(vMat, 3.5)).mul(1.6);
alb.mulAssign(float(1).add(clamp(st.z, 0, 0.5).mul(0.9))
  .sub(clamp(st.w, 0, 0.5).mul(0.9)));
```

- **Values**: tiles 21, 8, 5.1 and 2.7 m; small stones fade 14 to
  60 m, plates and clods 50 to 170 m; stones only where the ground is
  level (`smoothstep(0.8, 0.93, up)`) and the triangle lies
  (`smoothstep(0.55, 0.8, n.y)`); ruts 0.74 m off the road's centre
  line and a second pair 2.7 m out, 36% dark (halved in `4e4ee9e`),
  berms +12%.
- **Cost**: not measured.
- **Status**: **proven near**: main-street-d detail 2.50 → 3.50,
  camp-d 2.39 → 3.42; r7 holding "Near-ground grain. The pebble and
  speckle under the camera". **Failed past ~60 m**: r8 "main-street
  ... bare. Detail F 1.48, P 3.30"; r8 town-from-above "No tufts, ruts
  or prints"; play3 "the sand is one speckle". Ruts churned 5 commits.
- **Trap**: law 5 from the other side. Every layer fades out before it
  goes sub-pixel (right, against shimmer), so at the golden lenses the
  ground is one tone again. The middle scale, patches of 5 to 30 m
  that hold to 300 m, was missing; 4.4 is that scale. Stones read off
  the rounded normal and not the triangle ran down banks "in long
  streaks, like rain on a cave wall": gate by both.

### 4.4 Ground material by use, at 10 to 100 m

- **Look**: a works floor of pale trodden ash, rusty clinker drifts
  and dark cinder haul roads with a rut each side; training yards of
  damp and dry earth, trodden paths, scuffed rings, chalk at the
  towers. Shapes tens of metres across read from every camera.
  (old D30)
- **API**: zone masks (`smoothstep` boxes in world xz) branching the
  terrain fragment shader, all features from one shared noise texture.
  The industrial town room: GLSL in `onBeforeCompile`; the TSL form is
  the same `mix` chain in `colorNode` and `roughnessNode`.
- **Code** (the industrial town room `src/world/terrain.ts:368`, at
  `f565b75`):

```glsl
float works = smoothstep(121.0, 127.0, vWPos.x) * (1.0 - smoothstep(243.0, 249.0,
  vWPos.x)) * (1.0 - smoothstep(73.0, 79.0, abs(vWPos.z))) * (1.0 - rw);
if (works > 0.001) {
  vec3 w1 = texture2D(uNoise, vWPos.xz * 0.0085 + 0.31).rgb;  // ~100 m features
  vec2 w2 = texture2D(uNoise, vWPos.zx * 0.034 + 0.13).rg;
  float lum = dot(alb, vec3(.3, .55, .15));
  float clinker = smoothstep(0.5, 0.58, w1.g + (w2.x - 0.5) * 0.2);
  vec3 ground = mix(lum * vec3(1.24, 1.17, 1.06) + 0.03,
                    lum * vec3(1.18, 0.66, 0.44), clinker * 0.85);
  // a haul road is an iso-line band of one channel; its ruts a thin band off-centre
  float d = abs(w1.r - 0.5 + (w2.y - 0.5) * 0.015);
  float road = 1.0 - smoothstep(0.014, 0.022, d);
  float rut = 1.0 - smoothstep(0.0015, 0.004, abs(d - 0.009));
  ground = mix(ground, lum * vec3(0.46, 0.45, 0.48), road * 0.88)
         * (1.0 - rut * 0.38 * road);
  alb = mix(alb, ground, works);
  gTerrR = mix(gTerrR, mix(gTerrR, 0.6, road), works);
}
```

- **Values**: noise at 0.0085 /m (features about 100 m); road band
  0.014 to 0.022 of one channel, ruts 0.009 off its centre, 38% dark;
  roughness 0.6 on roads. Yards: noise at 0.0125 /m, damp ×(0.7,
  0.63, 0.56) against dry ×(1.1, 1.08, 1.03), scuffs ×(0.5, 0.43,
  0.37), chalk (0.8, 0.78, 0.72) at 42%.
- **Cost**: no draws, no programs (a branch in an existing shader).
- **Status**: proven for the Slagworks (the industrial town room
  `9d3a539`, exp 18 "Yes": "shapes tens of metres across read from every
  camera where flat marks a metre wide did not"; in the ledger's top
  ten). Unproven for the yards (`ca2a21b`, exp 22 partly: "the tracks
  follow noise, not the routes").
- **Trap**: iso-lines of noise give paths that go nowhere. A path is a
  distance field to authored polylines between the things people walk
  between. Compare 4.11's flat floor props, which showed nothing.
- **Source**: `reference/max-ladders.md` §8 rungs 2 and 3.

### 4.5 Almost no mirror on dry ground and rock

- **Look**: the ground toward a low sun stays earth; rock is not
  glassy. (old D27)
- **API**: `MeshPhysicalNodeMaterial.specularIntensityNode` (scales
  F0); the stock default is 4% F0.
- **Code** (the Western room `src/base/mat.ts:580`, at `55cc218`):

```ts
// Dry sand and rock have next to no mirror in them. Left at a standard surface's
// four per cent, the low sun's glancing reflection burned the whole ground to white.
m.roughnessNode = float(1).sub(glossV.mul(0.75));
m.specularIntensityNode = mix(float(0.03), float(1), glossV);
```

- **Values**: specular intensity 0.03 where dry, rising to 1 with
  gloss; the ledger's rule: dry sand and sandstone want about 1% F0.
  Rock gloss near zero (`20e5e3f`).
  Wet river bed: gloss up to 0.25 within 2.6 m of the waterline.
- **Cost**: none.
- **Status**: proven (the Western room; r3 "Glassy pale sheets: Rock had
  a mirror -> Next to none"; `ce28629` stopped the burn to white).
- **Trap**: a 14° sun is a grazing angle, where Fresnel turns 4% F0
  into a mirror. The same rule for albedo (pale colours drawn in so
  whitewash does not glow in shade) is in 2.9.

### 4.6 Wet ground: darker, glossier, puddles, and the streak map

- **Look**: wet cobbles carrying every lamp as a long streak toward the
  eye, puddles that show it whole. The frames every one of the
  industrial town room's 38 critics called best (the town gate at night,
  the storm beacon) are this, the lamp bake (2.8) and god rays. (old
  D31)
- **API**: a 512 × 32 `THREE.DataTexture` (`RGBAFormat`,
  `UnsignedByteType`, linear, clamped) filled on the CPU each frame in
  the camera's polar frame: columns are tan of azimuth across the view,
  rows log ground distance. Each floor pixel reads it once and adds it
  to `reflectedLight.directSpecular`. The industrial town room does this
  in a global `ShaderChunk` patch on `WebGLRenderer`; no TSL twin exists
  (its port notes put it in a `PhysicalLightingModel` subclass).
- **Code** (the industrial town room `src/world/vista/glow.ts:186`, at
  `f565b75`):

```ts
// one lamp's smear: He eye height, h lamp height over the floor, D ground distance
const smear = (ta, D, He, h, width, cr, cg, cb, amp, uScale, lobeK = 1) => {
  const rStar = (D * He) / (He + h);              // where the mirror image lies
  const k0 = Math.max(1, Math.floor(rowOf(rStar / (3.4 * lobeK))));
  const k1 = Math.min(STREAK_H - 2,
    Math.ceil(rowOf(Math.min(D * 0.985, rStar * 3 * lobeK))));
  const uc = (0.5 + ta * uScale) * STREAK_W - 0.5, lobe = GLOWLOOK.lobe * lobeK;
  for (let k = k0; k <= k1; k++) {
    const r = rowR[k], tilt = (Math.atan2(h, D - r) - Math.atan2(He, r)) * 0.5 / lobe;
    const sinA = He / Math.hypot(He, r), g1 = 1 - sinA;
    // a floor mirrors most at a grazing view; under the feet a streak all but goes
    const w = amp * (0.06 + 1.3 * g1 * g1 * g1) / Math.pow(1 + tilt * tilt, 1.5);
    if (w < 0.004) continue;
    const s = Math.max(0.75, ((width * 0.5) / D + GLOWLOOK.side * sinA * (D - r) / D)
      * uScale * STREAK_W);
    const c0 = Math.max(1, Math.floor(uc - s * 2.4));
    const c1 = Math.min(STREAK_W - 2, Math.ceil(uc + s * 2.4)), is2 = 0.5 / (s * s);
    for (let c = c0; c <= c1; c++) {
      const e = w * Math.exp(-(c - uc) * (c - uc) * is2), o = (k * STREAK_W + c) * 3;
      acc[o] += cr * e; acc[o + 1] += cg * e; acc[o + 2] += cb * e;
    }
  }
};
// then per texel: streakData[o] = Math.sqrt(Math.min(1, acc[i] / STREAK_MAX)) * 255
```

- **Code** (the industrial town room `src/gfx/lighting.ts:229`, `:270`,
  `:383`):

```glsl
float yGl = uYard[4].x * smoothstep(0.6, 0.92, gYardN.y);      // up faces only
float yThr = mix(0.74, 0.46, uYardW[0].y);                      // puddle amount
yPud = smoothstep(yThr, yThr + 0.028, yN) * yLevel * step(0.5, yGl + uYardW[0].y);
material.roughness = mix(max(material.roughness * mix(1.0, 0.42, yGl), 0.08),
                         uYardW[0].w, yPud);
// the light it no longer scatters is the light it mirrors
float yDark = (1.0 - 0.56 * yGl) * (1.0 - 0.45 * uYardW[0].x * yGl)
  * mix(1.0, 0.52, yPud);
material.diffuseColor *= yDark;
// ... later, in the direct-light block:
// (R0, R1: STREAK_R0, STREAK_R1, inlined by the room as constants)
vec2 yUv = vec2(0.5 + (yX / max(yZ, 0.5) + dot(gYardN.xz, ySd) * 0.07) * uYardW[1].z,
  (log2(max(length(yE.xz), 0.01)) - log2(R0)) / (log2(R1) - log2(R0))
  - dot(gYardN.xz, yFw) * 0.22);                 // slid by the surface's own bumps
vec3 yT = texture2D(uYardMap[2], yUv).rgb;
// stone holds water unevenly: the streak comes and goes slab by slab
float yBreak = mix(0.25 + 1.25 * smoothstep(0.3, 0.62,
  texture2D(uYardMap[1], gYardW.xz * 0.27 + 0.13).g), 1.15, gYardPud);
reflectedLight.directSpecular += yT * yT * (4.0 * uYard[4].y * yShine * yBreak);
```

- **Values**: map 512 × 32, rows 0.75 to 96 m on a log scale, peak 4
  (stored as sqrt for 8-bit range). Lobe half-angle 0.085 rad, side
  spread 0.03, streak gain 1.25; lamps fade 52 to 84 m, glows 70 to
  110 m. Floor gloss 0.85 at night, 1 indoors, 0.8 in the Slagworks,
  and full wetness in rain; puddles 0.3 at night, 1.0 in rain;
  standing-water roughness 0.1 (clear night) to 0.34 (storm); sky
  sheen 0.5. Wet floors up to 56% darker (45% more in rain), puddles
  a further 48%; turf never shines.
- **Cost**: one fetch per floor pixel, no pass, no draw; a 512 × 32
  CPU fill and upload per frame, only while the floor has gloss ("Dry
  daylight draws none of it"). Not timed.
- **Status**: proven, inherited: it predates the remaster (the
  industrial town room ledger §0, "unchanged by the run") and sits in
  the frames every critic ranked best. The old manual's id was never
  worked on in the run, so the audit calls it untried; the Western room
  has no wet ground.
- **Trap**: a lamp behind a wall still lays a streak; the room ray tests
  48 new lamps a frame and re-tests 14 of the working set, easing each
  by 0.6. Indoors, a ceiling of light panels mirrored whole makes the
  floor milk; hold the panels back (indoor gain 1.6, minus 85% for
  fittings 5 to 8.5 m up). Wetness that only darkens reads as dirt:
  gloss and the streak are the look.
- **Source**: `reference/max-ladders.md` §11 rung 4, §4.

### 4.7 Signs as extruded stroke geometry

- **Look**: drawn capitals on every sign, not pixel blocks; they
  catch light on their walls and read at a distance. (old D32)
- **API**: a `THREE.BufferGeometry` per glyph built from straight and
  arc strokes (front, back, walls; flat normals per wall), cached,
  then merged into the static chunk geometry. No font file, no
  texture.
- **Code** (the industrial town room `src/world/lettering.ts:14`,
  `:118`, at `f565b75`):

```ts
/** `l`: straight x1 y1 x2 y2. `a`: arc cx cy rx ry from to (deg) */
const H = 0.085;           // half the stroke weight, in cap heights
const O_: Stroke = ['a', 0.44, 0.5, 0.355, 0.415, 0, 360];
const GLYPHS: Record<string, Glyph> = {
  A: { w: .84, s: [['l', .1, 0, .42, 1], ['l', .74, 0, .42, 1],
                   ['l', .22, .3, .62, .3]] },
  C: { w: .78, s: [['a', .44, .5, .355, .415, 40, 320]] },
  O: { w: 0.88, s: [O_] }, /* ... */
};
// an arc stroke: outer and inner rims, a face front and back, walls with true normals
arc(cx, cy, rx, ry, a0, a1) {
  const span = a1 - a0, n = Math.max(3, Math.ceil(span / 20));   // 20 degree steps
  for (let i = 0; i <= n; i++) {
    const a = (a0 + span * i / n) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    O.push([cx + (rx + H) * c, cy + (ry + H) * s]);
    I.push([cx + (rx - H) * c, cy + (ry - H) * s]);
    const l = Math.hypot(c / rx, s / ry); N.push([c / rx / l, s / ry / l]);
  }
  for (let i = 0; i < n; i++) {
    const q = [O[i], O[i + 1], I[i + 1], I[i]];
    this.face(q, 0.5); this.face(q, -0.5);
    this.wall(O[i], O[i + 1], N[i], N[i + 1]);
    this.wall(I[i], I[i + 1], [-N[i][0], -N[i][1]], [-N[i + 1][0], -N[i + 1][1]]);
  }
}
```

- **Values**: 26 letters, condensed grotesque; stroke weight 0.17 cap
  height; tracking 0.13; one unit tall and deep, scaled per sign.
- **Cost**: not measured; merged into chunk buffers, no draws added.
- **Status**: proven (the industrial town room `f88bdb0`, exp 2; R2 had
  "pixel block lettering ('BRASSWICK', 'THE ROCK') draws the eye", R3
  does not name it; in the ledger's top ten). All 96 signs changed
  through one helper.
- **Trap**: some interiors and the floor stencils still call the old
  `pixelText` helper; one family means one helper.
- **Source**: `reference/max-ladders.md` §11 rung 5.

### 4.8 Floor paint and wear as 2 cm slabs

- **Look**: club lines, bays, rulers, hatched boxes and run-in wear
  that a rider can read, with no decal system. (old D32, D26)
- **API**: thin boxes merged into the static chunk geometry, no
  collider, on a flat layer.
- **Code** (the industrial town room `src/world/west/park-paint.ts:19`,
  at `f565b75`):

```ts
export const CREAM = 0xe6dcc4, ORANGE = 0xc2733a, TEAL = 0x4f7f80, TH = 0.02;
export const PAINT = { layer: T.FLAT, col: 'none' } as const;
export function dashes(g: Geo, y: number, x0: number, x1: number, z: number,
    color: number, w = 0.16, len = 1.4, gap = 1.6) {
  for (let x = x0; x - len >= x1; x -= len + gap)
    g.box(len, TH, w, { at: [x - len / 2, y + TH / 2, z], color, ...PAINT });
}
```

- **Values**: lines 14 to 18 cm wide ("the first round at 10 cm line
  width showed nothing at all"); dashes 1.4 m with 1.6 m gaps; wear one
  tone under the slab, not near-black (near-black "read as drawn
  lines").
- **Cost**: 12 triangles a stripe in the chunk buffers; no draws.
- **Status**: proven on the slab itself (the industrial town room
  `3706943`, `4bd8f1f`, exps 8 and 55 "Yes"); unproven as wear
  (`cc55ce0`, `d2a803b`, exps 14 and 37 partly: thin at the critic's
  distance, faint by day).
- **Trap**: law 5: work out the line's screen height at the critic's
  camera first. 2 cm of height beats z-fighting; a projected decal or
  a paint mask over the slab would give soft edges and fade for free
  (untried, 4.12).

### 4.9 No two the same: boards and ladles

- **Look**: a board bank of separate lengths with butted joints and
  its own tones; ladle cars of differing height, heat and tilt, so a
  row of props is not a row of copies. (old D26)
- **API**: per-piece variation from a hash of the piece's index, or
  an RNG seeded from a value the prop already has; built into merged
  geometry.
- **Code** (the industrial town room `src/world/west/hover.ts:40`,
  `src/world/dressing/kit.ts:763`, at `f565b75`):

```ts
// boards: each board two or three butted lengths, staggered joints
const j1 = 0.13 + 0.09 * hash(i, 25),
      j2 = hash(i, 26) < 0.6 ? 0.45 + 0.3 * hash(i, 27) : 1;
piece(0, j1, WORN[...], 0);           // top length, crossed by all
piece(j1, j2, base, 1);
if (j2 < 1) piece(j2, 1, hash(i, 30) < .5 ? base : BOARD[...], 2);

// ladles: seeded by the car's own tilt, not the shared RNG
const v = new Rng(Math.floor((tilt + 2) * 7.3e4));
const state = v.next(), cold = state < 0.3, tipped = state > 0.84;
const sy = v.range(0.82, 1.18), sr = v.range(0.9, 1.07), heat = cold ? 0.12 : 1;
g.cyl(1.25, 1.14, 0.6, 16, { at: [0, .65, 0],
  color: cold ? 0x4a3a33 : 0x6a3a2c, emit: 0.3 * heat, ... });
```

- **Values**: boards: six tones, four worn tones, a pale new board in
  6%, 0.012 m thick, about 180 boards and 260 wear strips. Ladles:
  height ±18%, 30% cold, 16% tipped; 3 courses of 16 sides (was one
  10-sided cone), 9 to 14 lumps of crust on the lip.
- **Cost**: board park at night 503k → 538k triangles (+7%).
- **Status**: proven (boards `c98bad2`, `97107c7`, `33bf5da`, exps 57,
  65, 69 "Yes"; ladles `203689d`, `e1f4b04`, `076f1bd`: "the
  Slagworks is not named at all, for the first time since round 24").
- **Trap**: seed from the prop's own dice, or every prop built after
  it moves. A first board bank with steel plates and black scorch
  "read as bin bags". Emissive on a lit standard material wants a
  gradient: the ladle's hot course "is an even band, with no falloff".
  A normal-mapped plank with a per-board tone would read the same at
  10 m for fewer triangles (the ledger's view, untried).

### 4.10 Emitters from albedo over 1; a room behind lit windows

- **Look**: lit windows with a room in them (dark floor band, lamplit
  wall, the lamp, drapes, sometimes a figure's shadow) and amber
  lanterns, all from vertex colour. (old D33)
- **API**: in the shared lit material, vertex colour over 1 becomes
  `emissiveNode`; the room is a few quads set 6 cm behind the glass
  in the `MeshBuilder`.
- **Code** (the Western room `src/base/mat.ts:203`,
  `src/world/props/town.ts:34`, `:333`, at `55cc218`):

```ts
// colour over 1 is a light source (lamp glass, windows)
let glow: any = max(alb.sub(1), 0).mul(5).add(u.uEmissive);

const GLASS_LIT: Col = [2.05, 1.02, 0.3];  // was 2.5, 1.45, 0.52: flat yellow
const GLASS_DIM: Col = [1.2, 0.58, 0.19];
// a lit window: below the lamplight a counter, chair backs, the floor
const g = (k: number) => shade(glass, k);
const side = r2 < 0.5 ? -1 : 1;               // which side of the room the lamp stands
const kL = side < 0 ? 1.1 : 0.8, kR = side < 0 ? 0.8 : 1.1;
const yW = y0 + h * (0.3 + 0.1 * r3);
quad(m, [x0, y0, zg], [x, y0, zg], [x, yW, zg], [x0, yW, zg],
  g(0.2 * kL), g(0.2), g(0.44), g(0.44 * kL));
// the lamplit wall, brightest toward the lamp and the ceiling
quad(m, [x0, yW, zg], [x, yW, zg], [x, y1, zg], [x0, y1, zg],
  g(0.78 * kL), g(0.78), g(1.08), g(1.08 * kL));
```

- **Values**: emission `(albedo - 1) × 5`. Windows (2.05, 1.02, 0.3)
  lit and (1.2, 0.58, 0.19) dim; lantern glass (3.0, 2.05, 1.05),
  after (6.5, 3.4, 1.0) and (3.15, 2.3, 2.0). Aim for the painted
  pixel's ratio through the hue-preserving tone curve, about R:G:B =
  3 : 2 : 1.
- **Cost**: vertex colour only; no draws. Not measured.
- **Status**: unproven (NEUTRAL in the ledger). Lanterns: saturated
  yellow 1.14% → 0.25% of the hollow frame (painting 0.22%), but the
  last colour (`83d0af1`) was never seen by a critic. Windows: r6
  "flat yellow panes ... 249,181,90" fixed in `c5688f8`, r7 still
  "flat windows" at the saloon, r8 "Few windows are lit". The room
  geometry (`ffde283`) was never praised by name.
- **Trap**: an emitter with no blue clips to saturated yellow; one
  with too much goes white. A room at 6 cm depth has no parallax; that
  is what shader interior mapping adds (4.12). Emitters are lamps, not
  neon (law 9).
- **Source**: `reference/procedural-authoring.md` §1 "Interiors
  without geometry"; `reference/max-ladders.md` §11 rung 6.

### 4.11 Failed or unproven here

- **Paint mottle in model space** (old D24, the Western room `b3ca0bb`):
  every lit albedo times a blotch at 2.3 m (±15%) and a tooth at
  0.47 m (±10%) from the cloud texture, in `positionGeometry` so it
  rides with moving things; desktop only. Unproven: no round credits
  or blames it, and r8 says "Built things are flat, one colour to a
  face" with it on.
- **A grain attribute: timber streaks, masonry cracks** (old D26, D27,
  the Western room `ce10f65`, `d82f476`): a signed-byte `grain` vec4 per
  vertex from the builder; streaks and contour grain along the axis,
  cracks on masonry. Failed at golden range: mission-d detail 2.18 →
  2.19; r8 "One flat orange per block. A crack is three thin lines".
  Cause: desktop only, masonry gated to patches by
  `smoothstep(0.54, 0.66, ...)`, 20 to 30% amplitude, and texture
  frequencies below a pixel at golden distances (law 5). Built-surface
  detail at 20 to 60 m needs geometry (the Western room's clapboard and
  shingle, section 5) or a real texture set, not one more multiplier.
- **Flat dressing marks on a floor** (old D26, the industrial town room
  `7623ea8`): 70, then 150 flat slag-spill meshes. Failed twice and
  reverted: "from a player's eye height a flat mark 15 m away is a few
  pixels tall". Cause: a mark's screen height is its size times the sine
  of the view angle; on the phone anything under about 1 m across is
  gone by 15 m. 4.4 is what worked instead.
- **A second, larger reading of the rock texture** (old D24, D25, the
  industrial town room `298fc23`, `4bd8f1f`): the rock layer sampled
  again at 3× scale (0.031 /m), mixed in by 40 m noise patches, plus a
  1/7 macro read far off. Unproven ("a modest gain"); R3 still: "the
  bounding cliffs and quarry floor repeat one high-frequency rock grain
  over large areas". Cause: one photo layer at another scale is the same
  grain bigger, not a new frequency band.
- **Relief in the shader** (old D28): see 4.2. Failed on law 1.
- **Lattice-shaped noise** (the Western room failure 10): square foam on
  the river (r7), stair-stepped veins, the Mother Lode's "diamond
  chequer" (r8). Cause: value noise and a hashed grid cut with a tight
  `smoothstep` show their lattice; warp the domain first (law 4).

### 4.12 Untried here

- **Stochastic or hex tiling** (old D25). API: in TSL, three taps of
  one texture on a hex grid with a random offset and rotation per
  cell, blended by weight (Mikkelsen hex-tiling; Heitz-Neyret
  histogram-preserving blending); npm `three-hex-tiling` on the WebGL
  path. Rung: §8 rung 2. Cost: three taps per layer. Answers R3's
  "one high-frequency rock grain over large areas".
- **A detail normal on rock at 1 to 2 m** (old D24). API:
  `triplanarTexture()` of a tiling normal, combined with the base by
  reoriented normal mapping, faded by distance. Rung: §11 rung 2. Cost:
  cheap. The industrial town room's critics asked for "small cliff
  fracture" (R38, R3 G2). Lighting only; it does not replace ledges in
  the mesh.
- **A mid scale on the ground** (old D24, D30): patches of 5 to 30 m
  (plant litter, wash channels, dark hardpan) that hold to 300 m,
  between 4.3's stones and 4.4's zones. Rung: §8 rung 2 (macro tint,
  slope and curvature masks). Cost: one or two taps.
- **Parallax occlusion** (old D28, near only). API: `parallaxUV(uv,
  scale)` (example `webgpu_parallax_uv`); on GL, POM with 8 to 32
  steps and a binary refine. Rung: §8 rung 4. Cost: medium within 10
  to 20 m; phone 8 steps or none (estimate). For cobbles and brick at
  arm's length, never for a cliff's form.
- **Specular anti-aliasing** (old D28). API: three already applies
  geometric specular AA (`getGeometryRoughness`); add Toksvig from
  normal-map variance into `roughnessNode`. Rung: §11 rung 2. Cost:
  cheap. Matters once wet ground or detail normals glitter in motion.
- **Material identity lobes** (old D27). API: `MeshPhysicalNodeMaterial`
  `clearcoatNode`, `sheenNode`, `anisotropyNode`, `iridescenceNode`.
  Rung: §11 rung 3. Cost: cheap to medium per lobe; on the phone, hero
  objects only.
- **Wear masks with a cause** (old D26): dirt at wall feet from
  height above floor, streaks below ledges, dust on up faces, rust at
  edges from curvature or baked AO, each with its own colour and
  roughness. Rung: §11 rung 4. Cost: cheap. Build them big enough to
  survive law 5, or they repeat 4.11's grain attribute.
- **Projected decals** (old D32). API: `DecalGeometry` from
  `three/addons/geometries/DecalGeometry.js` (both paths); a
  screen-space box decal on `viewportDepthTexture()`. Rung: §11 rung 5.
  Cost: cheap; phone tens (estimate). Would give 4.8's paint soft
  edges and fade.
- **Interior mapping** (old D33). API: in the window's `colorNode`,
  intersect the view ray with the next ceiling, floor and wall planes
  of a virtual room (`t = (plane - p) / dir` per axis, smallest
  positive), shade by axis, hash each room's colour and light. Start:
  rooms 3 × 3 × 4 m, 30 to 50% lit at night. Cost: a few ALU a pixel.
  Gives 4.10's rooms the parallax they lack.
- **Wet surfaces, the rest of the rung** (old D31): rain ripples near
  the camera, cracks wet first, and reflections of more than lamps:
  `ssr()` on desktop, or a planar `reflector()` for one water plane.
  Rung: §11 rung 4, §4. Cost: SSR is a full-screen pass. Also the TSL
  twin of 4.6 for a `WebGPURenderer` room.
- **Source**: `reference/max-ladders.md` §4, §8, §11;
  `reference/procedural-authoring.md` §1, §5 ("Hiding repeats");
  `reference/threejs-ecosystem.md` §2.13, §2.16.

## 5. Form, terrain and far distance

The rooms' biggest lesson lives here: shape lives in the mesh. Every
form built as geometry worked (the industrial town room's far range,
outcrops, crags, ledges; the Western room's clapboard), and every form
painted in a shader failed (the Western room's sky mesas, far scrub and
rock relief). Before any form work, find which height term makes the
shape you see (5.2).

### 5.1 The far range as a real mesh

- **Look**: peaks that stand behind the town, slide against the
  foothills as the camera moves, and take the sun by the hour; not a
  painted card.
- **API**: one CPU height function sampled into a `BufferGeometry`
  (position, normal, color) on a grid that follows the zone's outline,
  split into sectors so frustum culling drops most of it; its own
  material with its own haze. On `WebGPURenderer` the haze is the
  material's `fogNode`/`outputNode` (see 3); the industrial town room
  did it on WebGL by replacing `fog_fragment` in `onBeforeCompile`.
- **Code** (the industrial town room `src/world/vista/ranges.ts:30`,
  `f565b75`; `yardSector` trimmed):

```ts
/** Ridged noise; detail gathers on the crests, valley floors stay smooth. */
function arete(x: number, z: number, oct: number, seed: number) {
  let amp = 0.5, f = 1, sum = 0, norm = 0, prev = 1;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(vnoise(x * f, z * f, seed + i * 31) * 2 - 1);
    sum += amp * n * prev; norm += amp;
    prev = 0.35 + 0.65 * n; amp *= 0.5; f *= 2.13;
  }
  return sum / norm;
}
// in rangeH(x, z): d = metres outside the zone, D0 = 215, D1 = 610,
// lat = metres to the nearest road leaving the zone
// warp the read point, so ridges bend instead of running on a grid
const wx = x + 70 * (fbm(x * 0.0035, z * 0.0035, 2, 211) - 0.5);
const wz = z + 70 * (fbm(x * 0.0035 + 7.3, z * 0.0035 - 2.1, 2, 223) - 0.5);
const massif = smooth(0.28, 0.72, fbm(wx * 0.0019, wz * 0.0019, 2, 401));
const crest = arete(wx * 0.0046, wz * 0.0046, 5, 433);
// front ridges at full height 150 m in: three or four ridgelines stand in a row
const rise = smooth(D0, D0 + 150, d), back = 1 - 0.7 * smooth(D0 + 270, D1, d);
const pass = 1 - 0.42 * smooth(170, 30, lat);   // roads leave through passes
const tall = (255 + 150 * massif) * pass;
return -14 + rise * back * tall * (0.42 + 0.58 * Math.pow(crest, 1.2))
  + rise * (fbm(x * 0.02, z * 0.02, 3, 457) - 0.5) * 10;
```

- **Values**: per vertex (`ranges.ts:133`), the normal from central
  differences 3 m apart, and sky openness in the vertex colour,
  `clamp(0.8 + (y - around) * 0.045, 0.5, 1.12)` with `around` the
  mean height 26 m away on four sides (crests catch the sky, gullies
  sit in shade). Foot 215 m outside the zone, mesh to 610 m; summits 440
  to 510 m out, 160 to 330 m high; rows every 7 m to 481 m, then 494,
  510, 530, 554, 580, 610; 64 columns per side and 80 round each
  corner; 12 sectors. Snow line `204 + 44 * fbm - 24 * north`, lower
  on faces turned from the sun. Haze density ×1.55 the zone's, capped
  at 0.94. `camera.far` raised to 1500.
- **Cost**: about 51k triangles in 12 sectors, no texture, no
  shadows, no collider (exp 5).
- **Status**: proven (the industrial town room `718cc1a`, `4ce4569`; R2:
  "the distant skyline is a flat painted card"; R3 no longer names it;
  the ledger ranks it first of the ten that did most). (old E46)
- **Trap**: the snow, forest and rock are vertex colour on 7 m cells,
  so their edges are soft facets (R4 named "facets"); the next step,
  snow and rock by fragment from height and normal, was not taken.
  Varying each peak's build by noise (L13, `703f518`) lowered the
  average height and the summits "dropped below the foothills"; vary
  shape at a constant peak height.
- **Source**: `reference/max-ladders.md` §8;
  `reference/threejs-ecosystem.md` §2.16 (`TerrainGenerator`).

### 5.2 Fix the height function, not the dressing

- **Look**: a wrong silhouette (a straight-edged pyramid, ruled
  creases) becomes a broken wall, with one edit.
- **API**: none; this is a debug habit on the CPU height function.
  Sample each additive height term along the view before dressing.
- **Code** (the industrial town room `src/world/layout.ts:353`,
  `f565b75`):

```ts
h += rockAt(x, z);
// (where the ridge north of the Slagworks meets the east rim it runs
// into the wall's foot and ends there. Carried on up the wall, the two
// summed into one peak: a pyramid, straight-edged from foot to point)
const ridge = ridgeAt(x, z) * (x > 200 && z > 0 ? smooth(4, 32, HALF - x) : 1);
h += ridge;
```

- **Values**: the 20 m ridge faded over 4 to 32 m from the east edge;
  the rim wall it ran up is 37 m.
- **Status**: proven (the industrial town room `15b2a19`, exp 91 "Yes").
  The critics named "facets" or "planes" over the Slagworks in 20
  rounds, R7 to R31; from R32 never again. Which of this and 5.3's 4 m
  rows ended it is the ledger's inference. Exp 90 in the same commit
  (level the crest, refine the far land, 25k triangles) changed nothing:
  "three wrong guesses in a row".
- **Trap**: the south ridge could not take the same cut: "its crest
  then read as reachable for 40 m". A cut to a height term changes
  where players can go; re-run the reach test (5.5).

### 5.3 Far land: bicubic reads, band-limited relief, rows near the edge

- **Look**: the land just outside the zone reads as rock with rounded
  shoulders and broken faces, not a folded sheet with ruler creases.
- **API**: CPU only: Catmull-Rom over a coarse height survey; relief
  noise no finer than two mesh cells; ring rows packed where the
  camera is close.
- **Code** (the industrial town room `src/world/vista/beyond.ts:56`,
  `:150`, `:178`, `f565b75`):

```ts
// a curve through the survey's points: stretched to 100 m a cell, straight
// lines make each cell a flat face and each cell edge a straight crease
const row = (b: number) => {
  const o = Math.max(0, Math.min(width - 1, b)) * width;
  return curve(tile[o + Math.max(0, i - 1)], tile[o + i], tile[o + i + 1],
    tile[o + Math.min(width - 1, i + 2)], fx);
};
return curve(row(j - 1), row(j), row(j + 1), row(j + 2), fz);
const curve = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3
    + t * (3 * (p1 - p2) + p3 - p0)));
// nothing finer than about 20 m: finer relief on this mesh is a row of triangles
m += (fbm(x * 0.024, z * 0.024, 2, 71) - 0.5) * 13 * smooth(8, 60, d);
// a row: [metres out, segments per side, segments round each corner]
ROWS.push([d, d < 100 ? 140 : d < 220 ? 96 : 72,
  Math.ceil((d * Math.PI / 2) / (d < 100 ? 4 : d < 220 ? 6 : 7.5))]);
```

- **Values**: survey 100 m a cell; relief ±6.5 m, nothing finer than
  about 20 m, faded in over 8 to 60 m out; rows 16 to 96 m out every
  4 m (was 8 m) at about 3.6 m along, then 103 to 215 m every 8 m.
- **Cost**: about 18,000 triangles more, on a mesh drawn once
  (exp 97).
- **Status**: proven (the industrial town room `3d063b1`, exp 97 "Yes":
  "rock with a rounded shoulder and broken faces, not a folded sheet";
  `4bd8f1f`, `33bf5da` partly).
- **Trap**: measure first. Heights along five bearings found the
  peak only three rows of triangles tall. Nyquist holds for
  heightfields: relief under two mesh cells is aliasing, not detail.

### 5.4 One bedding function for paint, ledges and outcrops

- **Look**: walls read as three or four benches of dipping strata;
  the painted shelf lips, the cut ledges and the stone outcrops all
  line up.
- **API**: one `strike(x, z)` shared by the CPU (heightfield cut,
  outcrop placement) and the fragment shader (shelf paint). On
  `WebGPURenderer` write the shader half as a TSL `Fn` in the rock's
  `colorNode`; the industrial town room's is WebGL GLSL.
- **Code** (the industrial town room `src/world/ledges.ts:114` and
  `src/world/terrain.ts:274`, `f565b75`):

```ts
// the beds dip: level bands on a hill read as contour lines
const strike = 2.6 * Math.sin(x * 0.021 + z * 0.013)
  + 3.1 * Math.sin(z * 0.017 - x * 0.009) + 0.13 * z - 0.08 * x;
```

```glsl
float wallK = smoothstep(0.40, 0.58, slope);
float shelfB = (vWPos.y - 2.6*sin(vWPos.x*.021 + vWPos.z*.013)
  - 3.1*sin(vWPos.z*.017 - vWPos.x*.009) - 0.13*vWPos.z + 0.08*vWPos.x) / 11.0;
// a bed's edge is not ruled: it steps in and out by a metre or two
shelfB += (texture2D(uNoise, vWPos.xz*.019 + vWPos.y*.004).r - .5) * .3
        + (texture2D(uNoise, vWPos.xz*.083).g - .5) * .12;
float shelfF = fract(shelfB);
float shelfOn = smoothstep(.36, .46, texture2D(uNoise, vec2(dot(vWPos.xz,
  vec2(.0087, .0061)), floor(shelfB) * .173 + .31)).g) * wallK;
float shelfLip = smoothstep(0.875, 0.89, shelfF);
rA.rgb *= 1.0 - shelfOn * 0.42 * smoothstep(.3, .875, shelfF) * (1.0 - shelfLip);
rA.rgb = mix(rA.rgb, rA.rgb * vec3(1.46, 1.38, 1.22) + .02, shelfOn * shelfLip);
```

- **Values**: bed 11 m; dip about 7° from the 0.13 z and 0.08 x
  terms; folds 2.6 + 3.1 m; edge noise 0.3 of a bed (about 3 m); lip
  ×1.46 warm, root shade −42%; only on slope 0.40 to 0.58 and up.
- **Cost**: shader ALU and three noise reads; not measured.
- **Status**: proven (the industrial town room `1ed33b7`, `b276a50`,
  `133c753`, exps 25, 44, 50 "Yes"; R10's "level bands from foot to
  peak" read as strata after the dip). Exp 12 (`233c8ed`), stronger beds
  on a 40° turf slope, failed twice: "could not be told apart".
- **Trap**: it is painted shade, so "the shade does not turn with the
  sun" (exp 25). It works only because the same beds exist as form
  (5.5, 5.6). Always dip the beds. The 40-line block is pasted into
  two shaders (terrain and far land); put it in one shared function.

### 5.5 Ledges cut into the heightfield, out of reach only

- **Look**: upper mountain walls break into faces that take the light
  at different angles, and no ledge becomes a new place to stand.
- **API**: CPU, on the terrain's height grid before the mesh and the
  collider are built from it: a breadth-first flood of player reach,
  a stepped remap of height, and a repair loop.
- **Code** (the industrial town room `src/world/ledges.ts:111`,
  `f565b75`):

```ts
// fade in clear of reach, in the east half, off the zone edge, on real slope
const w = ease(CLEAR, CLEAR + FADE, far[i]) * ease(34, 48, x)
  * ease(HALF - 1, HALF - 8, Math.max(Math.abs(x), Math.abs(z)))
  * ease(0.55, 0.85, steep);
if (w <= 0) continue;
const bed = (before[i] - strike) / BED, q = Math.floor(bed), f = bed - q;
// a broad tread (0.08), a tall riser, and spurs so a face is not a plane
H[i] = before[i] + w * ((q + 0.08 * f + 0.92 * ease(0.4, 0.72, f)) * BED
  + strike - before[i] + spur(x, z, steep));
```

```ts
// ledges.ts:120: no ledge may be a new place to stand; put back what the flood
// newly reaches, and its neighbours
for (let round = 0; round < 12; round++) {
  const now = reachOf(H, tv, cell);
  let undone = 0;
  for (let iz = 2; iz < tv - 2; iz++) for (let ix = 2; ix < tv - 2; ix++) {
    const i = iz * tv + ix;
    if (!now[i] || reach[i]) continue;
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const j = i + dz * tv + dx;
      if (H[j] !== before[j]) { H[j] = before[j]; undone++; }
    }
  }
  if (!undone) break;
}
```

  `reachOf` (`ledges.ts:46`) seeds the town, every outpost and the
  ground under every grapple hook, walks up any rise between two
  standable vertices (`STAND = 1.3` rise per metre) and falls down
  anything.
- **Values**: `BED = 11` m on 2 m cells; `CLEAR = 1`, `FADE = 2`
  cells; fade over the last 7 m to the zone edge (14 m "left [the wall]
  one smooth fold"); spurs 26 m apart ×`min(3, steep)` and a 10 m
  break. Result: 2,650 vertices stepped, 0 cells gained.
- **Cost**: CPU at load, up to 13 floods over the grid; not measured.
- **Status**: partly proven. The ledger's verdict is NEUTRAL-to-
  WORKED: exps 23 (`cf1196b`) and 86 (`9bd382c`) "Partly": "the upper
  parts of the mountains now break into faces"; "lower flanks did not
  change". (old E39)
- **Trap**: never let the drawn ground differ from the collided
  ground: exp 19 (`8c0b7e6`), a drawn-only step, sank the hero "to the
  shoulders". On a 70° wall an 11 m bed spans under three 2 m cells,
  so a sharper cut only "fluted it": heightfield resolution caps form
  on steep walls. Walls over about 60° want real meshes (5.6, and 5.12).

### 5.6 Outcrops: bedded block runs standing out of the wall

- **Look**: courses of stone stand proud on a cliff and take the
  light on top, with fallen stones below; the middle scale a wall
  lacks.
- **API**: CPU walks over the height function; each outcrop is
  `jointBlock` geometries (5.7) merged into the static chunk mesh, no
  collider.
- **Code** (the industrial town room `src/world/strata.ts:40`, `:80`,
  `f565b75`):

```ts
if (y1 - y < 0.72) continue;                 // only on a face (36° and up)
const s = strike(x, z), q = Math.floor((y1 - s) / BED - LIP),
  lip = (q + LIP) * BED + s;
if (lip < y || lip > y1 || lip - last < BED * 0.7 || lip < 9) continue;
// not on a crest: the wall must go on up behind it, or the bed hangs like a claw
if (H(x + dx * 6, z + dz * 6) < lip + 3 || H(x + dx * 14, z + dz * 14) < lip + 5)
  continue;
// ...
for (let u = -len / 2; u < len / 2 - 1.4;) {     // a run of blocks on the strike
  const w = Math.min(len / 2 - u, r.range(2.8, 5.4) * far);
  if (r.next() > 0.12) {                        // 12% missing
    const h = tall * r.range(0.72, 1.04), d = deep * r.range(0.72, 1);
    put(u + w / 2, 0, w * 1.12, h, d, (deep - d) * 0.5);
    if (r.next() < 0.42) put(u + w / 2 + r.range(-0.6, 0.6), h * 0.82,
      w * r.range(0.7, 0.95), tall * r.range(0.3, 0.5), d * 0.7, deep * 0.24);
  }
  u += w;
}
```

- **Values**: `BED = 11`, `LIP = 0.88`; runs 10 to 20 m; blocks 2.8 to
  5.4 m wide, 4.2 to 6.8 m tall, 6 to 8.5 m deep; a set-back second
  course on 42%; 4 to 8 fallen stones 0.7 to 1.9 m down-slope. Colour
  the wall's own stone (`0x6e695f`, `0x655f56`, `0x777166`, `0x6a655c`).
- **Cost**: no visible cost in the `8aa4ed8` table; exp 77 later took
  most blocks off again (5.8).
- **Status**: proven (the industrial town room `62b8ff1`, exp 33 "Yes";
  exps 42, 48, 72, 89 partly).
- **Trap**: only on the zone's own walls; on the far land's coarser
  ground "a bed sat proud" and hung "like a claw". Paler, bluer stone
  "read as a slab laid against it" (exp 89). Fans of fallen stone at
  the wall foot failed (exp 100): wall-coloured stone on a wall-
  coloured slope does not show at 60 m.

### 5.7 Big rock from many weathered blocks, blended normals

- **Look**: a crag metres across reads as a broken bed of stone, not
  a hand-sized rock scaled up into house-sized planes.
- **API**: a `BufferGeometry` per block variant, cached; two normal
  sets (smooth from the indexed mesh, flat from `toNonIndexed()`)
  blended per vertex.
- **Code** (the industrial town room `src/world/flora.ts:96`,
  `f565b75`):

```ts
if (weathered) geo.computeVertexNormals();       // the smooth copy
const flat = geo.toNonIndexed();
const round = weathered ? Float32Array.from(flat.getAttribute('normal').array) : null;
flat.computeVertexNormals(); geo.dispose();      // the faceted copy
if (round) {
  const n = flat.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i < n.count; i++) {
    const k = i >= sides ? .1 : .4;              // the top turns over all but smoothly
    const x = n.getX(i) * k + round[i * 3] * (1 - k);
    const y = n.getY(i) * k + round[i * 3 + 1] * (1 - k);
    const z = n.getZ(i) * k + round[i * 3 + 2] * (1 - k);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(i, x / l, y / l, z / l);
  }
}
```

- **Values**: sides 40% facet, 60% smooth; top 10% facet; crown jitter
  ×0.25 so the top is one dipping bedding plane; a crag over 3.5 m is
  a run of blocks 2.6 to 5.2 m long, 10% missing, a second course on
  40%; each block darker at its foot (`grad 0.5`); rim crags in the
  wall's own pale stone `0xc6c2b4`/`0xb6b2a5`.
- **Cost**: about twice the blocks per crag, 235 large crags; not
  measured on a phone.
- **Status**: proven (the industrial town room `58f8435`, exp 60 "Yes";
  exp 16's crags "paid off"; exps 66, 85, 87 partly).
- **Trap**: a model authored at hand size and scaled 10× turns its
  chips into facets. Flat-shaded normals at 5 m read as a mesh from
  across a valley.

### 5.8 No blades: test curvature before draping

- **Look**: no triangular blades or hanging claws on stepped ground.
- **API**: CPU placement test: the second difference of the height
  function across a placement, at several spans.
- **Code** (the industrial town room `src/world/escarpment.ts:104`,
  `f565b75`):

```ts
// a panel draped point by point across a cut riser stands out as a blade
const stepped = [-0.89, 0, 0.89].some((t) => {
  const a = wx + t * 20 * length * nz, b = wz - t * 20 * length * nx;
  const h0 = terrain.h(a, b);
  return [3, 6, 9].some((d) => Math.abs(terrain.h(a + nx * d, b + nz * d)
    + terrain.h(a - nx * d, b - nz * d) - 2 * h0) > 2.4);
});
```

- **Values**: no panel where the second difference over 3, 6 or 9 m
  passes 2.4 m; no level bed on slope over 0.3 in the east
  (`flora.ts:234`); outcrops only in the zone, off crests
  (`strata.ts:46`, `:52`).
- **Status**: proven (the industrial town room `134d97d`, exp 77 "Yes":
  claws and slabs gone; "fewer blocks are drawn than before"). (old E34)
- **Trap**: found by switching the rock dressing off piece by piece.
  Draped decal geometry over a discontinuous heightfield always blades.

### 5.9 Buildings and props as geometry in vertex colour

- **Look**: lapped clapboard that throws a line of shade per course,
  shingle courses, sawn joinery, boards of different lengths; the best
  frames in the Western room.
- **API**: a mesh builder that writes position and vertex colour into
  merged static cell meshes (`MeshBuilder` in the Western room, `Geo` in
  the industrial town room); no textures, no extra draws.
- **Code** (the Western room `src/world/props/town.ts:117`, `55cc218`):

```ts
for (let i = 0; i < n; i++) {                   // n courses of bh = 0.21 m
  const ya = y0 + i * h, yb = ya + h;
  let a = x0;
  while (a < x1 - 0.01) {
    let b = a + 2.2 + rng.next() * 2.6;         // boards cut to length
    if (b > x1 - 0.5) b = x1;
    // mostly the wall's colour; now and then a newer, paler or older, darker plank
    const odd = rng.next();
    const c = weather(odd > 0.93 ? mixCol(col, 0xb8a68c, 0.4)
      : odd < 0.06 ? shade(col, 0.74) : shade(col, 0.9 + rng.next() * 0.2), ya, y0, y1);
    const lo = shade(c, 1.04), hi = shade(c, 0.66); // under the lap of the board above
    // each board leans out to its lower edge and laps the one below (lap = 0.03)
    const i0 = m.vert(a, ya, z + lap, lo, 0), i1 = m.vert(b, ya, z + lap, lo, 0);
    const i2 = m.vert(b, yb, z + 0.004, hi, 0), i3 = m.vert(a, yb, z + 0.004, hi, 0);
    m.tri(i0, i1, i2); m.tri(i0, i2, i3);
    a = b;
  }
}
```

- **Values**: clapboard courses 0.21 m, lapped 0.03 m, boards 2.2 to 4.8
  m, about one in eight newer or older; a dark sheathing quad behind so
  no light leaks through a wall; shingles in 0.44 m courses, the roof a
  third darker; `tbox` 12 triangles. The industrial town room's bowl
  bank: about 180 boards, two or three butted lengths each, a pale new
  one in 6%, tone by `hash(i, k)` per board so nothing else moves (L18).
- **Cost**: the Western room +0.7% to +2.8% triangles and +0 draws per
  lens; the industrial town room's boards +7% triangles at night in the
  board park (503k to 538k).
- **Status**: proven near (the Western room r8 scores the saloon 7.5,
  "the model for the rest"; r8: "Sign lettering is crisp, trim is
  clean"). The industrial town room's boards (exps 57, 65, 69 "Yes") and
  ladles not copies (exps 76, 94, 102; "the Slagworks is not named at
  all, for the first time since round 24", R35). Failed from above: r8
  12 "chequer roofs", r7 18 "oversized shingles". (old E36, E37)
- **Trap**: shingle rows at 100 m want a mip-safe texture or normal map,
  not more triangles. Seed a prop's variation from its own values (the
  industrial town room seeds each ladle from its tilt), never the shared
  random stream: the Western room's saguaro fix moved every plant in the
  world.

### 5.10 A far plain pinned to the far plane, hazed to the horizon

- **Look**: the land runs out to the sky with no hard horizon and no
  seam.
- **API**: `MeshStandardNodeMaterial` with `fog = false`, its own
  `outputNode` haze ending on the sky's horizon colour, a `vertexNode`
  that pins depth near the far plane, `depthWrite = false`, and a
  stated `normalNode`.
- **Code** (the Western room `src/base/mat.ts:628`, `55cc218`):

```ts
m.fog = false;    // the scene's haze does not reach a surface at the far plane
m.outputNode = Fn(() => {
  const f = fogAmount(positionWorld, cameraPosition);
  const dist = length(positionWorld.sub(cameraPosition));
  const far = smoothstep(900, 7000, dist);
  // by its edge it is the horizon's colour exactly, so the world has no edge
  const hz = horizon(normalize(positionWorld.sub(cameraPosition))).mul(0.92);
  const hazed = mix(output.rgb, mix(f.rgb, hz, 0.6), max(f.a, far));
  return vec4(mix(hazed, hz, smoothstep(5000, 24000, dist)), 1);
})();
// the plain is level and says so: derived from dFdx/dFdy 30 km out it broke into blocks
m.flatShading = false;
m.normalNode = normalize(cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz);
m.vertexNode = Fn(() => {                        // behind all real rock
  const p = modelViewProjection;
  return vec4(p.xy, p.w.mul(0.99999), p.w);
})();
m.depthWrite = false;
```

- **Values**: hazed by 900 to 7000 m, horizon colour by 5 to 24 km;
  the plain runs 30 km out; ground tone from summed sines at 120, 310
  and 900 m, not the noise texture.
- **Cost**: not measured; one draw.
- **Status**: proven for the seam (the Western room `1c54511` ended r4's
  "pale band between the plain and the far mesas"; `6dcf7ec` ended r3's
  "ruled far plain"; `93b94df` the phone's grid of dashes). **Failed for
  content**: r8 2 "The far land is empty", detail 1.29 against the
  painting's 3.47; R2 G2 "an empty plain behind town".
- **Trap**: a noise texture stretched over kilometres shows its
  texels as ruled lines. `flatShading` loses precision far out on the
  phone; state the normal. A plain fixes the seam, never the
  emptiness: fill it with geometry (5.13).

### 5.11 Interiors: one-sided dressing, beds and veins

- **Look**: a room that is not a mirror of itself; a cave with beds,
  blue stone and lit veins, not a dark void.
- **API**: dressing in code per side of a room; for the cave a node
  shader on the walls reading beds by angle round the chamber, and
  veins as the distance to a contour of a noise field.
- **Code** (the Western room `src/base/lode.ts:95`, `55cc218`):

```ts
// metres from the nearest line: the field's distance over its slope,
// the slope taken across three texels (from the screen, it combed into hatching)
const e = 1.5 / 256;
const rise = vec2(N(vuv.add(vec2(e, 0))).r.sub(N(vuv.sub(vec2(e, 0))).r),
  N(vuv.add(vec2(0, e))).r.sub(N(vuv.sub(vec2(0, e))).r));
const slope = length(rise).mul(5 / (2 * e)).div(mix(float(75), float(65), plan));
const dist = abs(fract(F).sub(0.5)).div(max(slope, 0.05));
const wide = N(vuv.mul(5.5)).b.mul(0.09).add(0.02);  // no two stretches one width
const core = fall(wide.mul(0.35), wide, dist).mul(run);
const halo = fall(wide, 0.6, dist);                 // vein light reaches a stride
```

- **Values**: vein width 0.02 to 0.11 m; halo to 0.6 m; field read at
  75 m (walls) and 65 m (floors). Mother Lode wall detail 0.60 to 2.82
  (painting 2.98), floor lum 0.167 to 0.312 (0.330).
- **Status**: proven for the industrial town room's one-sided rooms
  (L41, `0e60607`, `58f8435`, `d68be79`, all "Yes"). Partly for the
  Mother Lode: r1 1 to r8 5.5; r8 10 "the wall is a diamond chequer ...
  lighter and flatter than painted". (old E47; the cave fill light is
  2.6)
- **Trap**: dress what the camera sees: the long walls "stand out of a
  phone's frame; what the frame holds was a mirror" (the industrial town
  room exp 63). A TSL `toVar` set in `colorNode` reached `emissiveNode`
  as zero; the vein light had to be recomputed in the emissive itself.
  Value noise cut tight shows its lattice: warp the domain first.

### 5.12 Failed or unproven here

- **Far mesas painted into the sky background** (the Western room entry
  28): three ranks of silhouettes by compass bearing inside
  `skyBackground`. Failed: r7 "flat slabs from one mould", r8 "stacked
  boxes ... like cardboard steps", play3 and R2 (G1, G4, gap 8). A
  silhouette built from `step`, `clamp` and one shoulder per bearing
  cell is a trapezoid by construction; it also takes no fog the land
  takes.
- **Far scrub drawn in the ground shader** (the Western room 30, old
  E38): one dot and shadow per 4.3 m cell past 110 m, 11 and 34 m cells
  on the far plain. Failed: r8 2 still measures the plain 1.29 against
  3.47; play3 "the sand is one speckle". At the golden lenses a dot is
  one or two pixels (law 5).
- **Rock relief from tilted normals** (the Western room 32's form half,
  old D28): named in all eight critic rounds; R2 look 8 to 7 ("a
  cellular 'flagstone' pattern"). A tilted normal makes no silhouette
  and no cast shadow; the bake's surface-nets mesh is smooth at the
  scale of ledges. The tone half worked; see 4.
- **Joints, faults, run-off and leaning blocks in paint** (the
  industrial town room L22): unproven, all three "Partly"; "the leaning
  blocks hardly show on a face in shade". Albedo on a 2 m heightfield
  cannot make a silhouette; in overcast or shade only the albedo shows.
- **A second, larger read of the rock texture** (the industrial town
  room L20): unproven ("a modest gain"); R3 G2 still "one high-frequency
  rock grain". The same photo at another scale adds no new frequency
  band.
- **Varied builds for the far peaks** (the industrial town room L13,
  `703f518`): failed and put back; the summits fell below the foothills.
- **Density on hills seen through haze** (the industrial town room L29):
  2,100 firs on the pale hill, "80k triangles bought nothing in four
  views" (failed, reverted); foothill benches every 21 m "barely show
  through the haze" (unproven). The hill on screen was the zone's own
  rim, not the far land: check which mesh you see.
- **A drawn-only ledge** (the industrial town room exp 19): failed; the
  hero sank to the shoulders. Draw and collide one height grid.
- **Dressing the backs of yards** (the industrial town room L42): worked
  at the Titan's landing, unproven in the yards: "a camera standing
  mid-pad still sees mostly sand". Edges get dressed; a 60 m pad's
  middle needs ground variation or a central feature.

### 5.13 Untried here

- **Ledges in the bake's density function** (the Western room r8 1, 5:
  "no shader gives rubble and ledges"). The sibling the dunes room'
  recipe: beds 7.5 m thick, each with a random hardness, the change in
  the top 13% of the bed; push the wall out by
  `max(0, hard - 0.6) * 4.2` m and cut it back by
  `max(0, 0.3 - hard) * 1.6` m, so hard beds stand as ledges and soft
  ones are undercut; cap rock overhangs 1.5 m. In the Western room it
  belongs in `tools/bake`; collision comes from the same mesh. Cost:
  load-time bake only (estimate).
- **Real cliff meshes for walls over about 60°** (the industrial town
  room's lesson from 5.5): a mesh of its own round each massif, a vertex
  column every 0.85 m and a row every 0.8 m (the dunes room), not a
  stretched heightfield.
- **Far mesas as impostors or a low-poly ring** (the Western room r8 3,
  R2 G1). Render the zone's own buttes into `RenderTarget` cards, or
  keep 1 to 2k-triangle meshes on a ring at 2 to 8 km, in the same fog.
  Octahedral impostors have no core class (agargaro's is "wip";
  Cinevva's write-up: 12×12 hemi-octahedral atlas, 8 taps).
- **Far scatter, HLOD** (the Western room r8 2, R2 G2): an
  `InstancedMesh` or `BatchedMesh` per species of billboard cards or
  20 to 60-triangle stand-ins out to 2 km, in mixed clumps; whole
  groves merged into one stand-in further out. Phone: stand-ins from
  30 to 40 m, three levels. Cost: draws per species (law 6).
- **Dithered LOD cross-fades**: `LOD` plus `alphaHash` or a
  dither node, 0.3 s fade; flickers without TAA. Meshlets
  (`MeshletDrawingPipeline`, WebGPU backend only, experimental) for
  dense static rock; no phone data.
- **Snow and rock by fragment on the far range** (5.1's next step):
  height and world normal in the shader for crisp snow edges.
- **Erosion at build time** (ladder §8 rung 3): pipe-model
  hydraulic erosion in `GPUComputationRenderer` or compute, 200 to
  2,000 iterations, its flow and wetness maps reused for texturing;
  core `TerrainGenerator` (WebGPU only) has thermal erosion. Cost:
  load time.
- **Eroded hoodoos with strata as mesh** (the industrial town room R3
  G1).
- **Ground that takes a mark** (old E40): the Western room's prints and
  ruts are paint in the ground shader (see 4). A camera-centred
  deformation texture stamped from below by an orthographic depth
  render, 2048 on desktop, 512 on the phone (ladder §8 rung 6, §18 rung
  1). Cost: cheap (estimate).
- **A world laid out on purpose** (old E35): a hand-written graph of
  places and paths, landmarks placed first for the skyline.
- **Silhouette first** as a check: fill the frame's objects
  black and see each one read. Its proven halves are 5.2 and 5.8.
- **Source**: `reference/max-ladders.md` §8, §10, §18;
  `reference/threejs-ecosystem.md` §2.14, §2.16, §3.4.

## 6. Vegetation and water

No room proved a plant or a water technique. The Western room built all
five (grass, an ecosystem, trees, wind, a river): the critic failed the
plants, and both the critic and R2 called the river a pattern. The
industrial town room's grass field, leaf cards and mirrored coolant were
built before its run and nobody judged them. This section says what was
built, why it failed, and the ladder for the next room.

### 6.1 Grass as instanced tufts on a jittered grid

- **Look**: wanted: a field that hides the ground at standing height,
  clumped, dark at the root. Got: "one kind of yellow spike tuft ...
  spaced like a grid" (r8 13). (old E41)
- **API**: one modelled tuft per kind, drawn as an `InstancedMesh`
  per kind per ground square by the room's `Dresser`; the material is
  the base's `MeshStandardNodeMaterial` with wind (6.4) and wrap
  (6.5), `side: THREE.DoubleSide`.
- **Code** (the Western room `55cc218`, `src/world/props/nature.ts:685`,
  `:1308`; `src/world/scatter.ts:917`):

```ts
// a tuft: n flat two-sided blades fanned round the root, dark to light
const a = (i / n) * Math.PI * 2 + rng.range(-0.4, 0.4);
const lean = rng.range(0.1, 0.75);
const hh = h * rng.range(0.55, 1.12) * (1 - lean * 0.25);
shard(m, [c * 0.03, -0.05, s * 0.03], [c * (0.04 + lean * hh), hh,
  s * (0.04 + lean * hh)], h * rng.range(0.028, 0.046), dark, i % 3 ? col : light);
// registered once; drawn to 42 m in 25 m squares, no shadow
d.kind('grass_a', (m) => grassTuft(m, rng, 0.5, 11, GRASS, GRASS_D, GRASS_L, 1),
  'grass', false, NEAR, 25);
// sown: one candidate per 0.85 m cell, thinned by the fields
const G_STEP = 0.85;
const x = gx + R(0, G_STEP);
const z = gz + R(0, G_STEP);
```

- **Values**: tuft 0.5 m, 11 blades, blade width 2.8 to 4.6% of its
  height; three sizes (25% at 0.45 to 0.7, 65% at 0.75 to 1.15, 10% at
  1.2 to 1.6); near ring 42 m, a `bunch` kind to 100 m, sage to 125 m.
  Colour dry straw `0xb8a268`, root `0x75633f`, tip `0xcdbb84`.
- **Cost**: all plants together, phone, view pass: Main Street 54k
  triangles and 56 draws, camp 54k and 54, Lazy K 52k and 49; the near
  sun map 2k to 8k and 7 to 12 draws (`docs/look/budget.md`). A draw is
  one kind in one square.
- **Status**: failed (r8 13; R2 G2: "one kind of cactus, grass and dry
  shrub scattered evenly at predictable intervals"; old E41 failed in
  the audit).
- **Trap**: the sown country uses `grass_a` alone ("the other two are
  for a place that wants a short or a green tuft", `nature.ts:1309`),
  so every tuft in the world is one mesh. A jittered grid with
  per-cell thinning still reads as a grid, and the only clumping is a
  25% chance of one small tuft beside another; clump by cells (Voronoi,
  or parents with many children), not by thinning. A cream tuft
  (`0xd0bd84`) in rose light "read as lit from inside" (`c2453a0`);
  the run tried unshadowed wrap three ways before a probe found the
  colour was the cause. Blades of one flat triangle with flat normals
  are shards at the golden lenses.
- **Source**: `reference/max-ladders.md` §9 rungs 1 and 2.

### 6.2 An ecosystem from fields, big things first

- **Look**: wanted: six or more species per biome, thickets and
  clearings. Got: species in the code, one plant on the screen.
  (old E42)
- **API**: CPU placement. Read the land into fields on a 2 m grid
  (height, slope, zone, distance to a wall foot, rim, river, road,
  sun), then sow in layers: landmarks, trees and cactus, rock, scrub,
  grass and stones. Big things keep later layers off their ground.
- **Code** (the Western room `55cc218`, `src/world/scatter.ts:950`):

```ts
if (zn === TOP || zn === HIGH) {
  tuft = (0.2 + 1.3 * meadow) * fine * (shadeK ? 1.35 : 1) * (1 - 0.6 * rim);
  bunch = 0.03 + 0.2 * meadow * fine;
  stonesD = 0.045 + 0.5 * stony + 0.6 * rim + 0.7 * talus;
} else if (zn === FLOOR) {
  const bank = y - RIVER_Y;
  const wet = Math.max(1 - F.WET[k]! / 10, bank < 2.2 ? 1 : 0);
  tuft = (0.22 + 1.0 * meadow + 1.1 * wet) * fine;
  reed = bank < 1.5 && F.SL[k]! < 0.5 ? 0.3 : 0;
}
// bare patches and thick ones inside a meadow, a few strides across
const fine = 0.3 + 1.4 * smoothstep(-0.25, 0.45, noise2(x / 6.5 + 7, z / 6.5 + 91));
```

- **Values**: fields on a 2 m grid; meadow and stony masks cut at
  `smoothstep(0.4, 0.68)` and `(0.48, 0.74)`; patch noise 6.5 m.
  Species registered: three junipers, three cottonwoods, two
  mesquites, two willows, four saguaro sizes, prickly pear, barrel,
  sage, yucca, agave, ocotillo, reeds, tumbleweed.
- **Status**: failed in the frames. The room's own table says "Done, six
  zones of species" (`docs/LOOK.md`); r8 13 found "the same one tuft
  over the whole left half" at Long Drop. The audit's "mixed" for old
  E42 has no worked entry behind it. (the industrial town room's L25,
  tagged E42, is rock: see section 5.)
- **Trap**: the density rules vary one tuft's count, not the species,
  so the frame shows one plant. Count species in one hero frame, as the
  old check said. Give each sown feature its own random stream: the
  saguaro arm fix (`3700819`) moved every plant and stone in the world
  because scatter drew from one stream (put back in `79aff41`).
- **Source**: `reference/max-ladders.md` §9 rung 2.

### 6.3 Trees and bushes as faceted solid crowns

- **Look**: wanted: a crown that reads as leaves and a volume. Got:
  "bushes that read as rock shards", "olive pyramids with hanging
  spike triangles. Flat faces, razor edges" (r8 13). (old E43)
- **API**: code meshes (`lump`, `sprays`, `tube`) merged into one
  `BufferGeometry` per kind, drawn instanced by the `Dresser`; leaves
  share one lit material.
- **Code** (the Western room `55cc218`,
  `src/world/props/nature.ts:1019`; `src/world/dress.ts:85`):

```ts
// a juniper's skirt: masses on the low limbs, one side heavier
const r = rng.range(0.62, 0.86);
lump(m, rng, e[0], e[1] - 0.25, e[2], r, r * rng.range(1.2, 1.5),
  r * rng.range(0.85, 1.1), shade(G, rng.range(0.8, 1.0)), D, L);
sprays(m, rng, e[0], e[1] + r * 0.2, e[2], r, 2, 0.3, G, L);
// the materials every plant takes
readonly leafMat = makeLit({ wind: 0.035, wrap: 0.35, rim: 0.3,
  side: THREE.DoubleSide });
readonly stiffMat = makeLit({ wind: 0.006, wrap: 0.3, rim: 0.3 });
```

- **Values**: trees cast shadows and are drawn in the cell's own
  square ("a wide one would put a whole grove in the near shadow map
  for one tree in reach"); willows to 260 m; far ones merged into the
  far blocks.
- **Cost**: the industrial town room's try at more trees (L29): foothill
  firs doubled to 2,100 on steeper faces, "80k triangles bought nothing
  in four views" (exp 11, `7aeef01`, reverted).
- **Status**: failed in both rooms (the Western room r8 13,
  `docs/LOOK.md` "Juniper and willow read heavy"; the industrial town
  room L29). Old E43 failed in the audit.
- **Trap**: a solid faceted crown with flat normals is shaded like stone
  under a low sun; the critic's guess was "low-poly canopies with flat
  normals and no leaf cards". Foliage needs cut-out cards or a crown
  with normals bent out from its centre (6.10). three's
  `ForestGenerator` draws each tree as "a distorted icosphere with a
  baked crown gradient": the same shape that failed here. The industrial
  town room's firs were on a hill the haze ate: compute screen size
  first (size × sin(grazing angle) / distance, at 402 px wide) and check
  which mesh is on screen.
- **Source**: `reference/max-ladders.md` §9 rungs 4 to 6.

### 6.4 Wind in `positionNode`

- **Look**: grass and leaves sway in gusts. (old E44)
- **API**: `material.positionNode` on the node material; `positionLocal`
  (already through the instance matrix on an `InstancedMesh`),
  `positionGeometry` for the plant's own height, `modelWorldMatrix`.
- **Code** (the Western room `55cc218`, `src/base/mat.ts:22`, `:253`):

```ts
/** Plants lean with the gusts, in the model's own space after instancing. */
const windPos = (amount) => Fn(() => {
  const p = positionLocal;
  const wp = modelWorldMatrix.mul(vec4(p, 1)).xyz;
  const hgt = max(positionGeometry.y, 0);
  const ph = wp.x.mul(0.13).add(wp.z.mul(0.17));
  const t = air.time;
  const gust = sin(t.mul(1.3).add(ph)).mul(0.6)
    .add(sin(t.mul(2.9).add(ph.mul(1.7))).mul(0.4));
  const flutter = sin(t.mul(7).add(wp.x.mul(2.1)).add(wp.z.mul(1.7))).mul(0.12);
  const amt = amount.mul(hgt).mul(hgt).mul(0.5);
  return p.add(vec3(gust.add(flutter).mul(amt).mul(0.8), 0,
    gust.mul(0.6).add(flutter).mul(amt).mul(-0.5)));
})();
if (opts.wind) m.positionNode = windPos(u.uWind);
```

- **Values**: `wind` 0.5 on grass and scrub, 0.035 on leaves, 0.006 on
  cactus and snags. Sway goes with height squared: about 5 cm at the
  tip of a 0.5 m tuft on 0.5 (worked from the code). The phase
  `0.13x + 0.17z` makes the gust a front about 29 m long moving about
  6 m/s (worked from the code, not measured).
- **Cost**: vertex only; not measured.
- **Status**: unproven. Built in `59fb697`; the critic judges stills,
  so nothing judged it. `docs/LOOK.md`: "Sway only; short grass is
  still". The audit lists old E44 as untried because no ledger entry
  carries its id.
- **Trap**: the leaves' amount was set for a cottonwood, and "by it a
  half-metre tuft moved four millimetres, and the grass stood still"
  (`dress.ts:88`): with sway by height squared, give each plant size
  its own amount. Use `positionGeometry` for height; `positionLocal` on
  an instanced mesh already holds the instance matrix (see 2.4). No
  spring or recoil, no trunk and branch levels.
- **Source**: `reference/max-ladders.md` §9 rung 3.

### 6.5 Leaves lit by wrap and a grey fill

- **Look**: a plant in full sun is green on both sides, not black on
  its shaded side.
- **API and Code**: 2.10, the same `litNode` branch; leaves and grass
  take `wrap: 0.35`, cactus and snags `0.3`, all `rim: 0.3`
  (the Western room `55cc218`, `src/world/dress.ts:85`).
- **Status**: proven for the saguaro (`4f37697`; r7's black cactus at
  lum 0.128 left the list). It did not save the crowns of 6.3: wrap
  light on a flat-normal crown is still a lit stone.
- **Trap**: `docs/LOOK.md` lists light through thin things as "Cloth
  and faces; leaves not yet": no light from behind a leaf.

### 6.6 The river as a node shader

- **Look**: a canyon river, pale jade in the shallows, deep teal in
  the channel, sky and wall reflected, sun glitter. (old E45)
- **API**: a custom `outputNode` on a node material (through the
  room's port shim, 1.6); depth from a baked bed texture; a `flow`
  vertex attribute; `mrt` so the water writes its own normal and a
  full veil for GTAO; `depthWrite = true`.
- **Code** (the Western room `55cc218`, `src/base/ports.ts:127`, `:141`,
  `:151`, `:165`, `:196`):

```ts
// the water is the surface the screen passes see, not the bed under it
m.depthWrite = true;
if (frame.targets) m.mrtNode = mrt({ normal: vec4(packNormalToRGB(normalView), 1),
  velocity: vec4(0) });
// depth over the ground, from the baked bed, smooth across the mesh
const bed = bedTex.sample(wp.xz.sub(bedBox.xy).mul(bedBox.zw)).r;
const d = max(float(6.5).sub(bed.mul(8)), 0);
const fres = pow(float(1).sub(max(dot(n, V), 0)), 5).mul(0.97).add(0.03);
const body = mix(vec3(0.34, 0.56, 0.36), vec3(0.02, 0.25, 0.2),
  smoothstep(0.2, 3.2, d)).toVar();
// the sky and lit walls, thrown back from a calmer surface than the highlights
const nr = normalize(mix(vec3(0, 1, 0), n, 0.45));
col.addAssign(air.sunCol.mul(pow(nh, 220)).mul(sh).mul(2.2));
const alpha = clamp(smoothstep(0, 1.5, d).mul(smoothstep(0.6, 2.4, d).mul(0.3)
  .add(0.7)).add(fres.mul(0.5)).add(foam.mul(0.8)), 0, 1)
  .mul(smoothstep(0, 0.5, dRaw));
```

- **Values**: ripples from three octaves of value noise (scales 0.55,
  1.7, 4.3; weights 0.55, 0.3, 0.15), normal by finite difference at
  0.35 m, slope amplitude `smoothstep(0, 1.2, d) * 0.55`. Reflection
  `fres * 1.1 + 0.03`, times 0.8; sun spec power 220; glitter where
  noise > 0.985. The shader applies `fogAmount` to itself (its
  comment, "it writes no depth, so it hazes itself", is stale: line
  127 sets `depthWrite`).
- **Cost**: one draw; not measured.
- **Status**: unproven (NEUTRAL). r5 and r6 held it: "Its colour and
  its pale shore line match". r8 17: "sand meets teal on a clean line.
  No foam, no wet band, no stones"; water lum 0.22 against the
  painting's 0.39. R2 G6: "The river is a static pattern of repeated
  white strokes."
- **Trap**: until `3d04942` the water wrote no depth and GTAO blackened
  it from the hidden bed; water must write depth and veil the normal
  (2.4). Shore foam here reads the baked bed, not the scene depth under
  the water, so it cannot see a rock or a bank that is not in the bake.
  `docs/LOOK.md`: "Reflections: No. River reflects the sky only."
- **Source**: `reference/max-ladders.md` §7 rungs 1 and 3.

### 6.7 Foam and crests: warp the field before you cut it

- **Look**: thin breaking crests drifting with the current.
- **API**: value noise (`vnoise`, `floor` and `fract` over a hash),
  cut with a tight `smoothstep`; the fix bends the field's domain with
  a slower noise first.
- **Code** (the Western room `55cc218`, `src/base/ports.ts:186`):

```ts
const cq = vec2(across.mul(0.55), dot(wp.xz, fl).mul(0.2).sub(t.mul(0.5)));
// (cut straight from value noise the crests followed its square lattice:
// white lines turning at right angles, boxes and square spirals)
const bent = cq.mul(2.2).add(vec2(vnoise(cq.mul(1.3).add(7.7)),
  vnoise(cq.yx.mul(1.1).add(2.3))).sub(0.5).mul(1.6));
const ridge = float(1).sub(abs(vnoise(bent).mul(2).sub(1)));
const patch = smoothstep(0.42, 0.7, vnoise(cq.mul(0.6).add(3.1)));
const crest = smoothstep(0.9, 0.97, ridge).mul(patch)
  .mul(smoothstep(0.4, 1.4, d)).mul(0.55);
```

- **Values**: warp strength 1.6 at scale 1.3; crest band 0.9 to 0.97;
  crests only over 0.4 to 1.4 m of depth; weight 0.55.
- **Status**: failed. r7 6 "Squared foam lines on the river" →
  `6c7aa2b`; the right angles went, but r8 17 still saw "white zigzags
  and straight dashes on the water. They read as a stretched texture."
- **Trap**: value noise and hashed grids show their lattice when cut
  thin (law 4; the same fault made the Mother Lode's "diamond
  chequer"). Warping hides the right angles, not the sameness: crests
  need a cause (depth change, a rock, flow speed) and a decay, not a
  threshold on a noise.

### 6.8 Wet ground: lamp streaks from a map the CPU fills

- **Look**: each lamp lies on wet cobbles as a streak running toward
  the eye, broken by the stones; puddles show it whole. Part of both
  frames every the industrial town room critic called best.
- **API**: a 512 × 32 `THREE.DataTexture` filled on the CPU each frame
  (columns: azimuth across the view; rows: log of ground distance),
  read once per floor pixel in a `lights_fragment_begin` patch on the
  WebGL path. The full entry belongs with reflections and surfaces
  (sections 2 and 4); this is the water view of it.
- **Code** (the industrial town room `f565b75`,
  `src/gfx/lighting.ts:378`; the template constants `STREAK_R0`,
  `STREAK_R1`, `STREAK_MAX` written as `LOG_R0`, `INV_SPAN`, `4.0`):

```glsl
vec2 yFw = uYardW[1].xy, ySd = vec2( - yFw.y, yFw.x );
float yZ = dot( yE.xz, yFw ), yX = dot( yE.xz, ySd );
// slid about by the surface's own bumps, so cobbles break the streak
vec2 yUv = vec2( 0.5 + ( yX / max( yZ, 0.5 ) + dot( gYardN.xz, ySd ) * 0.07 )
  * uYardW[1].z, ( log2( max( length( yE.xz ), 0.01 ) ) - LOG_R0 ) * INV_SPAN
  - dot( gYardN.xz, yFw ) * 0.22 );
vec3 yT = texture2D( uYardMap[2], yUv ).rgb;
// stone holds water unevenly: slab by slab; standing water shows it whole
float yBreak = mix( 0.25 + 1.25 * smoothstep( 0.3, 0.62, texture2D(
  uYardMap[1], gYardW.xz * 0.27 + 0.13 ).g ), 1.15, gYardPud );
reflectedLight.directSpecular += yT * yT * ( 4.0 * uYard[4].y * yShine * yBreak );
```

- **Values**: rows from 0.75 m to 96 m; streak strength max 4; the
  streak's width is the lamp's registered width.
- **Cost**: one texture read per floor pixel, no pass; a 64 KB upload
  each frame.
- **Status**: proven as part of the best frames (the industrial town
  room §0 piece 3), built before the run and not changed by it. How much
  of the praise is the streaks and not the lamps is inference.
- **Trap**: it mirrors lamps only, not buildings or people; the sky
  comes in by a grazing sheen. On `WebGPURenderer` it needs a port to
  a lighting model (the industrial town room's port never reached it).

### 6.9 Failed or unproven here

- **One tuft on a grid** (old E41, the Western room): 6.1. Cause: one
  mesh for the whole sown country, jittered-grid placement, flat blades.
- **An ecosystem that varies counts, not species** (old E42,
  the Western room): 6.2.
- **Faceted solid crowns** (old E43, the Western room): 6.3. Cause: flat
  normals and no cut-out leaves. **2,100 firs on a hazed hill** (the
  industrial town room L29, `7aeef01`): 80k triangles, nothing seen;
  reverted.
- **Wind** (old E44, the Western room): 6.4, never judged; short grass
  is still.
- **The river** (old E45, the Western room): 6.6 neutral, 6.7 failed.
  Cause: crests cut from noise, foam from a baked bed, no scene depth,
  no reflection but the sky.
- **Far scrub as dots in the ground shader** (the Western room entry
  30): under a pixel at the golden lenses; see section 5.
- **The industrial town room's grass field** (built before the run,
  never judged; `src/world/grass.ts`): tiles of tufts as one
  `InstancedBufferGeometry` draw per layer, culled per tile each frame
  in `scene.onBeforeRender`; 64,000 tufts in 46 m tiles near and 70,000
  in 160 m tiles far;
  `MeshLambertMaterial({ alphaTest: 0.36, alphaToCoverage: true })`; up
  to 8 tramplers plus a track-bend texture; blades low in front of the
  lens so they do not hide a small robot. Read it before building old
  E41 again.
- **The industrial town room's leaf cards** (built before the run, never
  judged; `src/gfx/foliage.ts`): crowns, boughs and shrubs as quads cut
  out from an atlas baked in Blender (`art/world/foliage.py`), discarded
  below alpha 0.4. This is the "alpha cards" answer the Western room's
  critic asked for, untested by a critic.
- **The industrial town room's coolant mirror** (built before the run,
  never judged; `src/gfx/vat-water.ts`): a `Reflector` at 256 × 256, no
  multisample, rendering only objects on layer 6 near the basin; faded
  out from 36 to 64 m and off on the low tier, where the water takes the
  sky.

### 6.10 Untried here

Water (`reference/max-ladders.md` §7):

- **Shore foam and refraction from scene depth** (rung 3; answers r8
  17). API: `viewportDepthTexture()`, `viewportLinearDepth`,
  `linearDepth()`, `viewportSharedTexture()` and `screenUV` in TSL
  (`WebGPURenderer` and its WebGL2 path); `Refractor` on
  `WebGLRenderer`. Water depth = scene depth minus the water's own
  depth gives foam at any bank or rock, and absorption by depth.
  The water must draw after opaques. Cost: medium; the phone holds
  depth colour and foam (estimate).
- **Planar reflection** (B13). API: `reflector({ resolutionScale: 0.5
  })` (`ReflectorNode`, TSL); `WaterMesh` from
  `three/addons/objects/WaterMesh.js` (`waterNormals`, `resolutionScale`
  0.5 by default, `alpha`), `WebGPURenderer` only; `Reflector` or
  `Water` on `WebGLRenderer`. Cost: a second scene render; ladder's
  phone rung runs it at 0.35 scale where water fills the frame.
  `Water2Mesh.js` also exports a class named `WaterMesh`: import by
  path, not by name.
- **Screen-space reflection** (B13): `ssr()` from
  `three/addons/tsl/display/SSRNode.js`, desktop; see 2.13.
- **Flow-mapped river** (rung 4). API: `WaterMesh` from `Water2Mesh.js`
  (`normalMap0`, `normalMap1`, `flowMap`, `flowDirection`, `flowSpeed`
  0.03, `reflectivity` 0.02, `scale`), `WebGPURenderer` only; `Water2`
  on `WebGLRenderer`. The Western room's river already carries a `flow`
  attribute to drive two-phase normal advection (Vlachos). Cost: medium.
- **Waves for open water** (rungs 1 and 2): four to twelve Gerstner
  waves in `positionNode` with analytic normals (the phone rung holds
  eight); an FFT ocean is a library (Ultra-Water, WebGL2), not core.
  Cost: Gerstner cheap; FFT medium.
- **Ripples and wakes** (rung 4): a heightfield sim in a texture
  around the player; `instancedArray` plus `.compute()` (WebGPU backend
  only; example `webgpu_compute_water`) or `GPUComputationRenderer` on
  WebGL. Phone rung: 128² (estimate).
- **Caustics** (rung 3): examples `webgpu_caustics`,
  `webgpu_volume_caustics`; phone: a texture (estimate).

Vegetation (`reference/max-ladders.md` §9):

- **Cut-out cards** (rungs 1 and 5; answers r8 13). API: an
  `InstancedMesh` of quads with `alphaTest`; `alphaToCoverage: true`
  under MSAA (the Western room's phone tier has MSAA 4);
  `alphaHash: true` under TRAA (its desktop); mips that keep coverage.
  Cost: cheap in draws, heavy in overdraw.
- **Blades in rings** (rung 2): one-triangle blades looped round the
  player in one geometry (Bruno Simon's 78,400); placement on the GPU
  with `instancedArray` (WebGPU backend only); clump by Voronoi cells;
  widen blades seen edge-on. Phone: tens of thousands in rings
  (estimate).
- **Bent-normal crowns and light from behind** (rung 4). API: a
  normal attribute pointed out from the crown's centre, blended with
  the face normal; `MeshSSSNodeMaterial` (`thicknessColorNode`,
  `thicknessDistortionNode` 0.1, `thicknessAmbientNode` 0,
  `thicknessAttenuationNode` 0.1, `thicknessPowerNode` 2,
  `thicknessScaleNode` 10 by default). Cost: cheap.
- **Wind with levels and weight** (rung 3): pivot, level and
  stiffness in attributes; trunk bend, branch sway, leaf flutter; one
  gust field shared with cloth, dust and grass; a trample texture
  (the industrial town room's grass has one). Cost: cheap.
- **Far trees and groves** (rungs 5 and 6): core `LOD` with dithered
  fades; `BatchedMesh`; InstancedMesh2 (per-instance LOD, WebGL2);
  octahedral impostors are not in core; `MeshletDrawingPipeline`
  (WebGPU backend only). `ForestGenerator` draws a forest in one
  instanced draw (`three/webgpu` only) and culls by distance from a
  camera uniform, not the TSL `cameraPosition`, which in the shadow
  pass is the light. Far scatter belongs to section 5.
- **Placement by Poisson disc and species fields** (old E42): six or
  more species per biome, each with its own density from altitude,
  slope, moisture and shade; big species first; a few giants.
- **Source**: `reference/max-ladders.md` §7, §9;
  `reference/threejs-ecosystem.md` §2.4, §2.12, §2.16, §3.4 to §3.6.

## 7. Characters

Faces were the most judged thing in either room and the least settled.
The industrial town room ran 34 face experiments; its critics named
Odell's face in all 38 rounds. What worked was geometry and skin weights
built in Blender. What did not work was paint in the shader standing in
for geometry and for light. Fix the mesh and the rig first, then judge.

### 7.1 One face model for every resident

- **Look**: one cast of faces that share a skull, skin and shading,
  so no single character has a seam or a second style in a close-up.
- **API**: one Blender-built skinned mesh (`folk.glb`, one
  `SkinnedMesh`); the skin comes from a four-row cast atlas
  (`tex/cast-faces.webp`) read through a second UV (`aSkinChart`);
  each person is a row of numbers.
- **Code** (the industrial town room
  `src/entities/humanoid/looks.ts:22`, `f565b75`):

```ts
// a person is a look: the shared model, a skin study and offsets
quest1: { kind: 'townsfolk', skinStudy: 'deepLines', shape: 'long',
  age: 'elder', skin: 0xbc997e, eyes: 0x4a3524, hat: 'hardhat',
  head: 0.83, outfit: 'vest', sleeves: 'long',
  face: { smile: 0.1, eye: 1.1, lidDrop: 0.105, jawL: 1.035,
          nose: 1.03, noseL: 1.03, browTilt: 0.02, browThick: 0.80 },
  extra: ['toolbelt'], height: 1.04, build: 1.03 },
```

- **Status**: proven (the industrial town room exp 4, `25beaea`). R2 G1
  had said "NPC faces are photo textures on low-poly bodies"; R3: "the
  remaster cleaned up faces". The collar seam and second style left
  golden 05. (old F50, F57)
- **Trap**: the skin is still photo-derived ("the skin is still a
  photograph laid on a simple skull", exp 17), and R3 A1 and A7 still
  call the faces "plain and doll-like up close". One model fixes
  consistency, not quality.
- **Source**: `reference/procedural-authoring.md` §2 (heads and faces
  from parameters).

### 7.2 Silhouette rings where a close-up sees a curve

- **Look**: a hat, a shoulder and a bent elbow read round in the
  dialogue camera, not faceted.
- **API**: more loft sections in the Blender build script; three.js
  sees only a denser `BufferGeometry`.
- **Code** (the industrial town room `art/people/base.py:405`,
  `f565b75`):

```python
elif round_cap:
    # at talking distance a shoulder is round: the cap turns over in six
    # rings, not three
    R = [(0.052, 0.040, 0.0), (0.046, 0.058, 0.0), (0.037, 0.073, 0.0),
         (0.026, 0.085, 0.0), (0.006, 0.0935, 0.0), (-0.02, 0.097, 0.0),
         (-0.04, 0.0972, -0.001)] + R[3:6]
    # and the elbow bends through eight rings, so a bent arm is a curve
    R += [(-0.205, 0.080, -0.004), (-0.23, 0.077, -0.002),
          (-0.2525, 0.0758, 0.0), (-0.275, 0.075, 0.002),
          (-0.295, 0.0758, 0.001), (-0.315, 0.077, 0.0),
          (-0.3325, 0.0776, 0.0), (-0.35, 0.078, 0.0)]
```

- **Values**: hard hat 14 → 26 segments and 6 → 11 rings; cap brim
  9 → 17 angles; shoulder caps 3 → 6 rings; sleeves 10 → 14 sides;
  elbow 4 → 8 rings (residents only). LOD 2 keeps 6 of the rings.
- **Cost**: "The model is 3 KB larger" (exp 47).
- **Status**: proven (the industrial town room exps 17, 28, 47 "Yes", 51
  partly; `49fd931`, `7e10d0c`, `6141411`, `133c753`). (old F50)
- **Trap**: rings do not fix intersections. R3 still names "Odell's
  sleeve holes". After every rebuild, look for cloth holes in the
  dialogue camera.

### 7.3 Fix the skin weights before any pose

- **Look**: a smile lifts the cheek, brows move, lips part without a
  row of teeth. None of it showed until the weights were right.
- **API**: per-vertex bone weights computed in the Blender script
  (`weights()`), exported into the `SkinnedMesh`'s `skinIndex` /
  `skinWeight`; poses set on `Bone` positions in `rig.ts`.
- **Code** (the industrial town room `art/people/head.py:224`,
  `f565b75`):

```python
# the corner bone at the fitted mouth's real corner, falling off
# further toward the cheek than toward the lip
dx, dy = (x - k * corner_x) * k, y - Y_MOUTH
w = 0.85 * math.exp(-(dx / (0.03 if dx > 0 else 0.019)) ** 2
                    - (dy / (0.027 if dy > 0 else 0.016)) ** 2)
# the cheek a smile lifts is the front of it, under the eye
if corner_x is not None:
    wk = max(wk, 0.7 * G(ax, 0.05, 0.026) * G(y, -0.05, 0.022)
             * sm(0.3, 0.7, ca))
# held along the brow's whole length: a weight that fell away at the
# ends turned the middle of a brow and left its inner end still
wb = 0.8 * sm(0.0, 0.02, ax) * (1 - sm(0.088, 0.118, ax)) \
     * G(y, 0.019, 0.014) * sm(0.3, 0.7, ca)
```

- **Values**: corner bones at the fitted mouth's corners, 43 mm out
  (not 33); lower teeth 5 mm down behind the lip (crowns had stood
  3 mm over it).
- **Status**: proven (the industrial town room exps 75, 82, 88, 96, 98
  all "Yes"; `203689d`, `f95aae0`, `9bd382c`, `41156d2`, `3762a1e`).
  Each followed a pose experiment that failed for this reason: parted
  lips (35, 74) showed a tooth row, smile (81) pinched, cheek lift (84)
  moved nothing, and "no brow pose in 30 rounds had ever shown on a
  resident" (exp 96). (old F52)
- **Trap**: weights authored for a base skeleton break when a wider
  fitted head is skinned to it. Test each face bone with a large
  pose (the run used a 30 mm cheek lift and a difference image)
  before tuning any expression value. Exp 79 (lower lid under the
  smile) "opens a dark gap" and was not retried.

### 7.4 A character's own eye colour and size

- **Look**: the gaze reads from the first glance at phone size.
- **API**: per-look numbers (7.1): `eyes`, `face.eye`,
  `face.lidDrop`.
- **Values**: Odell's iris pale khaki → dark brown `0x4a3524`; eye
  scale 1.0 → 1.1; `lidDrop` 0.105 (lighter lids).
- **Status**: proven (the industrial town room exp 67, `33bf5da`: "The
  gaze reads from the first glance"). (old F51)
- **Trap**: a pale iris vanishes into the white at phone size. For a
  hero close-up, pick iris value contrast first.

### 7.5 Face regions in the shader, measured in the rest pose

- **Look**: lips red and wet, lids glossy, a cool hollow under the
  eye, flushed matt cheeks, an oily nose and brow, and fixed shade in
  the sockets, under the nose, the lower lip and the cheekbone.
- **API**: in the skin branch of the model material (`onBeforeCompile`
  on the industrial town room's WebGL path), Gaussian blobs and a lip
  outline in rest-pose model space (`vRest`), relative to a head centre
  uniform `uHeadY`. On `WebGPURenderer` the same maths goes in
  `colorNode` / `roughnessNode`.
- **Code** (the industrial town room `src/gfx/models.ts:165`,
  `src/entities/humanoid/rig.ts:150`, `f565b75`):

```glsl
vec3 q = vRest - vec3(0.0, uHeadY, 0.0);
float ax = abs(q.x), front = smoothstep(.03, .075, q.z);
float lipU = step(-.0925, q.y) * smoothstep(0., .003, -.0925
  + .0118*pow(max(0., 1. - pow(q.x/.042, 2.)), .8) - q.y);
float socket = front*exp(-pow((ax-.056)/.036,2.)-pow((q.y-.008)/.015,2.));
float underNose = front*exp(-pow(q.x/.022,2.)-pow((q.y+.071)/.008,2.));
gTA.rgb *= mix(vec3(1.), vec3(.56,.5,.52), min(1., .62*socket
  + .5*underNose + .42*underLip + .3*noseSide + .26*underCheek));
gTA.rgb *= mix(vec3(1.), vec3(.9,.66,.64), .55*lips);
gTA.a = clamp(gTA.a - .3*lips - .2*lid - .14*oily + .1*cheek, .2, 1.);
```

```ts
// the fix: measure the head joint in the rest pose, before the fit
// moves it. Measured after, it was 2 cm high on every resident.
inst.root.updateMatrixWorld(true);
const restNeck = inst.bones.head
  ? inst.bones.head.getWorldPosition(_nv).y : 0;
applyFit(inst, fit);
mat.headY.value = restNeck + 0.15;   // the head's centre
```

- **Values**: lip line at q.y = -0.0925 m, half-width 0.042 m;
  socket shade to ×0.56; lips ×(0.9, 0.66, 0.64), roughness -0.3;
  pores from a grain texture, 52× and 17× tiling, within 1.1 to 3.2 m.
- **Status**: **failed for 68 experiments, then fixed**; unproven since.
  `applyFit` lifted the head joint 2 cm and the shader measured after
  it, so from exp 38 (round 8, `e1a554a`) to exp 106 (after R38,
  `5cbeb1f`) "the lips' red and gloss lay on the skin between nose and
  mouth, the sockets' shade lay on the brows". The industrial town
  room's LOOK.md: "the pinched brow, the hard lower lip, the bright
  stare and the moulded look were in part this". A false-colour render
  (magenta sockets, green lips) found it and shows the fix on target. No
  critic has judged the face since. (old F53)
- **Trap**: law 2. Thirty rounds judged a face shaded 2 cm off.
  Analytic masks in model space need a reference that cannot drift;
  better, bake region masks into the skin atlas or a vertex attribute
  in Blender, where the mesh is. Debug with false colour, not with eyes
  on a beauty render. Before a third fix on one face fault, render the
  masks.
- **Source**: `reference/max-ladders.md` §12 rung 1.

### 7.6 Eyes: glint, iris lift, whites, lid shade

- **Look**: a wet cornea with one small light, an iris that keeps its
  colour in shade, whites that are never the brightest thing on the
  face, a lid that shades the top of the ball.
- **API**: a branch in the model fragment shader, found by material
  values (roughness < 0.16 and metalness < 0.1); whites also darkened
  in the baked texture in Blender (`face_post`, `base.py:1293`).
- **Values**: glint `pow(N·dir, 260)` toward a fixed view-space
  direction (-0.2, 0.08, 0.98), mixed 0.65 toward (0.95, 0.93, 0.9),
  a quarter the size after exp 46; dark irises lifted by 0.3 × their
  own colour; whites -26%; lid shade 50% fading out by mid-iris.
  (`src/gfx/models.ts:200-216`.)
- **Status**: unproven. Five experiments (24, 35, 46, 71, 107), all
  "Partly". Eyes were named in every round to R38 and are NEXT.md
  item 1: "Lids do not wrap the eye; no gaze". R36: "pinprick
  lights". (old F51)
- **Trap**: "the glint is a painted light and does not follow the
  sun" (exp 35). Finding the eye by roughness is a trap: any glossy
  unmetalled surface becomes an eye; give the eye its own material slot
  or attribute. No shading fixes an eyeball that is "large and
  shallow" under lids that are "shells on a sphere": that is geometry
  (see 7.11).

### 7.7 Brim shade as a baked height band

- **Look**: the brow and sockets under a hat brim sit in shade.
- **API**: in the skin branch, skin above a rest-pose height
  multiplied by a warm dark; a uniform `uBrim` (height, depth) per
  hat.
- **Values**: `BRIM_SHADE` hard hat 0.9, straw 1, felt 0.85, cap 0.6;
  brim at the head joint + 0.21 m; skin ×(0.27, 0.22, 0.24), fading
  over 13 cm; the eye takes the same band to about half (×0.52) and
  its glint is cut by 62%. (`src/gfx/models.ts:139`, `:205`.)
- **Status**: unproven. Four iterations (exps 30, 62, 103, 105;
  `0e60607`, `d68be79`, `64f4e88`, `ad9ec25`), each "Partly" or a fix
  of the last: 103 caused R37's "dark sockets, two sharp white
  glints", which 105 fixed. R35 still said "the brim barely shades his
  forehead". (old F54)
- **Trap**: painted shade standing in for light. "It is a fixed shade
  under the hat, not a shadow cast by the sun ... it does not move
  with the hour." A 2048 map over 120 m cannot resolve a 5 cm brim on
  a face, so the fix is light: a dialogue-only spot shadow on the
  speaker, or a cone or capsule occluder for the brim in the skin
  shader (both untried, 7.11). Any shade on skin must also go on the
  eyes: they are a separate surface.

### 7.8 Expression and lid values

- **Look**: a face that attends while spoken to: brows lift, lids
  open, a one-sided smile that takes the cheek, a head cock, parted
  lips that breathe.
- **API**: bone positions and rotations per frame in
  `rig.ts:766-806`, driven by an `attend` blend.
- **Values**: `attend` eases 0 → 1 at `dt * 3` (about 0.3 s);
  squint 1.15 on the leaning side, 0.45 on the other; corner lift
  `0.0075 + 0.042 * clamp(smile, -0.1, 0.1)` scaled 1.28 / 0.74 by
  side; `lidDrop` floor 0.06; `browRest` -0.22 to level brows painted
  in a V.
- **Status**: unproven. Rounds 17 and 19 "asked for opposite things
  of the lids"; R28 called the cheeks "a held grimace"; "Whether a
  critic agrees has been a coin toss on this face for 28 rounds"
  (exp 93). R3: "Odell's ... lopsided mouth in the dialogue camera".
  (old F52)
- **Trap**: every judgment before exp 106 was on a face shaded 2 cm
  off (7.5), and before exp 96 on brows that could not move (7.3).
  Re-judge these values first. Tuning a face by eye on a rig with
  broken weights and misplaced masks is noise.

### 7.9 Character light: wrap and a grey fill

- **Look**: a face under a hat brim is in shade, not in a hole; dark
  cloth in full sun keeps its colour.
- **Status**: proven for flesh, cloth and leaves together; the entry and
  its code are 2.10 (the Western room `src/base/mat.ts:224`, `4f37697`).
  The talk reflector is in 2.12 (unproven). (old F53, F54)
- **Trap**: a saturated complementary fill on skin or dark cloth gives
  black. Grey the fill.

### 7.10 Bone-sphere culling for skinned bodies

- **Look**: none; it buys draws. Skinned bodies were made with
  frustum culling off, so every body in the world drew in every pass
  and cast into the near shadow map from hundreds of metres away.
- **API**: `SkinnedMesh.boundingSphere` set by hand each frame from
  the bones' `matrixWorld`, then `frustumCulled = true`. Three's own
  `SkinnedMesh.computeBoundingSphere()` skins every vertex on the CPU;
  too slow per frame.
- **Code** (the Western room `src/render/movers.ts:85`, `55cc218`):

```ts
_box.makeEmpty();
for (const b of m.skeleton.bones)
  _box.expandByPoint(_p.setFromMatrixPosition(b.matrixWorld));
// into the mesh's own space (the sphere is read with its matrixWorld)
const s = m.boundingSphere!;
_box.getBoundingSphere(s);
s.radius += pad + 0.5;      // bones are one frame old: pad
s.applyMatrix4(_inv.copy(m.matrixWorld).invert());
```

- **Values**: pad = max(1, 0.35 × the bind-pose sphere radius) m,
  plus 0.5; rescan the scene every 30 frames. Worn things (a hat, a
  gun on a bone) under 1.5 m take the body's sphere.
- **Cost**: at camp, 72 draws and 108k triangles (the Western room's
  `budget`).
- **Status**: proven (the Western room, part of the draw work in 1.4:
  `b427d08`, `f96fd86`, `f463ddb`, `72a6643`).
- **Trap**: the same pass yields each body's footprint (lowest bone,
  half breadth), which feeds the contact disc in 2.4.

### 7.11 Failed or unproven here

- **Face regions before the fix** (7.5): failed for 68 experiments;
  cause, a reference point measured 2 cm off.
- **Brim shade** (7.7), **eye shading** (7.6), **expression values**
  (7.8): unproven; painted shade for light, and judged on a broken
  rig.
- **Bodies in code** (old F48, the Western room): the figure is built in
  code (`src/chars/humanoid.ts`, `d6139f0`: sloped shoulders, tapered
  forearms, curled fingers, elbows and knees on three rings); its
  LOOK.md marks it "Done", but no ledger entry and no critic verdict.
  Unproven.
- **Coat tails that move** (old F55, the Western room): spring-hinged
  duster tails (`5525aa9`, `258e5fc`); the motion lane's own strips say
  "part fixed": at a sprint each tail still kicks out to its side, "two
  stiff boards: no fold, no wrap round the leg". No critic saw it.

### 7.12 Untried here

- **Lids that wrap the eye** (F50, F51): a lid with thickness that
  follows the ball and occludes the sclera, built in Blender (the
  industrial town room's lids are "shells on a sphere", `head.py`
  `lid_grid`, `lid_edge`). NEXT.md item 1 and named in every round; all
  five eye shader tries were partial for want of it.
- **A refractive eye** (F51): cornea refracting the iris by a parallax
  offset (`refract(V, N, 1/1.336)` times an iris depth), caustic on
  the iris, a tear-line mesh, highlight from the environment, not a
  fixed direction. `reference/max-ladders.md` §12 rung 3. Cost:
  cheap.
- **Shadow on the face from light** (F54): a dialogue-only
  `SpotLight` with `castShadow` on the speaker, a tight
  `shadow.camera`, or a cone/capsule occluder for the brim and nose in
  the skin shader. Replaces 7.7. Cost: one small shadow map in
  dialogue only (estimate).
- **Skin** (F53): pre-integrated skin (wrap tinted red at the
  terminator, curvature from `fwidth(normal) / fwidth(position)`),
  then a screen-space separable blur over a skin mask from MRT, and
  `MeshSSSNodeMaterial` thickness for ears on `WebGPURenderer`. §12
  rungs 1 to 2. Cost: rung 1 cheap and phone-safe; rung 2 a
  full-screen pass (estimate).
- **Hair** (F53): cards with alpha and two shifted highlights,
  `alphaHash` or `alphaToCoverage` under TAA; shells for fur. §12
  rung 4. Phone: cards and 8 shells on the hero (estimate).
- **Cloth sheen and capes** (F53, F55): `sheen`, `sheenColor`,
  `sheenRoughness` on `MeshPhysicalMaterial`; a fuzz rim
  `(1 - N·V)^k`; capes by a CPU XPBD solver of 100 to 400 particles or
  `@pixiv/three-vrm-springbone` (`VRMSpringBoneJoint`,
  `VRMSpringBoneManager`, works on any bones). §12 rung 5.
- **People as numbers** (F49): a person as about 130 named offsets plus
  age, build and seed; roll, blend, sample neighbours, cast a crowd. The
  industrial town room's looks (7.1) are a dozen of these numbers.
  `reference/procedural-authoring.md` §2.
- **Enemies as designed shapes** (F56): one clear silhouette per kind
  at 30 m on the phone; elites differ in shape, not tint.
- **Crowds** (F58): instanced skinning
  (`webgpu_skinning_instancing_individual`, `WebGPURenderer` only), or
  bone poses baked into a texture read in the vertex shader; animation
  LOD (far ones update less). The Western room skipped it: "Thirty
  people at most". §13 rung 6. Cost: bound by skinning (estimate).
- **Source**: `reference/max-ladders.md` §12, §13;
  `reference/procedural-authoring.md` §2;
  `reference/threejs-ecosystem.md` §2.17, §3.8.

## 8. Motion

Motion was never on a critic board. The industrial town room's blind
critic saw stills only, and its prompt dropped the manual's "sliding
feet", "poses that snap" and "hits with no pause"; the room made no
motion commits. The Western room's LOOK.md marks all of group G
"Unjudged: the clip critic judges group G", and no clip critic ran. So
one entry here is proven, one is measured but unjudged, and the rest is
a ladder. Neither room uses `AnimationMixer`: both pose bones in code
every frame.

### 8.1 Gaze: the head takes 86%, the eyes snap to the rest

- **Look**: a resident spoken to turns to the viewer and holds eye
  contact; no stare left behind after a camera cut.
- **API**: `Bone.quaternion` on the head, multiplied by an aim about
  Y; eye bones' `rotation` set from the target in the head's frame,
  read after `Object3D.updateWorldMatrix(true, false)`.
- **Code** (the industrial town room `src/entities/humanoid/rig.ts:569`,
  `:753`, `f565b75`):

```ts
head.updateWorldMatrix(true, false);
_inv.copy(head.matrixWorld).invert();
_a.set(pose.eyeAt.x, pose.eyeAt.y, pose.eyeAt.z).applyMatrix4(_inv);
const want = THREE.MathUtils.clamp(Math.atan2(_a.x, _a.z) * 0.86, -0.8, 0.8);
headAim = headAimOn ? headAim + (want - headAim) * Math.min(1, dt * 6) : want;
// eyes: in the head's frame as posed this frame, not as last drawn
eye[0].parent.updateWorldMatrix(true, false);
_inv.copy(eye[0].parent.matrixWorld).invert();
_a.set(pose.eyeAt.x, pose.eyeAt.y, pose.eyeAt.z).applyMatrix4(_inv);
// the eyeball is large and shallow: 0.8 of the angle carries the iris
ey = THREE.MathUtils.clamp(Math.atan2(_a.x, _a.z) * 0.8 + glance * 0.05, -.4, .4);
// two eyes turned in on a face a metre off read as a stare
const focus = Math.atan2(halfEyeSpacing,
  Math.max(pose.eyeAt ? 3 : .70, pose.focusDistance ?? 16));
// held on a point, eyes jump to it; eased, they lag a cut
if (pose.eyeAt) gazeYaw = ey; else gazeYaw += (ey - gazeYaw) * (1 - Math.exp(-dt*36));
```

- **Values**: head 0.86 of the angle, clamped ±0.8 rad, eased at
  `dt * 6`; eyes 0.8 of what is left, clamped ±0.4 rad; vergence as if
  the viewer were 3 m off; free gaze eases at `dt * 36`; a glance
  every 1.5 to 5 s.
- **Status**: proven (the industrial town room exps 41, 52, 56 "Yes";
  `8c0b7e6`, `ee86657`, `4bd8f1f`, `c98bad2`). Exp 52: "This probably
  explains why the critic kept naming his stare in rounds 9 and 10":
  eyes aimed from the head's last drawn pose, eased, and a still after a
  cut caught them short. (old G61)
- **Trap**: aim from this frame's pose (`updateWorldMatrix(true,
  false)` first). Convergence on a camera at 0.7 m reads cross-eyed:
  clamp the focus distance. Stills must wait for open lids
  (`rig.lids`) and a head toward the lens.
- **Source**: `reference/max-ladders.md` §13 rung 2.

### 8.2 Planted feet: the stride as long as the ground covered

- **Look**: a foot that is down stays on its ground pixel while the
  body passes over it; a stop settles in one step.
- **API**: none from three. A per-body `Stride` in the body's frame
  (pure arithmetic), then a closed-form two-bone solve per leg written
  into bone rotations. three has only `CCDIKSolver`
  (`three/addons/animation/CCDIKSolver.js`); no two-bone solver.
- **Code** (the Western room `src/chars/stride.ts:87`,
  `src/chars/rig.ts:218`, `55cc218`):

```ts
// the ground a planted foot can cover under the hip sets the duty
const reach = 0.86 - 0.07 * run;
const duty = moving ? Math.min(0.62, Math.max(0.2, (reach * hz) / speed)) : 0.6;
const S = moving ? (speed * duty) / hz : 0;   // stride length
if (f.down) {
  // the ground carries a down foot back under the body
  const x = f.x - dx * speed * dt;
  const z = f.z - dz * speed * dt;
  f.x = x * cy + z * sy;           // and it stays put while the body turns
  f.z = -x * sy + z * cy;
}
// two-bone IK in a plane: law of cosines
export function twoBone(l1: number, l2: number, dist: number,
                        out: { root: number; mid: number }): void {
  const d = THREE.MathUtils.clamp(dist, Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  const cosMid = (l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2);
  const cosRoot = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  out.mid = Math.PI - Math.acos(THREE.MathUtils.clamp(cosMid, -1, 1));
  out.root = Math.acos(THREE.MathUtils.clamp(cosRoot, -1, 1));
}
```

- **Values**: cadence `0.86 + 0.13 * min(speed, 7.5) + 0.12 * sprint`
  Hz (still the clock); left strikes at phase 0.25, right at 0.75;
  duty 0.2 to 0.62, so a walk overlaps and a run has a flight without
  a gait switch; heel lands `(0.38 - 0.08 * run) * S` ahead of the hip;
  the hips drop as far as the planted legs need, at most 0.1 m; a
  standing foot more than 0.09 m off its mark steps back in 0.22 s.
  The travel is the median of the last three frames, because single
  frames read 70° off.
- **Cost**: "about a dozen sines per body, no matrices, no
  allocation, no new draw".
- **Status**: measured, not judged. The Western room's motion lane
  (`c463671`, `2b0a2f2`) shot 41 actions as strips with
  `tools/look/strip.mjs` and counted the slide of the sole that bears
  the body, as a share of body speed (table below; "before" is the
  same build with planting switched off). No critic or
  review saw a strip, so this is unproven by this file's bar; it is
  the strongest number in group G. (old G59; the audit grid lists G59
  untried because neither ledger has the entry.)

| Strip       | Before | After |
|-------------|-------:|------:|
| walk        |    84% |    3% |
| run         |    41% |   13% |
| sprint      |    69% |   20% |
| townsperson |   124% |   26% |
| tin-swing   |   104% |   45% |

- **Trap**: feet are planted on a flat plane under the body; on
  stairs and slopes they float or sink as before (a height probe per
  foot is the next rung). Clips that pose the legs themselves still
  slide a few cm; the body shoved by knockback slides because it is
  not told its speed. `HumanAnim.planted = false` switches it off for
  a before and after from one build.
- **Source**: `reference/max-ladders.md` §13 rungs 1 to 2;
  `reference/procedural-authoring.md` §7.

### 8.3 Failed or unproven here

All the Western room's motion lane, read only by the lane itself on its
own strips (`docs/look/motion/README.md` at `55cc218`):

- **Heads that look** (G61): the drifter's head toward the camera's
  look, a foe's toward the drifter (`9087200`). Lane: "feet and eyes
  yes; hands as before". Unjudged.
- **Weight** (old G60): a landing spring on the crouch, stiffness 90,
  damping 13 (`humanAnim.ts:827`, under-damped: critical is about 19);
  knees fold half as much again on landing; the hips bob over planted
  legs. Lane: "Part". Jump has no wind-up: a crouch would move
  gameplay timing.
- **Blends** (old G62): a start lifts a foot at once, a stop settles
  in a step, a cut steps into the blow. Lane: "Part: start, stop, cut;
  clip legs slide". The state blends (`humanAnim.ts:817-825`) are
  first-order eases (`1 - Math.exp(-dt * k)`), not springs with
  velocity.
- **Attack anatomy** (old G63): the cut steps the left foot in; a
  reload stays on screen, dipping once per round (`af0c630`). Lane:
  "Part: step-in added; cut 2 has no windup". The foe's swing coil is
  "deeper than a man swinging a pick would sit".
- **The hit chain** (old G64): hit-stop exists, `0.04 + 0.07 * heavy
  + 0.03 crit + 0.04 kill` s (`src/game/combat.ts:597`), and a
  flinch; death buckles at the knees before it falls (`2b0a2f2`). The
  flash whited out the very frames the hit-stop holds; the fix is a
  rim, in §9. Lane: "Stop and flinch exist; flash hides them".
- **Nothing idles frozen** (old G66): breath at 1.7 rad/s, a hip-shot
  weight shift about every 9 s, a glance to one side with the chest
  following (`humanAnim.ts:853-889`). Lane: "Part"; "at strip scale it
  is still a quiet figure: no fidget, no hand to the hat".
- **Response** (old G67): "A foot lifts on the first frame". No
  press-to-pixel capture was made.
- **The industrial town room**: no motion work. R3 A7: "gestures in
  dialogue barely go past small head motion"; A2: "feet on slopes were
  not measured"; A3: "the hero's swing is small next to the effects".

### 8.4 Untried here

The ladder of `reference/max-ladders.md` §13, with the three.js 0.187
names. Every rung is CPU work on bones; it is the same on
`WebGPURenderer` and its WebGL2 path.

- **Clip blending, if a room has clips** (rung 1; G59, G62).
  `AnimationMixer`, `AnimationAction.crossFadeTo(action, duration,
  warp)`, `fadeIn`, `fadeOut`, `setEffectiveWeight`,
  `setEffectiveTimeScale`, `syncWith` (keeps walk and run in phase);
  additive layers by `AnimationUtils.makeClipAdditive(clip)` and
  `blendMode = AdditiveAnimationBlendMode`; `AnimationUtils.subclip`
  to cut one take. A crossfade is a linear weight ramp: it pops when
  the two poses differ in velocity. Cost: cheap.
- **Feet on slopes and stairs** (rung 2; G61). 8.2's stride plus a
  ground height per foot (a raycast or the terrain function), the
  pelvis lowered to the lower foot, the foot pitched to the slope
  normal; hands on tools, doors, reins by the same `twoBone` with a
  pole vector. `CCDIKSolver` exists but is iterative and can snap a
  knee straight. Cost: one probe per foot.
- **Distance matching** (rung 2; G59). Starts and stops picked by the
  distance left to the stop point, so a stop lands where the player
  stops. Cost: cheap.
- **Inertial blending** (rung 3; G62). Switch pose at once; store the
  old pose's offset and angular velocity per joint (a `Quaternion`
  plus a `Vector3`) and decay them with a critically damped spring.
  `THREE.MathUtils.damp(x, y, lambda, dt)` is a first-order ease, not
  a spring; write the spring. Check: mash inputs for ten seconds, no
  snap. Cost: cheap.
- **Weight and mass** (rung 3; G60, G65). Lean from velocity and
  acceleration (the Western room already measures `accel`), a pelvis
  that yaws with shoulders countering it, a head that leads turns, a
  spring on landing (the old manual's spring 120, damping 0.89), big
  bodies slow to start with lagging parts and a camera shake per step.
  Check: freeze a run frame; it is off balance toward travel. Cost:
  cheap.
- **Secondary motion** (rung 3; F55). Spring chains on coat tails,
  hat brims, holsters, hair: `@pixiv/three-vrm-springbone`
  (`VRMSpringBoneJoint(boneA, boneB, { hitRadius })`,
  `VRMSpringBoneManager`, sphere and capsule colliders) works on any
  bones. Cost: CPU, cheap per chain.
- **Attack anatomy** (G63). A tell, a strike of a few frames, a held
  end pose, a recovery; for enemies tell plus strike ≥ 1/3 s and end
  pose ≥ 1/6 s; smear the fast part. Check: wind-up, hit and recovery
  tell apart from stills.
- **Powered ragdoll hit chain** (rung 5; G64). Hit-stop scaled by
  weight, a flinch along the blow, knockback with a speed the legs are
  told, then a ragdoll whose motors chase the animated pose.
  `three/addons/physics/RapierPhysics.js` with bodies synced to bones
  each frame. Cost: medium CPU; two or three on the phone (estimate).
- **Motion matching, clip-free** (rung 4; G59). A trajectory predicted
  by a spring on the stick, a few parametric gait poses scored against
  it, inertial transitions between them, a switch cost against
  jitter. Cost: a few thousand candidates is a cheap CPU search.
- **Faces in motion** (rung 6; F52). Visemes from text timing on jaw and
  corner bones or `morphTargetInfluences`; blinks and saccades on timers
  (the industrial town room already has the gaze, 8.1). Cost: cheap.
- **Crowds and animation LOD** (rung 6; F58). `SkinnedMesh` with
  `Skeleton.computeBoneTexture()`; instanced skinning
  (`webgpu_skinning_instancing_individual`, `WebGPURenderer` only);
  far bodies update their pose every few frames, hidden ones keep
  their clock. Cost: bound by skinning (estimate).
- **Response** (G67). A press shows within three frames; queue the
  next attack in the last frames of this one; even frame times (a
  steady 60 reads better than an uneven 70). Check: a capture of input
  and screen, under 50 ms press to first changed frame, no frame over
  20 ms in a five-minute walk.
- **A motion board** (process, but it decides everything above):
  strips, not stills, in front of the critic: walk, run, start-stop,
  a fight, a hit, the idle for five seconds, with 8.2's slide number
  in each header. The Western room's `tools/look/strip.mjs` is the tool.
- **Source**: `reference/max-ladders.md` §13;
  `reference/procedural-authoring.md` §7;
  `reference/threejs-ecosystem.md` §2.17, §3.8.

## 9. Effects and camera

What a fight looks like and where the lens stands. Both rooms did little
here: two techniques are proven (a hit drawn as a rim, one warning per
spot), the particle port only made particles draw again, and the
camera's biggest win was moving the spawn point. Effects score stayed at
6 in the Western room's re-review: "Hits on flesh and tin are small
sparks with little weight". Most of the top rungs are untried.

### 9.1 A hit drawn as a hot rim, not a white body

- **Look**: the struck body lights from its silhouette inward and
  keeps its shape and colour; no flat white cut-out for a frame.
- **API**: a fresnel term in the lit material's `emissiveNode`,
  `pow(1 - dot(normalView, positionViewDirection), k)`, mixed in by a
  `uniform` the game writes per hit; on the WebGL path, the same in an
  `onBeforeCompile` patch on `outgoingLight`.
- **Code** (the Western room `src/base/mat.ts:179`, `:249`, `55cc218`):

```ts
uFlashCol: uniform(new THREE.Color(3, 1.9, 1.1)),
// ...
// A blow lights the struck body from its edge inward: white-hot at the
// silhouette, a warm lift across the middle. Flashed whole it was a white
// paper cut-out for a frame.
const edge = pow(float(1).sub(max(dot(normalView,
  positionViewDirection), 0)), 2.6);
m.emissiveNode = mix(glow, u.uFlashCol.mul(edge.mul(0.9).add(0.015)),
  u.uFlash);
```

  The WebGL form, in the industrial town room since before its remaster
  (`src/gfx/models.ts:194`, `f565b75`, from `b819a5c`):

```glsl
// a hit lights the rim and lifts the model; it never whites it out
float hitRim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0);
outgoingLight = mix(outgoingLight,
  outgoingLight * 1.3 + uFlash.rgb * (0.04 + 0.8 * hitRim), uFlash.a);
```

- **Values**:

| | the Western room | the industrial town room |
|---|---|---|
| Rim power | 2.6 | 3.0 |
| Rim gain | 0.9 | 0.8 |
| Across the middle | 0.015 | 0.04, and the body ×1.3 |
| Colour | (3, 1.9, 1.1), amber over 1 | per state (9.5) |

  the Western room's old lit material flashed (3, 2.6, 2.2), near white
  (`src/render/lit.ts:61`).
- **Cost**: none; one term in a material that is already drawn.
- **Status**: proven (the Western room `576bd06`, `942f841`; R1's "The
  player's hit flash turns the whole drifter into a flat white
  silhouette" is gone from R2). The industrial town room's rim was not
  judged by its remaster.
- **Trap**: the first rim (`576bd06`) kept a lift over the whole body,
  and a pale coat still went to "white paper": a pale albedo has no
  room above its own colour. Keep the middle near zero. play3 17 saw
  phone frames wash pale through one fight and guessed "a hit flash
  or a knocked-down tint that holds for seconds, added to bloom":
  keep the flash short and under the bloom threshold (law 9).
- **Source**: `reference/max-ladders.md` §14.

### 9.2 Points on WebGPU: an instanced quad twin

- **Look**: dust, sparks and glows draw at their size again on
  `WebGPURenderer`; dust reads as small faceted puffs in the ground's
  light, glows as hot cores, not as pale coins or dark discs.
- **API**: `THREE.InstancedBufferGeometry` (one quad) whose instanced
  attributes are `InstancedBufferAttribute`s over the `Points`
  cloud's own arrays; `NodeMaterial` with a `vertexNode` that sizes
  the quad in pixels; `CustomBlending` with premultiplied factors;
  an `mrtNode` that writes the dust's coverage as the GTAO veil.
- **Code** (the Western room `src/base/ports.ts:255`, `55cc218`):

```ts
const g = new THREE.InstancedBufferGeometry();
g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(
  [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
g.setIndex([0, 1, 2, 0, 2, 3]);
const mk = (name, size) => {   // the very buffers the game writes
  const a = new THREE.InstancedBufferAttribute(src.attributes[name].array, size);
  a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('i' + name, a);
  return a;
};
m.vertexNode = Fn(() => {
  const mv = cameraViewMatrix.mul(vec4(iPos, 1));
  const px = iSize.mul(scale).div(max(mv.z.negate(), 0.05)).min(420);
  const clip = cameraProjectionMatrix.mul(mv);
  return vec4(clip.xy.add(corner.mul(px).div(screenSize).mul(clip.w)),
    clip.z, clip.w);
})();
// a puff is a cut stone of dust, not a coin: five to seven sides
const seg = float(Math.PI * 2).div(floor(seed.mul(3)).add(5));
const ang = atan(corner.y, corner.x).add(seed.mul(40)).add(Math.PI * 8);
const reach = cos(seg.mul(0.5)).div(cos(ang.sub(floor(ang.div(seg))
  .add(0.5).mul(seg))));
// premultiplied: alpha is coverage, negative alpha marks additive glow
m.blending = THREE.CustomBlending;
m.blendSrc = THREE.OneFactor;
m.blendDst = THREE.OneMinusSrcAlphaFactor;
```

- **Values**: quad capped at 420 px; fades in between 0.5 and 1.6 m
  from the lens; dust 5 to 7 sides, lit 0.62 at its foot to 1.06 at
  its top, its colour 75% toward the ground's hue, times the effects'
  light ×0.7 (never brighter than sunlit sand); a glow (alpha below 0)
  is round, `(1 - r²)³`, and writes no veil. In the MRT:
  `normal: vec4(0, 0, 0, veil)`, `velocity: vec4(0)` (`ports.ts:309`).
- **Cost**: one instanced draw per cloud (from the code); not timed.
- **Status**: proven as a port: without it every particle is one pixel.
  Unproven as a look (the Western room `223f12b`, `84e7c1d`: NEUTRAL; R2
  effects stayed 6).
- **Trap**: the base's `adopt()` finds new `Points` only every 20
  frames (`src/base/gfx.ts:456`), so a cloud added mid-play shows
  nothing for up to 20 frames (inference). Without the veil and the
  MRT blend mode (1.7), GTAO drew each puff as a dark disc. Particles
  write zero velocity, so TRAA and any motion blur treat them as
  still.
- **Source**: `reference/max-ladders.md` §14 rung 1;
  `reference/threejs-ecosystem.md` §2.15.

### 9.3 One warning per spot

- **Look**: two enemies that leap at one spot show one ring at the
  normal red, not one ring at twice the red.
- **API**: none in three; a check in the code that packs the rings
  into one instanced draw.
- **Code** (the industrial town room `src/gfx/vfx/ground.ts:167`,
  `f565b75`):

```ts
// Two warnings for one spot are one warning. Two marks drawn on the same
// ground were one ring at twice the red. The later one is folded into the
// first, which shows whichever of them is nearer to landing.
if (t.u.uShape.value === 0) {
  let twin = -1;
  for (let k = 0; k < n && twin < 0; k++) {
    const p = k * 4;
    if (B[p + 2] === 0 && C[p + 1] === t.u.uInner.value
      && Math.abs(A[p] - m.position.x) < 0.5
      && Math.abs(A[p + 2] - m.position.z) < 0.5
      && Math.abs(B[p] - m.scale.x) < 0.15 * m.scale.x) twin = p;
  }
  if (twin >= 0) {
    B[twin + 3] = Math.max(B[twin + 3], t.u.uT.value);
    C[twin + 2] = Math.max(C[twin + 2], t.u.uFade.value);
    continue;
  }
}
```

- **Values**: same shape and inner radius, centres within 0.5 m,
  scale within 15%; keep the later timer and the stronger fade.
- **Cost**: fewer instances, no new draw.
- **Status**: proven for what it fixes (the industrial town room
  `a4d59dd`, Exp 95 "Yes": "fill is half as heavy"). The ring stayed on
  the critic's list (R37, R38: "the ring easier to see than the fight"),
  and the golden 08 pair still shows it dominant.
- **Trap**: additive overlays stack silently; it was found only by
  reading the live warning list. Dedupe when you pack. A warning
  brighter than the fight fails the old H68 check; 9.6 lists the
  attempt to mark the attacker instead.
- **Source**: the old manual's H68 (one telegraph grammar).

### 9.4 A screen-door mask for posts before the lens

- **Look**: a hitching post or a pole between the lens and the hero
  drops out of the picture on a fine dither; its shadow stays.
- **API**: `maskNode` on the lit material, from a world-space test
  against two `uniform`s the camera writes each frame (lens and the
  hero's chest), on an interleaved-gradient dither of
  `screenCoordinate`. Use it where the blocker cannot be faded by
  opacity, because it is merged into one draw with its cell (1.4).
- **Code** (the Western room `src/base/mat.ts:151`,
  `src/game/lens.ts:126`, `55cc218`):

```ts
const lensMask = () => {
  const g4 = attribute('grain', 'vec4');   // w > 0: this vertex is timber
  const eye = air.lensAt.xyz;
  const to = air.lensTo.sub(eye);
  const len = max(length(to), 1e-3);
  const dir = to.div(len);
  const rel = positionWorld.sub(eye);
  const t = dot(rel, dir);
  const across = length(rel.sub(dir.mul(t)));
  const between = smoothstep(-0.2, 0.1, t).mul(float(1)
    .sub(smoothstep(len.sub(0.9), len.sub(0.45), t)));
  const onLine = float(1).sub(smoothstep(0.45, 0.8, across)).mul(between);
  const atLens = float(1).sub(smoothstep(0.5, 1.0, length(rel)));
  const gone = max(onLine, atLens).mul(max(g4.w, 0)).mul(air.lensAt.w);
  const door = fract(fract(dot(screenCoordinate.xy,
    vec2(0.06711056, 0.00583715))).mul(52.9829189));
  return gone.mul(1.02).lessThanEqual(door);
};
// the camera, each frame: lens, on/off, and the midpoint of hips and head
atmo.uLensAt.value.set(lens.x, lens.y, lens.z, on ? 1 : 0);
atmo.uLensTo.value.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
```

- **Values**: gone within 0.45 m of the lens-to-chest line, back by
  0.8 m; the band ends 0.9 to 0.45 m before the chest; anything
  within 0.5 to 1.0 m of the lens goes too. Timber only: a wall with
  a hole in it shows the empty inside of the house.
- **Cost**: not measured; a few ALU ops per timber fragment, no draw.
- **Status**: unproven (the Western room `d82f476`, NEUTRAL). play3 8
  still: "poles, bushes and townsfolk stand between lens and hero in
  about 16 of 410 desktop frames". It masks only timber in merged cells;
  R2's composition rise 5 → 6 was mostly golden framing.
- **Trap**: plants and people need their own fade (the Western room
  fades separate plants in `lens.ts`, not judged); a mask keyed on one
  material's attribute misses everything else on the line. The shadow
  pass must not use the mask.
- **Source**: `reference/max-ladders.md` §17 rung 1.

### 9.5 A composed first frame

- **Look**: the first frame of a new game is a hero frame: a street
  with a vanishing point, a landmark, a person at 10 m, sun on the
  ground.
- **API**: none; a spawn constant and a camera snap.
- **Code** (the industrial town room `src/world/layout.ts:33`,
  `src/game.ts:189`, `f565b75`):

```ts
/** where a new game opens: on the street west of the square in the
 * morning sun, the clock tower and its arch ahead and the first quest
 * giver ten metres off (the hero comes back to SPAWN after that) */
export const ARRIVAL = { x: -30, z: 6, yaw: -Math.PI / 2 };
// game.ts
const at = fresh ? { x: ARRIVAL.x, y: this.terrain.h(ARRIVAL.x, ARRIVAL.z),
  z: ARRIVAL.z, yaw: ARRIVAL.yaw } : this.resolvePos(/* the save */);
this.player.teleport(at.x, at.y + 0.1, at.z, at.yaw);
this.cameraRig.snap(this.player.yaw + Math.PI, 0.16);
```

- **Values**: the spawn moved 22 m west, off the fountain in a
  building's shadow; yaw down the street axis; a quest giver at 10 m
  as the mid-ground figure.
- **Cost**: none.
- **Status**: proven (the industrial town room `058c015`, Exp 9;
  LOOK.md: "the largest single move on a hero frame so far"; R3's look
  score names "C/arrival.png" as a first-frame wow; golden
  `02-first-frame-d`).
- **Trap**: none; the cheapest win of the run. Shoot the hero frame
  first and move the camera before touching a shader. Dress what the
  frame holds: the industrial town room's vault walls stood outside a
  phone's frame, so the frame showed the mirror (the industrial town
  room ledger L41).
- **Source**: the old manual's I78; `reference/max-ladders.md` §17
  rung 4.

### 9.6 Failed or unproven here

- **The attacker carries the warning's red** (old H68, the industrial
  town room `72575f7`, Exp 108): a mob in wind-up with a telegraph sets
  its rig materials' flash to the telegraph red `0xff2a1a`, 0.3 + 0.4 ×
  charge, drawn by 9.1's rim (`src/systems/mobs.ts:654`). Unproven: "No
  critic has seen this". It shares the hit-flash channel, so a stronger
  hit flash wins over it, and broken, burn, shock and jam states come
  before it in the chain (`mobs.ts:647`).
- **Duel camera leans for one or two opponents** (old I75, the
  industrial town room `0e60607`, Exp 32): `meleeDuel` now holds for
  `inCombat` 1 to 2 with a sword or spear (`src/game.ts:490`); past two
  the camera pulls back ×1.12. Unproven: the mite clears the hero's
  shoulder, but R3 still names "the first fight's auto-turn framed the
  Blast Wall while the attacker slipped behind the frame". Cause: a lean
  by enemy count knows nothing of where the threat is on screen. Frame
  on the threat's screen position.
- **A wink of light on each hit** (the Western room `e130fe4`): a 0.1 s
  point light from the lamp pool (2.7) at the blow, `0xffc37a` dealt,
  `0xff6a48` taken, reach 4.2 m (5.5 m big), intensity 1.6 (2.2)
  (`src/game/vfx.ts:672`). Kept, not in the ledger, never judged; R2
  effects stayed 6, "small sparks with little weight". A tenth of a
  second is likely too short to read in a still (inference).
- **Effect shapes** (old H69, the Western room `8ab0bf3`, `0a4b94d`,
  `2f9f1b0`, `e130fe4`, `554c8cc`, `2ee4cb7`): stars of tapered rays,
  a blade's arc as a fan of facets, a crescent, a muzzle flash as a
  cut star for two frames. Kept and unjudged; written as GLSL strings
  run through the port shim after the GLSL renderer was gone (1.6).
- **ShaderPort for effects** (the Western room entry 44): see 1.6. An
  effect the port does not match draws as nothing; watch
  `stat.unported`.

### 9.7 Untried here

- **A spring arm that respects walls** (old I74). Both rooms had one
  before their remasters, and neither remaster built on it or judged it:
  the Western room sweeps a ball through its plant grid and fades plants
  in the way (`src/game/lens.ts:111`); the industrial town room sweeps a
  sphere against colliders and the drawn world
  (`src/core/camera.ts:213`, `src/core/camocc.ts`) and dissolves what is
  within a metre of the lens (`src/game.ts:496`). API: a raycast, or
  three-mesh-bvh `shapecast`; the occluder dither of 9.4 for every
  blocker, not just timber. Rung 1 of `reference/max-ladders.md` §17.
  Cost: cheap. Check: orbit against a wall and inside the boss, zero
  frames inside geometry.
- **Shake as trauma, and hit-stop** (old I76). Both rooms already shake
  by trauma squared from smooth noise, mostly rotation (the Western room
  `src/game/camera.ts:350`, decay 1.5/s; the industrial town room
  `src/core/camera.ts:709`, decay 1.6/s, a player setting, the offset
  kept inside the swept ball). No critic judged them. Hit-stop, a few
  frames of frozen simulation on a heavy hit, is in neither room and is
  the reviewers' "hits with weight" ask (the Western room R2 G6). API:
  none in three; the game's own `dt`. Cost: free.
- **A real lens** (old I77). Depth of field:
  `dof(node, viewZ, focusDistance, focalLength, bokehScale)` from
  `three/addons/tsl/display/DepthOfFieldNode.js` (after Doom 2016),
  `viewZ` from `scenePass.getViewZNode()`; on WebGL, `BokehPass`. Motion
  blur: `motionBlur(input, velocity, numSamples = 16)` from
  `MotionBlur.js`; the Western room's desktop MRT already writes
  `velocity` for TRAA (`src/base/gfx.ts:156`). Flare and dirt:
  `lensflare(node, params)` from `LensflareNode.js`,
  `lensDirt(texture, dirt, intensity)` from `lensDirt.js`. Rungs 2 and 3
  of §17. Cost: DoF medium to heavy, motion blur medium (estimates);
  phone: dialogue, photo mode and directed moments only. The industrial
  town room's cheapest ask: a dialogue-only DoF, since golden 05 shows a
  fully sharp market behind Odell.
- **Particles at the top rung** (old H70). Soft edges at geometry:
  `softParticles({ opacity, distance, contrast })` from
  `three/addons/tsl/utils/SoftParticles.js`. GPU simulation:
  `instancedArray(count, type)` with `.compute()` (WebGPU backend
  only; `GPUComputationRenderer` on WebGL). Six-way lit smoke: two
  RGBA maps dotted with the light direction. Rungs 1 to 2 of §14.
  Cost: medium; phone in the low thousands (estimate).
- **Heat, glass and shock** (old H71). Refraction from offset reads
  of the frame behind: `viewportSharedTexture()` in TSL; on WebGL,
  `Refractor` or `MeshPhysicalMaterial.transmission`. Rung 3 of §14.
  Cost: cheap. Fails as visible distortion edges. Check: a fire bends
  the wall behind it.
- **Light-emitting effects at scale** (old H69, rung 4 of §14): a
  spell or blast as a short real light that lasts long enough to see,
  through `ClusteredLighting` on desktop and one light per effect on
  the phone; smoke as density in a froxel fog. 9.6 has the only try.
- **The world answers** (old H72). Pooled marks with `DecalGeometry`; a
  camera-centred interaction texture (ping-pong render targets) read by
  grass, sand and water; `ConvexObjectBreaker` with Rapier for
  breakables. Rungs 1 and 2 of §18. Cost: cheap for marks and the map;
  medium for breakables. The Western room's hits leave a scuff and
  bullets a hole (`e130fe4`), unjudged. Check: a fight leaves marks you
  can see after it ends.
- **Sound that follows the picture** (old H73). Both rooms synthesise
  their sound in code (the Western room `src/audio/`, the industrial
  town room `src/core/audio/`); neither remaster touched or judged it.
  API: Web Audio; three's `PositionalAudio` for placed sources. Check by
  log: every hit, step and spell has a sound event within one frame of
  it.
- **Directed moments and a film** (old I78 beyond 9.5): rails on
  `CatmullRomCurve3`, eased moves, letterbox, a keyed film mode with a
  lens and exposure per shot. Rung 4 of §17. Cost: free.
- **Source**: `reference/max-ladders.md` §14, §17, §18;
  `reference/threejs-ecosystem.md` §2.7, §2.8, §2.15.

## 10. The image and the HUD

The last passes of the frame: anti-aliasing, tone map and grade,
exposure, bloom, grain, sharpening, then the loading screen and the HUD.
The Western room wrote its whole image chain in TSL during the run; The
industrial town room's GLSL chain was already in place and the run never
changed it (`git diff 0386cf2 f565b75 -- src/gfx/renderer.ts` is empty),
yet its ledger credits it, with the lamp bake and wet streaks, for the
two frames every critic called best. Build this chain once, early, and
tune the world under it, not the other way round.

### 10.1 Edges: TRAA on desktop, MSAA 4 plus FXAA in tones on the phone

- **Look**: edges that do not crawl on the desktop; sunlit outlines on
  the phone without a one-pixel staircase.
- **API**: `traa(beauty, depth, velocity, camera)` from
  `three/addons/tsl/display/TRAANode.js`, fed by a `velocity` target in
  the scene pass's `mrt()`; it needs MSAA off. On the phone,
  `pass(scene, camera, { samples: 4 })`, then `fxaa()` from
  `FXAANode.js` on the graded picture. On the WebGL path,
  `WebGLRenderTarget({ samples })` (the industrial town room: 4 on high
  and ultra, 2 on the phone's medium tier, 0 on low); no maintained
  motion-vector TAA exists there.
- **Code** (the Western room `src/base/gfx.ts:187`, `:258`, `55cc218`):

```ts
// desktop: one scene pass writes colour, normal and velocity
if (!q.has('notraa')) hdr = traa(hdr, depth,
  scenePass.getTextureNode('velocity'), camera);
// phone: MSAA resolves in light, where a sunlit coat against a shaded
// wall is ten to one, so every edge lands on the bright side. Go over
// the finished picture once more, in tones.
if (tier.screen === 'none') {
  const toned = graded(0);                    // grade with no grain
  const smooth = fxaa(vec4(pow(toned.rgb, vec3(1 / 2.2)), 1));
  // grain goes on after: laid on before, every speck is an edge
  const out = pow(max(smooth.rgb, 0), vec3(2.2));
  pipeline.outputNode = vec4(max(out.add(grain(out)), 0), 1);
} else pipeline.outputNode = graded(1);
```

  (`grain(out)` stands for the room's inline grain of 10.6.)
- **Values**: desktop TRAA on the one-pass MRT (`49e57ea`); phone
  4 samples, FXAA in gamma 2.2, grain after it.
- **Cost**: not measured.
- **Status** (old K84): proven. The phone's FXAA pass (`444c023`)
  removed r7 fault 20 "Stair-step edges on the phone"; r8 names no
  stair-steps. The sample count had been 4 all along. Desktop TRAA has
  run since `49e57ea`; the ledger records no desktop edge fault.
- **Trap**: MSAA averages linear HDR, so more samples do not fix
  high-contrast edges; a pass in display tones does. GTAO's temporal
  filter rides on TRAA: the room sets `occ.useTemporalFiltering` from
  the same switch as `traa()`, so turning one off turns off both.
  There is no 2× MSAA on WebGPU; use 4.
- **Source**: `reference/max-ladders.md` §15;
  `reference/threejs-ecosystem.md` §2.1.

### 10.2 A hue-preserving tone map, contrast by luma in the darks

- **Look**: warm light keeps its hue to the top; shade stays its
  painted red-brown, not magenta; each frame has a brightest point.
- **API**: tone mapping off on the renderer
  (`renderer.toneMapping = THREE.NoToneMapping`) and one TSL `Fn` as the
  `RenderPipeline`'s `outputNode`, reading the scene pass, the bloom
  and the shafts in linear.
- **Code** (the Western room `src/base/gfx.ts:91`, `:214-240`,
  `55cc218`):

```ts
const filmic = (x) => clamp(x.mul(x.mul(2.51).add(0.03))
  .div(x.mul(x.mul(2.43).add(0.59)).add(0.14)), 0, 1);  // ACES fit
const LUMA = vec3(0.2126, 0.7152, 0.0722);
const col = lin.mul(u.exposure.mul(0.58)).toVar();
// tone map with hue kept: map the peak channel, scale the others
const peak = max(col.r, max(col.g, col.b));
col.assign(mix(filmic(col),
  col.mul(filmic(peak).div(max(peak, 1e-4))), 0.55));
const l = dot(col, LUMA);
col.assign(mix(vec3(l), col, 1.1));                          // saturation
col.addAssign(vec3(0.01, 0, 0.0225)
  .mul(float(1).sub(smoothstep(0, 0.35, l))));             // purple shade
col.mulAssign(mix(vec3(1), vec3(1.05, 1, 0.92),
  smoothstep(0.4, 1, l)));                                  // gold lights
// S-curve by channel in the lights (deep red rock), by luma in the darks
const byChannel = col.mul(col).mul(col.mul(-2).add(3));
const lc = dot(col, LUMA);
const byLight = col.mul(lc.mul(lc.mul(-2).add(3)));
const dark = float(1).sub(smoothstep(0.16, 0.42, lc));
col.assign(mix(col, mix(byChannel, byLight, dark), 0.5));
// the curve tops out near 0.9: carry the brightest tenth on to white
col.mulAssign(max(dot(col, LUMA).sub(0.66), 0).add(1));
```

- **Values**: exposure × 0.58 before the curve; 55% hue-kept, 45% per
  channel; saturation 1.1; shadow lift (0.01, 0, 0.0225) under luma
  0.35; highlight tint (1.05, 1, 0.92) from luma 0.4; contrast mix 0.5,
  by luma below 0.16 to 0.42; top lift from luma 0.66. Vignette
  `1 - r² × 0.75` after.
- **Cost**: one full-screen pass with bloom and shafts; not measured.
- **Status** (old K86): proven. The hue-kept curve came with the port
  (`e93e78c`). Luma contrast in the darks (`8ac66b7`) ended r5's
  "magenta, dark shade"; the top lift (`8b12828`) ended r7 fault 17
  "No brightest point": frame peaks rose from 0.85–0.93 to 0.89–0.97
  against the paintings' 0.95–1.0 (`LOOK` r7). Neither fault returned
  in r8.
- **Trap**: an S-curve per channel shifts hue in dark reds (green
  drops, blue stays: magenta). The top lift burns small pale things:
  a coin became a white disc and needed a dark milled edge
  (`42ef6ac`). r8 still reads Perdition's sun as "a flat pale disc"
  (lum 0.90 against the painting's 0.97): the very top is still
  short.
- **Source**: `reference/max-ladders.md` §16 rung 2;
  `reference/threejs-ecosystem.md` §2.9.

### 10.3 the industrial town room's chain: peak-channel ACES, pivot contrast, a toe

- **Look**: the same aims as 10.2 by another road, on the WebGL path:
  a warm lamp stays orange, not acid yellow; dark cloth and iron keep
  detail; shade sits on violet by day and navy at night, never black.
- **API**: `WebGLRenderer` with `toneMapping = NoToneMapping`; the
  scene into a `WebGLRenderTarget` (`HalfFloatType`, `samples` per
  tier, a `DepthTexture`); then full-screen `ShaderMaterial` passes on
  one big triangle: half-res obscurance, a 6-mip bloom (10.5), two
  quarter-res ray blurs (shafts are section 3), and one final pass
  that sharpens (10.7), shades, tone maps, grades, lifts and dithers.
- **Code** (the industrial town room `src/gfx/renderer.ts:217-255`,
  `f565b75`):

```glsl
float radiance = max(col.r, max(col.g, col.b));
col *= 1. - readObscurance(uv) * (1. - smoothstep(.55, 2.5, radiance));
col += texture2D(tBloom, uv).rgb * uBloom;
col *= uExposure;
// tone map on the brightest channel so warm light keeps its hue; eased
// toward per channel so a light source itself still burns to white
float m = max(col.r, max(col.g, col.b));
col = mix(col * (aces(vec3(m)).r / max(m, 1e-4)), aces(col),
          0.4 + 0.45 * smoothstep(2.5, 6.0, m));
float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
// pivot contrast around diffuse grey: an offset in linear RGB clips the
// separate channels of dark cloth and iron to zero
float grey = 0.18, value = clamp(l, 1e-5, 1.0 - 1e-5);
float odds = pow(value * (1.0 - grey) / ((1.0 - value) * grey), uContrast);
col *= (grey * odds / (1.0 - grey + grey * odds)) / value;
col *= mix(uShadowTint, uHighTint, smoothstep(0.0, 0.8, l)) * uTint;
col = linearToOutputTexel(vec4(max(col, 0.0), 1.0)).rgb;
// the toe: the darkest values sit on a coloured floor
float k = 1.0 - clamp(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
k *= k; col += uLift.rgb * (uLift.a * k * k);
```

  Between the tone map and the contrast, a vibrance term pushes lit,
  pale colour toward its own hue:
  `uVib * (1.0 - (mx - mn) / max(mx, 1e-3)) * smoothstep(0.02, 0.3, l)`,
  added to the saturation.
- **Values** (`src/world/environment.ts:46`, eased by night and
  interior each frame):

| Grade | Day | Night | Indoors |
|---|---|---|---|
| Toe rgb, height | .62 .66 .69, .045 | .30 .55 1.0, .10 | .42 .60 1.0, .09 |
| Saturation | 0.98 | 1.05 | as night |
| Vibrance | 0.09 | 0.30 | as night |
| Pivot contrast | 1.06 | 1.04 | as night |
| Shadow tint | .92 1.0 1.08 | .84 .96 1.16 | by hour |
| Highlight tint | 1.05 1.0 .93 | 1.0 1.0 1.04 | by hour |
| Exposure gain | 1.1 | 0.9 | as night |

  Per-channel share of the tone map 0.4, rising to 0.85 as the peak
  goes from 2.5 to 6. Obscurance fades out of pixels brighter than
  0.55 to 2.5, out to 48 m, at most 0.56; 7, 9 or 12 taps by tier.
  Vignette 0.42.
- **Cost**: not measured; the room has no frame-rate number for any
  pass.
- **Status** (old K86): kept, not built or isolated by the run. The
  ledger credits the chain, with the lamp bake and the wet streaks, for
  the town gate at night and the storm beacon, the two frames all 38
  critics called best (inference in the ledger: light made the best
  screenshots). Both rooms reached the same tone map on their own: a
  peak-channel curve mixed about half and half with the per-channel one.
- **Trap**: the toe goes on after output encoding, so its numbers are
  display values. A shader falloff on an emitter above 1.0 vanishes once
  the tone map clips it: scale the falloff with luminance, or apply it
  after exposure (the industrial town room L11, the drum glass).
- **Source**: `reference/max-ladders.md` §16 rung 2; the industrial town
  room's ledger, §0 piece 4.

### 10.4 Exposure: a light meter underground, a constant per key outdoors

- **Look**: a mine lit by a few lamps reads without making the lamps
  floodlights; a sunlit mesa top is not cream.
- **API**: a 16×9 `THREE.RenderTarget` drawn from the scene pass's
  `output` texture by a `THREE.QuadMesh` with a `NodeMaterial`, read
  back with `renderer.readRenderTargetPixelsAsync`; the result drives a
  `uniform` the grade multiplies by. The industrial town room's
  alternative: a constant per key, set each frame from the environment.
- **Code** (the Western room `src/base/gfx.ts:404-474`, `55cc218`):

```ts
// meter, every 8th frame: mean log luma of 16 taps per cell, 16x9 cells
for (let i = 0; i < 16; i++) {
  const o = vec2(((i % 4) - 1.5) / 4 / 16, (Math.floor(i / 4) - 1.5) / 4 / 9);
  sum = sum.add(log2(max(dot(src.sample(screenUV.add(o)).rgb,
    vec3(0.3, 0.5, 0.2)), 0.002)));
}
m.outputNode = vec4(vec3(sum.div(16).div(16).add(0.6)), 1);
// CPU: the middle cells count double; seen = 2^mean,
// seenTop = 2^(mean of the brightest eighth of cells)
const dark = 1 - smoothstep(skyAtPoint(camera.position), 0.02, 0.3);
const open = seen > 0 ? clamp(Math.min(0.16 / (seen * fx.exposure),
  0.24 / (seenTop * fx.exposure)), 0.65, 1.7) : 1.6;
// under the sky: stop down for a frame of sunlit sand, never in a storm
const day = seen > 0 ? 1 - (1 - clamp(0.42 / (seen * fx.exposure),
  0.66, 1)) * (1 - Math.min(1, air.dust.value * 2)) : 1;
eye += ((1 + dark * (open - 1)) * (1 + (1 - dark) * (day - 1)) - eye)
  * Math.min(1, dt * 1.5);
u.exposure.value = fx.exposure * eye;
```

- **Values**: the Western room underground key 0.16, bright-end key
  0.24, eye 0.65 to 1.7, weighted by baked sky visibility at the camera
  (section 2.6); outdoors key 0.42, stopping down to 0.66 at most; eases
  over about 0.7 s; unmetered start 1.6. The industrial town room:
  `k.exposure × lerp(1.1, 0.9, night)`, lerped to an interior's own
  exposure inside (`src/world/environment.ts:558`).
- **Cost**: a 16×9 draw and an async readback every 8 frames; not
  timed.
- **Status** (old K85): unproven. It helped the caves (`fc088c5`,
  `a1a8b1b`): the Hollow frame lum 0.261 to 0.298 against the painting's
  0.297; the day stop-down (`72486bd`) answered r6's "sunlit ground too
  bright". But three later faults point at it: play3 13 "Fitch is blown
  out" (head and shirt near white), play3 17 "Whole frames wash pale in
  the phone rustler fight", and r8 18's Long Drop at saturation 0.618
  against 0.461 ("the auto exposure may be why"). The industrial town
  room's constant was never judged; its ledger lists exposure with the
  image work never tried.
- **Trap**: a meter that sees only a mean and a top eighth cannot tell
  a white shirt in a close-up from a bright scene. Clamp exposure for
  talk shots, or meter on the face (inference in the ledger). The
  unmetered start at 1.6 is one candidate for play3 20's light pop
  between title and load (inference).
- **Source**: `reference/max-ladders.md` §16 rung 1.

### 10.5 Bloom tight and high: only emitters glow

- **Look**: a lantern is a lantern with panes, not a yellow blob in a
  cloud; sunlit walls do not glow.
- **API**: `bloom(input, strength, radius, threshold)` from
  `three/addons/tsl/display/BloomNode.js` (5 mips, `_nMips`), added in
  linear before exposure and the tone map. On the WebGL path, a
  hand-made mip chain (the industrial town room) or `UnrealBloomPass`.
- **Code** (the Western room `src/base/gfx.ts:190`, `:215`; the
  industrial town room `src/gfx/renderer.ts:122-131`, `:358-366`):

```ts
// the Western room: reads the TRAA-resolved picture
const glow = bloom(hdr, 0.22, 0.7, 1.15);
const lin = hdr.rgb.add(glow.rgb.mul(u.bloom.div(0.8))).toVar();
```

```glsl
// the industrial town room prefilter: 4-tap average, clamped, soft knee at 1.0
c = min(c * 0.25, vec3(10.0));
float br = max(c.r, max(c.g, c.b));
float knee = 0.5, th = 1.0;
float soft = clamp(br - th + knee, 0.0, 2.0 * knee);
soft = soft * soft / (4.0 * knee + 1e-4);
gl_FragColor = vec4(c * max(soft, br - th) / max(br, 1e-4), 1.0);
// upsample, additive into the next larger mip: each wider octave adds
// less, so a glow hugs its source instead of fogging the frame
mUp.uniforms.uGain.value = post.bloomSpread;            // 0.49
```

- **Values**: the Western room strength 0.22, radius 0.7, threshold
  1.15, game gain `fx.bloom` 0.8 (÷ 0.8, so ×1). The industrial town
  room 6 mips from half resolution, threshold 1.0 with knee 0.5, input
  clamped at 10, spread 0.49 per octave, strength 0.32.
- **Cost**: not measured in either room.
- **Status** (old K87): proven (the Western room, in since `e93e78c`):
  `golden/hollow-d` went from glow clouds to lanterns with panes, Hollow
  detail 1.60 to 2.84, saturated yellow 1.14% to 0.25% with entry 36's
  emitter colours; R1's G3 "sunlit storefronts bloom to uniform gold" is
  not in R2. The lantern colour fix did as much in the Hollow as the
  bloom. The industrial town room's bloom: kept, not isolated.
- **Trap**: bloom needs bounded emitters. Lantern glass at
  (6.5, 3.4, 1.0) clipped to pure saturated yellow, at
  (3.15, 2.3, 2.0) it read white; through the hue-kept curve aim for
  the painted ratio, about R:G:B 3 : 2 : 1 (section 4). The old manual's
  lens bloom (no threshold, a few percent, five or six levels) was
  never tried; `LOOK` still marks K87 "Part: still has a threshold".
- **Source**: `reference/max-ladders.md` §16 rung 4;
  `reference/threejs-ecosystem.md` §2.7.

### 10.6 Grain and dither scaled by brightness

- **Look**: no banding in dark skies, fog and caves, and no speckle
  on mine floors.
- **API**: a hash of `screenCoordinate` and time in the output node;
  on the WebGL path, `gl_FragCoord` in the final pass.
- **Code** (the Western room `src/base/gfx.ts:247-249`; the industrial
  town room `src/gfx/renderer.ts:256-258`):

```ts
const g = fract(sin(dot(screenCoordinate.xy.add(fract(air.time).mul(61)),
  vec2(12.9898, 78.233))).mul(43758.5453));
// enough to break banding in the dark; more only where it is hidden
col.addAssign(g.sub(0.5)
  .mul(dot(col, vec3(0.3, 0.5, 0.2)).mul(0.012).add(0.005)).mul(grain));
```

```glsl
// the industrial town room: a plain dither after output encoding
float n = fract(sin(dot(gl_FragCoord.xy + uTime * 60.0,
                        vec2(12.9898, 78.233))) * 43758.5453);
col += (n - 0.5) / 255.0 * 1.5;
```

- **Values**: the Western room amplitude `luma × 0.012 + 0.005` in
  linear, a new pattern each frame; on the phone after FXAA. The
  industrial town room ±0.75 of an 8-bit step in display values.
- **Cost**: a few instructions in a pass already run.
- **Status** (old K86): proven (the Western room): r6 holding up, "The
  skies are smooth, with no banding". `ab6cb8e` cut it to a third in the
  dark after it read as speckle.
- **Trap**: constant-amplitude grain is visible noise in the darks.
  Grain before FXAA makes every speck an edge (10.1).
- **Source**: `reference/max-ladders.md` §16 rung 4.

### 10.7 Contrast-adaptive sharpening, scaled by the canvas stretch

- **Look**: crisp texture after MSAA and a lowered render scale, with
  no halo on emitters.
- **API**: on `WebGPURenderer`, `sharpen()` from `SharpenNode.js`
  (untried there). The industrial town room wrote AMD's CAS into its
  final GLSL pass, on the scene colour before bloom.
- **Code** (the industrial town room `src/gfx/renderer.ts:190-201`,
  `:404-406`, `f565b75`):

```glsl
// a reversible tone map so the weights see what the eye sees
vec3 sEnc(vec3 c) { c *= uExposure; return sqrt(c / (1.0 + max(c.r, max(c.g, c.b)))); }
vec3 sharpen(vec3 c0) {
  vec3 e = sEnc(c0);   // b, h, d, f: sEnc of the four neighbours
  vec3 mn = min(e, min(min(b, h), min(d, f)));
  vec3 mx = max(e, max(max(b, h), max(d, f)));
  vec3 w = sqrt(clamp(min(mn, 1.0 - mx) / max(mx, 1e-4), 0.0, 1.0))
         * (-1.0 / mix(8.0, 5.0, uSharp));
  // never past the local range: no pixel overshoots into a halo
  vec3 s = min(clamp((e + (b + h + d + f) * w) / (1.0 + 4.0 * w), mn, mx), 0.999);
  s *= s;
  return s / (1.0 - max(s.r, max(s.g, s.b))) / max(uExposure, 1e-4);
}
```

```ts
// the more the browser stretches the canvas, the more it needs
const stretch = (window.devicePixelRatio || 1) / Math.max(this.pixelRatio, 0.01);
u.uSharp.value = q.sharpen * (0.5 + 0.5 * clamp(stretch - 1, 0, 1));
```

- **Values**: strength 1 on low and medium (the phone), 0.7 high, 0.5
  ultra, halved at native size. Skipped while the speed blur or
  chromatic split is on. The industrial town room pairs it with dynamic
  resolution (`Renderer.tickPerf`): over 45 frames, above 1/50 s the
  scale × 0.9, below 1/58 s × 1.06, clamped 0.55 to 1, at most every 1.5
  s; Auto drops a tier if 0.55 cannot hold for ten seconds
  (`src/core/autotier.ts`).
- **Cost**: four extra taps in the final pass; not measured.
- **Status** (old K84): kept, never isolated (it predates the run). R3
  G2 saw a bench in the scope view become "a screen of dithered
  texture"; the ledger reads that as texture aliasing that TAA would
  settle (inference), which sharpening cannot fix.
- **Trap**: sharpen in a tone-mapped space and clamp to the local
  range, or every HDR emitter gets a dark ring.
- **Source**: `reference/max-ladders.md` §15 rung 4.

### 10.8 The loading screen is a game frame

- **Look**: the first thing the player sees is a promise the renderer
  keeps.
- **API**: none in three: a capture of the running game as the loading
  background, one for landscape and one for portrait, behind a dark
  gradient for the type.
- **Code** (the industrial town room `src/ui/loading.css:6-11`,
  `f565b75`):

```css
#boot.ld { --ld-landscape: url("/ui/loading-square.webp");
  background: linear-gradient(180deg, rgba(15,21,22,.52), rgba(10,15,18,.86)),
    var(--ld-landscape) center / cover #1b1f26; }
@media (max-aspect-ratio: 3/4) {
  #boot.ld { --ld-landscape: url("/ui/loading-square-portrait.webp"); }
}
```

- **Values**: a 227 KB landscape and a 178 KB portrait `webp`.
- **Cost**: none.
- **Status** (old J83): proven (the industrial town room `c7fe437`): R2
  G1 "the loading screen's painted background reads like AI concept
  art"; R3 does not name it.
- **Trap**: a painted promise the renderer cannot keep reads as a
  downgrade the moment the game starts. Re-shoot the capture when the
  look changes. The Western room's play3 20, "The light pops between
  title and load", has no known cause.
- **Source**: `reference/max-ladders.md` §19 rung 4.

### 10.9 Live look dials, then baked

- **Look**: none of its own; it lets a shot be re-taken with new
  numbers without a rebuild.
- **API**: none in three: numbers read from the URL at module load and
  passed into the TSL graph as constants.
- **Code** (the Western room `src/base/air.ts:19-20` at `7529fb3^`):

```ts
// a look dial read from the URL while tuning (?k=exposure:0.8,fog:0.7),
// else its default; a dial that has found its value is baked and deleted
const dials = new Map((new URLSearchParams(location.search).get('k') ?? '')
  .split(',').filter(Boolean).map((p) => p.split(':') as [string, string]));
export const dial = (name: string, d: number): number =>
  (dials.has(name) ? Number(dials.get(name)) : d);
// in use: const col = lin.mul(u.exposure.mul(dial('exposure', 0.58)));
```

- **Values**: the dials at the bake: `exposure` 0.58, `sat` 1.1,
  `contrast` 0.5, `peak` 1, `god` 0.7, `key` 0.16, `keytop` 0.24,
  plus sky, fog, cloud-shade and cloud dials in `air.ts`.
- **Cost**: none at runtime; a dial is a constant in the shader.
- **Status** (old A4): proven as a tool. `7529fb3` baked every dial and
  deleted the mechanism; the four frames shot before and after the bake
  differ by 0.5 to 1.4% (`LOOK` r8).
- **Trap**: `src/base/` is `// @ts-nocheck`, so a missing TSL import
  or a duplicate `const` passes `tsc` and fails in the browser. Bake
  the dials before the room ships, or the picture answers to the
  address bar.

### 10.10 Failed or unproven here

- **Auto exposure from the frame** (old K85, the Western room):
  unproven. It fixed the caves and is suspected in three blown or washed
  frames (10.4). Cause: a whole-frame mean and top-eighth meter cannot
  tell a bright subject from a bright scene.
- **The very top of the range** (old K86, the Western room): the top
  lift gave every frame a brightest point, but r8 still measures
  Perdition's sun at 0.90 against 0.97. Cause: the curve tops out near
  0.9 and the lift only scales what is there.
- **Grain at constant amplitude** (the Western room, before `ab6cb8e`):
  read as speckle in the dark. Cause: noise of fixed size against small
  values.

### 10.11 Untried here

- **A quiet HUD** (old J79): bars fade when full and out of combat, one
  accent colour, one type family, one icon style; five elements or
  fewer out of combat. API: DOM or a canvas overlay. Rung: §19 rung 1.
  Cost: free. A change of layout or style is Jake's call: board first.
- **HUD in the world's language** (old J80): panels, frames and icons
  drawn from the room's own materials and palette, legible at noon and
  dusk, inside the phone's safe areas. API: SDF or MSDF atlases
  (msdfgen) on a custom material. Rung: §19 rung 2. Cost: cheap.
- **Interface in motion** (old J81): every element eases in and out,
  numbers count, markers live in the world, scale with distance and
  clamp to the screen edge. API: sprites or meshes in a second scene
  drawn after the tone map. Rung: §19 rungs 2 and 3. Cost: cheap.
- **Feedback with a hierarchy** (old J82): damage numbers sized by
  importance and pooled, pickups batched, quest updates in one place;
  under six feed lines a minute. API: none in three. Rung: §19.
  Cost: free.
- **The rest of the first ten seconds** (old J83): a fade in on a
  moving camera with the place's name; every pipeline compiled behind
  the loader (section 1.5); new content faded in by dither. API:
  `TransitionNode` (`WGPU+fb`), `RenderTransitionPass` (`GL`). Rung:
  §19 rung 4. Cost: load time.
- **Temporal upscaling and a sharpen node** (old K84, top rung): render
  below native and reconstruct. API: `taau()` from `TAAUNode.js` with
  `setResolutionScale()`, `sharpen()` from `SharpenNode.js`, velocity
  for every mover (skinned and wind-bent included), a reactive mask for
  particles. Rung: §15 rungs 3 and 4. Cost: saves more than it costs
  below about 0.75 scale (estimate). The industrial town room has no TAA
  at all.
- **Histogram exposure and a local tone map** (old K85, top rung): a
  centre-weighted 64-bin log-luma histogram in compute, the extremes
  dropped, separate up and down speeds, clamped per zone; a bilateral
  grid for local contrast. Rung: §16 rungs 1 and 3. Cost: cheap to
  medium.
- **A stock tone curve** (old K86): `AgXToneMapping`,
  `NeutralToneMapping`, or `lut3D()` from a table generated from
  parameters, never fitted to a target. Rung: §16 rung 2. Cost: free.
  Neither room compared its hand-written curve against these.
- **Lens bloom without a threshold** (old K87): the whole frame through
  a 5 to 6 mip chain mixed at a few percent; `lensflare()`,
  `lensDirt()`; the phone with 2 to 3 mips. Rung: §16 rung 4. Cost:
  cheap.
- **HDR output** (old K86 full): `WebGPURenderer` with
  `outputType: HalfFloatType` sets the canvas to extended tone mapping
  on Chrome; Safari on iOS unverified; none on the WebGL path. Rung:
  §16 rung 5. Cost: free.
- **A colour script** (old A4): one dominant hue and one accent per
  place, set in the light code, the highest saturation kept for
  gameplay (telegraphs, loot, the quest marker); the frame reads in
  greyscale. The audit's "worked" for A4 is the dials of 10.9, not
  this. Cost: free.
- **Source**: `reference/max-ladders.md` §15, §16, §19;
  `reference/threejs-ecosystem.md` §2.1, §2.7, §2.9.

## 11. Running a remaster

The process, on one page. Sections 1 to 10 are the work; this is how
a session spends a night on them and knows when to stop. Every rule
here comes from something that went wrong in the two overnight runs
of 2026-12-02.

### 11.1 Two ends, kept apart

- **Handed over** (the session's end): the night's slice is built
  (11.3), the critic has passed or hit its cap (11.5), the
  before-and-after board and the proof frames are published,
  `NEXT.md` lists what is owed (phone reading, sign-off, open faults),
  and everything is pushed. A session stops here on its own.
- **Signed** (Jake's end): the phone holds 60 fps in the worst view
  and Jake signs the board.
- A `/goal` names the hand-over, never the signature:
  `/goal hand over the remaster of <room> per the bible's §11`. A goal
  that needs Jake cannot be met by the session; the industrial town
  room's Stop hook refused six stops, and the Western room ran nine
  hours past its last gate.

### 11.2 Before any code (old A1, A2, A3, A5)

1. **Baseline.** Shoot the room's fixed cameras and a scripted
   first-play: the first two to six minutes through real input, frames
   laid on sheets. Stills alone hide motion faults; the Western room's
   play recordings found 15 to 27 faults a round the fixed cameras never
   showed.
2. **Declare the look** at the top of `docs/LOOK.md`: the room's art
   style in its own words, its time of day and weather, its palette,
   its brightest point, and what must not change.
3. **References.** Real ones, each with five numbers: shadow length to
   height, horizon height, brightness steps near to far, far-hill
   saturation, share of sky. A generated image may set direction (style,
   palette, mood); it is never a colour target and never what the critic
   judges against. The Western room tuned colours to 46 generated
   paintings and its shade swung for eight commits (law 3).
4. **The read receipt.** Before building an area, read its section
   of this file whole, then write under the declaration: for each
   technique you will build, the entry (e.g. "§2.8 fixed lamps baked
   into a map"), the API and the values you start from. No receipt,
   no build. A lane brief carries its section pasted in, not a link.
5. **Phone access.** Check the phone queue in step 1 and say yes or
   no. Without it, a labelled desktop viewport (402×874) stands in and
   the phone reading stays owed in `NEXT.md`. Jake is never asked to
   measure. No old render path is deleted before one phone reading.

### 11.3 One night

- About 12 hours. Order: 11.2, the renderer spike (11.4), then the
  room's weakest areas from its room note in order, then the critic,
  then the hand-over, which starts with two hours left.
- At most three hours on one area before a critic round; at most 20
  subagents. The industrial town room's motion area got no commits
  because the critic kept pointing at faces; the slice decides, not the
  critic.
- Work that survives a renderer swap starts at once, in parallel with
  the spike: form and geometry (§5), layout and the first frame
  (§9), made-in-code assets, motion (§8), camera (§9), HUD (§10).

### 11.4 The renderer spike

- Two hours at most: does the room run on `WebGPURenderer`, and what
  does its worst view cost in draws (§1.1, §1.7)? Phone-measured if
  11.2.5 said yes.
- **Pass**: the swap is the next row; the Western room did it in one
  evening with a bridge for old shaders (§1.6), then ported them.
- **Fail, or more than one session**: build on `WebGLRenderer` (§1.8)
  and keep going. The industrial town room's port was sized at 18 to 22
  sessions; it was right to stop it.
- A shim is a bridge. Done means every lit material is a node
  material in source (or a `MeshStandardMaterial` with named patches
  on WebGL), an unknown shader is an error, and the render base is
  type-checked and imports no game code.

### 11.5 The critic

- A fresh agent each round, with a fixed brief: the same frames, the
  first-play sheets, an orbit walk and a slow-motion strip, at most
  one close-up; the room's declared look; laws 1 to 10. No git
  history, no earlier rounds, no scores.
- Each fault gets a severity: **3** breaks the picture at a glance,
  **2** a player would notice in a minute, **1** only on a close look.
- **Passes** when two rounds in a row name nothing at 3 and at most two
  at 2. "Five worst" never reaches zero: 38 the industrial town room
  rounds, never zero.
- At most eight rounds per area; at the cap the open list goes to
  `NEXT.md` and the night moves on.

### 11.6 Stop rules

- A round **moves** the board when the severity-3 count falls, or a
  fault leaves the list and stays off two rounds.
- Two rounds that do not move it on one system: change the approach,
  not the values.
- The same fault named three rounds running: open a debug view (normals,
  light only, masks, false colour), find the cause in code, and write it
  in `LOOK.md` before the next fix (law 2). A fix that paints shade, or
  works from one camera only, is rejected. The industrial town room's
  faces sat on masks 2 cm off for 37 rounds; one read of the shader
  found it.

### 11.7 Assets

- Everything is made in code where it can be: geometry, materials,
  bakes. A bake of the room's own code may ship. One licensed font
  family is the only outside file.
- A room with a scripted Blender pipeline ports in this order: props,
  then scatter, then townsfolk, then the hero, one asset per row with a
  time box. Until its row, an asset's Blender script is fixed only for a
  severity-3 fault. (the industrial town room went back to Blender for
  its faces: ten commits, 21 model files at head.)

### 11.8 Where things go

- The plan and the resume state: the room's `docs/REMASTER-PLAN.md`
  and the top of `docs/LOOK.md`. Stills and clips: the room's
  `docs/media/`, shot by its own capture kit. Boards: to Jake as
  claude.ai artifacts.
- Commit small, by pathspec, and push each commit. Log every
  departure from this file in the plan with its reason. When this
  file is wrong, say so in `NEXT.md` with what failed; the bible is
  fixed at its source, not in the room.
