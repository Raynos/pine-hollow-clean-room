// The still shot list for docs/media (see shoot.mjs and readme.mjs). Staged
// through adapter.js; the conventions (axes, yaws, camera holds) are written
// at its top. Captions: what is in the frame, where it is, and why.

/** staging helpers shared by shots.js and clips.js */
const MS = {
  /** camera / hunter yaw looking from (x, z) toward (tx, tz) */
  yaw(x, z, tx, tz) { return Math.atan2(-(tx - x), -(tz - z)); },
  /**
   * the hunter at (x, z) (y: the floor under y, for decks and halls) looking toward (tx, tz),
   * the game's own camera held behind; o: turn, pitch, dist, secs
   */
  async vista(M, A, x, z, tx, tz, o = {}) {
    o = M.lens(o);
    A.clear();
    const yaw = MS.yaw(x, z, tx, tz);
    A.place(x, z, yaw, o.y ?? null);
    M.cam({ yaw: yaw + (o.turn ?? 0), pitch: o.pitch ?? 0.02, dist: o.dist ?? 1.15, fov: o.fov });
    await M.secs(o.secs ?? 1.5);
    A.hideClutter();
  },
  /** the hunter near named place `id`, o.d metres out along o.dir from it, looking at it */
  async near(M, A, id, o = {}) {
    o = M.lens(o);
    A.clear();
    const p = A.at(id);
    const dir = o.dir ?? [p.x || 0, p.z || 1];
    A.placeNear(id, dir[0], dir[1], o.d ?? 8);
    if (o.look) { const f = A.g.player.body.position; A._face = MS.yaw(f.x, f.z, o.look[0], o.look[1]); A.g.rig.yaw = A._face; }
    M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0), pitch: o.pitch ?? 0.02, dist: o.dist ?? 1.15, fov: o.fov });
    await M.secs(o.secs ?? 1.5);
    A.hideClutter();
  },
  /**
   * a fixed lens: pos and at are [x, y above the ground there, z] (o.abs: absolute y);
   * o.hero [x, z, y?] puts the hunter there, facing o.face or the lens target
   */
  async lens(M, A, pos, at, o = {}) {
    o = M.lens(o);
    A.clear();
    const gy = (p) => (o.abs ? p[1] : A.ground(p[0], p[2]) + p[1]);
    if (o.hero) { const [hx, hz, hy] = o.hero; A.place(hx, hz, o.face ?? MS.yaw(hx, hz, at[0], at[2]), hy ?? null); }
    else {
      // no hunter in frame: he stands a few metres behind the lens, so the realm, its light and its streaming follow the lens
      const l = Math.hypot(at[0] - pos[0], at[2] - pos[2]) || 1, bx = pos[0] - ((at[0] - pos[0]) / l) * 3, bz = pos[2] - ((at[2] - pos[2]) / l) * 3;
      A.place(bx, bz, MS.yaw(pos[0], pos[2], at[0], at[2]), o.abs ? pos[1] : null);
    }
    M.cam({ pos: [pos[0], gy(pos), pos[2]], at: [at[0], gy(at), at[2]], fov: o.fov });
    await M.secs(o.secs ?? 1.5);
    A.hideClutter();
  },
};

/** the story stage each realm is shown at: [main quest, level] */
const STAGE = { early: ['mq2_tanner', 2], forest: ['mq3_barrow', 4], mines: ['mq6_forge', 8], deep: ['mq8_seed', 12], canopy: ['mq8_seed', 12], heart: ['mq9_king', 14] };

const MEDIA_SECTIONS = {
  zone: ['The zone, part by part', 'Every part of the 500 x 500 m cube: the forest floor of Stillwater Woods, Ashridge and the Greywood, the dwarven halls and mines of Brakkenhold below it, the elven city of Silverbough in the crowns above it, and the Heartwood inside the Heartpine. Each in portrait, landscape and desktop, with the HUD of that layout. The sun stands at one low morning angle all day; the titles say where the dawn mist or the rain is on. Coordinates are game metres: x east, z south, y up (src/world/layout.ts, src/world/locs.ts).'],
  golden: ['Golden frames', 'Fixed cameras, HUD off, in portrait, landscape and desktop: the frames every change to the look is measured against. Only the "now" column exists: there are no painted targets and no earlier baseline. The cameras are written in tools/media/shots.js (GD).'],
  hud: ['The HUD', 'The HUD in its contexts and every panel, in portrait, landscape and desktop (src/ui/hud.ts, src/ui/panels.ts, src/ui/hud.css).'],
  combat: ['Combat', 'Every weapon, every enemy family, rare variants, the legends (elites) and the bosses. Ranged only: there is no melee in the game. Staged: the hunter cannot die and the camera is held.'],
  features: ['Features', 'One showcase per system: weather, light, the rides between the realms, doors, collectibles, quests, happenings, levels, death and the ending.'],
  clips: ['Clips', 'Short gameplay videos, each 10 s or less, H.264 at 30 fps with no sound, frame-stepped on a fixed clock.'],
};

const MEDIA_SHOTS = [];

/** zone captions: [what, where, why] (filled after looking at each frame) */
const ZC = {
  "south-track-dawn-mist": [
    "The hunter at the foot of the South Track in the dawn mist: puddles in the ruts, a signpost at the right, the far pines fading to pale grey under a warm sky. The quest marker stands ahead over the track.",
    "The South Track (2, 236), where the zone's south road comes in; the mist lies over the first two and a half minutes of a session.",
    "Every session opens in the dawn mist, which burns off as the hunter walks in (src/world/weather.ts; the tracks in src/world/layout.ts).",
  ],
  "birch-run": [
    "The track running down past the foot of a giant pine whose trunk fills the middle of the frame, a hanging lamp on the right, and a patch of Hollow Sage at the hunter's feet with its \"Pick the sage\" prompt.",
    "The Birch Run on the South Track (3, 196).",
    "The trees are tall and dense and the forest closes in (ZONE-DESCRIPTION.md, Shape).",
  ],
  "hollow-lodge": [
    "Hollow Lodge at the end of the trail: the log hall under its antler gable, a cook fire and the people round it, stalls to either side, a giant pine behind in the haze.",
    "Hollow Lodge (-58, 116), the quest hub of Stillwater Woods; the trail from (-40, 125). The lodge's work parties are kept out of frame.",
    "The forest floor is the human world of hunters and rangers, and the lodge is its home (ZONE-DESCRIPTION.md; src/world/layout.ts).",
  ],
  "stillwater-dock": [
    "Stillwater Dock from the path above: the boardwalk running out over dark water between two moored boats, journal page 2 marked beside it. Weak: the camera looks steeply down and the hunter is cut by the slope, and pieces of a broken rock hang in the air at the top left.",
    "Stillwater Dock on the Stillwater, south of the lodge; the hunter at (-64, 138) on the path down.",
    "Ponds and lakes break the forest open (src/world/layout.ts).",
  ],
  "amber-shore": [
    "The Stillwater from Amber Shore: the hunter on the bank between a dark trunk and a leaning pine, the wide water, and the giants of the far shore pale in the haze.",
    "Amber Shore (-97, 125), the west bank of the Stillwater.",
    "A vista where the canopy opens over water (src/world/layout.ts).",
  ],
  "greyjaw-den": [
    "Greyjaw Den: open ground under heavy boughs in the far south-east woods, fallen wood and stones on the moss, journal page 5 marked in the gloom. Weak: nothing in the frame says den; it is a dark clearing.",
    "Greyjaw Den (165, 231); levels 1 to 3.",
    "The wolves' home ground, where the legend Old Whitemuzzle lives (src/world/locs.ts; el_whitemuzzle in src/game/data/enemies.ts).",
  ],
  "tanners-camp": [
    "Tanner's Camp: a canvas tent, a cook fire and a hide stretched on its frame, more tents behind, sun coming through the pines.",
    "Tanner's Camp in the south-east of Stillwater Woods, from the north.",
    "Hunters' camps lie along the trails, each with a quest giver (src/world/layout.ts; NPCS in src/game/data/npcs.ts).",
  ],
  "rangers-cabin": [
    "The Ranger's Cabin in a sunlit clearing, its windows lit, a timber watch platform at its side and a horse with its keeper by the wall.",
    "The Ranger's Cabin (66, 90), east of the Heartpine.",
    "Hesketh, the last Warden, lived here (COLLECTIBLES in src/game/data/collectibles.ts).",
  ],
  "alder-watermill": [
    "Alder Watermill from the river: the log house on its stone footing with lit windows, the mossy wheel at its side standing still, the hunter waist-deep in the current.",
    "Alder Watermill (134, 26), on the river east of the Heartpine; from the water at (142, 40).",
    "The wheel stands still until the hunter mends it; features/the-mill-after shows it turning (src/world/works.ts).",
  ],
  "castor-weir": [
    "Castor Weir: the beavers' dam of cut logs piled across the river below the hunter, foam on the water, tall ferns on the bank.",
    "Castor Weir (112, 84), the beaver dam east of the Heartpine, from the west bank.",
    "Beaver dams, as the brief asks; a side quest pulls the amber logs from it (sq_dam in src/game/data/quests.ts).",
  ],
  "hunters-blind": [
    "The Hunters' Blind: a raised hide on tall legs with a lit roof and a long stair, journal page 3 on a boulder at the right. Weak: the blind stands half behind a pine bough.",
    "The Hunters' Blind (124, 152) in the south-east, seen from the foot of its stair.",
    "A hunting forest has its hides (src/world/rescue.ts, src/world/sites2.ts).",
  ],
  "alder-bend": [
    "Alder Bend: the river bending away through the woods, flecked with foam, the hunter on the bank beside a dark spruce.",
    "Alder Bend (174, -40), on the river north-east of the mill.",
    "Rivers are a way across, by canoe (ZONE-DESCRIPTION.md, Shape).",
  ],
  "the-old-bridge": [
    "The Old Bridge, a long railed timber span over the river, the hunter standing in the shallows below it beside a mossy boulder, a giant trunk behind.",
    "The Old Bridge (-150, 197) in the south-west.",
    "The canoe run ends here (canoe_run in src/game/data/rides.ts).",
  ],
  "stag-run": [
    "Stag Run, the cart road out east, two ruts running over a rise between birches and spruce, a bar of sun across it.",
    "Stag Run (231, -3), the east track where it leaves the zone.",
    "Four tracks enter at the middle of the zone's four sides (ZONE-DESCRIPTION.md, Shape).",
  ],
  "the-west-road": [
    "The West Road curving past the foot of a giant pine whose trunk fills the left half of the frame.",
    "The West Road (-233, 4), where the west track leaves the zone; Ashridge, levels 4 to 6.",
    "Four tracks enter at the middle of the four sides (ZONE-DESCRIPTION.md).",
  ],
  "barrow-sawmill": [
    "Barrow Sawmill at the end of the track: the open-sided saw shed on its posts, a cart at the left, a lit cabin at the right.",
    "Barrow Sawmill in Ashridge (-178, 40); the Fire-Line zipline lands here.",
    "The sawmill whose smoke starts the third chapter (mq3_barrow in src/game/data/quests.ts).",
  ],
  "ashcloak-camp": [
    "Ashcloak Camp, the poachers' camp: hide tents and a cook fire inside a palisade of sharpened logs, a winch frame at the left, one shaft of sun.",
    "Ashcloak Camp (-112, -62) in Ashridge.",
    "The Ashcloaks are the forest's human enemy (mq3_barrow and mq4_lookout in src/game/data/quests.ts).",
  ],
  "foot-of-the-crag": [
    "The foot of the crag: a mossy rock face catching the sun at the left, birches at its corner, the hunter in the shade of the spruces. Weak: a dark trunk stands beside the hunter and the lookout is out of sight above.",
    "Foot of the Crag (-104, -98) in Ashridge, under Cinder Lookout.",
    "The climb to the lookout starts here (src/world/layout.ts, the crag spiral).",
  ],
  "cinder-lookout": [
    "The hunter on the top landing of Cinder Lookout: a roofed timber platform high on the crag, a lamp burning on the rail, and forest in haze on every side.",
    "Cinder Lookout's top landing, the end of the crag's climb.",
    "The fourth chapter's boss waits here (mq4_lookout in src/game/data/quests.ts).",
  ],
  "elk-meadow": [
    "Elk Meadow in shafts of morning sun: the flank of the Heartpine rising behind the pines, a hunters' tent and bench across the path.",
    "Elk Meadow (-70, 32), west of the Heartpine.",
    "The meadow holds a hunters' camp and the Turning Stones puzzle (PUZZLES in src/game/hobby/data.ts).",
  ],
  "the-whisper-lift": [
    "The foot of the Whisper Lift: a round timber platform ringed by posts with pale blue lanterns, the lift's ropes running up out of the frame, Lisse the lift's keeper standing on it.",
    "The Whisper Lift (62, -48), north-east of the Heartpine.",
    "The way up to Silverbough (whisper_lift in src/game/data/rides.ts).",
  ],
  "the-root-door": [
    "The Root Door: a carved wooden arch under one of the Heartpine's great roots, its opening knotted shut with roots, amber light showing through.",
    "The Root Door (0, 30), at the Heartpine's south foot; from (8, 44).",
    "The Heartwood's lower door, opened with the heart-seed late in the story (rootdoor_seal in src/game/data/targets.ts).",
  ],
  "mossfall": [
    "Mossfall: a broad white waterfall dropping into a dark pool, a fallen log bridging two boulders in front of it, the hunter wading, journal page 7 marked.",
    "Mossfall (150, -150) in the north-east.",
    "A dwarven bell rings under it; the falls hide the way down (jn_7 in src/game/data/collectibles.ts).",
  ],
  "brakkenhold-gate": [
    "Brakkenhold Gate in low sun: the dwarves' stone gatehouse, its tall doors inlaid with lines of light, a brazier and guard stones to either side, rails running up to it.",
    "The gate at the end of the gate trail (121, -110).",
    "The way down to the dwarves; the seal opens it in \"The Brakkenhold Seal\" (mq5_seal in src/game/data/quests.ts).",
  ],
  "the-maw": [
    "The Maw: a timber tripod over a boarded shaft between two mossy boulders, one shaft of sun behind it.",
    "The Maw (-48, -180), in the Hush.",
    "The old way down to the lost deep mine (mq8_seed in src/game/data/quests.ts).",
  ],
  "hushward-track": [
    "The Hushward Track running north through the Hush, grey light, a bare trunk standing dead at the right.",
    "The Hushward Track (-3, -226), where the north road leaves; levels 13 to 15.",
    "The north of the zone is its last band (ZONES hush in src/game/data/zones.ts).",
  ],
  "listening-stones": [
    "The Listening Stones: standing stones cut with pale blue runes in a ring round a stone table, a giant pine's root flare and a wall of dark rock behind.",
    "The Listening Stones (106, -196), in the Hush; from the west.",
    "The heart-seed chapter starts at them, and Ashmantle sleeps among them (mq8_seed in src/game/data/quests.ts; bs_ashmantle in enemies.ts).",
  ],
  "listening-stones-rain": [
    "The same ring in a shower, from the south: rain streaks across the stones and the lit table, the light flat and grey.",
    "The Listening Stones (106, -196) in the rain.",
    "Rain is the game's weather; it comes and goes on its own (src/world/weather.ts).",
  ],
  "greywood-edge": [
    "Greywood Edge: a steep mossy slope, half in sun and half in the shadow of the boughs, tall pines falling away to the right.",
    "Greywood Edge (-104, -208), the Hush.",
    "The Greywood is where the treants walk (hu_treant in src/game/data/enemies.ts).",
  ],
  "greywood-deep-mist": [
    "Greywood Deep in the mist: black spruce close by, the trunks behind them fading to grey.",
    "Greywood Deep (35, -235), the Hush, in the dawn mist.",
    "The mist is the same dawn mist as in the south (src/world/weather.ts).",
  ],
  "the-gate-hall": [
    "The Gate Hall inside Brakkenhold: the hunter in the long nave between square stone pillars, braziers and wall lamps running away into the dark.",
    "Brakkenhold's Gate Hall, the first hall inside the gate (y about -34); levels 7 to 9.",
    "Below the forest, the dwarves' halls (ZONE-DESCRIPTION.md, In the zone).",
  ],
  "the-market-hall": [
    "The Market Hall: a wide lamplit floor ringed with stalls under coloured awnings, strings of bunting and an iron chandelier overhead, a dwarf in red by the tables.",
    "The Market Hall, Brakkenhold (y -58); levels 7 to 9.",
    "The dwarves' hall of trade and its people (src/world/mines.ts; src/game/life/townsfolk.ts).",
  ],
  "cobbleworth-station": [
    "Cobbleworth Station: the hunter on the cobbled platform under its timber roof, a name board on the posts, rails running off beside it, lamps on the brick, the Rune-Stone of the Rails marked on the track.",
    "Cobbleworth Station, Brakkenhold.",
    "Carts join the hold to the caves (cart_glimmer in src/game/data/rides.ts).",
  ],
  "the-great-forge": [
    "The Great Forge while its fire is out: a high dark brick hall, wall lamps, a dead hearth at the back with Dorrik Emberhand beside it, dry channels edging the floor. Weak: the hunter fills the lower middle of the frame.",
    "The Great Forge, Brakkenhold, at the start of \"The Cold Forge\".",
    "The forge chapter relights it (mq6_forge in src/game/data/quests.ts); the next still shows it lit.",
  ],
  "the-forge-hands": [
    "The Great Forge after it is relit: red fire in the hearth at the right, molten light in the trough at the left, Dorrik Emberhand, Skeld Longbreath and Runa Coalhand at their posts.",
    "The Great Forge, Brakkenhold, after \"The Cold Forge\".",
    "The hold's people keep their posts and the hall answers the story (src/world/works.ts; src/game/life/townsfolk.ts).",
  ],
  "glimmerdeep": [
    "Glimmerdeep: violet and ice-blue crystals growing out of the cave floor and roof, a tall mine trestle with a tunnel mouth above, a crust of Glimmer to gather.",
    "Glimmerdeep, the crystal cavern at the end of the cart line (y -104).",
    "Light growing in the dark (rn_5 in src/game/data/collectibles.ts).",
  ],
  "the-undertarn": [
    "The Undertarn: the hunter on a stone causeway beside black water, square lamps on their piers, a few lights far off across the lake. Weak: a dark place, and most of the frame is dark.",
    "The Undertarn, Brakkenhold (y -92).",
    "The Tarnmother sleeps in it (bs_tarnmother in src/game/data/enemies.ts).",
  ],
  "the-crawl-nest": [
    "The Crawl Nest: a low brown cave, round webs and green roots hanging from the roof, pale green crystals on the floor, a chest under a lamp at the back wall and a dark tunnel at the right.",
    "The Crawl Nest, Brakkenhold (y -66).",
    "The crawlers' home; the surveyor's cache is here (surveyor_cache in src/game/data/targets.ts).",
  ],
  "the-foundry": [
    "The Foundry: iron beams over a dark brick hall, a rusted boiler and valve wheels to either side, lamplight on the wet floor and an arched tunnel mouth at the far wall.",
    "The Foundry, Brakkenhold; levels 7 to 9.",
    "The automata were built here (rn_7 in src/game/data/collectibles.ts; foundry_valve in src/game/data/targets.ts).",
  ],
  "the-pump-halls": [
    "The Pump Halls of the lost deep mine: a great timber tripod over the hunter with a load on its chain, scaffolds against the rock, rusted pump cylinders, a few lamps in the dark. Weak: most of the frame is dark.",
    "The Pump Halls, the lost deep mine below Brakkenhold (y -196); levels 13 to 15.",
    "The undermasters' mine that drank from the Heartpine's root (rn_8 in src/game/data/collectibles.ts).",
  ],
  "whisper-landing": [
    "Whisper Landing at the top of the lift: a curving open stair between railings, a roofed deck above it, rope bridges and other tree platforms hanging in the haze.",
    "Whisper Landing, Silverbough (y 128); levels 10 to 12.",
    "Reaching the city the first time is a moment (ZONE-DESCRIPTION.md, In the zone).",
  ],
  "silverbough-plaza": [
    "Silverbough Plaza: a wide timber deck with strips of light set in its boards, green banners and lantern arches round the rail, pines in the haze beyond.",
    "Silverbough Plaza, the centre of the elven city (y 130).",
    "A city in the crowns of the giant trees (ZONE-DESCRIPTION.md).",
  ],
  "plaza-people": [
    "Silverbough Plaza from beside the Heartpine: a ring of small lights in a leaf-shaped arch at the left, Ilenne the Speaker before it, Thaenor Lowvoice under the far pavilion, sun catching a great bough overhead. Weak: a dark lamp post stands beside the hunter.",
    "Silverbough Plaza, against the trunk of the Heartpine; levels 10 to 12.",
    "The elves' city has its people at their places (src/game/life/townsfolk.ts).",
  ],
  "plaza-people-b": [
    "The plaza's open side from its edge: one great bough running right across the frame, a pavilion with its lamps beneath it, banners along the rail. Weak: the people under the pavilion are too small to read.",
    "Silverbough Plaza, west side.",
    "A city in the crowns (src/world/locs.ts).",
  ],
  "the-leaf-archive": [
    "The Leaf Archive: a green pavilion with shelves of pale scrolls and the Archive Table under it, the round deck running out past a giant trunk, a rope bridge at the rail. Weak: the sunlit foliage above it reads as large flat pale sheets.",
    "The Leaf Archive, Silverbough (y 133).",
    "Halls and homes built into the crowns (ZONE-DESCRIPTION.md); the table is one of the game's benches (src/game/hobby/).",
  ],
  "the-moonwell": [
    "The Moonwell: a broad basin of glowing blue water sunk in the deck, square lamps round it, a heavy bough reaching over from the right.",
    "The Moonwell, Silverbough (y 135).",
    "A step of the elves' chapter is done at the well (moonwell_basin in src/game/data/targets.ts).",
  ],
  "the-aerie": [
    "The Aerie: a high deck with a low rail and nothing beyond it but crowns and haze, a log beam jutting out over the drop.",
    "The Aerie, Silverbough (y 149).",
    "The highest of the outer decks; the gloomwings fly here, and the legend Duskmantle (el_duskmantle in src/game/data/enemies.ts).",
  ],
  "the-wardpost": [
    "The Wardpost: a railed deck with a target butt and a rack of arms under a green awning, a fire bowl on the rail, a sprig of silverleaf to pluck.",
    "The Wardpost, Silverbough (y 137).",
    "The elves' watch over the west (src/world/layout.ts).",
  ],
  "dawnward-bridge": [
    "The Dawnward Bridge landing: a round deck slung on ropes, a green pavilion in the middle of it, the Heartpine standing straight behind it with a stair round its trunk, the Songleaf of Crossing marked.",
    "Dawnward Bridge, Silverbough's east bridge (y 131).",
    "Bridges join the decks (src/world/layout.ts; the songleaves in src/game/data/collectibles.ts).",
  ],
  "highbough": [
    "Highbough: the highest of the city's round decks, a great green awning on posts, a carved bench running round it, and past the rail nothing but the crowns of other trees and open sky.",
    "Highbough, Silverbough (y 146).",
    "Stormcrest's roost: the owl comes down on this deck (bs_stormcrest in src/game/data/enemies.ts).",
  ],
  "the-ring-deck": [
    "The Duskward landing from outside its rail: the round deck under its ropes, a green pavilion, and behind it the Heartpine, a stair winding up its trunk and the plaza's lamps and banners on a branch beside it.",
    "Duskward Bridge, Silverbough's west side.",
    "The decks ring the great trees and look across to each other (src/world/layout.ts).",
  ],
  "the-crowns-in-the-rain": [
    "The plaza in a shower: rain streaking past the lamps and the grey-green banners, the arch with its ring of lights against the Heartpine, two elves at the trunk under a huge bough.",
    "Silverbough Plaza in the rain.",
    "The rain falls in the crowns as it does on the forest floor (src/world/weather.ts).",
  ],
  "the-crown-gate": [
    "The Crown Gate: a dark pointed door in the Heartpine's trunk with a ring of small lights in it, lamps and stone bowls to either side, a fallen bough as thick as a house at the right.",
    "The Crown Gate, on the Heartpine at Silverbough's top (y 166).",
    "The upper door into the Heartwood (src/world/doors.ts).",
  ],
  "the-root-hall": [
    "The Root Hall inside the Heartpine: walls of dark living wood run through with amber veins, a low glowing arch ahead, rings of amber in the floor; the prompt \"Leave the Heartpine\".",
    "The Root Hall, the Heartwood's lowest hall (y 13).",
    "A dungeon inside the mana tree (ZONE-DESCRIPTION.md, Shape).",
  ],
  "the-heartchamber": [
    "The Heartchamber: the hunter before a cradle of roots that burns amber from inside, veins of light climbing the dark walls, a hidden cache and a piece of amber root marked on the floor.",
    "The Heartchamber, the Heartwood (y 103).",
    "Where the heart-seed is planted (heart_cradle in src/game/data/targets.ts).",
  ],
  "crown-of-the-heartpine": [
    "The crown of the Heartpine: rings and spokes of gold in the floor of a wide platform, stumps and the tree's last boughs round its edge, open pale sky.",
    "Crown of the Heartpine (0, 222, 0), the highest point in the zone.",
    "The Hollow King's arena, the end of the story (bs_king in src/game/data/enemies.ts).",
  ],
};

/**
 * a zone still. spot: { at: [x, z, y?], look: [tx, tz] } a hunter spot, or { near: 'loc', dir, d } a named place;
 * o: realm (story stage), weather, turn, pitch, dist, fov, secs, lens [pos, at] (y above the ground there)
 * with hero [x, z] (else the spot's), spot (another spot); p, l and d keys hold per-view overrides of any of these
 */
const Z = (name, title, spot0, o0 = {}) => ({
  id: 'zone/' + name, title, weather: o0.weather, natural: o0.natural,
  async setup(M, A) {
    const o = M.lens(o0), spot = o.spot ?? spot0;
    const [q, lvl] = STAGE[o.realm ?? 'forest'];
    A.progress(q, lvl);
    if (o.before) await o.before(M, A);
    if (o.lens) await MS.lens(M, A, o.lens[0], o.lens[1], { ...o, hero: o.hero ?? spot.at });
    else if (spot.near) await MS.near(M, A, spot.near, { ...o, dir: spot.dir, d: spot.d, look: spot.look });
    else await MS.vista(M, A, spot.at[0], spot.at[1], spot.look[0], spot.look[1], { ...o, y: spot.at[2] ?? null });
    if (o.after) await o.after(M, A);
  },
  what: (ZC[name] || [])[0] || '', where: (ZC[name] || [])[1] || '', why: (ZC[name] || [])[2] || '',
});

MEDIA_SHOTS.push(
  // ---------------------------------------------------------------- Stillwater Woods (levels 1-3), the south
  Z('south-track-dawn-mist', 'The South Track at dawn, in the mist', { at: [2, 236], look: [0, 200] }, { weather: 'mist', pitch: 0.05 }),
  Z('birch-run', 'The Birch Run', { at: [3, 196], look: [14, 176] }),
  Z('hollow-lodge', 'Hollow Lodge', { at: [-40, 125], look: [-58, 116] }),
  Z('stillwater-dock', 'Stillwater Dock', { at: [-64, 138], look: [-66, 160] }),
  Z('amber-shore', 'Amber Shore on the Stillwater', { at: [-97, 125], look: [-70, 158] }, { pitch: -0.02, dist: 0.9 }),
  Z('greyjaw-den', 'Greyjaw Den', { near: 'wolfden', dir: [1, 0], d: 12 }),
  Z('tanners-camp', "Tanner's Camp", { near: 'camp1', dir: [0, -1], d: 12 }),
  Z('rangers-cabin', "The Ranger's Cabin", { at: [48, 96], look: [66, 90] }),
  Z('alder-watermill', 'Alder Watermill', { at: [142, 40], look: [134, 26] }, { dist: 1.4 }),
  Z('castor-weir', 'Castor Weir, the beaver dam', { near: 'beaverdam', dir: [-1, 0], d: 11 }),
  Z('hunters-blind', "The Hunters' Blind", { near: 'blind', dir: [-0.62, 0.78], d: 11 }),
  Z('alder-bend', 'Alder Bend on the river', { at: [174, -40], look: [160, -60] }),
  Z('the-old-bridge', 'The Old Bridge', { at: [-155.5, 204.2], look: [-150, 197] }),
  Z('stag-run', 'Stag Run, the east road out', { at: [231, -3], look: [222, -3] }),
  // ---------------------------------------------------------------- Ashridge (levels 4-6), the west
  Z('the-west-road', 'The West Road', { at: [-233, 4.2], look: [-224, 4] }),
  Z('barrow-sawmill', 'Barrow Sawmill', { at: [-166, 18], look: [-178, 40] }, { dist: 1.3 }),
  Z('ashcloak-camp', 'Ashcloak Camp, the poachers', { at: [-119.9, -66.4], look: [-112, -62] }),
  Z('foot-of-the-crag', 'Foot of the Crag', { at: [-112, -90], look: [-90, -106] }),
  Z('cinder-lookout', 'Cinder Lookout on the high crag', { near: 'lookout_top', d: 9 }),
  // ---------------------------------------------------------------- the middle and the east
  Z('elk-meadow', 'Elk Meadow under the Heartpine', { at: [-70, 32], look: [-40, 20] }),
  Z('the-whisper-lift', 'The Whisper Lift', { at: [69.1, -53.5], look: [62, -48] }),
  Z('the-root-door', 'The Root Door', { at: [8, 44], look: [2, 28] }),
  Z('mossfall', 'Mossfall', { at: [146, -142], look: [160, -166] }, { pitch: 0.1 }),
  Z('brakkenhold-gate', 'Brakkenhold Gate', { at: [116, -94], look: [121, -110] }),
  // ---------------------------------------------------------------- the Hush (levels 13-15), the north
  Z('the-maw', 'The Maw', { at: [-42.5, -172], look: [-48, -180] }, { realm: 'heart' }),
  Z('hushward-track', 'The Hushward Track', { at: [-3, -226], look: [-3, -210] }, { realm: 'heart' }),
  Z('listening-stones', 'The Listening Stones', { near: 'stones', dir: [-1, 0.3], d: 15 }, { realm: 'heart' }),
  Z('listening-stones-rain', 'The Listening Stones in the rain', { near: 'stones', dir: [-0.3, 1], d: 15 }, { realm: 'heart', weather: 'rain' }),
  Z('greywood-edge', 'Greywood Edge', { at: [-104, -208], look: [-120, -206] }, { realm: 'heart' }),
  Z('greywood-deep-mist', 'Greywood Deep in the mist', { at: [35.3, -234.9], look: [34, -226] }, { realm: 'heart', weather: 'mist', l: { turn: 0.3 }, d: { turn: 0.3 } }),
  // ---------------------------------------------------------------- Brakkenhold (levels 7-9), under the forest
  Z('the-gate-hall', 'Brakkenhold: the Gate Hall', { near: 'gatehall', dir: [0, 1], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-market-hall', 'Brakkenhold: the Market Hall', { near: 'market', dir: [-0.6, -1], d: 10 }, { realm: 'mines', secs: 2 }),
  Z('cobbleworth-station', 'Brakkenhold: Cobbleworth Station', { near: 'cartstation', dir: [-1, 0.1], d: 8 }, { realm: 'mines', secs: 2 }),
  Z('the-great-forge', 'Brakkenhold: the Great Forge', { near: 'forge', dir: [-0.4, 1], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-forge-hands', 'Brakkenhold: the forge hands at their work', { near: 'forge', dir: [0.6, 1], d: 11 }, { realm: 'deep', secs: 2 }),
  Z('glimmerdeep', 'Brakkenhold: Glimmerdeep, the crystal cavern', { near: 'glimmer', dir: [-1, -0.7], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-undertarn', 'Brakkenhold: the Undertarn', { near: 'undertarn', dir: [-1, 0.7], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-crawl-nest', 'Brakkenhold: the Crawl Nest', { near: 'crawlnest', dir: [-0.2, -1], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-foundry', 'Brakkenhold: the Foundry', { near: 'foundry', dir: [0.15, 1], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-pump-halls', 'The lost deep mine: the Pump Halls', { near: 'deep_l2', dir: [1, -0.1], d: 9 }, { realm: 'deep', secs: 2 }),
  // ---------------------------------------------------------------- Silverbough (levels 10-12), in the crowns
  Z('whisper-landing', 'Silverbough: Whisper Landing, the top of the lift', { near: 'lifttop', dir: [1, -0.85], d: 9 }, { realm: 'canopy', secs: 2 }),
  Z('silverbough-plaza', 'Silverbough Plaza', { near: 'plaza', dir: [0.7, -0.7], d: 8 }, { realm: 'canopy', secs: 2 }),
  Z('plaza-people', 'Silverbough Plaza: its people', { near: 'plaza', dir: [-0.7, 0.7], d: 8 }, { realm: 'canopy', secs: 2 }),
  Z('plaza-people-b', 'Silverbough Plaza: the pavilions', { near: 'plaza', dir: [-1, -0.4], d: 9 }, { realm: 'canopy', secs: 2 }),
  Z('the-leaf-archive', 'Silverbough: the Leaf Archive', { near: 'archive', dir: [0, 1], d: 5 }, { realm: 'canopy', secs: 2 }),
  Z('the-moonwell', 'Silverbough: the Moonwell', { near: 'moonwell', dir: [0.85, 1], d: 5 }, { realm: 'canopy', secs: 2 }),
  Z('the-aerie', 'Silverbough: the Aerie', { near: 'aerie', dir: [1, 0], d: 5 }, { realm: 'canopy', secs: 2 }),
  Z('the-wardpost', 'Silverbough: the Wardpost', { near: 'wardpost', dir: [-0.6, -0.8], d: 5 }, { realm: 'canopy', secs: 2 }),
  Z('dawnward-bridge', 'Silverbough: Dawnward Bridge between the giants', { near: 'bridge_e', dir: [1, 0.15], d: 9 }, { realm: 'canopy', secs: 2 }),
  Z('highbough', 'Silverbough: Highbough', { near: 'highbough', dir: [1, 0.2], d: 6 }, { realm: 'canopy', secs: 2 }),
  Z('the-ring-deck', "The Heartpine from the city's ring", { near: 'bridge_w', dir: [-1, 0.1], d: 8 }, { realm: 'canopy', secs: 2 }),
  Z('the-crowns-in-the-rain', 'Silverbough in the rain', { near: 'plaza', dir: [0.2, 1], d: 9 }, { realm: 'canopy', secs: 2, weather: 'rain' }),
  Z('the-crown-gate', 'The Crown Gate into the Heartpine', { near: 'crowngate', dir: [0.5, 1], d: 3 }, { realm: 'canopy', secs: 2 }),
  // ---------------------------------------------------------------- the Heartwood, inside the Heartpine
  Z('the-root-hall', 'The Heartwood: the Root Hall', { near: 'roothall', dir: [0, 1], d: 9 }, { realm: 'heart', secs: 2 }),
  Z('the-heartchamber', 'The Heartwood: the Heartchamber', { near: 'heartchamber', dir: [0, 1], d: 9 }, { realm: 'heart', secs: 2 }),
  Z('crown-of-the-heartpine', 'Crown of the Heartpine', { near: 'crown', dir: [0, 1], d: 9 }, { realm: 'heart', secs: 2 }),
);

// ======================================================================= shared staging

/** spots the zone pass found open, with room behind the hunter for the camera */
const SPOT = {
  den: { near: 'wolfden', d: 9 },
  track: { at: [2, 236], look: [0, 200] },
  /** the east edge of Elk Meadow (camp2 in src/world/layout.ts), looking west over open ground and the hunters' camp, the Turning Stones behind the hunter: room for fights */
  field: { at: [-48, 33], look: [-75, 50] },
  birch: { at: [3, 196], look: [14, 176] },
  lodge: { at: [-40, 125], look: [-58, 116] },
  meadow: { at: [-67.5, 45], look: [-60, 40] },
  poachers: { at: [-119.9, -66.4], look: [-112, -62] },
  crag: { at: [-110.6, -104.2], look: [-104, -98] },
  edge: { at: [-104, -208], look: [-120, -206] },
  hushward: { at: [-3.1, -231], look: [-3, -222] },
  stones: { at: [92, -201], look: [106, -196] },
  market: { near: 'market', dir: [1, -0.3], d: 9 },
  glimmer: { near: 'glimmer', dir: [-1, -0.7], d: 9 },
  station: { near: 'cartstation', dir: [-1, 0.1], d: 8 },
  foundry: { near: 'foundry', dir: [0.15, 1], d: 9 },
  plaza: { near: 'plaza', dir: [-0.1, 1], d: 7 },
  bridge: { near: 'bridge_e', dir: [1, 0.15], d: 9 },
  aerie: { near: 'aerie', dir: [1, 0], d: 5 },
};

/** stage the story (o.realm's, or quest step o.step 'quest:step') and put the hunter on a spot (see Z) */
async function stage(M, A, spot, o = {}) {
  const [q, lvl] = STAGE[o.realm ?? 'forest'];
  if (o.step) A.toStep(o.step, o.level ?? 0); else A.progress(q, o.level ?? lvl);
  if (spot.near) await MS.near(M, A, spot.near, { ...o, dir: spot.dir, d: spot.d, look: spot.look });
  else await MS.vista(M, A, spot.at[0], spot.at[1], spot.look[0], spot.look[1], { ...o, y: spot.at[2] ?? null });
}

/** spawn foes [kind, metres ahead, metres right, opts] around where the hunter faces, turned toward him */
function foes(A, list) {
  const f = A.g.player.body.position, y = A.g.rig.yaw;
  const fx = -Math.sin(y), fz = -Math.cos(y), rx = Math.cos(y), rz = -Math.sin(y);
  return list.map(([k, a, r, op]) => A.spawn(k, f.x + fx * a + rx * r, f.z + fz * a + rz * r, { aggro: true, yaw: y + Math.PI, ...(op || {}) }));
}

/** one shot of weapon fire: press, hold for `hold` s (bows draw, the Thunderbore charges), release */
async function shoot(M, A, hold = 0.12, aim = true) {
  A.stick({ aim, fire: true }); await M.secs(hold); A.stick({ aim }); await M.secs(0.05);
}

const cap = (o) => ({ what: o[0], where: o[1], why: o[2] });

// ======================================================================= golden frames

/**
 * a golden frame: a fixed lens, HUD off, in all three views (o.p, o.l, o.d may override pos, at
 * and fov per view; the adapter opens the lens to 72 degrees in portrait). On the forest floor pos and at are [x, y above
 * the ground there, z]; with o.loc they are offsets from that named place (decks, halls, the tree)
 */
const GD = (name, title, pos, at, o0, c) => ({
  id: 'golden/' + name, title, hud: false, weather: o0.weather,
  async setup(M, A) {
    const o = M.lens(o0), P = o.pos ?? pos, T = o.at ?? at;
    const [q, lvl] = STAGE[o.realm ?? 'forest'];
    A.progress(q, lvl);
    if (o.loc) {
      const p = A.at(o.loc);
      await MS.lens(M, A, [p.x + P[0], p.y + P[1], p.z + P[2]], [p.x + T[0], p.y + T[1], p.z + T[2]], { abs: true, fov: o.fov, secs: o.secs ?? 2 });
    } else await MS.lens(M, A, P, T, { fov: o.fov, secs: o.secs ?? 1.5 });
    A.trailer.hud(false);
  },
  ...cap(c),
});

MEDIA_SHOTS.push(
  GD('the-heartpine', 'The Heartpine from Elk Meadow', [-48.5, 1.6, 31.5], [0, 40, 0], {},
    ["The foot of the Heartpine from Elk Meadow: its trunk and flared roots fill the frame, the low sun behind its left flank, bridges and round decks of the city hung between the giants above, a leaning pine dark at the left.", "Lens in Elk Meadow at (-54, 1.6 m up, 36), looking at the trunk 40 m up.", "The one landmark everything is placed around (src/world/layout.ts)."]),
  GD('stillwater-in-the-mist', 'The Stillwater in the dawn mist', [-90, 1.5, 134], [-62, 3, 160], { weather: 'mist' },
    ["The Stillwater in the dawn mist: the dock and its moored boats across dark still water, a lamp at its end, the forest and one giant trunk behind in pale grey. Weak: a broken rock hangs over the shore end of the dock.", "Lens at (-90, 1.5, 134) toward (-62, 160).", "The opening mood of every session (src/world/weather.ts)."]),
  GD('stillwater-in-the-rain', 'The Stillwater in the rain', [-90, 1.5, 134], [-62, 3, 160], { weather: 'rain' },
    ["The same lens in a shower: rings on the water, faint rain streaks, the far shore flat and grey. Weak: the same broken rock over the dock.", "Lens at (-90, 1.5, 134).", "Rain is the weather (src/world/weather.ts)."]),
  GD('stillwater-clear', 'The Stillwater in clear light', [-90, 1.5, 134], [-62, 3, 160], {},
    ["The same lens with the mist gone: blue between the crowns, the pines and the giant trunk doubled in the water. Weak: the same broken rock over the dock, and little else changes from the misty take.", "Lens at (-90, 1.5, 134).", "The sun stands at one low morning angle all day (SUN_DIR in src/core/gfx.ts)."]),
  GD('hollow-lodge', 'Hollow Lodge', [-34, 2.2, 127], [-52, 3, 118], {},
    ["Hollow Lodge at the end of the trail: the log hall under its antler gable, the market stall and lamp at the left, a cook fire and the lodge's people out front, a giant pine behind.", "Lens at (-34, 2.2, 127).", "The quest hub of Stillwater Woods (src/world/layout.ts)."]),
  GD('the-south-track', 'The South Track', [2, 1.7, 232], [0, 2, 195], {},
    ["The South Track running north between tall pines, wet ruts in the grass, a signpost at the right and light coming down between the trunks.", "Lens at (2, 1.7, 232).", "The zone's front door (src/world/layout.ts)."]),
  GD('mossfall', 'Mossfall', [145, 2, -142], [166, 10, -170], {},
    ["Mossfall dropping off the ridge into its dark pool, a fallen log laid across two boulders in front of it, the whole fall lit from behind.", "Lens at (145, 2, -142).", "The waterfall that hides the way to the dwarves (src/world/layout.ts)."]),
  GD('brakkenhold-gate', 'Brakkenhold Gate', [110, 2, -86], [121, 4, -110], {},
    ["Brakkenhold's gatehouse in low sun: the stone front with its cross and lines of light on the doors, seen between two birches over sunlit ferns.", "Lens at (110, 2, -86).", "The way down to the dwarves (src/world/doors.ts)."]),
  GD('the-old-bridge', 'The Old Bridge', [-162, 2, 212], [-150, 2, 197], { p: { at: [-147.5, 1.2, 199.4] } },
    ["The Old Bridge, a low timber span at the bend of the river, foam on the water, a young spruce on the near bank and a giant trunk behind.", "Lens at (-162, 2, 212); in portrait it turns a little east, onto the bridge.", "The canoe run ends here (src/game/data/rides.ts)."]),
  GD('ashcloak-camp', 'Ashcloak Camp', [-120.3, 2.2, -66.6], [-111, 1.2, -61.4], {}, ["The poachers' camp empty of people: a cook fire under its tripod in the middle, hide tents, a drying frame, the sharpened palisade, one bar of sun. Weak: a broken fence takes the near left corner.", "Lens at (-120, 2.2, -67), looking east across the camp.", "The Ashcloaks are the forest's human enemy (src/world/layout.ts)."]),
  GD('the-listening-stones', 'The Listening Stones', [91, 2.2, -188], [106, 2.5, -197], { realm: 'heart' }, ["The Listening Stones: tall mossed stones with pale blue runes standing in ferns round a stone table, a giant pine's root flare at the left and a wall of dark rock behind.", "Lens at the ring's edge, in the Hush (106, -196).", "The heart-seed chapter starts here (mq8_seed in src/game/data/quests.ts)."]),
  GD('the-market-stalls', 'The Market Hall: a stall and its keeper', [8, 2, 12], [2, 1.2, 16], { loc: 'market', realm: 'mines' },
    ["A stall of the Market Hall under its yellow awning, cheeses and pots on its shelves, its keeper in red before the counter, more stalls and bunting beyond. Weak: a coal bin takes the bottom right.", "Lens 13 m north-east of the Market Hall's centre, 2 m up.", "Goods, cloth and the hall's people (src/world/mines.ts)."]),
  GD('the-market-hall', 'The Market Hall', [10, 3, -3], [-4, 1, 1], { loc: 'market', realm: 'mines' },
    ["Brakkenhold's Market Hall: a wide worn floor, a row of stalls under coloured awnings, crossed strings of bunting and an iron chandelier, a dwarf in red walking past the tables.", "Lens 10 m east of the Market Hall's centre, 3 m up.", "The dwarves' city under the forest (src/world/locs.ts)."]),
  GD('glimmerdeep', 'Glimmerdeep', [-9, 3, -6], [3, 0, 2], { loc: 'glimmer', realm: 'mines' },
    ["Glimmerdeep's violet and ice-blue crystals standing on the cave floor, more in the roof, a mine trestle behind.", "Lens 9 m west of Glimmerdeep's centre.", "Light growing in the dark (src/world/locs.ts)."]),
  GD('the-great-forge', 'The Great Forge', [-4, 3, 9], [0, 1, 0], { loc: 'forge', realm: 'deep' },
    ["The Great Forge relit: fire in the tall hearth at the back, molten metal running in the channels across the floor, lamps on the stone walls. Weak: a trough takes the near left corner, and the hall's people are out of frame.", "Lens 9 m south of the forge, after \"The Cold Forge\".", "The forge chapter relights it (mq6_forge in src/game/data/quests.ts)."]),
  GD('silverbough-plaza', 'Silverbough Plaza', [-6, 4, 10], [0, 1, -3], { loc: 'plaza', realm: 'canopy' },
    ["Silverbough Plaza against the trunk of the Heartpine: the leaf-shaped arch with its ring of lights, two green pavilions, a great bough reaching over the deck. Weak: a lamp post and a banner stand across the foreground.", "Lens 11 m south-west of the plaza, 4 m up.", "A city in the crowns (src/world/locs.ts)."]),
  GD('dawnward-bridge', 'Dawnward Bridge', [10, 3, 2], [-6, 0, 0], { loc: 'bridge_e', realm: 'canopy' },
    ["The landing of Dawnward Bridge: a green pavilion in the middle of a round deck, the Heartpine straight behind it, the plaza's lamps small on a branch at the left.", "Lens 10 m east of the bridge.", "Bridges join the decks (src/world/locs.ts)."]),
  GD('the-heartchamber', 'The Heartchamber', [0, 3, 9], [0, 1, 0], { loc: 'heartchamber', realm: 'heart' },
    ["The Heartchamber: a cradle of roots glowing amber from inside, rings and veins of light in the dark wood of the floor and walls.", "Lens 9 m south of the chamber's centre.", "The tree's heart, where the seed is planted (src/world/locs.ts)."]),
  GD('the-crown', 'The Crown of the Heartpine', [0, 3, 10], [0, 1, 0], { loc: 'crown', realm: 'heart' },
    ["The crown of the Heartpine: rings and spokes of gold in the floor, stumps round the edge, the tree's last boughs against a pale sky.", "Lens 10 m south of the crown's centre.", "The last fight is fought here (src/world/locs.ts)."]),
);

// ======================================================================= the HUD

/** a HUD still in all three layouts; fn stages it after the spot */
const H = (name, title, spot, o0, fn, c) => ({
  id: 'hud/' + name, title, keep: o0.keep, weather: o0.weather,
  async setup(M, A) { const o = M.lens(o0); A.god(true); await stage(M, A, spot, o); if (fn) await fn(M, A); },
  ...cap(c),
});

MEDIA_SHOTS.push(
  H('exploring', 'Exploring: the HUD at rest', SPOT.birch, {}, null,
    ['The hunter on the Birch Run with the HUD at rest: the minimap with the area name and its level band and three panel buttons at the top, the tracked quest beside or under it, the four-slot weapon bar at the bottom; on touch the move stick, the tonic, jump, crouch and swap buttons. A patch of Hollow Sage by the path puts up its "Pick the sage" prompt.', 'The South Track (3, 196), main quest "Smoke over Barrow", level 4.', 'Phone first: every control sits under a thumb and nothing covers the middle of the screen (src/ui/hud.ts; layouts in src/ui/hud.css).']),
  H('aiming', 'Aiming down the sights', SPOT.field, {}, async (M, A) => {
    const [w] = foes(A, [['sw_wolf', 22, 1], ['sw_wolf', 24, -3]]);
    A.draw('lever'); await M.secs(0.5); A.track(w, 0.6); A.stick({ aim: true }); await M.secs(0.5);
  }, ["First person behind Holt's Lever Rifle with the sights raised across the meadow, a Hollowed Wolf's name plate over the front sight; the magazine count sits by the weapon name, and on touch the fire, aim and reload buttons take the right thumb. Weak: the rifle's body covers the wolf, and in portrait most of the middle of the frame.", "Elk Meadow (-48, 33), looking west over the hunters' camp. Staged: the wolf spawned.", "Drawing a weapon puts the camera in the hunter's eyes; third person is for walking (src/game/rig.ts, src/ui/hud.ts)."]),
  H('in-a-fight', 'In a fight', SPOT.field, {}, async (M, A) => {
    const es = foes(A, [['sw_wolf', 12, -2], ['sw_wolf', 13, 2], ['sw_wolf', 15, 0]]);
    A.draw('lever'); await M.secs(0.5); A.track(es[0], 0.7); await M.secs(0.2);
    await shoot(M, A); await M.secs(0.4); await shoot(M, A); await M.secs(0.15);
  }, ["Hollowed Wolves coming in past the hunters' tents: their names, levels and health bars float over them, the lever rifle's sights up, the magazine down to seven. Weak: the rifle covers the lead wolf.", "Elk Meadow (-48, 33). Staged: the pack spawned, the hunter cannot die.", "Feedback without opening a panel (the enemyHit, xp and loot lines in src/ui/hud.ts)."]),
  H('hurt', 'Taking a hit', SPOT.field, {}, async (M, A) => {
    const [b] = foes(A, [['sw_boar', 3, 2.5]]);
    await M.secs(0.3);
    A.g.game.player.damage(38, b.pos, 'sw_boar'); await M.secs(0.35);
  }, ["A Bristle Boar gores the hunter: a red arc on the ring round the hunter points to where the blow came from, and health drops to 116 of 136.", "Elk Meadow (-48, 33). Staged: the boar spawned and the blow dealt by script.", "The hunter must always know where a hit came from (dmgFrom in src/ui/hud.ts)."]),
  H('legend', 'A legend: Old Whitemuzzle', SPOT.field, {}, async (M, A) => {
    foes(A, [['el_whitemuzzle', 9, 0], ['sw_wolf', 12, -3], ['sw_wolf', 12, 3]]);
    await M.secs(1.2);
  }, ["Old Whitemuzzle with her pack: a legend gets the big bar across the top with her name and \"Legend of the Forest\", her title \"Alpha of the Wolfden\" in large gold letters, and a gold name plate over her. Weak: she runs in behind the hunter, and in portrait the large title prints over the bar's own name.", "Staged in Elk Meadow (-48, 33); she lives at Greyjaw Den. Spawned and set on the hunter.", "Ten named legends hold the side places, one per haunt (ELITES in src/game/data/enemies.ts)."]),
  H('boss-bar', 'The boss bar: Garrick Vane', { near: 'lookout_top', dir: [1, 1], d: 6 }, { level: 6 }, async (M, A) => {
    const p = A.at('lookout_top');
    A.spawn('bs_chief', p.x, p.z, { y: p.y, aggro: true });
    M.cam({ yaw: A.g.rig.yaw + 0.3, pitch: 0.1, dist: 1.3 });
    await M.secs(2.2);
  }, ["Garrick Vane on the top landing of Cinder Lookout, the bell over the hunter's head: the boss bar across the top with his counter under his name, \"Ring the bell as Vane takes aim\", and his taunt as a subtitle. Weak: in landscape the subtitle covers him.", "Cinder Lookout's top landing, at level 6. Staged: the chief spawned and set on the hunter.", "Each boss's bar says how he is beaten, and bosses talk as they fight (src/game/ai/counters.ts, bossPhase in src/ui/hud.ts)."]),
  H('talking', 'Talking: Maren Holt', SPOT.lodge, {}, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.id === 'npc:warden');
    const x = it.pos.x + 1.6, z = it.pos.z + 1.2;
    A.place(x, z, MS.yaw(x, z, it.pos.x, it.pos.z), it.pos.y);
    M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: 0, dist: 1 });
    await M.secs(1);
    A.g.hud.onUse(); await M.secs(1.5);
  }, ["Maren Holt, the Warden, at the lodge wall, her hand open as she talks: \"See that smoke? That's Barrow Sawmill.\" Her line is typed in the dialogue box; the camera swings round to her and the rest of the HUD steps away while she talks.", "Hollow Lodge (-58, 116), at \"Smoke over Barrow\".", "Every quest is handed over face to face, and the main story is voiced (talk in src/game/game.ts; the dialogue box in src/ui/hud.ts)."]),
  H('prompt', 'The use prompt', { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' }, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.id === 'ride:whisper_lift');
    A.place(it.pos.x + 1.2, it.pos.z + 1.2, MS.yaw(it.pos.x + 1.2, it.pos.z + 1.2, it.pos.x, it.pos.z), it.pos.y);
    M.cam({ yaw: A.g.rig.yaw + 0.4, pitch: 0.02, dist: 1.1 });
    await M.secs(1);
  }, ["The hunter on the Whisper Lift's platform between its pale blue lanterns: the use prompt \"Ride the lift up to Silverbough\"; Lisse, the lift's tender, stands at the left in landscape.", "The Whisper Lift base (62, -48).", "One button for everything you can use; the prompt names the act (director.focus in src/game/director.ts)."]),
  H('riding-the-lift', 'Riding the Whisper Lift', { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' }, async (M, A) => {
    A.ride('whisper_lift', 0.55); M.cam({ yaw: A.g.rig.yaw + 2.4, pitch: -0.15, dist: 1.2 }); await M.secs(1.2);
  }, ["Riding the Whisper Lift: the hunter in the open timber cage beside a baggage chest, going up between the giants' trunks, other tree platforms and stairs in the haze above. The HUD stays up for the ride.", "The Whisper Lift, between the forest floor and Whisper Landing.", "The realms are joined by rides, not loading screens (RIDES in src/game/data/rides.ts)."]),
  H('bag', 'The bag', SPOT.lodge, {}, async (M, A) => { A.openPanel('bag'); await M.secs(0.6); },
    ['The bag: the 40-slot inventory holding tonics, an Amber Root Sample and a Resin Draught, the hunter\'s 75 silver, health, tonics and charm count beside it, and the Items, Loadout and Hunter tabs. The panel tabs run along the bottom in portrait, down the side in landscape and along the top on desktop.', 'The bag button under the minimap, or I on a keyboard.', 'One panel frame for bag, journal, map and settings, tabbed (src/ui/panels.ts).']),
  H('journal', 'The journal', SPOT.lodge, {}, async (M, A) => { A.openPanel('quests'); await M.secs(0.6); },
    ['The journal: the main story quest with its level, the lore sets (Hesketh\'s Journal, the Brakken Rune-Stones, the Silverbough Songleaves, Notes Left Indoors; 0 of 27 in all), the hunter\'s notebook of caches and puzzles, the lodge\'s Trophies and Deeds; beside the list the quest\'s text, step 1 of 8, its giver Maren Holt and its rewards (1,000 XP, 120 silver, the Barrow Service Pistol, two Resin Draughts).', 'The journal button under the minimap, or J.', 'Quests are tracked and read here (src/ui/panels.ts).']),
  H('map', 'The map', SPOT.lodge, {}, async (M, A) => { A.openPanel('map'); await M.secs(0.6); },
    ['The forest floor map, fogged where the hunter has not walked: Hollow Lodge with the quest marker and the hunter\'s arrow, the Stillwater, the South Track, the Heartpine and the Turning Stones to the north; a legend that now names benches, puzzles and hidden caches, zoom buttons, and tabs for the Mines, Canopy and Heartwood maps.', 'The map button, or M.', 'Four realms stacked in one place need four maps (MapPane in src/ui/panels.ts).']),
  H('settings', 'Settings', SPOT.lodge, {}, async (M, A) => { A.openPanel('gear'); await M.secs(0.6); },
    ["Settings: look sensitivity for touch, mouse and gamepad, invert look, click-to-toggle or hold for the sights, aim help, the fight view (through the sights or over the shoulder) and the minimap's turn; beside or under them the field view, \"Put your weapon away and hide the interface\". Weak: the volume sliders sit below the fold in every view.", "The settings button, or Esc.", "Phones differ: the quality and sensitivity are the player's (src/ui/panels.ts)."]),
  H('merchant', 'A merchant: Bess Carrow', SPOT.lodge, {}, async (M, A) => { A.openPanel('vendor', 'quartermaster'); await M.secs(0.6); },
    ['Bess Carrow, Lodge Quartermaster: Buy, Sell and Buy back tabs; tonics, herbs, resin, a recipe page, three charms, the Barrow Service Pistol and two "today only" goods (Raw Amber, an Antler Tine), with prices in silver and the Buy button greyed where the hunter\'s 75 silver is short; the Marshal\'s Six marked owned.', 'Hollow Lodge; talk to Bess Carrow.', 'Silver from hunting buys tonics, materials, recipes and charms; stock grows with the hunter\'s level and rare goods change each day (NPCS in src/game/data/npcs.ts; the shop in src/game/hobby/shop.ts).']),
  H('hunting-board', 'The hunting board', SPOT.lodge, {}, async (M, A) => { A.openPanel('hunt'); await M.secs(0.6); },
    ["Aldo Fenn's hunting board: \"Three expeditions open here at level 15\", then today's contracts (find a hidden cache, cull seven Bristle Boars, gather Weeping Pine), already in progress, and on desktop the bounties under them with Accept buttons. Weak: in portrait and landscape only the contracts fit.", "Hollow Lodge, the board by the porch.", "Daily contracts and repeatable hunts keep the forest worth walking after the story (src/ui/panels.ts); features/the-expedition-board shows it at level 15."]),
  H('level-up', 'Level up', SPOT.birch, { keep: true }, async (M, A) => {
    A.hideClutter(); const P = A.g.game.player; P.addXp(P.xpNext, 'story'); await M.secs(0.9);
  }, ['The level-up announcement across the middle of the screen as the hunter reaches level 5.', 'The South Track; levelling from 4 to 5.', 'Levels 1 to 15 over the five areas (levelUp in src/ui/hud.ts).']),
  H('new-quest', 'A new main quest', SPOT.lodge, { keep: true, realm: 'early' }, async (M, A) => {
    A.progress('mq2_tanner', 2); A.finish('mq2_tanner'); await M.secs(0.2); A.quiet();
    const q = A.g.game.quests;
    if (q.status('mq3_barrow') !== 'active') q.start('mq3_barrow', true);
    else A.g.bus.emit('questStarted', { quest: 'mq3_barrow' }); // already handed on: replay its announcement
    await M.secs(0.9);
  }, ['The new main quest "Smoke over Barrow" announced across the screen, and the tracker updated under the health bar.', 'Hollow Lodge, after "The Tanner\'s Trail".', 'The main story is nine quests long (QUESTS in src/game/data/quests.ts).']),
  H('the-workbench', 'The workbench', SPOT.lodge, {}, async (M, A) => { A.openPanel('craft', 'lodge'); await M.secs(0.6); },
    ["The Lodge Workbench: recipes (Pine Tonic, Resin Draught, Amber-Tipped Loads; the Sage Sachet locked until its page is bought) with what each needs against what the bag holds, and under them weapon work, the next upgrade of each gun for resin, ore and silver.", "The bench on the Hollow Lodge porch; walk up to it and use it.", "Gathered herbs, resin, ore and crystal turn into tonics, loads and better guns (BENCHES, RECIPES and UPGRADES in src/game/hobby/data.ts; the panel in src/ui/hobbyui.ts)."]),
  H('the-stash', 'The stash', SPOT.lodge, {}, async (M, A) => { A.openPanel('stash'); await M.secs(0.6); },
    ["The Lodge Stash: Store and Take tabs, each bag item with a Store button (All for a stack), a key item marked \"stays in the bag\"; the chest holds 24 and the bag 40.", "The chest at Hollow Lodge.", "A home to keep things in, so the bag stays light (src/game/home/; the panel in src/ui/homeui.ts)."]),
  H('the-hunter', 'The hunter sheet', SPOT.lodge, {}, async (M, A) => { A.openPanel('bag'); A.g.panels.bagView = 'hunter'; A.openPanel('bag'); await M.secs(0.6); },
    ["The Hunter sheet in the bag: level, experience to the next level, health, whether the hunter is rested and silver; damage per shot for every gun, body and weak spot; the load in the gun and charms worn; and the tallies of kills, falls, time, distance walked and ridden, trophies and deeds.", "The bag, Hunter tab.", "The numbers combat reads, in one place (the Hunter sheet in src/ui/homeui.ts)."]),
  H('hunters-chat', "The hunters' chat", SPOT.lodge, {}, async (M, A) => { A.hunterCall(); await M.secs(1.2); },
    ["The Hunters' Horn at the left: Tamsin Reed, another hunter in the woods, calls wolves at Weir Bank, with Mark it and Thanks replies; the hunter at Hollow Lodge with Maren Holt, Bess Carrow and Aldo Fenn round the porch.", "Hollow Lodge. Staged: the call made by script; in play the other hunters call what they see.", "The forest has other hunters in it, simulated, who talk (the chat in src/game/life/chat.ts and chatui.ts; the hunters in src/game/life/hunters.ts)."]),
  H('in-the-mines', 'Down in Brakkenhold', SPOT.market, { realm: 'mines' }, null,
    ['The HUD in the dwarven Market Hall: the area name and its level band (7 to 9) under the minimap, the hall\'s lamps and stalls behind, and four weapons in the bar at level 8.', 'Brakkenhold, the Market Hall (y -60).', 'The minimap follows the realm the hunter is in (src/ui/hud.ts).']),
);

// ======================================================================= combat

/**
 * a combat still: the hunter on a spot, foes [kind, ahead, right, opts] spawned round where he faces.
 * o.w a weapon drawn (first person) and fired o.shots times (o.hold s each) at foe o.target;
 * holstered, the game camera holds behind (o.turn, o.pitch, o.dist)
 */
const CB = (name, title, spot, o0, c) => ({
  id: 'combat/' + name, title, keep: true, weather: o0.weather, fastPump: o0.fastPump,
  async setup(M, A) {
    const o = M.lens(o0);
    A.god(true);
    await stage(M, A, spot, o);
    const es = foes(A, o.foes || []);
    A._foes = es;
    if (o.w) {
      A.draw(o.w); await M.secs(0.5);
      A.track(es[o.target ?? 0], o.at ?? 0.6); A.stick({ aim: !!o.aim }); await M.secs(0.25);
      for (let i = 0; i < (o.shots ?? 1); i++) { await shoot(M, A, o.hold ?? 0.12, !!o.aim); if (i < (o.shots ?? 1) - 1) await M.secs(o.gap ?? 0.35); }
      if (o.drawn) { A.stick({ aim: !!o.aim, fire: true }); await M.secs(o.drawn); }
    } else {
      M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0), pitch: o.pitch ?? 0.02, dist: o.dist ?? 1.2, fov: o.fov });
    }
    await M.secs(o.wait ?? 0.3);
    A.hideClutter();
  },
  ...cap(c),
});

/** a boss: the hunter d metres out from the arena along dir, the boss at its centre, set on him */
const BS = (name, title, loc, dir, d, kind, o0, c) => ({
  id: 'combat/' + name, title, keep: true,
  async setup(M, A) {
    const o = M.lens(o0);
    A.god(true);
    await stage(M, A, { near: loc, dir, d }, o);
    const p = A.at(loc);
    A._foes = [A.spawn(kind, p.x, p.z, { y: p.y, aggro: true })];
    if (o.w) { A.draw(o.w); await M.secs(o.wait ?? 1.6); A.track(A._foes[0], o.at ?? 0.6); await M.secs(0.4); }
    else { M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0), pitch: o.pitch ?? 0.12, dist: o.dist ?? 1.3, fov: o.fov }); await M.secs(o.wait ?? 2); }
    A.hideClutter();
  },
  ...cap(c),
});

MEDIA_SHOTS.push(
  // ---------------------------------------------------------------- the weapons
  CB('lodge-rifle', 'The Lodge Rifle against a wolf', SPOT.track, { realm: 'early', level: 1, w: 'rifle', foes: [['sw_wolf', 10, -1]], shots: 1, at: 0.6, wait: 0.05 },
    ["The Lodge Rifle, the hunter's first gun, fired at a Hollowed Wolf on the South Track: 112 and +11 experience over the wolf, the magazine down to four. Weak: the wolf is small down the track, and in landscape the hunter's own dark glove fills the right edge behind the buttons.", "The South Track (2, 236), at level 2. Staged: the wolf spawned.", "Every hunter starts with a short bolt-action from the lodge (WEAPONS.rifle in src/game/data/weapons.ts)."]),
  CB('ashwood-bow', "The Ashwood Hunting Bow", SPOT.field, { level: 2, w: 'bow', foes: [['sw_wolf', 10, -4], ['sw_wolf', 12, -7]], shots: 0, drawn: 0.9, aim: true },
    ["The Ashwood Hunting Bow drawn in first person, a Hollowed Wolf coming in through the ferns under the crosshair, amber cracks along its back, a second behind it.", "Elk Meadow (-48, 33), at level 2. Staged: the wolves spawned and set on the hunter.", "Silent, drawn and loosed, harder the longer the draw (WEAPONS.bow in src/game/data/weapons.ts)."]),
  CB('marshals-six', "The Marshal's Six against a boar", SPOT.field, { level: 3, w: 'revolver', foes: [['sw_boar', 10, -5]], shots: 2, at: 0.6 },
    ["The Marshal's Six revolver fired at a Bristle Boar across the meadow: 48 over the boar, the cylinder down to four, tents and a lookout behind. Weak: the boar is small at this range.", "Elk Meadow (-48, 33), at level 3. Staged.", "The sidearm: six quick shots, a slow reload (WEAPONS.revolver)."]),
  CB('lever-rifle', "Holt's Lever Rifle against a stag", SPOT.field, { level: 4, w: 'lever', foes: [['sw_stag', 11, -3, { aggro: false }]], shots: 0, at: 0.7, fastPump: false },
    ["Holt's Lever Rifle at the hip, brass receiver and wooden fore-end, a Hollowed Stag standing across the meadow by the hunters' tents. Weak: the stag is far off; its name plate reads first.", "Elk Meadow (-48, 33), at level 4. Staged.", "Every creature has a weak point for extra damage; the stag's is its antler crown (weakPoint in src/game/data/enemies.ts)."]),
  CB('service-pistol', 'The Barrow Service Pistol against hounds', SPOT.poachers, { level: 5, w: 'pistol', foes: [['ar_hound', 11, -1.5], ['ar_hound', 13, 2]], shots: 2, gap: 0.15, wait: 0.05 },
    ["The Barrow Service Pistol fired twice at two Ashcloak Hounds running in past the camp fire: damage over the first, the magazine down to twelve.", "Ashcloak Camp (-112, -62), at level 5. Staged.", "Quick, light and accurate; hounds hunt in a pack (WEAPONS.pistol; behavior pack in src/game/data/enemies.ts)."]),
  CB('windlass-crossbow', "Vane's Windlass Crossbow against a poacher", SPOT.poachers, { level: 6, w: 'crossbow', foes: [['ar_gunner', 16, 0]], shots: 1, aim: true, at: 0.92 },
    ["Vane's Windlass Crossbow through its ring sight, the limbs right across the frame: 242 and +38 experience, a one-shot kill on an Ashcloak Poacher.", "Ashcloak Camp (-112, -62), at level 6. Staged.", "Garrick Vane's own crossbow, the reward for beating him: heavy, slow single bolts (WEAPONS.crossbow)."]),
  CB('surveyors-carbine', "The Surveyor's Carbine against crawlers", SPOT.glimmer, { realm: 'mines', w: 'ar15', foes: [['bk_crawler', 8, -1.5], ['bk_crawler', 9, 1.5], ['bk_crawler', 11, 0]], shots: 1, hold: 0.7, at: 0.5 },
    ["The Surveyor's Carbine on full auto into Cave Crawlers on the floor of Glimmerdeep, big spiders with banded glowing backs, damage over the swarm, crystals behind.", "Glimmerdeep, under Brakkenhold, at level 8. Staged.", "The only automatic weapon, from the surveyor's cache: made for swarms (WEAPONS.ar15; behavior swarm)."]),
  CB('thunderbore', 'The Thunderbore against an automaton', SPOT.foundry, { realm: 'mines', w: 'thunderbore', foes: [['bk_auto', 10, 0]], shots: 1, hold: 1.1, at: 0.62, wait: 0.9 },
    ["The dwarven Thunderbore, its barrel glowing in bands, just fired at a Rogue Automaton across the Foundry, smoke still hanging, three charges left. Weak: the automaton is small and dark at the far side.", "The Foundry, Brakkenhold, at level 8. Staged.", "The forge's reward: hold to charge, release for one huge shot (WEAPONS.thunderbore, mode charge)."]),
  CB('starstring', 'The Starstring against a gloomwing', SPOT.plaza, { realm: 'canopy', w: 'starstring', foes: [['sb_gloom', 11, 2]], shots: 0, drawn: 0.45, aim: true, at: 0.5 },
    ["The elven Starstring drawn on a Gloomwing that comes down past the Heartpine's bough, the owl under the crosshair, pale blue light along the bow. Weak: the bow's glowing limb cuts right across the frame.", "Silverbough Plaza, at level 12. Staged.", "The elves' bow, the last weapon: drawn like the hunting bow but far stronger (WEAPONS.starstring)."]),
  // ---------------------------------------------------------------- the creatures
  CB('the-bear', 'An Ashridge Bear', SPOT.crag, { level: 5, w: 'revolver', foes: [['ar_bear', 10, 0]], shots: 0, at: 0.6, wait: 0.6 },
    ["An Ashridge Bear coming down the path between the banks at the foot of the crag, birches behind, the revolver up.", "Foot of the Crag (-104, -98), at level 5. Staged.", "The bear is the brute: slow, a lot of health, a heavy swipe (ar_bear, behavior brute)."]),
  CB('poachers-firing', 'Ashcloak poachers shooting back', SPOT.poachers, { level: 5, foes: [['ar_gunner', 14, -3], ['ar_skirm', 10, 3]], dist: 1.3, wait: 1.6 },
    ["Ashcloak people fighting back by their camp fire: a Trapper closing on the hunter, a Poacher holding back beyond, a red arc showing where the last hit came from.", "Ashcloak Camp (-112, -62), at level 5. Staged.", "People fight differently from beasts: gunners hold range, trappers close in (behavior gunner and skirmisher)."]),
  CB('deepwing-bats', 'Deepwing bats', SPOT.glimmer, { realm: 'mines', w: 'ar15', foes: [['bk_bat', 9, -1.5], ['bk_bat', 10, 1.5]], shots: 0, at: 0.5, wait: 0.35, fastPump: false },
    ["Two Deepwing Bats beating toward the hunter across Glimmerdeep, the crosshair red on the nearer, violet and blue crystals and the cart trestle behind, the first dive marked in orange on the ground. Weak: black bats on dark rock; in landscape one hides behind the other.", "Glimmerdeep, Brakkenhold, at level 8. Staged.", "Fliers dive and pull away (bk_bat, behavior diver)."]),
  CB('bastion', 'A Bastion Automaton', SPOT.foundry, { realm: 'mines', w: 'pistol', foes: [['bk_turret', 10, 0]], shots: 0, at: 0.6, wait: 0.9 },
    ["A Bastion Automaton, the hold's fixed gun, firing across the Foundry's wet floor, its shots glowing on the way in, a red arc round the crosshair. Weak: the gun itself is small in the dark.", "The Foundry, Brakkenhold, at level 8. Staged.", "A turret that never moves: break its line of sight (bk_turret, behavior turret)."]),
  CB('bough-sentinel', 'A Bough Sentinel', SPOT.bridge, { realm: 'canopy', w: 'pistol', foes: [['sb_sentinel', 9, 0]], shots: 0, at: 0.6, wait: 0.5 },
    ["A Bough Sentinel under the pavilion on Dawnward Bridge, about to loose: its aim shows as a broad orange cone and a bright bolt gathers in front of it. Weak: the cone and bolt hide most of the guard.", "Dawnward Bridge, Silverbough (y 131), at level 12. Staged.", "Every blow is shown before it lands (the tells in src/game/tellfx.ts); its weak point is the amber knot in its chest (sb_sentinel)."]),
  CB('hollow-wisps', 'Hollow wisps', SPOT.plaza, { realm: 'canopy', foes: [['sb_wisp', 8, -2.5], ['sb_wisp', 9, 2.5]], dist: 1.3, wait: 0.9 },
    ["Two Hollow Wisps, small white lights with name plates, over the plaza among the elves, their orange beams crossing the deck toward the hunter.", "Silverbough Plaza, at level 12. Staged.", "Casters keep their distance and throw light (sb_wisp, behavior caster)."]),
  CB('greywood-stalkers', 'Greywood stalkers', SPOT.hushward, { realm: 'heart', foes: [['hu_stalker', 8, -2.6], ['hu_stalker', 9, 2.4], ['hu_stalker', 12, 1]], dist: 1.2, wait: 0.7 },
    ["Three Greywood Stalkers on the Hushward Track, pale spotted wolves spread out round the hunter, one with its rush marked on the ground in orange.", "The Hushward Track (-3, -231), the Hush, at level 14. Staged.", "The Hush is the last band, levels 13 to 15; its wolves are the stalkers (hu_stalker)."]),
  CB('greywood-treant', 'A Greywood Treant', SPOT.hushward, { realm: 'heart', w: 'revolver', foes: [['hu_treant', 15, 0]], shots: 0, at: 0.55, wait: 0.6 },
    ["A Greywood Treant, a walking tree as tall as the young pines, coming down the Hushward Track toward the revolver.", "The Hushward Track (-3, -231), at level 14. Staged.", "The forest itself turned on the hunter (hu_treant, behavior brute)."]),
  CB('amber-eyed-wolf', 'A rare: the Amber-Eyed Wolf', SPOT.field, { level: 3, w: 'revolver', foes: [['sw_wolf', 9, -4, { rare: true }]], shots: 0, at: 0.6, wait: 0.4 },
    ["An Amber-Eyed Wolf, the rare form of the Hollowed Wolf, its name plate in blue, trotting in across the meadow.", "Elk Meadow (-48, 33), at level 3. Staged: spawned rare.", "Every creature has a rare form with better loot (rareName in src/game/data/enemies.ts)."]),
  // ---------------------------------------------------------------- the legends
  CB('sootpaw', 'Legend: Sootpaw', SPOT.crag, { level: 6, w: 'revolver', foes: [['el_sootpaw', 11, 0]], shots: 0, at: 0.6, wait: 0.5 },
    ["Sootpaw, Legend of the Forest, a great bear coming down the path at the foot of the crag, the legend bar and her title \"Keeper of the Bear Cave\" across the top, the revolver up.", "Staged at the foot of the crag; she keeps Cinderden.", "A legend is a named, stronger form of a creature (el_sootpaw)."]),
  CB('unit-seven', 'Legend: Unit Seven', SPOT.station, { realm: 'mines', foes: [['el_unit_seven', 7, 2.5]], dist: 1.3, wait: 1, turn: 0.3 },
    ["Unit Seven, the Rust Warden, a legend automaton on the rails of Cobbleworth Station, the legend bar and his title across the top, the hunter on the platform at the left.", "Cobbleworth Station, Brakkenhold. Staged.", "el_unit_seven in src/game/data/enemies.ts."]),
  CB('the-thornwarden', 'Legend: the Thornwarden', SPOT.bridge, { realm: 'canopy', foes: [['el_thornwarden', 6, 2.2]], dist: 1.3, wait: 0.7, turn: 0.2, l: { turn: 0.35 }, d: { turn: 0.35 } },
    ["The Thornwarden, Guardian of the West Bridge, a tall wooden sentinel with pale blue blades for arms, under the pavilion on the round deck, the hunter at the left by the rail.", "Staged on Dawnward Bridge; he guards Duskward Bridge.", "el_thornwarden in src/game/data/enemies.ts."]),
  CB('old-greybark', 'Legend: Old Greybark', SPOT.hushward, { realm: 'heart', w: 'revolver', foes: [['el_greybark', 16, 0]], shots: 0, at: 0.55, wait: 0.6 },
    ["Old Greybark, Eldest of the Greywood, a treant legend striding down the Hushward Track under the legend bar.", "The Hushward Track (-3, -231), at level 14. Staged; he walks the Greywood.", "el_greybark in src/game/data/enemies.ts."]),
  // ---------------------------------------------------------------- the bosses
  BS('garrick-vane', 'Boss: Garrick Vane', 'lookout_top', [1, 1], 6, 'bs_chief', { level: 6, turn: 0.3, l: { turn: 0.45 } },
    ["Garrick Vane, Chief of the Ashcloaks, in his wide hat under the roof of Cinder Lookout, the bell hanging between him and the hunter, the boss bar with his counter across the top and his taunt \"A Warden. Up all those stairs, just to die at the top.\"", "Cinder Lookout's top landing, at level 6. Staged: spawned and set on the hunter.", "The first boss, ending the Ashridge chapter (bs_chief in src/game/data/enemies.ts)."]),
  BS('the-taproot-engine', 'Boss: the Taproot Engine', 'deep_arena', [0, 1], 14, 'bs_engine', { realm: 'deep', level: 13, turn: 0.22 },
    ["The Taproot Engine, a brass machine twice the hunter's height with a glowing green core, on its round floor between brick columns: \"The engine shudders awake. Amber light floods its pipes.\"", "The deep arena (0, -222, 0), at level 13. Staged.", "The second boss, at the bottom of the lost mine (bs_engine)."]),
  BS('ashmantle', 'Boss: Ashmantle', 'stones', [-1, 0.3], 15, 'bs_ashmantle', { realm: 'heart', w: 'starstring', at: 0.6, wait: 2.6 },
    ["Ashmantle behind the stone table among the Listening Stones, his rush already marked in orange right up to the hunter, the Starstring drawn. Weak: the table hides most of him.", "The Listening Stones (106, -196), the Hush, at level 14. Staged.", "One of the Hush's world bosses (bs_ashmantle)."]),
  BS('the-tarnmother', 'Boss: the Tarnmother', 'undertarn', [-1, 0.7], 12, 'bs_tarnmother', { realm: 'heart', w: 'starstring', at: 0.5 },
    ["The Tarnmother, a giant spider-crawler with a banded glowing back and green eyes, on the stone shore of the Undertarn, the Starstring drawn.", "The Undertarn, Brakkenhold, at level 14. Staged.", "A world boss under the hold (bs_tarnmother)."]),
  BS('stormcrest', 'Boss: Stormcrest', 'highbough', [0, 1], 8, 'bs_stormcrest', { realm: 'heart', w: 'starstring', at: 0.5 },
    ["Stormcrest, a great owl hanging over the highest deck against the low sun, the Starstring drawn.", "Highbough, Silverbough (y 146), at level 14. Staged.", "A world boss in the crowns (bs_stormcrest)."]),
  BS('the-hollow-king', 'Boss: the Hollow King', 'crown', [0, 1], 14, 'bs_king', { realm: 'heart', turn: 0.22 },
    ["The Hollow King on the crown: a tall stag with glowing orange antlers that reach out of the frame, the boss bar and his line \"The crown is mine to keep. Go down, little hunter.\"", "Crown of the Heartpine (0, 222, 0), at level 14. Staged.", "The last boss; his fall ends the story (bs_king)."]),
);

// ======================================================================= features

/** a feature still; fn stages it after the spot (o: weather, keep, natural, god, and any stage option; p, l and d keys hold per-view overrides) */
const FT = (name, title, spot, o0, fn, c) => ({
  id: 'features/' + name, title, keep: o0.keep, weather: o0.weather, natural: o0.natural, shake: o0.shake, fastPump: o0.fastPump, family: o0.family, parties: o0.parties, scene: o0.scene,
  async setup(M, A) { const o = M.lens(o0); if (o.god !== false) A.god(true); await stage(M, A, spot, o); if (fn) await fn(M, A); },
  ...cap(c),
});

/** the hunter beside interactable `id` (director.interactables), the camera turned by `turn` */
async function beside(M, A, id, o = {}) {
  o = M.lens(o);
  const it = A.g.director.interactables.find((i) => i.id === id);
  const dx = o.dx ?? 1.4, dz = o.dz ?? 1.4, x = it.pos.x + dx, z = it.pos.z + dz;
  A.place(x, z, MS.yaw(x, z, it.pos.x, it.pos.z), it.pos.y);
  M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0.4), pitch: o.pitch ?? 0.02, dist: o.dist ?? 1.1, fov: o.fov });
  await M.secs(o.secs ?? 1);
  return it;
}

/** on ride `id`, `at` of the way, the camera turned by turn from the direction of travel */
async function riding(M, A, id, at, o = {}) {
  o = M.lens(o);
  A.ride(id, at);
  M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0), pitch: o.pitch ?? 0, dist: o.dist ?? 1.2, fov: o.fov });
  await M.secs(o.secs ?? 1.2);
}

MEDIA_SHOTS.push(
  // ---------------------------------------------------------------- weather and light
  FT('dawn-mist', 'The dawn mist', SPOT.track, { weather: 'mist' }, null,
    ["The South Track at the start of a session in the dawn mist: the hunter between puddled ruts, the far trunks fading to a warm pale grey.", "The South Track (2, 236), looking north; the mist burns off over the first two and a half minutes of any session.", "The forest wakes as the hunter walks in (src/world/weather.ts)."]),
  FT('clear-morning', 'The same view, the mist burnt off', SPOT.track, {}, null,
    ["The same view once the mist has burnt off: the far trunks show further back and the signpost stands clear. Weak: at this lens the difference from the misty take is small.", "The South Track (2, 236).", "There is no day cycle: one low morning sun stands all day (SUN_DIR in src/core/gfx.ts), so mist and rain are what change the light."]),
  FT('rain', 'A passing shower', SPOT.track, { weather: 'rain' }, null,
    ["The same view in a passing shower: the light goes flat and grey, rain streaks cross the hunter and the puddles, the far trees fade.", "The South Track (2, 236); showers pass over now and then.", "Rain is the game's weather; it comes and goes on its own (src/world/weather.ts)."]),
  // ---------------------------------------------------------------- rides between the realms
  FT('the-lodge-horse', 'The lodge horse', SPOT.birch, {}, async (M, A) => {
    A.mountUp('horse', A.g.rig.yaw);
    await M.secs(0.5);
    A.stick({ my: 1 }); await M.secs(2.5);
    M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: 0.04, dist: 1.2 });
    await M.secs(0.6);
  }, ["The hunter on the lodge horse on the Birch Run, a lamp post and the footbridge ahead, birches to either side. Weak: a giant pine's trunk takes the right of the frame.", "The Birch Run (3, 196). Staged: the horse called and mounted by script.", "Horses, elk and rams carry the hunter faster than a walk (src/game/mount.ts; the stable at Hollow Lodge)."]),
  FT('the-whisper-lift', 'The Whisper Lift', { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' }, async (M, A) => { await riding(M, A, 'whisper_lift', 0.8, { turn: 2.6, pitch: -0.25, dist: 1.4 }); },
    ["The hunter in the Whisper Lift's open timber cage near the top, pale blue lanterns at its corners, a giant trunk beside it and the forest in haze below.", "The Whisper Lift, from the forest floor (62, -48) up to Whisper Landing.", "The way up to the elven city: the realms are joined by rides, not loading screens (whisper_lift in src/game/data/rides.ts)."]),
  FT('the-glimmerdeep-line', 'The Glimmerdeep Line', SPOT.station, { realm: 'mines' }, async (M, A) => { await riding(M, A, 'cart_glimmer', 0.82, { turn: 0.2, pitch: 0.05 }); },
    ["The hunter in a mine cart coming out of its tunnel into Glimmerdeep, the cart tipping down the trestle, violet and blue crystals all over the cave wall behind.", "From Cobbleworth Station to Glimmerdeep, Brakkenhold; near the end of the run.", "The cart line joins the hold to the crystal cavern (cart_glimmer in src/game/data/rides.ts)."]),
  FT('the-alder-canoe', 'The Alder Canoe', SPOT.lodge, {}, async (M, A) => { await riding(M, A, 'canoe_run', 0.35, { turn: 0.5, pitch: 0.02 }); },
    ["The hunter in the Alder Canoe on dark green water, birches on the near bank and a giant trunk behind.", "The canoe run from Alder Watermill to the Old Bridge.", "Rivers are a way across (canoe_run in src/game/data/rides.ts)."]),
  FT('the-fire-line', 'The Fire-Line zipline', { near: 'lookout_top', dir: [1, 1], d: 4 }, { level: 6 }, async (M, A) => { await riding(M, A, 'zip_crag', 0.3, { turn: 0.3, pitch: -0.2, dist: 1.3 }); },
    ["The hunter hanging by both hands from the Fire-Line zipline, going down through the crowns past the top of a spruce.", "From the lookout's top landing down to Barrow Sawmill.", "The fast way down after the climb (zip_crag in src/game/data/rides.ts)."]),
  FT('the-deep-lift', 'The Deep Lift', SPOT.foundry, { realm: 'deep' }, async (M, A) => { await riding(M, A, 'deep_lift', 0.5, { turn: 2.6, pitch: -0.1 }); },
    ["The hunter in the Deep Lift's cage in the red dark of the First Gallery, lamps on the timbers, a bracket of glowing fungus on the rock.", "From the Deep Lift Head down to the lost deep mine.", "The lost mine is below the hold (deep_lift in src/game/data/rides.ts)."]),
  // ---------------------------------------------------------------- doors, targets and things to find
  FT('the-crown-gate', 'The Crown Gate', { near: 'crowngate', dir: [0.5, 1], d: 3 }, { realm: 'canopy' }, null,
    ["The hunter before the Crown Gate: a dark pointed door in the Heartpine's trunk, a ring of small lights turning in it, lamps to either side.", "The Crown Gate on the Heartpine, Silverbough (y 166).", "Doors join the realms; the Heartwood opens late in the story (src/world/doors.ts)."]),
  FT('a-journal-page', 'A collectible: a journal page', SPOT.lodge, {}, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.kind === 'collectible' && i.id.includes('jn_2'));
    if (it) await beside(M, A, it.id, { dx: 1, dz: -1.8, turn: 0.4 });
  }, ["The hunter beside the boardwalk of Stillwater Dock with the prompt \"Pick up Journal, page 2\", two boats moored along it, giants pale across the water. Weak: the hunter stands in the water behind the dock and shows only to the shoulders.", "Stillwater Dock (-66, 146); eight journal pages across the forest floor.", "Lore sets of eight, one per realm, each with a charm for finishing it (COLLECTIBLES in src/game/data/collectibles.ts)."]),
  FT('a-rune-stone', 'A collectible: a rune-stone', SPOT.market, { realm: 'mines' }, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.kind === 'collectible' && i.id.includes('rn_2'));
    if (it) await beside(M, A, it.id, { dx: 1.8, dz: 1.2, turn: 0.4 });
  }, ["In the Market Hall, by the stalls and under the bunting: the prompt \"Pick up Rune-Stone of the Market\". Weak: the stone itself is a small light behind the hunter.", "The Market Hall, Brakkenhold; eight stones in the hold.", "The hold's founding records (COLLECTIBLES, set runes)."]),
  FT('a-songleaf', 'A collectible: a songleaf', SPOT.bridge, { realm: 'canopy' }, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.kind === 'collectible' && /sl_|song/.test(i.id) && Math.hypot(i.pos.x - 66, i.pos.z - 10) < 20);
    if (it) await beside(M, A, it.id, { dx: 1.8, dz: 1.2, turn: 0.4 });
  }, ["On the Dawnward Bridge landing, a small pale leaf glowing over the boards and the prompt \"Pick up Songleaf of Crossing\".", "Dawnward Bridge, Silverbough; eight songleaves in the city.", "The elves' songs, one leaf at a time (COLLECTIBLES, set songleaves)."]),
  // ---------------------------------------------------------------- happenings, swimming, levels, death
  FT('a-happening', 'A happening: the howl at the dock', { at: [-58, 126], look: [-65, 142] }, { natural: true, keep: true, fastPump: false }, async (M, A) => {
    A.hideClutter();
    const hp = A.g.game.happenings; hp.reset(); // the story stage has the first howl heralded or running, and one runs at a time
    A._hap = hp.begin(1); // hp_dock_howl, second in HAPPENINGS (src/game/data/quests.ts) after the scripted first howl
    await M.secs(1.5);
  }, ["A happening under way by the hunting board: the tracker on the right names it and counts its wave, and the hunters' horn on the left has another hunter calling out with reply buttons. Weak: the board's post crowds the hunter.", "Between Hollow Lodge and Stillwater Dock (-58, 126); happenings start on their own near the hunter. Staged: started by script.", "The forest does not wait for the hunter: timed events with waves and rewards (src/game/happenings.ts; HAPPENINGS in src/game/data/quests.ts)."]),
  FT('swimming', 'Swimming the Stillwater', { at: [-82, 158], look: [-110, 195] }, { secs: 0.5, pitch: -0.35, dist: 1.5 }, async (M, A) => {
    // placed on the pond bed, the hunter floats up and swims; a few strokes toward the lodge
    await M.until(() => A.g.player.swimming, 300);
    A.stick({ my: 0.6 }); await M.secs(1.4); A.stick(null); await M.secs(0.3);
    M.note('swimming ' + A.g.player.swimming);
    A.hideClutter();
  }, ["The hunter swimming in the Stillwater, arms out in a stroke, one wide ring spreading on the dark water, the far bank in the sun. Weak: the body is lost under the surface.", "The Stillwater (-82, 158), the pond under Hollow Lodge, looking south-west away from the sun. Staged: put in deep water, a few strokes forward.", "Deep water is swum, not waded: past 1.3 m the hunter floats and strokes, and cannot sprint or crouch (MOVE.swimDepth in src/game/controller.ts)."]),
  FT('death', 'Falling', SPOT.meadow, { god: false, keep: true }, async (M, A) => {
    const [b] = foes(A, [['ar_bear', 3, 0]]);
    await M.secs(0.3);
    A.g.game.player.damage(99999, b.pos, 'ar_bear'); await M.secs(1.4);
  }, ["\"You have fallen. Ashridge Bear brought you down. You will wake at Hollow Lodge.\" The world goes almost black, the hunter and the bear two shadows in it.", "Elk Meadow. Staged: the bear spawned and the blow dealt by script.", "Death is short, and says what did it and where the hunter wakes (src/ui/deathnote.ts; RESPAWN_DELAY in src/game/director.ts)."]),
  FT('the-mines-map', 'The map of the mines', SPOT.market, { realm: 'mines' }, async (M, A) => { A.openPanel('map'); await M.secs(0.6); },
    ["The mines map: Brakkenhold's halls and caves as faint outlines under the fog, only the walked part lit, the quest route dashed from the hunter to its marker, a legend and zoom buttons.", "The map button, in Brakkenhold.", "Each realm has its own map; the tab follows the hunter (MapPane in src/ui/panels.ts)."]),
  FT('the-canopy-map', 'The map of Silverbough', SPOT.plaza, { realm: 'canopy' }, async (M, A) => { A.openPanel('map'); await M.secs(0.6); },
    ["The canopy map: Silverbough's ring of round decks and the bridges between them, the plaza lit in the middle, the quest route dashed out to the north-east.", "The map button, in the crowns.", "MapPane in src/ui/panels.ts."]),
  FT('loadout', 'The loadout', SPOT.lodge, { realm: 'canopy' }, async (M, A) => { A.openPanel('bag'); A.g.panels.bagView = 'loadout'; A.openPanel('bag'); await M.secs(0.6); },
    ["The loadout at level 12: the four quick slots, three empty charm slots and the arsenal, each weapon with its class and rarity colour and the slot it rides in.", "The bag, Loadout tab.", "Four weapons ride in the quick bar; charms add small edges (src/ui/panels.ts)."]),
  FT('the-ending', 'The ending', { near: 'crown', dir: [0, 1], d: 8 }, { realm: 'heart', keep: true }, async (M, A) => {
    A.finish('mq9_king');
    // main.ts waits 5.2 s of wall clock after the Hollow King falls, then the ending fades in over about 6 s of CSS transitions
    await new Promise((r) => setTimeout(r, 5600));
    await M.until(() => document.querySelector('.ph-end.on'), 600);
    await new Promise((r) => setTimeout(r, 7500));
    await M.secs(0.2);
  }, ["The ending card over the crown in gold light: \"The Heartpine Wakes\", the forest's fate in a few lines, \"The forest remembers its warden\", the hunter's level, tales finished and legends still roaming.", "Crown of the Heartpine, when main quest \"The Hollow King\" completes. Staged: the quest finished by script.", "The story ends but the zone is handed back to keep wandering (src/ui/ending.ts)."]),
  FT('a-new-weapon', 'A new weapon', SPOT.lodge, { keep: true, level: 6 }, async (M, A) => {
    A.hideClutter(); const P = A.g.game.player, h = A.g.hud;
    h.toasts.length = 0; h.toastCur = null; h.toastT = 0; h.feed.replaceChildren(); // the staged story's own weapon lines queue ahead in the one toast slot
    P.owned.delete('crossbow'); P.unlockWeapon('crossbow'); A.draw('crossbow'); await M.secs(0.9); // the story stage may already own it
  }, ["Vane's Windlass Crossbow just won: the \"New weapon\" line, and the crossbow raised in first person in front of Hollow Lodge and its people.", "After beating Garrick Vane; staged at Hollow Lodge.", "Weapons are story rewards, one per chapter (WEAPONS in src/game/data/weapons.ts)."]),
);

// ======================================================================= what V3 added

/** tap a conversation on to its line n (a tap may only finish the typing) */
async function toLine(M, A, n) { for (let i = 0; i < 12 && A.g.hud.lineI < n; i++) { A.g.hud.advance(); await M.secs(0.3); } }
/** walk up to person `ref` (an npc id) and speak: `n` lines on (a reply slot counts as one), `secs` into that line */
async function speak(M, A, ref, n = 0, secs = 1.5, o = {}) {
  o = M.lens(o);
  const it = A.g.director.interactables.find((i) => i.id === 'npc:' + ref);
  const dx = o.dx ?? 1.2, dz = o.dz ?? 1, x = it.pos.x + dx, z = it.pos.z + dz;
  A.place(x, z, MS.yaw(x, z, it.pos.x, it.pos.z), it.pos.y);
  M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0.5), pitch: 0, dist: 1 });
  await M.secs(1);
  A.g.hud.onUse(); await M.secs(0.4);
  await toLine(M, A, n);
  await M.secs(secs);
}
/** a hunting party (src/game/life/parties.ts: trail, hart or relief) at its work, the hunter d metres off at bearing ang */
async function party(M, A, id, ang, d, o = {}) {
  const pair = A.g.life.parties.pairs.find((p) => p.crew.id === id);
  for (let t = 0; t < 420 && !(pair.shift && pair.shift.stage === 'work'); t += 6) { A._parties = t; await M.frames(2); }
  A._parties += o.into ?? 6;
  const s = pair.shift, x = s.x + Math.sin(ang) * d, z = s.z + Math.cos(ang) * d, y = s.mines ? A.at('gatehall').y : null;
  M.note(id + ' ' + s.stage + ' at ' + s.x.toFixed(1) + ', ' + s.z.toFixed(1));
  A.place(x, z, MS.yaw(x, z, s.x, s.z), y);
  M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0.4), pitch: o.pitch ?? -0.02, dist: o.dist ?? 1 });
  await M.secs(o.secs ?? 2); A.hideClutter();
}
/** the ring of text the HUD shows now: a staged shot waits on it */
const seen = (t) => () => (document.getElementById('ui') || document.body).textContent.includes(t);

MEDIA_SHOTS.push(
  // ---------------------------------------------------------------- scenes
  FT('stillwater-the-first-visit', 'Stillwater, the first visit', { at: [-86, 130], look: [-103, 137] }, { step: 'mq1_tracks:pond', level: 1, keep: true, scene: true }, async (M, A) => {
    if (!A.g.cut.visit) A.g.cut.start('tracks');
    await M.until(() => A.g.cut.time > 2.5, 600); A.g.cut.freeze = true; await M.frames(2);
  }, ["A grey wolf stands by a burning torch on the shore and looks into the lens, a crack of glowing amber down its shoulder, the same amber breaking out of a root behind it. The HUD is gone but for Skip.", "Amber Shore on the Stillwater (-103, 137), when the hunter first tracks the wolves there in \"Amber in the Tracks\". Staged: the quest stepped to that point.", "A wild wolf should fear fire; this one does not. It is the first sign of the sickness, and the scene comes back at the end (src/game/stillwater.ts)."]),
  FT('stillwater-the-last-visit', 'Stillwater, the last visit', { at: [-56, 118], look: [-103, 137] }, { step: 'mq9_king:home', level: 14, keep: true, scene: true }, async (M, A) => {
    if (!A.g.cut.visit) A.g.cut.start('home');
    await M.until(() => A.g.cut.time > 2.75, 600); A.g.cut.freeze = true; await M.frames(2);
  }, ["The same shore and torch after the King is freed: the wolf's coat is whole, there is no amber in it or in the ground, and its head is low as it looks up.", "Amber Shore (-103, 137), at the walk home that ends \"The Hollow King\". Staged: the quest stepped to that point.", "The first scene played again with the sickness gone, so the change is seen, not told (src/game/stillwater.ts)."]),
  FT('the-deer-crossing', 'A doe and her calf cross the South Track', { at: [2.8, 223.4], look: [-1, 214] }, { step: 'mq9_king:home', level: 14, family: true, secs: 0.4 }, async (M, A) => {
    A.stick({ crouch: true }); M.cam({ yaw: A.g.rig.yaw + 0.22, pitch: 0.02, dist: 0.95 });
    await M.until(() => A.g.crossing.family && A.g.crossing.family.leaving > 2.9, 900); A.hideClutter();
  }, ["The hunter crouched at the edge of the South Track while a doe and her spotted calf cross it under the lamp, the signpost to Hollow Lodge at the right.", "The South Track (2.8, 223), after the King is freed. Staged: the quest stepped there; the hunter stands still, as the deer ask.", "A small thing the forest does once it is well: nothing to win, and they bolt if crowded (src/game/crossing.ts)."]),
  FT('field-view', 'The field view', { at: [0, 223.2], look: [0, 210] }, { step: 'mq9_king:home', level: 14, family: true, secs: 0.4 }, async (M, A) => {
    A.stick({ crouch: true }); A.watchForest(); A._face = null; M.cam({ yaw: 0.1, pitch: -0.05 });
    await M.until(() => A.g.crossing.family && A.g.crossing.family.leaving > 2.9, 900);
  }, ["The field view: the hunter and every control are gone, and a doe leads her calf over the track in low light.", "The South Track (0, 223), after the King is freed; Settings, Field view, or U.", "Put the weapon away and just look (the field view in src/ui/panels.ts)."]),
  FT('marens-cutting', 'Maren reads the root', SPOT.lodge, { step: 'mq1_tracks:report', level: 1, keep: true }, async (M, A) => { await speak(M, A, 'warden', 0, 1.9); },
    ["Maren holds a root cutting up to the lodge window, amber lit inside it: \"Amber. Running through the root like sap through a cut.\"", "Hollow Lodge, the report that ends \"Amber in the Tracks\".", "The first proof of the sickness is something she can hold; the main story is voiced and typed out (src/game/data/quests.ts, src/audio/speech.ts)."]),
  FT('marens-handoff', 'Maren hands over the revolver', SPOT.lodge, { step: 'mq1_tracks:report', level: 1, keep: true }, async (M, A) => { await speak(M, A, 'warden', 3, 2.8); },
    ["Maren holds a revolver out, grip first: \"Take this revolver. The Lodge rifle's a fine thing until there are six of them.\" Weak: the hunter's hand is out of frame in portrait and desktop.", "Hollow Lodge, the last line of the same talk.", "The gun changes hands in the scene, not in a reward box (src/world/warden.ts)."]),
  FT('a-word-with-dorrik', 'A word with Dorrik Emberhand', { near: 'forge', dir: [1, 0.5], d: 10 }, { step: 'mq6_forge:smith', level: 8, keep: true }, async (M, A) => { await speak(M, A, 'smith', 0, 1.6); },
    ["Dorrik Emberhand, the dwarf smith, before his bench and anvil in the cold forge: \"Look at it. Burning gold and giving no heat. Like a painting of a fire.\" Weak: the hunter's back takes the left third.", "The Great Forge, Brakkenhold, at the start of \"The Cold Forge\".", "The hold's trouble in one line, spoken where it can be seen (mq6_forge in src/game/data/quests.ts)."]),
  FT('a-word-with-ilenne', 'A word with Ilenne, Speaker of the Boughs', SPOT.plaza, { step: 'mq9_king:speaker', level: 14, keep: true }, async (M, A) => { await speak(M, A, 'speaker', 0, 1.6); },
    ["Ilenne, Speaker of the Boughs, white-haired in pale green on the plaza, tree platforms and rope bridges behind: \"You carried it up from the dark. I can feel it from here, like sun on a shut eyelid.\"", "Silverbough Plaza, bringing the heart-seed in \"The Hollow King\".", "The elves know the tree is waking (mq9_king in src/game/data/quests.ts)."]),
  // ---------------------------------------------------------------- the story answers back
  FT('the-amber-root', 'A quest target: the glowing root', { near: 'pond_n', dir: [1, 0.2], d: 6 }, { step: 'mq1_tracks:root', level: 1 }, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.ref === 'amber_root' || i.id.includes('amber_root'));
    await beside(M, A, it.id, { dx: 2.2, dz: 0.8, turn: 0.45, secs: 1.6 });
  }, ["A quest target: the glowing root at the foot of a pine on the shore, amber light in the split bark, its name over it and the prompt \"Cut a root sample\".", "Amber Shore, the second step of \"Amber in the Tracks\".", "Quest objects are found by their light, a name and a prompt (src/game/data/targets.ts)."]),
  FT('the-field-horn', 'Another way: the Ashcloak field horn', { at: [-108.5, -50.5], look: [-112, -56] }, { step: 'mq3_barrow:clear', level: 5, turn: -0.35, secs: 2 }, null, ["Another way through the poachers' camp: the Ashcloak field horn on its post between the tents, marked \"Alternative route\", the tracker reading \"Break the camp or sound the field horn\". Weak: the camera looks steeply down and the horn is a small pale shape.", "Ashcloak Camp (-112, -56), \"Smoke over Barrow\".", "A fight that can be won another way; the horn draws the camp off (src/world/rescue.ts)."]),
  FT('the-steam-sluice', 'Another way: the steam sluice', { at: [115.2, -76.6, -33], look: [113, -80] }, { step: 'mq5_seal:gatehall', level: 7, secs: 2, turn: -0.35 }, null, ["Another way through the Gate Hall: the steam sluice's red wheel on its pipe, its name over it, the long pillared hall and its braziers beyond.", "The Gate Hall, Brakkenhold, \"The Brakkenhold Seal\".", "Clear the crawlers or open the sluice: both finish the step (mq5_seal in src/game/data/quests.ts)."]),
  FT('the-prism-lane', 'The prism lane', { near: 'glimmer_drift', dir: [-1, 0.2], d: 7 }, { step: 'mq5_seal:glimmer', level: 7, realm: 'mines', secs: 2 }, async (M, A) => {
    const q = A.g.game.quests; q.fieldCredit('mq5_seal', 'glimmer', q.station()); // the first prism, in the Shard Gallery, already broken: this is the second
    await M.secs(1); await M.until(seen('Shoot the crystal'), 900); await M.secs(0.25); A.hideClutter();
  },
    ["The Drift prism: a tall blue crystal alight in its copper housing on the tunnel floor, \"Shoot the crystal\", the tracker reading \"Shoot the open prism or hunt the swarm\". Weak: the tunnel is dark and the camera is pushed in on the hunter's shoulder.", "Glimmer Drift, Brakkenhold; the second of the two prisms.", "The copper jaws rise and drop, so the shot waits for the opening; a shot and a fight fill the same count (src/game/passages.ts)."]),
  FT('the-ward-knots', 'The knots of the Ward Bridge', { near: 'ward_east', dir: [1, -0.15], d: 6 }, { step: 'mq7_silverbough:wardpost', level: 10, secs: 2 }, null, ["The hunter on the Ward Bridge, a long rope bridge high over the forest: the first knot of amber hangs lit at the far post, \"Shoot the swinging knot or clear the guards\".", "The Ward Bridge's east arch, Silverbough, \"Above the Boughs\".", "Four knots, one after the other, on opposite rails: a marksman's way over (src/game/passages.ts)."]),
  FT('the-king-freed', 'The Hollow King freed', { near: 'crown', dir: [0, 1], d: 9 }, { step: 'mq9_king:king', level: 15, keep: true }, async (M, A) => {
    const p = A.at('crown'), k = A.spawn('bs_king', p.x, p.z, { y: p.y, aggro: true, yaw: 0 });
    await M.secs(0.6); A.g.sim.kill(k); await M.secs(3.4); A.hideClutter();
  }, ["The Hollow King freed: a tall stag with bare bone antlers stands quiet on the crown as the glow goes out of it, \"The amber pours out of him in a slow gold rain. He kneels. The antlers are bone again.\" Weak: the hunter stands across his legs.", "Crown of the Heartpine, the end of the last fight. Staged: the King brought down by script.", "He is set free, not killed (bs_king in src/game/data/enemies.ts; src/world/antlers.ts)."]),
  // ---------------------------------------------------------------- works, before and after
  FT('the-mill-before', 'Alder Watermill, the wheel still', { at: [142, 40], look: [134, 26] }, { step: 'mq2_tanner:board', level: 3, dist: 1.2, pitch: -0.04 }, null, ["Alder Watermill from the river before the hunter's work: the mossy wheel stands still and dry against the log house.", "Alder Watermill (134, 26), from the water at (142, 40).", "The first half of a pair; the mill's side quest mends it (sq_wheel in src/game/data/quests.ts)."]),
  FT('the-mill-after', 'Alder Watermill, the wheel turning', { at: [142, 40], look: [134, 26] }, { step: 'mq2_tanner:board', level: 3, dist: 1.2, pitch: -0.04 }, async (M, A) => { A.finish('sq_wheel'); A.quiet(); await M.secs(2.5); A.quiet(); },
    ["The same lens after \"The Wheel Stands Still\" is done: white water pours over the wheel and it turns.", "Alder Watermill (134, 26), from (142, 40). Staged: the side quest finished by script.", "The world keeps what the hunter mends; nothing extra is saved, it reads the quest log (src/game/works.ts)."]),
  FT('the-dam-before', 'The Alder below the mill, no way over', { at: [122, 56], look: [134, 49] }, { step: 'mq2_tanner:board', level: 3 }, null, ["The Alder below the mill before the hunter's work: broken posts on both banks and no way over, low sun through the trees. Weak: a birch trunk takes the right of the frame.", "Between Alder Watermill and Castor Weir, at (122, 56).", "The first half of a pair (src/world/millwork.ts)."]),
  FT('the-dam-after', 'The Alder footbridge', { at: [122, 56], look: [134, 49] }, { step: 'mq2_tanner:board', level: 3 }, async (M, A) => { A.finish('sq_wheel'); A.toStep('sq_dam:wolves'); A.quiet(); await M.secs(1.5); A.quiet(); },
    ["The same lens with the dam cleared: a railed footbridge stands on the old posts, right across the river.", "At (122, 56). Staged: the mill mended and the amber logs pulled by script.", "The crew builds it once the mill turns and the weir is clear (bridgeOpen in src/game/works.ts)."]),
  FT('the-forge-before', 'The Great Forge, cold', { near: 'forge', dir: [0.6, 1], d: 11 }, { step: 'mq6_forge:smith', level: 8, secs: 2 }, null, ["The Great Forge as the hunter first finds it: the hearth at the right a black square, the channels round the floor dry, wall lamps the only light.", "The Great Forge, Brakkenhold, at the start of \"The Cold Forge\".", "The first half of a pair (forgeLit in src/game/works.ts)."]),
  FT('the-forge-after', 'The Great Forge, lit', { near: 'forge', dir: [0.6, 1], d: 11 }, { step: 'mq6_forge:forged', level: 8, secs: 2 }, async (M, A) => { await M.secs(3.5); A.quiet(); }, ["The same lens with the forge relit: fire in the hearth, the hall's stone warmer round it.", "The Great Forge, late in \"The Cold Forge\". Staged: the quest stepped there.", "The hold's fire comes back and stays (forgeLit in src/game/works.ts)."]),
  // ---------------------------------------------------------------- expeditions and the lodge wall
  FT('the-expedition-board', 'The expedition board', SPOT.lodge, { step: 'mq9_king:home', level: 15 }, async (M, A) => {
    const h = A.g.game.expeditions.history; Object.assign(h.tracker, { runs: 2, trails: 3, master: 3 }); Object.assign(h.guide, { runs: 1, trails: 1, master: 1 });
    A.g.game.expeditions.read(true); A.openPanel('hunt'); await M.secs(0.6);
  }, ["Aldo Fenn's board at level 15: three expedition cards, \"White as a Birch\", \"Two Lamps Short\" and \"The Roots Drink First\", each with its pitch, its mastery rule, its trophy and two trails to pick from, gold stars by the trails already mastered; the day's contracts below.", "Hollow Lodge, the hunting board. Staged: some trails marked as run and mastered.", "Three careers, six trails, open again and again after the story (src/game/expeditions.ts)."]),
  FT('careers', 'The careers page', SPOT.lodge, { step: 'mq9_king:home', level: 15 }, async (M, A) => {
    const h = A.g.game.expeditions.history; Object.assign(h.tracker, { runs: 2, trails: 3, master: 3 });
    A.g.game.expeditions.read(true); A.journalPage('careers'); await M.secs(0.6);
  }, ["The journal's Careers page: \"Any 3 checks earn a pin. Wear all three together\", then each career with what it gives, its checks, and the expedition's trails with their stars.", "The journal, Careers and expeditions. Staged: \"White as a Birch\" run on both trails.", "Things done anywhere in the zone count toward a career (src/game/expeditions.ts, src/ui/expeditionui.ts)."]),
  FT('expedition-tracker-birch-run', 'Expedition: White as a Birch, by the Birch Run', { near: 'track_e', dir: [1, 0.3], d: 12 }, { step: 'mq9_king:home', level: 15 }, async (M, A) => { A.expedition('tracker', 0, 2); await M.secs(1.4); A.hideClutter(); }, ["Old Snowtip, a white stag with pale gold antlers, standing by a birch at the side of the track; the tracker reads \"Hold him in view\" and counts up.", "Stag Run, the last stop of the Birch Run trail. Staged: the run stepped to that stop.", "A hunt with no shot in it: watch from cover until he turns (the tracker posting in src/game/expeditions.ts)."]),
  FT('expedition-tracker-west-bank', 'Expedition: White as a Birch, by the west bank', { near: 'pond_n', dir: [1, 0.4], d: 3 }, { step: 'mq9_king:home', level: 15 }, async (M, A) => { A.expedition('tracker', 1, 0); await M.secs(1.4); A.hideClutter(); }, ["The first sign of the other trail: the hunter on the mossy bank of the Stillwater by a leaning trunk, a mark over the sign, \"Read the sign at Amber Shore\". Weak: the sign itself is hidden by the hunter.", "Amber Shore, the first stop of the West bank trail.", "Each expedition has two ways to go (src/game/expeditions.ts)."]),
  FT('expedition-guide-station', 'Expedition: Two Lamps Short, from the station', { near: 'market', dir: [-0.6, -1], d: 4 }, { step: 'mq9_king:home', level: 15, secs: 2 }, async (M, A) => { A.expedition('guide', 0, 1); await M.secs(1.4); M.cam({ yaw: A.g.rig.yaw + 2.6, pitch: 0.06, dist: 1.2 }); await M.secs(0.4); A.hideClutter(); }, ["Nell and Penn, two dwarves of the gate crew, with the hunter by the brazier in the Market Hall: \"Lead both to The Market Hall\".", "The Market Hall, the second stop of the Station trail.", "Bring both home on foot, and keep them close (the guide posting in src/game/expeditions.ts)."]),
  FT('expedition-guide-north-drift', 'Expedition: Two Lamps Short, out at the gate', { near: 'gate', dir: [-0.4, 1], d: 4.5 }, { step: 'mq9_king:home', level: 15 }, async (M, A) => { A.expedition('guide', 1, 3); await M.secs(1.4); A.hideClutter(); }, ["Penn, the hunter and Nell side by side on the rails before Brakkenhold Gate in daylight, the crew signal's two lamps ahead.", "Brakkenhold Gate, the last stop of the North Drift trail.", "Two lamps short below; two lamps lit again at the gate (src/game/expeditions.ts)."]),
  FT('expedition-keeper-glimmer', 'Expedition: The Roots Drink First, in Glimmerdeep', { near: 'glimmer', dir: [-1, -0.7], d: 3.2 }, { step: 'mq9_king:home', level: 15, secs: 2, turn: -0.5, pitch: -0.12 }, async (M, A) => { A.expedition('keeper', 0, 3); await M.secs(1); await M.until(() => A.g.game.expeditions.pulse > 0.68, 400); A.hideClutter(); }, ["A root spring in Glimmerdeep: a small bud glowing green among the crystals, \"Wake the bud at Glimmerdeep on green\".", "Glimmerdeep, the last stop of the Glimmer trail.", "The bud pulses; press on the green (the keeper posting in src/game/expeditions.ts)."]),
  FT('expedition-keeper-undertarn', 'Expedition: The Roots Drink First, by the Undertarn', { near: 'undertarn', dir: [-1, 0.7], d: 3.2 }, { step: 'mq9_king:home', level: 15, secs: 2, turn: -0.5, pitch: -0.12 }, async (M, A) => { A.expedition('keeper', 1, 3); await M.secs(1); await M.until(() => A.g.game.expeditions.pulse > 0.68, 400); A.hideClutter(); }, ["The same work by the black water: a green bud on the stone shore of the Undertarn, lamps on their piers, pale fungus lights along the far bank.", "The Undertarn, the last stop of the other trail.", "Two trails, two caves (src/game/expeditions.ts)."]),
  FT('the-trophy-wall', 'The trophy wall', SPOT.lodge, { step: 'mq9_king:home', level: 15 }, async (M, A) => {
    const g = A.g, W = g.home.wall, h = g.game.expeditions.history;
    for (const c of ['tracker', 'guide', 'keeper']) Object.assign(h[c], { runs: 1, trails: 1, master: 1 });
    g.game.expeditions.read(true); W.forEach((w, i) => { if (i % 3) g.game.home.trophies.add(w.id); });
    const c = W.reduce((a, w) => [a[0] + w.x / W.length, a[1] + w.y / W.length, a[2] + w.z / W.length], [0, 0, 0]);
    const n = W[0].plate.pos, dx = n.x - W[0].x, dz = n.z - W[0].z, l = Math.hypot(dx, dz) || 1;
    A.place(c[0] + (dx / l) * 3.4, c[2] + (dz / l) * 3.4, MS.yaw(dx, dz, 0, 0), c[1] - 1.4);
    M.cam({ yaw: A.g.rig.yaw, pitch: 0.02, dist: 0.9 }); await M.secs(1.6); A.hideClutter();
  }, ["Inside Hollow Lodge: rows of wooden plaques on the log wall, two in three with a trophy on them, a lamp overhead, a stair to the loft.", "Hollow Lodge, the lodge hall. Staged: two thirds of the trophies given by script.", "What the hunter has done hangs at home (src/game/home/)."]),
  // ---------------------------------------------------------------- the journal's own pages
  FT('the-field-sketches', 'The illustrated journal: the wolf and the flame', SPOT.lodge, { step: 'mq9_king:home', level: 14 }, async (M, A) => { A.journalPage('sketches', 'mq1_tracks:wolves'); await M.secs(0.6); }, ["The journal's field sketches: a drawn page, \"The wolf and the flame\", ink and wash of a wolf's head with a crack of amber beside a torch, notes under it in the hunter's hand.", "The journal, Field sketches. Staged: read at the end of the story.", "The story is kept as drawings that also say how to fight (src/ui/fieldnotes.ts)."]),
  FT('the-field-sketches-b', 'The illustrated journal: the fire bell', SPOT.lodge, { step: 'mq9_king:home', level: 14 }, async (M, A) => { A.journalPage('sketches', 'mq4_lookout:seal'); await M.secs(0.6); }, ["Another page, \"The fire bell\": the brass bell on its frame, and under it, \"A bullet on the rim just as Vane takes aim spoils his shot.\"", "The journal, Field sketches.", "Each boss's counter is there to look up (src/ui/fieldnotes.ts, src/game/ai/counters.ts)."]),
  FT('the-trophies-page', 'The journal: Trophies', SPOT.lodge, {}, async (M, A) => { ['rare:sw_wolf', 'rare:sw_boar'].forEach((t) => A.g.game.home.trophies.add(t)); A.journalPage('trophies'); await M.secs(0.6); }, ["The journal's Trophies page: two of 35 taken, the bosses and legends listed as \"Not yet sighted\", each with where it is found.", "The journal, Trophies, at level 4.", "A first kill of each boss, legend and rare beast hangs on the wall (src/game/home/)."]),
  FT('the-deeds-page', 'The journal: Deeds', SPOT.lodge, {}, async (M, A) => { A.journalPage('deeds'); await M.secs(0.6); }, ["The journal's Deeds page: 32 of them, each a line that says what to do and how far along it is, from riding every line and lift to opening every hidden cache.", "The journal, Deeds, at level 4.", "Small goals for a hunter who wanders (src/game/home/)."]),
  // ---------------------------------------------------------------- people on the roads
  FT('the-trail-crew', 'A hunting party: the trail crew at work', SPOT.birch, { parties: 100 }, async (M, A) => { await party(M, A, 'trail', 0.9, 3.6); }, ["The trail crew at work: Nessa Crow kneeling and Dell Firth standing over a fallen log by the road, in ochre capes, the hunter close by watching.", "The Reed Turn, off the west side of the zone. Staged: the party's shift run forward to its work.", "Three pairs of hunters come and go on their own rounds and can be found, asked and helped (src/game/life/parties.ts)."]),
  FT('the-hart-trackers', 'A hunting party: the hart trackers', SPOT.birch, { parties: 30, realm: 'heart' }, async (M, A) => { A.place(-3, -175); await party(M, A, 'hart', 0.9, 3.6); }, ["The hart trackers: Iona Penn kneeling over tracks on the road and Tobin Vale beside her, both in purple hoods, \"Reading tracks\" under their names.", "Hart's Glade, the Hush. Staged: the shift run forward.", "Each pair has its own ground and trade (src/game/life/parties.ts)."]),
  FT('the-pine-carriers', 'A hunting party: the Pine Carriers in the Gate Hall', { near: 'gatehall', dir: [0.3, 1], d: 5 }, { parties: 172, realm: 'mines', secs: 2 }, async (M, A) => { await party(M, A, 'relief', 0.5, 3.4); }, ["The Pine Carriers, Leta Vale and Berin Moss, in blue capes in the Gate Hall, their sacks set down before them, \"Unloading\".", "The Gate Hall, Brakkenhold. Staged: the shift run forward.", "A pair that walks between the forest and the hold (src/game/life/parties.ts)."]),
  // ---------------------------------------------------------------- gathering, caches, puzzles, benches
  FT('gathering-sage', 'Gathering: Hollow Sage', SPOT.birch, {}, async (M, A) => {
    const n = A.g.hobby.nodes.filter((o) => o.kind === 'herb').sort((a, b) => Math.hypot(a.x - 3, a.z - 196) - Math.hypot(b.x - 3, b.z - 196))[0];
    A.place(n.x + 0.9, n.z + 0.9, MS.yaw(n.x + 0.9, n.z + 0.9, n.x, n.z)); M.cam({ yaw: A.g.rig.yaw + 0.7, pitch: -0.1, dist: 0.9 }); await M.secs(1);
    A.g.hobby.use(); await M.secs(0.6);
  }, ["Picking Hollow Sage beside the road: purple flowers in the ferns, the prompt reading \"Gathering Hollow Sage\".", "The Birch Run, Stillwater Woods.", "Herbs, resin, ore and crystal feed the benches (src/game/hobby/)."]),
  FT('gathering-ore', 'Gathering: an ore seam', SPOT.market, { realm: 'mines' }, async (M, A) => {
    await M.until(() => A.g.hobby.nodes.some((o) => o.kind === 'ore'), 300);
    const n = A.g.hobby.nodes.find((o) => o.kind === 'ore');
    A.place(n.x + Math.sin(n.yaw) * 1.4, n.z + Math.cos(n.yaw) * 1.4, MS.yaw(n.x + Math.sin(n.yaw), n.z + Math.cos(n.yaw), n.x, n.z), n.y); M.cam({ yaw: A.g.rig.yaw + 0.6, pitch: -0.05, dist: 0.9 }); await M.secs(1.4);
    A.g.hobby.use(); await M.secs(0.6);
  }, ["Working an ore seam: a yellow-veined boulder at the foot of the Market Hall's stair, \"Gathering Ore Seam\", a lit cave mouth behind.", "The Market Hall, Brakkenhold.", "The hold's seams are for the forge bench (src/game/hobby/)."]),
  FT('a-hidden-cache', 'A hidden cache', SPOT.birch, { keep: true }, async (M, A) => {
    const c = A.g.hobby.caches[5];
    A.place(c.x + 1.1, c.z + 1.1, MS.yaw(c.x + 1.1, c.z + 1.1, c.x, c.z)); M.cam({ yaw: A.g.rig.yaw + 0.6, pitch: -0.1, dist: 0.95 }); await M.secs(1); A.hideClutter();
    A.g.hobby.use(); await M.secs(0.9);
  }, ["A hidden cache just opened: a small chest in the ferns under a spruce, its lid back, coins catching the light, a Resin Draught in the loot line.", "Off Stag Run, on the forest floor.", "Twenty-four caches, six a realm, off the paths (src/game/hobby/)."]),
  FT('the-turning-stones', 'A puzzle: the Turning Stones', SPOT.meadow, {}, async (M, A) => {
    const z = A.g.hobby.puzzles.find((p) => p.def.id === 'pz_stones'), s = z.pieces[0], x = s.x - 1.22, w = s.z + 1.18;
    A.place(x, w, MS.yaw(x, w, s.x, s.z)); M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: 0, dist: 1.1 }); await M.secs(1);
    A.g.hobby.use(); await M.secs(0.8);
  }, ["The Turning Stones being solved: the hunter at the Eldest Stone, its blue runes lit, a line saying which place it faces and the prompt to turn it again; the Youngest Stone behind and the Heartpine's flank in the sun.", "Elk Meadow, west of the Heartpine.", "Point each stone at the place its riddle names (PUZZLES in src/game/hobby/data.ts)."]),
  FT('the-night-lanterns', 'A puzzle: the Night Lanterns', SPOT.plaza, { realm: 'canopy', secs: 2 }, async (M, A) => {
    const z = A.g.hobby.puzzles.find((p) => p.def.id === 'pz_lanterns');
    for (const i of [0, 1, 2]) {
      const s = z.pieces[i]; A.place(s.x + 0.9, s.z + 0.9, MS.yaw(s.x + 0.9, s.z + 0.9, s.x, s.z), s.y); M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: 0, dist: 1.2 }); await M.secs(0.6);
      A.g.hobby.use(); await M.secs(0.6);
    }
  }, ["The Night Lanterns being solved: a row of lanterns on posts along the Moonwell's rail, the moon and star lanterns lit gold, the owl lantern still blue, \"Light the moon lantern\".", "The Moonwell, Silverbough.", "Light them in the order the song gives (PUZZLES in src/game/hobby/data.ts)."]),
  FT('dorriks-anvil', "The bench at Dorrik's Anvil", { near: 'forge', dir: [1, 0.5], d: 10 }, { realm: 'deep' }, async (M, A) => { A.openPanel('craft', 'forge'); await M.secs(0.6); }, ["Dorrik's Anvil as a bench: recipes at the top, the forge's own among them, and under them the next piece of work for each gun with what it costs.", "The Great Forge, Brakkenhold.", "Each realm's bench makes something the others do not (BENCHES in src/game/hobby/data.ts)."]),
  FT('the-archive-table', 'The bench at the Archive Table', { near: 'archive', dir: [0, 1], d: 5 }, { realm: 'canopy' }, async (M, A) => { A.openPanel('craft', 'archive'); await M.secs(0.6); }, ["The Archive Table as a bench: tonics and draughts at the top with the elves' own locked below, then weapon work, with a note that the finer work needs the forge.", "The Leaf Archive, Silverbough.", "The elves' bench is for brews and charms (BENCHES in src/game/hobby/data.ts)."]),
  FT('a-happening-begins', 'A happening is announced', { at: [-58, 126], look: [-65, 142] }, { natural: true, keep: true }, async (M, A) => {
    A.hideClutter(); const hp = A.g.game.happenings; hp.reset(); hp.begin(1); await M.secs(0.9);
  }, ["A happening is announced: \"Howl over Stillwater\" in large letters over the hunting board and the pond, the tracker taking it up on the right.", "By the hunting board (-58, 126). Staged: started by script.", "Timed events call the hunter over while walking (src/game/happenings.ts)."]),
  FT('the-canopy-elk', 'The canopy elk', SPOT.bridge, { realm: 'canopy', secs: 2 }, async (M, A) => { A.mountUp('elk', A.g.rig.yaw + Math.PI); await M.secs(0.6); M.cam({ yaw: A.g.rig.yaw + 0.8, pitch: 0.02, dist: 1.3 }); await M.secs(0.8); A.hideClutter(); }, ["The hunter on the canopy elk, a brown elk with wide pale antlers, on Dawnward Bridge's deck among its lamps and awning.", "Dawnward Bridge, Silverbough. Staged: called and mounted by script.", "The mount of the crowns (src/game/stable.ts)."]),
  FT('the-mine-ram', 'The mine ram', { near: 'market', dir: [-0.6, -1], d: 10 }, { realm: 'mines', secs: 2 }, async (M, A) => { A.mountUp('ram', A.g.rig.yaw); await M.secs(0.6); M.cam({ yaw: A.g.rig.yaw + 0.8, pitch: 0.02, dist: 1.2 }); await M.secs(0.8); A.hideClutter(); }, ["The hunter on the mine ram, a sandy ram with curled horns, by the ring wall of the Market Hall, dwarves and stalls under the bunting behind.", "The Market Hall, Brakkenhold. Staged: called and mounted by script.", "The mount of the hold (src/game/stable.ts)."]),
);

// the bosses' counters (src/game/ai/counters.ts): a prop or a mark in each arena that opens while the boss winds up
/** a boss held on attack `atk`, the hunter's weapon up on the counter; at: seconds into the wind-up */
const BC = (name, title, loc, dir, d, kind, atk, o0, c) => ({
  id: 'combat/' + name, title, keep: true,
  async setup(M, A) {
    const o = M.lens(o0);
    A.god(true);
    await stage(M, A, { near: loc, dir, d }, o);
    const p = A.at(loc), e = A.spawn(kind, p.x + (o.off ? o.off[0] : 0), p.z + (o.off ? o.off[1] : 0), { y: p.y, aggro: true });
    A._foes = [e];
    if (o.w) A.draw(o.w);
    await M.secs(o.wait ?? 1.6);
    if (o.hp) e.hp = e.maxHp * o.hp;
    if (atk) A.attack(e, atk);
    const C = A.g.sim.counters && A.g.sim.counters.get(e);
    const t0 = window.__media.frame;
    await M.until(() => {
      const k = C && C.centre; if (k && (k.x || k.z)) { if (o.w) A.aimAt(k.x + (e.pos.x - k.x) * (o.mix ?? 0.35), k.y + (e.pos.y + 1.6 - k.y) * (o.mix ?? 0.35), k.z + (e.pos.z - k.z) * (o.mix ?? 0.35)); }
      else if (o.off) A.aimAt(e.pos.x, e.pos.y + 2.3, e.pos.z); // no bright part yet: the foe, and what hangs over him
      return window.__media.frame - t0 > 60 * (o.at ?? 0.55);
    }, 400);
    if (!o.w) { M.cam({ yaw: A.g.rig.yaw + (o.turn ?? 0), pitch: o.pitch ?? 0.1, dist: o.dist ?? 1.3 }); await M.frames(3); }
    A.hideClutter();
  },
  ...cap(c),
});
MEDIA_SHOTS.push(
  BC('vane-and-the-bell', "Vane's counter: the fire bell", 'lookout_top', [1, 1], 7, 'bs_chief', 'vane_shot', { level: 6, w: 'lever', off: [-1.8, 1.8], mix: 0.3 }, ["Vane takes aim: a wide orange lane runs from him to the hunter, and over its line the brass bell is lit at both rims, \"Ring the bell as Vane takes aim\". Weak: Vane is a dark shape behind his own lane, and in portrait the bell is cut by the left edge.", "Cinder Lookout's top landing, at level 6, with Holt's Lever Rifle. Staged: the attack started by script.", "A shot on the bell breaks his aim (src/game/ai/counters.ts)."]),
  BC('the-engine-piston', "The Engine's counter: the brass piston", 'deep_arena', [0, 1], 14, 'bs_engine', 'eng_rivets', { realm: 'deep', level: 13, w: 'thunderbore', mix: 0.3 }, ["The Engine winding up, its green core open in the middle of the frame, and the brass piston standing up out of the floor at the right with bright white rings: \"Shoot the rising brass piston\".", "The deep arena, at level 13, with the Thunderbore. Staged: the attack started by script.", "The piston rises only while the Engine is about to strike; a hit stalls the drive (src/game/ai/counters.ts)."]),
  BC('ashmantle-and-the-blue-stone', "Ashmantle's counter: the blue stone", 'stones', [0.33, 1], 11, 'bs_ashmantle', null, { realm: 'heart', w: 'starstring', mix: 0.4 }, ["Ashmantle, a black bear with rock along his back and amber in its cracks, by the stone table, and at the hunter's feet the blue stone lit in a star of pale lines: \"Bait the rush onto the blue stone, then dodge\".", "The Listening Stones, at level 14. Staged.", "His own rush cracks the stone under him, if the hunter stands on the right side of it (src/game/ai/counters.ts)."]),
  BC('the-tarnmother-and-the-lantern', "The Tarnmother's counter: the hanging lantern", 'undertarn', [0, 1], 13, 'bs_tarnmother', 'spit', { realm: 'heart', w: 'starstring', mix: 0.4 }, ["The Tarnmother out on the causeway, a square lantern lit over the water beside her: \"Break the lantern over her reflection\". Weak: a dark place, two lamp piers crowd the edges on desktop, and in portrait the lantern is behind the bow.", "The Undertarn, at level 14. Staged: the attack started by script.", "Light drives her out of the dark (src/game/ai/counters.ts)."]),
  BC('stormcrest-and-the-white-feather', "Stormcrest's counter: the white feather", 'highbough', [0, 1], 8, 'bs_stormcrest', 'talons', { realm: 'heart', w: 'starstring', mix: 0.3 }, ["Stormcrest wheeling up before a dive over Highbough's awning, wings spread at the top of the frame: \"Clip the white feather before the dive\". Weak: only half of her is in frame on the wide views, and the feather is small.", "Highbough, at level 14. Staged: the attack started by script.", "One feather is the target, and only while she climbs (src/game/ai/counters.ts)."]),
  BC('the-kings-last-bond', "The King's counter: the amber knots", 'crown', [0, 1], 11, 'bs_king', 'king_stomp', { step: 'mq9_king:king', level: 15, w: 'starstring', hp: 0.2, mix: 0.5 }, ["The King near the end of the fight: one knot of bright amber left on his antlers, his bar down to its last piece, \"Free the stag. Shoot the bright knot\". Weak: his head goes up behind the bar.", "Crown of the Heartpine, at level 15, his health set low by script.", "He is won by breaking the bonds, not by killing him (the knots in src/game/ai/sim.ts)."]),
);
