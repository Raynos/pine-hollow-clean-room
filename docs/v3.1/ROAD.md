# V3.1 · South Track after the shower

[Design](PLAN.md) · [At the fork](frames/road-sign.jpg) · [Looking back](frames/road-reverse.jpg) · [Phone-tier views](frames/road-phone.jpg)

![The wet ruts beneath the first lamp](frames/road-tread.jpg)

## Where to look

| View | Comparison | Detail |
|---|---|---|
| South Track | [V3](frames/road-tread-v3.jpg) · [Dry](frames/road-dry.jpg) · [Draining](frames/road-tread.jpg) · [Saturated](frames/road-soak.jpg) | Look at the gravel under the left wheel rut. Exposed stones interrupt the reflection and the wet edge extends beyond it. |
| Pine west of the crossing | [V3](frames/road-near-v3.jpg) · [V3.1](frames/road-near.jpg) | Follow a bark plate into the moss on the root flare. The first projection streaked diagonally. Two upright projections now wrap the bole. |
| The first lamp | [Before and after critique](frames/road-lamp-review.jpg) · [At arm’s length](frames/road-post.jpg) | A reviewer spotted the post ending in a hard horizontal cut. Stones now wedge the shaft on the uphill side. Broken contact shade wraps the base. |

The desktop views come from the game canvas, rendered at 1536 × 1024. The narrow crops use the phone tier at 402 × 874 CSS pixels. The comparison isolates the ground material with soil moisture and active rain set respectively to 0 and 0, 0.55 and 0, then 1 and 1. The weather, cast and crossing were in development during capture. Animal poses differ.

For the tread view place the camera at x −0.23, z 224.9, 1.18 m above the rendered floor. Yaw is 0.09 and pitch is −0.43 radians. For the bark view use x −9.74, z 211.5, height 1.56, yaw 0.64 and pitch −0.17. The [two successive wet views](frames/road-steps.jpg) show the same patch 33 ms apart. No broad flash appeared. Fine motion inside the rut is subtle at this scale.

## What moves

* The [ground](../../src/world/terrain.ts) uses retained moisture to fill hollows as a function of grade, wheel load, local surface variation and exposed stones. Active rainfall generates small ring slopes. Sky visibility is estimated along the reflected view using the world’s tree footprints and canopy shade at two heights. The approximation omits moving characters, individual leaves and structures.
* [Pine geometry](../../src/world/treegen.ts) trades the centre fold of distant needle clusters for six physical branches. Each tip ends at the same position in the detailed tree and its simpler version. The [forest shader](../../src/world/forest.ts) bends young crowns by instance while keeping their bases fixed. New broken stubs interrupt the straight lower branches. The most distant crowns still use crossed impostors and can look sparse against the sky.
* The [two starting lamps](../../src/world/sites.ts) retain their old positions and colliders. Each packing stone sits on the exact terrain triangle. The layer adds no collision and leaves the authored route open.

## Checks

The first full-suite run found only 83% of the second pine's leaf vertices inside its camera exclusion volume. I recentered both [pine volumes](../../src/world/crowns.ts) on the mean X and Z of the new crowns, leaving height, radii and the test thresholds unchanged. The volumes now hold about 86% and 88% of the respective leaf vertices. These measurements use the static model. Wind can move individual tips beyond the volume.

TypeScript passed. The [16 focused tests](checks/road-tests.txt) include a [new geometry check](../../tests/pine-branches.test.mjs) for both pine variants, [crown fit and camera clearance](../../tests/crowns.test.mjs), the middle-distance trunk batches, geometry budgets, road vectors, clipping and contacts. Run `node --test tests/crowns.test.mjs tests/pine-branches.test.mjs tests/budget.test.mjs tests/forest-wash.test.mjs`.

The [first-camera sample](checks/road-budget-wip.jsonl) during integration measured 328 draws and 1,682,182 triangles on desktop, 279 draws and 980,736 triangles on the phone tier. These samples predate the lamp packing and final integration. They came from a busy development machine in headless Chrome. They measure submitted geometry and browser timing. Physical phone performance remains unverified.
