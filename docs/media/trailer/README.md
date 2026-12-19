# The trailer

![Poster: the Heartpine from Elk Meadow](pine-hollow-trailer-30s-poster.jpg)

## Pine Hollow in 30 s

One tree stands over the whole forest, with an elven city in the crowns
around it and a dwarven hall under its roots. Ride a horse, an elk and a
zip line through all of it with a rifle in your hands, on the trail of
the Hollow King. Every shot is the game itself, cut to its own score.

## The files

| File                                 | What it is               | Size    |
|--------------------------------------|--------------------------|---------|
| `pine-hollow-trailer-30s.mp4`        | The master, 1080p, sound | 42.8 MB |
| `pine-hollow-trailer-30s-web.mp4`    | The same, for a website  | 23.0 MB |
| `pine-hollow-trailer-30s-loop.mp4`   | 720p, silent, no card    | 7.7 MB  |
| `pine-hollow-trailer-30s-poster.jpg` | Frame 0 of the master    | 0.4 MB  |

Watch [the master](pine-hollow-trailer-30s.mp4), [the web
copy](pine-hollow-trailer-30s-web.mp4) or [the
loop](pine-hollow-trailer-30s-loop.mp4). All are H.264 High at 30 fps.
The loop is the first 26 s, the shots before the title card, so it crops
cleanly on a tall screen.

- What: 18 shots and a card in three acts: the world, the play and the
  bosses, scene by scene in the table below.
- Where: every shot is a scene in `tools/media/trailer/shots.js`; the
  edit is `trailer-30` in `cuts.json`, the sound design
  `design-30.json`, the card `trailer.card` in `tools/media/adapter.js`.
  The storyboard and the checks are in [TRAILER-30.md](TRAILER-30.md).
- Why: a forest so tall it holds a city in its crowns and a hold under
  its roots (ZONE-DESCRIPTION.md; README.md "The bar").
- How: the HUD is off and every frame is recorded on a fixed clock. The
  sound is the game's own score, effects and forest, rendered offline,
  over a layer of booms, risers and hits. Staging is the same as the
  stills: the story is stepped to the right quest, foes are spawned, the
  hunter cannot die, lenses are held. In every ride and fight the hunter
  faces the lens or flanks it.

| Time   | Scene                                                  |
|--------|--------------------------------------------------------|
| 0 s    | The Heartpine from Elk Meadow, sun through it          |
| 2 s    | Up past Silverbough's ring deck, high in the crowns    |
| 3.5 s  | Market Hall under the roots                            |
| 5 s    | The amber Heartchamber                                 |
| 6.5 s  | Mossfall                                               |
| 8 s    | The lodge horse at the gallop                          |
| 9.5 s  | The Lever Rifle on wolves in Elk Meadow                |
| 11 s   | Down the zip line off the lookout                      |
| 12.5 s | The carbine on crawlers in Glimmerdeep                 |
| 14 s   | The Thunderbore on Unit Seven in the foundry           |
| 15 s   | The Alder Canoe down the river                         |
| 16 s   | Up the Whisper Lift                                    |
| 17 s   | The revolver on Greybark in the mist                   |
| 18.5 s | The elk onto a rope bridge at Silverbough              |
| 20 s   | Ashmantle charges her in the ring of stones            |
| 21.5 s | The Tarnmother lunges into the crossbow                |
| 23 s   | The Hollow King rears and slams the crown              |
| 24.5 s | The King charges; the Lever Rifle stops him            |
| 26 s   | Title card over Silverbough                            |

## Remaking it

One command, with `serve.mjs` running on a build ("Re-shooting it" in
`../README.md`):

```sh
node tools/media/shoot.mjs trailer
```

It records the shots and the card, renders the score, cuts, masters and
reviews, and replaces the four files here only when the review passes.
After a change to the edit or the sound alone, `trailer/make.mjs --from
<frames>` does the same from frames already recorded, in about a minute.
