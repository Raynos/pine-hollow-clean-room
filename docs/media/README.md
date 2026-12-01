# Pine Hollow media library

Pictures and short videos of the game as it is, organised so an agent
arriving cold can see what the game is, how it looks and plays, and why
it is built that way, before reading any code.

## The game in one paragraph

Pine Hollow is a single-player game that plays like one zone of an
MMO: a 500 x 500 x 500 m cube of tall, dense boreal forest with three
realms stacked in it. On the forest floor are the hunters, woodsmen and
rangers of Stillwater Woods, Ashridge and the grey Hush; high in the
crowns of the giant trees is Silverbough, an elven city of decks and
bridges; below the ground are Brakkenhold, the dwarves' halls and
mines, and a lost deep mine under them. At the centre stands the
Heartpine, one colossal tree with a dungeon inside it, rising from the
roots to a crown above everything. The hunter levels from 1 to 15
through a nine-quest main story, eight ranged weapons won along the
way, ten named legends and six bosses, and ends it by
beating the Hollow King on the crown. Lifts, carts, a canoe and a
zipline join the realms. It is phone first (portrait and landscape
touch HUDs) with a full desktop HUD, third person with first person
whenever a weapon is drawn, and built in TypeScript with three.js and
Rapier, no server. The brief is `README.md` and the zone spec is
`ZONE-DESCRIPTION.md` at the repo root.

## How it is organised

Each folder has a README that shows its pictures inline. Every caption
says what is in the frame, where it is in the game (a place,
coordinates, or how to reach it) and why it is like that, pointing at
the doc or code that holds the reason. Where something is weak, the
caption says so and starts "Weak:".

| Section                         | What is in it                         |
|---------------------------------|---------------------------------------|
| [zone/](zone/README.md)         | Every realm and named place           |
| [golden/](golden/README.md)     | Fixed golden frames, HUD off          |
| [hud/](hud/README.md)           | The HUD in three layouts; every panel |
| [combat/](combat/README.md)     | Weapons, creatures, legends, bosses   |
| [features/](features/README.md) | One showcase per system               |
| [clips/](clips/README.md)       | Gameplay videos, 10 s or less         |
| [trailer/](trailer/README.md)   | Two trailers, landscape and portrait  |

| Section   | Files                                        | Size    |
|-----------|----------------------------------------------|---------|
| zone/     | 47 stills, 141 takes                         | 15.2 MB |
| golden/   | 16 stills, 48 takes                          | 4.3 MB  |
| hud/      | 18 stills, 54 takes                          | 5.0 MB  |
| combat/   | 27 stills, 81 takes                          | 9.3 MB  |
| features/ | 20 stills, 60 takes                          | 5.5 MB  |
| clips/    | 17 videos with posters, silent               | 19 MB   |
| trailer/  | 4 trailers with sound, 4 posters             | 40 MB   |
| Total     | 128 stills (384 takes), 17 clips, 4 trailers | 98 MB   |

Every still is shot three times, once per layout with that layout's
own HUD: portrait, landscape and desktop (golden frames keep the HUD
off in all three). Each section README shows a still's three takes in
one row.

## What is not here yet

Shots that were staged, looked at, and dropped because the frame did
not show what the caption had to say. Each is a gap, not a hidden
picture:

- zone: the Heartpine from its own ring deck, Cinder Den, the
  Listening Stones in the rain, and the Market Hall as a zone still.
  In this dense forest the camera pulls in on its boom when it meets
  a trunk, and near boughs or walls filled these frames or the place
  was too dark to read. The Market Hall is in golden/ and features/
  instead; the Listening Stones are in combat/ behind Ashmantle.
- golden: Ashcloak Camp and the Listening Stones, for the same
  reason (the camp is in zone/ and combat/).
- features: rain in the crowns (the shower does not show against the
  sky from the decks) and a quest target (no marker or prompt was on
  screen when staged).
- clips have no sound: the kit records frames on the fixed clock. The
  trailers carry the game's own sound, rendered offline.
- There is no night, dusk or noon, and no melee: see below.

## Single-view shots

None. Every still has a portrait, a landscape and a desktop take.

## Below the floor

- `zone.night`: 0. The game has no clock: the sun stands at one low
  morning angle all day (SUN_DIR in src/core/gfx.ts), so there is no
  night, dusk or noon to shoot. The light varies by realm, by the
  dawn mist and by rain instead, and those are shot.
- `combat.melee`: 0. The game is ranged only: every weapon is a bow
  or a gun (src/game/data/weapons.ts) and there is no melee attack, so
  there are no melee or melee-skill stills. Every weapon is shot.

Every section is at or above its floor; the two lines above lower
parts the reference library has and this game does not.

## Hooks added

None. Everything is driven from the page through the game's own debug
handle (`window.__ph`, set in `src/main.ts`) and patched there by
`tools/media/adapter.js`; no game source was changed and no flag that
changes play was used:

- Ready: the adapter waits for `__ph` with its HUD and director, plus
  four frames.
- Camera holds: the game's own rig is held at a yaw, pitch and boom
  length, or a fixed lens is set after the rig runs each frame (a
  wrapper on the actor update, before the world draws).
- Weather: the game asks `?rain` twice a frame (the shower it wants,
  then whether to drop the dawn mist); the adapter answers that check
  per shot, so clear, dawn mist and rain are all reachable. Trailer
  shots with rain boot with the game's own `?rain`.
- Quality: there is no `?q`. The phone tier comes from
  `(pointer: coarse)`, which the kit reports on every view, and the
  dynamic resolution reads the fixed frame time, so it stays at full
  resolution.
- Wall clock: the hunter's breathing, swimming and paddling read
  `performance.now()` and legend respawns read `Date.now()`; the kit's
  virtual clock steps both with the frames, so clips run at true
  speed.
- Staging: the hunter cannot die (except in the death still), natural
  spawns and happenings are off unless a shot asks, and the story is
  stepped through the game's own quest log.

## How it was shot

The stills were shot from the production build of commit `8f0c51c`,
served locally, on 2026-12-01; the clips and trailers from commit
`132ff9f` on 2026-11-30. The game's code is the same at both: the
commits between them change only this library and its tools.

- **Stills** are shot three times, once per layout, each with that
  layout's own HUD: 402x874 portrait and 874x402 landscape (both
  rendered at device ratio 2 and scaled down), and 1440x900 desktop,
  JPEG quality 80. Golden frames keep the HUD off in all three. A
  lens that frames badly in one layout gets a per-view override in
  `tools/media/shots.js` (`p`, `l` and `d` keys); the caption's
  "where" says when a take differs.
- **Clips** are frame-stepped: the page runs on a fixed 60 Hz clock
  (`tools/media/init.js`), the shooter freezes the game every two
  simulation frames, takes a screenshot and thaws it, and ffmpeg
  assembles the frames at 30 fps (libx264, `+faststart`, no audio).
- **Trailers** are recorded the same way at 1920x1080 and 1080x1920
  with the HUD off, cut to a 120 bpm grid, and scored offline from the
  game's own audio code (`tools/media/trailer/audio.ts`).
- Every shot starts from a fresh save with the phone quality tier, a
  seeded RNG and natural spawns off. Most stage the scene directly:
  the story is stepped to the right quest, the hunter is teleported,
  the weather is set, enemies are spawned, the hunter cannot die and
  the camera is held. That is staging, not play: the frames show what
  a player would see at that moment, but the moment was set up by
  script.

## Re-shooting it

The scripts are in `tools/media/` (its `README.md` lists each file).

```sh
# 1. build a committed HEAD in a scratch copy, outside the repo
mkdir -p "$TMPDIR/media-build"
git archive HEAD | tar -x -C "$TMPDIR/media-build"
ln -s "$PWD/node_modules" "$TMPDIR/media-build/node_modules"
(cd "$TMPDIR/media-build" && npx vite build)
node tools/media/serve.mjs --dir "$TMPDIR/media-build/dist" \
  --out "$TMPDIR/media-frames" --port 5211 &

# 2. shoot (one agent-browser session, closed at the end)
node tools/media/shoot.mjs list            # every id
node tools/media/shoot.mjs zone/ hud/bag   # sections and/or ids
node tools/media/shoot.mjs --view d zone/  # one view of a section
node tools/media/shoot.mjs all             # everything

# 3. captions: edit shots.js / clips.js after looking, then
node tools/media/readme.mjs

# 4. trailers: record both aspects, the card, the sound, then cut
node tools/media/trailer/shoot.mjs l all
node tools/media/trailer/shoot.mjs p all
node tools/media/trailer/shoot.mjs l --frames "$TMPDIR/media-frames" card
node tools/media/trailer/shoot.mjs p --frames "$TMPDIR/media-frames" card
node tools/media/trailer/render.mjs
node tools/media/trailer/cut.mjs "$TMPDIR/media-frames" docs/media/trailer

# 5. check, then clean up
node tools/media/check.mjs
kill %1; rm -rf "$TMPDIR/media-build" "$TMPDIR/media-frames"
```

`trailer/render.mjs` starts a Vite dev server with its cache under
`node_modules/`; run it from the scratch copy to keep the repo's own
`node_modules` untouched.

Shoot at most about 40 takes in one run (about 13 stills in three
views): past that the browser has stalled on this machine; split a
long section into several runs.

Judge every picture before committing it: reject a black or loading
frame, a clipped hunter, debug overlays, or a frame that does not show
what its caption says.

Sizes: this folder is in git, so keep stills at their view's size
(JPEG q80), clips under about 3 MB each, trailers under 15 MB, and the
whole folder under 120 MB.
