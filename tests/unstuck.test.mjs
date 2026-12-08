// Never stuck (docs/SAVES.md; Jake, 2026-12-08: "we should never be stuck in the terrain. It should be an
// unstuck facility ... find a permanent fix"). The holes an adversarial review found in the first fix, each
// held here against the zone as the game builds it (tests/gameworld.mjs: the giants' root flares, the
// Heartpine's bark and roots, and the scatter are in it):
//  - a giant's root flare is an open tube with the land inside: 8,635 spots in there read as open ground,
//    autosave wrote them, Continue stood the hunter back in, and rescues landed there (448 of 4,313 and
//    586 of 7,413); 10 of 10 hunters put there were still stuck after 18 s;
//  - the Heartpine's bark took 52 of 189 Unstuck presses;
//  - Unstuck was refused astride, and the dismount can refuse too; the mount's place was dropped on every
//    mines Continue;
//  - the no-progress watch frees a trap no geometric test sees, and a push into a wall never moves her;
//  - a rescue never crosses a wall; the last safe spot is open ground walked off, cleared by a teleport;
//  - every designed spot is open ground at the exact height it is teleported to, and every ride, door
//    and dismount is driven to its end;
//  - a newer build's save is left alone.
import { test, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { gameWorld } from './gameworld.mjs';

after(unload);

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
beforeEach(() => store.clear());

const DT = 1 / 60;
let M = null;
async function mods() {
  if (M) return M;
  const w = await gameWorld();
  globalThis.document.addEventListener ??= () => {};
  globalThis.window.addEventListener ??= () => {};
  const R = (await import('@dimforge/rapier3d-compat')).default;
  M = {
    ...w, R,
    U: await load('/src/game/unstuck.ts'),
    NP: await load('/src/game/unstuck-shared.ts'),
    S: await load('/src/game/save.ts'),
    Game: (await load('/src/game/game.ts')).Game,
    PlayerController: (await load('/src/game/controller.ts')).PlayerController,
    EventBus: (await load('/src/game/events.ts')).EventBus,
    Director: (await load('/src/game/director.ts')).Director,
    realmAt: (await load('/src/game/director.ts')).realmAt,
    EnemySim: (await load('/src/game/ai/sim.ts')).EnemySim,
    SAFE: (await load('/src/game/ai/safe.ts')).SAFE,
    BOSSES: (await load('/src/game/data/enemies.ts')).BOSSES,
    Mount: (await load('/src/game/mount.ts')).Mount,
    MOUNTS: (await load('/src/game/data/mounts.ts')).MOUNTS,
    heartpine: await load('/src/world/heartpine.ts'),
    heartwood: await load('/src/world/heartwood.ts'),
    doors: await load('/src/world/doors.ts'),
    landing: await load('/src/game/landing.ts'),
  };
  return M;
}

/** A spot of open ground on the forest floor at (x, z). */
function openAt(m, x, z) {
  const f = m.U.floorAt(m.ground, x, 200, z, 0, 400);
  assert.ok(f, `floor at ${x}, ${z}`);
  assert.equal(m.U.footing(m.ground, x, f.y, z), 'open', `open ground at ${x}, ${z}`);
  return { x, y: f.y, z };
}
const LODGE_YARD = [-60, 130];

/**
 * The hunter as src/main.ts drives her: the controller, the physics step, the watcher fed the stick in
 * world space; a rescue (or a teleport) goes through open ground (placeHunter), a rescue to nowhere
 * goes `home` (the quest's respawn).
 */
function rig(m, home) {
  const pc = new m.PlayerController(m.ph, m.layout.waterLevel);
  const u = new m.U.Unstuck(m.ground);
  const freed = [];
  const place = (x, y, z, lift = 0.05) => { const s = u.settle({ x, y, z }) ?? { x, y, z }; pc.teleport(s.x, s.y + lift, s.z); u.reset(s); return s; };
  /** put the body there as it is, no open-ground check (what a solid grown round her, or an old save, does) */
  const placeUnchecked = (x, y, z) => { pc.teleport(x, y, z); u.reset({ x, y, z }); };
  const run = (secs, I = {}, until) => {
    const n = Math.round(secs / DT);
    for (let i = 0; i < n; i++) {
      const it = { x: 0, y: 0, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false, ...I };
      pc.update(DT, it); m.ph.step(DT);
      const p = pc.body.position, v = pc.velocity, ys = Math.sin(it.yaw), yc = Math.cos(it.yaw);
      const fr = u.update(DT, { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, grounded: pc.grounded, sliding: pc.body.sliding, swimming: pc.swimming,
        pushing: Math.hypot(it.x, it.y) > 0.3, pushX: it.x * yc - it.y * ys, pushZ: -it.x * ys - it.y * yc, jump: it.jump });
      if (fr) { freed.push(fr); const to = fr.to ?? home; place(to.x, to.y, to.z); }
      if (until?.()) return (i + 1) * DT;
    }
    return secs;
  };
  const pos = () => pc.body.position;
  return { pc, u, freed, place, placeUnchecked, run, pos, dispose: () => m.ph.remove(pc.body.collider) };
}
/** the stick for a world-space push (x, z) at camera yaw 0 (forward is -z) */
const push = (x, z) => ({ x, y: -z });

/** The farthest she gets in 1.2 s pushed each of four ways from where she stands (put back between). */
function walks(m, r) {
  const at = r.pos().clone();
  let best = 0;
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    r.place(at.x, at.y, at.z, 0); r.run(1.2, push(x, z));
    best = Math.max(best, Math.hypot(r.pos().x - at.x, r.pos().z - at.z));
  }
  return best;
}

// ---- the giants' root flares (the review's probe, ported)
const ray = { o: null };
function giantsOf(m) {
  const trees = m.layout.trees().filter((t) => t.sp === m.layout.Species.Giant && t.r >= 0.1);
  const vol = [...m.ph.volumes];
  assert.equal(vol.length, trees.length, 'every giant\'s flare is a volume');
  return trees.map((tr, i) => ({ tr, h: vol[i] }));
}
/** crossings of one collider's surface along a ray (step past each hit) */
function crossings(m, h, x, y, z, dx, dz) {
  const c = m.ph.world.getCollider(h);
  ray.o ??= new m.R.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
  let n = 0, t0 = 0;
  for (let k = 0; k < 40; k++) {
    ray.o.origin = { x: x + dx * t0, y, z: z + dz * t0 }; ray.o.dir = { x: dx, y: 0, z: dz };
    const t = c.castRay(ray.o, 60, false); if (!(t >= 0)) break; n++; t0 += t + 1e-3;
  }
  return n;
}
/** inside a tube (odd crossings outward in 3 of 4 level directions): the review's test, independent of the game's */
const insideTube = (m, h, x, y, z) => { let odd = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (crossings(m, h, x, y, z, dx, dz) % 2 === 1) odd++; return odd >= 3; };
const giantAt = (m, G, x, y, z) => G.find((g) => Math.hypot(x - g.tr.x, z - g.tr.z) < g.tr.r * 3.2 && insideTube(m, g.h, x, y + 1, z));

test('a giant\'s root flare is solid all through: no spot in it is open ground (the review found 8,635)', async () => {
  const m = await mods(), G = giantsOf(m), L = m.layout;
  let inside = 0, open = 0;
  for (const g of G) {
    const { x: gx, z: gz, r } = g.tr;
    for (let dx = -r * 3; dx <= r * 3; dx += 0.5) for (let dz = -r * 3; dz <= r * 3; dz += 0.5) {
      const x = gx + dx, z = gz + dz, gy = L.groundHeight(x, z);
      if (!insideTube(m, g.h, x, gy + 1, z)) continue;
      inside++;
      if (m.U.footing(m.ground, x, gy + 0.02, z) === 'open') open++;
    }
  }
  console.log(`# flare sweep: ${inside} spots inside, ${open} open`);
  assert.ok(inside > 8000, `the sweep covers the flares (${inside} spots inside)`);
  assert.equal(open, 0);
});

test('no rescue lands in a flare: relocations from blocked spots and Unstuck presses beside the giants (448 and 586 did)', async () => {
  const m = await mods(), G = giantsOf(m), L = m.layout, u = new m.U.Unstuck(m.ground);
  let starts = 0, landed = 0, presses = 0, pressed = 0;
  for (const g of G) {
    const { x: gx, z: gz, r } = g.tr;
    for (let dx = -r * 3; dx <= r * 3; dx += 1) for (let dz = -r * 3; dz <= r * 3; dz += 1) {
      const x = gx + dx, z = gz + dz, gy = L.groundHeight(x, z);
      if (insideTube(m, g.h, x, gy + 1, z)) continue;
      if (m.U.footing(m.ground, x, gy + 0.02, z) === 'open') {
        if (Math.hypot(dx, dz) >= r * 2.6) continue;
        presses++;
        const o = u.escape({ x, y: gy, z }, 1.5);
        if (o && giantAt(m, G, o.x, o.y, o.z)) pressed++;
        continue;
      }
      starts++;
      const o = m.U.nearestOpen(m.ground, x, gy, z, 10, 0);
      if (o && giantAt(m, G, o.x, o.y, o.z)) landed++;
    }
  }
  console.log(`# ${starts} relocations, ${landed} in a flare; ${presses} presses, ${pressed} in a flare`);
  assert.ok(starts > 3000 && presses > 5000, `${starts} relocations, ${presses} presses`);
  assert.equal(landed, 0, 'relocations into a flare');
  assert.equal(pressed, 0, 'Unstuck presses into a flare');
});

// the review's ten hunters set down in a flare (each was still there after 18 s pushing and jumping)
const FLARE_LANDS = [[-14.4, 6.1, 101.0], [95.8, 5.1, 87.5], [28.5, 5.2, -108.6], [-111.7, 9.9, 38.4], [15.1, 1.3, 163.4], [146.9, 8.4, 117.8], [116.2, 11.4, -128.6], [-172.7, 10.5, -62.5], [-62.5, -0.2, 193.2], [109.5, 4.8, -209.6]];

test('a hunter in a flare is freed: the review\'s ten spots, each out within 1 s and staying out, on open ground outside it; pushed and jumping 18 s, never back in', async () => {
  const m = await mods(), G = giantsOf(m), home = openAt(m, ...LODGE_YARD);
  const r = rig(m, home), bad = [];
  try {
    for (const [x, y, z] of FLARE_LANDS) {
      assert.ok(giantAt(m, G, x, y, z), `(${x}, ${y}, ${z}) is in a flare`);
      assert.notEqual(m.U.footing(m.ground, x, y + 0.02, z), 'open');
      // left standing there, the stick let go: out within a second (the watcher's rescue, or the
      // controller's own push out of the flare's hulls), on open ground
      r.freed.length = 0;
      r.placeUnchecked(x, y + 0.05, z);
      const t = r.run(4, {}, () => { const q = r.pos(); return !giantAt(m, G, q.x, q.y, q.z) && m.U.isOpen(m.ground, q.x, q.y + 0.02, q.z); });
      console.log(`# flare land (${x}, ${y}, ${z}): out in ${t.toFixed(2)} s, ${r.freed.map((f) => f.why).join(',') || 'pushed out by the controller'}`);
      r.run(1);
      let p = r.pos();
      if (t > 1 || giantAt(m, G, p.x, p.y, p.z) || m.U.footing(m.ground, p.x, p.y + 0.02, p.z) !== 'open') bad.push(`(${x}, ${y}, ${z}) still: freed ${r.freed.map((f) => f.why)} after ${t.toFixed(2)} s, at (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}) ${giantAt(m, G, p.x, p.y, p.z) ? 'in' : 'out of'} the flare, ${m.U.footing(m.ground, p.x, p.y + 0.02, p.z)}`);
      // pushing and jumping as the review did, 18 s: never in the flare after the first 2 s
      r.placeUnchecked(x, y + 0.05, z);
      let late = 0, f = 0;
      for (const [mx, mz] of [[0, 1], [1, 0], [0, -1], [-1, 0], [0.7, 0.7], [-0.7, -0.7]]) for (let i = 0; i < 180; i++, f++) {
        r.run(DT, { ...push(mx, mz), jump: i % 60 === 0 });
        p = r.pos();
        if (f > 120 && f % 6 === 0 && giantAt(m, G, p.x, p.y, p.z)) late++;
      }
      if (late) bad.push(`(${x}, ${y}, ${z}) pushed: ${late} frames in the flare`);
    }
  } finally { r.dispose(); }
  assert.deepEqual(bad, []);
});

test('a flare spot is never saved, and a save that holds one (an old build\'s) Continues onto open ground outside it', async () => {
  const m = await mods(), G = giantsOf(m), [x, y, z] = FLARE_LANDS[0];
  const g = new m.Game({ bus: new m.EventBus() });
  g.grounds = { open: (a, b, c) => m.U.isOpen(m.ground, a, b, c), stamp: (a, b, c) => m.U.stampAt(m.ground, a, b, c) };
  g.newGame();
  g.where = () => ({ x, y, z, yaw: 0 });
  assert.ok(m.S.Save.save());
  assert.equal(JSON.parse(store.get(m.S.SAVE_KEY)).at, null, 'autosave writes no place in a flare');
  // a save written there with a matching stamp (the first fix wrote these): Continue stands her outside
  const d = g.snapshot(); d.at = { x, y, z, yaw: 1 }; d.world = m.U.stampAt(m.ground, x, y, z);
  store.set(m.S.SAVE_KEY, JSON.stringify(d));
  g.dispose();
  const again = new m.Game({ bus: new m.EventBus() });
  again.grounds = g.grounds;
  assert.ok(again.continueGame());
  const sim = new m.EnemySim(m.world, { bus: again.bus }), dir = new m.Director({ game: again, sim, world: m.world });
  const rp = dir.resumePoint(again.resumeAt, (a, b, c) => m.U.nearestOpen(m.ground, a, b, c));
  const u = new m.U.Unstuck(m.ground), s = u.settle(rp);
  assert.ok(s);
  assert.equal(m.U.footing(m.ground, s.x, s.y + 0.02, s.z), 'open');
  assert.equal(giantAt(m, G, s.x, s.y, s.z), undefined, 'not in the flare');
  dir.dispose(); again.dispose();
});

// ---- the Heartpine's bark
test('the Heartpine: no Unstuck press beside the trunk lands inside its bark (52 of 189 did), and the Heartwood\'s hollows stay open', async () => {
  const m = await mods(), L = m.layout, u = new m.U.Unstuck(m.ground);
  const shell = m.ph.shells[0];
  assert.ok(shell, 'the bark has its inside test');
  const inTrunk = (x, y, z) => { let odd = 0; for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (crossings(m, shell.handle, x, y, z, dx, dz) % 2 === 1) odd++; return odd >= 3; };
  let presses = 0, inside = 0;
  for (let a = 0; a < 360; a += 3) for (const d of [20, 21, 22, 23, 24, 26]) {
    const x = Math.sin(a * Math.PI / 180) * d, z = Math.cos(a * Math.PI / 180) * d, f0 = m.U.floorAt(m.ground, x, L.groundHeight(x, z) + 3, z, 0, 8);
    if (!f0 || inTrunk(x, f0.y + 1, z)) continue;
    presses++;
    const o = u.escape({ x, y: f0.y, z }, 1.5);
    if (o && inTrunk(o.x, o.y + 1, o.z) && m.heartwood.heartRock(o.x, o.y, o.z)) inside++;
  }
  console.log(`# Heartpine: ${presses} presses, ${inside} in the bark`);
  assert.ok(presses >= 180, `${presses} presses`);
  assert.equal(inside, 0);
  // the hollows inside the bark are not the wood: every door and every walking line in the Heartwood
  const hollow = [];
  for (const d of m.heartwood.HEART_DOORS) hollow.push({ id: d.id, x: d.pos[0], y: d.pos[1], z: d.pos[2] });
  for (const rt of m.heartwood.heartRoutes()) rt.pts.forEach((p, i) => hollow.push({ id: `${rt.id}:${i}`, x: p[0], y: p[1], z: p[2] }));
  const wood = hollow.filter((p) => m.U.insideAt(m.ground, p.x, p.y, p.z) !== null).map((p) => p.id);
  assert.ok(hollow.filter((p) => m.heartpine.insideBark(p.x, p.y + 1, p.z)).length > 100, 'the lines are inside the bark');
  assert.deepEqual(wood, [], 'no Heartwood line is in the wood');
});

// the review's hunters set down inside the bark (each still inside after 12 s)
const HEART_LANDS = [[-2.1, 17.4, 25.1], [25.4, 12.8, -3.4], [17.8, 12.5, -10.9], [-15.6, 12.3, -18.4], [-16.3, 13.0, -11.2], [-23.7, 19.1, -5.8], [-20.1, 13.2, 1.9], [-25.9, 12.6, 4.7], [-15.2, 13.0, 16.0], [-9.2, 12.6, 21.4]];

test('a hunter inside the Heartpine\'s bark is freed, out of it, within 2 s (the review\'s spots)', async () => {
  const m = await mods(), home = openAt(m, ...LODGE_YARD), r = rig(m, home), bad = [];
  try {
    for (const [x, y, z] of HEART_LANDS) {
      assert.ok(m.heartpine.insideBark(x, y + 1, z) && m.heartwood.heartRock(x, y, z), `(${x}, ${y}, ${z}) is in the wood`);
      r.freed.length = 0;
      r.placeUnchecked(x, y + 0.05, z);
      const t = r.run(4, push(0, 1), () => r.freed.length > 0);
      const p = r.pos();
      if (!r.freed.length || t > 2 || m.U.insideAt(m.ground, p.x, p.y, p.z) !== null || m.U.footing(m.ground, p.x, p.y + 0.02, p.z) !== 'open') bad.push(`(${x}, ${y}, ${z}): ${r.freed.map((f) => f.why)} ${t.toFixed(2)} s -> (${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
  } finally { r.dispose(); }
  assert.deepEqual(bad, []);
});

// ---- the no-progress watch
/** a cage of thin posts round (x, z): no geometric test sees it (the boxed rays pass between the posts), the body does not fit out */
function cage(m, x, z, g) {
  const hs = [];
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6 + Math.PI / 12; hs.push(m.ph.addBox(x + 0.55 * Math.sin(a), g + 2, z + 0.55 * Math.cos(a), 0.05, 2.5, 0.05, undefined, 'wood')); }
  return hs;
}

test('a trap no test sees: pushed one way it waits, pushed back the other way (or a jump under its lid) it is freed', async () => {
  const m = await mods(), s = openAt(m, ...LODGE_YARD), home = openAt(m, -40, 150);
  const hs = cage(m, s.x, s.z, s.y);
  try {
    for (const second of [push(0, -1), { ...push(0, 1), jump: true }]) {
      if (second.jump) hs.push(m.ph.addBox(s.x, s.y + 1.83 + 0.2, s.z, 0.7, 0.2, 0.7, undefined, 'wood'));
      const r = rig(m, home);
      try {
        r.place(s.x, s.y, s.z, 0);
        assert.equal(m.U.footing(m.ground, s.x, s.y + 0.02, s.z), 'open', 'open ground to every test');
        r.run(0.5);
        // one way only, 4 s: a wall, to the watch; nothing yet
        r.run(4, push(0, 1));
        assert.ok(Math.hypot(r.pos().x - s.x, r.pos().z - s.z) < 0.3);
        assert.deepEqual(r.freed, []);
        const t = r.run(2, second, () => r.freed.length > 0);
        assert.equal(r.freed.length, 1, second.jump ? 'a dead jump' : 'pushed back');
        assert.equal(r.freed[0].why, 'trapped');
        assert.ok(t < 0.6, `freed in ${t.toFixed(2)} s`);
        assert.ok(Math.hypot(r.pos().x - s.x, r.pos().z - s.z) > 0.6, 'out of the cage');
      } finally { r.dispose(); }
    }
  } finally { for (const h of hs) m.ph.remove(h); }
});

test('pushing into a wall for 10 s never moves her; nor into a corner, both walls in turn; nor a jump at it', async () => {
  const m = await mods(), s = openAt(m, -40, 150), home = openAt(m, ...LODGE_YARD);
  const wall = m.ph.addBox(s.x, s.y + 1.5, s.z - 1, 3, 1.5, 0.3, undefined, 'wood'), side = m.ph.addBox(s.x + 1, s.y + 1.5, s.z, 0.3, 1.5, 3, undefined, 'wood');
  const r = rig(m, home);
  try {
    r.place(s.x - 0.3, s.y, s.z + 0.3, 0);
    r.run(0.5);
    r.run(10, push(0, -1));
    assert.deepEqual(r.freed, []);
    r.run(3, push(1, 0));
    r.run(4, push(0, -1));
    r.run(4, push(0.7, -0.7));
    r.run(4, push(1, 0));
    assert.deepEqual(r.freed, [], 'a corner is two walls 90 degrees apart, not a trap');
    // the stick swung away: she walks off, never moved
    const at = r.pos().clone();
    r.run(1, push(-1, 0));
    assert.ok(Math.hypot(r.pos().x - at.x, r.pos().z - at.z) > 2);
    r.run(1, push(0, -1));
    r.run(3, { ...push(0, -1), jump: true });
    assert.deepEqual(r.freed, [], 'a jump at a wall rises: no dead jump');
  } finally { r.dispose(); m.ph.remove(wall); m.ph.remove(side); }
});

test('a spot she goes nowhere on is never kept as safe nor saved, even one no test sees as a trap', async () => {
  const m = await mods(), s = openAt(m, ...LODGE_YARD), home = openAt(m, -40, 150);
  const hs = cage(m, s.x, s.z, s.y), r = rig(m, home);
  try {
    r.place(s.x, s.y, s.z, 0);
    r.run(1.2, push(0, 1));
    assert.equal(r.u.suspect, true);
    assert.equal(r.u.lastSafe, null);
    // the save's place (main.ts game.where): not this spot
    const where = !r.u.suspect && m.U.isOpen(m.ground, r.pos().x, r.pos().y, r.pos().z) ? r.pos() : r.u.lastSafe;
    assert.equal(where, null);
    // freed, walked about: the cage spot never becomes the safe one
    r.run(2, push(0, -1));
    assert.equal(r.freed.length, 1);
    r.run(1.5, push(1, 0));
    assert.ok(r.u.lastSafe);
    assert.ok(Math.hypot(r.u.lastSafe.x - s.x, r.u.lastSafe.z - s.z) > 1);
  } finally { r.dispose(); for (const h of hs) m.ph.remove(h); }
});

test('NO_PROGRESS tells a trap from a wall by pushes NO_PROGRESS.spread apart (more than a corner\'s 90 degrees)', async () => {
  const m = await mods(), { NoProgressWatch, NO_PROGRESS } = m.NP, p = { x: 0, y: 0, z: 0 };
  assert.ok(NO_PROGRESS.spread > Math.PI / 2 && NO_PROGRESS.spread < Math.PI);
  const w = new NoProgressWatch();
  w.reset(p);
  for (let t = 0; t < 3; t += DT) w.step(DT, p, true, 0, 1, false, false);
  for (let t = 0; t < 3; t += DT) w.step(DT, p, true, 1, 0, false, false);
  assert.equal(w.trapped(false), false, 'two walls of a corner');
  for (let t = 0; t < 0.5; t += DT) w.step(DT, p, true, -0.7, -0.7, false, false);
  assert.equal(w.trapped(false), true, 'pushed back the way it came');
});

// ---- rescues
test('a rescue never crosses a wall: buried in a walled yard she goes to the quest\'s respawn, not over the wall', async () => {
  const m = await mods(), s = openAt(m, -40, 150), home = openAt(m, ...LODGE_YARD), { x, z } = s, g = s.y;
  const hs = [
    m.ph.addBox(x, g + 1.5, z + 2.6, 2.9, 1.5, 0.3), m.ph.addBox(x, g + 1.5, z - 2.6, 2.9, 1.5, 0.3),
    m.ph.addBox(x + 2.6, g + 1.5, z, 0.3, 1.5, 2.9), m.ph.addBox(x - 2.6, g + 1.5, z, 0.3, 1.5, 2.9),
    // (the rock rises 14 m: its top is out of a rescue's climb, so the only open ground near is over the wall)
    m.ph.addBox(x, g + 7, z, 2.3, 7, 2.3),
  ];
  const r = rig(m, home);
  try {
    r.placeUnchecked(x, g + 0.05, z);
    r.run(1.5, {}, () => r.freed.length > 0);
    assert.equal(r.freed.length, 1);
    assert.equal(r.freed[0].to, null, 'no reachable open ground: the respawn');
    assert.ok(Math.hypot(r.pos().x - home.x, r.pos().z - home.z) < 1);
    // the Unstuck button from in there: never over the wall either
    assert.equal(r.u.escape({ x, y: g, z }, 1.5), null);
  } finally { r.dispose(); for (const h of hs) m.ph.remove(h); }
});

test('the last safe spot: cleared by a teleport, never (0, 0, 0); walked off, the ground she landed on becomes it', async () => {
  const m = await mods(), s = openAt(m, -40, 150), home = openAt(m, ...LODGE_YARD), r = rig(m, home);
  try {
    r.place(s.x, s.y, s.z, 0);
    assert.equal(r.u.lastSafe, null, 'a teleport clears it');
    r.run(0.4);
    assert.equal(r.u.lastSafe, null, 'standing still keeps nothing');
    r.run(0.8, push(1, 0));
    assert.ok(r.u.lastSafe);
    assert.ok(Math.hypot(r.u.lastSafe.x - s.x, r.u.lastSafe.z - s.z) < 4);
    // a teleport into the air above a rock wider than a rescue's reach: home, not back to that spot
    const rock = m.ph.addBox(s.x + 40, s.y + 60, s.z, 24, 12, 24);
    try {
      r.placeUnchecked(s.x + 40, s.y + 60, s.z);
      assert.equal(r.u.lastSafe, null);
      r.run(1.5, {}, () => r.freed.length > 0);
      assert.ok(Math.hypot(r.pos().x - home.x, r.pos().z - home.z) < 1, 'home');
      assert.ok(Math.hypot(r.pos().x, r.pos().z) > 10, 'never (0, 0, 0)');
    } finally { m.ph.remove(rock); }
  } finally { r.dispose(); }
});

// ---- astride
test('Unstuck astride: off the animal at once (even where the dismount refuses) and onto open ground', async () => {
  const m = await mods(), s = openAt(m, -40, 150), home = openAt(m, ...LODGE_YARD);
  // a pen round the horse: nowhere beside it to step down to
  const { x, z } = s, g = s.y;
  const pen = [m.ph.addBox(x, g + 0.6, z + 1.2, 1.5, 0.6, 0.1), m.ph.addBox(x, g + 0.6, z - 1.2, 1.5, 0.6, 0.1), m.ph.addBox(x + 1.2, g + 0.6, z, 0.1, 0.6, 1.5), m.ph.addBox(x - 1.2, g + 0.6, z, 0.1, 0.6, 1.5)];
  const r = rig(m, home);
  try {
    const horse = new m.Mount({ physics: m.ph, waterY: (a, b) => m.layout.waterLevel(a, b) }, r.pc, m.MOUNTS[0]);
    horse.position.set(x, g, z); horse.state = 'ridden'; horse.inRealm = true;
    r.pc.teleport(x, g + 0.015, z);
    assert.match(horse.action(0), /clear ground/, 'the dismount refuses here');
    assert.equal(horse.aboard, true);
    // main.ts unstuckNow: drop the rider, then the button's escape (else home), through open ground
    horse.dropRider();
    assert.equal(horse.aboard, false);
    assert.equal(horse.state, 'waiting', 'it waits where it stands');
    const to = r.u.escape(r.pos(), 1.5) ?? home;
    r.place(to.x, to.y, to.z);
    const p = r.pos();
    assert.equal(m.U.footing(m.ground, p.x, p.y, p.z), 'open');
    assert.ok(walks(m, r) > 1, 'and she walks');
  } finally { r.dispose(); for (const h of pen) m.ph.remove(h); }
});

test('a dismount is driven to its end: she steps down onto open ground and walks', async () => {
  const m = await mods(), s = openAt(m, -40, 150), home = openAt(m, ...LODGE_YARD), r = rig(m, home);
  try {
    const horse = new m.Mount({ physics: m.ph, waterY: (a, b) => m.layout.waterLevel(a, b) }, r.pc, m.MOUNTS[0]);
    horse.position.set(s.x, s.y, s.z); horse.state = 'ridden'; horse.inRealm = true;
    r.pc.teleport(s.x, s.y + 0.015, s.z);
    assert.equal(horse.action(0), null);
    for (let i = 0; i < 300 && horse.aboard; i++) { horse.move(DT, { x: 0, y: 0, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false }); m.ph.step(DT); }
    assert.equal(horse.aboard, false);
    // main.ts: off the animal, onto open ground
    const f = r.pos(), at = r.place(f.x, f.y, f.z, 0);
    assert.ok(Math.hypot(at.x - f.x, at.z - f.z) < 0.01, 'where she stepped down was open ground already');
    assert.equal(m.U.footing(m.ground, at.x, at.y + 0.02, at.z), 'open');
    assert.ok(walks(m, r) > 1);
  } finally { r.dispose(); }
});

test('the mount\'s place survives a deep Continue: judged when its realm is built, not dropped before', async () => {
  const m = await mods(), s = openAt(m, -40, 150);
  const mount = { id: 'horse', aboard: false, x: s.x, y: s.y, z: s.z, yaw: 0, world: m.U.stampAt(m.ground, s.x, s.y, s.z) };
  let surface = false;
  const grounds = {
    // (a deep Continue: the surface is not built yet, so nothing there is open and every stamp differs)
    open: (x, y, z) => (y < -15 || surface) && m.U.isOpen(m.ground, x, y, z),
    stamp: (x, y, z) => (y < -15 || surface ? m.U.stampAt(m.ground, x, y, z) : '0000000000000000'),
    ready: (x, y, z) => y < -15 || surface,
  };
  const g = new m.Game({ bus: new m.EventBus() });
  g.newGame(); g.mounts.add('horse');
  g.liveJourney = () => ({ weapon: 'rifle', mount });
  g.where = () => ({ x: 50, y: -58, z: -20, yaw: 0 });
  assert.ok(m.S.Save.save());
  g.dispose();
  const again = new m.Game({ bus: new m.EventBus() });
  again.grounds = grounds;
  assert.ok(again.continueGame());
  assert.deepEqual(again.journey.mount, mount, 'kept while the surface is not built');
  // the surface built (main.ts resumeMount): judged now, and kept
  surface = true;
  assert.equal(again.mountPlaceOk(again.journey.mount), true);
  // and in a world that changed there, dropped then (not before)
  assert.equal(again.mountPlaceOk({ ...mount, world: 'fedcba9876543210' }), false);
  again.dispose();
});

// ---- designed spots, at the exact height they are teleported to, and every exit driven to its end
function directorAsMain(m, game) {
  const sim = new m.EnemySim(m.world, { bus: game.bus }), dir = new m.Director({ game, sim, world: m.world });
  return { sim, dir };
}

test('every designed respawn and Continue is open ground at the exact height it teleports to, and she walks', async () => {
  const m = await mods(), home = openAt(m, ...LODGE_YARD);
  const game = new m.Game({ bus: new m.EventBus(), persist: false });
  game.newGame(false);
  const { dir } = directorAsMain(m, game);
  const ids = [...new Set([...m.SAFE.map((s) => s.loc), ...Object.values(m.BOSSES).map((b) => b.arena), 'start'])];
  const bad = [], spots = [];
  for (const id of ids) {
    game.player.safeLoc = id;
    const c = dir.resumePoint(null);
    spots.push({ id: `Continue ${id}`, x: c.x, y: c.y + 0.1, z: c.z });   // main.ts: placeHunter(r, 0.1)
    const l = dir.locOf(id);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      dir.fellAt.x = l.x + Math.sin(a) * 30; dir.fellAt.y = l.y; dir.fellAt.z = l.z + Math.cos(a) * 30;
      const p = dir.respawnPoint();
      spots.push({ id: `respawn ${id} ${k * 45}`, x: p.x, y: p.y + 0.2, z: p.z });   // director.onRespawn: + 0.2
    }
  }
  for (const s of spots) { const f = m.U.footing(m.ground, s.x, s.y, s.z); if (f !== 'open') bad.push(`${s.id}: ${f} (${s.x.toFixed(1)}, ${s.y.toFixed(2)}, ${s.z.toFixed(1)})`); }
  assert.deepEqual(bad, []);
  assert.ok(ids.length >= 20);
  // a sample of them walked from (every tenth)
  const r = rig(m, home), lame = [];
  try {
    for (const s of spots.filter((_, i) => i % 10 === 0)) {
      if (m.realmAt(s.x, s.y + 1, s.z) === 'mines' || s.y < -15) { /* the mines too */ }
      r.place(s.x, s.y, s.z, 0); r.run(0.3);
      if (walks(m, r) < 0.8) lame.push(s.id);
    }
  } finally { r.dispose(); }
  assert.deepEqual(lame, []);
  dir.dispose(); game.dispose();
});

test('every door\'s far side is open ground at the exact height it teleports to (d.y + 0.15)', async () => {
  const m = await mods();
  const { MINE_DOORS } = await load('/src/world/mineplan.ts');
  const list = [...m.doors.DOORS.map((d) => ({ id: d.id, x: d.x, y: d.y, z: d.z })), ...MINE_DOORS.map((d) => ({ id: d.id, x: d.pos[0], y: d.pos[1], z: d.pos[2] })), ...m.heartwood.HEART_DOORS.map((d) => ({ id: d.id, x: d.pos[0], y: d.pos[1], z: d.pos[2] }))];
  assert.ok(list.length >= 10, `${list.length} doors`);
  const bad = [], u = new m.U.Unstuck(m.ground);
  for (const d of list) {
    const f = m.U.footing(m.ground, d.x, d.y + 0.15, d.z);
    if (f === 'open') continue;
    // (a door set on layout's smooth groundHeight can stand under the land: settle puts it on top)
    const s = u.settle({ x: d.x, y: d.y + 0.15, z: d.z });
    if (!s || m.U.footing(m.ground, s.x, s.y + 0.02, s.z) !== 'open' || Math.hypot(s.x - d.x, s.z - d.z) > 1.5) bad.push(`${d.id}: ${f}, settles to ${s ? `(${s.x.toFixed(1)}, ${s.y.toFixed(2)}, ${s.z.toFixed(1)})` : 'nowhere'}`);
  }
  assert.deepEqual(bad, []);
});

test('every ride is driven to its end: she steps off onto open ground and walks', async () => {
  const m = await mods(), home = openAt(m, ...LODGE_YARD);
  const { RIDE_PATHS } = m.doors;
  const { DEEP_LIFT_PATH } = await load('/src/world/mineplan.ts');
  const { CART_PATH } = await load('/src/world/minerail.ts');
  const { CANOPY_ZIPS, LIFT_PATH } = await load('/src/world/canopy.ts');
  const game = new m.Game({ bus: new m.EventBus(), persist: false });
  game.newGame(false);
  const { dir } = directorAsMain(m, game);
  // main.ts: the rides' paths
  RIDE_PATHS.cart_glimmer = CART_PATH; RIDE_PATHS.deep_lift = DEEP_LIFT_PATH; if (LIFT_PATH.length > 1) RIDE_PATHS.whisper_lift = LIFT_PATH;
  for (const z of CANOPY_ZIPS) RIDE_PATHS[z.id] = z.pts;
  for (const id in RIDE_PATHS) { try { dir.setRidePath(id, RIDE_PATHS[id].map(([x, y, z]) => ({ x, y, z }))); } catch { /* a cable with no ride of its own */ } }
  const ends = [];
  dir.onRideEnd = (id, p0) => { const p = m.landing.stepOff(m.world, p0.x, p0.y, p0.z, dir.rideDest(id)); ends.push({ id, ...p }); };
  const r = rig(m, home), bad = [];
  try {
    for (const s of dir.rideList) {
      if (!dir.startRide(s)) continue;
      dir.tickRide(s.path.dur + 1);
      const e = ends.at(-1);
      assert.equal(e?.id, s.def.id, `${s.def.id} ended`);
      const f = m.U.footing(m.ground, e.x, e.y + 0.05, e.z);   // main.ts: placeHunter(stepOff, 0.05)
      const at = r.place(e.x, e.y, e.z);
      r.run(0.3);
      const w = walks(m, r);
      if (f !== 'open' || w < 0.8) bad.push(`${s.def.id}: ${f} at (${e.x.toFixed(1)}, ${e.y.toFixed(2)}, ${e.z.toFixed(1)}), settled ${Math.hypot(at.x - e.x, at.z - e.z).toFixed(2)} m, walks ${w.toFixed(2)} m`);
    }
  } finally { r.dispose(); }
  assert.deepEqual(bad, []);
  assert.ok(ends.length >= 8, `${ends.length} rides`);
  dir.dispose(); game.dispose();
});

test('a teleport into a solid lands on open ground near it, on top or beside', async () => {
  const m = await mods(), s = openAt(m, -40, 150), u = new m.U.Unstuck(m.ground);
  const rock = m.ph.addBox(s.x, s.y + 0.6, s.z, 0.8, 0.8, 0.8, undefined, 'stone');
  try {
    const p = u.settle(s);
    assert.ok(p);
    assert.equal(m.U.footing(m.ground, p.x, p.y + 0.02, p.z), 'open');
    assert.ok(Math.hypot(p.x - s.x, p.z - s.z) < 3);
  } finally { m.ph.remove(rock); }
  // feet under the land (a remaster raised it, or a spot on layout's smooth height): stood on top
  const under = { x: s.x, y: s.y - 0.6, z: s.z };
  assert.equal(m.U.footing(m.ground, under.x, under.y, under.z), 'buried');
  const p = u.settle(under);
  assert.ok(p && Math.abs(p.y - s.y) < 0.05 && Math.hypot(p.x - s.x, p.z - s.z) < 0.01, 'on the land above');
});

test('the under-the-land test reads the land\'s collider exactly (Terrain.heightAt), not layout\'s smooth height', async () => {
  const m = await mods(), land = m.ph.ground;
  let worst = 0;
  for (let i = 0; i < 2000; i++) {
    const x = Math.sin(i * 12.9898) * 240, z = Math.cos(i * 78.233) * 240, h = land.height(x, z);
    const c = m.ph.world.getCollider(land.handle), t = c.castRay(new m.R.Ray({ x, y: h + 5, z }, { x: 0, y: -1, z: 0 }), 20, false);
    if (t >= 0) worst = Math.max(worst, Math.abs(h + 5 - t - h));
  }
  assert.ok(worst < 0.01, `worst ${worst}`);
});

// ---- several builds share one origin
test('a newer build\'s save is left alone: not loaded, not removed by a load, reset or New game, never written over', async () => {
  const m = await mods();
  const newer = JSON.stringify({ v: m.S.SAVE_VERSION + 1, player: { level: 9 }, future: true });
  store.set(m.S.SAVE_KEY, newer);
  const g = new m.Game({ bus: new m.EventBus() });
  assert.equal(g.hasSave(), false, 'Continue does not offer it');
  assert.equal(g.continueGame(), false, 'not loaded');
  assert.equal(store.get(m.S.SAVE_KEY), newer, 'not removed by the load');
  g.newGame();
  assert.equal(store.get(m.S.SAVE_KEY), newer, 'New game does not write over it');
  assert.equal(m.S.Save.save(), false, 'save() refuses');
  m.S.Save.reset();
  assert.equal(store.get(m.S.SAVE_KEY), newer, 'reset leaves it');
  g.dispose();
  // an older one is dropped
  store.set(m.S.SAVE_KEY, JSON.stringify({ v: 1, player: {} }));
  assert.equal(m.S.Save.peek(), null);
  assert.equal(store.has(m.S.SAVE_KEY), false);
});
