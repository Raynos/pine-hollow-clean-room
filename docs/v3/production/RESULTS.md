# Pine Hollow V3 · Production review

[Compare the six pairs](index.html) · [Watch Stillwater](stillwater.mp4) · [Production plan](../MEGA-PLAN.md) · [First build](../BUILD.md) · [V3.1 follow-up](../../v3.1/PLAN.md)

This report records the V3 package immediately before the After the Rain work. Run `pnpm build` followed by `pnpm preview` for the current checkout, or serve the unpacked archive from a local HTTP server. Continue uses the browser's storage at that origin. The zone has simulated hunting parties and a single human player.

![First steps on the south road](frames/playing.jpg)

## Where to look

* [New Journey](frames/title.jpg) reveals the lodge through the trees. A returning hunter waits at the edge of the pond on [desktop](frames/returning.jpg) or [portrait](frames/return-small.jpg). The saved weapon stays slung here and comes back into the player's hands after Continue. This was fixed after a recorded rifle covered the title.
* Inspect the [ranger and rescue poses](CAST.md), the [mill delivery](DELIVERY.md), [quest timings](JOURNEY.md) and [mastery rewards](MASTERY.md). The player can clear the Gallery with two timed shots and Ward Bridge with four knots. The final rank is awarded before facing the King. A worker checks the marked boards by lantern at the Gate. The wagon remains parked.
* The [gallery](index.html) compares the first build and the production pass using six matching desktop cameras at frame 96. These are repeatable inspections with the interface hidden. The [phone layout](frames/portrait.jpg) and [armed view](frames/weapon.jpg) are separate gameplay checks.
* At Wardpost the shield on a pavilion post hid Sorrel's face even though the physics ray passed. The camera now scores geometry without collision and uses the same lens as the rendered conversation. Compare the [blocked frame](frames/wardpost-before.jpg) to the [corrected frame](frames/wardpost-after.jpg). Ketta and Tobin also moved clear of the counter and awning.

## Two visits to Stillwater

![Two visits, first hollowed and then restored](frames/last-film.jpg)

The film pairs two 5.8 second in-engine shots that play chapters apart. The second visit starts through the live scene transition. The original capture harness left the amber root lit. After independent critique the team fixed the trigger, timed the prints to appear behind the animal, moved the growl into the neck, softened the throat, tucked the jaw and broke up the white reflection. Compare [the plant](frames/feet.jpg), [the turn](frames/turn.jpg), [the hollowed coat](frames/tracks-0072.jpg) and [the returning animal](frames/home-0088.jpg).

The source was 348 frames at 3840 × 2160 and 30 Hz, reduced to 1920 × 1080 with Lanczos. Adjacent-frame luminance differences peaked at the intentional cut at 5.8 seconds. The 48 kHz stereo soundtrack uses the game's own effects rendered separately. Final integrated loudness was −18.3 LUFS with a −3.1 dB true peak. The jaw, some hoof and paw contacts and the combed edges of the coat are still stylised. Reproduce the source frames with the [shore renderer](../../../scripts/shore-reel.mjs) and the [first build instructions](../BUILD.md#reproduce-the-checks).

## Checked on the Mac mini

| Check | Result |
|---|---|
| [Build, archive and local HTTP](checks/build.txt) | 443 tests passed, zero skipped. 459 files matched the built bytes, including 374 speech clips. Continue, Settings and cancel passed on the compiled build. Vite reported an ineffective dynamic import of the mines and a slow cave bake. |
| [Two full campaign walks](JOURNEY.md) | 12,132 and 13,310 metres with no deaths or teleports. Both arrived at the King at level 15. These use accelerated simulated time. The subsequent bank and aerie fixes were to the walker. Retests are chapter runs. |
| [Conversation camera](checks/talk-desktop.json) | 145 eligible approaches to 42 speakers per layout, zero automatic flags in each of [desktop](checks/talk-desktop.json), [portrait](checks/talk-portrait.json) and [landscape](checks/talk-landscape.json). The number of eligible starts can change with the scene. |
| [Interface](checks/layout.json) | 24 panel states per layout, 589 [button positions and 12 reply probes](checks/pointer-2.json), [prompts](checks/prompt-final.txt), [forge and Root Hall](checks/v3-regressions.txt). A late cursor capture had swallowed the first desktop reply. The rerun passed. |
| Camera budgets | The seven [desktop](checks/desktop.jsonl) and [phone tier](checks/phone.jsonl) views peaked at 359 and 285 draws, 1,642,364 and 976,794 triangles. Browser resolution was adaptive. A roughly 30 Hz headless callback does not measure physical GPU or display cadence. |

The [scorecard](../SCORECARD.md) needs paired, uncoached human play against the three leaders. There is no independent 9/10 verdict. Physical phone heat and memory, real controller feel, speaker listening and two full comparison rounds are open. The [speech catalogue](../../AUDIO.md) lists the optional lines that still rely on text. The five long portrait takes in the plan remain separate release trials.
