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

<a href="exploring-p.jpg"><img src="exploring-p.jpg" height="180" alt="Exploring: the HUD at rest, portrait 402x874"></a> <a href="exploring-l.jpg"><img src="exploring-l.jpg" height="180" alt="Exploring: the HUD at rest, landscape 874x402"></a> <a href="exploring-d.jpg"><img src="exploring-d.jpg" height="180" alt="Exploring: the HUD at rest, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter on the Birch Run with the HUD at rest: level badge, health and experience bars at the top left, the tracked quest under them, the minimap with the area name and its level band at the top right, three panel buttons under it; on touch the move stick, the jump, crouch and swap buttons and the four-slot weapon bar.
- **Where:** The South Track (3, 196), main quest "Smoke over Barrow", level 4.
- **Why:** Phone first: every control sits under a thumb and nothing covers the middle of the screen (src/ui/hud.ts; layouts in src/ui/hud.css).

## Aiming down the sights

<a href="aiming-p.jpg"><img src="aiming-p.jpg" height="180" alt="Aiming down the sights, portrait 402x874"></a> <a href="aiming-l.jpg"><img src="aiming-l.jpg" height="180" alt="Aiming down the sights, landscape 874x402"></a> <a href="aiming-d.jpg"><img src="aiming-d.jpg" height="180" alt="Aiming down the sights, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** First person behind Holt's Lever Rifle with the sights raised on a Hollowed Wolf running in across the meadow: the crosshair closes, the magazine count sits by the weapon name, and on touch the fire, aim and reload buttons take the right thumb. Weak: in portrait the rifle's body covers the middle of the frame and the wolves behind the sights; in landscape one shows at the left of the sights.
- **Where:** Elk Meadow (-60, 40). Staged: the wolf spawned.
- **Why:** Drawing a weapon puts the camera in the hunter's eyes; third person is for walking (src/game/rig.ts, src/ui/hud.ts).

## In a fight

<a href="in-a-fight-p.jpg"><img src="in-a-fight-p.jpg" height="180" alt="In a fight, portrait 402x874"></a> <a href="in-a-fight-l.jpg"><img src="in-a-fight-l.jpg" height="180" alt="In a fight, landscape 874x402"></a> <a href="in-a-fight-d.jpg"><img src="in-a-fight-d.jpg" height="180" alt="In a fight, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Three Hollowed Wolves coming in: their names, levels and health bars float over them, damage numbers and experience pop where the shots land, the loot and silver lines run down the left.
- **Where:** Elk Meadow (-60, 40). Staged: the pack spawned, the hunter cannot die.
- **Why:** Feedback without opening a panel (the enemyHit, xp and loot lines in src/ui/hud.ts).

## Taking a hit

<a href="hurt-p.jpg"><img src="hurt-p.jpg" height="180" alt="Taking a hit, portrait 402x874"></a> <a href="hurt-l.jpg"><img src="hurt-l.jpg" height="180" alt="Taking a hit, landscape 874x402"></a> <a href="hurt-d.jpg"><img src="hurt-d.jpg" height="180" alt="Taking a hit, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A Bristle Boar gores the hunter from the right: a red arc on the ring round the hunter points to where the blow came from.
- **Where:** Elk Meadow (-67, 45). Staged: the boar spawned and the blow dealt by script.
- **Why:** The hunter must always know where a hit came from (dmgFrom in src/ui/hud.ts).

## A legend: Old Whitemuzzle

<a href="legend-p.jpg"><img src="legend-p.jpg" height="180" alt="A legend: Old Whitemuzzle, portrait 402x874"></a> <a href="legend-l.jpg"><img src="legend-l.jpg" height="180" alt="A legend: Old Whitemuzzle, landscape 874x402"></a> <a href="legend-d.jpg"><img src="legend-d.jpg" height="180" alt="A legend: Old Whitemuzzle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Whitemuzzle with two of her pack: a legend gets the big bar across the top with her name and "Legend of the Forest", and a gold name plate over her.
- **Where:** Staged in Elk Meadow (-60, 40); she lives at Greyjaw Den. Spawned and set on the hunter.
- **Why:** Ten named legends hold the side places, one per haunt (ELITES in src/game/data/enemies.ts).

## The boss bar: Garrick Vane

<a href="boss-bar-p.jpg"><img src="boss-bar-p.jpg" height="180" alt="The boss bar: Garrick Vane, portrait 402x874"></a> <a href="boss-bar-l.jpg"><img src="boss-bar-l.jpg" height="180" alt="The boss bar: Garrick Vane, landscape 874x402"></a> <a href="boss-bar-d.jpg"><img src="boss-bar-d.jpg" height="180" alt="The boss bar: Garrick Vane, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Garrick Vane, Chief of the Ashcloaks, on the top landing of Cinder Lookout: the boss bar across the top and his taunt as a subtitle.
- **Where:** Cinder Lookout's top landing, at level 6. Staged: the chief spawned and set on the hunter.
- **Why:** Bosses talk as they fight; their lines come in at the phases (BOSSES in src/game/data/enemies.ts, bossPhase in src/ui/hud.ts).

## Talking: Maren Holt

<a href="talking-p.jpg"><img src="talking-p.jpg" height="180" alt="Talking: Maren Holt, portrait 402x874"></a> <a href="talking-l.jpg"><img src="talking-l.jpg" height="180" alt="Talking: Maren Holt, landscape 874x402"></a> <a href="talking-d.jpg"><img src="talking-d.jpg" height="180" alt="Talking: Maren Holt, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Maren Holt, the Warden, on the lodge porch: her line in the dialogue box at the bottom with a TAP hint; the rest of the HUD steps away while she talks.
- **Where:** Hollow Lodge (-58, 116), at "Smoke over Barrow".
- **Why:** Every quest is handed over face to face (talk in src/game/game.ts; the dialogue box in src/ui/hud.ts).

## The use prompt

<a href="prompt-p.jpg"><img src="prompt-p.jpg" height="180" alt="The use prompt, portrait 402x874"></a> <a href="prompt-l.jpg"><img src="prompt-l.jpg" height="180" alt="The use prompt, landscape 874x402"></a> <a href="prompt-d.jpg"><img src="prompt-d.jpg" height="180" alt="The use prompt, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** At the foot of the Whisper Lift: the use prompt "Ride the lift up to Silverbough" with its key, and on touch the use button.
- **Where:** The Whisper Lift base (62, -48).
- **Why:** One button for everything you can use; the prompt names the act (director.focus in src/game/director.ts).

## Riding the Whisper Lift

<a href="riding-the-lift-p.jpg"><img src="riding-the-lift-p.jpg" height="180" alt="Riding the Whisper Lift, portrait 402x874"></a> <a href="riding-the-lift-l.jpg"><img src="riding-the-lift-l.jpg" height="180" alt="Riding the Whisper Lift, landscape 874x402"></a> <a href="riding-the-lift-d.jpg"><img src="riding-the-lift-d.jpg" height="180" alt="Riding the Whisper Lift, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Halfway up the Whisper Lift into the crowns: the HUD stays but the weapon bar and move stick have no work until it stops.
- **Where:** The Whisper Lift, between the forest floor and Whisper Landing.
- **Why:** The realms are joined by rides, not loading screens (RIDES in src/game/data/rides.ts).

## The bag

<a href="bag-p.jpg"><img src="bag-p.jpg" height="180" alt="The bag, portrait 402x874"></a> <a href="bag-l.jpg"><img src="bag-l.jpg" height="180" alt="The bag, landscape 874x402"></a> <a href="bag-d.jpg"><img src="bag-d.jpg" height="180" alt="The bag, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bag: the 40-slot inventory with tonics and a crystal, the hunter's 75 silver, health, tonics and charm count beside it, and the Items and Loadout tabs. The panel tabs run along the bottom in portrait, down the side in landscape and along the top on desktop.
- **Where:** The bag button under the minimap, or I on a keyboard.
- **Why:** One panel frame for bag, journal, map and settings, tabbed (src/ui/panels.ts).

## The journal

<a href="journal-p.jpg"><img src="journal-p.jpg" height="180" alt="The journal, portrait 402x874"></a> <a href="journal-l.jpg"><img src="journal-l.jpg" height="180" alt="The journal, landscape 874x402"></a> <a href="journal-d.jpg"><img src="journal-d.jpg" height="180" alt="The journal, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The journal: the main story quest with its step and level, the three lore sets (journal pages, rune-stones, songleaves, 0 of 8 each) and the completed count; on desktop the quest's text, step 1 of 8, its giver and its rewards beside the list.
- **Where:** The journal button under the minimap, or J.
- **Why:** Quests are tracked and read here (src/ui/panels.ts).

## The map

<a href="map-p.jpg"><img src="map-p.jpg" height="180" alt="The map, portrait 402x874"></a> <a href="map-l.jpg"><img src="map-l.jpg" height="180" alt="The map, landscape 874x402"></a> <a href="map-d.jpg"><img src="map-d.jpg" height="180" alt="The map, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The forest floor map: the Heartpine at the centre, the Stillwater, the named woods, people and the quest marker on Hollow Lodge with the hunter's arrow, a legend and zoom buttons, and tabs for the Mines, Canopy and Heartwood maps.
- **Where:** The map button, or M.
- **Why:** Four realms stacked in one place need four maps (MapPane in src/ui/panels.ts).

## Settings

<a href="settings-p.jpg"><img src="settings-p.jpg" height="180" alt="Settings, portrait 402x874"></a> <a href="settings-l.jpg"><img src="settings-l.jpg" height="180" alt="Settings, landscape 874x402"></a> <a href="settings-d.jpg"><img src="settings-d.jpg" height="180" alt="Settings, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Settings: look sensitivity for touch, mouse and gamepad, invert look, the quality choice (Auto, Low, Medium, High), the four volume sliders, and a Journey box with level, time and quests done.
- **Where:** The settings button, or Esc.
- **Why:** Phones differ: the quality and sensitivity are the player's (src/ui/panels.ts).

## A merchant: Bess Carrow

<a href="merchant-p.jpg"><img src="merchant-p.jpg" height="180" alt="A merchant: Bess Carrow, portrait 402x874"></a> <a href="merchant-l.jpg"><img src="merchant-l.jpg" height="180" alt="A merchant: Bess Carrow, landscape 874x402"></a> <a href="merchant-d.jpg"><img src="merchant-d.jpg" height="180" alt="A merchant: Bess Carrow, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Bess Carrow, Lodge Quartermaster: Buy and Sell tabs, tonics, a pistol and two charms with prices in silver (red where the hunter's 75 silver is short), the Marshal's Six marked owned.
- **Where:** Hollow Lodge; talk to Bess Carrow.
- **Why:** Silver from hunting buys ammunition, tonics and charms (NPCS in src/game/data/npcs.ts).

## The hunting board

<a href="hunting-board-p.jpg"><img src="hunting-board-p.jpg" height="180" alt="The hunting board, portrait 402x874"></a> <a href="hunting-board-l.jpg"><img src="hunting-board-l.jpg" height="180" alt="The hunting board, landscape 874x402"></a> <a href="hunting-board-d.jpg"><img src="hunting-board-d.jpg" height="180" alt="The hunting board, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aldo Fenn's hunting board: the bounties Thin the Pack and Bristle Season and the elite bounty on Old Whitemuzzle, each with its target count, experience, silver and an Accept button.
- **Where:** Hollow Lodge, the board by the porch.
- **Why:** Repeatable hunts keep the forest worth walking after the story (src/ui/panels.ts).

## Level up

<a href="level-up-p.jpg"><img src="level-up-p.jpg" height="180" alt="Level up, portrait 402x874"></a> <a href="level-up-l.jpg"><img src="level-up-l.jpg" height="180" alt="Level up, landscape 874x402"></a> <a href="level-up-d.jpg"><img src="level-up-d.jpg" height="180" alt="Level up, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The level-up announcement across the middle of the screen as the hunter reaches level 5.
- **Where:** The South Track; levelling from 4 to 5.
- **Why:** Levels 1 to 15 over the five areas (levelUp in src/ui/hud.ts).

## A new main quest

<a href="new-quest-p.jpg"><img src="new-quest-p.jpg" height="180" alt="A new main quest, portrait 402x874"></a> <a href="new-quest-l.jpg"><img src="new-quest-l.jpg" height="180" alt="A new main quest, landscape 874x402"></a> <a href="new-quest-d.jpg"><img src="new-quest-d.jpg" height="180" alt="A new main quest, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The new main quest "Smoke over Barrow" announced across the screen, and the tracker updated under the health bar.
- **Where:** Hollow Lodge, after "The Tanner's Trail".
- **Why:** The main story is nine quests long (QUESTS in src/game/data/quests.ts).

## Down in Brakkenhold

<a href="in-the-mines-p.jpg"><img src="in-the-mines-p.jpg" height="180" alt="Down in Brakkenhold, portrait 402x874"></a> <a href="in-the-mines-l.jpg"><img src="in-the-mines-l.jpg" height="180" alt="Down in Brakkenhold, landscape 874x402"></a> <a href="in-the-mines-d.jpg"><img src="in-the-mines-d.jpg" height="180" alt="Down in Brakkenhold, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The HUD in the dwarven Market Hall: the area name and its level band (7 to 9) under the minimap, the hall's lamps and stalls behind, and four weapons in the bar at level 8.
- **Where:** Brakkenhold, the Market Hall (y -60).
- **Why:** The minimap follows the realm the hunter is in (src/ui/hud.ts).
