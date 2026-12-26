# Pine Hollow V3 · From playable build to release

[Production results](production/RESULTS.md) · [Interactive comparison](production/index.html) · [Stillwater remaster](production/stillwater.mp4)

**Production brief, December 26, 2026.** The [first playable report](BUILD.md) records the starting point of this pass. The [original direction](../V3-MASTER-PLAN.md) still governs the story. This plan turns the gap between those two documents into work that can be inspected and rejected.

[Environment and technical art](ENVIRONMENT-PLAN.md) · [Characters and acting](PERFORMANCE-PLAN.md) · [Journey and encounters](JOURNEY-PLAN.md) · [All 56 comparison trials](SCORECARD.md) · [Stillwater continuity](STILLWATER.md)

## The promise

At dawn, you can tell what moved through the reeds before you see it. By the time you reach the crown, you can read the tree as fluently as the ground. A friend watching you play should recognize this place from a close crop of wet bark, a lifted ear or a worn glove about to take a warm piece of wood. The same expectation applies when you turn round, get lost, interrupt someone, fall, reload or return after the credits.

Keep the one 500 m cube, three occupied realms, nine chapters, eleven side jobs, existing hunter and saves, level 15, single-player simulation and ranged controls. Preserve free look, toggled aim, first-person firearms and both phone orientations. Work in the existing TypeScript, Three.js and Rapier game. **PS5 is the art and interaction reference.** The shipping target here is still the browser including mobile Safari. A render machine, prerecorded short or narrow field of view cannot stand in for that build.

### What would get rejected today

These are repeatable pre-work captures. Frame 96, desktop tier, existing budget cameras, HUD suppressed so imposter seams, grounding and lighting are exposed. A normal HUD-on walk has a separate veto.

| View | What breaks first | Required correction |
|---|---|---|
| [Approach](production/frames/first-before.jpg) | A nearly black vertical cape and rifle sit against identical unbroken trunks. The tread stops at the grass. | Identify the hunter in shadow by worn seams and asymmetrical equipment. Show roots, dropped needles and wheel load at the trail edge. Make the first 50 m turn a corner you want to see around. |
| [Hollow Lodge](production/frames/lodge-before.jpg) | Evenly lit dirt floats under the people. The front of the building has little history below the windows. | Contact under feet, drums, stall and roof overhangs. Threshold wear, drain, inventory and a place for a wet cloak. A hand actually works where the sound comes from. |
| [Cinder](production/frames/fight-before.jpg) | The repeating palisade and fern fans give away placement. Bright campfire flattens the surrounding objects. | Identify a repaired breach, read a bent rail and an escape line. Give each prop a shadow on the ground and an operational reason to be there. |
| [Brakkenhold](production/frames/mines-before.jpg) | The market has an expanse of shiny flat floor, identical pennants and almost no shadow under its contents. | Follow two traffic paths by wear alone. Tie metal, load and reflected heat to a working edge. Prove a boot, stall and wall join in a low-angle sweep. |
| [Silverbough](production/frames/canopy-before.jpg) | A foreground pole and a massive brace bisect the camera. Pale awnings read like flat polygons. | Preserve the structure. Give the camera a clear lane during control, visible tension at the anchors, sewn undersides and a wind response that travels from leaves into cloth. Keep the original obstructed test. |
| [Heartwood](production/frames/heartwood-before.jpg) | Concentric rings dominate the body of the room. A hot orange centre loses relief. | Interrupt growth rings at load points, add a dark return through the feeders and let the eye adapt to a restrained amber signal. The same signal has to direct play with colour removed. |

### References with a job to do

* The [Sucker Punch technical account](https://blog.playstation.com/2025/10/23/ghost-of-yotei-tech-deep-dive/) describes how environment, fabric and player contact combine. In Pine, film a single wind front from the boughs down to the water. Reject uncorrelated local loops and particles emerging through the roof.
* [Guerrilla's foliage rendering discussion](https://www.guerrilla-games.com/read/adventures-with-deferred-texturing-in-horizon-forbidden-west) motivates a separate cost check for overdraw and cutouts. Compare needles against pale sky at rest and during a two-second sideways pan. Use existing browser capabilities, with timing and visual checks on each tier.
* [Wolf anatomy](https://npgallery.nps.gov/AssetDetail/1189d0dc-0101-459a-848a-57c20e5aa5cd), [reflected treeline](https://commons.wikimedia.org/wiki/File:Jarvella.jpg) and [surface disturbance](https://commons.wikimedia.org/wiki/File:Ripple.jpg) are references for weight, reflected contrast and the width of a decaying ring. Keep the real shoreline, no replacement plate.
* Use the [leader audit](research/leaders.md) for Driftwood's geographic payoff and Brasscap's player participation. Use [Nine Dragon and Mossgate](research/dragon-mossgate.md) for repeated dialogue delivery and connecting a world rule to a fight. Use the [remaining four](research/worlds.md) for animal information, physical aim, contact and legible public events. Compare revisions and declared exclusions before each review. Nine Dragon's Both Hands and Dead Drop must stay separate.

## Production sequence

A row can advance when its deliverable works in the live game, survives the rejection trial and has evidence in the build report. A failed trial returns to its owner. A missing trial stays open.

| Order and owner | Work in the checkout | Acceptance or return for rework |
|---|---|---|
| 00 · Integration | Freeze the six frames, title, saved approach and prior walks A/B/F. Keep a reproducible setup for the bench, root and camera. Specify test settings, sample times and branch choices. | Another person can produce the same composition and knows when the script intervened. |
| 01 · Rendering | In `core/gfx.ts` inspect the HDR scene before grading, preserve the weapon depth separation, restore short-range occlusion, reduce moving grain and control shoulder highlights. Compare stone, skin, wet ground and the stage curtain in one build. | No black contour against sky, halo at the hood, stair shimmer, dirt on the crosshair or frame where the weapon clips into a wall. No new full scene render. Measure pressure on both tiers. |
| 02 · Character art | Rebuild the most frequently seen surfaces first. The hood and back are on screen for minutes. Hands and eyes carry the close scenes. Use real joints, a reading pose and named object sockets. | Recognize a hunter without the weapon silhouette. Scrub an arm swing, turn, uphill plant and both grips in adjacent frames. A rigid forearm or static eye line fails. |
| 03 · Environment | Rebuild the playable bank and feeder, then the lodge approach, trees, cinder edge, mine, canopy and crown. Make the exterior, underside and return view coherent. Share the wind and contact inputs. | Walk off the selected lane in both directions. No protected scenic angle, floating stone, through-floor stem or repeating straight grass gap. Enter water and back out. |
| 04 · Quest engineering | Fix the two recurring waits below. Move end-level progression before the final confrontation. Preserve objective credit, alternative solutions, rewards and saves at every changed stage. | Normal loadout reaches 15 in time. Zero waits on a mandatory camp refill. Save at partial credit and after each alternative. No duplicated XP or retroactive free loot. |
| 05 · Story, sound and camera | Build the next performed scene in the blind. Bring the body, prop, glance and recording together in the real location. Use meaningful silence, reposition speakers as required and allow immediate input after a skip. | Watch, interrupt, rotate, mute, replay and resume. One intelligible speaker and no phantom gesture. Match voice IDs to the delivered script. Check the 15 missing optional takes in [Audio](../AUDIO.md) explicitly. |
| 06 · Encounter design | Stage six different counter lessons and a consequence after a miss. Articulated targets stay on the bones under all animation states. Show the route out, where to restock and how to recover. | A new player can describe the tell without a tooltip. Lose and recover on all six. Repeat from touch, trackpad, reload, dodge and the worst legal firing angle. Keep combat effective with captions only. |
| 07 · World simulation | Connect local material changes with delivery and trade. Follow a named worker and a hunting party between shifts. Keep a visible job site when they leave. Handle a missed event and the next repair. | Leave, change realm, return, Continue and look at both ends of the route. Time, cargo, tool, people, inventory and dialogue agree. No teleport witnessed within view. |
| 08 · Interface | Retire stacked reminders. One main objective, one immediate input, contextual interruption only for imminent danger. Keep speaker and subject above text in portrait. Make map links, door thresholds and compass point to a walkable next leg. | Test at 402×874, 874×402 and 1400×900 plus real safe areas. No covered head, duplicated prompt, masked attack, pointer leak, conflicting action or pause that advances danger. |
| 09 · Ordinary play | Fill the weakest reverse approaches and idle states. Run long walks, a voluntary outing, missed catches, drowning, fall, failed rescue and every form of travel. Use cleared, active and never-started worlds. | Reject a route if a forced stop, dead air or absent landmark has no story, positioning or resource decision. Compare the first and last ten minutes with UI and audio intact. |
| 10 · Endgame | Put a visible consequence from each mastery into the next outing. Keep choice of trail and career. Stress the supply ledger at minimum level, full bags and repeated deaths. | Play each expedition in each direction allowed. After a clean clear, fail once, then replay. Ensure one payment per clear and an attractive purchase after the credits. |
| 11 · Release | Lock the production assets, cold-cache start, save fixture, input mapping and version. Re-run on the packaged URL. Counterbalance independent paired player sessions and include boring stretches. | [All 56 trials](SCORECARD.md), hardware logs and two clean comparison rounds with raw losses retained. A single unobserved requirement remains open. |

## Priorities inside the first integration

Run 01–04 concurrently on disjoint files once the production brief is complete. Integrate light and geometry before approving portraits. Layer hand and voice timing only after the pose is legible. Gameplay changes own quest data, director and simulation. Art consumes those states. UI and sound consume the same committed objective and cue IDs. Integration owns the render loop, shared files, merge checks, camera probes and regression runs.

The old walks provide a specific cost to attack. Timings include traversal and combat.

| Leg | A | B | F | Decision |
|---|---:|---:|---:|---|
| Glimmerdeep | 354 s | 255 s | 162 s | Reach the second source of the swarm through an authored route. Any forced wait for respawn fails. |
| Wardpost | 245 s | 305 s | 282 s | Make the defence travel along an occupied crossing. Recheck the encounter without backtracking to a recycled pack. |
| Crown entry | L14 | L14 | L14 | Earn the last level before engaging the King, including with a quiet route. Clamp neither the whole character nor the enemy to hide a shortfall. |

For each new material or motion choose an object close to the player's eye, one in the midground and one at the visibility edge. Use successive images from identical simulation times. Photograph the contact frame, the frame before it and the one after it. Watch the actual game at normal speed before accepting a still. Compare at native resolution. A blur pass cannot repair detached geometry.

### The five ten-second tests

| Uncut portrait take | Start | Player action around second four | End on a consequence |
|---|---|---|---|
| Fire | Footprints and a wild ear beside Stillwater | Let the wolf make the decision, then lower the view | Evidence of the track and the player's next step on the bank |
| Weight | Timber suspended over the saw | Interrupt the machinery under pressure | A worker uses the lane and the next attacker must turn |
| Heat | Dark furnace, smith at work | Pull the chain and turn with the pour | Heat reaches the next surface and changes a route or threat |
| Altitude | Handrail and branches at the lift lip | Keep looking down until light enters | An occupied crossing appears above and the road remains visible below |
| Release | Read a charging stag | Break the last live attachment | Reticle releases, ordinary animal takes weight and leaves |

Shoot in gameplay with UI present and one uninterrupted control recording. Keep the two matched shoreline shots as a separate edit. A gallery cannot pass this gate.

## Release accounting

Use the existing 56 rows as the unit of judgment. G1–6 go to technical art, W1–12 to level and activity design, M1–12 to systems and combat, A1–8 to the character team, U1–11 to interface and input, P1–7 to independent quality. Every row requires the trial, observer, device, save, revision, timestamp and comparison with each of the three leaders. The score floor in that file is historical. Each fresh comparison can raise it. The [review protocol](../V3-MASTER-PLAN.md#how-to-decide-whether-it-won) controls ties.

Keep a separate performance ledger. The existing forest budget is 1.80 M triangles on desktop and 1.00 M on phone. Across every camera the ceilings are 375 and 330 calls and 2.10 M and 1.40 M triangles. Treat the 300-call phone forest target separately. At the starting lodge there were 365 desktop and 292 phone draws. Prefer shared materials, depth work in the existing pass and out-of-view reductions. Capture both CPU time and real delivered frame cadence, the minimum sustained render scale, worst one-second window, memory and thermal state. Use 30 minutes on the real phone, both orientations, repeat cold and warm. A 30 Hz headless callback cannot certify a phone.

No aspirational row gets marked done by writing this plan. Report revisions, passing checks, failed attempts, remaining art debt, user-visible changes and all untested claims separately. Protect the latest playable package until its replacement has passed a build and title smoke test.
