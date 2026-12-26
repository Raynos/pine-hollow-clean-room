# Pine Hollow V3 | Character art, animation and performance

## First approval belongs to the ranger walking away

Make the player recognize her from behind, feel the weight of the rifle when she stops, then see Maren decide whether to trust her with another weapon. Those three tests exercise the title, ordinary play and a conversation. They also expose problems a better shoreline film cannot settle. This is a production proposal. The trials below are still to run.

### What the current build shows

| Evidence | What breaks the illusion | First correction |
|---|---|---|
| [Continue](media/continue.jpg), [camp](media/camp.jpg), [south track](media/path.jpg) and [trail](media/trail.jpg) | Round cap, level shoulders, straight green curtain, parallel boots. The only strong line runs down the unattached-looking gun. Both field captions cross the figure. | Cut a new outline into the hood, shoulder and hem. Expose the load-bearing sling. Settle onto one leg. Move incidental captions clear of the head. |
| [The offer](media/offer.jpg), [transfer](media/exchange.jpg), [phone](media/exchange-phone.jpg) | Hair parts in thick grooves, the jaw tapers sharply, the irises sit in hard bright slits. The idle arm hangs loose through a strenuous reach. Evenly spaced rods touch the weapon. | Sculpt a mature profile and socket, grow hair from the part, give both hands work. Require a supporting palm, opposing thumb and independent finger contacts. |
| [Willem](media/tack.jpg) | The beard ends in a stippled edge. An upright man holds his arms out to a stand with little indication that the work needs force. | Give the fastener travel and resistance. Show him taking his weight off a sore leg to pull. The keeper stays tighter when he releases. |

These are stills, some staged. Confirm sliding, pops, eye tracking and timing in continuous gameplay. Source inspection reveals several specific risks.

* `src/chars/head.ts` shares a skull section table across every face. Maren scales the default opening to about 33 mm across a 24 mm eyeball. A dark fan fills the corners. `material.ts` paints a different lid curve from the mesh and opens a dark stripe over continuous skin when a single speech value moves the chin. It also discards hair fragments using high-frequency noise. These choices are conspicuous from the porch camera.
* `src/world/actors.ts` assigns the same clock-driven palm roll and nod whenever a person is engaged, including the ranger's turn. `WardenHandoff` can replace that entire callback. Only the engaged NPC samples `speech.mouth`. The ranger and nearby speakers need a performance path too. NPCs mostly get a yaw to the player's feet with zero pitch.
* `src/chars/person.ts` gives middle, ring and little fingers the same two bones. `world/warden.ts` accepts a wrist within 45 mm of its target. This can pass while fingers miss the handle. The transfer window is 2.82–3.12 s from the offer timer, which can run ahead of downloaded speech.
* `src/chars/motion.ts` already plants feet, fits slopes, rolls ankles and solves two-bone IK. Its cadence advances independently of the controller's distance-based footsteps played in `main.ts`. The hero has simulated cloth and a skinned gear pass. A weapon tightens the cloth and the long gun is rigid on the chest bone. Keep those working systems and direct their transitions.

### Lessons from the sibling checkouts

Use the design approaches with Pine's own assets and Three.js material pipeline. These are source comparisons, with no claim about relative quality in play.

* Brasscap's `src/chars/sceneKeys.ts`, `acting.ts` and `dialogueMotion.ts` use time-addressable poses and release listeners on a cut. Its `handWork.ts` gives traveling speakers small portable jobs. Give Pine a sampling function per beat and one cleanup path.
* Driftwood's `src/game/shots/talk.ts` gives the answering player camera time. Its `src/render/chars/faceRig.ts` separates expression and mouth controls. Preserve a visible reaction when the line changes hands.
* Nine Dragon's `src/faces/eyes.ts`, `hair.ts`, `skin.ts` and `feel.ts` separate cornea from iris, shade along authored hair flow, distinguish the skin's oil from underlying colour and layer emotion under speech. Prototype these effects with Pine's existing shader patch and an original texture atlas. Budget them for the active pair.

## Build order and ownership

### 1. Character art owns the first walk

Own `src/chars/person.ts`, `cloth.ts`, `gear.ts`, `material.ts` and `fparm.ts`. Keep the ranger's fir green. Push the hood back into a soft point with a crushed crown, heavy folded rim, exposed nape seam and a lock slipping past one cheek. Raise the gun shoulder. Pull a tobacco leather sling over it, across the back through a worn brass adjuster and into actual swivels at fore-end and stock. Put the brightest narrow highlight where the strap bends. Break up the silhouette with a short weather flap, a repaired ochre binding and a scalloped hem climbing toward the holster. Leave a window onto the moving boots. Repeat the repair on the visible first-person cuff.

Shape the garment at the Verlet rest grid and its matching distant silhouette. Weight the upper folds toward the sling attachment. Preserve the same cut through smoothing, wind, saddle, crouch and wet weather. Vary wool nap, leather grain, polished edges and mud by wear location. Check diffuse light first, then roughness under moving light. Meter a subtle cool shoulder reflection from open sky and warm bounce near the camp torch. Keep the shadow side legible without outlining the whole figure. Start within the four existing avatar draws. Recheck quiver plus long gun, loadout changes, pins, shadow passes and first-person hiding.

### 2. Portrait art owns Maren, then the cast

Own `src/chars/head.ts`, the face sections of `person.ts` and `material.ts`, plus a proposed `src/chars/cast.ts`. Coordinate shared edits with the first walk owner. Give principal characters stable looks keyed by NPC ref. Reserve seeded trade variation for background people. Build the following three in the same light before scaling to the remaining principals.

| Character | Shapes and materials | Signature movement |
|---|---|---|
| Maren | Broader jaw angle, firm chin, deep-set grey-green eyes, heavy upper folds, one lowered brow, wind-reddened nose, pale old scar across the brow. Ash-grey hair sweeping from an off-centre part into a low knot. Russet mantle cut clear of the working arm. | Looks at the object before answering. Stops mid-reach when something worries her. |
| Willem | Sloped shoulders, bent nose, uneven stubble over a dark jaw, ragged sideburns, blue rolled sleeve, thumb-polished apron and double yellow stitching from the tack. | Protects one leg after the rescue. Turns a buckle between his fingers while thinking. |
| Ranger | Close-cropped dark hair under a loose hood, strong cheek, chapped lower lip, sun and soot at the eyes. Mirror skin, sleeve and callus colours in first person. | Scans the route ahead. Catches the sling with her off hand on a hard stop. |

Extend skull sections through temple, orbit, muzzle, jaw hinge and chin. Give nostrils, philtrum and lip rims depth. Cut mouth loops around a recessed dark cavity with an upper tooth arc and tongue plane. Skin the lower lip, chin and beard roots to a pivot near the ear. Add independent inner brow, outer brow, cheek lift, lower lid, lip seal, width, rounding, press and asymmetric corners. Keep face coordinates attached to the deformed features. Update the part classification used when reshaping dwarf and elf skeletons. Inspect three-quarter and profile views for stretched skin and holes.

Fit lids to the globe, bury the corners in tissue, and derive lashes and crease from the same rim. Shade warm sclera under the moving lid. Recess the iris under a shallow glossy cornea with a soft limbal edge and small scene-driven reflection. Let the lower tear line catch light only on the lit side. Aim each eye from its own centre toward a shared live point at the other actor's eye line, cutting, grip or distant tree. Lead the head by 70–140 ms and the shoulders by another beat. Close lids quickly and reopen slowly on changes of thought. Test silence and long choices for a repeating stare or synchronized blinks.

Keep an opaque scalp under overlapping tapered locks with authored tangents running part to knot. Break the hairline at temples and ears. Use a small mipmapped strand mask with stable coverage on the few fine edge strips. Anchor beard roots to the jaw, blend short stubble into skin, and give the tied tail a damped follow. Check movement against mist and dark timber. Use a shared atlas of original albedo, roughness and micro-normal detail with individual sun damage and asymmetry. If the silhouette still reads as moulded after the first profile review, make a sculpted close head with matching neck seam and expression shapes before multiplying it across the cast.

### 3. Animation owns weight, grip and timing

Own `src/chars/motion.ts`, `src/game/avatar.ts`, `hands.ts` and `viewmodels.ts`. Coordinate the step event with `controller.ts` and `main.ts`. Add short keyed starts, wide pivots, braking steps and landing recoveries around the current gait. Preserve immediate player movement. Turn eyes, rib cage, pelvis and planted foot in sequence. On a downhill stop sink onto the leading knee, let the gun lag within the sling, then let cloth settle last. Feed visible foot contacts and surface sound from one gait clock, with explicit swim, mount and hidden-body handling. Keep controller events used by gameplay intact.

Shape palms around a thumb pad, stagger knuckles and taper fingertips. Give ring and little fingers independent hinges and add fingertip flexion for close grips. In `src/world/warden.ts` drive grip, thumb, support and release from named local points on the same gun. Sample the solved pads after both actors update. Support under the frame, keep the muzzle clear of both bodies, keep the index finger clear of the trigger and transfer weight before Maren opens her fingers. Keep the standing offer when unreachable. Repeat contact checks on rifle stock, bolt, lever, bowstring, crossbow and reins.

### 4. Performance direction owns both sides of a line

Own `src/audio/speech.ts`, proposed `src/chars/performance.ts`, `src/world/actors.ts`, `src/game/life/partyview.ts` and the integration with `src/ui/hud.ts`. Key performances by the existing exact recording ID. Return a playback snapshot with active speaker, take, serial, elapsed time and duration. Hold a listening pose during loading. Sample the decoded audio clock once it starts. For muted or missing audio, advance a deterministic subtitle clock and preserve the action. On replay reset the acting track while leaving committed inventory and world changes untouched.

Build compact per-take timing tracks for lip closure, open vowels, round vowels, spread vowels, teeth against lower lip, rests and breath. Use the existing RMS for intensity. Hand-key consonants and glances in principal scenes. Let the rest use reviewed word timings and blended mouth shapes. Compose torso, occupied hand, free hand, face and gaze channels independently. A listener can wince or look at the cutting while keeping a hand anchored.

Measured pauses in the current MP3s give an initial blocking pass. These are low-level intervals measured at −38 dB for at least 170 ms. Check word boundaries by ear before locking animation.

| Take | Seconds | Direction |
|---|---|---|
| `warden` | 1.99–2.81 and 3.08–3.87 | Maren measures the ranger, then looks past her toward the pond. |
| `amber` | 0.73–1.77 | The heat catches her. Fingers loosen, her other hand catches the wrist, and she checks whether the ranger noticed. |
| `revolver` | 1.68–2.62 | The ranger looks from the metal to Maren before reaching. The muzzle turns away. Return to Maren for the last clause. |
| `welcome` | 1.36 total | Let her shoulders descend. Hold on the ranger's reply in her face before restoring control. |

The catalogue currently has 374 MP3s. Inventory the 15 text-only authored options for Willem and Sorrel from `replies.ts` and `npcs.ts`. Once recorded and reviewed, remove their test exemptions. Cast Maren low and matter-of-fact with the same voice at homecoming. Give the ranger short outdoor breaths, Willem guarded humour, Aldo brisk assurance that cracks on the second “Never”, Sorrel a quiet measured pace. Keep a casting sheet per role with voice source, rights, pronunciation, approved reference take, scene intent, version and gain. Audition quest, reply and greeting consecutively for each speaker, especially Aldo and the party reports. Retake a discontinuous set together. Check dialogue in rain, forge and combat at phone-speaker level and in mono. Reject mismatched voices, clipped breaths, unintelligible final words and any silent mandatory line on a healthy connection.

## A second signature scene | Pride

**Willem refuses help at the blind.** This uses the existing `mq2_tanner/stag` outcome and `willem1-1` recording. The line is currently an objective completion cue. Stage one uninterrupted playable ten-second beat.

1. **Before the release**, glimpse the distinctive teal sleeve through the upper rail. Author hand and foot anchors in the first blind in `src/world/sites2.ts` at world X 124, Z 152. Its platform is 3.4 m high. Place Willem by the top stair, with his injured leg tucked under him.
2. **0–2.98 s** after the line begins, one hand clamps the rail. His eyes follow the departing stag on the lure route or the fading light on the hunt route. He tests the silence twice. Use the measured gaps at 1.00–1.75 and 2.14–2.98 s to search the trees and find the ranger.
3. **2.98–6.94 s**, he starts to stand, buckles, catches himself, then lifts a palm to decline help. At the pause around 4.22–4.82 s he checks the ranger's reaction if she is nearby. Keep the player's feet under player control. End on an embarrassed half smile and the squeak of loaded timber.
4. **6.94–10 s**, his good foot takes the first stair and his hand slides along the rail. Continue a limping route home in play. Later the same hesitation shows while he pulls the teal keeper tight at the lodge. Let the player recognize him by motion.

The scene owner adds a proposed `src/world/rescue.ts` and coordinates `game/life/life.ts`, `world/actors.ts`, `game/director.ts`, `game/fieldwork.ts` and `main.ts`. Use one tanner and one authoritative interactable. Suspend town rounds during the rescue. Keep the existing return-to-camp objective and marker. Begin a grounded route from the bottom stair and enable the full conversation on arrival. If the player outruns him, finish his return once he is out of sight. On a skipped transition, distant kill, failed path or reload during the journey resolve to a safe camp arrival without duplicating the actor or reward. Preserve `Game.tannerAtLodge` for the completed quest and its active raid override. Extend `tests/tanner.test.mjs` for the temporary location, camp hand-in, lodge repost and raid restoration. Never take the camera from an active fight, rider or aiming player.

## Camera, coverage and rejection trials

Camera owns `src/game/stage.ts`, `rig.ts`, `talkpick.ts` and the matching HUD layout. Preserve manual release, boom collision and aim transitions. Score the projected eyes, chin, hands, prop and listener shoulder against the actual subtitle panel and touch controls. Lock the screen side once established unless blocked. In portrait stack face over hands, keeping the rail or gun on a diagonal. In landscape leave space in the direction of the look. On the player's answer ease to a reverse angle on the same side of the eyeline, or hold on the listener when blocked. Return to the player's original heading without a sweep. Reserve field captions below the feet or above the hood according to projected bounds.

| Trial | Capture and reject conditions |
|---|---|
| First walk | Record title through first sprint, turn and stop, HUD on, default equipment. Check desktop, 402 × 874 and 874 × 402. Reject a merged hood and back, unreadable sling, detached gun, captions through the head, a disappearing boot or cloth crossing the stock. |
| Locomotion | Film flat, slope, wet bridge, vault, crouch, 180° turn, aim, ride, dismount and stair recovery at 30 and 60 Hz. Track actual sole markers. Reject over 2 cm drift during flat planted contact, a footstep more than 50 ms from contact, a knee flip or a one-frame pose reset. |
| Portrait and transfer | Check both profiles, frontal, three-quarter, backlit rain, shade and fire. Scrub the handover from both sides, near and far, rider and stair. Reject visible sclera through closed lids, floating lashes, hair shimmer, jaw tearing, hand penetration or a visible grip gap over 5 mm at contact. Require the same mesh through release. |
| Acting | Watch first talk, reply, sample, firearm and return with captions hidden, then muted. Ask fresh viewers what got hot, who hesitated and where each looked. Reject a generic repeating gesture, speech while listening, missing lip closures or any gesture firing early on a slow download. |
| Rescue | Run lure and kill, skip during each beat, die, reload, sprint ahead and follow all the way. Reject duplicate Willem, a lost turn-in, blocked controls, changed rewards, movement forced on the player or a rail hand sliding through wood. |
| Release | Extend `tests/warden.test.mjs`, `speech.test.mjs`, `personpose.test.mjs` and `stage.test.mjs`. Repeat `scripts/lens.sh` for all three layouts and add HUD-on coverage because that script uses `nohud`. Repeat both `scripts/perf.sh` tiers and the crowded lodge on physical Safari. Reject frame spikes on first speech, over-budget draws, memory growth after scene repeats or losing identity on a detail swap. |

The [phone-tier baseline](checks/phone.jsonl) logged 274 draws and 944,814 triangles at the opening and 292 draws and 886,773 triangles at the lodge. Measure changes from matched viewpoints, then add a close conversation pass with cold assets. Keep the phone ranger's identifying silhouette at detail 0.5. Prewarm close features only for the speaking pair. Reuse the current 14 m entrance and 17 m exit band for near NPC bodies. Track first-frame cost and texture residency separately from steady play.

Approve in order. First the opening walk and Maren's silent turn, then voiced transfer and rescue, then one dwarf and one elf in their own light. Extend to the twelve principals and their supporting cast with a coverage sheet per scene recording speaker, listener, prop, interruption, safe fallback, both aspect ratios and measured cost. Keep uncut gameplay with direct sound beside the close review clips. Record any trial that still needs a device or listener as open.
