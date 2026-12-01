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
| `runner.js`           | In-page runner: stages items, steps time   |
| `adapter.template.js` | The game's verbs, to fill in               |
| `shots.template.js`   | Still list format and caption fields       |
| `clips.template.js`   | Clip list format: length and action        |
| `shoot.mjs`           | Shoots stills and clips into `docs/media`  |
| `readme.mjs`          | Writes section READMEs from the lists      |
| `serve.mjs`           | Serves `dist/`, stores trailer frames      |
| `check.mjs`           | Floors, links, formats, foreign names      |
| `floors.template.json`| Floors per section and the formats         |
| `media-readme.template.md` | The root `docs/media/README.md`       |

`trailer/`:

| File                  | What it does                               |
|-----------------------|--------------------------------------------|
| `capture.js`          | In-page canvas recorder, 30 fps            |
| `card.js`             | The title card, stepped frame by frame     |
| `shoot.mjs`           | Records shots and the card, `l` or `p`     |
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
- **Shoot in runs** of under 40 shots: `--view` shoots one view of a
  section (`shoot.mjs --view d zone/`).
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

## Gotchas

- **Wall-clock code** runs fast in stepped clips: anything on
  `setTimeout`, `setInterval`, `Date.now()` or `performance.now()`.
  `init.virtualNow: true` moves `performance.now()` and `Date.now()`
  onto the fixed clock; timers still run on the wall clock. Drive those
  from `act()` in frames, or say so in the caption.
- **A resolution governor** that lowers quality on slow frames will
  read stepped frames as slow. Turn it off from the adapter.
- **A hidden tab gets no animation frames.** `cdp.mjs` brings the page
  to the front and fakes focus; do not minimise the browser.
- **A service worker** can serve an old build. Build fresh, serve it
  on a new port, or bypass the worker.
- **Clips and shots share one scope** in the page: `clips.js` can use
  the helpers that `shots.js` defines.
