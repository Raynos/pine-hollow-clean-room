# Saves

How Pine Hollow keeps a hunter's journey between visits, and why a save can
never stand the hunter inside the world again.

## What is saved

One slot in localStorage, `ph.save.v2` (src/game/save.ts), version
`SAVE_VERSION = 2`:

- progress: level, xp, bags, coins, weapons and loadout, charms, quests and
  their steps, happenings, lore, finds and sights, mounts owned, beaten and
  respawning bosses, hobby and home state, the maps' fog, settings;
- the checkpoint: `safeLoc`, the last settlement checked in at (by id);
- the place: `at` (feet x, y, z and the camera's yaw) with `world`, the stamp
  of the world round it; and the journey: weapon in hand, a ride by id and
  seconds, the mount's place (with its own `world` stamp).

Preferences live in their own keys and are never touched by a save change:
`ph.hints`, `ph.hold`, `ph.input`, `ph.audio`. All keys start `ph.`: every
clean room shares the one showcase origin, and so one localStorage.

## The world stamp

`stampAt` (src/game/unstuck.ts, built on src/core/worldstamp.ts) hashes the
solid world round a spot: every fixed world collider within 4 m across and
from 1.5 m below to 3.5 m above (shape, size, place, mesh data), plus the
terrain height and the water sampled over the same square. Left out: the
hunter's capsule, the beasts', hinged doors' leaves and plugs
(`Physics.moving`).

The save writes the stamp of the spot it writes. On load the place is kept
only when the world round it stamps the same now. Otherwise the progress
loads and the place does not: Continue stands the hunter at the checkpoint.
The mount's place is handled the same way.

The stamp is local, not one hash of the whole world, because Pine Hollow
builds its realms on demand: the mines and the Heartwood's inside only when
needed, the surface after the first exit when a save Continues underground.
One "everything built at boot" stamp would differ with where the save was.
The world round the spot is built whenever the hunter can stand there.

The rule:

- Change the world (a remaster, a moved table, raised ground): nothing to
  bump. The stamp changes by itself, and saves made there drop their place.
- Change the save's schema: bump `SAVE_VERSION` (and the key if the old one
  must go) and either migrate or drop. A save of another version, or one
  that is not JSON, is dropped and its key removed. It is never half-loaded.

## Open ground, on save and on load

Open ground (`footing` in src/game/unstuck.ts):

- finite, inside the zone (|x|, |z| no more than 249) and above the kill
  floor;
- the body (the capsule above the 0.45 m step band) overlapping nothing in
  the world or props;
- a standable floor (no steeper than 50 degrees, not a roof) within a short
  drop;
- not under water (the forest's; the mines have none).

The save writes only open ground. `game.where` gives the hunter's spot when
it is open, else the last safe spot. `Game.snapshot` drops any place that is
not open.

Continue (`Director.resumePoint`) trusts a saved place only on a
settlement's safe ground, with a matching stamp, and then stands the hunter
on the nearest open ground (rings out to 10 m) that is still safe ground.
Otherwise it uses the checkpoint's own respawn. That spot too is checked,
and moved to open ground nearby if a remaster has set something on it.

Ids are validated where they are read: items, quests, weapons, mounts.

## Old saves

`LEGACY_KEYS` (`ph.save.v1`) are removed on every read or write of the slot,
before anything reads it. Every player, Jake's Safari included, starts once
from a clean slot, and Continue appears only for a v2 save.

## The unstuck facility

`Unstuck` (src/game/unstuck.ts) watches the hunter every frame of free play
on foot (main.ts) and moves them:

| Stuck state                                      | after  | to         |
|--------------------------------------------------|--------|------------|
| buried: body inside a solid, pushed or not       | 0.5 s  | open near  |
| wedged: pushing, no footing, not moving          | 0.6 s  | open near  |
| crease: no footing, travelled under 12 cm        | 1 s    | open near  |
| out of the zone, or under the kill floor         | at once| last safe  |
| falling with no floor anywhere below             | 1.2 s  | last safe  |
| head under water (held under)                    | 4 s    | dry near   |
| NaN or infinite position or speed                | at once| respawn    |

"Open near" is the nearest open ground (rings out to 10 m), else the last
safe spot, else the respawn: the last settlement, the same spot Continue
uses. The last safe spot is recorded only on open ground stood on squarely:
never sliding, swimming, in the air or buried.

The player's escape is Settings (the gear) > Journey > **Unstuck**. It moves
the hunter to open ground at least 1.5 m away. Pressed again within 8 s, or
with nothing open near, it sends them to the last settlement.

The controller's own fall-safe (`MOVE.killY`) still stands. A convex solid
the hunter is set into is mostly climbed out of by the controller's ground
probe. The watcher catches what it cannot.

## Tests

tests/worldsave.test.mjs, against the whole zone's collision world
(tests/gameworld.mjs):

- the stamp is deterministic, even across two builds;
- the hunter, a beast or a door swinging do not change it;
- it changes for a collider added, moved, resized or default-grouped near
  the spot;
- pre-fix and wrong-version saves are dropped and their keys removed;
- a stamped place is kept;
- a foreign stamp keeps the progress and drops the place and the mount;
- a place inside the Market Hall's table loads onto open ground;
- save() never writes a spot that is not open;
- every designed respawn and checkpoint is open ground (Continue, and a
  death from eight sides, at every settlement and boss arena);
- every stuck state above.

## Audit (2026-12-08)

- V1 pins before fa35d80 saved progress only. fa35d80, the last V1 pin, was
  the first to save the raw place (`at`, c6bf81b). The V2 pins added the
  mount's raw place (025d252). The key and version stayed `ph.save.v1` / 1
  throughout, with no world check.
- Settlement spots from those builds that today's Continue would still trust
  but that are buried or floorless in today's world, on a 1 m grid:
  - from fa35d80: 89 in the mines (Market Hall 57, Forge 30) and 5 at the
    lodge;
  - from 6a3fcd5 (V2's first pin): 55 in the Market Hall (its well and tables,
    632b0cd) and 1 forest spot.
- The Cinder Lookout's respawn stood the hunter inside the zipline's rail
  box. Fixed: a ride landing and an arena rim are used only where there is
  room to stand.
