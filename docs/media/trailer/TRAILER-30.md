# The polished 30 s trailer

`pine-hollow-trailer-30s.mp4`: 1920x1080, 30 fps, 30.0 s, about 11
Mbps, mastered to -14 LUFS. Landscape only. The edit is `trailer-30`
in `tools/media/trailer/cuts.json`; its shots are the `t30-*` shots in
`tools/media/trailer/shots.js`; its sound-design layer is
`tools/media/trailer/design-30.json`, laid by `polish.mjs`. The bar it
is held to is the B1-B30 trailer bar (the table at the end).

## What Pine Hollow is proud of (B26)

Each line: the thing, where it is in the game, and the shot that shows
it (or why none does). Counted only when a stranger would name it from
the frame.

1. The Heartpine, the giant the whole zone grows round, from Elk
   Meadow with the sun through it. `t30-heartpine` (the cover).
2. Silverbough, the city in the crowns: the hub deck, its spokes and
   rope bridges, the lens climbing past it in the sun.
   `t30-silverbough`, the card.
3. The dwarven hold under the roots: Market Hall, its stalls, bunting
   and lanterns. `t30-market`.
4. The Heartchamber inside the Heartpine, the amber heart and its
   rings. `t30-heartchamber`.
5. Mossfall, the falls in the sun shafts. `t30-mossfall`.
6. The lodge horse at the gallop on the west track. `t30-horse`.
7. The elk of the crowns, ridden off a deck onto a rope bridge at
   Silverbough. `t30-elk`.
8. The Whisper Lift, the cage up the giants' trunks: not in the cut
   (she only stands in it, behind its rails).
9. The zip line off the lookout. `t30-zipline`.
10. The Alder Canoe down the river. `t30-canoe`.
11. Hollowed wolves in Elk Meadow, on Holt's Lever Rifle. `t30-wolves`.
12. Glimmerdeep's crystals and its crawlers, on the carbine.
    `t30-crawlers`.
13. Unit Seven, the foundry's automaton, on the Thunderbore.
    `t30-unit7`.
14. Greybark, the treant of the Hushward Track, in the mist, on the
    revolver. `t30-greybark`.
15. Ashmantle at the Listening Stones, on the Thunderbore.
    `t30-ashmantle`.
16. The Tarnmother in the Undertarn, on the crossbow. `t30-tarnmother`.
17. The Hollow King on the crown, on the Starstring. `t30-king`,
    `t30-hero`.
18. Six weapons, one a shot: lever rifle, carbine, Thunderbore,
    revolver, crossbow, Starstring. Act two and three.
19. The ram of the mines: not in the cut (every forge and market take
    hid him behind a counter or crates).
20. The Glimmerdeep Line's cart: not in the cut (the tunnel reads as a
    flat dark frame).
21. Garrick Vane, the Taproot Engine and Stormcrest: not in the cut
    (no room: one boss a realm was kept).
22. The Stillwater lodge and dock: not in the cut (hazy next to the
    falls; the falls were kept).

Covered: 17 of 22, 77%.

## Storyboard (B21)

120 bpm, one beat 0.5 s; every cut lands on a whole beat (`grid`).
Every fight shot fires on a beat: `cadence` in `shots.js` presses the
trigger so the shot lands on the recorded frame the edit puts on a
beat, and each shot notes its shots and blows by frame (`BEATS`) for
the cues. `duo` is the fights' lens: it stands at the hunter's front
right and sets its own aim and width each frame so she and the foe
are both whole. `reacts` puts the spark on the foe's body and rocks it
with the game's own stagger. Between fights the canoe and the elk give
the eye a rest from the duels.

Act one, the world (beats 0-16, 0-8 s), music `explore`:

1. Beat 0, 0.0 s, `t30-heartpine` (4). The Heartpine from Elk Meadow,
   sun through it. Crane up and tilt. No hero. Boom on frame 0.
2. Beat 4, 2.0 s, `t30-silverbough` (3). Up past the ring deck, its
   tents, stair and rope bridges. Crane up. Elven horn.
3. Beat 7, 3.5 s, `t30-market` (3). Market Hall under the roots,
   stalls and lanterns. Push in. Dwarven bell.
4. Beat 10, 5.0 s, `t30-heartchamber` (3). The amber Heartchamber.
   Drift round. Discover chime, two heartbeats.
5. Beat 13, 6.5 s, `t30-mossfall` (3). Mossfall in the sun shafts.
   Push in. Waterfall; the riser climbs into the hit.

Act two, the play (beats 16-40, 8-20 s), music `combat`. Boom on 16.

6. Beat 16, 8.0 s, `t30-horse` (3). The horse at the gallop. Lens
   flanks on her right, ahead; she rides screen right. Hooves, whinny.
7. Beat 19, 9.5 s, `t30-wolves` (3). The Lever Rifle on wolves; shots
   on beats 19 and 21. Lens front right. Rifle, growl; design hits.
8. Beat 22, 11.0 s, `t30-zipline` (3). Down the zip line, both hands
   on the bar. Lens leads at her front right. Zip attach, rope creak.
9. Beat 25, 12.5 s, `t30-crawlers` (3). The carbine on crawlers in
   Glimmerdeep. Low push-in. Hiss, carbine on its own shots.
10. Beat 28, 14.0 s, `t30-unit7` (3). The Thunderbore rocks Unit
    Seven; the blast on beat 29. Orbit to her front. Design hit.
11. Beat 31, 15.5 s, `t30-canoe` (3). The canoe down the river, she
    faces the lens. Lens leads. Paddle; whoosh.
12. Beat 34, 17.0 s, `t30-greybark` (3). The revolver staggers
    Greybark in the mist; shots on 34 and 36. Low push-in. Groan.
13. Beat 37, 18.5 s, `t30-elk` (3). The elk off a deck onto a rope
    bridge, screen right. Lens flanks. Hooves on wood; whoosh.

Act three, the bosses (beats 40-52, 20-26 s), music `boss`. Boom and
riser on 40.

14. Beat 40, 20.0 s, `t30-ashmantle` (3). The Thunderbore on Ashmantle
    at the Stones; the blast on 41, the bear rears. Orbit. Roar.
15. Beat 43, 21.5 s, `t30-tarnmother` (3). The crossbow on the
    Tarnmother, warm key and cold rim; the bolt on 44. Push-in. Hiss.
16. Beat 46, 23.0 s, `t30-king` (3). The Starstring on the Hollow King;
    the arrow on 47. Crane down, the King whole. Design hit.
17. Beat 49, 24.5 s, `t30-hero` (3). The heroic shot: low against the
    sun, orbiting in as she draws and looses; arrows on 49 and 51.

Card, beats 52-60, 26-30 s: the title screen's own lockup (gold small
caps "A forest of three realms", the serif name, the gold rule with
its diamond, the italic line "A boreal forest with a city in its
crowns") over a slow drift past Silverbough. No white flash. Victory
score, elven horn; design sting.

No supers: the pictures carry it.

## The bar (B1-B30)

Review: `review.mjs ... --card 26 --cuts ...` says "machine checks
pass": 30.00 s, 43.0 MB, 11.2 Mbps, -13.4 LUFS, true peak -2.0 dBTP, no
flat frames, no freezes, no silences. Read against a sheet of three
frames a shot and the frame of every hit checked.

| B   | Verdict | Why                                                    |
|-----|---------|--------------------------------------------------------|
| B1  | pass    | 1920x1080 30 fps yuv420p High, 30.00 s, faststart      |
| B2  | pass    | 11.2 Mbps, 43.0 MB (its own 45 MB cap in floors.json)  |
| B3  | pass    | -13.4 LUFS, -2.0 dBTP, no drop-out                     |
| B4  | pass    | opens on the Heartpine in sun shafts, no fade          |
| B5  | pass    | no flat frame; the cart cut, the card's flash gone     |
| B6  | pass    | no freeze; shots 1-2 s, the card 4 s                   |
| B7  | pass    | in every hero shot she faces the lens or flanks it     |
| B8  | pass    | she rides or stands; no walk to slide                  |
| B9  | pass    | feet planted, seat kept; hands on the zip line's bar   |
| B10 | pass    | one subject each: a place, a ride, or her and a foe    |
| B11 | pass    | each hit sparks on the body and the foe rocks          |
| B12 | pass    | canvas only, no bars; telegraphs and hurt tint off     |
| B13 | pass    | no clipping; lenses moved off trunks and walls         |
| B14 | pass    | no pop-in, seams or holes seen                         |
| B15 | pass    | every frame has a subject                              |
| B16 | partial | King and hero share the crown, cool shade then sun     |
| B17 | pass    | every lens moves: crane, push, flank, lead, orbit      |
| B18 | partial | hero left, foe right in all eight fights               |
| B19 | pass    | rides and fights flow left to right                    |
| B20 | partial | morning sun, mist, amber and crystal light; no night   |
| B21 | pass    | 5 world shots, riser into 8 s, 8 play, 4 boss shots    |
| B22 | pass    | cuts on whole beats; every shot fired on a beat        |
| B23 | pass    | shots enter mid-move; no shot runs past its action     |
| B24 | pass    | no supers                                              |
| B25 | pass    | the title screen's own lockup over the crown city      |
| B26 | partial | 17 of 22 (77%): lift, ram, cart, 3 bosses, lodge out   |
| B27 | partial | 15 places, 2 mounts, zip, canoe, 6 weapons, 7 foes      |
| B28 | pass    | act three is three bosses in four shots, loudest       |
| B29 | pass    | explore, combat, boss, victory; sfx on picture         |
| B30 | pass    | booms at 0, 8, 20, 23 s, risers, whooshes, hits, sting |

What could not pass, and why:

- B16: the King is shot twice, craned down on in cool shade, then low
  against the sun. The second is the heroic shot; the crown arena is
  the one place both fit.
- B18: the fights share one layout, hunter left and foe right. A
  mirrored Ashmantle was tried: darker, a stone bench over his feet.
- B26: the lift went, so the list is one short of the bar's 80%.
- B20 and B27: the zone has one low morning sun and no night; the rain
  on the canoe is faint. The cut shows the light it has: sun
  shafts, the amber Heartchamber, Glimmerdeep's crystals, the mist.
- Market Hall and the Undertarn are dark places; they read, but they
  are the dimmest shots in the cut.
- The lift, the ram and the Glimmerdeep cart are in the game but not
  in the cut.
