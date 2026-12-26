# The polished 30 s trailer

`pine-hollow-trailer-30s.mp4`: 1920x1080, 30 fps, 30.0 s, about 11
Mbps, mastered to -14 LUFS. Landscape only. What ships beside it, and
how to remake it, is in [README.md](README.md). The edit is `trailer-30`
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
8. The Whisper Lift, the cage up the giants' trunks. `t30-lift`.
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
17. The Hollow King on the crown, on the Lever Rifle. `t30-king`,
    `t30-hero`.
18. Five weapons: lever rifle, carbine, Thunderbore, revolver,
    crossbow (the Starstring's draw hides her face, so it is out).
    Act two and three.
19. The ram of the mines: not in the cut (every forge and market take
    hid him behind a counter or crates).
20. The Glimmerdeep Line's cart: not in the cut (the tunnel reads as a
    flat dark frame).
21. Garrick Vane, the Taproot Engine and Stormcrest: not in the cut
    (no room: one boss a realm was kept).
22. The Stillwater lodge and dock, and the two short scenes on its
    shore: not in the cut (they need more than the 1.5 s a slot has;
    they are in `../clips/`).

Covered: 18 of 22, 82%.

## Storyboard (B21)

120 bpm, one beat 0.5 s; every cut lands on a whole beat (`grid`).
Every fight shot fires on a beat: `cadence` in `shots.js` presses the
trigger so the shot lands on the recorded frame the edit puts on a
beat, and each shot notes its shots and blows by frame (`BEATS`) for
the cues. `duo` is the fights' lens: it stands at the hunter's front
right and sets its own aim and width each frame so she and the foe
are both whole. `reacts` puts the spark on the foe's body and rocks it
with the game's own stagger. `cue` starts a foe's own attack on a frame.
`aimLine` holds her rifle on one line; `comesOn` brings a foe down it,
its legs at the speed it covers, and ends in a spring. `recoil` kicks
the rifle up in her hands, `topple` throws a killed wolf on its side,
`supple` blends a foe's poses, and `steadyCape` steps the cape once a
frame so it keeps up with her on the zip line. `holdTrees` keeps
every tree at one level of detail for the shot, and `calm` takes most of
the rise and fall out of a mount's gallop. All of it is capture only.
Between fights the canoe, the lift and the elk give the eye a rest
from the duels.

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
7. Beat 19, 9.5 s, `t30-wolves` (3). The Lever Rifle on a wolf: the shot
   on 19 checks its charge, it comes on and springs, the shot on 21
   drops it in the air. Lens front right. Rifle, growl; design hits.
8. Beat 22, 11.0 s, `t30-zipline` (3). Down the zip line, both hands
   on the bar. Lens leads at her front right. Zip attach, rope creak.
9. Beat 25, 12.5 s, `t30-crawlers` (3). The carbine on crawlers in
   Glimmerdeep, cut as one rears up near the lens; they do not spit
   here. Low push-in. Hiss, carbine on its own shots.
10. Beat 28, 14.0 s, `t30-unit7` (2). The Thunderbore rocks Unit
    Seven; the blast on the cut. Orbit to her front. Design hit.
11. Beat 30, 15.0 s, `t30-canoe` (2). The canoe down the river, she
    faces the lens. Lens leads. Paddle; whoosh.
12. Beat 32, 16.0 s, `t30-lift` (2). Up the Whisper Lift; the lens
    sinks past the cage and round it. Lift start; whoosh.
13. Beat 34, 17.0 s, `t30-greybark` (3). Greybark looms over her in the
    mist; the revolver on 34 and 36. Low push-in. Groan.
14. Beat 37, 18.5 s, `t30-elk` (3). The elk off a deck onto a rope
    bridge, screen right. Lens flanks. Hooves on wood; whoosh.

Act three, the bosses (beats 40-52, 20-26 s), music `boss`. Boom and
riser on 40.

15. Beat 40, 20.0 s, `t30-ashmantle` (3). From her front right, in the
    ring of stones: Ashmantle charges her and the Thunderbore stops him
    on 41. Roar.
16. Beat 43, 21.5 s, `t30-tarnmother` (3). Push-in as the Tarnmother
    lunges; the bolt on 44 stops her, she rears. Hiss, skitter.
17. Beat 46, 23.0 s, `t30-king` (3). The Hollow King alone, whole to the
    antlers: a low orbit as he rears and slams on 47. Boom, slam.
18. Beat 49, 24.5 s, `t30-hero` (3). The heroic shot: low at her front
    right, her head against open sky, the Lever Rifle held on him; the King
    charges into the frame and her one shot, on 51, stops him.

Card, beats 52-60, 26-30 s: the title screen's own lockup (gold small
caps "A forest of three realms", the serif name, the gold rule with
its diamond, the italic line "A boreal forest with a city in its
crowns") over a slow drift past Silverbough. No white flash. Victory
score, elven horn; design sting.

No supers: the pictures carry it.

## The bar (B1-B30)

Review: `review.mjs ... --card 26 --cuts ...` says "machine checks
pass": 30.00 s, 42.8 MB, 11.2 Mbps, -14.0 LUFS, true peak -1.8 dBTP, no
flat frames, no freezes, no silences, no repeated frames. Read against
sheets of the final video: each shot's start, middle and end, and the
frames round the fights' hits. Every world shot was also scanned frame
by frame for a model swap: none is left. Each of the 780 encoded frames
before the card was compared with its source: each is the right one.

| B   | Verdict | Why                                                    |
|-----|---------|--------------------------------------------------------|
| B1  | pass    | 1920x1080 30 fps yuv420p High, 30.00 s, faststart      |
| B2  | pass    | 11.2 Mbps, 42.8 MB (its own 45 MB cap in floors.json)  |
| B3  | pass    | -14.0 LUFS, -1.8 dBTP, no drop-out                     |
| B4  | pass    | opens on the Heartpine in sun shafts, no fade          |
| B5  | pass    | no flat frame; the cart cut, the card's flash gone     |
| B6  | pass    | no freeze; shots 1-2 s, the card 4 s                   |
| B7  | pass    | she faces the lens or flanks it; foes face her         |
| B8  | pass    | she rides or stands; no walk to slide                  |
| B9  | pass    | feet planted, seat kept; hands on the zip line's bar   |
| B10 | pass    | one subject each: a place, a ride, or her and a foe    |
| B11 | pass    | each hit sparks on the body; foes rock, the wolf falls |
| B12 | pass    | canvas only, no bars; telegraphs and hurt tint off     |
| B13 | pass    | no clipping; lenses moved off trunks and walls         |
| B14 | pass    | trees hold one level of detail; no seams or holes      |
| B15 | pass    | every frame has a subject                              |
| B16 | partial | the King has two shots: alone, then charging her       |
| B17 | pass    | every lens moves: crane, push, flank, lead, orbit      |
| B18 | pass    | thirds; her head on open sky at the end; King alone  |
| B19 | pass    | rides and fights flow left to right                    |
| B20 | partial | morning sun, mist, amber and crystal light; no night   |
| B21 | pass    | 5 world shots, riser into 8 s, 9 play, 4 boss shots    |
| B22 | pass    | cuts on whole beats; every shot fired on a beat        |
| B23 | pass    | shots enter mid-move; no shot runs past its action     |
| B24 | pass    | no supers                                              |
| B25 | pass    | the title screen's own lockup over the crown city      |
| B26 | pass    | 18 of 22 (82%): ram, cart, three bosses, lodge out     |
| B27 | partial | 16 places, 2 mounts, 3 rides, 5 weapons, 7 foes        |
| B28 | pass    | three bosses, all attacking; 4 LU over the opening     |
| B29 | pass    | explore, combat, boss, victory; sfx on picture         |
| B30 | pass    | booms on 4 big cuts, risers, whooshes, hits, a sting   |

What could not pass, and why:

- B16: the King is shot twice, alone as he slams, then charging her
  against the sun. The crown arena is the one place both fit.
- B20 and B27: the zone has one low morning sun and no night; the rain
  on the canoe is faint. The cut shows the light it has: sun
  shafts, the amber Heartchamber, Glimmerdeep's crystals, the mist.
- The Undertarn is a dark place; it is the dimmest shot in the cut.
- The ram and the Glimmerdeep cart are in the game but not in the cut.
