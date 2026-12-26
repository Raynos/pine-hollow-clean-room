# Pine Hollow · Next session

## V3.1 · After the Rain · 26 December 2026

**Start with a blind playtest of the shipped build.** The playable checkpoint is
`dbae54c` on `main`. The last game code change was `0b55fab`. The 9/10 goal
and a win over all three leading rooms on every criterion are still unscored.
Keep these notes, the films and the scorecard away from first-time players.

[Release evidence](docs/v3.1/RESULTS.md) · [Plan](docs/v3.1/PLAN.md) ·
[Interactive comparisons](docs/v3.1/index.html) · [After the Rain](docs/v3.1/after-the-rain.mp4)

### Pick up the build

- The Mac mini preview was running at [localhost:54785](http://localhost:54785/)
  at handoff. To restart from the checkout, run `pnpm build`, then
  `pnpm exec vite preview --host 127.0.0.1 --port 54785 --strictPort`.
  Continue uses the same browser profile and origin. Use a separate profile
  for a fresh journey so the existing save stays intact.
- The Mini's ignored `.asset-cache/` holds `pine-hollow-v3.1.zip`,
  `pine-hollow-v3-remaster.zip` and `After-the-Rain-4K.mp4`. Preserve both game
  archives for comparison. The [checksums](docs/v3.1/checks/build.txt) identify
  the V3.1 ZIP and the committed 1080p film. The MacBook copy of the 4K film
  played in QuickTime from `~/Movies/Pine-Hollow-JYGaNl/`.
- For a focused check after blind play, tap **C**, walk about 3.5 m with **W**
  on South Track, stop and press **U**. Look slightly left and down. Compare
  sprinting from spawn and returning after the King. On touch, choose
  **Settings → Field view → Watch the forest**. The [crossing](docs/v3.1/CROSSING.md)
  reacts to the player. The eight-second film stages the return with a separate camera.

### What passed

- The build and [471 tests](docs/v3.1/checks/suite.txt) passed. All 459 files
  matched over HTTP and in the ZIP. [30 input checks](docs/v3.1/checks/field-view.txt)
  covered mounted exits, touch, title, Continue and simulated gamepad prompts.
- The [accelerated campaign walk](docs/v3.1/checks/walk.json) finished all nine
  chapters at level 15 in 47.9 simulated minutes, covering 11,699 m with zero
  deaths or teleports. It preceded the last camera, deer and foliage refinements.
- All [14 camera samples](docs/v3.1/checks/cameras.txt) passed. The phone preset
  submitted 989,444 triangles on South Track, just 10,556 below the forest target.
  Recheck that view before adding more detail. These were headless browser runs.

### Next work, in order

1. **Measure ordinary play.** Freeze the four revisions, hardware, settings and
   saves. Run the [56 trials](docs/v3/SCORECARD.md) against Driftwood Isle,
   Brasscap Mesa and Nine Dragon City 2 **Both Hands**. Follow the
   [two-round review protocol](docs/V3-MASTER-PLAN.md#how-to-decide-whether-it-won).
   Preserve raw losses, ties and unknowns. The target is at least 9 on every
   row and a strict win against each peer.
2. **Check real devices and a human campaign.** On MacBook and iPhone Safari,
   play through the ending, Continue an older save, skip dialogue, retry a
   boss and run a postgame expedition. Test a physical controller and listen
   on speakers. On iPhone, check both orientations, cold and warm starts and
   30 minutes in the worst area. Record frame times, render scale, heat and memory.
3. **Capture the five [uncut portrait tests](docs/v3/MEGA-PLAN.md#the-five-ten-second-tests)**
   with controls and HUD visible. Cover Stillwater, the sawmill, forge, lift
   and King. Keep the ten seconds on either side of each action for review.
4. **Fix the largest observed losses first.** Inspect [distant trees and wet
   reflections](docs/v3.1/ROAD.md), the tightly folded foreleg and framing of
   both deer in [portrait](docs/v3.1/frames/field-portrait.jpg). Check
   [mouth timing](docs/v3.1/CAST.md) against speech and the
   [15 optional Willem and Sorrel lines](docs/AUDIO.md#spoken-dialogue) still
   using text. Repeat affected trials on the packaged build.

## Earlier handoffs · V3, V2 and V1

The remaining notes record older builds. Their scores, local processes and
task lists describe those sessions. Use the V3.1 priorities above for current work.

> For the playable V3 remaster, start with the [production results](docs/v3/production/RESULTS.md),
> [production plan](docs/v3/MEGA-PLAN.md) and [Stillwater film](docs/v3/production/stillwater.mp4).
> The [first build](docs/v3/BUILD.md), [master plan](docs/V3-MASTER-PLAN.md),
> [V2 follow-up and measurements](docs/v3/BASELINE.md) and
> [Stillwater milestone](docs/v3/STILLWATER.md) describe the target. The V1 and V2 notes below
> describe the builds at the time those sessions closed.

Written 2026-11-30 at the end of the V1 build session.

> V2 was built on top of this from 2026-12-03 and stopped on
> 2026-12-04. For the current state and what to do next, read
> "V2: where it stopped" below first.

## What V1 is

The whole brief is built and playable: the forest floor, the elven realm in the
crowns, the dwarven mines, the mana tree and its dungeon, the rides, the three
mini dungeons, levels 1 to 15, and the main quest through to the final boss
and the ending screen.

What that rests on:

- A scripted bot plays a new game from level 1 to the ending in about
  24 minutes with no god mode and no extra supplies. It stands still, never
  dodges and travels by teleport, so it proves the quest chain completes. It
  does not prove pacing or difficulty for a person.
- Every look so far was a headless browser at 402 x 874. Nobody has played it
  on a real phone.

## Next, in order

1. **Play it on the iPhone.** This is the brief's actual finish line and the
   one thing V1 has not done. Look for: thumb aiming in first person, button
   reach in both orientations, safe areas and the Safari toolbar, frame rate
   and heat over a 20 minute session, load time on cellular, audio starting
   on first touch.
2. **A human difficulty pass, start to finish.** Decide whether to keep the
   boss rule added late in V1: a boss fight is its own checkpoint, and the
   boss heals back less each time the hunter falls (30, 20, 10, then 0 %).
   It was added so a fight can be won by attrition and was not asked for.
3. **Watch the remaining set pieces as frame sequences.** Mossfall, the rope
   bridges and the first arrival at the elven realm each got one still.
   Watching the rides frame by frame is what exposed a buried river and
   trees in the zipline's path, so expect finds.
4. **Creatures up close.** They read as low-poly at arm's length, and the
   Hollow King reads as carved wood when he fills the screen.
5. **Dark interiors.** The Market Hall vault is black above lantern height.
   The heartwood and canopy buildings do not yet use the baked lantern light
   that the mines and forest buildings have.

## V2: where the bible had no entry

- **First-person weapon and hands.** The graphics bible has no entry
  for a weapon held in first person (hands, sights, a reload, how the
  layer is lit). V2 built them from this room's code: jointed gloved
  hands (`src/game/hands.ts`), the Lodge Rifle, and a weapon layer
  lit by the world's sun and shade (`Gfx.lightView`). Owed: the
  aimed view in portrait shows too much stock; the lever rifle's
  aimed view is still a flat brass block; the pistol's hands sit
  under the HUD bar on desktop.

## V2: where the bible's rule was not followed

- **§11.4 says a passed spike makes the swap the next row.** The
  spike passed (`docs/REMASTER-PLAN.md`, The spike's answer) and the
  swap was put off to stage 6: the render call costs 2 to 3 times the
  CPU, no phone has measured it, and one graphics worker cannot port
  and build the characters at once. The room stays on §1.8 meanwhile.
  Jake can overrule; the branch is kept.

## V2: where it stopped (2026-12-04)

The V2 session is closed. Main is clean and pushed, 349 tests pass,
and the game boots. The plan and the full record are in
`docs/V2-PLAN.md`; the night log with frames is
https://claude.ai/artifact/K7b4qoX4m3NqDgzbSEdY8F.

- **The bar is not met.** Blind review R4 scored 6.07 against 8 in
  every group (G 6.33, W 6.33, M 5.73, A 4.88, U 7.00, P 5.86;
  `docs/REVIEW-R4-INTERIM.md`). R4's fix round is merged, but
  nothing merged since R4 has been scored.
- **Two lanes stopped early** at Jake's call: the camera (lens still
  in a solid on 8 walk frames, 14 bad talk shots, its last change
  not re-measured, regression checks not rerun) and town life (no
  contact sheets, the lodge and the Market Hall over the phone
  draw-call ceiling; `docs/R4C-TOWNS.md`).

### Next for V2, in order

1. **Run blind review R5 on main.** It is the only way to know the
   scores. Fix its lowest criteria, review again, and repeat until
   every group is 8.
2. **Finish the camera** with `scripts/lens.sh`, and rerun
   `scripts/thin.sh` and the canopy wall audit. The foliage fade is
   untouched.
3. **Draw the combat lane's hooks:** a flinch and stagger pose per
   creature (`flinch`, `staggerT`, `enemyStagger`), a marker for
   `bossWave`, an effect for `fx.impact(..., 'flesh')`, metal that
   looks different from stone.
4. **Draw the town lane's hooks:** a carried load, a broom, `sit`
   landing on the seat point, a log stack at the lodge woodlot.
   Move the ore node 7.8 m behind Old Durn's post.
5. **Phone cost in the hubs:** lodge 677 and Market Hall 354 draw
   calls against a ceiling of 330. No before number was taken.
6. **A vault pose.** `PlayerController.vaultPhase` exists; the
   avatar still plays the two-handed climb for it. Not started.
7. **Looks still short of their targets**
   (`docs/media/v2/targets/`): cloak sway by speed, the bear's head,
   the treant's bough undersides, the Crown's far limbs, the pistol
   hand, the Taproot hall, wet hall floors.
8. **Check the rebuilt creatures in a real fight.** They were only
   seen standing, walking and striking on the test stand.
9. **One unbroken story run from `?new`.** Every fight is won in
   segments; the bot stalls walking at the Ashcloak palisade, a
   Glimmerdeep ledge, the Silverbough heart tree, and on "Ride the
   sap down".

Stage 6 of the plan (title and settings, audio mix, a human-paced
full run, media re-shot, trailers) was not reached.

### What is left on this machine

- **Worktrees:** none. All lane and Astra worktrees were removed on
  2026-12-04; every one of their branches is merged into main.
- **One unmerged branch, local only:**
  `worktree-agent-a90df57496bfd86e0`, the WebGPU renderer spike
  (four commits, behind `?gpu`). The spike passed; the swap was put
  off because the render call costs 2 to 3 times the CPU and no
  phone has measured it (`docs/REMASTER-PLAN.md`, The spike's
  answer). It is not pushed: push it or it lives only here.
- **Target PNG originals** in `docs/media/v2/targets/` are ignored
  by git (115 MB); their JPEG copies are committed.
- **Nothing is running:** no dev server, no browser session, no
  worker.

## Running it

- `pnpm dev` takes the first free port from 5600 up and prints it. There is
  no fixed port, because many agents share this machine.
- Headless looks and bot runs: start `PH_NOHMR=1 npx vite --bypass-lock`,
  then pass the port it prints as `PH_PORT` to `scripts/look.sh`,
  `scripts/shots.sh` and `scripts/bot.sh`.
- Any URL query skips the title screen. `?new` starts a fresh game,
  `?all&lvl=N` unlocks everything at level N, `?ui=portrait|landscape|desktop`
  forces a HUD.
