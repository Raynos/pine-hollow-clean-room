# Zone review, round 1: Pine Hollow

> Written by: Claude (Opus 5.5 merger lane)

A review of this game as an MMO zone, made 2026-12-01 at commit
`3602db8`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R1.md`
beside this file is the build brief that follows from it.

**Evidence paths.** `O/` and `C/` are the Opus reviewer's shots and
logs and the Codex reviewer's captures and logs; they are kept outside
this repo. `CS/` and `Z/` are this repo at the commit above, and `M/`
is its `docs/media/`.

## Score table

`O` = opus, `C` = codex, `S` = merged score. `?` = not measured.

| Id  | O | C | S | One line                                           |
|-----|--:|--:|--:|----------------------------------------------------|
| G1  | 6 | 7 | 6 | Lovely sunlit misty pinewood; creatures break it   |
| G2  | 5 | 6 | 5 | Forest floor and mill dressed; halls, decks bare   |
| G3  | 7 | 7 | 7 | Low sun, mist, rain shift, a light per realm       |
| G4  | 4 | 6 | 4 | Roads framed; boom buries itself in rocks, walls   |
| G5  | 7 | 8 | 7 | Realms read at a glance; forest sub-zones blur     |
| G6  | 5 | 7 | 6 | Sparks, decals, numbers, dissolve; no hit-stop     |
| W1  | 7 | 5 | 6 | Lodge and hook fast; marker into water, porch wolf |
| W2  | 7 | 8 | 7 | 3 realms, 5 bands, 47 places, 3 dungeons           |
| W3  | 7 | 7 | 7 | 9-part main line with a voice, 11 sides            |
| W4  | 7 | 7 | 7 | 20 types, a rare each, 10 legends as soft gates    |
| W5  | 6 | 7 | 6 | Set-piece arenas; bosses are attrition sponges     |
| W6  | 6 | 7 | 6 | Waves, bounties, elite hunts; one shoot template   |
| W7  | 6 | 6 | 6 | Lift, cart, canoe, zipline; on rails, no puzzles   |
| W8  | 5 | 7 | 6 | Hinted lore pages pay text; no caches or secrets   |
| W9  | 6 | 5 | 5 | Notices 1 per 53 s at best; long dead stretches    |
| W10 | 4 | 5 | 4 | Signposted roads; water, boulder snags, roof spawn |
| W11 | 6 | 6 | 6 | Howl: clock, waves, fail; no signal from afar      |
| W12 | 7 | 8 | 7 | Heartpine and stacked realms are true pillars      |
| M1  | 2 | 4 | 3 | Happenings run alone; NPCs mannequins, no people   |
| M2  | 7 | 6 | 6 | Levels 1-15, banded cards, ! and ?; no con colour  |
| M3  | 7 | 7 | 7 | Warden, huntmaster's board, quartermaster          |
| M4  | 6 | 6 | 6 | Accept, track, turn in, buy, sell work; no chat    |
| M5  | 6 | 6 | 6 | Silver, mats, tonics, guns, charms; short ladder   |
| M6  | 6 | 5 | 5 | Loop works; 15 min payoff fragile or missing       |
| M7  | 4 | 5 | 4 | 4 attacker tokens, unread legend hits, sponges     |
| M8  | 4 | 6 | 4 | Run, sprint, swim; no mount, no climb, snags       |
| M9  | 6 | 7 | 6 | the camera rule (third person, first person while the bow is drawn) met (drawn = first person); RMB is hold        |
| M10 | 7 | 8 | 7 | Coverage: 7 music states, ~100 SFX, ambience beds  |
| M11 | 4 | 6 | 5 | Rain, mist, 3+ return reasons; no day and night    |
| M12 | 5 | 6 | 6 | Yes for the world and rides, not for the fights    |
| A1  | 4 | 5 | 4 | Hooded ranger reads; faceless, gear never shows    |
| A2  | 4 | 6 | 5 | Walk, sprint, swim, ride poses; no feet on slopes  |
| A3  | 5 | 7 | 6 | Draw, recoil, reload, stagger, flash; no hit-stop  |
| A4  | 3 | 6 | 4 | Distinct silhouettes, but boxy lofted rigs up close|
| A5  | 4 | 5 | 5 | Windups, telegraphs, stagger; stiff, stuck wolves  |
| A6  | 3 | 5 | 3 | Box-limbed painted-face men, told apart by tint    |
| A7  | 2 | 4 | 3 | Idle breathe and turn-to-face only                 |
| A8  | 4 | 6 | 4 | Lift, cart, canoe rigs built; no mount at all      |
| U1  | 7 | 8 | 7 | Serif title over the live lake; Continue on fresh  |
| U2  | 3 | 5 | 4 | Title card with a thin bar; nothing to look at     |
| U3  | 6 | 4 | 5 | Lean, but HP, XP, tracker always on; toasts stack  |
| U4  | ? | ? | ? | Emulated only (rule); layout in notes              |
| U5  | 5 | 6 | 5 | Clean corners; no action bar, target, chat         |
| U6  | 7 | 6 | 6 | Ring, N, cone, dots, givers; no roads, layer muddle|
| U7  | 5 | 7 | 6 | 4 layers, legend, scale; flat grid, no roads       |
| U8  | 7 | 7 | 7 | Bag, inspect, loadout, charms, arsenal: polished   |
| U9  | 8 | 7 | 7 | Next step always on screen; small journal snags    |
| U10 | 4 | 5 | 4 | Shop quick and clear; chat does not exist          |
| U11 | 4 | 4 | 4 | Desktop key list forever; keyboard "E" on touch    |
| P1  | 5 | 7 | 6 | Authored landmarks; box posts, block-built people  |
| P2  | 5 | 6 | 5 | One palette; toy creatures in a photo-textured wood|
| P3  | 5 | 5 | 5 | Heartpine orbit holds; camera inside rocks         |
| P4  | 3 | 4 | 3 | Roof respawn, hovering wolves, boulder pins        |
| P5  | 6 | 6 | 6 | No page errors; geometry soft-locks                |
| P6  | ? | ? | ? | 60 fps headless; 2.4-4.4 M tris, 540-940 calls     |
| P7  | 6 | 7 | 7 | Fresh bot to MQ 8; boosted King; ending card       |

## Criteria in full

### G: Graphics

**G1 Look and feel: 6** (opus 6, codex 7)

Strength: The first frame after New Journey is a real "oh": a dirt
track under tall pines in low gold sun, god rays, drifting motes, a
signpost and lanterns. The title's slow view across Stillwater sets a
boreal mood that tall trunks, low fog and wet surfaces carry into
play, and the Heartpine seen from below is a true wow.

Weakness: The trees are flat painterly cards with cartoon birch marks,
and the faceted, toy-like creatures and people drop the style the
light sets. It holds best at walking distance and breaks up close: a
pretty indie forest, not a nailed style.

Evidence: O/shots/04-newgame-4s.png, O/shots/50-desktop-start.png,
O/sheets/clips-c.jpg, O/shots/42-elite.png, C/captures/01-title.png,
C/captures/04-trail.png, C/captures/30-l1-crosshair.png

**G2 Detail of the zone: 5** (opus 5, codex 6)

Strength: The forest floor is dense: ferns, grass, logs, stumps,
lanterns, signposts, docks, cabins with lit windows, a beaver weir, a
sawmill and a watermill with a built wheel, bridge planks and stone
footings. Copper structure and lit crystals give the mines their own
working materials.

Weakness: The dwarven halls are empty brown brick rooms and the elven
decks bare plank rings; the dock posts are square bark-mapped boxes.
Pine crowns and bare rock or brick runs repeat into a handful of
patterns, and the cart passes big, simply faceted crystal faces.

Evidence: O/sheets/zone-0.jpg, O/sheets/zone-16.jpg,
O/sheets/zone-24.jpg, O/sheets/zone-32.jpg, O/sheets/golden.jpg,
O/shots/15-after-happening.png, M/golden/the-great-forge.jpg,
M/golden/the-market-hall.jpg, C/captures/43-watermill.png,
C/captures/84-cart-crystal-run.png

**G3 Light and image: 7** (opus 7, codex 7)

Strength: Low sun through the trunks, dawn mist that burns off, soft
shadows and a rain shift that greys the light all sit things in the
world; mist splits the forest into near and far layers and the water
picks up the dark trees. Each realm has its own light (crystal blues,
forge brown, heartwood gold-on-black), and the lift's open light
against the landing's warm light sells height and shelter.

Weakness: There is one fixed sun angle and no time of day. Interiors
(the Market Hall vault, the Heartchamber, the Glimmerdeep line) lose
their forms above lantern height, as the zone's NEXT.md admits.

Evidence: O/shots/06-walk-10s.png, M/features/dawn-mist-p.jpg,
M/features/rain-p.jpg, O/sheets/golden.jpg,
M/features/the-glimmerdeep-line.jpg, C/captures/04-trail.png,
C/captures/80-whisper-lift-arrival.png,
M/golden/the-heartchamber.jpg

**G4 Composition: 4** (opus 4, codex 6)

Strength: Views down the roads are framed: the track leads the eye to
a lit cabin or a waterfall, the first water crossing frames the lodge
lights through the trees, the lift frames the landing through its
structure, and the Heartpine reads as a landmark before you reach its
door.

Weakness: In play the camera boom pulls into whatever is behind the
hunter, so whole frames fill with the back of a mossy boulder, a log
wall or sky, and on steep tight ground it drops almost under the
hunter; both lanes had to turn to win a view back (at the dock, the
mill and the roots). The media captions admit boughs fill half of
many stills, and boss frames hide the boss behind the hunter.

Evidence: O/shots/11-to-dock.png, O/shots/48-bounty-done.png,
O/shots/08-walk.png, O/shots/21-bess.png, O/sheets/bosses.jpg,
C/captures/43-watermill.png, C/captures/56-heartpine-base.png,
M/zone/alder-watermill.jpg, M/zone/mossfall.jpg

**G5 Biomes look distinct: 7** (opus 7, codex 8)

Strength: The realms read at a glance and differ in silhouette as
much as colour: green-gold pinewood, grey misty Greywood, brown brick
halls, violet crystal Glimmerdeep, timber and copper-lit decks in the
crowns, the black-and-gold heartwood.

Weakness: The forest-floor sub-zones (Stillwater, Ashridge, the Hush)
share tree mass and ground at path level and differ mostly by fog;
the Hush's change is carried more by its enemies and signs than by
its look.

Evidence: O/sheets/zone-8.jpg, O/sheets/zone-32.jpg,
O/sheets/golden.jpg, C/captures/75-ashcloak-exchange.png,
C/captures/81-canopy-sentinel.png,
C/captures/85-glimmerdeep-after-cart.png,
C/captures/87-greywood-treant.png

**G6 Effects: 6** (opus 5, codex 7)

Strength: Every creature hit throws a burst of amber mana sparks and
bark-dust and flashes the body; arrows and bullet holes stick in
wood; damage numbers, a dissolve on death, motes on pickups, a
waterfall, rippling water edges, rain streaks and amber boss cracks.
The bow draw, the carbine and the hot Thunderbore discharge each have
their own motion and colour.

Weakness: There is no hit-stop anywhere in the code. Up close the
amber squares and polygon shedding make a wolf look built, and flash
and numbers compete with the body on a narrow phone frame. Rain
barely shows at phone size (the media's own "Weak:" note), and there
is no fire.

Evidence: R/src/fx/fx.ts (`hit()`), R/src/world/creatures.ts,
O/shots/15-after-happening.png, O/sheets/elite-fight.jpg,
O/sheets/clips-a.jpg, C/captures/30-l1-crosshair.png,
C/captures/81-canopy-sentinel.png,
M/clips/rain-on-the-stillwater.mp4

### W: Good zone, good content, good world

**W1 First five minutes: 6** (opus 7, codex 5)

Strength: A zone card, a clear track and a 126 m waypoint; Hollow
Lodge sighted inside the first 90 s, and Maren's hook ("a forest
that's going wrong", wolves with bark on their backs) by 0:44-1:30.
In opus's run a timed wave happening fired at the dock at 1:55 and
the hunter was level 3 by 4:20.

Weakness: The straight waypoint leads through the inlet and pond
instead of along the road (both lanes ended up in water). Wolves
stand 13 m off the opening track and 25 m from the hub; they reached
Maren's porch and hurt the hunter during her dialogue, the talk
camera never shows Maren, and codex died four times early.

Evidence: O/playlog.md, O/shots/04-newgame-4s.png to
O/shots/16-happening-result.png, O/shots/09-talk-maren.png,
C/captures/03-south-track.png, C/captures/06-warden-approach.png,
C/captures/07-warden.png, C/w9-events.json

**W2 Zone depth: 7** (opus 7, codex 8)

Strength: Three stacked realms plus the heartwood, five banded
sub-zones (1-3 to 13-15), 47 named places in the media, three mini
dungeons (Cinder Lookout landing by landing, the deep mine, the
Heartwood) and the Heartpine. The cart, lift, lodges, mill and the
crown finale make the zone feel bigger than its footprint.

Weakness: Many interiors are thin rooms rather than places, and much
of the low ground repeats packs and collectible nodes between
landmarks. Both lanes played band 1-3 by hand and sampled the later
bands at checkpoints or by bot.

Evidence: M/zone/README.md, R/src/game/data/zones.ts, O/playlog.md,
C/captures/44-agnes.png, C/captures/76-brakkenhold-gate.png,
C/captures/80-whisper-lift-arrival.png,
C/captures/84-cart-crystal-run.png

**W3 Zone quests: 7** (opus 7, codex 7)

Strength: A nine-quest main line from the pond to the Hollow King's
crown, each with steps, written dialogue with a voice ("Poachers with
ledgers.") and a weapon or charm payoff, plus 11 side quests with
named givers. Maren sends you to check a physical symptom, Agnes's
side quest gives the stopped wheel a practical cause, and the later
chain breaks up its kill lists with doors, traversal, defence and a
homecoming.

Weakness: Steps lean on "go to X, kill N", with no choice or branch,
and dialogue is a text box with no NPC on screen. The opening spends
long on five wolves while the dock marker stays put as they spread,
and the mill counter can tick on a distant boar while the marker
points elsewhere.

Evidence: R/src/game/data/quests.ts, O/shots/25-journal-p.png,
C/captures/11-quest-journal.png, C/captures/45-mill-approach.png,
C/captures/47-wheel-quest.png, C/captures/51-weir-skirmish.png

**W4 Zone enemies: 7** (opus 7, codex 7)

Strength: 20 enemy types across the bands (wolves, boars, stags,
hounds, gunners, crawlers, bats, sentinels, automatons, treants),
each with a named rare (the Amber-Eyed Wolf seen in play), and 10
legends on the board that work as soft gates: Old Whitemuzzle killed
opus at level 4 in about 10 s, and Old Greybark joined the Greywood
fight with an elite bar.

Weakness: Band 1-3 is only wolves, boars and stags, and level 13-15
stalkers roam 76-82 m from the starter lodge. Birch Run wolves hung
stuck on the slope, repeated types and overlapping spawns at landings
blur where a pack ends, and rares differ by highlight colour more
than shape.

Evidence: O/shots/12-drawn.png, O/playlog.md,
C/captures/30-l1-crosshair.png, C/captures/75-ashcloak-exchange.png,
C/captures/85-glimmerdeep-after-cart.png,
C/captures/88-old-greybark.png, C/mine-target.json

**W5 Special bosses: 6** (opus 6, codex 7)

Strength: Three story bosses on built arenas (Garrick Vane on the
lookout's top landing, the Taproot Engine, the Hollow King on the
Heartpine crown with phase dialogue, summons and a red arc
telegraph), three level-15 world bosses, and named legends with their
own bars and taunts. The chapter builds to the King through the seed,
the Root Hall and the Upper Rings, and none is met by accident.

Weakness: All three are damage races against huge pools (5 200,
16 000 and 32 000 hp) won by attrition, since a boss heals back less
after each death: the bot died 3 times to Vane, 3+ to the Engine and
5 to the King, and codex's crown log has 6 deaths. At point blank the
King fills the screen as a brown wall, and Greybark walks into a
running skirmish rather than making an entrance.

Evidence: O/shots/bot/013616.png, O/sheets/bosses.jpg,
O/sheets/king.jpg, C/captures/88-old-greybark.png,
C/captures/94-king-live.png, C/boss-events.json, R/NEXT.md

**W6 Combat activities: 6** (opus 6, codex 7)

Strength: Eight timed happenings (defend waves or kill counts), ten
board bounties including elite hunts, three world bosses and
landing-by-landing dungeons. Codex's band samples (the mine landing
swarm, the Ashcloak ranged skirmish, the Greybark chase) asked
different things of aim and movement.

Weakness: In play most reduce to "stand and shoot the pack": a
defend and a hunt felt the same to opus, kill contracts count mobs
already on the ground, and the timed activities share one wave
template. The first dock layers event mobs over the story pack, and
there is no arena, race or escort.

Evidence: R/src/game/data/quests.ts, O/shots/24-huntboard-p.png,
O/shots/16-happening-result.png, C/captures/23-hunt-board.png,
C/captures/62-howl-wave.png, C/captures/75-ashcloak-exchange.png,
C/captures/85-glimmerdeep-after-cart.png

**W7 Non-combat activities: 6** (opus 6, codex 6)

Strength: Real traversal toys: the Whisper Lift into the crowns (an
ascent reveal), the Glimmerdeep mine cart (a long downhill view of
the crystal network), the Alder canoe, the Fire-Line zipline, rope
bridges and swimming, plus 24 lore pickups in three sets. Codex
boarded the lift and the cart through their live prompts.

Weakness: The rides are on-rails watches with nothing to do but
look; the canoe and zipline sit behind story or side-quest gates and
were seen in media only. No puzzles, races, time trials or fishing.

Evidence: C/captures/79-whisper-lift-start.png,
C/captures/84-cart-crystal-run.png, C/captures/40-page-three.png,
O/sheets/clips-b.jpg, O/sheets/clips-c.jpg, M/features/README.md,
R/src/game/data/rides.ts

**W8 Exploring pays: 6** (opus 5, codex 7)

Strength: Journal pages, rune-stones and songleaves glow with motes
and fill lore sets in the journal; a small marker near Hunters' Blind
led codex to page three of Hesketh's Journal, and the find was
recorded. The lore families give the three realms a history beyond
the main story.

Weakness: No chests, caches, hidden paths or secret rewards outside
the quests (the only cache in the data, `surveyor_cache`, is a main
quest step), and lore pays text, not gear. Labels appear only at
short range, clues are local, and the dock page sits underwater
behind a wolf-held approach.

Evidence: C/captures/18-dock-entry.png, C/captures/40-page-three.png,
C/captures/46-side-journal.png, M/features/a-journal-page.jpg,
M/features/a-rune-stone.jpg, O/sheets/panels-p.jpg,
R/src/game/data/collectibles.ts, R/src/game/data/targets.ts

**W9 Density and flow: 5** (opus 6, codex 5)

Strength: The opening is busy: lodge and mystery inside two minutes,
a happening at 1:55 in opus's run, then a boar fight, a lore find and
a live defence in codex's. Interactions land about one every 1.2 to
1.9 minutes, inside the target.

Weakness: Notices come one per 53 s at best (codex, 17 in 15 min;
opus 8, one of them in a 6 min stretch) against the 20-40 s target.
Both runs had a dead stretch (opus 3 min on the lodge roof, 7:10 to
13:30; codex 2:14 after the board with failed dock approaches), and
codex's two set pieces both came in the last three minutes with the
first chapter still open at 15:00.

Evidence: O/playlog.md, C/w9-events.json, C/w9-end.json,
C/captures/57-rootdoor.png, C/captures/62-howl-wave.png (table below)

**W10 Built well: 4** (opus 4, codex 5)

Strength: The tracks are signposted and lit, roads lead to places,
the trail draws you downhill to Stillwater, and the waypoint is
always right as a destination. The lift and the cart deliver you to
their landings.

Weakness: The straight waypoint leads off the trail into water (both
lanes); opus was pinned on the dock boulders twice and in the pond,
and codex had to back out and go round buildings at the mill and the
cabin. Death respawned both lanes on the Hollow Lodge roof, 3.8 m up,
with wolves stuck under the eaves and no shot, and ride exits come
out inside an active pack.

Evidence: O/shots/17-to-root.png, O/shots/48-bounty-done.png,
O/shots/35-lodge-fight.png, O/shots/36-lever-fight.png,
C/captures/21-elevated-aim.png, C/captures/48-riverbend.png,
C/captures/85-glimmerdeep-after-cart.png

**W11 Happenings: 6** (opus 6, codex 6)

Strength: Howl over Stillwater announces itself ("Howling on the
pond!") and started on its own while codex was away; it runs a 150 s
clock with three waves and wave state on the HUD, and paid 30 silver
and a level. Eight such events run on cooldowns, and leaving after a
death recorded a failure.

Weakness: The fail branch is a quiet timeout with no consequence in
the world. The signal from afar is a HUD and journal text line, not
smoke or a horn, and the tracked quest's diamond keeps pointing
elsewhere so the event competes with the main quest.

Evidence: O/shots/11-to-dock.png, O/shots/16-happening-result.png,
C/captures/59-homeward.png, C/captures/60-howl-journal.png,
C/captures/62-howl-wave.png, C/w9-events.json

**W12 Pillars and signature: 7** (opus 7, codex 8)

Strength: The Heartpine rising through all three realms is a true
signature, and the stacked forest, mines and crowns joined by a
playable lift and cart is the zone's own pillar. The amber hollowing
motif ties the rifle-and-bow hunt to the mines and the guardian
above.

Weakness: The three-realm identity arrives long after the first
surface packs, and the elven city, which should be the moment, reads
as plank decks. The charm sits in the light more than in the places,
and samey creature surfaces undercut it up close.

Evidence: M/golden/the-heartpine.jpg, O/sheets/clips-c.jpg,
C/captures/57-rootdoor.png, C/captures/80-whisper-lift-arrival.png,
C/captures/84-cart-crystal-run.png, C/captures/94-king-live.png

### M: Good and fun MMO

**M1 Feels alive like an MMO: 3** (opus 2, codex 4)

Strength: Happenings fire on their own, the board refreshes, camp
enemies wander, go home and repopulate, and fights spill round the
lodge while you shop or talk.

Weakness: Every NPC stands on one spot in one idle pose and turns to
face you. There are no other adventurers, no chat and no traffic on
the roads.

Evidence: R/src/world/actors.ts, O/shots/bot/013344.png,
C/captures/07-warden.png, C/captures/59-homeward.png,
C/desktop-accessibility.txt

**M2 Levels and con: 6** (opus 7, codex 6)

Strength: Levels 1-15 from kills and quests; zone cards and the
minimap carry the band ("Levels 1 - 3"), nameplates carry the level,
"!" and "?" givers show on the minimap, and a level-up visibly raises
max health.

Weakness: There is no con colour by threat: names are white or
rare-blue and levels one gold, whatever the gap. Givers are not
greyed or coloured by level (Agnes offered a level-3 quest to a
level-2 hunter), and high-band mobs wander near the starter hub.

Evidence: O/shots/04-newgame-4s.png, O/shots/48-bounty-done.png,
C/captures/34-boar-outcome.png, C/captures/45-mill-approach.png,
R/src/ui/hud.css

**M3 A hub: 7** (opus 7, codex 7)

Strength: Hollow Lodge has Maren the warden (main quest), Aldo the
huntmaster with a ten-note board (normal, elite and gated endgame
hunts with their rewards shown) and Bess's shop, all within 10 m;
both lanes used all three.

Weakness: The NPCs are static mannequins with no bustle, and wolves
walk into the hub, so it feels unsafe to talk or shop.

Evidence: O/shots/22-shop-p.png, O/shots/24-huntboard-p.png,
C/captures/07-warden.png, C/captures/15-shop-buy.png,
C/captures/23-hunt-board.png

**M4 Quests, chat and shops work: 6** (opus 6, codex 6)

Strength: Accept, track, retrack, turn in, buy, sell, sell-all and
abandon all work; main, side and hunt quests share one journal.
Selling a tonic paid 5 coins, a 120-coin charm purchase updated bag
and purse, and the final turn-in leads to the ending.

Weakness: Chat does not exist. The bounty turn-in needs a walk back
to the board's NPC, information is split between the board, the
journal and proximity prompts, and an open quest detail had to be
backed out of before a new happening could be picked.

Evidence: O/shots/22-shop-p.png to O/shots/29-journal-hunt.png,
O/playlog.md, C/captures/16-shop-sell.png,
C/captures/46-side-journal.png, C/captures/60-howl-journal.png,
C/captures/101-shop-purchase.png, C/shop-buy-after.json

**M5 Loot and economy: 6** (opus 6, codex 6)

Strength: Silver drops, sellable materials (pelts, tusks, antlers),
tonics, a 720-silver pistol and 120-silver charms to save for, and a
weapon switch really changes the fight (bow draw, carbine bursts,
charged Thunderbore).

Weakness: Drops are loot lines, not things on the ground, and the
starter ones are mostly sale materials; Bess's interesting stock is
out of reach on opening money, so the first sink is tonic upkeep.
The gun ladder is short (8 weapons, the signature ones chapter
rewards) and charms are small percentages.

Evidence: O/shots/22-shop-p.png, O/shots/23-sell-p.png,
O/sheets/elite-fight.jpg, C/captures/15-shop-buy.png,
C/captures/33-boar-fight.png, C/captures/81-canopy-sentinel.png,
R/src/game/player.ts

**M6 Core loop: 5** (opus 6, codex 5)

Strength: Fight, level, better gun, harder fight works: camp boars
gave hits, kills, silver and a level; opus was level 4 at 6 min with
the revolver and lever rifle and ended the 15 minutes on a legend
kill and a bounty; one Howl wolf advanced the main quest and a hunt
together.

Weakness: The step from pack to legend is a wall, not a curve.
Codex's 15 minutes had at least four deaths, one of five main wolves
dead and no finished chapter; opus's payoff came after 3 min stuck on
a roof and needed a walk back to Aldo.

Evidence: O/sheets/elite-fight.jpg, O/playlog.md,
C/captures/34-boar-outcome.png, C/captures/62-howl-wave.png,
C/captures/63-howl-defend.png, C/w9-end.json

**M7 Combat is fun: 4** (opus 4, codex 5)

Strength: First-person guns with a crosshair, weak-point multipliers,
line telegraphs on lunges and charges, boar tells, the King's attack
shapes and a damage-direction marker; the carbine and Thunderbore
change the rhythm, and careful repositioning won the mine and canopy
fights.

Weakness: The attack-token cap is 2 melee plus 2 ranged (confirmed in
the code), so 3-5 wolves bit at once, over the 2-attacker line, and
dock and ride landings crowd you from several sides. Old Whitemuzzle
took opus from full to dead in about 10 s with nothing to read, the
damage arrow arrives with the hit rather than before it, a bow at 2 m
and a one-shell lever reload are clumsy in a pack, four plates
stacked mid-screen in landscape, and bosses are attrition sponges.

Evidence: R/src/game/ai/tuning.ts (`meleeTokens: 2`,
`rangedTokens: 2`), R/src/game/data/enemies.ts,
O/shots/13-fight-3.png, O/sheets/landscape.jpg, O/playlog.md,
C/captures/19-bow-at-the-dock.png, C/captures/62-howl-wave.png,
C/captures/85-glimmerdeep-after-cart.png, C/captures/king-manual.webm

**M8 Movement and mounts: 4** (opus 4, codex 6)

Strength: Running is about 5.5 m/s and sprint crosses the map
quickly; jump clears shallow edges, the hunter swims on entering
water and can crouch, and the lift, cart, canoe and zipline each have
their own pace.

Weakness: There is no mount and no climbing. The hunter snags on dock
boulders, in the pond and on slope colliders, so short runs turn into
route-finding, and the rides are fixed paths.

Evidence: O/shots/48-bounty-done.png, C/captures/04-trail.png,
C/captures/49-alder-downstream.png,
C/captures/79-whisper-lift-start.png, R/src/game/data/rides.ts

**M9 Camera controls: 6** (opus 6, codex 7)

Strength: The camera rule (third person, first person while the bow is drawn) is met: drawing any weapon, the bow included, goes to
first person with a smooth blend, and holstering returns to third
person. Desktop pointer lock works and the right button enters
sights promptly.

Weakness: On desktop right-click aim is a hold, not a toggle: ADS
read 0 before the press, 1 while held and 0 after release, and the
input code sets aim on mouse-down and clears it on mouse-up.

Evidence: R/src/game/rig.ts, R/src/core/input.ts,
O/shots/12-drawn.png, O/shots/17-to-root.png,
C/captures/69-desktop-explore.png, C/captures/70-desktop-armed.png,
C/desktop-rmb.json, C/desktop-holster.json

**M10 Audio: 7** (opus 7, codex 8; coverage, the sound itself is `?`)

Strength: A generative score with seven states (explore,
tension/heartwood, combat, boss, victory, elven, dwarven); about 100
SFX ids from bow draw to anvil, with footsteps by surface, weapon draw
and reload, and lifts; an ambience bed per space (forest, cave, hall,
canopy, interior) driven by rain, wind, water, fire and height, with
reverb by space.

Weakness: It is all procedural and nothing was heard. Music by place
is three realm moods, not one per sub-zone, and mix and feel are
unmeasured.

Evidence: R/src/audio/types.ts, R/src/audio/music.ts,
R/src/audio/ambience.ts, R/src/audio/sfx-combat.ts,
R/src/audio/sfx-world.ts

**M11 World systems and return: 5** (opus 4, codex 6)

Strength: Passing rain showers and a dawn mist that burns off; Howl
can fail, reset and recur; repeatable bounties, happenings on
cooldowns, lore sets and three level-15 world bosses, with "legends
still roam" after the ending, give at least three reasons to return.

Weakness: There is no day and night (the sun is fixed, per the media
README), no seasons, no persistent public event and nothing that
changes the world itself. Return play was sampled through boosted
end states and the data.

Evidence: M/features/the-ending.jpg, M/features/rain-p.jpg,
M/README.md, C/captures/23-hunt-board.png, C/w9-events.json,
R/src/game/data/enemies.ts

**M12 Verdict, another zone: 6** (opus 5, codex 6)

Strength: The forest, the Heartpine, the lift ride, the cavern and
the crown would bring both lanes to the next zone, and fighting on
the crown has more sense of place than a surface camp.

Weakness: Neither would come back for the fights: the opening's wolf
repetition, fragile ride exits, a static town, toy creatures, and a
King fought as a brown wall, then finished by the bot over 5-6
deaths. Both reached the boss with a debug start (cap 6).

Evidence: O/sheets/king.jpg, C/captures/80-whisper-lift-arrival.png,
C/captures/84-cart-crystal-run.png, C/captures/95-king-manual.png,
C/captures/98-ending.png

### A: Well animated, well detailed

**A1 Main character model: 4** (opus 4, codex 5)

Strength: The hood, cape, longbow and quiver read as a woodland
ranger even at portrait size, and the first-person arms and gun
models are decent and differ per weapon.

Weakness: It is a cone of cloth with no face and simple hands; gear
never shows on the body (the bow is always on the back, charms are
invisible), so the first-person view has more personality than the
body.

Evidence: O/shots/04-newgame-4s.png, O/shots/36-lever-fight.png,
C/captures/03-south-track.png, C/captures/14-character-loadout.png,
C/captures/37-willem.png

**A2 Main character motion: 5** (opus 4, codex 6)

Strength: Walk, sprint, jump, swim, paddle, zipline hang and seated
ride poses, a landing dip and a lean into the run; stops are exact
enough to pick up lore.

Weakness: There is no foot placement on slopes (no IK in the avatar
code); feet and shadow lose contact on banks and building edges and
the hunter floats over rocks. Under the cloak there is little limb
motion or weight shift, and no climb.

Evidence: R/src/game/avatar.ts, O/sheets/clips-b.jpg,
C/captures/04-trail.png, C/captures/40-page-three.png,
C/captures/79-whisper-lift-start.png,
M/clips/a-walk-in-the-dawn-mist.mp4

**A3 Combat animations: 6** (opus 5, codex 7)

Strength: The bow builds a visible draw; recoil kick and roll, lever
cycling, shell-by-shell reload, the carbine burst and the
Thunderbore's charge and kick. Enemies flash on a hit and stagger
(0.5-0.9 s in the tuning), with damage numbers and dissolve deaths.

Weakness: There is no hit-stop, and the strongest feedback comes from
the weapon and effects, not the body. Stagger and falls snap rather
than carry weight, deaths fade more than fall, and opus saw no
stagger on wolves in play.

Evidence: R/src/game/arsenal.ts, R/src/game/ai/tuning.ts
(`staggerDur`, `hitFlashDecay`), O/sheets/elite-fight.jpg,
C/captures/33-boar-fight.png, C/captures/81-canopy-sentinel.png,
C/captures/king-manual.webm, M/clips/the-thunderbore.mp4

**A4 Enemy models: 4** (opus 3, codex 6; see Disagreements)

Strength: Each type has its own silhouette (wolf, boar, stag, bear,
crawler, bat, automaton, owl, treant, the antlered King), all as
procedural skinned rigs, and the amber or green hollowing glow, bark
ridges and glowing eyes carry one motif across the species.

Weakness: Up close they are lofted boxes: the wolf's head is an
octagon on a cylinder snout over tube legs, the poachers are blocky
men with orange masks and Garrick Vane a white block man. Rares
differ by highlight colour, not shape, and the King is a
bark-textured elk on stick legs that reads as carved wood, as NEXT.md
admits.

Evidence: R/src/world/rigs.ts, O/shots/12-drawn.png,
O/sheets/elite-fight.jpg, O/sheets/combat-a.jpg,
O/sheets/combat-b.jpg, O/shots/bot/013847.png, O/sheets/king.jpg,
C/captures/30-l1-crosshair.png, C/captures/94-king-live.png,
M/combat/amber-eyed-wolf.jpg

**A5 Enemy animations: 5** (opus 4, codex 5)

Strength: Idle, wander, chase, strafe, windup, lunge and recover
states with line telegraphs; the boar coils to charge, sentinels
throw from a windup and the King turns into big swings and lunges;
stagger on hits and a dissolve on death.

Weakness: Legs swing stiffly and the treant walk is a slow slide. Two
Birch Run wolves held impossible poses above the bank and packs slide
or pile into one path, which blurs a real tell with movement failing.

Evidence: O/playlog.md, O/sheets/clips-a.jpg,
C/captures/30-l1-crosshair.png, C/captures/33-boar-fight.png,
C/captures/81-canopy-sentinel.png, C/captures/king-manual.webm,
M/clips/a-treant-walks.mp4

**A6 NPC models: 3** (opus 3, codex 5)

Strength: Each named NPC has a name and title plate, a role and a
clothing tint (red sawyer, green warden; Maren, Bess, Willem, Agnes),
and they sit in the same art as the ranger.

Weakness: They are box-limbed bipeds with painted faces and beards on
one shared build, much the same shape as the poachers you shoot
(Hamish Barrow beside an Ashcloak Trapper). At talk distance there is
no authored face or gear, so only tint and name tell them apart.

Evidence: O/shots/bot/013344.png, C/captures/06-warden-approach.png,
C/captures/37-willem.png, C/captures/45-mill-approach.png,
M/clips/a-word-with-maren.mp4, R/src/world/actors.ts

**A7 NPC animations: 3** (opus 2, codex 4)

Strength: They breathe in an idle and turn to face you within 8 m,
and the dialogue panel names the speaker and advances at your pace.

Weakness: No talk gesture, routine, work or reaction to a fight:
Maren kept talking while a wolf hurt the hunter on her porch, NPCs
never acknowledge each other, and the talk camera is not on them.

Evidence: R/src/world/actors.ts, O/shots/09-talk-maren.png,
C/captures/07-warden.png, C/captures/37-willem.png,
M/clips/a-word-with-maren.mp4

**A8 Mounts and creatures: 4** (opus 4, codex 6)

Strength: The lift has a full moving deck and an open frame, the cart
carries a seated hunter through the mine, the canoe has a paddling
pose on a real water path, and the zipline a pulley and hang pose.

Weakness: There is no mount at all. The rides are path-driven props
whose geometry passes very close to the cart's chase view, the
creatures are the boxy ones of A4, and the canoe and zipline were
seen in media only.

Evidence: C/captures/79-whisper-lift-start.png,
C/captures/80-whisper-lift-arrival.png,
C/captures/84-cart-crystal-run.png, O/sheets/clips-b.jpg,
O/sheets/clips-c.jpg, M/clips/the-canoe-run.mp4

### U: UI and HUD well designed

**U1 Title screen: 7** (opus 7, codex 8)

Strength: A serif "Pine Hollow" with a gold rule and "Something is
hollowing out the old wood", painted before any script, then the live
lake fades in behind it; just Continue and New Journey, easy to reach
at portrait size.

Weakness: The world behind it is dark and muddy. Continue shows on a
fresh profile because boot writes a level-1 save before checking for
one, and New Journey over a save costs a second load.

Evidence: O/shots/01-title-0s.png, O/shots/02-title-5s.png,
C/captures/01-title.png, R/src/main.ts

**U2 Loading screen: 4** (opus 3, codex 5)

Strength: It is short (about 5 s) and on brand: the title's type and
colours, "WAKING THE FOREST" and a progress bar, then the moving lake.

Weakness: It is the title card with a thin cosmetic bar and one
label: no place art, tips or stages to look at (OB8 wants detail),
and 1-3 s of black follow New Journey.

Evidence: C/captures/02-loading.png, O/shots/03-newgame-1s.png,
R/index.html

**U3 HUD minimal: 5** (opus 6, codex 4)

Strength: One tracker, one toast column and a minimap with three
round buttons; zone cards fade, combat buttons appear only with a
weapon drawn, the aim point is compact, and a boss gets its own bar.

Weakness: HP and XP bars are always on (the rubric wants HP only in
combat), and location, objective and menu icons stay through travel.
The tracker grows to two blocks in a happening, and loot lines,
toasts and banners stack three deep in the play area.

Evidence: O/shots/04-newgame-4s.png, O/shots/12-drawn.png,
O/shots/11-to-dock.png, C/captures/04-trail.png,
C/captures/59-homeward.png, C/captures/62-howl-wave.png,
C/captures/66-portrait-armed.png

**U4 HUD on the phone: `?`** (opus `?`, codex `?`; rule)

Strength: Measured in emulation only. Portrait 402x874: stick, tonic
and aim in the left thumb zone; the right thumb has fire (84 px,
about 17 % of the width), reload, ADS, swap, jump and crouch, seven
buttons armed; Jump, Crouch and Draw stayed put across an equip swap
and nothing overlaps. Landscape 874x402: minimap and tracker top
left, HP and weapons bottom centre, stick bottom left, fire (82 px,
about a fifth of the height) and six smaller buttons bottom right.

Weakness: Tonics make an eighth button; the touch prompt shows a
keyboard "E" badge; in landscape the waypoint diamond overlaps the
tracker text and four enemy plates stacked mid-screen. No real
phone, safe area or Safari touch test.

Evidence: O/shots/08-walk.png, O/sheets/landscape.jpg,
M/hud/*-l.jpg, C/captures/65-portrait-explore.png,
C/captures/66-portrait-armed.png, C/captures/67-landscape-armed.png,
C/portrait-armed-hud.json, C/landscape-armed-hud.json

**U5 HUD on desktop: 5** (opus 5, codex 6)

Strength: A clean GW2-like layout: bars and a numbered weapon row
bottom centre, minimap and tracker right, boss bar top, with room to
aim; shortcuts for weapons, journal and map work across the third to
first person swap.

Weakness: Not a full MMO HUD: no action or skill bar, no target or
party frame, no chat, no buffs. A key list sits top left forever, and
the objective and stat areas read as a scaled-up phone HUD.

Evidence: O/shots/50-desktop-start.png, O/shots/bot/013616.png,
C/captures/69-desktop-explore.png, C/captures/70-desktop-armed.png,
C/desktop-armed-hud.json

**U6 Minimap: 6** (opus 7, codex 6)

Strength: A gold-ringed disc with north, a view cone, red enemy dots,
givers, the quest diamond and water tint, with the place and band
under it; it opens the full map.

Weakness: No roads or paths; dots overlap in a fight and say nothing
of threat or height, and in a stacked zone quest and enemy dots point
across water or into another layer with no explanation.

Evidence: O/shots/11-to-dock.png, C/captures/04-trail.png,
C/captures/61-howl-approach.png, C/captures/81-canopy-sentinel.png,
R/src/ui/mapview.ts

**U7 Zone map: 6** (opus 5, codex 7; single-zone cap 8)

Strength: Forest, Mines, Canopy and Heartwood layers, a legend (you,
quest, person, merchant, landmark), a compass, a 50 m scale, zoom and
centre, and discovered names over region labels.

Weakness: A flat green grid with brown dots: no roads, terrain,
entrances or heights and no real fog, so it places you but does not
let you plan a route, least of all between layers.

Evidence: C/captures/12-forest-map.png, C/captures/71-desktop-map.png,
C/captures/82-canopy-map.png, C/captures/86-mine-map.png,
O/sheets/panels-p.jpg, O/sheets/hud-d1.jpg

**U8 Character and inventory: 7** (opus 7, codex 7)

Strength: A 40-slot bag with item inspect, a loadout with four quick
slots and three charm slots, and an arsenal with stats, readiness and
locked "Undiscovered" weapons.

Weakness: No character sheet beyond health, tonics and charms, no
side-by-side gun stats, little picture of a build, and the phone view
needs a scroll to find the full weapon list.

Evidence: O/shots/27-bag-p.png, O/shots/28-loadout-p.png,
C/captures/13-bag.png, C/captures/14-character-loadout.png,
M/features/loadout.jpg

**U9 Quest HUD and log: 7** (opus 8, codex 7)

Strength: The next step is always one line on screen with a distance
diamond in the world; the journal groups main, side, hunts and lore
with steps, giver, rewards, counters and a track button, and tracking
changes the HUD at once.

Weakness: The diamond sits mid-screen and can hide a target, and it
lingers on a rally point after targets wander. The journal reopens
the last quest detail, so a new happening costs an extra step, and
the permanent objective competes with the event countdown.

Evidence: O/shots/25-journal-p.png, O/shots/29-journal-hunt.png,
O/shots/42-elite.png, M/hud/journal-d.jpg,
C/captures/11-quest-journal.png, C/captures/47-wheel-quest.png,
C/captures/60-howl-journal.png

**U10 Chat and shop UI: 4** (opus 4, codex 5)

Strength: The shop is fast: one tap buys, Sell and All per row, unit
prices, unaffordable prices coloured, and bag and purse update both
ways.

Weakness: There is no chat UI at all (nothing in `src/`, no panel,
hotkey or badge), so half the row is missing, and little stock is
reachable on the first circuit.

Evidence: O/shots/22-shop-p.png, O/shots/23-sell-p.png,
C/captures/15-shop-buy.png, C/captures/101-shop-purchase.png,
C/desktop-accessibility.txt

**U11 Hints once, no dev chrome: 4** (opus 4, codex 4)

Strength: No FPS or debug overlay for players; prompts appear at
range, and the map and bag open by key or HUD.

Weakness: The desktop key list is always on screen (`.ph-keys`), the
touch prompt shows a keyboard "E", there is no first-use lesson (bow
hold and release, for one), and area, event and status banners keep
coming back.

Evidence: R/src/ui/hud.ts, R/src/ui/hud.css,
O/shots/50-desktop-start.png, C/captures/03-south-track.png,
C/captures/19-bow-at-the-dock.png, C/captures/69-desktop-explore.png

### P: Polished and detailed, no slop

**P1 No placeholder: 6** (opus 5, codex 7)

Strength: No grids, stencils or grey boxes; everything is textured,
and the lodge, wheel, board, forge, vehicles and canopy decking look
made for this world.

Weakness: Square bark-mapped box posts and box crates at the dock,
plain brick halls, and box-built creatures and people sit on the edge
of stand-in; some young tree crowns read as stamps, and the darkest
interiors leave little to judge.

Evidence: O/shots/15-after-happening.png, O/shots/bot/013344.png,
C/captures/43-watermill.png, C/captures/80-whisper-lift-arrival.png,
M/golden/the-market-hall.jpg

**P2 No slop: 5** (opus 5, codex 6)

Strength: One palette, one light language and one gold-and-sepia UI
hold from the title to the ending.

Weakness: Photo-textured logs and rocks beside toy wolves and
faceless NPCs is style drift; flat canopy sheets and plain crystal
faces break it again, and dark interiors are half done by NEXT.md's
own account.

Evidence: C/captures/01-title.png, C/captures/30-l1-crosshair.png,
C/captures/84-cart-crystal-run.png, C/captures/98-ending.png,
O/shots/12-drawn.png, R/NEXT.md

**P3 Every seen m2 polished: 5** (opus 5, codex 5)

Strength: The orbit round the Heartpine holds all the way round, and
the lodge porch, banks, cart and lift hold from ordinary play angles.

Weakness: The boom puts the camera inside boulders and walls showing
their backs, side views put a branch or cliff across the frame, and
deck and vault undersides are less finished; both lanes only sampled.

Evidence: O/sheets/clips-c.jpg, O/shots/11-to-dock.png,
O/shots/48-bounty-done.png, C/captures/43-watermill.png,
C/captures/56-heartpine-base.png, C/captures/84-cart-crystal-run.png

**P4 Physics works: 3** (opus 3, codex 4)

Strength: Enemies are held off the player, arrows stick, the canoe
and cart follow their paths and land on usable ground, and the
player stays out of trees and buildings.

Weakness: Death respawns the hunter on the Hollow Lodge roof (y 13.5,
ground 9.7) with the pack stuck under the eaves, in both lanes. Two
wolves hung off the Birch Run slope, the mill pack piled onto one
raised point, opus was pinned on the dock boulders twice, and the
camera clips into rock and squeezes on banks.

Evidence: O/shots/35-lodge-fight.png, O/shots/48-bounty-done.png,
C/captures/09-hunter-state.png, C/captures/21-elevated-aim.png,
C/captures/30-l1-crosshair.png, C/captures/49-alder-downstream.png,
C/down.json

**P5 Stability: 6** (opus 6, codex 6)

Strength: No page errors or crashes across about 45 min of hand play,
a full bot run and codex's 15 minute pass; save, death, respawn and
checkpoint recovery worked and the ending was reached.

Weakness: Two geometry soft-locks (roof, boulder) needed wriggling,
spawn and collider faults hit the landings, a non-indexed geometry
warning repeats on load, and the dev server's save is lost on a
reload of a fresh profile. (Codex's vanishing preview server was the
review tooling, not the game.)

Evidence: C/portrait-errors.txt, C/portrait-console.txt,
C/boss-events.json, O/playlog.md

**P6 Frame rate: `?`** (opus `?`, codex `?`; headless only)

Strength: Headless 402x874: 16.7-18.7 ms a frame; two 6 s samples at
60 fps, p95 16.7 ms, dynamic scale 1; 536-942 draw calls, 0.19-4.37 M
triangles, 136-137 MiB heap across scenes.

Weakness: Shared desktop, not a phone; the triangle count is high for
an iPhone, and no device, thermal or whole-route trace exists.

Evidence: O/playlog.md, O/mon2.log, C/portrait-perf.json,
C/landscape-perf.json

**P7 Sanity check of done: 7** (opus 6, codex 7)

Strength: All three parts were seen. A fresh run with no god mode
(the zone's bot, teleport travel) went from level 1 to 13 and main
quest 8 of 9 in 16 min, beating Garrick Vane, and codex saw death
and automatic restart by hand from level 1. Both lanes reached the
King with the zone's own debug start (`?new&all&lvl=14&skip=...`,
debug-boosted) and beat him with bot help; the turn-in at Maren and
the card ("The Heartpine Wakes", level, tales finished, legends still
roaming, Keep Wandering) land and hand you back to the world.

Weakness: No lane saw an unboosted run reach the boss; that part
rests on the zone's NEXT.md (its bot plays level 1 to the ending in
about 24 min, no god mode). Death can respawn you on the lodge roof,
and the bot won the story bosses by attrition (3 deaths to Vane, 3+
to the Engine, 5-6 to the King).

Evidence: O/shots/65-ending.png, O/shots/bot/*.png, O/mon2.log,
C/w9-end.json, C/captures/95-king-manual.png,
C/captures/98-ending.png, C/captures/99-back-in-world.png,
C/boss-events.json, C/post-ending.json, R/NEXT.md

## Category scores

| Category                         | Opus | Codex | Merged | `?` |
|----------------------------------|-----:|------:|-------:|----:|
| G Graphics                       | 5.67 | 6.83  | 5.83   | 0   |
| W Zone, content, world           | 6.17 | 6.50  | 6.08   | 0   |
| M Good and fun MMO               | 5.33 | 6.00  | 5.42   | 0   |
| A Animated and detailed          | 3.63 | 5.50  | 4.25   | 0   |
| U UI and HUD                     | 5.60 | 5.90  | 5.50   | 1   |
| P Polished, no slop              | 5.00 | 5.83  | 5.33   | 1   |
| **Overall**                      | 5.23 | 6.09  | 5.40   | 2   |

## W9 timings

Both lanes timed by the game clock from New Journey, tool pauses left
out; loot lines, chat and repeat toasts not counted as notices.

| Lane  | Notices      | Interactions | Set pieces       | 15:00 state      |
|-------|--------------|--------------|------------------|------------------|
| opus  | 8, 1 per     | 8, 1 per     | 2: 1:55 dock     | L4, legend dead, |
|       | 30-60 s to   | 1.9 min      | Howl, 13:35 Old  | bounty to hand   |
|       | 7:10, then 1 |              | Whitemuzzle      | in               |
|       | in 6 min     |              |                  |                  |
| codex | 17, 1 per    | 12, 1 per    | 2: 12:49         | L2, MQ 1/5, Howl |
|       | 53 s; gap    | 75 s         | Heartpine from   | failed, no       |
|       | 2:14 after   |              | below, 13:41     | chapter done     |
|       | the board    |              | Howl defence     |                  |
| goal  | 1 per 20-40 s| 1 per 1-2 min| 1 per 5-15 min   | ends on a payoff |

Key times. Opus: 0:00 Stillwater card, 0:37 Birch Run bridge, 1:25
Hollow Lodge, 1:30 Maren's hook, 1:55 Howl (3 waves, 150 s), 2:15
Amber-Eyed Wolf, 4:20 level 3, 6:05 board, 6:52 Greyjaw Den, 7:00
legend death, 7:10-10:00 stuck on the lodge roof, 13:35 Old
Whitemuzzle killed. Codex: 0:00 South Track, 0:09 Birch Run, 0:21
lodge, 0:44 Maren, 1:51 Bess, 2:16 dock, 3:58 board, 6:32 Tanner's
Camp, 7:38 Willem, 8:11 journal page, 9:04 Agnes, 10:39 Castor Weir,
11:35 ranger's cabin, 12:28 Root Door, 12:49 Heartpine, 13:41 Howl.

## Disagreements

Rows where the drafts differed by 3 or more, or one was `?`.

| Id | Opus | Codex | Merged | What settled it                          |
|----|-----:|------:|-------:|------------------------------------------|
| A4 | 3    | 6     | 4      | Captures and `rigs.ts`: distinct         |
|    |      |       |        | silhouettes, but boxy lofted rigs        |
| U4 | `?`  | `?`   | `?`    | Pilot rule: `?` for every lane           |
| P6 | `?`  | `?`   | `?`    | Headless only, not a phone               |

**A4.** Opus called the enemies boxes; codex called them legible
shapes with flat material. Both are right, and the evidence puts the
row at the top of the half-assed band, not in decent. Every type has
its own silhouette (wolf, boar, crawler, bat, automaton, treant, the
antlered King) and the amber hollowing motif carries across them
(`O/sheets/combat-a.jpg`, `O/sheets/combat-b.jpg`), which lifts it
off opus's 3. But each creature is one procedural skin lofted through
rings on a bone chain (`R/src/world/rigs.ts`), and up close it shows:
the wolf's head is an octagon on a cylinder snout over tube legs
(`O/shots/12-drawn.png`, `C/captures/30-l1-crosshair.png`, codex's
own capture), the poachers and Vane are block men, and the King is a
bark-textured elk on stick legs (`O/sheets/king.jpg`,
`C/captures/94-king-live.png`). The rubric's 5-6 is "finished but
plain"; these read as built, not finished. Merged 4.

**U4 and P6.** Both drafts left these `?`, as the rules ask (U4 by
the rubric anchor; P6 because no phone was used). The emulated
layout and headless perf numbers from both lanes are in the notes.

**Findings corrected from the code** (scores within 2, but a
single-lane claim was wrong):

- G6: opus said hits have no flash or spark on the body. The zone's
  `fx.hit()` throws a burst of amber mana sparks and bark-dust on
  every creature hit, and enemies flash (`hitFlashDecay`); codex's
  "hit feedback" and "amber squares" are those sparks. The no
  hit-stop half of opus's finding stands.
- A3 and A5: opus saw no stagger on wolves. The tuning has stagger
  (`staggerMax`, `staggerDur` 0.5-0.9 s), so it exists; that it was
  hard to see in play stays as a weakness.

## Launch

The reviewers played a copy of this repo at `3602db8` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.

## Top five strengths

Ranked by how much each carries W and M.

1. **The Heartpine and the stacked realms.** A true signature, with a
   playable lift, a mine cart, a canoe and a zipline joining forest,
   mines and canopy (W12, W7, W2).
2. **Quest content and quest UI.** A nine-part main line with a voice,
   11 sides, 10 bounties, 8 happenings, and a tracker and journal that
   always show the next step (W3, U9, M3).
3. **A real level curve and guns that change the fight.** Levels 1-15
   in five bands with rares and legends as gates; bow draw, lever
   cadence, carbine bursts and the charged Thunderbore each play
   differently (M2, W4, M5).
4. **Light.** Low sun, mist and rain in a tall pinewood make the
   first frame and most road views beautiful, with a light per realm
   (G1, G3, G5).
5. **Menus and systems that work.** Bag, loadout, journal, board,
   shop and map are polished, readable and quick on a phone, and Howl
   gives the forest a timed event that can fail (U8, M4, W11).

## Top ten gaps

Ranked by how much fixing each would raise W and M.

1. **Fair fights (M7, W5, W6).** Cap attackers at 2, telegraph the
   legends' big hits, warn before off-screen hits, and give bosses
   phases instead of hit-point walls won by dying.
2. **A safe, readable opening (W1, M6, W9).** One wolf on stable
   ground first, a bow hold-and-release cue, no wolves on Maren's
   porch, and a first chapter that pays out inside 15 minutes.
3. **Respawn, spawns and camera (W10, P4, G4).** Respawn on the
   ground, ground the Birch Run and mill packs, smooth the dock and
   pond edges, and collide the camera boom softly.
4. **A waypoint that reads as a route (W10, U6, U7).** Lead by roads,
   bridges and thresholds, filter cross-layer markers, and put roads
   and entrances on the map.
5. **A living hub and road (M1, A7, U10).** NPC routines, passing
   hunters, barks in a fight, any chat.
6. **Ride exits that breathe (W7, M7).** Room to step off and draw
   before the packs at Whisper Landing and Glimmerdeep commit.
7. **Creature and people models (A4, A6, A5).** The boxy wolves and
   block men are what you look at in every fight.
8. **Signals and dead time (W11, W9, W8).** Smoke or horns for
   happenings, a real fail branch, more finds on the walk, caches
   that pay gear.
9. **World systems (M11).** A day and night cycle and events that
   change places.
10. **Movement and HUD (M8, U3, U5, M9).** A mount and some climbing;
    HP only in combat, one toast slot, hide the desktop key list, and
    make right-click aim a toggle.

## Fix first

No P criterion scored 0-2. Broken mechanics:

- Death respawns the hunter on the Hollow Lodge roof (y 13.5, ground
  9.7), where the pack sits stuck under the eaves and neither side
  can shoot (both lanes).
- Wolves hover or stick on the Birch Run slope and the mill pack
  piles onto one raised point; check hit volumes against bodies on
  steep ground.
- Attack tokens allow 4 attackers (2 melee, 2 ranged) against the
  rubric's fair-fight line of 2.
- Hostile wolves reach Hollow Lodge and break Maren's first
  conversation.
- Ride exits at Whisper Landing and Glimmerdeep drop the player into
  an active pack.
- Desktop right-click aim is a hold, not the toggle the camera rule (third person, first person while the bow is drawn)'s ruling asks
  for.
- The touch prompt shows a keyboard "E".
- Boot writes a save before checking for one, so a fresh profile is
  offered Continue.

## Verdict

Pine Hollow is a real zone with a real arc: a sunlit, misty pinewood
that climbs from wolf trails through a dwarven mine and an elven
canopy to the Heartpine crown, joined by a lift and a cart that pay
off the vertical promise, with nine main quests, eleven sides, ten
bounties, eight happenings and an ending card that lands. Its light,
its stacked-realm layout and its menus are the best things in it. It
is below the bar today because of what you spend the most time
doing: fights put three to five boxy wolves or block men on you with
hits you can't read, legends kill you in seconds, and the three story
bosses are sponges won by dying until they heal back too little. The
opening makes that worse, with wolves on the hub porch, a waypoint
that walks you into the pond and a respawn on the lodge roof, and
ride exits trade their reveal for instant aggro. The hub is
mannequins and there is no day and night. Fix the fights (two
attackers, readable telegraphs, boss phases), the opening and the
respawn, then the creature models, and this zone moves into the 6s.

```json
{"zone": "Pine Hollow", "side": "cleanroom", "sha": "3602db843b9a5bd51addbb7f8dad2ca7a76cbd60", "author": "merged", "scores": {"G1": 6, "G2": 5, "G3": 7, "G4": 4, "G5": 7, "G6": 6, "W1": 6, "W2": 7, "W3": 7, "W4": 7, "W5": 6, "W6": 6, "W7": 6, "W8": 6, "W9": 5, "W10": 4, "W11": 6, "W12": 7, "M1": 3, "M2": 6, "M3": 7, "M4": 6, "M5": 6, "M6": 5, "M7": 4, "M8": 4, "M9": 6, "M10": 7, "M11": 5, "M12": 6, "A1": 4, "A2": 5, "A3": 6, "A4": 4, "A5": 5, "A6": 3, "A7": 3, "A8": 4, "U1": 7, "U2": 4, "U3": 5, "U4": null, "U5": 5, "U6": 6, "U7": 6, "U8": 7, "U9": 7, "U10": 4, "U11": 4, "P1": 6, "P2": 5, "P3": 5, "P4": 3, "P5": 6, "P6": null, "P7": 7}, "opus": {"G1": 6, "G2": 5, "G3": 7, "G4": 4, "G5": 7, "G6": 5, "W1": 7, "W2": 7, "W3": 7, "W4": 7, "W5": 6, "W6": 6, "W7": 6, "W8": 5, "W9": 6, "W10": 4, "W11": 6, "W12": 7, "M1": 2, "M2": 7, "M3": 7, "M4": 6, "M5": 6, "M6": 6, "M7": 4, "M8": 4, "M9": 6, "M10": 7, "M11": 4, "M12": 5, "A1": 4, "A2": 4, "A3": 5, "A4": 3, "A5": 4, "A6": 3, "A7": 2, "A8": 4, "U1": 7, "U2": 3, "U3": 6, "U4": null, "U5": 5, "U6": 7, "U7": 5, "U8": 7, "U9": 8, "U10": 4, "U11": 4, "P1": 5, "P2": 5, "P3": 5, "P4": 3, "P5": 6, "P6": null, "P7": 6}, "codex": {"G1": 7, "G2": 6, "G3": 7, "G4": 6, "G5": 8, "G6": 7, "W1": 5, "W2": 8, "W3": 7, "W4": 7, "W5": 7, "W6": 7, "W7": 6, "W8": 7, "W9": 5, "W10": 5, "W11": 6, "W12": 8, "M1": 4, "M2": 6, "M3": 7, "M4": 6, "M5": 6, "M6": 5, "M7": 5, "M8": 6, "M9": 7, "M10": 8, "M11": 6, "M12": 6, "A1": 5, "A2": 6, "A3": 7, "A4": 6, "A5": 5, "A6": 5, "A7": 4, "A8": 6, "U1": 8, "U2": 5, "U3": 4, "U4": null, "U5": 6, "U6": 6, "U7": 7, "U8": 7, "U9": 7, "U10": 5, "U11": 4, "P1": 7, "P2": 6, "P3": 5, "P4": 4, "P5": 6, "P6": null, "P7": 7}, "notes": {"G1": {"s": "The first frame after New Journey is a real \"oh\": a dirt track under tall pines in low gold sun, god rays, drifting motes, a signpost and lanterns. The title's slow view across Stillwater sets a boreal mood that tall trunks, low fog and wet surfaces carry into play, and the Heartpine seen from below is a true wow.", "w": "The trees are flat painterly cards with cartoon birch marks, and the faceted, toy-like creatures and people drop the style the light sets. It holds best at walking distance and breaks up close: a pretty indie forest, not a nailed style.", "e": "O/shots/04-newgame-4s.png, O/shots/50-desktop-start.png, O/sheets/clips-c.jpg, O/shots/42-elite.png, C/captures/01-title.png, C/captures/04-trail.png, C/captures/30-l1-crosshair.png"}, "G2": {"s": "The forest floor is dense: ferns, grass, logs, stumps, lanterns, signposts, docks, cabins with lit windows, a beaver weir, a sawmill and a watermill with a built wheel, bridge planks and stone footings. Copper structure and lit crystals give the mines their own working materials.", "w": "The dwarven halls are empty brown brick rooms and the elven decks bare plank rings; the dock posts are square bark-mapped boxes. Pine crowns and bare rock or brick runs repeat into a handful of patterns, and the cart passes big, simply faceted crystal faces.", "e": "O/sheets/zone-0.jpg, O/sheets/zone-16.jpg, O/sheets/zone-24.jpg, O/sheets/zone-32.jpg, O/sheets/golden.jpg, O/shots/15-after-happening.png, M/golden/the-great-forge.jpg, M/golden/the-market-hall.jpg, C/captures/43-watermill.png, C/captures/84-cart-crystal-run.png"}, "G3": {"s": "Low sun through the trunks, dawn mist that burns off, soft shadows and a rain shift that greys the light all sit things in the world; mist splits the forest into near and far layers and the water picks up the dark trees. Each realm has its own light (crystal blues, forge brown, heartwood gold-on-black), and the lift's open light against the landing's warm light sells height and shelter.", "w": "There is one fixed sun angle and no time of day. Interiors (the Market Hall vault, the Heartchamber, the Glimmerdeep line) lose their forms above lantern height, as the zone's NEXT.md admits.", "e": "O/shots/06-walk-10s.png, M/features/dawn-mist-p.jpg, M/features/rain-p.jpg, O/sheets/golden.jpg, M/features/the-glimmerdeep-line.jpg, C/captures/04-trail.png, C/captures/80-whisper-lift-arrival.png, M/golden/the-heartchamber.jpg"}, "G4": {"s": "Views down the roads are framed: the track leads the eye to a lit cabin or a waterfall, the first water crossing frames the lodge lights through the trees, the lift frames the landing through its structure, and the Heartpine reads as a landmark before you reach its door.", "w": "In play the camera boom pulls into whatever is behind the hunter, so whole frames fill with the back of a mossy boulder, a log wall or sky, and on steep tight ground it drops almost under the hunter; both lanes had to turn to win a view back (at the dock, the mill and the roots). The media captions admit boughs fill half of many stills, and boss frames hide the boss behind the hunter.", "e": "O/shots/11-to-dock.png, O/shots/48-bounty-done.png, O/shots/08-walk.png, O/shots/21-bess.png, O/sheets/bosses.jpg, C/captures/43-watermill.png, C/captures/56-heartpine-base.png, M/zone/alder-watermill.jpg, M/zone/mossfall.jpg"}, "G5": {"s": "The realms read at a glance and differ in silhouette as much as colour: green-gold pinewood, grey misty Greywood, brown brick halls, violet crystal Glimmerdeep, timber and copper-lit decks in the crowns, the black-and-gold heartwood.", "w": "The forest-floor sub-zones (Stillwater, Ashridge, the Hush) share tree mass and ground at path level and differ mostly by fog; the Hush's change is carried more by its enemies and signs than by its look.", "e": "O/sheets/zone-8.jpg, O/sheets/zone-32.jpg, O/sheets/golden.jpg, C/captures/75-ashcloak-exchange.png, C/captures/81-canopy-sentinel.png, C/captures/85-glimmerdeep-after-cart.png, C/captures/87-greywood-treant.png"}, "G6": {"s": "Every creature hit throws a burst of amber mana sparks and bark-dust and flashes the body; arrows and bullet holes stick in wood; damage numbers, a dissolve on death, motes on pickups, a waterfall, rippling water edges, rain streaks and amber boss cracks. The bow draw, the carbine and the hot Thunderbore discharge each have their own motion and colour.", "w": "There is no hit-stop anywhere in the code. Up close the amber squares and polygon shedding make a wolf look built, and flash and numbers compete with the body on a narrow phone frame. Rain barely shows at phone size (the media's own \"Weak:\" note), and there is no fire.", "e": "R/src/fx/fx.ts (`hit()`), R/src/world/creatures.ts, O/shots/15-after-happening.png, O/sheets/elite-fight.jpg, O/sheets/clips-a.jpg, C/captures/30-l1-crosshair.png, C/captures/81-canopy-sentinel.png, M/clips/rain-on-the-stillwater.mp4"}, "W1": {"s": "A zone card, a clear track and a 126 m waypoint; Hollow Lodge sighted inside the first 90 s, and Maren's hook (\"a forest that's going wrong\", wolves with bark on their backs) by 0:44-1:30. In opus's run a timed wave happening fired at the dock at 1:55 and the hunter was level 3 by 4:20.", "w": "The straight waypoint leads through the inlet and pond instead of along the road (both lanes ended up in water). Wolves stand 13 m off the opening track and 25 m from the hub; they reached Maren's porch and hurt the hunter during her dialogue, the talk camera never shows Maren, and codex died four times early.", "e": "O/playlog.md, O/shots/04-newgame-4s.png to O/shots/16-happening-result.png, O/shots/09-talk-maren.png, C/captures/03-south-track.png, C/captures/06-warden-approach.png, C/captures/07-warden.png, C/w9-events.json"}, "W2": {"s": "Three stacked realms plus the heartwood, five banded sub-zones (1-3 to 13-15), 47 named places in the media, three mini dungeons (Cinder Lookout landing by landing, the deep mine, the Heartwood) and the Heartpine. The cart, lift, lodges, mill and the crown finale make the zone feel bigger than its footprint.", "w": "Many interiors are thin rooms rather than places, and much of the low ground repeats packs and collectible nodes between landmarks. Both lanes played band 1-3 by hand and sampled the later bands at checkpoints or by bot.", "e": "M/zone/README.md, R/src/game/data/zones.ts, O/playlog.md, C/captures/44-agnes.png, C/captures/76-brakkenhold-gate.png, C/captures/80-whisper-lift-arrival.png, C/captures/84-cart-crystal-run.png"}, "W3": {"s": "A nine-quest main line from the pond to the Hollow King's crown, each with steps, written dialogue with a voice (\"Poachers with ledgers.\") and a weapon or charm payoff, plus 11 side quests with named givers. Maren sends you to check a physical symptom, Agnes's side quest gives the stopped wheel a practical cause, and the later chain breaks up its kill lists with doors, traversal, defence and a homecoming.", "w": "Steps lean on \"go to X, kill N\", with no choice or branch, and dialogue is a text box with no NPC on screen. The opening spends long on five wolves while the dock marker stays put as they spread, and the mill counter can tick on a distant boar while the marker points elsewhere.", "e": "R/src/game/data/quests.ts, O/shots/25-journal-p.png, C/captures/11-quest-journal.png, C/captures/45-mill-approach.png, C/captures/47-wheel-quest.png, C/captures/51-weir-skirmish.png"}, "W4": {"s": "20 enemy types across the bands (wolves, boars, stags, hounds, gunners, crawlers, bats, sentinels, automatons, treants), each with a named rare (the Amber-Eyed Wolf seen in play), and 10 legends on the board that work as soft gates: Old Whitemuzzle killed opus at level 4 in about 10 s, and Old Greybark joined the Greywood fight with an elite bar.", "w": "Band 1-3 is only wolves, boars and stags, and level 13-15 stalkers roam 76-82 m from the starter lodge. Birch Run wolves hung stuck on the slope, repeated types and overlapping spawns at landings blur where a pack ends, and rares differ by highlight colour more than shape.", "e": "O/shots/12-drawn.png, O/playlog.md, C/captures/30-l1-crosshair.png, C/captures/75-ashcloak-exchange.png, C/captures/85-glimmerdeep-after-cart.png, C/captures/88-old-greybark.png, C/mine-target.json"}, "W5": {"s": "Three story bosses on built arenas (Garrick Vane on the lookout's top landing, the Taproot Engine, the Hollow King on the Heartpine crown with phase dialogue, summons and a red arc telegraph), three level-15 world bosses, and named legends with their own bars and taunts. The chapter builds to the King through the seed, the Root Hall and the Upper Rings, and none is met by accident.", "w": "All three are damage races against huge pools (5 200, 16 000 and 32 000 hp) won by attrition, since a boss heals back less after each death: the bot died 3 times to Vane, 3+ to the Engine and 5 to the King, and codex's crown log has 6 deaths. At point blank the King fills the screen as a brown wall, and Greybark walks into a running skirmish rather than making an entrance.", "e": "O/shots/bot/013616.png, O/sheets/bosses.jpg, O/sheets/king.jpg, C/captures/88-old-greybark.png, C/captures/94-king-live.png, C/boss-events.json, R/NEXT.md"}, "W6": {"s": "Eight timed happenings (defend waves or kill counts), ten board bounties including elite hunts, three world bosses and landing-by-landing dungeons. Codex's band samples (the mine landing swarm, the Ashcloak ranged skirmish, the Greybark chase) asked different things of aim and movement.", "w": "In play most reduce to \"stand and shoot the pack\": a defend and a hunt felt the same to opus, kill contracts count mobs already on the ground, and the timed activities share one wave template. The first dock layers event mobs over the story pack, and there is no arena, race or escort.", "e": "R/src/game/data/quests.ts, O/shots/24-huntboard-p.png, O/shots/16-happening-result.png, C/captures/23-hunt-board.png, C/captures/62-howl-wave.png, C/captures/75-ashcloak-exchange.png, C/captures/85-glimmerdeep-after-cart.png"}, "W7": {"s": "Real traversal toys: the Whisper Lift into the crowns (an ascent reveal), the Glimmerdeep mine cart (a long downhill view of the crystal network), the Alder canoe, the Fire-Line zipline, rope bridges and swimming, plus 24 lore pickups in three sets. Codex boarded the lift and the cart through their live prompts.", "w": "The rides are on-rails watches with nothing to do but look; the canoe and zipline sit behind story or side-quest gates and were seen in media only. No puzzles, races, time trials or fishing.", "e": "C/captures/79-whisper-lift-start.png, C/captures/84-cart-crystal-run.png, C/captures/40-page-three.png, O/sheets/clips-b.jpg, O/sheets/clips-c.jpg, M/features/README.md, R/src/game/data/rides.ts"}, "W8": {"s": "Journal pages, rune-stones and songleaves glow with motes and fill lore sets in the journal; a small marker near Hunters' Blind led codex to page three of Hesketh's Journal, and the find was recorded. The lore families give the three realms a history beyond the main story.", "w": "No chests, caches, hidden paths or secret rewards outside the quests (the only cache in the data, `surveyor_cache`, is a main quest step), and lore pays text, not gear. Labels appear only at short range, clues are local, and the dock page sits underwater behind a wolf-held approach.", "e": "C/captures/18-dock-entry.png, C/captures/40-page-three.png, C/captures/46-side-journal.png, M/features/a-journal-page.jpg, M/features/a-rune-stone.jpg, O/sheets/panels-p.jpg, R/src/game/data/collectibles.ts, R/src/game/data/targets.ts"}, "W9": {"s": "The opening is busy: lodge and mystery inside two minutes, a happening at 1:55 in opus's run, then a boar fight, a lore find and a live defence in codex's. Interactions land about one every 1.2 to 1.9 minutes, inside the target.", "w": "Notices come one per 53 s at best (codex, 17 in 15 min; opus 8, one of them in a 6 min stretch) against the 20-40 s target. Both runs had a dead stretch (opus 3 min on the lodge roof, 7:10 to 13:30; codex 2:14 after the board with failed dock approaches), and codex's two set pieces both came in the last three minutes with the first chapter still open at 15:00.", "e": "O/playlog.md, C/w9-events.json, C/w9-end.json, C/captures/57-rootdoor.png, C/captures/62-howl-wave.png (table below)"}, "W10": {"s": "The tracks are signposted and lit, roads lead to places, the trail draws you downhill to Stillwater, and the waypoint is always right as a destination. The lift and the cart deliver you to their landings.", "w": "The straight waypoint leads off the trail into water (both lanes); opus was pinned on the dock boulders twice and in the pond, and codex had to back out and go round buildings at the mill and the cabin. Death respawned both lanes on the Hollow Lodge roof, 3.8 m up, with wolves stuck under the eaves and no shot, and ride exits come out inside an active pack.", "e": "O/shots/17-to-root.png, O/shots/48-bounty-done.png, O/shots/35-lodge-fight.png, O/shots/36-lever-fight.png, C/captures/21-elevated-aim.png, C/captures/48-riverbend.png, C/captures/85-glimmerdeep-after-cart.png"}, "W11": {"s": "Howl over Stillwater announces itself (\"Howling on the pond!\") and started on its own while codex was away; it runs a 150 s clock with three waves and wave state on the HUD, and paid 30 silver and a level. Eight such events run on cooldowns, and leaving after a death recorded a failure.", "w": "The fail branch is a quiet timeout with no consequence in the world. The signal from afar is a HUD and journal text line, not smoke or a horn, and the tracked quest's diamond keeps pointing elsewhere so the event competes with the main quest.", "e": "O/shots/11-to-dock.png, O/shots/16-happening-result.png, C/captures/59-homeward.png, C/captures/60-howl-journal.png, C/captures/62-howl-wave.png, C/w9-events.json"}, "W12": {"s": "The Heartpine rising through all three realms is a true signature, and the stacked forest, mines and crowns joined by a playable lift and cart is the zone's own pillar. The amber hollowing motif ties the rifle-and-bow hunt to the mines and the guardian above.", "w": "The three-realm identity arrives long after the first surface packs, and the elven city, which should be the moment, reads as plank decks. The charm sits in the light more than in the places, and samey creature surfaces undercut it up close.", "e": "M/golden/the-heartpine.jpg, O/sheets/clips-c.jpg, C/captures/57-rootdoor.png, C/captures/80-whisper-lift-arrival.png, C/captures/84-cart-crystal-run.png, C/captures/94-king-live.png"}, "M1": {"s": "Happenings fire on their own, the board refreshes, camp enemies wander, go home and repopulate, and fights spill round the lodge while you shop or talk.", "w": "Every NPC stands on one spot in one idle pose and turns to face you. There are no other adventurers, no chat and no traffic on the roads.", "e": "R/src/world/actors.ts, O/shots/bot/013344.png, C/captures/07-warden.png, C/captures/59-homeward.png, C/desktop-accessibility.txt"}, "M2": {"s": "Levels 1-15 from kills and quests; zone cards and the minimap carry the band (\"Levels 1 - 3\"), nameplates carry the level, \"!\" and \"?\" givers show on the minimap, and a level-up visibly raises max health.", "w": "There is no con colour by threat: names are white or rare-blue and levels one gold, whatever the gap. Givers are not greyed or coloured by level (Agnes offered a level-3 quest to a level-2 hunter), and high-band mobs wander near the starter hub.", "e": "O/shots/04-newgame-4s.png, O/shots/48-bounty-done.png, C/captures/34-boar-outcome.png, C/captures/45-mill-approach.png, R/src/ui/hud.css"}, "M3": {"s": "Hollow Lodge has Maren the warden (main quest), Aldo the huntmaster with a ten-note board (normal, elite and gated endgame hunts with their rewards shown) and Bess's shop, all within 10 m; both lanes used all three.", "w": "The NPCs are static mannequins with no bustle, and wolves walk into the hub, so it feels unsafe to talk or shop.", "e": "O/shots/22-shop-p.png, O/shots/24-huntboard-p.png, C/captures/07-warden.png, C/captures/15-shop-buy.png, C/captures/23-hunt-board.png"}, "M4": {"s": "Accept, track, retrack, turn in, buy, sell, sell-all and abandon all work; main, side and hunt quests share one journal. Selling a tonic paid 5 coins, a 120-coin charm purchase updated bag and purse, and the final turn-in leads to the ending.", "w": "Chat does not exist. The bounty turn-in needs a walk back to the board's NPC, information is split between the board, the journal and proximity prompts, and an open quest detail had to be backed out of before a new happening could be picked.", "e": "O/shots/22-shop-p.png to O/shots/29-journal-hunt.png, O/playlog.md, C/captures/16-shop-sell.png, C/captures/46-side-journal.png, C/captures/60-howl-journal.png, C/captures/101-shop-purchase.png, C/shop-buy-after.json"}, "M5": {"s": "Silver drops, sellable materials (pelts, tusks, antlers), tonics, a 720-silver pistol and 120-silver charms to save for, and a weapon switch really changes the fight (bow draw, carbine bursts, charged Thunderbore).", "w": "Drops are loot lines, not things on the ground, and the starter ones are mostly sale materials; Bess's interesting stock is out of reach on opening money, so the first sink is tonic upkeep. The gun ladder is short (8 weapons, the signature ones chapter rewards) and charms are small percentages.", "e": "O/shots/22-shop-p.png, O/shots/23-sell-p.png, O/sheets/elite-fight.jpg, C/captures/15-shop-buy.png, C/captures/33-boar-fight.png, C/captures/81-canopy-sentinel.png, R/src/game/player.ts"}, "M6": {"s": "Fight, level, better gun, harder fight works: camp boars gave hits, kills, silver and a level; opus was level 4 at 6 min with the revolver and lever rifle and ended the 15 minutes on a legend kill and a bounty; one Howl wolf advanced the main quest and a hunt together.", "w": "The step from pack to legend is a wall, not a curve. Codex's 15 minutes had at least four deaths, one of five main wolves dead and no finished chapter; opus's payoff came after 3 min stuck on a roof and needed a walk back to Aldo.", "e": "O/sheets/elite-fight.jpg, O/playlog.md, C/captures/34-boar-outcome.png, C/captures/62-howl-wave.png, C/captures/63-howl-defend.png, C/w9-end.json"}, "M7": {"s": "First-person guns with a crosshair, weak-point multipliers, line telegraphs on lunges and charges, boar tells, the King's attack shapes and a damage-direction marker; the carbine and Thunderbore change the rhythm, and careful repositioning won the mine and canopy fights.", "w": "The attack-token cap is 2 melee plus 2 ranged (confirmed in the code), so 3-5 wolves bit at once, over the 2-attacker line, and dock and ride landings crowd you from several sides. Old Whitemuzzle took opus from full to dead in about 10 s with nothing to read, the damage arrow arrives with the hit rather than before it, a bow at 2 m and a one-shell lever reload are clumsy in a pack, four plates stacked mid-screen in landscape, and bosses are attrition sponges.", "e": "R/src/game/ai/tuning.ts (`meleeTokens: 2`, `rangedTokens: 2`), R/src/game/data/enemies.ts, O/shots/13-fight-3.png, O/sheets/landscape.jpg, O/playlog.md, C/captures/19-bow-at-the-dock.png, C/captures/62-howl-wave.png, C/captures/85-glimmerdeep-after-cart.png, C/captures/king-manual.webm"}, "M8": {"s": "Running is about 5.5 m/s and sprint crosses the map quickly; jump clears shallow edges, the hunter swims on entering water and can crouch, and the lift, cart, canoe and zipline each have their own pace.", "w": "There is no mount and no climbing. The hunter snags on dock boulders, in the pond and on slope colliders, so short runs turn into route-finding, and the rides are fixed paths.", "e": "O/shots/48-bounty-done.png, C/captures/04-trail.png, C/captures/49-alder-downstream.png, C/captures/79-whisper-lift-start.png, R/src/game/data/rides.ts"}, "M9": {"s": "The camera rule (third person, first person while the bow is drawn) is met: drawing any weapon, the bow included, goes to first person with a smooth blend, and holstering returns to third person. Desktop pointer lock works and the right button enters sights promptly.", "w": "On desktop right-click aim is a hold, not a toggle: ADS read 0 before the press, 1 while held and 0 after release, and the input code sets aim on mouse-down and clears it on mouse-up.", "e": "R/src/game/rig.ts, R/src/core/input.ts, O/shots/12-drawn.png, O/shots/17-to-root.png, C/captures/69-desktop-explore.png, C/captures/70-desktop-armed.png, C/desktop-rmb.json, C/desktop-holster.json"}, "M10": {"s": "A generative score with seven states (explore, tension/heartwood, combat, boss, victory, elven, dwarven); about 100 SFX ids from bow draw to anvil, with footsteps by surface, weapon draw and reload, and lifts; an ambience bed per space (forest, cave, hall, canopy, interior) driven by rain, wind, water, fire and height, with reverb by space.", "w": "It is all procedural and nothing was heard. Music by place is three realm moods, not one per sub-zone, and mix and feel are unmeasured.", "e": "R/src/audio/types.ts, R/src/audio/music.ts, R/src/audio/ambience.ts, R/src/audio/sfx-combat.ts, R/src/audio/sfx-world.ts"}, "M11": {"s": "Passing rain showers and a dawn mist that burns off; Howl can fail, reset and recur; repeatable bounties, happenings on cooldowns, lore sets and three level-15 world bosses, with \"legends still roam\" after the ending, give at least three reasons to return.", "w": "There is no day and night (the sun is fixed, per the media README), no seasons, no persistent public event and nothing that changes the world itself. Return play was sampled through boosted end states and the data.", "e": "M/features/the-ending.jpg, M/features/rain-p.jpg, M/README.md, C/captures/23-hunt-board.png, C/w9-events.json, R/src/game/data/enemies.ts"}, "M12": {"s": "The forest, the Heartpine, the lift ride, the cavern and the crown would bring both lanes to the next zone, and fighting on the crown has more sense of place than a surface camp.", "w": "Neither would come back for the fights: the opening's wolf repetition, fragile ride exits, a static town, toy creatures, and a King fought as a brown wall, then finished by the bot over 5-6 deaths. Both reached the boss with a debug start (cap 6).", "e": "O/sheets/king.jpg, C/captures/80-whisper-lift-arrival.png, C/captures/84-cart-crystal-run.png, C/captures/95-king-manual.png, C/captures/98-ending.png"}, "A1": {"s": "The hood, cape, longbow and quiver read as a woodland ranger even at portrait size, and the first-person arms and gun models are decent and differ per weapon.", "w": "It is a cone of cloth with no face and simple hands; gear never shows on the body (the bow is always on the back, charms are invisible), so the first-person view has more personality than the body.", "e": "O/shots/04-newgame-4s.png, O/shots/36-lever-fight.png, C/captures/03-south-track.png, C/captures/14-character-loadout.png, C/captures/37-willem.png"}, "A2": {"s": "Walk, sprint, jump, swim, paddle, zipline hang and seated ride poses, a landing dip and a lean into the run; stops are exact enough to pick up lore.", "w": "There is no foot placement on slopes (no IK in the avatar code); feet and shadow lose contact on banks and building edges and the hunter floats over rocks. Under the cloak there is little limb motion or weight shift, and no climb.", "e": "R/src/game/avatar.ts, O/sheets/clips-b.jpg, C/captures/04-trail.png, C/captures/40-page-three.png, C/captures/79-whisper-lift-start.png, M/clips/a-walk-in-the-dawn-mist.mp4"}, "A3": {"s": "The bow builds a visible draw; recoil kick and roll, lever cycling, shell-by-shell reload, the carbine burst and the Thunderbore's charge and kick. Enemies flash on a hit and stagger (0.5-0.9 s in the tuning), with damage numbers and dissolve deaths.", "w": "There is no hit-stop, and the strongest feedback comes from the weapon and effects, not the body. Stagger and falls snap rather than carry weight, deaths fade more than fall, and opus saw no stagger on wolves in play.", "e": "R/src/game/arsenal.ts, R/src/game/ai/tuning.ts (`staggerDur`, `hitFlashDecay`), O/sheets/elite-fight.jpg, C/captures/33-boar-fight.png, C/captures/81-canopy-sentinel.png, C/captures/king-manual.webm, M/clips/the-thunderbore.mp4"}, "A4": {"s": "Each type has its own silhouette (wolf, boar, stag, bear, crawler, bat, automaton, owl, treant, the antlered King), all as procedural skinned rigs, and the amber or green hollowing glow, bark ridges and glowing eyes carry one motif across the species.", "w": "Up close they are lofted boxes: the wolf's head is an octagon on a cylinder snout over tube legs, the poachers are blocky men with orange masks and Garrick Vane a white block man. Rares differ by highlight colour, not shape, and the King is a bark-textured elk on stick legs that reads as carved wood, as NEXT.md admits.", "e": "R/src/world/rigs.ts, O/shots/12-drawn.png, O/sheets/elite-fight.jpg, O/sheets/combat-a.jpg, O/sheets/combat-b.jpg, O/shots/bot/013847.png, O/sheets/king.jpg, C/captures/30-l1-crosshair.png, C/captures/94-king-live.png, M/combat/amber-eyed-wolf.jpg"}, "A5": {"s": "Idle, wander, chase, strafe, windup, lunge and recover states with line telegraphs; the boar coils to charge, sentinels throw from a windup and the King turns into big swings and lunges; stagger on hits and a dissolve on death.", "w": "Legs swing stiffly and the treant walk is a slow slide. Two Birch Run wolves held impossible poses above the bank and packs slide or pile into one path, which blurs a real tell with movement failing.", "e": "O/playlog.md, O/sheets/clips-a.jpg, C/captures/30-l1-crosshair.png, C/captures/33-boar-fight.png, C/captures/81-canopy-sentinel.png, C/captures/king-manual.webm, M/clips/a-treant-walks.mp4"}, "A6": {"s": "Each named NPC has a name and title plate, a role and a clothing tint (red sawyer, green warden; Maren, Bess, Willem, Agnes), and they sit in the same art as the ranger.", "w": "They are box-limbed bipeds with painted faces and beards on one shared build, much the same shape as the poachers you shoot (Hamish Barrow beside an Ashcloak Trapper). At talk distance there is no authored face or gear, so only tint and name tell them apart.", "e": "O/shots/bot/013344.png, C/captures/06-warden-approach.png, C/captures/37-willem.png, C/captures/45-mill-approach.png, M/clips/a-word-with-maren.mp4, R/src/world/actors.ts"}, "A7": {"s": "They breathe in an idle and turn to face you within 8 m, and the dialogue panel names the speaker and advances at your pace.", "w": "No talk gesture, routine, work or reaction to a fight: Maren kept talking while a wolf hurt the hunter on her porch, NPCs never acknowledge each other, and the talk camera is not on them.", "e": "R/src/world/actors.ts, O/shots/09-talk-maren.png, C/captures/07-warden.png, C/captures/37-willem.png, M/clips/a-word-with-maren.mp4"}, "A8": {"s": "The lift has a full moving deck and an open frame, the cart carries a seated hunter through the mine, the canoe has a paddling pose on a real water path, and the zipline a pulley and hang pose.", "w": "There is no mount at all. The rides are path-driven props whose geometry passes very close to the cart's chase view, the creatures are the boxy ones of A4, and the canoe and zipline were seen in media only.", "e": "C/captures/79-whisper-lift-start.png, C/captures/80-whisper-lift-arrival.png, C/captures/84-cart-crystal-run.png, O/sheets/clips-b.jpg, O/sheets/clips-c.jpg, M/clips/the-canoe-run.mp4"}, "U1": {"s": "A serif \"Pine Hollow\" with a gold rule and \"Something is hollowing out the old wood\", painted before any script, then the live lake fades in behind it; just Continue and New Journey, easy to reach at portrait size.", "w": "The world behind it is dark and muddy. Continue shows on a fresh profile because boot writes a level-1 save before checking for one, and New Journey over a save costs a second load.", "e": "O/shots/01-title-0s.png, O/shots/02-title-5s.png, C/captures/01-title.png, R/src/main.ts"}, "U2": {"s": "It is short (about 5 s) and on brand: the title's type and colours, \"WAKING THE FOREST\" and a progress bar, then the moving lake.", "w": "It is the title card with a thin cosmetic bar and one label: no place art, tips or stages to look at (OB8 wants detail), and 1-3 s of black follow New Journey.", "e": "C/captures/02-loading.png, O/shots/03-newgame-1s.png, R/index.html"}, "U3": {"s": "One tracker, one toast column and a minimap with three round buttons; zone cards fade, combat buttons appear only with a weapon drawn, the aim point is compact, and a boss gets its own bar.", "w": "HP and XP bars are always on (the rubric wants HP only in combat), and location, objective and menu icons stay through travel. The tracker grows to two blocks in a happening, and loot lines, toasts and banners stack three deep in the play area.", "e": "O/shots/04-newgame-4s.png, O/shots/12-drawn.png, O/shots/11-to-dock.png, C/captures/04-trail.png, C/captures/59-homeward.png, C/captures/62-howl-wave.png, C/captures/66-portrait-armed.png"}, "U4": {"s": "Measured in emulation only. Portrait 402x874: stick, tonic and aim in the left thumb zone; the right thumb has fire (84 px, about 17 % of the width), reload, ADS, swap, jump and crouch, seven buttons armed; Jump, Crouch and Draw stayed put across an equip swap and nothing overlaps. Landscape 874x402: minimap and tracker top left, HP and weapons bottom centre, stick bottom left, fire (82 px, about a fifth of the height) and six smaller buttons bottom right.", "w": "Tonics make an eighth button; the touch prompt shows a keyboard \"E\" badge; in landscape the waypoint diamond overlaps the tracker text and four enemy plates stacked mid-screen. No real phone, safe area or Safari touch test.", "e": "O/shots/08-walk.png, O/sheets/landscape.jpg, M/hud/*-l.jpg, C/captures/65-portrait-explore.png, C/captures/66-portrait-armed.png, C/captures/67-landscape-armed.png, C/portrait-armed-hud.json, C/landscape-armed-hud.json"}, "U5": {"s": "A clean GW2-like layout: bars and a numbered weapon row bottom centre, minimap and tracker right, boss bar top, with room to aim; shortcuts for weapons, journal and map work across the third to first person swap.", "w": "Not a full MMO HUD: no action or skill bar, no target or party frame, no chat, no buffs. A key list sits top left forever, and the objective and stat areas read as a scaled-up phone HUD.", "e": "O/shots/50-desktop-start.png, O/shots/bot/013616.png, C/captures/69-desktop-explore.png, C/captures/70-desktop-armed.png, C/desktop-armed-hud.json"}, "U6": {"s": "A gold-ringed disc with north, a view cone, red enemy dots, givers, the quest diamond and water tint, with the place and band under it; it opens the full map.", "w": "No roads or paths; dots overlap in a fight and say nothing of threat or height, and in a stacked zone quest and enemy dots point across water or into another layer with no explanation.", "e": "O/shots/11-to-dock.png, C/captures/04-trail.png, C/captures/61-howl-approach.png, C/captures/81-canopy-sentinel.png, R/src/ui/mapview.ts"}, "U7": {"s": "Forest, Mines, Canopy and Heartwood layers, a legend (you, quest, person, merchant, landmark), a compass, a 50 m scale, zoom and centre, and discovered names over region labels.", "w": "A flat green grid with brown dots: no roads, terrain, entrances or heights and no real fog, so it places you but does not let you plan a route, least of all between layers.", "e": "C/captures/12-forest-map.png, C/captures/71-desktop-map.png, C/captures/82-canopy-map.png, C/captures/86-mine-map.png, O/sheets/panels-p.jpg, O/sheets/hud-d1.jpg"}, "U8": {"s": "A 40-slot bag with item inspect, a loadout with four quick slots and three charm slots, and an arsenal with stats, readiness and locked \"Undiscovered\" weapons.", "w": "No character sheet beyond health, tonics and charms, no side-by-side gun stats, little picture of a build, and the phone view needs a scroll to find the full weapon list.", "e": "O/shots/27-bag-p.png, O/shots/28-loadout-p.png, C/captures/13-bag.png, C/captures/14-character-loadout.png, M/features/loadout.jpg"}, "U9": {"s": "The next step is always one line on screen with a distance diamond in the world; the journal groups main, side, hunts and lore with steps, giver, rewards, counters and a track button, and tracking changes the HUD at once.", "w": "The diamond sits mid-screen and can hide a target, and it lingers on a rally point after targets wander. The journal reopens the last quest detail, so a new happening costs an extra step, and the permanent objective competes with the event countdown.", "e": "O/shots/25-journal-p.png, O/shots/29-journal-hunt.png, O/shots/42-elite.png, M/hud/journal-d.jpg, C/captures/11-quest-journal.png, C/captures/47-wheel-quest.png, C/captures/60-howl-journal.png"}, "U10": {"s": "The shop is fast: one tap buys, Sell and All per row, unit prices, unaffordable prices coloured, and bag and purse update both ways.", "w": "There is no chat UI at all (nothing in `src/`, no panel, hotkey or badge), so half the row is missing, and little stock is reachable on the first circuit.", "e": "O/shots/22-shop-p.png, O/shots/23-sell-p.png, C/captures/15-shop-buy.png, C/captures/101-shop-purchase.png, C/desktop-accessibility.txt"}, "U11": {"s": "No FPS or debug overlay for players; prompts appear at range, and the map and bag open by key or HUD.", "w": "The desktop key list is always on screen (`.ph-keys`), the touch prompt shows a keyboard \"E\", there is no first-use lesson (bow hold and release, for one), and area, event and status banners keep coming back.", "e": "R/src/ui/hud.ts, R/src/ui/hud.css, O/shots/50-desktop-start.png, C/captures/03-south-track.png, C/captures/19-bow-at-the-dock.png, C/captures/69-desktop-explore.png"}, "P1": {"s": "No grids, stencils or grey boxes; everything is textured, and the lodge, wheel, board, forge, vehicles and canopy decking look made for this world.", "w": "Square bark-mapped box posts and box crates at the dock, plain brick halls, and box-built creatures and people sit on the edge of stand-in; some young tree crowns read as stamps, and the darkest interiors leave little to judge.", "e": "O/shots/15-after-happening.png, O/shots/bot/013344.png, C/captures/43-watermill.png, C/captures/80-whisper-lift-arrival.png, M/golden/the-market-hall.jpg"}, "P2": {"s": "One palette, one light language and one gold-and-sepia UI hold from the title to the ending.", "w": "Photo-textured logs and rocks beside toy wolves and faceless NPCs is style drift; flat canopy sheets and plain crystal faces break it again, and dark interiors are half done by NEXT.md's own account.", "e": "C/captures/01-title.png, C/captures/30-l1-crosshair.png, C/captures/84-cart-crystal-run.png, C/captures/98-ending.png, O/shots/12-drawn.png, R/NEXT.md"}, "P3": {"s": "The orbit round the Heartpine holds all the way round, and the lodge porch, banks, cart and lift hold from ordinary play angles.", "w": "The boom puts the camera inside boulders and walls showing their backs, side views put a branch or cliff across the frame, and deck and vault undersides are less finished; both lanes only sampled.", "e": "O/sheets/clips-c.jpg, O/shots/11-to-dock.png, O/shots/48-bounty-done.png, C/captures/43-watermill.png, C/captures/56-heartpine-base.png, C/captures/84-cart-crystal-run.png"}, "P4": {"s": "Enemies are held off the player, arrows stick, the canoe and cart follow their paths and land on usable ground, and the player stays out of trees and buildings.", "w": "Death respawns the hunter on the Hollow Lodge roof (y 13.5, ground 9.7) with the pack stuck under the eaves, in both lanes. Two wolves hung off the Birch Run slope, the mill pack piled onto one raised point, opus was pinned on the dock boulders twice, and the camera clips into rock and squeezes on banks.", "e": "O/shots/35-lodge-fight.png, O/shots/48-bounty-done.png, C/captures/09-hunter-state.png, C/captures/21-elevated-aim.png, C/captures/30-l1-crosshair.png, C/captures/49-alder-downstream.png, C/down.json"}, "P5": {"s": "No page errors or crashes across about 45 min of hand play, a full bot run and codex's 15 minute pass; save, death, respawn and checkpoint recovery worked and the ending was reached.", "w": "Two geometry soft-locks (roof, boulder) needed wriggling, spawn and collider faults hit the landings, a non-indexed geometry warning repeats on load, and the dev server's save is lost on a reload of a fresh profile. (Codex's vanishing preview server was the review tooling, not the game.)", "e": "C/portrait-errors.txt, C/portrait-console.txt, C/boss-events.json, O/playlog.md"}, "P6": {"s": "Headless 402x874: 16.7-18.7 ms a frame; two 6 s samples at 60 fps, p95 16.7 ms, dynamic scale 1; 536-942 draw calls, 0.19-4.37 M triangles, 136-137 MiB heap across scenes.", "w": "Shared desktop, not a phone; the triangle count is high for an iPhone, and no device, thermal or whole-route trace exists.", "e": "O/playlog.md, O/mon2.log, C/portrait-perf.json, C/landscape-perf.json"}, "P7": {"s": "All three parts were seen. A fresh run with no god mode (the zone's bot, teleport travel) went from level 1 to 13 and main quest 8 of 9 in 16 min, beating Garrick Vane, and codex saw death and automatic restart by hand from level 1. Both lanes reached the King with the zone's own debug start (`?new&all&lvl=14&skip=...`, debug-boosted) and beat him with bot help; the turn-in at Maren and the card (\"The Heartpine Wakes\", level, tales finished, legends still roaming, Keep Wandering) land and hand you back to the world.", "w": "No lane saw an unboosted run reach the boss; that part rests on the zone's NEXT.md (its bot plays level 1 to the ending in about 24 min, no god mode). Death can respawn you on the lodge roof, and the bot won the story bosses by attrition (3 deaths to Vane, 3+ to the Engine, 5-6 to the King).", "e": "O/shots/65-ending.png, O/shots/bot/*.png, O/mon2.log, C/w9-end.json, C/captures/95-king-manual.png, C/captures/98-ending.png, C/captures/99-back-in-world.png, C/boss-events.json, C/post-ending.json, R/NEXT.md"}}, "verdict": "Pine Hollow is a real zone with a real arc: a sunlit, misty pinewood that climbs from wolf trails through a dwarven mine and an elven canopy to the Heartpine crown, joined by a lift and a cart that pay off the vertical promise, with nine main quests, eleven sides, ten bounties, eight happenings and an ending card that lands. Its light, its stacked-realm layout and its menus are the best things in it. It is below the bar today because of what you spend the most time doing: fights put three to five boxy wolves or block men on you with hits you can't read, legends kill you in seconds, and the three story bosses are sponges won by dying until they heal back too little. The opening makes that worse, with wolves on the hub porch, a waypoint that walks you into the pond and a respawn on the lodge roof, and ride exits trade their reveal for instant aggro. The hub is mannequins and there is no day and night. Fix the fights (two attackers, readable telegraphs, boss phases), the opening and the respawn, then the creature models, and this zone moves into the 6s.", "top_strengths": ["**The Heartpine and the stacked realms.** A true signature, with a playable lift, a mine cart, a canoe and a zipline joining forest, mines and canopy (W12, W7, W2).", "**Quest content and quest UI.** A nine-part main line with a voice, 11 sides, 10 bounties, 8 happenings, and a tracker and journal that always show the next step (W3, U9, M3).", "**A real level curve and guns that change the fight.** Levels 1-15 in five bands with rares and legends as gates; bow draw, lever cadence, carbine bursts and the charged Thunderbore each play differently (M2, W4, M5).", "**Light.** Low sun, mist and rain in a tall pinewood make the first frame and most road views beautiful, with a light per realm (G1, G3, G5).", "**Menus and systems that work.** Bag, loadout, journal, board, shop and map are polished, readable and quick on a phone, and Howl gives the forest a timed event that can fail (U8, M4, W11)."], "top_gaps": ["**Fair fights (M7, W5, W6).** Cap attackers at 2, telegraph the legends' big hits, warn before off-screen hits, and give bosses phases instead of hit-point walls won by dying.", "**A safe, readable opening (W1, M6, W9).** One wolf on stable ground first, a bow hold-and-release cue, no wolves on Maren's porch, and a first chapter that pays out inside 15 minutes.", "**Respawn, spawns and camera (W10, P4, G4).** Respawn on the ground, ground the Birch Run and mill packs, smooth the dock and pond edges, and collide the camera boom softly.", "**A waypoint that reads as a route (W10, U6, U7).** Lead by roads, bridges and thresholds, filter cross-layer markers, and put roads and entrances on the map.", "**A living hub and road (M1, A7, U10).** NPC routines, passing hunters, barks in a fight, any chat.", "**Ride exits that breathe (W7, M7).** Room to step off and draw before the packs at Whisper Landing and Glimmerdeep commit.", "**Creature and people models (A4, A6, A5).** The boxy wolves and block men are what you look at in every fight.", "**Signals and dead time (W11, W9, W8).** Smoke or horns for happenings, a real fail branch, more finds on the walk, caches that pay gear.", "**World systems (M11).** A day and night cycle and events that change places.", "**Movement and HUD (M8, U3, U5, M9).** A mount and some climbing; HP only in combat, one toast slot, hide the desktop key list, and make right-click aim a toggle."], "fix_first": ["Death respawns the hunter on the Hollow Lodge roof (y 13.5, ground 9.7), where the pack sits stuck under the eaves and neither side can shoot (both lanes).", "Wolves hover or stick on the Birch Run slope and the mill pack piles onto one raised point; check hit volumes against bodies on steep ground.", "Attack tokens allow 4 attackers (2 melee, 2 ranged) against the rubric's fair-fight line of 2.", "Hostile wolves reach Hollow Lodge and break Maren's first conversation.", "Ride exits at Whisper Landing and Glimmerdeep drop the player into an active pack.", "Desktop right-click aim is a hold, not the toggle the camera rule (third person, first person while the bow is drawn)'s ruling asks for.", "The touch prompt shows a keyboard \"E\".", "Boot writes a save before checking for one, so a fresh profile is offered Continue."]}
```
