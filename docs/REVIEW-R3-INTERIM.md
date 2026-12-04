# Zone review, round 3 (interim, blind): Pine Hollow

> Written by: Claude (Opus 5.5, blind reviewer lane)

A blind review of the build at commit `3566c94`, made 2026-12-04, on
the 56 criteria of `REVIEW-R1.md` and its scale: 5 is a competent
hobby demo, 8 a polished shipped indie game, 10 the best in the genre.
I did not read the plan, look, perf, audio, remaster, bible or borrow
docs, `docs/media/v2/`, `NEXT.md` or the git log.

**One breach of blindness, stated plainly.** To pull the criterion
names out of `REVIEW-R1.md` I ran a grep for the bold criterion lines.
Those lines carry the merged score, so the R1 scores for G1 to U10
scrolled past in that output before I had played. I did not open the
R1 table or the R2 interim document until my 56 scores were written
to `E/r3i/scores-r3i.txt`. I scored from my own frames, but you should
know the R1 numbers were in front of me once.

## How it was played

- A reload-free Vite server on port 5600 (`PH_NOHMR=1 npx vite
  --bypass-lock`) and my own `agent-browser` sessions (`r3i-*-5600`).
  The worktree had no `node_modules`; `pnpm install --frozen-lockfile`
  fixed that. Desktop at 1440 x 900 first; phones by emulation at
  402 x 874 and 874 x 402 with `tier=phone&ui=portrait|landscape`.
- Fresh profile, title, New Journey. I walked the first quest by
  following the HUD route with the stick (`__ph.dbg`, `rig.yaw`), had
  the first fight with the Lodge Rifle at the pond, talked to Maren,
  opened every panel, bought and sold at Bess Carrow with real mouse
  clicks, reloaded and pressed Continue, and died once (forced by a
  damage call, to see the death flow).
- The walking play bot (`scripts/bot.sh`, `window.__walk=1`) from
  `?new` for 15 minutes in a second session, for pacing.
- Every realm by teleport to its named places, all five rides (zipline,
  cart, Whisper Lift, canoe, deep lift), the horse called with H and
  ridden at a gallop, two bosses fought (Garrick Vane at level 6, the
  Taproot Engine at level 13, both reached by finishing the earlier
  quest steps in code), the first hand-in, the hunter turntable for
  nine looks and two gaits, and eight creatures and the horse on the
  creature turntable. Every motion judgement is from frame strips
  (150 to 1600 ms apart).
- My fight script stands still, aims at the chest and fires; it never
  dodges or reloads by hand. Its losses say nothing about difficulty
  for a person; its frames say a lot about readability and the camera.
- Nothing was heard. Audio is judged from `src/audio/` only. Headless
  Chrome caps at 60 fps, so frame rate is not scored.

**Evidence paths.** `E/` is
`/private/tmp/claude-501/s/606086111466/scratchpad/`, outside the
repo. `E/r3i/` holds every frame and contact sheet (named by step:
`fight2.jpg` is the first-fight strip, `ride-cart_glimmer-5.jpg` frame
5 of the cart ride), the bot log `bot-walk15.log` and its sheet, and
the score file. `R/` is `docs/media/review-r3i/`, twelve downsized
frames kept in the repo.

## Score table

`R1` = the R1 merged score, `R2` = the R2 interim score, `R3` = this
review. `?` = not judged.

| Id  | R1 | R2 | R3 | One line                                         |
|-----|---:|---:|---:|--------------------------------------------------|
| G1  |  6 |  6 |  6 | Gold mist pinewood sells it; realms and folk lag |
| G2  |  5 |  5 |  5 | Ferns, bark, cabins; tiled mine boxes, bare decks|
| G3  |  7 |  6 |  6 | Forest shafts lovely; mines flat, heart unlit    |
| G4  |  4 |  6 |  5 | Roads framed; posts and trunks fill the camera   |
| G5  |  7 |  7 |  7 | Green wood, brick mine, deck canopy, amber heart |
| G6  |  6 |  5 |  6 | Smoke, casings, cones; stick rain, white flashes |
| W1  |  6 |  4 |  6 | Maren in 20 s, first wolves, hand-in at 2 min    |
| W2  |  7 |  7 |  7 | Four realms, five rides, 9 main quests, elites   |
| W3  |  7 |  6 |  6 | Varied steps; lines are short click-throughs     |
| W4  |  7 |  6 |  6 | Many kinds, camps, packs; crude models           |
| W5  |  6 |  4 |  5 | Telegraphed cones and adds; long sponge fights   |
| W6  |  6 |  6 |  6 | Camps, horn defences, board, lookout climb       |
| W7  |  6 |  5 |  6 | Five rides, horse, lore, vendors; no crafts      |
| W8  |  6 |  5 |  6 | Discovery XP, lore sets, fog map                 |
| W9  |  5 |  5 |  6 | Bot: a quest every 3-4 min, horn calls between   |
| W10 |  4 |  6 |  5 | Route under a bridge, roofs walkable, posts      |
| W11 |  6 |  6 |  6 | Horn waves with replies; fire 230 m underground  |
| W12 |  7 |  5 |  7 | Heartpine, stacked realms and rides are the hook |
| M1  |  3 |  6 |  5 | Named hunters roam and kill boars, horn chat     |
| M2  |  6 |  5 |  6 | Bands on entry, level on nameplates, 1-15        |
| M3  |  7 |  7 |  7 | Lodge hub, market hall, plaza, each with vendors |
| M4  |  6 |  6 |  7 | Talk, buy, sell, track, hand in, save all work   |
| M5  |  6 |  5 |  6 | Pelts, tonics, charms, guns; small shops         |
| M6  |  5 |  6 |  6 | Quest, fight, level, new gun in 2 minutes        |
| M7  |  4 |  5 |  5 | Iron sights, telegraphs; tiny targets, sponges   |
| M8  |  4 |  5 |  6 | Run, horse on H, gallop on G, five rides         |
| M9  |  6 |  5 |  5 | Pillars and trunks block view; talk cam poor     |
| M10 |  7 |  ? |  6 | Code only: place themes, synth SFX, surfaces     |
| M11 |  5 |  4 |  6 | Rain, horn events, world bosses, Continue works  |
| M12 |  6 |  5 |  6 | Yes for the woods and rides, not for the fights  |
| A1  |  4 |  5 |  5 | Hood and cloak read; plastic face, mitten hands  |
| A2  |  5 |  5 |  6 | Run and walk cycles read; flag cloak, ride poses |
| A3  |  6 |  5 |  6 | Bolt reload, casing, recoil; block-finger hands  |
| A4  |  4 |  4 |  4 | Stick-leg stag, ball owl, box robot, fur shells  |
| A5  |  5 |  5 |  5 | Wolf gallop good; bear rear stiff                |
| A6  |  3 |  4 |  4 | One body, one face, recoloured; dwarves shrunk   |
| A7  |  3 |  4 |  4 | Rounds, stand, a talking hand; no life           |
| A8  |  4 |  5 |  5 | Glossy toy horse that gallops; rides work        |
| U1  |  7 |  7 |  7 | Serif title over a moving misty wood             |
| U2  |  4 |  7 |  7 | Live title, named stages, tip line, about 6 s    |
| U3  |  5 |  6 |  7 | Lean; health only in a fight, small hotbar       |
| U4  |  ? |  7 |  6 | Good panels; landscape title over tracker        |
| U5  |  5 |  7 |  6 | Clean gold on dark; names over minimap, stacking |
| U6  |  6 |  7 |  6 | Route, dots, diamond; labels pile up in mines    |
| U7  |  6 |  8 |  7 | Painted map, realm tabs, fog, legend, zoom       |
| U8  |  7 |  6 |  6 | Clean bag and loadout; empty grid, no doll       |
| U9  |  7 |  7 |  7 | Tracker always right; journal shows rewards      |
| U10 |  4 |  6 |  6 | Clean shop, horn replies; plain talk box         |
| U11 |  4 |  6 |  6 | No dev chrome; hint stack, empty horn box        |
| P1  |  6 |  4 |  5 | Ball owl, bare amber sphere, cone props          |
| P2  |  5 |  5 |  6 | Specific writing, one UI style; toy props        |
| P3  |  5 |  4 |  5 | Tiled mine walls, flat decks, card foliage close |
| P4  |  3 |  6 |  6 | No falls; walk under bridges, horse indoors      |
| P5  |  6 |  7 |  8 | No page errors in any session, no crash          |
| P6  |  ? |  ? |  ? | Not measured; 94-345 calls, 0.11-1.7 M tris      |
| P7  |  7 |  4 |  6 | Bot clears 3 quests in 9 min; ride bug, overlaps |

## Group averages

`?` are left out of each average. "At 8+" counts R3 scores of 8 or
more.

| Group                  |   R1 |   R2 |   R3 | R3 at 8+ |
|------------------------|-----:|-----:|-----:|---------:|
| G Graphics             | 5.83 | 5.83 | 5.83 |    0 / 6 |
| W Zone, content, world | 6.08 | 5.42 | 6.00 |   0 / 12 |
| M Good and fun MMO     | 5.42 | 5.36 | 5.92 |   0 / 12 |
| A Animated, detailed   | 4.25 | 4.63 | 4.88 |    0 / 8 |
| U UI and HUD           | 5.50 | 6.73 | 6.45 |   0 / 11 |
| P Polished, no slop    | 5.33 | 5.00 | 6.00 |    1 / 6 |
| **Overall**            | 5.40 | 5.56 | 5.89 |   1 / 55 |

Distance to the bar: one criterion of 55 scored is at 8 (P5,
stability). Every group is 1.5 to 3.1 points short. UI is closest;
characters and creatures are furthest, as in both earlier rounds.

## Below 8: what I saw, and the smallest move

Each entry: what I saw, the frame, and the smallest change I think
would move it one point.

### G Graphics

- **G1 6.** The first frame after New Journey is a real forest: tall
  trunks, gold shafts, fern floor, a lantern post (`R/01-first-frame
  .jpg`). The mines are a tiled stone box (`R/08-mines.jpg`), the
  heartwood an orange sphere in a dark room (`R/09-heartwood.jpg`), and
  every person is the same mannequin. *Move:* bring the mine market and
  the Heart Chamber up to the forest's standard of light and dressing.
- **G2 5.** Forest ground cover and bark are dense and good; mine
  walls repeat one stone texture on flat boxes with lava drawn as flat
  orange strips; canopy decks are bare planks; the Crown is a flat disc
  with cone trees (`E/r3i/heart.jpg`). *Move:* break the mine walls
  with beams, carts, ore piles and a second wall material.
- **G3 6.** Low sun and fog in the forest are the best thing in the
  game. Underground the light is flat and even; the Undertarn is
  near-black with floating orbs. Headless, the adaptive resolution fell
  to 0.55 pixel ratio near the lodge and the image went soft.
  *Move:* one warm key light and a cool fill per mine hall.
- **G4 5.** The third-person camera keeps putting a porch post or a
  trunk in the middle of the frame: in dialogue with Maren
  (`R/02-dialogue-post.jpg`), after respawn (`E/r3i/death-3.jpg`), in
  the Garrick arena (`R/06-garrick-fight.jpg`), on the first walk
  (`E/r3i/run-strip.jpg`, frames 3-4). *Move:* fade or skip occluders
  between camera and hero instead of pulling in.
- **G5 7.** Four realms read at a glance. Forest sub-areas blur.
  *Move:* give Ashridge and the Eastern Woods their own tree mix and
  light tint.
- **G6 6.** Muzzle smoke, ejected casings, telegraph cones and arcs on
  the floor, embers at fires. Rain is thin straight white lines
  (`E/r3i/shop-1.jpg`); a hit turns the Taproot Engine into a flat
  white cut-out (`E/r3i/boss2.jpg`). *Move:* rain as soft streaks with
  splashes; a hit flash that tints, not whites out.

### W Zone, content, world

- **W1 6.** On foot (bot log), Maren at 0:19, the pond wolves at 0:25,
  the hand-in and a revolver at 2:00 (`mq1_tracks DONE t119`).
  The first fight happens at 30-50 m: wolves are specks behind iron
  sights (`R/05-first-fight.jpg`). Maren is half behind a post while she
  speaks. *Move:* bring the first wolf pack to 15 m and frame Maren.
- **W2 7.** Four realms, five rides, nine main quests, side quests, a
  hunting board, 27 lore pages, elites, three world bosses. *Move:* one
  more reason to stay in each realm after its quest.
- **W3 6.** Steps vary (go, talk, defend, cut, climb, kill boss) and
  the lines are specific ("Look, then shoot. In that order, if you
  can."). Dialogue is four to six one-line boxes with no choice.
  *Move:* one reply choice per quest-giver scene.
- **W4 6.** Wolves, boars, stags, bears, poachers, hounds, crawlers,
  bats, owls, automatons, wisps, sentinels. Up close they are crude
  (A4). *Move:* fix A4; the variety is there.
- **W5 5.** Garrick telegraphs with orange cones and arcs and calls
  adds; the bot's 15-minute walk died twice to him and left him at
  19 %. The Taproot Engine (15,000 hp) lost about a tenth of its bar
  in 90 s of carbine fire (`E/r3i/boss2.jpg`). Both arenas are plain:
  a deck under a roof and a dark stone box (`R/07-taproot-engine.jpg`).
  *Move:* halve boss health and add one moving hazard per arena.
- **W6 6.** Camps, horn defences with waves, bounties, the lookout
  climb with landings. All one template: stand and shoot. *Move:* a
  defend that asks you to move (carry, escort, close a gate).
- **W7 6.** Five rides that work and look right in strips, a horse,
  lore, shops. *Move:* one non-combat task per realm (fish at the
  Undertarn, a canopy climb).
- **W8 6.** Discovery toasts give XP; the fog map fills in; lore sets
  count up. I did not find a cache or a secret. *Move:* hidden caches
  off the roads with a real reward.
- **W9 6.** Walking bot: quest 1 done at 2:00, quest 2 at 5:30, quest 3
  at 8:54, at the lookout boss by 13:00, with horn calls about once a
  minute. One slow stretch on the boars (2:26 to 4:41). *Move:* trim
  the boar step.
- **W10 5.** The route line took my stick-driven hero under a bridge
  into the river (`E/r3i/fight1.jpg`); a teleport near the porch put
  the hero on the lodge roof, which is walkable (`E/r3i/handin-1.jpg`
  first take). Roads are otherwise clear. *Move:* block lodge roofs and
  keep the route on the deck.
- **W11 6.** Horn calls name a place, a timer and the hunters coming,
  with Mark it and Thanks buttons. They also fire while you are in the
  deep arena 222 m below: "Horn to the south, 100 m: Wolves at the
  Reed Turn" during the Engine fight (`E/r3i/boss2-1.jpg`). *Move:*
  suppress surface horns underground and in boss fights.
- **W12 7.** The Heartpine, the stacked realms and the rides are a
  real signature. *Move:* show the Heartpine from the first frame.

### M Good and fun MMO

- **M1 5.** Named hunters (Hesk Dunmore, Pell Garrow) roam, fight and
  kill boars before you get there; the horn panel reads like party
  chat. Townsfolk mostly stand. *Move:* two or three hunters who join
  your fight at a camp.
- **M2 6.** Zone bands on entry ("Ashridge, Levels 4-6") and levels on
  nameplates. Walking to the lookout flashed "The Hush, Levels 13-15"
  at level 5 on the road (`E/r3i/bot-walk15.jpg`). *Move:* colour
  names by level difference.
- **M3 7.** Hollow Lodge has the warden, huntmaster, quartermaster,
  board and fire; Brakkenhold and Silverbough have their own. *Move:*
  a lodge interior worth entering (bed, stash, trophies).
- **M4 7.** Talk, track, hand in, buy and sell (real clicks), save and
  Continue (same spot, level and step). *Move:* show a reward card on
  hand-in.
- **M5 6.** 17 silver after the first wolves, 464 after 13 minutes;
  tonics 20, guns 240-720. Six items per shop. *Move:* a weapon
  upgrade path at one vendor.
- **M6 6.** The loop turns quickly (a new gun at 2 minutes, level 5 at
  9). Bosses stall it. *Move:* W5.
- **M7 5.** Iron sights, recoil, a bolt reload, floating damage,
  telegraphs. Normal enemies are often specks at 40 m; the bot aimed
  into a pillar for half the Garrick fight (`R/06-garrick-fight.jpg`).
  *Move:* a hit-stop and a heavier hit reaction on every kill.
- **M8 6.** Run and sprint, H calls the horse, G steps the gait up to
  a gallop, the horse fords rivers (`E/r3i/mountall.jpg`). *Move:* stop
  the camera pushing into the hero beside trees.
- **M9 5.** Toggle sights fit a trackpad. Occluders (G4) and a
  dialogue camera that frames a wall, not the speaker. In portrait the
  camera went into the hero by a trunk (`E/r3i/phone-p.jpg`).
  *Move:* G4's occluder fade and a two-shot for dialogue.
- **M10 6, from code only.** A generative score with a theme per place
  and a resolving cadence after fights; synthesised gun, creature,
  door, riding and footstep sounds by surface; no recorded samples at
  all (`find public -name '*.ogg'` is empty). Pure synthesis often
  sounds thin; I could not hear it. *Move:* a few recorded ambience
  beds and gunshots layered under the synth.
- **M11 6.** Rain moves through, horn events, world bosses after the
  main quest, Continue resumes where you were. *Move:* a day and
  night cycle or a weekly board.
- **M12 6.** I would come back for the woods and the zipline, not for
  the fights or the people. *Move:* M7 and A6.

### A Animated and detailed

- **A1 5.** The hooded ranger reads from behind. The face is a smooth
  plastic template; first-person hands are mitten blocks
  (`E/r3i/crop-vm.jpg`). *Move:* real finger geometry on the view
  hands.
- **A2 6.** Walk and run strips show proper strides; the cloak swings
  as one stiff flap (`E/r3i/zoo-motion.jpg`); zipline hang and cart
  sit are right. *Move:* a two-segment cloak.
- **A3 6.** Bolt reload with a stripper clip, casing, recoil, smoke at
  the muzzle. *Move:* the A1 hands.
- **A4 4.** The stag is four sticks and antlers, the owl a ball with
  two blades, the automaton a box with a lamp, the bear a fur ball on
  pegs (`R/11-creatures.jpg`). *Move:* rebuild the owl and the stag,
  the two worst.
- **A5 5.** Wolf gallop extends and gathers well (`E/r3i/cmotion.jpg`);
  the bear attack is a small rear. *Move:* a lunge with weight for
  bear and boar.
- **A6 4.** Nine looks share one body, one tunic with crossed straps
  and one face; elves are blond humans, dwarves shorter humans; hair is
  a helmet with a ragged fringe and Edda's hair cuts through her hood
  (`R/10-faces.jpg`, `E/r3i/zoo-full.jpg`). *Move:* a dwarf and an elf
  body with their own proportions and clothes.
- **A7 4.** NPCs walk rounds, stand, and lift a hand while talking.
  *Move:* idles with props (hammer, ledger, pipe).
- **A8 5.** The horse is a glossy smooth toy with a saddle; it gallops
  convincingly. Rides are right in strips. *Move:* a matte coat and a
  mane that moves.

### U UI and HUD

- **U1 7.** Serif title over a moving misty wood with the lodge.
  *Move:* a clearer Continue / New Journey hierarchy and a settings
  entry.
- **U2 7.** Loading is the title itself: named stages ("Cutting the
  Brakkenhold galleries"), a tip, about 6 s. *Move:* a tip that
  changes with progress.
- **U3 7.** Lean: health shows in fights, a small hotbar, a tracker.
  *Move:* fold the horn panel into the chat area.
- **U4 6.** Portrait: clean HUD, bottom tab bar, panels fit
  (`E/r3i/phone-p.jpg`). Landscape: the zone title draws over the
  quest tracker ("Hollow Lodg" runs into "Stillwater Woods"), and an
  empty "HUNTERS' HORN" box sits on screen (`R/12-phone-landscape.jpg`).
  *Move:* fix those two.
- **U5 6.** Clean, consistent gold on dark. NPC name tags draw over
  the minimap (`R/03-label-on-minimap.jpg`); the horn panel covers
  world labels. *Move:* clip world labels out of the HUD corners.
- **U6 6.** Route line, quest diamond, dots. In the mines the place
  names pile on each other (`R/07-taproot-engine.jpg`). *Move:* hide
  minimap labels at that zoom.
- **U7 7.** Painted map, realm tabs, fog of discovery, legend, zoom,
  route (`E/r3i/panels.jpg`). Single-zone cap 8. *Move:* named roads.
- **U8 6.** Bag grid, loadout tab, stats; a 40-slot grid with two
  items, no character view. *Move:* a paper doll.
- **U9 7.** The tracker always names the next step; the journal shows
  step, giver and rewards. *Move:* a "next" hint when no main step is
  open.
- **U10 6.** Shop is clear (buy, sell, sell all, prices in red when too
  dear) but mostly empty space (`E/r3i/shop.jpg`); dialogue is a plain
  box. *Move:* item compare on hover.
- **U11 6.** No dev chrome. Hints arrive one at a time ("M map, J
  journal, I bag", "1 draw, Q put away", "X to dodge"); "X to dodge"
  came back in a later fight; the empty horn box (U4). *Move:* show
  each hint once.

### P Polished, no slop

- **P1 5.** Ball owl, the bare amber sphere in the Heart Chamber, cone
  trees on the Crown, box robots. *Move:* replace those four.
- **P2 6.** Writing is specific and consistent; one UI style
  throughout. Props and creatures still read as toys in a
  photo-textured wood. *Move:* A4.
- **P3 5.** Mine walls tile visibly, canopy foliage cards show flat
  cut-outs close up (`E/r3i/canopy.jpg`, archive frame), the camera
  sat inside a tent at the Highbough. *Move:* G2's mine pass.
- **P4 6.** No falls through the world in any run. The hero walks
  under bridges into rivers and onto the lodge roof; after teleports
  the horse came along into the lodge and mill interiors
  (`E/r3i/places.jpg`). *Move:* no mount indoors.
- **P6 ?.** Not measured (headless cap). Page counters: 94 to 345
  draw calls and 0.11 to 1.7 M triangles, the most at the forest
  start; adaptive pixel ratio fell to 0.55 near the lodge.
- **P7 6.** The bot clears three main quests in nine minutes on foot;
  the ride bug and the overlaps below are not done. *Move:* fix the
  broken list.

## Top ten gaps to an 8 in every group

Ordered by how many points they hold down across criteria.

1. **People all share one body and face** (A1, A6, A7, M1, M12, G1).
   Give dwarves, elves and humans their own bodies and faces.
2. **Creatures are primitives up close** (A4, A5, W4, P1, P2, G1).
   The owl, stag, bear and automaton most.
3. **Boss fights are long sponges in plain arenas** (W5, M6, M7, M12).
   Less health, one hazard each, a set-dressed arena.
4. **The camera is blocked by posts and trunks** (G4, M9, M8, W1).
   Fade occluders; two-shot the dialogue.
5. **Mines, canopy decks and the heartwood are bare** (G2, G3, P3,
   G1). Dress them to the forest's standard.
6. **Fights read poorly** (M7, W1, W6): specks at 40 m, a white-out
   hit flash, no hit-stop.
7. **HUD overlaps** (U4, U5, U6, U11): labels on the minimap, zone
   title on the tracker, empty horn box, mine label pile-up.
8. **World events ignore where you are** (W11, M1): horn calls and
   happenings fire 222 m underground in a boss fight.
9. **Shops and bag are thin** (M5, U8, U10): six items, a mostly
   empty grid, no doll, no compare.
10. **Audio is all synthesis, unheard** (M10). Layer a few recordings.

## Anything broken

1. **A green column grows out of the hero's head on underground
   rides.** Open `?all&lvl=12`, then in the console
   `__ph.director.startRide(__ph.director.rides.get('deep_lift_up'))`
   (or `'cart_glimmer'`), wait 3 s. A tall green-brown pole rises from
   the hero to the top of the screen; hiding `__ph.avatar.group` hides
   the pole, so it is part of the hero mesh, most likely the hood or
   cloak stretched (`R/04-ride-pole.jpg`,
   `E/r3i/ride-cart_glimmer-5.jpg`). Not seen on surface rides or when
   standing in the mines.
2. **NPC name tags draw over the minimap.** Die near the lodge (or
   stand on the porch with Maren behind you to the right): "Maren Holt,
   Warden of Hollow Lodge" is drawn across the minimap
   (`R/03-label-on-minimap.jpg`).
3. **Zone title over the quest tracker in phone landscape.** 874 x 402,
   `?tier=phone&ui=landscape`, any zone entry: "Stillwater Woods"
   overlaps the tracker text (`R/12-phone-landscape.jpg`).
4. **Empty "HUNTERS' HORN" box** on phone portrait and landscape at
   start, a title bar with no message (`E/r3i/phone-p.jpg`).
5. **Surface horn calls during an underground boss.** Reach the
   Taproot Engine step of `mq8_seed` and fight at `deep_arena`: "Horn
   to the south, 100 m: Wolves at the Reed Turn" and "Quest accepted:
   Wolves at the Reed Turn" arrive mid-fight, then "failed"
   (`E/r3i/boss2.jpg`).
6. **The lodge roof is a floor.** A teleport near Maren put the hero on
   the roof, standing (`E/r3i/handin-1.jpg`, first take). A player
   cannot teleport, but anything that lands on it (a respawn, a jump
   from the porch rail) will stand there.
7. **The mount follows into interiors.** With the horse out,
   `scripts/goto.js` `__go('mill','in')` puts horse and rider inside
   the mill; the camera ends up inside the horse
   (`E/r3i/places.jpg`). Found by teleport only.
8. **Dialogue camera behind a post.** Talk to Maren from the porch
   steps: the speaker is half hidden by the porch post for the whole
   scene (`R/02-dialogue-post.jpg`).

No page errors or console errors in any session.

## Best five

1. **The forest at walking height**: tall trunks, gold shafts through
   mist, dense ferns, lantern posts (`R/01-first-frame.jpg`).
2. **Pacing of the opening**: on foot, the first quest is done in two
   minutes with a fight, a story beat and a new gun; three quests by
   nine minutes.
3. **The rides**: zipline over the canopy, cart through crystal
   caverns, the Whisper Lift up the trees, a canoe down the river, all
   smooth in strips.
4. **The menus**: map, bag, journal, settings and shop share one gold
   on dark style, adapt to phones, and the settings explain the
   trackpad toggle in plain words.
5. **Stability**: about an hour of sessions in four browsers, five
   rides, two bosses, teleports across all realms, no page error and no crash.

## What I could not judge, and why

- **Sound (M10):** headless, nothing heard. Scored from code.
- **Frame rate (P6):** headless caps at 60 fps and adapts resolution;
  I report counters only.
- **Touch feel (U4):** emulation only, no real touch.
- **Combat feel (M7, A3):** my script never moves or dodges; I judged
  readability and feedback from frames, not difficulty.
- **A rare in the wild:** I met none. Rares roll per camp spawn and
  elites appear only for board and quest marks; none was up where I
  looked. The rare look was seen only on the turntable.
- **The late game:** I did not play the King, the world bosses or the
  ending; bosses were reached by finishing earlier steps in code.
- **The first death in a real fight:** forced with a damage call.
