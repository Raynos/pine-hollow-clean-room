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

(none yet)
