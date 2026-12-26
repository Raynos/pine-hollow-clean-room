import { Fieldwork } from './world/fieldwork';
import { Weather } from './world/weather';
import { Crossing } from './world/crossing';
import { Throughfall, BootTrail } from './world/rainfall';
import { disturbWater } from './world/ripples';
import { Stillwater } from './world/stillwater';
import { RUN_TIME, restored, shoreCues, trackingRoot, visitAt, type Visit } from './game/stillwater';
import { firstThreshold, rootApproach } from './game/thresholds';
import * as THREE from 'three';
import { Gfx, shared, setMaxAnisotropy } from './core/gfx';
import { Physics } from './core/physics';
import { Input } from './core/input';
import { World } from './world/world';
import { WorldWorks } from './world/works';
import { groundHeight, groundNormal, waterLevel } from './world/layout';
import { stepOff } from './game/landing'; // lane N hook
import { CrownField } from './world/crowns'; // lane N hook
import { trees } from './world/layout'; // lane N hook
import { loc } from './world/locs';
import { PlayerController } from './game/controller';
import { CameraRig } from './game/rig';
import { Stage, TALK_SHOT } from './game/stage'; // lane R: ride shots, talk framing, the leaves' sight line
import { Avatar, floorProbe } from './game/avatar';
import { HunterZoo } from './game/hunterzoo';
import { LIFE_LOOKS, NPC_LOOKS, varyLook } from './chars/person';
import { audio } from './audio/audio';
import { speech } from './audio/speech';
import { riding, setHoofWater } from './audio/riding';
import { body as bodyAudio, footSurfaceOf, footstepOf, landing } from './audio/body';
import { Fx } from './fx/fx';
import { Arsenal } from './game/arsenal';
import { WEAPONS, WEAPON_ORDER } from './game/data/weapons';
import type { Realm, WeaponId, Archetype } from './game/types';
import { Save } from './game/save';
import { Game } from './game/game';
import { EnemySim } from './game/ai/sim';
import type { Enemy } from './game/ai/types';
import { Creatures } from './world/creatures';
import { hitDamage, weaponDamage } from './game/combat';
import { Fight } from './game/fight';
import { keepAim } from './game/aimassist';
import { FightHud } from './ui/fighthud';
import { TellFx } from './game/tellfx';
import { bus } from './game/events';
import { locPos } from './world/locs';
import { buildRig, viewRig, type RigInst, type Pose } from './world/rigs';
import { buildMount } from './world/beasts';
import { Hud, type Layout, type Marker } from './ui/hud';
import { ELITES, ENEMIES, MAIN_QUEST_ORDER, NPCS, QUESTS, ZONES } from './game/data';
import { calmRule } from './game/ai/calm';
import { showEnding } from './ui/ending';
import { DeathNote } from './ui/deathnote';
import { realmAt, placeName, Director, RESPAWN_DELAY, RESPAWN_GRACE } from './game/director';
import { Actors, propRing } from './world/actors';
import { ANCHORS } from './world/kit';
import { DOORS, RIDE_PATHS, addDoor, door, type Door } from './world/doors';
import { nearestHinge, toggleHinge, updateHinges, isShut } from './world/hinges';
import { HERE, doorOf, roomAt } from './world/plan';
import { DEEP_LIFT_PATH, MINE_DOORS, minesMap, minesPlainMap } from './world/mineplan';
import { CART_PATH } from './world/minerail';
import {prefetchCaveAssets} from './world/caveasset';
import { HEART_DOORS, heartMap, heartMapProject } from './world/heartwood';
import { CANOPY_ZIPS, LIFT_PATH, canopyMap } from './world/canopy';
import { sheet } from './ui/mapview';
import { LAYERS, setBankSolid } from './ui/atlas';
import { walkProbe } from './game/life/walkprobe';
import { registerMapLayer } from './ui/panels';
import { RealmEnv } from './world/realmenv';
import { riverDistance } from './world/layout';
import { Panels } from './ui/panels';
import { MountCombat } from './game/mountcombat';
import { Stable } from './game/stable';
import { TriggerLatch } from './game/trigger';
import { fog, fogLoad, fogSave, setLinks, NAV, type MapLink, type LinkKind } from './ui/atlas';
import { allLocs } from './world/locs';
import { RIDE_BY_ID } from './game/data/rides';
import { Life } from './game/life/life';
import { HobbyView } from './game/hobby/view';   // lane V: gathering, benches, caches, puzzles
import { HomeView } from './game/home/view';   // lane Y: the lodge as a home (stash, bed, trophy wall)
import { mineRoutes } from './world/mines';
import { canopyRoutes } from './world/canopy';
import { heartRoutes } from './world/heartwood';
import { ThinFade } from './game/occluders';
import { Unstuck, isOpen, nearestOpen, stampAt, type Freed, type Ground, type Spot } from './game/unstuck';

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const q0 = new URLSearchParams(location.search);
  const titleEl = document.getElementById('title');
  // ?attract=<seconds> holds the title's camera at that moment with the title hidden: how the loading screen's backdrop is shot
  const attractAt = q0.get('attract');
  let attract = !!titleEl && ([...q0.keys()].length === 0 || attractAt !== null);
  if (attractAt !== null && titleEl) titleEl.style.display = 'none';
  if (!attract) titleEl?.remove();
  const saved = q0.has('new') ? null : Save.peek();
  const entryRealm=saved?.at ? realmAt(saved.at.x,saved.at.y+1,saved.at.z) : saved?.safeLoc && loc(saved.safeLoc)?.realm;
  if(entryRealm==='mines')prefetchCaveAssets(['mines','minesLight','heartCrown','heartLight']);
  else if(entryRealm==='heartwood')prefetchCaveAssets(['heartwood','heartLight']);
  const startingPhysics=Physics.create();
  const gfx = new Gfx(canvas);
  setMaxAnisotropy(Math.min(8, gfx.renderer.capabilities.getMaxAnisotropy()));
  const bootT = performance.now();
  const physics = await startingPhysics;
  const world = new World(gfx, physics);
  setBankSolid(walkProbe(physics).solid);
  { const L = ((globalThis as unknown as { __load?: Record<string, number> }).__load ??= {}); L.boot = Math.round(bootT); L.world = Math.round(performance.now() - bootT); }
  (globalThis as unknown as { __stage?: (n: string) => void }).__stage?.('start');
  const initial = new Set<Realm>();
  if (saved?.at) initial.add(realmAt(saved.at.x,saved.at.y+1,saved.at.z));
  if (saved?.safeLoc) initial.add(loc(saved.safeLoc)?.realm ?? 'forest');
  if (saved?.journey?.ride) initial.add(loc(RIDE_BY_ID[saved.journey.ride.id]?.from)?.realm ?? 'forest');
  const inspection = [...q0.keys()].some(k => !['new','go','ui','tier','continue'].includes(k));
  await world.build(inspection ? undefined : initial,!inspection&&entryRealm==='mines'&&!!saved?.at&&!saved.journey?.ride);
  (globalThis as unknown as { __load: Record<string, number> }).__load.built = Math.round(performance.now());

  const input = new Input(canvas);
  input.onAnyInput = () => audio.unlock();
  const player = new PlayerController(physics, waterLevel);
  player.surfaceTagHook = (t) => footSurfaceOf(world.surfaceOf(t)); // footsteps by what is underfoot
  const rig = new CameraRig(gfx.camera, physics);
  rig.crowns = new CrownField(trees()); // lane N hook: the lens keeps out of the boughs
  const stage = new Stage(rig, shared.uSight); let talkFace: number | null = null;
  const thinFade = new ThinFade(physics.uprights, shared);   // lane W: posts and trunks between the lens and the hunter fade
  const q = new URLSearchParams(location.search);
  // the avatar's feet read the floor under them: the terrain with its slope, or whatever deck or step the physics finds
  // the turntable can wear anyone's look: ?zoo=hunter&zl=<a trade in NPC_LOOKS or a lodge hunter>&zs=<seed>
  const zl = q.get('zoo') === 'hunter' ? q.get('zl') : null, zlN = zl ? NPC_LOOKS[zl] : undefined, zlL = zl ? zlN?.look ?? LIFE_LOOKS[zl] : undefined;
  const avatar = new Avatar({ ...(zlL ? { look: q.has('zs') ? varyLook(zlL, Number(q.get('zs'))) : zlL, cloak: zlN ? zlN.cloak : true, scale: zlN?.scale } : {}), phone: gfx.quality.phone || q.get('lod') === 'phone', ground: floorProbe((x, y, z) => world.floorY(x, y - 0.9, z), groundHeight, groundNormal) });   // lane W: no floor in reach under the ground is not the surface
  gfx.scene.add(avatar.group);
  // debug: ?cam=x,y,z,yaw,pitch = fixed camera; ?at=x,z,yaw = spawn point
  let free = q.has('cam') ? q.get('cam')!.split(',').map(Number) : null;
  // debug: ?look=tx,tz,dist,azimuth,height[,targetHeight] = camera orbiting a ground point
  if (q.has('look')) { const [tx, tz, dist, az, hh, th] = q.get('look')!.split(',').map(Number); const cx = tx + Math.sin(az) * dist, cz = tz + Math.cos(az) * dist; const cy = Math.max(groundHeight(cx, cz), waterLevel(cx, cz)) + hh; const ty = groundHeight(tx, tz) + (th ?? 1.5); free = [cx, cy, cz, Math.atan2(cx - tx, cz - tz), Math.atan2(ty - cy, dist)]; }
  const start = loc('start')!;
  const at = q.has('at') ? q.get('at')!.split(',').map(Number) : [start.pos.x, start.pos.z, 0];
  player.teleport(at[0], groundHeight(at[0], at[1]) + 0.1, at[1]);
  rig.yaw = at[2] ?? 0;
  const fx = new Fx();
  gfx.scene.add(fx.group);
  const game = new Game({});
  const arsenal = new Arsenal(gfx, physics, rig, fx, WEAPONS, t => world.surfaceOf(t), game.player.ammo);
  arsenal.drawnMuzzle = (o) => avatar.muzzle(o);   // over the shoulder the tracer leaves the hunter's drawn gun
  arsenal.waterY = (x, z) => world.waterY(x, z);   // a shot into a river or a pond strikes its surface (fx.impact 'water')
  game.charts = { save: fogSave, load: fogLoad };   // the maps' fog of discovery rides in the save
  // docs/SAVES.md: the save writes only open ground, stamped with the world round it; a load trusts a
  // saved place (the hunter's, the mount's) only while that world is unchanged (src/game/unstuck.ts)
  const ground: Ground = { physics, height: groundHeight, water: (x, y, z) => (y > -15 ? waterLevel(x, z) : -Infinity) };   // the river has no water in the mines
  game.grounds = { open: (x, y, z) => isOpen(ground, x, y, z), stamp: (x, y, z) => stampAt(ground, x, y, z), ready: (x, y, z) => world.readyAt(realmAt(x, y + 1, z), y) };
  const unstuck = new Unstuck(ground);
  // docs/SAVES.md: every teleport goes through open ground (a respawn, a ride's end, a door, Continue, a
  // dismount, a rescue): put in a solid, the hunter stands on the nearest open ground they can reach
  const placeHunter = (x: number, y: number, z: number, lift = 0.05): Spot => {
    const s = unstuck.settle({ x, y, z }) ?? { x, y, z };
    player.teleport(s.x, s.y + lift, s.z);
    unstuck.reset(s);
    return s;
  };
  // a fresh profile on the title writes nothing until the player begins (so it offers New Journey only)
  if (q.has('new') || !game.continueGame()) { game.quiet = attract; game.newGame(!attract); }
  if (q.has('all')) for (const w of WEAPON_ORDER) game.player.unlockWeapon(w);
  // ?skip=mq1_tracks,mq2_tanner : finish quests outright (testing)
  for (const id of (q.get('skip') ?? '').split(',').filter(Boolean)) { const qs = game.quests; if (qs.status(id) !== 'active') qs.start(id, true); for (let n = 0; n < 200 && qs.status(id) === 'active'; n++) for (let i = 0; i < 8; i++) qs.completeObjective(id, i); }
  if (q.has('lvl')) while (game.player.level < Number(q.get('lvl'))) game.player.addXp(game.player.xpNext, 'debug');
  const works = new WorldWorks(world, game, audio);
  for (const w of WEAPON_ORDER) if (game.player.owned.has(w)) arsenal.give(w);
  bus.on('weaponUnlocked', ({ weapon }) => { arsenal.give(weapon); arsenal.warm(); });
  arsenal.equip((game.journey ? game.journey.weapon : game.player.activeWeapon) as WeaponId | null);
  arsenal.warm(WEAPON_ORDER);
  const stable = new Stable(world, player, gfx.scene, game, q.has('all'));
  let mount = stable.current;
  setHoofWater((x, y, z) => mount.def.realm === 'forest' && world.waterY(x, z) > y + 0.05);
  const mountedCombat = new MountCombat(() => mount);
  bus.on('playerHurt', ({ amount }) => mountedCombat.hurt(amount, game.player.maxHp));
  const sim = new EnemySim(world);
  const creatures = new Creatures(sim, fx);
  creatures.cam = gfx.camera.position;
  gfx.scene.add(creatures.group);
  const pt = { x: 0, y: 0, z: 0 };
  const tellfx = new TellFx(gfx.scene, sim.cones);   // cone tells (game/tellfx.ts)
  const fight = new Fight(bus, sim, () => arsenal.current, () => arsenal.nearShot);
  let blockedAt = -1;
  arsenal.onBlocked = () => {
    latch.cancel();
    if (sim.time-blockedAt<1) return;
    blockedAt=sim.time; bus.emit('toast',{text:'Muzzle blocked · Step clear of cover',kind:'warn'});
  };
  arsenal.targets = {
    raycast: (ox, oy, oz, dx, dy, dz, max, r) => sim.raycast(ox, oy, oz, dx, dy, dz, max, r),
    damage: (enemy, def, dist, part, point, dir, mult) => {
      const e = enemy as Enemy; const crit = part === 'weak';
      const amount = hitDamage(def, game.player.level, dist, part, e.def, game.player.bonuses) * mult * game.hobby.damageMult(def.id);
      sim.damage(e, amount, { weapon: def.id, crit, part, point, dir, stagger: def.stagger });
      return e.hp <= 0;
    },
    splash: (x, y, z, radius, def, mult, dir) => {
      const list = sim.query(x, y, z, radius, []);
      for (const e of list) { pt.x = e.pos.x; pt.y = e.pos.y + e.def.height * 0.5; pt.z = e.pos.z; const d = Math.hypot(e.pos.x - x, e.pos.z - z); sim.damage(e, weaponDamage(def, game.player.level, 0, false, game.player.bonuses) * mult * game.hobby.damageMult(def.id) * (1 - 0.5 * Math.min(1, d / radius)), { weapon: def.id, crit: false, part: 'body', point: pt, dir, stagger: 1 }); }
      return list.length;
    },
    nearMiss: (ox, oy, oz, dx, dy, dz, len, flown) => fight.nearMiss(ox, oy, oz, dx, dy, dz, len, flown),
    aimTargets: () => fight.aimTargets(),
  };
  let hurtFx = 0;
  const director = new Director({ game, sim, world });
  director.onPlayerHit = (dealt) => { if (dealt > 0) { hurtFx = Math.min(1, hurtFx + 0.35 + dealt / game.player.maxHp * 2); rig.shake(0.35 + dealt / game.player.maxHp * 1.5); audio.play('hurt', { volume: 0.8 }); } };
  director.onRespawn = (p) => { placeHunter(p.x, p.y, p.z, 0.2); { const lk = director.respawnLook; if (director.respawnLoc) { rig.yaw = Math.atan2(-(lk.x - p.x), -(lk.z - p.z)); rig.pitch = 0; } } rig.snap(player.body.position); gfx.fx.saturation = 1; audio.play('respawn'); };
  director.onRideEnd = (id, p0) => {
    // step off onto solid ground: the car itself is not a floor
    // lane N hook: on the floor there, not up to a metre over it, and on dry ground, never in the river
    // lane U: no cut of the camera here: it eases from the ride's end to where she steps off (rig.ts lag)
    const p = stepOff(world, p0.x, p0.y, p0.z, director.rideDest(id)); placeHunter(p.x, p.y, p.z); audio.stopLoop('ride'); audio.play(id.startsWith('cart') ? 'cart_brake' : id.includes('lift') ? 'lift_stop' : 'land_soft'); };
  for (const id in ANCHORS) { const a = ANCHORS[id]; director.place(id, a.x, a.ground ? groundHeight(a.x, a.z) : a.y, a.z); }
  // the far side of every threshold, and the rides and maps of the other realms
  const INSIDE: Record<string, [string, string]> = {
    gate_inside: ['gate_outside', 'Leave by Brakkenhold Gate'], maw_inside: ['maw_outside', 'Climb out of the Maw'], root_inside: ['root_outside', 'Leave the Heartpine'],
    crown_inside: ['crowngate_outside', 'Step out onto the Crown Gate'], sapA_low: ['sapA_high', 'Ride the sap up'], sapA_high: ['sapA_low', 'Ride the sap down'], chamber_up: ['crown_inside', 'Ride the waking sap up to the Upper Rings'], sapB_low: ['sapB_high', 'Ride the sap to the crown'], sapB_high: ['sapB_low', 'Ride the sap down'],
  };
  for (const d of [...MINE_DOORS, ...HEART_DOORS]) { const m = INSIDE[d.id]; if (m) addDoor({ id: d.id, x: d.pos[0], y: d.pos[1], z: d.pos[2], yaw: d.yaw, r: 3.2, label: m[1], to: m[0], ...(d.id === 'chamber_up' ? { lock: 'heart_cradle', lockedLabel: 'The sap here is still. Plant the heart-seed first' } : {}) }); }
  { const g = director.resolve('crowngate'); if (g && !door('crowngate_outside')) addDoor({ id: 'crowngate_outside', x: g.x, y: g.y, z: g.z, yaw: Math.atan2(g.x, g.z), r: 3.4, label: 'Enter the Heartpine', to: 'crown_inside' }); }
  RIDE_PATHS.cart_glimmer = CART_PATH; RIDE_PATHS.deep_lift = DEEP_LIFT_PATH; if (LIFT_PATH.length > 1) RIDE_PATHS.whisper_lift = LIFT_PATH;
  for (const z of CANOPY_ZIPS) RIDE_PATHS[z.id] = z.pts;
  for (const id in RIDE_PATHS) { try { director.setRidePath(id, RIDE_PATHS[id].map(([x, y, z]) => ({ x, y, z }))); } catch { /* a cable with no ride of its own */ } }
  const full = { minX: -250, minZ: -250, maxX: 250, maxZ: 250 };
  registerMapLayer('mines', minesMap, full, undefined, minesPlainMap); registerMapLayer('canopy', canopyMap, full); registerMapLayer('heartwood', heartMap, { minX: -40, minZ: -40, maxX: 40, maxZ: 40 }, heartMapProject);
  // doors: use-to-travel thresholds between realms
  let nearDoor: Door | null = null; let going: { to: Door; t: number; done: boolean; warming?: boolean } | null = null;
  const doorOpen = (d: Door) => { if (!d.lock || d.lock === 'gate_lock' && game.expeditions.minePass) return true; let any = false; for (const it of director.interactables) if (it.ref === d.lock) { any = true; if (!it.spent) return false; } return any; };
  // Continue: back on the safe ground the hunter saved on, or at the settlement they last checked in at (Director.resumePoint), never the new-game spawn; debug URLs keep their own spawn
  // the place written is open ground only: where the hunter stands when it is, else the last safe spot (src/game/unstuck.ts)
  game.where = () => {
    if (attract || game.player.dead || director.ride || going) return null;
    const p = player.body.position;
    // (never a spot the hunter is going nowhere on: a trap no test sees is open ground to every test)
    if (!unstuck.suspect && isOpen(ground, p.x, p.y, p.z)) return { x: p.x, y: p.y, z: p.z, yaw: rig.yaw };
    const l = unstuck.lastSafe; return l ? { x: l.x, y: l.y, z: l.z, yaw: rig.yaw } : null;
  };
  if ([...q.keys()].every((k) => k === 'go' || k === 'ui' || k === 'tier' || k === 'continue')) {
    const r = director.resumePoint(game.resumeAt, (x, y, z) => nearestOpen(ground, x, y, z));
    // the settlement's spot too is stood on open ground (a remaster can set a table on it)
    const o = placeHunter(r.x, r.y, r.z, 0.1); at[0] = o.x; at[1] = o.z; rig.yaw = at[2] = r.yaw; rig.pitch = 0; rig.snap(player.body.position); sim.grace(RESPAWN_GRACE);
  }
  // a saved mount in a realm not built yet (the horse on the surface, on a deep Continue) waits for it:
  // judged then (its world unchanged, open ground) and set down, and kept in every save till then
  let mountLater: NonNullable<typeof game.journey>['mount'] | null = null;
  const resumeMount = (m: NonNullable<typeof game.journey>['mount'] & object) => {
    if (!game.grounds?.ready?.(m.x, m.y, m.z)) { mountLater = m; return; }
    mountLater = null;
    if (!game.mountPlaceOk(m)) return;
    stable.resume(m);
    mount = stable.current;
  };
  const resumeTravel = () => {
    const saved = game.journey;
    if (saved?.ride && director.resumeRide(saved.ride.id, saved.ride.seconds)) {
      const p = director.ride!.pos;
      player.teleport(p.x,p.y,p.z);
    }
    // A parked animal and a scripted ride can coexist in the same save.
    if (saved?.mount && (!director.ride || !saved.mount.aboard)) resumeMount(saved.mount);
  };
  if (!attract) resumeTravel();
  game.liveJourney = () => {
    const r = director.ride;
    return { weapon: arsenal.current,
      ride: r ? { id: r.id, seconds: r.t } : undefined,
      mount: mountLater ? { ...mountLater } : !game.player.dead && mount.state !== 'stabled' && game.mounts.has(mount.def.id)
        ? { id: mount.def.id, aboard: mount.aboard, x: mount.position.x,
          y: mount.position.y, z: mount.position.z, yaw: mount.yaw, world: stampAt(ground, mount.position.x, mount.position.y, mount.position.z) } : undefined };
  };
  if (attract) game.quiet = true;
  const env = new RealmEnv(gfx);
  env.surface = [world.terrain.group, world.forest.group, world.heart.group, world.scatter.group, world.atmos.group, world.sky.mesh, ...gfx.scene.children.filter((c) => /^(sites|water|canopy)/.test(c.name))];
  const named = (n: string) => gfx.scene.children.filter((c) => c.name === n);
  env.only = { mines: named('mines'), heartwood: named('heartwood').map((g) => g.getObjectByName('heartwood:inner') ?? g) };
  let musicT = 0, music = '', calm = 9;
  // weather: dawn mist burns off over the first minutes; now and then a soft shower passes over
  const wx = new Weather(q.has('rain'));
  const runoff = new Throughfall(gfx.quality.phone), tracks = new BootTrail();
  gfx.scene.add(runoff.points, tracks.mesh);
  const settleRain = (outside: boolean) => {
    runoff.update(gfx.camera.position, gfx.height*gfx.pixelRatio, outside ? wx.dripping : 0);
    tracks.update(outside);
  };
  // the ending: a breath after the Hollow King falls, then the forest's fate and the zone handed back
  let ending = false;
  bus.on('questDone', ({ quest }) => {
    if (quest !== 'mq9_king') return;
    const closeStory = () => {
      if (hud.talking || panels.open || cut.visit) { setTimeout(closeStory, 250); return; }
      ending = true; input.uiMode = true; audio.music('victory'); music = 'victory'; const ui = document.getElementById('ui')!; ui.style.transition = 'opacity 1.5s'; ui.style.opacity = '0';
      void showEnding({ level: game.player.level, quests: Object.keys(QUESTS).filter((id) => game.quests.isDone(id)).length, legends: Object.keys(ELITES).length }).then(() => { ending = false; input.uiMode = false; ui.style.opacity = '1'; hud.line('The legends of the forest still roam. The hunting board has new marks.', 'good'); });
    };
    setTimeout(closeStory, 5200);
  });
  const actors = new Actors(director, fx, physics, realm => world.ready(realm));
  const rootLamps=actors.glows();
  world.lamps.add(rootLamps);
  function setBank(healed:boolean) {
    actors.restored=healed;
    for (const lamp of rootLamps) lamp.intensity=healed ? 0 : 22;
  }
  world.onRealmReady = (realm,group) => {
    if (mountLater && realmAt(mountLater.x, mountLater.y + 1, mountLater.z) === realm) resumeMount(mountLater);
    if (realm === 'mines' || realm === 'heartwood') {
      const interior = group.getObjectByName('heartwood:inner') ?? group;
      env.only[realm] = [interior]; interior.visible = env.id === realm;
    }
    for (const [id,a] of Object.entries(ANCHORS))
      if (realmAt(a.x,a.y+1,a.z) === realm) director.place(id,a.x,a.ground?groundHeight(a.x,a.z):a.y,a.z);
    director.placeRealm(realm);
    actors.placeRealm(realm);
    actors.bakeRealm(realm, world.lamps.lamps);
  };
  // On the way back from the Speaker, prepare the Root Hall before the
  // hunter reaches its door. Its camp can now populate on the hall floor
  // while the hunter is still outside the ordinary spawn exclusion radius.
  const prepareRootHall = () => {
    if (game.quests.stepIndex('mq9_king') >= 1 && !world.ready('heartwood'))
      void world.ensureRealm('heartwood').catch(showError);
  };
  bus.on('questStep', ({quest}) => { if (quest === 'mq9_king') prepareRootHall(); });
  prepareRootHall();
  gfx.scene.add(actors.group);
  // a realm that was up before the hook was set (the surface always, the mines on a deep save) is baked here
  for (const r of ['forest', 'canopy', 'mines', 'heartwood'] as const) if (world.ready(r)) actors.bakeRealm(r, world.lamps.lamps);
  if (q.has('props')) {
    const origin = new THREE.Vector3(at[0], groundHeight(at[0], at[1]), at[1]);
    gfx.scene.add(propRing(q.get('props')!.split(','), 1.7, physics, origin));
  }
  // the lodge's hunters, the herald of happenings, the hunters' chat (src/game/life, lane F)
  const life = new Life({ scene: gfx.scene, world, phone: gfx.quality.phone || q.get('lod') === 'phone', start: { x: at[0], z: at[1] }, fires: world.lamps.fires, fight: { sim, bus, game, fx }, npcs: director.interactables });
  // happenings wait for a hunter who is below, indoors, riding or at a boss (filled each frame below)
  const whereabouts = { realm: 'forest', indoors: false, riding: false, boss: false, learning:false, speaking:false };
  game.happenings.where = whereabouts; game.happenings.realmOf = (id) => loc(id)?.realm;
  actors.walk = (ref) => (ref === 'miller' && works.trade.work(life.town?.state(ref), game.playTime)) || life.walkOf(ref);
  // the hobbies in the world (src/game/hobby/view.ts, lane V); a shot spends the load in the gun
  const hobby = new HobbyView({ game, bus, scene: gfx.scene, physics, lamps: () => world.lamps.lamps, ready: realm => world.ready(realm), routes: { mines: mineRoutes(), canopy: canopyRoutes(), heartwood: heartRoutes() },
    say: (lines) => hud.say(lines, true), bench: (id) => { arsenal.equip(null); panels.show('craft', id); } });
  { const prev = arsenal.onShot; arsenal.onShot = (def) => { prev?.(def); game.hobby.spendShot(); }; }
  let hobbyFirst = false;
  const fieldwork = new Fieldwork(gfx.scene,game,sim,fx,
    (x,y,z)=>world.floorY(x,y,z), (x,y,z)=>world.clear(x,y,z,0.42,0.25,1.7));
  arsenal.targets = fieldwork.withTargets(arsenal.targets);
  const home = new HomeView({
    game, bus, scene:gfx.scene, camera:gfx.camera, sinceShot:()=>arsenal.sinceShot,
    los:(ax,ay,az,bx,by,bz)=>world.los(ax,ay,az,bx,by,bz),
    ground:floorProbe((x,y,z)=>world.floorY(x,y-0.9,z),groundHeight,groundNormal),
    enemies: () => sim.enemies, lamps: () => world.lamps.lamps, stash: () => { arsenal.equip(null); panels.show('stash'); } });
  let homeFirst = false;
  creatures.onSlam = (pos, radius) => { const d = pos.distanceTo(player.body.position); rig.shake(Math.max(0, 0.9 - d / (radius * 4))); };
  bus.on('playerDied', () => { audio.play('death'); arsenal.equip(null); });
  bus.on('coins', ({ amount }) => { if (amount) audio.play('coin'); });
  bus.on('questStarted', () => audio.play('quest_accept'));
  bus.on('questStep', () => audio.play('quest_step'));
  bus.on('questDone', () => audio.play('quest_complete'));
  bus.on('levelUp', () => { audio.play('level_up'); fx.burst(player.body.position.clone().setY(player.body.position.y + 1), 60, 4, 1.4, 0.07, [3, 2.2, 0.8], 2.5, 1); });
  const probe = { pos: player.body.position, vel: player.velocity, alive: true, radius: 0.35, height: 1.8, level: 1, crouching: false, sinceShot: 99 };
  creatures.focus = probe.pos;
  if (q.has('w')) arsenal.equip(q.get('w') as WeaponId);
  // ---- HUD
  // Waypoints lead to the next threshold when the goal is on another level (a door, a lift, a cart): the
  // cheapest chain of walks and links, where walking counts height dearly and never crosses realms.
  type P3 = { x: number; y: number; z: number };
  let links: { from: P3; to: P3 }[] | null = null;
  const hops = new Map<string, { at: number; p: P3 | null }>();
  const firstHop = (f: P3, t: P3): P3 | null => {
    if (!links) { links = director.rideLinks(); for (const d of DOORS) { const o = door(d.to); if (o) links.push({ from: d, to: o }); } }
    return firstThreshold(f, t, links);
  };
  // Doors and rides for the maps, at both ends, each with the name of where it leads
  const nameNear = (p: P3): string => {
    let best = '', bd = 90;
    for (const l of allLocs()) { const n = placeName(l.id as never); if (!n) continue; const d = Math.hypot(l.pos.x - p.x, (l.pos.y - p.y) * 2, l.pos.z - p.z); if (d < bd) { bd = d; best = n; } }
    return best;
  };
  const buildLinks = (): MapLink[] => {
    const out: MapLink[] = []; director.rideLinks();
    for (const d of DOORS) { const o = door(d.to); if (!o) continue; out.push({ id: d.id, kind: 'door', x: d.x, y: d.y, z: d.z, realm: realmAt(d.x, d.y + 1, d.z), to: nameNear(o), toRealm: realmAt(o.x, o.y + 1, o.z) }); }
    for (const it of director.interactables) {
      if (it.kind !== 'ride') continue;
      const def = RIDE_BY_ID[it.ref], dest = director.rideDest(it.ref); if (!def || !dest) continue;
      const kind = def.kind as LinkKind, from = it.pos;
      out.push({ id: it.ref, kind, x: from.x, y: from.y, z: from.z, realm: realmAt(from.x, from.y + 1, from.z), to: nameNear(dest), toRealm: realmAt(dest.x, dest.y + 1, dest.z) });
      // a one-way ride (the canoe, the zipline) is marked where it lets off too
      if (!RIDE_BY_ID[it.ref + '_back'] && !RIDE_BY_ID[it.ref + '_down'] && !RIDE_BY_ID[it.ref + '_up'] && !def.reverseOf)
        out.push({ id: it.ref + ':end', kind, x: dest.x, y: dest.y, z: dest.z, realm: realmAt(dest.x, dest.y + 1, dest.z), to: nameNear(from), toRealm: realmAt(from.x, from.y + 1, from.z), arrive: true });
    }
    return out;
  };
  setLinks(buildLinks()); setInterval(() => setLinks(buildLinks()), 5000);   // rides settle on their paths after boot
  const resolve = (id: string) => {
    const t = director.resolve(id); if (!t) return t;
    const f = player.body.position, now = performance.now();
    // Lead west along the lit bank. A straight bearing from the dock
    // points through the deep channel and leaves a swimmer unable to fire.
    if (id==='reed_pack' && f.x > -98 && f.x < -50 && f.z > 112 && f.z < 158 && f.y<20 && f.y>-5) {
      return {x:-100, y:groundHeight(-100,133), z:133};
    }
    let h = hops.get(id);
    if (!h || now - h.at > 500) { h = { at: now, p: firstHop(f, t) }; hops.set(id, h); }
    const next = h.p ?? t;
    const root = door('root_outside');
    if (root && (next === root || (id === 'rootdoor' && !h.p)))
      return rootApproach(f, root, groundHeight) ?? next;
    return next;
  };
  const hud = new Hud({ root: document.getElementById('ui')!, input, game, arsenal, sim, creatures, camera: gfx.camera, resolve, equip: (w) => arsenal.equip(w), los: (a, b, c, d, e, f) => world.los(a, b, c, d, e, f), layout: (q.get('ui') as Layout) ?? undefined });
  new DeathNote(document.getElementById('ui')!, bus, () => director.fall);   // the fall: the HUD goes, one line says who and where you wake
  const fhud = new FightHud(document.getElementById('ui')!, fight, input, bus, hud.hints);   // dodge button and cooldown, edge arrows (ui/fighthud.ts)
  const markerOf = new Map<string, Marker>();
  for (const it of director.interactables) markerOf.set(it.id, { id: it.id, pos: it.pos, name: it.label, title: it.kind === 'npc' ? NPCS[it.ref]?.title : undefined, kind: it.kind === 'npc' || it.kind === 'vendor' ? 'npc' : 'thing', mark: '' });
  let markT = 0, placeKey = '';
  const uiRoot = document.getElementById('ui')!;
  const stopWatching = () => uiRoot.removeAttribute('data-watching');
  function fieldView() {
    if (uiRoot.hasAttribute('data-watching')) { stopWatching(); return; }
    if (!canUse() || input.uiMode || cut.visit) return;
    if (hud.unsafeToWatch || sim.encounter()) { hud.line('Wait until the danger passes.', ''); return; }
    if (arsenal.current) arsenal.equip(null);
    input.clearAim();
    uiRoot.setAttribute('data-watching','');
  }
  addEventListener('keydown', e => {
    if (e.code === 'KeyU' && !e.repeat && !e.altKey && !e.metaKey && !e.ctrlKey) fieldView();
  });
  let viewTap: { x:number; y:number; id:number } | null = null;
  // Pointer lock can deliver mousedown even after a canceled pointerdown.
  // Consume the exit click before Input queues mounted fire or aim.
  canvas.addEventListener('mousedown', e => {
    if (uiRoot.hasAttribute('data-watching')) e.preventDefault();
  }, { capture: true });
  canvas.addEventListener('pointerdown', e => {
    if (!uiRoot.hasAttribute('data-watching')) return;
    viewTap = {x:e.clientX,y:e.clientY,id:e.pointerId};
  });
  canvas.addEventListener('pointermove', e => {
    if (viewTap?.id===e.pointerId && Math.hypot(e.clientX-viewTap.x,e.clientY-viewTap.y)>10) viewTap=null;
  });
  canvas.addEventListener('pointerup', e => {
    if (viewTap?.id===e.pointerId) { viewTap=null; stopWatching(); }
  });
  canvas.addEventListener('pointercancel', () => { viewTap=null; });
  const panels = new Panels({
    fieldView,
    root: document.getElementById('ui')!, input, game, layout: () => hud.layout, playerPos: () => player.body.position, playerYaw: () => rig.yaw,
    markers: () => hud.markers, equip: (w) => arsenal.equip(w), unstuck: () => unstuckNow(),
    onClose: () => { if(attract && titleEl){titleEl.style.display='';document.getElementById('ui')!.style.display='none';} },
    questMarker: () => { const id = game.quests.tracked; const m = game.expeditions.marker ?? (id ? game.quests.currentMarker(id) : null); return (m && director.resolve(m)) || null; },
  });
  // the hunter freed: onto open ground nearby, else back at the last settlement (the quest's respawn)
  const freeHunter = (fr: Freed, say?: string): string => {
    let to = fr.to, yaw = rig.yaw, where = '';
    if (!to) { const r = director.resumePoint(null); const o = isOpen(ground, r.x, r.y + 0.02, r.z) ? null : nearestOpen(ground, r.x, r.y, r.z); to = o ?? r; yaw = r.yaw; where = placeName(game.player.safeLoc as never) || 'the last safe place'; }
    placeHunter(to.x, to.y, to.z); rig.yaw = yaw; rig.snap(player.body.position);
    const text = say ?? (where ? `You were stuck: back at ${where}` : 'You were stuck: moved to open ground');
    if (!say) bus.emit('toast', { text, kind: 'info' });
    (globalThis as unknown as { __unstuck?: Freed[] }).__unstuck?.push(fr);
    return text;
  };
  // Settings > Unstuck: open ground nearby; pressed again within 8 s (or nothing near), the last settlement
  let unstuckAt = -Infinity;
  const unstuckNow = (): string | null => {
    if (attract || ending) return null;
    if (game.player.dead || director.ride || going) return 'Not now';
    // astride (or getting on or off): off the animal at once, which waits there, and the hunter onto open ground
    if (mount.aboard) mount.dropRider();
    const again = performance.now() - unstuckAt < 8000; unstuckAt = performance.now();
    const p = player.body.position, to = again ? null : unstuck.escape(p, 1.5);
    return freeHunter({ why: 'buried', to }, to ? 'Moved to open ground nearby' : `Back at ${placeName(game.player.safeLoc as never) || 'the last safe place'}`);
  };
  // lane R4-B: a fair first minute: nothing attacks a new hunter before the warden's talk is over and a gun is in hand, nor anyone in a talk (ai/calm.ts)
  { const q1 = MAIN_QUEST_ORDER[0], wi = QUESTS[q1].steps.findIndex((s) => s.objectives.some((o) => o.kind === 'talk')); let opened = false;
    sim.calm = () => { const st = game.quests.status(q1), r = calmRule({ firstQuest: st === 'active', wardenDone: st === 'done' || game.quests.stepIndex(q1) > wi, armed: !!arsenal.current, talking: hud.talking || !!panels.open, opened }); opened = r.opened; return r.calm; }; }
  const canOpenPanel = () => !mount.changingSeat && !game.player.dead && !hud.talking && !going && !attract && !ending;
  const canUse = () => canOpenPanel() && !panels.open && !director.ride;
  hud.onMenu = m => { if (canOpenPanel()) panels.toggle(m); };
  life.attachUI(document.getElementById('ui')!, hud.layout !== 'desktop', () => hud.talking || !!panels.open || !!attract);
  const mountAction = () => {
    if (!canUse()) return;
    const message = stable.action(rig.yaw);
    if (mount.state === 'mounting') input.clearAim(); // the tack creaks in src/audio/riding.ts
    if (message) hud.line(message, '');
  };
  hud.setMountOwned(game.mounts.size > 0);
  hud.onUse = () => {
    if (!canUse()) return;
    if (hud.prompt?.startsWith('Join: ') && game.happenings.join()) return;
    if (hud.prompt && hud.prompt===fieldwork.prompt && fieldwork.use(player.body.position,player.crouching,arsenal.sinceShot)) return;
    if (life.use()) return;
    if (homeFirst && home.use()) return;
    if (hobbyFirst && hobby.use()) return;
    if (mount.nearby) { mountAction(); return; }
    if (mount.aboard && (nearDoor || director.focus?.kind === 'ride')) { hud.line('Dismount here first', ''); return; }
    if (!director.focus && nearDoor) {
      const to = door(nearDoor.to);
      if (!doorOpen(nearDoor) || !to) { audio.play('ui_error'); hud.line(nearDoor.lockedLabel ?? 'The way is shut', ''); return; }
      arsenal.equip(null); going = { to, t: 0, done: false }; audio.play(nearDoor.id.startsWith('gate') ? 'door_stone' : 'door_wood'); return;
    }
    { const f = player.body.position, hg = director.focus ? null : nearestHinge(f.x, f.y, f.z); if (hg) { toggleHinge(hg, f.x, f.z); return; } }
    const f = director.focus; const r = director.use(); if (!r) { if (!f) life.parties?.ask(); return; }
    if (r.kind === 'talk') { arsenal.equip(null); if (r.lines.length) { hud.say(r.lines, true); if (f) stage.talk = { ref: r.npc, pos: f.pos }; } }
    else if (r.kind === 'vendor') { arsenal.equip(null); panels.show('vendor', r.npc); }
    else if (r.kind === 'board') { arsenal.equip(null); panels.show('hunt'); }
    else if (r.kind === 'ride') { arsenal.equip(null); const k = director.ride?.kind; audio.play(k === 'cart' ? 'lever_pull' : k === 'lift' ? 'lift_start' : k === 'zip' ? 'zipline_attach' : 'canoe_paddle'); if (k && k !== 'canoe') audio.loop(k === 'cart' ? 'cart_run' : k === 'lift' ? 'lift_run' : 'zipline_run', 'ride', { volume: 0.7 }); }
    else if (r.kind === 'target' && f) { audio.play(f.prop === 'strongbox' || f.prop === 'cache' || f.prop === 'vault' ? 'chest_open' : f.prop === 'lock' || f.prop === 'seal' ? 'gate_rumble' : 'lever_pull'); fx.burst(new THREE.Vector3(f.pos.x, f.pos.y + 0.8, f.pos.z), 26, 2.5, 1.1, 0.05, [2.6, 1.7, 0.5], 1.6, 0); }
    else if (r.kind === 'collectible' && f) { audio.play('collectible'); fx.burst(new THREE.Vector3(f.pos.x, f.pos.y + 1, f.pos.z), 22, 2, 1.0, 0.05, [0.8, 1.8, 2.4], 1.6, 0); }
  };
  if (q.has('nohud') || attract) document.getElementById('ui')!.style.display = 'none';
  // Pose only the visible rig on the bank for a returning hunter. The
  // controller stays on its safe ground and Continue owns the real journey.
  const returning = !!saved && !!titleEl && attractAt===null && world.ready('forest');
  const fireside = new THREE.Vector3(-103.62,groundHeight(-103.62,136.53),136.53);
  if (attract && titleEl) {
    // the world is up: drop the painted backdrop, offer the way in
    const has = game.hasSave();
    if (has) {
      titleEl.classList.add('returning');
      const quest=game.quests.tracked;
      titleEl.querySelector('small')!.textContent='Ranger  ·  Level '+game.player.level;
      titleEl.querySelector('p')!.textContent=restored(game.quests) ? 'The wolves fear fire again.' :
        quest && QUESTS[quest] ? QUESTS[quest].name : 'The trail waits for you.';
    }
    titleEl.querySelector<HTMLElement>('[data-go="continue"]')!.classList.toggle('show', has);
    const nw = titleEl.querySelector<HTMLElement>('[data-go="new"]')!; nw.classList.add('show'); if (!has) nw.classList.add('main');
    const buttons=Array.from(titleEl.querySelectorAll<HTMLButtonElement>('[data-go]'));
    const choices=(confirm:boolean):void=>{
      for(const b of buttons){
        const choice=b.dataset.go;
        b.classList.toggle('show',confirm ? choice==='cancel'||choice==='overwrite' : choice==='settings'||choice==='new'||choice==='continue'&&has);
      }
    };
    choices(false);
    // The painted title stays up until the render passes have warmed.
    titleEl.addEventListener('click', (e) => {
      const go = (e.target as HTMLElement).closest<HTMLElement>('[data-go]')?.dataset.go; if (!go || !attract) return;
      audio.unlock(); audio.play('ui_open');
      if(go==='settings'){
        titleEl.style.display='none';document.getElementById('ui')!.style.display='';
        panels.show('gear','title');
        input.cancelMenuRelock();
        return;
      }
      if(go==='cancel'){ choices(false);return; }
      if(go==='new' && has){ choices(true);return; }
      if (go === 'overwrite' && has) { game.newGame(); location.search = '?go'; return; }
      game.quiet = false;
      if (has) resumeTravel();
      if (!has) { game.saveNow(); hud.say(QUESTS.mq1_tracks.steps[0].onStart!,false); }   // the first save: from here a reload continues this journey
      attract = false; free = null; gfx.fx.fade = 1; titleEl.classList.add('gone'); setTimeout(() => titleEl.remove(), 1200);
      document.getElementById('ui')!.style.display = ''; rig.snap(player.body.position);
    });
  }
  let attractT = 0;
  let lastWeapon: WeaponId | null = null;
  const dbg = { mx: 0, my: 0, sprint: false, jump: false, crouch: false, fire: false, aim: false, reload: false };
  const fi = { fire: false, firePressed: false, fireReleased: false, aim: false, reload: false, sprinting: false, speed: 0, grounded: true, vy: 0, lookX: 0, lookY: 0, touch: false };
  let wasFire = false;
  const latch = new TriggerLatch(); let latchW: WeaponId | null = null;
  // debug: ?zoo=state[,attack] lines every creature rig up along the track. People (archetype human: the
  // poacher at 4, and from 14 the poacher, trapper, Garrick Vane and the two rares) stand on the ground
  // themselves; `zoo=windup,rifle` takes an attack's id or kind. `zh` holds time still: drive it from the
  // console with __zoo.pose({ state, atk: kind or { [def]: id }, dur, aggro }) and __zoo.adv(seconds).
  const zoo: { rig: RigInst; pose: Pose; def: string; body: { id: number; pos: THREE.Vector3; yaw: number; vel: THREE.Vector3; scale: number; attackTarget: THREE.Vector3; lastHitDir: THREE.Vector3; groundNormal: THREE.Vector3 } | null }[] = [];
  const zooHold = q.has('zh'); let zooStep: ((dt: number) => void) | null = null;
  const hz = q.get('zoo') === 'hunter' ? new HunterZoo(q, avatar, groundHeight, [at[0], at[1], Number(q.get('at')?.split(',')[2] ?? 0)]) : null;
  if (q.has('zoo') && !hz) {
    const [state, atk] = q.get('zoo')!.split(',');
    const kinds: [Archetype, number, string?, boolean?][] = [['wolf', 0x64666a], ['boar', 0x4a3c30], ['stag', 0x6e5236], ['bear', 0x4a3a2c], ['human', 0x5a5148, 'ar_gunner'], ['crawler', 0x3a3028], ['bat', 0x40342c], ['owl', 0x5a5248], ['automaton', 0x8a6a3a], ['sentinel', 0xb9b49a], ['wisp', 0x66ddff], ['treant', 0x5a4a38], ['engine', 0x7a5a30], ['king', 0xd8d2bc],
      ['human', 0x5a5148, 'ar_gunner'], ['human', 0x4f4a3f, 'ar_skirm'], ['human', 0x4a3f36, 'b_chief'], ['human', 0x5a5148, 'ar_gunner', true], ['human', 0x4f4a3f, 'ar_skirm', true]];
    const off = Number(q.get('zi') ?? 0), gap = Number(q.get('zg') ?? 2.2), yaw0 = Number(q.get('zy') ?? 0.6);
    kinds.slice(off, q.has('zn') ? off + Number(q.get('zn')) : undefined).forEach(([a, tint, def, rare], i) => {
      const boss = def === 'b_chief', rig = q.has('zm') ? viewRig(buildMount((['horse', 'elk', 'ram'] as const)[(off + i) % 3])) : buildRig(a, tint, boss, { def, rare, seed: 3 + i * 7 });
      const x = at[0] - 3 + (i % 4) * gap, z = at[1] - 5 - Math.floor(i / 4) * 3.2, y = groundHeight(x, z) + (a === 'bat' || a === 'owl' || a === 'wisp' ? 1.4 : 0);
      let body = null;
      if (rig.world) {
        const n = new THREE.Vector3(groundHeight(x - 0.3, z) - groundHeight(x + 0.3, z), 0.6, groundHeight(x, z - 0.3) - groundHeight(x, z + 0.3)).normalize();
        body = { id: 1 + i, pos: new THREE.Vector3(x, y, z), yaw: yaw0, vel: new THREE.Vector3(), scale: boss ? 1.1 : 1, attackTarget: new THREE.Vector3(x + Math.sin(yaw0) * 12, y + Number(q.get('zt') ?? 0) + 1.1, z + Math.cos(yaw0) * 12), lastHitDir: new THREE.Vector3(-Math.sin(yaw0), 0, -Math.cos(yaw0)), groundNormal: n };
      } else { rig.mesh.position.set(x, y, z); rig.mesh.rotation.y = yaw0; }
      gfx.scene.add(rig.mesh);
      const A = def ? ENEMIES[def]?.attacks.find((t) => t.id === atk || t.kind === atk) : undefined;
      zoo.push({ rig, def: def ?? '', body, pose: { gait: 0, pace: state === 'run' ? 1 : state === 'walk' ? 0.3 : 0, state: state || 'idle', t: 0, dur: 1, atk: A?.kind ?? (atk || 'melee'), atkId: A?.id ?? '', time: i, hit: 0, phase: 0, aggro: state !== 'idle', dying: 0, body: body ?? undefined, focus: body ? body.attackTarget : null } });
    });
    const stepZoo = (dt: number): void => {
      for (const z of zoo) {
        const p = z.pose; p.time += dt; p.gait += dt * (p.pace > 0.5 ? 11 : 5) * (p.pace > 0 ? 1 : 0); p.dt = dt;
        if (zooHold) { p.t += dt; if (p.state === 'dying') p.dying = Math.min(1, p.t / Math.max(0.1, p.dur)); } else p.t = (p.t + dt * 0.6) % 1;
        if (z.body) { const s = p.state === 'chase' ? 4.5 : p.state === 'wander' ? 1.6 : 0; z.body.vel.set(Math.sin(z.body.yaw) * s, 0, Math.cos(z.body.yaw) * s); if (s) z.body.pos.addScaledVector(z.body.vel, dt).setY(groundHeight(z.body.pos.x, z.body.pos.z)); }
        if (z.body) p.camD = z.body.pos.distanceTo(gfx.camera.position);
        z.rig.pose(p);
        if (z.rig.world) { const settle = z.rig.settle ?? 0.45; z.rig.u.uDissolve.value = p.dying > settle ? Math.min(1, (p.dying - settle) / (1 - settle) * 1.05) : 0; }
      }
    };
    zooStep = zooHold ? null : stepZoo;
    (window as unknown as Record<string, unknown>).__zoo = {
      zoo,
      pose: (o: { state: string; atk?: string | Record<string, string>; dur?: number; aggro?: boolean; dying?: number; hit?: number }) => {
        for (const z of zoo) {
          const id = typeof o.atk === 'string' ? o.atk : o.atk?.[z.def] ?? '', A = ENEMIES[z.def]?.attacks.find((t) => t.id === id || t.kind === id);
          Object.assign(z.pose, { state: o.state, t: 0, dur: o.dur ?? 1, atk: A?.kind ?? id, atkId: A?.id ?? id, aggro: o.aggro ?? o.state !== 'idle', dying: o.dying ?? 0 });
          z.rig.u.uFlash.value = o.hit ?? 0;
        }
      },
      adv: (s: number) => { for (let t = 0; t < s - 1e-6; t += 1 / 60) stepZoo(1 / 60); },
    };
    if (zooHold) stepZoo(1 / 60);
  }

  const sight = {yaw:0,origin:gfx.camera.position,direction:new THREE.Vector3()};
  const intent = { x: 0, y: 0, yaw: 0, sprint: false, jump: false, jumpHeld: false, crouch: false, aiming: false };
  const up = new THREE.Vector3(0, 1, 0);
  let stride = 0, moveYaw = 0, crouch = false;
  rig.snap(player.body.position);
  if (zlN) avatar.setCarry([], null, []); else avatar.setCarry(game.player.loadout, arsenal.current, game.player.charms);   // townsfolk on the turntable carry nothing
  const prepareEntry = async (feet: THREE.Vector3) => {
    const realm = realmAt(feet.x, feet.y + 1, feet.z);
    rig.update(0, { feet, mounted: mount.aboard, crouch: player.crouching, speed: 0,
      grounded: player.grounded, swimming: player.swimming, portrait: gfx.portrait,
      exclude: player.body.collider });
    env.update(0, RealmEnv.pick(realm, feet.y));
    const layer = LAYERS.get(realm);
    if (layer) sheet(layer);
    actors.warm(feet, realm);
    if (realm === 'forest') life.crowd.warm(feet);
    const pooled = new THREE.Group(); pooled.visible = false;
    creatures.warm(feet, pooled); gfx.scene.add(pooled);
    try { await gfx.warm(env.id==='mines'||env.id==='heartwood' ? env.surface : undefined); }
    finally { pooled.removeFromParent(); pooled.clear(); }
  };
  bus.on('bossCounter', ({feature,pos}) => {
    audio.play(feature==='bell'?'bell_dwarven':feature==='piston'?'dwarven_vent':
      feature==='plate'?'boss_slam':feature==='pinion'?'owl_screech':'wisp_burst', { pos, volume:0.85 });
  });
  const pond = new Stillwater(gfx.scene, world.lamps);
  const crossing = new Crossing(gfx.scene);
  const skip = document.createElement('button');
  skip.textContent = 'Skip';
  skip.style.cssText = 'position:fixed;right:max(22px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));z-index:110;min-height:44px;padding:0 22px;border:1px solid #d9bc8566;border-radius:3px;background:#110e0abd;color:#f9e7bd;font:16px Georgia;cursor:pointer';
  const watched = new Set<Visit>();
  const cut = { visit:null as Visit|null, time:0, freeze:false, start(visit:Visit) {
    if (cut.visit) return;
    stopWatching();
    watched.add(visit); cut.visit=visit; cut.time=0;
    setBank(visit==='home');
    pond.frame(gfx.camera,0,visit);
    actors.update(0,gfx.camera.position,player.body.position);
    input.uiMode=true; latch.cancel(); arsenal.cancelDraw();
    uiRoot.style.visibility='hidden'; document.body.append(skip);
    audio.loop('campfire','shore-fire',{volume:0.46});
  }, finish() {
    if (!cut.visit) return;
    cut.visit=null; cut.freeze=false; skip.remove();
    uiRoot.style.removeProperty('visibility'); input.uiMode=false;
    audio.stopLoop('shore-fire',0.3); rig.snap(player.body.position);
  }};
  skip.onclick = () => cut.finish();
  document.addEventListener('keydown',e=>{
    if (!cut.visit || !['Escape','Space','Enter'].includes(e.code)) return;
    e.stopImmediatePropagation(); e.preventDefault(); cut.finish();
  },true);
  await prepareEntry(player.body.position);
  (window as unknown as Record<string, unknown>).__ph = { cut, wx, tracks, runoff, crossing, here: HERE, doors: DOORS, avatar, gfx, world, player, creatures, get mount() { return mount; }, stable, stage, thinFade, rig, input, dbg, arsenal, fx, game, sim, bus, hud, groundHeight, THREE, director, panels, actors, fight, life, hobby, home, firstHop, atlas: { NAV, fog, buildLinks } };
  let firstDraw = true;
  let wasAboard = mount.aboard;
  let last = performance.now();
  const frame = (now: number) => {
    const pos = player.body.position, realm = realmAt(pos.x,pos.y+1,pos.z);
    if (!world.readyAt(realm,pos.y)) {
      // A door has already painted black. Stop physics until its floor exists.
      void world.ensureAt(realm,pos.y).then(async () => {
        placeHunter(pos.x, pos.y, pos.z, 0);
        await prepareEntry(pos); last = performance.now(); requestAnimationFrame(frame);
      }).catch(showError);
      return;
    }
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    shared.uTime.value += dt;
    input.update();
    if (!attract && !firstDraw && !ending && !cut.visit && !going && !free && !director.ride &&
        !hud.talking && !input.uiMode && !game.player.dead && realm === 'forest' && !sim.encounter()) {
      const visit = visitAt(game.quests,pos.x,pos.z);
      if (visit && !watched.has(visit)) cut.start(visit);
    }
    if (cut.visit) {
      // Pause the controller, quest log, life simulation and projectiles together. Only the
      // environment and the interlude advance. No game timers can expire during the shot.
      const advance = cut.freeze || document.hidden ? 0 : dt;
      const before = cut.time;
      cut.time += advance;
      for (const {at,id,volume,pitch} of shoreCues[cut.visit]) {
        if (before < at && cut.time >= at) audio.play(id,{volume,pitch});
      }
      pond.frame(gfx.camera,cut.time,cut.visit);
      settleRain(true);
      avatar.setHidden(true); gfx.viewVisible=false;
      world.update(gfx.camera,advance);
      world.lamps.update(advance,gfx.camera.position,fx);
      fx.update(advance,gfx.fog.far);
      audio.setListener(gfx.camera.position,rig.forward,up);
      audio.update(advance);
      gfx.render(dt);
      if (cut.time >= RUN_TIME) cut.finish();
      input.endFrame(); requestAnimationFrame(frame); return;
    }
    if(attract && returning) pond.rest(fireside.x,fireside.z);
    else pond.rest(pos.x,pos.z,dt,realm==='forest' && restored(game.quests),
      realm==='forest' && trackingRoot(game.quests));
    const lk = input.consumeLook();
    const lkx = lk.x * (1 - arsenal.friction), lky = lk.y * (1 - arsenal.friction);
    const controlsEnabled = !attract && !mount.changingSeat;
    if (controlsEnabled) {
      rig.look(lkx, lky);
      if (input.pressed('holster')) arsenal.toggleHolster(lastWeapon);
      if (input.pressed('weaponNext')) arsenal.cycleWeapon(1);
      if (input.pressed('weaponPrev')) arsenal.cycleWeapon(-1);
      for (let k = 0; k < 4; k++) { const w = game.player.loadout[k]; if (w && input.pressed(('slot' + (k + 1)) as 'slot1')) arsenal.equip(arsenal.current === w ? null : w); }
      if (input.pressed('skill1')) hud.useTonic();
    }
    if (canOpenPanel()) { if (input.pressed('map')) panels.toggle('map'); if (input.pressed('inventory')) panels.toggle('bag'); if (input.pressed('quests')) panels.toggle('quests'); if (input.pressed('menu') && !panels.open && !panels.justClosed) panels.show('gear'); }
    if (arsenal.current) lastWeapon = arsenal.current;
    const hold = !!panels.open && !attract && !ending, sdt = hold ? 0 : dt;
    const ownedBefore = game.mounts.size;
    if (!hold) mount = stable.update(!attract && !ending && !game.player.dead);
    if (game.mounts.size !== ownedBefore) hud.setMountOwned(true);
    if (input.pressed('mount')) mountAction();
    if (input.pressed('gait') && mount.state === 'ridden') mount.cruise = (mount.cruise+1)%4;
    if (controlsEnabled && input.pressed('crouch')) crouch = !crouch;
    const mv = input.move;
    intent.x = mv.x + dbg.mx; intent.y = mv.y + dbg.my; intent.yaw = rig.yaw;
    intent.sprint = input.down('sprint') || dbg.sprint; intent.jumpHeld = input.down('jump') || dbg.jump; intent.jump = input.pressed('jump') || dbg.jump; dbg.jump = false;
    intent.crouch = crouch || dbg.crouch; intent.aiming = rig.ads > 0.3;
    if (intent.sprint || intent.jump) crouch = false;
    player.frozen = game.player.dead || !!director.ride || !!going || attract || ending || hold;
    if (!hold) fight.dodgeStep(dt, input.pressed('dodge') && !mount.aboard, intent.x, intent.y, rig.yaw, player, game.player, (x, y, z) => world.floorY(x, y, z), player.frozen || player.swimming || input.uiMode || mount.aboard);   // the dodge (game/dodge.ts)
    mount.move(sdt, intent);
    if (!hold) mount.draw(dt);
    hud.mounted = mount.aboard;
    if (!hold) physics.step(dt);
    const feet = player.body.position, v = player.velocity;
    // the unstuck watcher: buried, wedged, in a crease, out of the zone, falling with no floor, held under, NaN (src/game/unstuck.ts)
    // and the no-progress watch, fed the stick in world space (unstuck-shared.ts)
    if (!hold && !player.frozen && !mount.aboard && player.climbing < 0) {
      const ys = Math.sin(intent.yaw), yc = Math.cos(intent.yaw);
      const fr = unstuck.update(dt, { x: feet.x, y: feet.y, z: feet.z, vx: v.x, vy: v.y, vz: v.z, grounded: player.grounded, sliding: player.body.sliding, swimming: player.swimming, pushing: Math.hypot(intent.x, intent.y) > 0.3,
        pushX: intent.x * yc - intent.y * ys, pushZ: -intent.x * ys - intent.y * yc, jump: intent.jump });
      if (fr) freeHunter(fr);
    } else unstuck.pause(feet);
    // off the animal (a dismount, a throw): onto open ground
    if (wasAboard && !mount.aboard && !hold && !player.frozen) placeHunter(feet.x, feet.y, feet.z, 0);
    wasAboard = mount.aboard;
    HERE.room = roomAt(feet.x, feet.y + 1, feet.z);
    // lane W: no mount indoors. Set down inside astride (a teleport, a load), she is on foot there and the
    // animal waits outside the door (src/game/mount.ts waitOutside)
    if (HERE.room && mount.aboard) { const d = doorOf(HERE.room.f); mount.waitOutside(d.x, d.y, d.z, d.nx, d.nz); }
    const speed = Math.hypot(v.x, v.z);
    stride += speed * sdt * 1.7;
    if (speed > 0.3) moveYaw = Math.atan2(-v.x, -v.z);
    const ev = player.events;
    if (!hold) riding.update(dt, mount); // hoof falls (struck in mounthooves.ts), whistle, tack, breath
    if (ev.footstep && !mount.aboard) audio.play(footstepOf(ev.footSurface), { volume: player.sprinting ? 0.7 : 0.5 });
    if (ev.footstep && ev.footSurface === 'ground' && !hold && !mount.aboard && !player.frozen &&
        !HERE.room && realm === 'forest') tracks.stamp(feet.x, feet.y, feet.z, moveYaw);
    if (!hold && !mount.aboard) bodyAudio.update(dt, player.sprinting, speed); // gear on a sprint start and stop
    if (ev.jumped) audio.play('jump');
    if (ev.landed > 0) { const l = landing(ev.landed); audio.play(l.id, { volume: l.volume }); rig.land(ev.landed); }
    if (ev.splash) audio.play('splash');
    if (!hold && (ev.splash || (ev.footstep && ev.footSurface === 'water'))) {
      disturbWater(feet.x, feet.z, ev.splash ? 1.55 : player.swimming || mount.aboard ? 1.0 : 0.67);
    }
    // hinged doors: walked into or walked at, they give way; left alone they shut (src/world/hinges.ts)
    if (!hold) { const s = Math.sin(intent.yaw), c = Math.cos(intent.yaw), m = player.frozen ? 0 : Math.hypot(intent.x, intent.y), wx = m > 0.2 ? (intent.x * c - intent.y * s) / m : 0, wz = m > 0.2 ? (-intent.x * s - intent.y * c) / m : 0; updateHinges(sdt, feet.x, feet.y, feet.z, player.body.radius, wx, wz, player.body.blockedBy); }

    // desktop clicks switch held actions on and off (src/game/trigger.ts); touch and pads hold
    const wdef = arsenal.current ? WEAPONS[arsenal.current] : null;
    if (arsenal.current !== latchW || input.uiMode || !wdef || game.player.dead) {
      latch.cancel();
      arsenal.cancelDraw();
      latchW = arsenal.current;
    }
    if (wdef?.mode === 'auto' && (arsenal.reloading || (arsenal.ammo[wdef.id] ?? 1) <= 0)) latch.cancel();
    if (!keepAim({ armed: !!arsenal.current || mount.aboard, dead: game.player.dead, menu: input.uiMode || hud.talking, riding: !!director.ride })) input.clearAim();   // the sights toggle holds through reload and swap (aimassist.ts)
    const trigger = mountedCombat.trigger(arsenal, latch, rig.fp, input.down('fire') || dbg.fire,
      input.pressed('fire') || (dbg.fire && !wasFire), input.down('aim') || dbg.aim,
      input.toggles && !dbg.fire, wdef?.mode ?? 'semi', input.uiMode || game.player.dead || !!going || !!director.ride || attract || ending);
    const fire = trigger.fire;
    fi.fire = fire; fi.firePressed = fire && !wasFire; fi.fireReleased = !fire && wasFire; wasFire = fire;
    fi.aim = trigger.aim; fi.reload = controlsEnabled && (input.pressed('reload') || dbg.reload); dbg.reload = false;
    fi.sprinting = player.sprinting; fi.speed = speed; fi.grounded = player.grounded; fi.vy = v.y; fi.lookX = lkx; fi.lookY = lky; fi.touch = input.isTouch;
    arsenal.thirdPerson = game.settings.fightView === 'tp' || q.has('tp'); arsenal.aimHelp = game.settings.aimHelp !== false;
    if (!hold) arsenal.update(sdt, fi);
    // a room too tight for the arm (under 3.2 m across inside) is seen in first person
    if (HERE.room && Math.min(HERE.room.f.b.w, HERE.room.f.b.d) - HERE.room.f.b.wall < 3.2) rig.wantFP = true;
    input.lookScale = 1 - rig.ads * (1 - Math.max(0.35, rig.adsZoom));
    if (!mount.aboard && mountedCombat.pending) rig.fp = 1;
    if (mount.changingSeat || attract) { rig.wantFP = false; rig.wantADS = false; }
    // The lakeside camera owns the whole frame. Keep the saved weapon equipped for Continue.
    rig.observing = uiRoot.hasAttribute('data-watching') && !mount.aboard && !mount.changingSeat &&
      !arsenal.current && !hud.talking && !hold && !attract && !ending;
    if (attract || rig.observing) gfx.viewVisible = false;
    rig.update(dt, { feet, mounted: mount.aboard && (mount.state !== 'mounting' || rig.fp < 0.002), crouch: player.crouching, speed, grounded: player.grounded, swimming: player.swimming, portrait: gfx.portrait, exclude: player.body.collider });
    avatar.pitch = rig.pitch; avatar.setLight(gfx.hemi, gfx.sun);
    const playerVoice = avatar.person.u.uSpeech;
    playerVoice.value += (speech.mouth('You') - playerVoice.value) * (1 - Math.exp(-dt * 24));
    if (playerVoice.value < 0.001) playerVoice.value = 0;
    if (hz) hz.update(dt);
    else if (!zlN) {
      avatar.setCarry(game.player.loadout, attract ? null : arsenal.current, game.player.charms);
      avatar.insignia(game.expeditions.badges);
    }
    if(attract && returning) avatar.update(dt,fireside,-1.35,{speed:0,moveYaw:-1.35,grounded:true,crouch:false,swimming:false,vy:0,stride:0,face:-1.15},false);
    else if (!hz) avatar.update(dt, mount.aboard ? mount.riderFeet : feet, rig.yaw, mount.aboard && mount.seatK > 0.45   // lane R: on foot to the flank, then astride
      ? { speed: 0, moveYaw: mount.yaw, grounded: true, crouch: true, swimming: false, vy: 0, stride: 0, face: mount.yaw, ride: 'sit', astride: true }
      : director.ride ? { speed: 0, moveYaw: rig.yaw, grounded: true, crouch: director.ride.kind === 'cart' || director.ride.kind === 'canoe', swimming: false, vy: 0, stride: 0, face: director.ride.kind === 'lift' ? undefined : director.ride.yaw, ride: director.ride.kind === 'zip' ? 'hang' : director.ride.kind === 'canoe' ? 'paddle' : 'sit' } : { speed: mount.aboard ? 1.6 : speed, moveYaw: mount.aboard ? mount.yaw : moveYaw, grounded: player.grounded, crouch: player.crouching, swimming: player.swimming, vy: v.y, stride, hands: actors.handoff.hunterHands, climb: player.climbing, face: talkFace ?? (mount.aboard ? mount.yaw : undefined) }, rig.wantFP || rig.tpAim);
    // ---- simulation
    probe.alive = !game.player.dead && !attract && !ending && !hz;   // nothing hunts the turntable
    probe.level = game.player.level; probe.crouching = player.crouching ||
      (mount.aboard && !intent.sprint && game.expeditions.trained('tracker')); probe.sinceShot = arsenal.sinceShot;
    const wdt = hold ? 0 : fight.worldDt(dt);   // hit-stop: the world waits, the hunter does not
    sim.update(wdt, probe);
    // nothing stands inside the player: grounded enemies are held at arm's length, drawn body and all,
    // so the camera never ends up inside one (src/game/ai/tuning.ts armsLength, EnemySim.hold)
    if (!hold) {
      if (probe.alive) sim.hold(feet.x, feet.y, feet.z, player.push);   // lane U: a body with no ground to give holds her off
      // where the hunter is, for the world's events: they wait below, indoors, on a ride and at a boss (happenings.ts Whereabouts)
      whereabouts.realm = director.area.realm; whereabouts.indoors = !!HERE.room; whereabouts.riding = !!director.ride; whereabouts.boss = !!sim.encounter()?.boss;
      whereabouts.speaking = hud.talking;
      // Keep the first trail clear of invitations. A hunter who wanders
      // away can still join a happening before going back to the lodge.
      whereabouts.learning = !game.quests.isDone('mq1_tracks') && Math.hypot(feet.x+72,feet.z-143)<93;
      if (!attract) game.update(sdt, feet, locPos);
      sight.yaw = rig.yaw; gfx.camera.getWorldDirection(sight.direction);
      director.view = sight;
      if (!attract) director.update(sdt, feet);
    }
    const ride = director.ride;
    if (ride) player.teleport(ride.pos.x, ride.pos.y, ride.pos.z);
    rig.framingExchange = actors.handoff.framingExchange;
    talkFace = stage.update(sdt, { ride, feet, vel: v, look: Math.abs(lkx) + Math.abs(lky), mounted: mount.aboard, talking: hud.talking, dest: (id) => director.rideDest(id), clearYaw: (y) => rig.clearYaw(player.body.position, y, player.body.collider), talkYaw: (y, s) => rig.talkYaw(player.body.position, s, y, player.body.collider, (gfx.portrait ? 4.3 : 3.5) * TALK_SHOT.scale * rig.distScale, gfx.portrait) }); life.talkWith = actors.talking = stage.talk?.ref ?? null;   // lane R (src/game/stage.ts)
    if (gfx.portrait && rig.talkFocus && actors.talking === 'warden' && actors.handoff.detailFocus)
      rig.talkFocus = actors.handoff.detailFocus;
    thinFade.update(gfx.camera.position, player.body.position, mount.aboard, rig.fp < 0.5 ? rig.heroAlpha : 0, stage.talk?.pos ?? null);
    {
      const open = env.id === 'forest' || env.id === 'canopy';
      if (open && !attract) wx.advance(sdt);
      shared.uSoil.value = wx.soil;
      shared.uCloud.value = wx.cloud;
      // indoors (src/world/plan.ts): no rain falls, the haze thins, the room sounds like a room, and the
      // camera arm comes in to a tight over-the-shoulder view
      env.indoors = !!HERE.room; world.lamps.indoors = env.indoors; rig.distScale = HERE.room ? 0.62 : 1; rig.craneOk = !HERE.room;
      env.rain = wx.rain; env.mist = wx.mist;
      world.atmos.rain = open && !HERE.room ? wx.rain : 0;
    }
    env.update(dt, RealmEnv.pick(director.area.realm, feet.y));
    { const c = gfx.camera.position, dx = c.x - feet.x, dz = c.z - feet.z, l = Math.hypot(dx, dz) || 1, r = Math.min(1.3, l * 0.6); env.lantern.position.set(feet.x + (dx / l) * r, feet.y + 1.9, feet.z + (dz / l) * r); }
    if (!game.player.dead) gfx.fx.saturation = env.sat;
    // music follows danger: boss > combat > the realm's own theme
    musicT -= dt;
    if (musicT <= 0) {
      musicT = 0.5; let hot = 0, boss = false;
      for (const e of sim.enemies) { if (e.state === 'idle' || e.state === 'wander' || e.state === 'return' || e.state === 'dying' || e.state === 'dead') continue; hot++; if (e.boss) boss = true; }
      calm = hot ? 0 : calm + 0.5;
      const want = ending ? 'victory' : game.player.dead ? 'none' : boss ? 'boss' : hot ? 'combat' : calm < 4 ? music : env.id === 'mines' ? 'dwarven' : env.id === 'canopy' || env.id === 'crown' ? 'elven' : env.id === 'heartwood' ? 'tension' : 'explore';
      if (want !== music) { music = want; audio.music(want as Parameters<typeof audio.music>[0]); }
      audio.setAmbienceParams({ rain: wx.rain, water: Math.max(0, 1 - riverDistance(feet.x, feet.z) / 30) * (env.id === 'forest' ? 1 : 0), height: env.id === 'canopy' || env.id === 'crown' ? 1 : 0, danger: Math.min(1, hot / 4) });
    }
    setBank(restored(game.quests));
    actors.hunter = !mount.aboard && !player.crouching && rig.fp < 0.5 && rig.heroAlpha >= 0.5 &&
      arsenal.current !== 'bow' && arsenal.current !== 'starstring' ? avatar : undefined;
    actors.rescue.update(sdt, game.quests, feet, life.nav);
    actors.update(dt, gfx.camera.position, feet);
    if (!hold) life.update(dt, feet, gfx.camera.position, director.area.realm === 'forest' && !attract);
    if (!hold) hobby.update(dt, feet, director.area.realm);
    if (!hold) works.update(sdt, feet, director.ride, sim);
    if (!hold) home.update(dt, feet, director.area.realm, mount.aboard, !!director.ride || !!going);
    panels.update(dt);
    creatures.terrainVisible=world.terrain.group.visible;
    creatures.update(wdt); tellfx.update();
    audio.watch(dt, sim.enemies, game.player.hp, game.player.maxHp);
    hurtFx = Math.max(0, hurtFx - dt * 1.6);
    const low = 1 - game.player.hp / game.player.maxHp;
    gfx.fx.damage = Math.min(1, hurtFx + Math.max(0, low - 0.65) * 1.2 * (0.7 + 0.3 * Math.sin(now / 160)));
    if (going) {
      going.t += sdt; gfx.fx.fade = Math.min(1, going.t / 0.4);
      if (!going.done && going.t >= 0.45) { going.done = true; const crossing = going, d = going.to; if (world.readyAt(realmAt(d.x,d.y+1,d.z),d.y)) placeHunter(d.x, d.y, d.z, 0.15); else player.teleport(d.x, d.y + 0.15, d.z); rig.yaw = d.yaw; rig.pitch = 0; rig.snap(player.body.position);
        if (world.readyAt(realmAt(d.x,d.y+1,d.z),d.y) && realmAt(d.x,d.y+1,d.z) !== director.area.realm) {
          crossing.warming = true;
          void prepareEntry(player.body.position).finally(() => { crossing.warming = false; });
        }
      }
      if (!going.warming && going.t >= 0.8) going = null;
    } else if (game.player.dead) { gfx.fx.fade = Math.min(1, Math.max(0, RESPAWN_DELAY - director.respawnIn) / 2); gfx.fx.saturation = 0.3; } else gfx.fx.fade = Math.max(0, gfx.fx.fade - dt * 1.5);
    fx.update(wdt, gfx.fog.far);
    zooStep?.(dt);
    if (!hz) avatar.setHidden(rig.fp > 0.55 || rig.heroAlpha < 0.5);
    if (attract && returning) {
      attractT+=dt;
      const slip=Math.sin(attractT*0.095);
      avatar.setHidden(false);
      // Leave the shaded bank for the menu, and keep the hunter and the torch in the clear.
      free=[-107.65+slip*0.25,1.46+slip*0.085,139.13,gfx.portrait ? -1.1 : -0.70,0.068];
    } else if (attract) {
      // title shot: from low over the Stillwater, Hollow Lodge on its bluff with the morning sun behind it; a slow drift in.
      // public/ui/title-*.webp are this camera at attractT 0 (docs/LOOK.md says how they are shot): move one, reshoot the other
      attractT = attractAt !== null ? Number(attractAt) : attractT + dt; const az = -0.78 + Math.sin(attractT * 0.05) * 0.035, dist = 62 - Math.sin(attractT * 0.045) * 3; const tx = -48, tz = 122;
      const cx = tx + Math.sin(az) * dist, cz = tz + Math.cos(az) * dist, cy = Math.max(groundHeight(cx, cz), waterLevel(cx, cz)) + 3 + Math.sin(attractT * 0.08) * 0.15;
      free = [cx, cy, cz, Math.atan2(cx - tx, cz - tz), Math.atan2(groundHeight(tx, tz) + 14 - cy, dist)];
    }
    if (free) {
      const c = gfx.camera;
      c.position.set(free[0], q.has('abs') || q.has('look') || attract ? free[1] : groundHeight(free[0], free[2]) + free[1], free[2]);
      c.rotation.set(free[4], free[3], 0, 'YXZ');
      if (q.has('fov')) { c.fov = Number(q.get('fov')); c.updateProjectionMatrix(); }
    }
    if (hz) hz.camera(gfx.camera);
    settleRain(realm === 'forest' && !HERE.room);
    if (realm==='forest' && !HERE.room && !attract && !ending && !game.player.dead) {
      audio.throughfall(sdt, {
        listener:gfx.camera.position, forward:rig.forward, feet,
        geometry:runoff.points.geometry, time:shared.uTime.value,
        dripping:runoff.points.visible ? wx.dripping : 0, soil:wx.soil, exposure:1,
        step:ev.footstep && ev.footSurface==='ground' && !mount.aboard && !player.frozen
          ? (player.crouching ? .32 : player.sprinting ? 1 : .7) : 0,
      });
    }
    crossing.update(sdt, {feet, camera:gfx.camera, speed, crouched:player.crouching,
      sinceShot:arsenal.sinceShot, forest:realm==='forest' && !attract && !ending,
      restored:restored(game.quests), paused:hold || game.player.dead});
    // ---- prompt, markers, place label
    fieldwork.update(sdt,feet,player.crouching,arsenal.sinceShot);
    const focus = director.focus;
    const hinge = focus || nearDoor ? null : nearestHinge(feet.x, feet.y, feet.z);
    // Looking at a quest turn-in should talk to the smith even when the
    // anvil is by the hunter's elbow. Turn away to use the workbench.
    const turnIn = focus?.mark === '?' && (focus.kind === 'npc' || focus.kind === 'vendor');
    const freeToWork = !turnIn && !life.prompt && !mount.nearby;
    const focusDistance = focus ? Math.hypot(focus.pos.x - feet.x, focus.pos.z - feet.z) : Infinity;
    hobbyFirst = freeToWork && !!hobby.prompt && hobby.dist < focusDistance;
    homeFirst = freeToWork && !!home.prompt && home.dist < focusDistance && (!hobbyFirst || home.dist < hobby.dist);
    if (homeFirst) hobbyFirst = false;
    hud.prompt = ride || game.player.dead || going ? null : fieldwork.prompt && !mount.aboard ? fieldwork.prompt : life.prompt ? life.prompt : homeFirst ? home.prompt : hobbyFirst ? hobby.prompt : mount.nearby ? 'Mount up' : focus ? focus.verb : nearDoor ? (doorOpen(nearDoor) ? nearDoor.label : nearDoor.lockedLabel ?? nearDoor.label) : hinge ? (isShut(hinge) ? 'Open' : 'Close') : game.happenings.invitation ? 'Join: ' + game.happenings.invitation : life.parties?.prompt ?? null;
    // E/F and touch already dispatch through the HUD's event handlers.
    if (input.padInteractPressed && hud.prompt && canUse()) {
      hud.hints.done('interact');
      hud.onUse?.();
    }
    markT -= dt;
    if (markT <= 0) {
      markT = 0.25; const list: Marker[] = [];
      nearDoor = null; for (const d of DOORS) { const dd = Math.hypot(d.x - feet.x, d.y - feet.y, d.z - feet.z); if (dd < d.r && (!nearDoor || dd < Math.hypot(nearDoor.x - feet.x, nearDoor.y - feet.y, nearDoor.z - feet.z))) nearDoor = d; } const realm = director.area.realm;
      for (const it of director.interactables) {
        if (it.realm !== realm || (it.kind === 'ride' && !it.active)) continue;
        const npc = it.kind === 'npc' || it.kind === 'vendor';
        if (!npc && (!it.active || it.spent)) continue;
        const m = markerOf.get(it.id)!; m.mark = it.mark; m.name = it.label; list.push(m);
      }
      list.push(...life.markers, ...hobby.markers, ...home.markers, ...fieldwork.markers); hud.markers = list;
      const a = director.area; const key = a.name + a.zone;
      if (key !== placeKey) { placeKey = key; const z = ZONES[a.zone]; hud.setPlace(a.name || z.name, 'Levels ' + z.levels[0] + ' – ' + z.levels[1]); }
    }
    world.update(gfx.camera, dt);
    world.lamps.update(dt, gfx.camera.position, fx);
    hud.update(dt, feet, rig.yaw);
    if (uiRoot.hasAttribute('data-watching') && (hud.unsafeToWatch || !canUse() ||
        arsenal.current || input.uiMode || sim.encounter() || input.pressed('interact'))) stopWatching();
    fhud.update(fight.edgeWarnings(gfx.camera, innerWidth, innerHeight, feet));
    audio.setListener(gfx.camera.position, rig.forward, up);
    audio.update(dt);
    gfx.render(dt);
    if (firstDraw) { firstDraw = false; document.getElementById('ui')!.dataset.drawn = ''; if (attract) titleEl?.classList.add('ready'); }
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
function showError(e: Error): void { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;inset:0;color:#f88;padding:16px;white-space:pre-wrap">${String(e?.stack ?? e)}</pre>`); }
boot().catch(showError);
