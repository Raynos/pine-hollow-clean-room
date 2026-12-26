// The clip list for docs/media/clips. Same shape as shots.js plus secs,
// act(M, A) (runs while recording, two simulation frames per video frame at
// 30 fps) and poster. shots.js is loaded first in the same scope: MS, SPOT,
// STAGE, stage, foes, shoot, beside, riding and cap come from there.

/** a clip: setup stages it, act runs on camera */
const CL = (name, title, secs, o, setup, act, c) => ({
  id: 'clips/' + name, title, secs, views: o.views || ['p'], weather: o.weather, natural: o.natural, keep: o.keep, poster: o.poster, crf: o.crf, hud: o.hud, family: o.family, parties: o.parties, scene: o.scene,
  async setup(M, A) { if (o.god !== false) A.god(true); await setup(M, A); },
  act,
  ...cap(c),
});

/** fire n shots, gap s apart, holding each `hold` s */
const volley = async (M, A, n, gap = 0.5, hold = 0.12, aim = true) => {
  for (let i = 0; i < n; i++) { await shoot(M, A, hold, aim); await M.secs(gap); }
};

/** track the next living foe from A._foes */
const nextFoe = (A, at = 0.6) => {
  const e = (A._foes || []).find((f) => f && f.hp > 0 && f.state !== 'dying' && f.state !== 'dead');
  if (e) A.track(e, at);
  return e;
};

const MEDIA_CLIPS = [
  CL('the-lever-rifle-against-a-pack', "Holt's Lever Rifle against a pack", 6, { poster: 0.2 }, async (M, A) => {
    await stage(M, A, { at: [2, 236], look: [0, 200] }, { level: 4 });
    A._foes = foes(A, [['sw_wolf', 13, -0.8], ['sw_wolf', 16, 1.2], ['sw_wolf', 21, 0], ['sw_wolf', 25, -1]]);
    A.draw('lever'); await M.secs(0.6); nextFoe(A, 0.7);
  }, async (M, A) => {
    // from the hip: down the sight the rifle hides the wolf it is aimed at
    await M.secs(1);
    for (let i = 0; i < 4; i++) { nextFoe(A, 0.7); await M.secs(0.35); await shoot(M, A, 0.12, false); await M.secs(0.65); }
    await M.secs(1);
  }, ["Holt's Lever Rifle from the hip as a pack of Hollowed Wolves runs down the South Track: the first springs, amber cracks lit along its back, and takes two shots, the next comes on behind its orange rush mark, 72 a hit.", "The South Track (2, 236), at level 4. Staged: the pack spawned, the hunter cannot die, the aim follows the next wolf by script.", "The core loop: ranged hunting of animals that rush you (src/game/arsenal.ts)."]),
  CL('garrick-vane', 'Garrick Vane on the lookout', 9, {}, async (M, A) => {
    await stage(M, A, { near: 'lookout_top', dir: [1, 1], d: 7 }, { level: 6 });
    const p = A.at('lookout_top');
    A._foes = [A.spawn('bs_chief', p.x, p.z, { y: p.y, aggro: true })];
    A.draw('crossbow'); await M.secs(0.5); nextFoe(A, 0.8); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 7; i++) { nextFoe(A, 0.8); await shoot(M, A); await M.secs(1); }
  }, ["The fight with Garrick Vane on the top landing of Cinder Lookout, down the ring sight of the crossbow: his boss bar with his counter under it, his taunt as a subtitle, and Vane walking in with his wide hat in the ring.", "Cinder Lookout's top landing. Staged: the chief spawned, the hunter cannot die, the aim follows him by script.", "The first boss (bs_chief in src/game/data/enemies.ts; his phases in src/game/ai/)."]),
  CL('up-the-whisper-lift', 'Up the Whisper Lift', 10, { poster: 0.7 }, async (M, A) => {
    await stage(M, A, { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' });
    A.ride('whisper_lift', 0.05);
    M.cam({ yaw: A.g.rig.yaw + 2.6, pitch: 0.1, dist: 1.3 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(10); },
  ["The Whisper Lift climbing from the forest floor: the open timber cage with its blue lanterns, the hunter inside, the crowns dropping away below and the giants' trunks standing pale in the haze.", "The Whisper Lift, from (62, -48) to Whisper Landing.", "The realms are stacked, and the rides join them without a loading screen (whisper_lift in src/game/data/rides.ts)."]),
  CL('the-canoe-run', 'The canoe run', 9, {}, async (M, A) => {
    await stage(M, A, SPOT.lodge, {});
    A.ride('canoe_run', 0.25);
    M.cam({ yaw: A.g.rig.yaw + 0.4, pitch: -0.05, dist: 1.2 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(9); },
  ["Paddling the Alder Canoe down the river, stroke by stroke, birches, spruces and fallen logs going by on the near bank.", "The canoe run from Alder Watermill to the Old Bridge.", "canoe_run in src/game/data/rides.ts."]),
  CL('the-fire-line', 'Down the Fire-Line', 8, {}, async (M, A) => {
    await stage(M, A, { near: 'lookout_top', dir: [1, 1], d: 4 }, { level: 6 });
    A.ride('zip_crag', 0.05);
    M.cam({ yaw: A.g.rig.yaw + 0.3, pitch: -0.2, dist: 1.3 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(8); },
  ["Down the Fire-Line zipline: the hunter hanging by both hands, dropping out of the crowns past the giants' trunks into the mist over the sawmill's clearing.", "From the lookout's top landing to Barrow Sawmill.", "zip_crag in src/game/data/rides.ts."]),
  CL('the-glimmerdeep-line', 'The Glimmerdeep Line', 8, {}, async (M, A) => {
    await stage(M, A, SPOT.station, { realm: 'mines' });
    A.ride('cart_glimmer', 0.5);
    M.cam({ yaw: A.g.rig.yaw, pitch: 0.02, dist: 1.2 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(8); },
  ["The mine cart comes out of its tunnel into Glimmerdeep: dark rock, a bright mouth ahead, then the violet and blue crystals of the cavern all round as the cart rattles down the trestle to the floor. Weak: the first two seconds are very dark.", "The second half of the run from Cobbleworth Station to Glimmerdeep, Brakkenhold.", "cart_glimmer in src/game/data/rides.ts."]),
  CL('a-walk-in-the-dawn-mist', 'A walk in the dawn mist', 8, { weather: 'mist' }, async (M, A) => {
    await stage(M, A, { at: [2, 236], look: [0, 200] }, {});
    M.cam({ yaw: A.g.rig.yaw, pitch: 0.04, dist: 1.15 });
  }, async (M, A) => { A.stick({ my: 1 }); await M.secs(8); A.stick(null); },
  ["The hunter walking up the South Track into the forest in the dawn mist, past the signpost and the first lamp, trunk after trunk coming out of the grey.", "The South Track from (2, 236), heading north.", "How every session begins (the dawn mist in src/main.ts)."]),
  CL('rain-on-the-stillwater', 'Rain on the Stillwater', 8, { weather: 'rain' }, async (M, A) => {
    await MS.lens(M, A, [-90, 1.5, 134], [-62, 3, 160], {});
    A._t0 = window.__media.frame;
  }, async (M, A) => {
    const t0 = window.__media.frame, gy = A.ground(-90, 134) + 1.5, ty = A.ground(-62, 160) + 3;
    M.cam({ pos: (f) => [-90, gy + (f - t0) * 0.0012, 134], at: [-62, ty, 160] });
    await M.secs(8);
  }, ["Rain on the Stillwater: drops ringing on the grey water, a lantern's light broken in it, the boardwalk and its moored boats, the far trees lost in the wet. Weak: the rain streaks themselves are faint at phone size.", "Amber Shore, from (-90, 134), looking to Stillwater Dock.", "Showers pass over now and then (src/world/weather.ts)."]),
  CL('the-carbine-in-glimmerdeep', "The Surveyor's Carbine in Glimmerdeep", 6, {}, async (M, A) => {
    await stage(M, A, SPOT.glimmer, { realm: 'mines' });
    A._foes = foes(A, [['bk_crawler', 10, -2], ['bk_crawler', 11, 2], ['bk_crawler', 13, 0], ['bk_crawler', 14, -3]]);
    A.draw('ar15'); await M.secs(0.5); nextFoe(A, 0.5);
  }, async (M, A) => {
    for (let i = 0; i < 4; i++) { nextFoe(A, 0.5); A.stick({ fire: true }); await M.secs(0.8); A.stick(null); await M.secs(0.4); }
  }, ["The Surveyor's Carbine on full auto as four Cave Crawlers run at the hunter across Glimmerdeep, right up to the lens, crystals and the cart trestle behind.", "Glimmerdeep, Brakkenhold. Staged: spawned, the hunter cannot die.", "The automatic weapon is for swarms (WEAPONS.ar15)."]),
  CL('the-thunderbore', 'The Thunderbore', 6, {}, async (M, A) => {
    await stage(M, A, SPOT.foundry, { realm: 'mines' });
    A._foes = foes(A, [['bk_auto', 13, 0], ['bk_auto', 16, 3], ['bk_auto', 15, -3]]);
    A.draw('thunderbore'); await M.secs(0.5); nextFoe(A, 0.62); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 3; i++) { nextFoe(A, 0.62); await shoot(M, A, 1.1); await M.secs(0.7); }
  }, ["The Thunderbore charged and fired three times at Rogue Automata in the Foundry, one huge shot each, 441 on the last, smoke over the sights. Weak: a dark hall, and the automata are small in it.", "The Foundry, Brakkenhold. Staged.", "Hold to charge, release for one huge shot (WEAPONS.thunderbore)."]),
  CL('the-starstring', 'The Starstring', 6, {}, async (M, A) => {
    await stage(M, A, SPOT.plaza, { realm: 'canopy' });
    A._foes = foes(A, [['sb_gloom', 13, 1], ['sb_gloom', 16, 3]]);
    A.draw('starstring'); await M.secs(0.5); nextFoe(A, 0.5); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 4; i++) { nextFoe(A, 0.5); await shoot(M, A, 0.9); await M.secs(0.4); }
  }, ["The elven Starstring drawn and loosed at two Gloomwings that come down past the Heartpine's bough and throw green light back at the hunter. Weak: the owls are dark on dark bark, and the bow's glowing limb crosses the frame.", "Silverbough Plaza. Staged: spawned, the hunter cannot die.", "WEAPONS.starstring in src/game/data/weapons.ts."]),
  CL('a-treant-walks', 'A treant walks', 7, {}, async (M, A) => {
    await stage(M, A, SPOT.hushward, { realm: 'heart' });
    A._foes = foes(A, [['hu_treant', 12, 0]]);
    M.cam({ yaw: A.g.rig.yaw + 0.4, pitch: 0.18, dist: 1.4 });
  }, async (M, A) => { await M.secs(7); },
  ["A Greywood Treant walking down the Hushward Track, twice the hunter's height, coming on until it is over him and swings.", "The Hushward Track (-3, -231). Staged: spawned, the hunter cannot die.", "The forest itself turned on the hunter (hu_treant in src/game/data/enemies.ts)."]),
  CL('the-hollow-king', 'The Hollow King', 9, {}, async (M, A) => {
    await stage(M, A, { near: 'crown', dir: [0, 1], d: 14 }, { realm: 'heart' });
    const p = A.at('crown');
    A._foes = [A.spawn('bs_king', p.x, p.z, { y: p.y, aggro: true })];
    A.draw('starstring'); await M.secs(0.5); nextFoe(A, 0.5); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 6; i++) { nextFoe(A, 0.45); await shoot(M, A, 0.9); await M.secs(0.5); }
  }, ["The Hollow King on the crown, in first person with the Starstring: his glowing antlers reach out of the frame, 420 an arrow, his bar going down, \"The crown is mine to keep. Go down, little hunter.\"", "Crown of the Heartpine (0, 222, 0). Staged: spawned, the hunter cannot die.", "The last boss (bs_king in src/game/data/enemies.ts)."]),
  CL('a-word-with-maren', 'A word with Maren', 8, { keep: true }, async (M, A) => {
    await stage(M, A, SPOT.lodge, {});
    const it = A.g.director.interactables.find((i) => i.id === 'npc:warden');
    const x = it.pos.x + 1.6, z = it.pos.z + 1.2;
    A.place(x, z, MS.yaw(x, z, it.pos.x, it.pos.z), it.pos.y);
    M.cam({ yaw: A.g.rig.yaw + 0.5, pitch: 0, dist: 1 });
    await M.secs(0.8);
  }, async (M, A) => {
    await M.secs(0.5); A.g.hud.onUse();
    for (let i = 0; i < 3; i++) { await M.secs(2.2); A.g.hud.advance(); }
    await M.secs(0.8);
  }, ["Talking to Maren Holt: the prompt on the lodge porch, then the cut to her by the lit window, her hands moving as she speaks, two answers to pick from, and her last word, \"Go. I'll send whoever can hold a rifle after you.\"", "Hollow Lodge, at \"Smoke over Barrow\".", "Quests are handed over in person; the main story's lines are voiced (talk in src/game/game.ts)."]),
  CL('the-howl-at-the-dock', 'A happening: the howl at the dock', 9, { natural: true, keep: true }, async (M, A) => {
    await stage(M, A, { at: [-61, 133], look: [-66, 146] }, {});
    A.hideClutter();
  }, async (M, A) => {
    const hp = A.g.game.happenings; hp.reset(); // the story stage has the first howl heralded or running, and one runs at a time
    hp.begin(1); // hp_dock_howl (after the scripted first howl)
    await M.secs(9);
  }, ["A happening starts by the pond: \"Howl over Stillwater\" across the screen, the tracker counting its waves, the word that a hollowed pack is closing on the dock, and another hunter, Oskar Venn, calling in over the horn. Weak: of the wolves only a name plate shows, behind the hunter.", "By Stillwater Dock (-61, 133). Staged: the happening started by script.", "Timed events call the hunter over while walking (src/game/happenings.ts)."]),
  CL('round-the-heartpine', 'Up the Heartpine', 9, { hud: false, views: ['l'], poster: 0.6 }, async (M, A) => {
    A.progress('mq3_barrow', 4);
    A.clear();
    A.place(-58, 40, MS.yaw(-58, 40, 0, 0));
    await MS.lens(M, A, [-72, 2.5, 50], [0, 30, 0], { hero: [-58, 40] });
    A.trailer.hud(false);
  }, async (M, A) => {
    const t0 = window.__media.frame, g0 = A.ground(-72, 50) + 2.5, g1 = A.ground(-62, 42) + 16;
    const e = (f) => { const t = Math.min(1, (f - t0) / 540); return t * t * (3 - 2 * t); };
    M.cam({ pos: (f) => { const k = e(f); return [-72 + 10 * k, g0 + (g1 - g0) * k, 50 - 8 * k]; }, at: (f) => [0, 30 + 70 * e(f), 0], fov: 58 });
    await M.secs(9);
  }, ["The lens cranes up from the hunters' camp in Elk Meadow and tilts up the Heartpine, from its roots in the mist to the ring stair, the bridges and the leaves of its crown, HUD off.", "Elk Meadow, from (-72, 50) to (-62, 42).", "The landmark the whole zone is built round (src/world/layout.ts)."]),
  CL('across-dawnward-bridge', 'Across Dawnward Bridge', 7, {}, async (M, A) => {
    await stage(M, A, { near: 'bridge_e', dir: [1, 0.15], d: 9 }, { realm: 'canopy' });
    // the bridge runs east from the landing: turn round and run along it
    A.unface(); A.g.rig.yaw += Math.PI;
    M.cam({ yaw: A.g.rig.yaw, pitch: 0.02, dist: 1.2 });
    await M.secs(0.3);
  }, async (M, A) => { A.stick({ my: 1, sprint: true }); await M.secs(7); A.stick(null); },
  ["Running east across Dawnward Bridge to the next deck: spiral stairs climb a giant trunk ahead, then the hunter runs under the deck above and out to the far rail in the sky.", "Dawnward Bridge, Silverbough (y 131).", "The city is walked on bridges between the giants (src/world/locs.ts)."]),
  // ---------------------------------------------------------------- the scenes V3 added
  CL('stillwater-the-first-visit', 'Stillwater, the first visit', 5, { keep: true, scene: true, poster: 0.45, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, { at: [-80, 128], look: [-103, 137] }, { step: 'mq1_tracks:pond', level: 1, secs: 0.3 });
    A.g.cut.finish(); A.g.cut.start('tracks'); await M.frames(2);
  }, async (M, A) => { await M.secs(5); }, ["The first visit to the shore: the lens comes down to a torch, a grey wolf walks up to the fire it should fear, looks into the lens with amber glowing down its shoulder, and goes.", "Amber Shore on the Stillwater, in \"Amber in the Tracks\". Staged: the scene started by script.", "The story's question in one short scene (src/world/stillwater.ts)."]),
  CL('stillwater-the-last-visit', 'Stillwater, the last visit', 5, { keep: true, scene: true, poster: 0.5, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, { at: [-56, 118], look: [-103, 137] }, { step: 'mq9_king:home', level: 14, secs: 0.3 });
    A.g.cut.finish(); A.g.cut.start('home'); await M.frames(2);
  }, async (M, A) => { await M.secs(5); }, ["The same shore at the end: the wolf comes to the torch with a whole coat, looks up once, turns and walks away up the bank into the trees.", "Amber Shore, on the walk home that ends \"The Hollow King\". Staged: the scene started by script.", "The same lens, answered (src/world/stillwater.ts)."]),
  CL('the-deer-crossing', 'A doe and her calf cross the South Track', 9, { family: true, poster: 0.45, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, { at: [0, 224], look: [0, 210] }, { step: 'mq9_king:home', level: 14, secs: 0.2 });
    A.stick({ crouch: true }); A.watchForest(); A._face = null; M.cam({ yaw: 0.02, pitch: -0.04 }); await M.secs(0.5);
  }, async (M, A) => {
    const t0 = window.__media.frame;
    for (let i = 0; i < 540; i++) { const f = A.g.crossing.family; if (f) { const y = Math.atan2(-(f.doe.x * 0.6 + f.calf.x * 0.4), 224 - 216) * 0.8; const c = A.g.rig.yaw; M.cam({ yaw: c + (Math.max(-0.5, Math.min(0.7, y)) - c) * 0.03, pitch: -0.04 }); } await M.frames(1); if (window.__media.frame - t0 >= 538) break; }
  }, ["A doe leads her calf over the South Track, stops in the light and goes on into the ferns, the calf behind, the hunter crouched and still.", "The South Track, from (0, 224), after the King is freed. Staged: the quest stepped there.", "What setting the King free gave back; they bolt if rushed (src/world/crossing.ts)."]),
  CL('marens-handoff', 'Maren hands over the revolver', 7, { keep: true, poster: 0.75, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, SPOT.lodge, { step: 'mq1_tracks:report', level: 1 });
    await speak(M, A, 'warden', 0, 0.6);
  }, async (M, A) => { await M.secs(3); await toLine(M, A, 3); await M.secs(4); }, ["Maren turns the lit root cutting in her hand, \"Amber. Running through the root like sap through a cut\", puts it away and holds out a revolver, \"Take this revolver. The Lodge rifle's a fine thing until there are six of them.\"", "Hollow Lodge, the report that ends \"Amber in the Tracks\". Staged: the lines between are tapped past.", "The gun changes hands in the scene, not in a reward box (src/world/warden.ts)."]),
  CL('the-king-freed', 'The Hollow King freed', 9, { keep: true, poster: 0.6 }, async (M, A) => {
    await stage(M, A, { near: 'crown', dir: [0, 1], d: 10 }, { step: 'mq9_king:king', level: 15 });
    const p = A.at('crown'); A._foes = [A.spawn('bs_king', p.x, p.z, { y: p.y, aggro: true, yaw: 0 })];
    A._foes[0].hp = A._foes[0].maxHp * 0.1; await M.secs(1);
  }, async (M, A) => { await M.secs(0.4); A.g.sim.kill(A._foes[0]); await M.secs(8.6); }, ["The Hollow King freed: the last knot breaks, the fire goes out of his antlers, he stands a moment as a plain stag, turns and walks the crown away from the hunter, \"like he always did\".", "Crown of the Heartpine, the end of \"The Hollow King\". Staged: his health set low and the last blow dealt by script.", "He is set free, not killed (src/game/ai/sim.ts)."]),
  CL('riding-the-lodge-horse', 'Riding the lodge horse', 6, {}, async (M, A) => {
    await stage(M, A, { at: [2, 236], look: [0, 200] }, {});
    A.mountUp('horse', A.g.rig.yaw); await M.secs(0.6); M.cam({ yaw: A.g.rig.yaw, pitch: 0.04, dist: 1.2 });
  }, async (M, A) => { A.stick({ my: 1 }); await M.secs(2.2); A.stick({ my: 1, sprint: true }); await M.secs(3.8); A.stick(null); }, ["Riding the lodge horse up the South Track, a trot and then a gallop past the signpost and the lamp, bend after bend.", "The South Track from (2, 236), heading north. Staged: the horse called and mounted by script.", "Mounts make the long roads short (src/game/stable.ts)."]),
  CL('the-hunters-chat', "The hunters' chat", 7, { keep: true }, async (M, A) => {
    await stage(M, A, SPOT.lodge, {}); A.hideClutter();
  }, async (M, A) => { await M.secs(0.6); A.hunterCall(); await M.secs(3.4); A.g.life.chat.reply('thanks'); await M.secs(3); }, ["Another hunter calls in over the horn: \"Tamsin Reed: Wolves at Weir Bank, east of you\", with \"Mark it\" and \"Thanks\" to answer; the hunter thanks her and the lodge goes on behind.", "By Hollow Lodge. Staged: the call made by script.", "A single-player forest with other hunters in it (src/game/life/)."]),
];
