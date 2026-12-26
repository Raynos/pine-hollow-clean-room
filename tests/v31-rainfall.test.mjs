import { before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks, stripTypeScriptTypes } from 'node:module';
import * as THREE from 'three';

// Only substitute rainfall's world inputs. Keep real weather, RNG and Three
// buffers without a Vite server or a forest bake.
let Weather, Throughfall, BootTrail, world;
export const shared = { uTime: { value: 1 }, uSoil: { value: .55 } };
export const Terrain = { heightAt: (x,z) => world.heightAt(x,z) };
export const canopyAt = (x,z) => world.canopyAt(x,z);
export const noGrowth = (x,z,pad) => world.noGrowth(x,z,pad);
export const waterLevel = (x,z) => world.waterLevel(x,z);

before(async () => {
  const rain = new URL('../src/world/rainfall.ts', import.meta.url).href;
  const weather = new URL('../src/world/weather.ts', import.meta.url).href;
  const hooks = registerHooks({
    resolve(id, context, next) {
      if (context.parentURL === rain) {
        if (['../core/gfx', './terrain', './layout', './plan'].includes(id))
          return { shortCircuit: true, url: import.meta.url };
        if (id === '../core/noise') return next(id + '.ts', context);
      }
      return next(id, context);
    },
    load(url, context, next) {
      if (url !== weather) return next(url, context);
      // Weather uses constructor parameter properties.
      const source = stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), { mode: 'transform' });
      return { shortCircuit: true, format: 'module', source };
    },
  });
  try {
    ({ Weather } = await import(weather));
    ({ Throughfall, BootTrail } = await import(rain));
  } finally {
    hooks.deregister();
  }
});

const slope = (x, z) => 2 + .1*x - .15*z;
function scene({ heightAt = slope, canopyAt = () => 0, noGrowth = () => false,
                 waterLevel = () => -Infinity } = {}) {
  shared.uTime.value = 1;
  shared.uSoil.value = .55;
  world = { heightAt, canopyAt, noGrowth, waterLevel };
}
function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-5, `${actual} vs ${expected}`);
}

// Include the animation parameters so reseeding a stationary drop fails too.
function drops(points) {
  const { attributes: { position, drop }, drawRange: { count } } = points.geometry;
  assert.ok(count <= position.count && count <= drop.count);
  const rows = [];
  for (let i = 0; i < count; i++) {
    rows.push([position.getX(i), position.getY(i), position.getZ(i),
      drop.getX(i), drop.getY(i), drop.getZ(i), drop.getW(i)]);
  }
  return rows;
}

for (const phone of [false, true]) {
  test(`throughfall keeps world positions and phases across zero and on return (phone=${phone})`, () => {
    scene();
    const rain = new Throughfall(phone);
    const eye = new THREE.Vector3(-.01, 4, -.01);
    rain.update(eye, 720, .6);
    const before = drops(rain.points);
    assert.ok(before.length > 0);
    assert.ok(before.every(([x,,z]) => x >= -12 && z >= -12 && x < 8 && z < 8));
    const overlap = rows => rows.filter(([x,,z]) => x >= -8 && z >= -8 && x < 8 && z < 8);
    assert.ok(overlap(before).length > 0 && overlap(before).length < before.length);
    rain.update(eye.set(.01, 7, .01), 1080, .3);
    const after = drops(rain.points);
    assert.deepEqual(overlap(after), overlap(before));
    assert.ok(after.some(([x,,z]) => x >= 8 || z >= 8));
    rain.update(eye.set(-.01, 4, -.01), 720, .6);
    assert.deepEqual(drops(rain.points), before);
  });
}

test('open sky, roof and water each remove only their own drops and splashes', () => {
  const eye = new THREE.Vector3();
  function sample(options) {
    scene(options);
    const rain = new Throughfall(false);
    rain.update(eye, 720, .6);
    return drops(rain.points);
  }
  const all = sample({});
  const exposed = sample({
    canopyAt: x => Number(x < 0),
    noGrowth: (_, z) => z < 0,
    waterLevel: x => x > 4 ? 10 : -Infinity,
  });
  assert.ok(exposed.length > 0 && exposed.length < all.length);
  assert.deepEqual(exposed, all.filter(([x,,z]) => x >= 0 && x <= 4 && z >= 0));
  for (let i = 0; i < exposed.length; i += 4) {
    const [x,y,z] = exposed[i];
    near(y, slope(x,z));
    for (let part = 0; part < 4; part++) {
      assert.deepEqual(exposed[i+part], [...exposed[i].slice(0,6), part]);
    }
  }
});

test('shelter and steady rain hide drips, returning outside refreshes the same cell', () => {
  scene();
  const rain = new Throughfall(false);
  const eye = new THREE.Vector3();
  const wx = new Weather(false, () => 0);
  rain.update(eye, 720, wx.dripping);
  assert.ok(rain.points.visible);
  const original = drops(rain.points);
  for (const amount of [0, new Weather(true).dripping]) {
    assert.ok(rain.points.visible);
    rain.update(eye, 720, amount);
    assert.equal(rain.points.visible, false);
    wx.advance(10);
    rain.update(eye, 1080, wx.dripping);
    assert.ok(rain.points.visible);
    assert.equal(rain.points.material.uniforms.amt.value, wx.dripping);
    assert.equal(rain.points.material.uniforms.pixels.value, 1080);
    assert.deepEqual(drops(rain.points), original);
  }
});

test('boots alternate across the heading, follow the slope and retain moisture at contact', () => {
  scene();
  const trail = new BootTrail();
  const wx = new Weather(false, () => 0);
  const { position, mark } = trail.mesh.geometry.attributes;
  for (let step = 0; step < 2; step++) {
    shared.uTime.value = 1 + step;
    shared.uSoil.value = wx.soil;
    trail.stamp(-step, slope(-step, 3), 3, Math.PI/2);
    const center = step*15 + 7;
    near(position.getX(center), -step);
    near(position.getZ(center), 3 + (step ? .114 : -.114));
    assert.ok(position.getX(center+6) < position.getX(center-6), 'toe faces -X');
    for (let i = step*15; i < (step+1)*15; i++) {
      near(position.getY(i), slope(position.getX(i), position.getZ(i)) + .008);
      assert.equal(mark.getZ(i), 1 + step);
    }
    wx.advance(90);
  }
  assert.ok(mark.getW(7) > mark.getW(22) && mark.getW(22) > 0);
  trail.update(false);
  assert.equal(trail.mesh.visible, false);
  shared.uTime.value = 24;
  trail.update(true);
  assert.ok(trail.mesh.visible);
  shared.uTime.value = 25;
  trail.update(true);
  assert.equal(trail.mesh.visible, false);
});

test('deck, pond and building steps leave no mark and consume no boot slot', () => {
  scene({
    noGrowth: x => x < -1,
    waterLevel: x => x > 1 ? 5 : -Infinity,
  });
  const trail = new BootTrail();
  trail.stamp(0, 5, 0, 0);
  for (const x of [-2, 2]) trail.stamp(x, slope(x,0), 0, 0);
  trail.update(true);
  assert.equal(trail.mesh.visible, false);
  const { position, mark } = trail.mesh.geometry.attributes;
  assert.ok(mark.array.every(v => v === 0));
  trail.stamp(0, slope(0,0), 0, 0);
  near(position.getX(7), .114);
  assert.ok(mark.getW(7) > 0);
});

test('full boot buffer replaces only the oldest print after a rejected step', () => {
  scene();
  const trail = new BootTrail();
  const { mark } = trail.mesh.geometry.attributes;
  const capacity = mark.count / 15;
  for (let i = 0; i < capacity; i++) {
    shared.uTime.value = i + 1;
    trail.stamp(i, slope(i,0), 0, 0);
  }
  shared.uTime.value++;
  trail.stamp(0, 10, 0, 0);
  trail.stamp(0, slope(0,0), 0, 0);
  for (let i = 0; i < capacity; i++) {
    assert.equal(mark.getZ(i*15 + 7), i === 0 ? capacity + 1 : i + 1);
  }
});

test('a dry stride origin cannot stamp a submerged boot at the bank', () => {
  // The first boot lands 11.4 cm to the right, where the bank is below water.
  scene({ heightAt: x => .01 - .3*x, waterLevel: () => 0 });
  const trail = new BootTrail();
  trail.stamp(0, .01, 0, 0);
  trail.update(true);
  assert.equal(trail.mesh.visible, false);
});
