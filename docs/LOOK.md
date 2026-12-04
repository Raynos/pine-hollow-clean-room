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
