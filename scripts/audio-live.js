// Live sound check, evaluated in the running game page (scripts/audio-live.sh drives it). It wraps
// audio.play, then plays a scripted minute through the real game: fire the Lodge Rifle and work its
// bolt, reload, let a wolf bite, walk on wood and stone and indoors, call the horse, ride it at every
// gait and get down, open a door, shut it, and run through one. It reports per sound id how often it
// was asked for, how often a voice really started, and why not; every page error; the most voices
// alive at once; and which footstep each place gave and which space the engine was in.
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
      const f = feet();
      const wolf = p.sim.spawn('sw_wolf', { x: f.x + 6, y: p.groundHeight(f.x + 6, f.z), z: f.z }, Math.max(1, P.level));
      const hp0 = P.hp;
      for (let i = 0; i < 80 && P.hp >= hp0; i++) await sleep(100);
      step(`bitten: ${P.hp < hp0}`);
      dbg.fire = true; await sleep(120); dbg.fire = false; await sleep(1500);
      if (wolf && !wolf.dead) p.sim.despawn(wolf.id);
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
      for (let i = 0; i < 100 && m.state !== 'waiting'; i++) await sleep(100);
      step(`arrived: ${m.state}`);
      // walk to the saddle and get up
      p.player.teleport(m.position.x + 1.2, m.position.y + 0.2, m.position.z); await sleep(300);
      m.action(p.rig.yaw); for (let i = 0; i < 30 && m.state !== 'ridden'; i++) await sleep(100);
      step(`up: ${m.state}`);
      if (m.state === 'ridden') {
        // ridden, the horse goes where the hunter's body goes: take both to the south track
        // (src/world/layout.ts PATHS), open and straight, and head -z (yaw 0)
        tp(1, 252); p.rig.yaw = 0; await sleep(800);
        dbg.my = 0.4; await sleep(2500);             // walk
        dbg.my = 1; await sleep(2500);               // trot
        dbg.sprint = true;                           // gallop
        let top = 0, why = new Set(); for (let i = 0; i < 50; i++) { top = Math.max(top, m.speed); if (m.barrier) why.add(m.barrier); await sleep(100); }
        if (top < m.speeds.gallop * 0.75) {
          // the stick gallop was held back (by ground or trees here): use the gait key's full gallop
          dbg.sprint = false; dbg.my = 0; m.cruise = 3;
          for (let i = 0; i < 50; i++) { top = Math.max(top, m.speed); if (m.barrier) why.add(m.barrier); await sleep(100); }
          m.cruise = 0;
        }
        step(`gallop top speed ${top.toFixed(1)} m/s (gallop ${m.speeds.gallop}) ${[...why].join(',')}`);
        dbg.sprint = false; dbg.mx = 1; await sleep(1200); dbg.mx = 0;   // a hard turn
        dbg.my = 0; await sleep(6000);               // stop: blowing
        m.action(p.rig.yaw); await sleep(1500);
        step(`down: ${m.state}`);
      }
      // 6. sprint start and stop, a fall
      step('body');
      await walkFor(1500, true);
      const g = feet(); p.player.teleport(g.x, g.y + 5, g.z); await sleep(2000);
    } catch (e) { errors.push('script: ' + (e?.stack || e)); }
    finally {
      clearInterval(poll); audio.play = real; dbg.fire = dbg.sprint = false; dbg.mx = dbg.my = 0;
      window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onErr);
    }
    return JSON.stringify({ ready: audio.ready, state: audio.ac?.state, maxVoices, ids, errors, places, steps });
  };
})();
