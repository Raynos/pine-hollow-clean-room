# Media kit

Tools that shoot a browser game's media library (`docs/media/`):
captioned stills, frame-stepped clips and a trailer. They also check the
library against its floors. The kit is the same for every game; one
file, `adapter.js`, knows the game.

It works for any game that takes its frame time from the
`requestAnimationFrame` timestamp. `init.js` replaces that clock with a
fixed 60 Hz one that can be frozen and stepped, so every shot is
repeatable and every clip is smooth, however busy the machine is.

## Using it in a game

1. Copy this folder, whole, to `tools/media/` in the game's repo.
   Copy repo-kit's `scripts/vite-tmp.mjs` and `scripts/vite-tmp.d.mts`
   to the game's `scripts/`, byte for byte, unless it has them:
   `trailer/vite.audio.config.ts` calls their `viteTmpRoot()`, which
   keeps Vite's temp files in the repo's `tmp/`.
2. Copy and fill in the templates. Delete each template once it is
   copied:
   - `adapter.template.js` to `adapter.js`: the game's verbs.
   - `shots.template.js` to `shots.js`: the stills, with captions.
   - `clips.template.js` to `clips.js`: the clips.
   - `floors.template.json` to `floors.json`: the floors and formats.
   - `trailer/shots.template.js` to `trailer/shots.js`.
   - `trailer/cuts.template.json` to `trailer/cuts.json`.
   - `trailer/design.template.json` to `trailer/design-30.json`.
   - `trailer/audio.template.ts` to `trailer/audio.ts`.
   - `media-readme.template.md` to `docs/media/README.md`.
3. Build HEAD in a scratch copy, serve it with `serve.mjs`, and shoot
   (see "Re-shooting it" in the README template).
4. Run `node tools/media/check.mjs` before every media commit.

Everything runs from the repo root, needs Node 22+, ffmpeg and ffprobe
on PATH, and `agent-browser`. Give every shoot its own browser session
(`MEDIA_SESSION=<name>`) and its own port, so two shoots never share a
browser.

## The files

| File                  | What it does                               |
|-----------------------|--------------------------------------------|
| `init.js`             | Fixed clock, seed, fresh save, fake touch  |
| `cdp.mjs`             | A small DevTools client on the session     |
| `pool.mjs`            | N browsers on one job queue, restarts      |
| `runner.js`           | In-page runner: stages items, steps time   |
| `adapter.template.js` | The game's verbs, to fill in               |
| `shots.template.js`   | Still list format and caption fields       |
| `clips.template.js`   | Clip list format: length and action        |
| `shoot.mjs`           | Shoots stills, clips and the trailer       |
| `bench.mjs`           | Phase timings per take, runs compared      |
| `readme.mjs`          | Writes section READMEs from the lists      |
| `serve.mjs`           | Serves `dist/`, stores trailer frames      |
| `check.mjs`           | Floors, links, formats, foreign names      |
| `qa.mjs`              | Flags bad takes, draws contact sheets      |
| `floors.template.json`| Floors per section and the formats         |
| `media-readme.template.md` | The root `docs/media/README.md`       |

`trailer/`:

| File                  | What it does                               |
|-----------------------|--------------------------------------------|
| `capture.js`          | In-page canvas recorder, 30 fps            |
| `card.js`             | The title card, stepped frame by frame     |
| `shoot.mjs`           | Records single shots by hand, `l` or `p`   |
| `jobs.mjs`            | Trailer shots as jobs for the pool         |
| `shots.template.js`   | Trailer shot list format                   |
| `cuts.template.json`  | The edit: shots, beats, music, cues        |
| `design.template.json`| The sound design: booms, hits, levels      |
| `edit.mjs`            | Works out takes, cut times, the card time  |
| `make.mjs`            | Frames to finished trailer, in one command |
| `audio.template.ts`   | Offline soundtrack from the game's audio   |
| `audio.html`          | The page `render.mjs` opens                |
| `vite.audio.config.ts`| Its own dev server for that page           |
| `render.mjs`          | Renders the edit's WAV                     |
| `titles.mjs`          | Draws an edit's `titles` lines as PNGs     |
| `cut.mjs`             | Cuts the picture, poster, contact sheet    |
| `polish.mjs`          | Sound-design layer and -14 LUFS master     |
| `levels.mjs`          | Quiet and loud passages, after `polish`    |
| `review.mjs`          | Machine checks and shot strips             |

An edit in `cuts.json` may carry `titles`: lines laid over the
footage, `{ at, beats, text, kicker?, place? }` in beats (`place` is
`middle`, `low` or `high`). `titles.mjs <frames dir>` draws each as a
transparent PNG in one browser, styled from the room's title screen
(restyle its CSS to match, as for `card.js`), and `cut.mjs` lays each
over its own frames with a short fade. `make.mjs` runs it before the
cut when the edit has titles; a room without them can leave the file
out.

## The trailer

A room has one trailer: 30 s, landscape, 1080p with sound. It ships as
four files, named by the edit's `file` in `cuts.json`:

| File                           | What                              |
|--------------------------------|-----------------------------------|
| `<name>-trailer-30s.mp4`       | The master, about 11 Mbps         |
| `<name>-trailer-30s-poster.jpg`| Its poster, the `poster` beat     |
| `<name>-trailer-30s-web.mp4`   | 1080p with sound, for a website   |
| `<name>-trailer-30s-loop.mp4`  | 720p, silent, stops at the card   |

One command makes it all, with `serve.mjs` running on a build:

```sh
AUDIO_PORT=5232 node tools/media/shoot.mjs --url http://127.0.0.1:5211 trailer
```

It records every shot and card the edit uses, landscape only, into
`serve.mjs`'s `--out`, then runs `trailer/make.mjs`: score, titles, cut,
sound design, levels, review, web copy, loop. The files reach
`docs/media/trailer/` only when the review passes and each is under its
cap; a red run exits 1 and changes nothing there. `shoot.mjs all` does
the same after the stills and clips. `--out tmp/try` sends the result to
`tmp/try/trailer` instead.

- **Change one shot:** `shoot.mjs trailer/<name>` records it and makes
  nothing; then `trailer/make.mjs --from <frames>` remakes the trailer
  in about a minute. The card is `trailer/card`, or
  `trailer/card-<variant>`. `shoot.mjs list` names them all.
- **Only the small copies:** `trailer/make.mjs --copies <master.mp4>`.
- **Look before you commit.** The review checks what a machine can: the
  format, black or frozen frames, shot lengths, loudness. Read its
  strips, in `tmp/trailer-make/review`, for the rest.
- **The room's own parts are data.** The edit is `cuts.json`, the sound
  design is `design-30.json` (its `lufs`, `scoreTrim` and `levels` are
  read by `make.mjs`), the shots are `shots.js`, the card is in
  `adapter.js` (`trailer.card` and `trailer.cardScene`, or a variant in
  `trailer.cards`) and the caps are `floors.json`. A room that draws
  something more keeps its own `cut.mjs`, `jobs.mjs` or `render.mjs`:
  `make.mjs` needs only their command lines.
- **The floors:** `trailers.files` in `floors.json` lists every video
  the trailer folder may hold, each with its `size`, `secs`, `audio`
  and `maxMB`. `check.mjs` fails a missing file, one that breaks its
  line, and any other video or poster left in the folder.

## Three views

Every still is shot three times: portrait (`-p`, 402x874), landscape
(`-l`, 874x402) and desktop (`-d`, 1440x900), each with that layout's
own HUD. `zone/market` is `market-p.jpg`, `market-l.jpg` and
`market-d.jpg`.

- **Fewer views** only with a reason: the shot carries
  `views: ['p']` and `single: '<reason>'`, and `docs/media/README.md`
  lists it under "Single-view shots" with the same reason. One view is
  `<name>.jpg`. `shoot.mjs` refuses a still that names fewer views
  without `single`, and `check.mjs` fails it.
- **Clips** keep their own `views`, portrait when they name none.
- **Lenses per view.** A lens framed for a tall phone can show the
  map's edge, or lose its subject, on a wide screen. Any lens object
  (a camera hold, a helper's options) may carry overrides under `p`,
  `l` and `d`, and a shot may carry `lens: { d: {...} }`; the runner
  resolves both for the view being shot (`M.lens`, `M.cam`), and
  `M.v` is that view. Fix a bad take with an override, never a pass.
- **One run shoots it all.** `shoot.mjs --workers N` (default 3) runs
  N browsers, sessions `<MEDIA_SESSION>-1..N`, on one queue of takes;
  `shoot.mjs all` also records and makes the trailer. `--view` still shoots one view of a section
  (`shoot.mjs --view d zone/`). Why 3: many lanes share one Mac, and
  Jake's load rule (2026-12-03) is a small pool, 3 browsers at most.
  On an idle machine the knee was 8: one game's 384 still takes took
  438 s at 4 workers, 237 s at 8, 180 s at 12 and 172 s at 16 (M5
  Max, 2026-12-03); past 8 the machine saturates, every take runs
  slower, and the game's wall-clock motion (grass, water) drifts
  further from a serial take. `bench.mjs` measures a room's own knee.
- **The README row:** `readme.mjs` writes a shot's takes on one line,
  linked `<img>` tags 180 px high (`--height`), portrait, landscape,
  desktop, so they show as one row; each links to its full-size file.

## Faster takes

A take is mostly staging: the game is loaded, then a still's setup
runs ~160 frames of the fixed 60 Hz clock, and the browser hands out
those frames no faster than the display (60 a second, 30 under
agent-browser's default cap). Two opt-ins cut that. Both are off
unless the room's `adapter.js` turns them on, and a room turns one on
only after the check below passes.

- **`sameStage: true`** (or `{ frames: n }`): a still is staged once,
  in its first view. For each other view `shoot.mjs` resizes the page
  and calls `MEDIA.reframe(v)`, which lays the HUD out for that view,
  resolves the camera hold for it again (per-view overrides, the
  shot's own `lens`), calls the adapter's `reframe(view, M)` if it has
  one, runs n real frames (default 4), calls `afterSetup` again and
  freezes. One page load for three takes; the second and third take
  ~0.2 s each, not a full take. The game runs those n frames, so a
  moving scene (a gallop, a swing) is n frames further on, and
  anything a frame brings up (a place banner, a toast) is cleared only
  if `afterSetup` clears it. n must cover any HUD part the game
  redraws only every few frames: a resize clears a canvas, and one
  game's minimap, redrawn every 3 frames, came out blank at n = 2.
  A game that caches state per view (one game's camera aspect, set by
  its lens shift only when the shift changes) needs the adapter's
  `reframe` hook to put that state where a fresh stage leaves it, or
  the takes differ.
  A shot is staged afresh per view, as before, when its setup depends
  on the view: it reads `M.v`, calls `M.lens` with something that
  differs per view, or reads the window's size or a media query
  (`innerWidth`, `visualViewport`, `devicePixelRatio`, `matchMedia`,
  ...) from `shots.js` or `clips.js`. The runner watches for these and
  the log says `<id>: staged per view (its setup reads M.lens)`. A
  shot whose setup depends on the view some other way (the adapter
  reads the window for it, a verb takes the view) must set
  `restage: true`. Clips and `loading` stills are always staged per
  view. Per-frame code (`each`, the hold's `pos(f)`, the adapter's
  `camera` and `pre`) is no tie: it runs again in the new view.
- **`fastPump: true`** (or `{ real: n }`): from the moment the game
  reports ready, `init.js` pumps staging frames back to back off a
  MessageChannel instead of waiting for the display. Frame N is the
  same game time either way; only the wall clock between frames
  shrinks, so staging drops from seconds to a few tenths. After every
  layout change (the view at start, a reframe, any `resize` event)
  the next n frames (default 3) are real ones, and so are the last
  frames before a still freezes itself, because a resize, the
  canvas's new size and the HUD's layout land only on a rendered
  frame. CSS animations are moved onto the fixed clock frame by frame,
  so a panel's fade is as far along as at 60 Hz, and a timer with a
  delay (`setTimeout(f, 4000)` hiding a banner) fires on the frame
  whose game time reaches it. What it cannot fix: work that takes wall
  time rather than game time (a fetch, an image decode, a
  `setTimeout(f, 0)` chain that builds the world a piece at a time)
  lands frames later, and if that work draws from `Math.random` the
  shot's random draws move too. The check below is what finds these.
  A shot that sets `fastPump: false` stages at the display's pace.

**The check before turning one on.** The game's wall-clock motion
(grass, water, a fight) means no two runs match byte for byte, so
compare against the spread of the kit without the option:

```sh
node tools/media/shoot.mjs --workers 1 --out tmp/media-a stills
node tools/media/shoot.mjs --workers 1 --out tmp/media-b stills
node tools/media/shoot.mjs --workers 1 --out tmp/media-same --same-stage stills
node tools/media/shoot.mjs --workers 1 --out tmp/media-fast --fast-pump stills
node tools/media/bench.mjs --diff tmp/media-a tmp/media-b tmp/media-same tmp/media-fast
```

`--diff` gives each folder's mean absolute pixel difference from the
first (p50, p90, max) and its worst takes. An option passes when its
max sits within the `a` against `b` spread and its worst takes look
the same by eye: open each pair side by side. A take that differs is a
bug of the option or of the game's staging, never noise to accept.
Fix it with `restage: true` (sameStage) or `fastPump: false` on the
shot, or an adapter `reframe` hook, and check again. Shoot with
`--bench <file>` to see the phases: a reframed take shows `reframe`
in place of `load` to `stage`.

Measured 2026-12-03 on two games, one browser at 30 fps, a third of
the stills: a take was 6.5-7.8 s (5-7 s of it staging). `fastPump`
made it 1.2-1.6 s; its takes matched on one game, and on the other
all but one shot's, where a HUD card was still up. `sameStage` made
the second and third views 0.2-0.3 s each, but both games' takes
differed (a camera that eases per view, a canvas HUD redrawn every
few frames, a gallop moved on), so neither game turns it on yet.

## The adapter

`runner.js` calls only the adapter; the shot lists get it as `A`, and
the runner as `M`. The functions:

- **`query(item, view)`** (node side): the URL query after `media`,
  usually the quality tier and any dev flag the handles need. Never a
  flag that changes play.
- **`views`**, **`init`**, **`inject`** (node side): the viewport sizes,
  the `init.js` options, and extra scene files to borrow staging from.
- **`ready(item)`**: the game is booted and its handles exist.
- **`freshStart(item, view, M)`**: tutorials seen, dev drawer hidden,
  no auto-follow or shake, play started.
- **`layout(view)`**: swap to portrait, landscape or desktop live.
- **`hour(h)`**, **`weather(kind)`**, **`settle()`**: pin the clock (or
  the mood) and the weather, then run the environment until it settles.
- **`camera(hold, snap)`**: hold the camera; called every frame.
- **`god(on)`**, **`place(x, z, yaw)`**, **`spawn(kind, x, z)`**,
  **`clear()`**: stage the hero and the enemies.
- **`openPanel(name)`**, **`closePanels()`**, **`hideClutter()`**: the
  HUD.
- **`trailer.canvas()`**, **`trailer.hud(on)`**, **`trailer.card`**,
  **`trailer.cardScene(M, A)`**, or **`trailer.cards`** (variants, each
  `{ html, css, hour, scene }`): the trailer.
- **`sameStage`**, **`fastPump`** (node side, optional): the faster
  takes, off unless the room turns them on (see "Faster takes").
- **`reframe(view, M)`** (optional, `sameStage` only): after a staged
  still is laid out for another view, put back any per-view state the
  game caches that a fresh stage in that view would have.

Prefer patching from the page to changing game source. Where a hook is
missing, add a small one behind a dev-only flag and list it under
"Hooks added" in `docs/media/README.md`.

## The checker

```sh
node tools/media/check.mjs [--root .] [--media docs/media] \
  [--tools tools/media] [--floors tools/media/floors.json] \
  [--allow-name <word>]... [--no-git] [--no-probe] [--quiet]
```

It exits 1 with a list of what is missing or wrong. It checks:

- the section floors: a still section's floor counts shots, and each
  view's floor counts that view's takes; the root README's headings and
  commit;
- that every still has its `-p`, `-l` and `-d` takes at the right
  sizes, or is `single` and listed under "Single-view shots" with the
  same reason, and that no old one-view file is left beside its takes;
- that every image and video link resolves;
- that stills are real JPEGs at the expected sizes;
- clip formats, and the trailer's files against `trailers.files`, using
  ffprobe;
- foreign names in files, file names and the media commits.

A floor is lowered only in `docs/media/README.md`, under "Below the
floor", one bullet per key with a reason:

```md
- `hud.l`: 0. The game has no landscape layout.
```

`--allow-name <word>` allows one listed word or id. Use it only when
the game's own name is on the checker's list.

## QA

`qa.mjs` looks at the takes so you don't have to open each one. Run
it after a shoot, from the repo root:

```sh
node tools/media/qa.mjs [zone/ ...] [--since <ref>] [--reshot zone]
```

It reads every still and clip in `docs/media` (never the trailer),
draws contact sheets and lists the flagged takes, each with its reason
and its sheet. Read the sheets, then open only the flagged takes. It
exits 1 on a hard flag. A whole library (about 400 takes and 20 clips)
takes under 10 s.

- **Hard flags:** a black, flat or loading frame (30% of it flat at
  the page's background colour from `index.html`, 60% of it one flat
  colour, or the same picture as a take named `loading` or `title`);
  a take or clip ffmpeg can't read; a black stretch of 0.5 s or more
  in a clip, or a clip that opens on a black frame; a hero wholly out
  of frame.
- **Soft flags:** one view far from the other two, the same picture as
  another shot's take, a blown-out frame, a frozen stretch of 3 s or
  more in a clip, and a poster that is not a frame of its clip.
- **Against git:** each take is compared with its version at
  `--since` (default `HEAD`). A take whose SSIM is below 0.75 is
  flagged: re-read its caption. Real re-shoots of the same shot score
  0.83 or more. A take that is byte for byte the old one, and older
  than the takes re-shot around it, is flagged stale. A section and
  view count as re-shot when most of their takes changed, or when you
  name them with `--reshot zone` or `--reshot zone/d`.
- **Sheets:** written to `tmp/media-qa/sheets/` when git ignores
  `tmp/`, otherwise to the OS temp folder (`--out` to choose), never
  into `docs/media`. A section of 40 takes or fewer gets one sheet,
  with each shot's views side by side. A bigger section gets a sheet
  per view (`zone-p-1.jpg`, ...). Each sheet is 1600 px wide and holds
  at most 40 thumbnails. A clip shows its poster and four frames.
  Flagged thumbnails get a red border (hard) or an amber one (soft)
  and the reason under them. `report.json` beside the sheets holds
  every number.
- **Hero sidecar** (optional): if the shooter records the adapter's
  `heroBox()` beside a take as `<take>.json`, for example
  `zone/market-p.json`, holding `{"hero": [x0, y0, x1, y1]}` in
  normalised coordinates (0,0 is top left and 1,1 bottom right), then
  a box wholly outside the frame (or `"hero": null`) is a hard flag
  and a box across an edge is a soft one. With no sidecar, the hero
  isn't checked.

## Gotchas

- **Wall-clock code** runs fast in stepped clips: anything on
  `setTimeout`, `setInterval`, `Date.now()` or `performance.now()`.
  `init.virtualNow: true` moves `performance.now()` and `Date.now()`
  onto the fixed clock; timers still run on the wall clock. Drive those
  from `act()` in frames, or say so in the caption.
- **A resolution governor** that lowers quality on slow frames will
  read stepped frames as slow. Turn it off from the adapter.
- **A browser frame-rate cap** (an init script the browser loads ahead
  of `init.js`, marked `window.__agentFpsCap`) holds back an early
  frame with `setTimeout`. An adapter that moves `setTimeout` onto the
  fixed clock must let that one timer through to the wall clock, or
  the page stops a few frames after the adapter patches it: the timer
  waits for a frame that waits for it (`adapter.js`, `capTimer`).
- **A hidden tab gets no animation frames.** `cdp.mjs` brings the page
  to the front and fakes focus; do not minimise the browser. So one
  browser shoots one take at a time, and `--workers` adds browsers,
  never tabs.
- **agent-browser closes an idle browser** after its `idleTimeout`
  (5 min in `~/.agent-browser/config.json`), counting CLI commands only.
  `pool.mjs` pings each session every minute; a shooter of your own
  that talks only CDP must do the same.
- **A service worker** can serve an old build. Build fresh, serve it
  on a new port, or bypass the worker.
- **Clips and shots share one scope** in the page: `clips.js` can use
  the helpers that `shots.js` defines.
