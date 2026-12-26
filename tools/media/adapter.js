// The media adapter for Pine Hollow: the one file in tools/media that knows
// this game. shoot.mjs and trailer/shoot.mjs read its plain fields in node; the
// page gets it after runner.js. Everything here is patched from the page,
// through the game's own debug handle window.__ph (src/main.ts); no game
// source was changed for the media library.
//
// Conventions for shots.js and clips.js:
//   - Coordinates are game metres: x runs east, z runs south, y is up. The
//     zone spans -250..250 on x and z (src/world/layout.ts). The forest floor
//     follows the terrain; the elven decks of Silverbough sit near y 128, the
//     dwarven halls of Brakkenhold at y -34..-104, the lost deep mine down to
//     y -222, and the Heartwood is inside the Heartpine at (0, 0), y 2..222
//     (src/world/locs.ts). A.at(id) gives any named place's position.
//   - Yaw: the camera and the hunter share one convention (src/game/rig.ts,
//     src/game/avatar.ts): yaw 0 looks north (-z), and looking along (dx, dz)
//     is atan2(-dx, -dz). MS.yaw(x, z, tx, tz) in shots.js computes it.
//   - M.cam(hold) takes one of two shapes:
//       { yaw, pitch, dist, fov? }         the game's own camera rig held at
//                                          that yaw and pitch (dist is the
//                                          rig's boom multiplier, 1 = the
//                                          game's default). With a weapon
//                                          drawn the rig is first person.
//       { pos: [x,y,z], at: [x,y,z], fov } a fixed lens in absolute world
//                                          coordinates; pos and at may be
//                                          functions of the frame for moves.
//     The lens is set after the game's camera rig runs and before the world
//     streams its trees and draws, so level of detail follows the lens.
//   - There is no clock: the sun stands at one low morning angle all day
//     (SUN_DIR in src/core/gfx.ts). Weather (src/world/weather.ts, on the
//     handle as wx) is held per shot: 'mist' is the moment every session
//     opens on, dawn mist with the pines still dripping; 'clear' is after it
//     has burnt off; 'rain' is the shower; 'after' is just past a shower,
//     the rain gone, the needles dripping and the road wet.
//   - Portrait and landscape are the phone: init.js fakes its touch screen,
//     and src/core/gfx.ts takes the phone's quality tier from it. Desktop is
//     a mouse and keyboard: query() adds ?mouse, which turns the fake touch
//     off (init.js), so the HUD, the key prompts and the quality tier are a
//     desktop player's. Dynamic resolution reads the frame time from the
//     fixed clock, so it stays at full resolution while frames are stepped.
//   - Story state is reached the honest way: A.progress() starts and
//     finishes main-quest steps through the game's own QuestLog, as the
//     game's ?skip test flag does, so levels, rewards, weapons and unlocks
//     are the ones a player holds there.
//   - init.virtualNow is on: the hunter's breathing, swimming and paddling
//     (src/game/avatar.ts reads performance.now()) and elite respawn timers
//     (src/game/game.ts reads Date.now()) follow the fixed clock, so they run
//     at true speed in stepped clips.
window.MEDIA_ADAPTER = {
  // ======================================================== node side (data)

  /** any query skips the title screen; ?mouse is the kit's own (init.js): no fake touch screen on desktop */
  query(item, view) { return view === 'd' ? 'mouse' : ''; },

  views: { p: [402, 874, 2], l: [874, 402, 2], d: [1440, 900, 1] },

  init: { touch: true, virtualNow: true },

  // staging frames pumped back to back (the kit README, "Faster takes"):
  // checked 2026-12-05 on 33 stills from every section, three views, against
  // two plain runs and the library; staging 6.4 s to 2.9 s a take. Three shots
  // set fastPump: false (a shot's own `fastPump` in shots.js), each framed
  // differently from the library under it: features/a-happening (the quest
  // banner up in place of the horn card), combat/lever-rifle (the stag's bar
  // up) and combat/deepwing-bats (the bats move it run to run either way).
  // All three also vary between plain runs (the bar, the card, the bats), so
  // their staging wants a look of its own.
  fastPump: true,

  inject: [],

  // ====================================================== page side (verbs)

  get g() { return window.__ph; },

  defaults: { weather: 'clear' },

  /** booted: the handle exists (src/main.ts sets it just before the first frame) and a few frames have run */
  ready(item) {
    const g = window.__ph;
    if (!g || !g.hud || !g.director) return false;
    if (this._readyAt === undefined) this._readyAt = window.__media.frame;
    return window.__media.frame - this._readyAt >= 4;
  },

  _view: 'p',
  _god: false,
  _shake: false,
  _natural: false,
  _wx: 'clear',
  _family: false,
  _lens: null,
  _face: null,
  _avatar: null,

  async freshStart(item, view, M) {
    const g = this.g, A = this;
    this._shake = !!item.shake;
    this._natural = !!item.natural;
    this._chatOn = false;
    this._god = false;
    this._lens = null;
    this._rigFov = null;
    this._face = null;
    this._track = null;
    this._clean = false;
    this._rigCam = null;
    // weather: the game's Weather (src/world/weather.ts) runs its own showers; held at what this item wants
    const wx = g.wx;
    if (!wx.__media) {
      wx.__media = true;
      wx.advance = () => A.holdWeather();
    }
    // the two Stillwater scenes (src/world/stillwater.ts) start by themselves near the lodge at their quest
    // step, and would play over a staged shot: they run only for an item with `scene`
    this._scene = !!item.scene;
    const cut = g.cut;
    if (!cut.__mediaStart) { cut.__mediaStart = cut.start; cut.start = (v) => { if (A._scene) cut.__mediaStart(v); }; }
    if (cut.visit && !this._scene) cut.finish();
    // the doe and her calf on the South Track (src/world/crossing.ts) come only when an item asks
    this._family = !!item.family;
    const cx = g.crossing;
    if (!cx.__mediaUpdate) {
      cx.__mediaUpdate = cx.update.bind(cx);
      cx.update = (dt, input) => cx.__mediaUpdate(dt, A._family ? input : { ...input, forest: false });
    }
    // the hunter cannot die: the blow lands (flash, shake, the red edge) but health stays up
    const P = g.game.player;
    if (!P.__mediaDamage) {
      const dmg = P.damage.bind(P);
      P.__mediaDamage = dmg;
      P.damage = (amount, from, source) => {
        if (!A._god) return dmg(amount, from, source);
        const r = dmg(Math.min(amount, Math.max(0, P.hp - 1)), from, source);
        P.hp = Math.max(P.hp, P.maxHp * 0.85);
        return r;
      };
    }
    // a cleared scene stays clear: camps, legends and happenings only stream in when an item asks
    const sim = g.sim;
    if (!sim.__mediaStream) {
      sim.__mediaStream = sim.stream.bind(sim);
      sim.stream = () => { if (A._natural) sim.__mediaStream(); };
      const hap = g.game.happenings;
      hap.__mediaUpdate = hap.update.bind(hap);
      hap.update = (...a) => { if (A._natural) hap.__mediaUpdate(...a); };
    }
    // the lodge's simulated hunters call sightings and horns in a chat panel (src/game/life/): quiet unless an item asks
    const life = g.life;
    if (life && life.chat && !life.chat.__mediaUpdate) {
      const ch = life.chat;
      ch.__mediaUpdate = ch.update.bind(ch);
      ch.update = (dt, pos, quiet) => ch.__mediaUpdate(dt, pos, quiet || !(A._natural || A._chatOn));
      if (life.herald) { const he = life.herald; he.__mediaUpdate = he.update.bind(he); he.update = (...a) => { if (A._natural) he.__mediaUpdate(...a); }; }
    }
    // the lodge's work parties (src/game/life/partyview.ts) walk their shifts by the play clock, and at its
    // start stand in the lodge path: away unless an item names the minute of play it wants (parties: seconds)
    this._parties = item.parties ?? null;
    const pt = life && life.parties;
    if (pt && !pt.__mediaUpdate) {
      pt.__mediaUpdate = pt.update.bind(pt);
      const game = pt.game, t0 = game.playTime;
      pt.game = new Proxy(game, { get: (t, k) => { const v = k === 'playTime' ? (A._parties ?? 0) + t.playTime - t0 : t[k]; return typeof v === 'function' ? v.bind(t) : v; } });
      const away = new g.THREE.Vector3(9999, 0, 9999);
      pt.update = (dt, feet, ...a) => pt.__mediaUpdate(dt, A._parties === null ? away : feet, ...a);
    }
    // first-use hints (src/ui/hints.ts) are a new player's: this hunter has seen them all
    const hints = g.hud.hints;
    if (hints) for (const id of ['mount', 'move', 'interact', 'draw', 'fire', 'aim', 'reload', 'map', 'bow', 'dodge']) hints.done(id);
    // the fixed lens and the hunter's facing, applied after the rig and the avatar ran
    if (!g.actors.__mediaUpdate) {
      const up = g.actors.update.bind(g.actors);
      g.actors.__mediaUpdate = up;
      g.actors.update = (dt, camPos, feet) => { A.applyLens(); const r = up(dt, camPos, feet); A.hangOn(); return r; };
    }
    // A.clean(true), for the trailer: the attack tells the game draws on the ground (circles and lines in
    // src/world/creatures.ts, cones in src/game/tellfx.ts) stay hidden; the attacks themselves still run
    const cr = g.creatures;
    if (cr && !cr.__mediaUpdate) {
      cr.__mediaUpdate = cr.update.bind(cr);
      cr.update = (...a) => { const r = cr.__mediaUpdate(...a); if (A._clean && cr.tele) for (const m of cr.tele) m.visible = false; return r; };
    }
    // a fixed lens moves the game's camera off the hunter's shoulder, and the shot's crosshair ray starts
    // at the camera (rayStart in src/game/ballistics.ts): while a lens is held, the arsenal aims from
    // where the game's own rig put the camera this frame, so the shots fly where the hunter aims
    const ars = g.arsenal;
    if (!ars.__mediaUpdate) {
      ars.__mediaUpdate = ars.update.bind(ars);
      ars.update = (...a) => {
        const c = g.gfx.camera.position, rc = A._rigCam;
        if (!A._lens || !rc) return ars.__mediaUpdate(...a);
        const x = c.x, y = c.y, z = c.z;
        c.set(rc[0], rc[1], rc[2]);
        try { return ars.__mediaUpdate(...a); } finally { c.set(x, y, z); }
      };
    }
    // the avatar hides when the game's own camera comes close to her (rig.heroAlpha) or goes first
    // person; under a held lens that camera is not the one drawing, so she stays drawn unless the shot
    // is in first person (A._fpOk)
    const av = g.avatar;
    if (av && !av.__mediaUpdate) {
      // on the zip line the trolley is drawn after her and tips with the line's pitch, so her hands close on
      // air beside the bar: once both are placed (actors.update below), she is slid until her wrists meet it
      av.__mediaUpdate = av.update.bind(av);
      av.update = (...a) => {
        if (av.group.position.lengthSq()) { av.group.position.set(0, 0, 0); av.group.updateMatrixWorld(true); }
        return av.__mediaUpdate(...a);
      };
    }
    if (av && !av.__mediaHide) {
      av.__mediaHide = av.setHidden.bind(av);
      av.setHidden = (h) => av.__mediaHide(A._lens && !(A._fpOk && g.rig.fp > 0.55) ? false : h);
    }
    // posts and trunks between the game's camera and the hunter fade (src/game/occluders.ts ThinFade);
    // under a held lens nothing is cut, so no trunk in the frame turns to a ghost
    // a clean frame takes no blow: the hurt tint and its colour split stay off the picture
    const fx = g.gfx.fx;
    if (fx && !fx.__mediaClean) {
      fx.__mediaClean = true;
      for (const k of ['damage', 'chroma']) {
        let v = fx[k];
        Object.defineProperty(fx, k, { get: () => (A._clean ? 0 : v), set: (x) => { v = x; }, configurable: true });
      }
    }
    const tf = g.thinFade;
    if (tf && !tf.__mediaUpdate) {
      tf.__mediaUpdate = tf.update.bind(tf);
      tf.update = (cam, feet, mounted, see, talk) => tf.__mediaUpdate(cam, feet, mounted, A._lens ? 0 : see, talk);
    }
    g.panels.close();
    this.hideClutter();
    await M.frames(6);
    this.hideClutter();
  },

  /** p portrait touch, l landscape touch, d desktop mouse: the HUD reads #ui[data-layout] (src/ui/hud.ts) */
  layout(view) {
    this._view = view;
    const g = this.g;
    if (!g) return;
    g.input._isTouch = view !== 'd';
    g.hud.d.layout = view === 'p' ? 'portrait' : view === 'l' ? 'landscape' : 'desktop';
    g.hud.resize();
    g.gfx.resize();
  },

  weather(kind) { this._wx = kind; this.holdWeather(); },
  /** [seconds played (the dawn mist is gone at 150), rain, cloud, needles, soil] of each kind of weather */
  WX: { mist: [0, 0, 0.18, 0.68, 0.55], clear: [150, 0, 0, 0, 0.2], rain: [150, 1, 1, 1, 1], after: [150, 0, 0.18, 0.68, 0.9] },
  holdWeather() {
    const w = this.g.wx, [play, rain, cloud, needles, soil] = this.WX[this._wx] || this.WX.clear;
    w.play = play; w.rain = rain; w.cloud = cloud; w.needles = needles; w.soil = soil;
  },

  async settle() { await window.MEDIA.secs(0.3); },

  camera(hold, snap) {
    const rig = this.g.rig;
    if (hold.pos) { this._lens = hold; this._rigFov = null; return; }
    this._lens = null;
    this._rigFov = hold.fov ?? null;
    if (hold.yaw !== undefined) rig.yaw = hold.yaw;
    if (hold.pitch !== undefined) rig.pitch = hold.pitch;
    rig.distScale = hold.dist ?? 1;
  },
  cameraFree() { this._lens = null; this._rigFov = null; this.g.rig.distScale = 1; },

  /** the hunter's avatar (src/game/avatar.ts, __ph.avatar) */
  avatar() { return this.g.avatar || null; },

  /**
   * hold the hunter's facing: at rest the avatar keeps its animator's heading (src/chars/motion.ts,
   * forward is (sin yaw, cos yaw), so camera yaw y is animator yaw y + PI); set it before the frame runs
   */
  holdFace() {
    if (this._face === null) return;
    const av = this.avatar();
    if (av && av.anim) av.anim.yaw = this._face + Math.PI;
  },

  /** on the zip line, her hands on the trolley's bar (its middle is 2.05 m up the trolley, src/world/actors.ts) */
  hangOn() {
    const g = this.g, r = this._lens && g.director.ride;
    if (!r || r.kind !== 'zip') return;
    const t = g.actors.rides.find((o) => o.it.ref === r.id), b = g.avatar.person.bone;
    if (!t) return;
    t.obj.updateMatrixWorld(true);
    const V = g.THREE.Vector3, bar = t.obj.localToWorld(new V(0, 2.05, 0));
    const mid = new V().setFromMatrixPosition(b.handL.matrixWorld).add(new V().setFromMatrixPosition(b.handR.matrixWorld)).multiplyScalar(0.5);
    g.avatar.group.position.copy(bar.sub(mid)); g.avatar.group.position.y -= 0.065;
    g.avatar.group.updateMatrixWorld(true);
  },

  applyLens() {
    const g = this.g;
    const h = this._lens;
    if (!h) {
      // a rig hold may name its own fov (a per-view override); the rig set the game's own just before
      const c = g.gfx.camera;
      if (this._rigFov && c.fov !== this._rigFov) { c.fov = this._rigFov; c.updateProjectionMatrix(); }
      return;
    }
    const f = window.__media.frame, cam = g.gfx.camera;
    this._rigCam = [cam.position.x, cam.position.y, cam.position.z];
    const pos = typeof h.pos === 'function' ? h.pos(f) : h.pos;
    const at = typeof h.at === 'function' ? h.at(f) : h.at;
    cam.position.set(pos[0], pos[1], pos[2]);
    cam.lookAt(at[0], at[1], at[2]);
    const fov = (typeof h.fov === 'function' ? h.fov(f) : h.fov) ?? (this._view === 'p' ? 72 : 55);
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  },

  pre(frame) {
    const g = this.g;
    if (!g) return;
    this.holdFace();
    if (!this._shake) { g.rig.trauma = 0; g.rig.kickP = 0; g.rig.kickY = 0; g.rig.kickVP = 0; g.rig.kickVY = 0; }
    if (this._god) {
      const P = g.game.player; if (P.hp < P.maxHp * 0.5) P.hp = P.maxHp * 0.85;
      // a boss's one blow kills outright from 85%, and a dead hunter is frozen in the air pose: a clean shot takes none
      if (this._clean) P.invuln = 1;
    }
    const t = this._track;
    if (t) {
      if (t.state === 'dying' || t.hp <= 0) this._track = null;
      else { const h = t.def.height * (t.scale / (t.def.scale ?? 1)); this.aimAt(t.pos.x, t.pos.y + h * (this._trackAt ?? 0.6), t.pos.z); }
    }
  },
  /** keep the hunter's aim on enemy e (at `at` of its height) every frame; null stops */
  track(e, at = 0.6) { this._track = e; this._trackAt = at; },

  god(on = true) { this._god = on; },

  /**
   * the trailer's clean world: no attack tells on the ground (creatures.ts circles and lines, and the
   * cones of src/game/tellfx.ts, found by their uArc uniform). Foe bars, names and damage numbers are
   * DOM (src/ui/hud.ts), never in a recorded frame.
   */
  clean(on = true) {
    this._clean = on;
    this.g.gfx.scene.traverse((o) => { const u = o.material && o.material.uniforms; if (u && u.uArc) o.material.visible = !on; });
  },
  /** the fight seen over the shoulder (Settings, Fight view): the hunter's own body holds and fires the weapon */
  tp(on = true) { this.g.game.settings.fightView = on ? 'tp' : 'fp'; },

  /** ground height at (x, z) on the forest floor */
  ground(x, z) { return this.g.groundHeight(x, z); },

  /** a named place's position (src/world/locs.ts, corrected by the built world) */
  at(id) { const p = this.g.director.resolve(id); return p ? { x: p.x, y: p.y, z: p.z } : null; },

  /**
   * the hunter at (x, z) facing yaw (camera convention), on the forest floor
   * unless y is given (then the floor found under y, for decks and halls)
   */
  place(x, z, yaw = 0, y = null) {
    const g = this.g;
    let fy;
    if (y === null) fy = this.ground(x, z);
    else fy = g.world.floorY(x, y + 1, z) ?? y;
    g.player.teleport(x, fy + 0.15, z);
    g.player.velocity && g.player.velocity.set(0, 0, 0);
    g.rig.yaw = yaw;
    g.rig.pitch = 0.06;
    g.rig.snap(g.player.body.position);
    this._face = yaw;
  },
  /**
   * the hunter near named place `id`, `d` metres out along (dx, dz) from it (or less, where the
   * floor runs out: decks and halls), facing the place; returns [x, y, z] of the spot
   */
  placeNear(id, dx, dz, d = 8) {
    const g = this.g, p = this.at(id), l = Math.hypot(dx, dz) || 1;
    for (const k of [1, 0.75, 0.5, 0.3, 0.15, 0]) {
      const x = p.x + (dx / l) * d * k, z = p.z + (dz / l) * d * k;
      const fy = g.world.floorY(x, p.y + 2, z);
      if (k > 0 && (fy === null || Math.abs(fy - p.y) > 3.5)) continue;
      this.place(x, z, Math.atan2(-(p.x - x), -(p.z - z)) || 0, fy ?? p.y);
      return [x, fy ?? p.y, z];
    }
  },
  /** let the avatar turn on its own again (walking, aiming) */
  unface() { this._face = null; },

  /** the level an enemy normally has: the low end of its band, or opts.level */
  spawn(kind, x, z, opts = {}) {
    const g = this.g, sim = g.sim, f = g.player.body.position;
    const onTerrain = Math.abs(f.y - this.ground(f.x, f.z)) < 2.5;
    const y = opts.y ?? (onTerrain ? this.ground(x, z) : f.y);
    const pos = { x, y, z };
    let e;
    if (kind.startsWith('el_')) { const d = sim.eliteDefs[kind]; e = sim.spawn(d.base, pos, opts.level ?? d.level, { elite: kind, aggro: opts.aggro }); }
    else if (kind.startsWith('bs_')) { const d = sim.bossDefs[kind]; e = sim.spawn(d.base, pos, opts.level ?? d.level, { boss: kind, aggro: opts.aggro }); }
    else e = sim.spawn(kind, pos, opts.level ?? sim.defs[kind].levels[1], { rare: opts.rare, aggro: opts.aggro });
    if (e && opts.yaw !== undefined) { e.yaw = opts.yaw; e.faceYaw = opts.yaw; }
    return e;
  },

  clear() {
    const sim = this.g.sim;
    for (const e of [...sim.enemies]) sim.despawn(e.id);
  },

  /** bag, quests, map, gear, hunt (the board) or vendor (arg: the npc id) */
  openPanel(name, arg) { this.g.panels.show(name, arg); },
  closePanels() { this.g.panels.close(); },

  hideClutter() {
    const h = this.g.hud;
    h.bannerQ.length = 0;
    h.bannerT = 0;
    if (h.banner) h.banner.classList.remove('go');
    if (h.feed) h.feed.innerHTML = '';
    // the staging's own rewards wait in the toast queue and would come out one by one through a clip
    if (h.toasts) { h.toasts.length = 0; h.toastCur = null; h.toastT = 0; }
  },

  // ----------------------------------------------------------- the thumbs

  /** hold the move stick (mx strafe, my forward, -1..1, relative to the camera) and buttons; null lets go */
  stick(s) {
    const d = this.g.dbg;
    d.mx = s?.mx ?? 0; d.my = s?.my ?? 0; d.sprint = !!s?.sprint; d.fire = !!s?.fire; d.aim = !!s?.aim; d.crouch = !!s?.crouch;
    if (s && (s.mx || s.my)) this._face = null;
  },
  /** draw a weapon (first person) or holster (null) */
  draw(w) {
    const g = this.g;
    if (w) { g.game.player.unlockWeapon(w); g.arsenal.give(w); this._face = null; }
    g.arsenal.equip(w);
  },
  /** start ride `id` (src/game/data/rides.ts) through the director, `at` of the way along (0..1) */
  ride(id, at = 0) {
    const g = this.g, D = g.director, s = D.rides.get(id);
    g.arsenal.equip(null);
    this._face = null;
    D.startRide(s);
    if (at) D.sampleRide(s, at * s.path.dur);
    const p = D.ride.pos;
    g.player.teleport(p.x, p.y, p.z);
    g.rig.yaw = D.ride.yaw;
    g.rig.snap(g.player.body.position);
    return s;
  },
  /**
   * put the hunter in the saddle of mount `id` (horse, elk or ram: src/game/data/mounts.ts) where she
   * stands, facing yaw, the way a saved game resumes a ride (Stable.resume in src/game/stable.ts)
   */
  mountUp(id = 'horse', yaw = this.g.rig.yaw) {
    const g = this.g, f = g.player.body.position;
    g.arsenal.equip(null);
    g.game.mounts.add(id);
    g.stable.resume({ id, aboard: true, x: f.x, y: f.y, z: f.z, yaw });
    this._face = null;
    g.rig.yaw = yaw;
    g.rig.snap(f);
  },
  /** a lodge hunter's call in the hunters' chat (src/game/life/chat.ts): a sighting, or `text` from the nearest hunter */
  hunterCall(text) {
    const ch = this.g.life && this.g.life.chat;
    if (!ch) return false;
    this._chatOn = true;
    if (!text && ch.callSighting(true)) return true;
    const h = ch.nearest();
    if (!h) return false;
    ch.say(h, text || 'Wolves at Greyjaw Den, south-west of you. Three of them.', ['mark', 'thanks']);
    return true;
  },
  /** look from the hunter's eye at a world point (first person aim) */
  aimAt(x, y, z) {
    const g = this.g, c = g.player.body.position;
    const dx = x - c.x, dy = y - (c.y + 1.62), dz = z - c.z;
    g.rig.yaw = Math.atan2(-dx, -dz);
    g.rig.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  },

  // ----------------------------------------------------------- story state

  MAIN: ['mq1_tracks', 'mq2_tanner', 'mq3_barrow', 'mq4_lookout', 'mq5_seal', 'mq6_forge', 'mq7_silverbough', 'mq8_seed', 'mq9_king'],
  /** finish one quest outright through the game's QuestLog (as ?skip does) */
  finish(id) {
    const q = this.g.game.quests;
    if (q.status(id) !== 'active' && q.status(id) !== 'done') q.start(id, true);
    for (let n = 0; n < 200 && q.status(id) === 'active'; n++) for (let i = 0; i < 8; i++) q.completeObjective(id, i);
  },
  /**
   * Bring the main quest up to `id` (started, at its first step), finishing
   * every main quest before it, then raise the level to at least `level`.
   */
  progress(id, level = 0) {
    const g = this.g, q = g.game.quests;
    for (const m of this.MAIN) {
      if (m === id) { if (q.status(m) !== 'active') q.start(m, true); break; }
      this.finish(m);
    }
    const P = g.game.player;
    while (P.level < level) P.addXp(P.xpNext, 'story');
    P.hp = P.maxHp;
    g.hud.talking && g.hud.say && (g.hud.lines = []);
    this.quiet();
  },
  /** main or side quest step 'quest:step' made the active one: the quest started and its earlier steps finished */
  toStep(ref, level = 0) {
    const [id, step] = ref.split(':'), q = this.g.game.quests;
    if (this.MAIN.includes(id)) this.progress(id, level);
    else if (q.status(id) !== 'active') q.start(id, true);
    for (let n = 0; n < 60 && step && !q.isStepActive(ref) && q.status(id) === 'active'; n++) {
      const at = q.stepIndex(id);
      for (let i = 0; i < 8 && q.stepIndex(id) === at; i++) q.completeObjective(id, i);
    }
    this.quiet();
    return q.isStepActive(ref);
  },
  /** the field view (key U, src/main.ts): weapon away, controls off, the lens at the hunter's eye */
  watchForest(on = true) {
    const ui = document.getElementById('ui');
    if (on) { this.g.arsenal.equip(null); ui.setAttribute('data-watching', ''); } else ui.removeAttribute('data-watching');
  },
  /** a journal page: 'sketches' (with the step a plate opens on), 'careers', 'trophies' or 'deeds' (src/ui/panels.ts) */
  journalPage(page, sketch) {
    const p = this.g.panels;
    p.show('quests');
    p.homePage = page; p.sketch = sketch || ''; p.book = false; p.selSet = null; p.selQuest = null; p.qDetail = true;
    p.show('quests');
  },
  /** an expedition under way (src/game/expeditions.ts): tracker, guide or keeper, trail 0 or 1, at stop `step` */
  expedition(id, variant, step = 0) {
    const e = this.g.game.expeditions;
    if (e.run) e.cancel();
    e.start(id, variant);
    if (step) e.set({ id, variant, step, clean: true });
    this.hideClutter();
  },
  /** boss e starts attack `id` now (src/game/ai/sim.ts), so its tell and its counter prop show */
  attack(e, id) {
    const i = e.def.attacks.findIndex((a) => a.id === id);
    if (i < 0) throw new Error('no attack ' + id + ' on ' + e.def.id);
    this.g.sim.startAttack(e, i);
  },
  /** close any conversation the script left open and drop its lines */
  quiet() {
    const h = this.g.hud;
    if (h.lines && h.lines.length) { h.lines = []; h.lineI = 0; }
    h.talking = false; h.modal = false;
    if (h.talk) h.talk.classList.add('hide');
    if (h.catcher) h.catcher.classList.add('hide');
    if (h.sub) h.sub.classList.add('hide');
    this.g.input.uiMode = false;
    this.hideClutter();
  },

  async afterSetup(item, view, M) {
    if (!item.keep) this.hideClutter();
    if (item.hud === false) this.trailer.hud(false);
  },

  // ============================================================== trailer
  trailer: {
    canvas() { return document.getElementById('game'); },
    hud(on) {
      const ui = document.getElementById('ui');
      if (ui) ui.style.visibility = on ? '' : 'hidden';
    },
    reset() {
      const A = window.MEDIA_ADAPTER;
      A._lens = null;
      if (window.__ph) A.stick(null);
    },
    // the title screen's own lockup (index.html #title): gold small caps, the serif name, the gold rule
    // with its diamond, the italic line; no white flash (it reads as a flat white frame in a cut)
    card: {
      title: 'PINE HOLLOW', sub: 'A boreal forest with a city in its crowns', end: 'A forest of three realms', flash: false,
      html: async () => '<div class="tc-small">A forest of three realms</div><div class="tc-title">Pine Hollow</div><div class="tc-rule"></div>',
      css: " .tcard{gap:0;background:radial-gradient(64% 50% at 50% 50%,rgba(5,8,6,.7),rgba(5,8,6,.25) 70%,rgba(5,8,6,0) 100%)}"
        + " .tcard .tc-small{font:600 clamp(12px,1.25vw,24px)/1 -apple-system,'Segoe UI',Roboto,sans-serif;letter-spacing:.5em;text-indent:.5em;text-transform:uppercase;color:#e6c374;text-shadow:0 1px 10px #000d;animation:tc-fade .8s .1s both}"
        + " .tcard .tc-title{margin:2.2vh 0 2vh;font:500 clamp(48px,8.4vw,164px)/1 'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif;letter-spacing:.1em;text-indent:.1em;color:#f6ecd2;text-shadow:0 2px 30px #000c,0 0 60px rgba(255,200,120,.2);animation:tc-in .7s cubic-bezier(.2,1.2,.4,1) both}"
        + " .tcard .tc-rule{width:min(44vw,840px);height:2px;background:linear-gradient(90deg,transparent,#d9b462,transparent);position:relative;animation:tc-fade .8s .3s both}"
        + " .tcard .tc-rule::after{content:'';position:absolute;left:50%;top:-5px;width:11px;height:11px;background:#d9b462;transform:translateX(-50%) rotate(45deg)}"
        + " .tcard .tc-sub{margin-top:2.6vh;font:italic 500 clamp(18px,2vw,38px)/1.3 'Iowan Old Style','Palatino Linotype',Palatino,Georgia,serif;letter-spacing:.04em;text-transform:none;color:#f1e8d2;text-shadow:0 1px 3px #000,0 2px 16px #000c;animation:tc-fade .8s .45s both}"
        + " .tcard .tc-end{display:none}",
    },
    async cardScene(M, A) {
      A.weather('clear');
      A.clear();
      // Silverbough over the plaza, its ring deck and rope bridges: the city in the crowns the line names
      const p = A.at('plaza');
      A.place(p.x, p.z + 4, 0, p.y);
      const t0 = window.__media.frame;
      const a = [p.x - 58, p.y + 20, p.z + 36], b = [p.x - 50, p.y + 17, p.z + 30];
      M.cam({ pos: (f) => { const k = Math.min(1, (f - t0) / 360); return a.map((v, i) => v + (b[i] - v) * k); }, at: [p.x + 7, p.y + 8, p.z + 11], fov: 52 });
      await M.secs(0.5);
    },
  },
};
