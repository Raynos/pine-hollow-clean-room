# The zone, part by part

Every part of the 500 x 500 m cube: the forest floor of Stillwater Woods, Ashridge and the Greywood, the dwarven halls and mines of Brakkenhold below it, the elven city of Silverbough in the crowns above it, and the Heartwood inside the Heartpine. Portrait, as a phone player sees it. The sun stands at one low morning angle all day; the titles say where the dawn mist or the rain is on. Coordinates are game metres: x east, z south, y up (src/world/layout.ts, src/world/locs.ts).

Re-shoot: `node tools/media/shoot.mjs zone/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The South Track at dawn, in the mist](#the-south-track-at-dawn-in-the-mist)
- [The Birch Run](#the-birch-run)
- [Hollow Lodge](#hollow-lodge)
- [Stillwater Dock](#stillwater-dock)
- [Amber Shore on the Stillwater](#amber-shore-on-the-stillwater)
- [Greyjaw Den](#greyjaw-den)
- [Tanner's Camp](#tanners-camp)
- [The Ranger's Cabin](#the-rangers-cabin)
- [Alder Watermill](#alder-watermill)
- [Castor Weir, the beaver dam](#castor-weir-the-beaver-dam)
- [The Hunters' Blind](#the-hunters-blind)
- [Alder Bend on the river](#alder-bend-on-the-river)
- [The Old Bridge](#the-old-bridge)
- [Stag Run, the east road out](#stag-run-the-east-road-out)
- [The West Road](#the-west-road)
- [Barrow Sawmill](#barrow-sawmill)
- [Ashcloak Camp, the poachers](#ashcloak-camp-the-poachers)
- [Foot of the Crag](#foot-of-the-crag)
- [Cinder Lookout on the high crag](#cinder-lookout-on-the-high-crag)
- [Elk Meadow under the Heartpine](#elk-meadow-under-the-heartpine)
- [The Whisper Lift](#the-whisper-lift)
- [The Root Door](#the-root-door)
- [Mossfall](#mossfall)
- [Brakkenhold Gate](#brakkenhold-gate)
- [The Maw](#the-maw)
- [The Hushward Track](#the-hushward-track)
- [Greywood Edge](#greywood-edge)
- [Greywood Deep in the mist](#greywood-deep-in-the-mist)
- [Brakkenhold: the Gate Hall](#brakkenhold-the-gate-hall)
- [Brakkenhold: Cobbleworth Station](#brakkenhold-cobbleworth-station)
- [Brakkenhold: the Great Forge](#brakkenhold-the-great-forge)
- [Brakkenhold: Glimmerdeep, the crystal cavern](#brakkenhold-glimmerdeep-the-crystal-cavern)
- [Brakkenhold: the Undertarn](#brakkenhold-the-undertarn)
- [Brakkenhold: the Crawl Nest](#brakkenhold-the-crawl-nest)
- [Brakkenhold: the Foundry](#brakkenhold-the-foundry)
- [The lost deep mine: the Pump Halls](#the-lost-deep-mine-the-pump-halls)
- [Silverbough: Whisper Landing, the top of the lift](#silverbough-whisper-landing-the-top-of-the-lift)
- [Silverbough Plaza](#silverbough-plaza)
- [Silverbough: the Leaf Archive](#silverbough-the-leaf-archive)
- [Silverbough: the Moonwell](#silverbough-the-moonwell)
- [Silverbough: the Aerie](#silverbough-the-aerie)
- [Silverbough: the Wardpost](#silverbough-the-wardpost)
- [Silverbough: Dawnward Bridge between the giants](#silverbough-dawnward-bridge-between-the-giants)
- [The Crown Gate into the Heartpine](#the-crown-gate-into-the-heartpine)
- [The Heartwood: the Root Hall](#the-heartwood-the-root-hall)
- [The Heartwood: the Heartchamber](#the-heartwood-the-heartchamber)
- [Crown of the Heartpine](#crown-of-the-heartpine)

## The South Track at dawn, in the mist

![The South Track at dawn, in the mist](south-track-dawn-mist.jpg)

- **What:** The hunter at the foot of the South Track in the dawn mist, low sun slanting through the trunks, the far pines going grey; the quest marker 134 m ahead.
- **Where:** The South Track (2, 236), where the zone's south road comes in; mist for the first two and a half minutes of a session.
- **Why:** Every session opens in the dawn mist, which burns off as the hunter walks in (the mist in src/main.ts; the tracks in src/world/layout.ts).

## The Birch Run

![The Birch Run](birch-run.jpg)

- **What:** The track passing a giant pine whose trunk fills half the frame, a lamp post on the right, the hunter dwarfed at its foot.
- **Where:** The Birch Run on the South Track (3, 196).
- **Why:** The trees are tall and dense and the forest closes in (ZONE-DESCRIPTION.md, Shape).

## Hollow Lodge

![Hollow Lodge](hollow-lodge.jpg)

- **What:** Hollow Lodge, the hunters' hall, at the end of the trail: Maren Holt, Warden of Hollow Lodge, under the porch roof, smoke from the chimney.
- **Where:** Hollow Lodge (-58, 116), the quest hub of Stillwater Woods; the trail from (-40, 125).
- **Why:** The forest floor is the human world of hunters and rangers, and the lodge is its home (ZONE-DESCRIPTION.md; src/world/layout.ts).

## Stillwater Dock

![Stillwater Dock](stillwater-dock.jpg)

- **What:** Stillwater Dock: the boardwalk, a moored boat and the lodge on its rocks above the dark water, a journal page glowing on the dock. The hunter is out of frame.
- **Where:** Stillwater Dock on the Stillwater, south of the lodge (-65, 142).
- **Why:** Ponds and lakes break the forest open (src/world/layout.ts).

## Amber Shore on the Stillwater

![Amber Shore on the Stillwater](amber-shore.jpg)

- **What:** The Stillwater from Amber Shore: a boulder and ferns in the foreground, low sun haze over the water, a boat and the far shore's pines.
- **Where:** Amber Shore (-92, 130), the south-west bank of the Stillwater.
- **Why:** A vista where the canopy opens over water (src/world/layout.ts).

## Greyjaw Den

![Greyjaw Den](greyjaw-den.jpg)

- **What:** Greyjaw Den under the pines, a journal page marked in the gloom. Weak: low branches fill the top of the frame and the den itself is lost in shadow.
- **Where:** Greyjaw Den, south-west of the South Track, the wolves' haunt; levels 1 to 3.
- **Why:** The wolves' home, where the legend Old Whitemuzzle lives (src/world/layout.ts; el_whitemuzzle in src/game/data/enemies.ts).

## Tanner's Camp

![Tanner's Camp](tanners-camp.jpg)

- **What:** Tanner's Camp, Willem Tarr the tanner at his frames. Weak: a pine bough hangs across the top half of the frame.
- **Where:** Tanner's Camp in the south-east of Stillwater Woods.
- **Why:** Hunters' camps along the trails, each with a quest giver (src/world/layout.ts; NPCS in src/game/data/npcs.ts).

## The Ranger's Cabin

![The Ranger's Cabin](rangers-cabin.jpg)

- **What:** The Ranger's Cabin in a clearing, its window lit, a journal page by the door.
- **Where:** The Ranger's Cabin (66, 90), east of the Heartpine.
- **Why:** Hesketh, the last Warden, lived here; the first journal page is at his door (COLLECTIBLES in src/game/data/collectibles.ts).

## Alder Watermill

![Alder Watermill](alder-watermill.jpg)

- **What:** Alder Watermill's house with its chimney and lit windows at the end of the track. Weak: the wheel is round the far side, out of view.
- **Where:** Alder Watermill (134, 26), on the river east of the Heartpine.
- **Why:** A watermill on the river, as the zone brief asks (ZONE-DESCRIPTION.md, In the zone).

## Castor Weir, the beaver dam

![Castor Weir, the beaver dam](castor-weir.jpg)

- **What:** Castor Weir, the beavers' dam of piled logs across the stream, a fallen trunk in front. Weak: pine boughs cover the top half.
- **Where:** Castor Weir, the beaver dam east of the Heartpine.
- **Why:** Beaver dams, as the brief asks; a side quest pulls the amber logs from it (TARGETS dam_amber in src/game/data/targets.ts).

## The Hunters' Blind

![The Hunters' Blind](hunters-blind.jpg)

- **What:** The Hunters' Blind, a raised wooden hide on legs, glimpsed between pines.
- **Where:** The Hunters' Blind in the east of Stillwater Woods.
- **Why:** A hunting forest has its hides (src/world/layout.ts).

## Alder Bend on the river

![Alder Bend on the river](alder-bend.jpg)

- **What:** Alder Bend: the river running past a fallen log, young birches catching the light on the far bank.
- **Where:** Alder Bend (173, -48), on the river north-east of the mill.
- **Why:** Rivers are a way across, by canoe (ZONE-DESCRIPTION.md, Shape).

## The Old Bridge

![The Old Bridge](the-old-bridge.jpg)

- **What:** The Old Bridge, a timber footbridge over the river, the hunter standing in the shallows below it.
- **Where:** The Old Bridge (-150, 197), the south-west, where the canoe run ends.
- **Why:** The canoe run ends here (canoe_run in src/game/data/rides.ts).

## Stag Run, the east road out

![Stag Run, the east road out](stag-run.jpg)

- **What:** Stag Run, the road out east, sun on the gravel and a pine bough over the left edge.
- **Where:** Stag Run (231, -3), the east track where it leaves the zone.
- **Why:** Four tracks enter at the middle of the cube's four sides (ZONE-DESCRIPTION.md, Shape).

## The West Road

![The West Road](the-west-road.jpg)

- **What:** The West Road, a broad sunlit track through tall pines.
- **Where:** The West Road (-233, 4), where the west track leaves the zone; Ashridge, levels 4 to 6.
- **Why:** Four tracks enter at the middle of the four sides (ZONE-DESCRIPTION.md).

## Barrow Sawmill

![Barrow Sawmill](barrow-sawmill.jpg)

- **What:** Barrow Sawmill: the open-sided mill shed and log stacks at the end of the track.
- **Where:** Barrow Sawmill in Ashridge (-178, 40); the Fire-Line zipline lands here.
- **Why:** The sawmill whose smoke starts the second chapter (QUESTS mq3_barrow in src/game/data/quests.ts).

## Ashcloak Camp, the poachers

![Ashcloak Camp, the poachers](ashcloak-camp.jpg)

- **What:** Ashcloak Camp, the poachers' camp: a rail fence, crates and a tent across the grass under a giant trunk.
- **Where:** Ashcloak Camp (-112, -62) in Ashridge.
- **Why:** The Ashcloaks are the forest's human enemy (QUESTS mq3_barrow, mq4_lookout).

## Foot of the Crag

![Foot of the Crag](foot-of-the-crag.jpg)

- **What:** The foot of the crag: a giant pine rising out of a stand of young trees, the crag's woods hazy behind.
- **Where:** Foot of the Crag (-104, -98), in Ashridge under Cinder Lookout.
- **Why:** The climb to the lookout starts here (src/world/layout.ts, the crag spiral).

## Cinder Lookout on the high crag

![Cinder Lookout on the high crag](cinder-lookout.jpg)

- **What:** The hunter on the top landing of Cinder Lookout, high on the crag, the elven decks of Silverbough spiralling round the giant trunks across the valley.
- **Where:** Cinder Lookout's top landing, the end of the crag spiral; main quest "Cinder Lookout".
- **Why:** The forest is tall enough to look across at the city in the crowns (src/world/layout.ts).

## Elk Meadow under the Heartpine

![Elk Meadow under the Heartpine](elk-meadow.jpg)

- **What:** Elk Meadow: open grass under the Heartpine's flank, a white tent and light shafts through the trees.
- **Where:** Elk Meadow (-60, 40), west of the Heartpine.
- **Why:** The legend the Amber Hart walks here (el_amber_hart in src/game/data/enemies.ts).

## The Whisper Lift

![The Whisper Lift](the-whisper-lift.jpg)

- **What:** The foot of the Whisper Lift: a timber frame with lanterns and the ropes running up into the crowns.
- **Where:** The Whisper Lift (62, -48), north-east of the Heartpine.
- **Why:** The way up to Silverbough (whisper_lift in src/game/data/rides.ts).

## The Root Door

![The Root Door](the-root-door.jpg)

- **What:** The Root Door: one of the Heartpine's great roots glowing amber where it meets the ground, a journal page marked by it.
- **Where:** The Root Door (0, 30), at the Heartpine's south foot.
- **Why:** The Heartwood's lower door, opened late in the story (TARGETS rootdoor_seal in src/game/data/targets.ts).

## Mossfall

![Mossfall](mossfall.jpg)

- **What:** Mossfall: a waterfall dropping off the ridge into a pool, a fallen log across the stream, sun haze.
- **Where:** Mossfall (150, -150) in the north-east.
- **Why:** A dwarven bell rings under it; the falls hide the way down (COLLECTIBLES jn_7).

## Brakkenhold Gate

![Brakkenhold Gate](brakkenhold-gate.jpg)

- **What:** Brakkenhold Gate: the dwarves' stone gatehouse cut into the ridge, its doors shut, a rail line running in.
- **Where:** The gate at the end of the gate trail (121, -110).
- **Why:** The way down to the dwarves; the seal opens it in main quest "The Seal" (TARGETS gate_lock).

## The Maw

![The Maw](the-maw.jpg)

- **What:** The Maw: a giant trunk and a rope-and-pole frame at the edge of the Hush.
- **Where:** The Maw (-48, -180), in the Hush; levels 13 to 15.
- **Why:** The north of the zone is its last band (ZONES hush in src/game/data/zones.ts).

## The Hushward Track

![The Hushward Track](hushward-track.jpg)

- **What:** The Hushward Track running north through the Hush, a grey stillness over the woods.
- **Where:** The Hushward Track (-3, -231), where the north road leaves.
- **Why:** Four tracks enter at the four sides (ZONE-DESCRIPTION.md).

## Greywood Edge

![Greywood Edge](greywood-edge.jpg)

- **What:** Greywood Edge: a sunlit mossy slope rising beside the hunter, tall pines beyond.
- **Where:** Greywood Edge (-112, -208), the Hush.
- **Why:** The Greywood is where the treants walk (hu_treant in src/game/data/enemies.ts).

## Greywood Deep in the mist

![Greywood Deep in the mist](greywood-deep-mist.jpg)

- **What:** Greywood Deep in the mist, the pines fading to grey shapes.
- **Where:** Greywood Deep (34, -226), the Hush; in the dawn mist.
- **Why:** The mist is the same dawn mist as the south (src/main.ts).

## Brakkenhold: the Gate Hall

![Brakkenhold: the Gate Hall](the-gate-hall.jpg)

- **What:** The Gate Hall inside Brakkenhold: stone pillars, a banner, an iron brazier and the Rune-Stone of the Gate.
- **Where:** Brakkenhold's Gate Hall, the first hall inside the gate (y about -34); levels 7 to 9.
- **Why:** Below the forest, the dwarves' halls (ZONE-DESCRIPTION.md, In the zone).

## Brakkenhold: Cobbleworth Station

![Brakkenhold: Cobbleworth Station](cobbleworth-station.jpg)

- **What:** Cobbleworth Station: the cart platform with lamps, Nan Cobbleworth the cart-master, and the prompt "Ride the cart to Glimmerdeep".
- **Where:** Cobbleworth Station, Brakkenhold.
- **Why:** Carts join the hold to the caves (cart_glimmer in src/game/data/rides.ts).

## Brakkenhold: the Great Forge

![Brakkenhold: the Great Forge](the-great-forge.jpg)

- **What:** The Great Forge: Dorrik Emberhand the forgemaster by the cold hearth, the Rune-Stone of the Forge. Weak: the camera is pulled close, so the hunter fills the lower frame.
- **Where:** The Great Forge, Brakkenhold; main quest "The Cold Forge".
- **Why:** The forge chapter relights it (QUESTS mq6_forge).

## Brakkenhold: Glimmerdeep, the crystal cavern

![Brakkenhold: Glimmerdeep, the crystal cavern](glimmerdeep.jpg)

- **What:** Glimmerdeep: violet and ice-blue crystals growing out of the cave floor and roof, a mine trestle across the dark.
- **Where:** Glimmerdeep, the crystal cavern at the end of the cart line.
- **Why:** Light growing in the dark (COLLECTIBLES rn_5).

## Brakkenhold: the Undertarn

![Brakkenhold: the Undertarn](the-undertarn.jpg)

- **What:** The Undertarn: a black underground lake, lamps along its shore, the Rune-Stone of the Lake.
- **Where:** The Undertarn, Brakkenhold.
- **Why:** The Tarnmother sleeps in it (bs_tarnmother in src/game/data/enemies.ts).

## Brakkenhold: the Crawl Nest

![Brakkenhold: the Crawl Nest](the-crawl-nest.jpg)

- **What:** The Crawl Nest: webs strung across the tunnel roof, lamps in the dark.
- **Where:** The Crawl Nest, Brakkenhold.
- **Why:** The crawlers' home; the surveyor's cache is here (TARGETS surveyor_cache).

## Brakkenhold: the Foundry

![Brakkenhold: the Foundry](the-foundry.jpg)

- **What:** The Foundry: brick walls, iron girders, a valve wheel and an arched furnace mouth.
- **Where:** The Foundry, Brakkenhold.
- **Why:** The automata were built here (COLLECTIBLES rn_7; TARGETS foundry_valve).

## The lost deep mine: the Pump Halls

![The lost deep mine: the Pump Halls](the-pump-halls.jpg)

- **What:** The Pump Halls of the lost deep mine: a great timber A-frame with a hanging lamp, the Rune-Stone of the Undermasters.
- **Where:** The Pump Halls, the lost deep mine below Brakkenhold (y -196); levels 13 to 15.
- **Why:** The undermasters' mine that drank from the Heartpine's root (COLLECTIBLES rn_8).

## Silverbough: Whisper Landing, the top of the lift

![Silverbough: Whisper Landing, the top of the lift](whisper-landing.jpg)

- **What:** Whisper Landing: a spiral stair and railings round a giant trunk at the top of the lift, the forest in haze below.
- **Where:** Whisper Landing, Silverbough (y 128).
- **Why:** Reaching the city the first time is a moment (ZONE-DESCRIPTION.md, In the zone).

## Silverbough Plaza

![Silverbough Plaza](silverbough-plaza.jpg)

- **What:** Silverbough Plaza's deck under a roof, lit strips in the boards and banners on the giant trunks beyond. Weak: the roof fills the top of the frame and the plaza's centre is behind the hunter.
- **Where:** Silverbough Plaza, the centre of the elven city (y 130).
- **Why:** A city in the crowns of the giant trees (ZONE-DESCRIPTION.md).

## Silverbough: the Leaf Archive

![Silverbough: the Leaf Archive](the-leaf-archive.jpg)

- **What:** The Leaf Archive's round deck with railings, giant branches overhead.
- **Where:** The Leaf Archive, Silverbough (y 133).
- **Why:** Halls and homes built into the crowns (ZONE-DESCRIPTION.md).

## Silverbough: the Moonwell

![Silverbough: the Moonwell](the-moonwell.jpg)

- **What:** The Moonwell deck, the glowing blue basin of the well at the right edge.
- **Where:** The Moonwell, Silverbough (y 135).
- **Why:** The moonwell quest step (TARGETS moonwell_basin).

## Silverbough: the Aerie

![Silverbough: the Aerie](the-aerie.jpg)

- **What:** The Aerie: a high deck with a curved rail, the forest falling away beyond it.
- **Where:** The Aerie, Silverbough (y 149).
- **Why:** The gloomwings nest here; the legend Duskmantle (el_duskmantle).

## Silverbough: the Wardpost

![Silverbough: the Wardpost](the-wardpost.jpg)

- **What:** The Wardpost: a deck with a railing, a lamp and a bucket, giant boughs overhead.
- **Where:** The Wardpost, Silverbough (y 137).
- **Why:** The elves' watch over the west (src/world/layout.ts).

## Silverbough: Dawnward Bridge between the giants

![Silverbough: Dawnward Bridge between the giants](dawnward-bridge.jpg)

- **What:** Dawnward Bridge: a lantern arch over the boards, a canopy tent and the Songleaf of Crossing on the landing.
- **Where:** Dawnward Bridge, Silverbough's east bridge (y 131).
- **Why:** Bridges join the decks (COLLECTIBLES, songleaves).

## The Crown Gate into the Heartpine

![The Crown Gate into the Heartpine](the-crown-gate.jpg)

- **What:** The Crown Gate: a carved arch in the Heartpine's trunk with a ring of light in its dark door, lanterns either side, and the prompt "Enter the Heartpine".
- **Where:** The Crown Gate, on the Heartpine at Silverbough's top (y 166).
- **Why:** The upper door into the Heartwood (src/world/doors.ts).

## The Heartwood: the Root Hall

![The Heartwood: the Root Hall](the-root-hall.jpg)

- **What:** The Root Hall inside the Heartpine: dark wood, amber veins and gold rings on the floor, a glowing arch ahead; the prompt "Leave the Heartpine".
- **Where:** The Root Hall, the Heartwood's lowest hall (y 13).
- **Why:** A dungeon inside the mana tree (ZONE-DESCRIPTION.md, Shape).

## The Heartwood: the Heartchamber

![The Heartwood: the Heartchamber](the-heartchamber.jpg)

- **What:** The Heartchamber: amber veins and floating motes in the dark, a glowing cradle in a root arch.
- **Where:** The Heartchamber, the Heartwood (y 103).
- **Why:** Where the heart-seed is planted (TARGETS heart_cradle).

## Crown of the Heartpine

![Crown of the Heartpine](crown-of-the-heartpine.jpg)

- **What:** The crown at the top of the Heartpine in golden light: rings of gold on the floor, the tree's last boughs against the sky.
- **Where:** Crown of the Heartpine (0, 222, 0), the highest point in the zone.
- **Why:** The Hollow King's arena, the end of the story (bs_king).
