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
  "The hunter at the foot of the South Track in the dawn mist, low sun slanting through the trunks, the far pines going grey; the quest marker 134 m ahead.",
  "The South Track (2, 236), where the zone's south road comes in; mist for the first two and a half minutes of a session.",
  "Every session opens in the dawn mist, which burns off as the hunter walks in (the mist in src/main.ts; the tracks in src/world/layout.ts)."
 ],
 "birch-run": [
  "The track passing a giant pine whose trunk fills half the frame, a lamp post on the right, the hunter dwarfed at its foot.",
  "The Birch Run on the South Track (3, 196).",
  "The trees are tall and dense and the forest closes in (ZONE-DESCRIPTION.md, Shape)."
 ],
 "hollow-lodge": [
  "Hollow Lodge, the hunters' hall, at the end of the trail: Maren Holt, Warden of Hollow Lodge, under the porch roof, smoke from the chimney.",
  "Hollow Lodge (-58, 116), the quest hub of Stillwater Woods; the trail from (-40, 125).",
  "The forest floor is the human world of hunters and rangers, and the lodge is its home (ZONE-DESCRIPTION.md; src/world/layout.ts)."
 ],
 "stillwater-dock": [
  "Stillwater Dock from the shore path: the hunter on the bank, the boardwalk running out into the dark water to a lamp post, the far shore's giant pines in haze. Weak: a mossy boulder takes the right edge and the lodge is out of frame.",
  "Stillwater Dock on the Stillwater, south of the lodge (-65, 142); the hunter on the path down to it.",
  "Ponds and lakes break the forest open (src/world/layout.ts)."
 ],
 "amber-shore": [
  "The Stillwater from Amber Shore: a grassy bank and boulders at the left, the water through the gap, the far pines in haze. Weak: a young pine stands in the middle of the view.",
  "Amber Shore (-97, 125), the south-west bank of the Stillwater.",
  "A vista where the canopy opens over water (src/world/layout.ts)."
 ],
 "greyjaw-den": [
  "Greyjaw Den under the pines, a journal page marked in the gloom. Weak: low branches fill the top of the frame and the den itself is lost in shadow.",
  "Greyjaw Den, south-west of the South Track, the wolves' haunt; levels 1 to 3.",
  "The wolves' home, where the legend Old Whitemuzzle lives (src/world/layout.ts; el_whitemuzzle in src/game/data/enemies.ts)."
 ],
 "tanners-camp": [
  "Tanner's Camp, Willem Tarr the tanner at his frames. Weak: a pine bough hangs across the top half of the frame.",
  "Tanner's Camp in the south-east of Stillwater Woods.",
  "Hunters' camps along the trails, each with a quest giver (src/world/layout.ts; NPCS in src/game/data/npcs.ts)."
 ],
 "rangers-cabin": [
  "The Ranger's Cabin in a clearing, its window lit, a journal page by the door.",
  "The Ranger's Cabin (66, 90), east of the Heartpine.",
  "Hesketh, the last Warden, lived here; the first journal page is at his door (COLLECTIBLES in src/game/data/collectibles.ts)."
 ],
 "alder-watermill": [
  "Alder Watermill's house with its chimney and lit windows at the end of the track. Weak: the wheel is round the far side, out of view.",
  "Alder Watermill (134, 26), on the river east of the Heartpine.",
  "A watermill on the river, as the zone brief asks (ZONE-DESCRIPTION.md, In the zone)."
 ],
 "castor-weir": [
  "Castor Weir, the beavers' dam of piled logs across the stream, a fallen trunk in front. Weak: pine boughs cover the top half.",
  "Castor Weir, the beaver dam east of the Heartpine.",
  "Beaver dams, as the brief asks; a side quest pulls the amber logs from it (TARGETS dam_amber in src/game/data/targets.ts)."
 ],
 "hunters-blind": [
  "The Hunters' Blind, a raised wooden hide on legs with its stair, among the pines, the hunter before it.",
  "The Hunters' Blind (124, 152) in the east of Stillwater Woods, seen from the north-west.",
  "A hunting forest has its hides (src/world/layout.ts)."
 ],
 "alder-bend": [
  "Alder Bend: the hunter on the bank above the river, the water running fast and white over stones, a fallen birch at the left.",
  "Alder Bend (173, -48), on the river north-east of the mill.",
  "Rivers are a way across, by canoe (ZONE-DESCRIPTION.md, Shape)."
 ],
 "the-old-bridge": [
  "The Old Bridge, a timber footbridge over the river, the hunter standing in the shallows below it.",
  "The Old Bridge (-150, 197), the south-west, where the canoe run ends.",
  "The canoe run ends here (canoe_run in src/game/data/rides.ts)."
 ],
 "stag-run": [
  "Stag Run, the road out east, sun on the gravel and a pine bough over the left edge.",
  "Stag Run (231, -3), the east track where it leaves the zone.",
  "Four tracks enter at the middle of the cube's four sides (ZONE-DESCRIPTION.md, Shape)."
 ],
 "the-west-road": [
  "The West Road, a broad track running west through tall pines, the quest marker far down it. Weak: a low pine bough fills the top half of the frame.",
  "The West Road (-233, 4), where the west track leaves the zone; Ashridge, levels 4 to 6.",
  "Four tracks enter at the middle of the four sides (ZONE-DESCRIPTION.md)."
 ],
 "barrow-sawmill": [
  "Barrow Sawmill: the open-sided mill shed and log stacks at the end of the track.",
  "Barrow Sawmill in Ashridge (-178, 40); the Fire-Line zipline lands here.",
  "The sawmill whose smoke starts the second chapter (QUESTS mq3_barrow in src/game/data/quests.ts)."
 ],
 "ashcloak-camp": [
  "Ashcloak Camp, the poachers' camp: a rail fence, crates and a tent across the grass under a giant trunk.",
  "Ashcloak Camp (-112, -62) in Ashridge.",
  "The Ashcloaks are the forest's human enemy (QUESTS mq3_barrow, mq4_lookout)."
 ],
 "foot-of-the-crag": [
  "The foot of the crag: the path climbing a sunlit dirt slope round the crag's rock, the hunter at its foot, pines behind. Weak: the slope fills most of the frame and the lookout is out of sight.",
  "Foot of the Crag (-104, -98), in Ashridge under Cinder Lookout.",
  "The climb to the lookout starts here (src/world/layout.ts, the crag spiral)."
 ],
 "cinder-lookout": [
  "The hunter on the top landing of Cinder Lookout, high on the crag, the elven decks of Silverbough spiralling round the giant trunks across the valley.",
  "Cinder Lookout's top landing, the end of the crag spiral; main quest \"Cinder Lookout\".",
  "The forest is tall enough to look across at the city in the crowns (src/world/layout.ts)."
 ],
 "elk-meadow": [
  "Elk Meadow: the Heartpine's flank behind a hunters' tent in a light shaft, the Turning Stones' name at the left and the prompt \"Read the carving on a flat stone\".",
  "Elk Meadow (-60, 40), west of the Heartpine.",
  "The meadow holds a hunters' camp and the Turning Stones puzzle (PUZZLES in src/game/hobby/data.ts); the legend the Amber Hart walks here (el_amber_hart in src/game/data/enemies.ts)."
 ],
 "the-whisper-lift": [
  "The foot of the Whisper Lift: a timber frame with lanterns and the ropes running up into the crowns.",
  "The Whisper Lift (62, -48), north-east of the Heartpine.",
  "The way up to Silverbough (whisper_lift in src/game/data/rides.ts)."
 ],
 "the-root-door": [
  "The Root Door: one of the Heartpine's great roots glowing amber where it meets the ground, a journal page marked by it.",
  "The Root Door (0, 30), at the Heartpine's south foot.",
  "The Heartwood's lower door, opened late in the story (TARGETS rootdoor_seal in src/game/data/targets.ts)."
 ],
 "mossfall": [
  "Mossfall: a waterfall dropping off the ridge into a pool, a fallen log across the stream, sun haze.",
  "Mossfall (150, -150) in the north-east.",
  "A dwarven bell rings under it; the falls hide the way down (COLLECTIBLES jn_7)."
 ],
 "brakkenhold-gate": [
  "Brakkenhold Gate: the dwarves' stone gatehouse cut into the ridge, its doors shut, a rail line running in.",
  "The gate at the end of the gate trail (121, -110).",
  "The way down to the dwarves; the seal opens it in main quest \"The Seal\" (TARGETS gate_lock)."
 ],
 "the-maw": [
  "The rim of the Maw: a mossy mound and a rope-and-pole frame at the edge of the Hush, pines in haze. Weak: the mound hides the Maw itself.",
  "The Maw (-48, -180), in the Hush; levels 13 to 15.",
  "The north of the zone is its last band (ZONES hush in src/game/data/zones.ts)."
 ],
 "hushward-track": [
  "The Hushward Track running north through the Hush, a grey stillness over the woods.",
  "The Hushward Track (-3, -231), where the north road leaves.",
  "Four tracks enter at the four sides (ZONE-DESCRIPTION.md)."
 ],
 "greywood-edge": [
  "Greywood Edge: a sunlit mossy slope rising beside the hunter, tall pines beyond.",
  "Greywood Edge (-112, -208), the Hush.",
  "The Greywood is where the treants walk (hu_treant in src/game/data/enemies.ts)."
 ],
 "greywood-deep-mist": [
  "Greywood Deep in the mist, the pines fading to grey shapes.",
  "Greywood Deep (34, -226), the Hush; in the dawn mist.",
  "The mist is the same dawn mist as the south (src/main.ts)."
 ],
 "the-gate-hall": [
  "The Gate Hall inside Brakkenhold: the hunter between rows of great stone pillars, braziers and hanging lamps running away into the dark.",
  "Brakkenhold's Gate Hall, the first hall inside the gate (y about -34); levels 7 to 9.",
  "Below the forest, the dwarves' halls (ZONE-DESCRIPTION.md, In the zone)."
 ],
 "cobbleworth-station": [
  "Cobbleworth Station: the hunter on the cart platform under its timber roof, rails running off into the dark, lamps on the stone, Nim Cobbleworth the cart-master and the Rune-Stone of the Rails ahead.",
  "Cobbleworth Station, Brakkenhold.",
  "Carts join the hold to the caves (cart_glimmer in src/game/data/rides.ts)."
 ],
 "the-great-forge": [
  "The Great Forge: the hall's floor edged in glowing channels, Dorrik Emberhand the forgemaster by the lit hearth at the back, the Rune-Stone of the Forge. Weak: the hunter fills the lower middle of the frame.",
  "The Great Forge, Brakkenhold; main quest \"The Cold Forge\".",
  "The forge chapter relights it (QUESTS mq6_forge)."
 ],
 "glimmerdeep": [
  "Glimmerdeep: violet and ice-blue crystals growing out of the cave floor and roof, a mine trestle across the dark.",
  "Glimmerdeep, the crystal cavern at the end of the cart line.",
  "Light growing in the dark (COLLECTIBLES rn_5)."
 ],
 "the-undertarn": [
  "The Undertarn: a black underground lake, lamps along its shore, the Rune-Stone of the Lake.",
  "The Undertarn, Brakkenhold.",
  "The Tarnmother sleeps in it (bs_tarnmother in src/game/data/enemies.ts)."
 ],
 "the-crawl-nest": [
  "The Crawl Nest: webs strung across the tunnel roof, lamps in the dark.",
  "The Crawl Nest, Brakkenhold.",
  "The crawlers' home; the surveyor's cache is here (TARGETS surveyor_cache)."
 ],
 "the-foundry": [
  "The Foundry: brick walls, iron girders, a valve wheel and an arched furnace mouth.",
  "The Foundry, Brakkenhold.",
  "The automata were built here (COLLECTIBLES rn_7; TARGETS foundry_valve)."
 ],
 "the-pump-halls": [
  "The Pump Halls of the lost deep mine: a great timber A-frame with a hanging lamp, the Rune-Stone of the Undermasters.",
  "The Pump Halls, the lost deep mine below Brakkenhold (y -196); levels 13 to 15.",
  "The undermasters' mine that drank from the Heartpine's root (COLLECTIBLES rn_8)."
 ],
 "whisper-landing": [
  "Whisper Landing: a spiral stair and railings round a giant trunk at the top of the lift, the forest in haze below.",
  "Whisper Landing, Silverbough (y 128).",
  "Reaching the city the first time is a moment (ZONE-DESCRIPTION.md, In the zone)."
 ],
 "silverbough-plaza": [
  "Silverbough Plaza's deck under a roof, lit strips in the boards and banners on the giant trunks beyond. Weak: the roof fills the top of the frame and the plaza's centre is behind the hunter.",
  "Silverbough Plaza, the centre of the elven city (y 130).",
  "A city in the crowns of the giant trees (ZONE-DESCRIPTION.md)."
 ],
 "the-leaf-archive": [
  "The Leaf Archive's round deck with railings, giant branches overhead.",
  "The Leaf Archive, Silverbough (y 133).",
  "Halls and homes built into the crowns (ZONE-DESCRIPTION.md)."
 ],
 "the-moonwell": [
  "The Moonwell deck, the glowing blue basin of the well at the right edge.",
  "The Moonwell, Silverbough (y 135).",
  "The moonwell quest step (TARGETS moonwell_basin)."
 ],
 "the-aerie": [
  "The Aerie: a high deck with a curved rail, the forest falling away beyond it.",
  "The Aerie, Silverbough (y 149).",
  "The gloomwings nest here; the legend Duskmantle (el_duskmantle)."
 ],
 "the-wardpost": [
  "The Wardpost: a deck with a railing, a lamp and a bucket, giant boughs overhead.",
  "The Wardpost, Silverbough (y 137).",
  "The elves' watch over the west (src/world/layout.ts)."
 ],
 "dawnward-bridge": [
  "Dawnward Bridge: a lantern arch over the boards, a canopy tent and the Songleaf of Crossing on the landing.",
  "Dawnward Bridge, Silverbough's east bridge (y 131).",
  "Bridges join the decks (COLLECTIBLES, songleaves)."
 ],
 "the-crown-gate": [
  "The Crown Gate: a carved arch in the Heartpine's trunk with a ring of light in its dark door, lanterns either side, and the prompt \"Enter the Heartpine\".",
  "The Crown Gate, on the Heartpine at Silverbough's top (y 166).",
  "The upper door into the Heartwood (src/world/doors.ts)."
 ],
 "the-root-hall": [
  "The Root Hall inside the Heartpine: dark wood, amber veins and gold rings on the floor, a glowing arch ahead; the prompt \"Leave the Heartpine\".",
  "The Root Hall, the Heartwood's lowest hall (y 13).",
  "A dungeon inside the mana tree (ZONE-DESCRIPTION.md, Shape)."
 ],
 "the-heartchamber": [
  "The Heartchamber: amber veins and floating motes in the dark, a glowing cradle in a root arch.",
  "The Heartchamber, the Heartwood (y 103).",
  "Where the heart-seed is planted (TARGETS heart_cradle)."
 ],
 "crown-of-the-heartpine": [
  "The crown at the top of the Heartpine in golden light: rings of gold on the floor, the tree's last boughs against the sky.",
  "Crown of the Heartpine (0, 222, 0), the highest point in the zone.",
  "The Hollow King's arena, the end of the story (bs_king)."
 ],
 "the-market-hall": [
  "The Market Hall from its west side: stalls under coloured awnings, strings of lamps and bunting, Tova Wickbright the lampwright and Hobb Ironwheel the cart-hand, the prompt \"Pick up Rune-Stone of the Market\". Weak: a stall's timber cuts the left of the frame.",
  "The Market Hall, Brakkenhold; levels 7 to 9.",
  "The dwarves' hall of trade and its people (src/world/locs.ts; the townsfolk in src/game/life/townsfolk.ts)."
 ],
 "the-forge-hands": [
  "The Great Forge at work: Dorrik Emberhand the forgemaster at the lit hearth, Skeld Longbreath the bellows-hand and Runa Coalhand the striker at their benches, the hall's floor edged in glowing channels.",
  "The Great Forge, Brakkenhold; levels 7 to 9.",
  "The hold's people keep their posts and work them (the townsfolk in src/game/life/townsfolk.ts)."
 ],
 "plaza-people": [
  "Silverbough Plaza and its people: Ilenne, Speaker of the Boughs, by the Crown Gate's ring of light, Thaenor Lowvoice the songkeeper and Aelin Threadfall under the pavilion, the Songleaf of the Plaza. Weak: a dark post and banner at the right and a bough overhead crowd the frame.",
  "Silverbough Plaza, in the crowns of the Heartpine; levels 10 to 12.",
  "The elves' city has its people at their places (the townsfolk in src/game/life/townsfolk.ts)."
 ],
 "plaza-people-b": [
  "Silverbough Plaza's pavilions from the deck's edge: the hunter at the rail, a great bough overhead, Thaenor Lowvoice and Aelin Threadfall under the far pavilion. Weak: the people are small.",
  "Silverbough Plaza, west side.",
  "A city in the crowns, its people about (src/world/locs.ts)."
 ]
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
  Z('stillwater-dock', 'Stillwater Dock', { at: [-61, 136], look: [-66, 146] }, { dist: 0.9 }),
  Z('amber-shore', 'Amber Shore on the Stillwater', { at: [-97, 125], look: [-70, 158] }, { pitch: -0.02, dist: 0.9 }),
  Z('greyjaw-den', 'Greyjaw Den', { near: 'wolfden', d: 9 }),
  Z('tanners-camp', "Tanner's Camp", { near: 'camp1', d: 9 }),
  Z('rangers-cabin', "The Ranger's Cabin", { at: [48, 96], look: [66, 90] }),
  Z('alder-watermill', 'Alder Watermill', { at: [127, 8], look: [134, 26] }, { dist: 1.4 }),
  Z('castor-weir', 'Castor Weir, the beaver dam', { near: 'beaverdam', d: 9 }),
  Z('hunters-blind', "The Hunters' Blind", { near: 'blind', dir: [-1, -0.6], d: 9 }, { turn: -0.12 }),
  Z('alder-bend', 'Alder Bend on the river', { at: [172.7, -48.4], look: [164, -46] }, { turn: 0.45 }),
  Z('the-old-bridge', 'The Old Bridge', { at: [-155.5, 204.2], look: [-150, 197] }),
  Z('stag-run', 'Stag Run, the east road out', { at: [231, -3], look: [222, -3] }),
  // ---------------------------------------------------------------- Ashridge (levels 4-6), the west
  Z('the-west-road', 'The West Road', { at: [-233, 4.2], look: [-224, 4] }),
  Z('barrow-sawmill', 'Barrow Sawmill', { at: [-166, 18], look: [-178, 40] }, { dist: 1.3 }),
  Z('ashcloak-camp', 'Ashcloak Camp, the poachers', { at: [-119.9, -66.4], look: [-112, -62] }),
  Z('foot-of-the-crag', 'Foot of the Crag', { at: [-110.6, -104.2], look: [-104, -98] }, { turn: -0.5 }),
  Z('cinder-lookout', 'Cinder Lookout on the high crag', { near: 'lookout_top', d: 9 }),
  // ---------------------------------------------------------------- the middle and the east
  Z('elk-meadow', 'Elk Meadow under the Heartpine', { at: [-67.5, 45], look: [-60, 40] }),
  Z('the-whisper-lift', 'The Whisper Lift', { at: [69.1, -53.5], look: [62, -48] }),
  Z('the-root-door', 'The Root Door', { at: [0, 39], look: [0, 30] }),
  Z('mossfall', 'Mossfall', { at: [142, -146], look: [162, -166] }, { pitch: 0.1 }),
  Z('brakkenhold-gate', 'Brakkenhold Gate', { at: [116, -94], look: [121, -110] }),
  // ---------------------------------------------------------------- the Hush (levels 13-15), the north
  Z('the-maw', 'The Maw', { at: [-50.3, -188.7], look: [-48, -180] }, { realm: 'heart' }),
  Z('hushward-track', 'The Hushward Track', { at: [-3.1, -231], look: [-3, -222] }, { realm: 'heart' }),
  Z('greywood-edge', 'Greywood Edge', { at: [-115.2, -213.9], look: [-112, -208] }, { realm: 'heart' }),
  Z('greywood-deep-mist', 'Greywood Deep in the mist', { at: [35.3, -234.9], look: [34, -226] }, { realm: 'heart', weather: 'mist', l: { turn: 0.3 }, d: { turn: 0.3 } }),
  // ---------------------------------------------------------------- Brakkenhold (levels 7-9), under the forest
  Z('the-gate-hall', 'Brakkenhold: the Gate Hall', { near: 'gatehall', dir: [0, 1], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-market-hall', 'Brakkenhold: the Market Hall', { near: 'market', dir: [-1, 0.3], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('cobbleworth-station', 'Brakkenhold: Cobbleworth Station', { near: 'cartstation', dir: [-1, 0.1], d: 8 }, { realm: 'mines', secs: 2 }),
  Z('the-great-forge', 'Brakkenhold: the Great Forge', { near: 'forge', dir: [-0.4, 1], d: 9 }, { realm: 'mines', secs: 2 }),
  Z('the-forge-hands', 'Brakkenhold: the forge hands at their work', { near: 'forge', dir: [1, 0.5], d: 10 }, { realm: 'mines', secs: 2 }),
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
  edge: { at: [-115.2, -213.9], look: [-112, -208] },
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

/** stage the story and put the hunter on a spot (see Z) */
async function stage(M, A, spot, o = {}) {
  const [q, lvl] = STAGE[o.realm ?? 'forest'];
  A.progress(q, o.level ?? lvl);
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
    ['The foot of the Heartpine from Elk Meadow, the low sun behind its flank, lift ropes running off it, a younger pine dark on the right.', 'Lens in Elk Meadow at (-54, 1.6 m up, 36), looking at the trunk 40 m up.', 'The one landmark everything is placed around (src/world/layout.ts).']),
  GD('stillwater-in-the-mist', 'The Stillwater in the dawn mist', [-90, 1.5, 134], [-62, 3, 160], { weather: 'mist' },
    ["The Stillwater in the dawn mist: a mossy boulder and a fallen log on the near bank at the left, the dock, a moored boat and a giant pine across the water in grey. Weak: the boulder takes a third of the frame and the mist is light at this hour.", "Lens at (-90, 1.5, 134) toward (-62, 160).", "The opening mood of every session (src/main.ts)."]),
  GD('stillwater-in-the-rain', 'The Stillwater in the rain', [-90, 1.5, 134], [-62, 3, 160], { weather: 'rain' },
    ["The same lens in a shower: rain streaks over the water and the boulder, the far shore greyer still.", "Lens at (-90, 1.5, 134).", "Rain is the weather (src/main.ts)."]),
  GD('stillwater-clear', 'The Stillwater in clear light', [-90, 1.5, 134], [-62, 3, 160], {},
    ["The same lens with the mist gone: the far pines sharper, sun on the giant pine across the water. Weak: little changes from the misty take at this lens.", "Lens at (-90, 1.5, 134).", "SUN_DIR in src/core/gfx.ts."]),
  GD('hollow-lodge', 'Hollow Lodge', [-34, 2.2, 127], [-52, 3, 118], {},
    ["Hollow Lodge at the end of the trail: its windows lit, the quartermaster's stall and the hunting board out front, the lodge's people and a horse by the fire, a giant pine behind.", "Lens at (-34, 2.2, 127).", "The quest hub of Stillwater Woods (src/world/layout.ts)."]),
  GD('the-south-track', 'The South Track', [2, 1.7, 232], [0, 2, 195], {},
    ['The South Track running north into the forest under tall pines, a signpost at the right.', 'Lens at (2, 1.7, 232).', 'The zone\'s front door (src/world/layout.ts).']),
  GD('mossfall', 'Mossfall', [145, 2, -142], [166, 10, -170], {},
    ['Mossfall dropping off the ridge into its pool between two boulders and a fallen log, backlit.', 'Lens at (145, 2, -142).', 'The waterfall that hides the way to the dwarves (src/world/layout.ts).']),
  GD('brakkenhold-gate', 'Brakkenhold Gate', [110, 2, -86], [121, 4, -110], {},
    ['Brakkenhold\'s gatehouse at the end of the trail between birches, the sun behind it.', 'Lens at (110, 2, -86).', 'The way down to the dwarves (src/world/doors.ts).']),
  GD('the-old-bridge', 'The Old Bridge', [-162, 2, 212], [-150, 2, 197], { p: { at: [-147.5, 1.2, 199.4] } },
    ['The Old Bridge over the river at the south-west, pine boughs hanging over the near bank.', 'Lens at (-162, 2, 212); in portrait it turns a little east, onto the bridge.', 'The canoe run ends here (src/game/data/rides.ts).']),
  GD('the-market-stalls', 'The Market Hall: a stall and its keeper', [8, 2, 12], [2, 1.2, 16], { loc: 'market', realm: 'mines' },
    ["A stall of the Market Hall under its yellow awning, its keeper in red before the counter, glowing mushrooms on the shelf, more stalls and bunting beyond. Weak: a cart's corner takes the bottom right.", "Lens 13 m north-east of the Market Hall's centre, 2 m up.", "Checks goods, cloth and the hall's people (src/world/mines.ts stall)."]),
  GD('the-market-hall', 'The Market Hall', [10, 3, -3], [-4, 1, 1], { loc: 'market', realm: 'mines' },
    ['Brakkenhold\'s Market Hall: a wide stone floor under hanging lamps, stalls along the walls, a brazier on a raised ring.', 'Lens 10 m east of the Market Hall\'s centre, 3 m up.', 'The dwarves\' city under the forest (src/world/locs.ts).']),
  GD('glimmerdeep', 'Glimmerdeep', [-9, 3, -6], [3, 0, 2], { loc: 'glimmer', realm: 'mines' },
    ['Glimmerdeep\'s violet and ice-blue crystals on the cave floor, a mine trestle behind.', 'Lens 9 m west of Glimmerdeep\'s centre.', 'Light growing in the dark (src/world/locs.ts).']),
  GD('the-great-forge', 'The Great Forge', [-4, 3, 9], [0, 1, 0], { loc: 'forge', realm: 'mines' },
    ['The Great Forge\'s hall: stone walls and lamps, the hearth burning at the back, anvils and benches, and channels of glowing metal round the floor. Weak: a bench and its tub take the near foreground, and the hall\'s people stand out of frame.', 'Lens 9 m south of the forge.', 'The forge chapter (src/world/locs.ts).']),
  GD('silverbough-plaza', 'Silverbough Plaza', [-6, 4, 10], [0, 1, -3], { loc: 'plaza', realm: 'canopy' },
    ["Silverbough Plaza's round deck: the Crown Gate's ring of light in the trunk, two green pavilions and the bridges beyond. Weak: a lamp post, a banner and a bough cut across the foreground.", "Lens 11 m south-west of the plaza, 4 m up.", "A city in the crowns (src/world/locs.ts)."]),
  GD('dawnward-bridge', 'Dawnward Bridge', [10, 3, 2], [-6, 0, 0], { loc: 'bridge_e', realm: 'canopy' },
    ['The landing of Dawnward Bridge: a pavilion on a round deck, lanterns and rails, the crowns in haze behind. Weak: a post and a rope cut down the left of the frame.', 'Lens 10 m east of the bridge.', 'Bridges join the decks (src/world/locs.ts).']),
  GD('the-heartchamber', 'The Heartchamber', [0, 3, 9], [0, 1, 0], { loc: 'heartchamber', realm: 'heart' },
    ['The Heartchamber: amber veins in the dark, gold rings on the floor, the glowing cradle in its root arch.', 'Lens 9 m south of the chamber\'s centre.', 'The tree\'s heart, where the seed is planted (src/world/locs.ts).']),
  GD('the-crown', 'The Crown of the Heartpine', [0, 3, 10], [0, 1, 0], { loc: 'crown', realm: 'heart' },
    ['The crown at the top of the Heartpine in golden light: gold rings on the floor, root seats round the edge, the last boughs against the sky.', 'Lens 10 m south of the crown\'s centre.', 'The last fight is fought here (src/world/locs.ts).']),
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
  }, ["First person behind Holt's Lever Rifle with the sights raised on a Hollowed Wolf across the meadow: the crosshair closes on it, the magazine count sits by the weapon name, and on touch the fire, aim and reload buttons take the right thumb. Weak: in portrait the rifle's body covers the middle of the frame.", "Elk Meadow (-48, 33), looking west over the hunters' camp. Staged: the wolf spawned.", "Drawing a weapon puts the camera in the hunter's eyes; third person is for walking (src/game/rig.ts, src/ui/hud.ts)."]),
  H('in-a-fight', 'In a fight', SPOT.field, {}, async (M, A) => {
    const es = foes(A, [['sw_wolf', 12, -2], ['sw_wolf', 13, 2], ['sw_wolf', 15, 0]]);
    A.draw('lever'); await M.secs(0.5); A.track(es[0], 0.7); await M.secs(0.2);
    await shoot(M, A); await M.secs(0.4); await shoot(M, A); await M.secs(0.15);
  }, ["Hollowed Wolves coming in past a hunters' tent: their names, levels and health bars float over them, the sights on the lead wolf, the magazine down to seven.", "Elk Meadow (-48, 33). Staged: the pack spawned, the hunter cannot die.", "Feedback without opening a panel (the enemyHit, xp and loot lines in src/ui/hud.ts)."]),
  H('hurt', 'Taking a hit', SPOT.field, {}, async (M, A) => {
    const [b] = foes(A, [['sw_boar', 3, 2.5]]);
    await M.secs(0.3);
    A.g.game.player.damage(38, b.pos, 'sw_boar'); await M.secs(0.35);
  }, ["A Bristle Boar gores the hunter: a red arc on the ring round the hunter points to where the blow came from, and health drops to 116 of 136.", "Elk Meadow (-48, 33). Staged: the boar spawned and the blow dealt by script.", "The hunter must always know where a hit came from (dmgFrom in src/ui/hud.ts)."]),
  H('legend', 'A legend: Old Whitemuzzle', SPOT.field, {}, async (M, A) => {
    foes(A, [['el_whitemuzzle', 9, 0], ['sw_wolf', 12, -3], ['sw_wolf', 12, 3]]);
    await M.secs(1.2);
  }, ["Old Whitemuzzle with her pack: a legend gets the big bar across the top with her name and \"Legend of the Forest\", her title \"Alpha of the Wolfden\" in the middle, and a gold name plate over her. Weak: she is small behind the hunter.", "Staged in Elk Meadow (-48, 33); she lives at Greyjaw Den. Spawned and set on the hunter.", "Ten named legends hold the side places, one per haunt (ELITES in src/game/data/enemies.ts)."]),
  H('boss-bar', 'The boss bar: Garrick Vane', { near: 'lookout_top', dir: [1, 1], d: 6 }, { level: 6 }, async (M, A) => {
    const p = A.at('lookout_top');
    A.spawn('bs_chief', p.x, p.z, { y: p.y, aggro: true });
    await M.secs(2.2);
  }, ['Garrick Vane, Chief of the Ashcloaks, on the top landing of Cinder Lookout: the boss bar across the top and his taunt as a subtitle.', 'Cinder Lookout\'s top landing, at level 6. Staged: the chief spawned and set on the hunter.', 'Bosses talk as they fight; their lines come in at the phases (BOSSES in src/game/data/enemies.ts, bossPhase in src/ui/hud.ts).']),
  H('talking', 'Talking: Maren Holt', SPOT.lodge, {}, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.id === 'npc:warden');
    const x = it.pos.x + 1.6, z = it.pos.z + 1.2;
    A.place(x, z, MS.yaw(x, z, it.pos.x, it.pos.z), it.pos.y);
    M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: 0, dist: 1 });
    await M.secs(1);
    A.g.hud.onUse(); await M.secs(1.5);
  }, ['Maren Holt, the Warden, at the lodge door: her line in the dialogue box at the bottom with a TAP hint; the camera swings round to her and the rest of the HUD steps away while she talks.', 'Hollow Lodge (-58, 116), at "Smoke over Barrow".', 'Every quest is handed over face to face (talk in src/game/game.ts; the dialogue box in src/ui/hud.ts).']),
  H('prompt', 'The use prompt', { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' }, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.id === 'ride:whisper_lift');
    A.place(it.pos.x + 1.2, it.pos.z + 1.2, MS.yaw(it.pos.x + 1.2, it.pos.z + 1.2, it.pos.x, it.pos.z), it.pos.y);
    M.cam({ yaw: A.g.rig.yaw + 0.4, pitch: 0.02, dist: 1.1 });
    await M.secs(1);
  }, ['At the foot of the Whisper Lift: the use prompt "Ride the lift up to Silverbough"; Lisse, the lift\'s tender, stands at the left in landscape.', 'The Whisper Lift base (62, -48).', 'One button for everything you can use; the prompt names the act (director.focus in src/game/director.ts).']),
  H('riding-the-lift', 'Riding the Whisper Lift', { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' }, async (M, A) => {
    A.ride('whisper_lift', 0.55); M.cam({ yaw: A.g.rig.yaw + 2.4, pitch: -0.15, dist: 1.2 }); await M.secs(1.2);
  }, ['Halfway up the Whisper Lift into the crowns: the HUD stays but the weapon bar and move stick have no work until it stops.', 'The Whisper Lift, between the forest floor and Whisper Landing.', 'The realms are joined by rides, not loading screens (RIDES in src/game/data/rides.ts).']),
  H('bag', 'The bag', SPOT.lodge, {}, async (M, A) => { A.openPanel('bag'); await M.secs(0.6); },
    ['The bag: the 40-slot inventory holding tonics, an Amber Root Sample and a Resin Draught, the hunter\'s 75 silver, health, tonics and charm count beside it, and the Items, Loadout and Hunter tabs. The panel tabs run along the bottom in portrait, down the side in landscape and along the top on desktop.', 'The bag button under the minimap, or I on a keyboard.', 'One panel frame for bag, journal, map and settings, tabbed (src/ui/panels.ts).']),
  H('journal', 'The journal', SPOT.lodge, {}, async (M, A) => { A.openPanel('quests'); await M.secs(0.6); },
    ['The journal: the main story quest with its level, the lore sets (Hesketh\'s Journal, the Brakken Rune-Stones, the Silverbough Songleaves, Notes Left Indoors; 0 of 27 in all), the hunter\'s notebook of caches and puzzles, the lodge\'s Trophies and Deeds; beside the list the quest\'s text, step 1 of 8, its giver Maren Holt and its rewards (1,000 XP, 120 silver, the Barrow Service Pistol, two Resin Draughts).', 'The journal button under the minimap, or J.', 'Quests are tracked and read here (src/ui/panels.ts).']),
  H('map', 'The map', SPOT.lodge, {}, async (M, A) => { A.openPanel('map'); await M.secs(0.6); },
    ['The forest floor map, fogged where the hunter has not walked: Hollow Lodge with the quest marker and the hunter\'s arrow, the Stillwater, the South Track, the Heartpine and the Turning Stones to the north; a legend that now names benches, puzzles and hidden caches, zoom buttons, and tabs for the Mines, Canopy and Heartwood maps.', 'The map button, or M.', 'Four realms stacked in one place need four maps (MapPane in src/ui/panels.ts).']),
  H('settings', 'Settings', SPOT.lodge, {}, async (M, A) => { A.openPanel('gear'); await M.secs(0.6); },
    ['Settings: look sensitivity for touch, mouse and gamepad, invert look, click-to-toggle or hold for the sights, aim help, the fight view (through the sights or over the shoulder) and the minimap\'s turn; beside them the controls for touch in landscape and the keys on desktop. Weak: the quality choice and volume sliders sit below the fold in every view.', 'The settings button, or Esc.', 'Phones differ: the quality and sensitivity are the player\'s (src/ui/panels.ts).']),
  H('merchant', 'A merchant: Bess Carrow', SPOT.lodge, {}, async (M, A) => { A.openPanel('vendor', 'quartermaster'); await M.secs(0.6); },
    ['Bess Carrow, Lodge Quartermaster: Buy, Sell and Buy back tabs; tonics, herbs, resin, a recipe page, three charms, the Barrow Service Pistol and two "today only" goods (Raw Amber, an Antler Tine), with prices in silver and the Buy button greyed where the hunter\'s 75 silver is short; the Marshal\'s Six marked owned.', 'Hollow Lodge; talk to Bess Carrow.', 'Silver from hunting buys tonics, materials, recipes and charms; stock grows with the hunter\'s level and rare goods change each day (NPCS in src/game/data/npcs.ts; the shop in src/game/hobby/shop.ts).']),
  H('hunting-board', 'The hunting board', SPOT.lodge, {}, async (M, A) => { A.openPanel('hunt'); await M.secs(0.6); },
    ['Aldo Fenn\'s hunting board: three of today\'s contracts (find a hidden cache, cull seven Bristle Boars, gather Weeping Pine), already in progress, and under them the bounties Thin the Pack, Bristle Season and the elite bounty on Old Whitemuzzle with Accept buttons. Weak: in portrait and landscape only the contracts fit; the bounties show on desktop.', 'Hollow Lodge, the board by the porch.', 'Daily contracts and repeatable hunts keep the forest worth walking after the story (src/ui/panels.ts).']),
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
    ["The Lodge Rifle, the hunter's first gun, fired at a Hollowed Wolf on the South Track: 112 and +11 experience over the wolf as it drops, the magazine down to four. Weak: the wolf is small in the haze and a dark shape (the hunter's own shoulder) edges in at the right in landscape and desktop.", "The South Track (2, 236), at level 2. Staged: the wolf spawned.", "Every hunter starts with a short bolt-action from the lodge (WEAPONS.rifle in src/game/data/weapons.ts)."]),
  CB('ashwood-bow', "The Ashwood Hunting Bow", SPOT.field, { level: 2, w: 'bow', foes: [['sw_wolf', 10, -4], ['sw_wolf', 12, -7]], shots: 0, drawn: 0.9, aim: true },
    ["The Ashwood Hunting Bow drawn in first person, the arrow at the cheek, a Hollowed Wolf loping in on the crosshair and a second behind it.", "Elk Meadow (-48, 33), at level 2. Staged: the wolves spawned and set on the hunter.", "Silent, drawn and loosed, harder the longer the draw (WEAPONS.bow in src/game/data/weapons.ts)."]),
  CB('marshals-six', "The Marshal's Six against a boar", SPOT.field, { level: 3, w: 'revolver', foes: [['sw_boar', 10, -5]], shots: 2, at: 0.6 },
    ["The Marshal's Six revolver fired at a Bristle Boar charging across the meadow: the hit numbers over the boar, its charge line on the grass, the cylinder down to four.", "Elk Meadow (-48, 33), at level 3. Staged.", "The sidearm: six quick shots, a slow reload (WEAPONS.revolver)."]),
  CB('lever-rifle', "Holt's Lever Rifle against a stag", SPOT.field, { level: 4, w: 'lever', foes: [['sw_stag', 13, -6, { aggro: false }]], shots: 0, aim: true, at: 0.85, fastPump: false },
    ["Holt's Lever Rifle raised on a Hollowed Stag across the meadow by the hunters' camp. Weak: the rifle's body covers the stag; only its name plate shows above the sights.", "Elk Meadow (-48, 33), at level 4. Staged.", "Every creature has a weak point for extra damage; the stag's is its antler crown (weakPoint in src/game/data/enemies.ts)."]),
  CB('service-pistol', 'The Barrow Service Pistol against hounds', SPOT.poachers, { level: 5, w: 'pistol', foes: [['ar_hound', 11, -1.5], ['ar_hound', 13, 2]], shots: 2, gap: 0.15, wait: 0.05 },
    ["The Barrow Service Pistol fired twice at two Ashcloak Hounds running in through the poachers' camp: 74 and 37 over them.", "Ashcloak Camp (-112, -62), at level 5. Staged.", "Quick, light and accurate; hounds hunt in a pack (WEAPONS.pistol; behavior pack in src/game/data/enemies.ts)."]),
  CB('windlass-crossbow', "Vane's Windlass Crossbow against a poacher", SPOT.poachers, { level: 6, w: 'crossbow', foes: [['ar_gunner', 16, 0]], shots: 1, aim: true, at: 0.92 },
    ["Vane's Windlass Crossbow through its scope: a bolt into an Ashcloak Poacher for 242 and +38 experience, a one-shot kill.", "Ashcloak Camp (-112, -62), at level 6. Staged.", "Garrick Vane's own crossbow, the reward for beating him: heavy, slow single bolts (WEAPONS.crossbow)."]),
  CB('surveyors-carbine', "The Surveyor's Carbine against crawlers", SPOT.glimmer, { realm: 'mines', w: 'ar15', foes: [['bk_crawler', 8, -1.5], ['bk_crawler', 9, 1.5], ['bk_crawler', 11, 0]], shots: 1, hold: 0.7, at: 0.5 },
    ["The Surveyor's Carbine on full auto into Cave Crawlers among the Glimmerdeep crystals, a red hit arc and damage over the swarm.", "Glimmerdeep, under Brakkenhold, at level 8. Staged.", "The only automatic weapon, from the surveyor's cache: made for swarms (WEAPONS.ar15; behavior swarm)."]),
  CB('thunderbore', 'The Thunderbore against an automaton', SPOT.foundry, { realm: 'mines', w: 'thunderbore', foes: [['bk_auto', 12, 0]], shots: 1, hold: 1.1, at: 0.62 },
    ["The dwarven Thunderbore charged and fired into a Rogue Automaton in the Foundry: 441 damage and +124 experience, the two numbers over each other.", "The Foundry, Brakkenhold, at level 8. Staged.", "The forge's reward: hold to charge, release for one huge shot (WEAPONS.thunderbore, mode charge)."]),
  CB('starstring', 'The Starstring against a gloomwing', SPOT.aerie, { realm: 'canopy', w: 'starstring', foes: [['sb_gloom', 14, 3, { aggro: false }]], shots: 0, drawn: 0.9, aim: true, at: 0.5 },
    ["The elven Starstring drawn on a Gloomwing over the Aerie, the owl on the crosshair against the boughs. Weak: the owl is a small dark shape; its name plate reads best.", "The Aerie, Silverbough (y 149), at level 12. Staged.", "The elves' bow, the last weapon: drawn like the hunting bow but far stronger (WEAPONS.starstring)."]),
  // ---------------------------------------------------------------- the creatures
  CB('the-bear', 'An Ashridge Bear', SPOT.crag, { level: 5, w: 'revolver', foes: [['ar_bear', 10, 0]], shots: 0, at: 0.6, wait: 0.6 },
    ["An Ashridge Bear coming down the path at the foot of the crag, the revolver up.", "Foot of the Crag (-104, -98), at level 5. Staged.", "The bear is the brute: slow, a lot of health, a heavy swipe (ar_bear, behavior brute)."]),
  CB('poachers-firing', 'Ashcloak poachers shooting back', SPOT.poachers, { level: 5, foes: [['ar_gunner', 14, -3], ['ar_skirm', 10, 3]], dist: 1.3, wait: 1.6 },
    ["An Ashcloak Trapper closing on the hunter by the camp fence, an Ashcloak Poacher holding back behind him, third person.", "Ashcloak Camp (-112, -62), at level 5. Staged.", "People fight differently from beasts: gunners hold range, trappers close in (behavior gunner and skirmisher)."]),
  CB('deepwing-bats', 'Deepwing bats', SPOT.station, { realm: 'mines', w: 'ar15', foes: [['bk_bat', 8, -1], ['bk_bat', 9, 1.5]], shots: 0, at: 0.5, wait: 0.5, fastPump: false },
    ["Two Deepwing Bats swooping down the platform at Cobbleworth Station, the carbine up.", "Cobbleworth Station, Brakkenhold, at level 8. Staged.", "Divers drop in from above and pull away (bk_bat, behavior diver)."]),
  CB('bastion', 'A Bastion Automaton', SPOT.foundry, { realm: 'mines', w: 'pistol', foes: [['bk_turret', 10, 0]], shots: 0, at: 0.6, wait: 0.9 },
    ["A Bastion Automaton, the hold's fixed gun, in the Foundry by the valve wheel, its shots glowing on the way in; on desktop its firing lane lit on the floor.", "The Foundry, Brakkenhold, at level 8. Staged.", "A turret that never moves: break its line of sight (bk_turret, behavior turret)."]),
  CB('bough-sentinel', 'A Bough Sentinel', SPOT.bridge, { realm: 'canopy', w: 'pistol', foes: [['sb_sentinel', 9, 0]], shots: 0, at: 0.6, wait: 0.5 },
    ["A Bough Sentinel, a living wooden guard with glowing blue seams, under the pavilion on Dawnward Bridge, the pistol up.", "Dawnward Bridge, Silverbough (y 131), at level 12. Staged.", "Its weak point is the amber knot in its chest (sb_sentinel)."]),
  CB('hollow-wisps', 'Hollow wisps', SPOT.aerie, { realm: 'canopy', foes: [['sb_wisp', 7, -1.5], ['sb_wisp', 8, 1.5]], dist: 1.3, wait: 1.2 },
    ["Two Hollow Wisps, white lights with name plates, over the Aerie's deck, their orange beams crossing toward the hunter.", "The Aerie, Silverbough (y 149), at level 12. Staged.", "Casters keep their distance and throw light (sb_wisp, behavior caster)."]),
  CB('greywood-stalkers', 'Greywood stalkers', SPOT.edge, { realm: 'heart', foes: [['hu_stalker', 9, -2], ['hu_stalker', 10, 2], ['hu_stalker', 12, 0]], dist: 1.3, wait: 0.8 },
    ["Three Greywood Stalkers on the slope above the hunter, closing in.", "Greywood Edge (-112, -208), the Hush, at level 14. Staged.", "The Hush is the last band, levels 13 to 15; its wolves are the stalkers (hu_stalker)."]),
  CB('greywood-treant', 'A Greywood Treant', SPOT.hushward, { realm: 'heart', w: 'revolver', foes: [['hu_treant', 15, 0]], shots: 0, at: 0.55, wait: 0.6 },
    ["A Greywood Treant, five metres of walking tree, coming down the Hushward Track.", "The Hushward Track (-3, -231), at level 14. Staged.", "The forest itself turned on the hunter (hu_treant, behavior brute)."]),
  CB('amber-eyed-wolf', 'A rare: the Amber-Eyed Wolf', SPOT.field, { level: 3, w: 'revolver', foes: [['sw_wolf', 9, -4, { rare: true }]], shots: 0, at: 0.6, wait: 0.4 },
    ["An Amber-Eyed Wolf, the rare form of the Hollowed Wolf, its name plate in blue, coming across the meadow on the crosshair.", "Elk Meadow (-48, 33), at level 3. Staged: spawned rare.", "Every creature has a rare form with better loot (rareName in src/game/data/enemies.ts)."]),
  // ---------------------------------------------------------------- the legends
  CB('sootpaw', 'Legend: Sootpaw', SPOT.crag, { level: 6, w: 'revolver', foes: [['el_sootpaw', 11, 0]], shots: 0, at: 0.6, wait: 0.5 },
    ["Sootpaw, Legend of the Forest, a black bear coming down the path at the foot of the crag, the revolver up, the legend bar and her title \"Keeper of the Bear Cave\" across the top.", "Staged at the foot of the crag; she keeps Cinderden, the bear cave.", "A legend is a named, stronger form of a creature (el_sootpaw)."]),
  CB('unit-seven', 'Legend: Unit Seven', SPOT.station, { realm: 'mines', foes: [['el_unit_seven', 7, 2.5]], dist: 1.3, wait: 1, turn: 0.3 },
    ["Unit Seven, the Rust Warden, a legend automaton on the rails of Cobbleworth Station under the platform roof, the legend bar and his title across the top, the hunter on the platform at the left.", "Cobbleworth Station, Brakkenhold. Staged.", "el_unit_seven in src/game/data/enemies.ts."]),
  CB('the-thornwarden', 'Legend: the Thornwarden', SPOT.bridge, { realm: 'canopy', foes: [['el_thornwarden', 9, 0]], dist: 1.3, wait: 1, l: { turn: 0.3 }, d: { turn: 0.3 } },
    ["The Thornwarden, a legend Bough Sentinel, on the landing of Dawnward Bridge under the legend bar.", "Staged on Dawnward Bridge; he guards Duskward Bridge.", "el_thornwarden in src/game/data/enemies.ts."]),
  CB('old-greybark', 'Legend: Old Greybark', SPOT.hushward, { realm: 'heart', w: 'revolver', foes: [['el_greybark', 16, 0]], shots: 0, at: 0.55, wait: 0.6 },
    ["Old Greybark, a treant legend, striding down the Hushward Track under the legend bar.", "The Hushward Track (-3, -231), at level 14. Staged; he walks the Greywood.", "el_greybark in src/game/data/enemies.ts."]),
  // ---------------------------------------------------------------- the bosses
  BS('garrick-vane', 'Boss: Garrick Vane', 'lookout_top', [1, 1], 6, 'bs_chief', { level: 6, l: { turn: 0.45 }, d: { turn: 0.3 } },
    ["Garrick Vane, Chief of the Ashcloaks, on the top landing of Cinder Lookout, the boss bar across the top and his taunt \"A Warden. Up all those stairs, just to die at the top.\"", "Cinder Lookout's top landing, at level 6. Staged: spawned and set on the hunter. In landscape his subtitle sits across his head.", "The first boss, ending the Ashridge chapter (bs_chief in src/game/data/enemies.ts)."]),
  BS('the-taproot-engine', 'Boss: the Taproot Engine', 'deep_arena', [0, 1], 14, 'bs_engine', { realm: 'deep', level: 13 },
    ["The Taproot Engine, Drinker of the Deep, a machine with a glowing core at the bottom of the lost mine: \"The engine shudders awake. Amber light floods its pipes.\"", "The deep arena (0, -222, 0), at level 13. Staged.", "The second boss (bs_engine)."]),
  BS('ashmantle', 'Boss: Ashmantle', 'stones', [-1, 0.3], 14, 'bs_ashmantle', { realm: 'heart', w: 'starstring', at: 0.6 },
    ["Ashmantle, The Mountain That Walks, on a stone among the Listening Stones, the Starstring drawn on him. Weak: in portrait he is small between the stones.", "The Listening Stones (106, -196), the Hush, at level 14. Staged.", "One of the Hush's world bosses (bs_ashmantle)."]),
  BS('the-tarnmother', 'Boss: the Tarnmother', 'undertarn', [-1, 0.7], 12, 'bs_tarnmother', { realm: 'heart', w: 'starstring', at: 0.5 },
    ["The Tarnmother, Brood of the Black Water, a giant spider-crawler with a glowing back on the Undertarn's shore, the Starstring drawn.", "The Undertarn, Brakkenhold, at level 14. Staged.", "A world boss under the hold (bs_tarnmother)."]),
  BS('stormcrest', 'Boss: Stormcrest', 'highbough', [0, 1], 8, 'bs_stormcrest', { realm: 'heart', w: 'starstring', at: 0.5 },
    ["Stormcrest, Mother of the Highbough, a great owl wheeling over the highest deck in the low sun, the Starstring drawn.", "Highbough, Silverbough (y 146), at level 14. Staged.", "A world boss in the crowns (bs_stormcrest)."]),
  BS('the-hollow-king', 'Boss: the Hollow King', 'crown', [0, 1], 14, 'bs_king', { realm: 'heart' },
    ["The Hollow King, Antlered Warden of the Heartpine, his glowing antlers over the crown, the boss bar and his line \"The crown is mine to keep. Go down, little hunter.\"", "Crown of the Heartpine (0, 222, 0), at level 14. Staged.", "The last boss; his fall ends the story (bs_king)."]),
);

// ======================================================================= features

/** a feature still; fn stages it after the spot (o: weather, keep, natural, god, and any stage option; p, l and d keys hold per-view overrides) */
const FT = (name, title, spot, o0, fn, c) => ({
  id: 'features/' + name, title, keep: o0.keep, weather: o0.weather, natural: o0.natural, shake: o0.shake, fastPump: o0.fastPump,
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
    ["The South Track at the start of a session in the dawn mist: the far trunks fade to grey and the light comes through in soft shafts.", "The South Track (2, 236), looking north; the mist burns off over the first two and a half minutes of any session.", "The forest wakes as the hunter walks in (the dawn mist in src/main.ts)."]),
  FT('clear-morning', 'The same view, the mist burnt off', SPOT.track, {}, null,
    ["The same view once the mist has burnt off: the far trunks sharp, low sun shafts through the canopy and on the track.", "The South Track (2, 236).", "There is no day cycle: one low morning sun stands all day (SUN_DIR in src/core/gfx.ts), so mist and rain are what change the light."]),
  FT('rain', 'A passing shower', SPOT.track, { weather: 'rain' }, null,
    ["The same view in a passing shower: the light goes flat and grey, the sun shafts are gone and the far trees fade. Weak: the rain streaks themselves barely show at phone size.", "The South Track (2, 236); showers pass over now and then.", "Rain is the game's weather; it comes and goes on its own (src/main.ts; ?rain starts it at once)."]),
  // ---------------------------------------------------------------- rides between the realms
  FT('the-lodge-horse', 'The lodge horse', SPOT.birch, {}, async (M, A) => {
    A.mountUp('horse', A.g.rig.yaw);
    await M.secs(0.5);
    A.stick({ my: 1 }); await M.secs(2.5);
    M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: 0.04, dist: 1.2 });
    await M.secs(0.6);
  }, ["The hunter on the lodge horse trotting down the Birch Run toward the footbridge, a lamp post by the water. Weak: a giant pine's trunk takes the right third.", "The Birch Run (3, 196). Staged: the horse called and mounted by script.", "Horses, elk and rams carry the hunter faster than a walk (src/game/mount.ts; the stable at Hollow Lodge)."]),
  FT('the-whisper-lift', 'The Whisper Lift', { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' }, async (M, A) => { await riding(M, A, 'whisper_lift', 0.8, { turn: 2.6, pitch: -0.25, dist: 1.4 }); },
    ["The hunter in the Whisper Lift's open cage near the top, lanterns at its corners, the trunks of the giants around it.", "The Whisper Lift, from the forest floor (62, -48) up to Whisper Landing.", "The way up to the elven city: the realms are joined by rides, not loading screens (whisper_lift in src/game/data/rides.ts)."]),
  FT('the-glimmerdeep-line', 'The Glimmerdeep Line', SPOT.station, { realm: 'mines' }, async (M, A) => { await riding(M, A, 'cart_glimmer', 0.45, { turn: 0, pitch: 0.05 }); },
    ["The hunter in a rusty mine cart in the dark of the Glimmerdeep Line. Weak: the tunnel is near black and only the cart reads.", "From Cobbleworth Station to Glimmerdeep, Brakkenhold.", "The cart line joins the hold to the crystal cavern (cart_glimmer in src/game/data/rides.ts)."]),
  FT('the-alder-canoe', 'The Alder Canoe', SPOT.lodge, {}, async (M, A) => { await riding(M, A, 'canoe_run', 0.35, { turn: 0.5, pitch: 0.02 }); },
    ["The hunter paddling the Alder Canoe down the river between wooded banks.", "The canoe run from Alder Watermill to the Old Bridge.", "Rivers are a way across (canoe_run in src/game/data/rides.ts)."]),
  FT('the-fire-line', 'The Fire-Line zipline', { near: 'lookout_top', dir: [1, 1], d: 4 }, { level: 6 }, async (M, A) => { await riding(M, A, 'zip_crag', 0.3, { turn: 0.3, pitch: -0.2, dist: 1.3 }); },
    ["The hunter hanging from the Fire-Line zipline, sliding down from Cinder Lookout through the pines.", "From the lookout's top landing down to Barrow Sawmill.", "The fast way down after the climb (zip_crag in src/game/data/rides.ts)."]),
  FT('the-deep-lift', 'The Deep Lift', SPOT.foundry, { realm: 'deep' }, async (M, A) => { await riding(M, A, 'deep_lift', 0.5, { turn: 2.6, pitch: -0.1 }); },
    ["The Deep Lift's cage dropping through the First Gallery's timber shaft, lamps on the stone.", "From the Deep Lift Head down to the lost deep mine.", "The lost mine is below the hold (deep_lift in src/game/data/rides.ts)."]),
  // ---------------------------------------------------------------- doors, targets and things to find
  FT('the-crown-gate', 'The Crown Gate', { near: 'crowngate', dir: [0.5, 1], d: 3 }, { realm: 'canopy' }, null,
    ["The Crown Gate: a carved arch in the Heartpine's trunk with a ring of light in its door, and the prompt \"Enter the Heartpine\".", "The Crown Gate on the Heartpine, Silverbough (y 166).", "Doors join the realms; the Heartwood opens late in the story (src/world/doors.ts)."]),
  FT('a-journal-page', 'A collectible: a journal page', SPOT.lodge, {}, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.kind === 'collectible' && i.id.includes('jn_2'));
    if (it) await beside(M, A, it.id, { dx: 1, dz: -1.8, turn: 0.4 });
  }, ["Off the end of Stillwater Dock: the hunter wading in the water beside the boardwalk, where journal page 2 lies, and the prompt \"Pick up Journal, page 2\". Weak: the page sits in the water past the dock's end, so the hunter has to wade to it.", "Stillwater Dock (-66, 146); eight journal pages across the forest floor.", "Lore sets of eight, one per realm, each with a charm for finishing it (COLLECTIBLES in src/game/data/collectibles.ts)."]),
  FT('a-rune-stone', 'A collectible: a rune-stone', SPOT.market, { realm: 'mines' }, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.kind === 'collectible' && i.id.includes('rn_2'));
    if (it) await beside(M, A, it.id, { dx: 1.8, dz: 1.2, turn: 0.4 });
  }, ["In the Market Hall, the Rune-Stone of the Market's name and the prompt \"Pick up Rune-Stone of the Market\".", "The Market Hall, Brakkenhold; eight stones in the hold.", "The hold's founding records (COLLECTIBLES, set runes)."]),
  FT('a-songleaf', 'A collectible: a songleaf', SPOT.bridge, { realm: 'canopy' }, async (M, A) => {
    const it = A.g.director.interactables.find((i) => i.kind === 'collectible' && /sl_|song/.test(i.id) && Math.hypot(i.pos.x - 66, i.pos.z - 10) < 20);
    if (it) await beside(M, A, it.id, { dx: 1.8, dz: 1.2, turn: 0.4 });
  }, ["On Dawnward Bridge, the Songleaf of Crossing and the prompt \"Pick up Songleaf of Crossing\".", "Dawnward Bridge, Silverbough; eight songleaves in the city.", "The elves' songs, one leaf at a time (COLLECTIBLES, set songleaves)."]),
  // ---------------------------------------------------------------- happenings, swimming, levels, death
  FT('a-happening', 'A happening: the howl at the dock', { at: [-58, 126], look: [-65, 142] }, { natural: true, keep: true, fastPump: false }, async (M, A) => {
    A.hideClutter();
    const hp = A.g.game.happenings; hp.reset(); // the story stage has the first howl heralded or running, and one runs at a time
    A._hap = hp.begin(1); // hp_dock_howl, second in HAPPENINGS (src/game/data/quests.ts) after the scripted first howl
    await M.secs(1.5);
  }, ["A happening under way by the hunting board: the tracker on the right reads \"Happening: Howl over Stillwater, Wave 1 of 3\", the hunters' horn calls on the left in portrait, and Abel Thorn the woodcutter stands by. Weak: the \"Howl over Stillwater\" banner is not up at this moment (it shows in the clip the-howl-at-the-dock), and the board's post crowds the frame.", "Between Hollow Lodge and Stillwater Dock (-58, 126); happenings start on their own near the hunter. Staged: started by script.", "The forest does not wait for the hunter: timed events with waves and rewards (src/game/happenings.ts; HAPPENINGS in src/game/data/quests.ts)."]),
  FT('swimming', 'Swimming the Stillwater', { at: [-82, 158], look: [-110, 195] }, { secs: 0.5, pitch: -0.35, dist: 1.5 }, async (M, A) => {
    // placed on the pond bed, the hunter floats up and swims; a few strokes toward the lodge
    await M.until(() => A.g.player.swimming, 300);
    A.stick({ my: 0.6 }); await M.secs(1.4); A.stick(null); await M.secs(0.3);
    M.note('swimming ' + A.g.player.swimming);
    A.hideClutter();
  }, ["The hunter swimming in the Stillwater, head, shoulders and bow above the dark water, the far bank's grass in the sun. Weak: the body is lost under the surface.", "The Stillwater (-82, 158), the pond under Hollow Lodge, looking south-west away from the sun. Staged: put in deep water, a few strokes forward.", "Deep water is swum, not waded: past 1.3 m the hunter floats and strokes, and cannot sprint or crouch (MOVE.swimDepth in src/game/controller.ts)."]),
  FT('death', 'Falling', SPOT.meadow, { god: false, keep: true }, async (M, A) => {
    const [b] = foes(A, [['ar_bear', 3, 0]]);
    await M.secs(0.3);
    A.g.game.player.damage(99999, b.pos, 'ar_bear'); await M.secs(1.4);
  }, ["The hunter felled by an Ashridge Bear: health at 0, the world darkened, the bear a shadow over him, before the respawn.", "Elk Meadow. Staged: the bear spawned and the blow dealt by script.", "Death is short: the hunter wakes at the last safe place 3.5 s later (RESPAWN_DELAY in src/game/director.ts)."]),
  FT('the-mines-map', 'The map of the mines', SPOT.market, { realm: 'mines' }, async (M, A) => { A.openPanel('map'); await M.secs(0.6); },
    ["The mines map: Brakkenhold's halls, Glimmerdeep, the Undertarn, the Foundry, the Deep Lift Head and the tunnels between them, the hunter in the Market Hall.", "The map button, in Brakkenhold.", "Each realm has its own map; the tab follows the hunter (MapPane in src/ui/panels.ts)."]),
  FT('the-canopy-map', 'The map of Silverbough', SPOT.plaza, { realm: 'canopy' }, async (M, A) => { A.openPanel('map'); await M.secs(0.6); },
    ["The canopy map: Silverbough's ring of decks and bridges round the Heartpine, the plaza, the Moonwell, the Leaf Archive and the lift top.", "The map button, in the crowns.", "MapPane in src/ui/panels.ts."]),
  FT('loadout', 'The loadout', SPOT.lodge, { realm: 'canopy' }, async (M, A) => { A.openPanel('bag'); A.g.panels.bagView = 'loadout'; A.openPanel('bag'); await M.secs(0.6); },
    ["The loadout at level 12: the four quick slots (Lodge Rifle, Marshal's Six, Ashwood Hunting Bow, Holt's Lever Rifle), three empty charm slots and the arsenal of nine weapons, coloured by rarity.", "The bag, Loadout tab.", "Four weapons ride in the quick bar; charms add small edges (src/ui/panels.ts)."]),
  FT('the-ending', 'The ending', { near: 'crown', dir: [0, 1], d: 8 }, { realm: 'heart', keep: true }, async (M, A) => {
    A.finish('mq9_king');
    // main.ts waits 5.2 s of wall clock after the Hollow King falls, then the ending fades in over about 6 s of CSS transitions
    await new Promise((r) => setTimeout(r, 5600));
    await M.until(() => document.querySelector('.ph-end.on'), 600);
    await new Promise((r) => setTimeout(r, 7500));
    await M.secs(0.2);
  }, ['The ending card over the crown: "The Hollow King is fallen", "The Heartpine Wakes", the forest\'s fate in two lines, the hunter\'s level, tales finished and legends still roaming, and "Keep wandering".', 'Crown of the Heartpine, the moment main quest "The Hollow King" completes. Staged: the quest finished by script.', 'The story ends but the zone is handed back to keep wandering (src/ui/ending.ts; the 5.2 s breath in src/main.ts).']),
  FT('a-new-weapon', 'A new weapon', SPOT.lodge, { keep: true, level: 6 }, async (M, A) => {
    A.hideClutter(); const P = A.g.game.player, h = A.g.hud;
    h.toasts.length = 0; h.toastCur = null; h.toastT = 0; h.feed.replaceChildren(); // the staged story's own weapon lines queue ahead in the one toast slot
    P.owned.delete('crossbow'); P.unlockWeapon('crossbow'); A.draw('crossbow'); await M.secs(0.9); // the story stage may already own it
  }, ["Vane's Windlass Crossbow just won: the \"New weapon: Vane's Windlass Crossbow\" line on the left and the crossbow raised in first person at the lodge, Mira Quell the stable hand and Maren Holt ahead.", "After beating Garrick Vane; staged at Hollow Lodge.", "Weapons are story rewards, one per chapter (WEAPONS in src/game/data/weapons.ts)."]),
);
