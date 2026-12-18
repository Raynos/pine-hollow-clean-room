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
   rope bridges, seen from the forest floor and from the air.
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

Covered: 18 of 22, 82%.

## Storyboard (B21)

120 bpm, one beat 0.5 s; every cut lands on a whole beat (`grid`).
Every fight shot fires on a beat: `cadence` in `shots.js` presses the
trigger so the shot lands on the recorded frame the edit puts on a
beat, and each shot notes its shots and blows by frame (`BEATS`) for
the cues. The lens in every fight sits at the hunter's front right:
she faces it and the foe together, and the foe faces her.

Act one, the world (beats 0-16, 0-8 s), music `explore`:

1. Beat 0, 0.0 s, `t30-heartpine` (4). The Heartpine from Elk Meadow,
   sun through it. Crane up and tilt. No hero. Boom on frame 0.
2. Beat 4, 2.0 s, `t30-silverbough` (3). Up the trunk from the forest
   floor to the hub of the city in the crowns. Crane up. Elven horn.
3. Beat 7, 3.5 s, `t30-market` (3). Market Hall under the roots,
   stalls and lanterns. Push in. Dwarven bell.
4. Beat 10, 5.0 s, `t30-heartchamber` (3). The amber Heartchamber.
   Drift round. Discover chime.
5. Beat 13, 6.5 s, `t30-mossfall` (3). Mossfall in the sun shafts.
   Push in. Waterfall; the riser climbs into the hit.

Act two, the play (beats 16-40, 8-20 s), music `combat`. Boom on 16.

6. Beat 16, 8.0 s, `t30-horse` (3). The horse at the gallop. Lens
   flanks on her right, ahead; she rides screen right. Hooves, whinny.
7. Beat 19, 9.5 s, `t30-wolves` (3). The Lever Rifle on wolves; shots
   on beats 19 and 21. Lens front right. Rifle, growl; design hits.
8. Beat 22, 11.0 s, `t30-lift` (2). Up the Whisper Lift, she faces the
   lens. Crane up with the cage. Lift start; whoosh.
9. Beat 24, 12.0 s, `t30-zipline` (3). Down the zip line. Lens flanks
   below. Zip attach, rope creak; whoosh.
10. Beat 27, 13.5 s, `t30-elk` (3). The elk off a deck onto a rope
    bridge, screen right. Lens flanks. Hooves on wood; whoosh.
11. Beat 30, 15.0 s, `t30-canoe` (2). The canoe down the river, she
    faces the lens. Lens leads. Paddle; whoosh.
12. Beat 32, 16.0 s, `t30-crawlers` (3). The carbine on crawlers in
    Glimmerdeep. Lens front right. Hiss, carbine on its own shots.
13. Beat 35, 17.5 s, `t30-unit7` (2). The Thunderbore on Unit Seven;
    the blast on beat 36. Lens front right, profile. Design hit.
14. Beat 37, 18.5 s, `t30-greybark` (3). The revolver on Greybark in
    the mist; shots on 37 and 39. Profile, the treant whole. Groan.

Act three, the bosses (beats 40-52, 20-26 s), music `boss`. Boom and
riser on 40.

15. Beat 40, 20.0 s, `t30-ashmantle` (3). The Thunderbore on Ashmantle
    at the Stones; the blast on 41. Front right. Roar; design hit.
16. Beat 43, 21.5 s, `t30-tarnmother` (3). The crossbow on the
    Tarnmother; the bolt on 44. Profile. Hiss; design hit.
17. Beat 46, 23.0 s, `t30-king` (3). The Starstring on the Hollow King;
    the arrow on 47. Profile, the King whole. Design hit.
18. Beat 49, 24.5 s, `t30-hero` (3). The heroic shot: the long lens
    from past the King's flank, the hunter facing it and loosing the
    Starstring; arrows on 49 and 51. Design hits.

Card, beats 52-60, 26-30 s: the title screen's own lockup (gold small
caps "A forest of three realms", the serif name, the gold rule with
its diamond, the italic line "A boreal forest with a city in its
crowns") over a slow drift past Silverbough. No white flash. Victory
score, elven horn; design sting.

No supers: the pictures carry it.

## The bar (B1-B30)

Review: `review.mjs ... --card 26` says "machine checks pass": 30.00
s, 42.9 MB, 11.2 Mbps, -13.5 LUFS, true peak -2.1 dBTP, no flat frames,
no freezes, no silences. Read against the strips and a mid-shot sheet
after four rounds.

| B   | Verdict | Why                                                    |
|-----|---------|--------------------------------------------------------|
| B1  | pass    | 1920x1080 30 fps yuv420p High, 30.00 s, faststart      |
| B2  | pass    | 11.2 Mbps, 42.9 MB (its own 45 MB cap in floors.json)  |
| B3  | pass    | -13.5 LUFS, -2.1 dBTP, no drop-out                     |
| B4  | pass    | opens on the Heartpine in sun shafts, no fade          |
| B5  | pass    | no flat frame; the cart cut, the card's flash gone     |
| B6  | pass    | no freeze; shots 1-2 s, the card 4 s                   |
| B7  | pass    | in every hero shot she faces the lens or flanks it     |
| B8  | pass    | she rides or stands; no walk to slide                  |
| B9  | pass    | feet on ground, deck, saddle or canoe; weapon in hand  |
| B10 | pass    | one subject each: a place, a ride, or her and a foe    |
| B11 | pass    | every shot fired lands on a foe in frame               |
| B12 | pass    | canvas only, no bars; telegraphs and hurt tint off     |
| B13 | pass    | no clipping; lenses moved off trunks and walls         |
| B14 | pass    | no pop-in, seams or holes seen                         |
| B15 | pass    | every frame has a subject                              |
| B16 | partial | King and hero share the crown, from opposite sides     |
| B17 | pass    | every lens moves: crane, push, flank, lead, orbit      |
| B18 | pass    | hero on the left third, foe on the right               |
| B19 | pass    | rides and fights flow left to right; the lift rises    |
| B20 | partial | morning sun, mist, amber and crystal light; no night   |
| B21 | pass    | 5 world shots, riser into 8 s, 9 play, 4 bosses        |
| B22 | pass    | cuts on whole beats; every shot fired on a beat        |
| B23 | pass    | shots enter mid-move; no shot runs past its action     |
| B24 | pass    | no supers                                              |
| B25 | pass    | the title screen's own lockup over the crown city      |
| B26 | pass    | 18 of 22 (82%): ram, cart, three bosses, lodge out     |
| B27 | partial | 16 places, 2 mounts, 5 rides, 6 weapons, 7 foes        |
| B28 | pass    | act three is four bosses at 3 beats a cut              |
| B29 | pass    | explore, combat, boss, victory; sfx on picture         |
| B30 | pass    | booms at 0, 8, 20 s, risers, whooshes, hits, sting     |

What could not pass, and why:

- B16: the King is shot twice, once in profile and once from past his
  flank, the hunter facing the lens. The second is the heroic shot;
  the crown arena is the one place both fit.
- B20 and B27: the zone has one low morning sun and no night; rain
  was left out for the mist. The cut shows the light it has: sun
  shafts, the amber Heartchamber, Glimmerdeep's crystals, the mist.
- Market Hall and the Undertarn are dark places; they read, but they
  are the dimmest shots in the cut.
- The ram and the Glimmerdeep cart are in the game but not in the cut.
