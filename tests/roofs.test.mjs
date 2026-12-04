// Lane W: a roof is not a floor. The blind review (docs/REVIEW-R3-INTERIM.md, broken item 6) stood the
// hunter on the lodge's porch roof after a teleport; a respawn or a jump from the porch rail would do the
// same. Roofs (src/world/kit.ts, the 'roof' boxes and every gable) are colliders she slides down and off.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the hunter set down on a roof slides off it to the ground', async () => {
  const el = () => ({ addEventListener() {}, removeEventListener() {}, style: {}, setAttribute() {}, getContext: () => null });
  globalThis.document ??= { createElementNS: el, createElement: el };
  globalThis.self ??= globalThis;
  const { Physics } = await load('/src/core/physics.ts');
  const { Kit } = await load('/src/world/kit.ts');
  const { PlayerController } = await load('/src/game/controller.ts');
  for (const shape of ['porch', 'gable']) {
    const ph = await Physics.create();
    ph.label = 'terrain';
    ph.addBox(0, -0.5, 0, 30, 0.5, 30, { x: 0, y: 0, z: 0, w: 1 }, 'ground');
    // the lodge's porch roof (src/world/sites.ts, 14 degrees) or a shell's gable (src/world/shell.ts)
    const k = new Kit(0, 0, 0, 0);
    if (shape === 'porch') k.box('roof', 0, 3.12, 0, 3.9, 0.12, 16.6, { roll: -0.24 });
    else k.gable(0, 3, 0, 6, 8, 2.2, { over: 0.7 });
    k.finish(ph, 'lodge');
    ph.label = '';
    const pc = new PlayerController(ph, () => 0);
    const x = shape === 'porch' ? 0 : 1.2, top = shape === 'porch' ? 3.3 : 4.8;
    pc.body.teleport(x, top + 0.3, 0);
    for (let f = 0; f < 60 * 4; f++) {
      pc.update(1 / 60, { x: 0, y: 0, yaw: 0, sprint: false, jump: false, crouch: false, aiming: false });
      ph.step(1 / 60);
    }
    const p = pc.body.position;
    assert.ok(p.y < 0.3, `on the ${shape} roof after 4 s idle she stands ${p.y.toFixed(2)} m up`);
  }
});
