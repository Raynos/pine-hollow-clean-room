import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the two crowns of each species fit the same middle-distance trunk batch', async () => {
  const T = await load('/src/world/treegen.ts');
  for (const [sp, build] of [T.buildPine, T.buildSpruce, T.buildBirch].entries()) {
    const a = build(sp * 31 + 3, 1), b = build(sp * 31 + 10, 1);
    for (const k in a.bark.attributes) {
      assert.deepEqual(a.bark.attributes[k].array, b.bark.attributes[k].array);
    }
    assert.deepEqual(a.bark.index.array, b.bark.index.array);
    assert.notDeepEqual(a.leaf.attributes.position.array, b.leaf.attributes.position.array);
  }
});

test('shore colonies start at the rendered waterline and the wash fits one compact draw', async () => {
  const { washLine, washGeometry } = await load('/src/world/bank.ts');
  const { Terrain } = await load('/src/world/terrain.ts');
  for (let x = -115; x <= -79; x += 0.25) {
    const z = washLine(x);
    assert.ok(Math.abs(Terrain.heightAt(x, z)) < 0.006);
    assert.ok(Terrain.heightAt(x, z - 0.05) > 0);
    assert.ok(Terrain.heightAt(x, z + 0.05) < 0);
  }
  const g = washGeometry();
  for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite));
  assert.ok(g.index.array.every(i => i < g.attributes.position.count));
  assert.ok(g.index.count / 3 < 42000);
  assert.equal(g.groups.length, 0);
});

test('road vectors keep the wheel marks apart on both sides of South Track', async () => {
  const { roadBed } = await load('/src/world/terrain.ts');
  const { n, half } = (await load('/src/world/layout.ts')).heightfield();
  const tex = roadBed();
  const lane = x => tex.image.data[((half + 236) * n + half + x) * 4];
  assert.ok(lane(1) < 104);
  assert.equal(lane(2), 128);
  assert.ok(lane(3) > 152);
  tex.dispose();
});

test('water contacts reuse four vectors in surface coordinates and game time', async () => {
  const { shared } = await load('/src/core/gfx.ts');
  const { contacts, disturbWater } = await load('/src/world/ripples.ts');
  const ring = contacts.slice(), previous = shared.uTime.value;
  for (let i = 0; i < 6; i++) {
    shared.uTime.value = i + 12;
    disturbWater(-90, 133 + i, 0.4);
  }
  shared.uTime.value = previous;
  assert.equal(contacts.length, 4);
  for (let i = 0; i < 4; i++) assert.equal(contacts[i], ring[i]);
  assert.deepEqual(contacts[1].toArray(), [-90, 138, 17, 0.4]);
});

test('the wolf holds its feet during the growl, then crosses its prints in order', async () => {
  const {wolfMark, RUN_TIME} = await load('/src/game/stillwater.ts');
  const {washGeometry} = await load('/src/world/bank.ts');
  const planted = wolfMark(2.3,'tracks');
  for (let f=139; f<=204; f++) {
    const at = wolfMark(f/60,'tracks');
    assert.equal(at.pace,0);
    for (const axis of ['x','z','yaw','gait']) assert.equal(at[axis],planted[axis]);
  }
  assert.ok(wolfMark(3.15,'tracks').glance > .31);
  const {aWind,uv} = washGeometry().attributes;
  const marks = new Set();
  let last = 0;
  for(let i=0;i<aWind.count;i++) if(aWind.getX(i)<-1.5){
    const t=uv.getX(i);
    assert.ok(t>=last && t<=RUN_TIME+.01);
    last=t;
    marks.add(t);
  }
  assert.ok(marks.size>=12 && last>4.5);
});
