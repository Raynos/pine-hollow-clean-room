# Remaster: Pine Hollow

A graphics remaster takes this room to the maximum look and feel,
by `docs/HOW-TO-GRAPHICS-BIBLE.md`: its ten laws first, then each
area's whole section before building in it. It starts when Jake
says so. Bible §3 to §10 were being written when this was made; the
technique names cited from them may move.

## Keep

The fog, the light shafts and the forest mood: the audit names these
as the room's strength. The style is the zone's own, from
`ZONE-DESCRIPTION.md`, Look:

> Photorealistic graphics, first and last: this zone should look
> like a real forest. Photoreal boreal forest: Scots pine, birch,
> giant firs, granite crags, a still pond, natural colour. Real
> light: low sun through the trunks, dawn fog, soft rain. Never
> storms, snow or cartoon.

## What reads as prototype

Graphics scored 5.8 of 10 at `e167901`, which is still the head; the
last five commits only shot `docs/media/`. The audit's read: blob
hero, key legend on the HUD. Animation scored 4.2, the lowest of the
nine rooms. The room's own notes add:

- Creatures read as low-poly at arm's length; the Hollow King reads
  as carved wood when he fills the screen (`NEXT.md`).
- The Market Hall vault is black above lantern height; the heartwood
  and canopy buildings lack the baked lantern light (`NEXT.md`).
- Captions marked "Weak:" in `docs/media/` name black tunnels, flat
  grey rain at phone size and boughs filling the top of the frame.
- In the golden stills the boughs are flat cards and the far trees
  flat shapes in the haze.

## Where the picture is made today

- `src/core/gfx.ts`: three's `WebGLRenderer`, a `SunLight` with
  cascades, hemisphere and fill lights, a PMREM environment map, and
  its own HDR post (bloom, light shafts, AgX grade) as
  `ShaderMaterial` passes. It replaces three's fog and shadow chunks
  for every material and patches standard materials through
  `patchMaterial` (packed normal, roughness and AO; baked canopy shade
  past the cascades).
- 9 `onBeforeCompile` uses in 4 files; 11 `ShaderMaterial` builds in
  6 files (post, sky, shafts, motes, rain, fx, telegraphs, a cave test
  page). three 0.187.
- `src/world/forest.ts`: about 9k instanced trees, three LOD tiers and
  impostor billboards; `src/world/treegen.ts` makes bark tubes and
  bough cards from a baked foliage atlas.
- `src/world/lamps.ts`: a fixed pool of point lights follows the
  nearest lanterns; lantern light is also baked per vertex
  (`aLampLit`, `src/world/kit.ts`).

## Numbers to hold

- `src/core/gfx.ts`: phone 1024 shadow map, 70 m range, pixel ratio
  cap 2.0; desktop 2048, 110 m, cap 1.5; MSAA 4 on both.
- No phone number exists (`NEXT.md`); label each "desktop viewport".

## Already in the room

- `tools/media/` shoots `docs/media/` (zone, golden, hud, combat,
  features, clips, trailer); each folder's README captions its shots.
- `scripts/look.sh`, `scripts/shots.sh`, `scripts/bot.sh`, with the
  server and port steps in `NEXT.md`.
- No `docs/LOOK.md` yet. Start it from the Look section above; the
  bible's read receipts go at its top.

## First five from the bible

1. **bible §1.8, the WebGL path, when the port is not this session's.**
   The room is the industrial town room's shape (chunk swaps, patched
   standard materials); name every `.replace()` patch first.
2. **bible §2.10, wrap light and a grey fill for leaves, cloth,
   skin.** Most of the frame is needles and boughs under a low sun.
3. **bible §2.8, fixed lamps baked into a map.** Brings the heartwood,
   canopy and Market Hall up to the mines' lantern light, zero draws.
4. **bible §6.3 (failed) and §6.10, trees.** The boughs are flat cards;
   build crowns as geometry the shadow map and the haze can read.
5. **bible §7.11, bodies in code (unproven).** The blob hero and the
   carved-wood Hollow King are the audit's and the room's first
   complaint.

## Traps that apply

- **Far distance (law 1, bible §5).** The far forest is impostor
  billboards in fog. Far mesas painted into a sky shader failed
  three times; a real far mesh worked. Keep far form as geometry.
- **Vegetation (bible §6).** Trees with volume and grass as a lit
  field failed in both remastered rooms; 80k triangles of firs on a
  hazed hill showed nothing. Measure screen size first (law 5).
- **Painted shade (law 3).** The baked canopy shade stands in for
  sun shadow past the cascades. Check it turns with the sun before
  adding more painted shade.
- **Port size (bible §1.7, §1.8).** the industrial town room's port of
  this same shape stalled at 18 to 22 sessions. Do not start it in one
  night.
- **Phone tier (law 10).** Phone shadows end at 70 m; shoot the
  phone tier with every change.

## One night, in order

1. Shoot the baseline: the golden frames in `docs/media/golden/`,
   all three views, plus draws and triangles per frame.
2. Start `docs/LOOK.md` from the Look section; write read receipts
   for bible §1 and §2.
3. §1.8: turn the fog, shadow and `patchMaterial` replaces into named
   patches; re-shoot and check nothing moved.
4. §2.8: bake lantern light into the heartwood and canopy buildings;
   re-shoot the Market Hall and the Heartchamber.
5. §2.10: wrap light and grey fill on the bough material; re-shoot
   Stillwater clear and the Heartpine.
6. Open a normals and light-only view on one crown (law 2) and write
   what the cards lack before any §6 work.
7. Shoot the phone tier of every changed frame; commit per step.
