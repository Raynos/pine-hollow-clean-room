# Procedural and mathematical authoring for a console-grade three.js room

> Written by: Claude

> **State:** current, 2026-12-02. A research note behind the second edition of
> [HOW-TO-GRAPHICS-BIBLE.md](../HOW-TO-GRAPHICS-BIBLE.md) (first written for the old remaster manual), which cites it as *proc*. Every asset in code and maths: no Blender,
> no downloaded models, no scanned textures, no generated images. Costs marked "estimate" are unmeasured.

How to read this note:

- Each section opens with three lines of "best bet for our rooms", then
  one block per method: the idea, the steps or formula, starting values,
  cost, the failure look and the source.
- "Build" means a Node or headless step before the game ships, "load"
  means once in the player's tab, "frame" means every frame on the
  phone. Costs without a source are my own estimates for an iPhone 17
  Pro class phone in Safari, marked "estimate".
- A URL follows every claim that is not my own reasoning. "(unverified)"
  marks a source I could not open from here (bot-blocked or timed out)
  or a detail I recall but could not confirm. "Local read" means I read
  the file myself.
- Our rooms use `THREE.WebGLRenderer` (showcase clean room
  `src/gfx/renderer.ts` line 107). The three.js 0.187 generators are
  written in TSL for `three/webgpu`, so their geometry code lifts
  straight across but their materials must be ported to GLSL
  (`onBeforeCompile` or `ShaderMaterial`).

## 1. Hard-surface models: buildings, props, vehicles, weapons

**Best bet for our rooms.**

- Build hard surfaces from lofts, lathes and sweeps of 2D profiles that
  already carry their bevels, then bake one uber-material keyed by a
  per-vertex `partId`, the way three.js 0.187's city generators do.
- Use a CGA-style split grammar for every facade and a snap-point kit
  for props; greebles only where a silhouette edge or a close camera
  will see them.
- Use signed distance fields meshed by surface nets only for cast or
  soft parts, at build time, then decimate.

### Profiles: lathe, loft and sweep

- **Idea.** Most made objects are a 2D section moved along a path: a
  lathe spins it (bottles, columns, wheels), a loft skins differently
  shaped sections (car bodies, gun receivers, hulls), a sweep pushes one
  section along a curve (pipes, cornices, rails, cables).
- **Steps.** Author the profile in metres with its chamfers in it (a 90
  degree corner becomes two points 1 to 3 cm apart). Frame sweeps by
  parallel transport: rotate the previous normal by the rotation that
  maps the old tangent onto the new one; Frenet frames flip at
  inflections. three.js 0.187 has `LatheGeometry`, `TubeGeometry`,
  `ExtrudeGeometry` with `extrudePath`, and a new
  `LoftGeometry(sections, { capStart, capEnd })` whose sections share a
  point count (local read).
- **Start.** Lathe 24 to 32 segments hero, 12 background; 8 to 16 loft
  sections; sweep stations every 0.3 to 1 m straight and every 5 to 10
  degrees of turn.
- **Cost.** Under a few ms per object at load; nothing per frame beyond
  triangles.
- **Fails as.** Twisting tubes, pinched caps (no interior cap vertices),
  hard rims that catch no highlight.
- **Source.** `TreeGenerator.js` `transport()` is the shortest correct
  parallel transport (local read). img2threejs
  `grimoire/build/geometry_patterns.md` records a variable-thickness
  loft that fixed a 2.5D gun, with four traps: caps need interior
  vertices, never take normals from ear-clipped slivers, size the edge
  roll off the local width, and a sloped cap reads as brightness (local
  read).

### Bevels, chamfers and the normals that sell them

- **Idea.** Real objects have no zero-radius edges; a highlight along an
  edge is the strongest cue that a prop is finished.
- **Steps.** (1) Chamfer in the profile. (2)
  `RoundedBoxGeometry(w, h, d, segments, radius)` for boxes. (3) For a
  one-segment chamfer, face-weighted normals: each vertex normal is the
  area-weighted sum of its faces, so big faces shade flat and the thin
  chamfer carries the turn. Split by crease first (`EdgeSplitModifier`,
  30 to 40 degrees).
- **Start.** Radius 0.5 to 2 percent of the largest size, never under 3
  mm on a 1 m prop (it drops below a pixel); 2 to 3 segments on hero
  edges.
- **Cost.** A box goes from 12 to about 44 triangles with one chamfer
  segment.
- **Fails as.** Gradients smeared across big flat faces; the cure is
  face weighting.
- **Source.** http://wiki.polycount.com/wiki/Face_weighted_normals
  (unverified, returned 500); `RoundedBoxGeometry.js` and
  `EdgeSplitModifier.js` in three.js 0.187 addons (local read).

### Constructive solid geometry with meshes

- **Steps.** Closed, consistently wound operands; `three-bvh-csg`
  (`Evaluator`, `Brush`) or Manifold (`manifold-3d`, WebAssembly,
  guaranteed manifold output) at build time; weld, crease normals,
  decimate.
- **Start.** Operands under 5k triangles; cutters overshoot by 1 cm to
  avoid coplanar faces.
- **Cost.** Tens of ms per cut in JS (estimate); build only. Manifold
  for long chains of operations.
- **Fails as.** Slivers and T-junctions that shade as dark streaks; lost
  UVs on cut faces (use triplanar).
- **Source.** https://github.com/gkjohnson/three-bvh-csg,
  https://github.com/elalish/manifold.

### Signed distance fields meshed at build time

- **Idea.** A part is a distance function, negative inside. Union is
  `min`, intersect `max`, subtract `max(a, -b)`; smooth versions give
  fillets and cast shapes for free.
- **Formulas (Quilez).** Sphere `length(p) - r`. Box
  `q = abs(p) - b; length(max(q, 0)) + min(max(q.x, max(q.y, q.z)), 0)`;
  round box shrinks `b` by `r` and subtracts `r`. Capsule
  `pa = p - a; ba = b - a; h = clamp(dot(pa, ba) / dot(ba, ba), 0, 1); length(pa - ba h) - r`.
  Smooth union `h = max(k - abs(a - b), 0) / k; min(a, b) - h h k / 4`.
  Normal by the tetrahedron:
  `normalize(sum over e in {(1,-1,-1), (-1,-1,1), (-1,1,-1), (1,1,1)} of e f(p + e eps))`.
- **Meshing.** Marching cubes is simplest (three.js
  `objects/MarchingCubes.js` is a metaball renderer, not a general
  mesher). Surface nets: one vertex per sign-changing cell at the mean
  of its edge crossings, a quad across each sign-changing edge;
  smoother, about half the triangles. Dual contouring places that vertex
  by a small least-squares fit to the edge normals (a QEF), keeping
  sharp edges: use it for machined parts.
- **Start.** Cells 1 to 2 percent of part size; 64 cubed prop, 96 to 128
  cubed hero; smin `k` 2 to 10 percent of the smaller primitive. Then
  simplify with meshoptimizer to 0.5 to 1 percent error.
- **Cost.** 64 cubed is 262k evaluations, 128 cubed 2.1M; with 20
  primitives tens of ms to a second in JS (estimate). Build only.
- **Fails as.** Melted look on crisp things, stair-steps at low
  resolution, even triangle density everywhere.
- **Source.** https://iquilezles.org/articles/distfunctions/,
  https://iquilezles.org/articles/smin/,
  https://iquilezles.org/articles/normalsSDF/;
  https://0fps.net/2012/07/12/smooth-voxel-terrain-part-2/;
  https://www.cs.rice.edu/~jwarren/papers/dualcontour.pdf;
  https://www.boristhebrave.com/2018/04/15/dual-contouring-tutorial/;
  https://www.youtube.com/watch?v=M3iI2l0ltbE;
  https://github.com/zeux/meshoptimizer.

### Subdivision surfaces

- **Idea.** Model a coarse quad cage, Catmull-Clark refine it: face
  points at face averages, edge points at the mean of edge ends and
  adjacent face points, old vertices to `(F + 2R + (n - 3) P) / n`. Hard
  edges need support loops.
- **Start.** 1 to 2 levels at build; cages of 50 to 500 quads. **Cost.**
  Four times the faces per level.
- **Fails as.** Soap-bar softness without support loops; pinches at
  poles of five or more edges.
- **Source.** img2threejs `grimoire/build/subdivision_surfaces.md` emits
  deterministic Catmull-Clark, 0 to 4 levels, at most 100k quads (local
  read); Loop subdivision for three.js:
  https://github.com/stevinz/three-subdivide.

### Shape grammars for buildings (CGA)

- **Idea.** Rewrite rules on boxes: extrude the lot, split the mass into
  faces, faces into floors, floors into bays, bays into wall, window and
  pier; `~` sizes stretch to fill.
- **Steps.** `Lot -> extrude(h) Mass`;
  `Mass -> comp(faces) { front: Facade | side: Facade | top: Roof }`;
  `Facade -> split(y) { groundH: Ground | { ~floorH: Floor }* | corniceH: Cornice }`;
  `Floor -> split(x) { ~bayW: Bay }*`;
  `Bay -> split(x) { 0.3: Pier | ~1: Window | 0.3: Pier }`. Terminals
  instance authored pieces; occlusion checks stop windows opening into
  neighbours; snap lines align floors across faces.
- **Start.** Floors 3.0 to 3.6 m (ground 4 to 5 m), bays 2.5 to 4 m,
  windows 55 to 65 percent of bay width, window recess 10 to 25 cm (the
  recess sells it more than the frame), cornice 0.4 to 1.2 m deep.
- **Cost.** Milliseconds per building; instance terminals, bake one mesh
  per building with `partId`.
- **Fails as.** Wallpaper facades. Fix with base, shaft and crown;
  per-bay hashes swapping a few bays (balcony, shutter, lit window, air
  conditioner); streaks running down from sills.
- **Source.** Müller et al. 2006,
  https://dl.acm.org/doi/10.1145/1141911.1141931 (unverified, ACM blocks
  scripts). three.js 0.187 `city/SkyscraperGenerator.js` is a working
  tripartite grammar with instanced pier, window, cornice and arch
  pieces baked into one geometry with `partId` (local read).

### Kit-bashing by rule and greebles

- **Idea.** A kit is pieces with named sockets (position, outward
  normal, up); rules join socket to socket. Greebles come from recursive
  splits of a panel.
- **Steps.** Split a face rectangle at 30 to 70 percent in x or y,
  recurse 3 to 5 levels, extrude or inset each leaf or swap it for a
  vent, pipe run or bolt row; dense near joints and silhouettes, calm
  elsewhere.
- **Start.** Leaf depth 1 to 8 cm on a 2 m prop; 40 to 60 percent of
  each face left calm. Instance bolts and vents.
- **Fails as.** Boxes everywhere, the "procedural spaceship"; detail
  must cluster where the function is.
- **Source.** Procedura (Aug 2026) uses the same idea for LLM agents:
  parts joined by typed, checked mates, positions computed from mated
  frames: https://arxiv.org/abs/2608.26238.

### UVs, triplanar and when to use which

- **Steps.** Prefer analytic UVs from the generator (a lathe knows angle
  and height, a loft knows section and station). For CSG and SDF output
  use triplanar in object space: three samples blended by
  `w = pow(abs(n), k)` normalised, normals blended per plane (whiteout
  or reoriented), not averaged; biplanar uses the two strongest axes.
  Automatic unwrap (xatlas) only when a per-object bake is needed.
- **Start.** Sharpness `k` 4 to 8. **Cost.** Triplanar triples sampling
  cost, biplanar doubles it.
- **Fails as.** Smears on 45 degree faces; patterns sliding over moving
  props (world space on a moving object).
- **Source.** https://iquilezles.org/articles/biplanar/; Golus on
  triplanar normals,
  https://bgolus.medium.com/normal-mapping-for-a-triplanar-shader-10bf39dca05a
  (unverified, Medium blocks scripts); https://github.com/jpcy/xatlas.

### Interiors without geometry

- **Idea.** Lit rooms behind windows sell a city. Interior mapping
  ray-traces a virtual box room per window in the fragment shader:
  intersect the view ray with the next ceiling, floor and wall planes
  (`t = (plane - p) / dir` per axis, smallest positive), shade by axis,
  hash each room's colour, light and curtains.
- **Start.** Rooms 3 by 3 by 4 m; 30 to 50 percent lit at night.
  **Cost.** A few ALU per pixel.
- **Source.**
  http://www.proun-game.com/Oogst3D/CODING/InteriorMapping/InteriorMapping.pdf.

## 2. Organic models and characters

**Best bet for our rooms.**

- Bodies as lofted sections along a code-made skeleton, scaled by a
  MakeHuman-style parameter table; heads as a quad sphere warped to
  about 30 landmarks, which keeps clean topology for blend shapes.
- Skin by capsule-distance weights smoothed over the mesh (a cheap
  heat-diffusion stand-in), four influences, and prove the bind by
  sampling a pose, as the img2-character skill insists.
- Eyes, teeth, hair and cloth as separate shells with their own shaders;
  the eye shader is where "finished" is won.

### Parametric bodies (the MakeHuman lineage)

- **Idea.** One base mesh plus targets (vertex offsets for sex, age,
  weight, muscle, height, proportions): mesh =
  `base + sum(w_i target_i)`, macro targets mixed by multilinear
  interpolation between corner meshes.
- **Our version.** Base and targets must be code. Loft the body around a
  skeleton (torso sections at pelvis, waist, ribs, chest, shoulders;
  limb sections at each joint and mid-segment) and write each target as
  a function on section radii and joint positions, so sliders
  interpolate numbers, not vertices.
- **Start.** 8 heads tall heroic, 7 to 7.5 realistic; 12 to 16 points
  per limb section, 24 to 32 per torso section, 40 to 60 sections per
  body.
- **Cost.** Under 5 ms per body at load (estimate); 8k to 25k triangles
  per hero body before clothes.
- **Fails as.** Tube limbs without muscle bellies; collapsing elbows and
  knees (extra sections there); a sausage torso (ribcage, waist and
  pelvis need different section shapes, not just radii).
- **Source.** Bastioni et al. 2008,
  https://dl.acm.org/doi/10.1145/1413634.1413660 (unverified); code
  https://github.com/makehumancommunity/makehuman; SMPL is the learned
  successor with restricted data, https://smpl.is.tue.mpg.de/. three.js
  `city/PersonGenerator.js` lofts limbs through joints with two shared
  poses and per-instance seeds (local read); img2threejs
  `forge/stage2_spec/humanoid_proportions.py` writes canon proportions
  (local read).

### Metaballs, convolution surfaces and smooth-minimum blending

- **Idea.** A field summed from points (metaballs) or segments
  (convolution surfaces), or round-cone SDFs per bone blended by smin,
  gives one welded, watertight skin.
- **Formulas.** Compact metaball `f(r) = (1 - r^2 / R^2)^3` for `r < R`,
  iso level 0.2 to 0.5; segment convolution uses distance to the
  segment, giving even limbs; smin `k` about 30 percent of the smaller
  radius at joints.
- **Start.** 96 cubed over 2 m is 2 cm cells: fine for limbs, not for
  fingers or faces; loft those.
- **Fails as.** Gingerbread softness with no bony landmarks (sharper
  primitives at knees, clavicles, ankles); bulges where three blends
  overlap.
- **Source.** Spore's creature skin was one metaball surface, a
  fourth-order polynomial in squared distance, meshed by marching cubes:
  https://www.chrishecker.com/My_Liner_Notes_for_Spore. Bloomenthal and
  Shoemake 1991, https://dl.acm.org/doi/10.1145/127719.122757
  (unverified). img2threejs `implicit_sdf_modeling.md` emits sphere,
  capsule, box, cone and ellipsoid with smooth union, subtract and
  intersect up to 64 cubed (local read).

### Heads and faces from parameters

- **Steps.** (1) A quad sphere of 2k to 6k quads with loops around eyes
  and mouth. (2) About 30 landmarks (eye corners, brow, nose tip and
  wings, mouth corners, chin, jaw angle, cheekbone, ear) as functions of
  sliders. (3) A radial basis warp, for example `phi(r) = r` in 3D
  (thin-plate style), solved once from landmark pairs, applied to every
  vertex. (4) Push eye and mouth loops inward. (5) Eyes, teeth and
  tongue as separate meshes.
- **Start.** Eye width a fifth of head width, one eye-width apart; nose
  base halfway from brow to chin; mouth corners under the pupils
  (classical canon, then stylise).
- **Cost.** A 30 by 30 solve and a 6k-vertex warp: under a millisecond.
- **Fails as.** Perfect symmetry (add 1 to 3 percent difference), eyes
  sitting on the surface (sink them so lids wrap), no lid crease or
  nasolabial fold (small displacement bands).
- **Source.** img2threejs `grimoire/character/head_construction.md`:
  proportion table, block order, what breaks likeness fastest, eight
  common failures (local read). The warp is my own summary.

### Automatic skinning weights

- **Cheap method (recommended).** Per vertex and bone, `d` = distance to
  the bone's capsule axis; raw weight `1 / (d + eps)^p`, `p` 4 to 8;
  zero bones the vertex cannot see through the body (a ray test with
  three-mesh-bvh stops one thigh taking the other leg); keep the top
  four, normalise, smooth over mesh neighbours 5 to 20 times,
  renormalise.
- **Heat diffusion (Pinocchio).** Per bone solve `(-L + H) w = H p`: `L`
  the mesh Laplacian, `H` diagonal `c / d_j^2` where bone `i` is vertex
  `j`'s nearest visible bone, `p` 1 there, `c` about 1. A sparse solve,
  fine at build in Node.
- **Bounded biharmonic weights** are better at joints but need a
  constrained quadratic solve; the smoothed distance method is the cheap
  form. **Geodesic voxel binding** measures distance through the solid
  and stops leaks across air gaps; img2-character ships it as
  `rig_geodesic_skinning.py` (local read).
- **Start.** Four influences, drop weights under 0.01, a blend band of
  10 to 20 percent of limb length per joint.
- **Cost.** Distance method milliseconds; heat diffusion seconds at
  build.
- **Fails as.** Candy-wrapper wrists (add a forearm twist bone),
  collapsing elbows (corrective shapes), armpit tears.
- **Source.**
  https://people.csail.mit.edu/ibaran/papers/2007-SIGGRAPH-Pinocchio.pdf;
  https://igl.ethz.ch/projects/bbw/;
  https://github.com/gkjohnson/three-mesh-bvh.

### Blend shapes made in code

- **Steps.** Run a deformer on the base mesh and store `deformed - base`
  in `geometry.morphAttributes.position` (and normals). Blink: rotate
  upper-lid vertices 30 to 40 degrees about the eye centre with a
  falloff from the lid edge. Smile: mouth corners up and back along the
  skull, 3 cm falloff, plus cheek bulge. Correctives: pose the skinned
  mesh at 90 and 135 degrees, push lost volume out along the normal,
  drive the weight from the joint angle.
- **Start.** 8 to 20 shapes per hero head (blinks, brows, jaw, smile,
  frown, three visemes).
- **Cost.** three.js packs morphs into a data texture in WebGL2; a few
  texture reads per vertex per active shape.
- **Fails as.** Rubber faces (jaw open must also rotate a jaw bone);
  shapes that break when stacked (clamp sums).
- **Source.** My own summary of standard practice.

### Hair: locks, cards and shells

- **Locks (stylised).** A tapered sweep along a spine grown from a scalp
  point, pulled by gravity and a style vector; section a flat ellipse
  1.5 to 3 times wider than thick, tapering to 10 to 20 percent; 40 to
  150 locks per head.
- **Cards (realistic).** Quad strips along the same spines; the alpha is
  procedural too: at load draw 50 to 200 tapered strands per variant
  into an atlas (8 to 16 variants, 512 by 1024 each), render with
  alpha-to-coverage or alpha test at 0.5 to avoid sorting.
- **Shells (short fur).** Draw the mesh 16 to 32 times pushed out by
  `i / N * length`; keep pixels where a per-cell hash exceeds `i / N`,
  so strands thin to the tip. Overdraw trap on a phone: 24 shells over
  20 percent of the screen is about five screens of fill (estimate).
- **Shading.** Kajiya-Kay with two shifted lobes:
  `spec = pow(sqrt(1 - dot(T', H)^2), e)`, `T'` the tangent shifted
  along the normal; a sharp near-white primary and a broader,
  hair-tinted secondary shifted the other way.
- **Fails as.** Helmet hair, scalp gaps, untapered noodles, no
  anisotropic highlight.
- **Source.** img2threejs `grimoire/character/stylized_hair_threejs.md`
  (route taxonomy, build order, tapered ribbon loft) and its hard
  `scalp_exposure.py` gate (local read). Scheuermann, Hair Rendering and
  Shading, GDC 2004 (unverified, no stable URL found).

### Clothing as offset surfaces

- **Steps.** Select body faces by a region function, copy, push out
  along the normal by 0.5 to 2 cm plus an ease that grows away from the
  body; hem the cut edges with a small swept profile; folds as noise
  stretched along the compression direction (elbows, waist), 0.5 to 1.5
  cm; copy weights from the nearest body vertex; delete body faces under
  opaque cloth.
- **Shading.** `MeshPhysicalMaterial` sheen for cloth, clearcoat for
  skin; `sheen`, `clearcoat`, `transmission`, `iridescence` and
  `anisotropy` each switch on their uniforms only when above zero.
- **Fails as.** Shrink-wrap with no ease or hems; poke-through at
  shoulders.
- **Source.** img2threejs
  `grimoire/build/threejs_skin_and_cloth_materials.md` (local read).

### Teeth, mouth and eyes

- **Teeth.** 8 to 16 visible teeth on a parabolic arch `z = a x^2`, each
  a rounded box or lathed crown; gums swept along the arch; darken the
  mouth interior by depth.
- **Eyeball.** Sclera and iris sphere plus a separate glossy cornea cap
  bulging forward; lids cover the top 15 to 25 percent.
- **Iris, no texture.** In polar `(r, theta)`: fibres
  `noise(theta * 40, r * 4)`, a collarette ring at about 0.45 of the
  iris radius, Worley crypts, a darker limbal ring over the outer 8 to
  12 percent, pupil radius a uniform.
- **Refraction.** Offset the iris lookup by
  `uv -= viewTangent.xy * irisDepth * h / viewTangent.z`, `h` the cornea
  height there: the parallax that makes eyes look deep and wet.
- **Sclera.** Off-white, warmer toward the corners, faint veins, a
  lid-shadow band, a sharp cornea highlight.
- **Fails as.** Doll eyes: flat iris, white sclera, no lid shadow, no
  highlight.
- **Source.** Unity HDRP eyes (cornea refraction, limbal ring,
  dilation):
  https://docs.unity3d.com/Packages/com.unity.render-pipelines.high-definition@17.0/manual/understand-eyes.html;
  Valve's parallax eyes:
  https://developer.valvesoftware.com/wiki/EyeRefract.

## 3. Terrain and rock

**Best bet for our rooms.**

- Height from domain-warped, derivative-damped fBm with a rotation
  between octaves, then thermal and particle hydraulic erosion at build
  time; ship the height grid and the flow map as binary.
- Paint by altitude, slope, curvature and the erosion flow map with
  height-blended layers and strata on cliffs: three.js 0.187's
  `TerrainGenerator` plus the flow map it lacks.
- Rocks from displaced, plane-cut hulls in a few instanced variants;
  cliffs as rock meshes over the height field.

### Noise families

- **Value noise.** Interpolated lattice values; blocky, avoid where
  visible.
- **Gradient (Perlin).** Lattice gradients with the quintic fade
  `6t^5 - 15t^4 + 10t^3`.
- **Simplex.** Simplex lattice: 3 corners in 2D, 4 in 3D, no axis bias.
  Use Gustavson's GLSL (webgl-noise; psrdnoise adds analytic derivatives
  and tiling).
- **Worley.** Distance to nearest feature points: F1 cells and pebbles,
  F2 minus F1 cracks and mortar, smooth Voronoi rounded cobbles.
- **Fractal sums.** fBm `sum a^i n(f^i p)`, lacunarity 1.97 to 2.03 (off
  2 so octaves do not lock), gain 0.5. Ridged `(1 - abs(n))^2` weighted
  by the previous octave, for crests. Billow `abs(n)` for hills and
  clouds.
- **Domain warping.** `q = (fbm(p), fbm(p + (5.2, 1.3)))`,
  `f = fbm(p + 4 q)`; a second level warped by `q` gives flowing,
  marbled forms.
- **Derivative-damped fBm.**
  `d += n.yz; sum += amp n.x / (1 + dot(d, d)); p = m p 2; amp *= 0.5`
  with rotation `m = [[0.8, -0.6], [0.6, 0.8]]`: steep slopes get less
  detail, so valleys smooth and ridges sharpen without simulation.
- **Start.** Base frequency so one octave spans a hill (0.005 to 0.02
  per metre on a 1 km map); 5 to 8 octaves; warp 0.3 to 1.0 noise units;
  damping 0.5 to 1.
- **Cost.** One 2D simplex is about 30 to 50 ALU; six octaves per pixel
  suits a material, not a terrain height. Bake.
- **Fails as.** The same blobby hill everywhere; one frequency;
  grid-aligned ridges.
- **Source.** https://mrl.cs.nyu.edu/~perlin/noise/;
  https://itn-web.it.liu.se/~stegu76/simplexnoise/simplexnoise.pdf;
  https://github.com/stegu/webgl-noise;
  https://github.com/stegu/psrdnoise and Tiling Simplex Noise and Flow
  Noise, https://jcgt.org/published/0011/01/02/paper.pdf; Worley 1996,
  https://dl.acm.org/doi/10.1145/237170.237267 (unverified);
  https://iquilezles.org/articles/fbm/,
  https://iquilezles.org/articles/warp/,
  https://iquilezles.org/articles/morenoise/,
  https://iquilezles.org/articles/gradientnoise/,
  https://iquilezles.org/articles/smoothvoronoi/;
  https://www.redblobgames.com/maps/terrain-from-noise/. GPU hashes:
  Hash Functions for GPU Rendering,
  https://www.jcgt.org/published/0009/03/02/paper.pdf.

### Large-scale shape before noise

- **Steps.** Pure noise has no geography. Start from a coarse control
  grid (16 to 64 squared) of intended heights for the playable area, the
  valley line and the framing ridge; interpolate; add noise scaled by a
  roughness map; redistribute with `h^1.5 to h^3` for flat valleys and
  steep peaks, or a terrace function for mesas.
- **Source.** https://www.redblobgames.com/maps/mapgen4/; No Man's Sky's
  maths talks,
  https://www.gdcvault.com/play/1024514/Building-Worlds-in-No-Man and
  https://www.gdcvault.com/play/1024265/Continuous-World-Generation-in-No.

### Thermal erosion

- **Steps.** Per cell and lower neighbour, excess
  `e = h_i - h_j - talus * cell`; move `carry * max e`, split by each
  neighbour's excess, through a delta buffer applied after each pass.
- **Start.** Talus 0.6 to 1.0 rise over run; carry 0.5; 8 to 50 passes.
- **Cost.** 512 squared by 20 passes is about 50 to 150 ms in JS
  (estimate).
- **Fails as.** One slope everywhere; stop early and keep cliffs as
  meshes.
- **Source.** three.js 0.187 `TerrainGenerator.js` `thermalErode` (talus
  1, 12 passes, carry 0.5) (local read).

### Hydraulic erosion that runs fast

- **Droplets.** Per step: bilinear height and gradient;
  `dir = dir * inertia - grad * (1 - inertia)`; move one cell; capacity
  `C = max(-dh * speed * water * capacityFactor, minCapacity)`; over
  capacity or uphill, deposit `(sediment - C) * depositSpeed`; else
  erode `min((C - sediment) * erodeSpeed, -dh)` over a radius brush;
  `speed = sqrt(speed^2 + dh * gravity)`; `water *= 1 - evaporate`.
- **Start (Lague's code).** Inertia 0.05, capacity factor 4, min
  capacity 0.01, erode 0.3, deposit 0.3, evaporate 0.01, gravity 4,
  lifetime 30, radius 3, water 1, speed 1; 50k to 200k droplets for 256
  to 512 squared.
- **Grid (virtual pipes).** Mei et al. 2007: per cell water, sediment
  and four outflow fluxes; rain, flux from height differences, velocity,
  erode or deposit against `C = Kc sin(slope) |v|`, advect, evaporate.
  Cell-parallel, so it runs as GPU passes with `GPUComputationRenderer`.
- **Cost.** 100k droplets by 30 steps, about 0.2 to 0.6 s in JS
  (estimate), build. GPU grid a few ms per iteration at 512 squared, 100
  to 500 iterations (estimate).
- **Keep the by-product.** Accumulate flow and deposition: they drive
  grass, wet rock, gravel fans and river beds in the material, and are
  what make erosion read.
- **Fails as.** Fine parallel gullies with no large drainage; a rutted
  play floor (mask it).
- **Source.** https://github.com/SebLague/Hydraulic-Erosion
  (`Erosion.cs` read); https://www.youtube.com/watch?v=eaXk97ujbPQ;
  https://inria.hal.science/inria-00402079/document;
  https://nickmcd.me/2020/04/10/simple-particle-based-hydraulic-erosion/.

### Cliffs, overhangs and strata

- **Steps.** Height fields cannot overhang and stretch on cliffs. Where
  slope passes 50 to 60 degrees, place cliff meshes displaced by strata
  `fract(y / layerH + 0.3 noise(xz))` shaped into ledges; or mesh a
  density `(height(xz) - y) + strata(y) + warp(xyz)` with surface nets
  in tiles where caves or arches are wanted. Tilt strata a few degrees.
- **Start.** Layers 0.5 to 3 m; ledges 10 to 40 cm; tiles 32 cubed at
  0.5 m.
- **Source.** GPU Gems 3 chapter 1,
https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-1-generating-complex-procedural-terrains-using-gpu

### Rock meshes

- **Steps.** (1) Icosphere (detail 3 to 4) or `ConvexGeometry` of 8 to
  20 random points. (2) Scale (1, 0.6 to 0.8, 0.7 to 1). (3) Cut with 3
  to 6 random planes, projecting vertices beyond each onto it: flat
  fractured faces, the step that turns a blob into a rock. (4) Ridged
  fBm along the normal, 3 to 8 percent of size, less on cut faces. (5)
  Bake occlusion and curvature into vertex colours. (6) 6 to 12
  variants, instanced.
- **SDF variant.** Box or ellipsoid, `max` with plane cuts, detail added
  as Quilez's fBm-of-spheres so it stays a distance.
- **Cost.** 1k to 4k triangles hero, 200 to 600 scatter. **Fails as.**
  Potatoes: no planes, no sharp edges.
- **Source.** https://iquilezles.org/articles/fbmsdf/;
  `ConvexGeometry.js`, `ConvexObjectBreaker.js` (local read).

### Roads and rivers carved by rule

- **Roads.** A star over the grid with cost `1 + w slope^2`, smoothed to
  a spline; cells within `w / 2` take its height, blended over a 2 to 5
  m shoulder; sweep the road mesh with camber and kerbs 2 to 5 cm above.
- **Rivers.** Follow the flow map downhill; width grows with `flow^0.5`;
  bed depth with width; meander the centre line with low-frequency
  noise; carve monotonically decreasing heights.
- **Source.** https://www.redblobgames.com/maps/mapgen4/; Far Cry 5's
  Houdini road and river tools,
  https://www.gdcvault.com/play/1025215/Procedural-World-Generation-of-Far.

## 4. Vegetation

**Best bet for our rooms.**

- Trees by the pipe-model recursive sweep in three.js 0.187's
  `TreeGenerator` (space colonisation for open-grown heroes), with leaf
  cards whose alpha is drawn by code and normals bent toward a crown
  sphere.
- Grass as instanced Bézier blades, clumped by Voronoi cells and swayed
  by noise, Ghost of Tsushima style.
- Placement by rule: density from slope, moisture (flow map), shade and
  altitude, turned into points by Poisson disc.

### Trees by recursive branching (pipe model)

- **Formulas.** Pipe model `r_parent^n = sum r_child^n`, so `k` equal
  children get `r_parent (1 / k)^(1 / n)`, `n` 2 to
  3. Siblings roll by the golden angle 137.5 degrees, applied after the
     tilt. Taper `r(t) = r0 ((1 - taper) + taper (1 - t)^curve)`; a
     cubic root flare over the first 15 to 20 percent.
- **Start (three.js defaults, local read).** Levels 4; children [3, 12,
  8]; angles [38, 50, 58] plus or minus 14; length ratio 0.62; trunk 9 m
  by 0.42 m; taper 0.55, curve 0.7; exponent 2.3; droop 0.05; up pull
  0.3; gnarl [0.05, 0.16, 0.26, 0.32]; 6 radial segments, one fewer per
  level.
- **Cost.** Tens of thousands of triangles per tree (estimate): bake 3
  to 6 variants at load, instance, and swap to an impostor past 60 to
  100 m.
- **Fails as.** Fractal broccoli, branches aiming down, untapered twigs,
  symmetric crowns.
- **Source.** three.js `TreeGenerator.js`; Weber and Penn 1995,
  https://dl.acm.org/doi/10.1145/218380.218427 (unverified).

### L-systems

- **Idea.** Rewriting `F -> F[+F]F[-F]F` read by a turtle (`F` draw,
  `+ -` turn, `& ^` pitch, `\ /` roll, `[ ]` push and pop); parametric
  and stochastic rules add ages and variety. Best for herbs, ferns,
  vines and flowers; big trees are better by sweep or colonisation.
- **Start.** 4 to 6 iterations, 20 to 30 degree angles; cap string
  length, it grows exponentially.
- **Source.** http://algorithmicbotany.org/papers/abop/abop.pdf.

### Space colonisation

- **Steps.** Fill the crown with 500 to 3000 points; each point picks
  its nearest node within influence `di`; each node with points grows a
  node at step `D` along the normalised sum of directions (plus an up
  bias); points within kill distance `dk` of a node die; repeat; radii
  from tips back by the pipe model.
- **Start (mine).** `D` 0.2 to 0.4 m, `dk` 2 to 3 `D`, `di` 8 to 15 `D`;
  a grid for nearest search.
- **Cost.** Tens to hundreds of ms in JS (estimate). **Fails as.**
  Spidery uniform branching; a crown that is exactly the envelope
  (jitter it, leave holes).
- **Source.**
  http://algorithmicbotany.org/papers/colonization.egwnp2007.html.

### Leaves and leaf cards

- **Leaf.** Outline `r(theta)` or a mirrored Bézier, serrated by
  `abs(sin(n t))`, folded 10 to 30 degrees at the midrib, bent along its
  length.
- **Cards.** Arrange 5 to 20 leaves on a twig, render that cluster at
  load into an atlas (albedo, normal, alpha) with an orthographic
  camera, place 100 to 600 cards per tree on outer twigs: the console
  method with our own geometry.
- **Normals and light.**
  `n = normalize(mix(n, pos - crownCentre, 0.6 to 0.8))` so the crown
  shades as one mass; add back-light
  `max(0, dot(-N, L)) * thickness * leafColour`.
- **Fails as.** Edge-on cards (orient outward, fade by angle), lollipop
  trees, a crown lit like a smooth ball.
- **Source.** three.js `city/StreetTreeGenerator.js` bends clump normals
  to a crown sphere (local read); the card bake is my own method.

### Grass blades

- **Steps.** Per blade from a hash: position, facing, height 0.2 to 0.8
  m, lean, bend, and a Voronoi clump id so a clump shares facing and
  height. Vertex shader: quadratic Bézier from root to tip, width
  `w0 (1 - t)`, wind as a travelling noise rotating the tip control
  point plus a per-blade phase; edge normals tilted outward so blades
  shade round; dark base to light tip.
- **Start.** 7 vertices near, 3 far; 20 to 60 blades per square metre,
  fading by 30 to 60 m into terrain colour.
- **Cost.** Vertex-bound: budget 50k to 150k blades in the worst view in
  culled chunks (estimate).
- **Fails as.** A uniform carpet; equal heights and lean; no clump
  colour; no gap at paths.
- **Source.** Procedural Grass in Ghost of Tsushima, GDC 2021,
  https://www.gdcvault.com/play/1027033/Advanced-Graphics-Summit-Procedural-Grass.

### Bushes and flowers by phyllotaxis

- **Formula (Vogel).** Element `n` at angle `n * 137.508` degrees,
  radius `c sqrt(n)`: seed heads, petal whorls, rosettes, cones (on a
  cone).
- **Flower.** A lofted petal repeated by phyllotaxis or an even ring (3,
  5, 6), cupped along its length, a stamen disc. **Bush.** Short
  branches ending in leaf clusters, or cards in a noisy ellipsoid with
  normals bent to it.
- **Source.** http://algorithmicbotany.org/papers/abop/abop.pdf, chapter
  4.

### Ecosystem placement by rule

- **Steps.** (1) Per species, density in [0, 1] as a product of curves
  over altitude, slope, moisture, shade, distance to roads and water,
  and patch noise. (2) Poisson disc at the species radius (trees 4 to 8
  m, bushes 1 to 2 m, flowers 0.2 to 0.5 m), keeping each point with
  probability equal to density. (3) Big species first; smaller ones
  reject points inside their radius. (4) Scale `min + r r (max - min)`
  so a few giants stand out. (5) Lean, yaw and sink each instance a
  little.
- **Bridson's Poisson disc.** Grid cells `r / sqrt(2)`; an active list;
  `k = 30` candidates in the annulus `[r, 2r]`; accept if the 5 by 5
  neighbourhood has no point within `r`; linear time. For big areas, a
  precomputed 32 m tile of points repeated with per-tile rotation and
  thresholded by density.
- **Cost.** 100k candidates in tens of ms in JS (estimate). **Fails
  as.** Planted rows, plants on cliffs, trees in the road, a hard tree
  line, no clearings.
- **Source.**
  https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph07-poissondisk.pdf;
  Horizon Zero Dawn's GPU placement from density graphs over world data
  (summary page only; slides timed out),
  https://www.guerrilla-games.com/read/gpu-based-procedural-placement-in-horizon-zero-dawn;
  three.js `ForestGenerator.js` (local read, section on generators
  below).

## 5. Textures and materials with no image files

**Best bet for our rooms.**

- Write each material as a GLSL function of position, normal and masks
  (curvature, occlusion, up, flow), baked at load into a texture array
  (albedo, normal, roughness), so a frame pays a texture read, not a
  noise stack.
- Hide tiling with hex-tiling or Heitz-Neyret blending on big surfaces,
  blend layers by height, drive wear and dirt from baked vertex
  curvature and occlusion plus world up.
- Patterns (brick, plank, tile, cobble) from integer cell maths with
  correct bonds, hashed per-cell variation and bevelled heights, then
  the normal from the height.

### The noise stack and the per-cell hash

- **Rules.** Three scales at least (0.5 to 5 m tint, 5 to 50 cm mottle,
  under 5 cm grain), 4 to 10 times apart, combined by multiply and
  `mix`; vary value most (plus or minus 3 to 6 percent) and hue little
  (2 to 4 degrees); cosine palettes `a + b cos(2 pi (c t + d))` give
  art-directable ramps from one parameter.
- **Hash.** Integer hashes (PCG style) per brick, plank and tile; not
  `fract(sin(x) * 43758.5)`, which bands on phones' low-precision `sin`.
- **Source.** https://iquilezles.org/articles/palettes/;
  https://iquilezles.org/articles/functions/;
  https://www.jcgt.org/published/0009/03/02/paper.pdf.

### Brick and masonry with correct bonds

- **Running bond.** `row = floor(y / course)`;
  `x' = x + (row mod 2) * 0.5 * L`; `cell = floor(x' / L)`; local
  `uv = fract`; mortar where the distance to the cell edge is under the
  joint width, with a 2 mm `smoothstep`.
- **English bond** alternates courses of stretchers and of headers
  (half-length ends). **Flemish bond** alternates stretcher and header
  within each course, headers centred on the stretchers above and below.
- **Variation.** Per brick: value plus or minus 8 to 15 percent, slight
  hue shift, roughness 0.75 to 0.95, a burnt brick 1 in 15 to 30, a 1 to
  3 mm height offset and tilt; chipped corners from Worley pits; mortar
  recessed 3 to 8 mm.
- **Start.** Metric brick 215 by 65 mm, 10 mm joints; ashlar courses 300
  to 600 mm.
- **Source.** Bonds are standard building practice; the maths is my
  summary. three.js's skyscraper material uses a 0.6 by 0.3 m brick
  (local read).

### Planks, tile and cobble

- **Planks.** Rows 0.1 to 0.2 m wide; each row offset by a hashed length
  so ends stagger; per plank tone, grain offset and a 0.5 to 1 mm step;
  1 to 3 mm dark gaps.
- **Tile.** Grout 2 to 5 mm; a 0.2 to 0.5 degree tilt per tile in the
  normal (each tile catching light differently is what sells it); rare
  cracks from Worley F2 minus F1.
- **Cobble.** Voronoi cells (jitter 0.7 to 0.9); height `smoothstep` of
  edge distance raised to 0.5 for domes; dirt or moss in the gaps;
  per-stone tone.
- **Source.** https://iquilezles.org/articles/voronoilines/,
  https://iquilezles.org/articles/smoothvoronoi/.

### Wood grain

- **Formula.** Trunk axis along x:
  `r = length(p.yz - axisOffset) + warp fbm(p * (0.5, 4, 4))`;
  `ring = fract(r * ringsPerMetre)`; latewood `pow(ring, 3 to 6)`;
  fibres from noise stretched 20 to 50 times along the grain; knots as
  radial distortions around 0 to 2 hashed points per plank with a dark
  core.
- **Start.** 100 to 300 rings per metre for pine; warp 0.002 to 0.01 m.
- **Source.** Standard procedural texturing (my summary);
  `TreeGenerator`'s bark stretches fractal noise by `(2.5, 0.4, 2.5)`
  (local read).

### Rust, moss, dirt and wear

- **Masks.** Curvature, occlusion, world up (`n.y`), height above
  ground, a drip mask (noise stretched down from ledges), low-frequency
  patches.
- **Rules.** Edge wear `smoothstep(c0, c1, curvature + 0.3 noise)`
  reveals a lighter, rougher or metallic layer on convex edges. Dirt
  from occlusion, concavity and nearness to the ground. Moss where `n.y`
  is above 0.5 to 0.7 times shade times moisture, noise-thresholded with
  soft edges. Rust at edges and bolts, then streaks below. Snow and dust
  by `n.y` and noise, height-blended.
- **Curvature.** At build per vertex: `dot(mean(neighbours) - v, n)`
  over the mean edge length (uniform Laplacian), normalised per asset
  into a vertex colour. Shader fallback
  `length(fwidth(n)) / length(fwidth(pos))` is noisy.
- **Occlusion.** At build per vertex, 32 to 64 cosine-weighted rays with
  three-mesh-bvh, max distance about the object size, into a vertex
  colour; for terrain, horizon angles from the height grid. Free per
  frame.
- **Fails as.** Dirt at one strength everywhere, wear on concave edges,
  moss underneath.
- **Source.** Matches img2threejs material recipes in
  `geometry_patterns.md` (local read);
  https://github.com/gkjohnson/three-mesh-bvh.

### Hiding repeats: hex-tiling and stochastic tiling

- **Heitz and Neyret.** A skewed triangle grid; three vertices per
  pixel, each a random texture offset; blend by barycentric weights with
  variance preserved:
  `G = mean + sum(w_i (G_i - mean)) / sqrt(sum w_i^2)`; the full method
  adds a histogram-Gaussianising lookup.
- **Mikkelsen hex-tiling.** Hexagons, a random rotation per tile,
  weights sharpened by sampled luminance; no histogram step; works for
  normal maps.
- **Quilez's cheap form.** Per-cell random offset and flip, blended
  across the cell edge with one extra sample.
- **Start.** Tile 2 to 4 times the repeat period; hex weight exponent 4
  to 7. **Cost.** Three samples instead of one: ground and large walls
  only on a phone.
- **Fails as.** Washed-out contrast (linear blend), a visible tile grid
  (no rotation).
- **Source.** https://eheitzresearch.wordpress.com/722-2/ (by-example
  noise, histogram-preserving blend);
  https://eheitzresearch.wordpress.com/738-2/ (Deliot and Heitz, tiling
  and blending); https://jcgt.org/published/0011/03/05/paper.pdf and
  https://github.com/mmikk/hextile-demo; npm `three-hex-tiling`
  (unverified, npm blocks scripts);
  https://iquilezles.org/articles/texturerepetition/.

### Height-based blending of layers

- **Formula.** `m = max(h1 + a1, h2 + a2) - depth`;
  `b1 = max(h1 + a1 - m, 0)`; `b2 = max(h2 + a2 - m, 0)`; colour
  `(c1 b1 + c2 b2) / (b1 + b2)`; depth 0.1 to 0.2. Sand fills gaps
  first, moss takes stone tops, snow sits in cracks.
- **Source.**
  https://www.gamedeveloper.com/programming/advanced-terrain-texture-splatting.

### Normal from height, and bump with no UVs

- **Baked height.**
  `n = normalize(-(h(x+1) - h(x-1)) s, -(h(y+1) - h(y-1)) s, 2)` in
  tangent space.
- **World-space procedural height.** Mikkelsen's surface gradient from
  screen derivatives: `r1 = cross(dFdy(p), n)`,
  `r2 = cross(n, dFdx(p))`, `det = dot(dFdx(p), r1)`,
  `grad = sign(det) (dFdx(h) r1 + dFdy(h) r2)`,
  `n' = normalize(abs(det) n - grad * strength)`; this is three.js's
  `bumpNormal` in `CityGeneratorUtils.js` (local read).
- **Better.** Noise with analytic derivatives (psrdnoise) avoids `dFdx`
  blockiness on 2 by 2 pixel quads.
- **Source.** https://jcgt.org/published/0009/03/04/paper.pdf;
  https://stegu.github.io/psrdnoise/3d-tutorial/bumpmapping.pdf.

### Roughness variation

- **Rules.** Vary at two scales (0.5 to 2 m patches plus or minus 0.1,
  per cell plus or minus 0.05); wet and polished 0.2 to 0.4, dust and
  rust 0.8 to 1.0; worn painted metal edges smoother, worn wood edges
  rougher.
- **Specular anti-aliasing.**
  `roughness = sqrt(r^2 + k (|dFdx(n)|^2 + |dFdy(n)|^2))`, `k` 0.25 to
  0.5, stops sparkle on a phone (geometric specular anti-aliasing; my
  summary).

### Baking procedural materials at load into a texture array

- **Steps.** Per material, a fragment shader writing albedo plus
  roughness and normal plus height to two targets (WebGL2 multiple
  render targets) over a periodic domain (psrdnoise tiling, or 2D noise
  mapped on a 4D torus); one layer of a `WebGLArrayRenderTarget` per
  material; mipmaps; scene materials sample
  `texture(arr, vec3(uv, layer))` with hex-tiling and height blending.
- **Start.** 1024 squared for ground and walls, 512 for props; 8 to 16
  layers; RGBA8; anisotropy 4 to 8.
- **Cost.** About 5.6 MB per 1024 squared RGBA8 layer with mips; a few
  ms per layer on the GPU.
- **Fails as.** Seams from non-periodic noise; blurry distant ground.
- **Source.** three.js core array render targets
  (https://threejs.org/docs/, unverified path);
  https://jcgt.org/published/0011/01/02/paper.pdf.

## 6. Skies, clouds, water and weather

**Best bet for our rooms.**

- Sky from Hillaire's precomputed atmosphere tables (or three.js's
  Preetham `Sky` to start), baked to a small cubemap that also lights
  the scene, rebaked only when the sun moves.
- Clouds as a 2D or thin-shell layer of warped, eroded fBm lit by a few
  samples toward the sun with Beer and powder terms; a full volumetric
  raymarch is too dear on a phone.
- Water as 8 to 16 Gerstner waves plus two baked normal layers, Fresnel
  to the sky cubemap, depth colour, and foam from the wave Jacobian and
  shore depth.

### Physically based sky models and cheap fits

- **Preetham (1999).** Analytic, five coefficients per channel from
  turbidity and sun angle; three.js `objects/Sky.js` with `turbidity`,
  `rayleigh`, `mieCoefficient`, `mieDirectionalG` (local read). Washes
  out at low sun.
- **Hosek-Wilkie (2012).** A better analytic fit with ground albedo;
  good sunsets.
- **Hillaire (2020).** Small tables: transmittance (256 by 64), multiple
  scattering (32 by 32), a sky-view table (192 by 108) and an
  aerial-perspective volume (32 cubed). On a phone rebuild only on sun
  change. Correct sunsets and haze on distant terrain.
- **Use.** Bake to a 64 to 128 squared cubemap and run PMREM on it, so
  sky and light agree; fog takes its colour from the sky in the view
  direction.
- **Fails as.** A plain blue gradient, no horizon glow, no aerial
  perspective on far ridges.
- **Source.** https://cgg.mff.cuni.cz/projects/SkylightModelling/;
  https://sebh.github.io/publications/egsr2020.pdf.

### Clouds from noise, and how they are lit

- **Shape.** Coverage from low-frequency warped fBm; density
  `remap(base, 1 - coverage, 1, 0, 1)`, eroded at the edges by Worley
  fBm; a height profile per cloud type (flat base, round top).
- **Light.** Beer-Lambert `exp(-sigma depth)` toward the sun; two-lobe
  Henyey-Greenstein
  `HG(g) = (1 - g^2) / (4 pi (1 + g^2 - 2 g cos theta)^1.5)`, `g` about
  0.8 mixed with about -0.3, for the silver lining; powder
  `1 - exp(-2 depth)` darkens thin sunward edges; an ambient sky term
  lifts the undersides.
- **Phone method.** A cloud layer on a dome from 2D warped noise with 2
  to 4 sun samples at half resolution, or bake the clouds into the sky
  cubemap every few seconds across frames.
- **Fails as.** Cotton wool (no erosion), flat grey bases, clouds that
  never move.
- **Source.** Schneider, Horizon Zero Dawn cloudscapes,
  https://www.guerrilla-games.com/read/the-real-time-volumetric-cloudscapes-of-horizon-zero-dawn (unverified, timed
  out); https://www.youtube.com/watch?v=4QOcCGI6xOU.

### Water: Gerstner sums and wave spectra

- **Gerstner.** Waves `i` with direction `D_i`, amplitude `A_i`,
  `k_i = 2 pi / L_i`, deep water `w_i = sqrt(g k_i)`, steepness `Q_i`:
  `x' = x + sum Q_i A_i D_i cos(k_i D_i . x - w_i t + phi_i)`,
  `y = sum A_i sin(...)`. Keep `sum Q_i k_i A_i < 1` or crests loop.
  Normals have a closed form.
- **Choosing waves.** Lengths spread geometrically (30 m down to 0.5 m
  over 8 to 12 waves), directions within 30 to 60 degrees of the wind,
  amplitude about 1/40 to 1/120 of length (choppy to calm, my values).
  Tessendorf's FFT ocean is the reference look but an FFT per frame is
  dear on a phone.
- **Shading.** Two baked noise normal layers scrolling apart; Schlick
  Fresnel `F0 = 0.02` to the sky cubemap; depth colour
  `mix(shallow, deep, 1 - exp(-depth * absorption))`; a subsurface lift
  on sunward crests.
- **Foam.** Jacobian `J = (1 + dDx/dx)(1 + dDz/dz) - (dDx/dz)(dDz/dx)`,
  foam where `J < 0.3 to 0.6`; plus shore foam where water depth is
  under 0.3 to 1 m, broken by noise, decaying over time.
- **Cost.** 12 waves on a 128 squared grid is trivial (estimate); the
  fragment side is the cost.
- **Fails as.** A glass sheet, sine regularity, no depth colour or
  shoreline.
- **Source.** GPU Gems chapter 1, Effective Water Simulation from
  Physical Models:
https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models
  and Tessendorf's notes,
  https://people.computing.clemson.edu/~jtessen/reports/papers_files/coursenotes2004.pdf. three.js `Water.js` and
  `Water2.js` use normal-map images: swap in baked noise.

### Weather

- **Rain.** Thousands of stretched instanced quads in a camera box;
  ripples as rings from hashed cell centres; wetness darkens albedo 20
  to 40 percent and drops roughness to 0.1 to 0.3 on up faces, puddles
  below a noise threshold.
- **Snow.** Particles drifting on curl noise; accumulation by `n.y` and
  noise, height-blended. **Fog.** Height fog
  `exp(-density * dist * exp(-falloff * y))` coloured by the sky.
- **Source.** My own summary.

## 7. Animation with no clips

**Best bet for our rooms.**

- Locomotion from a phase that advances with distance, blending a few
  code-made key poses (David Rosen's method), feet planted by
  closed-form two-bone IK.
- Smooth everything with critically damped springs and switch states by
  inertialization (Daniel Holden's articles): two small functions that
  remove most procedural jank.
- Secondary motion as Verlet chains; hit reactions as spring impulses on
  bone offsets; full ragdoll only on death.

### Pose-to-pose with distance-driven phase

- **Steps.** Key poses as joint rotations in code (contact, passing,
  mirrors); `phase += speed * dt / stride` so feet never slide; slerp
  between poses with an ease; blend walk and run sets by speed; stride
  grows with speed (about `0.4 * legLength * speed^0.5`, my estimate); a
  spring-smoothed lean of 5 to 15 degrees into acceleration; IK on top.
- **Start.** Two poses per half cycle; stride 1.3 to 1.6 m walking, 2.5
  to 4 m running (my estimates).
- **Fails as.** Ice skating (phase by time), metronome timing, one gait
  for everyone (hash stride and bounce).
- **Source.** Rosen, GDC 2014,
  https://www.gdcvault.com/play/1020583/Animation-Bootcamp-An-Indie-Approach.

### Procedural walk cycles for bipeds, quadrupeds and many legs

- **Biped feet.** Phase offsets 0 and 0.5; stance for the first 60
  percent (walk) or 35 to 40 percent (run), the planted foot fixed in
  the world; swing on an arc to a predicted landing
  `hip + velocity * stanceTime / 2` raycast to the ground, lift
  `h sin(pi s)` with `h` 0.08 to 0.15 m.
- **Biped body.** Pelvis lowest just after contact and highest
  mid-stance when walking (reversed when running); bob 2 to 4 cm walk, 5
  to 10 cm run; roll 3 to 6 degrees toward the stance leg; shoulders
  twist against the hips; arms swing opposite, 15 to 30 degrees.
- **Quadrupeds.** Walk: left hind 0, left fore 0.25, right hind 0.5,
  right fore 0.75; trot: diagonal pairs at 0 and 0.5; pace: same-side
  pairs; gallop: close pairs (0, 0.1, 0.5, 0.6). The spine flexes, the
  head counter-bobs.
- **Many legs.** Insects: alternating tripods at 0 and 0.5; centipedes:
  leg `k` at phase `k / n`. Or clockless: a leg steps when its foot
  strays past a threshold from rest and its neighbours are planted.
- **Fails as.** Feet through slopes, all legs stepping together, a body
  that ignores its feet (tie body height to the mean planted foot
  height).
- **Source.** Gait phases are standard biomechanics (my summary);
  Spore's locomotion for any morphology, Hecker et al. 2008,
  https://dl.acm.org/doi/10.1145/1360612.1360626 (unverified).

### Inverse kinematics in closed form

- **Two-bone.** Lengths `a`, `b`, target distance `c` clamped to
  `[|a - b| + eps, 0.995 (a + b)]`. Knee by the law of cosines
  `cos(knee) = (a^2 + b^2 - c^2) / (2ab)`; hip offset
  `cos(alpha) = (a^2 + c^2 - b^2) / (2ac)`; aim the chain at the target,
  bend by `alpha` about the axis set by a pole vector, then the knee.
- **Chains.** FABRIK: place joints back from the target at their
  lengths, then forward from the root; 3 to 10 iterations; clamp joint
  limits each pass.
- **Grounding.** Rotate feet to the ground normal (clamped to 30
  degrees); lower the pelvis by the deepest shortfall.
- **Fails as.** Knee pop at full reach (the clamp above plus a spring),
  knee flips (no pole).
- **Source.** https://theorangeduck.com/page/simple-two-joint;
  http://www.andreasaristidou.com/FABRIK.html.

### Springs and critically damped smoothing

- **Formula (Holden).** `y = (4 ln 2 / halflife) / 2`; `j0 = x - goal`;
  `j1 = v + j0 y`; `e = exp(-y dt)`; `x = e (j0
  + j1 dt) + goal`; `v = e (v - j1 y
    dt)`. Stable at any `dt`; for rotations apply it to the scaled-angle-axis difference. Use it instead of `lerp` by a constant for camera, look-at, foot height, lean and sway.
- **Start.** Half-life 0.05 to 0.1 s hands and feet, 0.1 to 0.2 s body,
  0.2 to 0.4 s camera.
- **Secondary motion.** The same spring on the rotation of loose parts,
  driven by the parent's acceleration; breathing as a 3 to 5 s sine on a
  chest shape; 1 to 2 degrees of idle noise on spine and head.
- **Source.** https://theorangeduck.com/page/spring-roll-call.

### Inertial blending

- **Idea.** On a state change, switch to the new pose at once, keep the
  per-joint offset (and its velocity) from the old pose and decay it to
  zero; only one pose is evaluated. Bollo fits a quintic reaching zero
  at `T`; Holden decays it with a spring of half-life `T / 4`; dead
  blending extrapolates the old pose by its velocity.
- **Start.** `T` 0.15 to 0.3 s. **Cost.** Cheaper than a cross-fade.
- **Source.**
  https://www.gdcvault.com/play/1025165/Inertialization-High-Performance-Animation-Transitions;
  https://theorangeduck.com/page/dead-blending.

### Verlet cloth and ropes

- **Steps.** `x_new = x + (x - x_prev)(1 - damping) + a dt^2`; then 4 to
  10 passes of distance constraints: `delta = x2 - x1`,
  `diff = (|delta| - rest) / |delta|`, move each end half of
  `delta * diff` (by inverse mass; pins have zero); push points out of
  body capsules. XPBD adds compliance so stiffness does not depend on
  iterations.
- **Start.** Damping 0.01 to 0.03; a cape 6 by 10 with structural and
  shear links; ropes 10 to 20 points; fixed 60 Hz.
- **Cost.** Hundreds of points per character, well under a millisecond
  in JS (estimate).
- **Fails as.** Rubber stretch, jitter from variable `dt`, cloth through
  the body.
- **Source.**
  https://www.cs.cmu.edu/afs/cs/academic/class/15462-s13/www/lec_slides/Jakobsen.pdf;
  https://matthias-research.github.io/pages/publications/XPBD.pdf;
  https://matthias-research.github.io/pages/tenMinutePhysics/.

### Look-at and aim chains

- **Steps.** Yaw and pitch to the target in character space, clamped
  (yaw 70 to 80, pitch 40 degrees), shared along the chain (spine 0.2,
  chest 0.3, neck 0.2, head 0.3); eyes lead on a 50 to 100 ms spring,
  the head follows at 0.15 to 0.3 s; saccades every 1 to 3 s. For
  aiming, solve so the muzzle axis points at the target.
- **Source.** My own summary.

### Procedural hit reactions and ragdolls

- **Hit.** An angular impulse on the hit bone's spring offset, falling
  off up the chain, plus a short step from the locomotion system.
- **Ragdoll.** Capsules per bone, PBD joint constraints with cone
  limits, ground collision; enter by copying bone velocities; leave by
  inertialization into a code-made get-up pose.
- **Fails as.** Rubber limbs (no limits), explosions (overlapping
  capsules at start).
- **Source.** XPBD above; my own summary.

### Flocking and herds

- **Boids.** Separation (closer than 1 to 1.5 body lengths, weight 1.5
  to 2), alignment (weight 1), cohesion (0.5 to
  1) within 2 to 5 body lengths, plus goal and obstacle terms; clamp
     speed and turn; a uniform grid for neighbours.
- **Herds.** A leader or a Dijkstra flow field to a goal, a fear term
  that spreads through neighbours, grazing with random headings; each
  animal on the gait system at its own speed.
- **Cost.** Hundreds of agents under 1 ms with a grid (estimate).
- **Source.** https://www.red3d.com/cwr/boids/;
  https://www.red3d.com/cwr/steer/.

## 8. Effects

**Best bet for our rooms.**

- Particles moved by curl noise (no clumping), simulated in shaders
  where possible.
- Smoke, fire and magic from domain-warped noise in the fragment shader
  on a few soft quads or shaped meshes, through a blackbody ramp; no
  flipbooks.
- Spell shapes, decals and glows from 2D signed distance functions with
  `exp(-k d)` glow.

### Particle motion from curl noise

- **Formula.** Potential `psi = (n1, n2, n3)` from three offset noises;
  `v = curl psi = (dpsi3/dy - dpsi2/dz, dpsi1/dz - dpsi3/dx, dpsi2/dx - dpsi1/dy)`,
  divergence-free. Ramp `psi` to zero near obstacles so flow goes round
  them. Add rise and wind.
- **Start.** Noise scale about the swirl size (0.5 to 2 m for a
  campfire); speed 0.5 to 2 m/s.
- **Cost.** Tens of thousands of particles in float textures with
  `GPUComputationRenderer`; small systems on the CPU.
- **Source.**
  https://www.cs.ubc.ca/~rbridson/docs/bridson-siggraph2007-curlnoise.pdf.

### Smoke and fire from noise in the shader

- **Fire.** `n = fbm(uv * (2, 3) - (0, t * speed) + warp)`; mask
  `(1 - uv.y)^1.5 * (1 - 2 |uv.x - 0.5|)`; intensity
  `smoothstep(0.3, 0.9, n * mask * 1.6)`; ramp black, deep red, orange,
  yellow, white; additive and HDR for bloom; 3 to 6 staggered quads with
  their own seeds.
- **Smoke.** Lower contrast, premultiplied alpha, soft-particle fade
  `saturate((sceneDepth - depth) / 0.5 m)`, a fake normal from the noise
  gradient lit by the sun, growing and slowing with age.
- **Cost.** Fill rate: under 2 screens of smoke overdraw on a phone,
  half resolution if heavy.
- **Fails as.** Hard quad edges, camera-rolling sprites, uniform
  scrolling.
- **Source.** https://iquilezles.org/articles/warp/; my own summary.

### Trails and lightning

- **Trails.** A ring buffer of 16 to 64 points sampled by distance; a
  camera-facing ribbon offset by
  `normalize(cross(tangent, toCamera)) * width(t)`; noise and fade along
  `uv.x`; taper; Catmull-Rom between samples.
- **Lightning.** Midpoint displacement: offset each midpoint by
  `rand(-1, 1) * length * 0.3 to 0.5`, recurse 5 to 7 times, branch with
  probability 0.2 to 0.4 at 30 to 60 degrees with half length and
  brightness; hot-core ribbons with wide additive glow; flicker 2 to 4
  times over 0.2 to 0.5 s with a light pulse.
- **Source.** Standard methods; my own summary.

### Magic shapes from 2D signed distance functions

- **Primitives.** Circle `length(p) - r`, ring `abs(length(p) - r) - w`,
  segments, polygons, stars and arcs from Quilez's list; angular
  repetition by folding `atan` for runes.
- **Glow.** `exp(-k max(d, 0))` or `1 / (1 + (d k)^2)`; core
  `smoothstep(w, 0, abs(d))` anti-aliased by `fwidth(d)`; animate
  rotation and dashes (`fract` along arc length). Use for ground decals,
  impact rings, shield rims, HUD icons.
- **Source.** https://iquilezles.org/articles/distfunctions2d/.

## 9. Whole worlds

**Best bet for our rooms.**

- Lay each room out from a hand-written graph of places and paths
  (landmark, entrance, where the view opens) and let rules fill between:
  roads by growth rules, blocks split into plots, plots filled by the
  building grammar.
- Use wave function collapse only inside regions whose large structure
  is fixed, never for the whole map.
- Place landmarks first for composition (skyline silhouettes, sight
  lines down streets, a reveal after a bend), then scatter the rest
  around them.

### Roads, plots and districts by rule

- **Road growth (Parish and Müller).** An extended L-system proposes
  segments; global goals steer them (population density, grid or radial
  pattern per district); local constraints fix them (snap to a nearby
  junction, stop at water, trim at crossings, reject steep slopes).
- **Plots.** Faces of the road graph are blocks; inset by half the road
  and pavement; split recursively along the long axis of each piece's
  oriented bounding box with a small random offset until under 200 to
  800 square metres, keeping plots with street frontage.
- **Districts.** Voronoi seeds or low-frequency noise set rules
  (pattern, height, wealth); road widths in a hierarchy of about 20, 10
  and 4 m.
- **Fails as.** Perfect grids, one building height, one road width.
- **Source.** https://dl.acm.org/doi/10.1145/383259.383292 (unverified);
  three.js `CityGenerator.js` (local read).

### Wave function collapse, and when it disappoints

- **Idea.** Each cell holds the tiles still allowed; collapse the
  lowest-entropy cell by weighted choice, propagate edge-socket rules,
  back up or restart on contradiction. 5 to 30 tiles; fixed cells
  (entrances, a road) seeded first.
- **Cost.** Milliseconds up to about 50 by 50 (estimate); contradictions
  grow with size.
- **Disappoints when.** Asked for large structure: it knows only
  neighbours, so paths lead nowhere, nothing is a focal point and local
  motifs repeat. Fix the large structure first and let WFC fill inside
  it, or add global constraints (connectivity, counts).
- **Source.** https://github.com/mxgmn/WaveFunctionCollapse;
  https://www.boristhebrave.com/2020/04/13/wave-function-collapse-explained/;
  https://www.boristhebrave.com/2021/10/31/constraint-based-tile-generators/.

### Dungeon and town grammars

- **Rooms and mazes.** Random non-overlapping rooms, a maze in the gaps,
  doors joined by a spanning tree plus a few loops, dead ends removed.
- **Mission then space.** Write the play as a graph first (start, key,
  lock, boss, reward, a shortcut back), then rewrite it into rooms and
  corridors, so every layout has a reason.
- **Town.** A centre square with the landmark, main roads to the gates,
  side streets, plots; use (house, shop, temple) by distance to the
  centre and main road; buildings by the CGA grammar.
- **Source.**
  https://journal.stuffwithstuff.com/2014/12/21/rooms-and-mazes/;
  Dormans's mission and space grammars (unverified, no stable URL
  confirmed).

### Placing landmarks for composition

- **Rules.** One landmark per main view, silhouetted against the sky;
  long streets aimed at it; hide then reveal it at a bend or gate; clear
  foreground, mid-ground and background; a light or contrast peak on it.
- **Check.** From each spawn and main path render a small view; the
  landmark must be in frame, fill 2 to 10 percent, and not be blocked by
  clutter; move clutter, not the landmark.
- **Variety.** Compton's "10,000 bowls of oatmeal": unique output that
  looks the same. Variety must be nameable (shape, purpose, story), not
  noise.
- **Source.**
  https://galaxykate0.tumblr.com/post/139774965871/so-you-want-to-build-a-generator
  (unverified, Tumblr blocks scripts); the rules are my summary of
  level-design practice.

## Where procedural content usually looks cheap, and the specific fixes

**Best bet for our rooms.**

- Every asset gets three scales of detail and one large-scale variation
  it did not choose itself.
- Break regularity on purpose: symmetry, spacing and repeats are the
  tells.
- Add story: wear where hands and feet go, dirt where water runs, damage
  where something happened.

- **Uniform noise.** Modulate every noise by a meaningful mask
  (curvature, occlusion, up, flow, nearness to a road) and a much
  lower-frequency noise, so some areas are calm and some busy.
- **No large-scale variation.** A 10 to 100 m layer on everything (tint,
  wetness, dirt, grass height) and a hashed plus or minus 5 to 10
  percent value per instance.
- **No storytelling.** Wear on handles, steps and kerbs; drips under
  sills; soot above chimneys and lamps; moss on the shaded side; leaves
  in corners; one broken thing per scene.
- **Perfect symmetry.** 1 to 3 percent left-right difference on faces,
  swapped bays on facades, never mirrored trees, random yaw on every
  instance.
- **Even spacing.** Poisson disc, then clusters (children around
  parents) and gaps; scale skewed toward small.
- **No bevels.** Chamfers in every profile and face-weighted normals: a
  highlight on every visible edge.
- **One noise frequency.** Three layers 4 to 10 times apart,
  domain-warped, rotated between octaves.
- **Tiling.** Hex-tiling on large surfaces, a low-frequency macro
  variation multiplied in, and hashed SDF decals (stains, cracks,
  patches) that break the period.
- **Clean saturated colour.** Albedo in physical ranges (most natural
  materials 0.04 to 0.6 linear, fresh snow about 0.8 to 0.9),
  desaturated; let light and atmosphere add colour.
- **Floating parts.** The most common failure in the 2026 code-modelling
  benchmark below. Test connectivity (each part touches its parent) and
  ground contact (lowest point within 2 cm, or sunk on purpose).
- **Oatmeal.** Fewer, more different named archetypes, with variation
  inside each.

## How to judge a procedural asset without an artist

**Best bet for our rooms.**

- Render a fixed turntable and a silhouette sheet for every asset
  headless, with a real reference photo beside it on one board for the
  agent to compare.
- Run the numeric checks that need no taste first: silhouette, value and
  roughness ranges, three detail scales, repetition, contact, triangle
  density.
- Fix one defect class per loop and stop after a fixed number of rounds,
  as the img2threejs skill and the 2026 agent papers do.

- **Silhouette.** Black on white at 64 and 128 pixels from 4 to 8
  directions: identifiable from shape alone. Across a kit or cast, a
  pairwise silhouette overlap (intersection over union) above about 0.85
  means two assets read as one (my threshold).
- **Turntable.** 8 views at 45 degrees plus top and high three-quarter,
  under game light and a neutral studio light; look for holes, floating
  parts, flipped normals, an undesigned back. img2threejs learned this
  the hard way: a hole through a skull, a hat at hip height and a
  floating charm survived eight front-only rounds (`SKILL.md` step 7a,
  local read).
- **Reference photo.** A photo of the real thing, on the review board
  only, never shipped or sampled; compare proportions, part count, edge
  sharpness, value range and detail per scale.
- **Greyscale.** In luminance the subject separates from its background
  and the big forms read before the details.
- **Numbers.** Linear albedo within about 0.02 to 0.9 (scene mean 0.1 to
  0.3); roughness standard deviation above about 0.05 per asset; energy
  in three band-passed frequency bands of the screenshot; no
  autocorrelation peak above about 0.5 at a tile period; no
  inter-penetration (img2threejs `self_intersection.py`,
  `attachment_anchor.py`); no back-facing triangles in a closed mesh; no
  shading seams below the crease angle; about one triangle per 4 to 10
  screen pixels at typical distance; a non-zero mirror (Hausdorff)
  distance for organic things. Thresholds are mine.
- **Order.** Deterministic checks first; a failure blocks the vision
  review, as img2threejs enforces (`grimoire/review/gates_reference.md`,
  local read).

## Baking and budgets for a phone

**Best bet for our rooms.**

- Build: everything slow and deterministic (erosion, SDF meshing, CSG,
  skin weights, curvature and occlusion, LODs) into quantised binary
  buffers the game ships, rebuildable from a seed.
- Load: cheap expansion (lofts and lathes, instance matrices,
  texture-array bakes on the GPU, scatter).
- Frame: only what moves or depends on the camera (wind, water,
  particles, animation, sky on sun change).

- **Seeds.** Use a seeded PRNG (mulberry32, as every three.js generator
  does), never `Math.random`, so the binary is a cache of code, not a
  source.
- **Quantise.** Positions as normalised 16-bit integers within the
  bounds, normals octahedral in two values, UVs 16-bit, masks 8-bit
  RGBA: about 16 to 20 bytes per vertex instead of 32 to 48
  (meshoptimizer's encoders do this).
- **Triangles (900k worst view).** My planning split for a dense outdoor
  view: terrain 150k to 250k (chunked, distance LOD), vegetation 250k to
  350k (instanced, impostors past 60 to 100 m, grass capped), buildings
  and props 200k to 300k, characters 50k to 100k (hero 25k to 40k, crowd
  2k to 8k). Two to four LODs per mesh at build (meshoptimizer, ratios
  about 0.5, 0.25, 0.1), switched by screen size.
- **Draw calls (280 worst view).** One uber-material per family
  branching on a baked `partId` and a texture-array layer, as three.js's
  city generators do; instance everything repeated; merge static props
  per chunk; drop small casters from the shadow pass, which doubles
  caster draws.
- **Memory (2 GB tab).** Textures dominate: about 5.6 MB per 1024
  squared RGBA8 layer with mips, so 30 layers is about 170 MB. If that
  hurts, encode the baked layers to KTX2 at build and transcode to ASTC
  on iOS. That is still code-made content, but the manual must say
  whether "no generated images" allows shipping a bake of our own shader
  (my reading: yes, the shader is the source). Geometry at 20 bytes per
  vertex: 1M vertices is 20 MB. Keep CPU copies only where gameplay
  needs them (heights, collision).
- **Load time.** Under about 1 to 2 s of generation on the phone:
  profile each generator on device, move any over 50 ms to build, run
  the rest in a Web Worker returning transferable typed arrays.
- **Shaders.** One or two noise octaves per pixel at most in the main
  pass; the rest baked; distance-gate expensive terms on a coherent
  condition, as three.js's terrain and forest materials do (local read).
- **Measure.** `renderer.info.render.triangles` and `.calls` on a
  scripted worst-view camera path; fail the build when a view goes over.

## three.js 0.187 generators: what each does and what to lift

All live in `node_modules/three/examples/jsm/generators/` (city pieces
in `generators/city/`), written for `three/webgpu` with TSL materials.
Lift geometry and placement as is; port materials to GLSL. Each takes a
seed (mulberry32).

- **`TerrainGenerator.js`.** A height grid (200 units, 192 segments)
  from domain-warped, derivative-damped Perlin fBm (5 octaves,
  lacunarity 1.97, gain 0.5, erosion 0.7, warp 0.35) with a 37 degree
  rotation per octave, a valley power curve, then 12 thermal passes;
  alternating quad diagonals; `sampleHeight` and `sampleSlope`. Its
  material layers grass, dry grass, a forest band, rock with two strata
  frequencies and lichen, scree, patchy snow, damp hollows and aerial
  perspective from altitude, slope and three noise scales, with a
  distance-gated surface-gradient bump. **Lift:** all of it.
  **Missing:** hydraulic erosion and a flow map, chunks and LOD,
  height-blended layers.
- **`ForestGenerator.js`.** Up to 500k trees in one instanced draw of a
  lumpy 12-vertex icosphere, by rejection sampling against an altitude
  band, slope floor and patch noise, with a feathered tree line; squared
  scale skew; baked per-instance colour drift; a stochastic distance
  cull in the shader driven by a separate camera uniform so the shadow
  pass culls the same trees. **Lift:** the rules, the baked attributes,
  the cull and its camera lesson. **Replace:** the blob with real trees
  near the camera; rejection with Poisson disc where spacing shows.
- **`TreeGenerator.js`.** The recursive tapered-tube tree of section 4;
  branches only. **Lift:** all of it; add leaf cards and a wind
  attribute (branch level, distance from trunk).
- **`CityGenerator.js` and `city/`.** A grid of blocks and lots; each
  lot a `SkyscraperGenerator` tower (tripartite grammar, chamfered
  footprint, arcade, shaft, crown, cornices, piers, windows, finials,
  storefronts, one non-indexed geometry with `partId`); sidewalks with
  kerbs; street furniture generators (streetlight, traffic light, bench,
  hydrant, trash can, street tree, cars lofted with wheel arches and
  lathed tyres, pedestrians with lofted limbs in two poses), each built
  once, instanced along block edges facing the road, dressed by one
  material branching on `partId`. **Lift:** the `partId` one-material
  pattern (the big draw-call saver), `bakeGroups` (instances written
  straight into preallocated typed arrays, not `mergeGeometries`), the
  grammar, the "faces +Z on y = 0" placement contract, the car and
  person lofts.
- **Also in 0.187.** `geometries/LoftGeometry.js`; `misc/Sculptor.js`, a
  SculptGL port (clay, brush, inflate, smooth, flatten, pinch, crease;
  dynamic subdivision and decimation) with
  `strokeFromRay(ray, worldRadius)`, so an agent can sculpt by script
  with rays instead of in Blender (I did not run it in Node);
  `math/MeshSurfaceSampler.js` for scattering on meshes;
  `misc/ConvexObjectBreaker.js` for plane fracture; `objects/Sky.js`;
  `objects/MarchingCubes.js`; `modifiers/SimplifyModifier.js`;
  `misc/GPUComputationRenderer.js` for erosion and particles (all local
  read).

## The two local skills, and how the manual should point to them

- **img2threejs.** Reference image to procedural three.js TypeScript
  through a gated, resumable pipeline: state file, quality contract,
  detail inventory, JSON sculpt spec, locked passes (blockout,
  structure, form, material, lighting, interaction, optimisation),
  deterministic gates before vision review (turntable,
  self-intersection, attachment, chirality, scalp exposure, part
  coverage), 3 corrections per pass and 6 in total. Its geometry covers
  lathe, tube, tapered sweep with parallel transport, variable-thickness
  loft, implicit SDF up to 64 cubed, Catmull-Clark up to 4 levels,
  decimation before skin binding and canon proportions without a
  reference; its grimoire covers heads, hair routes, and skin and cloth
  materials in three.js.
- **img2-character.** A plugin adding rigging and animation: GLB
  skeleton and joint order, mesh parity (rigging may only add
  attributes), skin conditioning across overlapping parts, geodesic
  skinning, clip measurement, action design, a TypeScript runtime
  emitter and a twelve-check rig gate where an unmeasured check is never
  a pass. Its two binding lessons apply to any code rig: build the
  `Skeleton` only after `updateMatrixWorld(true)`, and bind at identity
  in attached mode.
- **Conflicts.** img2threejs step 2c, projection-first fidelity, puts
  de-lit photo pixels on the mesh: a scanned texture, banned. Its
  GLB-mediated track and img2-character's "read the rig from the GLB"
  need a downloaded or generated model: banned. The manual should say:
  generic or `character` profile, never projection, never a GLB input,
  the reference image only as a review target, skeletons built in code.
- **Pointers.** At the moment of need, one line each: hero prop or
  character, run img2threejs from `forge/next.py` skipping 2c; hair,
  `grimoire/character/stylized_hair_threejs.md`; head,
  `grimoire/character/head_construction.md`; skin and cloth,
  `grimoire/build/threejs_skin_and_cloth_materials.md`; before a rig is
  done, the img2-character gate. The skills suit hero assets; the
  generators here suit the hundreds of world assets.

## Agents writing procedural 3D in code: 2025 and 2026 methods we can use

- **LL3M (Aug 2025).** Agents plan, retrieve API docs, write, debug and
  refine code, critiquing code and renders, with a shared code context
  of attempts. Lesson: give the agent our generator API as retrievable
  examples and keep its attempts in context.
  https://arxiv.org/abs/2508.08228.
- **ShapeCraft (NeurIPS 2025).** A graph of part shape programs parsed
  from the prompt, refined with painting. Lesson: decompose first, one
  function per part. https://arxiv.org/abs/2510.17603.
- **Procedural Scene Programs (SIGGRAPH Asia 2025).** Layouts as
  programs; mistakes fixed by program search, not another model call.
  Lesson: let code repair placement (collision, support, reach).
  https://arxiv.org/abs/2510.16147.
- **VIGA (Jan 2026).** Write, run, render, compare, revise, with a
  multimodal memory; reported gains over one-shot of 35 percent on
  BlenderGym and 125 percent on its BlenderBench. Lesson: the render
  loop beats a better first draft. https://arxiv.org/abs/2601.11109.
- **3DCodeBench (May 2026).** Twelve vision-language models as code
  modellers; more thinking and refinement turns help; most failures are
  API mismatches, and good renders often have floating parts. Lesson:
  pin the API (three.js 0.187 types and our helpers) and gate
  connectivity in code. https://arxiv.org/abs/2606.01057.
- **Procedura (Aug 2026).** Parametric programs of named parts joined by
  typed, checked mates; positions computed from mated frames; each part
  accepted after compile, mate and connectivity checks; a vision critic
  makes one diagnosed fix per round; reported sharpest edges. Lesson:
  sockets on every part, one fix per round.
  https://arxiv.org/abs/2608.26238.
- **Agreement.** Code is the asset; decompose into named parts; check
  structure in code before looking; render several views; fix one thing
  at a time; remember attempts. img2threejs already enforces most of
  this for single assets.
