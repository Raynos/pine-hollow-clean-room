import * as THREE from 'three';
import { Gfx, shared, setMaxAnisotropy } from './core/gfx';
import { Physics } from './core/physics';
import { Input } from './core/input';
import { World } from './world/world';
import { groundHeight, waterLevel } from './world/layout';
import { loc } from './world/locs';
import { PlayerController } from './game/controller';
import { CameraRig } from './game/rig';
import { Avatar } from './game/avatar';
import { audio } from './audio/audio';
import { Fx } from './fx/fx';
import { Arsenal } from './game/arsenal';
import { WEAPONS, WEAPON_ORDER } from './game/data/weapons';
import type { WeaponId } from './game/types';

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const gfx = new Gfx(canvas);
  setMaxAnisotropy(Math.min(8, gfx.renderer.capabilities.getMaxAnisotropy()));
  const physics = await Physics.create();
  const world = new World(gfx, physics);
  await world.build();

  const input = new Input(canvas);
  input.onAnyInput = () => audio.unlock();
  const player = new PlayerController(physics, waterLevel);
  const rig = new CameraRig(gfx.camera, physics);
  const avatar = new Avatar();
  gfx.scene.add(avatar.group);

  const q = new URLSearchParams(location.search);
  // debug: ?cam=x,y,z,yaw,pitch = fixed camera; ?at=x,z,yaw = spawn point
  const free = q.has('cam') ? q.get('cam')!.split(',').map(Number) : null;
  const start = loc('start')!;
  const at = q.has('at') ? q.get('at')!.split(',').map(Number) : [start.pos.x, start.pos.z, 0];
  player.teleport(at[0], groundHeight(at[0], at[1]) + 0.1, at[1]);
  rig.yaw = at[2] ?? 0;
  const fx = new Fx();
  gfx.scene.add(fx.group);
  const arsenal = new Arsenal(gfx, physics, rig, fx, WEAPONS, (t) => world.surfaceOf(t));
  for (const w of WEAPON_ORDER) arsenal.give(w);
  arsenal.warm();
  if (q.has('w')) arsenal.equip(q.get('w') as WeaponId);
  let lastWeapon: WeaponId | null = null;
  const dbg = { mx: 0, my: 0, sprint: false, jump: false, crouch: false, fire: false, aim: false, reload: false };
  (window as unknown as Record<string, unknown>).__ph = { gfx, world, player, rig, input, dbg, arsenal, fx, THREE };
  const fi = { fire: false, firePressed: false, fireReleased: false, aim: false, reload: false, sprinting: false, speed: 0, grounded: true, vy: 0, lookX: 0, lookY: 0, touch: false };
  let wasFire = false;

  const intent = { x: 0, y: 0, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false };
  const up = new THREE.Vector3(0, 1, 0);
  let stride = 0, moveYaw = 0, crouch = false;
  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    shared.uTime.value += dt;
    input.update();
    const lk = input.consumeLook();
    const lkx = lk.x * (1 - arsenal.friction), lky = lk.y * (1 - arsenal.friction);
    rig.look(lkx, lky);
    if (input.pressed('holster')) arsenal.toggleHolster(lastWeapon);
    if (input.pressed('weaponNext')) arsenal.cycleWeapon(1);
    if (input.pressed('weaponPrev')) arsenal.cycleWeapon(-1);
    for (let k = 0; k < 4; k++) if (input.pressed(('slot' + (k + 1)) as 'slot1') && arsenal.owned[k]) arsenal.equip(arsenal.owned[k]);
    if (arsenal.current) lastWeapon = arsenal.current;
    if (input.pressed('crouch')) crouch = !crouch;
    const mv = input.move;
    intent.x = mv.x + dbg.mx; intent.y = mv.y + dbg.my; intent.yaw = rig.yaw;
    intent.sprint = input.down('sprint') || dbg.sprint; intent.jump = input.pressed('jump') || dbg.jump; dbg.jump = false;
    intent.crouch = crouch || dbg.crouch; intent.aiming = rig.ads > 0.3;
    if (intent.sprint || intent.jump) crouch = false;
    player.update(dt, intent);
    physics.step(dt);
    const feet = player.body.position, v = player.velocity;
    const speed = Math.hypot(v.x, v.z);
    stride += speed * dt * 1.7;
    if (speed > 0.3) moveYaw = Math.atan2(-v.x, -v.z);
    const ev = player.events;
    if (ev.footstep) audio.play(ev.footSurface === 'water' ? 'footstep_water' : ev.footSurface === 'wood' ? 'footstep_wood' : ev.footSurface === 'stone' ? 'footstep_stone' : 'footstep_ground', { volume: player.sprinting ? 0.7 : 0.5 });
    if (ev.jumped) audio.play('jump');
    if (ev.landed > 0) { audio.play(ev.landed > 9 ? 'land_hard' : 'land_soft'); rig.land(ev.landed); }
    if (ev.splash) audio.play('splash');

    const fire = input.down('fire') || dbg.fire;
    fi.fire = fire; fi.firePressed = fire && !wasFire; fi.fireReleased = !fire && wasFire; wasFire = fire;
    fi.aim = input.down('aim') || dbg.aim; fi.reload = input.pressed('reload') || dbg.reload; dbg.reload = false;
    fi.sprinting = player.sprinting; fi.speed = speed; fi.grounded = player.grounded; fi.vy = v.y; fi.lookX = lkx; fi.lookY = lky; fi.touch = input.isTouch;
    arsenal.update(dt, fi);
    input.lookScale = 1 - rig.ads * (1 - Math.max(0.35, rig.adsZoom));
    rig.update(dt, { feet, crouch: player.crouching, speed, grounded: player.grounded, swimming: player.swimming, portrait: gfx.portrait, exclude: player.body.collider });
    avatar.update(dt, feet, rig.yaw, { speed, moveYaw, grounded: player.grounded, crouch: player.crouching, swimming: player.swimming, vy: v.y, stride }, rig.wantFP);
    fx.update(dt, gfx.fog.far);
    avatar.setHidden(rig.fp > 0.55);
    if (free) {
      const c = gfx.camera;
      c.position.set(free[0], q.has('abs') ? free[1] : groundHeight(free[0], free[2]) + free[1], free[2]);
      c.rotation.set(free[4], free[3], 0, 'YXZ');
      if (q.has('fov')) { c.fov = Number(q.get('fov')); c.updateProjectionMatrix(); }
    }
    world.update(gfx.camera, dt);
    audio.setListener(gfx.camera.position, rig.forward, up);
    audio.update(dt);
    gfx.render(dt);
    input.endFrame();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;inset:0;color:#f88;padding:16px;white-space:pre-wrap">${String(e?.stack ?? e)}</pre>`); });
