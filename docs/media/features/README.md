# Features

One showcase per system: weather, light, the rides between the realms, doors, collectibles, quests, happenings, levels, death and the ending.

Re-shoot: `node tools/media/shoot.mjs features/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The dawn mist](#the-dawn-mist)
- [The same view, the mist burnt off](#the-same-view-the-mist-burnt-off)
- [A passing shower](#a-passing-shower)
- [The lodge horse](#the-lodge-horse)
- [The Whisper Lift](#the-whisper-lift)
- [The Glimmerdeep Line](#the-glimmerdeep-line)
- [The Alder Canoe](#the-alder-canoe)
- [The Fire-Line zipline](#the-fire-line-zipline)
- [The Deep Lift](#the-deep-lift)
- [The Crown Gate](#the-crown-gate)
- [A collectible: a journal page](#a-collectible-a-journal-page)
- [A collectible: a rune-stone](#a-collectible-a-rune-stone)
- [A collectible: a songleaf](#a-collectible-a-songleaf)
- [A happening: the howl at the dock](#a-happening-the-howl-at-the-dock)
- [Swimming the Stillwater](#swimming-the-stillwater)
- [Falling](#falling)
- [The map of the mines](#the-map-of-the-mines)
- [The map of Silverbough](#the-map-of-silverbough)
- [The loadout](#the-loadout)
- [The ending](#the-ending)
- [A new weapon](#a-new-weapon)

## The dawn mist

<a href="dawn-mist-p.jpg"><img src="dawn-mist-p.jpg" height="180" alt="The dawn mist, portrait 402x874"></a> <a href="dawn-mist-l.jpg"><img src="dawn-mist-l.jpg" height="180" alt="The dawn mist, landscape 874x402"></a> <a href="dawn-mist-d.jpg"><img src="dawn-mist-d.jpg" height="180" alt="The dawn mist, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The South Track at the start of a session in the dawn mist: the far trunks fade to grey and the light comes through in soft shafts.
- **Where:** The South Track (2, 236), looking north; the mist burns off over the first two and a half minutes of any session.
- **Why:** The forest wakes as the hunter walks in (the dawn mist in src/main.ts).

## The same view, the mist burnt off

<a href="clear-morning-p.jpg"><img src="clear-morning-p.jpg" height="180" alt="The same view, the mist burnt off, portrait 402x874"></a> <a href="clear-morning-l.jpg"><img src="clear-morning-l.jpg" height="180" alt="The same view, the mist burnt off, landscape 874x402"></a> <a href="clear-morning-d.jpg"><img src="clear-morning-d.jpg" height="180" alt="The same view, the mist burnt off, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The same view once the mist has burnt off: the far trunks sharp, low sun shafts through the canopy and on the track.
- **Where:** The South Track (2, 236).
- **Why:** There is no day cycle: one low morning sun stands all day (SUN_DIR in src/core/gfx.ts), so mist and rain are what change the light.

## A passing shower

<a href="rain-p.jpg"><img src="rain-p.jpg" height="180" alt="A passing shower, portrait 402x874"></a> <a href="rain-l.jpg"><img src="rain-l.jpg" height="180" alt="A passing shower, landscape 874x402"></a> <a href="rain-d.jpg"><img src="rain-d.jpg" height="180" alt="A passing shower, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The same view in a passing shower: the light goes flat and grey, the sun shafts are gone and the far trees fade. Weak: the rain streaks themselves barely show at phone size.
- **Where:** The South Track (2, 236); showers pass over now and then.
- **Why:** Rain is the game's weather; it comes and goes on its own (src/main.ts; ?rain starts it at once).

## The lodge horse

<a href="the-lodge-horse-p.jpg"><img src="the-lodge-horse-p.jpg" height="180" alt="The lodge horse, portrait 402x874"></a> <a href="the-lodge-horse-l.jpg"><img src="the-lodge-horse-l.jpg" height="180" alt="The lodge horse, landscape 874x402"></a> <a href="the-lodge-horse-d.jpg"><img src="the-lodge-horse-d.jpg" height="180" alt="The lodge horse, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter on the lodge horse trotting down the Birch Run toward the footbridge, a lamp post by the water. Weak: a giant pine's trunk takes the right third.
- **Where:** The Birch Run (3, 196). Staged: the horse called and mounted by script.
- **Why:** Horses, elk and rams carry the hunter faster than a walk (src/game/mount.ts; the stable at Hollow Lodge).

## The Whisper Lift

<a href="the-whisper-lift-p.jpg"><img src="the-whisper-lift-p.jpg" height="180" alt="The Whisper Lift, portrait 402x874"></a> <a href="the-whisper-lift-l.jpg"><img src="the-whisper-lift-l.jpg" height="180" alt="The Whisper Lift, landscape 874x402"></a> <a href="the-whisper-lift-d.jpg"><img src="the-whisper-lift-d.jpg" height="180" alt="The Whisper Lift, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter in the Whisper Lift's open cage near the top, lanterns at its corners, the trunks of the giants around it.
- **Where:** The Whisper Lift, from the forest floor (62, -48) up to Whisper Landing.
- **Why:** The way up to the elven city: the realms are joined by rides, not loading screens (whisper_lift in src/game/data/rides.ts).

## The Glimmerdeep Line

<a href="the-glimmerdeep-line-p.jpg"><img src="the-glimmerdeep-line-p.jpg" height="180" alt="The Glimmerdeep Line, portrait 402x874"></a> <a href="the-glimmerdeep-line-l.jpg"><img src="the-glimmerdeep-line-l.jpg" height="180" alt="The Glimmerdeep Line, landscape 874x402"></a> <a href="the-glimmerdeep-line-d.jpg"><img src="the-glimmerdeep-line-d.jpg" height="180" alt="The Glimmerdeep Line, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter in a rusty mine cart in the dark of the Glimmerdeep Line. Weak: the tunnel is near black and only the cart reads.
- **Where:** From Cobbleworth Station to Glimmerdeep, Brakkenhold.
- **Why:** The cart line joins the hold to the crystal cavern (cart_glimmer in src/game/data/rides.ts).

## The Alder Canoe

<a href="the-alder-canoe-p.jpg"><img src="the-alder-canoe-p.jpg" height="180" alt="The Alder Canoe, portrait 402x874"></a> <a href="the-alder-canoe-l.jpg"><img src="the-alder-canoe-l.jpg" height="180" alt="The Alder Canoe, landscape 874x402"></a> <a href="the-alder-canoe-d.jpg"><img src="the-alder-canoe-d.jpg" height="180" alt="The Alder Canoe, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter paddling the Alder Canoe down the river between wooded banks.
- **Where:** The canoe run from Alder Watermill to the Old Bridge.
- **Why:** Rivers are a way across (canoe_run in src/game/data/rides.ts).

## The Fire-Line zipline

<a href="the-fire-line-p.jpg"><img src="the-fire-line-p.jpg" height="180" alt="The Fire-Line zipline, portrait 402x874"></a> <a href="the-fire-line-l.jpg"><img src="the-fire-line-l.jpg" height="180" alt="The Fire-Line zipline, landscape 874x402"></a> <a href="the-fire-line-d.jpg"><img src="the-fire-line-d.jpg" height="180" alt="The Fire-Line zipline, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter hanging from the Fire-Line zipline, sliding down from Cinder Lookout through the pines.
- **Where:** From the lookout's top landing down to Barrow Sawmill.
- **Why:** The fast way down after the climb (zip_crag in src/game/data/rides.ts).

## The Deep Lift

<a href="the-deep-lift-p.jpg"><img src="the-deep-lift-p.jpg" height="180" alt="The Deep Lift, portrait 402x874"></a> <a href="the-deep-lift-l.jpg"><img src="the-deep-lift-l.jpg" height="180" alt="The Deep Lift, landscape 874x402"></a> <a href="the-deep-lift-d.jpg"><img src="the-deep-lift-d.jpg" height="180" alt="The Deep Lift, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Deep Lift's cage dropping through the First Gallery's timber shaft, lamps on the stone.
- **Where:** From the Deep Lift Head down to the lost deep mine.
- **Why:** The lost mine is below the hold (deep_lift in src/game/data/rides.ts).

## The Crown Gate

<a href="the-crown-gate-p.jpg"><img src="the-crown-gate-p.jpg" height="180" alt="The Crown Gate, portrait 402x874"></a> <a href="the-crown-gate-l.jpg"><img src="the-crown-gate-l.jpg" height="180" alt="The Crown Gate, landscape 874x402"></a> <a href="the-crown-gate-d.jpg"><img src="the-crown-gate-d.jpg" height="180" alt="The Crown Gate, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Crown Gate: a carved arch in the Heartpine's trunk with a ring of light in its door, and the prompt "Enter the Heartpine".
- **Where:** The Crown Gate on the Heartpine, Silverbough (y 166).
- **Why:** Doors join the realms; the Heartwood opens late in the story (src/world/doors.ts).

## A collectible: a journal page

<a href="a-journal-page-p.jpg"><img src="a-journal-page-p.jpg" height="180" alt="A collectible: a journal page, portrait 402x874"></a> <a href="a-journal-page-l.jpg"><img src="a-journal-page-l.jpg" height="180" alt="A collectible: a journal page, landscape 874x402"></a> <a href="a-journal-page-d.jpg"><img src="a-journal-page-d.jpg" height="180" alt="A collectible: a journal page, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Off the end of Stillwater Dock: the hunter wading in the water beside the boardwalk, where journal page 2 lies, and the prompt "Pick up Journal, page 2". Weak: the page sits in the water past the dock's end, so the hunter has to wade to it.
- **Where:** Stillwater Dock (-66, 146); eight journal pages across the forest floor.
- **Why:** Lore sets of eight, one per realm, each with a charm for finishing it (COLLECTIBLES in src/game/data/collectibles.ts).

## A collectible: a rune-stone

<a href="a-rune-stone-p.jpg"><img src="a-rune-stone-p.jpg" height="180" alt="A collectible: a rune-stone, portrait 402x874"></a> <a href="a-rune-stone-l.jpg"><img src="a-rune-stone-l.jpg" height="180" alt="A collectible: a rune-stone, landscape 874x402"></a> <a href="a-rune-stone-d.jpg"><img src="a-rune-stone-d.jpg" height="180" alt="A collectible: a rune-stone, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** In the Market Hall, the Rune-Stone of the Market's name and the prompt "Pick up Rune-Stone of the Market".
- **Where:** The Market Hall, Brakkenhold; eight stones in the hold.
- **Why:** The hold's founding records (COLLECTIBLES, set runes).

## A collectible: a songleaf

<a href="a-songleaf-p.jpg"><img src="a-songleaf-p.jpg" height="180" alt="A collectible: a songleaf, portrait 402x874"></a> <a href="a-songleaf-l.jpg"><img src="a-songleaf-l.jpg" height="180" alt="A collectible: a songleaf, landscape 874x402"></a> <a href="a-songleaf-d.jpg"><img src="a-songleaf-d.jpg" height="180" alt="A collectible: a songleaf, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** On Dawnward Bridge, the Songleaf of Crossing and the prompt "Pick up Songleaf of Crossing".
- **Where:** Dawnward Bridge, Silverbough; eight songleaves in the city.
- **Why:** The elves' songs, one leaf at a time (COLLECTIBLES, set songleaves).

## A happening: the howl at the dock

<a href="a-happening-p.jpg"><img src="a-happening-p.jpg" height="180" alt="A happening: the howl at the dock, portrait 402x874"></a> <a href="a-happening-l.jpg"><img src="a-happening-l.jpg" height="180" alt="A happening: the howl at the dock, landscape 874x402"></a> <a href="a-happening-d.jpg"><img src="a-happening-d.jpg" height="180" alt="A happening: the howl at the dock, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A happening under way by the hunting board: the tracker on the right reads "Happening: Howl over Stillwater, Wave 1 of 3", the hunters' horn calls on the left in portrait, and Abel Thorn the woodcutter stands by. Weak: the "Howl over Stillwater" banner is not up at this moment (it shows in the clip the-howl-at-the-dock), and the board's post crowds the frame.
- **Where:** Between Hollow Lodge and Stillwater Dock (-58, 126); happenings start on their own near the hunter. Staged: started by script.
- **Why:** The forest does not wait for the hunter: timed events with waves and rewards (src/game/happenings.ts; HAPPENINGS in src/game/data/quests.ts).

## Swimming the Stillwater

<a href="swimming-p.jpg"><img src="swimming-p.jpg" height="180" alt="Swimming the Stillwater, portrait 402x874"></a> <a href="swimming-l.jpg"><img src="swimming-l.jpg" height="180" alt="Swimming the Stillwater, landscape 874x402"></a> <a href="swimming-d.jpg"><img src="swimming-d.jpg" height="180" alt="Swimming the Stillwater, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter swimming in the Stillwater, head, shoulders and bow above the dark water, the far bank's grass in the sun. Weak: the body is lost under the surface.
- **Where:** The Stillwater (-82, 158), the pond under Hollow Lodge, looking south-west away from the sun. Staged: put in deep water, a few strokes forward.
- **Why:** Deep water is swum, not waded: past 1.3 m the hunter floats and strokes, and cannot sprint or crouch (MOVE.swimDepth in src/game/controller.ts).

## Falling

<a href="death-p.jpg"><img src="death-p.jpg" height="180" alt="Falling, portrait 402x874"></a> <a href="death-l.jpg"><img src="death-l.jpg" height="180" alt="Falling, landscape 874x402"></a> <a href="death-d.jpg"><img src="death-d.jpg" height="180" alt="Falling, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter felled by an Ashridge Bear: health at 0, the world darkened, the bear a shadow over him, before the respawn.
- **Where:** Elk Meadow. Staged: the bear spawned and the blow dealt by script.
- **Why:** Death is short: the hunter wakes at the last safe place 3.5 s later (RESPAWN_DELAY in src/game/director.ts).

## The map of the mines

<a href="the-mines-map-p.jpg"><img src="the-mines-map-p.jpg" height="180" alt="The map of the mines, portrait 402x874"></a> <a href="the-mines-map-l.jpg"><img src="the-mines-map-l.jpg" height="180" alt="The map of the mines, landscape 874x402"></a> <a href="the-mines-map-d.jpg"><img src="the-mines-map-d.jpg" height="180" alt="The map of the mines, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The mines map: Brakkenhold's halls, Glimmerdeep, the Undertarn, the Foundry, the Deep Lift Head and the tunnels between them, the hunter in the Market Hall.
- **Where:** The map button, in Brakkenhold.
- **Why:** Each realm has its own map; the tab follows the hunter (MapPane in src/ui/panels.ts).

## The map of Silverbough

<a href="the-canopy-map-p.jpg"><img src="the-canopy-map-p.jpg" height="180" alt="The map of Silverbough, portrait 402x874"></a> <a href="the-canopy-map-l.jpg"><img src="the-canopy-map-l.jpg" height="180" alt="The map of Silverbough, landscape 874x402"></a> <a href="the-canopy-map-d.jpg"><img src="the-canopy-map-d.jpg" height="180" alt="The map of Silverbough, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The canopy map: Silverbough's ring of decks and bridges round the Heartpine, the plaza, the Moonwell, the Leaf Archive and the lift top.
- **Where:** The map button, in the crowns.
- **Why:** MapPane in src/ui/panels.ts.

## The loadout

<a href="loadout-p.jpg"><img src="loadout-p.jpg" height="180" alt="The loadout, portrait 402x874"></a> <a href="loadout-l.jpg"><img src="loadout-l.jpg" height="180" alt="The loadout, landscape 874x402"></a> <a href="loadout-d.jpg"><img src="loadout-d.jpg" height="180" alt="The loadout, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The loadout at level 12: the four quick slots (Lodge Rifle, Marshal's Six, Ashwood Hunting Bow, Holt's Lever Rifle), three empty charm slots and the arsenal of nine weapons, coloured by rarity.
- **Where:** The bag, Loadout tab.
- **Why:** Four weapons ride in the quick bar; charms add small edges (src/ui/panels.ts).

## The ending

<a href="the-ending-p.jpg"><img src="the-ending-p.jpg" height="180" alt="The ending, portrait 402x874"></a> <a href="the-ending-l.jpg"><img src="the-ending-l.jpg" height="180" alt="The ending, landscape 874x402"></a> <a href="the-ending-d.jpg"><img src="the-ending-d.jpg" height="180" alt="The ending, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The ending card over the crown: "The Hollow King is fallen", "The Heartpine Wakes", the forest's fate in two lines, the hunter's level, tales finished and legends still roaming, and "Keep wandering".
- **Where:** Crown of the Heartpine, the moment main quest "The Hollow King" completes. Staged: the quest finished by script.
- **Why:** The story ends but the zone is handed back to keep wandering (src/ui/ending.ts; the 5.2 s breath in src/main.ts).

## A new weapon

<a href="a-new-weapon-p.jpg"><img src="a-new-weapon-p.jpg" height="180" alt="A new weapon, portrait 402x874"></a> <a href="a-new-weapon-l.jpg"><img src="a-new-weapon-l.jpg" height="180" alt="A new weapon, landscape 874x402"></a> <a href="a-new-weapon-d.jpg"><img src="a-new-weapon-d.jpg" height="180" alt="A new weapon, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Vane's Windlass Crossbow just won: the "New weapon: Vane's Windlass Crossbow" line on the left and the crossbow raised in first person at the lodge, Mira Quell the stable hand and Maren Holt ahead.
- **Where:** After beating Garrick Vane; staged at Hollow Lodge.
- **Why:** Weapons are story rewards, one per chapter (WEAPONS in src/game/data/weapons.ts).
