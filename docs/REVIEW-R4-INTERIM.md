> Written by: Claude (Opus 5.5, blind reviewer lane)

# Pine Hollow, review R4 interim (blind)

## 1. What this is

Commit `f98a55d`, played on 2026-12-04. Scale: 5 is a competent
hobby demo, 8 is a polished shipped indie game, 10 is best in genre.
I did not read docs/V2-PLAN.md, LOOK.md, PERF.md, REMASTER*.md,
HOW-TO-GRAPHICS-BIBLE.md, BORROW*.md, REVIEW*.md, docs/media/v2/,
NEXT.md, or the git log. **Blindness broke twice, by accident.**
First, the session context showed me the last five commit subjects.
They name "trees round the arena are trees, where the review saw
cones", "the Heart-Seed is a seed, where the review saw a bare
sphere", HUD panels re-read every six frames, and "boss lengths,
hit-stop, events that wait, HUD overlaps". I knew those were recent
fixes when I looked at those things. Second, I read the Turning
Stones puzzle's answer in src/game/hobby/data.ts before I solved
it, so my puzzle run says nothing about how hard the clue is.
Frames in `media/review-r4i/` are committed. Frames marked
`scratch:` are kept in
`/private/tmp/claude-501/s/606086111466/scratchpad/r4i/`.

## 2. How it was played

- **Fresh profile, by hand, desktop 1440x900.** Title, New Journey,
  the first quest on foot (warden, west reeds, four wolves, cut the
  root, hand in), first fight, first hand-in, every panel. In
  Bess's shop I bought, sold and bought back with real mouse clicks.
  I reloaded and used Continue, which put me back at the same spot on
  the same quest step. I let wolves kill me twice and respawned
  at the lodge. The first quest took me about six minutes.
- **Pacing bot, 16 minutes, walking (no teleports).** It finished
  quest 1 at 62 s, quest 2 at 162 s, quest 3 at 335 s and quest 4
  at 802 s. It died once to the chief, at 18 % in phase 2. It
  reached level 7 with 836 silver after walking 3387 m, and it ended
  in Glimmerdeep (`scratch:bot-walk-pacing.jpg`).
- **Phone portrait 402x874 and landscape 874x402**, with a touch
  init script: title, loading, HUD, dialog, every panel, the shop.
- **Breadth, on level 14 and 15 saves made with `all` and `lvl`:**
  - tours of all five realms by named places;
  - the Whisper Lift and the Glimmerdeep cart line, plus the horse
    (call, mount, walk, trot, gallop);
  - two bosses, Garrick Vane and the Taproot Engine;
  - gathered sage and resin, made Pine Tonic at the Lodge
    Workbench, opened the Smuggler's Crate, solved the Turning
    Stones and opened their chest;
  - Bess's stock on two days, by moving play time forward a day;
  - horn events;
  - talks with twelve people (warden, Maren, Bess, Aldo, Hamish,
    Jory, Halvra, Durn, Tova, Ilenne, Thaenor, Ielle), choosing
    replies where any were offered;
  - a minute of frames at each hub: the Lodge, the Market Hall and
    Silverbough Plaza;
  - the hunter from four sides, plus walk, run and jump strips;
  - creatures in the zoo, standing and running;
  - first person with all nine weapons: hip, aimed, firing and
    reloading.
- I judged motion from strips of frames 80 to 300 ms apart.
- **What bots and this setup cannot tell you.**
  - The bot skips dialogue and side quests, never reads text and
    never fights the camera.
  - In the Vane fight I used a god mode that refills health, so
    that fight says nothing about difficulty. I fought the Engine
    without it.
  - Teleports skip travel, so my breadth runs do not show pacing.
    Only the bot's walking run shows pacing.
  - The browser is headless, so I heard nothing.
  - The phone runs were a desktop GPU emulating a phone viewport.
    Mouse clicks did not trigger the touch HUD buttons.

## 3. Scores

D = desktop, P = phone portrait, L = phone landscape, M = merged.
`-` means not applicable on that device.

| id  | D | P | L | M | note                                         |
|-----|---|---|---|---|----------------------------------------------|
| G1  | 6 | 6 | 6 | 6 | misty forest good; primitive models drag it  |
| G2  | 6 | 6 | 6 | 6 | dense woods; hubs have bare, empty floors    |
| G3  | 7 | 7 | 7 | 7 | light shafts, fog, lanterns; mines murky     |
| G4  | 6 | 5 | 6 | 6 | good vistas; camera often framed in a wall   |
| G5  | 7 | 7 | 7 | 7 | 5 realms distinct; forest sub-areas alike    |
| G6  | 6 | 6 | 6 | 6 | telegraphs, hit arcs, rain; plain impacts    |
| W1  | 6 | 6 | 6 | 6 | horn in seconds; idle death at 15 s          |
| W2  | 7 | 7 | 7 | 7 | 5 sub-zones, L1-15, 9 main quests            |
| W3  | 6 | 6 | 6 | 6 | 20 quests; kill and fetch; fixed replies     |
| W4  | 6 | 6 | 6 | 6 | many families; built from primitive shapes   |
| W5  | 5 | 5 | 5 | 5 | Vane reads as a townsman; long attrition     |
| W6  | 7 | 7 | 7 | 7 | horns, defends, happenings, bosses           |
| W7  | 7 | 7 | 7 | 7 | gather, craft, caches, puzzles, rides        |
| W8  | 7 | 7 | 7 | 7 | caches have rumours from townsfolk           |
| W9  | 6 | 6 | 6 | 6 | 4 quests in 13 min; horn calls pile up       |
| W10 | 6 | 6 | 6 | 6 | coherent; unreachable NPC, bare stakes       |
| W11 | 7 | 7 | 7 | 7 | horn events with named hunters               |
| W12 | 6 | 6 | 6 | 6 | Heartpine and rides; signature not sharp     |
| M1  | 5 | 5 | 5 | 5 | horn chatter alive; hubs hold 2-4 people     |
| M2  | 7 | 7 | 7 | 7 | zone bands and foe levels shown clearly      |
| M3  | 5 | 5 | 5 | 5 | lodge small; Market Hall large and empty     |
| M4  | 7 | 7 | 7 | 7 | quests, talk, shop all work with clicks      |
| M5  | 6 | 6 | 6 | 6 | rare stock rotates; 5.7k silver at L15       |
| M6  | 6 | 6 | 6 | 6 | quest, fight, loot, upgrade holds together   |
| M7  | 5 | 5 | 5 | 5 | tracking aim ok; spongy foes, few reactions  |
| M8  | 6 | 6 | 6 | 6 | horse has gaits; rides work; no climbing     |
| M9  | 4 | 4 | 4 | 4 | clips foliage, lantern, walls; snaps in      |
| M10 | ? | ? | ? | ? | headless, unheard; 24 procedural modules     |
| M11 | 6 | 6 | 6 | 6 | daily stock, node regrow, happenings         |
| M12 | 6 | 6 | 6 | 6 | would play on; not yet for the look          |
| A1  | 5 | 5 | 5 | 5 | L1 hood a green blob; L15 kit better         |
| A2  | 5 | 5 | 5 | 5 | run and jump read; stiff, low detail         |
| A3  | 5 | 5 | 5 | 5 | rifle reload good; handguns have no hand     |
| A4  | 4 | 4 | 4 | 4 | toy bear, stick automaton, boxy treant       |
| A5  | 5 | 5 | 5 | 5 | stag gallops; little hit reaction            |
| A6  | 5 | 5 | 5 | 5 | faces passable; floating hat on Durn         |
| A7  | 4 | 4 | 4 | 4 | townsfolk mostly stand; few gestures         |
| A8  | 6 | 6 | 6 | 6 | horse decent and gaited; creatures plain     |
| U1  | 8 | 8 | 8 | 8 | title over live scene, clean type            |
| U2  | 8 | 7 | 7 | 7 | tips and bar; phone dev path shows chrome    |
| U3  | 8 | 6 | 6 | 7 | desktop tidy; phone stacks horn and prompts  |
| U4  | - | 5 | 5 | 5 | prompt over sprint button; key hints shown   |
| U5  | 7 | - | - | 7 | tidy; horn stack; tracker on bright sky      |
| U6  | 8 | 7 | 7 | 7 | clear, routed, with marker distance          |
| U7  | 8 | 8 | 7 | 8 | fog of war, legend; label under tabs (L)     |
| U8  | 8 | 8 | 8 | 8 | bag and sheet clean on all three             |
| U9  | 7 | 7 | 7 | 7 | journal good; tracker can be hard to read    |
| U10 | 8 | 8 | 7 | 8 | shop clear; landscape last row cut           |
| U11 | 6 | 5 | 5 | 5 | dodge hint by walls; keys shown on phone     |
| P1  | 5 | 5 | 5 | 5 | black stakes, card-fan trees, dull root      |
| P2  | 6 | 6 | 6 | 6 | writing has voice; models generic            |
| P3  | 4 | 4 | 4 | 4 | camera, hands, hat seen within minutes       |
| P4  | 5 | 5 | 5 | 5 | stag through signpost; knocked off lookout   |
| P5  | 8 | 8 | 8 | 8 | no crash in hours; Continue exact            |
| P6  | 8 | ? | ? | 8 | 59.7 fps, p95 16.8 ms desktop (vsync)        |
| P7  | 5 | 5 | 5 | 5 | breadth is real; polish is not done          |

## 4. Group averages

Averages use the merged scores and leave out `?`.

| group                  | mean |
|------------------------|------|
| G look (6)             | 6.33 |
| W world (12)           | 6.33 |
| M MMO (11 scored)      | 5.73 |
| A animation (8)        | 4.88 |
| U interface (11)       | 7.00 |
| P polish (7)           | 5.86 |
| **overall (55 scored)**| **6.07** |

Six criteria are at 8 or above: U1, U7, U8, U10, P5, P6.

## 5. Below 8: what I saw, and the smallest move

**G1 Look and feel (6).** The forest in fog with light shafts looks
good from the track. Close up, the creatures, the treant and the
Crown trees are built from plain shapes and cards, and they pull the
look down. Frame: `media/review-r4i/13-crown.jpg`.
*Move:* swap the Crown fan-card trees and the bear for meshes with
real silhouettes before anything else.

**G2 Detail of the zone (6).** The woods are dense with ferns, logs
and birches. The hubs are not: the Market Hall is a wide cobbled
floor with a few stalls. Frame: `media/review-r4i/10-market-minute.jpg`.
*Move:* fill the middle of the Market Hall with crates, carts,
benches and a well, and put four more townsfolk there.

**G3 Light and image (7).** Light shafts, fog, lantern glow and
rain read well. The mines go murky brown-black, and the cart tunnel
has a stretch of near-black. Frame: `scratch:ride-cart_glimmer-strip.jpg`.
*Move:* add a cool fill light in the mine tunnels so rock shape
reads in the dark.

**G4 Composition (6; portrait 5).** The vistas from the lift and
the lookout are good. Too often the frame is a trunk, a wall or a
porch roof. On the phone, the dialog camera puts the porch roof
over 60 % of the screen. Frame: `media/review-r4i/04-phone-dialog.jpg`.
*Move:* in dialog, place the camera outside any roof and frame the
speaker, not the hunter's back.

**G5 Biomes look distinct (7).** The mines, canopy, heartwood, crown
and forest each look unlike the others. Inside the forest, Greywood,
Millrace Meadow and Stag Run look the same: dark pines and ferns.
Frame: `scratch:tour-mill_yard.jpg`.
*Move:* give each forest sub-area one signature: real meadow grass
at Millrace, grey bark and lichen at Greywood.

**G6 Effects (6).** Ground telegraphs, the red hit-direction arc,
damage numbers and rain are all there. Impacts are small and the
boss sweep is a flat orange shape. Frame: `media/review-r4i/06-boss-engine.jpg`.
*Move:* add dust, bark chips and sparks on bullet impact by
surface.

**W1 First five minutes (6).** A horn event fires within seconds of
the banner, which is good. The first quest takes about six minutes.
Wolves killed my idle hunter in about 15 s before I had a gun out.
The "glowing root" does not glow. Frame: `scratch:root-2.jpg`.
*Move:* make the root emit light and pulse, and keep wolves passive
until the warden talk ends.

**W2 Zone depth (7).** There are five level bands from 1 to 15, nine
main quests and about forty enemy kinds. The forest sub-areas repeat
each other, so the depth feels thinner than the count.
Frame: `scratch:tour-greywood_n.jpg`.
*Move:* give one landmark per forest sub-area you can see from the
road.

**W3 Zone quests (6).** Main quests chain well: defend the mill,
climb the lookout, ride the carts. Most steps are kill-N or go-to.
Each quest giver has one fixed pair of replies, and the same pair
comes back at the hand-in. Frame: `scratch:talk-a.jpg`.
*Move:* make the two replies change one line of what the giver says
next, and vary them between steps.

**W4 Zone enemies (6).** Wolves, boars, stags, bears, spiders, bats,
owls, automatons, wisps, treants and human gunners give real variety.
Most are made of primitive shapes. Frame: `media/review-r4i/07-creatures.jpg`.
*Move:* rebuild the bear and automaton first; they are the worst.

**W5 Special bosses (5).** Garrick Vane looks like a townsman with a
pistol in a crowd of about 18 adds. At 4400 hp and 40 to 60 damage a
shot, the fight is long attrition. The Taproot Engine is better, with
an iron golem, green cracks, a phase bark and a sweep telegraph.
Frame: `media/review-r4i/06-boss-engine.jpg`, `scratch:boss-chief-0.jpg`.
*Move:* give Vane a coat, a banner and a raised stand, and cut his
adds to eight.

**W9 Density and flow (6).** The bot walked four main quests in 13
minutes, so the pacing is fair. Horn calls stack up faster than you
can answer them; I saw four at once.
Frame: `media/review-r4i/02-first-fight-horn.jpg`.
*Move:* allow one open horn call at a time, and queue the rest.

**W10 Built well (6).** The layout is coherent and the roads lead
places. Agnes Pell, the miller, stands on a ledge the walk path
cannot reach. There are black untextured stakes under the lookout.
Frame: `scratch:talk-b.jpg` (frame 2), `scratch:boss-chief-now.jpg`.
*Move:* move Agnes to the mill yard floor, and texture or remove the
stakes.

**W12 Pillars and signature (6).** The hunter with guns and bows, the
Heartpine and the lifts are the identity. Nothing on screen says
"only here" the way the lift ride does.
Frame: `media/review-r4i/11-whisper-lift.jpg`.
*Move:* put the Heartpine on the skyline from the starting road.

**W6, W7, W8, W11 (7 each).** Horn events, defends and bosses (W6)
give enough to fight. Gathering, the bench, caches, puzzles and
rides (W7) all work. Caches have rumours from named people (W8), for
example Bess on the Smuggler's Crate. Happenings (W11) have named
hunters calling. Each falls short of 8 on feedback. The opened crate
gave only a toast, with no lid opening on screen. The solved stones
showed the wrong face in the toast. The Wisp Bloom happening joined
itself with "QUEST ACCEPTED" while I stood still.
Frames: `scratch:cache-strip.jpg`, `scratch:pz-b.jpg`,
`scratch:hub-plaza-minute.jpg`.
*Move:* open lids and turn stones on screen, show a "solved" beat,
and make happenings ask before they join.

**M1 Feels alive like an MMO (5).** Horn chatter from named hunters
helps. Each hub held two to four people over a minute, and most did
not move. Frame: `media/review-r4i/10-market-minute.jpg`.
*Move:* add walking townsfolk on loops between stalls, eight per
hub.

**M2 Levels and con (7).** Zone bands show under the minimap and foes
show their levels. I saw no con colour on names to say "too strong".
Frame: `scratch:gather-strip.jpg`.
*Move:* tint foe name plates by level gap.

**M3 A hub (5).** The lodge has a quartermaster, a board, a bench and
a fire, but it is small. The Market Hall is big and mostly empty.
Frame: `scratch:hub-lodge-minute.jpg`.
*Move:* bring the hunters from horn events back to the lodge fire
between calls.

**M4 Quests, chat and shops work (7).** Buy, sell, buy back, talk,
replies and hand-ins all worked with real clicks. One dialog
needed a click that a covering layer swallowed: Aldo's
"Mark it" button.
Frame: `scratch:talk-a.jpg`.
*Move:* make the rumour panel's buttons clickable over the dialog
layer.

**M5 Loot and economy (6).** Silver, pelts, tonics, rare daily stock
and bench upgrades form a fair economy. A level 15 save with the
`all` switch held 5,733 silver, and nothing in Bess's shop costs over
720, so silver piles up. Frame: `media/review-r4i/12-shop-two-days.jpg`.
*Move:* add a silver sink at L10 and above: rare weapons or mount
gear at 2,000 to 5,000.

**M6 Core loop (6).** Quest, fight, loot, upgrade at the bench, go
deeper: it holds. The fights carry the loop, and they are the
weakest part (M7). Frame: `scratch:bot-walk-pacing.jpg`.
*Move:* see M7.

**M7 Combat is fun (5).** Aiming and firing feel fine and hits show
numbers. Foes soak many shots and barely react to them. Adds crowd
in, and the hunter has to stand still and trade. Frame:
`scratch:boss-chief-strip.jpg`.
*Move:* add a stagger on headshots and halve add health in boss
fights.

**M8 Movement and mounts (6).** The horse comes on call and has walk,
trot and gallop. The lift and the cart work. On foot you cannot
climb or vault. Frame: `scratch:horse-gallop-strip.jpg`.
*Move:* add a vault over waist-high logs and rocks.

**M9 Camera controls (4).** The camera goes through foliage while
walking. It sits inside the porch lantern at the lodge, against the
lodge wall and against a black plank in the Heartchamber. When you
run into the trees it snaps to point-blank behind the hood and swings
round in front of the hunter.
Frames: `media/review-r4i/03-camera-in-lantern.jpg`,
`media/review-r4i/14-run-camera.jpg`.
*Move:* collide the camera against small props, fade foliage within
1.5 m, and ease the pull-in back out.

**M11 World systems and return (6).** Rare stock changes daily, nodes
regrow and happenings recur. There is no daily task or weekly boss to
come back for. Frame: `media/review-r4i/12-shop-two-days.jpg`.
*Move:* add one daily bounty on the lodge board.

**M12 Verdict, another zone (6).** I would play another zone for the
systems. I would not show it to a friend for the look yet.
Frame: `media/review-r4i/13-crown.jpg`.
*Move:* fix M9 and A4 first.

**A1 Main character model (5).** At level 1 the hood is a green blob
from behind. At level 15 the leather and quiver are better and the
face is fine. Frame: `scratch:hl15-sides.jpg`.
*Move:* add folds, a seam line and an edge trim to the hood.

**A2 Main character motion (5).** The run and jump read, with arms
swinging. The body is stiff and the cloak does not move. Frame:
`media/review-r4i/14-run-camera.jpg`.
*Move:* add cloak sway driven by speed.

**A3 Combat animations (5).** The rifle has a stripper-clip reload
with hands. The pistol, revolver and carbine float with no hand in
hip and reload views. Frame: `media/review-r4i/08-pistol-no-hand.jpg`.
*Move:* add a gripping hand to the three handguns.

**A4 Enemy models (4).** The bear has round toy ears and flat card
bristles. The automaton is a stick figure with blades and the treant
is a box with leaf cards. Frame: `media/review-r4i/07-creatures.jpg`,
`scratch:zoo-a-run.jpg` to `scratch:zoo-e-run.jpg`.
*Move:* rebuild the bear, the automaton and the treant.

**A5 Enemy animations (5).** The stag gallops with leg motion and
wolves lope. Hits barely show on the body. The stag ran through a
signpost. Frame: `media/review-r4i/07-creatures.jpg`.
*Move:* add a hit flinch on every creature.

**A6 NPC models (5).** The faces are passable and each person is
dressed for their job. Old Durn's black hat floats a head above him.
Frame: `media/review-r4i/09-durn-floating-hat.jpg`.
*Move:* seat the hat on Durn's head.

**A7 NPC animations (4).** Over a minute, Bess did not move and the
elves shifted a little. Aldo walked between his stall and the fire.
People gesture a little in talk. Frame: `scratch:hub-plaza-minute.jpg`.
*Move:* give every townsperson two idles and one task loop.

**A8 Mounts and creatures (6).** The horse has a saddle, a stirrup and
gaits, and the mount-up prompt shows. The creatures are plain (A4).
Frame: `scratch:horse-callmount.jpg`.
*Move:* add mane and tail motion at the gallop.

**U2 Loading screen (7).** On desktop the title sits over a live scene
with a bar and tips. On the phone the `?new` path showed raw unstyled
HUD chrome on black for a moment. Frame: `scratch:p-start.jpg`.
*Move:* hide the HUD root until the first frame is ready.

**U3 HUD minimal (7).** The desktop HUD is tidy. On the phone the horn
header, the prompt pill and the quest marker crowd the bottom.
Frame: `media/review-r4i/05-landscape-map.jpg`, `scratch:p-prompt.jpg`.
*Move:* hide the empty "Hunters' Horn" header when it has no calls.

**U4 HUD on the phone (5).** The prompt pill "Talk to Maren" sits on
the sprint button. In landscape the level diamond and XP bar sit over
the hunter's feet. The dialog shows an "E" key hint. Frame:
`media/review-r4i/04-phone-dialog.jpg`, `scratch:p-prompt.jpg`.
*Move:* move the touch prompt above the action buttons and drop key
hints on touch.

**U5 HUD on desktop (7).** It is clean. The horn panel stacks four
calls and stays. In Silverbough the white quest tracker sits on a
bright sky and is hard to read. Frame: `scratch:hub-plaza-minute.jpg`.
*Move:* put a soft dark backing behind the tracker.

**U6 Minimap (7).** It is clear, with a routed path and distance.
On the phone it is small for the routes. Frame: `scratch:p-ingame.jpg`.
*Move:* scale the phone minimap up 20 %.

**U9 Quest HUD and log (7).** The journal is good. The tracker text is
small and loses contrast on bright scenes (U5). Frame:
`scratch:panel-JOURNAL-d.jpg`.
*Move:* as U5.

**U11 Hints once, no dev chrome (5).** "X to dodge" pops while you
walk beside a wall. The phone shows "M map · J journal · I bag" and
an "E" in dialog. Frame: `scratch:p-dialog.jpg`.
*Move:* show the dodge hint once, on the first attack telegraph only.

**P1 No placeholder (5).** I saw black untextured stakes under the
lookout, fan-card trees on the Crown and a root that does not glow.
Frames: `scratch:boss-chief-now.jpg`, `media/review-r4i/13-crown.jpg`.
*Move:* texture the stakes and replace the Crown trees.

**P2 No slop (6).** The writing has a voice ("Stone remembers. So do
I."). Maren says "Keep your bowstring dry" to a hunter with a rifle.
Many props and creatures are generic shapes. Frame: `scratch:talk-b.jpg`.
*Move:* make Maren's line follow the equipped weapon.

**P3 Every seen m2 polished (4).** Within the first square metres I
saw the camera inside a lantern, handguns with no hand and a stretched
fin on the boulder by the root.
Frame: `media/review-r4i/03-camera-in-lantern.jpg`.
*Move:* walk the lodge yard with the camera and fix each clip.

**P4 Physics works (5).** I was knocked off the lookout onto the
ground with my weapon holstered. The stag ran through a signpost.
One NPC stands where you cannot reach.
Frame: `media/review-r4i/07-creatures.jpg`.
*Move:* give creatures avoidance against posts and fences.

**P7 Sanity check of done (5).** The breadth is real: five realms,
rides, bosses, crafting, puzzles and a working shop. The polish is
not done (P3, M9, A4). Frame: `scratch:tour-heartchamber.jpg`.
*Move:* spend a pass on fixing what is seen, not adding.

## 6. Top ten gaps to an 8 in every group

1. **The camera.** It clips foliage, props and walls, and snaps in
   when running into trees (M9, G4, P3).
2. **Creature and boss models.** Too many are made of primitive
   shapes (A4, W4, W5, P1).
3. **Empty hubs.** Townsfolk stand still and there are only two to
   four per hub (M1, M3, A7).
4. **Handguns with no hand** in first person (A3, P3).
5. **Phone HUD overlaps and keyboard hints on touch** (U4, U11, U3).
6. **Boss fights.** Vane reads as a townsman and the fights are long
   attrition against adds (W5, M7).
7. **Hit feedback.** Foes do not flinch, impacts are small and foes
   soak shots (M7, A5, G6).
8. **The hunter and NPC models.** The L1 hood is a blob, the cloak is
   stiff and Durn's hat floats (A1, A2, A6).
9. **Visible placeholders.** Black stakes, card-fan trees and a root
   that does not glow (P1).
10. **Horn and happening noise.** Calls stack, happenings join
    themselves and trackers linger (U5, W9, W11).

## 7. Anything broken

1. **Camera inside the porch lantern.** Lodge porch near
   -56, 10, 121, camera yaw about 0. Stand on the porch facing north
   and turn slowly. A yellow slab and a black box fill a third of the
   screen. `media/review-r4i/03-camera-in-lantern.jpg`.
2. **Camera snaps to point-blank in trees.** Stag Run, east of the
   track. Sprint sideways into the pines. The view fills with the hood,
   then swings round in front of the hunter.
   `media/review-r4i/14-run-camera.jpg`.
3. **Floating hat.** Old Durn Halfpick, Market Hall. Talk to him. A
   black hat hangs a head above his head.
   `media/review-r4i/09-durn-floating-hat.jpg`.
4. **Handguns float with no hand.** Any save. Equip the pistol,
   revolver or carbine in first person, at the hip or reloading.
   `media/review-r4i/08-pistol-no-hand.jpg`.
5. **Horn calls stack and linger.** Stillwater, early game. Let two
   or three horn calls come in. Four callouts stack on the left and
   stay there. On phone and landscape an empty "Hunters' Horn" header
   stays after the calls are gone.
   `media/review-r4i/02-first-fight-horn.jpg`,
   `media/review-r4i/05-landscape-map.jpg`.
6. **Phone prompt covers the sprint button.** Phone portrait, by
   Maren at the lodge. The "Talk to Maren" pill sits on the
   sprint/crouch button. `scratch:p-prompt.jpg`.
7. **Landscape map label under the tabs.** Phone landscape. Open the
   Map: "The Heartpine" sits under the realm tabs. In the same view,
   the shop's last row is cut by the footer.
   `media/review-r4i/05-landscape-map.jpg`, `scratch:l-shop.jpg`.
8. **Unreachable NPC.** Agnes Pell, Alder Watermill. Walk to her from
   the yard. She stands on a ledge above, and walking does not get you
   to talk range. `scratch:talk-b.jpg` (frame 2).
9. **Untextured black stakes.** Below Cinder Lookout. Look down from
   the second landing. `scratch:boss-chief-now.jpg`.
10. **Wrong face in the puzzle toast.** The Turning Stones, Elk
    Meadow. Turn the Eldest Stone to the Heartpine. The toast that
    shows after the last turn says "faces Mossfall".
    `scratch:pz-b.jpg`.
11. **A happening joins itself and its tracker lingers.**
    Silverbough Plaza. Stand still while a Wisp Bloom horn counts
    down. "QUEST ACCEPTED" shows with no input. The tracker then
    stays on the HUD after you leave the canopy.
    `scratch:hub-plaza-minute.jpg`, `scratch:hl15-sides.jpg`.
12. **Rumour button cannot be clicked.** Aldo Fenn at the lodge.
    Talk until the "Mark it / Thanks" buttons show. A click on "Mark
    it" lands on a covering `ph-catch` layer. `scratch:talk-a.jpg`.
13. **Dodge hint beside walls.** Walk along the lodge wall. "X to
    dodge" pops with no foe near.
14. **Phone dev start shows raw chrome.** Phone, `?new`. Unstyled HUD
    elements show on black during load. `scratch:p-start.jpg`.
15. **Glowing root is dull, boulder has a stretched fin.** West
    reeds, quest 1 step "cut the root". `scratch:root-2.jpg`.
16. **The hunter hides the person you talk to.** Talk to Bess or
    Maren on desktop. The hunter's back covers the speaker.
    `scratch:talk-warden-strip.jpg`.

## 8. Best five things

1. **Stability and Continue.** Nothing crashed in hours of play.
   Continue put me back on the same spot and quest step.
2. **The menus.** The bag, journal, map with fog of war, settings,
   shop and workbench are clean and readable on all three screens.
   `media/review-r4i/12-shop-two-days.jpg`.
3. **The rides.** The Whisper Lift climbs through the canopy to the
   ring decks. The Glimmerdeep cart runs through brick and rock to
   crystal light. `media/review-r4i/11-whisper-lift.jpg`.
4. **Exploration that talks back.** Townsfolk give cache rumours,
   there are puzzles with written clues, and stock rotates daily.
   Bess pointed me to the Smuggler's Crate, and it was there.
5. **Light in the forest.** Fog, light shafts through the pines and
   warm lanterns at dusk. `media/review-r4i/01-title.jpg`.

## 9. What I could not judge, and why

- **Audio (M10).** The browser was headless and I heard nothing. The
  source has 24 procedural audio modules covering ambience, music,
  guns, creatures, doors, riding and places, but no sample files. I
  cannot say how it sounds.
- **Real phone performance and touch (P6 phone).** I used a desktop
  GPU with a phone viewport: 58.7 fps, 296 draw calls, 1.21 M
  triangles. Mouse clicks did not trigger the touch HUD buttons, so I
  could not test touch combat.
- **Two rides.** The canoe run and the Crag zip line were inactive on
  every save I had.
- **Three bosses.** I did not fight Ashmantle, the Tarnmother or the
  King.
- **Puzzle difficulty.** I read the answer in source before solving.
- **Side quests end to end.** The bot skips them, and I only saw
  their givers.
- **Other players.** The game is single player. "MMO" here means NPC
  hunters on the horn. I judged it on that.
