# Pine Hollow: the look

> Started 2026-12-03 for V2 (`docs/V2-PLAN.md`), by the graphics
> bible's §11.2. Read receipts go in the section below, one block per
> lane, before that lane builds. No receipt, no build.

## The declared look

- **Style, in the zone's own words** (`ZONE-DESCRIPTION.md`, Look):
  "Photorealistic graphics, first and last: this zone should look
  like a real forest. Photoreal boreal forest: Scots pine, birch,
  giant firs, granite crags, a still pond, natural colour. Real
  light: low sun through the trunks, dawn fog, soft rain. Never
  storms, snow or cartoon." The elven realm above is mystical, "but
  built and lit as real as the forest below it". Red Dead Redemption
  2's forests are the inspiration.
- **Time of day and weather:** one low morning sun, all day
  (`SUN_DIR`, `src/core/gfx.ts`). Dawn mist that burns off; passing
  soft rain. No night, no noon, no storm. Jake kept this on
  2026-12-03: no day and night in V2.
- **Palette:** green-gold needles and moss, grey-brown bark, warm
  dirt tracks, slate water, pale gold mist; granite grey on the
  crags. Brakkenhold is forge brown, copper and crystal blue to
  violet. Silverbough is silver timber and copper lamps in green
  light. The Heartwood is black and gold. The hollowing is amber.
- **The brightest point in a frame:** outdoors, the sun between the
  trunks and its shafts; indoors and underground, lantern glass and
  crystal. Nothing else may out-shine them (law 9).
- **Must not change:** the fog, the light shafts and the forest
  mood, which the audit names as the room's strength; the Heartpine
  seen from below; each realm reading at a glance by silhouette and
  light.

## What the frames must stop doing

From `docs/REVIEW-R1.md` and `docs/REMASTER.md`:

- Trees as flat painterly cards; far trees as flat shapes in haze.
- Toy creatures and block people in a photo-textured wood.
- Interiors black above lantern height.
- The camera inside rocks, walls and boughs.
- Bare plank decks and empty brick halls.

## References

Owed (bible §11.2.3): real references, each with five numbers
(shadow length to height, horizon height, brightness steps near to
far, far-hill saturation, share of sky). Lane A writes them here
before its first light or atmosphere change.

## Read receipts

One block per lane and area: the bible entry, the API, the values it
starts from.

### Main session, the loading screen

Read 2026-12-03: bible §10.8 (the loading screen) and §9.5 (the
composed first frame).

- **Entry.** The backdrop is a capture of the running game from the
  title camera, one landscape and one portrait, behind a dark
  gradient. Trap named there: a painted promise the renderer cannot
  keep. So the frame is the real one and the live view dissolves in
  from the same camera.
- **How the frames are shot.** `?attract=0` holds the title camera
  at its first moment with the title hidden. Landscape: 1980x900,
  desktop tier. Portrait: 900x1200 with `tier=phone`. Saved as
  `public/ui/title-land.webp` and `title-port.webp` at quality 88
  (136 KB and 94 KB for V3.1). Both are wider than the screens they meet, so
  CSS `cover` fits them by height, as the camera's fixed vertical
  field of view does. Move the title camera in `src/main.ts` and
  both must be shot again.
- **Progress.** The bar is the world build's own stages
  (`world.build` calls `__stage` and yields one frame); shares
  follow the measured stage times in `__load`.

### Main session, the wolf and the boar

- **§7.2 silhouette rings where a close-up sees a curve.** The trunk
  is lofted through 9 or 10 measured stations at 20 sides, the neck
  and skull at 16, legs at 10 (the old tube was 18, 14 and 10 on one
  radius). Starting values: a wolf 0.80 m at the shoulder, chest
  0.40 deep, a boar 0.79 at the hump.
- **§7.3 fix the skin weights before any pose.** The trunk blends
  hips, spine and chest by z; each leg joint ring is half its
  parent; a throat strip rides with the head so a lifted head opens
  no gap.
- **§7.9 / §2.10 wrap light.** Unchanged: the fur shader's sky rim
  stays (0.34, less on bark).
- **No entry: fur.** The bible has no fur. Built here as lying
  tufts, one triangle each (about 400 a beast), over a coat shaded
  dark on the back and pale under; bark is kept off the face by a
  rest-space z limit (`uFace`).

### Main session, the first-person weapon and hands

- **§2.10 / §7.9 wrap light and a grey fill for cloth and skin.** The
  weapon layer is its own scene with stock materials, so the entry's
  shader term is not used; the same end is met with lights. The
  layer's sun now copies the world's direction each frame and takes
  0.10 to 0.72 of the world sun's intensity by the baked canopy shade
  where the hunter stands; its hemisphere light copies the world's
  sky and ground colours at 1.45 to 1.8 of the world's intensity, so
  dark gloves and the green sleeve keep their colour in shade.
  Starting values before this: a fixed sun of 3.6 from the upper
  left and a fixed fill of 2.6, whatever the place.
- **§4.1 rounded normals.** Not needed: every part is a smooth
  primitive or a bevelled extrusion, no faceted mesh.
- **No entry.** The bible has nothing on a first-person weapon,
  hands, sights or a reload. Built from the room's own code and
  judged by frame; said in `NEXT.md`.

### Lane B, the hunter

Written 2026-12-03 before any build. Bodies in code are unproven
(§7.11), so the whole hunter is reached first and then judged in at
most three rounds. Everything is geometry, a skeleton and bone poses
on the CPU; shading stays in patched `MeshStandardMaterial`s, so the
renderer decision does not touch it.

- **§7.1 one face model.** One parametric head (`src/chars/head.ts`)
  for every person: a person is a row of numbers (`Look`). No atlas:
  skin regions are vertex attributes baked at build. Start: head
  0.225 m tall on a 1.74 m body (7.7 heads), eye spacing one eye
  width, nose base halfway brow to chin, 2% asymmetry.
- **§7.2 silhouette rings.** Lofted rings, shared vertices round
  each ring. Start: limbs 12 sides, torso 20, shoulder cap 6 rings,
  elbow and knee 8 rings in the blend band, hood rim 24 points.
  The phone level keeps every second side and ring.
- **§7.3 weights before pose.** Weights are analytic along each bone
  chain (blend band 15% of the limb), with a half-angle helper bone
  at elbows and knees so a bent joint keeps its volume. Checked with
  a large test pose and a weights debug view before any animation.
- **§7.4, §7.6 eyes.** Own vertex material id, never found by
  roughness. Iris dark brown `0x3a2a1c`, eye scale 1.08; glint
  `pow(N·H, 260)` toward the real sun (and the sky when shaded),
  not a fixed view direction; whites -26%; upper lid shade 50%
  to mid-iris. Lids are shells that wrap the ball (§7.12) and turn
  on a lid bone for the blink.
- **§7.5 face regions.** Lips, sockets, under-nose, cheeks as
  per-vertex masks written where the mesh is made (the bible's own
  fix: no analytic mask that can drift). Socket ×0.56; lips
  ×(0.9, 0.66, 0.64) and roughness -0.3. Debug: `?zoo=hunter&dbg=mask`.
- **§7.7 hood shade.** Not a painted band: a cone occluder in the
  skin shader (untried in §7.12). Each face vertex carries its depth
  inside the hood; the sun is cut by the angle between the sun and
  the hood's opening axis (a per-frame uniform), and the eyes take
  the same shade. Ambient under the hood ×0.55.
- **§7.9 and §2.10 wrap and a grey fill.** `uWrap` 0.45 for cloth
  and skin, 0.25 leather; fill = hemisphere sky ×0.55 + ground ×0.6,
  50% toward its own grey, ×wrap ×1.7, on `mix(base, sqrt(base),
  0.5)`; sun round term ×0.35. Replaces the old emissive `setFill`.
- **§4.1 rounded normals beside facets.** Smooth normals from welded
  rings; hems, belt edges, the boot welt and blade edges are split
  rings (hard creases). No per-facet decisions in the shader.
- **§8.1 gaze.** Head takes 0.86 of the angle to the camera's look
  point, clamp ±0.8 rad, ease `dt*6`; eyes 0.8 of the rest, clamp
  ±0.4, ease `dt*36`; a glance every 1.5 to 5 s; blink on a timer.
  Aimed from this frame's pose (`updateWorldMatrix(true, false)`).
- **§8.2 planted feet.** `Stride` in the body frame: cadence
  `0.86 + 0.13*min(v, 7.5) + 0.12*sprint` Hz, duty
  `clamp(reach*hz/v, 0.2, 0.62)`, reach `0.86 - 0.07*run`, heel
  lands `(0.38 - 0.08*run)*S` ahead; a down foot is carried back by
  the ground and holds through a turn; standing foot re-steps past
  0.09 m in 0.22 s; travel is the median of three frames. Closed-form
  `twoBone` per leg. Slide is measured (share of body speed) and
  shown on the turntable.
- **§8.4 feet on slopes (untried).** A ground height and normal per
  foot from `groundHeight`/`groundNormal` (or a ray on decks), the
  pelvis lowered to the lower foot (at most 0.25 m), the foot
  pitched and rolled to the normal, clamp 30°.
- **§8.4 weight (untried), four-pose-walk note.** Lean = velocity
  ×0.5 + smoothed acceleration; landing spring stiffness 120,
  damping ratio 0.64, kicked by impact speed; run bounce from
  gravity `T = 0.5/max(hz, 2)`; pelvis yaw and roll with the
  shoulders countering; idle breath 1.7 rad/s and a weight shift
  about every 9 s. Pose changes ease through critically damped
  springs (half-life 0.08 to 0.15 s), not `lerp`.
- **§7.12 cape (untried).** A CPU Verlet sheet, 11 by 13 points,
  damping 0.02, 5 constraint passes at a fixed 60 Hz, pinned to the
  shoulder bones, pushed out of capsules (torso, hips, both legs,
  the weapon on the back), wind from `shared.uWind`. The hood tip is
  one spring bone.
- **§7.10 bone-sphere culling.** The body's `boundingSphere` set
  each frame from the bones, pad `max(1, 0.35 r) + 0.5`.
- **§2.4 contact.** A soft dark disc under each planted foot and the
  body (one draw), opacity 0.78 in shade and 0.35 in sun, gone by
  2.5 m off the ground: the phone has no GTAO.
- **Budget.** At most 25k triangles and four draws near (body, cloak,
  gear, contact disc); a phone level under half of that.

### Main session, the target loop

Written 2026-12-03, late: the forest, lodge, hunter, horse, ground,
roof and room passes below were built before this block was written.
The sections were read before those passes; the receipt was not.

Method (Jake): each pass starts from a generated target of the same
frame (`docs/media/v2/targets/target-<view>.jpg`), lists the
differences, fixes the biggest, reshoots (`scripts/targets.sh`).

- **§6.3 to §6.5 trees from cards.** Read for the spruce. Built: a
  bough is a sagging limb with sprays in pairs, a tip spray and
  curtains under it, not one card. Start: 5, 4, 3 or 2 pairs by
  bough length near, 2 far; dark at the trunk (0.36) to light at
  the tips (1.24).
- **§6.9 foliage alpha.** Read for far crowns. Built: a card
  minified past its detail keeps its averaged cover (mip level 3.4
  to 5.2) in place of the sharp cut-off, so far boughs stay
  see-through under multisampling.
- **§6.10 ground cover.** Read for ferns and grass. Built: ferns in
  clumps along tracks and in yards (cap 1200 near, 340 on a phone);
  moss in cushions in the ground shader; litter at 1.7 times the
  tiling; grass tufts 0.55 to 1.35, dark at the root.
- **No entry.** The bible has nothing on these, built from the
  targets alone: wear on first-person steel, walnut, leather and
  cloth (`src/game/wear.ts`); the wool nap and torn hem of the
  cloak; shake roofs drawn from the world position; lamplight under
  a roof (sky fill times 0.26, warmed; exposure times 1.3; the
  room's lamps take the light pool).
- **Bible fault met.** None in the text. One in the room's own
  patch code: normal-stage code was dropped on materials with a
  packed normal map; fixed in `src/core/gfx.ts`.

