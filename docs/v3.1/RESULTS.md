# Pine Hollow V3.1 · After the Rain

[Watch and compare](index.html) · [Film](after-the-rain.mp4) · [Production plan](PLAN.md) · [V3 archive](../v3/production/RESULTS.md) · [Nine-room research](../v3/BASELINE.md)

The first story on South Track lasts only a few seconds. Whether the family stays to tell it depends on how you arrive. The campaign continues either way.

![Crouched in field view on a first visit to South Track](frames/field-eye.jpg)

## Try it in a new journey

1. **Stop by the lamp.** Tap C, walk about 3.5 metres with W, release and wait. Press U. Look a little left and down as the doe steps into the road. Follow her gaze to find the calf. U returns to the previous camera. On touch use Settings → Field view → Watch the forest. Drag to look and tap to return. Subtitles and warnings stay available.
2. **Try a noisy approach.** Return from more than 60 metres away or start a separate journey. Sprint with Shift + W. Both animals take cover. A shot can break a quiet crossing too. Neither animal blocks a route or grants hunting credit.
3. **Follow the lamps.** Look for wet impressions in the road, the [broken tine on the lodge gable](frames/lodge-entry.jpg) and the movement of [Maren’s eyelids](frames/cast-blink.jpg) between spoken lines. The ranger can put the weapon away to look more closely. Taking damage brings back the interface.
4. **Revisit after the King.** The family spends longer in plain sight. The west bank still has its own [two visits to Stillwater](../v3/production/stillwater.mp4). Skipping a scene keeps the quest and its reward intact.

Build with `pnpm build` and run `pnpm preview`, or serve the unpacked game archive over local HTTP. Continue reads the save associated with that browser and origin. This is a single-player zone with simulated parties. The local review page can be opened directly from the checkout.

## What changed after review

* [The road and canopy](ROAD.md) retain the shower at three speeds. Rain falls away first, pine needles keep dripping and the soil dries last. The sound engine follows droplet contacts and wet steps. The shore test caught a boot stamp accepting the water under a slope. It now samples the ground at the offset footprint. Inspection of the first render also led to stone packing around the lamp, curved fern stems, rolled leaflets and less uniform branch tips.
* [The cast](CAST.md) gained shaped lids, eye movement while listening, better ear silhouettes, mouth lining and a closer join between beard and jaw. V3.1 keeps all 374 [spoken performances](../AUDIO.md). Fifteen optional Willem and Sorrel lines and some incidental chatter remain text-only.
* [The family](CROSSING.md) initially overlapped on the way home. The camera then aligned the lamp post with a hind leg. We separated the beats, changed the film angle and added an eye-level field view on foot. A further review found the doe’s thigh disappearing into her body at frames 175–183. Compare the [earlier and revised leg](frames/crossing-hindleg.jpg), the [final stride](frames/stride.jpg) and [three adjacent frames at the pause](frames/turn.jpg). The legs now carry separate shoulder and haunch surfaces. The pair uses 27,648 triangles including shadow passes and contact patches.
* [Campaign and input](../../tests/journey-continuity.test.mjs) changes keep a parked mount through a mid-ride Continue, cancel a draw at pause, stop timed targets during menus and prevent a blocked trigger retry. Title hotkeys stay out of a saved journey. Returning from field view while riding consumes the exit click. The next click still works.

## How the film was made

[After the Rain](after-the-rain.mp4) is an eight-second study of the restored encounter. The [capture script](../../scripts/crossing-reel.mjs) sets the restored state directly, hides the ranger and overlays, and moves an inspection camera through the real forest. In ordinary play the player keeps the camera. All 240 source frames were rendered at 3840 × 2160 and 30 Hz. The H.264 release uses a Lanczos reduction to 1920 × 1080. The game’s forest ambience and 58 hoof cues were rendered separately at 48 kHz stereo, with the listener following the camera at each contact. The encoded mix measured −22.3 LUFS integrated and −5.5 dB true peak.

[Sixteen decoded frames](frames/reel.jpg) cover the shot. The highest mean absolute luminance change between consecutive frames was 7.58 code values at frame 169 during the pan. The nearby decoded frames showed continuous motion. This global test can miss small areas of shimmer. The [offline viewer checks](checks/viewer.txt) used 1440 and 390 pixel widths, playback, all three image pairs and mouse and keyboard input.

## Release checks on the Mac mini

| Check | Result |
|---|---|
| [Automated suite](checks/suite.txt) and [build](checks/build.txt) | 471 passed, zero skipped. TypeScript and the production build passed. All 459 files matched over HTTP. The archive passed its integrity check. Vite reported a redundant dynamic import of the mines and a slow cave bake. |
| [Campaign](checks/walk.json) | A fresh accelerated bot walk reached the ending at level 15 in 47.9 simulated minutes. 11,699 metres, zero teleports, zero deaths. This run preceded the final changes to field framing, animal skin and foliage. |
| [Title and Continue](checks/title.txt) and [30 control checks](checks/field-view.txt) | The compiled game passed keyboard, pointer lock, mounted exits, emulated touch, title and simulated gamepad prompts. The prompt fixture moves the ranger into place. Its first version tried to import a development module from the preview. The revised test uses the lodge threshold directly. These input checks suppress drawing after startup. |
| [Rendered desktop](checks/frames.txt) and [portrait](checks/portrait.txt) | The [field camera test](../../scripts/field-frames.mjs) interrupted the first texture and model requests. Both succeeded on retry. Real movement keys triggered a quiet crossing. The lens settled at 43° and returned to third person. The equivalent [402 × 874 phone view](frames/field-portrait.jpg) used 72° and keyboard movement. Both tests set the final look direction for the picture. |
| [Hooves and knees](checks/crossing-tests.txt) | Across 8,566 planted pairs at 30 and 60 Hz the largest shift was 0.106 mm. The smallest lateral clearance over the body in 960 samples was 8.64 mm. These are measurements of the rig. |
| [Seven cameras per preset](checks/cameras.txt) | The [desktop](checks/desktop.jsonl) peaks were 364 draws at the lodge and 1,683,304 triangles on South Track. The [phone preset](checks/phone.jsonl) reached 282 draws and 989,444 triangles at the same respective locations. All fourteen samples met the plan. |

The camera run used the compiled preview, [standard viewpoints](../../scripts/perf-cams.sh), adaptive resolution and five-second samples after warmup. The phone preset has just 10,556 triangles of headroom on the opening sample. Headless Chrome ran near a 33 ms callback interval on a shared machine. This cannot establish sustained GPU performance or the thermal limits of a phone.

## Where it still shows

The tightest foreleg fold still creases. Some distant crowns and close leaf edges look flat against bright fog. Water reflections estimate canopy cover and omit moving actors. The faces are stylised and mouth motion follows recorded amplitude without phoneme timing. The narrow framing can put the animals on opposite edges of the display. Actual phone, controller, speaker and console testing remain open.

The [56 comparisons](../v3/SCORECARD.md) against Driftwood, Brasscap and Nine Dragon require fresh human play. The footage, bots and geometry measurements provide evidence for that review. A 9/10 score and a clean sweep across those games remain unverified.
