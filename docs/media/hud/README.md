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
- [The workbench](#the-workbench)
- [The stash](#the-stash)
- [The hunter sheet](#the-hunter-sheet)
- [The hunters' chat](#the-hunters-chat)
- [Down in Brakkenhold](#down-in-brakkenhold)

## Exploring: the HUD at rest

<a href="exploring-p.jpg"><img src="exploring-p.jpg" height="180" alt="Exploring: the HUD at rest, portrait 402x874"></a> <a href="exploring-l.jpg"><img src="exploring-l.jpg" height="180" alt="Exploring: the HUD at rest, landscape 874x402"></a> <a href="exploring-d.jpg"><img src="exploring-d.jpg" height="180" alt="Exploring: the HUD at rest, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter on the Birch Run with the HUD at rest: the minimap with the area name and its level band and three panel buttons at the top, the tracked quest beside or under it, the four-slot weapon bar at the bottom; on touch the move stick, the tonic, jump, crouch and swap buttons. A patch of Hollow Sage by the path puts up its "Pick the sage" prompt.
- **Where:** The South Track (3, 196), main quest "Smoke over Barrow", level 4.
- **Why:** Phone first: every control sits under a thumb and nothing covers the middle of the screen (src/ui/hud.ts; layouts in src/ui/hud.css).

## Aiming down the sights

<a href="aiming-p.jpg"><img src="aiming-p.jpg" height="180" alt="Aiming down the sights, portrait 402x874"></a> <a href="aiming-l.jpg"><img src="aiming-l.jpg" height="180" alt="Aiming down the sights, landscape 874x402"></a> <a href="aiming-d.jpg"><img src="aiming-d.jpg" height="180" alt="Aiming down the sights, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** First person behind Holt's Lever Rifle with the sights raised across the meadow, a Hollowed Wolf's name plate over the front sight; the magazine count sits by the weapon name, and on touch the fire, aim and reload buttons take the right thumb. Weak: the rifle's body covers the wolf, and in portrait most of the middle of the frame.
- **Where:** Elk Meadow (-48, 33), looking west over the hunters' camp. Staged: the wolf spawned.
- **Why:** Drawing a weapon puts the camera in the hunter's eyes; third person is for walking (src/game/rig.ts, src/ui/hud.ts).

## In a fight

<a href="in-a-fight-p.jpg"><img src="in-a-fight-p.jpg" height="180" alt="In a fight, portrait 402x874"></a> <a href="in-a-fight-l.jpg"><img src="in-a-fight-l.jpg" height="180" alt="In a fight, landscape 874x402"></a> <a href="in-a-fight-d.jpg"><img src="in-a-fight-d.jpg" height="180" alt="In a fight, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Hollowed Wolves coming in past the hunters' tents: their names, levels and health bars float over them, the lever rifle's sights up, the magazine down to seven. Weak: the rifle covers the lead wolf.
- **Where:** Elk Meadow (-48, 33). Staged: the pack spawned, the hunter cannot die.
- **Why:** Feedback without opening a panel (the enemyHit, xp and loot lines in src/ui/hud.ts).

## Taking a hit

<a href="hurt-p.jpg"><img src="hurt-p.jpg" height="180" alt="Taking a hit, portrait 402x874"></a> <a href="hurt-l.jpg"><img src="hurt-l.jpg" height="180" alt="Taking a hit, landscape 874x402"></a> <a href="hurt-d.jpg"><img src="hurt-d.jpg" height="180" alt="Taking a hit, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** A Bristle Boar gores the hunter: a red arc on the ring round the hunter points to where the blow came from, and health drops to 116 of 136.
- **Where:** Elk Meadow (-48, 33). Staged: the boar spawned and the blow dealt by script.
- **Why:** The hunter must always know where a hit came from (dmgFrom in src/ui/hud.ts).

## A legend: Old Whitemuzzle

<a href="legend-p.jpg"><img src="legend-p.jpg" height="180" alt="A legend: Old Whitemuzzle, portrait 402x874"></a> <a href="legend-l.jpg"><img src="legend-l.jpg" height="180" alt="A legend: Old Whitemuzzle, landscape 874x402"></a> <a href="legend-d.jpg"><img src="legend-d.jpg" height="180" alt="A legend: Old Whitemuzzle, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Old Whitemuzzle with her pack: a legend gets the big bar across the top with her name and "Legend of the Forest", her title "Alpha of the Wolfden" in large gold letters, and a gold name plate over her. Weak: she runs in behind the hunter, and in portrait the large title prints over the bar's own name.
- **Where:** Staged in Elk Meadow (-48, 33); she lives at Greyjaw Den. Spawned and set on the hunter.
- **Why:** Ten named legends hold the side places, one per haunt (ELITES in src/game/data/enemies.ts).

## The boss bar: Garrick Vane

<a href="boss-bar-p.jpg"><img src="boss-bar-p.jpg" height="180" alt="The boss bar: Garrick Vane, portrait 402x874"></a> <a href="boss-bar-l.jpg"><img src="boss-bar-l.jpg" height="180" alt="The boss bar: Garrick Vane, landscape 874x402"></a> <a href="boss-bar-d.jpg"><img src="boss-bar-d.jpg" height="180" alt="The boss bar: Garrick Vane, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Garrick Vane on the top landing of Cinder Lookout, the bell over the hunter's head: the boss bar across the top with his counter under his name, "Ring the bell as Vane takes aim", and his taunt as a subtitle. Weak: in landscape the subtitle covers him.
- **Where:** Cinder Lookout's top landing, at level 6. Staged: the chief spawned and set on the hunter.
- **Why:** Each boss's bar says how he is beaten, and bosses talk as they fight (src/game/ai/counters.ts, bossPhase in src/ui/hud.ts).

## Talking: Maren Holt

<a href="talking-p.jpg"><img src="talking-p.jpg" height="180" alt="Talking: Maren Holt, portrait 402x874"></a> <a href="talking-l.jpg"><img src="talking-l.jpg" height="180" alt="Talking: Maren Holt, landscape 874x402"></a> <a href="talking-d.jpg"><img src="talking-d.jpg" height="180" alt="Talking: Maren Holt, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Maren Holt, the Warden, at the lodge wall, her hand open as she talks: "See that smoke? That's Barrow Sawmill." Her line is typed in the dialogue box; the camera swings round to her and the rest of the HUD steps away while she talks.
- **Where:** Hollow Lodge (-58, 116), at "Smoke over Barrow".
- **Why:** Every quest is handed over face to face, and the main story is voiced (talk in src/game/game.ts; the dialogue box in src/ui/hud.ts).

## The use prompt

<a href="prompt-p.jpg"><img src="prompt-p.jpg" height="180" alt="The use prompt, portrait 402x874"></a> <a href="prompt-l.jpg"><img src="prompt-l.jpg" height="180" alt="The use prompt, landscape 874x402"></a> <a href="prompt-d.jpg"><img src="prompt-d.jpg" height="180" alt="The use prompt, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The hunter on the Whisper Lift's platform between its pale blue lanterns: the use prompt "Ride the lift up to Silverbough"; Lisse, the lift's tender, stands at the left in landscape.
- **Where:** The Whisper Lift base (62, -48).
- **Why:** One button for everything you can use; the prompt names the act (director.focus in src/game/director.ts).

## Riding the Whisper Lift

<a href="riding-the-lift-p.jpg"><img src="riding-the-lift-p.jpg" height="180" alt="Riding the Whisper Lift, portrait 402x874"></a> <a href="riding-the-lift-l.jpg"><img src="riding-the-lift-l.jpg" height="180" alt="Riding the Whisper Lift, landscape 874x402"></a> <a href="riding-the-lift-d.jpg"><img src="riding-the-lift-d.jpg" height="180" alt="Riding the Whisper Lift, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Riding the Whisper Lift: the hunter in the open timber cage beside a baggage chest, going up between the giants' trunks, other tree platforms and stairs in the haze above. The HUD stays up for the ride.
- **Where:** The Whisper Lift, between the forest floor and Whisper Landing.
- **Why:** The realms are joined by rides, not loading screens (RIDES in src/game/data/rides.ts).

## The bag

<a href="bag-p.jpg"><img src="bag-p.jpg" height="180" alt="The bag, portrait 402x874"></a> <a href="bag-l.jpg"><img src="bag-l.jpg" height="180" alt="The bag, landscape 874x402"></a> <a href="bag-d.jpg"><img src="bag-d.jpg" height="180" alt="The bag, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The bag: the 40-slot inventory holding tonics, an Amber Root Sample and a Resin Draught, the hunter's 75 silver, health, tonics and charm count beside it, and the Items, Loadout and Hunter tabs. The panel tabs run along the bottom in portrait, down the side in landscape and along the top on desktop.
- **Where:** The bag button under the minimap, or I on a keyboard.
- **Why:** One panel frame for bag, journal, map and settings, tabbed (src/ui/panels.ts).

## The journal

<a href="journal-p.jpg"><img src="journal-p.jpg" height="180" alt="The journal, portrait 402x874"></a> <a href="journal-l.jpg"><img src="journal-l.jpg" height="180" alt="The journal, landscape 874x402"></a> <a href="journal-d.jpg"><img src="journal-d.jpg" height="180" alt="The journal, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The journal: the main story quest with its level, the lore sets (Hesketh's Journal, the Brakken Rune-Stones, the Silverbough Songleaves, Notes Left Indoors; 0 of 27 in all), the hunter's notebook of caches and puzzles, the lodge's Trophies and Deeds; beside the list the quest's text, step 1 of 8, its giver Maren Holt and its rewards (1,000 XP, 120 silver, the Barrow Service Pistol, two Resin Draughts).
- **Where:** The journal button under the minimap, or J.
- **Why:** Quests are tracked and read here (src/ui/panels.ts).

## The map

<a href="map-p.jpg"><img src="map-p.jpg" height="180" alt="The map, portrait 402x874"></a> <a href="map-l.jpg"><img src="map-l.jpg" height="180" alt="The map, landscape 874x402"></a> <a href="map-d.jpg"><img src="map-d.jpg" height="180" alt="The map, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The forest floor map, fogged where the hunter has not walked: Hollow Lodge with the quest marker and the hunter's arrow, the Stillwater, the South Track, the Heartpine and the Turning Stones to the north; a legend that now names benches, puzzles and hidden caches, zoom buttons, and tabs for the Mines, Canopy and Heartwood maps.
- **Where:** The map button, or M.
- **Why:** Four realms stacked in one place need four maps (MapPane in src/ui/panels.ts).

## Settings

<a href="settings-p.jpg"><img src="settings-p.jpg" height="180" alt="Settings, portrait 402x874"></a> <a href="settings-l.jpg"><img src="settings-l.jpg" height="180" alt="Settings, landscape 874x402"></a> <a href="settings-d.jpg"><img src="settings-d.jpg" height="180" alt="Settings, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Settings: look sensitivity for touch, mouse and gamepad, invert look, click-to-toggle or hold for the sights, aim help, the fight view (through the sights or over the shoulder) and the minimap's turn; beside or under them the field view, "Put your weapon away and hide the interface". Weak: the volume sliders sit below the fold in every view.
- **Where:** The settings button, or Esc.
- **Why:** Phones differ: the quality and sensitivity are the player's (src/ui/panels.ts).

## A merchant: Bess Carrow

<a href="merchant-p.jpg"><img src="merchant-p.jpg" height="180" alt="A merchant: Bess Carrow, portrait 402x874"></a> <a href="merchant-l.jpg"><img src="merchant-l.jpg" height="180" alt="A merchant: Bess Carrow, landscape 874x402"></a> <a href="merchant-d.jpg"><img src="merchant-d.jpg" height="180" alt="A merchant: Bess Carrow, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Bess Carrow, Lodge Quartermaster: Buy, Sell and Buy back tabs; tonics, herbs, resin, a recipe page, three charms, the Barrow Service Pistol and two "today only" goods (Raw Amber, an Antler Tine), with prices in silver and the Buy button greyed where the hunter's 75 silver is short; the Marshal's Six marked owned.
- **Where:** Hollow Lodge; talk to Bess Carrow.
- **Why:** Silver from hunting buys tonics, materials, recipes and charms; stock grows with the hunter's level and rare goods change each day (NPCS in src/game/data/npcs.ts; the shop in src/game/hobby/shop.ts).

## The hunting board

<a href="hunting-board-p.jpg"><img src="hunting-board-p.jpg" height="180" alt="The hunting board, portrait 402x874"></a> <a href="hunting-board-l.jpg"><img src="hunting-board-l.jpg" height="180" alt="The hunting board, landscape 874x402"></a> <a href="hunting-board-d.jpg"><img src="hunting-board-d.jpg" height="180" alt="The hunting board, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** Aldo Fenn's hunting board: "Three expeditions open here at level 15", then today's contracts (find a hidden cache, cull seven Bristle Boars, gather Weeping Pine), already in progress, and on desktop the bounties under them with Accept buttons. Weak: in portrait and landscape only the contracts fit.
- **Where:** Hollow Lodge, the board by the porch.
- **Why:** Daily contracts and repeatable hunts keep the forest worth walking after the story (src/ui/panels.ts); features/the-expedition-board shows it at level 15.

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

## The workbench

<a href="the-workbench-p.jpg"><img src="the-workbench-p.jpg" height="180" alt="The workbench, portrait 402x874"></a> <a href="the-workbench-l.jpg"><img src="the-workbench-l.jpg" height="180" alt="The workbench, landscape 874x402"></a> <a href="the-workbench-d.jpg"><img src="the-workbench-d.jpg" height="180" alt="The workbench, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Lodge Workbench: recipes (Pine Tonic, Resin Draught, Amber-Tipped Loads; the Sage Sachet locked until its page is bought) with what each needs against what the bag holds, and under them weapon work, the next upgrade of each gun for resin, ore and silver.
- **Where:** The bench on the Hollow Lodge porch; walk up to it and use it.
- **Why:** Gathered herbs, resin, ore and crystal turn into tonics, loads and better guns (BENCHES, RECIPES and UPGRADES in src/game/hobby/data.ts; the panel in src/ui/hobbyui.ts).

## The stash

<a href="the-stash-p.jpg"><img src="the-stash-p.jpg" height="180" alt="The stash, portrait 402x874"></a> <a href="the-stash-l.jpg"><img src="the-stash-l.jpg" height="180" alt="The stash, landscape 874x402"></a> <a href="the-stash-d.jpg"><img src="the-stash-d.jpg" height="180" alt="The stash, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Lodge Stash: Store and Take tabs, each bag item with a Store button (All for a stack), a key item marked "stays in the bag"; the chest holds 24 and the bag 40.
- **Where:** The chest at Hollow Lodge.
- **Why:** A home to keep things in, so the bag stays light (src/game/home/; the panel in src/ui/homeui.ts).

## The hunter sheet

<a href="the-hunter-p.jpg"><img src="the-hunter-p.jpg" height="180" alt="The hunter sheet, portrait 402x874"></a> <a href="the-hunter-l.jpg"><img src="the-hunter-l.jpg" height="180" alt="The hunter sheet, landscape 874x402"></a> <a href="the-hunter-d.jpg"><img src="the-hunter-d.jpg" height="180" alt="The hunter sheet, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Hunter sheet in the bag: level, experience to the next level, health, whether the hunter is rested and silver; damage per shot for every gun, body and weak spot; the load in the gun and charms worn; and the tallies of kills, falls, time, distance walked and ridden, trophies and deeds.
- **Where:** The bag, Hunter tab.
- **Why:** The numbers combat reads, in one place (the Hunter sheet in src/ui/homeui.ts).

## The hunters' chat

<a href="hunters-chat-p.jpg"><img src="hunters-chat-p.jpg" height="180" alt="The hunters' chat, portrait 402x874"></a> <a href="hunters-chat-l.jpg"><img src="hunters-chat-l.jpg" height="180" alt="The hunters' chat, landscape 874x402"></a> <a href="hunters-chat-d.jpg"><img src="hunters-chat-d.jpg" height="180" alt="The hunters' chat, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The Hunters' Horn at the left: Tamsin Reed, another hunter in the woods, calls wolves at Weir Bank, with Mark it and Thanks replies; the hunter at Hollow Lodge with Maren Holt, Bess Carrow and Aldo Fenn round the porch.
- **Where:** Hollow Lodge. Staged: the call made by script; in play the other hunters call what they see.
- **Why:** The forest has other hunters in it, simulated, who talk (the chat in src/game/life/chat.ts and chatui.ts; the hunters in src/game/life/hunters.ts).

## Down in Brakkenhold

<a href="in-the-mines-p.jpg"><img src="in-the-mines-p.jpg" height="180" alt="Down in Brakkenhold, portrait 402x874"></a> <a href="in-the-mines-l.jpg"><img src="in-the-mines-l.jpg" height="180" alt="Down in Brakkenhold, landscape 874x402"></a> <a href="in-the-mines-d.jpg"><img src="in-the-mines-d.jpg" height="180" alt="Down in Brakkenhold, desktop 1440x900"></a>

(portrait 402x874; landscape 874x402; desktop 1440x900)

- **What:** The HUD in the dwarven Market Hall: the area name and its level band (7 to 9) under the minimap, the hall's lamps and stalls behind, and four weapons in the bar at level 8.
- **Where:** Brakkenhold, the Market Hall (y -60).
- **Why:** The minimap follows the realm the hunter is in (src/ui/hud.ts).
