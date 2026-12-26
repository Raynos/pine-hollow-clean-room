# Stillwater · the first production milestone

[Master plan](../V3-MASTER-PLAN.md) · [Baseline](BASELINE.md) · [Trials](SCORECARD.md)

**Greenlight question.** Would someone willingly go back to this pond after hours of play, put the gun away and look for that wolf? Prototype the two visits together. A development save can stage the return for early tests. The release proof must arrive there through real play.

## First fifteen minutes

Times are design targets for a new player following the main trail, never timers, camera locks or deadlines. Keep the old route and quest IDs usable while changing the actions.

| Elapsed | What the player experiences | What the team has to build |
|---|---|---|
| 0–30 s | A live lodge title. Start on the south track. Smoke through firs, one sudden flight of birds. Move immediately. | Cold path with real progress and first input logged. Load the first voice on approach. The path works without the line. |
| 30–90 s | Maren is scraping amber off a torch. She notices the rifle and looks to the water. Ask what happened or follow her gaze. | An occupied pair of hands, one look between actors, a comfortable two-shot and an immediate exit. “Look, then shoot” is the instruction. |
| 90 s–3 min | Past the dock, a grey shape steps through the firelight without flinching. Resin lifts along its back. Its track fills with amber. | Persistent tracks and another natural opportunity to see the behaviour for players looking away. Let the player hunt from either bank. |
| 3–5 min | A foreleg loads before a lunge. A shot strips a seam of bark. Its weight drops onto the other three paws. The next animal circles. | One committed threat, supported trackpad and thumb aim, readable sound and impact without gore. No automatic event or stolen first shot. |
| 5–8 min | Trace the pulse to the north shore, cut a sample and return. Maren rotates the resin against the flame, goes quiet, then offers the revolver. | Retain the four-wolf objective initially. If it drags, move the last pair to guard the sample and test the change. Show one reward once. |
| 8–12 min | Notice a distant call. Choose whether to ride out with another hunter or help find Willem. A hunter takes the other job. | Resolve the event at a real location. Teach one sign through the horse or a local hunter if on foot. Never demand a mount purchase. |
| 12–15 min | A hide catches on a branch. Read the marks to discover the stag and find an approach. | Present a quiet angle and a fast diversion. Let a rescued Willem return the favour later. Leave room for a voluntary trip to the mill. |

**The return.** Set the far-bank torch in the same world position. Keep the camera free. Grey fur breaks the reflected firelight. The wolf starts at the crackle and flees into the trees. The rifle relaxes out of aim when the player releases it. Remove hostile targeting and quest-credit farming. Leave ordinary tracks in the mud. The lamp above Maren’s desk catches Willem’s drawing. A player who chose another dialogue answer can still find it. Replace the present “fallen” ending card with the surviving King and the actual changes in this save. Keep wandering available immediately.

**A proposed performance test.** Stage the opening without speech first. Then try a short exchange while Maren works.

> **Ranger** · How close did it get?<br>
> **Maren** · Burned the hair off its nose.<br>
> *She turns the torch. A few grey hairs are caught in the pitch.*<br>
> **Maren** · Didn’t blink.

On the way home try no speech until the player is inside. Compare Maren’s existing “I nearly cried” with a version where she simply moves the lamp so the player can see the drawing. Ask what she felt. Keep the take that needs the least explanation.

## Build order and integration points

| Order | Work | Dependencies and exit evidence |
|---|---|---|
| S0 | Save a clean start, hand-in, event loss, recovered camp and post-King fixture. Add a timestamped input, scene, quest and reward trace. | Base tests and a no-cheat run attempt. Preserve the original failed replay. Capture current camera and cost in the same views. |
| S1 | Repair approach, near geometry and talk framing in `src/game/rig.ts`, `stage.ts`, `lensprops.ts` and the lodge. Profile caster batches. | Recheck the two Maren positions from the portrait report, all speakers, foliage fade, doorway, aim and mount. Keep the phone ceiling with real actors visible. |
| S2 | Add the wolf/fire behaviour, reversible current, physical seam and a single moving King antler prototype. | Share pose samples with ballistics, impact, aim assist and camera. Shoot a stationary and moving seam from both sides at 30 and 60 Hz. Record hits and misses near its edge. |
| S3 | Pair close rigs and props with `src/chars`, `src/world/beasts.ts`, `src/game/viewmodels.ts` and `src/fx/fx.ts`. | Inspect a blocked muzzle, pistol grip, wolf weight transfer, brass vs stone and amber discharge. Check default equipment and any old save arriving armed. |
| S4 | Rehearse scenes with timed text, implement the contract below, audition and record both visits together. | Side effects have one owner. Watch, skip, rotate, mute and interrupt at each cut, then compare state and listen on device. |
| S5 | Connect `herald.ts`, `scars.ts`, `happenings.ts`, `src/ui` and `src/game/save.ts` to the changed pond, named party and sketch. | Run at 7:59 with dialogue open, reach the root slowly, ignore the event and return through each loss state. Prove the route, quest and vendors still work. |
| S6 | Integrate the normal title path, shipping HUD, release assets and actual device tests. | Give independent players the package. Test the opening and return apart and together. Record misses before changing the direction. |

### Scene and speech contract

* **Quests own state.** Currently `src/game/quests.ts::talk` calls `progress` while preparing lines and can also start an offered quest. `src/main.ts` then passes lines to `hud.say` and assigns `stage.talk`. Split read-only preparation from a single committed interaction for staged exchanges. Persist the outcome and grant with the quest step. Never let a playback callback award a second item. Before commitment an interruption leaves the interaction available. After commitment, skip, reload and late audio converge on the same quest, item, actor and world state. Skipping an accepted hand-in must finish it once. Keep optional questions separate from mandatory progress.
* **One clock.** Sample actor, camera, voice, eyes, hands, subtitles and cues from a common scene time. Give each shot required subjects, contact instants, exit, fallback angle and safe rectangles per layout. Prewarm the actual cast and props. Use checked ground or the local coordinates of a moving platform. Freeze scene time on pause or background. Cancel obsolete audio requests. Restore input, aim, mount, camera and audio priority on every exit. Handle threat, death and walking away explicitly. Keep reduced motion and immediate skip accessible.
* **One spoken record.** Use an immutable semantic ID such as `mq1.report.maren.resin`. Store speaker, exact words, intent, pronunciation, variant, rights, approved take, duration, subtitle timings, mouth shapes and mix gain. Changes invalidate the take and cues. Include optional branches, weapon substitutions, offers and barks. The current eleven first-quest step lines are an inventory starting point. Record opening, return, alternate questions and reactions first. Review the full exchange in context before recording another chapter.
* **Playback.** Prefetch the near conversation and next branch within an explicit byte limit including speculative and decoded buffers. Release distant takes. Avoid holding a screen black for audio. Show text and log a reason on a missing clip. Do not interrupt the next line with a late download. Exercise slow network and airplane mode separately from complete-coverage runs. For every line track eligibility, request, start, end, skip, cancellation, stale content and fallback. Report unreachable lines separately from intentionally unchosen branches.
* **Human direction.** Listen in headphones, through the phone speaker and beside the forge. Check names, breath, repeated emphases, changes of room, clipped endings, robotic pauses and intensity. Require real listening approval for every released take. Judge silence and the listener’s reaction as carefully as the spoken line.

### Greenlight trials

- Give at least five first-time players each input mode. Rotate the order of sound-on and muted versions across people. Before coaching, at least four in five per mode should find the reeds, land a deliberate hit within five minutes and explain why the animal is wrong. Record the exact point where anyone hesitates. This is a proposed small formative test, not a population estimate.
- At least four in five recognize the return without a narrator explaining the change. Ask for an unprompted retelling after another activity. If they remember a glowing marker but miss the animal, change the staging.
- Inspect every contact frame with the HUD and large captions. Zero required subjects lost, mandatory lines missed on a healthy connection, duplicate items, stuck movement or conflicting prompts. Repeat the largest crowd with the cheapest rendering tier.
- Rehearse the end encounter before expanding the cast. If a player can fire at the stag’s body until victory or cannot distinguish a miss from a bad hitbox, rework the aim and pose model now.
- A failure blocks copying that pattern across the zone. Revisit the failing action, then replay the complete pair on the same candidate. Preserve findings even when a new take tests better.
