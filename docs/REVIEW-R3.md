# Zone review, round 3: Pine Hollow

> Written by: Claude (Opus merger lane)

A review of this game as an MMO zone, made 2026-12-26 at commit
`ea37291`. Two reviewers played it separately and scored 56 criteria
out of 10 in six groups (G graphics, W zone and content, M a good and
fun MMO, A animation and detail, U UI and HUD, P polish); a third
merged the two. A `?` means nobody had the evidence to score it. Read
"Top ten gaps" and "Fix-first" for what to do next; `BORROW-R3.md`
beside this file is the build brief that follows from it.

**Evidence names.** Names after *opus* are the Opus reviewer's shots,
after *codex* the Codex reviewer's captures and logs, after *merge* the
merger's own shots, and after *files* logs or this repo's `src/`. The
shots and logs are kept outside this repo.

## Header

 - Zone: Pine Hollow. Side: cleanroom. SHA, both drafts:
   `ea3729114d32900f6cf36821f3b985b0ec39e7e5`.
 - Both reviewers and the merge used the same prepared snapshot of the
   source and its build. Whether the room was idle and level with its
   origin was not checked.
 - The merge compared captures from both folders, read the source where
   a cause was in doubt, and played four things itself: the hunters'
   card and the hints under real touch emulation, the walk home after
   the King, and the horse at the Reed Turn bridge.

## Scores

The overall score is **6.94 out of 10**: the average of the six
categories, unknowns left out.

| Category               | Merged   | `?` | Opus | Codex |
|------------------------|----------|-----|------|-------|
| G Graphics             | 7.33     | 0   | 7.50 | 7.50  |
| W World and content    | 7.42     | 0   | 7.42 | 7.50  |
| M MMO and play         | 7.25     | 0   | 7.25 | 7.33  |
| A Animation and models | 6.50     | 0   | 6.63 | 6.75  |
| U UI and HUD           | 6.50     | 1   | 6.90 | 6.60  |
| P Polish               | 6.67     | 1   | 6.17 | 7.00  |
| **Overall**            | **6.94** | 2   | 6.98 | 7.11  |

| Id  | Criterion                         | Merged | Opus | Codex |
|-----|-----------------------------------|--------|------|-------|
| G1  | Look and feel                     | 8      | 8    | 8     |
| G2  | Detail of the zone                | 7      | 7    | 8     |
| G3  | Light and image                   | 8      | 8    | 8     |
| G4  | Composition                       | 6      | 7    | 6     |
| G5  | Biomes look distinct              | 8      | 8    | 7     |
| G6  | Effects                           | 7      | 7    | 8     |
| W1  | First five minutes                | 7      | 7    | 8     |
| W2  | Zone depth                        | 8      | 8    | 8     |
| W3  | Zone quests                       | 8      | 8    | 8     |
| W4  | Zone enemies                      | 7      | 7    | 8     |
| W5  | Special bosses                    | 8      | 8    | 8     |
| W6  | Combat activities                 | 7      | 7    | 7     |
| W7  | Non-combat activities             | 8      | 8    | 8     |
| W8  | Exploring pays                    | 7      | 7    | 8     |
| W9  | Density and flow                  | 7      | 7    | 6     |
| W10 | Built well                        | 6      | 6    | 6     |
| W11 | Happenings                        | 8      | 8    | 7     |
| W12 | Pillars, signature moment, charm  | 8      | 8    | 8     |
| M1  | Alive like an MMO                 | 7      | 7    | 7     |
| M2  | Levels and bands                  | 7      | 7    | 7     |
| M3  | A hub                             | 8      | 8    | 8     |
| M4  | Quests, chat and shops as systems | 7      | 8    | 7     |
| M5  | Loot and economy                  | 7      | 7    | 8     |
| M6  | Core loop                         | 7      | 7    | 7     |
| M7  | Combat is fun                     | 7      | 7    | 7     |
| M8  | Movement and mounts               | 7      | 6    | 7     |
| M9  | Camera controls                   | 8      | 7    | 8     |
| M10 | Audio, coverage only              | 7      | 7    | 7     |
| M11 | World systems and return          | 7      | 8    | 7     |
| M12 | Would you play another zone       | 8      | 8    | 8     |
| A1  | Main character model              | 7      | 8    | 7     |
| A2  | Main character motion             | 6      | 7    | 6     |
| A3  | Combat animations                 | 7      | 6    | 8     |
| A4  | Enemy models                      | 7      | 7    | 7     |
| A5  | Enemy animations                  | 7      | 7    | 7     |
| A6  | NPC models                        | 5      | 5    | 6     |
| A7  | NPC animations                    | 6      | 6    | 6     |
| A8  | Mounts and creatures              | 7      | 7    | 7     |
| U1  | Title screen                      | 8      | 8    | 8     |
| U2  | Loading screen                    | 7      | 8    | 7     |
| U3  | HUD                               | 5      | 6    | 5     |
| U4  | HUD on the phone                  | ?      | ?    | ?     |
| U5  | HUD on desktop                    | 5      | 5    | 6     |
| U6  | Minimap                           | 7      | 8    | 7     |
| U7  | World and zone map                | 7      | 8    | 7     |
| U8  | Character and inventory           | 7      | 7    | 7     |
| U9  | Quest HUD and log                 | 7      | 7    | 8     |
| U10 | Chat and shop UI                  | 5      | 5    | 5     |
| U11 | Hints once, no dev chrome         | 7      | 7    | 6     |
| P1  | No placeholder                    | 7      | 7    | 8     |
| P2  | No slop                           | 6      | 6    | 6     |
| P3  | Every square metre polished       | 6      | 6    | 6     |
| P4  | Physics                           | 6      | 5    | 6     |
| P5  | Stability                         | 7      | 6    | 8     |
| P6  | Frame rate                        | ?      | ?    | ?     |
| P7  | Sanity check of done              | 8      | 7    | 8     |

## Staged play

Two stretches are unaided, by hand from a fresh save: the first 22
minutes by one reviewer, who then rode the horse and held the sawmill on
that save, and the first 16 minutes by the other. A bot also walked the
whole story from a fresh save. Everything else played by hand started
from a query, a debug quest advance or a teleport, so it shows how a
thing works, not how hard it feels to a player who earned it. The rows
that lean on staged play say so: W2, W4, W5, W7, W11, W12, M8, M11 and
M12; P7 rests on the bot. The later-game captures behind G5, G6, A3, A4,
A5 and M7 were staged too, which matters less for looks than for feel.

## G: Graphics

### G1 Look and feel: 8

**Strength.** The misty amber forest is its own place from the title on:
giant trunks fading into fog, wet tracks, small pools of lantern light,
one restrained palette. The doe on the south track could be a store
page, and the same amber runs through the interface, the sick animals
and the root you cut.

**Weakness.** The spell weakens close up. Smooth faces, stiff cuffs and
broad cylinder trunks pull a photoreal brief toward illustration, and
the King's crown has blunt faceted stumps under flat orange antlers.

**Evidence.** opus `02-title-p.jpg` `67-u1.jpg` `68-r03.jpg`
`54-e2.jpg`; codex `track.png` `pond.png` `cut.png` `field.png`; merge
`desk.jpg`.

### G2 Detail of the zone: 7

**Strength.** Hollow Lodge is dense and readable: log joints, pegs,
hanging hides, hooped barrels, a workbench, stone steps. Leaving the
trail still gives fern beds, birch bark, moss, reeds and real timberwork
under the bridge, and the market hall has bunting, stalls, carts and
glowing mushrooms.

**Weakness.** Detail is uneven. The gate hall repeats one stone texture
everywhere, and the Aerie deck is mostly empty boards. The lodge roof
edge is a thin granular slab up close, and foliage sheets go to dark
patches when you stand in them.

**Evidence.** opus `57-e08.jpg` `46-c.jpg` `45-c.jpg` `49-aerie.jpg`;
codex `ford.png` `lodge.png` `porch.png` `yard.png` `hunt.png`.

### G3 Light and image: 8

**Strength.** Fog, sun shafts and warm lamps sit things in depth, and
rain darkens the scene and rings the lake. The torch in the pond scene
lights fur and wet sand properly, and in the galleries pools of light
lead you round the bend.

**Weakness.** Distant crowns and giant trunks can turn into flat grey
cutouts. Part of the mine cart ride is nearly black, the brightest lamp
panes are plain pale rectangles, and people under an overhang can look
evenly lit while the background washes out.

**Evidence.** opus `62-a.jpg` `68-r02.jpg` `s46.jpg` `18-turn.jpg`
`57-e00.jpg`; codex `bank.png` `dock.png` `lake.png` `underground.png`
`shops.png`.

### G4 Composition: 6

**Strength.** The staged views are framed with care: the title, both
pond scenes, the lift, the zipline off the crag. Roads bend toward
lamps, and the descent to the first bridge and the lamp at the end of
the dock are natural sight lines.

**Weakness.** Ordinary play loses the frame often, and both reviewers
hit it in different places: a porch wall, a stall awning, a market
awning, fir boughs, a horse across the hunter at the root. Near the
dock, ragged black shreds of geometry hang across the view.

**Evidence.** opus `43-zip4.jpg` `s47.jpg` `46-c.jpg` `65-w0.jpg`
`04-walk2.jpg`; codex `road.png` `dock.png` `camp.png` `page.png`
`sample.png`.

### G5 Biomes look distinct: 8

**Strength.** Four realms read at a glance: green fog, torchlit stone, a
pale open canopy, and red-gold heartwood with sap running in the walls.
Each has its own shapes, light and people, and still belongs to one
world.

**Weakness.** Inside the forest the names change faster than the view.
Amber Reeds, Amber Shore, Birch Run and Castor Wood share the same
slope, fir and fern, so the map does the telling. The gate hall and the
Engine's room share one wall texture.

**Evidence.** opus `67-u1.jpg` `46-d.jpg` `49-plaza.jpg` `53-a.jpg`
`51-a.jpg`; codex `shore.png` `uphill.png` `pump.png` `plaza.png`.

### G6 Effects: 7

**Strength.** Rain on water is lovely, a swimming stroke pushes out
rings, and the rifle throws brass through a small cloud. The torch flame
is good, the mill wheel starts with a real sheet of water, and gold
specks at a kill back up the ranger's line about light.

**Weakness.** The orange attack lanes are clear but look laid over the
ground: they break up in the ferns and tower over the canopy like
interface. Brazier fire is a cluster of round blobs, some shots and
wisps are plain discs, and far water flecks resolve into pale ovals.

**Evidence.** opus `62-a.jpg` `70-d.jpg` `46-d.jpg` `s50.jpg` `s51.jpg`;
codex `pond.png` `swim.png` `three.png` `fourth.png` `duel.png`.

## W: World and content

### W1 First five minutes: 7

**Strength.** The hook works. A doe on the track, a clear road, a cache
by the lodge, then a wolf with amber seams walking past a flame at 141
to 172 seconds. Maren's question, why they no longer fear fire, becomes
a test you watch and carries the whole story.

**Weakness.** The first hunt then stalls. One reviewer had no kill
credited by minute five and had already died; the other sat at 3 of 4
beside an empty camp for 98 seconds. A wolf shot before the step starts
does not count, a dead wolf takes 90 seconds to return, and none returns
within 26 m of you, so waiting at the marker is what keeps it empty.

**Evidence.** opus `s03.jpg` `s10.jpg` `s12.jpg`; codex `opening.md`
`road.png` `talk.png` `cache2.png` `pond.png` `spawn.png`; files
`play.log` `src/game/ai/sim.ts`.

### W2 Zone depth: 8

**Strength.** Four stacked realms, nine main quests, eleven side quests,
camps, a town in each culture and the inside of a giant tree. You go
from following scent to riding rails to hushing chimes under a canopy,
and quests 4 to 9 alone took a bot 39 minutes at a run.

**Weakness.** Some of that length is similar landings cleared in series,
and the third counter on the deep descent feels like more of the same
corridor. The canopy decks are thin beside the forest, with big empty
boards between points of interest.

**Staged.** Hand play above level 6 was staged; the walker reached every
realm from a fresh save.

**Evidence.** opus `46-c.jpg` `s47.jpg` `49-plaza.jpg` `53-a.jpg`; codex
`pond.png` `cart.png` `plaza.png` `chimes.png` `walkA.json`
`walkB.json`; files `story3.log`.

### W3 Zone quests: 8

**Strength.** The main story is told, voiced and paid off: the King is
freed, not killed, and the wolf at the pond fears fire again. Steps
offer choices, such as crouching at a scent lure instead of shooting the
stag, proof carries into the next job, and clearing the dam opens a real
crossing and cheaper weapon work.

**Weakness.** Kill counts still carry many steps, several packs in a row
before the next reveal. The last dialogue choice pays off in a line more
than in the world, and the mill quest ends with one line, 40 silver and
three tonics.

**Evidence.** opus `s09.jpg` `s30.jpg` `56-e1.jpg` `68-r03.jpg`
`70-d.jpg`; codex `give.png` `next.png` `ward.png` `dam.png`
`newbridge.png` `works.json` `dawn.png`.

### W4 Zone enemies: 7

**Strength.** About ten kinds were fought by hand across five bands,
from howling wolves to Ashcloaks with hounds to winged sentinels, and
they change where you look for the next hit. Named rares turn up: the
Ironbristle Boar, Ember Wisp, Sapglow Crawler and a blue crawler that
survived what killed its neighbours.

**Weakness.** Many share one rhythm: a long orange strip, then a hit,
answered by backpedalling and shooting. Rares feel mainly tougher, wisps
mostly hover and shoot, and the crawler of the mines returns in new
colours inside the Heartpine.

**Staged.** Everything above level 6 was fought from a staged start.

**Evidence.** opus `s27.jpg` `s35.jpg` `45-e02.jpg` `s50.jpg`
`53-e03.jpg`; codex `rare.png` `web.png` `rides.json` `sentinel.png`
`burst.png`.

### W5 Special bosses: 8

**Strength.** Each boss has a counter you do with your hands: turn away
from Vane to ring the bell, shoot the Engine's rising piston, break the
bright knots on the King's antlers. The King asking to be freed in the
last phase is the best idea in the zone. Three world bosses add a plate,
lanterns and pinions.

**Weakness.** Between openings it is ordinary sustained fire, and the
bell is easy to lose behind the camera. The King's best instruction came
after a wasted shot, and his release is not framed: he knelt while one
reviewer's camera faced the other way.

**Staged.** Every boss fight by hand was staged. The walker beat all
three story bosses from a fresh save; the world bosses were beaten only
by bots.

**Evidence.** opus `s42.jpg` `51-e6.jpg` `56-e1.jpg` `56-e2.jpg`
`56-z0.jpg`; codex `tell.png` `ring.png` `stall.png` `freed.png`
`ash.json` `tarn.json` `storm.json`; files `play.log`.

### W6 Combat activities: 7

**Strength.** Played: a road ambush, a four-wave sawmill defence, a
three-wave moonwell guard, the forge defence, and tracking a named wolf
to its den for proof. The board adds bounties, elite bounties and daily
contracts, and named hunters come to help on the road.

**Weakness.** The formats are close cousins: hold a spot, clear waves,
wait for the next group. In one of two bot runs the last sawmill raider
idled 25 m off for minutes with the wave stuck at one left and nothing
pointing to it; by hand and in the other run it cleared.

**Evidence.** opus `s19.jpg` `s35.jpg` `s50.jpg` `59-b.jpg`
`bot-barrow.jpg`; codex `wave.png` `side.json` `legend.png` `aldo2.png`
`barrow.png` `forge.png`.

### W7 Non-combat activities: 8

**Strength.** Real variety: a false trail, the mill wheel, the zipline,
a mine cart, a stag watched from cover, chimes that move the main quest
on without its six kills, and four springs to catch on the green pulse.
Each asks you to notice something different, and the wheel then visibly
turns.

**Weakness.** Some are thin once the idea lands. Cutting roots is three
presses, watching Snowtip took 2.5 seconds from behind a bush, the four
springs repeat one signal and one press, and the line and cart give you
views but nothing to decide.

**Staged.** Only the false trail was unaided; the rest was played by
hand from staged starts.

**Evidence.** opus `s30.jpg` `70-d.jpg` `43-zip4.jpg` `46-g1.jpg`
`64-e.jpg`; codex `chimes.png` `zip.png` `cart.png` `wheel.png`
`green.png` `bloom.png` `keeper.json`.

### W8 Exploring pays: 7

**Strength.** Townsfolk tell rumours, the journal keeps them, and they
are true: the lodge hint led to the Smuggler's Crate, 40 silver and a
recipe. Weaver's Hope beside the chimes paid 150 silver and a pendant.
There are 24 caches and four sets of lore.

**Weakness.** Walking near a cache pins it on the map, which takes the
search out of the hint. The crate gives a line of text and nothing to
see, and the journal page by the dock is easier to spot than to pick up.

**Evidence.** opus `s25.jpg` `69-a.jpg` `69-b.jpg` `66-j0.jpg`; codex
`atlas2.png` `cachemap.png` `opened.png` `page.png` `vista.png`.

### W9 Density and flow: 7

**Strength.** Interactions come about once a minute in both timed runs,
and distinct sights land near the target: one per 43 seconds in the
slower run and about one per 33 seconds in the faster one on a strict
count. That run also met three set pieces in 15 minutes: the pond, the
ambush and the boar.

**Weakness.** It bunches. The faster run had 98 dead seconds at the
empty wolf camp; the slower one, stretched by two deaths and capture
lag, had one staged beat in 15 minutes and a long hunt after minute
three. A quiet minute follows Birch Hollow.

**Evidence.** opus `s12.jpg` `s19.jpg`; codex `opening.md` `pond.png`
`cost.png` `end15.png`; files `play.log`.

### W10 Built well: 6

**Strength.** Roads have lamps, signs and reasons, and the bluff, crag
and lift are landmarks. The layered map makes a vertical zone readable,
the reopened deck and the mine cart are useful links, and bots walked
the whole story without a teleport.

**Weakness.** Straight lines betray you. The guide line to Barrow cut
through logs a horse cannot jump, the marker to the market led into a
wall, and the way back from the root ran into a steep bank that had to
be jumped on the diagonal. The last metres to the warden are harder than
the road to her.

**Evidence.** opus `s34.jpg` `46-b3.jpg` `62-a.jpg` `24-f-map.jpg`;
codex `ford.png` `return.png` `climb.png` `ridge.png` `turnin.png`
`newbridge.png`; files `story3.log`.

### W11 Happenings: 8

**Strength.** A horn calls out the place, the distance and the seconds,
hunters set off, a timer runs, waves come, and leaving fails it: the
carter turned back for shelter. Five different ones were met in play,
and a lost one is remembered in the save.

**Weakness.** Failure is easy to lose among other reports, and nothing
on the road shows what your absence cost. The signal is a line of text
more than a sight, and it lands on top of other text at the worst
moments.

**Staged.** The early events were met unaided; the failed Reed Turn and
the Wisp Bloom were staged.

**Evidence.** opus `s19.jpg` `s50.jpg` `68-r08.jpg`; codex `howl.png`
`packevent.png` `wave.png` `event2.png` `side.json`; files `play.log`.

### W12 Pillars, signature moment, charm: 8

**Strength.** It knows what it is: a hunter's zone about seeing before
shooting. The signature is the mirrored pond scene, the wolf against the
flame at the start and again at the end, and it plays by itself as you
walk up to the lodge. The doe waiting for her calf when you creep in is
a smaller reason to care.

**Weakness.** The deer crossing is easy to gallop through. The
ordinary-tracks line that closes the story is tucked into a last
conversation while the completion tally competes with it.

**Staged.** The second pond scene was seen in staged play and in the
walker's run; the merge walked up the lodge trail at that step and it
started on its own 37 m out.

**Evidence.** opus `s10.jpg` `68-r02.jpg` `68-r04.jpg`; codex
`family.png` `quiet.json` `gallop.png` `flame.png` `dawn.png`
`finale.png`.

## M: MMO and play

### M1 Alive like an MMO: 7

**Strength.** People walk, work and chat in pairs, and named hunters
ride out, fight beside you and report sightings you can mark. They were
already killing wolves when the reviewers reached the horn, and the
trail crew will answer a question about the route.

**Weakness.** The reports repeat a few templates and soon sound canned.
Riders overlap your horse and block the root you came to cut, and the
canopy plaza has only a few still figures.

**Evidence.** opus `16.jpg` `s19.jpg` `s32.jpg` `49-pb.jpg`; codex
`route.png` `mira.png` `trunk.png` `seam.png` `sample.png` `side.json`.

### M2 Levels and bands: 7

**Strength.** Kills and quests went from level 1 to 4 in 22 minutes, and
two bots reached 15 on the story alone with no grinding. Every area
shows its band, names are coloured by level, and givers carry their
marks.

**Weakness.** A level is mostly more health and a wider shop, with no
choice to make. The number and colour over a moving enemy are easier to
lose than the region label, and no locked giver was seen to teach the
level rule.

**Evidence.** opus `s27.jpg` `24-d-hunter.jpg` `45-c.jpg`; codex
`opening.md` `pair.png` `sentinel.png` `walkA.json` `walkB.json`; files
`story3.log`.

### M3 A hub: 8

**Strength.** Hollow Lodge has the warden, a shop, a cook, a huntmaster,
a board, a workbench, a paddock and a trophy wall in one short circuit.
It is the warmest, best dressed place in the zone, and mounted hunters
make it a believable base.

**Weakness.** Speakers bunch together just where you need their labels,
and a passer-by's head can fill the lens at the shop. The market hall
and canopy plaza are lighter copies.

**Evidence.** opus `57-e08.jpg` `59-a.jpg` `46-c.jpg` `17-shop.jpg`;
codex `nell.png` `offer.png` `contracts.png` `shops.png` `bess.png`
`report2.png`.

### M4 Quests, chat and shops as systems: 7

**Strength.** Accept, track, choose a reply, hand in and get paid all
work, and credit counts for a second job while you are on the first. The
shop buys, sells and buys back with a compare panel, and hunters answer
a chat reply.

**Weakness.** Picking the right person among overlapping prompts is
unreliable: the bench opened instead of Maren and cost a hand-in inside
the first 15 minutes, and Pip once answered for Aldo. Replies change a
line, not an outcome.

**Evidence.** opus `09-talk3.jpg` `22-shop.jpg` `23-sell.jpg`
`68-q2.jpg` `16.jpg`; codex `bounty.png` `resume.json` `aldo2.png`
`sell.png` `purchase.png` `report3.png` `proof.png`.

### M5 Loot and economy: 7

**Strength.** Silver matters early: two pelts and a tonic took the purse
from 88 to 101, and 100 of it bought a charm that raised health from 112
to 122 at once. Drops have names and rarity colours, caches give
recipes, bosses give their own pieces, and the daily shop item is a
reason to look again.

**Weakness.** Silver soon outruns the early prices: a lasting health
boost costs three kills, a mastery pays 270 against a 100-silver charm,
and a bot that bought nothing ended the story with 7,202. Loot arrives
as a line of text and no drop made a reviewer choose. Nobody tried
crafting or gun upgrades, the likely sink.

**Evidence.** opus `22-shop.jpg` `s51.jpg` `56-z3.jpg` `69-b.jpg`; codex
`sell.png` `purchase.png` `equip.png` `stats.png` `works.json`
`keeper.json`; files `story3.log`.

### M6 Core loop: 7

**Strength.** Hunt, trophy, silver, better gun, harder ground: the loop
is clear by minute 15, and each new weapon handles differently. Dying on
three credits sent one reviewer to shop, gear up and return for the
fourth, and the root sample was a real prize.

**Weakness.** The slower run's first kill took over eight game minutes
and it missed the formal hand-in inside 15. Strength comes mainly from
the next weapon, and nobody has felt the middle levels by hand from an
earned save.

**Evidence.** opus `s23.jpg` `s27.jpg` `45-e02.jpg` `53-e04.jpg`; codex
`opening.md` `cost.png` `stats.png` `cut.png` `end15.png`.

### M7 Combat is fun: 7

**Strength.** Fair and readable: hits are warned in advance, arrows
point at threats off screen, the dodge works, weak spots pay, and a
bolt, a burst and a shot at the bell solve different problems. Deaths,
including two to the King, had plain reasons.

**Weakness.** Fights are mostly strafing round strips. The hunters' card
can sit over the second wolf, and raised sights on the Thunderbore put a
black slab over the lower middle of the screen. At most two attackers
were seen at once early on; nobody could prove that limit in the big
waves.

**Evidence.** opus `s35.jpg` `51-e2.jpg` `s54.jpg` `56-e2.jpg`; codex
`fourth.png` `pair.png` `web.png` `burst.png` `sky.json` `ring.png`
`tarn.json`.

### M8 Movement and mounts: 7

**Strength.** Running, crouching, jumping and swimming all work, the
horse comes to a whistle, and a gallop makes the road shrink. The lift,
cart and zipline are a joy to ride and make height and water useful.

**Weakness.** One horse wedged against the rail of the Reed Turn bridge
for about 80 seconds until its rider got off. The merge rode at both
ends of that bridge 13 times and reversed out every time, so it is rare,
but the automatic rescue does not watch riders. Steep banks also take
several tries on foot.

**Staged.** The horse was tested on staged saves; it was also ridden
once on the unaided save.

**Evidence.** opus `62-a.jpg` `63-a.jpg` `63-e.jpg` `64-0.jpg`; codex
`ride.png` `gallop.png` `swim.png` `climb.png` `ridge.png` `zip.png`;
merge `hn1_3.jpg` `hn2_2.6.jpg` `hn3_2.2.jpg` `horse1_0.8.jpg`; files
`src/game/unstuck.ts`.

### M9 Camera controls: 8

**Strength.** It follows the rule: third person, first person behind a
drawn gun, and right-click that raises the sights and keeps them up
until pressed again. Reloading lowers and restores the sights, stowing
gives back a useful third-person view, and settings offer
over-the-shoulder.

**Weakness.** The jump to first person is abrupt with a wolf already
close, and losing the sight picture during a reload makes a second
animal hard to follow.

**Evidence.** opus `31-game-d.jpg` `60-b.jpg` `24-g-settings.jpg`; codex
`opening.md` `track.png` `gun.png` `ads.png` `reload.png` `flank.png`
`return.png`.

### M10 Audio, coverage only: 7

**Strength.** Coverage is wide. 374 voice files ship, and the code has
music by place, fight, boss and victory, ambience beds, weather,
positioned river and forge loops, footsteps by surface, hooves, creature
calls, layered guns and warning cues. Dialogue has a replay key.

**Weakness.** Everyone played muted, so mix, quality and impact are
unknown. Some optional replies, Sorrel's offer, gear remarks and most
townsfolk chatter are text only.

**Evidence.** opus `s09.jpg`; codex `resume.json`; files
`docs/AUDIO.md`.

### M11 World systems and return: 7

**Strength.** Showers build, pass and leave wet ground behind. After the
ending there are ten legends, daily contracts with a streak, 32 deeds,
35 trophies, three careers of replayable expeditions with mastery stars,
and works like the mill and the dam that change the place.

**Weakness.** There is no day and night: the sun never moves, and the
source has no clock for it. At level 15 the board still offers contracts
for 55 XP and small silver, six expedition routes share three careers,
and the spring route repeats itself within one outing.

**Staged.** The end game was reached by staged saves.

**Evidence.** opus `58-e08.jpg` `59-b.jpg` `66-j1Careers.jpg`
`66-j4Deeds.jpg` `62-a.jpg`; codex `field.png` `lake.png` `hunts.png`
`walkB.json` `bud.png` `bloom.png`; files `src/world/weather.ts`.

### M12 Would you play another zone: 8

**Strength.** Yes, from both reviewers. The King's release, the welcome
home and a board full of odd jobs made them stay after the ending to try
the springs and the mill, and a last image that answers the first hunt
earns another story.

**Weakness.** The wish comes from the story and the place more than the
gunplay. The long first pack, the card over the sights and snags like
the empty camp are what they would warn a friend about.

**Staged.** Both reached the ending through staged play or a walker, not
a campaign by hand.

**Evidence.** opus `56-e1.jpg` `58-e03.jpg` `58-e08.jpg` `59-b.jpg`;
codex `finale.png` `flame.png` `green.png` `bloom.png` `wheel.png`
`pair.png`.

## A: Animation and models

### A1 Main character model: 7

**Strength.** The hooded ranger is on style and reads at every distance:
cloak trim, quiver, straps, bracers, belt pouches, and the guns he owns
across his back. First-person hands and pistol carry the same wood and
metal.

**Weakness.** The coat hangs as one broad shape round the hips and you
almost never see a face. Beyond weapons, little you earn shows: a new
charm changes the sheet, not the silhouette.

**Evidence.** opus `49-plaza.jpg` `67-still0.jpg` `64-a.jpg`
`24-d-hunter.jpg`; codex `family.png` `orbit2.png` `ring.png`
`equip.png`; merge `desk.jpg`.

### A2 Main character motion: 6

**Strength.** Run, low crouch, swim, ride, lift and zipline poses are
all there and easy to tell apart, with cloak movement. Turning out of
the water into a run works predictably.

**Weakness.** It stays stiff. Legs look straight on steep ground, the
torso is upright through big turns, stops show little bracing, arms
stand off the body in a fall, and on the zipline the hands hang in the
air beside the bar.

**Evidence.** opus `66-xrun3.jpg` `65-w0.jpg` `43-zip4.jpg` `48-w3.jpg`;
codex `run.png` `climb.png` `ridge.png` `swim.png` `zip.png`.

### A3 Combat animations: 7

**Strength.** The rifle kicks, throws its case and dips to reload, and
each weapon has its own hold; the crossbow and Thunderbore feel heavy.
Vane losing his shot and the Engine stalling give your timing a physical
answer.

**Weakness.** Hits on ordinary beasts read more from numbers and smoke
than from bodies, above all the carbine's small ones. A dead wolf turns
to light so fast you check the counter, and some guns are blocky up
close, such as the revolver's flat grip.

**Evidence.** opus `45-e02.jpg` `28-s4.jpg` `51-e2.jpg` `53-e05.jpg`;
codex `three.png` `reload.png` `duelist.png` `stall.png` `burst.png`
`duel.png`.

### A4 Enemy models: 7

**Strength.** The wolf in the pond scene is excellent: layered fur,
amber seams, real weight. Crawlers low across stone with glowing
bellies, sentinels with wings overhead and the brass Engine all read
before their names, and lit seams show where to aim.

**Weakness.** The King is thin under one-colour antlers, and wisps are a
ball with a few spikes. In play the ordinary wolf has a rigid pointed
muzzle and simple paws, and the rare blue crawler relies on colour, not
shape.

**Evidence.** opus `s10.jpg` `68-r03.jpg` `53-a.jpg` `51-e6.jpg`
`54-e2.jpg`; codex `rare.png` `crawler.png` `sentinel.png` `stag.png`
`pond.png`.

### A5 Enemy animations: 7

**Strength.** Wind-ups are easy to read: the pause before a lunge, the
Engine lifting its arms. The wolf pads with weight, its flinch from the
torch sells the ending, and the stag losing its amber when the knots
break is a clear change of state.

**Weakness.** The painted lane often warns you before the body does.
Many beasts strafe on a loop between attacks, deaths are quick, and the
King's kneeling reads better from the text than from the bend in his
legs.

**Evidence.** opus `51-e5.jpg` `68-r02.jpg` `68-r04.jpg` `s35.jpg`;
codex `fourth.png` `kingwind.png` `evade.png` `freed.png` `kneel.png`.

### A6 NPC models: 5

**Strength.** Clothing separates the peoples and the trades: the
warden's fur collar and brooch, aprons and belts at the lodge, long
beards for dwarves, pale robes for elves.

**Weakness.** Faces are the weakest art in the zone: crude noses, small
flat eyes, one look repeated. Shoulders are round joints on long
straight arms with small hands. The Speaker is a grey, shapeless block
in the longest close-up of the canopy, and at the market you need
nameplates to find anyone.

**Evidence.** opus `58-e02.jpg` `49-s0.jpg` `49-s6.jpg` `46-t2.jpg`
`46-n1.jpg`; codex `nell.png` `talk.png` `aldo.png` `bess.png`
`shops.png`.

### A7 NPC animations: 6

**Strength.** People turn to you, move a hand and their mouths while
talking, walk routes and chat in pairs. Hunters mount up, ride to the
horn and take their own shots.

**Weakness.** Talking is one small gesture on a still body, held through
long speeches, so the text does the acting. Nell's pose carries none of
the exasperation in her stew line.

**Evidence.** opus `58-e00.jpg` `49-s2.jpg` `46-t4.jpg` `16.jpg`; codex
`nell.png` `answer.png` `mira.png` `ride.png` `wave.png`.

### A8 Mounts and creatures: 7

**Strength.** The horse is a solid model with a good seat and gait. The
doe listens when you crouch, crosses with her calf trailing behind, and
bolts if you gallop in.

**Weakness.** Rider and saddle look rigid together at speed. At the
bridge the horse's legs hang over open water beside the rail, and other
riders' horses pass through yours.

**Evidence.** opus `61-a.jpg` `67-u1.jpg` `66-xrun1.jpg` `62-a.jpg`
`s32.jpg`; codex `family.png` `quiet.json` `ride.png` `gallop.png`
`sample.png`; merge `hn4_1.8.jpg` `desk.jpg`.

## U: UI and HUD

### U1 Title screen: 8

**Strength.** The misty pond, the pine seal and one line, The wolves no
longer fear fire, set the tone and give the first hunt a reason before
you touch anything. A new player gets New Journey and Settings; a
returning one sees level and current quest.

**Weakness.** It is a quiet picture with little movement, and the
buttons fade up slowly over a very dark pier.

**Evidence.** opus `02-title-p.jpg` `31-title-d.jpg`; codex `title.png`
`start.png` `intro.png`; merge `m1.jpg`.

### U2 Loading screen: 7

**Strength.** Themed, with a progress bar, a status line in the zone's
voice and a useful tip under a lamp, a boat and giant trunks. Short
enough not to tire.

**Weakness.** It is nearly the same frame as the title, so you can miss
that it is ready, and the lower gradient swallows the boat. Travel
between realms is a black cut with the buttons still floating on it.

**Evidence.** opus `01-loading-p.jpg` `31-load-d.jpg` `45-b.jpg`; codex
`load.png` `title.png`.

### U3 HUD: 5

**Strength.** The bones are elegant and the same in every form: health
fades when you are safe, the tracker is short, a drawn gun brings up
reload and sights, and the boss bar states the counter.

**Weakness.** Text piles up at the moments that matter. In portrait the
hunters' card covers the crosshair while you land hits; level, loot,
chat, objective, ammo and subtitle compete at both early payoffs; and a
subtitle can stay up 20 seconds after its moment.

**Evidence.** opus `68-r00.jpg` `68-r08.jpg` `68-q7.jpg` `69-a.jpg`
`13-chatcover.jpg`; codex `gun.png` `call.png` `pair.png` `duel.png`;
merge `chat0.jpg`.

### U4 HUD on the phone: ?

**Strength.** Not scored: no real phone was used. In touch emulation at
874 by 402 the fire button is 82 px, its companions 44 to 56 px, and the
map moves left in landscape.

**Weakness.** Measured: the open hunters' card (297 by 105 px) lies over
the upper half of the move stick in landscape. A drag from the stick's
centre moved the hunter 0 m with the card open and about 8 m without it,
and a drag from the upper stick pressed a reply. Reply buttons are 25 px
tall, and a landscape fight shows eleven action circles.

**Evidence.** opus `28-s4.jpg` `29-land-clear.jpg` `s12.jpg`; codex
`land.png` `landing.png` `gun.png` `aim.png`; merge `chat0.jpg`
`chat1.jpg`.

### U5 HUD on desktop: 5

**Strength.** Clean at 1440 by 900: key caps on slots and prompts, ammo
by the gun, the job under the map, and the hillside clear between them.
Mouse and keyboard work well.

**Weakness.** It is the phone HUD without its buttons, not a full MMO
HUD: four slots, one bar, no buffs, no target frame, no list of the
hunters fighting beside you. Text is small and the health bar floats
well above the bottom edge.

**Evidence.** opus `31-game-d.jpg` `49-plaza.jpg` `bot-barrow.jpg`;
codex `desktop.png` `flank.png`; merge `desk.jpg`.

### U6 Minimap: 7

**Strength.** A handsome round map with roads, water, buildings, people,
enemies, a facing wedge and the guide line, good enough to recover your
way after swimming under a bridge. Inside the Heartpine it becomes a
cut-away side view.

**Weakness.** At the lodge it is a knot of dots with no way to tell
which is the merchant. Names are hard to read at desktop size, it takes
about two fifths of the width in portrait, and it did not show the last
raider of a wave.

**Evidence.** opus `49-plaza.jpg` `53-a.jpg` `bot-barrow.jpg`; codex
`ford.png` `atlas.png` `notice.png` `shops.png` `turnback.png`.

### U7 World and zone map: 7

**Strength.** Four stacked layers, discovery fog, shaded ground, a
scale, a legend, pins and a route. Both reviewers planned real trips
from it, one of them to a hidden cache.

**Weakness.** On a phone the legend covers the bottom of the map, so
zooming in puts the lodge pins under it, and Find Me resets your zoom.
Nearby services collapse into numbered dots, and the straight guide line
is not always how you must walk.

**Evidence.** opus `24-f-map.jpg` `25-b-mapout.jpg` `25-c-canopy.jpg`
`25-d-mines.jpg`; codex `atlas2.png` `cachemap.png` `local.png`
`vendors.png` `pins.png`.

### U8 Character and inventory: 7

**Strength.** Items, loadout and hunter tabs are clear and handsome,
with real damage for body and weak spot, a compare panel for charms,
rested XP and tallies. You see health change the moment you equip.

**Weakness.** There is no view of the character. The hunter page is a
ledger of text rows, much of the equipment page is empty or undiscovered
slots, and on a phone the slot buttons fall below the first pane.

**Evidence.** opus `23-inv.jpg` `24-c-loadout.jpg` `24-d-hunter.jpg`;
codex `bag.png` `hunter.png` `sachet.png` `equip.png` `stats.png`.

### U9 Quest HUD and log: 7

**Strength.** The next step is one short line with a distance and a
guide line, and it sharpens from a place to a count to a named person.
The field sketches, one per main quest, are charming and teach real
tricks, such as stopping a lunge at the seam.

**Weakness.** The marker can lie: it sat on an empty wolf camp, and on
the post you defend while the last raider stood elsewhere. Up close the
distance vanishes even when the prompt offered is the bench, which cost
a hand-in.

**Evidence.** opus `25-a-sketch.jpg` `66-j0.jpg` `bot-barrow.jpg`
`s12.jpg`; codex `journal.png` `sketch.png` `cut.png` `turnin.png`
`end15.png`.

### U10 Chat and shop UI: 5

**Strength.** The shop is excellent: buy, sell one or all, buy back, and
a compare panel. Hunters' messages carry useful one-tap answers, to mark
a report or thank its sender.

**Weakness.** Chat should be an icon that waits. It opens itself on
every new message, in a fight too, and never fades: the code sets it
open each time and has no timer to close it, though its own notes
promise a folded tab on phones and a fade after 10 seconds. It stayed
over 70 seconds in play.

**Evidence.** opus `22-shop.jpg` `28-s4.jpg` `13-chatcover.jpg`
`68-r08.jpg`; codex `route.png` `sell.png` `purchase.png` `trunk.png`
`seam.png`; merge `chat0.jpg`; files `src/game/life/chatui.ts`.

### U11 Hints once, no dev chrome: 7

**Strength.** Hints are short, come once and fit the device: under real
touch emulation they read Tap to draw, on desktop they show keys. Nobody
saw a debug panel or stray numbers in a fresh run.

**Weakness.** The first hint lands on top of the zone's name. Some
linger: the reload tip was still up after a death with the gun stowed,
and the dodge tip followed the player into the lodge. The rescue line,
You were stuck, is honest but shows the seams.

**Evidence.** opus `s03.jpg` `53-z.jpg`; codex `bank.png` `shot.png`
`spawn.png` `cost.png`; merge `l0.jpg` `l1.jpg`.

## P: Polish

### P1 No placeholder: 7

**Strength.** No stand-ins anywhere: finished timber, iron fittings,
textiles and lit stone even on the transport routes, and the last arena
has its own identity down to the floor.

**Weakness.** A few things look unfinished: sluice gates with an octagon
for a wheel, plain dark walls in the mines, simple support posts and
angular rails, and raised decks that are very plain from above.

**Evidence.** opus `69-c.jpg` `46-b2.jpg`; codex `lodge.png` `cart.png`
`underground.png` `crown.png` `orbit2.png`.

### P2 No slop: 6

**Strength.** One style and one voice hold across four realms, menus and
writing. Lodge timber follows you up to the platforms, and amber light
ties a clue, an enemy and the final release together.

**Weakness.** Geometry tears when the camera is near it, and both
reviewers caught it: a boulder by the mill breaks into floating shards,
and black shreds hang over the dock and the lodge bank. A speckled grey
wedge sticks out under the porch roof.

**Evidence.** opus `69-c.jpg` `69-e0.jpg` `16.jpg`; codex `page.png`
`aldo2.png` `porch.png` `orbit2.png`.

### P3 Every square metre polished: 6

**Strength.** Roads, the lodge, the pond and the market hold up when you
turn round, and the forest floor is good nearly everywhere. A full
circle at the Aerie finds a chest, cloth awnings and long views through
the trees.

**Weakness.** Off the main line it slips: grey trunk slabs, stretched
rock faces, a bare circular deck, repeated distant boughs. Fading
branches turn into a visible dot screen. Only the Aerie got a full
orbit.

**Evidence.** opus `18-turn.jpg` `65-w0.jpg` `49-aerie.jpg` `55-e1.jpg`;
codex `orbit0.png` `orbit1.png` `orbit2.png` `orbit3.png` `orbit4.png`.

### P4 Physics: 6

**Strength.** Walking, stairs, swimming, lifts and carts behave, a tree
stops a bullet, and nobody fell out of the world. The mended bridge
carries you.

**Weakness.** The rescue had to free one hunter on foot at least six
times, some after bad steering or a teleport, and a horse once wedged on
a bridge rail for 80 seconds. A 123 m fall from the lift landing cost
nothing, riders pass through you, and the camera pushes into porch
walls.

**Evidence.** opus `63-a.jpg` `63-e.jpg` `48-w1.jpg` `48-w4.jpg`
`53-z.jpg`; codex `legend2.png` `ford.png` `newbridge.png` `camp.png`
`sample.png`; merge `hn1_3.jpg` `hp1.2.jpg`; files `play.log`.

### P5 Stability: 7

**Strength.** No page errors in either review or the merge. Saves came
back right after reloads and deaths, and one world ran from level 1 to
the ending without a crash or a soft lock.

**Weakness.** The rescue once pulled a hunter out of a root-hall fight
and set him 240 m away; the staged start explains where he landed, not
why it fired. A wave or a kill step can also sit still until you walk
off or go looking.

**Evidence.** opus `53-z.jpg` `31-title-d.jpg`; codex `cost.png`
`continue.png` `resume.png` `walkA.json` `walkB.json` `finale.png`.

### P6 Frame rate: ?

**Strength.** No usable measurement. One reviewer saw about 30 fps,
steady, in portrait and desktop on a busy shared Mac.

**Weakness.** The merge read 273 draw calls, 1.19 million triangles and
446 MB of heap in one forest view at 1440 by 900. That is a load figure
from a desktop, not a phone's frame rate.

**Evidence.** codex `opening.md`; merge `desk.jpg`.

### P7 Sanity check of done: 8

**Strength.** All three parts were seen. A fresh walker went from level
1 to the King at 15 and the nine-tale ending with no forged save, no
skips and no teleports, with one death on the way. Death costs only the
walk and keeps your credit, Continue restores a pending hand-in, and the
ending card leads into free play.

**Weakness.** The walker needed its target choice corrected once, in the
first deep gallery, before the same hunter went on. Nobody has played
the campaign end to end by hand.

**Staged.** The full run is a bot's, on a simulated 30 Hz clock. Quests
1 and 2 were done by hand, unaided.

**Evidence.** opus `bot-end.jpg` `54-z1.jpg` `58-e08.jpg`; codex
`cost.png` `resume.json` `walkA.json` `walkB.json` `kills.json`
`finale.png` `flame.png`; files `story3.log`.

## W9 timings

Game clock from 0 to 900 seconds, fresh save, by hand, menus and scenes
left out.

| Measure      | Target           | Opus run            | Codex run        |
|--------------|------------------|---------------------|------------------|
| Notices      | one per 20-40 s  | 27, one per 33 s    | 21, one per 43 s |
| Interactions | one per 1-2 min  | one per 60 s        | 13, one per 69 s |
| Set pieces   | one per 5-15 min | 3: at 172, 543, 841 | 1: at 141        |
| Longest gap  | none given       | 98 s, empty camp    | not noted        |
| Quest 1 done | none given       | 705 s               | about 970 s      |

The Opus draft gave one notice per 24 seconds; the merge recounted its
log without quest lines, prompts and repeats, so both Opus figures are
approximate. The Codex run was slowed by two deaths and by capture lag
in fights.

## Top five strengths

 1. The story pays off. You free the King instead of killing him, and
    the wolf that ignored the flame in the first five minutes shies from
    it at the end.
 2. Four realms that each look and light like their own country, stacked
    in one forest you can climb and descend.
 3. Bosses with a counter you do with your hands: the bell, the piston,
    the knots.
 4. Noticing beats shooting. Chimes, scent lures and prisms move a quest
    on, and mending the dam opens a bridge and cuts a price.
 5. A happening has a horn, a countdown, helpers, waves and a way to
    fail, and there are legends, careers and contracts to return for.

## Top ten gaps

Ranked by how much a fix would raise the fun (W and M).

 1. The hunters' card opens itself over the crosshair in portrait and
    the move stick in landscape, and stays. Make it an icon with a badge
    that waits, above all in a fight.
 2. The first hunt can stall. Count wolves killed on the way in, and
    refill the camp at once while the quest needs them, even with the
    hunter near.
 3. Fights share one rhythm of orange strip, dodge, shoot. Give each
    band and each rare its own tell and its own answer.
 4. Waves and landings repeat. Swap some for choices like the chimes,
    and mark or send in the last raider.
 5. The tracked hand-in should win the prompt over the bench and the
    neighbours, and keep its marker until it does.
 6. The guide line ignores what blocks you: logs a horse cannot clear, a
    wall in the mines, the steep bank back from the root.
 7. The King's release and the boss wins pass unframed. Turn the camera
    to him and let it breathe.
 8. Speakers are weak in the longest close-ups: crude faces, round
    shoulders, one small gesture. Start with the Speaker of the Boughs.
 9. Losing a happening leaves nothing to see. Show it on the road and
    let a hunter talk about it; stop the hunters repeating the same
    flank line.
 10. Desktop has no true MMO HUD: add a target frame, buffs and a list
     of the hunters with you. A day and night would also give the zone a
     second face.

## Fix first

No P row scored 0 to 2, and no campaign blocker was found. These are the
broken mechanics, worst first.

 - The hunters' card over the stick and the crosshair (U10, U3).
   Confirmed by the merge: with it open a drag from the stick's centre
   moves nobody. The card is set open on every new message and has no
   timer to close it, in `src/game/life/chatui.ts`.
 - The first wolf camp left empty at 3 of 4 (W1). A dead wolf takes 90
   seconds to return, and nothing returns within 26 m of the hunter.
 - The bench prompt taking the hand-in from Maren, and Pip answering for
   Aldo (M4, U9).
 - Geometry that tears into shards near the camera, by the mill, over
   the dock and by the lodge bank (P2, G4).
 - Subtitles that stay up about 20 seconds, and toasts, prompts and
   cards drawn over each other (U3).
 - The last raider at the sawmill who can idle out of reach while the
   wave waits (W6). Seen in one of two bot runs, never by hand.
 - The horse wedged on the bridge rail (M8, P4). Seen once, not again in
   13 tries. Let the automatic rescue watch riders; today only getting
   off or the Unstuck button in settings helps.
 - The rescue that lifted a hunter out of a root-hall fight (P5). It
   followed a teleport, so check it from an earned save.

## Disagreements

No row differed by 3 or more. Two rows were `?` in both drafts and stay
so.

| Id | Opus | Codex | Merged | What settled it                             |
|----|------|-------|--------|---------------------------------------------|
| U4 | ?    | ?     | ?      | No real phone; layout measured in the notes |
| P6 | ?    | ?     | ?      | Busy shared Mac; no phone frame rate        |

29 more rows sat one or two points apart. None was averaged; each was
settled on the evidence below.

 - **G2** (Opus 7, Codex 8, merged 7). The bare Aerie deck and the
   one-texture gate hall hold up in both sets of captures.
 - **G4** (Opus 7, Codex 6, merged 6). Lost framing turned up in
   ordinary play in both runs, in different places, so it is common.
 - **G5** (Opus 8, Codex 7, merged 8). The four realms are unmistakable.
   Codex marked down the look-alike forest areas, which Opus had weighed
   too.
 - **G6** (Opus 7, Codex 8, merged 7). Both drafts call the attack lanes
   pasted on; Opus also caught the blob fire and plain discs.
 - **W1** (Opus 7, Codex 8, merged 7). The source confirms why the first
   camp stays empty. Codex met the same slow start as two deaths and no
   early kill.
 - **W4** (Opus 7, Codex 8, merged 7). Codex's own weakness, the same
   backpedal and repeat shot, matches Opus's shared rhythm.
 - **W8** (Opus 7, Codex 8, merged 7). Both found the automatic map pin
   that spoils the search.
 - **W9** (Opus 7, Codex 6, merged 7). Recounted on a strict rule. One
   run is inside the target and one just outside, slowed by capture lag.
 - **W11** (Opus 8, Codex 7, merged 8). Opus met five kinds. Its
   complaint that the Reed Turn repeats came from starting many new
   saves.
 - **M4** (Opus 8, Codex 7, merged 7). Codex's lost hand-in is a real
   fault, and an Opus capture shows the warden and the bench sharing one
   spot.
 - **M5** (Opus 7, Codex 8, merged 7). The early purse is a real
   decision, but later silver piles up and nobody tested the sink.
 - **M8** (Opus 6, Codex 7, merged 7). The wedge that cost Opus a point
   did not come back in 13 rides, and everything else about moving
   works.
 - **M9** (Opus 7, Codex 8, merged 8). Opus's two weaknesses are the
   chat card and camera collisions, which belong to U10 and G4. The
   camera rule itself is met.
 - **M11** (Opus 8, Codex 7, merged 7). Neither draft said it outright:
   there is no day and night at all. Weather and reasons to return are
   strong.
 - **A1** (Opus 8, Codex 7, merged 7). Both say that what you earn
   barely shows, which this row asks for.
 - **A2** (Opus 7, Codex 6, merged 6). One draft caught the straight
   legs and unbraced stops, the other the stiff arms and the hands that
   miss the zipline bar.
 - **A3** (Opus 6, Codex 8, merged 7). Reloads and boss staggers are
   strong; hits and deaths on ordinary beasts are not. Each draft had
   one half.
 - **A6** (Opus 5, Codex 6, merged 5). Codex did not see the Speaker's
   long close-up, the weakest model in the zone.
 - **U2** (Opus 8, Codex 7, merged 7). The loading view is nearly the
   title view, and travel between realms is a black cut.
 - **U3** (Opus 6, Codex 5, merged 5). The card over the crosshair
   during a fight is in both sets of captures.
 - **U5** (Opus 5, Codex 6, merged 5). Codex's text collision came from
   a mouse at phone width and is dropped, but it missed that the desktop
   form lacks a target frame, buffs and a party list.
 - **U6** (Opus 8, Codex 7, merged 7). Unreadable dots at the lodge,
   small names on desktop, and a last raider not shown.
 - **U7** (Opus 8, Codex 7, merged 7). Codex used it on a phone and
   found the legend over the pins and the zoom reset; both show in its
   captures.
 - **U9** (Opus 7, Codex 8, merged 7). The marker misled both players,
   once at an empty camp and once at the bench.
 - **U11** (Opus 7, Codex 6, merged 7). Codex's keyboard tips came from
   forcing the touch layout with a mouse. Real touch emulation shows
   gestures.
 - **P1** (Opus 7, Codex 8, merged 7). Opus's plain gates and walls and
   Codex's plain posts and decks add up.
 - **P4** (Opus 5, Codex 6, merged 6). The wedge is rare; the repeated
   rescues, tearing camera and overlapping riders are not.
 - **P5** (Opus 6, Codex 8, merged 7). No error in any session, and one
   world ran start to finish. Opus's rescue came after a teleport, but
   stalled steps are real.
 - **P7** (Opus 7, Codex 8, merged 8). Codex's walker did what Opus's
   could not: level 1 to the ending in one world, no forged save.

### Findings the merge dropped or corrected

 - **The second pond scene is not easy to miss** (Opus, W12 and its gap
   6). Opus had teleported to the lodge. Walking up the lodge trail at
   that step, the merge saw it start by itself 37 m out.
 - **The Reed Turn event is not over-frequent** (Opus, W11 and its gap
   9). The game guarantees it once to every new save and then rests it
   for 15 minutes. Opus started many saves.
 - **Stormcrest can be beaten** (Opus, W5 and fix first). Its bot gave
   up after 12 minutes; the other bot won in 116 seconds with three
   pinion hits.
 - **The Chief is not a one-minute fight** (Opus, W5). Its own log shows
   about 110 seconds, the Engine about 62 and the King's winning run
   about 165.
 - **The hunting board has notices** (Opus, G2, P1). They are pinned on
   the other side; the capture shows its back.
 - **The horse did have a way out** (Opus, P4). The Unstuck button in
   settings takes a rider off; it is the automatic rescue that ignores
   riders.
 - **The desktop layout colliding at 874 by 402** (Codex, U5 and fix
   first) is a mouse in a phone-sized window. A phone gets the landscape
   layout.
 - **Keyboard tips on the touch layout** (Codex, U11) come from the same
   cause.
 - **Two crawlers far below their home** (Codex, P4) was what the bot
   chased when it stalled. How they got there is unexplained, but the
   count filled from the ones in the gallery, so it is not scored as a
   player's fault.

## Launch

The reviewers played a copy of this repo at `ea37291` (`git archive`
into a scratch folder, an install there, then `npx vite` on a free
port), at 402x874 portrait with touch and on desktop.

## Verdict

Pine Hollow is a real zone with something to say, and both reviewers
would play another. It has a proper hook, four realms with their own
light, three story bosses you beat by understanding them, and an ending
that answers its first scene. A bot walked it from level 1 to that
ending with no forged save. What keeps it from very good is
minute-to-minute friction: a chat card that opens over the stick and the
crosshair, a first hunt that can run out of wolves, prompts that pick
the wrong person, and fights that lean on one orange strip. The people
are the weakest art, and desktop still lacks a full MMO HUD. Most of the
first group are fixes, not redesigns.

```json
{
 "zone": "Pine Hollow",
 "side": "cleanroom",
 "sha": "ea3729114d32900f6cf36821f3b985b0ec39e7e5",
 "author": "merged",
 "scores": {
  "G1": 8,
  "G2": 7,
  "G3": 8,
  "G4": 6,
  "G5": 8,
  "G6": 7,
  "W1": 7,
  "W2": 8,
  "W3": 8,
  "W4": 7,
  "W5": 8,
  "W6": 7,
  "W7": 8,
  "W8": 7,
  "W9": 7,
  "W10": 6,
  "W11": 8,
  "W12": 8,
  "M1": 7,
  "M2": 7,
  "M3": 8,
  "M4": 7,
  "M5": 7,
  "M6": 7,
  "M7": 7,
  "M8": 7,
  "M9": 8,
  "M10": 7,
  "M11": 7,
  "M12": 8,
  "A1": 7,
  "A2": 6,
  "A3": 7,
  "A4": 7,
  "A5": 7,
  "A6": 5,
  "A7": 6,
  "A8": 7,
  "U1": 8,
  "U2": 7,
  "U3": 5,
  "U4": null,
  "U5": 5,
  "U6": 7,
  "U7": 7,
  "U8": 7,
  "U9": 7,
  "U10": 5,
  "U11": 7,
  "P1": 7,
  "P2": 6,
  "P3": 6,
  "P4": 6,
  "P5": 7,
  "P6": null,
  "P7": 8
 },
 "opus": {
  "G1": 8,
  "G2": 7,
  "G3": 8,
  "G4": 7,
  "G5": 8,
  "G6": 7,
  "W1": 7,
  "W2": 8,
  "W3": 8,
  "W4": 7,
  "W5": 8,
  "W6": 7,
  "W7": 8,
  "W8": 7,
  "W9": 7,
  "W10": 6,
  "W11": 8,
  "W12": 8,
  "M1": 7,
  "M2": 7,
  "M3": 8,
  "M4": 8,
  "M5": 7,
  "M6": 7,
  "M7": 7,
  "M8": 6,
  "M9": 7,
  "M10": 7,
  "M11": 8,
  "M12": 8,
  "A1": 8,
  "A2": 7,
  "A3": 6,
  "A4": 7,
  "A5": 7,
  "A6": 5,
  "A7": 6,
  "A8": 7,
  "U1": 8,
  "U2": 8,
  "U3": 6,
  "U4": null,
  "U5": 5,
  "U6": 8,
  "U7": 8,
  "U8": 7,
  "U9": 7,
  "U10": 5,
  "U11": 7,
  "P1": 7,
  "P2": 6,
  "P3": 6,
  "P4": 5,
  "P5": 6,
  "P6": null,
  "P7": 7
 },
 "codex": {
  "G1": 8,
  "G2": 8,
  "G3": 8,
  "G4": 6,
  "G5": 7,
  "G6": 8,
  "W1": 8,
  "W2": 8,
  "W3": 8,
  "W4": 8,
  "W5": 8,
  "W6": 7,
  "W7": 8,
  "W8": 8,
  "W9": 6,
  "W10": 6,
  "W11": 7,
  "W12": 8,
  "M1": 7,
  "M2": 7,
  "M3": 8,
  "M4": 7,
  "M5": 8,
  "M6": 7,
  "M7": 7,
  "M8": 7,
  "M9": 8,
  "M10": 7,
  "M11": 7,
  "M12": 8,
  "A1": 7,
  "A2": 6,
  "A3": 8,
  "A4": 7,
  "A5": 7,
  "A6": 6,
  "A7": 6,
  "A8": 7,
  "U1": 8,
  "U2": 7,
  "U3": 5,
  "U4": null,
  "U5": 6,
  "U6": 7,
  "U7": 7,
  "U8": 7,
  "U9": 8,
  "U10": 5,
  "U11": 6,
  "P1": 8,
  "P2": 6,
  "P3": 6,
  "P4": 6,
  "P5": 8,
  "P6": null,
  "P7": 8
 },
 "notes": {
  "G1": {
   "s": "The misty amber forest is its own place from the title on: giant trunks fading into fog, wet tracks, small pools of lantern light, one restrained palette. The doe on the south track could be a store page, and the same amber runs through the interface, the sick animals and the root you cut.",
   "w": "The spell weakens close up. Smooth faces, stiff cuffs and broad cylinder trunks pull a photoreal brief toward illustration, and the King's crown has blunt faceted stumps under flat orange antlers.",
   "e": "O/cap/02-title-p.jpg, O/cap/67-u1.jpg, O/cap/68-r03.jpg, O/cap/54-e2.jpg, C/track.png, C/pond.png, C/cut.png, C/field.png, merge/desk.jpg"
  },
  "G2": {
   "s": "Hollow Lodge is dense and readable: log joints, pegs, hanging hides, hooped barrels, a workbench, stone steps. Leaving the trail still gives fern beds, birch bark, moss, reeds and real timberwork under the bridge, and the market hall has bunting, stalls, carts and glowing mushrooms.",
   "w": "Detail is uneven. The gate hall repeats one stone texture everywhere, and the Aerie deck is mostly empty boards. The lodge roof edge is a thin granular slab up close, and foliage sheets go to dark patches when you stand in them.",
   "e": "O/cap/57-e08.jpg, O/cap/46-c.jpg, O/cap/45-c.jpg, O/cap/49-aerie.jpg, C/ford.png, C/lodge.png, C/porch.png, C/yard.png, C/hunt.png"
  },
  "G3": {
   "s": "Fog, sun shafts and warm lamps sit things in depth, and rain darkens the scene and rings the lake. The torch in the pond scene lights fur and wet sand properly, and in the galleries pools of light lead you round the bend.",
   "w": "Distant crowns and giant trunks can turn into flat grey cutouts. Part of the mine cart ride is nearly black, the brightest lamp panes are plain pale rectangles, and people under an overhang can look evenly lit while the background washes out.",
   "e": "O/cap/62-a.jpg, O/cap/68-r02.jpg, O/cap/s46.jpg, O/cap/18-turn.jpg, O/cap/57-e00.jpg, C/bank.png, C/dock.png, C/lake.png, C/underground.png, C/shops.png"
  },
  "G4": {
   "s": "The staged views are framed with care: the title, both pond scenes, the lift, the zipline off the crag. Roads bend toward lamps, and the descent to the first bridge and the lamp at the end of the dock are natural sight lines.",
   "w": "Ordinary play loses the frame often, and both reviewers hit it in different places: a porch wall, a stall awning, a market awning, fir boughs, a horse across the hunter at the root. Near the dock, ragged black shreds of geometry hang across the view.",
   "e": "O/cap/43-zip4.jpg, O/cap/s47.jpg, O/cap/46-c.jpg, O/cap/65-w0.jpg, O/cap/04-walk2.jpg, C/road.png, C/dock.png, C/camp.png, C/page.png, C/sample.png"
  },
  "G5": {
   "s": "Four realms read at a glance: green fog, torchlit stone, a pale open canopy, and red-gold heartwood with sap running in the walls. Each has its own shapes, light and people, and still belongs to one world.",
   "w": "Inside the forest the names change faster than the view. Amber Reeds, Amber Shore, Birch Run and Castor Wood share the same slope, fir and fern, so the map does the telling. The gate hall and the Engine's room share one wall texture.",
   "e": "O/cap/67-u1.jpg, O/cap/46-d.jpg, O/cap/49-plaza.jpg, O/cap/53-a.jpg, O/cap/51-a.jpg, C/shore.png, C/uphill.png, C/pump.png, C/plaza.png"
  },
  "G6": {
   "s": "Rain on water is lovely, a swimming stroke pushes out rings, and the rifle throws brass through a small cloud. The torch flame is good, the mill wheel starts with a real sheet of water, and gold specks at a kill back up the ranger's line about light.",
   "w": "The orange attack lanes are clear but look laid over the ground: they break up in the ferns and tower over the canopy like interface. Brazier fire is a cluster of round blobs, some shots and wisps are plain discs, and far water flecks resolve into pale ovals.",
   "e": "O/cap/62-a.jpg, O/cap/70-d.jpg, O/cap/46-d.jpg, O/cap/s50.jpg, O/cap/s51.jpg, C/pond.png, C/swim.png, C/three.png, C/fourth.png, C/duel.png"
  },
  "W1": {
   "s": "The hook works. A doe on the track, a clear road, a cache by the lodge, then a wolf with amber seams walking past a flame at 141 to 172 seconds. Maren's question, why they no longer fear fire, becomes a test you watch and carries the whole story.",
   "w": "The first hunt then stalls. One reviewer had no kill credited by minute five and had already died; the other sat at 3 of 4 beside an empty camp for 98 seconds. A wolf shot before the step starts does not count, a dead wolf takes 90 seconds to return, and none returns within 26 m of you, so waiting at the marker is what keeps it empty.",
   "e": "O/cap/s03.jpg, O/cap/s10.jpg, O/cap/s12.jpg, C/opening.md, C/road.png, C/talk.png, C/cache2.png, C/pond.png, C/spawn.png, O/play.log, O/src/src/game/ai/sim.ts"
  },
  "W2": {
   "s": "Four stacked realms, nine main quests, eleven side quests, camps, a town in each culture and the inside of a giant tree. You go from following scent to riding rails to hushing chimes under a canopy, and quests 4 to 9 alone took a bot 39 minutes at a run.",
   "w": "Some of that length is similar landings cleared in series, and the third counter on the deep descent feels like more of the same corridor. The canopy decks are thin beside the forest, with big empty boards between points of interest. Staged: Hand play above level 6 was staged; the walker reached every realm from a fresh save.",
   "e": "O/cap/46-c.jpg, O/cap/s47.jpg, O/cap/49-plaza.jpg, O/cap/53-a.jpg, C/pond.png, C/cart.png, C/plaza.png, C/chimes.png, C/walkA.json, C/walkB.json, O/story3.log"
  },
  "W3": {
   "s": "The main story is told, voiced and paid off: the King is freed, not killed, and the wolf at the pond fears fire again. Steps offer choices, such as crouching at a scent lure instead of shooting the stag, proof carries into the next job, and clearing the dam opens a real crossing and cheaper weapon work.",
   "w": "Kill counts still carry many steps, several packs in a row before the next reveal. The last dialogue choice pays off in a line more than in the world, and the mill quest ends with one line, 40 silver and three tonics.",
   "e": "O/cap/s09.jpg, O/cap/s30.jpg, O/cap/56-e1.jpg, O/cap/68-r03.jpg, O/cap/70-d.jpg, C/give.png, C/next.png, C/ward.png, C/dam.png, C/newbridge.png, C/works.json, C/dawn.png"
  },
  "W4": {
   "s": "About ten kinds were fought by hand across five bands, from howling wolves to Ashcloaks with hounds to winged sentinels, and they change where you look for the next hit. Named rares turn up: the Ironbristle Boar, Ember Wisp, Sapglow Crawler and a blue crawler that survived what killed its neighbours.",
   "w": "Many share one rhythm: a long orange strip, then a hit, answered by backpedalling and shooting. Rares feel mainly tougher, wisps mostly hover and shoot, and the crawler of the mines returns in new colours inside the Heartpine. Staged: Everything above level 6 was fought from a staged start.",
   "e": "O/cap/s27.jpg, O/cap/s35.jpg, O/cap/45-e02.jpg, O/cap/s50.jpg, O/cap/53-e03.jpg, C/rare.png, C/web.png, C/rides.json, C/sentinel.png, C/burst.png"
  },
  "W5": {
   "s": "Each boss has a counter you do with your hands: turn away from Vane to ring the bell, shoot the Engine's rising piston, break the bright knots on the King's antlers. The King asking to be freed in the last phase is the best idea in the zone. Three world bosses add a plate, lanterns and pinions.",
   "w": "Between openings it is ordinary sustained fire, and the bell is easy to lose behind the camera. The King's best instruction came after a wasted shot, and his release is not framed: he knelt while one reviewer's camera faced the other way. Staged: Every boss fight by hand was staged. The walker beat all three story bosses from a fresh save; the world bosses were beaten only by bots.",
   "e": "O/cap/s42.jpg, O/cap/51-e6.jpg, O/cap/56-e1.jpg, O/cap/56-e2.jpg, O/cap/56-z0.jpg, C/tell.png, C/ring.png, C/stall.png, C/freed.png, C/ash.json, C/tarn.json, C/storm.json, O/play.log"
  },
  "W6": {
   "s": "Played: a road ambush, a four-wave sawmill defence, a three-wave moonwell guard, the forge defence, and tracking a named wolf to its den for proof. The board adds bounties, elite bounties and daily contracts, and named hunters come to help on the road.",
   "w": "The formats are close cousins: hold a spot, clear waves, wait for the next group. In one of two bot runs the last sawmill raider idled 25 m off for minutes with the wave stuck at one left and nothing pointing to it; by hand and in the other run it cleared.",
   "e": "O/cap/s19.jpg, O/cap/s35.jpg, O/cap/s50.jpg, O/cap/59-b.jpg, O/cap/bot-barrow.jpg, C/wave.png, C/side.json, C/legend.png, C/aldo2.png, C/barrow.png, C/forge.png"
  },
  "W7": {
   "s": "Real variety: a false trail, the mill wheel, the zipline, a mine cart, a stag watched from cover, chimes that move the main quest on without its six kills, and four springs to catch on the green pulse. Each asks you to notice something different, and the wheel then visibly turns.",
   "w": "Some are thin once the idea lands. Cutting roots is three presses, watching Snowtip took 2.5 seconds from behind a bush, the four springs repeat one signal and one press, and the line and cart give you views but nothing to decide. Staged: Only the false trail was unaided; the rest was played by hand from staged starts.",
   "e": "O/cap/s30.jpg, O/cap/70-d.jpg, O/cap/43-zip4.jpg, O/cap/46-g1.jpg, O/cap/64-e.jpg, C/chimes.png, C/zip.png, C/cart.png, C/wheel.png, C/green.png, C/bloom.png, C/keeper.json"
  },
  "W8": {
   "s": "Townsfolk tell rumours, the journal keeps them, and they are true: the lodge hint led to the Smuggler's Crate, 40 silver and a recipe. Weaver's Hope beside the chimes paid 150 silver and a pendant. There are 24 caches and four sets of lore.",
   "w": "Walking near a cache pins it on the map, which takes the search out of the hint. The crate gives a line of text and nothing to see, and the journal page by the dock is easier to spot than to pick up.",
   "e": "O/cap/s25.jpg, O/cap/69-a.jpg, O/cap/69-b.jpg, O/cap/66-j0.jpg, C/atlas2.png, C/cachemap.png, C/opened.png, C/page.png, C/vista.png"
  },
  "W9": {
   "s": "Interactions come about once a minute in both timed runs, and distinct sights land near the target: one per 43 seconds in the slower run and about one per 33 seconds in the faster one on a strict count. That run also met three set pieces in 15 minutes: the pond, the ambush and the boar.",
   "w": "It bunches. The faster run had 98 dead seconds at the empty wolf camp; the slower one, stretched by two deaths and capture lag, had one staged beat in 15 minutes and a long hunt after minute three. A quiet minute follows Birch Hollow.",
   "e": "O/cap/s12.jpg, O/cap/s19.jpg, C/opening.md, C/pond.png, C/cost.png, C/end15.png, O/play.log"
  },
  "W10": {
   "s": "Roads have lamps, signs and reasons, and the bluff, crag and lift are landmarks. The layered map makes a vertical zone readable, the reopened deck and the mine cart are useful links, and bots walked the whole story without a teleport.",
   "w": "Straight lines betray you. The guide line to Barrow cut through logs a horse cannot jump, the marker to the market led into a wall, and the way back from the root ran into a steep bank that had to be jumped on the diagonal. The last metres to the warden are harder than the road to her.",
   "e": "O/cap/s34.jpg, O/cap/46-b3.jpg, O/cap/62-a.jpg, O/cap/24-f-map.jpg, C/ford.png, C/return.png, C/climb.png, C/ridge.png, C/turnin.png, C/newbridge.png, O/story3.log"
  },
  "W11": {
   "s": "A horn calls out the place, the distance and the seconds, hunters set off, a timer runs, waves come, and leaving fails it: the carter turned back for shelter. Five different ones were met in play, and a lost one is remembered in the save.",
   "w": "Failure is easy to lose among other reports, and nothing on the road shows what your absence cost. The signal is a line of text more than a sight, and it lands on top of other text at the worst moments. Staged: The early events were met unaided; the failed Reed Turn and the Wisp Bloom were staged.",
   "e": "O/cap/s19.jpg, O/cap/s50.jpg, O/cap/68-r08.jpg, C/howl.png, C/packevent.png, C/wave.png, C/event2.png, C/side.json, O/play.log"
  },
  "W12": {
   "s": "It knows what it is: a hunter's zone about seeing before shooting. The signature is the mirrored pond scene, the wolf against the flame at the start and again at the end, and it plays by itself as you walk up to the lodge. The doe waiting for her calf when you creep in is a smaller reason to care.",
   "w": "The deer crossing is easy to gallop through. The ordinary-tracks line that closes the story is tucked into a last conversation while the completion tally competes with it. Staged: The second pond scene was seen in staged play and in the walker's run; the merge walked up the lodge trail at that step and it started on its own 37 m out.",
   "e": "O/cap/s10.jpg, O/cap/68-r02.jpg, O/cap/68-r04.jpg, C/family.png, C/quiet.json, C/gallop.png, C/flame.png, C/dawn.png, C/finale.png"
  },
  "M1": {
   "s": "People walk, work and chat in pairs, and named hunters ride out, fight beside you and report sightings you can mark. They were already killing wolves when the reviewers reached the horn, and the trail crew will answer a question about the route.",
   "w": "The reports repeat a few templates and soon sound canned. Riders overlap your horse and block the root you came to cut, and the canopy plaza has only a few still figures.",
   "e": "O/cap/16.jpg, O/cap/s19.jpg, O/cap/s32.jpg, O/cap/49-pb.jpg, C/route.png, C/mira.png, C/trunk.png, C/seam.png, C/sample.png, C/side.json"
  },
  "M2": {
   "s": "Kills and quests went from level 1 to 4 in 22 minutes, and two bots reached 15 on the story alone with no grinding. Every area shows its band, names are coloured by level, and givers carry their marks.",
   "w": "A level is mostly more health and a wider shop, with no choice to make. The number and colour over a moving enemy are easier to lose than the region label, and no locked giver was seen to teach the level rule.",
   "e": "O/cap/s27.jpg, O/cap/24-d-hunter.jpg, O/cap/45-c.jpg, C/opening.md, C/pair.png, C/sentinel.png, C/walkA.json, C/walkB.json, O/story3.log"
  },
  "M3": {
   "s": "Hollow Lodge has the warden, a shop, a cook, a huntmaster, a board, a workbench, a paddock and a trophy wall in one short circuit. It is the warmest, best dressed place in the zone, and mounted hunters make it a believable base.",
   "w": "Speakers bunch together just where you need their labels, and a passer-by's head can fill the lens at the shop. The market hall and canopy plaza are lighter copies.",
   "e": "O/cap/57-e08.jpg, O/cap/59-a.jpg, O/cap/46-c.jpg, O/cap/17-shop.jpg, C/nell.png, C/offer.png, C/contracts.png, C/shops.png, C/bess.png, C/report2.png"
  },
  "M4": {
   "s": "Accept, track, choose a reply, hand in and get paid all work, and credit counts for a second job while you are on the first. The shop buys, sells and buys back with a compare panel, and hunters answer a chat reply.",
   "w": "Picking the right person among overlapping prompts is unreliable: the bench opened instead of Maren and cost a hand-in inside the first 15 minutes, and Pip once answered for Aldo. Replies change a line, not an outcome.",
   "e": "O/cap/09-talk3.jpg, O/cap/22-shop.jpg, O/cap/23-sell.jpg, O/cap/68-q2.jpg, O/cap/16.jpg, C/bounty.png, C/resume.json, C/aldo2.png, C/sell.png, C/purchase.png, C/report3.png, C/proof.png"
  },
  "M5": {
   "s": "Silver matters early: two pelts and a tonic took the purse from 88 to 101, and 100 of it bought a charm that raised health from 112 to 122 at once. Drops have names and rarity colours, caches give recipes, bosses give their own pieces, and the daily shop item is a reason to look again.",
   "w": "Silver soon outruns the early prices: a lasting health boost costs three kills, a mastery pays 270 against a 100-silver charm, and a bot that bought nothing ended the story with 7,202. Loot arrives as a line of text and no drop made a reviewer choose. Nobody tried crafting or gun upgrades, the likely sink.",
   "e": "O/cap/22-shop.jpg, O/cap/s51.jpg, O/cap/56-z3.jpg, O/cap/69-b.jpg, C/sell.png, C/purchase.png, C/equip.png, C/stats.png, C/works.json, C/keeper.json, O/story3.log"
  },
  "M6": {
   "s": "Hunt, trophy, silver, better gun, harder ground: the loop is clear by minute 15, and each new weapon handles differently. Dying on three credits sent one reviewer to shop, gear up and return for the fourth, and the root sample was a real prize.",
   "w": "The slower run's first kill took over eight game minutes and it missed the formal hand-in inside 15. Strength comes mainly from the next weapon, and nobody has felt the middle levels by hand from an earned save.",
   "e": "O/cap/s23.jpg, O/cap/s27.jpg, O/cap/45-e02.jpg, O/cap/53-e04.jpg, C/opening.md, C/cost.png, C/stats.png, C/cut.png, C/end15.png"
  },
  "M7": {
   "s": "Fair and readable: hits are warned in advance, arrows point at threats off screen, the dodge works, weak spots pay, and a bolt, a burst and a shot at the bell solve different problems. Deaths, including two to the King, had plain reasons.",
   "w": "Fights are mostly strafing round strips. The hunters' card can sit over the second wolf, and raised sights on the Thunderbore put a black slab over the lower middle of the screen. At most two attackers were seen at once early on; nobody could prove that limit in the big waves.",
   "e": "O/cap/s35.jpg, O/cap/51-e2.jpg, O/cap/s54.jpg, O/cap/56-e2.jpg, C/fourth.png, C/pair.png, C/web.png, C/burst.png, C/sky.json, C/ring.png, C/tarn.json"
  },
  "M8": {
   "s": "Running, crouching, jumping and swimming all work, the horse comes to a whistle, and a gallop makes the road shrink. The lift, cart and zipline are a joy to ride and make height and water useful.",
   "w": "One horse wedged against the rail of the Reed Turn bridge for about 80 seconds until its rider got off. The merge rode at both ends of that bridge 13 times and reversed out every time, so it is rare, but the automatic rescue does not watch riders. Steep banks also take several tries on foot. Staged: The horse was tested on staged saves; it was also ridden once on the unaided save.",
   "e": "O/cap/62-a.jpg, O/cap/63-a.jpg, O/cap/63-e.jpg, O/cap/64-0.jpg, C/ride.png, C/gallop.png, C/swim.png, C/climb.png, C/ridge.png, C/zip.png, merge/hn1_3.jpg, merge/hn2_2.6.jpg, merge/hn3_2.2.jpg, merge/horse1_0.8.jpg, O/src/src/game/unstuck.ts"
  },
  "M9": {
   "s": "It follows the rule: third person, first person behind a drawn gun, and right-click that raises the sights and keeps them up until pressed again. Reloading lowers and restores the sights, stowing gives back a useful third-person view, and settings offer over-the-shoulder.",
   "w": "The jump to first person is abrupt with a wolf already close, and losing the sight picture during a reload makes a second animal hard to follow.",
   "e": "O/cap/31-game-d.jpg, O/cap/60-b.jpg, O/cap/24-g-settings.jpg, C/opening.md, C/track.png, C/gun.png, C/ads.png, C/reload.png, C/flank.png, C/return.png"
  },
  "M10": {
   "s": "Coverage is wide. 374 voice files ship, and the code has music by place, fight, boss and victory, ambience beds, weather, positioned river and forge loops, footsteps by surface, hooves, creature calls, layered guns and warning cues. Dialogue has a replay key.",
   "w": "Everyone played muted, so mix, quality and impact are unknown. Some optional replies, Sorrel's offer, gear remarks and most townsfolk chatter are text only.",
   "e": "O/cap/s09.jpg, C/resume.json, O/src/docs/AUDIO.md"
  },
  "M11": {
   "s": "Showers build, pass and leave wet ground behind. After the ending there are ten legends, daily contracts with a streak, 32 deeds, 35 trophies, three careers of replayable expeditions with mastery stars, and works like the mill and the dam that change the place.",
   "w": "There is no day and night: the sun never moves, and the source has no clock for it. At level 15 the board still offers contracts for 55 XP and small silver, six expedition routes share three careers, and the spring route repeats itself within one outing. Staged: The end game was reached by staged saves.",
   "e": "O/cap/58-e08.jpg, O/cap/59-b.jpg, O/cap/66-j1Careers.jpg, O/cap/66-j4Deeds.jpg, O/cap/62-a.jpg, C/field.png, C/lake.png, C/hunts.png, C/walkB.json, C/bud.png, C/bloom.png, O/src/src/world/weather.ts"
  },
  "M12": {
   "s": "Yes, from both reviewers. The King's release, the welcome home and a board full of odd jobs made them stay after the ending to try the springs and the mill, and a last image that answers the first hunt earns another story.",
   "w": "The wish comes from the story and the place more than the gunplay. The long first pack, the card over the sights and snags like the empty camp are what they would warn a friend about. Staged: Both reached the ending through staged play or a walker, not a campaign by hand.",
   "e": "O/cap/56-e1.jpg, O/cap/58-e03.jpg, O/cap/58-e08.jpg, O/cap/59-b.jpg, C/finale.png, C/flame.png, C/green.png, C/bloom.png, C/wheel.png, C/pair.png"
  },
  "A1": {
   "s": "The hooded ranger is on style and reads at every distance: cloak trim, quiver, straps, bracers, belt pouches, and the guns he owns across his back. First-person hands and pistol carry the same wood and metal.",
   "w": "The coat hangs as one broad shape round the hips and you almost never see a face. Beyond weapons, little you earn shows: a new charm changes the sheet, not the silhouette.",
   "e": "O/cap/49-plaza.jpg, O/cap/67-still0.jpg, O/cap/64-a.jpg, O/cap/24-d-hunter.jpg, C/family.png, C/orbit2.png, C/ring.png, C/equip.png, merge/desk.jpg"
  },
  "A2": {
   "s": "Run, low crouch, swim, ride, lift and zipline poses are all there and easy to tell apart, with cloak movement. Turning out of the water into a run works predictably.",
   "w": "It stays stiff. Legs look straight on steep ground, the torso is upright through big turns, stops show little bracing, arms stand off the body in a fall, and on the zipline the hands hang in the air beside the bar.",
   "e": "O/cap/66-xrun3.jpg, O/cap/65-w0.jpg, O/cap/43-zip4.jpg, O/cap/48-w3.jpg, C/run.png, C/climb.png, C/ridge.png, C/swim.png, C/zip.png"
  },
  "A3": {
   "s": "The rifle kicks, throws its case and dips to reload, and each weapon has its own hold; the crossbow and Thunderbore feel heavy. Vane losing his shot and the Engine stalling give your timing a physical answer.",
   "w": "Hits on ordinary beasts read more from numbers and smoke than from bodies, above all the carbine's small ones. A dead wolf turns to light so fast you check the counter, and some guns are blocky up close, such as the revolver's flat grip.",
   "e": "O/cap/45-e02.jpg, O/cap/28-s4.jpg, O/cap/51-e2.jpg, O/cap/53-e05.jpg, C/three.png, C/reload.png, C/duelist.png, C/stall.png, C/burst.png, C/duel.png"
  },
  "A4": {
   "s": "The wolf in the pond scene is excellent: layered fur, amber seams, real weight. Crawlers low across stone with glowing bellies, sentinels with wings overhead and the brass Engine all read before their names, and lit seams show where to aim.",
   "w": "The King is thin under one-colour antlers, and wisps are a ball with a few spikes. In play the ordinary wolf has a rigid pointed muzzle and simple paws, and the rare blue crawler relies on colour, not shape.",
   "e": "O/cap/s10.jpg, O/cap/68-r03.jpg, O/cap/53-a.jpg, O/cap/51-e6.jpg, O/cap/54-e2.jpg, C/rare.png, C/crawler.png, C/sentinel.png, C/stag.png, C/pond.png"
  },
  "A5": {
   "s": "Wind-ups are easy to read: the pause before a lunge, the Engine lifting its arms. The wolf pads with weight, its flinch from the torch sells the ending, and the stag losing its amber when the knots break is a clear change of state.",
   "w": "The painted lane often warns you before the body does. Many beasts strafe on a loop between attacks, deaths are quick, and the King's kneeling reads better from the text than from the bend in his legs.",
   "e": "O/cap/51-e5.jpg, O/cap/68-r02.jpg, O/cap/68-r04.jpg, O/cap/s35.jpg, C/fourth.png, C/kingwind.png, C/evade.png, C/freed.png, C/kneel.png"
  },
  "A6": {
   "s": "Clothing separates the peoples and the trades: the warden's fur collar and brooch, aprons and belts at the lodge, long beards for dwarves, pale robes for elves.",
   "w": "Faces are the weakest art in the zone: crude noses, small flat eyes, one look repeated. Shoulders are round joints on long straight arms with small hands. The Speaker is a grey, shapeless block in the longest close-up of the canopy, and at the market you need nameplates to find anyone.",
   "e": "O/cap/58-e02.jpg, O/cap/49-s0.jpg, O/cap/49-s6.jpg, O/cap/46-t2.jpg, O/cap/46-n1.jpg, C/nell.png, C/talk.png, C/aldo.png, C/bess.png, C/shops.png"
  },
  "A7": {
   "s": "People turn to you, move a hand and their mouths while talking, walk routes and chat in pairs. Hunters mount up, ride to the horn and take their own shots.",
   "w": "Talking is one small gesture on a still body, held through long speeches, so the text does the acting. Nell's pose carries none of the exasperation in her stew line.",
   "e": "O/cap/58-e00.jpg, O/cap/49-s2.jpg, O/cap/46-t4.jpg, O/cap/16.jpg, C/nell.png, C/answer.png, C/mira.png, C/ride.png, C/wave.png"
  },
  "A8": {
   "s": "The horse is a solid model with a good seat and gait. The doe listens when you crouch, crosses with her calf trailing behind, and bolts if you gallop in.",
   "w": "Rider and saddle look rigid together at speed. At the bridge the horse's legs hang over open water beside the rail, and other riders' horses pass through yours.",
   "e": "O/cap/61-a.jpg, O/cap/67-u1.jpg, O/cap/66-xrun1.jpg, O/cap/62-a.jpg, O/cap/s32.jpg, C/family.png, C/quiet.json, C/ride.png, C/gallop.png, C/sample.png, merge/hn4_1.8.jpg, merge/desk.jpg"
  },
  "U1": {
   "s": "The misty pond, the pine seal and one line, The wolves no longer fear fire, set the tone and give the first hunt a reason before you touch anything. A new player gets New Journey and Settings; a returning one sees level and current quest.",
   "w": "It is a quiet picture with little movement, and the buttons fade up slowly over a very dark pier.",
   "e": "O/cap/02-title-p.jpg, O/cap/31-title-d.jpg, C/title.png, C/start.png, C/intro.png, merge/m1.jpg"
  },
  "U2": {
   "s": "Themed, with a progress bar, a status line in the zone's voice and a useful tip under a lamp, a boat and giant trunks. Short enough not to tire.",
   "w": "It is nearly the same frame as the title, so you can miss that it is ready, and the lower gradient swallows the boat. Travel between realms is a black cut with the buttons still floating on it.",
   "e": "O/cap/01-loading-p.jpg, O/cap/31-load-d.jpg, O/cap/45-b.jpg, C/load.png, C/title.png"
  },
  "U3": {
   "s": "The bones are elegant and the same in every form: health fades when you are safe, the tracker is short, a drawn gun brings up reload and sights, and the boss bar states the counter.",
   "w": "Text piles up at the moments that matter. In portrait the hunters' card covers the crosshair while you land hits; level, loot, chat, objective, ammo and subtitle compete at both early payoffs; and a subtitle can stay up 20 seconds after its moment.",
   "e": "O/cap/68-r00.jpg, O/cap/68-r08.jpg, O/cap/68-q7.jpg, O/cap/69-a.jpg, O/cap/13-chatcover.jpg, C/gun.png, C/call.png, C/pair.png, C/duel.png, merge/chat0.jpg"
  },
  "U4": {
   "s": "Not scored: no real phone was used. In touch emulation at 874 by 402 the fire button is 82 px, its companions 44 to 56 px, and the map moves left in landscape.",
   "w": "Measured: the open hunters' card (297 by 105 px) lies over the upper half of the move stick in landscape. A drag from the stick's centre moved the hunter 0 m with the card open and about 8 m without it, and a drag from the upper stick pressed a reply. Reply buttons are 25 px tall, and a landscape fight shows eleven action circles.",
   "e": "O/cap/28-s4.jpg, O/cap/29-land-clear.jpg, O/cap/s12.jpg, C/land.png, C/landing.png, C/gun.png, C/aim.png, merge/chat0.jpg, merge/chat1.jpg"
  },
  "U5": {
   "s": "Clean at 1440 by 900: key caps on slots and prompts, ammo by the gun, the job under the map, and the hillside clear between them. Mouse and keyboard work well.",
   "w": "It is the phone HUD without its buttons, not a full MMO HUD: four slots, one bar, no buffs, no target frame, no list of the hunters fighting beside you. Text is small and the health bar floats well above the bottom edge.",
   "e": "O/cap/31-game-d.jpg, O/cap/49-plaza.jpg, O/cap/bot-barrow.jpg, C/desktop.png, C/flank.png, merge/desk.jpg"
  },
  "U6": {
   "s": "A handsome round map with roads, water, buildings, people, enemies, a facing wedge and the guide line, good enough to recover your way after swimming under a bridge. Inside the Heartpine it becomes a cut-away side view.",
   "w": "At the lodge it is a knot of dots with no way to tell which is the merchant. Names are hard to read at desktop size, it takes about two fifths of the width in portrait, and it did not show the last raider of a wave.",
   "e": "O/cap/49-plaza.jpg, O/cap/53-a.jpg, O/cap/bot-barrow.jpg, C/ford.png, C/atlas.png, C/notice.png, C/shops.png, C/turnback.png"
  },
  "U7": {
   "s": "Four stacked layers, discovery fog, shaded ground, a scale, a legend, pins and a route. Both reviewers planned real trips from it, one of them to a hidden cache.",
   "w": "On a phone the legend covers the bottom of the map, so zooming in puts the lodge pins under it, and Find Me resets your zoom. Nearby services collapse into numbered dots, and the straight guide line is not always how you must walk.",
   "e": "O/cap/24-f-map.jpg, O/cap/25-b-mapout.jpg, O/cap/25-c-canopy.jpg, O/cap/25-d-mines.jpg, C/atlas2.png, C/cachemap.png, C/local.png, C/vendors.png, C/pins.png"
  },
  "U8": {
   "s": "Items, loadout and hunter tabs are clear and handsome, with real damage for body and weak spot, a compare panel for charms, rested XP and tallies. You see health change the moment you equip.",
   "w": "There is no view of the character. The hunter page is a ledger of text rows, much of the equipment page is empty or undiscovered slots, and on a phone the slot buttons fall below the first pane.",
   "e": "O/cap/23-inv.jpg, O/cap/24-c-loadout.jpg, O/cap/24-d-hunter.jpg, C/bag.png, C/hunter.png, C/sachet.png, C/equip.png, C/stats.png"
  },
  "U9": {
   "s": "The next step is one short line with a distance and a guide line, and it sharpens from a place to a count to a named person. The field sketches, one per main quest, are charming and teach real tricks, such as stopping a lunge at the seam.",
   "w": "The marker can lie: it sat on an empty wolf camp, and on the post you defend while the last raider stood elsewhere. Up close the distance vanishes even when the prompt offered is the bench, which cost a hand-in.",
   "e": "O/cap/25-a-sketch.jpg, O/cap/66-j0.jpg, O/cap/bot-barrow.jpg, O/cap/s12.jpg, C/journal.png, C/sketch.png, C/cut.png, C/turnin.png, C/end15.png"
  },
  "U10": {
   "s": "The shop is excellent: buy, sell one or all, buy back, and a compare panel. Hunters' messages carry useful one-tap answers, to mark a report or thank its sender.",
   "w": "Chat should be an icon that waits. It opens itself on every new message, in a fight too, and never fades: the code sets it open each time and has no timer to close it, though its own notes promise a folded tab on phones and a fade after 10 seconds. It stayed over 70 seconds in play.",
   "e": "O/cap/22-shop.jpg, O/cap/28-s4.jpg, O/cap/13-chatcover.jpg, O/cap/68-r08.jpg, C/route.png, C/sell.png, C/purchase.png, C/trunk.png, C/seam.png, merge/chat0.jpg, O/src/src/game/life/chatui.ts"
  },
  "U11": {
   "s": "Hints are short, come once and fit the device: under real touch emulation they read Tap to draw, on desktop they show keys. Nobody saw a debug panel or stray numbers in a fresh run.",
   "w": "The first hint lands on top of the zone's name. Some linger: the reload tip was still up after a death with the gun stowed, and the dodge tip followed the player into the lodge. The rescue line, You were stuck, is honest but shows the seams.",
   "e": "O/cap/s03.jpg, O/cap/53-z.jpg, C/bank.png, C/shot.png, C/spawn.png, C/cost.png, merge/l0.jpg, merge/l1.jpg"
  },
  "P1": {
   "s": "No stand-ins anywhere: finished timber, iron fittings, textiles and lit stone even on the transport routes, and the last arena has its own identity down to the floor.",
   "w": "A few things look unfinished: sluice gates with an octagon for a wheel, plain dark walls in the mines, simple support posts and angular rails, and raised decks that are very plain from above.",
   "e": "O/cap/69-c.jpg, O/cap/46-b2.jpg, C/lodge.png, C/cart.png, C/underground.png, C/crown.png, C/orbit2.png"
  },
  "P2": {
   "s": "One style and one voice hold across four realms, menus and writing. Lodge timber follows you up to the platforms, and amber light ties a clue, an enemy and the final release together.",
   "w": "Geometry tears when the camera is near it, and both reviewers caught it: a boulder by the mill breaks into floating shards, and black shreds hang over the dock and the lodge bank. A speckled grey wedge sticks out under the porch roof.",
   "e": "O/cap/69-c.jpg, O/cap/69-e0.jpg, O/cap/16.jpg, C/page.png, C/aldo2.png, C/porch.png, C/orbit2.png"
  },
  "P3": {
   "s": "Roads, the lodge, the pond and the market hold up when you turn round, and the forest floor is good nearly everywhere. A full circle at the Aerie finds a chest, cloth awnings and long views through the trees.",
   "w": "Off the main line it slips: grey trunk slabs, stretched rock faces, a bare circular deck, repeated distant boughs. Fading branches turn into a visible dot screen. Only the Aerie got a full orbit.",
   "e": "O/cap/18-turn.jpg, O/cap/65-w0.jpg, O/cap/49-aerie.jpg, O/cap/55-e1.jpg, C/orbit0.png, C/orbit1.png, C/orbit2.png, C/orbit3.png, C/orbit4.png"
  },
  "P4": {
   "s": "Walking, stairs, swimming, lifts and carts behave, a tree stops a bullet, and nobody fell out of the world. The mended bridge carries you.",
   "w": "The rescue had to free one hunter on foot at least six times, some after bad steering or a teleport, and a horse once wedged on a bridge rail for 80 seconds. A 123 m fall from the lift landing cost nothing, riders pass through you, and the camera pushes into porch walls.",
   "e": "O/cap/63-a.jpg, O/cap/63-e.jpg, O/cap/48-w1.jpg, O/cap/48-w4.jpg, O/cap/53-z.jpg, C/legend2.png, C/ford.png, C/newbridge.png, C/camp.png, C/sample.png, merge/hn1_3.jpg, merge/hp1.2.jpg, O/play.log"
  },
  "P5": {
   "s": "No page errors in either review or the merge. Saves came back right after reloads and deaths, and one world ran from level 1 to the ending without a crash or a soft lock.",
   "w": "The rescue once pulled a hunter out of a root-hall fight and set him 240 m away; the staged start explains where he landed, not why it fired. A wave or a kill step can also sit still until you walk off or go looking.",
   "e": "O/cap/53-z.jpg, O/cap/31-title-d.jpg, C/cost.png, C/continue.png, C/resume.png, C/walkA.json, C/walkB.json, C/finale.png"
  },
  "P6": {
   "s": "No usable measurement. One reviewer saw about 30 fps, steady, in portrait and desktop on a busy shared Mac.",
   "w": "The merge read 273 draw calls, 1.19 million triangles and 446 MB of heap in one forest view at 1440 by 900. That is a load figure from a desktop, not a phone's frame rate.",
   "e": "C/opening.md, merge/desk.jpg"
  },
  "P7": {
   "s": "All three parts were seen. A fresh walker went from level 1 to the King at 15 and the nine-tale ending with no forged save, no skips and no teleports, with one death on the way. Death costs only the walk and keeps your credit, Continue restores a pending hand-in, and the ending card leads into free play.",
   "w": "The walker needed its target choice corrected once, in the first deep gallery, before the same hunter went on. Nobody has played the campaign end to end by hand. Staged: The full run is a bot's, on a simulated 30 Hz clock. Quests 1 and 2 were done by hand, unaided.",
   "e": "O/cap/bot-end.jpg, O/cap/54-z1.jpg, O/cap/58-e08.jpg, C/cost.png, C/resume.json, C/walkA.json, C/walkB.json, C/kills.json, C/finale.png, C/flame.png, O/story3.log"
  }
 },
 "verdict": "Pine Hollow is a real zone with something to say, and both reviewers would play another. It has a proper hook, four realms with their own light, three story bosses you beat by understanding them, and an ending that answers its first scene. A bot walked it from level 1 to that ending with no forged save. What keeps it from very good is minute-to-minute friction: a chat card that opens over the stick and the crosshair, a first hunt that can run out of wolves, prompts that pick the wrong person, and fights that lean on one orange strip. The people are the weakest art, and desktop still lacks a full MMO HUD. Most of the first group are fixes, not redesigns.",
 "top_strengths": [
  "The story pays off. You free the King instead of killing him, and the wolf that ignored the flame in the first five minutes shies from it at the end.",
  "Four realms that each look and light like their own country, stacked in one forest you can climb and descend.",
  "Bosses with a counter you do with your hands: the bell, the piston, the knots.",
  "Noticing beats shooting. Chimes, scent lures and prisms move a quest on, and mending the dam opens a bridge and cuts a price.",
  "A happening has a horn, a countdown, helpers, waves and a way to fail, and there are legends, careers and contracts to return for."
 ],
 "top_gaps": [
  "The hunters' card opens itself over the crosshair in portrait and the move stick in landscape, and stays. Make it an icon with a badge that waits, above all in a fight.",
  "The first hunt can stall. Count wolves killed on the way in, and refill the camp at once while the quest needs them, even with the hunter near.",
  "Fights share one rhythm of orange strip, dodge, shoot. Give each band and each rare its own tell and its own answer.",
  "Waves and landings repeat. Swap some for choices like the chimes, and mark or send in the last raider.",
  "The tracked hand-in should win the prompt over the bench and the neighbours, and keep its marker until it does.",
  "The guide line ignores what blocks you: logs a horse cannot clear, a wall in the mines, the steep bank back from the root.",
  "The King's release and the boss wins pass unframed. Turn the camera to him and let it breathe.",
  "Speakers are weak in the longest close-ups: crude faces, round shoulders, one small gesture. Start with the Speaker of the Boughs.",
  "Losing a happening leaves nothing to see. Show it on the road and let a hunter talk about it; stop the hunters repeating the same flank line.",
  "Desktop has no true MMO HUD: add a target frame, buffs and a list of the hunters with you. A day and night would also give the zone a second face."
 ],
 "fix_first": [
  "The hunters' card over the stick and the crosshair (U10, U3). Confirmed by the merge: with it open a drag from the stick's centre moves nobody. The card is set open on every new message and has no timer to close it, in `src/game/life/chatui.ts`.",
  "The first wolf camp left empty at 3 of 4 (W1). A dead wolf takes 90 seconds to return, and nothing returns within 26 m of the hunter.",
  "The bench prompt taking the hand-in from Maren, and Pip answering for Aldo (M4, U9).",
  "Geometry that tears into shards near the camera, by the mill, over the dock and by the lodge bank (P2, G4).",
  "Subtitles that stay up about 20 seconds, and toasts, prompts and cards drawn over each other (U3).",
  "The last raider at the sawmill who can idle out of reach while the wave waits (W6). Seen in one of two bot runs, never by hand.",
  "The horse wedged on the bridge rail (M8, P4). Seen once, not again in 13 tries. Let the automatic rescue watch riders; today only getting off or the Unstuck button in settings helps.",
  "The rescue that lifted a hunter out of a root-hall fight (P5). It followed a teleport, so check it from an earned save."
 ]
}
```
