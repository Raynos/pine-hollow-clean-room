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
  must go) and either migrate or drop. A save of an older version, or one
  that is not JSON, is dropped and its key removed. It is never half-loaded.
- A save of a NEWER version is left alone. Several builds share one origin,
  and an older build cached there must not eat a newer one's save: it is
  not loaded, not removed by a load, a reset or New game, never written
  over (`Save.save()` returns false), and Continue does not offer it.

## Open ground, on save and on load

Open ground (`footing` in src/game/unstuck.ts):

- finite, inside the zone (|x|, |z| no more than 249) and above the kill
  floor;
- the body (the capsule above the 0.45 m step band) overlapping nothing in
  the world or props;
- the feet in nothing: a ball of 0.2 m, 0.25 m over the feet, sits 5 cm
  inside the capsule, so touching a solid is a real sink (the land is left
  to the next test: on a steep hillside the ball would graze it);
- the feet no more than 0.3 m under the land (on the surface; the mines are
  under it by design). The land's height is `Physics.ground.height`
  (`Terrain.heightAt`), the collider's own surface to 0.1 mm; layout's
  smooth `groundHeight` strays up to 5.6 m from it and is not used here;
- not inside a solid Rapier sees only the skin of (`Physics.insideSolid`):
  Rapier 0.21's overlap tests and rays see a trimesh's surface, not its
  inside. Two such solids here:
  - a giant's root flare, an open tube with the land inside it. It is
    filled with convex hulls (one per face column and ring band of the
    drawn shell, 8 cm inside it, src/world/solidworld.ts `addGiant`), and
    the shell is a `volume`: ray-crossing parity (unstuck-shared.ts
    `insideMesh`) counts it. The shell stays the surface a body walks
    against, so the feel holds (tests/giantslide.test.mjs);
  - the Heartpine's bark, a hollow shell with the Heartwood inside. Its own
    test: inside the bark (heartpine.ts `insideBark`) and in the wood, not a
    hollow (heartwood.ts `heartRock`: the Heartwood's SDF, d >= 0, 1 m
    over the feet). The Heartwood's hollows stay open ground;
- a standable floor (no steeper than 50 degrees, not a roof) within a short
  drop;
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

## Every teleport goes through open ground

Every place the game puts the hunter goes through `Unstuck.settle`
(main.ts `placeHunter`): Continue, a respawn, a ride's end, a door's far
side, a dismount, the end of a mount's step down, every rescue. Put in a
solid, she stands on the nearest open ground she can reach from there (on
top of it, or beside it). A ride's own frames (scripted) are not settled;
its end is. A door into a realm not built yet is settled once it is.

Designed spots are tested at the exact height they are teleported to, not
"ground within N m": Continue at +0.1 m, a respawn at +0.2 m, a door at
+0.15 m, a ride's step-off at +0.05 m. A respawn needs room to 2.2 m over
its floor (the lift and the body), a ride landing or arena rim 2.1 m.

## Old saves

`LEGACY_KEYS` (`ph.save.v1`) are removed on every read or write of the slot,
before anything reads it. Every player, Jake's Safari included, starts once
from a clean slot, and Continue appears only for a v2 save.

## The unstuck facility

`Unstuck` (src/game/unstuck.ts) watches the hunter every frame of free play
on foot (main.ts; paused while mounted, riding, climbing or in a menu) and
moves them:

| Stuck state                                      | after  | to         |
|--------------------------------------------------|--------|------------|
| buried: body inside a solid, pushed or not       | 0.5 s  | open near  |
| wedged: pushing, no footing, not moving          | 0.6 s  | open near  |
| crease: no footing, travelled under 12 cm        | 1 s    | open near  |
| out of the zone, or under the kill floor         | at once| last safe  |
| falling with no floor anywhere below             | 1.2 s  | last safe  |
| head under water (held under)                    | 4 s    | dry near   |
| NaN or infinite position or speed                | at once| respawn    |
| trapped: going nowhere, pushed two ways (below)  | 1.5 s  | open near  |

"Open near" is the nearest open ground she can reach (rings out to 10 m,
then 20 m), else (wedged or in a crease) the open ground she last stood on,
else the last safe spot, else the respawn: the last settlement, the same
spot Continue uses. A second automatic rescue within 3 s skips the rings
(they did not hold). Never (0, 0, 0): with no respawn she stays put.

Reach: a rescue spot counts only if a body could walk there: nothing solid
on the straight line at the knees (0.6 m) and the chest (1.4 m), but the
solids she stands in and the land. A spot within 0.9 m needs no line (no
wall fits). So a rescue never crosses a wall, a closed door, a giant's
flare or the Heartpine's bark.

The last safe spot is open ground stood on squarely (never sliding,
swimming, in the air, buried or going nowhere) and then walked 0.5 m off
(a trap no test sees is never left, so never kept). Every teleport clears
it. The save writes where she stands only when it is open ground and she is
not going nowhere (`suspect`), else the last safe spot, else no place.

The no-progress watch (`NoProgressWatch`, src/game/unstuck-shared.ts, the
same file in every clean room) looks at no geometry. Pushed (or jumping)
1.5 s within 0.2 m, it tells a trap from a wall: a push held one way that
goes nowhere is dead; dead pushes 135 degrees apart (one way, then back), a
dead jump, the feet in a solid, or solid within 0.5 m every way round
(boxed) is a trap. One push into a wall, a fence, a beast or a corner
(dead pushes 90 degrees apart at most) never moves her.

The player's escape is Settings (the gear) > Journey > **Unstuck**. It moves
the hunter to open ground at least 1.5 m away that she can reach. Pressed
again within 8 s, or with nothing open near, it sends them to the last
settlement. Astride, it is never refused: she is off the animal at once
(`Mount.dropRider`; it waits where it stands) and then set on open ground,
even where the dismount itself refuses ("Find clear ground to dismount").

A mount's saved place in a realm not built yet (the horse on the surface,
on a deep Continue that builds the surface later) is judged when its realm
is built, and kept in every save until then; it used to be dropped on every
mines Continue.

The controller's own fall-safe (`MOVE.killY`) still stands. A convex solid
the hunter is set into is mostly climbed out of by the controller's ground
probe. The watcher catches what it cannot.

## Tests

Both against the zone's collision world as the game builds it
(tests/gameworld.mjs, in World.build's order; the surface through
src/world/solidworld.ts `placeSurfaceSolids`, the function World.colliders
calls, so the giants' flares, the scatter from the shipped models and the
Heartpine's bark and roots are in it).

tests/unstuck.test.mjs:

- no spot inside a giant's flare is open ground (the review: 8,635), no
  relocation or Unstuck press lands in one (448 and 586 did), the review's
  ten hunters set in one are out within a second and stay out;
- no Unstuck press beside the Heartpine lands in its bark (52 of 189 did),
  the review's hunters set in it are freed, every Heartwood door and line
  is open;
- the no-progress watch: a cage of thin posts no test sees is freed when
  the stick swings back, or by a dead jump under a lid; 10 s into a wall,
  a corner both ways, a jump at a wall: never moved; a going-nowhere spot
  is neither kept as safe nor saved;
- a rescue never crosses a wall; the last safe spot rules;
- Unstuck astride where the dismount refuses; a dismount, every ride and
  every door driven to its end; Continue and respawns at their exact
  heights, walked from;
- a deep Continue keeps the mount's place; a newer build's save is left
  alone; the land's height matches its collider.

tests/worldsave.test.mjs:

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
