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
