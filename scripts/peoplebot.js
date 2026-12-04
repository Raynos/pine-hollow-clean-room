// People bot (lane N step 1), evaluated in the page by scripts/people.sh. Runs the living zone
// (window.__ph.life: the townsfolk's rounds and the hunters' bodies) for N game minutes, stepping it
// itself, synchronously, and checks every person every frame:
//   wall    a person's body (a capsule 0.3 m round from 0.45 to 1.75 m over the feet) overlaps a
//           collider the player collides with (the terrain aside)
//   person  two people (townsfolk, hunters' bodies, the player) stand inside each other
// Watched: every townsperson on rounds, and every hunter's body within `near` m of the player.
// The player moves between the townsfolk's posts every 20 s (so people must keep out of the way and
// make room), four hunters are gathered to hunt round the yard, and a fight is heard nearby for
// 10 s in each minute (so the townsfolk take cover).
//   window.__people.init(opts)  set up; window.__people.run(ms) runs for about ms of wall time;
//   window.__people.report()    the JSON report
(() => {
  const P = (window.__people = { t: 0, frames: 0, events: [], counts: { wall: 0, person: 0 }, frameBad: 0, watched: { folk: 0, hunters: 0 }, opts: null });
  P.init = (opts = {}) => {
    const p = window.__ph; if (!p) return 'no __ph';
    const life = p.life; if (!life.town) return 'no town yet';
    const o = (P.opts = Object.assign({ minutes: 5, dt: 1 / 30, near: 60, gather: 4, at: 'lodge' }, opts));
    P.t = 0; P.frames = 0; P.events = []; P.counts = { wall: 0, person: 0 }; P.frameBad = 0;
    P.posts = life.town.defs.flatMap((d) => d.posts.map((q) => ({ id: d.id, x: q.x, z: q.z })));
    const home = life.town.defs.find((d) => d.id === 'warden').posts[0];
    P.centre = { x: home.x, z: home.z };
    if (o.gather) life.gather(home.x + 2, home.z + 4, o.gather, 'hunt');
    P.spots = P.posts.filter((q) => Math.hypot(q.x - home.x, q.z - home.z) < 40);
    P.feet = new p.THREE.Vector3(); P.cam = new p.THREE.Vector3(); P.o = new p.THREE.Vector3();
    P.move(0);
    return JSON.stringify({ folk: life.town.folk.length, spots: P.spots.length, nav: { baked: life.nav?.baked, probes: life.nav?.probes } });
  };
  // the player stands 1.2 m off one of the posts near the warden's (cycling), the camera behind
  P.move = (k) => {
    const p = window.__ph, s = P.spots[k % P.spots.length], a = k * 2.3, x = s.x + Math.sin(a) * 1.2, z = s.z + Math.cos(a) * 1.2;
    const y = p.world.floorY(x, p.groundHeight(x, z) + 1.2, z) ?? p.groundHeight(x, z);
    p.player.teleport(x, y + 0.05, z);
    P.feet.set(x, y, z); P.cam.set(x - 3, y + 2.5, z - 3);
  };
  const solid = (x, y, z) => {
    const p = window.__ph, ph = p.world.physics, g = ph.ground?.handle;
    let hit = -1;
    for (const h of [0.75, 1.1, 1.45]) ph.overlapSphere(P.o.set(x, y + h, z), 0.3, 1, (_t, c) => { if (c !== g && hit < 0) hit = c; });
    return hit;
  };
  const log = (kind, who, x, y, z, extra) => {
    P.counts[kind]++;
    if (P.events.length < 300) P.events.push(Object.assign({ t: +P.t.toFixed(2), kind, who, x: +x.toFixed(2), y: +y.toFixed(2), z: +z.toFixed(2) }, extra));
  };
  P.run = (ms = 15000) => {
    const p = window.__ph, life = p.life, ph = p.world.physics, t0 = performance.now(), dt = P.opts.dt, end = P.opts.minutes * 60;
    while (P.t < end && performance.now() - t0 < ms) {
      const k = Math.floor(P.t / 20);
      if (k !== P.lastK) { P.lastK = k; P.move(k); }
      // a fight heard nearby for ten seconds a minute
      const sec = P.t % 60;
      if (sec >= 30 && sec < 40 && Math.floor(P.t * 2) !== P.lastShot) { P.lastShot = Math.floor(P.t * 2); p.bus.emit('hunterShot', { id: 'bot', weapon: 'rifle', pos: { x: P.centre.x - 22, y: 0, z: P.centre.z + 6 } }); }
      life.update(dt, P.feet, P.cam, true);
      ph.step(dt);
      P.t += dt; P.frames++;
      // who is where: townsfolk (their NPCs' positions), near hunters' bodies, the player
      const people = [];
      const its = life.townIts ?? [];
      life.town.folk.forEach((f, i) => { const it = its[i]; people.push({ who: 'folk:' + f.id, x: f.x, y: it ? it.pos.y : p.groundHeight(f.x, f.z), z: f.z, r: 0.3, pose: f.pose }); });
      for (const b of life.crowd.bodies.values()) {
        if (!b.shown || b.seated || Math.hypot(b.pos.x - P.feet.x, b.pos.z - P.feet.z) > P.opts.near) continue;
        people.push({ who: 'hunter:' + b.h.def.id, x: b.pos.x, y: b.pos.y, z: b.pos.z, r: 0.3, pose: life.sim.pose(b.h) });
      }
      P.watched.folk = life.town.folk.length; P.watched.hunters = Math.max(P.watched.hunters, people.length - life.town.folk.length);
      let bad = false;
      for (const q of people) {
        const c = solid(q.x, q.y, q.z);
        if (c >= 0) { bad = true; log('wall', q.who, q.x, q.y, q.z, { pose: q.pose, what: ph.labels.get(c) ?? String(ph.tagOf(c)) }); }
      }
      people.push({ who: 'player', x: P.feet.x, y: P.feet.y, z: P.feet.z, r: p.player.body.radius });
      for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
        const a = people[i], b = people[j], d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d < a.r + b.r && Math.abs(a.y - b.y) < 1.6) { bad = true; log('person', a.who + '|' + b.who, a.x, a.y, a.z, { d: +d.toFixed(2) }); }
      }
      if (bad) P.frameBad++;
    }
    return JSON.stringify({ t: +P.t.toFixed(1), of: end, frames: P.frames, wall: P.counts.wall, person: P.counts.person });
  };
  P.report = () => {
    const life = window.__ph.life;
    return JSON.stringify({
      opts: P.opts, when: new Date().toISOString(), gameSeconds: +P.t.toFixed(1), frames: P.frames, badFrames: P.frameBad,
      counts: P.counts, watched: P.watched, asides: life.town.asides, steps: life.crowd.steps,
      nav: { baked: life.nav?.baked, probes: life.nav?.probes, searches: life.nav?.searches },
      rounds: life.town.defs.map((d) => ({ id: d.id, posts: d.posts.map((q) => [+q.x.toFixed(2), +q.z.toFixed(2)]) })),
      events: P.events,
    });
  };
  return 'peoplebot ready';
})();
