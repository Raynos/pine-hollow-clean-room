# The 22 posts: index, how each was read, and corrections

> Written by: Claude

> **State:** current, 2026-12-02, second pass. Jake: *"reserach all 22 to the same depth"*. Every post has one file in
> [posts/](posts/) with the same 15 headings; this page says how deep each could go and what the first pass got wrong.

## The 15 headings every post file has

What it is · Evidence · Stack · Frame pipeline · Light and shadow ·
Atmosphere and sky · Surfaces and materials · World, terrain and
vegetation · Characters and animation · Effects, camera and HUD · Made
by code · Performance · How it was made · Take for our rooms · Open.

Every claim is tagged `[code]` (read in source or a shipped bundle),
`[post]` (the author's words) or `[frames]` (read off video frames). The
Evidence heading opens with one of three words, used below.

## How deep each one went

**Source read (3):** a public repository, read in full.

- [The Golden Line](posts/2127035541594296533-golden-line.md), @prasenx.
  three 0.187 on WebGPU, every asset code. Six sun keys, one haze
  function, hill shadows baked by marching toward the sun, a tree
  grower, a geometry kit.
- [Celestial Cloud City and
  glsl-studies](posts/2127102138211876910-cloud-city.md), @gokayfem. A
  wind library for plants, wear recipes, 30 terrain biomes, fur and leaf
  functions.
- [Octahedral impostors](posts/2127454082696991104-impostors.md),
  @vladkrutenyuk. The whole bake and the runtime shader maths; the bake
  can be redone in three.js.

**Shipped bundle read (6):** a live build whose scripts were downloaded
and read.

- [Nacre](posts/2127159028333854824-nacre.md), @Ainthropos. A one-file
  WebGL2 engine. Bodies from blended capsules meshed in code, skin
  weights from distance to bone, a walk from two-bone leg solves and
  springs, 13 emotion vectors.
- [Nacre's film mode](posts/2127051476904063206-nacre-world-film.md),
  the "whole world in 2 hours" post. Crowd walk cycles baked to a bone
  texture, terrain as one height function, every texture generated at
  load.
- [Zero Point Zero](posts/2126476348172698105-zero-point-zero.md),
  @apekshik. About 25 grime factors computed in the shader, each with
  its formula. Light is baked in Blender.
- [Exponential](posts/2126411782411427883-exponential.md), @scottstts.
  Wear from noise and paint darkness, grime by height, bounce light
  baked per room at load.
- [O'Neill cylinder
  surfing](posts/2127480224874889592-cylinder-surf.md), @KaladinOG.
  three 0.187 on WebGPU, unminified. Terrain light baked once into one
  texture; a real displaced snow groove.
- [Horizon Drive](posts/2126383545501598105-horizon-drive.md),
  @synthwavedd. three 0.187 on WebGL2, open source. A wet-asphalt shader
  block, a headlight cookie, weather as one table of about 40 numbers.

**Frames only (13):** no readable build. Each file lists every address
and search tried.

- Never published by the author (4): [the voiced
  man](posts/2127283777139617795-voiced-man.md), [the creator at 103
  controls](posts/2127497886082469926-creator-103.md), [the creator at
  130 controls](posts/2127823987342557494-creator-130.md) and [the salt
  village](posts/2127448395266609651-salt-village.md), all @Ainthropos,
  who called them "oneshot experiments". The creator's method is read
  from its interface: a person is 130 signed offsets in millimetres.
- No build or repository found (5): [the four-pose
  walk](posts/2126643633411526753-four-pose-walk.md) (its maths now
  comes from the 2014 talk's transcript and Overgrowth's open source),
  [the tank](posts/2127027727609848130-code-tank.md) (its method is read
  from code shown in the video),
  [BUNKER](posts/2127464945591963980-bunker.md), [MengTo's
  village](posts/2127674297443623209-mengto-village.md) and
  [Tideworks](posts/2126904192682033293-mengto-tideworks.md) (numbers
  from his public skills and two live pages).
- Live but not readable (2): [Serpent's
  Sun](posts/2127835103841681724-serpents-sun.md) loads its code only
  behind a session grant; [the Typhoon
  port](posts/2127436648766173640-typhoon-port.md), by @niorasa47, is
  obfuscated under a notice that forbids reverse engineering, so it was
  described from its product page.
- Another engine (1): [the Blade Runner
  street](posts/2127692460398727294-blade-runner-street.md) is Unreal,
  by the post's own words.
- Not what it says (1): [the "game in a
  day"](posts/2127659938113581266-not-evidence.md) is Crimson Desert
  footage, near certain: the clip is another account's Crimson Desert
  post, every place name and skill on screen belongs to that game, and
  the poster later wrote "I regret making this post".

## What the first pass got wrong

- **Three demos had a build after all:** Serpent's Sun, the cylinder and
  Horizon Drive.
- **The "2 hour world" is not an early build of Nacre.** It is Nacre's
  own film mode.
- **The port scene** is a real, walkable three.js page, not a clip of
  unknown origin.
- **The Golden Line's critic loop** ran 2 rounds, not 5. The port's ran
  about 20 with a blind critic.
- **Nacre:** 53 shader programs, not about 70; depth of field and motion
  blur run before bloom.
- **Zero Point Zero's grime** is computed in the shader each frame, not
  a baked layer.
- **The four-pose walk:** the talk uses cubic interpolation, the
  walk-to-run weight is linear, and the jump poses come from
  Overgrowth's code, not the talk.
- **The cylinder:** grass is instanced blades in rings, not a compute
  pass; the snow trail is displaced geometry.
- **The salt village's piles are not clipped white,** so the advice
  drawn from that was baseless.
- **Smaller:** the tank's hull is 9,110 triangles; Tideworks does show
  rain at night; BUNKER's camera does cut to a close shot; MengTo's
  village has an autumn season.

## What an agent should read first

For a room remaster, in this order: Golden Line (light, air, trees,
geometry kit), Nacre and its film mode (characters and crowds in code),
Zero Point Zero (grime), Horizon Drive (wet roads and weather on our
renderer), the impostors (far forests), cloud city (wind and wear
functions), the four-pose walk (locomotion maths).
