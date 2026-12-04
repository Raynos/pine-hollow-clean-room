// Live sound check, evaluated in the running game page (scripts/audio-live.sh drives it). It wraps
// audio.play, then plays a scripted minute through the real game: fire the Lodge Rifle and work its
// bolt, reload, let a wolf bite, walk on wood and stone and indoors, call the horse, ride it at every
// gait, check its hooves on boards, stone and shallows, get down, open a door and run through one.
// It reports requested and started voices per sound id, page errors, peak voices, and which
// footsteps and hoof strikes each place gave.
//   await window.__audioLive.run()  ->  JSON report
(() => {
  const L = (window.__audioLive = {});
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  L.run = async () => {
    const p = window.__ph, P = p.game.player, dbg = p.dbg;
    const A = await import('/src/audio/audio.ts');
    const H = await import('/src/world/hinges.ts');
    const audio = A.audio;
    audio.unlock();
    for (let i = 0; i < 20 && !audio.ready; i++) await sleep(100);
    const ids = {}, errors = [], places = [], steps = [];
    let maxVoices = 0;
    const real = audio.play.bind(audio);
    const row = (id) => (ids[id] ??= { asked: 0, started: 0, cooldown: 0, quiet: 0 });
    audio.play = (id, o) => {
      const r = row(id), before = audio.voices.length, last = audio.voices[before - 1];
      r.asked++;
      try { real(id, o); } catch (e) { errors.push(`${id}: ${e}`); return; }
      const now = audio.voices[audio.voices.length - 1];
      if (now && now !== last && now.id === id) r.started++;
      else if (audio.last[id] !== undefined && audio.ac && Math.abs(audio.ac.currentTime - audio.last[id]) < 0.5 && !(now && now.id === id)) r.cooldown++;
      else { r.quiet++; (r.why ??= []).push(o?.pos ? `${audio.dist(o.pos).toFixed(0)} m` : 'unpositioned'); }
      maxVoices = Math.max(maxVoices, audio.voices.length);
    };
    const onErr = (e) => errors.push(String(e.message || e.reason || e));
    window.addEventListener('error', onErr); window.addEventListener('unhandledrejection', onErr);
    const poll = setInterval(() => { maxVoices = Math.max(maxVoices, audio.voices.length); }, 50);
    const step = (s) => steps.push(`${(performance.now() / 1000).toFixed(1)} ${s}`);
    const started = (id) => ids[id]?.started ?? 0;
    const feet = () => p.player.body.position;
    const tp = (x, z) => { const y = p.groundHeight(x, z); p.player.teleport(x, y + 0.3, z); };
    const walkFor = async (ms, sprint = false) => { dbg.my = 1; dbg.sprint = sprint; await sleep(ms); dbg.my = 0; dbg.sprint = false; await sleep(300); };
    const footAt = async (label) => {
      const before = Object.fromEntries(['footstep_ground', 'footstep_wood', 'footstep_stone', 'footstep_water'].map((k) => [k, ids[k]?.asked ?? 0]));
      await walkFor(1600);
      const got = Object.entries(before).map(([k, v]) => [k, (ids[k]?.asked ?? 0) - v]).filter(([, n]) => n > 0).map(([k, n]) => `${k.slice(9)}x${n}`);
      places.push({ place: label, room: !!p.here.room, env: audio.env, steps: got.join(' ') || 'none' });
    };
    P.invuln = 0;
    try {
      // 1. the rifle: five shots with the bolt between, then a reload
      step('rifle');
      if (!P.loadout.includes('rifle')) P.setLoadout(0, 'rifle');
      p.arsenal.equip('rifle'); await sleep(900);
      for (let i = 0; i < 5; i++) { dbg.fire = true; await sleep(120); dbg.fire = false; await sleep(1100); }
      dbg.reload = true; await sleep(120); dbg.reload = false; await sleep(2300);
      // 2. a wolf bites
      step('wolf');
      P.hp = P.maxHp;
      const f = feet().clone(), { yaw, pitch, eye, forward } = p.rig;
      const x = f.x - 6 * Math.sin(yaw), z = f.z - 6 * Math.cos(yaw);
      // At level 9 even the ordinary bite deals 20 HP to the fresh 100 HP hunter.
      const wolf = p.sim.spawn('sw_wolf', { x, y: p.groundHeight(x, z), z }, Math.max(9, P.level));
      const hp0 = P.hp, wolfHp = wolf.hp, confirm = started('hit_confirm'), heavy = started('hurt_heavy');
      dbg.aim = true;
      for (let shot = 0; shot < 2 && wolf.hp > 0; shot++) {
        // Sight low and a little to the side of the capsule, clear of the head sphere.
        // The rifle reads the prior frame's eye and forward, so wait for the actual body ray.
        for (let i = 0; i < 16; i++) {
          const dx = wolf.pos.x - eye.x, dz = wolf.pos.z - eye.z, heading = Math.atan2(-dx, -dz);
          const ax = dx + 0.24 * Math.cos(heading), az = dz - 0.24 * Math.sin(heading);
          p.rig.yaw = Math.atan2(-ax, -az);
          p.rig.pitch = Math.atan2(wolf.pos.y + 0.3 - eye.y, Math.hypot(ax, az));
          const hit = p.sim.raycast(eye.x, eye.y, eye.z, forward.x, forward.y, forward.z, 12);
          if (p.rig.ads > 0.8 && !p.arsenal.reloading && hit?.enemy === wolf && hit.part === 'body') break;
          await sleep(50);
        }
        dbg.fire = true; await sleep(120); dbg.fire = false;
        if (started('hit_confirm') > confirm) break;
        if (!shot) await sleep(850); // bolt before a retry
      }
      dbg.aim = false; p.rig.yaw = yaw; p.rig.pitch = pitch;
      step(`rifle wolf: ${wolfHp - wolf.hp} damage, hit_confirm started ${started('hit_confirm') - confirm}`);
      for (let i = 0; i < 50 && P.hp >= hp0; i++) await sleep(100);
      step(`bitten: ${P.hp < hp0} (${hp0 - P.hp}/${P.maxHp} HP)`);
      p.sim.despawn(wolf.id);
      if (started('hurt_heavy') === heavy) {
        // Use the exposed player damage path if AI missed or armour softened the bite.
        P.hp = P.maxHp; P.invuln = 0;
        const lost = P.damage(Math.ceil(P.maxHp * 0.5), undefined, 'audio-live');
        step(`debug damage: ${lost}/${P.maxHp} HP`);
      }
      step(`hurt_heavy started ${started('hurt_heavy') - heavy}`);
      P.hp = P.maxHp; await sleep(500);
      // 3. footsteps: the road, the lodge's floor, its porch boards
      step('footsteps');
      const lodge = (await import('/src/world/plan.ts')).BUILDINGS?.find?.((b) => b.id === 'lodge');
      tp(f.x + 2, f.z + 2); await footAt('outside, here');
      step('doors built: ' + H.HINGES.map((d) => d.id).join(' '));
      for (const want of [/lodge/, /mill/]) for (const d of H.HINGES) {
        if (!want.test(d.id)) continue;
        const c = H.doorwayOf(d, { x: 0, y: 0, z: 0 });
        // stand inside: one step behind the doorway, facing in
        const bx = c.x - Math.sin(d.yaw) * 1.6, bz = c.z - Math.cos(d.yaw) * 1.6;
        p.player.teleport(bx, d.y + 0.2, bz); p.rig.yaw = d.yaw; await sleep(300);
        await footAt(`inside ${d.id}`);
        break;
      }
      void lodge;
      // 4. a door: open it, let it shut by prompt, then run through a shut door
      step('doors');
      const door = H.HINGES.find((d) => /cabin|lodge/.test(d.id)) ?? H.HINGES[0];
      if (door) {
        const c = H.doorwayOf(door, { x: 0, y: 0, z: 0 });
        const fx = c.x + Math.sin(door.yaw) * 1.5, fz = c.z + Math.cos(door.yaw) * 1.5;
        p.player.teleport(fx, door.y + 0.2, fz); await sleep(400);
        H.toggleHinge(door, fx, fz); await sleep(1500);
        H.toggleHinge(door, fx, fz); await sleep(2500);
        // run at it from 6 m out
        const rx = c.x + Math.sin(door.yaw) * 6, rz = c.z + Math.cos(door.yaw) * 6;
        p.player.teleport(rx, p.groundHeight(rx, rz) + 0.3, rz);
        p.rig.yaw = Math.atan2(-(c.x - rx), -(c.z - rz)); await sleep(300);
        await walkFor(1800, true);
        step(`door ${door.id} angle ${door.a.toFixed(2)}`);
        await sleep(6000); // left alone, it shuts and latches
      }
      // 5. the horse: whistle, it comes, up, walk, trot, gallop, stop and breathe, down
      step('horse');
      const back = feet();
      tp(back.x + 20, back.z + 20); await sleep(500);
      let m = p.mount;
      const say = m.action(p.rig.yaw); step(`call: ${say} -> ${m.state}`);
      for (let i = 0; i < 80 && m.state !== 'waiting'; i++) await sleep(100);
      step(`arrived: ${m.state}`);
      // walk to the saddle and get up
      p.player.teleport(m.position.x + 1.2, m.position.y + 0.2, m.position.z); await sleep(300);
      const board = m.action(p.rig.yaw);
      for (let i = 0; i < 30 && m.state === 'mounting'; i++) await sleep(100);
      step(`up: ${m.state}${board ? ', ' + board : ''}`);
      if (m.state === 'ridden') {
        const ph = p.world.physics, down = new p.THREE.Vector3(0, -1, 0);
        const rideAt = async (label, surface, x, z, yaw, length) => {
          // Start on the actual deck or bed. groundHeight alone puts us under the bridge.
          const hit = ph.raycast(new p.THREE.Vector3(x, p.groundHeight(x, z) + 3, z), down, 5, 1 | 16); // World | Prop
          if (!hit) { step(`${label} (${x}, ${z}): no floor ray hit`); return; }
          const y = hit.point.y, tag = hit.tag, depth = p.world.waterY(x, z) - y;
          const wet = depth > 0.05, ground = wet ? 'water' : tag === 'metal' ? 'stone' : tag;
          step(`${label} (${x}, ${z}): floor ${tag}, ${wet ? depth.toFixed(2) + ' m water' : 'dry'}`);
          if (depth >= 0.85) { step(`${label}: deep water`); return; }
          if (ground !== surface) { step(`${label}: expected ${surface}, found ${ground}`); return; }
          for (const gait of ['walk', 'trot']) {
            if (m.state !== 'ridden') { step(`${label}: horse ${m.state}`); return; }
            // Use the same strip for each gait, including the short crosswise run on the gate step.
            m.speed = 0; m.yaw = p.rig.yaw = yaw;
            p.player.teleport(x, y + 0.04, z); await sleep(150);
            const before = Object.fromEntries(Object.entries(ids).filter(([k]) => k.startsWith('hoof_'))
              .map(([k, r]) => [k, { asked: r.asked, started: r.started }]));
            dbg.my = gait === 'walk' ? 0.5 : 1;
            const want = `hoof_${gait}_${surface}`, start = performance.now();
            const duration = gait === 'walk' ? 2000 : 2400;
            let top = 0, distance = 0;
            const barriers = new Set();
            while (performance.now() - start < duration && distance < length && m.state === 'ridden') {
              await sleep(100);
              top = Math.max(top, m.speed); distance = Math.hypot(feet().x - x, feet().z - z);
              if (m.barrier) barriers.add(m.barrier);
              const obstacle = ph.labels.get(p.player.body.blockedBy);
              if (obstacle && m.speed < 0.5) barriers.add(obstacle);
              // Use the rest of the strip to gallop once the trot was heard.
              if (gait === 'trot' && started(want) > (before[want]?.started ?? 0)) dbg.sprint = true;
            }
            const pace = dbg.sprint ? 'trot then gallop' : gait;
            dbg.my = 0; dbg.sprint = false;
            await sleep(100); // riding audio holds paired hoof strikes for a frame
            const strikes = Object.keys(ids).filter((k) => k.startsWith('hoof_') && ids[k].asked > (before[k]?.asked ?? 0))
              .map((k) => `${k} ${started(k) - (before[k]?.started ?? 0)}/${ids[k].asked - (before[k]?.asked ?? 0)}`);
            step(`${label} ${pace}: ${strikes.join(', ') || 'no hoof requests'} (started/asked), ${distance.toFixed(1)} m, top ${top.toFixed(1)} m/s${barriers.size ? ', blocked: ' + [...barriers].join(', ') : ''}`);
          }
        };
        // sites.ts: along the south crossing from its southern bank, on the six wood deck colliders.
        await rideAt('south track bridge', 'wood', 3.4, 169.5, Math.atan2(3.54, 20.54), 16);
        // sites3.ts: across the 10.2 m middle stone step, local (-3.5, 2.6) toward +X at yaw -0.47.
        await rideAt('Brakkenhold gate', 'stone', 116.7, -109.3, -0.47 - Math.PI / 2, 7.8);
        // layout.ts RIVER_LOWER: follow the north bank downstream, just inside the water line.
        await rideAt('lower river bank', 'water', -191, 208.4, Math.atan2(1, -0.34), 19);
        // ridden, the horse goes where the hunter's body goes: take both to the south track
        // (src/world/layout.ts PATHS), open and straight, and head -z (yaw 0)
        tp(1, 252); m.yaw = p.rig.yaw = 0; await sleep(800);
        dbg.my = 0.4; await sleep(2500);             // walk
        dbg.my = 1; await sleep(2500);               // trot
        dbg.sprint = true;                           // gallop
        let top = 0, why = new Set(); for (let i = 0; i < 50; i++) { top = Math.max(top, m.speed); if (m.barrier) why.add(m.barrier); await sleep(100); }
        if (top < m.speeds.gallop * 0.75) {
          // the stick gallop was held back (by ground or trees here): use the gait key's full gallop
          dbg.sprint = false; dbg.my = 0; m.cruise = 3;
          for (let i = 0; i < 30 && top < m.speeds.gallop * 0.85; i++) { top = Math.max(top, m.speed); if (m.barrier) why.add(m.barrier); await sleep(100); }
          m.cruise = 0;
        }
        step(`gallop top speed ${top.toFixed(1)} m/s (gallop ${m.speeds.gallop}) ${[...why].join(',')}`);
        dbg.sprint = false; dbg.mx = 1; await sleep(1200); dbg.mx = 0;   // a hard turn
        dbg.my = 0; await sleep(6000);               // stop: blowing
        m.action(p.rig.yaw); await sleep(1500);
        step(`down: ${m.state}`);
      } else step(`hoof surface rides skipped: horse ${m.state}`);
      // 6. sprint start and stop, a fall
      step('body');
      await walkFor(1500, true);
      const g = feet(); p.player.teleport(g.x, g.y + 5, g.z); await sleep(2000);
    } catch (e) { errors.push('script: ' + (e?.stack || e)); }
    finally {
      clearInterval(poll); audio.play = real; dbg.fire = dbg.aim = dbg.sprint = false; dbg.mx = dbg.my = 0;
      window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onErr);
    }
    return JSON.stringify({ ready: audio.ready, state: audio.ac?.state, maxVoices, ids, errors, places, steps });
  };
})();
