import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { zone } from './camps.mjs';
import { load, unload } from './load.mjs';

after(unload);

test('the Root Hall compass clears the buttress, turns into the gap, then releases the door', async () => {
  const { rootApproach } = await load('/src/game/thresholds.ts');
  const door = { x: 10.3703, y: 10.7369, z: 29.214 };
  const hunter = { x: 21.3013, y: 10.3116, z: 29.2784 };
  const marker = f => rootApproach(f, door, () => 10);
  const clear = marker(hunter);
  assert.ok(clear.x > hunter.x && clear.z > 61);
  const gap = marker(clear);
  assert.ok(gap.x < door.x && gap.z > 65);
  assert.equal(marker({ x: 10, y: 10, z: 52 }), null);
  assert.equal(marker(gap), null);
  assert.equal(marker(door), null);
  assert.equal(marker({ ...hunter, y: 131 }), null);
  assert.equal(marker({ x: -1, y: 13.4, z: 0 }), null);
});

test('return from the Upper Rings uses the outside gate to the canopy', async () => {
  const { locs } = await zone();
  const { firstThreshold, walkCost } = await load('/src/game/thresholds.ts');
  const { HEART_DOORS } = await load('/src/world/heartwood.ts');
  const position = id => {
    const [x,y,z] = HEART_DOORS.find(d => d.id === id).pos;
    return { x,y,z };
  };
  const upper = position('crown_inside'), chamber = position('sapA_high');
  const gate = locs.loc('crowngate').pos, lodge = locs.loc('lodge').pos;
  assert.equal(walkCost(upper, chamber), Infinity);
  const links = [
    { from: chamber, to: position('sapA_low') },
    { from: position('root_inside'), to: locs.loc('rootdoor').pos },
    { from: upper, to: gate },
    { from: locs.loc('lifttop').pos, to: locs.loc('liftbase').pos },
  ];
  assert.equal(firstThreshold(upper, lodge, links), upper);
});
