// Lane R: running into a giant's trunk carries the hunter round it, not pins her in its flare
// (src/core/physics.ts faceNormal reads a giant as round; src/game/controller.ts goes round it).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the hunter runs at a giant from eight sides and gets past it every time', async () => {
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const { Physics } = await load('/src/core/physics.ts');
  const ph = await Physics.create();
  const { Terrain } = await load('/src/world/terrain.ts');
  const L = await load('/src/world/layout.ts');
  const { addGiant } = await load('/src/world/solidworld.ts');
  const t = Terrain.collider();
  ph.label = 'terrain';
  ph.ground = { handle: ph.addTrimesh(t.vertices, t.indices, 'ground'), height: Terrain.heightAt, normal: L.groundNormal };
  // the first giant, built by the game's own builder (src/world/solidworld.ts, as World.colliders builds it)
  const tr = L.trees().find((g) => g.sp === L.Species.Giant);
  ph.label = 'giant';
  addGiant(ph, tr);
  ph.label = '';
  const { PlayerController } = await load('/src/game/controller.ts');
  const pc = new PlayerController(ph, () => -100);
  const stuck = [];
  for (const off of [0, 3]) for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, R = tr.r * 2.2 + 5;
    const x = tr.x + Math.sin(a) * R, z = tr.z + Math.cos(a) * R;
    pc.body.teleport(x, Terrain.heightAt(x, z) + 0.2, z);
    const dx = tr.x - x, dz = tr.z - z, d = Math.hypot(dx, dz);
    const yaw = Math.atan2(-(dx + (-dz / d) * off), -(dz + (dx / d) * off));
    let slow = 0, px = x, pz = z;
    for (let f = 0; f < 60 * 6; f++) {
      pc.update(1 / 60, { x: 0, y: 1, yaw, sprint: true, jump: false, crouch: false, aiming: false });
      ph.step(1 / 60);
      const p = pc.body.position, step = Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z;
      if (Math.hypot(p.x - tr.x, p.z - tr.z) < tr.r * 2.2 && step < 0.02) slow++;
    }
    // a second at most standing against it
    if (slow > 60) stuck.push(`off ${off} side ${k}: ${slow} frames`);
  }
  assert.deepEqual(stuck, []);
});
