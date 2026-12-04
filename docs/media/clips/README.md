# Clips

Short gameplay videos, each 10 s or less, H.264 at 30 fps with no sound, frame-stepped on a fixed clock.

Re-shoot: `node tools/media/shoot.mjs clips/` (see `../README.md`). Captions live in `tools/media/clips.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [Holt's Lever Rifle against a pack](#holts-lever-rifle-against-a-pack)
- [Garrick Vane on the lookout](#garrick-vane-on-the-lookout)
- [Up the Whisper Lift](#up-the-whisper-lift)
- [The canoe run](#the-canoe-run)
- [Down the Fire-Line](#down-the-fire-line)
- [The Glimmerdeep Line](#the-glimmerdeep-line)
- [A walk in the dawn mist](#a-walk-in-the-dawn-mist)
- [Rain on the Stillwater](#rain-on-the-stillwater)
- [The Surveyor's Carbine in Glimmerdeep](#the-surveyors-carbine-in-glimmerdeep)
- [The Thunderbore](#the-thunderbore)
- [The Starstring](#the-starstring)
- [A treant walks](#a-treant-walks)
- [The Hollow King](#the-hollow-king)
- [A word with Maren](#a-word-with-maren)
- [A happening: the howl at the dock](#a-happening-the-howl-at-the-dock)
- [Round the Heartpine](#round-the-heartpine)
- [Across Dawnward Bridge](#across-dawnward-bridge)

## Holt's Lever Rifle against a pack

[![Holt's Lever Rifle against a pack](the-lever-rifle-against-a-pack.jpg)](the-lever-rifle-against-a-pack.mp4)

Video: [the-lever-rifle-against-a-pack.mp4](the-lever-rifle-against-a-pack.mp4), 8 s, portrait 402x874, 1271 KB.

- **What:** First person behind Holt's Lever Rifle as three Hollowed Wolves run in across Elk Meadow: aimed shots, the lever worked between them, damage numbers and experience, the wolves going down.
- **Where:** Elk Meadow (-48, 33), looking west over the hunters' camp. Staged: the pack spawned, the hunter cannot die, the aim follows the next wolf by script.
- **Why:** The core loop: ranged hunting of animals that rush you (src/game/arsenal.ts; the pack brain in src/game/ai/).

## Garrick Vane on the lookout

[![Garrick Vane on the lookout](garrick-vane.jpg)](garrick-vane.mp4)

Video: [garrick-vane.mp4](garrick-vane.mp4), 9 s, portrait 402x874, 910 KB.

- **What:** The fight with Garrick Vane on the top landing of Cinder Lookout, in first person with the crossbow: his boss bar, his taunts as subtitles, his shots coming back.
- **Where:** Cinder Lookout's top landing. Staged: the chief spawned, the hunter cannot die, the aim follows him by script.
- **Why:** The first boss (bs_chief in src/game/data/enemies.ts; his phases in src/game/ai/).

## Up the Whisper Lift

[![Up the Whisper Lift](up-the-whisper-lift.jpg)](up-the-whisper-lift.mp4)

Video: [up-the-whisper-lift.mp4](up-the-whisper-lift.mp4), 10 s, portrait 402x874, 1571 KB.

- **What:** Riding the Whisper Lift from the forest floor up into the crowns, the trunks sliding past and the decks of Silverbough coming into view.
- **Where:** The Whisper Lift, from (62, -48) to Whisper Landing.
- **Why:** The realms are stacked, and the rides join them without a loading screen (whisper_lift in src/game/data/rides.ts).

## The canoe run

[![The canoe run](the-canoe-run.jpg)](the-canoe-run.mp4)

Video: [the-canoe-run.mp4](the-canoe-run.mp4), 9 s, portrait 402x874, 1591 KB.

- **What:** Paddling the Alder Canoe down the river, the banks and the pines going by.
- **Where:** The canoe run from Alder Watermill to the Old Bridge.
- **Why:** canoe_run in src/game/data/rides.ts.

## Down the Fire-Line

[![Down the Fire-Line](the-fire-line.jpg)](the-fire-line.mp4)

Video: [the-fire-line.mp4](the-fire-line.mp4), 8 s, portrait 402x874, 1847 KB.

- **What:** Sliding down the Fire-Line zipline from Cinder Lookout over the forest toward Barrow Sawmill.
- **Where:** From the lookout's top landing to the sawmill.
- **Why:** zip_crag in src/game/data/rides.ts.

## The Glimmerdeep Line

[![The Glimmerdeep Line](the-glimmerdeep-line.jpg)](the-glimmerdeep-line.mp4)

Video: [the-glimmerdeep-line.mp4](the-glimmerdeep-line.mp4), 8 s, portrait 402x874, 1366 KB.

- **What:** A mine cart run from Cobbleworth Station down the Glimmerdeep Line into the crystal cavern.
- **Where:** Cobbleworth Station to Glimmerdeep, Brakkenhold.
- **Why:** cart_glimmer in src/game/data/rides.ts.

## A walk in the dawn mist

[![A walk in the dawn mist](a-walk-in-the-dawn-mist.jpg)](a-walk-in-the-dawn-mist.mp4)

Video: [a-walk-in-the-dawn-mist.mp4](a-walk-in-the-dawn-mist.mp4), 8 s, portrait 402x874, 2005 KB.

- **What:** The hunter walking up the South Track into the forest in the dawn mist, the pines coming out of the grey.
- **Where:** The South Track from (2, 236), heading north.
- **Why:** How every session begins (the dawn mist in src/main.ts).

## Rain on the Stillwater

[![Rain on the Stillwater](rain-on-the-stillwater.jpg)](rain-on-the-stillwater.mp4)

Video: [rain-on-the-stillwater.mp4](rain-on-the-stillwater.mp4), 8 s, portrait 402x874, 217 KB.

- **What:** Amber Shore in a passing shower, the lens rising slowly over the grey water, the far shore and its giant pine lost in the wet. Weak: the rain streaks are faint at phone size; it reads mostly as flat grey light.
- **Where:** Amber Shore on the Stillwater, from (-90, 134), a boulder at the left edge.
- **Why:** Rain is the game's weather (src/main.ts).

## The Surveyor's Carbine in Glimmerdeep

[![The Surveyor's Carbine in Glimmerdeep](the-carbine-in-glimmerdeep.jpg)](the-carbine-in-glimmerdeep.mp4)

Video: [the-carbine-in-glimmerdeep.mp4](the-carbine-in-glimmerdeep.mp4), 6 s, portrait 402x874, 1325 KB.

- **What:** The Surveyor's Carbine on full auto into a swarm of Cave Crawlers among the crystals.
- **Where:** Glimmerdeep, Brakkenhold. Staged.
- **Why:** The automatic weapon is for swarms (WEAPONS.ar15).

## The Thunderbore

[![The Thunderbore](the-thunderbore.jpg)](the-thunderbore.mp4)

Video: [the-thunderbore.mp4](the-thunderbore.mp4), 6 s, portrait 402x874, 423 KB.

- **What:** The Thunderbore charged and fired three times into Rogue Automata in the Foundry, one shot each.
- **Where:** The Foundry, Brakkenhold. Staged.
- **Why:** Hold to charge, release for one huge shot (WEAPONS.thunderbore).

## The Starstring

[![The Starstring](the-starstring.jpg)](the-starstring.mp4)

Video: [the-starstring.mp4](the-starstring.mp4), 6 s, portrait 402x874, 718 KB.

- **What:** The elven Starstring drawn and loosed at two Gloomwings diving at the Aerie, 319 per arrow. Weak: the owls are small and fast; mostly the bow and the numbers read.
- **Where:** The Aerie, Silverbough (y 149). Staged.
- **Why:** WEAPONS.starstring in src/game/data/weapons.ts.

## A treant walks

[![A treant walks](a-treant-walks.jpg)](a-treant-walks.mp4)

Video: [a-treant-walks.mp4](a-treant-walks.mp4), 7 s, portrait 402x874, 675 KB.

- **What:** A Greywood Treant striding down the Hushward Track toward the hunter, its amber heartknot glowing, until it is close enough to swing.
- **Where:** The Hushward Track (-3, -231). Staged: spawned, the hunter cannot die.
- **Why:** The forest itself turned on the hunter (hu_treant in src/game/data/enemies.ts).

## The Hollow King

[![The Hollow King](the-hollow-king.jpg)](the-hollow-king.mp4)

Video: [the-hollow-king.mp4](the-hollow-king.mp4), 9 s, portrait 402x874, 1144 KB.

- **What:** The Hollow King on the crown of the Heartpine in first person with the Starstring: his glowing antlers fill the frame, 420 per arrow, his line "The crown is mine to keep. Go down, little hunter."
- **Where:** Crown of the Heartpine (0, 222, 0). Staged: spawned, the hunter cannot die.
- **Why:** The last boss (bs_king in src/game/data/enemies.ts).

## A word with Maren

[![A word with Maren](a-word-with-maren.jpg)](a-word-with-maren.mp4)

Video: [a-word-with-maren.mp4](a-word-with-maren.mp4), 8 s, portrait 402x874, 365 KB.

- **What:** Talking to Maren Holt on the lodge porch: her lines one after another in the dialogue box, tapped on.
- **Where:** Hollow Lodge, at "Smoke over Barrow".
- **Why:** Quests are handed over in person (talk in src/game/game.ts).

## A happening: the howl at the dock

[![A happening: the howl at the dock](the-howl-at-the-dock.jpg)](the-howl-at-the-dock.mp4)

Video: [the-howl-at-the-dock.mp4](the-howl-at-the-dock.mp4), 9 s, portrait 402x874, 402 KB.

- **What:** A happening starts by the lodge: "Howl over Stillwater, Something is happening nearby" across the screen, the happening and its wave count in the tracker, a hunters' horn call from Oskar Venn on the left, and in the last seconds the hollowed wolves come running in. Weak: the camera sits close behind the hunter by the hunting board.
- **Where:** Between Hollow Lodge and Stillwater Dock (-58, 126), by the hunting board. Staged: started by script.
- **Why:** Timed events with waves (HAPPENINGS in src/game/data/quests.ts; src/game/happenings.ts).

## Round the Heartpine

[![Round the Heartpine](round-the-heartpine.jpg)](round-the-heartpine.mp4)

Video: [round-the-heartpine.mp4](round-the-heartpine.mp4), 10 s, portrait 402x874, 674 KB.

- **What:** A slow arc across Elk Meadow round the Heartpine's foot, the lens rising and tilting up the trunk, HUD off.
- **Where:** Round the Heartpine at about 62 m, from Elk Meadow (-54, 36).
- **Why:** The landmark the whole zone is built round (src/world/layout.ts).

## Across Dawnward Bridge

[![Across Dawnward Bridge](across-dawnward-bridge.jpg)](across-dawnward-bridge.mp4)

Video: [across-dawnward-bridge.mp4](across-dawnward-bridge.mp4), 7 s, portrait 402x874, 1930 KB.

- **What:** Running east across Dawnward Bridge from its landing to the next deck, spiral stairs climbing a giant trunk ahead, the forest floor far below.
- **Where:** Dawnward Bridge, Silverbough (y 131).
- **Why:** The city is walked on bridges between the giants (src/world/locs.ts).
