# Journey · production checks

[Design and remaining work](../JOURNEY-PLAN.md) · [Encounter rules](../../../src/game/passages.ts) · [Production tests](checks/journey-tests.txt)

Both new walks reached **level 15 before fighting the King**. The first walked 12,132 m and the second walked 13,310 m. Both finished at the lodge with zero deaths and zero teleports. Both recorded successful shots on two prisms and four ward knots.

| Objective | [A](../checks/walk-a.json) | [B](../checks/walk-b.json) | [F](../checks/walk-f.json) | [Release](checks/journey-release.json) | [Final](checks/journey-final.json) |
| --- | ---: | ---: | ---: | ---: | ---: |
| I · Wolves | 294 s | 23 s | 137 s | 21 s | 306 s |
| II · Boars | 29 s | 22 s | 22 s | 146 s | 27 s |
| IV · Third landing | 38 s | 34 s | 85 s | 193 s | 35 s |
| V · Glimmerdeep | 354 s | 255 s | 162 s | 26 s | 27 s |
| VII · Aerie | 170 s | 130 s | 101 s | 171 s | 553 s |
| VII · Wardpost | 245 s | 305 s | 282 s | 114 s | 102 s |
| IX · Seed to Speaker | 150 s | 146 s | 147 s | 146 s | 150 s |
| IX · King | 109 s | 117 s | 115 s | 101 s | 103 s |
| Level on King step | 14 | 14 | 14 | 15 | 15 |
| Time at last poll | 62.6 min | 55.4 min | 55.3 min | 53.2 min | 57.6 min |

Each duration runs from entry into that objective to entry into the next, in simulated seconds rounded in the logs. It includes approach, combat, recovery and any waiting. Total time includes polling delay after the last hand-in. A, B and F are earlier builds. Release is the first integrated walk. Final includes the HUD and timing polish, protection against delayed hits, the revised reward checkpoint and a change to how the walker climbs the third flight.

## What changed

* **Glimmerdeep** starts in Shard Gallery and continues through Glimmer Drift. A timed shot when the [copper drops](frames/gallery-open.jpg) disperses the brood and earns up to four points. A [closed collar](frames/gallery-closed.jpg) sparks and cycles again. Both prisms use the normal weapon and visibility checks.
* **Ward Bridge** has four [swinging amber knots](frames/ward-east.jpg) on alternating rails, each worth up to two points. The second and fourth breaks scatter the nearby patrols. The bridge also supports the full eight-enemy hunt.
* Both routes use the saved eight-point objective. Existing takedowns count. Field actions pay experience for outstanding work and grant no loot, kills or bounty credit. Cleared supports stay lit on return.
* **Heartpine** pays 2,000 XP at the seed and 3,000 at the upper rings, with any shortfall to level 15 paid at the rings. Maren gives silver, the ring and tonics. Older crown and King saves keep their health and advance to the earned rank without replaying rewards.

## Slow sections and limits

The walker's slow flag appears after 600 decision ticks on an objective. Release flagged boars, the third landing, the aerie and the Speaker. Final flagged wolves, the aerie and the Speaker. On the 553-second aerie leg, it travelled over a kilometre while returning repeatedly to the same deck. The full walks both pursued the flock. See the [aerie follow-up](#aerie-follow-up) for the chime route and a later navigation fix.

**Wolf hunt follow-up.** With one wolf left on the final run, the walker kept returning to the waterline. Its route planner sent the 20 m trip from the west reeds to the second marker through the dock, 48 m east and across the channel. The 5.6 m climb exceeded its three-metre limit for direct approaches. After both runs, the test bot started following the changing compass pin, regaining the west shore and taking short uphill steps. The first four [opening retests](checks/journey-wolves.json) measured 9, 7, 12 and 85 seconds from wolves to root. The fourth run still spent time near the water. Applying the dry-bank approach at the first pin as well gave 13 seconds in each of two more fresh starts. The game world and XP were unchanged. All six retests stopped at the first hand-in with zero deaths and zero teleports. Both full walks retain their original timings.

The [separate lookout walk](checks/journey-lookout.json) began after the first three chapters at level five and took 31 seconds on the third landing. The walker now finishes the staircase before aiming at guards through the boards.

The full runs used `PH_FAST=1` with [story.sh](../../../scripts/story.sh), `new&ui=desktop`, a 30 Hz simulation clock and ten-second polls. The [walker](../../../scripts/bot.js) operates movement, aim and fire, advances dialogue immediately, reads route geometry and tracks the exposed centres of moving targets. It cannot measure human discovery, aiming difficulty or real-time pacing. The portrait images are independent browser fixtures at 402 × 874, with the ranger placed at the encounter, temporary invulnerability and camera tracking active. Keyboard hints can still appear in that configuration.

TypeScript and 41 tests passed. The [encounter tests](../../../tests/passages.test.mjs) exercise all prior counts from zero through seven, shot occlusion, the physical firing lanes, both combat alternatives, save restoration, stale hits and the final reward.

### Aerie follow-up

Two chapter VII walks took 100 and 384 seconds from accepting the hunt to the Moonwell objective. The [second trace](checks/journey-aerie.json) caught the walker at (115, 143, 11) with no clear shot, no kills and a destination seven metres above the aerie deck. The walker kept turning on the spiral stair to chase a moving bird. This reproduced a cause of delay. The 553-second campaign run lacks that detailed trace.

The [walking script](../../../scripts/bot.js) now finishes the climb before engaging. For a hidden bird it seeks a [firing position](../../../scripts/realmnav.mjs) on the marked ring with a floor and a clear shot. Combat, rewards and spawns stayed the same. Four fresh combat walks took 63, 131, 102 and 98 seconds. Their five-second samples show no destination above the deck. The 131-second hunt still triggered a slow flag while aiming on the deck.

Two independent chime checks each took 47 seconds. The fixture walked to the visible chime marker, crouched and used “Call the flock away” with zero takedowns. The second chime check continued to the basin and reached the Archive objective at t195. Its death event at t212 came after the walker stopped moving.

These checks started at level 10 with chapters I–VI skipped and used the lift. No teleport was used. The seven shorter fixtures stopped steering on reaching the Moonwell objective. Their health, deaths and position are captured at a later poll and can include time standing unguarded. The [physics regression](../../../tests/aerie-walk.test.mjs) reproduces the blocked sightline and checks the firing position against the built canopy. [Thirteen focused tests passed](checks/journey-aerie-tests.txt).
