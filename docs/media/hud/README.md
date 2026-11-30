# The HUD

The HUD in its contexts and every panel, in portrait, landscape and desktop (src/ui/hud.ts, src/ui/panels.ts, src/ui/hud.css).

Re-shoot: `node tools/media/shoot.mjs hud/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [Exploring: the HUD at rest](#exploring-the-hud-at-rest)
- [Aiming down the sights](#aiming-down-the-sights)
- [In a fight](#in-a-fight)
- [Taking a hit](#taking-a-hit)
- [A legend: Old Whitemuzzle](#a-legend-old-whitemuzzle)
- [The boss bar: Garrick Vane](#the-boss-bar-garrick-vane)
- [Talking: Maren Holt](#talking-maren-holt)
- [The use prompt](#the-use-prompt)
- [Riding the Whisper Lift](#riding-the-whisper-lift)
- [The bag](#the-bag)
- [The journal](#the-journal)
- [The map](#the-map)
- [Settings](#settings)
- [A merchant: Bess Carrow](#a-merchant-bess-carrow)
- [The hunting board](#the-hunting-board)
- [Level up](#level-up)
- [A new main quest](#a-new-main-quest)
- [Down in Brakkenhold](#down-in-brakkenhold)

## Exploring: the HUD at rest

![Exploring: the HUD at rest, portrait 402x874](exploring-p.jpg) ![Exploring: the HUD at rest, landscape 874x402](exploring-l.jpg)

![Exploring: the HUD at rest, desktop 1440x900](exploring-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter on the Birch Run with the HUD at rest: level badge, health and experience bars at the top left, the tracked quest under them, the minimap with the area name and its level band at the top right, three panel buttons under it; on touch the move stick, the jump, crouch and swap buttons and the four-slot weapon bar.
- **Where:** The South Track (3, 196), main quest "Smoke over Barrow", level 4.
- **Why:** Phone first: every control sits under a thumb and nothing covers the middle of the screen (src/ui/hud.ts; layouts in src/ui/hud.css).

## Aiming down the sights

![Aiming down the sights, portrait 402x874](aiming-p.jpg) ![Aiming down the sights, landscape 874x402](aiming-l.jpg)

![Aiming down the sights, desktop 1440x900](aiming-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** First person behind Holt's Lever Rifle with the sights raised on a Hollowed Wolf running in across the meadow: the crosshair closes, the magazine count sits by the weapon name, and on touch the fire, aim and reload buttons take the right thumb. Weak: in portrait the rifle's body covers the middle of the frame and the wolves behind the sights; in landscape one shows at the left of the sights.
- **Where:** Elk Meadow (-60, 40). Staged: the wolf spawned.
- **Why:** Drawing a weapon puts the camera in the hunter's eyes; third person is for walking (src/game/rig.ts, src/ui/hud.ts).

## In a fight

![In a fight, portrait 402x874](in-a-fight-p.jpg) ![In a fight, landscape 874x402](in-a-fight-l.jpg)

![In a fight, desktop 1440x900](in-a-fight-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Three Hollowed Wolves coming in: their names, levels and health bars float over them, damage numbers and experience pop where the shots land, the loot and silver lines run down the left.
- **Where:** Elk Meadow (-60, 40). Staged: the pack spawned, the hunter cannot die.
- **Why:** Feedback without opening a panel (the enemyHit, xp and loot lines in src/ui/hud.ts).

## Taking a hit

![Taking a hit, portrait 402x874](hurt-p.jpg) ![Taking a hit, landscape 874x402](hurt-l.jpg)

![Taking a hit, desktop 1440x900](hurt-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A Bristle Boar gores the hunter from the right: a red arc on the ring round the hunter points to where the blow came from.
- **Where:** Elk Meadow (-67, 45). Staged: the boar spawned and the blow dealt by script.
- **Why:** The hunter must always know where a hit came from (dmgFrom in src/ui/hud.ts).

## A legend: Old Whitemuzzle

![A legend: Old Whitemuzzle, portrait 402x874](legend-p.jpg) ![A legend: Old Whitemuzzle, landscape 874x402](legend-l.jpg)

![A legend: Old Whitemuzzle, desktop 1440x900](legend-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Whitemuzzle with two of her pack: a legend gets the big bar across the top with her name and "Legend of the Forest", and a gold name plate over her.
- **Where:** Staged in Elk Meadow (-60, 40); she lives at Greyjaw Den. Spawned and set on the hunter.
- **Why:** Ten named legends hold the side places, one per haunt (ELITES in src/game/data/enemies.ts).

## The boss bar: Garrick Vane

![The boss bar: Garrick Vane, portrait 402x874](boss-bar-p.jpg) ![The boss bar: Garrick Vane, landscape 874x402](boss-bar-l.jpg)

![The boss bar: Garrick Vane, desktop 1440x900](boss-bar-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Garrick Vane, Chief of the Ashcloaks, on the top landing of Cinder Lookout: the boss bar across the top and his taunt as a subtitle.
- **Where:** Cinder Lookout's top landing, at level 6. Staged: the chief spawned and set on the hunter.
- **Why:** Bosses talk as they fight; their lines come in at the phases (BOSSES in src/game/data/enemies.ts, bossPhase in src/ui/hud.ts).

## Talking: Maren Holt

![Talking: Maren Holt, portrait 402x874](talking-p.jpg) ![Talking: Maren Holt, landscape 874x402](talking-l.jpg)

![Talking: Maren Holt, desktop 1440x900](talking-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Maren Holt, the Warden, on the lodge porch: her line in the dialogue box at the bottom with a TAP hint; the rest of the HUD steps away while she talks.
- **Where:** Hollow Lodge (-58, 116), at "Smoke over Barrow".
- **Why:** Every quest is handed over face to face (talk in src/game/game.ts; the dialogue box in src/ui/hud.ts).

## The use prompt

![The use prompt, portrait 402x874](prompt-p.jpg) ![The use prompt, landscape 874x402](prompt-l.jpg)

![The use prompt, desktop 1440x900](prompt-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** At the foot of the Whisper Lift: the use prompt "Ride the lift up to Silverbough" with its key, and on touch the use button.
- **Where:** The Whisper Lift base (62, -48).
- **Why:** One button for everything you can use; the prompt names the act (director.focus in src/game/director.ts).

## Riding the Whisper Lift

![Riding the Whisper Lift, portrait 402x874](riding-the-lift-p.jpg) ![Riding the Whisper Lift, landscape 874x402](riding-the-lift-l.jpg)

![Riding the Whisper Lift, desktop 1440x900](riding-the-lift-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Halfway up the Whisper Lift into the crowns: the HUD stays but the weapon bar and move stick have no work until it stops.
- **Where:** The Whisper Lift, between the forest floor and Whisper Landing.
- **Why:** The realms are joined by rides, not loading screens (RIDES in src/game/data/rides.ts).

## The bag

![The bag, portrait 402x874](bag-p.jpg) ![The bag, landscape 874x402](bag-l.jpg)

![The bag, desktop 1440x900](bag-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bag: the 40-slot inventory with tonics and a crystal, the hunter's 75 silver, health, tonics and charm count beside it, and the Items and Loadout tabs. The panel tabs run along the bottom in portrait, down the side in landscape and along the top on desktop.
- **Where:** The bag button under the minimap, or I on a keyboard.
- **Why:** One panel frame for bag, journal, map and settings, tabbed (src/ui/panels.ts).

## The journal

![The journal, portrait 402x874](journal-p.jpg) ![The journal, landscape 874x402](journal-l.jpg)

![The journal, desktop 1440x900](journal-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The journal: the main story quest with its step and level, the three lore sets (journal pages, rune-stones, songleaves, 0 of 8 each) and the completed count; on desktop the quest's text, step 1 of 8, its giver and its rewards beside the list.
- **Where:** The journal button under the minimap, or J.
- **Why:** Quests are tracked and read here (src/ui/panels.ts).

## The map

![The map, portrait 402x874](map-p.jpg) ![The map, landscape 874x402](map-l.jpg)

![The map, desktop 1440x900](map-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The forest floor map: the Heartpine at the centre, the Stillwater, the named woods, people and the quest marker on Hollow Lodge with the hunter's arrow, a legend and zoom buttons, and tabs for the Mines, Canopy and Heartwood maps.
- **Where:** The map button, or M.
- **Why:** Four realms stacked in one place need four maps (MapPane in src/ui/panels.ts).

## Settings

![Settings, portrait 402x874](settings-p.jpg) ![Settings, landscape 874x402](settings-l.jpg)

![Settings, desktop 1440x900](settings-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Settings: look sensitivity for touch, mouse and gamepad, invert look, the quality choice (Auto, Low, Medium, High), the four volume sliders, and a Journey box with level, time and quests done.
- **Where:** The settings button, or Esc.
- **Why:** Phones differ: the quality and sensitivity are the player's (src/ui/panels.ts).

## A merchant: Bess Carrow

![A merchant: Bess Carrow, portrait 402x874](merchant-p.jpg) ![A merchant: Bess Carrow, landscape 874x402](merchant-l.jpg)

![A merchant: Bess Carrow, desktop 1440x900](merchant-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Bess Carrow, Lodge Quartermaster: Buy and Sell tabs, tonics, a pistol and two charms with prices in silver (red where the hunter's 75 silver is short), the Marshal's Six marked owned.
- **Where:** Hollow Lodge; talk to Bess Carrow.
- **Why:** Silver from hunting buys ammunition, tonics and charms (NPCS in src/game/data/npcs.ts).

## The hunting board

![The hunting board, portrait 402x874](hunting-board-p.jpg) ![The hunting board, landscape 874x402](hunting-board-l.jpg)

![The hunting board, desktop 1440x900](hunting-board-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aldo Fenn's hunting board: the bounties Thin the Pack and Bristle Season and the elite bounty on Old Whitemuzzle, each with its target count, experience, silver and an Accept button.
- **Where:** Hollow Lodge, the board by the porch.
- **Why:** Repeatable hunts keep the forest worth walking after the story (src/ui/panels.ts).

## Level up

![Level up, portrait 402x874](level-up-p.jpg) ![Level up, landscape 874x402](level-up-l.jpg)

![Level up, desktop 1440x900](level-up-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The level-up announcement across the middle of the screen as the hunter reaches level 5.
- **Where:** The South Track; levelling from 4 to 5.
- **Why:** Levels 1 to 15 over the five areas (levelUp in src/ui/hud.ts).

## A new main quest

![A new main quest, portrait 402x874](new-quest-p.jpg) ![A new main quest, landscape 874x402](new-quest-l.jpg)

![A new main quest, desktop 1440x900](new-quest-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The new main quest "Smoke over Barrow" announced across the screen, and the tracker updated under the health bar.
- **Where:** Hollow Lodge, after "The Tanner's Trail".
- **Why:** The main story is nine quests long (QUESTS in src/game/data/quests.ts).

## Down in Brakkenhold

![Down in Brakkenhold, portrait 402x874](in-the-mines-p.jpg) ![Down in Brakkenhold, landscape 874x402](in-the-mines-l.jpg)

![Down in Brakkenhold, desktop 1440x900](in-the-mines-d.jpg)

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The HUD in the dwarven Market Hall: the area name and its level band (7 to 9) under the minimap, the hall's lamps and stalls behind, and four weapons in the bar at level 8.
- **Where:** Brakkenhold, the Market Hall (y -60).
- **Why:** The minimap follows the realm the hunter is in (src/ui/hud.ts).
