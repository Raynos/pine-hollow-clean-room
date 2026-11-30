# Trailers

Two cuts, 30 s and 15 s, each in landscape (1920x1080) and portrait
(1080x1920), H.264 at 30 fps with sound. Every shot is the game itself
with the HUD off, recorded frame by frame on the fixed clock; the edit
is cut to a 120 bpm grid, and the sound is the game's own generative
score, effects and forest ambience rendered offline
(`tools/media/trailer/audio.ts`). The last five seconds are the title
card. Staging is the same as the stills: the story is stepped to the
right quest, foes are spawned, the hunter cannot die, cameras are held.

| File                                           | Length | Size      |
|------------------------------------------------|--------|-----------|
| [30 s, landscape](pine-hollow-30s.mp4)         | 30 s   | 1920x1080 |
| [30 s, portrait](pine-hollow-30s-portrait.mp4) | 30 s   | 1080x1920 |
| [15 s, landscape](pine-hollow-15s.mp4)         | 15 s   | 1920x1080 |
| [15 s, portrait](pine-hollow-15s-portrait.mp4) | 15 s   | 1080x1920 |

## The 30 s cut

![Poster, 30 s](pine-hollow-30s-poster.jpg)

Twelve scenes, then the card (the last five seconds):

| Time   | Scene                                                  |
|--------|--------------------------------------------------------|
| 0 s    | The South Track at dawn, the hunter walking into mist  |
| 3 s    | The Heartpine's trunk from Elk Meadow, lens drifting   |
| 5.5 s  | The Stillwater in the rain from Amber Shore            |
| 7.5 s  | Holt's Lever Rifle on hollowed wolves in Elk Meadow    |
| 10 s   | Up the Whisper Lift, the giants' trunks round the cage |
| 12.5 s | Running across Dawnward Bridge, Silverbough            |
| 14.5 s | The Alder Canoe down the river                         |
| 16.5 s | The Glimmerdeep Line's cart into the dark              |
| 18 s   | The carbine on cave crawlers in Glimmerdeep            |
| 19.5 s | A Greywood Treant walking down the Hushward Track      |
| 21.5 s | The Starstring at the Hollow King on the crown         |
| 23.5 s | The crown of the Heartpine, the lens circling          |
| 25 s   | Title card over the Stillwater                         |

The score follows the scenes (explore, combat, elven, dwarven, boss,
victory) with the forest, rain, canopy and cave beds under it, and
the game's own wolves, rifles, lift, horns, bells and the King's roar
on the cuts.

- What: the zone's three realms in the order a player meets them,
  from the South Track at dawn to the crown of the Heartpine.
- Where: every shot is a scene from `tools/media/trailer/shots.js`
  with its place; the edit is `tools/media/trailer/cuts.json`.
- Why: a forest so tall it holds a city in its crowns and a hold
  under its roots (ZONE-DESCRIPTION.md; README.md "The bar").

![Poster, 30 s portrait](pine-hollow-30s-portrait-poster.jpg)

## The 15 s cut

![Poster, 15 s](pine-hollow-15s-poster.jpg)

Seven scenes, then the same card: the South Track at dawn, the
Heartpine, the Lever Rifle on wolves, the Whisper Lift, the carbine in
Glimmerdeep, the Treant, and the Hollow King; the card from 10 s.

![Poster, 15 s portrait](pine-hollow-15s-portrait-poster.jpg)

## Re-cutting

See "Re-shooting it" in `../README.md`, step 4. The shots are
recorded once per aspect; `cuts.json` takes frames from each by beat,
so a re-cut needs no new recording.
