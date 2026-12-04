# Zone review, round 2: Pine Hollow

> Written by: Claude (Opus 5.5 merger lane)

A review of this game as an MMO zone, made 2026-12-04 at commit
`035c546`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R2.md`
beside this file is the build brief that follows from it.

**Evidence paths.** `O/` and `C/` are the Opus reviewer's shots and
logs and the Codex reviewer's captures and logs; they are kept outside
this repo. `CS/` and `Z/` are this repo at the commit above, and `M/`
is its `docs/media/`.

## Category and overall scores

| Category                    | Merged | `?` | Opus | Codex |
|-----------------------------|-------:|----:|-----:|------:|
| G  Graphics                 |   6.83 |   0 | 6.33 |  7.33 |
| W  Zone, content, world     |   7.00 |   0 | 6.75 |  7.08 |
| M  Good and fun MMO         |   6.92 |   0 | 6.83 |  7.17 |
| A  Animated and detailed    |   5.88 |   0 | 5.29 |  6.88 |
| U  UI and HUD               |   6.40 |   1 | 6.40 |  7.10 |
| P  Polished, no slop        |   5.50 |   1 | 5.50 |  6.33 |
| **Overall**                 | **6.42** | **2** | 6.18 |  6.98 |

A category is the average of its scored criteria; the overall is the
average of the six categories. U4 and P6 are `?` in both drafts and
here, per the rubric.

## Scores

| Id  | Mrg | Op | Cx | In one line                                        |
|-----|----:|---:|---:|----------------------------------------------------|
| G1  |   7 |  6 |  8 | real mood from the first frame; models break it    |
| G2  |   7 |  6 |  8 | dressed hubs and camps; a few stand-in props       |
| G3  |   7 |  7 |  7 | fog, dawn shafts, warm halls; fixed sun, murk      |
| G4  |   6 |  6 |  6 | set views framed; foliage-cam and pale slabs       |
| G5  |   8 |  7 |  8 | forest, mines, crystal, canopy, crown read at once |
| G6  |   6 |  6 |  7 | rain, embers, telegraphs; green wash, flat smoke   |
| W1  |   6 |  6 |  6 | clear waypoint and hook; wolves scatter            |
| W2  |   8 |  8 |  8 | 5 bands, 3 realms and the Heartpine, dense places  |
| W3  |   7 |  7 |  7 | 9-quest arc with reveals and physical payoffs      |
| W4  |   7 |  7 |  7 | 3-5 types a band, rares, legends; wolf-heavy start |
| W5  |   7 |  6 |  8 | bosses staged; weak King, legends stack            |
| W6  |   7 |  7 |  7 | defenses, raids, forge hold, contracts, bounties   |
| W7  |   7 |  6 |  8 | horse, cart, lift, lantern puzzle; rides on rails  |
| W8  |   8 |  6 |  8 | rumour to journal to crate, paid twice; one found  |
| W9  |   7 |  7 |  6 | both 15 min samples in band; bunched, some quiet   |
| W10 |   5 |  6 |  5 | roads and route line; bridge and bank traps        |
| W11 |   8 |  8 |  7 | herald, timer, joiners, smoke, real fail branches  |
| W12 |   7 |  7 |  8 | stacked realms to the crown; reveals ride on rails |
| M1  |   7 |  7 |  7 | hunters call, assist and answer; events run alone  |
| M2  |   7 |  7 |  7 | L1-15, band banners, levels on nameplates          |
| M3  |   8 |  8 |  8 | Hollow Lodge: board, vendor, trophies, talkers     |
| M4  |   7 |  7 |  7 | accept, track, turn in, buy, sell, buy back, reply |
| M5  |   7 |  6 |  8 | charm bought from earnings; late silver piles up   |
| M6  |   6 |  7 |  6 | fight, level, new gun; slow opening hunt           |
| M7  |   6 |  6 |  6 | telegraphs, weak points, dodge; too many attackers |
| M8  |   6 |  6 |  7 | run, swim, horse gaits; banks stall the hunter     |
| M9  |   8 |  8 |  8 | drawn gun goes first person; right-click toggles   |
| M10 |   8 |  8 |  8 | place themes, layered guns, voices; sound is ?     |
| M11 |   6 |  6 |  7 | rain, dailies, legends, collections; no day/night  |
| M12 |   7 |  6 |  7 | both would play another, not eagerly               |
| A1  |   6 |  6 |  6 | hooded hunter, quiver, pouches; plain face         |
| A2  |   6 |  ? |  7 | run, jump, swim, dodge read; strides in place      |
| A3  |   6 |  5 |  8 | kick, bolt, reloads, dissolves; two block sights   |
| A4  |   6 |  6 |  7 | boar, treant, automaton good; planks, blob, neon   |
| A5  |   6 |  6 |  7 | windups, staggers; slides, stiff fliers            |
| A6  |   5 |  4 |  6 | races and roles read; crude, cloned human faces    |
| A7  |   6 |  5 |  7 | routines and talk gestures; one stiff pose         |
| A8  |   6 |  5 |  7 | horse rides at two gaits; blocky, flat birds       |
| U1  |   7 |  7 |  8 | serif title over live pond; settings trap          |
| U2  |   7 |  6 |  8 | live scene, stepped captions, tip; little to study |
| U3  |   5 |  6 |  5 | HP in combat only; horn card and toasts crowd it   |
| U4  |   ? |  ? |  ? | ? per the rubric; emulated layout notes below      |
| U5  |   5 |  4 |  7 | clean, essentials at the edges; no MMO furniture   |
| U6  |   7 |  7 |  7 | parchment, route, threat dots, floor plans below   |
| U7  |   7 |  7 |  8 | fog, legend, route, realm tabs                     |
| U8  |   7 |  7 |  8 | bag, loadout, hunter sheet, charm preview          |
| U9  |   7 |  8 |  6 | step and count always shown; wave count off by one |
| U10 |   6 |  6 |  7 | quick clean shop; chat is a pop-up card            |
| U11 |   6 |  6 |  7 | no dev chrome; key hints on the touch layout       |
| P1  |   5 |  4 |  7 | box wagon, red forge cube, block gun sights        |
| P2  |   5 |  5 |  6 | one palette; finish swings within a frame          |
| P3  |   5 |  5 |  6 | hubs hold up; smears, slabs, dark voids            |
| P4  |   5 |  6 |  5 | no floats or jitter; bridge and bank snags         |
| P5  |   6 |  6 |  7 | no errors in hours; title, camp and bench traps    |
| P6  |   ? |  ? |  ? | ? per the rubric; headless numbers below           |
| P7  |   7 |  7 |  7 | bot L1 to King, deaths respawn, ending card        |

## Disagreements

Four criteria differed by 3 or more or had one `?`. U4 and P6 are `?`
in both drafts, so they are not disagreements. All four were settled
from the captures both lanes cite, plus the re-shot media for two;
no fresh play was needed.

| Id | Opus | Codex | Merged | Settled by                              |
|----|-----:|------:|-------:|-----------------------------------------|
| A2 | ?    | 7     | 6      | Codex clips C/79, C/94, C/47            |
| A3 | 5    | 8     | 6      | OS/78, OS/80, C/141, C/108, M/hud aiming |
| U5 | 4    | 7     | 5      | OS/74, C/150, M/hud/in-a-fight-d.jpg    |
| P1 | 4    | 7     | 5      | OS/47, OS/48, OB/s-17, C/141, M aiming  |

- **A2 (? / 7, merged 6).** Opus captured nothing of the hunter's own
  motion. I cut Codex's clips into frame strips: the run cycle, a
  jump with arms out and swimming at chest depth read, and Codex
  logged the dodge. The same clips show the hunter stuck in the river
  under the bridge and in awkward poses against the Castor Wood bank
  while barely moving, and no one saw climbing or feet planted on a
  slope. Readable but plain, so 6, not 7.
- **A3 (5 / 8, merged 6).** Codex's 8 rests on the Lodge Rifle, which
  is well modelled with a real kick and bolt (C/15, C/17). But Codex's
  own clips show the problem Opus scored: the Thunderbore's aimed view
  is a flat black block (C/141) and the lever rifle's a brass-and-red
  block (C/108). The media lane's current take (M/hud/aiming-d.jpg)
  shows the same lever block. The motion earns a 7 or 8; two guns
  that look like blocks when aimed pull it down to 6.
- **U5 (4 / 7, merged 5).** Both lanes' desktop frames, and the
  current M/hud/in-a-fight-d.jpg, show the same HUD: minimap, tracker,
  four numbered weapon slots with ammo, HP and level in combat, and a
  boss bar. It is clean and works, which is more than Opus's 4, but
  it has no chat window, target or party frames or buff row, so it is
  not the "full MMO HUD (GW2, Black Desert)" U5 asks for. Decent but
  plain: 5.
- **P1 (4 / 7, merged 5).** Opus's stand-ins are real and on the
  played path: the Wounded Carter's wagon is a red box with a lantern
  stick (OS/47, OS/48), the Great Forge has a plain red cube (OB/s-17),
  and the two aimed views above are blocks. Codex's finished camps,
  bridge, lift and stalls are also real, and the stand-ins are a
  handful in a large finished world. Between the two: 5.

**Other merge calls (differences of 2).** Where one lane played a
part and the other saw it only through the bot or the code, the
played score was kept unless its own weakness text pulled it down:
W8 = 8 (Codex found a cache by hand and it paid twice; Opus found
none), G5 = 8 (each realm shot in play). W7, W5, W12 and M5 stayed
at 7: Codex played them, but the rides carry you, the King's model
is weak and two legends were fought by accident, and silver piles up
late. Each 8 or above on this page is backed by a played shot from at
least one lane, not only a library frame.

## G: Graphics

**G1 Look and feel: 7** (Opus 6, Codex 8)

*Strength:* It has a real mood from the first frame: the cream serif title over the live pond and lodge, then the South Track's tall red-barked pines, birches and fern floor under fog and low gold shafts. The Whisper Lift keeps the same trunks as the supports of a city above the branches, and the canopy wardpost's spiral stair round a trunk is a picture.

*Weakness:* The spell breaks when a model comes close: the lever rifle's and Thunderbore's aimed views are flat blocks, faces are simple, Duskmantle has stepped-plank wings, the Hollow King flat neon-green antlers and Glimmerdeep untextured crystal prisms. Fine foliage and shadows lose definition in motion at phone tier.

*Evidence:* OS/02, OS/74, OS/75, OS/80, OB/s-19, OB/s-25, OB/s-35, C/04, C/11, C/119, C/127, C/148, C/150.

**G2 Detail of the zone: 7** (Opus 6, Codex 8)

*Strength:* The hubs are dressed: the lodge's stacked logs, lamp glass, mossy roof and workyard; Tanner's Camp with drying racks, pegged canvas and a working fire; the sawmill's stacked boards; the Brakkenhold market hall in wet stone with strung lamps, stocked stalls, cloth awnings, braziers and embers. Ferns and grass are dense on the forest floor.

*Weakness:* Up close some materials smear (a fallen log's stretched bark) and some slopes turn to stretched grass and bark where the camera closes in; the market's brick courses and repeated stall fronts tile from wide angles. Stand-in props sit in played scenes: the Wounded Carter's wagon is a red box, the Great Forge has a plain red cube and the thane's table a flat glowing slab.

*Evidence:* OS/14, OS/47, OS/48, OB/s-1, OB/s-12, OB/s-17, OB/s-28, C/11, C/54, C/80, C/113, C/114-market-south, C/115.

**G3 Light and image: 7** (Opus 7, Codex 7)

*Strength:* Light does the most work: fog depth and low dawn shafts in the forest, warm lodge lamps on the porch, torch and brazier pools and reflections in the dwarven halls, a pale cool sky over Silverbough and sap-gold rings on the crown. Rain on the bridge scene is convincing.

*Weakness:* The sun is fixed in the morning, so there is no day and night to vary it. The deep mine galleries and the market's dark ceiling fall into murk, and the Reed Turn smoke can swallow the centre of the frame as a flat sheet.

*Evidence:* OS/39, OS/74, OS/76, OB/s-6, OB/s-12, OB/s-30, OB/s-35, C/04, C/11, C/42, C/114-market-east, C/143.

**G4 Composition: 6** (Opus 6, Codex 6)

*Strength:* Set views are framed: the lodge entrance, the water-level dock, the bridge onto the canopy wardpost, Garrick Vane under a lantern on the lookout deck and Silverbough's plaza with rope bridges behind. The Whisper Lift reveals the platforms in stages, and a dithered hole keeps the hunter visible behind a trunk.

*Weakness:* The angles a player finds while moving vary sharply: a dead branch, bank or close stippled pine frond often crosses much of the portrait frame, near occluders render as pale flat slabs, and in dense foliage the camera ends up in branches with a dark, muddy frame.

*Evidence:* OS/29, OS/34, OS/37, OS/43, OS/65, OS/76, OB/s-3, OB/s-25, C/08, C/12, C/40, C/80, C/91, C/127.

**G5 Biomes look distinct: 8** (Opus 7, Codex 8)

*Strength:* The stacked realms read at a glance by shape, colour and light: Stillwater's misty fern forest, Brakkenhold's warm stone market, Glimmer Drift's violet and cyan crystal, Silverbough's pale suspended decks, the orange ribbed Heartchamber and the sky-open Crown, all in played shots. Every band also has its own banner and level range.

*Weakness:* At ground level the forest bands blur: Stillwater, Ashridge and the Greywood share fern-and-pine ground and tree silhouettes between landmarks, so only the realm changes give a hard break. The crystal cave turns to saturated prisms with less material detail than the tunnels round it.

*Evidence:* OS/74, OS/76, OS/83, OB/s-2, OB/s-6, OB/s-14, OB/s-35, C/04, C/110, C/114-market-east, C/119, C/130, C/140, C/143.

**G6 Effects: 6** (Opus 6, Codex 7)

*Strength:* Rain streaks and wet light, embers over braziers and the forge, water that reflects cliffs and the hunter, and amber pulse lines in the chambers. Damage numbers, a x2 weak-point pop and orange ground telegraph rings read in fights; kills come apart into light, which fits the fiction, and the Crown's anticipation rings separate a threat from the dressing.

*Weakness:* The Hollow King's attack washes the whole screen flat green, and the Reed Turn smoke column hides much of the view where it meets the ground. Muzzle and impact effects are small next to the oversized view model, and bright crystals and weapon flashes read as flat colour beside the detailed world.

*Evidence:* OS/39, OS/83, OB/s-5, OB/s-12, OB/s-17, OB/s-36, C/13, C/46, C/123, C/149.

## W: Good zone, good content, good world

**W1 First five minutes: 6** (Opus 6, Codex 6)

*Strength:* The way is clear: a start sign, a "Stillwater Woods, Levels 1-3" banner, a lit signpost and a waypoint with a route line to the lodge, found at 61 s, with Maren talking at 87 s. She gives the strange wolves a reason, and the first fight at 178 s ends on the hook "They came apart into light. Not blood. Light."

*Weakness:* The road bends before the lodge and the waypoint draws a line across rough ground; in the crowded lodge a talk prompt on Maren took fiddling. The first hunt then spreads into shoreline approaches and fleeing, resetting wolves before the rifle loop settles. On desktop, closing Settings on the title leaves the pointer locked, so NEW JOURNEY can't be clicked until Esc.

*Evidence:* OS/02, OS/03, OS/10, OS/11, OS/17, OW9 0-193, C/04, C/09, C/11, C/17, C/22.

**W2 Zone depth: 8** (Opus 8, Codex 8)

*Strength:* Five level bands across a surface forest of camps and industry, the Brakkenhold mines with a real underground market, the Silverbough canopy and the Heartpine to its crown. Dozens of named places each carry an area name and band, with 19 regular enemy types, 10 legends and 6 bosses, and the bands change the physical plan as well as the enemies: a cramped cave fight, an exposed canopy fight.

*Weakness:* Some forest stretches separate sites with a long rough traverse, and both lanes travelled the later bands by teleport or staged travel, so the walk between places past band 1-3 was not felt. Some main-path places are a room and a count ("Clear the crawlers 0/5").

*Evidence:* OB/s-1 to s-37, C/54, C/104, C/113, C/117, C/130, C/143, C/148, C/desktop-play.json.

**W3 Zone quests: 7** (Opus 7, Codex 7)

*Strength:* A nine-quest main arc (Amber in the Tracks to The Hollow King) with 11 side quests besides. Steps carry reveals ("Root as thick as my arm, running north", "Somewhere far below, a bell answers") and physical payoffs: the root sample, the lanterns, the planted heart-seed. Every main quest pays a new weapon (Marshal's Six, Vane's Windlass Crossbow, Starstring), and Aldo's tanner lead and the board share the same geography.

*Weakness:* The steps lean on kill counts and talk-to, and the wolf and boar counts form long stretches between the opening's other verbs. Story state leaks: Willem talks of his mending leg at his camp before Aldo has asked you to find him. Only the first chapter and a half was played by hand in either lane.

*Evidence:* OS/41, OS/43, OB/s-5, OB/s-28, OW9 61-908, C/11, C/55, C/67, C/70, C/72, C/78, C/145.

**W4 Zone enemies: 7** (Opus 7, Codex 7)

*Strength:* Three to five types a band (wolf, boar, stag; hound, poacher, trapper, bear; crawler, bat, automaton; gloomwing, sentinel, wisp; stalker, treant, heartwisp), each with a rare variant; a rare Ironbristle Boar became a lodge trophy. Named legends stand as soft gates (Old Whitemuzzle, Garrick Vane, Duskmantle, Old Greybark), and the automaton, sentinels and treant give later bands different matchups.

*Weakness:* The opening and its first event use several groups of the same wolf behaviour before the later types arrive, and some rare reads rest on a nameplate, glow or size rather than a new attack. Legends roam close enough to stack: the Amber Hart walked into the Old Greybark fight with both bars up.

*Evidence:* OS/66, OS/67, OS/83, OB/s-3, OB/s-17, OB/s-19, OB/s-30, OW9 908, C/47, C/57, C/86, C/108, C/122, C/131, C/141.

**W5 Special bosses: 7** (Opus 6, Codex 8)

*Strength:* Old Whitemuzzle waits in a named den with a title bar, Garrick Vane taunts at the top of the Cinder Lookout ("Up all those stairs, just to die at the top") and the Taproot Engine has its own round arena with adds. The Hollow King is fought on the crown with his own story step, title bar and opening line, a readable charge, stomp, antler and root sequence and adds as his health falls. Legends get an entrance, a trick and a trophy.

*Weakness:* The King is a stump body with flat neon antlers, short of a final-boss set piece, and his later phases fill a narrow view with summons; Whitemuzzle leans on ordinary wolf attacks. Two legends were fought at once by accident (Greybark and the Amber Hart), which this criterion rules out. The room's bot fought some or all of the three bosses in both lanes.

*Evidence:* OS/83, OS/84, OB/s-3, OB/s-32, OB/s-35, OB/s-36, C/57, C/148, C/149, C/150, C/153, C/158, C/crown-proof.json.

**W6 Combat activities: 7** (Opus 7, Codex 7)

*Strength:* The fights differ in kind: the Reed Turn defense on a 150 s timer with answering hunters, two-wave road ambushes, a three-wave Tanner's Camp raid, the Barrow Sawmill waves, "hold the forge while it comes up to heat", the Cart Station Siege, camp clears with NPC assists, board contracts and bounties, a claimable cache contract, and legend hunts.

*Weakness:* The wave fights mostly ask the same shoot-and-clear loop, with the setting supplying the variety, and much of the rest is "kill N here". The Wounded Carter is a 54 m walk beside a box with no threat, and terrain and retreat behaviour can turn the last target into prolonged cleanup.

*Evidence:* OS/33-39, OS/47, OS/52, OS/53, OS/72, OS/73, OB/s-17, OB/s-30, C/47, C/57, C/72, C/74, C/108, C/149.

**W7 Non-combat activities: 7** (Opus 6, Codex 8)

*Strength:* Codex played most of it: swimming the pond, a rumour-led crate, the lodge horse, the Glimmerdeep cart, the Whisper Lift, and the five Night Lanterns solved from their songleaf clue for a recipe and a chest. A canoe, a zipline, herb, resin and ore gathering, bench crafting, weapon work and 27 lore pieces exist besides.

*Weakness:* The cart and lift do the moving once boarded and there are no races. Overland exploration off the rides hits slopes and ledges with very specific escape angles, and Opus tried only the horse and the crafting sheet by hand.

*Evidence:* OS/58, OS/62-64, OB/s-23, C/13, C/40, C/94, C/111, C/117, C/127, C/134, C/136.

**W8 Exploring pays: 8** (Opus 6, Codex 8)

*Strength:* The hints point at real places: Bess's rumour names one, the journal records it, and the Smuggler's Crate has its own prompt above the pond. The find paid 40 silver, a recipe and a level, then counted for a daily contract at the board, so it paid twice. The journal tracks lore 0/27, caches 0/24 and trophies 0/35, and recipes say where they are hidden.

*Weakness:* The last stretch to the crate crosses an awkward bank from below, and the minimap shows the stash at short range, so the written clue does less work once you are near. Only one cache was found by hand across both lanes.

*Evidence:* OS/58, OB/s-23, OW9 61, 634, 698, C/34, C/40, C/41, C/74.

**W9 Density and flow: 7** (Opus 7, Codex 6)

*Strength:* Both hand-played 15 minutes land in band. Opus: 29 notices in about 930 s (one every 32 s), an interaction every one to two minutes and four set pieces. Codex: 24 notices (mean 38 s), 14 interactions (mean 64 s) and two set pieces (mean 7:30), with a first story payoff, a cache diversion, a defense and an elite.

*Weakness:* Events bunch around the lodge and the Reed Turn. Opus had two dead stretches (a 105 s walk back to Maren, an 89 s ride to Tanner's Camp) and a 73 s quiet escort; Codex's longest notice gap was 1:57, and its last eight minutes, slowed by terrain snags, had no set piece.

*Evidence:* OW9, OS/10-73, C/w9-events.tsv, C/hand-play.json, C/46, C/58, C/70, C/80.

**W10 Built well: 5** (Opus 6, Codex 5)

*Strength:* Roads, signposts, the bridge and a dotted route line lead everywhere either lane walked, and the test suite checks walkable town paths and road band bleed. A hunter who lands in the river can swim west and climb out at a shallower bank.

*Weakness:* Southbound near the bridge edge the hunter drops off the deck into the river and against the abutment, where forward and jump make almost no progress (seen in the clip); Castor Wood and the Amber Shore need repeated heading changes or a sideways jump. The gate-hall camp never spawns while you stand in its 20 m radius (spawns need 26 m), the archive bench 1.6 m from Caelith takes his E prompt, and the packed lodge makes talk fiddly.

*Evidence:* OS/16, OS/17, OB/s-6 to s-11, OB/s-23, C/60, C/65, C/79, C/80, C/82, C/94.

**W11 Happenings: 8** (Opus 8, Codex 7)

*Strength:* Timer, fail branch and far signal are all there: a herald with distance and countdown ("Horn to the east, 110 m: Wolves at the Reed Turn in 30 s, 3 hunters on their way"), a map mark and a tall smoke column, a Join prompt, answering NPC hunters, waves and a 150 s timer. The fail branches are real: Codex timed out the Reed Turn and later met replacement wolves at the crossing, and Opus saw Howl over Stillwater and The Greywood Stirs fail.

*Weakness:* At ground level the smoke becomes a nearly flat screen that hides the approach. The tracker counts one wave ahead of the toast ("Wave 2 of 2" against "Wave 1 of 2"; the sawmill does the same), so the player gets two reads of the threat. The Wounded Carter has no stakes.

*Evidence:* OS/33-39, OS/72, OS/73, OW9 209-332, 437-540, 648-791, 898-928, C/42, C/46, C/47, C/50, C/61, C/107.

**W12 Pillars and signature: 7** (Opus 7, Codex 8)

*Strength:* The stacked realms are the signature: down the Cinder Lookout, under Brakkenhold to the Taproot Engine, up the Whisper Lift as ground fog gives way to inhabited decks among the same trunks, then planting the heart-seed, riding the waking sap and reaching the crown. The closing card "The Heartpine Wakes / Sap runs gold again" lands it, and the writing has charm.

*Weakness:* The signature moments are mostly visual set-ups delivered on a prescribed ride, and the crown fight is stand-and-shoot against a weak boss model. Rough approaches between landmarks and low-detail faces weaken the journey between reveals.

*Evidence:* OS/77, OB/s-3, OB/s-6, OB/s-25, OB/s-32, OB/s-35, C/127, C/129, C/130, C/145, C/147, C/148.

## M: Good and fun MMO

**M1 Feels alive: 7** (Opus 7, Codex 7)

*Strength:* About 43 named townsfolk walk between posts, and Maren, Aldo and Bess change places as you return. NPC hunters radio sightings ("Saw Bears round Cinder Scree"), mark leads, run in to assist at camps and come to defenses, and happenings start and fail without you. The lodge crowd at the board looks like a busy hub.

*Weakness:* The "other adventurers" are mostly lines in a card that fires every 30-90 s with fixed replies and reads as spam, rarely bodies met in the field. Some NPCs run ahead of the story, like Willem and his mended leg.

*Evidence:* OS/24, OS/33, OS/49, OW9, C/11, C/42, C/46, C/55, C/77.

**M2 Levels and bands: 7** (Opus 7, Codex 7)

*Strength:* Level 1 to 15 across five banded zones with banners ("Ashridge, Levels 4-6"), the level on every nameplate ("9 Cave Crawler"), a level-up card and "Next: ..., from Aldo Fenn" givers. Kills give XP, and the Hunter sheet shows the next threshold, health growth and damage changes.

*Weakness:* Quest turn-ins and discoveries outweigh kill XP (+4800 for Above the Boughs). There is no grey or yellow "!" by level, and the board took a level-3 hunt at level 2 and offers a level-14 bounty with little warning.

*Evidence:* OS/24, OS/83, OB/s-2, OB/s-12, OB/s-28, C/32, C/41, C/58, C/72, C/104, C/140, C/hand-play.json.

**M3 A hub: 8** (Opus 8, Codex 8)

*Strength:* Hollow Lodge puts a warden, huntmaster, vendor and stablehand in one yard, with a hunting board of daily claims, named bounties and story-locked notices, a trophy wall and a horse paddock; Maren and others talk with reply choices. The Brakkenhold Market Hall and the Silverbough plaza are second hubs.

*Weakness:* The lodge is crowded enough that ranging for a talk prompt picks the wrong person, and the NPCs look alike, so finding the one you want is by nameplate. The board's cards need a stronger danger signal.

*Evidence:* OS/49-56, OS/76, OB/s-12, C/09, C/11, C/28, C/72, C/74, C/78.

**M4 Quests, chat, shops work: 7** (Opus 7, Codex 7)

*Strength:* Accept, track and turn in all work (Maren's hand-in, Aldo's next chapter, the Whitemuzzle bounty), and board contracts auto-accept and report "claim it at the board". Buy, sell and buy back ran at Bess (a pelt sold and bought back, a charm bought), and the horn's quick replies work.

*Weakness:* Sell "ALL" sold the tonics with the junk, and Opus later died without them. Contract-done toasts repeat three at a time. The horn is a few authored replies that take the centre, and a nearby event's Join prompt took the first press on Maren's porch.

*Evidence:* OS/52-56, OB/s-2, OW9 808-908, C/28, C/30, C/69, C/70, C/74, C/75, C/77.

**M5 Loot and economy: 7** (Opus 6, Codex 8)

*Strength:* Pelts, silver, tonics and weapons link combat and quests: Codex bought a 100-silver Sage Sachet from play earnings, raising max health from 112 to 122 with a move bonus. A crafting sheet makes tonics and draughts and does weapon work for 60 silver plus resin and ore, and rares and legends give trophies.

*Weakness:* Early kills give little spending power (the first tonic costs 20 silver; the quickest upgrade came from the cache and a daily). Late, the sink runs dry: the bot had 2,144 silver by the canopy with nothing pressing to buy. Gear beyond weapons is charms only, and drops don't change a build.

*Evidence:* OS/55-57, OB/s-23, C/29, C/30, C/41, C/70, C/74, C/76.

**M6 Core loop: 6** (Opus 7, Codex 6)

*Strength:* The loop is visible: fight, level, get a new weapon at each main quest, then a harder band. Opus's 15 minutes ended on a payoff (a rare boar trophy, a deed, the Tanner's Camp Raid starting); Codex's brought wolf loot, a root sample, the revolver and a bought charm, and the two guns have different reload and attack rhythms.

*Weakness:* The first quest keeps you on the starting rifle while wounded wolves flee and reset along the pond, so the starter reward came at about ten active minutes. Weapon unlocks come from quests, not from fighting well, and the next chapter returns to counts on uneven ground with long walks between payoffs.

*Evidence:* OW9 443, 908, OB/s-5, OB/s-28, C/17, C/64, C/67, C/70, C/76, C/85, C/hand-play.json.

**M7 Combat is fun: 6** (Opus 6, Codex 6)

*Strength:* Ground telegraph rings and arcs, x2 weak points, stagger, recover and flee states, and camp assists. The charge, lunge, thorns and heavy attacks ask for different timing, the dodge changes the angle, and the guns differ (bolt, lever, revolver, bow, crossbow, charge drum); on clear ground, aiming for weak spots is satisfying.

*Weakness:* More than two attackers is normal: a wolf joined the boars and killed Opus, at L15 four stalkers, a treant and two legends engaged at once, and hounds wind up together. No off-screen warning was seen. Reeds and slopes hide targets or hold the hunter, and animals flee and heal before the exchange ends.

*Evidence:* OS/24-28, OS/66-70, OS/80, OS/83, OS/84, OW9 834, C/17, C/47, C/85, C/108, C/131, C/149.

**M8 Movement and mounts: 6** (Opus 6, Codex 7)

*Strength:* Run, hop, swim and dodge have distinct speeds and silhouettes, and sprint pace is fine. The horse comes on a whistle, shows mounted buttons and covered about 49 m on open ground across a trot and a faster sprint with visible gait changes; lifts, a cart, a canoe and a zipline join the realms.

*Weakness:* The bridge shoulder and several forest banks bring forward motion almost to a stop until you turn or jump across the slope, seen in two clips. The paddock is cramped, climbing went untested, and once at L15 the hunter would not move for some seconds while attacked.

*Evidence:* OS/62-65, C/13, C/79, C/94, C/102, C/111, C/horse-play.json.

**M9 Camera controls: 8** (Opus 8, Codex 8)

*Strength:* Third person when holstered; drawing any ranged weapon goes smoothly to first person, as the camera rule (third person, first person while the bow is drawn) asks. Right-click toggles the sights by default (hold is a setting) and the next right-click lowers them; over-the-shoulder is an option, and the talk camera frames the speaker cleanly.

*Weakness:* The first-person view model is very large, about 40 % of a portrait screen and more when aimed in landscape. The first right-click after a panel can be eaten reacquiring pointer lock.

*Evidence:* OS/03, OS/23, OS/24, OS/75, OB/s-1, C/15, C/109, C/138, C/desktop-camera.json.

**M10 Audio (coverage): 8** (Opus 8, Codex 8)

*Strength:* Generative calm themes by place (lodge, Stillwater, Ashridge, the east, the Hush, the Heartpine, elven, dwarven) with tension, combat, boss and victory cues; a live Web Audio trace switched into combat, dwarven and elven music. Four-layer shots with bolt and reload sounds, voices for 14 creature archetypes, wind-ups timed to the telegraph, surface impacts and footsteps, ride and mechanism cues, and ambience beds with weather and positioned loops.

*Weakness:* Everything is synthesised in code with no samples, and some layered requests are culled by distance or cooldown; whether it sounds rich is `?` until Jake listens. A dodge sound waits for an event that does not exist yet.

*Evidence:* src/audio/*.ts and docs/AUDIO.md at 035c546, C/desktop-play.json, C/landscape-play.json, C/horse-play.json, C/117, C/122, C/127.

**M11 World systems and return: 6** (Opus 6, Codex 7)

*Strength:* Rain cycles over the forest and the mist clears in stretches. Daily contracts with a streak, 10 legends that still roam after the ending, 35 trophies, 27 lore pieces, 24 caches, puzzles, recipes and named bounties give returns; "Keep Wandering" continues the save, and a failed happening changes the crossing you pass later.

*Weakness:* There is no day and night: the sun stays at its morning angle. The reasons to return are mostly checklists, with more repetition between goals than in the first finds.

*Evidence:* OS/39, OS/58, OS/77, OB/s-5, C/04, C/33, C/61, C/72, C/74, C/136, C/159, C/160.

**M12 Verdict: 7** (Opus 6, Codex 7)

*Strength:* Both lanes would play another zone like it: the climb from local places to a larger realm and a specific boss arena is complete, the happenings make the forest busy, and the move from rifle to bow and from docks to decks makes you want the next area.

*Weakness:* Neither eagerly: the long opening wolf wrangle, crowded later fights and models that undersell the big moments drag on it. It wants a cleaner first hunt and better escape routes before another long start.

*Evidence:* OB/s-1 to s-37, C/17, C/70, C/127, C/151, C/158, C/crown-proof.json.

## A: Well animated, well detailed

**A1 Main character model: 6** (Opus 6, Codex 6)

*Strength:* A hooded green-cloaked hunter with a quiver, belt pouches, wrist guards, boots and a slung weapon that changes with the loadout, on style and readable from behind. The Lodge Rifle's first-person gloves and stock are finished.

*Weakness:* The face is plain and doll-like, and fingers and lower outfit are simple at talk distance. Gear doesn't show: a charm changes the stats only, and it is the same cloak at L15.

*Evidence:* OS/65, OB/s-1, OB/s-6, C/10, C/15, C/76, C/91, C/114-market-south.

**A2 Main character motion: 6** (Opus ?, Codex 7)

*Strength:* Codex's clips show readable short turns, a run cycle, a jump and landing, swimming strokes and the dodge, with the coat and held gear following the body as the hunter settles onto slopes.

*Weakness:* Near banks the stride runs on the spot against a hunter who isn't moving, and steep slope recoveries put the camera and body in unstable poses. Climbing and feet on slopes were not seen closely, and Opus captured none of it.

*Evidence:* C/13, C/47, C/79, C/94.

**A3 Combat animations: 6** (Opus 5, Codex 8)

*Strength:* The Lodge Rifle has a sharp kick and a visible bolt, the revolver its own rhythm, and the lever and carbine their own cadences, with reloads that play. Enemies flinch and stagger, kills dissolve into light and damage numbers pop.

*Weakness:* Two aimed views are flat blocks over the target, the lever rifle a brass-and-red block and the Thunderbore a black one, in both lanes' play and in the re-shot media; NEXT.md owns the lever problem and it is in this build. Gloved hands are blocky, no hit-stop was seen, and dissolving deaths behind the big view model can hide where a shot landed.

*Evidence:* OS/24, OS/78, OS/80, OB/s-19, OB/s-30, C/15, C/17, C/85, C/108, C/122, C/141, M/hud/aiming-d.jpg.

**A4 Enemy models: 6** (Opus 6, Codex 7)

*Strength:* Several models are good and distinct by silhouette: a bristly boar with amber cracks, Old Greybark's green-veined bark, riveted green-lit automatons, a clear spider-shaped crawler, the sentinels and the treant. The King's bright antlers find him across the Crown.

*Weakness:* Duskmantle's wings are stepped planks, the Amber Hart's body is a fuzzy blob, the King is a stump body with flat neon antlers and Whitemuzzle is mostly a bigger, brighter wolf. Heads and limbs are simple near the camera.

*Evidence:* OS/66, OS/67, OS/80, OS/83, OB/s-17, OB/s-19, OB/s-32, OB/s-35, C/58, C/122, C/132, C/140, C/148, C/150.

**A5 Enemy animations: 6** (Opus 6, Codex 7)

*Strength:* Windup, attack, recover (a punish window), stagger, flee and return all show; wolves crouch and lunge, boars charge and gore, and the constructs and King have their own anticipation shapes with ground arcs and rings. Flinches and a collapse or dissolve end the exchange, and legends have tricks such as a frenzy.

*Weakness:* Animals slide visibly when backing away on a slope, and short windups at low angles are hard to read with several targets close. The fliers read as rigid shapes, not wingbeats, and idle and move cycles weren't studied closely.

*Evidence:* OS/66, OS/67, OS/83, OB/s-19, C/17, C/85, C/108, C/122, C/131, C/149.

**A6 NPC models: 5** (Opus 4, Codex 6)

*Strength:* Roles and races read: Maren's hood and cloak, the camp workers' plain clothes, bearded dwarves in gold (Halvra, the thane), pale robed elves (Ilenne), and traders and workers who suit the market.

*Weakness:* Humans are crude at talk distance, with simple faces and hands and the same body and outfit again and again, so lodge workers are told apart by nameplate. Beside the dressed hubs they read close to placeholder.

*Evidence:* OS/17, OS/50, OS/76, OB/s-1, OB/s-12, C/11, C/55, C/71, C/114-market-south, C/115.

**A7 NPC animations: 6** (Opus 5, Codex 7)

*Strength:* Townsfolk walk between posts and change places in the lodge; talkers face you and gesture with a raised hand in a staged two-shot, and answering hunters leave their posts to help.

*Weakness:* The gesture is one stiff pose and the faces carry none of the text's emotion. Crowds share idle poses, and no NPC reacted when a fight passed through the lodge or a camp.

*Evidence:* OS/49, OS/76, OB/s-1, OB/s-12, C/11, C/42, C/47, C/78, C/114-market-east.

**A8 Mounts and creatures: 6** (Opus 5, Codex 7)

*Strength:* The lodge horse has saddle and reins, comes on a whistle, boards in the world and shows readable steps at two speeds; wolves, boars and stags are recognisable and carry different weight.

*Weakness:* The horse is a blocky low-poly model whose head fills the ending card, and paddock turns are cramped with foot motion against little travel. Owls and birds are flat shapes, and animal legs and surfaces are simpler than the world round them.

*Evidence:* OS/62-64, OS/77, OB/s-25, C/57, C/85, C/101, C/102, C/111.

## U: UI and HUD well designed

**U1 Title screen: 7** (Opus 7, Codex 8)

*Strength:* "A forest of three realms / Pine Hollow / Something is hollowing out the old wood" in a cream serif over the live pond, giant trees and lodge, with New Journey and Settings legible at portrait size. Settings is rich: sensitivity, toggle or hold, aim help, fight view, minimap turn, graphics tier, sound and touch help.

*Weakness:* On desktop, closing Settings leaves the pointer locked, so NEW JOURNEY can't be clicked until Esc. The frame sells the woodland more than the three realms, and its upper half is soft.

*Evidence:* OS/02, OS/03, OS/04, C/01, C/02.

**U2 Loading screen: 7** (Opus 6, Codex 8)

*Strength:* The live title scene builds behind a progress bar with changing in-world captions ("Waking the animals", "Hollowing the Heartpine") and a controls tip, steady and readable at phone size.

*Weakness:* There is no map, art or lore page to look at while it loads, some captions describe construction rather than arrival, and the tip uses keyboard and mouse wording on a touch layout.

*Evidence:* OS/01, C/01, C/02.

**U3 HUD minimal: 5** (Opus 6, Codex 5)

*Strength:* HP shows only in combat; exploring is the minimap, tracker and weapon bar, and the centre usually belongs to the hunter, crosshair or interaction. The quest and ending cards are clean, and ammo sits by the weapon bar.

*Weakness:* The Hunters' Horn card opens itself mid-left over the play area (and over the landscape stick) every 30-90 s, toasts stack three deep on a kill, quest cards land mid-screen in combat, and the main quest block, location and action icons are permanent. In a fight the event text, horn, toasts and tracker all ask for attention at once.

*Evidence:* OS/24, OS/33, OS/37, OB/s-2, OB/s-5, OB/s-6, OB/s-17, C/04, C/12, C/46, C/100, C/104, C/107.

**U4 HUD on the phone: ?** (Opus ?, Codex ?)

*Notes:* Emulated only: portrait puts the minimap top right and landscape top left, with the fire rail roughly fixed; the primaries measured 84 and 82 CSS px and the smaller controls at least 44.

*Gaps:* Drawn, portrait showed ten action buttons plus the stick and landscape eleven with the mount (Opus counted 8-9 in landscape's right cluster), over the seven-button budget. The open horn covers part of the landscape stick, the level diamond and HP bar overlap the waypoint near top right, keyboard hints show in portrait, and the view model fills about 40 % of portrait height. Touch feel stays `?` until Jake plays it on a phone.

*Evidence:* OS/24, OS/71, OS/72, C/46, C/100, C/109, C/portrait-drawn.json, C/landscape-drawn.json.

**U5 HUD on desktop: 5** (Opus 4, Codex 7)

*Strength:* Desktop is clean with the essentials at its edges: a minimap with area and band, three menu buttons, a tracker, four numbered weapon slots with ammo, HP and level in combat, a boss bar with name and title, and a centre left free for shooting and travel.

*Weakness:* It is the phone HUD spread out, not a full GW2 or Black Desert HUD: no chat window, no target or party frames, no buff row, and four slots hold only part of the ranged set. The horn and quest notices still intrude on the play area.

*Evidence:* OS/74, OS/75, OB/s-17, C/113, C/121, C/123, C/124, C/148, C/150, M/hud/in-a-fight-d.jpg.

**U6 Minimap: 7** (Opus 7, Codex 7)

*Strength:* A round parchment minimap with north, a dotted route line, quest diamonds, friendly and red threat dots, and the area name and band under it; it switches to floor plans underground and stays useful under combat pressure.

*Weakness:* The icons are small and crowd in the hub and round a quest destination. The dotted line gives a bearing while the walkable lane can be across a bank or above on a bridge.

*Evidence:* OB/s-2, OB/s-6, OB/s-17, OB/s-30, C/04, C/40, C/50, C/60, C/80.

**U7 Zone map (cap 8): 7** (Opus 7, Codex 8)

*Strength:* Fog of war, a route line, a legend, zoom and find-me; realm tabs (forest, mines, canopy, heartwood) solve the stacked layers, and the mine plan and canopy bridges show the links inside each realm.

*Weakness:* One map position can be ground, deck or tunnel, so a cross-realm route means reading the tabs one by one, and distant branch markers need interpreting at local junctions. Pins don't say which are open and which are done.

*Evidence:* OS/59, C/05, C/124, C/125.

**U8 Character and inventory: 7** (Opus 7, Codex 8)

*Strength:* A 40-slot bag with Loadout and Hunter tabs; the Hunter page shows health, rested state, XP, body and weak-spot damage per gun and time played, and the bag previews a charm's exact changes before you equip it. The crafting sheet shows owned against needed, and locked recipes say where they are.

*Weakness:* There are few stats and no gear beyond weapons and charms, so the Hunter tab has little to show. The grid relies on icon recognition, split tabs add taps to compare a weapon, and some bag controls lack accessible names.

*Evidence:* OS/57, OB/s-23, C/31, C/32, C/75, C/76.

**U9 Quest HUD and log: 7** (Opus 8, Codex 6)

*Strength:* The tracker always shows a real verb and its count ("Clear the first landing 1/4", "Break the swarm 5/8") and updates through the wolf count, root and hand-in. The journal has seven tabs (story, hunts, lore, caches, puzzles, recipes, trophies) and resurfaces the cache clue.

*Weakness:* The event counter runs one wave ahead of the toast ("Wave 2 of 2" against "Wave 1 of 2" at the Reed Turn, "Wave 2 of 4" against "Wave 1 of 4" at the sawmill). Main block, event block and horn compete in fights, some steps run two lines on the right edge, the post-ending "Next:" line is easy to miss and the route can lead into the river.

*Evidence:* OS/58, OS/83, OB/s-2, OB/s-14, OB/s-17, C/33, C/34, C/46, C/67, C/70, C/107.

**U10 Chat and shop UI: 6** (Opus 6, Codex 7)

*Strength:* Bess's shop is quick and clean: Buy, Sell and Buy Back tabs with prices, stock and bag space, and a pelt recovered in a few taps. The horn's reply buttons are easy to find and marking a lead works.

*Weakness:* Chat is not an icon and a badge: the horn card opens itself over the world every 30-90 s. Sell "ALL" takes consumables with no warning, and on a narrow screen the vendor list runs long with labels repeated per row.

*Evidence:* OS/24, OS/33, OS/55, OS/56, OB/s-2, C/28, C/29, C/30, C/75, C/77.

**U11 Hints once, no dev chrome: 6** (Opus 6, Codex 7)

*Strength:* No debug overlays reach the player. The first walk, draw, fire, aim and reload get contextual prompts that recede as you act, and hints speak in the world's voice ("Something is hidden near here").

*Weakness:* Keyboard hints (M, J, I, "Click to fire", "R to reload") sit mid-screen on the portrait touch layout, and the first kill cycle stacks instructions against the horn. Whether they show only once was not confirmed, and some trail the action.

*Evidence:* OS/10-12, C/01, C/04, C/14, C/15, C/22.

## P: Polished and detailed, no slop

**P1 No placeholder: 5** (Opus 4, Codex 7)

*Strength:* The forest, lodge, camps, bridge, stalls, lift and vehicles are built from finished, textured pieces, down to the hangers and small lanterns on the lift.

*Weakness:* Stand-ins sit on the played path: the Wounded Carter's wagon is a plain red box with a lantern stick and no wheels, horse or carter; the Great Forge has a plain red cube; the lever rifle's and Thunderbore's aimed views are flat blocks; Glimmerdeep's crystals are untextured prisms and the thane's table a glowing slab.

*Evidence:* OS/47, OS/48, OS/78, OS/80, OB/s-17, C/115, C/119, C/141, M/hud/aiming-d.jpg.

**P2 No slop: 5** (Opus 5, Codex 6)

*Strength:* One palette and one direction hold from the lodge to the tree interior: wood, metal, big silhouettes and amber, with the cloak, lanterns and tools legible in distant views.

*Weakness:* Finish swings within a frame: a detailed boar beside a crude human, plank wings under a lovely canopy, neon antlers in a gold-lit arena, lumpy near foliage and bright geometric crystals. Stippled near-camera silhouettes and hard smoke edges show on common approaches.

*Evidence:* OS/17, OS/66, OB/s-19, OB/s-25, OB/s-35, C/08, C/11, C/40, C/42, C/119, C/143.

**P3 Every m2 polished: 5** (Opus 5, Codex 6)

*Strength:* The hubs and hero views hold up: the market stays a furnished hall through four facing angles, and the lift's vista shows real decks and links.

*Weakness:* A fallen log's texture is stretched and smeared, near geometry shows pale flat slabs, and deep galleries are dark voids with lights. The market roof and outer edges are plain, and under the bridge and on steep forest edges the close camera finds broad textures, clipping and little dressing.

*Evidence:* OS/14, OS/34, OS/37, OS/43, OB/s-12, OB/s-25, OB/s-28, OB/s-30, C/80, C/113, C/114-market-east, C/114-market-south, C/114-market-west, C/127.

**P4 Physics works: 5** (Opus 6, Codex 5)

*Strength:* Nothing was seen jitter, float or fall through in about 75 minutes; doors, transport landings, mounting and the dithered occluders behaved, water gives a real swim state, and poor terrain could be escaped without a reload.

*Weakness:* Southbound, the hunter slips off the bridge deck into the river and sticks against the abutment; at Castor Wood several headings barely move him until a deliberate sideways jump frees him. Once at L15 the hunter would not move for some seconds.

*Evidence:* OS/62-65, C/13, C/79, C/80, C/82, C/94, C/111, C/117.

**P5 Stability: 6** (Opus 6, Codex 7)

*Strength:* No errors or crashes across both hand sessions, a 1728 s bot run and the post-game fights, and the browser error logs are empty. Deaths recover, the cart, lift, sapway and ending transitions held, and 349 of 349 tests pass.

*Weakness:* There are traps a new player can hit: the title pointer lock after Settings; the gate-hall camp with nothing to kill for over four minutes when you stand at its centre; the archive bench stealing Caelith's E prompt (the bot looped); the bridge and Castor snags that look like stuck movement.

*Evidence:* OS/03, OB/s-6 to s-11, OB/s-23, C/23, C/82, C/94, C/159, C/portrait-errors.txt, C/landscape-errors.txt, C/desktop-errors.txt.

**P6 Frame rate: ?** (Opus ?, Codex ?)

*Notes:* Headless only. Desktop 1440x900 in the late Greywood: 26 fps, worst frame 57 ms in 120, 345 draw calls, 1.23 M triangles, 2,317 geometries, 549 textures, about 909 MB JS heap. Phone-tier landscape probe: 240 draw calls, about 845,000 triangles with shadows, a 50 ms median frame at 0.55 render ratio, about 546 MB heap.

*Gaps:* Both were measured on a Mac under shared load, not a phone, and NEXT.md admits the lodge at 677 draw calls. The phone frame rate stays `?` until Jake plays it.

*Evidence:* C/landscape-perf.json, C/109, C/110, Opus draft P6 notes.

**P7 Sanity check of done: 7** (Opus 7, Codex 7)

*Strength:* Fresh run to the boss: the room's own bot, with teleport travel, took a new game from L1 to the Hollow King and "The Heartpine Wakes" at L15 with 0 deaths in 1728 s; Codex's staged run fought the King by hand, let the bot finish, reported to Maren and returned to free play. Death and restart work (a 4 s respawn at Tanner's Camp, another at the Whisper Lift), and the ending card lists level, tales done and legends left.

*Weakness:* Both end-game runs were boosted (teleports and two hand nudges; staged checkpoints), and no walked, human-paced run to the boss exists; NEXT.md records a fresh-to-ending bot route.

*Evidence:* OS/77, OB/s-1 to s-37, OW9 834-838, C/23, C/70, C/149, C/157, C/158, C/159, C/hand-play.json, C/crown-proof.json.

## W9 timings

Both lanes played the first 15 minutes by hand in portrait, timed by
the game clock with tool pauses left out. A notice is a new place,
NPC, event, sighting or reveal; loot, chat and contract toasts are
not counted.

| Beat         | Target   | Opus (about 930 s)     | Codex (900 s)          |
|--------------|----------|------------------------|------------------------|
| Notices      | 20-40 s  | 29, one per ~32 s      | 24, mean 38 s          |
| Longest gap  |          | 105 s (walk to Maren)  | 1:57                   |
| Interactions | 1-2 min  | about 1 per 1-2 min    | 14, mean 64 s          |
| Set pieces   | 5-15 min | 4 in 15.5 min          | 2, mean 7:30           |

Opus, by window (seconds of game clock):

| Window   | Notices | Long gap | Interactions          | Set piece          |
|----------|--------:|---------:|-----------------------|--------------------|
| 0-180    | 9       | 40 s     | talk 87, fight 178    | none               |
| 180-360  | 5       | 93 s*    | fight, root, waves    | Reed Turn 239-332  |
| 360-540  | 4       | 105 s    | turn-in 443, escort   | Wounded Carter 467 |
| 540-720  | 4       | 76 s     | horse, board, shop    | Howl herald 648    |
| 720-930  | 7       | 64 s*    | ride, camp, death     | Tanner's Raid 928  |

\* Spent fighting, not idle.

Codex, by five-minute third: notices 11 / 8 / 5, interactions
5 / 7 / 2, set pieces 1 / 1 / 0; longest interaction gap 2:48 and
longest set-piece gap 8:05 (the last third was slowed by the bridge
and Castor Wood snags).

| Active time | What happened (Codex)                                     |
|-------------|-----------------------------------------------------------|
| 0:00-2:04   | South Track, lodge, Maren, first reed encounter           |
| 2:04-4:17   | Wolves spread on the shore; fell, traded, Smuggler's Crate |
| 4:17-6:54   | Reed Turn herald, joined, timed out; Tanner's Camp        |
| 6:54-10:00  | Whitemuzzle, 4/4 wolves, root, revolver, daily, charm     |
| 10:00-15:00 | Aldo, bridge detour, first boars, snags, east ridge (L2)  |

## Top five strengths

1. **A complete stacked zone.** The forest, the Brakkenhold mines, the
   Silverbough canopy and the Heartpine crown each read at a glance,
   the Whisper Lift and Glimmerdeep cart make the change in height
   matter in play, and one L1-15 arc ends on a real "zone complete"
   card.
2. **Happenings at GW2's level.** Heralds carry a distance and a
   countdown, a smoke column marks the place, NPC hunters answer and
   join, waves come on a timer, and the fail branches change the
   world.
3. **A lodge with reasons to come back.** Maren, Aldo and Bess each
   serve the opening loop; the board's contracts, bounties and daily
   claims made one cache pay twice; a vendor with buy back, a trophy
   wall, crafting and two more hubs below and above.
4. **Physical quests with clear UI.** The root sample, the lanterns
   and the planted heart-seed use real props and places; the tracker
   always shows the step and count, the journal has seven tabs, and
   the map has fog, a route line and realm tabs.
5. **Weapon identity and mood.** The rifle, revolver, lever, carbine,
   Starstring and Thunderbore ask for different timing, under fog,
   light shafts, rain and warm mine light with a generative score by
   place.

## Top ten gaps (ranked by how much fixing each raises W and M)

1. **Crowded fights.** Hush packs of four to six, hounds winding up
   together and legends that wander into one another (the Amber Hart
   into Old Greybark) break "at most two attackers", with no
   off-screen warning; they caused Opus's deaths. Raises M7, W5,
   M12.
2. **The opening hunt.** Give the first four wolves readable dry
   ground and a pursuit the hunter can predict; fleeing, resetting
   wolves on the shore ate the first ten minutes. Raises W1, W9, M6,
   M7.
3. **Traversal and interaction traps.** The bridge abutment drop,
   the Castor Wood and Amber Shore banks, the gate-hall camp that
   needs the hunter 26 m away, the archive bench stealing Caelith's
   prompt, the packed lodge's talk prompts and the title pointer
   lock. Raises W10, M8, W1.
4. **Chat and toast noise.** Make the horn an icon with a badge, use
   one toast slot, and keep quest cards out of the middle in a fight.
   Raises U3, U10, M1, M4.
5. **Event readability.** Thin the smoke at its foot, make the
   tracker and toast agree on the wave, and keep an event's Join
   prompt from taking a hand-in press. Raises W11, M4, U9.
6. **Set pieces with stakes and different win conditions.** The
   Wounded Carter needs a cart, a horse, a carter and an ambush; vary
   what wave events ask you to hold, escort or interrupt. Raises W6,
   W9, M6.
7. **The first-person guns.** Model the lever rifle's and
   Thunderbore's aimed views, refine the gloves and shrink the view
   model in portrait. Raises M7, A3, P1.
8. **Boss, legend and human models.** The King's neon antlers and
   stump body, Duskmantle's plank wings, the Hart's blob body and
   the cloned human NPCs undersell the biggest moments and the hub.
   Raises W5, W12, M1, A4, A6.
9. **Story state, cons and the late economy.** Gate Willem's
   dialogue on the rescue, warn a low hunter off high bounties, and
   give late silver something to buy. Raises W3, M2, M3, M5.
10. **Returns beyond checklists.** No day and night yet; give
    revisits different conditions and routes. Raises M11, W2.

## Fix first

No P criterion scored 0-2. The broken mechanics:

- **Wave count:** the tracker runs one wave ahead of the toast at the
  Reed Turn and the sawmill (C/46, C/107).
- **Bridge abutment and Castor Wood:** southbound the hunter drops off
  the deck into the river and sticks; at Castor Wood only a sideways
  jump frees him (C/79, C/82, C/94).
- **Gate-hall camp:** the camp radius is 20 m but nothing spawns
  within 26 m of the hunter, so "Clear the crawlers 0/5" can have
  nothing to kill (OB/s-6 to s-11).
- **Caelith and the archive bench:** the bench, 1.6 m away with a
  2.6 m reach, takes the E prompt, so "Tell Caelith what the moonwell
  showed" opens the crafting table (OB/s-23).
- **Title:** after Settings is closed, the pointer stays locked and
  NEW JOURNEY can't be clicked until Esc (OS/03, OS/04).
- **Willem:** his recovery dialogue plays before the rescue (C/55).
- **Sell "ALL"** sells tonics with the junk (OS/56).
- **Stand-ins (P1):** the Carter's box wagon, the forge's red cube,
  and the lever rifle's and Thunderbore's block sights.

## Verdict

Pine Hollow round 2 is a whole MMO zone, not a demo: five bands across three stacked realms, a nine-quest arc to a boss on the crown, GW2-style happenings with real fail branches, a busy lodge hub with a board, a shop and crafting, and an ending card the zone's own bot reaches from level 1 with no deaths. Both reviewers would play another zone like it. What stops it at the bar is finish and fairness, not content. The opening hunt scatters across a shoreline, bridge and bank traps stall the hunter, fights stack four to eight enemies and two legends on one player, the horn card and toasts crowd the screen, and close up the guns, the King, several legends and the human NPCs read as blocks or stand-ins. Fix the fights, the traversal traps, the HUD noise and the view models, and this decent 6.4 becomes a solid 7.

## Launch

The reviewers played a copy of this repo at `035c546` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.

