# Media kit

Tools that shoot a browser game's media library (`docs/media/`):
captioned stills, frame-stepped clips and trailers. They also check the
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
| `shoot.mjs`           | Records shots and the card, `l`, `p`, `lp` |
| `jobs.mjs`            | Trailer shots as jobs for the pool         |
| `shots.template.js`   | Trailer shot list format                   |
| `cuts.template.json`  | The edits: shots, beats, music, cues       |
| `audio.template.ts`   | Offline soundtrack from the game's audio   |
| `audio.html`          | The page `render.mjs` opens                |
| `vite.audio.config.ts`| Its own dev server for that page           |
| `render.mjs`          | Renders each edit's WAV                    |
| `cut.mjs`             | Cuts the trailers, posters, contact sheets |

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
- **One run shoots it all.** `shoot.mjs --workers N` (default 8) runs
  N browsers, sessions `<MEDIA_SESSION>-1..N`, on one queue of takes;
  `shoot.mjs all` also records the trailer, renders its sound and cuts
  it. `--view` still shoots one view of a section
  (`shoot.mjs --view d zone/`). Why 8: on one game (M5 Max, 2026-12-03)
  its 384 still takes took 438 s at 4 workers, 237 s at 8, 180 s at 12
  and 172 s at 16; past 8 the machine saturates, every take runs
  slower, and the game's wall-clock motion (grass, water) drifts
  further from a serial take. `bench.mjs` measures a room's own knee.
- **The README row:** `readme.mjs` writes a shot's takes on one line,
  linked `<img>` tags 180 px high (`--height`), portrait, landscape,
  desktop, so they show as one row; each links to its full-size file.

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
  **`trailer.cardScene(M, A)`**: the trailer.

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
- clip and trailer formats, using ffprobe;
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
