# R4-C: towns with people in them

Lane R4-C answers review R4 interim (`docs/REVIEW-R4-INTERIM.md`): M1, M3,
A7, G2, W10, top gap 3 and broken items 3 and 8.

## 1. Census

`scripts/hub-census.mjs` runs the real frame loop on the bot clock
(`scripts/bot-clock.js`) for two game minutes per settlement, with the
player at the arrival point and the camera looking at the centre. It
samples once a game second.

- **near**: people within 40 m of the centre, distinct over the window,
  then the fewest and the mean per sample.
- **moved**: people who strayed more than 2 m from where first seen.
- **changed**: people whose activity changed (walk, or the activity or
  pose they stand in).
- **loop**: people out on a task loop per sample, fewest and mean. The
  old build has no loop state: there it counts walking, or standing
  1.5 m or more off where first seen.
- **walk**: mean people walking per sample.
- **seen**: people in the camera's view, with a clear line, from the
  arrival point.

The three hubs' centres and arrival points are fixed (the lodge's yard
fire, the hall's candle wheel, the plaza's middle); the smaller places
use the settlement's point and the first open spot 16 m out.

### Before (main at f32edcf)

| hub         | near | min/mean | moved | changed |  loop | walk | seen |
|-------------|------|----------|-------|---------|-------|------|------|
| lodge       |    5 |    3/3.3 |     5 |       3 | 0/2.3 |  1.2 |    3 |
| market      |    7 |      7/7 |     7 |       7 | 0/3.6 |  0.5 |    7 |
| plaza       |    5 |      5/5 |     5 |       5 | 0/2.6 |  0.4 |    5 |
| mill        |    1 |      1/1 |     0 |       0 |   0/0 |    0 |    0 |
| sawmill     |    2 |    1/1.6 |     2 |       2 | 0/0.9 |  0.3 |    2 |
| cabin       |    1 |      1/1 |     0 |       1 |   0/0 |    0 |    0 |
| camp1       |    4 |      1/2 |     4 |       2 | 0/1.4 |  0.4 |    3 |
| old_bridge  |    3 |    1/1.8 |     3 |       3 | 0/1.3 |  0.4 |    2 |
| liftbase    |    2 |    1/1.4 |     2 |       1 | 0/0.9 |  0.4 |    2 |
| forge       |    4 |      4/4 |     3 |       4 | 0/1.6 |  0.2 |    3 |
| cartstation |    2 |      2/2 |     2 |       2 | 0/1.1 |  0.2 |    2 |
| deeplift    |    1 |      1/1 |     1 |       1 | 0/0.5 |  0.1 |    0 |
| archive     |    1 |      1/1 |     1 |       1 | 0/0.5 |  0.1 |    1 |
| wardpost    |    1 |      1/1 |     1 |       1 | 0/0.5 |  0.1 |    1 |

What it says: every hub has moments with nobody on a task (loop min 0).
On average under one person in a hub is walking at any moment, so a
minute of frames shows people standing. The lodge holds three to five
people and the mill one, the miller, who never moves. The market's
people "move" by 3.3 m: the old station shuttle from a counter to one
spot beside it and back.

## 2. Eight people a hub, with days of their own

`src/game/life/hubs.ts` holds, per hub, its centre, arrival point,
spots (a fire, a store, a seat, a rail, a patch to sweep) and a plan per
person: two idles at home and a loop of stops. `town.ts` walks them:

- at home the two idles take turns every 7 to 12 s;
- a stop has a task pose and a facing; leaving a store they carry, and
  they walk to a sweep patch sweeping at 0.45 of a walk;
- a hub keeps `want` people out on their loops (lodge 5, hall 6,
  plaza 5) and at most `want + 2`;
- a player within 6 m of someone, or of their post, sends them back to
  the post briskly; there they face the player and wait. A player at
  their elbow away from the post (under 2.6 m) stops them where they are.

Every NPC now walks on a walk grid: the forest floor's (all its places),
or one per place in the mines and the crowns, baked from the floor's own
level. Settlements without a hub plan keep the game's own rounds, now
with two idles from the duty list.

13 new townsfolk (`townsfolk.ts`), each with a name and one line:

| hub    | who                                                         |
|--------|-------------------------------------------------------------|
| lodge  | Nell Bracken, Tobin Hale, Abel Thorn, Mira Quell, Pip Arden |
| market | Hobb Ironwheel, Ketta Ashbroom, Bolli Tinpot, Pella Quickstep|
| plaza  | Aelin Threadfall, Ondrel Wickleaf, Nym, Faelan Greybough    |

### After (this branch), three hubs

| hub    | near | min/mean | moved | changed |   loop | walk | seen |
|--------|------|----------|-------|---------|--------|------|------|
| lodge  |   10 |   8/8.3  |    10 |       8 |  5/6.5 |  2.7 |    7 |
| market |   11 |  11/11   |    11 |      11 |  6/7.4 |  4.1 |   11 |
| plaza  |    9 |   9/9    |     9 |       9 |  5/6.1 |  3.3 |    9 |

Loop here is `life.loopOf`: out on a task loop (away from home or on the
way). The lodge's near count includes the two or three hunters home at
its fire (section 3).

## 3. The lodge's hunters come home

`HOME_KEEP.lodge = [2, 3]` in `hunters.ts`. Between horn calls two or
three of the five lodge hunters rest at the yard fire, sit on its
benches or stand at the hunt board (`lodgeHunterSpots` in `hubs.ts`).
A home short of two calls the nearest free one home by the road; one
over three goes about its day, but only out of the player's sight.
A player within 60 m of the fire sees one of them answer a call, and
after the call every lodge hunter goes home, not to the nearest fire.

## 4. The Market Hall's middle: placement list

The list is `HALL_MIDDLE` in `src/game/life/hubs.ts`. Plain stand-ins
from the kit's own pieces stand there today (`hallMiddle` in
`src/world/mines.ts`), so the walk grid, the colliders and the people's
loops are real. Replace each stand-in with the real thing at the same
place and size. Keep each one solid: the loops are planned round it.

Floor level y = -58. Size is width by depth in metres, before the turn.

| kind      |    x |     z |  turn | size    | stand-in today            |
|-----------|------|-------|-------|---------|---------------------------|
| well      | 52.5 | -18.8 |     0 | 2.2x2.2 | stone curb, windlass      |
| table     | 80.5 | -23.5 |     0 | 2.4x2.6 | trestle, a bench each side|
| table     | 62.0 | -26.2 |  0.15 | 2.2x2.6 | trestle by the hearth     |
| cart      | 69.2 | -10.2 |   0.9 | 1.2x1.8 | the mine cart, laden      |
| store     | 72.5 | -24.5 |   0.4 | 2.4x1.8 | crates, casks, a sack     |
| store     | 56.6 | -16.6 |  -0.3 | 2.4x1.8 | crates, casks, a sack     |
| workbench | 71.5 | -20.8 |  1.57 | 1.9x0.8 | the kit's bench and lamp  |

All seven are solid. Each keeps off the ways through the hall (gate,
descent, thane, terrace), the 14 stalls and the pennant poles, on level
floor. `HALL_BUILT` in `mines.ts` records any piece left out and why;
the test "the Market Hall's middle stands as the placement list says"
fails if one is.

Who works there (stops in `HUBS.market.plans`):

- the well: the brewer fetches water to her table, the tinker and the
  runner stop by;
- the tables: the tinker sits to eat, the brewer serves, the old miner
  sits by the hearth;
- the cart: the porter and the cart-hand load it from both stores;
- the stores: the porter, the cart-hand, the ore factor, the fishwife and
  the lampwright fetch from them;
- the workbench: the tinker's own; the lampwright comes to talk.

## 5. Reach

The test "every person the game lets you talk to can be walked to"
walks a player's grid (steps of 0.45 m, as `CHARACTER.stepHeight`;
water is no wall, since the player wades) from each place's arrival
point to talk range (3.4 m, 3D) of all 42 speakers: 29 and 13 new.
All 42 are reached.

- Agnes Pell stood on the yard's edge over a 2 to 3 m drop to the
  river bank, so from the bank path she looked to stand on a mound.
  She now stands in the yard before the door (local -0.4, 6.6).
- Jory Fenn (old bridge) is reached only by wading the river: no road
  or bridge is on his bank. The test pins that he is the only one.
- Halvra Stonecask, on the thane's dais, is reached up its 0.35 m
  steps. A townsperson cannot climb those (their step is 0.3 m), so the
  thane's loop stays on the dais top.

## 6. Cost (after only; the before run was cut short)

`scripts/perf.sh` with hub cameras near (arrival) and far (60 m off).
Whole frame: calls (shadow calls), triangles, CPU median ms.

| camera   | desktop             | phone               |
|----------|---------------------|---------------------|
| first    | -                   | 285 (97) 1.01 M 8.8 |
| lodge-n  | 769 (444) 1.38 M 14.5 | 677 (379) 746 k 11.1 |
| lodge-f  | 316 (129) 1.23 M 10.0 | 274 (101) 717 k 8.6 |
| market-n | 447 (126) 567 k 5.3 | 354 (84) 478 k 4.1  |
| market-f | 380 (101) 528 k 4.1 | 302 (80) 417 k 3.8  |
| plaza-n  | 189 (62) 916 k 11.9 | 140 (42) 493 k 9.9  |
| plaza-f  | 196 (58) 988 k 13.6 | 149 (45) 576 k 9.7  |

Not inside budget: lodge-n (677 phone calls, 379 of them shadow) and
market-n (354) are over the 330-call ceiling. Each full-detail person
within 14 m draws in the main pass and both shadow cascades. Not yet
compared against main: the before run did not finish.

## 7. Old Durn's hat

It is not a hat, and not on Durn. Durn's figure is one skinned body
(top 1.37 m standing, 1.14 m sat), an empty skinned mesh and a ground
blob: nothing above his head. A ray through the "hat" in the talk
framing hits `hobby:node:ore` (src/game/hobby): the mining hobby's ore
rock on the hall floor at (44.3, -28), 7.8 m behind his post. In the
review's camera it lines up a head above him, and in the review's frame
it drew near black. Today it draws lit (frames durn-talk.jpg and
durn-shot.jpg in the scratchpad). No attachment number to change.

For the lead: keep hobby nodes off the line behind a speaker's post
(3 m clear of the post's back), and check the node's light in the
caves; it read black under the review's light.
