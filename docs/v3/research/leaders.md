# What Pine Hollow can learn from Driftwood and Brasscap

Research on 26 December 2026. Paths in each section are relative to that checkout. I compared Git revisions, read source and tests, counted assets and inspected the recorded reviews. I did not play, listen to or rescore either build. All design and test proposals below are for Pine Hollow.

## Which builds earned the scores?

| Game | Reviewed → checkout | G | W | M | A | U | P | Overall |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| Driftwood Isle | a7e9b13 → d11b1dd1 | 8.17 | 7.83 | 7.67 | 7.88 | 7.30 | 6.50 | 7.56 |
| Brasscap Mesa | 5244717 → 9eb29ab1 | 7.33 | 7.83 | 7.42 | 7.38 | 6.80 | 6.50 | 7.21 |

Both scores come from each game's `docs/REVIEW-R3.md`. Both leave phone HUD (U4) and frame rate (P6) unknown. Driftwood's two overall readings were 7.94 and 7.03. Keep individual verdicts alongside the merged number. A single friendly playthrough can hide a large disagreement.

Brasscap's 13 subsequent commits left `src/` unchanged. Driftwood's 21 subsequent commits include five touching `src/` for mouse control and phone performance. Its earlier `docs/V3.1.md` predates the iPhone failure reported in R3. The newer `src/front/again.ts` remembers failures, limits automatic restarts to one per ten minutes and steps down resolution and plants. `src/render/farLand.ts` simplifies far terrain while keeping chunk boundaries fixed. Those are plausible fixes. A recovery reload during a measured session still fails the test.

## What earned a 9

**Driftwood tied the geography to the player's verbs.** The sea recedes, a new route opens, and later the player looks up at that same sea overhead. G1, G5, W3 and W12 all scored 9. Shape, palette and light identify each region. People the player helped return for the finale. In `src/game/shots/supper.ts` the 29-second ending stages existing characters around a familiar fire with a place kept for someone. The portrait opening shot narrows the cast and widens the field of view. The ending can afford to linger because the player knows who belongs there.

**Pine adaptation.** Let a single amber pulse cross all three realms. Spot it by the west reeds, trace it backwards at the Taproot Engine, see it climbing the trunk from the Whisper Lift. At each location, following the light by eye should predict the next action. Change the pond after the King, then leave it changed after Continue. Test with the task marker off. A first-time player should be able to point out where the energy comes from and what changed. Also test without colour or sound, using moving bark, ripples and the physical retreat of the wolf.

**Brasscap gives the player a place in its ritual.** In `src/story/roll.ts` the roster controls which names are spoken, who answers, where silence falls and when the player's turn arrives. In `src/render/atmosphere.ts` a low sun points along the canyon and the sky and rock bounce have separate colours. Those decisions make the town recognisable at both human and landscape scale.

**Pine adaptation.** At the lodge, have each returning worker resume a recognisable task with a changed prop. If the mill was repaired, hear its wheel before seeing the porch and find fresh boards there. If it wasn't, keep the old stack and offer the errand. Compare two saves side by side. Keep the low morning light from Stillwater visible through a break in the crowns. In the mine let the same shaft strike water under the lift. Show testers unlabeled frames taken off the main trail and ask which realm and which destination they see.

## How the performances work

| On disk | Voice files | Distinct base IDs | Bytes | Total declared duration |
|---|---:|---:|---:|---:|
| Driftwood `public/voice/*.m4a` | 505 | 505 | 21,441,576 | 41m 58s |
| Brasscap `public/voice/*.mp3` | 640 | 566 | 18,872,972 | 43m 55s |

I compared filename stems to keys in Driftwood's `public/voice/voices.json` and Brasscap's `src/story/voiced.json`. Both sets match exactly. I summed the declared seconds, including alternate takes for the three selectable Brasscap protagonists, and collapsed their numeric suffixes for the base count. Brasscap's `docs/v3.1-DONE.md` reports 566 of 790 lines voiced. Total duration includes mutually exclusive choices and ambient speech. Neither file counts nor manifest checks establish how much someone hears.

* **Script and takes.** Driftwood's `tools/story/compile.ts` builds from `src/story/script/*.txt`. Its `tools/voice/record.py` considers changes to words, direction and voice, with two takes by default. Brasscap's `src/story/script.ts` holds mood and speaker. Its `tools/voice/record.py` auditions voices, transcribes takes, measures pitch and pace, and levels selected files. `src/story/voice-set.ts` carries production credits. Keep one casting reference and pronunciation guide per Pine character. Listen to candidates in the game beside wind, gunfire and other actors before ordering the rest.
* **Delivery.** Driftwood's `src/audio/speech.ts` keeps ten decoded recordings, 160 compressed files and three upcoming decodes. A missing clip can silently become text. Brasscap's `src/story/voices.ts` rejects a recording when the script changes. Pine should prefetch Maren on the approach, measure cache misses by line ID and keep subtitles available immediately. Require zero lost mandatory lines in a cold run. Explicitly simulate missing audio to test fallback separately.
* **Acting.** Driftwood's `src/render/chars/lips.ts` maps letters to mouth shapes and measures the voice bus during playback. Brasscap stores a 20 Hz loudness curve per file and uses `src/chars/folk/lips.ts` for facial movement. Prefer the baked curve for predictable seeking. Hand-direct the eyes, pauses, grip, weight shift and listener's response in close shots. A loudness curve alone cannot choose when Maren looks from the ranger to the root.
* **Reachability.** Brasscap's `src/story/heard.test.ts` follows the quest log and accounts for missable dialogue. `voices.test.ts` checks text and duration. `scene-safety.test.ts` uses real save and inputs with mocked sound and sets. Add a separate recording of a real run with an event log linking requested, started, interrupted, skipped, fallback and completed lines.

### Size the first recording session from Pine's data

At Pine `74d59b6`, enumerating `QUESTS` in `src/game/data/quests.ts` and concatenating each step's onStart, objective lines and onDone gives 106 main lines (1,487 whitespace-separated words, 13 speaker labels), 35 side lines, 10 hunt lines and no such lines on happening quests. This excludes optional replies, summaries used as offers, barks and live announcements. The first quest has eleven lines. Use these as a starting inventory and remove exposition the picture makes redundant before recording.

In `src/game/quests.ts`, talk can insert a reply, accept an offer, rotate a bark or substitute weapon-specific words. Give every authored utterance a stable ID independent of list position. Record separate variants for Maren's dry gear and Sorrel's arrows, bolts or shots, or rephrase those two lines. Include the optional torch question in `src/game/data/replies.ts` and make sure both answers return to the correct step. Record the matching homecoming **in the same session** so Maren can underplay the change in her voice. Test the two scenes back to back, then with the whole game between them.

The existing `mq9_king/home/warden` reply already says Willem sketched ordinary tracks and Maren hung them above her desk. Put the drawing there before she says it and leave it there after Continue. The player who chose the bed question can still discover the drawing. This is a small, testable way to let the world carry part of the ending.

## Where the leaders lost points

1. **A safe shot can still hide the action.** Brasscap's `src/story/frame.ts` explicitly derives from Driftwood's `src/game/shots/frame.ts`. Both reserve distinct portrait and wide rectangles. Both reviews still found occluded combat. Brasscap's `src/story/director.ts` commits an outcome once on interruptions. Driftwood's `src/game/shots/director.ts` arbitrates competing cameras. Apply both ideas. For each real camera position check visibility against the rendered trees, geometry, bodies and final HUD. Measure face, hands and root in conversation, then ranger, antler tip, weak point and escape route during play. Spin at the rail behind the King and retry against the wall at Vane. Fail on an unreadable lethal tell even when the frame average is high.
2. **The exceptional move must ship.** Brasscap's `src/game/boss-on.ts` hides Bess's hanging move, Thunder's ride and Crowe's valve behind `?bosses=all`. Driftwood's `tests/combat-boss-rubric.test.ts` drives phase changes in simulation, yet its final flood confused reviewers. Require a public build with default settings, story equipment, a loss and a successful retry. Ask the player which action turned the fight. Give them back enough resources to try that action again.
3. **Body language needs the correct rig.** Driftwood's `docs/v3/CHARACTER-METHOD.md` sets a silhouette, named bones, body proportions, garment fit, wear and baked occlusion. Brasscap's `src/chars/hitClips.ts` varies recoil, fall and recovery by incoming direction. Adopt the production checks. Start with Maren, ranger, wolf and King. Test first-person hands and full-body weapon contacts. A wolf's foreleg buckles and its other paws catch its weight. A stag braces its shoulders under the antlers. Judge at actual gameplay distance first.
4. **Navigation failed in both games.** R3 documents a flipping lookout marker in Driftwood and a straight line through walls in Brasscap. In Pine, route through the usable bridge end, gate, lift landing and floor. Record each change of next target. Walk both ways and deliberately miss a lift. Fail any oscillation, instruction into a wall or impossible boarding prompt. Include a first-time human run after the automated one.
5. **Frame cost and audio peak together.** Use the busiest lodge hand-in after a canopy ride, with crowds, streamed geometry, voice preload and dialogue close-ups. Capture peak memory and worst frame alongside sustained play, cold load, orientation change, interrupted sound and a warm return. Test on physical Safari before multiplying scenes. Brasscap's renderer optimisation in `src/render/lean.ts` explicitly targets Three r188. Pine currently declares r187. Profile Pine independently.

A useful review packet contains one uninterrupted default run on the frozen build, direct game audio, device details, the exact save and replay for every severe fault, and a second run with scenes skipped. Compare rewards, restored controls, surviving NPC state and world changes between the two. Keep every missed or untested item visible.
