# Pine Hollow V2 to V3 · evidence ledger

[Master plan](../V3-MASTER-PLAN.md) · [56 trials](SCORECARD.md) · [First milestone](STILLWATER.md)

## Which V2 notes still matter?

| Source | How to use it |
|---|---|
| [V2 plan](../V2-PLAN.md) | The opening records Jake’s MacBook play, original causes and design decisions. “Where it stands” records subsequent work. Treat the early code descriptions as historical. |
| [R2 merged review](../REVIEW-R2.md) at `035c546` | 6.42 with two unknowns. Use these row IDs for cross-game comparison. |
| [R2 borrow list](../BORROW-R2.md) | Rewritten at `74d59b6`. Its aim was 7. Keep the thirteen checks and five production ideas. Its projection is not a new review. |
| [R2 interim](../REVIEW-R2-INTERIM.md), [R3 interim](../REVIEW-R3-INTERIM.md), [R4 interim](../REVIEW-R4-INTERIM.md) | R4 at `f98a55d` gave 6.07, with partial unblinding, an unjudged audio row and desktop-only frame evidence. Different protocols prevent treating 6.42 to 6.07 as a measured regression. |
| [NEXT](../../NEXT.md), [R4 town notes](../R4C-TOWNS.md) | The V2 follow-up lives here and at the end of the plan. No separate tracked V2 follow-up or R5 review was found. Camera and towns stopped early. The 349-test note is historical. |
| [Saves](../SAVES.md), [performance](../PERF.md), [art direction](../REMASTER.md), [graphics process](../HOW-TO-GRAPHICS-BIBLE.md) | Preserve compatibility, named cameras, frame accounting, asset targets and visual checks. Confirm them against the latest code. |

R4 preceded camera changes at `9aa818e`, combat at `dff3538`, towns at `f786da8`, HUD and vault work at `04e7519`, furnishing at `632b0cd` and recovery work at `7fe9870` and `c819ab9`. Do not budget for rebuilding an already solved problem until it reproduces. R5 must be independent of this research.

## Fresh checks on 74d59b6

26 December 2026. `pnpm test` passed 384/384, zero skipped. `pnpm typecheck` passed. Ran the existing scripts against a Vite dev server in headless Chrome. Other activity shared the host. No physical iPhone, uncut campaign or listening review was part of this check.

| Conversation camera | Speakers | Eligible setups | Flagged | Foreground cover above 20% | Face off screen |
|---|---:|---:|---:|---:|---:|
| [Desktop](research/lens-desktop.json) | 42 | 147 | 21 | 18 | 0 |
| [Portrait](research/lens-portrait.json) | 42 | 148 | 24 | 21 | 1 |
| [Landscape](research/lens-landscape.json) | 42 | 147 | 28 | 23 | 0 |

The lens script tries up to four positions per speaker, rejects impossible starts and steps the camera for four seconds. It flags 73 of 442 setups. Multiple reasons can apply to one setup. The cover test measures nearby scenery in the image above knee height. It does not imply the same fraction of a face was hidden. In portrait the warden’s approaches at x/z (−54.5, 118.9) and (−57.9, 119.9) measured 49% and 56% cover. Start there with the final UI and hands visible. The portrait walk also found 1 solid overlap in 4,420 frames and 10 camera arm pops. Porch and trees found 3 and 2 overlaps. The old 14/102 figure has a different denominator. A stalled first browser session was discarded and the portrait suite completed in a clean session.

| Phone-tier camera | Main calls | Shadow calls | Total | Triangles |
|---|---:|---:|---:|---:|
| First | 191 | 96 | 287 | 1,028,124 |
| Lodge | 225 | 372 | **597** | 837,574 |
| Heartpine | 137 | 46 | 183 | 615,908 |
| Fight | 147 | 91 | 238 | 732,520 |
| Mines | 260 | 93 | **353** | 496,960 |
| Canopy | 97 | 50 | 147 | 558,528 |
| Heartwood | 57 | 33 | 90 | 183,412 |

[Raw rows](research/phone-tier.jsonl) · [Camera definitions](../../scripts/perf-cams.sh). The suite failed its 330-call phone ceiling in two views. The first frame also exceeds the softer forest target of one million triangles. The fixed mines camera and the earlier Market Hall census are separate samples. The script’s headless frame gaps are unsuitable for scoring Safari.

**First performance experiment.** At an unchanged 225 main calls the lodge has room for only 105 shadow calls. Identify casters with `scripts/perf.sh -b`, separate moving characters from repetitive static kit and test merged static casters, smaller shadow ranges and baked contact shade. Recheck low sun, porch feet and distant paths in motion. Mines start with 260 main calls, so profile repeated props and hidden rooms too. Compare populated and empty scenes at identical positions. Keep 330 calls and 1.4 M triangles as ceilings on every phone view. Confirm what the 546 MB limit in BORROW-R2 measures before treating a browser heap reading as total memory.

**Device proposal.** Record the phone model, iOS, Safari, display rate, quality, battery and start temperature. Target 60 fps on the agreed reference iPhone and MacBook. Record median and p95 presented frame intervals, every hitch above 50 ms, memory high-water mark, cold start to first input and the last five minutes against the first five. Initial pass target at 60 Hz is median ≤16.7 ms, p95 ≤20 ms in active play, no repeated 50 ms hitches, no reload or lost audio. Validate on the busiest route with streaming, sound, actors and HUD enabled. Keep separate results for constrained hardware. A device that was never tested stays unknown.

## Turn every borrowed fix into a replay

| R2 items | Current evidence and next check | Where to start |
|---|---|---|
| 1–2 · crossing and directions | Repeat bridge edge, Castor Wood and Amber Shore 20 times each way. Walk the Ashcloak palisade, Glimmerdeep ledge, Silverbough heart tree and “Ride the sap down” with no teleport. Log reversals, water, falls and rescues. | `src/ui/route.ts` stores x/z road nodes. Add explicit floor, legal entrance, direction and live availability to cross-level links. Verify every off-road endpoint with the actual controller. Recheck the palisade change at `9e6681c`. |
| 3–5 · wolves, legends, gate hall | Reach the revolver by minute eight on a direct route, exercise the eight-minute alert deadline with slow reading, overlap legends and fight five reachable gate crawlers. | `src/game/life/herald.ts`, `src/game/ai`, `src/game/data/enemies.ts`, `src/ui/fighthud.ts`. Verify the existing one-attacker opening under event pressure. |
| 6–9 · input, stagger, waves, panels | Stand by a bench and an event while talking, recover movement within 0.5 s of stagger, compare wave counts and use the first press after closing each panel. | `talkpick.ts`, `combat.ts`, `src/main.ts`, `src/ui`. Check visual pose wiring in live combat. `src/fx/fx.ts` still returns immediately for a flesh impact. |
| 10–11 · story and sale | Visit Willem before and after rescue, during raid loss and after recovery. Sell All, buy back, reload and verify protected tonics, herbs and charms. | `src/game/quests.ts`, `src/game/life/scars.ts`, `src/ui/panels.ts`, `src/game/save.ts`. Preserve all other games’ storage keys. |
| 12–13 · close views and King | Turn around Carter’s wagon, forge, thane’s table and crystals. Aim lever rifle and Thunderbore. Watch every phase of the King with smoke, effects and captions on. | `src/world`, `src/game/viewmodels.ts`, `src/chars/fparm.ts`, `src/fx`. Compare ordinary gameplay with the V2 art targets. |

Close the remaining NEXT items in the same runs. Check every carry, broom and seat against `src/game/life/hubs.ts`, the lodge log pile and Durn’s ore placement. Film the vault distinct from climbing, cloak at speed, pistol hand, bear head, treant undersides, far crown limbs, wet floors and Taproot hall. Pair the lens run with thin foliage and canopy wall audits. Finish the title, settings, mix and continuous campaign before recording new showcase media.

## Repeat the measurements

Run `PH_NOHMR=1 pnpm exec vite` and use its printed port in another shell. The example port below was used for this audit. Write reports outside the checkout for comparisons.

```sh
export PH_PORT=54783
pnpm test
pnpm typecheck
scripts/lens.sh /tmp/ph-portrait.json portrait "talks walk porch trees"
scripts/lens.sh /tmp/ph-desktop.json desktop talks
scripts/lens.sh /tmp/ph-landscape.json landscape talks
scripts/perf.sh -o /tmp/ph-phone.jsonl -t phone
```

For an actual review start at the bare URL. Query strings skip the normal title. Fixed cameras and diagnostic saves answer specific questions and cannot establish that the whole journey works.
