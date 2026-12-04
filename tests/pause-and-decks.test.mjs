import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { forestWorld } from './forestworld.mjs';

after(unload);

test('pausing a mount preserves the seat, transition timer, gait and world position', async () => {
  const { Mount } = await load('/src/game/mount.ts');
  for (const state of ['ridden', 'mounting', 'dismounting', 'coming']) {
    const rider = { frozen: true, frames: [], update(dt) { this.frames.push(dt); } };
    const mount = { player: rider, state, aboard: state !== 'coming', speed: 6,
      timer: 0.2, cruise: 2, stable() { throw Error('unexpected dismount'); } };
    Mount.prototype.move.call(mount, 0, {});
    assert.deepEqual([mount.state, mount.speed, mount.timer, mount.cruise], [state, 6, 0.2, 2]);
    assert.deepEqual(rider.frames, [0]);
  }
});

test('each lookout flight has exactly one traversable ramp collider', async () => {
  const { ph, layout } = await forestWorld();
  const { DECKS } = await load('/src/world/kit.ts');
  const ground = layout.groundHeight(layout.CRAG.x, layout.CRAG.z);
  for (let flight = 1; flight <= 4; flight++) {
    const x = layout.CRAG.x + (flight % 2 ? 3.5 : -3.5);
    const y = ground + (flight - 0.5) * 5.2 - 0.11;
    const handles = [];
    ph.overlapSphere({x,y,z:layout.CRAG.z}, 0.04, 1, (_, h) => handles.push(h));
    assert.equal(handles.length, 1, 'ramp count for flight ' + flight);
    assert.ok(DECKS.has(handles[0]), 'walkable flight ' + flight);
  }
});
