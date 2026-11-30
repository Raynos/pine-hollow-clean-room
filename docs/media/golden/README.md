# Golden frames

Fixed cameras, HUD off, landscape: the frames every change to the look is measured against. Only the "now" column exists: there are no painted targets and no earlier baseline. The cameras are written in tools/media/shots.js (GD).

Re-shoot: `node tools/media/shoot.mjs golden/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The Heartpine from Elk Meadow](#the-heartpine-from-elk-meadow)
- [The Stillwater in the dawn mist](#the-stillwater-in-the-dawn-mist)
- [The Stillwater in the rain](#the-stillwater-in-the-rain)
- [The Stillwater in clear light](#the-stillwater-in-clear-light)
- [Hollow Lodge](#hollow-lodge)
- [The South Track](#the-south-track)
- [Mossfall](#mossfall)
- [Brakkenhold Gate](#brakkenhold-gate)
- [The Old Bridge](#the-old-bridge)
- [The Market Hall](#the-market-hall)
- [Glimmerdeep](#glimmerdeep)
- [The Great Forge](#the-great-forge)
- [Silverbough Plaza](#silverbough-plaza)
- [Dawnward Bridge](#dawnward-bridge)
- [The Heartchamber](#the-heartchamber)
- [The Crown of the Heartpine](#the-crown-of-the-heartpine)

## The Heartpine from Elk Meadow

![The Heartpine from Elk Meadow](the-heartpine.jpg)

(landscape 874x402)

- **What:** The foot of the Heartpine from Elk Meadow, the low sun behind its flank, lift ropes running off it, a younger pine dark on the right.
- **Where:** Lens in Elk Meadow at (-54, 1.6 m up, 36), looking at the trunk 40 m up.
- **Why:** The one landmark everything is placed around (src/world/layout.ts).

## The Stillwater in the dawn mist

![The Stillwater in the dawn mist](stillwater-in-the-mist.jpg)

(landscape 874x402)

- **What:** The Stillwater from Amber Shore in the dawn mist: a boulder and fallen log on the near bank, a giant pine and a moored boat across the water in grey.
- **Where:** Lens at (-96, 1.5, 128) toward (-62, 160).
- **Why:** The opening mood of every session (src/main.ts).

## The Stillwater in the rain

![The Stillwater in the rain](stillwater-in-the-rain.jpg)

(landscape 874x402)

- **What:** The same lens in a shower: rain streaks over the water, the far shore greyer still.
- **Where:** Lens at (-96, 1.5, 128).
- **Why:** Rain is the weather (src/main.ts).

## The Stillwater in clear light

![The Stillwater in clear light](stillwater-clear.jpg)

(landscape 874x402)

- **What:** The same lens with the mist gone: light shafts through the far pines and the water clearer.
- **Where:** Lens at (-96, 1.5, 128).
- **Why:** SUN_DIR in src/core/gfx.ts.

## Hollow Lodge

![Hollow Lodge](hollow-lodge.jpg)

(landscape 874x402)

- **What:** Hollow Lodge at the end of the trail, its windows lit, tall pines and sun shafts round it.
- **Where:** Lens at (-28, 2.5, 132).
- **Why:** The quest hub of Stillwater Woods (src/world/layout.ts).

## The South Track

![The South Track](the-south-track.jpg)

(landscape 874x402)

- **What:** The South Track running north into the forest under tall pines, a signpost at the right.
- **Where:** Lens at (2, 1.7, 232).
- **Why:** The zone's front door (src/world/layout.ts).

## Mossfall

![Mossfall](mossfall.jpg)

(landscape 874x402)

- **What:** Mossfall dropping off the ridge into its pool between two boulders and a fallen log, backlit.
- **Where:** Lens at (145, 2, -142).
- **Why:** The waterfall that hides the way to the dwarves (src/world/layout.ts).

## Brakkenhold Gate

![Brakkenhold Gate](brakkenhold-gate.jpg)

(landscape 874x402)

- **What:** Brakkenhold's gatehouse at the end of the trail between birches, the sun behind it.
- **Where:** Lens at (110, 2, -86).
- **Why:** The way down to the dwarves (src/world/doors.ts).

## The Old Bridge

![The Old Bridge](the-old-bridge.jpg)

(landscape 874x402)

- **What:** The Old Bridge over the river at the south-west, pine boughs hanging over the near bank.
- **Where:** Lens at (-162, 2, 212).
- **Why:** The canoe run ends here (src/game/data/rides.ts).

## The Market Hall

![The Market Hall](the-market-hall.jpg)

(landscape 874x402)

- **What:** Brakkenhold's Market Hall: a wide stone floor under hanging lamps, stalls along the walls, a brazier on a raised ring.
- **Where:** Lens 10 m east of the Market Hall's centre, 3 m up.
- **Why:** The dwarves' city under the forest (src/world/locs.ts).

## Glimmerdeep

![Glimmerdeep](glimmerdeep.jpg)

(landscape 874x402)

- **What:** Glimmerdeep's violet and ice-blue crystals on the cave floor, a mine trestle behind.
- **Where:** Lens 9 m west of Glimmerdeep's centre.
- **Why:** Light growing in the dark (src/world/locs.ts).

## The Great Forge

![The Great Forge](the-great-forge.jpg)

(landscape 874x402)

- **What:** The Great Forge's hall: brick walls, the hearth at the back and a lit edge round the floor. Weak: the forge is cold at this point of the story and the hall reads as an empty brown room.
- **Where:** Lens 9 m south of the forge.
- **Why:** The forge chapter (src/world/locs.ts).

## Silverbough Plaza

![Silverbough Plaza](silverbough-plaza.jpg)

(landscape 874x402)

- **What:** Silverbough Plaza's round deck with two green pavilions and banners, a rail post in the foreground.
- **Where:** Lens 9 m south of the plaza, 4 m up.
- **Why:** A city in the crowns (src/world/locs.ts).

## Dawnward Bridge

![Dawnward Bridge](dawnward-bridge.jpg)

(landscape 874x402)

- **What:** The landing of Dawnward Bridge: a pavilion on a round deck, lanterns and rails, the crowns in haze behind.
- **Where:** Lens 10 m east of the bridge.
- **Why:** Bridges join the decks (src/world/locs.ts).

## The Heartchamber

![The Heartchamber](the-heartchamber.jpg)

(landscape 874x402)

- **What:** The Heartchamber: amber veins in the dark, gold rings on the floor, the glowing cradle in its root arch.
- **Where:** Lens 9 m south of the chamber's centre.
- **Why:** The tree's heart, where the seed is planted (src/world/locs.ts).

## The Crown of the Heartpine

![The Crown of the Heartpine](the-crown.jpg)

(landscape 874x402)

- **What:** The crown at the top of the Heartpine in golden light: gold rings on the floor, root seats round the edge, the last boughs against the sky.
- **Where:** Lens 10 m south of the crown's centre.
- **Why:** The last fight is fought here (src/world/locs.ts).
