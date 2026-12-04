# Solid ground in the realms

Lane N, step 2. The snag bot (`scripts/snagbot.js`) now walks every
route of the mines, the canopy and the Heartwood. It also sets the
hunter down at every ride's end, every door and every respawn point,
then checks that the hunter stands on ground and faces open way.

## How to run it

```sh
PH_PORT=58xx scripts/snag.sh out/snag                  # forest and realms
PH_PORT=58xx scripts/snag.sh out/snag '{"forest":false}' # realms only
node scripts/snagmap.mjs out/snag.json out/snag.png    # maps per realm
node --test tests/solid.test.mjs                       # node checks
```

Each route is walked both ways, at a run, by the real PlayerController.
The bot logs these events:

- `stuck`: no headway for a second.
- `slow`: under half speed for a while.
- `slide`, `pop`, `fall`: as on the forest floor.
- `off`: more than 3 m under the route, which means the hunter fell
  through or off.

Arrivals: the bot stands still for a second after each set-down. An
arrival passes when the hunter:

- is grounded and has dropped less than 0.6 m;
- is inside nothing;
- has 1.5 m of open way ahead at chest height;
- has floor 2 m ahead.

## Before and after

The before run used the code from before this lane (`1beb3b8`). The
after run is this branch.

| Realm     | Routes | Metres | Before             | After |
|-----------|-------:|-------:|--------------------|-------|
| Mines     |     32 |   3940 | 0 events           | 0     |
| Canopy    |    134 |   4623 | 2 stuck            | 0     |
| Heartwood |     14 |   1373 | 2 stuck, 1 slow    | 0     |
| Arrivals  |     35 |      - | 4 bad              | 0 bad |

The forest floor, the same run, for reference. The lines are random
cross-country walks, not paths.

| Forest       | Before | After |
|--------------|-------:|------:|
| Road events  |      0 |     0 |
| Lines stuck  |     99 |    95 |
| Lines slow   |     23 |    22 |
| Slide / fall | 88 / 47 | 88 / 47 |

Maps:

- Before: `docs/media/v2/stage3/snag-before-<realm>.png`
- After: `docs/media/v2/stage3/snag-after-<realm>.png`
- Reports: `snag-realms-before.json`, `snag-realms-after.json`

Dots on the maps are events. Squares are arrivals: green passes, red
fails.

## What was wrong, and the fix

All fixes are to colliders, footing or set-down rules. None changes the
drawn look, except the Heartwood landings, which sit 0.2 m lower.

1. **Canopy, ring of deck g2c, near (119, 149, 11): stuck.**
   - The aerie nest's collider was 8 wide boxes that stuck out 0.15 m
     past the drawn bowl. That left the ring walk a 0.74 m slot between
     the nest and the rail posts, for a 0.7 m capsule.
   - Fix: 16 staves on the bowl wall at knee height, all inside the
     drawn wall. The slot is now about 1 m wide.
   - File: `src/world/canopy.ts`, `dressAerie`.
2. **Heartwood, heart chamber: two stucks.**
   - The route ran from the ramp's head straight to the cradle, through
     the ramp's balcony rail. The rail runs from the ramp's head to the
     dais.
   - Fix: the route goes round the dais's north side, the way a player
     goes. File: `heartRoutes` in `src/world/heartwood.ts`.
3. **Heartwood, the crown climb, near (0.7, 168, -5): slow.**
   - Every helix landing stood 0.2 to 0.3 m over the head of its ramp.
     The landing is 20 overlapping strips, and their smooth union bulges
     over the strips' tops. Each ramp met its landing with a lip of
     about 0.22 m.
   - Fix: the strips sit 0.2 m lower (`LAND_SINK`), so the landing
     meets the ramp flush.
4. **Ride ends.** `cart_glimmer_back` (0.75 m drop), `zip_crag`
   (0.77 m drop) and `canoe_run` (in the river) all failed.
   - The rider was teleported to the ride's last point, up to 1.2 m
     over the floor. The canoe stops in the river, and its destination
     is on the river bed.
   - Fix: `src/game/landing.ts` `stepOff`, called from `main.ts`
     `onRideEnd` through a marked hook. It sets the rider down on the
     floor there. If that floor is wet or missing, it uses the ride's
     destination. If that is wet too, it uses the nearest dry, level
     floor round it.
5. **The Maw's outside door faced the pit,** 0.55 m from the hoist.
   - The door's yaw had a stray half turn. It now faces out of the
     gap. File: `src/world/sites3.ts`.
6. **The mines' well route** cut the corner over the well's lip on its
   way to the stair. It now goes by (31.6, 55.3). This changes the route
   data only.

There is no fast travel in the game yet, so the bot has none to check.

## Node checks

`tests/solid.test.mjs` builds each realm's colliders in node
(`tests/realmworld.mjs`) and walks every route:

- Every waypoint has floor under it: within 0.2 m on the canopy, 0.25 m
  in the mines (road ends on slopes), and 0.35 m in the Heartwood (the
  root hall's sap pool and the sap core's sill).
- Along every leg, sampled every 0.25 m:
  - there is no hole in the floor;
  - no step is higher than the capsule climbs (0.45 m);
  - on the canopy and in the Heartwood, there is no lip over 0.2 m.
    Before the `LAND_SINK` fix, this check failed on three landings.
- `stepOff`: on the floor at the ride's end, on a deck, on the bank
  beside a river, and at the destination when the end hangs in the air.

## For the lead

- **Mines, batroost tunnel, (-95.8, -104, -58):** a leg of the cart
  trestle stands on the walk. The bot steps round it, but it is in the
  middle of the tunnel.
- **Canopy, aerie nest on deck g2c:** the bowl's drawn base reaches
  9.5 m from the deck centre. That is past the deck rule that props
  stay inside rOut - 2. The ring walk passes with 1 m to spare.
- **Heartwood landings:** they now sit at their plan height, 0.2 m lower
  than before. Rails, lamps and roots placed at the plan height stand
  0.2 m taller over the landings than they did. Check that this reads
  right.
- **The Heartwood root tendrils** in the heart chamber have no
  colliders. The feet pass through them.
