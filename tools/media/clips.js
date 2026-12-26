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
  CL('the-lever-rifle-against-a-pack', "Holt's Lever Rifle against a pack", 8, {}, async (M, A) => {
    await stage(M, A, SPOT.field, { level: 4 });
    A._foes = foes(A, [['sw_wolf', 16, -3], ['sw_wolf', 18, 2], ['sw_wolf', 21, 0]]);
    A.draw('lever'); await M.secs(0.6); nextFoe(A, 0.7); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 7; i++) { nextFoe(A, 0.7); await M.secs(0.25); await shoot(M, A); await M.secs(0.6); }
    await M.secs(1);
  }, ['First person behind Holt\'s Lever Rifle as three Hollowed Wolves run in across Elk Meadow: aimed shots, the lever worked between them, damage numbers and experience, the wolves going down.', 'Elk Meadow (-48, 33), looking west over the hunters\' camp. Staged: the pack spawned, the hunter cannot die, the aim follows the next wolf by script.', 'The core loop: ranged hunting of animals that rush you (src/game/arsenal.ts; the pack brain in src/game/ai/).']),
  CL('garrick-vane', 'Garrick Vane on the lookout', 9, {}, async (M, A) => {
    await stage(M, A, { near: 'lookout_top', dir: [1, 1], d: 7 }, { level: 6 });
    const p = A.at('lookout_top');
    A._foes = [A.spawn('bs_chief', p.x, p.z, { y: p.y, aggro: true })];
    A.draw('crossbow'); await M.secs(0.5); nextFoe(A, 0.8); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 7; i++) { nextFoe(A, 0.8); await shoot(M, A); await M.secs(1); }
  }, ['The fight with Garrick Vane on the top landing of Cinder Lookout, in first person with the crossbow: his boss bar, his taunts as subtitles, his shots coming back.', 'Cinder Lookout\'s top landing. Staged: the chief spawned, the hunter cannot die, the aim follows him by script.', 'The first boss (bs_chief in src/game/data/enemies.ts; his phases in src/game/ai/).']),
  CL('up-the-whisper-lift', 'Up the Whisper Lift', 10, { poster: 0.7 }, async (M, A) => {
    await stage(M, A, { at: [66.5, -48], look: [64.7, -50.2] }, { realm: 'canopy' });
    A.ride('whisper_lift', 0.05);
    M.cam({ yaw: A.g.rig.yaw + 2.6, pitch: 0.1, dist: 1.3 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(10); },
  ['Riding the Whisper Lift from the forest floor up into the crowns, the trunks sliding past and the decks of Silverbough coming into view.', 'The Whisper Lift, from (62, -48) to Whisper Landing.', 'The realms are stacked, and the rides join them without a loading screen (whisper_lift in src/game/data/rides.ts).']),
  CL('the-canoe-run', 'The canoe run', 9, {}, async (M, A) => {
    await stage(M, A, SPOT.lodge, {});
    A.ride('canoe_run', 0.25);
    M.cam({ yaw: A.g.rig.yaw + 0.4, pitch: -0.05, dist: 1.2 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(9); },
  ['Paddling the Alder Canoe down the river, the banks and the pines going by.', 'The canoe run from Alder Watermill to the Old Bridge.', 'canoe_run in src/game/data/rides.ts.']),
  CL('the-fire-line', 'Down the Fire-Line', 8, {}, async (M, A) => {
    await stage(M, A, { near: 'lookout_top', dir: [1, 1], d: 4 }, { level: 6 });
    A.ride('zip_crag', 0.05);
    M.cam({ yaw: A.g.rig.yaw + 0.3, pitch: -0.2, dist: 1.3 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(8); },
  ['Sliding down the Fire-Line zipline from Cinder Lookout over the forest toward Barrow Sawmill.', 'From the lookout\'s top landing to the sawmill.', 'zip_crag in src/game/data/rides.ts.']),
  CL('the-glimmerdeep-line', 'The Glimmerdeep Line', 8, {}, async (M, A) => {
    await stage(M, A, SPOT.station, { realm: 'mines' });
    A.ride('cart_glimmer', 0.1);
    M.cam({ yaw: A.g.rig.yaw, pitch: 0.02, dist: 1.2 });
    await M.secs(0.3);
  }, async (M, A) => { await M.secs(8); },
  ['A mine cart run from Cobbleworth Station down the Glimmerdeep Line into the crystal cavern.', 'Cobbleworth Station to Glimmerdeep, Brakkenhold.', 'cart_glimmer in src/game/data/rides.ts.']),
  CL('a-walk-in-the-dawn-mist', 'A walk in the dawn mist', 8, { weather: 'mist' }, async (M, A) => {
    await stage(M, A, { at: [2, 236], look: [0, 200] }, {});
    M.cam({ yaw: A.g.rig.yaw, pitch: 0.04, dist: 1.15 });
  }, async (M, A) => { A.stick({ my: 1 }); await M.secs(8); A.stick(null); },
  ['The hunter walking up the South Track into the forest in the dawn mist, the pines coming out of the grey.', 'The South Track from (2, 236), heading north.', 'How every session begins (the dawn mist in src/main.ts).']),
  CL('rain-on-the-stillwater', 'Rain on the Stillwater', 8, { weather: 'rain', crf: 30 }, async (M, A) => {
    await MS.lens(M, A, [-90, 1.5, 134], [-62, 3, 160], {});
    A._t0 = window.__media.frame;
  }, async (M, A) => {
    const t0 = window.__media.frame, gy = A.ground(-90, 134) + 1.5, ty = A.ground(-62, 160) + 3;
    M.cam({ pos: (f) => [-90, gy + (f - t0) * 0.0012, 134], at: [-62, ty, 160] });
    await M.secs(8);
  }, ["Amber Shore in a passing shower, the lens rising slowly over the grey water, the far shore and its giant pine lost in the wet. Weak: the rain streaks are faint at phone size; it reads mostly as flat grey light.", "Amber Shore on the Stillwater, from (-90, 134), a boulder at the left edge.", "Rain is the game's weather (src/main.ts)."]),
  CL('the-carbine-in-glimmerdeep', "The Surveyor's Carbine in Glimmerdeep", 6, {}, async (M, A) => {
    await stage(M, A, SPOT.glimmer, { realm: 'mines' });
    A._foes = foes(A, [['bk_crawler', 10, -2], ['bk_crawler', 11, 2], ['bk_crawler', 13, 0], ['bk_crawler', 14, -3]]);
    A.draw('ar15'); await M.secs(0.5); nextFoe(A, 0.5);
  }, async (M, A) => {
    for (let i = 0; i < 4; i++) { nextFoe(A, 0.5); A.stick({ fire: true }); await M.secs(0.8); A.stick(null); await M.secs(0.4); }
  }, ['The Surveyor\'s Carbine on full auto into a swarm of Cave Crawlers among the crystals.', 'Glimmerdeep, Brakkenhold. Staged.', 'The automatic weapon is for swarms (WEAPONS.ar15).']),
  CL('the-thunderbore', 'The Thunderbore', 6, {}, async (M, A) => {
    await stage(M, A, SPOT.foundry, { realm: 'mines' });
    A._foes = foes(A, [['bk_auto', 13, 0], ['bk_auto', 16, 3], ['bk_auto', 15, -3]]);
    A.draw('thunderbore'); await M.secs(0.5); nextFoe(A, 0.62); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 3; i++) { nextFoe(A, 0.62); await shoot(M, A, 1.1); await M.secs(0.7); }
  }, ['The Thunderbore charged and fired three times into Rogue Automata in the Foundry, one shot each.', 'The Foundry, Brakkenhold. Staged.', 'Hold to charge, release for one huge shot (WEAPONS.thunderbore).']),
  CL('the-starstring', 'The Starstring', 6, {}, async (M, A) => {
    await stage(M, A, SPOT.aerie, { realm: 'canopy' });
    A._foes = foes(A, [['sb_gloom', 14, 0], ['sb_gloom', 16, 3]]);
    A.draw('starstring'); await M.secs(0.5); nextFoe(A, 0.5); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 4; i++) { nextFoe(A, 0.5); await shoot(M, A, 0.9); await M.secs(0.4); }
  }, ["The elven Starstring drawn and loosed at two Gloomwings diving at the Aerie, 319 per arrow. Weak: the owls are small and fast; mostly the bow and the numbers read.", "The Aerie, Silverbough (y 149). Staged.", "WEAPONS.starstring in src/game/data/weapons.ts."]),
  CL('a-treant-walks', 'A treant walks', 7, {}, async (M, A) => {
    await stage(M, A, SPOT.hushward, { realm: 'heart' });
    A._foes = foes(A, [['hu_treant', 12, 0]]);
    M.cam({ yaw: A.g.rig.yaw + 0.4, pitch: 0.18, dist: 1.4 });
  }, async (M, A) => { await M.secs(7); },
  ["A Greywood Treant striding down the Hushward Track toward the hunter, its amber heartknot glowing, until it is close enough to swing.", "The Hushward Track (-3, -231). Staged: spawned, the hunter cannot die.", "The forest itself turned on the hunter (hu_treant in src/game/data/enemies.ts)."]),
  CL('the-hollow-king', 'The Hollow King', 9, {}, async (M, A) => {
    await stage(M, A, { near: 'crown', dir: [0, 1], d: 14 }, { realm: 'heart' });
    const p = A.at('crown');
    A._foes = [A.spawn('bs_king', p.x, p.z, { y: p.y, aggro: true })];
    A.draw('starstring'); await M.secs(0.5); nextFoe(A, 0.5); A.stick({ aim: true });
  }, async (M, A) => {
    for (let i = 0; i < 6; i++) { nextFoe(A, 0.45); await shoot(M, A, 0.9); await M.secs(0.5); }
  }, ["The Hollow King on the crown of the Heartpine in first person with the Starstring: his glowing antlers fill the frame, 420 per arrow, his line \"The crown is mine to keep. Go down, little hunter.\"", "Crown of the Heartpine (0, 222, 0). Staged: spawned, the hunter cannot die.", "The last boss (bs_king in src/game/data/enemies.ts)."]),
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
  }, ['Talking to Maren Holt on the lodge porch: her lines one after another in the dialogue box, tapped on.', 'Hollow Lodge, at "Smoke over Barrow".', 'Quests are handed over in person (talk in src/game/game.ts).']),
  CL('the-howl-at-the-dock', 'A happening: the howl at the dock', 9, { natural: true, keep: true }, async (M, A) => {
    await stage(M, A, { at: [-58, 126], look: [-65, 142] }, {});
    A.hideClutter();
  }, async (M, A) => {
    const hp = A.g.game.happenings; hp.reset(); // the story stage has the first howl heralded or running, and one runs at a time
    hp.begin(1); // hp_dock_howl (after the scripted first howl)
    await M.secs(9);
  }, ["A happening starts by the lodge: \"Howl over Stillwater, Something is happening nearby\" across the screen, the happening and its wave count in the tracker, a hunters\' horn call from Oskar Venn on the left, and in the last seconds the hollowed wolves come running in. Weak: the camera sits close behind the hunter by the hunting board.", "Between Hollow Lodge and Stillwater Dock (-58, 126), by the hunting board. Staged: started by script.", "Timed events with waves (HAPPENINGS in src/game/data/quests.ts; src/game/happenings.ts)."]),
  CL('round-the-heartpine', 'Round the Heartpine', 10, { hud: false }, async (M, A) => {
    A.progress('mq3_barrow', 4);
    A.clear();
    A.place(-58, 40, MS.yaw(-58, 40, 0, 0));
    await MS.lens(M, A, [-48.5, 1.6, 31.5], [0, 30, 0], { hero: [-58, 40] });
    A.trailer.hud(false);
  }, async (M, A) => {
    const t0 = window.__media.frame;
    M.cam({ pos: (f) => { const t = (f - t0) / 60, a = -1.06 + t * 0.012, r = 62; const x = Math.sin(a) * r, z = Math.cos(a) * r; return [x, A.ground(x, z) + 1.6 + t * 0.4, z]; }, at: (f) => [0, A.ground(0, 0) + 30 + (f - t0) * 0.05, 0] });
    await M.secs(10);
  }, ['A slow arc across Elk Meadow round the Heartpine\'s foot, the lens rising and tilting up the trunk, HUD off.', 'Round the Heartpine at about 62 m, from Elk Meadow (-54, 36).', 'The landmark the whole zone is built round (src/world/layout.ts).']),
  CL('across-dawnward-bridge', 'Across Dawnward Bridge', 7, {}, async (M, A) => {
    await stage(M, A, { near: 'bridge_e', dir: [1, 0.15], d: 9 }, { realm: 'canopy' });
    // the bridge runs east from the landing: turn round and run along it
    A.unface(); A.g.rig.yaw += Math.PI;
    M.cam({ yaw: A.g.rig.yaw, pitch: 0.02, dist: 1.2 });
    await M.secs(0.3);
  }, async (M, A) => { A.stick({ my: 1, sprint: true }); await M.secs(7); A.stick(null); },
  ["Running east across Dawnward Bridge from its landing to the next deck, spiral stairs climbing a giant trunk ahead, the forest floor far below.", "Dawnward Bridge, Silverbough (y 131).", "The city is walked on bridges between the giants (src/world/locs.ts)."]),
  // ---------------------------------------------------------------- the scenes V3 added
  CL('stillwater-the-first-visit', 'Stillwater, the first visit', 6, { keep: true, scene: true, poster: 0.45, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, { at: [-80, 128], look: [-103, 137] }, { step: 'mq1_tracks:pond', level: 1, secs: 0.3 });
    A.g.cut.finish(); A.g.cut.start('tracks'); await M.frames(2);
  }, async (M, A) => { await M.secs(6); }, ['', '', '']),
  CL('stillwater-the-last-visit', 'Stillwater, the last visit', 6, { keep: true, scene: true, poster: 0.5, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, { at: [-56, 118], look: [-103, 137] }, { step: 'mq9_king:home', level: 14, secs: 0.3 });
    A.g.cut.finish(); A.g.cut.start('home'); await M.frames(2);
  }, async (M, A) => { await M.secs(6); }, ['', '', '']),
  CL('the-deer-crossing', 'A doe and her calf cross the South Track', 9, { family: true, poster: 0.45, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, { at: [0, 224], look: [0, 210] }, { step: 'mq9_king:home', level: 14, secs: 0.2 });
    A.stick({ crouch: true }); A.watchForest(); A._face = null; M.cam({ yaw: 0.02, pitch: -0.04 }); await M.secs(0.5);
  }, async (M, A) => {
    const t0 = window.__media.frame;
    for (let i = 0; i < 540; i++) { const f = A.g.crossing.family; if (f) { const y = Math.atan2(-(f.doe.x * 0.6 + f.calf.x * 0.4), 224 - 216) * 0.8; const c = A.g.rig.yaw; M.cam({ yaw: c + (Math.max(-0.5, Math.min(0.7, y)) - c) * 0.03, pitch: -0.04 }); } await M.frames(1); if (window.__media.frame - t0 >= 538) break; }
  }, ['', '', '']),
  CL('marens-handoff', 'Maren hands over the revolver', 8, { keep: true, poster: 0.35, views: ['p', 'l'] }, async (M, A) => {
    await stage(M, A, SPOT.lodge, { step: 'mq1_tracks:report', level: 1 });
    await speak(M, A, 'warden', 1, 1.6);
  }, async (M, A) => { await M.secs(1.2); await toLine(M, A, 3); await M.secs(6.8); }, ['', '', '']),
  CL('the-king-freed', 'The Hollow King freed', 9, { keep: true, poster: 0.6 }, async (M, A) => {
    await stage(M, A, { near: 'crown', dir: [0, 1], d: 10 }, { step: 'mq9_king:king', level: 15 });
    const p = A.at('crown'); A._foes = [A.spawn('bs_king', p.x, p.z, { y: p.y, aggro: true, yaw: 0 })];
    A._foes[0].hp = A._foes[0].maxHp * 0.1; await M.secs(1);
  }, async (M, A) => { await M.secs(0.4); A.g.sim.kill(A._foes[0]); await M.secs(8.6); }, ['', '', '']),
  CL('riding-the-lodge-horse', 'Riding the lodge horse', 8, {}, async (M, A) => {
    await stage(M, A, { at: [2, 236], look: [0, 200] }, {});
    A.mountUp('horse', A.g.rig.yaw); await M.secs(0.6); M.cam({ yaw: A.g.rig.yaw, pitch: 0.04, dist: 1.2 });
  }, async (M, A) => { A.stick({ my: 1 }); await M.secs(2.5); A.stick({ my: 1, sprint: true }); await M.secs(5.5); A.stick(null); }, ['', '', '']),
  CL('the-hunters-chat', "The hunters' chat", 7, { keep: true }, async (M, A) => {
    await stage(M, A, SPOT.lodge, {}); A.hideClutter();
  }, async (M, A) => { await M.secs(0.6); A.hunterCall(); await M.secs(3.4); A.g.life.chat.reply('thanks'); await M.secs(3); }, ['', '', '']),
];
