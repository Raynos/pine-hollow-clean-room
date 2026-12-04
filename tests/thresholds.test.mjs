import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { zone } from './camps.mjs';
import { load, unload } from './load.mjs';

after(unload);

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
