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

Ranked cuts, biggest first, all invisible by construction:

| # | cut                                            | where      |
|---|------------------------------------------------|------------|
| 1 | per-instance view culling of the streamed      | lod.ts     |
|   | batches, shadow casters kept only when their   |            |
|   | shadow can reach the view                      |            |
| 2 | creature and people rigs get a pose-proof      | lod.ts     |
|   | bounding sphere, so three can cull them        |            |
| 3 | every other caster left out of the shadow pass | lod.ts     |
|   | when its shadow cannot reach the view          |            |
| 4 | fur locks out of the far shadow cascade        | hook for   |
|   |                                                | beasts.ts  |
| 5 | phone: deadwood / rock / cliff radii           | needs lead |
