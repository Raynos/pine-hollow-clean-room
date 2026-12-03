# Reference games: how the look and feel is made

> Written by: Claude (lane fable-gfx-refs)

> **State:** research notes, 2026-12-02, behind [HOW-TO-GRAPHICS-BIBLE.md](../HOW-TO-GRAPHICS-BIBLE.md) (first written for the old remaster manual) and the
> audit. Not maintained after that date.

Web sources only. `(unverified)` means no source confirmed it. Without
the tag, the line is backed by the URL given, which may be a secondary
write-up of a talk rather than the talk itself.

Reading order: each game has a verdict, then its techniques (name: idea,
source), then the transfer verdict for a procedural three.js phone game.
Part 2 is the cross-cutting craft list.

---

## Part 1. The seven games

### 1. Genshin Impact (miHoYo / HoYoverse, Unity, custom pipelines)

**Why it reads as AAA:** almost nothing is "high-end". It looks AAA
because one consistent style is applied everywhere, from cloud shapes to
grass tint, and because the characters are shaded by hand-authored rules
(face shadow masks, tinted shadow colours) rather than by physics. The
scene is PBR-based but stylised, and characters get a separate pass so
they always read cleanly against it. The talk's stated rule was to
prefer mature, practical techniques over flashy ones that fight the art
style.

Primary sources:
- Unite Seoul 2020, Zhenzhong Yi, console rendering pipeline (Japanese
  dub plus slides):
  https://www.docswell.com/s/UnityJapan/KWRPQ5-210617-unity-dojo20211mihoyozhenzhongyi
- English summary of that talk:
  https://nugglet.github.io/posts/2022/12/console_graphics_rendering_pipeline_genshin_impact
- GDC 2021, Haoyu Cai, "Crafting an Anime Style Open World":
  https://gdcvault.com/play/1027538/-Genshin-Impact-Crafting-an ;
  Famitsu report with the rendering detail:
  https://www.famitsu.com/news/202107/23228135.html
- GDC 2021 AI talk (Famitsu report):
  https://www.famitsu.com/news/202107/22228078.html
- Sister title Honkai Impact 3rd, Unite Tokyo 2018, anime rendering:
  https://docswell.com/s/UnityJapan/KWLQP5-unite-tokyo-20183rd

Techniques:
- **Split character and scene passes:** characters and the world render
  in separate passes; characters are lit in real time, take environment
  colour and receive tree shadows, with artist-set shadow darkness and
  environment tint. Source: Famitsu GDC 2021 report (above).
- **Face shadow mask driven by light direction:** standard N·L makes
  ugly face shadows, so a custom mask decides the shadow edge for each
  light angle. Source: Famitsu GDC 2021 report. The community
  reverse-engineering is a threshold/SDF texture sampled against the
  light's yaw: https://github.com/NoiRC256/URPSimpleGenshinShaders
  (community, not official).
- **Tinted shadow colour, not darkening:** a shadow colour map
  multiplies base colour so shadows shift hue; hair uses Kajiya-Kay
  style highlights. Source (community breakdown):
  https://tianc377.github.io/posts/StylizedCharacterRendering
- **8-cascade shadow maps with caching:** cascades 1 to 4 update every
  frame, plus one of cascades 5 to 8 in round robin. Source: nugglet
  summary.
- **Penumbra mask:** a full-screen mask marks lit, shadowed and edge
  pixels so the 11-tap Poisson filter runs only on edges (about 35%
  cheaper). Source: nugglet summary.
- **Capsule AO for characters:** capsules on arm, neck and torso bones
  cast soft occlusion; static objects carry precomputed AO volumes; HBAO
  runs at half resolution. Source: nugglet summary.
- **Runtime-relit probes for time of day:** reflection cubemaps are
  relit from a mini G-buffer and updated across frames; ambient is
  3-band SH per probe with prebaked shadow SH; an interior mask
  separates indoor and outdoor probes. Source: nugglet summary.
- **Froxel volumetric fog plus separate god rays:** fog is ray-marched
  in view-aligned voxels that match the light clusters; god rays are a
  separate higher-resolution ray march because fog-based rays looked too
  soft. Source: nugglet summary.
- **Authored clouds:** artists draw cloud silhouettes, keyframe their
  growth, a tool bakes the keyframes into gradient maps, and light and
  rim maps hold a 24-hour lighting response. Source: Famitsu GDC 2021
  report.
- **Terrain and foliage stylisation:** up to 8 terrain layers plus a hue
  control for regional colour; grass meshes store one vertex colour
  tinted by artists; cliffs blend 3 textures with near, mid and far
  variants; trees get a minimum light floor in shadow so foliage never
  goes black. Source: Famitsu GDC 2021.
- **Tone-mapper hue shift kept in the LUT:** the HDR path preserves hue,
  so the SDR curve's pleasing hue shift is baked into the grading LUT.
  Source: nugglet summary.
- **AI LOD:** LOD0 to LOD2 by distance and combat state; LOD1 hides the
  mesh but keeps moving, LOD2 also pauses; 30 NPCs cost about 0.5 ms
  after this. Source: Famitsu AI report.
- **Combat feel (hit stop, shake, VFX readability):** no official source
  found. Visible elemental colour coding of every reaction is the
  readability tool (unverified as a stated design rule).

Transfers to a procedural three.js browser game on a phone:
1. Face shadow threshold texture: **yes.** Generate the threshold map in
   code (or skip faces and use a smoothed half-Lambert with a fixed face
   normal).
2. Tinted shadow colour plus minimum light floor on foliage: **yes.** A
   `onBeforeCompile` patch on MeshLambert/Standard material; costs
   nothing.
3. Authored clouds as gradient-mapped billboards: **yes.** Procedural
   noise silhouettes, one gradient texture indexed by time of day.
4. Penumbra-only shadow filtering and cascade caching: **partly.**
   three.js has no CSM caching; update far cascades every Nth frame by
   hand.
5. AI LOD with hidden-but-moving NPCs: **yes.** Pure game-loop logic.

---

### 2. Zelda: Breath of the Wild and Tears of the Kingdom (Nintendo)

**Why it reads as AAA:** not fidelity. It reads as AAA because the world
is built in three distance bands, each tuned to read cleanly, because
the lighting is fully dynamic (nothing baked), and because landmarks are
placed so you always see something you want to reach. Restraint in the
UI and the sound (no looping overworld music, wind that circles the
player) makes the world feel open. Every system reacts to every other,
so the world reads as physical rather than decorated.

Primary sources:
- CEDEC 2017 translations (Matt Walker), index:
  https://www.thefamicast.com/2017/12/cedec-talks-translated-making-of-breath.html
- Art and implementation of 3D graphics (Takizawa, Dohta):
  https://www.thefamicast.com/2017/12/part-5-art-and-implementation-of-3d.html
- Field level design, Fujibayashi and Yonezu (Japanese report):
  https://game.watch.impress.co.jp/docs/news/1078569.html ; English gist
  of four talks:
  https://gist.github.com/idbrii/e39fe96279aa1670319bfa521d907399
- Triangle rule write-up:
  https://gamedeveloper.com/design/5-design-lessons-learned-from-i-the-legend-of-zelda-breath-of-the-wild-i-
- UI talk (Japanese): https://www.famitsu.com/news/201709/04141037.html
- Sound talk (Japanese):
  https://game.watch.impress.co.jp/docs/news/1078827.html
- GDC 2017 talk summary:
  https://www.engadget.com/2017/03/12/breath-of-the-wild-gdc-talk/
- TotK GDC 2024 ("multiplicative gameplay", physics):
  https://gamedeveloper.com/programming/how-nintendo-did-the-impossible-with-tears-of-the-kingdom-s-physics-system

Techniques:
- **Three distance bands:** near, mid and far each get their own visual
  treatment so no band looks ambiguous; detail drops with distance on
  purpose (plant detail everywhere looked cluttered). Source: Famicast
  part 5.
- **Parameter diet:** over 200 look parameters were cut to 50, split
  across the three bands. Source: Famicast part 5.
- **Nothing precomputed:** sun as main light, depth shadows, dynamic
  cubemap, diffuse ambient; every light updates instantly as time and
  weather move. Source: Famicast part 5.
- **1,440 world looks:** weather × time of day × colour grading
  combinations. Source: Famicast part 5.
- **Airborne particles catch sunlight:** haze particles give colour and
  depth, most after rain; "what looks effective over what is physically
  correct". Classic fog only for special places (Lost Woods,
  sandstorms). Source: Famicast part 5.
- **Triangle rule:** big triangles are landmarks, medium ones block the
  view and create reveals, small ones set tempo; rectangles hide
  completely. Source: idbrii gist, Game Developer article.
- **Gravity (attraction points):** stables, shrines, towers and camps
  pull the player; strength varies by size, preference and day/night;
  from a tower you always see the next lure. Source: game.watch field
  design report.
- **Real-world scale:** Kyoto maps set sight distances and object
  density (convenience-store counts). Source: game.watch field design
  report.
- **Only essential UI:** information only when needed, one off-white
  "Zelda White", borderless text, hearts flash white on damage, a Pro
  HUD to remove more. Source: idbrii gist (UI talk).
- **Wind as three orbiting sound emitters; no looping overworld music:**
  sparse random piano phrases; base noise changes with indoor/outdoor,
  water, plants, time, rain. Source: game.watch sound report.
- **Multiplicative gameplay:** build systems that make fun happen, not
  fun moments; in TotK every object has mass and velocity. Source: GDC
  2017 and 2024 summaries above.
- **Dynamic resolution to hold 30 fps.** Source:
  https://www.nintendolife.com/news/2017/03/zelda_breath_of_the_wild_uses_dynamic_resolution_scaling_to_maintain_performance
- **Grass, wind animation, character shading, combat hit stop:** no
  credible developer source found. Light probes with PBR plus "artistic
  flair" is a fan analysis only:
  https://www.resetera.com/threads/zelda-breath-of-the-wild-the-technical-analysis.8197
  (unverified).

Transfers to a procedural three.js browser game on a phone:
1. Three distance bands with separate tuning: **yes.** Three
   fog/tint/detail presets keyed to distance; drop small props beyond
   the near band.
2. Triangle rule and gravity in layout: **yes.** A placement rule for
   the zone generator: one big silhouette in view at all times, mid
   blockers between.
3. Time × weather × grade as a small parameter set: **yes.** About 50
   named parameters interpolated by time of day; cheap and data-driven.
4. Sunlit haze particles: **yes.** A few hundred additive points with a
   view-to-sun phase term.
5. Fully dynamic lighting with no bake: **partly.** One sun shadow plus
   a hemisphere ambient fits a phone; a dynamic cubemap per frame does
   not.

---

### 3. Elden Ring (FromSoftware)

**Why it reads as AAA:** the renderer is ordinary (a frame study calls
its production "weak" on LODs), yet the frames look like paintings. That
comes from composition: every vista is laid out with value contrast, a
lit destination, an odd element and a landmark (the Erdtree) on the
skyline. The atmosphere is art-directed rather than physical: fog colour
by compass direction, a green sky in Limgrave, the sky darkened on one
side so the golden tree pops. Enemy attacks read because their poses and
timings are designed around human reaction time.

Primary sources:
- CEDEC 2022, Sato and Ninomiya, "Atmospheric expression in ELDEN RING:
  skybox and volumetric fog" (Japanese):
  https://game.watch.impress.co.jp/docs/kikaku/1434499.html
- CEDEC 2025, Sato and Katahira, "Reading the world of ELDEN RING
  through background layout" (Japanese):
  https://cgworld.jp/article/202508-cedec-eldenring.html
- Frame breakdown:
  https://mamoniem.com/behind-the-pretty-frames-elden-ring/
- Akiman on why it holds up:
  https://automaton-media.com/en/news/this-is-what-it-means-to-be-good-at-art-capcom-veteran-akiman-on-why-elden-rings-environments-stand-out-even-among-higher-fidelity-aaas/
- Enemy attack anatomy (Dark Souls 3, same studio):
  https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3

Techniques:
- **Skybox build order:** blue sky, add clouds, set an un-earthly
  atmosphere colour (green in Limgrave), radial vignette on sky and
  clouds, darken one direction so the landmark stands out, then
  per-direction fog colours. Source: CEDEC 2022.
- **Fog colour by compass direction:** fog takes a different colour per
  direction, not only toward or away from the sun. Source: CEDEC 2022.
- **Fog light intensity by distance:** near stays sharp, far melts into
  haze; sunlit/shade contrast and light shafts are pushed. Source: CEDEC
  2022.
- **Placed fog volumes and height-map fog:** volumes emphasise arches; a
  height map shapes fog and cloud to the terrain (first in Liurnia).
  Source: CEDEC 2022.
- **Painted cloud billboards hide distant cliffs.** Source: CEDEC 2022.
- **Storms by scrolling a fog volume's 3D texture,** with view distance
  cut inside storms for readability. Source: CEDEC 2022.
- **Tornadoes as a directional blur post-effect,** because a mesh
  tornado looked like rock up close. Source: CEDEC 2022.
- **Erdtree god rays are a transparent textured mesh,** not the
  light-shaft pass. Source: mamoniem frame breakdown.
- **Cloud dome with flow maps:** a flattened second dome, 8 cloud
  textures, flow-map animation, two layers for parallax. Source:
  mamoniem.
- **Dither fade, not alpha blend:** an 8×8 dither texture fades foliage,
  cloth, NPCs and enemies. Source: mamoniem.
- **Five shadow cascades, half-res temporal SSAO, irradiance volumes
  plus cubemaps, Reinhard tone map, 3D LUT grade, 7-level bloom chain.**
  Source: mamoniem.
- **Layout rules against monotony:** vary repeated shapes without losing
  direction; S-curve paths; add straight lines against curves; asymmetry
  in depth; contrast by value, not hue; light the destination; raise
  only the central focal elements. Source: CEDEC 2025.
- **Incongruous element:** put one object, colour, light or texture that
  does not belong on the landmark or a big screen area; light distant
  clouds differently from the scene. Source: CEDEC 2025.
- **Spend quality at viewpoints:** the transition points where the path
  turns the camera toward the landscape; review areas as still frames.
  Source: CEDEC 2025.
- **Combat readability in arenas (Nightreign):** occluders over enemies
  turn into translucent phantoms; emissive glow is turned down near
  enemies; ground telegraphs are spaced out and fade near the camera.
  Source: CEDEC 2025.
- **Attack anatomy:** readable opening pose; wind-up plus hit at least
  about 340 ms; hitbox live 2 to 4 frames; end pose at least 170 ms so
  the player sees it ended; recovery is the punish window. Source: Dark
  Souls 3 article.
- **Beauty needs something tragic:** Miyazaki's stated aim.
  https://pcgamer.com/games/rpg/i-asked-dark-souls-director-hidetaka-miyazaki-about-his-now-legendary-undead-dragon-quote-and-he-had-a-great-response-something-beautiful-needs-something-depraved-or-tragic-to-embolden-that-beauty
- **Hit stop values, camera, HUD, locomotion:** no credible source
  found. Hit stop reduced on small enemies is one forum post
  (unverified).

Transfers to a procedural three.js browser game on a phone:
1. Per-direction fog colour plus sky darkened behind the landmark:
   **yes.** A few lines in the fog and sky shaders; zero cost.
2. Layout rules (lit destination, value contrast, odd element): **yes.**
   Rules for the zone generator and the look-loop review.
3. Landmark god rays as a textured transparent mesh: **yes.** Far
   cheaper than a post pass and fully art-directable.
4. Dither fade for LOD and occluders: **yes.** Alpha-hashed or
   Bayer-dithered discard keeps depth writes and avoids sorting.
5. Attack timing budget (340 ms tell, 170 ms end pose): **yes.** Data
   for every enemy attack definition.

---

### 4. The Witcher 3 (CD Projekt RED, REDengine 3)

**Why it reads as AAA:** density and weather. Vegetation is layered (big
trees, small trees, ferns, grass) and moves with wind that rises before
a storm. The sky is a stack of cheap, well-tuned tricks (cloud domes,
rain shaft cylinders, star twinkle) that change with time and weather.
Fog has a front, middle and back colour relative to the sun, so every
frame has a warm and a cool side. Grading blends up to three LUTs.
Points of interest guide the player, and the team moved terrain to open
sight lines.

Primary sources:
- astralcode, "Reverse engineering the rendering of The Witcher 3", 24
  parts, index:
  https://astralcode.blogspot.com/2018/11/reverse-engineering-rendering-of.html
- GDC 2014, Marcin Gollent, "Landscape Creation and Rendering in
  REDengine 3":
  https://www.gdcvault.com/play/1020394/Landscape-Creation-and-Rendering-in
- SIGGRAPH 2015, Krzyścin, "Building the World of The Witcher 3"
  (abstract):
  https://history.siggraph.org/wp-content/uploads/2022/10/2015-Talks-Krzyscin_Building-the-World-of-The-Witcher-3-Wild-Hunt.pdf
- SIGGRAPH 2015, Török and Krzyścin, "The rendering features of The
  Witcher 3":
  https://history.siggraph.org/learning/the-rendering-features-of-the-witcher-3-wild-hunt
- World building interview (environment art):
  https://80.lv/articles/world-building-of-witcher-3/
- REDengine 3 interview:
  https://80.lv/articles/the-witcher-3-interview-a-deeper-look-into-redengine-3/
- GDC 2016, Tomsinski, cinematic dialogues:
  https://gdcvault.com/play/1022988/contactUs

Techniques:
- **Screen-space fog with front, middle and back colours:** blend by the
  squared view·sun dot; a separate "aerial" layer; 16-step height ray
  march for density; AO reduces fog in crevices; sky reuses the same
  maths. Source: astralcode part 15
  https://astralcode.blogspot.com/2019/06/reverse-engineering-rendering-of.html
- **Up to three blended LUTs:** 512×512 LUTs, each with scale and
  influence, blended per frame (e.g. 20% grade influence). Source:
  astralcode part 18
  https://astralcode.blogspot.com/2020/03/reverse-engineering-rendering-of_11.html
- **Eye adaptation:** lerp of average luminance toward the current frame
  with separate up and down speeds. Source: astralcode part 2
  https://astralcode.blogspot.com/2017/10/reverse-engineering-rendering-of.html
- **Sky tricks:** sun glow as pow(view·sun); star cubemap rotated around
  the moon axis; per-star twinkle from integer noise. Source: astralcode
  part 12
  https://astralcode.blogspot.com/2019/03/reverse-engineering-rendering-of_17.html
- **Cirrus clouds:** a flattened dome with two scrolling tiled textures
  (normal plus shape, noise), lit by N·L to the sun, faded near the
  camera so they sit on the horizon. Source: astralcode part 14
  https://astralcode.blogspot.com/2019/05/reverse-engineering-rendering-of.html
- **Distant rain shafts:** additive cylinders with scrolling noise and a
  depth mask so mountains show through. Source: astralcode part 10
  https://astralcode.blogspot.com/2019/01/reverse-engineering-rendering-of.html
- **Light shafts:** isolate bright unoccluded sky pixels, two radial
  blurs from the sun, add. Source: astralcode part 20
  https://astralcode.blogspot.com/2020/01/reverse-engineering-rendering-of.html
- **Lightning, moon phases, Milky Way, shooting stars, sharpen,
  vignette, chromatic aberration:** each a part of the astralcode series
  (index above).
- **Witcher senses:** intensity map plus outline map plus fisheye, a
  model for a "highlight interactables" mode. Source: astralcode parts
  13a to 13c.
- **Terrain clipmaps:** streamed elevation, control and colour clipmaps;
  slope thresholds in the control map pick background vs overlay
  material; a colour (tint) map breaks tiling. Source: Gollent GDC 2014
  (slides seen via an unofficial Scribd copy).
- **Brush vegetation by terrain type:** separate brushes for fields,
  meadows, swamps, forests; place big trees, then small trees, then
  ferns and grass; then a hand composition pass. Source: 80.lv world
  building.
- **Mood by colour, mist and dead trees; points of interest guide; a
  mountain replaced by a lake to open a sight line.** Source: 80.lv
  world building.
- **Soft blend between shadow cascades; cheaper hair (per-vertex fog).**
  Source: 80.lv REDengine 3 interview.
- **Wind before storms:** foliage intensity sells the weather change.
  https://www.pcgamer.com/the-witcher-3s-wobbly-bushes (SpeedTree wind;
  the exact wind model is unverified).
- **Generated cinematic dialogues:** a dialogue system placed cameras
  and gestures for most conversations (GDC 2016). Exact numbers
  unverified.

Transfers to a procedural three.js browser game on a phone:
1. Three-colour sun-relative fog: **yes.** Replace three.js fog with a
   custom chunk; this alone gives warm/cool depth to every frame.
2. Cloud domes and rain shafts as textured geometry: **yes.** Procedural
   noise textures, additive blending, no volumetrics.
3. Two or three LUT blend by time and region: **yes.** 32³ LUTs
   generated in code, blended in one post pass.
4. Layered vegetation placement by terrain type: **yes.** Order and
   density rules for the zone generator.
5. Clipmap terrain with slope material and tint map: **partly.** A tint
   map and slope blend are cheap; full clipmaps are overkill for a small
   zone.

---

### 5. Guild Wars 2 (ArenaNet)

**Why it reads as AAA:** art over graphics. ArenaNet chose a painterly,
illustrative look and applied one visual language to UI, cinematics,
loading screens and marketing, so the game looks like its concept art.
The art director's stated rule is that the ideas lead and the effects
follow, which is why a 2012 renderer still holds up. Documentation on
its rendering is thin; the one recent official technical post is about
shadows.

Primary sources:
- Daniel Dociu, GDC 2010 art direction talk (report):
  https://www.engadget.com/2010-03-16-gdc10-arenanets-daniel-dociu-discusses-the-art-of-guild-wars-2.html
- Dociu interview on unified painterly style:
  https://www.engadget.com/2011-04-04-daniel-dociu-talks-guild-wars-2-art-direction.html
- Horia Dociu, designed not to date:
  https://www.gamedeveloper.com/art/how-the-art-of-i-guild-wars-2-i-is-designed-not-to-look-dated-over-time
- Official shadow tech post (2025):
  https://www.guildwars2.com/news/improved-shadow-technology-lands-in-guild-wars-2-visions-of-eternity
- GDC 2010 "Designing Guild Wars 2 Dynamic Events":
  https://gdcvault.com/play/1013691/Designing-Guild-Wars-2-Dynamic
- Creative Bloq on VFX and animation:
  https://www.creativebloq.com/3d/video-game-design/youre-not-supposed-to-notice-it-inside-the-hidden-art-of-animation-and-vfx-in-guild-wars-2

Techniques:
- **One visual language everywhere:** cinematics, UI and branding
  unified into a hand-crafted painterly style. Source: Engadget 2011.
- **Painterly UI with brush-stroke shapes and animations.** Source:
  Engadget 2011 and the Tap Repeatedly interview it cites.
- **Loading screens are concept paintings of the map you enter.**
  Source: https://wiki.guildwars2.com/wiki/Loading_screen
- **Ideas lead, effects follow; illustration as the model.** Source:
  Game Developer (Horia Dociu).
- **Cascaded shadows placed dynamically,** Poisson disc sampling with
  Gaussian weights, plus **screen-space shadows** ray-marched on depth
  for grass and small details. Source: official shadow post.
- **Painterly stroke gives effects their punch; effects support
  animation without drawing attention.** Source: Creative Bloq VFX
  article (body not fully readable; quoted from search snippets).
- **Dynamic events instead of quests:** events change the world state as
  players act; NPCs reward participation. Source: GDC 2010 listing.
- **Leaner HUD for a "lean back" console experience** (stated for the
  next game).
  https://techradar.com/gaming/arenanet-studio-head-says-guild-wars-3-will-have-significantly-less-ui-elements-on-the-hud-for-an-mmo-we-very-intentionally-designed-this-because-its-also-on-console-and-its-a-lean-back-experience
- **Red ground circles as attack telegraphs, dodge with i-frames:**
  visible in the game; no design write-up found (unverified).
- **Hand-painted textures and painted skies:** widely said, no source
  found (unverified).

Transfers to a procedural three.js browser game on a phone:
1. One visual language across HUD, menus, loading and world: **yes.** A
   shared palette and brush-shape kit in code; the biggest single lever
   here.
2. Loading screen as a painted view of the zone: **partly.** Render a
   posed in-engine still through a paint filter (Kuwahara) instead of
   hand paint.
3. Screen-space contact shadows for small detail: **partly.** A short
   depth ray march is affordable at half resolution on newer phones
   only.
4. Ground telegraph circles: **yes.** Decal quads with a pulse shader.
5. Dynamic shadow-cascade fit to the view: **yes.** Fit one shadow
   camera tightly to the visible zone each frame.

---

### 6. Black Desert Online (Remastered) (Pearl Abyss)

**Why it reads as AAA:** dense, saturated materials and film-camera
optics. The 2018 Remaster moved to PBR with strong metal/non-metal
contrast, image-based reflections, and lens middleware (bokeh depth of
field, glare). It is known for its character creator and close-up
camera, so skin, hair and armour get the most attention. Credible
technical detail is thin; most public material is announcements and one
engine-programmer interview.

Primary sources:
- Inven interview with lead engine programmer Gwang-hyun Ko:
  https://www.invenglobal.com/articles/6046/interview-with-the-lead-engine-programmer-in-pearl-abyss-on-black-desert-online-graphic-remaster
- Silicon Studio YEBIS in the Remaster:
  https://www.siliconstudio.co.jp/en/news/pressreleases/2018/en1809yebis/en1809yebis.html
- Planned feature list (2018): https://overclock3d.net/?p=184669
- 2024 DX12 and FSR 3.1 update:
  https://www.gamemeca.com/en/mv.php?gid=1782768

Techniques:
- **PBR with stressed metal/non-metal contrast:** metal armour gets
  stronger reflection and less diffuse spread; leather changes with view
  angle. Source: Inven interview.
- **Image-based lighting and real reflections:** e.g. an NPC reflected
  in a mirror. Source: Inven interview.
- **Lens package:** depth of field (bokeh), glare, motion blur, AO via
  YEBIS middleware. Source: Inven interview, Silicon Studio release.
- **Exposure comfort:** players complained about sudden dark shifts
  entering buildings and over-strong light; slower adaptation was the
  fix asked for. Source: Inven interview.
- **Physically based atmospheric scattering, volumetric cloud, HDR:**
  announced; not all shipped with the Remaster. Source: Overclock3D.
- **Character creator depth, combat VFX density, camera:** no credible
  technical source found (unverified).

Transfers to a procedural three.js browser game on a phone:
1. Strong metal/non-metal split with an environment map: **yes.**
   MeshStandardMaterial plus a small PMREM from a procedural sky.
2. View-dependent sheen on leather and cloth: **yes.**
   `MeshPhysicalMaterial` sheen, or a Fresnel term in a patched Lambert.
3. Bokeh depth of field: **partly.** Only on menus, photo mode and
   dialogue close-ups; never in gameplay on phones.
4. Slow, asymmetric eye adaptation: **yes.** One luminance read-back per
   few frames, or fake it by zone (indoor/outdoor exposure targets).
5. Physical atmospheric scattering: **partly.** A precomputed sky LUT is
   cheap; per-pixel scattering on terrain is not.

---

### 7. Crimson Desert (Pearl Abyss, BlackSpace Engine)

**Why it reads as AAA:** fully dynamic, ray-traced diffuse lighting
through a day-night cycle, so indoor and outdoor light always agree;
simulated water (ocean, rivers, shorelines) and cloth and hair that
react to wind and rain; fog whose density and colour follow the light.
Combat borrows from arcade fighting games (grabs, throws) and uses
physics destruction rather than canned breakage. Almost all of this is
out of reach on a phone; what transfers is the principle that weather
touches everything.

Primary sources:
- Pearl Abyss GDC 2025 showcase (report):
  https://80.lv/articles/pearl-abyss-demonstrated-crimson-desert-s-blackspace-engine-tech-advancements
- Digital Foundry PC preview (report):
  https://kotaku.com/crimson-desert-pc-graphics-digital-foundry-2000675111
- Digital Foundry PS5 Pro (reports):
  https://pushsquare.com/news/2026/03/first-crimson-desert-ps5-pro-analysis-calls-it-a-phenomenal-experience
- Weather and NPCs:
  https://www.gamepressure.com/newsroom/new-open-world-rpg-offers-arguably-the-best-water-graphics-thats/z07c0f
- Combat preview:
  https://www.pcgamer.com/games/action/in-crimson-desert-the-true-boss-battle-is-wrangling-its-controls-to-unlock-the-cool-combat-within

Techniques:
- **Real-time lighting even with ray tracing off;** natural light shifts
  fog density and colour. Source: 80.lv GDC 2025.
- **Froxel ray-marched volumetric fog plus atmospheric scattering.**
  Source: 80.lv GDC 2025.
- **FFT ocean plus shallow-water simulation** for rivers, shores and
  waterfalls. Source: 80.lv GDC 2025.
- **Hair and cloth simulation;** banners flap and collide. Source:
  80.lv.
- **Weather reaches NPCs:** hair and clothes blown by wind, wet in rain.
  Source: Gamepressure.
- **Per-pixel ray-traced diffuse GI** across a day-night cycle with
  weather, also on PS5 Pro. Source: Digital Foundry via Push Square. PC
  GI at 1/16 and reflections at 1/4 resolution is secondary
  (unverified).
- **Arcade-fighter combat:** grabs slam, directional grabs throw enemies
  as projectiles; destruction is physics-based. Source: PC Gamer
  preview.
- **Animation system, hit reactions, LOD:** no credible source found.

Transfers to a procedural three.js browser game on a phone:
1. Weather touches everything (wet albedo darkening, wind on cloth and
   hair): **yes.** One global wetness and wind uniform read by every
   material.
2. Fog density and colour tied to sun state: **yes.** Same as Witcher 3
   fog, driven by the time-of-day curve.
3. FFT ocean: **partly.** Sum of 4 to 6 Gerstner waves in the vertex
   shader reads close enough at phone resolution.
4. Grab and throw combat: **yes.** Gameplay, not rendering.
5. Ray-traced GI: **no.** Fake it with hemisphere light plus a per-zone
   bounce colour and baked vertex AO.

---

## Part 2. Cross-cutting craft sources

### Game feel and juice
- **Juice It or Lose It** (Jonasson, Purho, GDC Europe 2012):
  https://gdcvault.com/play/1016487/Juice-It-or-Lose Takeaway: small
  final touches, mostly sound and visual, make interaction satisfying;
  the demo layers tweens, particles, sound and squash onto a bare
  breakout clone (demo details from memory).
- **The Art of Screenshake** (Jan Willem Nijman, INDIGO 2013):
  https://www.youtube.com/watch?v=Fy0aCDmgnxg Takeaway: 30 small tweaks
  (hit flash, knockback, kick, shake, permanence of shells and corpses)
  turn a dull shooter into a good-feeling one.
- **Hit stop** (Masahiro Sakurai on Creating Games, first episode):
  https://gamesradar.com/smash-bros-masahiro-sakurai-has-started-a-fascinating-youtube-game-design-series
  Takeaway: freeze the game for a few frames on impactful hits. Freezing
  both attacker and target and scaling length with damage is from memory
  (unverified), as is the exact video URL.
- **Taking an Axe to God of War Gameplay** (Jason McDonald, GDC 2019):
  https://gdcvault.com/play/1026023/contactUs ; and **Evolving Combat in
  God of War for a New Perspective** (Mihir Sheth):
  https://gdcvault.com/play/1026423/Evolving-Combat-in-God-of Takeaway:
  combat pillars rebuilt for a close over-the-shoulder camera. That the
  axe sells weight through hit stop, rumble and sound is commonly
  reported
  (https://gamesradar.com/how-god-of-wars-combat-team-made-kratos-new-axe-feel-so-good),
  but the talk's specifics were not read (unverified).
- **Anatomy of an Enemy Attack in Dark Souls 3:**
  https://www.gamedeveloper.com/game-platforms/anatomy-of-an-enemy-attack-in-dark-souls-3
  Takeaway: tell plus attack at least about 340 ms; hitbox 2 to 4
  frames; end pose at least 170 ms; sound carries the rhythm.
- **The role of animations in hit effects:**
  https://gamedeveloper.com/programming/the-role-of-animations-in-hit-effects
  Takeaway: hit pause plus camera shake tuned by amplitude and frequency
  in position, rotation and FOV.

### Animation
- **An Indie Approach to Procedural Animation** (David Rosen, GDC 2014):
  https://gdcvault.com/play/1020049/Animation-Bootcamp-An-Indie-Approach
  Takeaway: simple procedural techniques with very few key frames give
  fluid, interactive motion. The best fit for code-made characters.
- **Inertialization** (David Bollo, GDC 2018):
  https://gdcvault.com/play/1025165/Inertialization-High-Performance-Animation-Transitions
  Takeaway: switch to the new animation at once and decay the old pose's
  offset as a post-process; about 60% cheaper than evaluating both sides
  of a cross-fade. (The decay curve being a polynomial is from memory.)
- **Motion Matching and The Road to Next-Gen Animation** (Simon Clavet,
  GDC 2016):
  https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road
  Takeaway: each frame, search a pose database for the best match to the
  desired trajectory; no state graph.
- **Motion Matching in The Last of Us Part II** (Mach, Zhuravlov, GDC
  2021): https://gdcvault.com/play/1027118/Motion-Matching-in-The-Last
  Takeaway: motion matching at production scale for humans, dogs and
  horses; slides downloadable from
  https://naughtydog.com/blog/naughty_dog_at_gdc_2021
- **The 12 principles of animation in video games** (Jonathan Cooper,
  Game Anim):
  https://www.gamedeveloper.com/production/the-12-principles-of-animation-in-video-games
  Takeaway: anticipation, follow-through, arcs and timing survive in
  games but must bend to responsiveness; plus 5 game-only fundamentals.

### Camera
- **50 Camera Mistakes** (John Nesky, GDC 2014):
  https://gdcvault.com/play/1020460/50-Camera Takeaway: never fight the
  player's input, keep line of sight, ease rather than snap, and frame
  what matters ahead of the character.
- **Six ingredients for a dynamic third person camera** (Epic):
  https://www.unrealengine.com/tech-blog/six-ingredients-for-a-dynamic-third-person-camera
  Takeaway: Nesky's rules made concrete, including unobstructed line of
  sight to the character and a player override of the dynamic camera.
- **Iterating on a Dynamic Camera System** (Phil Wilkins, Sony Santa
  Monica):
  https://sambuz.com/doc/iterating-on-a-dynamic-camera-system-ppt-presentation-854970
  Takeaway: zone-authored cameras for God of War. (Venue unverified.)

### Atmosphere and sky
- **A Scalable and Production Ready Sky and Atmosphere Rendering
  Technique** (Hillaire, EGSR 2020):
  https://diglib7.eg.org/bitstream/handle/10.1111/cgf14050/v39i4pp013-022.pdf
  Takeaway: avoids high-dimensional LUTs, approximates multiple
  scattering in real time and scales down to mobile; the right sky for
  three.js. (The four small LUTs, transmittance, multi-scatter, sky-view
  and aerial perspective, are named from memory of the paper.)
- **Real-time Volumetric Cloudscapes of Horizon Zero Dawn** (Schneider,
  Vos, SIGGRAPH 2015):
  https://www.advances.realtimerendering.com/s2015/The%20Real-time%20Volumetric%20Cloudscapes%20of%20Horizon%20-%20Zero%20Dawn%20-%20ARTR.pdf
  Takeaway: modelling, lighting, rendering and optimisation of
  ray-marched clouds in under 2 ms on PS4. Too heavy for phones; steal
  the shapes. (Perlin-Worley noise and the "beer-powder" term are from
  memory, unverified.) Follow-ups: Nubis 2017 and 2022 on the same site.
- **Creating the Atmospheric World of Red Dead Redemption 2** (Fabian
  Bauer, SIGGRAPH 2019 Advances):
  https://advances.realtimerendering.com/s2019/index.htm Takeaway: one
  integrated system for sky, clouds, fog and light shafts so they always
  agree.
- **Real-Time Samurai Cinema** (Jasmin Patry, Ghost of Tsushima,
  SIGGRAPH 2021 Advances):
  https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html
  Takeaway: SH probes relit from the dynamic sky, froxel haze 10 cm to
  100 km, illuminance-based exposure, local tone mapping, Purkinje shift
  at night.

### Grass, foliage and wind
- **Procedural Grass in Ghost of Tsushima** (Eric Wohllaib, GDC 2021):
  https://gdcvault.com/play/1027214/contactUs Takeaway: blades generated
  on GPU per tile, clumped by Voronoi cells, stretched sideways in view
  space when edge-on to the camera (per the reimplementations
  https://github.com/2Retr0/GodotGrass and
  https://cainrademan.github.io/Unity-Grass/). Blades as Bézier curves
  is from memory of the talk (unverified).
- **Blowing from the West: Simulating Wind in Ghost of Tsushima** (Bill
  Rockenbeck, GDC 2021):
  https://gdcvault.com/play/1027350/Blowing-from-the-West-Simulating
  Takeaway: invisible "vorticle" particles drive a coarse wind field
  that grass, trees, cloth and particles all sample; volume over
  accuracy.
- **Breath of the Wild grass:** no credible source found.

### Terrain
- **Terrain Rendering in Far Cry 5** (Jeremy Moore, GDC 2018):
  https://gdcvault.com/play/1025480/Terrain-Rendering-in-Far-Cry
  Takeaway: GPU quadtree LOD, culling and stitching of a height field,
  with procedural cliffs as displacement.
- **Procedural World Generation of Far Cry 5** (Étienne Carrier, GDC
  2018):
  https://gdcvault.com/play/1025557/Procedural-World-Generation-of-Far
  Takeaway: rules generate biomes, terrain texturing, rivers and cliff
  rocks from a height map; artists edit the inputs, not the output.
- **Landscape Creation and Rendering in REDengine 3** (Gollent, GDC
  2014): see Witcher 3 above.

### Water
- **The Technical Art of Sea of Thieves** (Rare, SIGGRAPH 2018):
  https://history.siggraph.org/wp-content/uploads/2022/09/2018-Talks-Ang_The-Technical-Art-of-Sea-of-Thieves.pdf
  Takeaway: Tessendorf FFT ocean as a realistic base, then stylised on
  top (foam, shallow-water detail where things meet the surface); the
  water shading is not PBR.
- **Rendering Assassin's Creed III** (St-Amour, GDC 2013):
  https://gdcvault.com/play/1017710/contactUs Takeaway: the ocean tech
  line (weather-driven waves) that later fed Black Flag and Skull and
  Bones.

### Stylised character shading
- **Guilty Gear Xrd's Art Style: The X Factor Between 2D and 3D** (Junya
  Motomura, GDC 2015):
  https://gdcvault.com/play/1022031/GuiltyGearXrd-s-Art-Style-The ;
  handout: https://www.ggxrd.com/Motomura_Junya_GuiltyGearXrd.pdf
  Takeaway: chosen to look like hand-drawn 2D at 3D cost; designers
  control where shadows fall rather than letting lighting decide.
  Specifics from memory of the handout (unverified): hand-edited
  normals, a vertex-colour shadow bias, stepped animation with no
  interpolation, inverted-hull lines.
- **Honkai Impact 3rd anime rendering** (miHoYo, Unite Tokyo 2018):
  https://docswell.com/s/UnityJapan/KWLQP5-unite-tokyo-20183rd Takeaway:
  Genshin's predecessor: illustration-style shading, image-space
  outlines, stylised PBR, anime AO.
- **Genshin face shadow:** official mention in the Famitsu GDC 2021
  report; community implementation
  https://github.com/NoiRC256/URPSimpleGenshinShaders

### VFX
- **League of Legends VFX Style Guide** (Riot, 2017):
  https://nexus.leagueoflegends.com/wp-content/uploads/2017/10/VFX_Styleguide_final_public_hidpjqwx7lqyx0pjj3ss.pdf
  Takeaway: gameplay clarity first; primary vs secondary elements; no
  pure black or white; capped saturation so busy fights stay readable.
- **Clarity in League** (Riot):
  https://www.leagueoflegends.com/en-us/news/dev/clarity-in-league/
  Takeaway: readability beats thematic resonance when they conflict.
- **The VFX of Diablo** (Julian Love, GDC 2013):
  https://gdcvault.com/play/1017660 Takeaway: effects built with
  designers so they match gameplay; among the most cited VFX talks. (Its
  specific rules were not read.)
- **Ghost of Tsushima VFX** (Sucker Punch):
  https://80.lv/articles/insights-into-building-vfx-for-ghost-of-tsushima/
  Takeaway: weather and wind as the navigation UI; particles sample the
  shared wind field.

### Colour and tone
- **Uncharted 2: HDR Lighting** (John Hable, GDC 2010):
  https://gdcvault.com/play/1012351/Uncharted-2-HDR ; blog "Filmic
  Tonemapping Operators": http://filmicgames.com/archives/75 (page not
  fetched; unverified)
  Takeaway: light in linear space and use a filmic shoulder and toe so
  highlights roll off instead of clipping.
- **A Closer Look At Tone Mapping** (Matt Pettineo):
  https://therealmjp.github.io/posts/a-closer-look-at-tone-mapping
  Takeaway: per-channel vs luminance curves and why hue shifts happen.
- **AgX in three.js** (PR #27413):
  https://github.com/mrdoob/three.js/pull/27413 ; discussion:
  https://discourse.threejs.org/t/is-agx-tonemapping-implemented-correctly/60609
  Takeaway: AgX desaturates bright colours toward white instead of
  skewing hue like ACES, but is flatter; add contrast or a look after
  it.
- **High Dynamic Range Color Grading and Display in Frostbite** (Alex
  Fry, GDC 2017):
  https://gdcvault.com/play/1024253/High-Dynamic-Range-Color-Grading
  Takeaway: grade before the tone map in a wide space with a LUT, so SDR
  and HDR share one grade. (The brief named Alex Vlachos; no HDR talk by
  him was found. Fry's is the standard one.)
- **Naughty Dog lighting and colour:** "In-Game and Cinematic Lighting
  of The Last of Us" (GDC 2014):
  https://gdcvault.com/play/1020475/contactUs ; how skies carry
  narrative:
  https://gamedeveloper.com/business/video-how-powerful-skies-define-narrative-in-i-the-last-of-us-i-
  ; Uncharted 4 colour scripting:
  https://gameinformer.com/b/features/archive/2015/01/21/the-secret-depth-of-uncharted-4-s-art-design
  Takeaway: light direction tells time passing; a colour script plans
  emotion across the whole game.

### UI and HUD
- **Tenacious Design and The Interface of Destiny** (David Candland, GDC
  2016):
  https://gdcvault.com/play/1023107/Tenacious-Design-and-The-Interface
  Takeaway: challenged console conventions (a free cursor, like a
  mouse); early prototypes were more colourful than the restrained final
  look.
- **Persona 5 UI** (CEDEC 2017 report):
  https://www.siliconera.com/?p=668266 ; director on the cost:
  https://www.pcgamer.com/games/rpg/persona-series-director-says-atluss-flashy-menus-are-actually-really-annoying-to-design
  Takeaway: one accent colour (red) with no sub-colours beyond HP/MP;
  lines that guide the eye; style was iterated until legible.
- **Sakurai, "The Aims of UI"** (Famitsu column, translated):
  https://sourcegaming.info/2016/11/24/the-aims-of-ui-sakurais-famitsu-column-vol-515/
  Takeaway: UI exists to be read instantly; decoration serves that.
- **Breath of the Wild UI** (CEDEC 2017): see BotW above.

### Art direction and composition
- **Elden Ring layout rules** (CEDEC 2025): see Elden Ring above. The
  most concrete composition checklist found.
- **BotW triangle rule and gravity** (CEDEC 2017): see BotW above.
- **Colour scripting:** https://studio.blender.org/blog/color-scripting/
  and a game case:
  https://gamedeveloper.com/art/how-color-scripting-conveyed-the-emotional-arcs-of-beast-breaker
  Takeaway: plan colour and value across the whole play path as a strip
  of thumbnails before building zones.
- **Value structure and the squint test:**
  https://www.sessions.edu/notes-on-design/looking-at-light-value-structures-2/
  Takeaway: organise the frame into a few dark and light masses;
  squinting removes detail and shows whether composition holds on value
  alone.
- **Design elements in level art:**
  https://www.gamedeveloper.com/art/applying-the-elements-of-design-and-principles-of-design-in-level-art
  Takeaway: line, shape, value and colour rules for a moving camera.
- **Akiman on Elden Ring:** atmospheric perspective as in ukiyo-e prints
  and Alan Lee; imagination fills what the frame leaves out. See Elden
  Ring sources above.
