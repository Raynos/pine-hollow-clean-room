# Pine Hollow V2: the plan

> Written by: Claude (Fable 5.2), with Jake, 2026-12-03, at `037a0a6`.
> This is the master plan and the resume state for V2. A session that
> arrives cold reads this file first, then "Where it stands" at the
> bottom.

V1 is a tech demo that proves the zone exists. V2 turns it into a
finished game: it is built from three documents and one play session.

- `docs/REVIEW-R1.md`: the evidence, 56 criteria, 5.4 of 10.
- `docs/BORROW-R1.md`: the build brief that follows from it. It was
  never built; the game code has not changed since the review.
- `docs/REMASTER.md` and `docs/HOW-TO-GRAPHICS-BIBLE.md`: the graphics
  remaster and how to run it.
- Jake's five minutes of play on 2026-12-03 (next section).

## The bar

A fresh blind review, two reviewers and a merger, scores **8 or more
in every group**. No room has reached that yet (the best sits at
7.0), so the last stage is review and fix, repeated, not one pass.

| Group             | R1  | V2 | What moves it most                 |
|-------------------|----:|---:|------------------------------------|
| G graphics        | 5.8 |  8 | The remaster; camera; interiors    |
| W zone, content   | 6.1 |  8 | Safe, readable world; bosses       |
| M good, fun MMO   | 5.4 |  8 | First-person combat; living world  |
| A animation       | 4.3 |  8 | Hunter, creatures, people rebuilt  |
| U HUD and UI      | 5.5 |  8 | Map, desktop HUD, loading, hints   |
| P polish          | 5.3 |  8 | Collisions, grounding, no snags    |

## What Jake said after playing

Played on a MacBook, trackpad, no mouse.

1. The minimap and the map need a lot of polish.
2. Enemy AI.
3. World placements, collisions, graphics, detail; doors should open.
   Enemies jump and clip.
4. Terrain clipping; walking should be smooth everywhere.
5. Too many enemies; he was killed in a town, a village, a camp.
6. The bow and arrow is hard to fight with.

And then, while planning:

- "Go big, basically build a full V2 of the entire thing."
- "I want all the graphics and polish you can muster."
- "Turn this sloptech demo into a real finished game."
- "A great main character is so important, really good first person
  combat is so important, a different starter weapon than the bow
  that is friendlier and easier in the first two levels."
- "Right click to toggle aim on MacBook."
- "This is an autonomous build-out." First "max 2 fable subagents,
  max 3 opus subagents", then revised: "all fable in main agent and
  max 3 opus subagents"; "graphics work fable only, opus work for
  engine and backend".

## What the code says about each complaint

Found at `037a0a6`; each is a cause, not a guess.

- **Killed in settlements.** 14 of the 16 NPCs stand inside a hostile
  camp's notice range and 8 stand at the exact centre of one (Ivo's
  cabin, Willem's camp, Agnes's mill, Jory's bridge, the cart station,
  the deep lift, the lift base, the wardpost). There is no safe-zone
  concept (`src/game/data/enemies.ts`, `CAMPS`; `src/world/locs.ts`).
- **Enemies jump and clip.** Enemies have no body in the physics.
  Each step sets their feet to wherever a downward ray lands, up to
  1.2 m, unsmoothed, so they pop onto rocks, porches and foundations
  (`canStand`, `commit` in `src/game/ai/sim.ts`; `SIM.maxStep`).
- **Snags and clipping.** Boulders collide as flat-topped cylinders a
  third the width of the visible rock; smaller rocks have none; every
  building part is its own box (`src/world/world.ts`,
  `src/world/scatter.ts`, `src/world/kit.ts`).
- **Doors.** A cabin door is a solid dark box on a sealed shell
  (`src/world/sites.ts`). The only working doors are teleports
  between realms (`src/world/doors.ts`).
- **Map.** One 1 px per metre painting shared by both maps: faint
  tracks, no buildings, bridges, entrances, fog or route
  (`src/ui/mapview.ts`).
- **Bow.** 2.4 body hits per wolf at about a second a shot; the arrow
  falls under full gravity; aim help is five times weaker off touch;
  packs are 2 to 5 (`src/game/data/weapons.ts`, `src/game/arsenal.ts`).
- **Too many at once.** Four attackers allowed, two melee and two
  ranged (`SIM.meleeTokens`, `SIM.rangedTokens`).

## Decisions (Jake, 2026-12-03)

| Topic        | Decision                                          |
|--------------|---------------------------------------------------|
| Renderer     | Two-hour WebGPU spike, then decide (bible §11.4)  |
| Characters   | Rebuilt in code; a time box per creature          |
| World        | Re-lay places freely; keep realms, names, quests  |
| Mounts       | In. Horse (forest), elk (canopy), ram (mines)     |
| Hunter       | Same hooded ranger, made real; gear shows         |
| Loading      | A real loading screen                             |
| Day, night   | Out. One low morning sun stays                    |
| Starter gun  | A new hunter's rifle; the bow moves to level 3    |
| Dodge        | A dodge step with a short no-damage window        |
| Enemies      | Keep the count; fewer and smarter at the start    |
| Interiors    | Every door opens; hub buildings fully furnished   |
| Lead screen  | Desktop (trackpad) leads; phone holds every slice |
| Desktop fire | Trackpad click only; right click toggles aim      |
| MMO life     | Claude's call: simulated players (see lane F)     |
| Audio        | A full audio lane                                 |
| Order        | Graphics, systems and the first 15 minutes at once|
| Staffing     | Fable in the main session; 3 Opus subagents at most|
| Steering     | A board per slice; the build keeps going          |

Three readings of mine, to correct if wrong:

- **Interiors**, "a combination of every building and hub only":
  every forest-floor door opens on a hinge. Hollow Lodge, the
  ranger's cabin, the mill and the sawmill are fully furnished and
  lit; every other building gets a plainer lit room. Dwarven and
  elven halls get a dressing pass.
- **Enemies**, "fewer and smarter plus moved, mostly about the first
  five minutes": the total stays near 237. Every camp moves clear of
  settlements and roads. The level 1-3 woods get packs of 1 to 3, and
  the first camp is one wolf.
- **Trackpad click only**: holding a click while steering is the
  awkward case, so on desktop a held action is a toggle by default
  (click to start a draw, a charge or automatic fire; click again to
  loose or stop). A setting switches it back to hold for a mouse.

## Keep

R1's top five strengths and the remaster note's "Keep", unchanged:
the fog, light shafts and forest mood; the Heartpine and the stacked
realms with their rides; the nine-part main quest, the sides, the
board and the happenings; the menus (bag, loadout, journal, shop).
The look is the zone's own (`ZONE-DESCRIPTION.md`, Look).

## Three pillars

Everything else serves these; a slice that misses one is not done.

### 1. The hunter

- A real body under the cloak: head, face under the hood, hands,
  layered leather and cloth, a cloak that moves (bible §7.1-§7.9).
- The drawn weapon in the hands and the rest on the body; charms
  show.
- Feet planted on slopes, a stride as long as the ground covered
  (bible §8.2); head and eyes that look where the player looks
  (§8.1); a climb, a vault, a dodge, a mount and dismount.
- First-person arms and hands that are the same outfit.
- The talk camera shows the hunter and the speaker.

### 2. First-person combat

- **The starter rifle.** Hits where the crosshair is; two body shots
  or one headshot per starter wolf; a short reload that feels good.
- **The view model.** Every weapon rebuilt to read as steel and wood,
  never blocks: recoil with a pattern, muzzle flash that lights the
  scene, shells, sway, bob, a reload that can be cut short.
- **The hit.** A marker on the crosshair (body, weak point, kill),
  hit-stop in tiers (0.018 s weak point, 0.04 s kill, slow motion on
  legends and bosses), a hot rim on the body (bible §9.1), a flinch
  by body part, and deaths that fall with weight.
- **Aim on a trackpad.** Right click toggles aim. Desktop gets its
  own slow-down and pull near a target. Projectiles are zeroed to
  the crosshair out to 30 m and a near miss on a weak point counts
  within 0.7 m (showcase's `ballistics.ts`, `aimassist.ts`).
- **Reading the fight.** Two attackers at most, one in the starter
  woods; the rest circle and wait (brasscap's `slots-logic.ts`).
  Every big hit has a wind-up and a ground shape, locked before it
  lands; an edge arrow 0.6 s before an off-screen hit.
- **The dodge.** A sidestep or back-hop, short cooldown, a brief
  no-damage window, on a key and a touch button.
- **Bosses.** Phases and tells, one life, three to five minutes; no
  heal-back (BORROW-R1, borrow 1).

### 3. The first fifteen minutes

- Minute 0: a composed first frame (bible §9.5) on the south track.
- Minute 1: one wolf on open ground, the rifle, a hint shown once.
- Minute 2: Hollow Lodge, safe; Maren on a talk camera.
- Minute 5: the first hunt handed in for level 2.
- By minute 15: level 3, the bow won as a reward, the horse, one
  happening joined beside other hunters, two set pieces seen, a new
  sight every 20 to 40 s. Nobody dies in a settlement.

## Lanes

Seven lanes. Jake revised the staffing on 2026-12-03, after the
first lanes had started: all Fable work is done by the main session
itself, and at most 3 Opus subagents run at once. Graphics and
anything judged by eye is Fable work; engine and backend work is
Opus work. Running subagents are never killed: they finish their
task, checkpoint and wrap up.

| Lane | What                               | Model  |
|------|------------------------------------|--------|
| A    | Graphics remaster (the bible)      | Main   |
| B    | Characters and motion              | Main   |
| C    | World, collision, doors, interiors | Opus   |
| D    | Combat and enemy AI                | Opus   |
| E    | HUD, maps, loading, desktop input  | Opus   |
| F    | A living zone                      | Opus   |
| G    | Audio                              | Opus   |

### A. Graphics remaster

Runs by `docs/HOW-TO-GRAPHICS-BIBLE.md` §11; its own resume state is
`docs/REMASTER-PLAN.md` and the top of `docs/LOOK.md` (read receipts
before any build).

1. Baseline: the golden frames, a scripted first-play laid on
   sheets, draws and triangles per view; declare the look.
2. The renderer spike, two hours. Pass: port (§1.1, §1.6). Fail:
   stay on WebGL and name every patch (§1.8).
3. `docs/REMASTER.md`'s first five: lamps baked into a map for the
   heartwood, canopy and Market Hall (§2.8); wrap light and a grey
   fill on needles, cloth and skin (§2.10); tree crowns as geometry
   the shadow map and the haze can read (§6.3 failed, §6.10).
4. Then by area, weakest first: surfaces (§4), form and far distance
   (§5), vegetation and water (§6), effects and camera (§9), the
   image (§10).
5. The camera boom: brasscap's crane, side turn and body fade, and
   showcase's drawn-world occluders. R1 scored composition 4 on this.

### B. Characters and motion

1. The hunter (pillar 1).
2. Six creatures rebuilt as animals with skulls, joints and paws,
   amber seams as weak points, a wind-up and a real fall: wolf,
   boar, trapper, crawler, sentinel, the Hollow King (BORROW-R1,
   borrow 4). Then the other fourteen and their rares, which get a
   shape of their own, not a tint.
3. A dozen named faces with job props; three gestures per talk
   (borrow 5); dwarves and elves that are not tinted humans.
4. Three mounts on one riding system: horse, elk, ram.
5. Bodies in code are unproven (bible §7.11): each creature has a
   time box, and a creature that fails its box twice is logged and
   the approach changed, not the values.

### C. World, collision, doors, interiors

1. A placement kit, after showcase's `Ctx`: `spot` finds the flattest
   free site, `plinth` sits a building on the ground, `free` keeps
   props out of roads, camps and settlements. Terrain is flattened in
   the height function under each place (law 2).
2. Colliders that match what is drawn: rounded rocks, every rock
   over knee height solid, one hull per building, round posts.
3. The player's footing: step-around when a move is blocked
   (brasscap's `stride-logic.ts`), walkable judged from the smooth
   ground normal (showcase's `player.ts`).
4. A snag-finder bot: walks every road and random straight lines in
   each realm and logs every place it loses speed. Run until clean.
5. Hinged doors with a collider that moves; interiors as decided.
6. Each place re-laid: a settlement is a safe, readable place with a
   road in and something to find; a camp is a fight with room in it.
7. Ride exits land clear of packs; respawn is on the ground.

### D. Combat and enemy AI

1. Pillar 2, whole.
2. Enemies that stay on the ground: a body-shaped cast, a knee-high
   step, a slope limit, a smoothed settle, and only ground, decks and
   floors count as walkable. Neither sibling room solved this; it is
   new here.
3. Safe ground: a radius round every settlement where nothing
   notices the hunter and enemies are pushed to its rim (showcase's
   `outposts.ts`); respawn at the nearest safe spot with 4 s of
   grace; no enemy reappears within 26 m of the hunter.
4. Placement as tests (brasscap's `spawn-sites.ts`): clear radii
   round NPCs, roads and trailheads, a slope limit, and no camp two
   bands above the quest step beside it.
5. Leash and "cannot close" rules (showcase's `mobs.ts`); packs that
   spread on flank offsets; ranged enemies that hold a band, move
   after a shot and lock a lane before firing.
6. Con colour on names by level gap; legends get one trick each and
   an entrance.

### E. HUD, maps, loading, desktop input

1. Both maps repainted: relief, contours and inked water (brasscap's
   `minimap.ts`); roads with a casing, roofs, bridges and docks
   (showcase's `map.ts`). New here: door, lift and cart icons that
   join the four layers, fog that lifts as places are found, and a
   route line that follows roads.
2. Markers that cluster, labels that place themselves, enemy dots
   with above and below arrows and con colour.
3. A desktop HUD built for a trackpad: right click toggles aim, held
   actions toggle, no key list on screen, hints shown once.
4. HP only in combat, one toast slot, prompts that show the right
   glyph for the device.
5. A loading screen that is a game frame (bible §10.8).
6. Title: New Journey only on a fresh profile; reload keeps the save.

### F. A living zone

Jake left this to me. Single-player, no server, so the life is
simulated and honest about it: these are the lodge's hunters, not
people online.

1. Eight to ten named, titled hunters with the hunter's own rig and
   gear. They walk and ride the roads, fight camps, rest at fires,
   and answer happenings beside the player.
2. A chat panel: the hunters call sightings, ask for help at a
   happening, and answer quick replies within 10 s.
3. Townsfolk on work rounds, with gestures, reactions to a fight and
   a word for each other.
4. Happenings signal from afar with horn and smoke, and a failure
   changes the place until it is won back (BORROW-R1, borrow 3).
5. Finds on the walk: caches that pay gear, hidden paths, a sight
   every 20 to 40 s.

### G. Audio

Generated in code, as now. Guns and impacts rebuilt for weight; the
enemies' wind-up cues; creature voices; music per sub-zone; a mix
pass by ear on recordings (R1's reviewers never heard the game); the
trailers re-scored at the end.

## Stages

Graphics, systems and the first fifteen minutes run together, as
Jake asked. Each stage ends with a board (a claude.ai artifact with
before and after frames, a playable build and open questions), and
the build keeps going.

### Stage 0: ground rules (main session)

- The baseline and the declared look (lane A, step 1).
- A test runner and the first tests: the settlement safety check,
  the existing self-tests wired in.
- The renderer spike.
- Done: `docs/LOOK.md` and `docs/REMASTER-PLAN.md` exist, the spike's
  answer is written here, tests run with one command.

### Stage 1: solid ground, zone-wide

- C1-C4 and C7: placement kit, colliders, footing, snag bot, respawn.
- D2-D4: grounded enemies, safe ground, placement tests.
- E3: right-click toggle and the trackpad HUD.
- A2-A3: render base and the first light work.
- B1 begins: the hunter's body.
- Done: the snag bot runs every road clean; no hostile can notice
  the hunter from any NPC; enemies never leave walkable ground in a
  ten-minute soak; a fresh save respawns on the ground.

### Stage 2: the first fifteen minutes, finished

- Pillars 1, 2 and 3 whole, on the south track, Hollow Lodge and the
  Stillwater woods; the wolf and the boar rebuilt; the lodge's people;
  the lodge, cabin and mill opened; the forest-floor map; the horse.
- Done: a fresh run from New Journey to level 3 on a trackpad meets
  every line of pillar 3, recorded as a first-play sheet. **Board 1.**

### Stage 3: the forest floor

- Ashridge and the Hush to the same bar; the poachers, the bear and
  the treant rebuilt; Garrick Vane in phases; the sawmill and the
  lookout; the living-zone hunters on every road. **Board 2.**

### Stage 4: Brakkenhold

- The mines: halls that are places, baked lamps, crawlers, bats and
  automatons rebuilt, the Taproot Engine in phases, the ram, the
  mines map with its entrances. **Board 3.**

### Stage 5: Silverbough and the Heartwood

- The canopy as the moment it should be; sentinels, wisps and gloom
  rebuilt; the elk; the Heartwood dungeon; the Hollow King in three
  phases on the crown; the ending. **Board 4.**

### Stage 6: the whole game

- The loading screen, the title, settings; the audio mix; a full
  human-paced run from level 1 to the ending card with no god mode;
  `docs/media/` re-shot; both trailers recut.

### Stage 7: review and fix

- A fresh blind review (two reviewers, a merger) on the R1 rubric.
- Fix the lowest criteria; review again. Repeat until every group is
  8, or three rounds running fail to move a group, in which case the
  group and the reason go to `NEXT.md` and Jake decides.

## Rules for every lane

- Proof before "done": a shot in `docs/media/`, a test, or a bot run.
  A claim with none of the three is not done.
- Desktop on a trackpad is judged first; portrait and landscape and
  the phone graphics tier are shot with every change (law 10).
- The bible's ten laws; a read receipt before graphics work; the
  critic and the stop rules of §11.5 and §11.6.
- One browser session per agent, its own port, closed after every
  look (`NEXT.md`, Running it).
- Commit small, by pathspec, and push every commit. Never
  `git add -A`. Never touch what another lane authored without
  merging through the main session.
- A lane brief carries its section of this plan and of the bible
  pasted in, never a link.
- What the bible or this plan gets wrong goes in `NEXT.md` with what
  was done instead.

## Risks

- **The bar.** 8 in every group is above any room. Animation starts
  at 4.3; it is the group most likely to hold the rest back.
- **Bodies in code.** Unproven at this quality (bible §7.11). The
  hunter is built first so the risk shows in stage 1, not stage 5.
- **The port.** This room has the shape of the room whose WebGPU
  port stalled. The spike is capped at two hours for that reason.
- **Scope.** Seven lanes on five subagents means lanes take turns.
  The pillars win any conflict over time.
- **No phone.** Nothing here is measured on a real iPhone; every
  number is a desktop viewport until the phone queue says otherwise.

## Where it stands

- 2026-12-03: plan written; Jake said start, build autonomously
  overnight, share boards as they are made.
- Stage 0: `pnpm test` exists (the settlement test is todo until
  lane D clears it); `docs/LOOK.md` and `docs/REMASTER-PLAN.md`
  started. The baseline is the media library in `docs/media/`, shot
  from the same game code as `037a0a6`.
- Board 0 (the V1 baseline):
  https://claude.ai/artifact/2yYnDE28YAfraUtEgkmGpj
- Merged: lane E (`32b6682`: right click toggles sights, held
  actions toggle, hints once, both maps repainted with roads, fog,
  routes and links) and lane C stage 1 (`7d5ff3e`: colliders as
  drawn, footing, climbing, graded roads; the snag bot's road events
  went from 48 to 0).
- Merged since: lane D stage 1 (`4dba1ed`: enemies on the ground
  as a capsule, attack slots, safe ground, respawn at a settlement,
  every camp re-sited under placement tests; 44 tests pass) and lane
  B (`7d4458f`: the hunter as a person made in code; its author
  scores it 6, the main session's passes follow).
- Running, each in its own worktree, merged by the main session:
  lane G (audio), lane C stage 2 (hinged doors, enterable shells,
  rooms, a placement audit), lane D stage 2 (the fight: rifle in the
  starting kit, zeroed shots, hit feedback, aim help, dodge,
  telegraphs, boss phases), and one Codex worker under herdr
  (Jake allowed one): the riding system, then the target mockups.
- **Targets (Jake, 2026-12-03).** "The best way to remaster anything
  is to make target mockups / codex img generation of what the
  ultimate AAA PS5 version is and to loop in that direction." Every
  graphics pass now starts from a pair in `docs/media/v2/targets/`:
  `now-<view>.jpg` (the game's frame) and `target-<view>.png`
  (the generated AAA version of that same frame). The critic lists
  the differences from the target, the biggest is fixed, the frame
  is shot again. What the renderer cannot reach is written down.
- The camera boom is rebuilt and merged (`ea97cce`): six tight
  spots before and after in `docs/media/v2/stage1/`.
- Staffing revised (see Lanes). The two Fable subagents already
  running (the spike, the hunter) finish their task and are not
  replaced; the main session does all later Fable work itself.
- The night log board (updated as pieces land; republished under
  Jake's second account after the switch, the first link is the
  earlier copy):
  https://claude.ai/artifact/K7b4qoX4m3NqDgzbSEdY8F
  https://claude.ai/artifact/L6szJFAgNkvdvpiUusrF4F
- First person (`a308bf7`): jointed gloved hands
  (`src/game/hands.ts`) on every weapon; the Lodge Rifle built
  (bolt cycle, case, clip reload, ring sight) and in the weapon
  table at level 1; the weapon layer lit by the world's sun and
  shade. Owed to stage 2, lane D: put the rifle in the starting
  kit, move the bow to a level 3 reward, its own sounds (lane G).
  Owed to the main session: the lever rifle's aimed view, portrait
  aimed view, the pistol's hands under the desktop HUD bar.
- Lane A rows 4 to 7 wait on the spike's answer. Meanwhile the main
  session takes renderer-independent graphics: the first-person
  view (done), then creatures.
- Creatures (`f442202`, `3d89176`): wolf, boar, stag and bear
  are on a new anatomy builder (`src/world/beasts.ts`) with a
  tufted coat and a four-beat walk, trot and gallop. Next: the
  trapper, the crawler, the sentinel, the Hollow King, the rest.
- Owed after lane C stage 2: the main session dresses the rooms
  (it builds structure and a named furniture table only). Owed by
  lane C stage 1: a climb animation (`controller.climbing`).
- The Hollow King, the crawler and the horse are on the new
  builders (`e379770`, `0867abc`). The loading screen is a frame
  of the game with a bar that follows the real build (`60c7433`).
  The Lodge Rifle's aimed view is clear (`47412da`).
- The renderer: the spike passed; the swap waits for stage 6
  (`docs/REMASTER-PLAN.md`, The decision).
- Merged since: the riding system (Codex worker), lane C stage 2
  (hinged doors, enterable buildings, rooms, warded doorways), lane
  G (`c5e8879`: audio rebuilt by measurement; 67 tests pass).
  Running: lane D stage 2 (the fight), lane F (a living zone), lane
  G round 2 (riding, door and body sounds, a check in the running
  game).
- **The target loop, first rounds** (targets are
  `target-<view>.jpg`; `scripts/targets.sh` reshoots the eight
  views). Done against them: white balance and grade (the lodge
  frame averages (77, 78, 66), the target (77, 78, 68)); fog clear
  at arm's length; spruce boughs as limbs with sprays; bark and
  needle contrast; lit windows, weathered logs; the cloak; a sleek
  horse coat; ferns along the tracks.
- Owed against the targets, biggest first: the horse's shape (head,
  neck, muscle); the wolf's coat; pine and birch crowns; far trees
  that read as cut-outs; stones and moss in the ground cover; the
  hunter's mantle, wool and boots; wear on the rifle's steel and
  walnut; the lodge's steps and roof moss; the title frames reshot
  (`public/ui/title-*.webp`) once the forest pass settles.
- Cost to watch: the spruce rebuild added about 0.7 M triangles to
  a forest view on desktop (3.0 M to 3.7 M at the lodge). The phone
  tier has not been measured since; do it before stage 6.
- Merged: lane D stage 2, the fight (`85e48cf`; 99 tests pass):
  the Lodge Rifle in the starting kit and the bow at level 3, shots
  on the crosshair, hit feedback with hit-stop, aim help, tells and
  con colours, the dodge (X), bosses that keep their wounds.
  Running: lane H (the story by bot from a new save to the King;
  the wolf lunge that never lands; every boss at 3 to 5 minutes),
  lane F, lane G round 2.
- Found while restyling the tells (`0897aed`): circle and line
  tells and bullet tracers had never been drawn (zero alpha under
  additive blending). They are drawn now.
- The target loop, second rounds: wear on first-person steel,
  walnut, leather and cloth; the hunter's wool, torn hem and worn
  leather; moss, small litter, yard ferns and shorter grass; shake
  roofs with moss; lamplight under a roof and dressed tables and
  hearths. Bark relief had never run (normal-stage patch code was
  dropped on textured materials); it runs now.
- Round 2 targets exist for nine more views (the lodge's room,
  Brakkenhold's gate and forge, Glimmerdeep, Mossfall,
  Silverbough's plaza, the Heartchamber, the crown, the Heartpine):
  `now-<view>.jpg` and `target-<view>.jpg`. Only the lodge's
  room has had a loop. These are stages 4 and 5.
- Merged: lane G round 2 (`205eb17`: riding, doors and the
  body in sound; footsteps by surface) and lane F (`1beb3b8`:
  lodge hunters, heralded happenings, the Hunters' horn, townsfolk
  on rounds, finds). 126 tests pass.
  Running: lane H (the story by bot), lane P (the frame budget:
  a forest view is about 4.5 M triangles on desktop and the phone
  tier is unmeasured; it must get under a budget with no visible
  change), lane N (paths for townsfolk and hunters, the snag bot
  through the mines, canopy and Heartwood, hunters hit by shots).
- Found from lane F's report (`22617a6`): no glow or smoke
  particle had ever been drawn (a mask in the particle atlas wiped
  two of its four cells). Flames, muzzle flash, hit sparks, dust
  and dissolve embers draw now and were resized by eye
  (`5c9979c`, `932ccc9`).
- The target loop, third rounds: wild beasts carry built bark
  plates with amber cracks and a coat of curved locks
  (`a5d6cbb`); the horse has a real saddle, stirrup irons, an
  arched neck (`a503179`); the hunter a longer torn mantle and
  deeper colours (`1926ec8`).
- Owed from lane F's list, to the main session: dress the finds
  (`life:find:*`), the happening's column and the scars; work,
  flinch and cover poses for townsfolk; the chat panel's place on
  the desktop HUD. The quest marker draws over the hunter's back in
  the first frame of a new game.
- People (`fa65e31`): every named NPC is the person rig in a
  trade's clothes (NPC_LOOKS, varyLook), not the old biped. Owed:
  beards for dwarves, hats, the enemy 'human' kind, work poses.
- Light: the forest's air and grade (`92a42cd`); the mines'
  stone, melt, furnace, light pools and lamp halos (`05ae836`);
  crystals and their coloured light (`b24ecd9`); canopy wood,
  rope and the Heartpine's bark (`04c24fd`). Round 2 loops have
  run once on the forge, Glimmerdeep, the plaza, the crown and the
  Heartpine; not yet on the gate, Mossfall or the Heartchamber.
  `scratchpad/g2.sh <name>` shoots a round 2 camera beside its
  target (tools/media/shoot.mjs golden/<name>).
- Seen and owed: far tree impostors have blocky outlines; grass
  grows through the lift's deck; the horse's coat is too orange
  under the new grade; hair on bare heads is a cap with two locks.
- Merged: lane N (`805441e`: a walk grid baked from the colliders,
  the snag bot through the mines, canopy and Heartwood with all 35
  arrivals clean, enemy shots that hit the lodge's hunters, far
  hunts settled by rule, finds and sights saved, the camera stops
  at a tree's crown; 144 tests). Its notes for the lead are in
  `docs/SOLID.md`: a trestle leg in the batroost tunnel's walk,
  the aerie nest's base, Heartwood landings 0.2 m lower, no
  colliders on the Heartchamber's root tendrils.
- Round 2 loops, all eight views now looped at least once: the
  forge's fireplace and corner, dark iron, caged lanterns
  (`d93fd68`); the Heartwood's baked sap light (`636c786`); grey
  dressed stone and eased sun shafts (`c8cab76`); Mossfall and all
  water (`8ba564a`); the sky (`4f865dd`).
- Merged: lane P (`693411e`: the frame budget. Triangles fell 47
  to 67 % at the forest cameras with no visible change: the first
  frame 4.53 M to 2.43 M, the lodge 4.27 M to 1.91 M. Numbers, the
  budget and seven calls left to the lead are in `docs/PERF.md`;
  `scripts/perf.sh` is the guard) and lane K (`cb268e0`: the
  poacher, the trapper and Garrick Vane are people on the person
  rig with real guns, 26 poses, a fall; 150 tests).
- The lead since: the canopy elk and the mine ram are their own
  animals (`ffda0dd`); the Heartpine's roots no longer glow gold
  (`af792ed`); pine and birch crowns rebuilt as many small masses
  on a redrawn 2048 atlas (`2cb165b`, `scripts/gen-boughs.py`);
  grass in drifts through the woods on a redrawn atlas
  (`26b6a06`, `scripts/gen-grass.py`); a hit on a person
  brightens and rims the figure (`efc321c`).
- **Interim blind review** (`docs/REVIEW-R2-INTERIM.md`, merged
  `d61641f`, made at `43ed911`, so before the poachers, the new
  trees, the ferns and everything below): 5.56 overall against
  5.40. G 5.8, W 5.4, M 5.4, A 4.6, U 6.7, P 5.0. One criterion of
  54 is at 8 (the zone map). Its "fix first" and "broken" lists
  set the order of work.
- Merged on 2026-12-04, main at 187 tests: lane Q (`92b4937`: a
  safe first minute, Continue at the saved place, panels pause the
  world, a death screen, boss gates, the canoe round the weir, the
  horses' NaN vertices); lane H (`b7a3a11`: the story by bot to
  the King, lunges that land and can be dodged, boss health for 3
  to 5 minutes, the boss leash); lane R (`0c323f5`: trunks and
  crowns stop the camera arm, a giant carries the hunter round it,
  ride shots, talk framing, a quiet screen, a mount move); lane G
  round 3 (`973c5f0`: every hoof strikes once a stride).
- Merged later on 2026-12-04, main at 210 tests: lane S
  (`a27cefd`: enemies hold off by their drawn body, the still
  cape is the cloth's resting hang, muzzle-true shots, Rook
  Halloran gated, a cornered Vane shoots, the zipline's south
  anchor); Astra batch 3 (`aa61974`: the story on foot with no
  teleports in 57 minutes, eleven side quests, six bosses at 60%
  hits in 3.3 to 4.9 minutes, rider kept on pause, one ramp per
  lookout flight, cleanup; report in the scratchpad).
- Merged after that, main at 219 tests: lane T (`8799e92`:
  the forest under its frame budget, first frame 610 calls and
  2.35 M triangles to 339 and 1.92 M, picture unchanged; the
  first frame is still over its triangle target); Astra batch 4
  (`d23c468`: the starter rifle measured at a new player's aim,
  Continue at all 78 story steps, 66 trackpad actions, an empty
  console, the flaky Highbough test, solid quest props, three
  file splits; report in the scratchpad).
- Merged after that, main at 234 tests: lane U (`3566c94`:
  camera pops 494 to 55, the view after the zipline, weak points
  on drawn heads, Vane's circling, a hold-off at cliffs; worse:
  frames with the lens in a crown 5 to 78); Astra batch 5
  (`2249293`: no frame callback over 50 ms in a new game's
  first 30 s, warm New Journey 8.2 s to 4.5 s, E by reticle and
  sight, speakers who turn, prompts by input device, mounting
  over 0.45 s, canopy cells culled by depth query, every weapon
  and creature sound, eight realm mixes with no clipped sample;
  found and not fixed: the far ground and the collider differ by
  up to 0.87 m beyond the full-detail ring).
- Blind review round 3, interim (`d90c560`,
  `docs/REVIEW-R3-INTERIM.md`, build `3566c94`): overall 5.89
  (R1 5.40, R2 5.56); G 5.83, W 6.00, M 5.92, A 4.88, U 6.45,
  P 6.00; one criterion of 55 at 8. Its ten gaps drive the lanes
  below.
- Running, from that review: lane V (gathering, crafting at a
  bench, caches, a puzzle per realm, shop depth, the XP pace);
  lane W (thin occluders between lens and hunter, a two-shot
  for dialogue, the pole on underground rides, mounts indoors,
  the lodge roof, the route over bridges); lane X (boss fight
  length, hit-stop, the first pack at 15 m, horn calls that know
  where you are, HUD overlaps, a hand-in reward card, item
  compare); Astra batch 6 under hc (`ph-mount`, worktree
  `astra-6`, brief in the scratchpad: the late game played by
  bot, a reply choice in every quest scene, town people with
  activities, hunters who join a camp fight, defences that ask
  you to move, title and map, the resolution floor, mine and
  Heartwood entry time, bodies on the far ground, review).
- The lead since lane U, all pushed. Creatures: the wolf grey
  with pale legs (`4df585c`); the King bare silver heartwood
  with a lichen beard, glow that keeps its hue, a round wisp
  (`ffb79e7`); no hard line down each limb, the horse a true
  bay with a finer mane and a broad breast (`fa764a8`,
  `dc0259e`); Ashmantle and Stormcrest drawn at their size
  (`201abac`); a real owl (`220cd05`). Props: the Listening
  Stones as rough pillars with cut runes, the last rocks built
  as boxes (`c0bac2c`, `8208744`, Kit `menhir`); the lodge
  stalls as a trader's (`cd71a9b`, Kit `kitHold`). Forest:
  mist (`665d8da`), grass in the ground's colour (`4539711`).
  In hand: no white dashes on barrels and stocks, scuffs in
  patches, a buckle (`bae2690`, `wrLod`). Faces and hair
  (`c5fd6f4`, `8001f21`). The zipline's start (`1e81137`).
- Owed by the lead from review R3, in order: the stag, the bear
  and the automaton (A4); a dwarf and an elf body with their own
  proportions and clothes (A6); the mines broken up with beams,
  carts, ore and a second wall material (G2, P3); the Heart
  Chamber's seed and the Crown's cone trees (P1); rain as soft
  streaks with splashes and a hit flash that tints (G6); finger
  geometry on the view hands (A1, A3); a two-segment cloak (A2);
  the Heartpine in the first frame (W12); arena dressing for
  Vane and the Engine (W5); a lodge interior worth entering
  (M3); poses and props for town activities once Astra's
  timetable lands (A7).
- Lane R's shortfalls, owed to a later engine lane: leaves over
  the hunter at a gallop (11 to 10), camera pops level (499 to
  494), the lens inside giants when mounted, the view behind the
  A-frame after the zipline.
- Lane H's notes for the lead: the lookout cab's low log walls
  overhang the last stair flight (a model change).
- The lead since the review, all pushed:
  the horse (`ce8b509`: black hair, no facets, a leaner head);
  sights (`64ad2f6`: the lever rifle's hammer under the sight
  line and its stock kept, the lever swings down, an action worked
  while aimed takes the gun off the eye, slimmer sleeves);
  camps (`66c24dc`: tents of sagging cloth, a palisade of 190
  logs, a staked pen, trodden ground);
  the sawmill (`9c2ba02`, `68fd0fd`: a toothed blade on a
  belt-driven arbor, a log on the carriage, no plants through the
  boards);
  the Heartwood's drops and orb round (`35b0243`);
  the Moonwell's water and a scrying bowl (`c0a5a04`);
  signposts with names (`67bfc3f`);
  a beast against the lens thins out (`167365f`).
- Owed from the review, graphics (the lead): people and stalls in
  the Market Hall, the Great Forge and on Silverbough's decks; a
  key light per mine hall; a blue sky above the canopy; a cooler
  fill in the Heartwood; the title's haze; attack tells as soft
  ground marks; townsfolk in their own clothes, not the hero's
  green hood; rounder gloves; the quest props in
  `src/world/actors.ts` (boxes with ember tags); the white slab in
  the Heartchamber; crystals that hang in the air in Glimmerdeep.
- The lead after the merges, all pushed: hair on bare heads in
  five cuts, beards, nobody but the hero in a green hood
  (`130741b`, `3c24e5c`; turntable `?zoo=hunter&zl=<look>`);
  the Market Hall (`260d8df`: a wheel of candles as key light,
  stalls that show their goods, pennant lines, six dwarves);
  forge hands and plaza elves (`1440f01`). Still owed there: hair
  reads as a moulded cap, faces are flat, the market floor is
  bare near the entrance, the forge and plaza cameras show little
  of the new people.
- The lead's target loops after that, all pushed. Faces against
  `target-hunter-face.png` and `target-townsman-face.png`
  (`8bbaa08`, `cc9efdc`, `3c7d558`): skin zones, freckles,
  painted shadow, a narrower nose, hair edges in strands; owed:
  lids, a fuller mouth, cheek locks in strands. Six quest props
  (`fa35d80`; `?props=a,b` rings them round the turntable).
  Mines (`3da2114`, `c22611f`, `ec2ca2d`, `f1e89b6`): a wash
  quad behind every wall lantern (Kit `wash`), a character fill
  where the hemisphere is dim, key lights for the Undertarn and
  the Crawl Nest, the forge lit from its furnace mouth; owed:
  smoke, a wet floor, crystals that seem to float in Glimmerdeep.
  Treetops (`17b5e32`, `7e266bf`): dapple on the sun
  (`uCanopyScale.z`, realm `dapple`), bluer haze. The Lodge
  Rifle slung on the hero's back (`3973f8b`). Heartwood
  (`3d30d73`): dark cut floor, lit sap rings, bark walls.
- The lead after lane T's merge, all pushed: lit windows
  (`cd37d74`), the thunderbore's lid (`c8cbda6`), first-person
  gloves, sleeve and stock (`0b45e94`), grey-brown Kit bark
  (`51b4c33`), and the forest against `target-first-frame.png`:
  weeping birches (`a1bba53`, `scripts/gen-boughs.py`), a wet
  grey-brown track with puddles (`397fa3a`), ferns through the
  grass (`fc3c1db`). Owed there: more mist and light shafts,
  lighter grass, puddles that reflect.
- From Astra's batch 4, for the lead: thin hair casts a solid
  shadow (no matching depth material); the loom hangs beyond
  the archive floor.
- Owed from lane K's notes: the aim tell is unproven at 30 m; a
  pop at 16 to 19 m where the simulated cloak becomes the still
  cape; the fall is always forward; the tracer starts at the sim's
  origin, 0.6 m behind the drawn muzzle.
- Owed from lane P's list (`docs/PERF.md`): a far LOD for the
  giant firs; the canopy town culled in pieces; site meshes merged
  per material (what gets desktop under 450 calls); phone ranges.
- 2026-12-04, after review R3: the lead rebuilt what it named,
  all pushed: owl (`220cd05`), stag (`db46065`), bear
  (`e768190`), automaton and Engine (`ae27836`), dwarf and
  elf frames and clothes (`1e4fd1b`, `Look.frame`,
  `Look.garb`), the mines first pass (`2d38f9f`: `dressHall`
  pilasters and courses in the Great Forge and the Foundry, ore
  heaps, a cool fill in `caveMaterial`, hot molten metal),
  drawn gathering nodes (`5b7b04b`, `src/game/hobby/shapes.ts`)
  and a workbench (`3626528`, `src/world/workbench.ts`).
- Merged: lane V (`e0c3c5e`: gathering, crafting, caches,
  puzzles, shops, a new XP curve), lane W (`05e3fe0`: thin
  posts fade, talk two-shot, roofs, mounts indoors, bridges),
  Astra batch 6 (`25bc5e2`). Main has 271 tests.
- Running: lane X (bosses, HUD overlaps, events underground),
  lane Y (stash, bed, trophies, a daily board, deeds, a character
  sheet; the lead draws what it lists), Astra batch 7
  (`astra-brief7.md` in the scratchpad: story bot with no
  skips, pace on foot, hobbies played, the first hour walked).
- Owed by the lead, in order: the forge hearth's props and a
  floor that catches light; the Gate Hall, market and station
  walls; canopy decks; the Heart Chamber's seed and the Crown's
  trees; rain and the hit flash; fingers on the view hands; a
  two-segment cloak fitted to frames; caches, puzzle pieces and
  the lit mark drawn; drawn poses for town activities; a lunge
  with weight for bear and boar; reversed smoothsteps in the
  creature material. Then review R4 once lane X is merged.
- 2026-12-04, session closed at Jake's call (weekly usage limit).
  Review R4 scored 6.07 (G 6.33, W 6.33, M 5.73, A 4.88, U 7.00,
  P 5.86); the bar of 8 in every group is not met, and R5 has not
  been run. Main is `632b0cd`, 349 tests, boots.
- Merged from R4's fix round: Astra batch 8 (`04e7519`), lane
  R4-B combat feel (`dff3538`), lane R4-A camera (`9aa818e`,
  stopped early), lane R4-C town life (`f786da8`, stopped early;
  write-up in `docs/R4C-TOWNS.md`). Every number in those merge
  messages is the lane's own measurement.
- Shipped by the lead since R4: Vane, treant, bear, boar, wolf,
  brass automaton and Engine, abatis, Crown rim foliage, hood,
  earth road, Market Hall tables and floor (`716dd36`,
  `632b0cd`), hall stone and braziers (`6a3fcd5`), window lamps
  bake-only (`986eb90`), chest lids and turning stones
  (`d1f04c9`).
- Next, in order:
  1. Run blind review R5 on main. Nothing since R4 is scored.
  2. Camera: 8 frames on the walk loop with the lens in a
     solid, 14 bad talk scenes of 102, the last talk change not
     re-measured, `scripts/thin.sh` and the canopy wall audit not
     rerun, foliage fade untouched (`scripts/lens.sh`).
  3. Draw lane R4-B's hooks: a flinch and stagger pose per
     creature (`flinch`, `staggerT`, `enemyStagger`), a marker
     for `bossWave`, an effect for `fx.impact(…, 'flesh')`,
     metal distinct from stone.
  4. Draw lane R4-C's hooks: a carried load, a broom, `sit`
     landing on the seat point, a log stack at the lodge
     woodlot; move the ore node 7.8 m behind Old Durn's post.
  5. Phone cost in hubs: lodge 677 and Market Hall 354 draw
     calls against 330; no before number exists.
  6. A vault pose: `PlayerController.vaultPhase` exists, the
     avatar still plays the two-handed climb for it.
  7. Lead's look list: cloak sway by speed, bear head, treant
     bough undersides, far Crown limbs, the pistol hand and the
     Taproot hall against their targets, wet hall floors, the
     rebuilt creatures checked in a real fight.
  8. One unbroken story run from `?new`: the bot stalls on
     walking at the Ashcloak palisade, a Glimmerdeep ledge, the
     Silverbough heart tree, and "Ride the sap down".
