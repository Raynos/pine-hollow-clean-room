# The frame budget (V2 lane P)

What a frame costs, where it goes, the budget, and what was cut to meet
it without changing the look.

## How it is measured

`PH_PORT=<port> scripts/perf.sh [-b] [-t desktop|phone] [camera ...]`
loads each fixed camera (`scripts/perf-cams.sh`) in both tiers in a
browser session of its own, lets the world settle (9 s, then the
camera's setup, then 2.5 s) and reads one frame with `scripts/perf.js`:

- **calls, tris**: one whole frame from `renderer.info`: the main pass,
  both sun shadow cascades, the first-person viewmodel and the post
  chain. `perf.js` wraps `renderer.renderBufferDirect` and the shadow
  map's `render`, so every draw is attributed to its pass and object.
- **cpu**: `performance.now()` around the game's own
  `requestAnimationFrame` callback (`frame` in `src/main.ts`:
  simulation, streaming, three's scene walk, GL command submission),
  median and 95th percentile over 5 s. It is not GPU time: Chrome
  exposes no GPU timer to WebGL here.
- `-b` adds the breakdown: per pass, triangles and calls by builder and
  by object / material (instanced batches split by triangles per
  instance, i.e. by LOD).

The machine: Apple M5 Pro, Chrome headless through `agent-browser`,
ANGLE on Metal. Desktop is 1536 x 1024 at DPR 1; phone is
`&tier=phone&ui=portrait` at 402 x 874, DPR 2. Headless numbers on a
machine shared with other agents are rough: every camera ran at the
60 Hz vsync cap, so frame time here says little about a phone's GPU.
Triangles and calls are exact and repeatable.

The cameras (all `&nohud`):

| name      | where                                                  |
|-----------|--------------------------------------------------------|
| first     | first frame of a new game, `?all&lvl=1`                |
| lodge     | the lodge yard, `at=-40,128,0.6`                       |
| heartpine | Elk Meadow looking up the Heartpine (`look=`)          |
| fight     | the poachers' camp awake, level 5, hunter immortal     |
| mines     | Brakkenhold's Market Hall, 3 m up                      |
| canopy    | Silverbough Plaza from 4 m above the deck              |
| heartwood | the Heartchamber inside the Heartpine                  |

## Before (base 1beb3b8)

| camera    | tier    | calls | shad |    tris |  shadow |  cpu |  p95 |
|-----------|---------|------:|-----:|--------:|--------:|-----:|-----:|
| first     | desktop |   767 |  331 |  4.53 M |  2.35 M |  6.2 |  7.9 |
| lodge     | desktop |   714 |  397 |  4.27 M |  2.38 M |  7.4 |  9.0 |
| heartpine | desktop |   463 |  249 |  3.92 M |  2.15 M |  4.8 |  5.5 |
| fight     | desktop |   744 |  351 |  4.74 M |  2.58 M |  6.3 |  7.1 |
| mines     | desktop |   386 |  144 |   532 k |   226 k |  3.4 |  4.4 |
| canopy    | desktop |   460 |  250 |  4.36 M |  2.42 M |  3.7 |  4.7 |
| heartwood | desktop |   131 |   61 |   240 k |   128 k |  2.9 |  5.7 |
| first     | phone   |   576 |  207 |  3.50 M |  1.72 M |  6.1 |  7.9 |
| lodge     | phone   |   515 |  251 |  3.22 M |  1.78 M |  5.3 |  6.5 |
| heartpine | phone   |   432 |  192 |  3.23 M |  1.72 M |  5.1 |  5.9 |
| fight     | phone   |   563 |  261 |  4.07 M |  2.19 M |  6.2 |  7.3 |
| mines     | phone   |   318 |  110 |   466 k |   193 k |  3.0 |  3.5 |
| canopy    | phone   |   373 |  201 |  2.81 M |  1.53 M |  3.3 |  4.0 |
| heartwood | phone   |   122 |   48 |   205 k |    90 k |  2.4 |  4.6 |

`calls` and `tris` are the whole frame; `shad` and `shadow` the part
of it in the sun's shadow pass. cpu in ms.

## Where the triangles go

The two worst cameras, by builder (triangles, calls):

| fight, desktop                  | main         | shadow       |
|---------------------------------|--------------|--------------|
| scatter: deadwood (branches,    | 370 k / 9    | 338 k / 8    |
|   stumps, logs, roots)          |              |              |
| trees: spruce (forest.ts)       | 309 k / 8    | 619 k / 16   |
| scatter: cliff pieces           | 282 k / 4    | 569 k / 9    |
| canopy town (canopy.ts)         | 248 k / 33   | 307 k / 32   |
| trees: giant firs (forest.ts)   | 206 k / 51   | 119 k / 44   |
| creatures (beasts.ts, rigs.ts)  | 190 k / 32   | 380 k / 64   |
| scatter: ferns                  | 152 k / 4    | none         |
| terrain                         | 127 k / 21   | none         |
| sites, people, pine, birch, ... | 230 k / 228  | 255 k / 180  |
| **total**                       | 2.15 M / 393 | 2.59 M / 353 |

| first, desktop                  | main         | shadow       |
|---------------------------------|--------------|--------------|
| trees: spruce (forest.ts)       | 446 k / 8    | 892 k / 16   |
| scatter: deadwood               | 311 k / 9    | 299 k / 8    |
| trees: giant firs (forest.ts)   | 293 k / 71   | 110 k / 41   |
| canopy town (canopy.ts)         | 289 k / 40   | 385 k / 38   |
| scatter: ferns                  | 194 k / 4    | none         |
| creatures (beasts.ts, rigs.ts)  | 180 k / 13   | 361 k / 26   |
| terrain                         | 157 k / 26   | none         |
| sites, people, pine, birch, ... | 310 k / 265  | 303 k / 202  |
| **total**                       | 2.18 M / 436 | 2.35 M / 331 |

The phone tier is no lighter where it counts: fight on the phone is
1.88 M main + 2.19 M shadow. Its forest LOD rings are smaller (24 / 64 m
against 30 / 84 m) and its ferns and grass stop sooner, but deadwood,
rocks and cliff pieces stream to the same radius (95, 130 and 260 m),
and creatures and the canopy town cost the same.

What the objects say (`scripts/perf.sh -b`):

1. **The shadow pass draws more than the main pass** (2.35 to 2.6 M of
   4.5 M). Every streamed instanced batch (`forest.ts`, `scatter.ts`)
   has `frustumCulled = false` and is filled by distance alone, all
   round the camera, so all of it is drawn into **both** cascades,
   including everything behind the camera and everything whose shadow
   falls out of view.
2. **The main pass draws what is behind the camera.** The same batches
   are not culled to the view: a spruce at 20 m behind the hunter costs
   as much as one in front. A 60 degree lens sees about a quarter of the
   ring.
3. **Creature rigs are never culled.** `RigBuilder.build` (`rigs.ts`)
   sets `frustumCulled = false` on every skinned mesh. A wild beast is
   15.5 k triangles (most of them fur locks); 12 to 16 of them stand
   round any forest camera and each is drawn three times (main and two
   cascades) whether it is in view or not.
4. **Shadow casters that cannot shadow anything in view**: the canopy
   town (four districts of 17 to 53 k triangles each, 128 m up), the
   giants' bark, the sites. Three culls them per cascade by the cascade
   box, which is fitted to a sphere round the view slice and runs a
   whole shadow range up toward the sun, so it is far bigger than what
   can actually throw a shadow into the frame.
5. Per instance, the spruce is the heaviest tree: 7.5 k triangles near
   (2.1 k bark, 4.6 to 5.4 k bough cards), 0.8 to 0.9 k in the mid LOD
   (30 to 84 m), 4 as a billboard beyond. Pines (0.65 k near) and
   birches (0.6 k) are cheap.
6. The giant firs (6 k leaf + 2.8 k bark each, 34 in view at the first
   camera) are the single biggest non-streamed cost; they are frustum
   culled already and visible from everywhere.

## The cuts

All of them in `src/world/lod.ts` (new) except the giants, which are
one marked block in `forest.ts`. None of them changes what is drawn on
screen: each leaves out only a draw whose pixels cannot be seen.

| # | cut                                          | commit  |
|---|----------------------------------------------|---------|
| 1 | streamed batches culled per instance; other  | 9e6c190 |
|   | casters out of the sun's pass when their     |         |
|   | shadow cannot reach the view; rigs culled by |         |
|   | a pose-proof sphere                          |         |
| 2 | giant firs on the shared models instanced,   | 14d5dac |
|   | so they are culled per instance too          |         |
| 3 | each caster batch casts per cascade, through | f713c4c |
|   | shadow-only copies; exact shadow sweep       |         |
| 4 | single casters left out of a cascade their   | f646964 |
|   | shadow cannot reach                          |         |

How each works:

- **View.** Every frame the camera moves, each instanced batch of
  `forest.ts` and `scatter.ts` (`frustumCulled = false`, filled by
  distance) is reordered so the instances whose bounding sphere (grown
  1.5 m for wind sway) touches the view come first; the main pass draws
  only that prefix. The owner's buffer is copied the moment it refills
  (its `instanceMatrix.version` moves), so streaming is untouched.
- **Shadow.** An instance can only darken the frame if the sphere,
  swept 500 m down the sunlight, enters the view within the shadow
  distance. Cut 3 makes this exact (the swept segment is clipped
  against all eight planes) and per cascade: a caster batch casts
  through two shadow-only copies on layer 30 (seen by the sun's shadow
  cameras only), each holding what one cascade's slice of the view
  needs. The slices are three's own, read each frame from
  `SunLightShadow.updateMatrices`, fade bands included.
- **Single casters** (sites, canopy town, giants a clearing reshapes,
  creatures, people) get the same test for the whole sun pass
  (`castShadow` off for that pass only) and per cascade (an empty draw
  range for that one draw).
- **Rigs.** `RigBuilder.build` turns frustum culling off for every
  skinned mesh. Each gets a fixed sphere instead: its rest shape's,
  grown by half and by 1.5 m, which holds any pose, so three culls it.

What each saved, triangles / calls for the whole frame, desktop:

| cut                                | first          | fight          |
|------------------------------------|----------------|----------------|
| base                               | 4.53 M / 767   | 4.74 M / 744   |
| 1: batches per instance            | -1.60 M / -4   | -2.02 M / -16  |
| 1: rig spheres                     | -310 k / -23   | -290 k / -50   |
| 1: casters by their shadow         | -30 k / -37    | -80 k / -75    |
| 2: giants instanced                | (+90 k) / -67  | n/a            |
| 3: per cascade, exact sweep        | -130 k / -39   | -330 k / -97 * |
| 4: single casters per cascade      | -80 k / -2     | -80 k / -5     |
| **after**                          | 2.43 M / 594   | 1.95 M / 507   |

Rows 1 come from switching each part off (`?nocull=batch`, `cast`,
`rig`; `PERF_Q='&nocull=rig' scripts/perf.sh`). Cut 2 was measured on
four desktop cameras before cut 3: the giants' shadows were then kept
by the loose sweep, which cut 3 made exact. * fight: cuts 2 and 3
together.

## After (f646964)

| camera    | tier    | calls      | tris            | cpu ms    |
|-----------|---------|------------|-----------------|-----------|
| first     | desktop | 767 > 594  | 4.53 M > 2.43 M | 6.2 > 4.7 |
| lodge     | desktop | 714 > 472  | 4.27 M > 1.91 M | 7.4 > 5.2 |
| heartpine | desktop | 463 > 263  | 3.92 M > 1.51 M | 4.8 > 4.6 |
| fight     | desktop | 744 > 507  | 4.74 M > 1.95 M | 6.3 > 5.5 |
| mines     | desktop | 386 > 303  |  532 k >  339 k | 3.4 > 2.8 |
| canopy    | desktop | 460 > 233  | 4.36 M > 1.42 M | 3.7 > 3.4 |
| heartwood | desktop | 131 > 64   |  240 k >  166 k | 2.9 > 2.1 |
| first     | phone   | 576 > 451  | 3.50 M > 1.82 M | 6.1 > 4.3 |
| lodge     | phone   | 515 > 389  | 3.22 M > 1.36 M | 5.3 > 4.5 |
| heartpine | phone   | 432 > 290  | 3.23 M > 1.31 M | 5.1 > 4.0 |
| fight     | phone   | 563 > 380  | 4.07 M > 1.38 M | 6.2 > 5.4 |
| mines     | phone   | 318 > 254  |  466 k >  291 k | 3.0 > 2.6 |
| canopy    | phone   | 373 > 194  | 2.81 M > 1.12 M | 3.3 > 3.2 |
| heartwood | phone   | 122 > 67   |  205 k >  163 k | 2.4 > 2.6 |

Frame time is the median of the frame callback's CPU time, before >
after. It is rough: headless Chrome on a machine shared with other
agents, every camera capped at 60 Hz both before and after, and the
GPU's share is not measured at all. The CPU saving (up to 2 ms at the
lodge) is three's scene walk and GL submission for draws that are now
skipped. Triangles and calls are exact and repeat to a few
hundred triangles.

What is left at the first frame, desktop: 1.38 M main (giant firs
293 k, canopy town 289 k, terrain 157 k, spruce 149 k, creatures 86 k,
ferns 83 k, deadwood 63 k, sites 61 k in 181 calls) and 1.05 M shadow
(canopy town 384 k, spruce 239 k, giants 170 k, creatures 109 k).

## The budget

| tier    | target triangles | target calls | ceiling (fails)  |
|---------|------------------|--------------|------------------|
| desktop | 1.8 M            | 450          | 2.1 M / 375 (T)  |
| phone   | 1.0 M            | 300          | 1.4 M / 330 (T)  |

(T): lowered in round 2 (below); lane P's were 2.7 M / 650 and
2.0 M / 500.

- **Target**: what a forest view (first, lodge, heartpine, fight)
  should cost, whole frame. `perf.sh` marks a camera over it "over
  budget". Desktop keeps the starting point. Phone is raised from
  600 k / 250 to 1.0 M / 300: the phone draws the same forest in the
  same fog, and after every invisible cut its forest views are 1.3 to
  1.8 M. 600 k would mean thinning or shortening what can be seen
  (below), which is the lead's call; 1.0 M needs most of the items
  there.
- **Ceiling**: about 10% over the worst camera now. Any camera over
  it fails `scripts/perf.sh` (exit 1), so a regression is caught.
- Desktop is over target at three cameras (first 2.43 M, fight
  1.95 M, lodge 1.91 M; calls 594 at first). The rest of the way needs
  visible or structural changes, listed next.

## Proof

`docs/media/v2/perf/`: for every camera and tier, `<cam>-<tier>-
before.jpg` (base 1beb3b8), `-after.jpg` (f646964) and `-diff.png`
(absolute difference x8), shot by `scripts/perf-shots.sh` on a fixed
60 Hz clock and seeded random (`tools/media/init.js`), frame 600;
`diff.txt` has the numbers (`scripts/perf-diff.mjs`).

Every pair is at the noise floor: mean difference 0.00 to 0.11 of
255, under 0.25% of pixels off by more than 16, except fight (0.40 /
1.25%). Two runs of the base itself differ by 0.04 at the lodge and
0.5 to 1.0 at the fight. What moves is the hunter's cloth coat (its
simulation is not repeatable), and at the fight the poachers, whose
fight is not repeatable either. Nothing else differs: no tree, rock,
shadow or creature appears, vanishes or shifts. The fight's red hurt
flash is held off in the shots (`perf-shots.sh`), since when a blow
lands differs run to run.

## Needs the lead's call

(All seven are done in round 2, at the end of this file.)

Each saves triangles or calls but would change what can be seen, or
needs a file another lane owns. Savings are measured at the first
frame, desktop, unless noted.

1. **Fur locks out of the far shadow cascade.** Hook ready:
   `furShadowLod` in `lod.ts`; `beasts.ts` must call it (below). A
   beast is 15.5 k triangles, mostly fur, drawn up to three times.
   Fur locks beyond 29 m are finer than the far cascade's texels, so
   it should not show, but it is untested because `beasts.ts` is not
   mine. Up to about 100 k at the fight (creature shadows are 210 k).
2. **Fur LOD in the main pass beyond 35 m** (`beasts.ts`, `rigs.ts`):
   most of a beast's 15.5 k triangles are locks. Creatures are 86 k
   main at the first frame. Visible as a smoother outline.
3. **Phone radii for deadwood, rocks and cliff pieces** (`scatter.ts`):
   the phone streams them as far as desktop (95, 130, 260 m). Pulling
   deadwood to 60 m on the phone pops branches at the edge of the fog.
   Deadwood, rocks and cliffs are 150 k at the first frame (desktop);
   a shorter radius saves part of that.
4. **A far LOD for the giant firs** (`forest.ts`): 293 k main and
   170 k shadow, 6 k leaf triangles each, seen from everywhere. A
   2 k-triangle crown beyond 120 m would save roughly 200 k (an
   estimate); a swap
   that far up is likely visible as a change of silhouette.
5. **Canopy town**: 289 k main and 384 k shadow, the four districts
   as one mesh per material each. Its shadow does fall into view from
   the forest floor. Splitting each district into chunks would let
   culling work per chunk (an estimate: 150 k or more); a far LOD
   would be visible.
6. **Calls: sites** (`sites*.ts`, `kit.ts`): 181 main and 73 shadow
   calls for 61 k triangles. Merging a site's small meshes per material
   (one draw per site and material) would bring desktop under 450
   calls. Invisible, but `kit.ts` is the main session's.
7. **Terrain** (`terrain.ts`): 157 k in 26 chunks at full density.
   A distance LOD for far chunks might save half; seams and popping
   need care.

## The hook the main session must add

In `src/world/beasts.ts`, `buildBeast` (not applied: the file is the
main session's):

```ts
import { furShadowLod } from './lod';
// just before the leg-fur loop
//   `if (!s.tame && F.body > 0) for (const [n, L, sx] of legs)`:
const furFrom = (R as unknown as { idx: number[] }).idx.length;
// after `const mesh = R.build(mat);`:
furShadowLod(mesh, furFrom);
```

Everything else is installed by one line in `World.build`
(`installCulling(this.gfx, [this.forest.group, this.scatter.group])`).

## The guard

- `tests/budget.test.mjs` (node, `pnpm test`): each tree model's
  triangles per LOD stay within 10% of today's (spruce 7.7 k near,
  0.9 k mid; pine 0.65 k / 0.11 k; birch 0.63 k / 0.09 k); and the
  culling, on a synthetic grid, draws every instance in view, puts in
  each cascade every caster whose shadow can reach it, and little else.
- Whole-frame triangles and calls can only be counted in a browser:
  `PH_PORT=<port> scripts/perf.sh` exits 1 when any camera is over its
  tier's ceiling (`scripts/perf-report.mjs`), and marks forest views
  over the target.

## Round 2 (lane T)

The seven items above, done in the order of what they save (the
terrain last: it was only to be done if the rest fell short), under one
rule: a fixed-camera shot before and after is the same to the eye and
close in a pixel diff. Base 0c323f5; numbers from `scripts/perf.sh`
with each item turned off by `?nocull=` (`canopymerge`, `sitesmerge`,
`far`, `fur`, `radius`, `terrain`) to split the savings.

| camera    | tier    | calls      | tris            | shadow tris     |
|-----------|---------|------------|-----------------|-----------------|
| first     | desktop | 610 > 339  | 2.35 M > 1.90 M |  998 k >  778 k |
| lodge     | desktop | 494 > 321  | 1.96 M > 1.34 M |  941 k >  632 k |
| heartpine | desktop | 264 > 190  | 1.44 M >  983 k |  696 k >  423 k |
| fight     | desktop | 502 > 304  | 1.93 M > 1.41 M |  839 k >  553 k |
| mines     | desktop | 317 > 317  |  378 k >  378 k |   94 k >   94 k |
| canopy    | desktop | 242 > 162  | 1.47 M >  933 k |  664 k >  349 k |
| heartwood | desktop | 65 > 65    |  179 k >  179 k |   64 k >   64 k |
| first     | phone   | 452 > 300  | 1.73 M > 1.25 M |  641 k >  371 k |
| lodge     | phone   | 404 > 276  | 1.39 M >  862 k |  670 k >  348 k |
| heartpine | phone   | 289 > 205  | 1.28 M >  689 k |  582 k >  182 k |
| fight     | phone   | 358 > 249  | 1.31 M >  848 k |  504 k >  293 k |
| mines     | phone   | 266 > 266  |  323 k >  323 k |   75 k >   75 k |
| canopy    | phone   | 198 > 130  | 1.13 M >  600 k |  547 k >  252 k |
| heartwood | phone   | 69 > 68    |  177 k >  176 k |   58 k >   57 k |

What each saves (calls / triangles, first frame desktop unless noted):

1. **Canopy town in chunks** (`batch.ts`, `world.ts`): its big meshes
   cut into 24 m chunks, all chunks of a material in one
   `THREE.BatchedMesh` (one draw), each chunk culled in the view and per
   shadow cascade (`lod.ts` `shadowReaches`). 610 / 2.35 M > 555 /
   2.09 M; lodge 1.96 M > 1.43 M. No far model.
2. **Sites in one draw per material** (`batch.ts`, `world.ts`): every
   static kit mesh of the sites a part of a batch per material, culled
   on its own sphere as before. 555 > 361 calls (fight 465 > 328).
   Doors, the mill wheel, transparent, skinned and instanced meshes
   stay apart; colliders and walk surfaces are physics bodies, untouched.
   The mines and the Heartwood are left alone (they are realms, hidden
   and shown whole).
3. **Giant firs' far crowns** (`forest.ts`, `lod.ts`): beyond 120 to
   136 m a crown is the same cards with each card's two cells made one
   (outline, bend and texture kept; half the triangles), cross-faded by
   a screen dither. 2.09 M > 2.02 M.
4. **Fur** (`lod.ts` `furShadowLod`; item 1 was already in): the locks
   shuffled once by a fixed seed, so any first share of them is an even
   sprinkle; beyond 35 m the main pass and the near cascade draw a share
   falling as (35/d)^1.5, never under 30%. Creatures 55 k > 36 k main,
   39 k > 23 k shadow; 2.02 M > 1.99 M.
5. **Phone radii** (`scatter.ts`): deadwood 70 m, rocks 90 m, cliff
   pieces 200 m (were 95, 130, 260). The fog is about 20% at 70 m, so
   it does not hide an edge: each set dithers out over its last 14 m
   (`lod.ts` `farFade`). The dice are unchanged. Phone lodge 981 k >
   911 k, fight 949 k > 895 k, first 1.34 M > 1.33 M.
6. **Terrain LOD** (`terrain.ts`): the ground in 60 m chunks, each at
   full and at half density in one `BatchedMesh` (26 draws > 1). A
   chunk 160 m or more from the lens is drawn at half density; between
   120 and 160 m the full-density ground slides its in-between vertices
   onto the half-density surface (geomorphing), so at the swap the two
   are the same triangles and the seams between them close exactly;
   a 0.6 m skirt round each half-density chunk covers rounding. Terrain
   157 k in 26 draws > 60 k in 1; whole frame 1.99 M > 1.90 M
   (phone 1.33 M > 1.25 M).

Proof: `docs/media/v2/perf2/<n>-<item>.jpg`, before on the left, from
`scripts/perf-shots.sh` (fixed clock, frame 600). Every pair of every
item is at the noise floor of two runs of the base (mean 0.0 to 0.35
of 255; the fight 0.3 to 5, as its arrows and poachers do not repeat).
The terrain sheet adds two views with the trees hidden, the worst
case: the crag's terraces at 200 m are a shade softer, its outline the
same (mean 2.3 there, most of it a bird and a crown).

In motion (the hunter walked up the south track in 1 m and 3 m steps
on both tiers, and turned a full circle by the river bridge): frame to
frame differences stay level (13 to 15 of 255 a step, no spikes), no
crown, beast, rock or ground swaps, no site leaves the screen edge
early, shadows stay.

Still over the target: the first frame on both tiers. Desktop
1.90 M (target 1.8 M; 339 calls, under 450), phone 1.25 M (target
1.0 M; 300 calls, at the target). From the track's start the whole
canopy town lies ahead in the haze: 258 k main (239 k phone), every
chunk of it in the view frustum, so chunking cannot drop it, and a far
model of it was ruled out. Then the giant firs (212 k main, 79 k of it
bark: every giant's trunk is in view and a trunk's outline is what is
seen, so it has no far model) and lane P's spruce rings (149 k main,
239 k shadow). Under the target needs one of: a far model for the
canopy town, a nearer spruce ring, or occlusion culling (most of the
town is behind giant crowns from there). Every other forest camera is
under the target on both tiers.

The guard: `tests/budget.test.mjs` adds a test per item (far crown
half the near's triangles and on its corners; fur locks a stable
permutation, every beast's coat whole locks; canopy and sites batched
with every triangle kept, at most one batch per material, the town in
150+ parts; half-density ground a quarter of the triangles plus skirts,
and every slid vertex on the half-density surface to 1 mm). The
ceiling in `scripts/perf-report.mjs` is now about 10% over the worst
camera: desktop 2.1 M / 375 calls, phone 1.4 M / 330.
