# Audio

Pine Hollow synthesizes music, ambience and effects with Web Audio.
For dialogue it streams individual MP3s from `public/voice/`. The code
for both lives in `src/audio/`.

## Spoken dialogue

The 374 clips produced with Sound cover main and side quest steps, hunt
turn-ins, weapon substitutions, all 80 player questions and responses,
72 matching NPC answers, 10 side quest offers, 44 greetings and 24
reports from six named hunters. The Voices slider starts at 100%.

Willem and Sorrel's quest steps have audio. Their eight optional replies,
six greetings and Sorrel's offer are text-only. Dynamic gear remarks,
trader chatter and other townsfolk also use text. A nearby work party
speaks over its own chat message only when the dialogue channel is free.
Quest dialogue can interrupt a work party, including a pending download.

Each clip matches a speaker and the exact words on screen. A script edit,
missing file or muted voice leaves the subtitles available. The next line
loads ahead, with a three-clip cache. A skip fades the current clip over
35 ms and invalidates late downloads. A completed performance advances
the conversation. During dialogue use Replay or P to hear the current
line again. At a choice, Replay returns to the preceding line without
selecting an answer. Run `node --test tests/speech.test.mjs` after script edits.

## Files

| file               | what it holds                                     |
|--------------------|---------------------------------------------------|
| `audio.ts`         | the engine: buses, spaces, mix, `play`, `watch`   |
| `speech.ts`        | dialogue takes, playback, jaw motion, voice cues  |
| `dsp.ts`           | synthesis helpers (noise, osc, modal, voice ...)  |
| `types.ts`         | every id, grouped; creature and role lists        |
| `sfx-guns.ts`      | guns (four layers), rifle bolt and clip, impacts  |
| `sfx-feedback.ts`  | hit confirm, crit, kill, armour, hurt, heartbeat  |
| `sfx-creatures.ts` | creature voices, wind-up cues, attack effects     |
| `sfx-combat.ts`    | bow, crossbow, reloads, player movement           |
| `sfx-world.ts`     | old creature calls, world, rides, UI              |
| `combat.ts`        | listens to the fight and plays it (see below)     |
| `music.ts`         | the generative score, themes by place             |
| `place.ts`         | which calm theme belongs to where you stand       |
| `ambience.ts`      | ambience beds per space, weather layers           |
| `loops.ts`         | positioned loops (river, rides, forge ...)        |
| `measure.ts`       | the offline measuring page (`measure.html`)       |
| `demo.ts`          | the audition page (`demo.html`)                   |

## The signal path

```
voices -> [distance low-pass, panner] -> sfx bus ---------------+
       -> reverb send (space IR) and echo send (slap-backs) ----+
recorded dialogue -> speech bus --------------------------------+-> pre
ambience beds -> amb bus -> cue dip -> duck -> dialogue dip -----+
score -> music bus -> cue dip -> duck -> dialogue dip ----------+
pre -> glue compressor -> peak limiter -> soft clipper -> master
```

- The space (forest, canopy, cave, hall, interior) sets the reverb,
  the echo and the gun tails. `realmenv.ts` sets it per realm.
- Positioned sounds are low-passed with distance. Sounds flagged `far`
  (guns, slams) also arrive late: distance / 343 m/s. Their reverb and
  echo fall off at half the rate of the dry sound, so far sounds are
  wetter as well as quieter.
- `duck`: a loud sound briefly pulls music and ambience down.
- `cue`: a wind-up cue holds music and ambience down for its whole
  length, is never stolen by the voice limit, and carries further
  (`ref`: the distance under which it plays at full level).
- The master ends in a soft clipper, so no peak passes -1 dBFS.

## Who plays what

The game calls `audio.play(id, { pos, volume, pitch, delay, len })`
for one-shots and `audio.watch(dt, enemies, hp, maxHp)` once a frame
(in `main.ts`). The first `watch` starts `combat.ts`, which listens to
the game bus and plays:

| bus event     | sounds                                              |
|---------------|-----------------------------------------------------|
| `enemyHit`    | impact by surface, `impact_crit` on a weak point,   |
|               | then `hit_confirm` / `hit_crit` / `hit_kill` /      |
|               | `hit_armor`; sometimes `<creature>_hurt`            |
| `enemyKilled` | `<creature>_death` and a soft dissolve              |
| `enemyAlert`  | `<creature>_alert`; a pack: `wolf_pack_howl`        |
| `enemyAttack` | `<creature>_attack` and the effect of the attack    |
| `playerHurt`  | `hurt_heavy` when the hit is a fifth of max health  |

From the enemy list each frame it plays the wind-up cue when an attack
telegraph starts, idle voices near you, and the heartbeat under 35%
health; and it reports the threat the music reads.

`main.ts` still plays `hurt` on every hit taken (the light layer).

## Ids for the combat lane

Not positioned (they are the player's own confirmation):

| id            | when                                                |
|---------------|-----------------------------------------------------|
| `hit_confirm` | a shot lands on a body: a short dry tick            |
| `hit_crit`    | a weak-point hit: tick and a bright rising ping     |
| `hit_kill`    | the shot that kills: a deep thock and an open fifth |
| `hit_armor`   | the shot did nothing: a dull falling tunk, no tick  |
| `hurt`        | the player is hit (light, every hit)                |
| `hurt_heavy`  | a heavy hit, layered on `hurt`                      |
| `heartbeat`   | one lub-dub; `watch` repeats it under 35% health    |
| `dodge`       | a dodge: whoosh, cloth, a foot scuff                |

`dodge` waits for a bus event: none is in `GameEvents`
(`src/game/types.ts`) yet. When the fight lane adds one (`dodge`),
subscribe to it in `src/audio/combat.ts` and play `dodge`.

Positioned (pass `pos`):

| id                 | when                                           |
|--------------------|------------------------------------------------|
| `windup_melee`     | melee, lunge: rising hiss, one snap at the end |
| `windup_charge`    | charge, dive: pawing beats that speed up       |
| `windup_ranged`    | shot, burst, lob, beam: climbing whistle, lock |
| `windup_slam`      | slam, nova, summon: low swell, strain, whump   |
| `<creature>_<role>`| creature voice; roles: idle alert attack hurt  |
|                    | death                                          |
| `claw_swipe`       | a melee attack passes                          |
| `charge_rush`      | a charge thunders past                         |
| `slam_impact`      | a slam lands                                   |
| `wolf_pack_howl`   | a pack has noticed the player                  |
| `impact_crit`      | over the surface impact on a weak point        |
| `bullet_hit_*`     | flesh, bark, wood, stone, metal, dirt, water,  |
|                    | spirit                                         |

Wind-up cues take `len`: the seconds until the attack lands. The cue
is stretched so its accent falls at that moment. Pass a `pitch` for
the creature's size (`creaturePitch` in `sfx-creatures.ts`).

Creatures: wolf, boar, bear, stag, human, crawler, bat, owl,
automaton, sentinel, wisp, treant, engine, king (the `Archetype` list;
a test keeps the two lists equal).

## The weapons

Each shot is four layers (`shot()` in `sfx-guns.ts`): the transient
(a 1 ms edge and a short high crack), the body (a dropping thump, a
knock small speakers can play, a sub), the mechanism (each weapon's
own), and the space (a tail and slap-backs that differ in forest,
canopy, cave, hall and interior).

The Lodge Rifle has its own ids:

| id                   | played                  | parts                |
|----------------------|-------------------------|----------------------|
| `rifle_fire`         | the shot                | deep, short crack    |
| `rifle_bolt`         | 0.22 s after the shot   | lift, pull (the case |
|                      |                         | rings out), push,    |
|                      |                         | lock: in 0.8 s       |
| `rifle_reload_open`  | reload start            | bolt open, clip into |
|                      |                         | the guides, rounds   |
|                      |                         | pressed down         |
| `rifle_reload_close` | 55% into the reload     | clip out, bolt home, |
|                      |                         | lock                 |

The bolt and reload timings follow the rifle's view-model animation
in `src/game/viewmodels.ts` (bolt cycle and 1.9 s reload).

`shotgun_fire` and `shotgun_pump` exist for a shotgun the game does
not have yet.

## Riding

`src/audio/riding.ts` and `sfx-riding.ts`. Each hoof strike found by
`src/game/mounthooves.ts` calls `hoofFall(tag, speed, pos, rear)`: one
sound per strike, at the hoof, `hoof_<gait>_<ground>`:

| part   | values                                                    |
|--------|-----------------------------------------------------------|
| gait   | walk, trot, gallop (from speed and the mount's speeds)    |
| ground | ground, wood, stone (and metal), water (by water height)  |

Strikes that land within 40 ms of each other (a trot's diagonal pair,
the middle beat of a gallop) are played as one heavier fall, so a trot
is two beats and a gallop three. Every fall is varied in pitch (about
8%) and level (about 2 dB); hind hooves land a little heavier at speed,
and a gallop strike carries a low drop of the body.

`riding.update(dt, mount)` (in `main.ts`, once a frame) reads the mount:

| when                          | sound                                  |
|-------------------------------|----------------------------------------|
| the hunter calls              | `mount_whistle`, then `horse_whinny`   |
|                               | from the horse 0.6 to 0.9 s later      |
| the horse arrives             | `horse_snort`                          |
| mounting, dismounting         | `tack_creak` (twice when mounting)     |
| a hard turn while ridden      | `tack_creak`, at most every 1.2 s      |
| standing                      | `horse_breath` or `horse_snort` every  |
|                               | 3.5 to 6 s; after a gallop, harder and |
|                               | every 1.3 to 1.9 s until it recovers   |
| the rider is thrown           | `horse_whinny`, higher (spooked)       |

## Doors

`src/world/hinges.ts` calls `doorSwing(id, pos, open)` when a door
starts to open or shut, and `doorShut(id, pos)` when the leaf comes home
(`src/audio/doors.ts`):

| id               | when                                            |
|------------------|-------------------------------------------------|
| `door_creak`     | every swing; its length is the swing time, read |
|                  | from `swing.ts` (about 0.6 s open, 1.3 s shut)  |
| `door_latch`     | the leaf reaches shut: frame knock, bolt drops  |
| `door_slam_soft` | the hunter runs through (over 4.5 m/s): the     |
|                  | leaf bangs its stop halfway through the swing   |

Doors whose id names the mill, a mine, a forge, a vault or a gate are
heavy: the same sounds about a fourth lower and louder. `door_wood`
stays for other wooden things.

## The hunter's body

`src/audio/body.ts`, called from `main.ts`:

- Footsteps by what is underfoot: the controller asks
  `surfaceTagHook` (set in `main.ts` from `world.surfaceOf`) for the
  ground collider's tag: wood floors and decks give `footstep_wood`,
  stone and metal `footstep_stone`, water by depth, the rest ground.
  Before this the hook was never set, so every step sounded like dirt.
- Indoors the space is `interior` (set by `src/world/realmenv.ts` when
  the hunter is in a room), the mines are `cave`.
- `sprint_start` (coat, sling, a breath in) when a run begins,
  `sprint_stop` (gear settles, a breath out) when a run of more than
  0.6 s ends.
- Landings by impact speed: `land_soft` up to 8 m/s (a drop of about
  3 m), louder the further the fall, `land_hard` beyond.

## Music

`audio.music(state)` is a request. The score decides:

- `explore` plays the theme of the place: the lodge and settlements
  (warm, sparse, major), Stillwater, Ashridge, the Eastern Woods, the
  Greywood (`hush`), and under or inside the Heartpine. Moving between
  them is a slow crossfade (about six seconds).
- `combat` is played only in a real fight: the threat from `watch`
  (aggro creatures within about 40 m, weighted up when they are close
  or mid-attack, bosses, a hit taken in the last 5 s) must stay at 2 or
  more for 0.4 s. One wolf chasing at 40 m is not a fight. The fight
  ends after 4 s under 0.6.
- Leaving combat plays a resolving cadence (a major chord on the root
  over a timpani roll) that rings out before the calm theme returns.
- `tension` inside the Heartwood plays the Heartpine theme.
- `boss`, `victory`, `elven`, `dwarven` play as asked.

`audio.forceMusic(key)` auditions a theme directly.

## The mix

Levels are set by measurement, not by ear. Each sound and music style
has a target loudness (LUFS-M: the loudest 400 ms, K-weighted, heard
unpositioned at the master) in `scripts/audio-mix.mjs`:

| what                                   | LUFS-M          |
|----------------------------------------|-----------------|
| the player's rifle                     | -12             |
| other guns                             | -13 .. -18      |
| wind-up cues, boss sounds              | -13             |
| creature alert and death, at `ref`     | -16             |
| creature attack, hurt, idle            | -18, -20, -26   |
| hit feedback                           | -23 .. -30      |
| impacts                                | -29             |
| bolt, reloads, holster                 | -25             |
| interface clicks (ticks: -35)          | -32             |
| interface stingers                     | -18 .. -26      |
| combat music, victory                  | -22             |
| calm themes, ambience beds             | -27             |

The script turns a measurement into `src/audio/mix-trims.ts` (a dB trim
per id, `music:<style>`, and `amb:forest` for all beds). To change the
mix, change a target and run:

```
node scripts/audio-measure.mjs after
node scripts/audio-mix.mjs
node scripts/audio-measure.mjs after
```

Two rounds settle it (loud sounds meet the limiter). The script refuses
to use one measurement twice.

The master: a glue compressor (2:1 from -14 dB, 15 ms attack, so gun
transients pass), a peak limiter (from -3 dB), and a soft clipper that
never passes 0.85 (-1.4 dBFS). The guns' deep body costs far more peak
than loudness, so the rifle's first milliseconds do reach the limiter.

`tests/audio.test.mjs` checks the `after` figures: no peak over -1
dBFS, the rifle loudest, music 8 dB and beds 10 dB under it, clicks
within 3 dB of each other, and every wind-up cue rising 6 dB or more
over a fight in some octave band.

## Checking it in the game

```
PH_NOHMR=1 npx vite --bypass-lock --port <free port>
PH_PORT=<port> scripts/audio-live.sh out.json
```

plays a scripted minute in the real game (`scripts/audio-live.js`):
five rifle shots with the bolt, a reload, a wolf shot (`hit_confirm`)
that bites (`hurt_heavy`), steps outside and inside the lodge and the
sawmill, a door opened, shut and run through, the horse called,
ridden at every gait over the south track bridge (wood), the
Brakkenhold gate step (stone) and the lower river bank (water), then
on the south track, a hard turn, a rest, a dismount, a sprint, a fall.
The last run: 42 ids, 306 calls, every hoof id heard, no page errors,
at most 8 voices. `node scripts/mount-hoofbeats.mjs` counts hoof
strikes per stride on the real rig without a browser. It
wraps `audio.play` and reports per id how often it was asked for and
how often a voice really started (and why not), page errors, the most
voices alive at once (the limit is 24), and the footstep and space of
each place.

## Measuring without ears

```
node scripts/audio-measure.mjs <label> [group or name]
```

renders every sound, music state, theme, ambience bed and mix scene
offline through the real engine (OfflineAudioContext in a headless
browser) and writes to `docs/media/v2/audio/<label>/`: `table.md`
(peak, peak before the master, loudness, length, spectral centroid,
energy by band, clipping), `measure.json`, and one spectrogram sheet
per group. `before/` is the build as it was; `after/` is now, with
`compare.md` beside it. `tests/audio.test.mjs` checks `after/`.
