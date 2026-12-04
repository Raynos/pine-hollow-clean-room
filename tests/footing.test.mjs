// Footing: the step-around decision (src/game/footing.ts) and the ground the hunter stands on.
// docs/V2-PLAN.md, lane C step 3; the terrain check is lane C step 5 of the stage-1 brief.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const F = () => load('/src/game/footing.ts');
const room = (side, ahead) => ({ side, ahead });

test('blocked: under 45 % of the asked step is a stop', async () => {
  const { blocked } = await F();
  assert.equal(blocked(0.1, 0.04), true);
  assert.equal(blocked(0.1, 0.05), false);
  assert.equal(blocked(0, 0), false, 'no move asked is never blocked');
});

test('pickSide: the open side wins, a wall is not gone round', async () => {
  const { pickSide } = await F();
  const wide = room(1.3, 1.2), shut = room(0.2, 0), behindWall = room(1.3, 0.3);
  assert.equal(pickSide(wide, shut), 1, 'left open only');
  assert.equal(pickSide(shut, wide), -1, 'right open only');
  assert.equal(pickSide(shut, shut), 0, 'neither side open');
  assert.equal(pickSide(behindWall, behindWall), 0, 'clear sideways but blocked on: a wall');
});

test('pickSide: square on, more room wins; the lean holds a tie', async () => {
  const { pickSide } = await F();
  assert.equal(pickSide(room(1.3, 1.2), room(0.9, 1.2)), 1);
  assert.equal(pickSide(room(0.9, 1.2), room(1.3, 1.2)), -1);
  assert.equal(pickSide(room(0.9, 1.2), room(1.3, 1.2), 1), 1, 'lean left keeps left');
  assert.equal(pickSide(room(1.3, 1.2), room(0.9, 1.2), -1), -1, 'lean right keeps right');
  assert.equal(pickSide(room(0.2, 0), room(1.3, 1.2), 1), -1, 'a lean never picks a shut side');
});

test('roundStep: mostly sideways, a little forward, the asked length', async () => {
  const { roundStep, ROUND } = await F();
  for (const [dx, dz] of [[1, 0], [0, 1], [Math.SQRT1_2, -Math.SQRT1_2]]) {
    for (const side of [1, -1]) {
      const s = roundStep(dx, dz, side, 0.2);
      assert.ok(Math.abs(Math.hypot(s.x, s.z) - 0.2) < 1e-9, 'length kept');
      const fwd = (s.x * dx + s.z * dz) / 0.2, lat = (s.x * -dz + s.z * dx) / 0.2;
      assert.ok(Math.abs(fwd - ROUND.forward) < 1e-9, 'forward share');
      assert.ok(Math.sign(lat) === side && Math.abs(lat) > 0.9, 'sideways to the chosen side');
    }
  }
});

test('chooseSide holds a choice for half a second, then lets go', async () => {
  const { chooseSide, tickHold, ROUND } = await F();
  const h = { side: 0, t: 0 };
  assert.equal(chooseSide(h, room(1.3, 1.2), room(0.9, 1.2)), 1);
  // the right now looks a touch roomier, but the hold keeps the left
  tickHold(h, 0.2);
  assert.equal(chooseSide(h, room(0.9, 1.2), room(1.3, 1.2)), 1);
  // a shut left is never held
  assert.equal(chooseSide(h, room(0.1, 0), room(1.3, 1.2)), -1);
  tickHold(h, ROUND.hold + 0.01);
  assert.equal(h.side, 0, 'hold expired');
  assert.equal(chooseSide(h, room(0.9, 1.2), room(1.3, 1.2)), -1, 'free choice again');
});

test('sideSpot: the ahead probe starts as far over as is clear, capped', async () => {
  const { sideSpot, ROUND } = await F();
  assert.equal(sideSpot(0), 0);
  assert.ok(Math.abs(sideSpot(0.8) - 0.75) < 1e-9);
  assert.equal(sideSpot(5), ROUND.offset);
});

test('footingY: the terrain is judged by its smooth normal, built things by the hit', async () => {
  const { footingY } = await F();
  assert.equal(footingY(true, 0.55, 0.8), 0.8);
  assert.equal(footingY(false, 0.55, 0.8), 0.55);
});

test('slideStep: along a round face at the speed wanted, never head-on or away from it', async () => {
  const { slideStep } = await F();
  // face points back at -z (we walk +z into it); the wish leans left (+x) by 30 degrees
  const s = slideStep(Math.sin(0.52), Math.cos(0.52), 0, -1, 0.1);
  assert.ok(s && Math.abs(s.x - 0.1) < 1e-9 && Math.abs(s.z) < 1e-9, 'all of the step goes along the face');
  assert.equal(slideStep(0, 1, 0, -1, 0.1), null, 'square on: stood at');
  assert.equal(slideStep(Math.sin(0.1), Math.cos(0.1), 0, -1, 0.1), null, 'nearly square on: stood at');
  assert.equal(slideStep(0, -1, 0, -1, 0.1), null, 'walking away is not sliding');
});

test('clamber: a step is stepped, a log to the chest is climbed, a wall is not', async () => {
  const { clamberable, CLAMBER } = await F();
  assert.equal(clamberable(0.3), false, 'the body steps up this itself');
  assert.equal(clamberable(CLAMBER.low), false);
  assert.equal(clamberable(0.9), true, 'a fallen trunk');
  assert.equal(clamberable(CLAMBER.high), true);
  assert.equal(clamberable(CLAMBER.high + 0.01), false, 'a wall');
  assert.equal(clamberable(-1), false, 'nothing found');
});

test('clamberAt: the rise leads the forward travel, and both arrive', async () => {
  const { clamberAt } = await F();
  const s = clamberAt(0, 1, 0.8), e = clamberAt(1, 1, 0.8), m = clamberAt(0.3, 1, 0.8);
  assert.deepEqual([s.y, s.f], [0, 0]);
  assert.ok(Math.abs(e.y - 1) < 1e-9 && Math.abs(e.f - 0.8) < 1e-9);
  assert.ok(m.y >= 0.5 && m.f === 0, 'a third of the way: half up, not yet over the edge');
  for (let t = 0; t < 1; t += 0.05) { const a = clamberAt(t, 1, 0.8), b = clamberAt(t + 0.05, 1, 0.8); assert.ok(b.y >= a.y && b.f >= a.f, 'never goes back'); }
});

test('taperedCapsule: a root span is the hull of its two end spheres', async () => {
  const { taperedCapsule } = await load('/src/world/solids.ts');
  const p = taperedCapsule(0, 0, 0, 2, 10, 1, 0, 0.5);
  let a = 0, b = 0;
  for (let i = 0; i < p.length; i += 3) {
    const da = Math.hypot(p[i], p[i + 1], p[i + 2]), db = Math.hypot(p[i] - 10, p[i + 1] - 1, p[i + 2]);
    if (Math.abs(da - 2) < 1e-6) a++; else if (Math.abs(db - 0.5) < 1e-6) b++; else assert.fail('a point on neither sphere');
  }
  assert.equal(a, b);
  assert.ok(a >= 32, 'enough points to round the hull');
});

test('terrain: the drawn ground and the physics trimesh are the same surface', async () => {
  const { Terrain } = await load('/src/world/terrain.ts');
  const { GRID_HALF } = await load('/src/world/layout.ts');
  const col = Terrain.collider();
  const S = Terrain.STEP;
  // the trimesh grid sits on the drawn grid (same step, same parity, same diagonal)
  const ext = -col.vertices[0];
  assert.ok(Math.abs(((ext - GRID_HALF) / S) % 1) < 1e-9, 'grids share their vertices');
  const draw = Terrain.prototype.chunk.call(null, 0, 0, 4, 4);
  assert.deepEqual([...draw.getIndex().array], [...Terrain.gridIndices(4, 4)], 'same triangle split');
  // every trimesh vertex is the drawn vertex at that spot, and Terrain.heightAt is that surface
  const n = Math.round((ext * 2) / S) + 1;
  const vd = (GRID_HALF * 2) / S + 1;
  let worst = 0;
  for (let j = 0; j < n; j += 7) for (let i = 0; i < n; i += 7) {
    const k = (j * n + i) * 3, x = col.vertices[k], y = col.vertices[k + 1], z = col.vertices[k + 2];
    const ci = Math.round((x + GRID_HALF) / S), cj = Math.round((z + GRID_HALF) / S);
    assert.ok(ci >= 0 && ci < vd && cj >= 0 && cj < vd);
    worst = Math.max(worst, Math.abs(Terrain.heightAt(x, z) - y));
  }
  assert.ok(worst < 1e-4, `heightAt matches the vertices (worst ${worst})`);
  // inside a quad: heightAt is the plane of the trimesh triangle that holds the point
  const tri = (ax, az, bx, bz, cx, cz, x, z) => {
    const ha = Terrain.heightAt(ax, az), hb = Terrain.heightAt(bx, bz), hc = Terrain.heightAt(cx, cz);
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
    return l1 * ha + l2 * hb + (1 - l1 - l2) * hc;
  };
  for (const [x, z] of [[10.3, 20.4], [11.7, 21.9], [-57.2, 115.1], [133.9, 25.2], [-100.6, -99.3]]) {
    const x0 = Math.floor(x / S) * S, z0 = Math.floor(z / S) * S, u = (x - x0) / S, v = (z - z0) / S;
    const want = u + v <= 1 ? tri(x0, z0, x0, z0 + S, x0 + S, z0, x, z) : tri(x0 + S, z0, x0, z0 + S, x0 + S, z0 + S, x, z);
    assert.ok(Math.abs(Terrain.heightAt(x, z) - want) < 1e-4, `(${x}, ${z})`);
  }
});
