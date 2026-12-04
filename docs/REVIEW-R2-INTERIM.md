# Zone review, round 2 (interim, blind): Pine Hollow

> Written by: Claude (Opus 5.5, blind reviewer lane)

A blind review of the build in this worktree, made 2026-12-04 at
commit `43ed911`, scored on the 56 criteria of `REVIEW-R1.md` with the
same scale: 5 is a competent hobby demo, 8 a polished shipped indie
game, 10 the best in the genre. I did not read the plan, look, perf,
audio or remaster docs, the V2 media or the git log. I wrote all 56
scores down (kept at `E/my-scores.txt`) before I opened the R1 score
table; the R1 column was filled in after.

How it was played. A reload-free Vite server on its own port and my
own `agent-browser` sessions, desktop 1440 x 900 first (trackpad rules:
right click toggles the sights), phones by emulation only (402 x 874
portrait and 874 x 402 landscape, `tier=phone`). I drove the game with
synthetic key events and `__ph` (`input.setButton`, `rig.yaw`,
teleports), took frame strips 60 to 900 ms apart for every motion
judgement, ran the play bot from `?new` for 6 minutes, the snag bot
(60 random lines plus every road and realm route), the hunter and
creature turntables (`zoo`), and the team's media cameras (desktop
view) as a "best angle" cross-check. Nothing was heard: audio is
judged from code only. Headless Chrome caps at 60 fps, so frame rate
is not judged.

**Evidence paths.** `E/` is
`/private/tmp/claude-501/s/606086111466/scratchpad/` (outside the
repo; it may be cleared on reboot). `E/r2i/` holds every frame, named
by step (`06-f-10.jpg` is frame 10 of fight 6); `E/m*.jpg` are the
contact sheets I judged from; `E/media/` is the team's own camera set,
re-shot on this build. `R/` is `docs/media/review-r2i/`, twelve
downsized frames kept in the repo.

## Score table

`Me` = this review, `R1` = the R1 merged score. `?` = not judged.

| Id  | Me | R1 | One line                                          |
|-----|---:|---:|---------------------------------------------------|
| G1  |  6 |  6 | Gold sun and mist sell it; flat cards, toy beasts |
| G2  |  5 |  5 | Dressed cabins, mill; empty halls, bare decks     |
| G3  |  6 |  7 | Forest light lovely; mines murk, canopy grey      |
| G4  |  6 |  4 | Roads framed; lift and cart views blocked by posts|
| G5  |  7 |  7 | Green wood, brick and neon mine, orange heart     |
| G6  |  5 |  6 | Casings, flash, motes; flat orange cones, orbs    |
| W1  |  4 |  6 | An elite pack 37 m from spawn kills you idle      |
| W2  |  7 |  7 | Three realms, a tree dungeon, a deep mine         |
| W3  |  6 |  7 | 9 main, 11 side, board; lines are click-throughs  |
| W4  |  6 |  7 | 18 types with rares; crude men, mixed-up spawns   |
| W5  |  4 |  6 | Sponges; Vane stood still and never hit back      |
| W6  |  6 |  6 | Camps, bounties, horns, elites, three dungeons    |
| W7  |  5 |  6 | Four rides, mounts, lore; no gathering, puzzles   |
| W8  |  5 |  6 | 27 lore pickups, discoveries, fog map; no caches  |
| W9  |  5 |  5 | Dense to a fault at spawn; bot sticks on lookout  |
| W10 |  6 |  4 | Roads and realms snag-free; canoe through weir    |
| W11 |  6 |  6 | Horn calls with timers and hunters; noisy panel   |
| W12 |  5 |  7 | Zipline and Heartpine sing; hero and guns do not  |
| M1  |  6 |  3 | Townsfolk on rounds, hunters answer horns         |
| M2  |  5 |  6 | Bands shown on entry; a level-3 elite at level 1  |
| M3  |  7 |  7 | Hollow Lodge: warden, board, shop, horse, safety  |
| M4  |  6 |  6 | Talk, buy, sell, track work; E picks wrong person |
| M5  |  5 |  6 | Silver, tonics, charms, guns; six-item shop       |
| M6  |  6 |  5 | Quest, fight, level, ride loop runs; L5 in 4 min  |
| M7  |  5 |  4 | One-shot wolves feel good; sponges, bad sights    |
| M8  |  5 |  4 | Horse, elk, ram, gaits; snap mount, tree clipping |
| M9  |  5 |  6 | Toggle aim fits trackpad; camera lives in foliage |
| M10 |  ? |  7 | Not heard; procedural score and SFX in code       |
| M11 |  4 |  5 | Continue puts you back at the level-1 spawn       |
| M12 |  5 |  6 | Would ride the zipline again, not fight Vane      |
| A1  |  5 |  4 | Hooded ranger with a face now; plastic, plain     |
| A2  |  5 |  5 | Walk and run cycles read; stiff arms, snap mount  |
| A3  |  5 |  6 | Bolt cycle, casing, reload; blocky hands, ball    |
| A4  |  4 |  4 | Faceted men, paper-strip wolf alpha, box robots   |
| A5  |  5 |  5 | Wolf gallop good; poacher runs like a flag-bearer |
| A6  |  4 |  3 | Mannequin faces, card hair, all in the hero's hood|
| A7  |  4 |  3 | Rounds walk; no turn, gesture or look when talking|
| A8  |  5 |  4 | Three mounts ride; glossy toy horse               |
| U1  |  7 |  7 | Serif title over a live, hazy lake; Continue      |
| U2  |  7 |  4 | Live scene, named stages, a tip line, ~6 s        |
| U3  |  6 |  5 | Lean corners; Hunters' Horn panel never leaves    |
| U4  |  7 |  ? | Emulated: both phone layouts clean, menus adapt   |
| U5  |  7 |  5 | Consistent gold on dark; ammo, slots, boss bar    |
| U6  |  7 |  6 | Roads, route line, quest diamond, zone band       |
| U7  |  8 |  6 | Realm tabs, fog of discovery, route, legend, zoom |
| U8  |  6 |  7 | Clean bag and loadout; mostly empty, no doll      |
| U9  |  7 |  7 | Tracker always right; journal steps and rewards   |
| U10 |  6 |  4 | Good shop; dialogue box jumps, says TAP on desktop|
| U11 |  6 |  4 | No dev chrome; hint and prompt stack, long hints  |
| P1  |  4 |  6 | Black saw disc, plane tents, faceted spheres      |
| P2  |  5 |  5 | Good words; flat-shaded props in a photo wood     |
| P3  |  4 |  5 | Camera in trees, roots, a white slab in the heart |
| P4  |  6 |  3 | Snag bot clean; canoe and camera pass through     |
| P5  |  7 |  6 | No page errors; 3 NaN geometry errors per load    |
| P6  |  ? |  ? | 60 fps headless cap; up to 2.1 M tris, 522 calls  |
| P7  |  4 |  7 | Continue, boss, sights and spawn not truly done   |

## Group averages

`?` are left out of the average.

| Group                     |   Me |   R1 | Me `?` |
|---------------------------|-----:|-----:|-------:|
| G Graphics                | 5.83 | 5.83 |      0 |
| W Zone, content, world    | 5.42 | 6.08 |      0 |
| M Good and fun MMO        | 5.36 | 5.42 |      1 |
| A Animated and detailed   | 4.63 | 4.25 |      0 |
| U UI and HUD              | 6.73 | 5.50 |      0 |
| P Polished, no slop       | 5.00 | 5.33 |      1 |
| **Overall**               | 5.56 | 5.40 |      2 |

Distance to the bar: one criterion of 54 scored is at 8 (U7). Every
group is between 2.4 and 3.4 points short. UI is closest; animation
and models are furthest.

## Below 8: what I saw, and the smallest move

Each entry: what I saw (evidence), then the smallest change that would
move the score, in plain words.

### G Graphics

**G1 Look and feel, 6.** Saw: the forest under low gold sun with god
rays and mist is a real mood (`R/01-title.jpg`, `E/r2i/02-new-04.jpg`);
then the foliage is flat cards that read as paper up close
(`E/r2i/03-run-01.jpg`), the horse is glossy plastic
(`E/r2i/10-off-03.jpg`) and the wolf alpha is a wall of paper strips
(`R/04-whitemuzzle-at-spawn.jpg`). Move: give the creatures and the
horse a matte, rough material and fur cards that do not face the
camera as a flat sheet; that alone lifts the style to match the light.

**G2 Detail of the zone, 5.** Saw: the ranger's cabin and watermill
interiors are dressed (`E/m12-0.jpg`); the Market Hall and Great Forge
are big brick boxes with a stall or two and no people
(`E/m12-1.jpg`); Silverbough is round plank decks with lamps
(`R/09-silverbough-bare.jpg`). Move: fill the Market Hall with eight
stalls, crates and five dwarves; put leaf canopies, hanging lanterns
and elves on the three main decks.

**G3 Light and image, 6.** Saw: forest light is the best thing in the
game; the mines are dark brown with no strong key light
(`E/m12-1.jpg`), the canopy is flat grey sky (`E/m12-2.jpg`) and the
Heartwood is one orange (`E/m12-3.jpg`). The title haze washes the
frame to beige (`R/01-title.jpg`). Move: one warm key light per mine
hall from its fire, a sun and blue sky above the canopy, and a cooler
fill in the Heartwood so the orange has a contrast.

**G4 Composition, 6.** Saw: tracks lead the eye well; the Whisper
Lift ride keeps a lantern post in the middle of the screen for all 18
seconds (`R/11-lift-post.jpg`, `E/m16-lift.jpg`) and the Glimmerdeep
cart does the same with its pole (`E/m16-cart.jpg`). Move: offset the
ride cameras so the post sits at a third, not dead centre.

**G5 Biomes look distinct, 7.** Saw: forest, brick-and-crystal mine,
plank canopy and orange heart read at a glance (`E/mz0.jpg` to
`E/mz3.jpg`). Move: make the canopy unmistakably elven (curved
silver-white wood, leaf roofs, banners) instead of plain planks.

**G6 Effects, 5.** Saw: brass casings eject (as a large flat-shaded
dowel, `E/r2i/05-f-01.jpg`), muzzle flash, floating XP and damage
numbers; attack tells are flat orange cones and beams that fill the
screen (`E/m15.jpg`, frames 12 and 16); automaton shots are flat
orange balls (`E/media/combat/bastion-d.jpg`). Move: soft-edged, ground
decal tells that fade in; shrink the casing to true size with a metal
material.

### W Zone, content, world

**W1 First five minutes, 4.** Saw: the title and first frame are lovely.
Then, in a fresh game, Old Whitemuzzle (level-3 legend, 715 health)
and four wolves sit at the Wolfden, 37 m from the spawn point and
beside the first track. Standing still with the map, bag and journal
open, I went from 100 to 0 health in under a minute and woke at
Tanner's Camp (`E/r2i/04-*.jpg`). Fighting it with the Lodge Rifle
killed the three normal wolves in one shot each, then Whitemuzzle
killed me with 40 % of his health left (`E/m06.jpg`, log in this
review's section "Anything broken"). The Hunters' Horn chat pops up
before the first step and stays. Move: move the Wolfden legend 150 m
off the first track (or put it to sleep until the lodge quest), and
hold the Horn until the player has met the warden.

**W2 Zone depth, 7.** Saw: forest floor, mines with a deep mine,
canopy town, the inside of the Heartpine and its crown, 80+ named
places (`E/locs.txt`). Move: more to do in each place than one
quest stop (see W7, W8).

**W3 Zone quests, 6.** Saw: 9 main quests across all realms, 11 side
quests, a hunting board with six bounties (`E/media/hud/
hunting-board-d.jpg`); good, short lines ("Look, then shoot. In that
order, if you can."). Dialogue is a box of tapped lines with no
choice, no portrait and no camera on the speaker (`E/m08.jpg`). Move:
frame the speaker (turn both to face, close camera) and end each
offer with an Accept / Later choice.

**W4 Zone enemies, 6.** Saw: 18 regular types over 14 bodies, each
with a rare, plus elites and 6 bosses; pack, charger, gunner and
fleeing behaviours work (poachers flee at low health,
`E/m15.jpg`). At the Listening Stones (forest floor) I met canopy
wisps, a bough sentinel and cave crawlers together (`E/m21.jpg`).
Move: keep each realm's creatures in their realm unless a
happening explains it.

**W5 Special bosses, 4.** Saw: boss bars, titles and a line on
arrival. Garrick Vane is the plain poacher body with 5200 health; I
stood 5 m from him at the lookout top for 30 s and he never damaged
me while I took 1300 off him (`E/m20.jpg`; reached
with the main quest at "Tell Maren what the ledger says", so out of
order, see "Anything broken"). The Hollow King is a stag with lime
antlers on a flat disc (`E/media/combat/the-hollow-king-d.jpg`), the
Taproot Engine a box in a brick room (`E/m12-3.jpg`). Move: give each
boss one unique body part and one attack you must move for, and cut
health so a fight is two minutes at the band level.

**W6 Combat activities, 6.** Saw: camps, bounties, horn defences,
elites, three mini dungeons. Move: one new verb per dungeon (a
cover-to-cover push on the lookout stairs, a dark-and-lantern run in
the deep mine).

**W7 Non-combat activities, 5.** Saw: lift, cart, canoe, zipline
(`E/m16-*.jpg`), three mounts, 27 lore pickups, shops. No gathering,
fishing, crafting or puzzles found. Move: one gentle hobby
(fishing at the dock, or a herb gather that sells to Bess).

**W8 Exploring pays, 5.** Saw: "Discovered: X" toasts, fog of
discovery on the map, journal pages and rune-stones with floating
labels. No caches, chests or hidden weapons found. Move: ten hidden
caches with silver or a charm, one per landmark, shown on the map
only after they are found.

**W9 Density and flow, 5.** Saw: four wolves within 50 m of the spawn
(`E/m05.jpg`); the play bot reached level 5 and the
fourth main quest in 228 s of teleporting travel, then printed
`STUCK mq4_lookout:l1` and stood on the first landing for the last
two minutes (`E/r2i/bot-new.jpg`, `E/bot-new.log`). Move: thin the
first 100 m to one or two weak wolves; check the lookout's first
landing objective trigger.

**W10 Built well, 6.** Saw: the snag bot walked 34 roads, the mines
(3.9 km), canopy (4.6 km) and Heartwood (1.4 km) with zero events
and every ride end and respawn on open ground (`E/snag.log`,
`E/r2i/snag*.png`); random lines stopped 23 of 60 times at cliffs and
trunks. The Alder canoe sails through the Castor Weir log pile
(`R/12-canoe-through-weir.jpg`). Move: lift the canoe path over the
weir or open a gap in the logs.

**W11 Happenings, 6.** Saw: the Horn calls ("Wolves at the Reed Turn
in 30 s, 3 hunters on their way"), a timer in the tracker, nine
happenings in data. The Horn panel then stays on the left for good,
growing with every call (`E/r2i/bot-new.jpg`). Move: fade the panel
after 10 s and keep only the latest call.

**W12 Pillars and signature, 5.** Saw: the zipline over the canopy
(`R/03-zipline.jpg`) and the Heartpine are true signature moments.
The owner's own pillars are weaker: the hero is a plain hooded figure,
and first-person combat is let down by the sights (W12 is scored on
both). Move: fix the lever rifle sights (M7) and give the hero a
distinct silhouette (A1).

### M Good and fun MMO

**M1 Feels alive like an MMO, 6.** Saw: townsfolk walk rounds at the
lodge and sawmill, named hunters call on the Horn and come to fights,
a horse stands at the lodge (`E/media/zone/hollow-lodge-d.jpg`). The
Market Hall and Silverbough were empty when I stood in them
(`E/m12-1.jpg`, `E/m12-2.jpg`). Move: put the rounds system in the
mine and canopy towns too.

**M2 Levels and con, 5.** Saw: "Levels 1 - 3" banners and level on
every nameplate; a level-3 elite at the level-1 spawn; no colour for
how dangerous a level is. Move: tint nameplate levels green, yellow,
orange, red by the gap to the player.

**M3 A hub, 7.** Saw: Hollow Lodge has the warden, huntmaster's board,
quartermaster, bowyer, horse, safe ground and lit windows
(`E/m07.jpg`). Move: a bed or hearth that saves and heals, and a
visible stable.

**M4 Quests, chat and shops work, 6.** Saw: talking, accepting,
tracking, buying and selling all work (`E/m08.jpg`, `E/r2i/09-1.jpg`).
Standing near the porch with Maren's "?" in view, E talked to Aldo,
who was out of frame (`E/r2i/07-near-warden.jpg`). Move: E should pick
the person nearest the screen centre, not the nearest body.

**M5 Loot and economy, 5.** Saw: silver drops, tonics, charms, four
guns for sale at 240 to 720; the quartermaster sells six things; the
XP bar reads `0/0` at level 15 (`E/m21.jpg`). Move: a second
merchant tier in each realm and drops worth selling.

**M6 Core loop, 6.** Saw: quest, fight, level, new place works end to
end in the bot run (L5 at 225 s). Move: make the first 15 minutes end
on the horse (see M8) so the loop pays something you can feel.

**M7 Combat is fun, 5.** Saw: the Lodge Rifle one-shots wolves with a
bolt cycle, a casing and a number, which feels right. Then: the bolt
handle is a black ball the size of a fist that fills the lower right
of the sights (`E/r2i/15-camp-16.jpg`); Holt's Lever Rifle in the
sights is a yellow block and a black rod that hide the target
(`R/06-lever-sights.jpg`); legends and bosses take 60+ rifle shots.
Move: shrink the bolt knob to true size and drop the lever rifle's
receiver below the sight line so the target shows above it.

**M8 Movement and mounts, 5.** Saw: walk, run, jump; H calls the
horse, G cycles walk, trot, gallop (`E/m10a.jpg`, `E/m10b.jpg`). Mount
and dismount are an instant snap; walking into a giant trunk pins you
with the camera in the bark (`E/m03b.jpg`). Move: a half-second
mount animation and a slide along trunks instead of a stop.

**M9 Camera controls, 5.** Saw: right click toggles the sights, good
for a trackpad. The third-person camera goes inside fir branches
(`E/r2i/03-run-01.jpg`), roots (`E/r2i/12-heartchamber-1.jpg`) and
leaves at the lodge (`E/r2i/07-lodge-arrive.jpg`), and when galloping
(`E/m10b.jpg`). Move: fade or push in past foliage and roots, as the
camera already does for walls.

**M10 Audio, ?.** Not heard. The code has a procedural score with
states by place, creature, gun, door and riding sounds and a mix
table (`src/audio/`, 5.4 k lines, no sample files). Move: a person
listens for an hour with headphones.

**M11 World systems and return, 4.** Saw: quest steps survive a reload,
but Continue always puts the player at the level-1 spawn on the South
Track, not where they saved: I saved at the lodge on step 2 and came
back at (2, 18, 226) (`E/r2i/17-continued.jpg`). Rain and mist exist;
respawn takes you to the last settlement. Move: spawn at the saved
settlement (`safeLoc`) on Continue.

**M12 Verdict, another zone, 5.** I would ride the zipline and the
canoe again; I would not choose to fight another sponge boss through
these sights. Move: the fix-first list below.

### A Animated and detailed

**A1 Main character model, 5.** Saw: hood, cape, leather jerkin,
quiver; the face is smooth and plastic with painted eyes
(`E/m19a.jpg`), and NPCs wear the same green hood. Move: a distinct
colour and gear for the hero only, and a skin with some roughness.

**A2 Main character motion, 5.** Saw: walk and run cycles with real
leg phases and a trailing cape (`E/m19w.jpg`, `E/m19r.jpg`); in the
run both forearms sit straight out in front; mount is a snap. Move:
an arm swing in the run and a mount clip.

**A3 Combat animations, 5.** Saw: recoil, bolt cycle, reload roll of
the rifle, bow draw. The gloves are blocky boxes, the sleeve a big
canvas tube (`E/r2i/06-f-12.jpg`), and the Starstring draw hand fills
the top left on release (`E/m22.jpg`). Move: rounder hands and a
slimmer sleeve; keep the draw hand off the camera.

**A4 Enemy models, 4.** Saw: the wolf is fair fur from the side
(`E/m14-wolf-run.jpg`); Whitemuzzle from the front is a wall of grey
paper strips (`R/04-whitemuzzle-at-spawn.jpg`); poachers are faceted
low-poly bodies with glowing eyes and an orange mask
(`R/07-poacher-run.jpg`); the automaton is a black box man
(`E/m11.jpg`). Move: rebuild the human enemy on the hero's body with
a poacher outfit; replace the strip fur on legends.

**A5 Enemy animations, 5.** Saw: the wolf gallop extends and gathers
well; the wolf lunge reads (`E/m14-wolf-atk.jpg`). The poacher runs
with his rifle held straight up in front, arms locked, like a
flag-bearer (`R/07-poacher-run.jpg`). Move: carry the rifle at the
hip, muzzle forward, swinging with the stride.

**A6 NPC models, 4.** Saw: townsfolk have mannequin faces and hair
cards (`E/m11.jpg`); the warden and others share the hero's green
hood (`E/r2i/07-near-warden.jpg`). Move: three outfits and three
hair colours per settlement; no green hood except the hero.

**A7 NPC animations, 4.** Saw: people walk rounds; Maren walked away
with her back to me while I was her quest target, and nobody turned
or gestured while talking (`E/m08.jpg`). Move: stop and face the
player on E; one talk gesture loop.

**A8 Mounts and creatures, 5.** Saw: a rideable horse, elk and ram
with a readable gait; the horse is glossy and toy-like up close
(`E/r2i/10-off-03.jpg`). Move: matte coat with a mane card, and real
hoof planting on slopes.

### U UI and HUD

**U1 Title screen, 7.** Saw: a slow, live view of the lodge and lake,
a good serif title, "Continue" only once a save exists
(`R/01-title.jpg`). The haze turns the frame beige. Move: a clearer
morning for the title shot.

**U2 Loading screen, 7.** Saw: the live title scene with named stages
("Waking the forest", "Hollowing the Heartpine") and a tip, about 6 s
to "New Journey" (`E/m01.jpg`). Move: a progress percentage.

**U3 HUD minimal, 6.** Saw: health only in a fight, small minimap and
tracker. The Hunters' Horn panel sits on the left from the first
second and never goes (`E/r2i/02-new-04.jpg`); a hint box and a
prompt show together (`E/r2i/07-near-warden.jpg`). Move: fade the
Horn, show one prompt at a time.

**U4 HUD on the phone, 7 (emulated).** Saw: portrait and landscape
both clean, touch buttons grouped, menus re-flow to full screen
(`E/m18p.jpg`, `E/m18l.jpg`); the map clips its region labels at the
edge in portrait. Move: keep map labels inside the frame.

**U5 HUD on desktop, 7.** Saw: one gold-on-dark style, level diamond,
health, weapon slots, ammo, boss bar (`E/r2i/20-boss-14.jpg`). Move:
fix the stacked hints (U11) and the Horn (U3).

**U6 Minimap, 7.** Saw: north ring, roads, a dashed route line,
quest diamond and zone band under it. In the crown the minimap's
layer label is cut ("rtwood", `E/media/combat/
the-hollow-king-d.jpg`). Move: clip labels to the ring.

**U8 Character and inventory, 6.** Saw: a clean bag with inspect and a
loadout tab (`E/r2i/04-bag.jpg`); 40 slots, nearly empty; no view of
the hero or their gear. Move: show the hero and equipped charms on
the bag page.

**U9 Quest HUD and log, 7.** Saw: the tracker always names the next
step; the journal lists steps, giver and rewards (`E/r2i/
04-journal.jpg`). Move: a map button on each journal step.

**U10 Chat and shop UI, 6.** Saw: the shop is clear
(`E/r2i/09-1.jpg`). The dialogue box changes position line to line
(left, centre, right) and says "TAP" on desktop (`E/m08.jpg`). Move:
one fixed dialogue box, "E" on desktop.

**U11 Hints once, no dev chrome, 6.** Saw: no dev chrome; hints are
long sentences ("to dodge the way you are moving (back with no key
held); a lunge passes through you", `E/r2i/03-jump-04.jpg`) and the
"E to use what is in front of you" hint sits on top of "E Talk to
Aldo". Move: hints of six words or fewer, never with a prompt.

### P Polished, no slop

**P1 No placeholder, 4.** Saw: the sawmill blade is a flat black disc
(`R/08-sawmill-black-blade.jpg`), the camp tents are two flat planes
and the palisade black cones (`E/m12-1.jpg`), the Heartwood has
faceted low-poly orange spheres (`R/10-heartwood-sphere.jpg`), the
Moonwell is a flat cyan disc (`E/m12-2.jpg`), signposts are blank
boards (`E/r2i/02-new-04.jpg`). Move: those five props, rebuilt.

**P2 No slop, 5.** Saw: the writing is specific and good; the props
above sit flat-shaded inside a photo-textured forest. Move: as P1.

**P3 Every seen square metre polished, 4.** Saw: a bare white slab in
the Heartchamber (`E/r2i/12-heartchamber-1.jpg`), crystals floating
off the floor in Glimmerdeep (`E/m12-1.jpg`), the camera in foliage
(M9). Move: a walk of each settlement with the camera at the
player's eye, fixing what shows.

**P4 Physics works, 6.** Saw: roads and realms snag-free (W10); the
canoe passes through the weir; the third-person camera passes through
trees; running into a big trunk pins the player (`E/m03b.jpg`). Move:
as W10 and M9.

**P5 Stability, 7.** Saw: no uncaught page errors in about two hours
of sessions; every new game logs three
`computeBoundingSphere(): Computed radius is NaN` errors on a skinned
mesh with `aRest` and `aGlow` attributes, and 37 `toNonIndexed`
warnings (`E/vite.log`). Move: find the mesh with NaN positions.

**P6 Frame rate, ?.** Headless Chrome runs at its 60 fps cap. The
renderer reported 53 to 522 draw calls and 0.12 to 2.07 M triangles
across 16 places; the sawmill (522 calls, 2.07 M tris) and Ashcloak
Camp (424, 1.9 M) are the heaviest (`E/visit12.log`). Move: a real
phone and a real Mac.

**P7 Sanity check of done, 4.** Saw: four things a player meets that
are not done: Continue ignores where you were (M11), a story boss can
be fought out of order and does not fight back (W5), the lever rifle
sights hide the target (M7), and a legend waits at the spawn (W1).
The bot also stuck at the lookout's first landing (W9). Move: fix
those four, then run the bot from `?new` to the ending.

## Top ten gaps

Ranked by how much they keep it from feeling like a finished game.

1. The first minute: Old Whitemuzzle's pack beside the spawn track
   kills a new player who stops to read (W1, M2).
2. Human enemies and townsfolk are low-poly mannequins, and poachers
   run holding their rifles straight up (A4, A5, A6).
3. First-person sights: a fist-sized bolt ball, a lever rifle whose
   receiver hides the target, blocky gloves (M7, A3).
4. Continue spawns you at the level-1 start, wherever you saved
   (M11, P7).
5. Bosses are health sponges with plain bodies; Vane can be met early
   and stands still (W5).
6. The camera lives inside trees, roots and leaves in third person
   and on horseback (M9, P3, P4).
7. Placeholder props in places players stop: black saw disc, plane
   tents, faceted spheres, cyan disc pool, blank signs (P1).
8. Silverbough and the Market Hall are empty stages: no people, few
   props, flat grey sky (G2, G3, M1).
9. Talking has no framing: no facing, no gesture, a box that jumps
   around, E picks the wrong person (W3, A7, U10, M4).
10. The Hunters' Horn panel and stacked hints clutter the screen from
    the first second (U3, U11, W11).

## Fix first

The five to do tonight.

1. Move the Wolfden legend and its pack 150 m off the South Track (or
   gate it behind the lodge quest), and keep only one or two plain
   wolves in the first 100 m.
2. Spawn on Continue at the saved settlement (`safeLoc`), not at
   `loc('start')`.
3. Lever rifle sights: lower the receiver so the target shows above
   the post; shrink the Lodge Rifle's bolt knob to real size.
4. Third-person camera: pull in or fade past foliage and roots, as it
   already does for walls.
5. Replace the black saw disc, the flat tents and the faceted orange
   spheres; fade the Horn panel after 10 s.

## Best five

At or near the bar; do not break these.

1. The zone map: realm tabs, fog of discovery, route line, legend and
   zoom (U7, `R/02-map.jpg`).
2. The zipline from the Cinder Lookout over the canopy to the sawmill
   (`R/03-zipline.jpg`, `E/m16-zip.jpg`).
3. Forest light: low sun through the trunks, mist layers, lit lodge
   windows (G1, G3, `E/r2i/02-new-04.jpg`).
4. Built-ness: zero snags on every road and every realm route, and
   every ride end and respawn on open ground (W10, `E/snag.log`).
5. The phone layouts: both portrait and landscape re-flow every
   panel cleanly (U4, emulated, `E/m18p.jpg`, `E/m18l.jpg`).

Also good: the Hollow Lodge hub, the hunting board, the wolf gallop,
and the Horn calls as an MMO idea (once the panel calms down).

## Anything broken

1. **Continue loses your place.** `?new`, talk to Maren Holt until the
   step reads "Go down to the Stillwater dock", wait 5 s, open `/`,
   click Continue. The quest step is kept, but the hunter stands at
   the South Track spawn (2, 18, 226), 171 m from the lodge. In code
   `main.ts` always teleports to `at` or `loc('start')`. Also 50 XP
   added 5 s before leaving was gone after Continue (it may not mark
   the save dirty; added through `addXp(..., 'debug')`, so treat as
   unconfirmed). Evidence `E/r2i/17-*.jpg`.
2. **A legend at the spawn.** `?new`, walk north 40 m on the South
   Track: `sw_wolf` x4 within 50 m including one at 715 health (Old
   Whitemuzzle, level 3). Standing still: dead inside a minute; at
   full fight with the Lodge Rifle: dead with him at 40 %. Evidence
   `E/m05.jpg`, `E/m06.jpg`, `E/r2i/04-*.jpg`.
3. **You can die in a menu.** The map, bag and journal do not pause;
   health fell 100, 20, 10, 0 across three panels in step 2 and the
   respawn happened behind the journal (`E/r2i/04-*.jpg`). If that is
   the MMO rule, enemies should not start a fight while a panel is
   open.
4. **Death screen.** On death the screen fades to black but enemy
   nameplates and the HUD stay on top, with no message, for about
   4 s (`R/05-death-black.jpg`).
5. **Boss out of order.** `?new&all&lvl=7&skip=mq1_tracks,mq2_tanner,
   mq3_barrow`, teleport to (-150, 103.5, -141), the lookout top:
   Garrick Vane shows his boss bar, takes damage (5200 to 3742 in
   30 s) and never attacks (`E/m20.jpg`). Skipping is a test route, but
   a player can climb the lookout before the quest asks.
6. **Canoe through the weir.** Ride the Alder Canoe from the
   watermill: at Castor Weir the canoe and hunter pass through the
   log pile (`R/12-canoe-through-weir.jpg`, `E/m16-canoe.jpg`).
7. **Bot stuck.** `PH_PORT=<p> scripts/bot.sh out.jpg "new&ui=desktop"
   1280 800 1 24 15000`: the log ends `STUCK mq4_lookout:l1` at 228 s;
   it stood on the first landing to the end (`E/bot-new.log`). Could
   be the bot, not the game; worth a look.
8. **Console.** Every load: 3 x `THREE.BufferGeometry.
   computeBoundingSphere(): Computed radius is NaN` on a 6712-vertex
   skinned geometry with `aRest`, `aGlow` (`E/vite.log`).
9. **Floating crystals.** Glimmerdeep: several crystal clusters hang
   in the air above the floor (`E/r2i/12-glimmer-0.jpg`).

No falls through the world: the snag bot's 19 "fall" events were
drops off real ledges of 2 to 19 m on random lines.

## What I could not judge, and why

- **Audio (M10):** no sound in this harness; judged from code only.
- **Frame rate (P6):** headless Chrome is capped at 60 fps and has no
  real GPU budget; only renderer counts were read.
- **Feel of aim on a trackpad:** I drove aim with `rig.yaw` and
  `input.setButton`, not fingers. Toggle aim exists and works; the
  speed and aim help were not felt.
- **Phones:** emulated only (no touch hardware, `tier=phone` forced).
- **Real pacing of the first 15 minutes:** the bot travels by
  teleport; my own walks were short. The bot's times (main quest 1 in
  32 s, level 5 at 225 s) are a floor, not a person's pace.
- **Full boss fights:** I fought Whitemuzzle to my death and Vane and
  Old Greybark for 30 to 40 s each; I did not finish the Hollow King,
  the Taproot Engine or the Tarnmother.
- **Rain and mist live:** seen only in the team's camera set
  (`E/media/features/rain-d.jpg`), not waited for in play.
