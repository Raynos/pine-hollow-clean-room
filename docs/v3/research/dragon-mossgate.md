# What Nine Dragon and Mossgate can teach Pine Hollow

26 December 2026 · Source, asset and review audit. Paths below are relative to the named sibling repositories. I inspected the implementations and test assertions without running the games or listening to the takes. The proposed acceptance tests are new work for Pine Hollow.

## Nine Dragon · Both Hands

The checkout advanced during inspection from `0e3d459b5` to `5f537fc3f`. I excluded the uncommitted West Market work. `docs/NEXT.md` points to `pages/one` and separates the old Dead Drop game. Use care with older design documents, including `docs/v2/CUTSCENES.md`. The long-route timings at the start of `project/FRAME-TIMES.md` belong to Dead Drop. I found no comparable merged Both Hands score in the V2 reviews folder.

### What is actually voiced

I enumerated tracked `story/voices/*/*.m4a` files, counted their bytes and stripped the final take number and extension, keeping the folder as part of each key. I compared the resulting set with the keys of all 68 `said.json` files.

| Observation | Count |
| --- | ---: |
| Audio files | 3,247 |
| Bytes on disk | 65,550,147 |
| Distinct recorded lines | 2,890 |
| Lines with one / two / three takes | 2,557 / 309 / 24 |
| Line IDs in the 20 mission folders m1 through m20 | 1,033 |
| Keys present on just one side of the comparison | 0 |

Matching filenames to the recorded text establishes inventory. It leaves open whether the current script still matches, every line plays, and the performance works. In particular, counting filenames alone loses the mission namespace.

* Follow `pages/one/page.ts` into `src/talk/voice.ts` and `src/talk/clips.ts`. The latter compares recorded words with the latest text and rejects stale takes. `tests/talk/clips.test.ts` includes a rewritten line. A separate `src/audio/voices/shelf.ts` has different cache rules. Do not treat its constants as the main page's measured memory use.
* The talk player warms the next take, rotates alternatives on repeats, fades an interrupted line in 80 ms and leaves 120 ms between queued clips. A turn counter prevents an obsolete decode from interrupting a newer request. Under the phone saving policy it evicts older spoken URLs beyond ten, allowing for the current batch. Warmed but unspoken files fall outside that count. Ten URLs give no absolute byte ceiling.
* For Pine, give every line in `src/game/data/quests.ts` a durable key independent of its ordinal. Include speaker, exact text, direction, take, duration, subtitle and approval state in the recording manifest. An edit invalidates matching audio and mouth cues. Keep readable text when loading fails. Produce a per-quest report of missing, stale, unheard and never-triggered lines from a complete run. Listen to the final game mix with rain, weapons, the Horn and crowd competing. Test skip during a slow fetch and a phone lock during a reply. Measure decoded bytes including unused prefetches after a whole campaign.

### A scene is an action someone can see

* `story/scenes.json` lists 12 named moments. Implementation is distributed. `src/film/one.ts` plays the early films, while `src/one/m20/` contains late bespoke staging. In `src/film/scenes/c02.ts` Zhen pulls a guard back from the edge without speaking. An extra shot singles out her grip on his collar. Landing time follows the drop height. `src/film/ready.ts` prepares actors and draws them before the visible cut to prevent partial bodies during shader startup.
* `src/scene/score.ts`, `player.ts` and `safe.ts` separate sampling a scene at a time, handing over control, and finding legal footing and clear shots. `tests/scene/player.test.ts` exercises seeking, hold-to-skip, pause, interrupted scenes, late clips and handing control back. `tests/scene/deck.test.ts` puts camera and cast together on a moving, inclined carriage. Apply this to the Whisper Lift and mine cart in local coordinates.
* `tests/talk/lens.test.ts` independently checks eight spatial setups at 402×874, 874×402 and 1440×900, including counters, crowds and low ceilings. `tests/talk/fit.test.ts` checks story text at 390 and 360 pixels wide. These fixtures still need real foliage, moving actors, safe areas and subtitles in the rendered picture.
* `tests/one/m20-end.test.ts` checks an interruptible two-handed lever, seven pictures in 40 seconds, three evening variants and a last window. The test distinguishes timed events from the experience of watching them. Give Pine's final action similarly precise consequences. The King kneels, amber drains, the antlers return to bone, and he walks away. The ranger currently narrates these actions in `mq9_king`. Let the animation carry them. Retire the contradictory “fallen” wording in `src/ui/ending.ts`.

**First scene to prove.** Maren inspects the sample, turns it against the firelight and passes the revolver over grip first. Frame eyes, resin and the receiving hand separately when portrait needs it. Make exactly one hand own the weapon throughout the transfer. Verify wrist and finger contact, gaze, breath, lip closure, listener reaction and planted feet in a silent replay. Compare the final inventory, quest step, HUD, camera and controls when watched, skipped at each cut, interrupted before acceptance and resumed from save. Skipping after acceptance grants exactly one revolver. Breaking off before acceptance leaves the conversation available.

### A phone can have a different physical world

Commit `0e3d459b5` addressed 51 painted shop fronts left hollow by phone room removal. `tests/rooms-on-phones.test.ts` constructs phone-specific district solids, walks the controller from 1.3 m away for 2.5 s, flags penetration above 5 cm and separately checks two doors that must remain open. The test uses a local floor fixture, so it covers the boundary while a separate world walk must cover approach terrain.

In Pine, generate paired positive and negative routes from the actual tier builds. Walk through every intended opening, then try the adjacent closed face. Repeat across streaming boundaries, at each bridge end, above the mine roof, on lift arrival and with the mount. Log feet, lens, active colliders and the last safe position. A recovery teleport counts as a failure of that route.

## Mossgate Hollow

Checkout `2d2738c5`. The merged `docs/REVIEW-R3.md` scored `ae09fae` **6.94** overall. Graphics identity G1, boss design W5 and distinctive pillars W12 each earned 8. Physics P4 and stability P5 both earned 5. P6 remained unknown. The newer `docs/BORROW-R3.md` contains proposed fixes. The untracked review files are excluded.

### One idea connects exploration to combat

`src/world/fires.ts` feeds wake sources into `src/world/maps.ts`. The shared value in `src/render/glsl.ts` affects colour, sun and fog as a flame wakes the land. The first visible payoff lands within two minutes according to G1. By the finale, lighting is a tactical decision. In `src/game/combat/hush.ts`, darkness reduces damage dealt to Old Hush to 30 percent. Lighting the hearth exposes him for three seconds at double damage and draws two snuffers away from the player toward the fire. A hit can interrupt them. In `src/game/trials.ts`, dawn requires both a lit hearth and the defeated boss. `src/game/combat/hush.test.ts` is the companion fight test.

**Transfer the rule to the amber.** Give amber a direction the player learns to read. At Stillwater a pulse travels through the reeds into the bark on a wolf. A shot at the bright seam breaks the bark and changes its gait. At the forge, the player traces the same surge upstream to interrupt the feed. In the deep mine the Engine reverses the flow. At the crown the player severs the feeds on the antlers and plants the seed. Stop marking the animal as hostile as the final connection breaks. Make the pulse readable by movement, a travelling sound and a physical change to the bark even with colour removed. Keep dawn natural. Use the existing morning light, water reflections, returning wildlife and quieter soundscape.

### What the signature could not rescue

* R3 G4 records a wall blocking the Ford, an empty lift and a hat filling the victory shot. The review estimates Old Hush at about 2m36s with a +5 axe and about seven minutes without it and with a boost. M8 reports roughly 6 m/s on foot against 7 m/s mounted. Check experience at ordinary equipment levels and compare actual door-to-door travel, mounting included.
* R3 records a jump near Maeve dropping into the level-18 Long Stair and a 169 m recovery. Later changes touch 27 source files including `src/game/resume.ts`, `openground.ts`, `neverstuck.ts` and `snags.test.ts`. The current resume search prefers lit fires on the same layer within 220 m and weights height twice. Distance still cannot show that a route is open. Reproduce historical faults before treating them as current.
* Keep Pine's existing world stamp and safe checkpoint in `docs/SAVES.md`. Add a walkable route check from each recovery point to the next required objective, including the right side of locked gates. Test death, reload and a changed terrain stamp at the same coordinates on three stacked floors. Verify that changed world state survives all three.

## Decision for the first playable build

Build the west reeds and the post-game return to those same reeds together. Make a wolf pass a lit torch in the opening and recoil from it in the ending. Put this in normal play with a clear sightline and a repeatable fallback if the player is looking away. Check whether new players can explain what changed with dialogue muted. Then test whether the voiced performance adds something only Maren could tell them. Expand the cast and record the remaining chapters after this works on desktop and a physical phone.
