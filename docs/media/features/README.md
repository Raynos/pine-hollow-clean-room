# Features

One showcase per system: weather, light, the rides between the realms, doors, collectibles, quests, happenings, levels, death and the ending.

Re-shoot: `node tools/media/shoot.mjs features/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The dawn mist](#the-dawn-mist)
- [The same view, the mist burnt off](#the-same-view-the-mist-burnt-off)
- [A passing shower](#a-passing-shower)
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
- [Falling](#falling)
- [The map of the mines](#the-map-of-the-mines)
- [The map of Silverbough](#the-map-of-silverbough)
- [The loadout](#the-loadout)
- [The ending](#the-ending)
- [A new weapon](#a-new-weapon)

## The dawn mist

![The dawn mist, portrait 402x874](dawn-mist-p.jpg) ![The dawn mist, landscape 874x402](dawn-mist-l.jpg)

(portrait 402x874; landscape 874x402)

- **What:** The South Track at the start of a session in the dawn mist: the far trunks fade to grey and the light comes through in soft shafts.
- **Where:** The South Track (2, 236), looking north; the mist burns off over the first two and a half minutes of any session.
- **Why:** The forest wakes as the hunter walks in (the dawn mist in src/main.ts).

## The same view, the mist burnt off

![The same view, the mist burnt off, portrait 402x874](clear-morning-p.jpg) ![The same view, the mist burnt off, landscape 874x402](clear-morning-l.jpg)

(portrait 402x874; landscape 874x402)

- **What:** The same view once the mist has burnt off: the far trunks sharp, low sun shafts through the canopy and on the track.
- **Where:** The South Track (2, 236).
- **Why:** There is no day cycle: one low morning sun stands all day (SUN_DIR in src/core/gfx.ts), so mist and rain are what change the light.

## A passing shower

![A passing shower, portrait 402x874](rain-p.jpg) ![A passing shower, landscape 874x402](rain-l.jpg)

(portrait 402x874; landscape 874x402)

- **What:** The same view in a passing shower: the light goes flat and grey, the sun shafts are gone and the far trees fade. Weak: the rain streaks themselves barely show at phone size.
- **Where:** The South Track (2, 236); showers pass over now and then.
- **Why:** Rain is the game's weather; it comes and goes on its own (src/main.ts; ?rain starts it at once).

## The Whisper Lift

![The Whisper Lift](the-whisper-lift.jpg)

- **What:** The hunter in the Whisper Lift's open cage near the top, lanterns at its corners, the trunks of the giants around it.
- **Where:** The Whisper Lift, from the forest floor (62, -48) up to Whisper Landing.
- **Why:** The way up to the elven city: the realms are joined by rides, not loading screens (whisper_lift in src/game/data/rides.ts).

## The Glimmerdeep Line

![The Glimmerdeep Line](the-glimmerdeep-line.jpg)

- **What:** The hunter in a rusty mine cart in the dark of the Glimmerdeep Line. Weak: the tunnel is near black and only the cart reads.
- **Where:** From Cobbleworth Station to Glimmerdeep, Brakkenhold.
- **Why:** The cart line joins the hold to the crystal cavern (cart_glimmer in src/game/data/rides.ts).

## The Alder Canoe

![The Alder Canoe](the-alder-canoe.jpg)

- **What:** The hunter paddling the Alder Canoe down the river between wooded banks.
- **Where:** The canoe run from Alder Watermill to the Old Bridge.
- **Why:** Rivers are a way across (canoe_run in src/game/data/rides.ts).

## The Fire-Line zipline

![The Fire-Line zipline](the-fire-line.jpg)

- **What:** The hunter hanging from the Fire-Line zipline, sliding down from Cinder Lookout through the pines.
- **Where:** From the lookout's top landing down to Barrow Sawmill.
- **Why:** The fast way down after the climb (zip_crag in src/game/data/rides.ts).

## The Deep Lift

![The Deep Lift](the-deep-lift.jpg)

- **What:** The Deep Lift's cage dropping through the First Gallery's timber shaft, lamps on the stone.
- **Where:** From the Deep Lift Head down to the lost deep mine.
- **Why:** The lost mine is below the hold (deep_lift in src/game/data/rides.ts).

## The Crown Gate

![The Crown Gate](the-crown-gate.jpg)

- **What:** The Crown Gate: a carved arch in the Heartpine's trunk with a ring of light in its door, and the prompt "Enter the Heartpine".
- **Where:** The Crown Gate on the Heartpine, Silverbough (y 166).
- **Why:** Doors join the realms; the Heartwood opens late in the story (src/world/doors.ts).

## A collectible: a journal page

![A collectible: a journal page](a-journal-page.jpg)

- **What:** On Stillwater Dock, the prompt "Pick up Journal, page 2" by the boardwalk.
- **Where:** Stillwater Dock; eight journal pages across the forest floor.
- **Why:** Three sets of eight, one per realm, each with a charm for finishing it (COLLECTIBLES in src/game/data/collectibles.ts).

## A collectible: a rune-stone

![A collectible: a rune-stone](a-rune-stone.jpg)

- **What:** In the Market Hall, the Rune-Stone of the Market's name and the prompt "Pick up Rune-Stone of the Market".
- **Where:** The Market Hall, Brakkenhold; eight stones in the hold.
- **Why:** The hold's founding records (COLLECTIBLES, set runes).

## A collectible: a songleaf

![A collectible: a songleaf](a-songleaf.jpg)

- **What:** On Dawnward Bridge, the Songleaf of Crossing and the prompt "Pick up Songleaf of Crossing".
- **Where:** Dawnward Bridge, Silverbough; eight songleaves in the city.
- **Why:** The elves' songs, one leaf at a time (COLLECTIBLES, set songleaves).

## A happening: the howl at the dock

![A happening: the howl at the dock](a-happening.jpg)

- **What:** A happening breaks out at the lodge: "Howl over Stillwater, Quest accepted" across the screen and the line "Howling on the pond! A hollowed pack is closing on the dock."
- **Where:** Hollow Lodge; happenings start on their own near the hunter. Staged: started by script.
- **Why:** The forest does not wait for the hunter: timed events with waves and rewards (src/game/happenings.ts; HAPPENINGS in src/game/data/quests.ts).

## Falling

![Falling](death.jpg)

- **What:** The hunter felled by an Ashridge Bear: health at 0, the world darkened, the bear a shadow over him, before the respawn.
- **Where:** Elk Meadow. Staged: the bear spawned and the blow dealt by script.
- **Why:** Death is short: the hunter wakes at the last safe place 3.5 s later (RESPAWN_DELAY in src/game/director.ts).

## The map of the mines

![The map of the mines](the-mines-map.jpg)

(desktop 1440x900)

- **What:** The mines map: Brakkenhold's halls, Glimmerdeep, the Undertarn, the Foundry, the Deep Lift Head and the tunnels between them, the hunter in the Market Hall.
- **Where:** The map button, in Brakkenhold.
- **Why:** Each realm has its own map; the tab follows the hunter (MapPane in src/ui/panels.ts).

## The map of Silverbough

![The map of Silverbough](the-canopy-map.jpg)

(desktop 1440x900)

- **What:** The canopy map: Silverbough's ring of decks and bridges round the Heartpine, the plaza, the Moonwell, the Leaf Archive and the lift top.
- **Where:** The map button, in the crowns.
- **Why:** MapPane in src/ui/panels.ts.

## The loadout

![The loadout](loadout.jpg)

(desktop 1440x900)

- **What:** The loadout at level 12: the four quick slots, three empty charm slots and the arsenal of seven weapons from the Ashwood Hunting Bow to the Thunderbore, coloured by rarity.
- **Where:** The bag, Loadout tab.
- **Why:** Four weapons ride in the quick bar; charms add small edges (src/ui/panels.ts).

## The ending

![The ending](the-ending.jpg)

- **What:** The ending card over the crown: "The Hollow King is fallen", "The Heartpine Wakes", the forest's fate in two lines, the hunter's level, tales finished and legends still roaming, and "Keep wandering".
- **Where:** Crown of the Heartpine, the moment main quest "The Hollow King" completes. Staged: the quest finished by script.
- **Why:** The story ends but the zone is handed back to keep wandering (src/ui/ending.ts; the 5.2 s breath in src/main.ts).

## A new weapon

![A new weapon](a-new-weapon.jpg)

- **What:** Vane's Windlass Crossbow just won: the "New weapon" line on the left and the crossbow raised in first person by the lodge.
- **Where:** After beating Garrick Vane.
- **Why:** Weapons are story rewards, one per chapter (WEAPONS in src/game/data/weapons.ts).
