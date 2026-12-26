# Pine Hollow V3 · Look, then shoot

**First playable candidate · 26 December 2026 · built on `74d59b6`**

This report preserves the first pass. See the [production plan](MEGA-PLAN.md), [latest results](production/RESULTS.md) and [revised film](production/stillwater.mp4) for the next build.

[Watch the two Stillwater visits](media/stillwater.mp4) · [Production plan](../V3-MASTER-PLAN.md) · [Nine-room comparison](SCORECARD.md) · [V2 review and follow-up](BASELINE.md)

![A hollowed wolf walks toward the burning pitch torch](media/first-light.jpg)

## Play

Run `pnpm build` and `pnpm preview` from the repo. Open the printed address. The packaged game also runs from a static web server pointed at the contents of `dist/`. The browser stores progress locally for that address. Keep the same host and port for Continue. A separate browser profile lets a reviewer start fresh without overwriting a saved ranger.

Begin at **New Journey**. Walk to the lodge and speak with Maren. At the pond, watch where the wolf looks, then follow the west bank. The stills below spoil the finish. In conversation, **P** or **Replay** repeats a recorded line. Both visits to the pond can be skipped. The quest owns progression and rewards even if a player skips an interlude or has sound off.

Pine remains a single-player MMO-style zone with simulated hunters. The [returning title](media/camp.jpg) remembers the ranger's journey. [Continue](media/continue.jpg) restores the saved location. The [first walk on a narrow screen](media/path.jpg) shows how the route and dialogue fit around touch controls.

## What changes in play

| Place | Action and consequence |
|---|---|
| [Stillwater](media/stillwater-rain.jpg) | Watch the torch fail. Follow the moving split in the wolf's coat, then follow bark lifting toward the feeder root. The restored shore has a different response to fire, quiet roots and ordinary animals. |
| [Maren's porch](media/exchange.jpg) | Maren turns the cutting to the light, holds it through a question, then presents the revolver grip first. At standing distance she steps forward and the ranger takes the same mesh. The transfer requires actual wrist contact. Riders, distant players and unsuitable poses keep the offer. [Portrait](media/exchange-phone.jpg) and [adjacent frames](media/passing.jpg) show the grip. |
| [The tanner](media/tack.jpg) | Crouch and stay quiet to lay a false trail at the blind. After the rescue, find Willem fitting tack at the paddock. Matching wraps on the horse soften the creaks. |
| Barrow and Cinder | Sound the retreat at camp. Drop the powder hoist at the lookout. Read Vane's bell. Finish the wheel and dam work to open the crossing and reduce lodge labour charges. |
| [Brakkenhold](media/forge.jpg) | Work the steam sluice and return main. The relit forge changes the pour, light and crafting costs. Look for the marked load delivered to the gate. A brake fitted after the first lift trip shortens later journeys. |
| [Silverbough](media/owl.jpg) | Try the hush chimes. Rescued owls can signal an 18-second safe crossing at Dawnward. Guards arriving late share the same expiry. |
| Deep mine and Heartwood | Reverse the overflow regulator, read the Engine's moving piston and tune the living root on the Sapway. Eight chapters have field actions that satisfy existing objectives. Earlier combat solutions remain available. |
| [The crown](media/king.jpg) | Body damage stops at the last quarter. Break the moving bonds on the rack in sequence. The freed stag is no longer a target. Return to the water and look for [Willem's drawing](media/coda.jpg) over the workbench. |
| [The board](media/expeditions.jpg) | At level 15, take White as a Birch, Two Lamps Short or The Roots Drink First. Each has two routes, a mastery condition and a trophy. Tracker, Guide and Keeper training can coexist on one ranger. |
| [The journal](media/journal.jpg) | Nine [illustrated field notes](media/sketches.jpg) appear as the ranger discovers the evidence. Earlier progress counts. Three returning hunting parties report on their work and can mark a route. |

The [voice catalogue](../AUDIO.md) covers 374 generated takes including campaign dialogue, side jobs, hunts, questions, greetings and hunter reports. The mouth follows playback. Skipping a line cancels pending playback. A spoken quest can interrupt an ambient report. Fifteen optional lines for Willem and Sorrel remain text-only, along with generated and incidental dialogue. Performance consistency varies, especially in some hunter and Aldo takes.

## Looking at the work

The two 5.8-second shoreline shots share a place, camera approach and torch. The second wolf's response is the payoff. The video uses a fixed game clock and a controlled shot trigger. It joins the shots directly for comparison. The game plays them chapters apart.

[Wolf reference](https://npgallery.nps.gov/AssetDetail/1189d0dc-0101-459a-848a-57c20e5aa5cd) · [Ripple reference](https://commons.wikimedia.org/wiki/File:Ripple.jpg) · [Lake reference](https://commons.wikimedia.org/wiki/File:Jarvella.jpg)

Review passes covered the torch, paws, shoulder, root profile, bank, reflection, distant foliage, moving knot contrast and the porch. Fresh reviewers flagged the airborne silhouette, simultaneous forepaw lift, foreground cover and a lantern lining up with Maren's head. The final pass staggers the takeoff, adds compression, tightens her grip, removes that lamp and follows the exchange on narrow screens. Look at the [takeoff sequence](media/bound.jpg) and [airborne pose](media/flight.jpg). The uphill turn still happens quickly. The close-up fingers, eyes and foliage edges show the limits of the stylized rigs and geometry.

The final MP4 has 348 frames at 30 fps. Each frame was captured at 3840 × 2160 and downsampled with Lanczos to 1920 × 1080. The stereo track uses the in-game sound cues rendered separately at 48 kHz with short fades and 10 dB of gain for the film. The [raw render](checks/foley.txt) precedes that gain. The encoded mix measured −18.3 LUFS integrated and −3.1 dB true peak. Across all 347 adjacent frame differences, the largest mean change in luma was the intended cut from frame 173 to 174, counting from zero. No other obvious full-frame flash appeared on review. The gallery includes staged cameras and quest fixtures.

## Verification

* **[Build and package](checks/build.txt).** TypeScript and the production build passed. All 419 automated tests passed, with zero skipped. Every one of the 459 files served by the local preview matched its packaged bytes. The compiled title passed New Journey, Settings, cancellation without overwriting and Continue.
* **Full campaign.** [Walk F](checks/walk-f.json) finished all nine chapters at level 15 after 12,206 m. The hunter died at Vane and the King, recovered both times and walked home. [Walk A](checks/walk-a.json) covered 13,473 m with two deaths. [Walk B](checks/walk-b.json) covered 12,538 m with none. All three finished without manual intervention or bot teleports. These accelerated development runs use ordinary movement, shooting, doors and rides. They skip through speech. The timers measure simulated time. The compass regression below covers a later adjustment to the marker.
* **Route failures and retests.** [Walk C](checks/walk-c.json) stalled outside the Root Hall. [The sealed approach](checks/root-seal.json) and [the return from the same coordinates](checks/root-reentry.json) used chapter-nine fixtures, then walked through the ending. [Walk D](checks/walk-d-assisted.json) finished after a manual movement instruction to get off the anvil prompt. A separate [regression test](checks/approaches.txt) now reproduces the overlapping Dorrik and anvil prompts and follows only the player compass around the buttress to enter the Heartwood. [Walk E](checks/walk-e.json) exposed a hunter firing at a hound behind the saw bench. The test hunter now changes position when its shots cannot reach a defender.
* **Encounters.** [Six victories and two repeats](checks/encounters.txt) cover Vane, Engine, King, [Ashmantle](media/ash.jpg), Tarnmother and Stormcrest. Early victories against Ashmantle missed the counter. After adjustment a [targeted charge](checks/basalt.json) struck the cooled plate. These trials do not establish that new players will understand all six counters.
* **Routes after the credits.** All six expedition variants were exercised with browser fixtures, including positioning and healing. The Station route was also walked. Only the main-story runs above cover an entire campaign on foot.
* **Camera and controls.** [Desktop](checks/ph-talk-v3-desktop.json), [portrait](checks/ph-talk-v3-portrait.json) and [landscape](checks/ph-talk-v3-landscape.json) sweeps tested 437 eligible approaches across 42 speakers. Seven visibility or cover flags remain, down from 73 on 442 eligible starts in V2. The eligible sets differ. There were no face-hidden flags. Those general sweeps preceded the special handoff camera. [HUD](checks/hud.json) checks found no overlaps in 72 sampled states. An early desktop dialogue click missed once. Subsequent checks passed, including the final [34 keyboard and touch checks](checks/prompts.txt) and [589 pointer targets](checks/pointer.json) across three layouts.
* **Rendering.** All seven [desktop](checks/desktop.jsonl) and [phone-tier](checks/phone.jsonl) cameras met their draw and triangle ceilings in the measured pass. The phone-tier lodge dropped from 597 to 292 draws and the mines from 353 to 260. Measurements were taken in headless Chromium before the final porch and takeoff adjustments. The 30 Hz browser samples cannot establish sustained frame rate, memory or thermals on a phone.

## Reproduce the checks

From the repo, run the regular tests and start an isolated development server. The browser checks use the project's agent-browser setup. Replace 54784 with the port Vite prints.

```sh
pnpm test
pnpm build
PH_NOHMR=1 pnpm exec vite --bypass-lock
```

In a second shell, run any of these checks. Keep the test profile separate from a personal save.

```sh
export PH_PORT=54784
node scripts/v3-regressions.mjs
node scripts/prompt-audit.mjs
node scripts/pointer-audit.mjs /tmp/pine-pointer.json
PH_FAST=1 PH_SESSION=pine-walk scripts/story.sh /tmp/pine-walk.jpg 'new&ui=desktop' 20 15
PH_SESSION=pine-desk scripts/perf.sh -t desktop -o /tmp/pine-desk.jsonl
PH_SESSION=pine-phone scripts/perf.sh -t phone -o /tmp/pine-phone.jsonl
node scripts/shore-reel.mjs /tmp/pine-shore 3840 30
```

## What still needs a release review

The [56-row target](SCORECARD.md) remains open. Two independent human comparison rounds, a matched playthrough against Driftwood, Brasscap and Nine Dragon City 2, uncoached first play, real iPhone Safari in both orientations, trackpad feel, phone-speaker listening, a 30-minute thermal test and uncut real-time runs remain unverified.

Several proposed scenes use shorter staging. The delivery wagon is parked at its destination, Willem changes posts off camera, and his fitting animation uses the stand. Some jobs resolve by interaction and a visible state change. The longer physical journeys, full cast direction, every optional performance, complete weapon and mount animation coverage, all combinations of old saves and the full loss/retry matrix in the plan still need work. The evidence here supports a playable candidate and specific measured improvements. It does not award a score.
