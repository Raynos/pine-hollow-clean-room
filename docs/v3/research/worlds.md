# Four games with a signature moment

Every one of these games earned **8 for W12**, the review's measure of a zone's defining idea. None cleared 6.5 for polish. Pine Hollow can spend a great deal making a spectacular ascent and still lose the player at the lift gate. Build the approach, the moment, the way out and the return visit together.

## What the numbers mean

This is a source and review audit. I inspected the tests as specifications. I did not run the sibling builds, listen to audio or play them on devices. Paths below start in the named sibling repository. Each score comes from its merged review, on the recorded revision. U4 (phone HUD) and P6 (frame rate) are unknown in all four. A phone-sized browser frame can demonstrate composition.

| Game | Review and revision | Checked head | Overall | Polish | Best question for Pine |
|---|---|---|---:|---:|---|
| Nalati | docs/REVIEW-R2.md · 08bc26a | 050ed27 | 6.26 | 5.83 | Can the horse tell me something before I see it? |
| Signal Dunes | docs/REVIEW-R2.md · 2cbb10a | 55e07af | 7.10 | 6.50 | Can I trust the silhouette I aim at while everything moves? |
| Sky Reach | docs/REVIEW-R2.md · e932bcd | 8b1a98d | 6.82 | 6.00 | Do my hands set the spectacle in motion? |
| Showcase Zone (Cratefall) | docs/REVIEW-R3.md · f565b75 | 9d4e0be | 7.02 | 6.50 | Can I see an event, choose to go, and read what changed? |

Comparing the first three review revisions with their pulled heads shows no tracked differences under src and their test directories. Cratefall changed 42 files under src and tests, including combat, recovery and event persistence. Its older scores need a fresh playthrough before interpreting them as current. The sibling BORROW documents describe proposed work.

## Nalati · Let the player borrow the horse's senses

The reviewer remembered herding on a borrowed mare, choosing and naming a stallion, the running mount and an ending that remembers the horse. The strongest small detail is the delay between an ear noticing a hidden wolf and the horse turning its head.

- In `src/actors/gait.ts`, distance travelled advances the stride. A contact has a time and a place. Close horses solve planted legs while distant horses can sample a pose. `tests/gait-clock.test.ts` checks for competing clocks in source. That guards implementation consistency. It cannot tell whether a shoulder looks stiff.
- `src/play/horse-mind.ts` takes nearby threats and learned responses as data. `tests/horse-mind.test.ts` checks the order of attention, a call across difficult ground and safe movement near banks. The review still found the Mount prompt could dispatch another interaction. A mount can pass a path test while losing its purpose at a busy gate.

**Pine experiment.** Keep `src/game/mountlogic.ts`, `mount.ts` and `mounthooves.ts`. Use their existing gait and planted contacts. On the return past Stillwater, have the mount attend to a rustle before a wolf steps into sight. The rider keeps steering. Later, let the same ears turn toward an ordinary wolf that retreats from the fire. Give an unmounted player the same clue through reeds and sound. Never require owning a horse to understand the ending.

**Proof.** On a trail with threats to the left and right, record the ear turn, head turn, grass disturbance and reveal. With the HUD hidden ask which side the animal was on. Run the same route with no threat to catch false alarms. At the lodge overlap the stable keeper, a quest hand-in and the saddle. Every displayed verb must perform that action once, including after a dismount and reload.

## Signal Dunes · Give moving scenery one physical truth

The player hooks a moving Singer, rides it into a fight with a walking mountain and climbs the boss. The memorable part is transferring between moving bodies. The ordinary camel also snagged on town props, and the route indicator could reverse. The reviewer scored movement at 6 despite the ride.

- `src/mounts/singerUnderpass.ts` bends successive segments under the rock after release. Hook and visible skin read the same spine. `test/singer-underpass.test.ts` replays recorded poses from `test/right-rib.json` against both levels of detail to check crest clearance.
- `src/mounts/singerBreach.ts` previews the raised arc under a lowered chest and broken hand while retaining steering. `test/singer-breach.test.ts` also checks an unobstructed breach, a useful guard against making every jump smaller to fix one collision.

**Pine experiment.** Give the Hollow King's amber knots named attachment points on the actual antler pose. Use the same points for projectile hits, weak-point lighting, impact fragments and shot composition. When one branch breaks, its hit volume and light go away together. Keep the incoming attack legible from first person and over the shoulder. A missed moving target must look like a miss.

**Proof.** Save the worst poses from a live fight, including a fast turn, a broken antler against a dark trunk and a player backed against the crown. Replay identical aimed shots at both rendering tiers. Check centre hits, grazing misses and the vacated space after a break. Repeat against open sky to catch an overcorrection. Walk back to the entrance after death without teleporting.

## Sky Reach · Rehearse the precise instant of contact

The campaign teaches flight on a small scale before the town itself flies. At Kitewick a person at a workbench releases the village. The camera gives the mechanism a moment, then follows the runner. The review also reports overshooting the first arrival, getting stuck under a bridge and clipping into scenery.

- `src/world/kitewick/launchActing.ts` defines three hammer contacts at 0.375, 0.563 and 1.125 seconds. `tests/render/keepsakes.test.ts` checks the hammer meets the release at those times.
- `tests/player/launchLens.test.ts` checks both subjects against the portrait field of view, a lingering visitor near a wall, manual look input and reduced motion. A scene has a contract with the player's controls.

**Pine experiment.** At the root cut, Maren's handoff and the Whisper Lift, specify the contact frame before recording final lines. For the lift, put the player's hand on the brake, let the pawl jump and the rope take weight, then open the view through the boughs. Use the existing ascent and descent in `src/game/data/rides.ts`. On the way down, leave the player looking for the lodge through the same gap. Use the full reveal only once.

**Proof.** At each contact, check hand and prop alignment, sound onset and visibility below the safe area. Repeat standing off-centre, looking away, in portrait and landscape, and with reduced motion. Exercise the exit on foot, an immediate return, a save mid-ride and an interrupted line. No repeated unlock, lost input, blocked exit or forced camera on a routine commute.

## Cratefall · Make the outcome visible from the road

A freighter, a beam, other adventurers and a countdown tell the same story before the player arrives. Getting hit or moving interrupts prying. An abandoned crate can disappear. The review gave happenings 8. It also found a first-level riding purse of 1,090 scrip could fund an entire shopping trip.

- `src/systems/events.ts` models inbound, guarded, clear, opening, opened and expired states. Normal and gold drops have 150 and 180 seconds respectively. The current restore path checks the world stamp and age. This persistence changed after review.
- `tests/saves.test.ts` covers old save keys. `tests/false-rescue.test.ts` distinguishes harmless wall contact from a genuinely buried player. Neither proves a complete public event survives interruption. Test the whole transaction in Pine.

**Pine experiment.** Pine already has smoke, horns, other hunters and persistent consequences in `src/game/life/herald.ts`, `scars.ts` and `src/game/happenings.ts`. Direct one event first. In Tanner's Camp Raid, let someone run toward the smoke carrying a bucket. A loss leaves the rack dark and the stall empty. After Willem’s rescue, a recovery brings him back to stretch the next hide. Before his rescue, a hunter tends the camp instead. Keep the main rescue playable through every state. Let people identify the outcome on a silent walk past the site.

**Proof.** Ignore it, answer late, win, leave, reload after a loss and win it back. Check one reward per success, persistence of the appropriate camp state, correct dialogue for Willem's rescue and no permanently lost services. Compare spending power after an optional event against the first meaningful shop upgrade. For the opening, `FIRST.step` already waits for the wolves on a normal run. Exercise the separate eight-minute deadline in `firstDue` while a slow player is reading or cutting the root. Extend `tests/life-herald.test.mjs` to ensure no competing speech or stolen objective.

## First production decision

Prototype the handoff and the ordinary interaction immediately after it first. The same contact and input tests can cover the lift and the finale. Use one camp as the proof of a changing world, one animal as the proof of readable intent and one antler as the proof of accurate moving targets. Expand only once a player can describe each change without seeing the design notes.
