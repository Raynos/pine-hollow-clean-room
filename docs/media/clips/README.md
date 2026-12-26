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
- [Up the Heartpine](#up-the-heartpine)
- [Across Dawnward Bridge](#across-dawnward-bridge)
- [Stillwater, the first visit](#stillwater-the-first-visit)
- [Stillwater, the last visit](#stillwater-the-last-visit)
- [A doe and her calf cross the South Track](#a-doe-and-her-calf-cross-the-south-track)
- [Maren hands over the revolver](#maren-hands-over-the-revolver)
- [The Hollow King freed](#the-hollow-king-freed)
- [Riding the lodge horse](#riding-the-lodge-horse)
- [The hunters' chat](#the-hunters-chat)

## Holt's Lever Rifle against a pack

[![Holt's Lever Rifle against a pack](the-lever-rifle-against-a-pack.jpg)](the-lever-rifle-against-a-pack.mp4)

Video: [the-lever-rifle-against-a-pack.mp4](the-lever-rifle-against-a-pack.mp4), 6 s, portrait 402x874, 378 KB.

- **What:** Holt's Lever Rifle from the hip as a pack of Hollowed Wolves runs down the South Track: the first springs, amber cracks lit along its back, and takes two shots, the next comes on behind its orange rush mark, 72 a hit.
- **Where:** The South Track (2, 236), at level 4. Staged: the pack spawned, the hunter cannot die, the aim follows the next wolf by script.
- **Why:** The core loop: ranged hunting of animals that rush you (src/game/arsenal.ts).

## Garrick Vane on the lookout

[![Garrick Vane on the lookout](garrick-vane.jpg)](garrick-vane.mp4)

Video: [garrick-vane.mp4](garrick-vane.mp4), 9 s, portrait 402x874, 463 KB.

- **What:** The fight with Garrick Vane on the top landing of Cinder Lookout, down the ring sight of the crossbow: his boss bar with his counter under it, his taunt as a subtitle, and Vane walking in with his wide hat in the ring.
- **Where:** Cinder Lookout's top landing. Staged: the chief spawned, the hunter cannot die, the aim follows him by script.
- **Why:** The first boss (bs_chief in src/game/data/enemies.ts; his phases in src/game/ai/).

## Up the Whisper Lift

[![Up the Whisper Lift](up-the-whisper-lift.jpg)](up-the-whisper-lift.mp4)

Video: [up-the-whisper-lift.mp4](up-the-whisper-lift.mp4), 10 s, portrait 402x874, 606 KB.

- **What:** The Whisper Lift climbing from the forest floor: the open timber cage with its blue lanterns, the hunter inside, the crowns dropping away below and the giants' trunks standing pale in the haze.
- **Where:** The Whisper Lift, from (62, -48) to Whisper Landing.
- **Why:** The realms are stacked, and the rides join them without a loading screen (whisper_lift in src/game/data/rides.ts).

## The canoe run

[![The canoe run](the-canoe-run.jpg)](the-canoe-run.mp4)

Video: [the-canoe-run.mp4](the-canoe-run.mp4), 9 s, portrait 402x874, 532 KB.

- **What:** Paddling the Alder Canoe down the river, stroke by stroke, birches, spruces and fallen logs going by on the near bank.
- **Where:** The canoe run from Alder Watermill to the Old Bridge.
- **Why:** canoe_run in src/game/data/rides.ts.

## Down the Fire-Line

[![Down the Fire-Line](the-fire-line.jpg)](the-fire-line.mp4)

Video: [the-fire-line.mp4](the-fire-line.mp4), 8 s, portrait 402x874, 624 KB.

- **What:** Down the Fire-Line zipline: the hunter hanging by both hands, dropping out of the crowns past the giants' trunks into the mist over the sawmill's clearing.
- **Where:** From the lookout's top landing to Barrow Sawmill.
- **Why:** zip_crag in src/game/data/rides.ts.

## The Glimmerdeep Line

[![The Glimmerdeep Line](the-glimmerdeep-line.jpg)](the-glimmerdeep-line.mp4)

Video: [the-glimmerdeep-line.mp4](the-glimmerdeep-line.mp4), 8 s, portrait 402x874, 583 KB.

- **What:** The mine cart comes out of its tunnel into Glimmerdeep: dark rock, a bright mouth ahead, then the violet and blue crystals of the cavern all round as the cart rattles down the trestle to the floor. Weak: the first two seconds are very dark.
- **Where:** The second half of the run from Cobbleworth Station to Glimmerdeep, Brakkenhold.
- **Why:** cart_glimmer in src/game/data/rides.ts.

## A walk in the dawn mist

[![A walk in the dawn mist](a-walk-in-the-dawn-mist.jpg)](a-walk-in-the-dawn-mist.mp4)

Video: [a-walk-in-the-dawn-mist.mp4](a-walk-in-the-dawn-mist.mp4), 8 s, portrait 402x874, 615 KB.

- **What:** The hunter walking up the South Track into the forest in the dawn mist, past the signpost and the first lamp, trunk after trunk coming out of the grey.
- **Where:** The South Track from (2, 236), heading north.
- **Why:** How every session begins (the dawn mist in src/main.ts).

## Rain on the Stillwater

[![Rain on the Stillwater](rain-on-the-stillwater.jpg)](rain-on-the-stillwater.mp4)

Video: [rain-on-the-stillwater.mp4](rain-on-the-stillwater.mp4), 8 s, portrait 402x874, 108 KB.

- **What:** Rain on the Stillwater: drops ringing on the grey water, a lantern's light broken in it, the boardwalk and its moored boats, the far trees lost in the wet. Weak: the rain streaks themselves are faint at phone size.
- **Where:** Amber Shore, from (-90, 134), looking to Stillwater Dock.
- **Why:** Showers pass over now and then (src/world/weather.ts).

## The Surveyor's Carbine in Glimmerdeep

[![The Surveyor's Carbine in Glimmerdeep](the-carbine-in-glimmerdeep.jpg)](the-carbine-in-glimmerdeep.mp4)

Video: [the-carbine-in-glimmerdeep.mp4](the-carbine-in-glimmerdeep.mp4), 6 s, portrait 402x874, 439 KB.

- **What:** The Surveyor's Carbine on full auto as four Cave Crawlers run at the hunter across Glimmerdeep, right up to the lens, crystals and the cart trestle behind.
- **Where:** Glimmerdeep, Brakkenhold. Staged: spawned, the hunter cannot die.
- **Why:** The automatic weapon is for swarms (WEAPONS.ar15).

## The Thunderbore

[![The Thunderbore](the-thunderbore.jpg)](the-thunderbore.mp4)

Video: [the-thunderbore.mp4](the-thunderbore.mp4), 6 s, portrait 402x874, 187 KB.

- **What:** The Thunderbore charged and fired three times at Rogue Automata in the Foundry, one huge shot each, 441 on the last, smoke over the sights. Weak: a dark hall, and the automata are small in it.
- **Where:** The Foundry, Brakkenhold. Staged.
- **Why:** Hold to charge, release for one huge shot (WEAPONS.thunderbore).

## The Starstring

[![The Starstring](the-starstring.jpg)](the-starstring.mp4)

Video: [the-starstring.mp4](the-starstring.mp4), 6 s, portrait 402x874, 386 KB.

- **What:** The elven Starstring drawn and loosed at two Gloomwings that come down past the Heartpine's bough and throw green light back at the hunter. Weak: the owls are dark on dark bark, and the bow's glowing limb crosses the frame.
- **Where:** Silverbough Plaza. Staged: spawned, the hunter cannot die.
- **Why:** WEAPONS.starstring in src/game/data/weapons.ts.

## A treant walks

[![A treant walks](a-treant-walks.jpg)](a-treant-walks.mp4)

Video: [a-treant-walks.mp4](a-treant-walks.mp4), 7 s, portrait 402x874, 204 KB.

- **What:** A Greywood Treant walking down the Hushward Track, twice the hunter's height, coming on until it is over him and swings.
- **Where:** The Hushward Track (-3, -231). Staged: spawned, the hunter cannot die.
- **Why:** The forest itself turned on the hunter (hu_treant in src/game/data/enemies.ts).

## The Hollow King

[![The Hollow King](the-hollow-king.jpg)](the-hollow-king.mp4)

Video: [the-hollow-king.mp4](the-hollow-king.mp4), 9 s, portrait 402x874, 474 KB.

- **What:** The Hollow King on the crown, in first person with the Starstring: his glowing antlers reach out of the frame, 420 an arrow, his bar going down, "The crown is mine to keep. Go down, little hunter."
- **Where:** Crown of the Heartpine (0, 222, 0). Staged: spawned, the hunter cannot die.
- **Why:** The last boss (bs_king in src/game/data/enemies.ts).

## A word with Maren

[![A word with Maren](a-word-with-maren.jpg)](a-word-with-maren.mp4)

Video: [a-word-with-maren.mp4](a-word-with-maren.mp4), 8 s, portrait 402x874, 220 KB.

- **What:** Talking to Maren Holt: the prompt on the lodge porch, then the cut to her by the lit window, her hands moving as she speaks, two answers to pick from, and her last word, "Go. I'll send whoever can hold a rifle after you."
- **Where:** Hollow Lodge, at "Smoke over Barrow".
- **Why:** Quests are handed over in person; the main story's lines are voiced (talk in src/game/game.ts).

## A happening: the howl at the dock

[![A happening: the howl at the dock](the-howl-at-the-dock.jpg)](the-howl-at-the-dock.mp4)

Video: [the-howl-at-the-dock.mp4](the-howl-at-the-dock.mp4), 9 s, portrait 402x874, 186 KB.

- **What:** A happening starts by the pond: "Howl over Stillwater" across the screen, the tracker counting its waves, the word that a hollowed pack is closing on the dock, and another hunter, Oskar Venn, calling in over the horn. Weak: of the wolves only a name plate shows, behind the hunter.
- **Where:** By Stillwater Dock (-61, 133). Staged: the happening started by script.
- **Why:** Timed events call the hunter over while walking (src/game/happenings.ts).

## Up the Heartpine

[![Up the Heartpine](round-the-heartpine.jpg)](round-the-heartpine.mp4)

Video: [round-the-heartpine.mp4](round-the-heartpine.mp4), 9 s, landscape 874x402, 416 KB.

- **What:** The lens cranes up from the hunters' camp in Elk Meadow and tilts up the Heartpine, from its roots in the mist to the ring stair, the bridges and the leaves of its crown, HUD off.
- **Where:** Elk Meadow, from (-72, 50) to (-62, 42).
- **Why:** The landmark the whole zone is built round (src/world/layout.ts).

## Across Dawnward Bridge

[![Across Dawnward Bridge](across-dawnward-bridge.jpg)](across-dawnward-bridge.mp4)

Video: [across-dawnward-bridge.mp4](across-dawnward-bridge.mp4), 7 s, portrait 402x874, 770 KB.

- **What:** Running east across Dawnward Bridge to the next deck: spiral stairs climb a giant trunk ahead, then the hunter runs under the deck above and out to the far rail in the sky.
- **Where:** Dawnward Bridge, Silverbough (y 131).
- **Why:** The city is walked on bridges between the giants (src/world/locs.ts).

## Stillwater, the first visit

[![Stillwater, the first visit](stillwater-the-first-visit-p.jpg)](stillwater-the-first-visit-p.mp4)

Video: [stillwater-the-first-visit-p.mp4](stillwater-the-first-visit-p.mp4), 5 s, portrait 402x874, 332 KB.

- **What:** The first visit to the shore: the lens comes down to a torch, a grey wolf walks up to the fire it should fear, looks into the lens with amber glowing down its shoulder, and goes.
- **Where:** Amber Shore on the Stillwater, in "Amber in the Tracks". Staged: the scene started by script.
- **Why:** The story's question in one short scene (src/world/stillwater.ts).

## Stillwater, the last visit

[![Stillwater, the last visit](stillwater-the-last-visit-p.jpg)](stillwater-the-last-visit-p.mp4)

Video: [stillwater-the-last-visit-p.mp4](stillwater-the-last-visit-p.mp4), 5 s, portrait 402x874, 301 KB.

- **What:** The same shore at the end: the wolf comes to the torch with a whole coat, looks up once, turns and walks away up the bank into the trees.
- **Where:** Amber Shore, on the walk home that ends "The Hollow King". Staged: the scene started by script.
- **Why:** The same lens, answered (src/world/stillwater.ts).

## A doe and her calf cross the South Track

[![A doe and her calf cross the South Track](the-deer-crossing-p.jpg)](the-deer-crossing-p.mp4)

Video: [the-deer-crossing-p.mp4](the-deer-crossing-p.mp4), 9 s, portrait 402x874, 319 KB.

- **What:** A doe leads her calf over the South Track, stops in the light and goes on into the ferns, the calf behind, the hunter crouched and still.
- **Where:** The South Track, from (0, 224), after the King is freed. Staged: the quest stepped there.
- **Why:** What setting the King free gave back; they bolt if rushed (src/world/crossing.ts).

## Maren hands over the revolver

[![Maren hands over the revolver](marens-handoff-p.jpg)](marens-handoff-p.mp4)

Video: [marens-handoff-p.mp4](marens-handoff-p.mp4), 7 s, portrait 402x874, 139 KB.

- **What:** Maren turns the lit root cutting in her hand, "Amber. Running through the root like sap through a cut", puts it away and holds out a revolver, "Take this revolver. The Lodge rifle's a fine thing until there are six of them."
- **Where:** Hollow Lodge, the report that ends "Amber in the Tracks". Staged: the lines between are tapped past.
- **Why:** The gun changes hands in the scene, not in a reward box (src/world/warden.ts).

## The Hollow King freed

[![The Hollow King freed](the-king-freed.jpg)](the-king-freed.mp4)

Video: [the-king-freed.mp4](the-king-freed.mp4), 9 s, portrait 402x874, 174 KB.

- **What:** The Hollow King freed: the last knot breaks, the fire goes out of his antlers, he stands a moment as a plain stag, turns and walks the crown away from the hunter, "like he always did".
- **Where:** Crown of the Heartpine, the end of "The Hollow King". Staged: his health set low and the last blow dealt by script.
- **Why:** He is set free, not killed (src/game/ai/sim.ts).

## Riding the lodge horse

[![Riding the lodge horse](riding-the-lodge-horse.jpg)](riding-the-lodge-horse.mp4)

Video: [riding-the-lodge-horse.mp4](riding-the-lodge-horse.mp4), 6 s, portrait 402x874, 503 KB.

- **What:** Riding the lodge horse up the South Track, a trot and then a gallop past the signpost and the lamp, bend after bend.
- **Where:** The South Track from (2, 236), heading north. Staged: the horse called and mounted by script.
- **Why:** Mounts make the long roads short (src/game/stable.ts).

## The hunters' chat

[![The hunters' chat](the-hunters-chat.jpg)](the-hunters-chat.mp4)

Video: [the-hunters-chat.mp4](the-hunters-chat.mp4), 7 s, portrait 402x874, 110 KB.

- **What:** Another hunter calls in over the horn: "Tamsin Reed: Wolves at Weir Bank, east of you", with "Mark it" and "Thanks" to answer; the hunter thanks her and the lodge goes on behind.
- **Where:** By Hollow Lodge. Staged: the call made by script.
- **Why:** A single-player forest with other hunters in it (src/game/life/).
