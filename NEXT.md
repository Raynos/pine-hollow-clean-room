# Pine Hollow: where V1 stands and what comes next

Written 2026-11-30 at the end of the V1 build session.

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

- **The bar is not met.** Blind review R4 scored 6.07 against 8 in
  every group, and nothing merged since has been scored. Run R5 on
  main first. The ordered list of what is owed is the last entry of
  "Where it stands" in `docs/V2-PLAN.md`.
- **Two lanes stopped early** at Jake's call: the camera (lens still
  in a solid on 8 walk frames, 14 bad talk shots, regression checks
  not rerun) and town life (no contact sheets, the lodge and the
  Market Hall over the phone draw-call ceiling).
- **Hooks with no art yet:** flinch and stagger poses, the boss wave
  marker, a hit effect on flesh, a carried load, a broom, sitting on
  the seat point, a vault pose.
- **Worktrees.** The Claude lane worktrees were removed; every lane
  branch is merged. The WebGPU spike is kept as the branch
  `worktree-agent-a90df57496bfd86e0` (not for merge). Astra's
  worktrees (`astra-3` to `astra-8`, `codex-mount`) are left.

## Running it

- `pnpm dev` takes the first free port from 5600 up and prints it. There is
  no fixed port, because many agents share this machine.
- Headless looks and bot runs: start `PH_NOHMR=1 npx vite --bypass-lock`,
  then pass the port it prints as `PH_PORT` to `scripts/look.sh`,
  `scripts/shots.sh` and `scripts/bot.sh`.
- Any URL query skips the title screen. `?new` starts a fresh game,
  `?all&lvl=N` unlocks everything at level N, `?ui=portrait|landscape|desktop`
  forces a HUD.
