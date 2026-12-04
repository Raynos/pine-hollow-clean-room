// Enemy people (src/world/personpose.ts, personrig.ts): every state and attack the human behaviours can
// emit maps to a pose of its own, Garrick Vane's attacks each wind up differently, and the rig itself
// poses every one of them without a NaN, a frozen frame or a body left standing when it should lie.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, unload } from './load.mjs';

after(unload);

// the sim's own list of states, read from its contract so a new state cannot slip past
const STATES = [...readFileSync(new URL('../src/game/ai/types.ts', import.meta.url), 'utf8').match(/export type EnemyState =([^;]+);/)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
const PEOPLE = ['ar_gunner', 'ar_skirm', 'b_chief'];

test('the sim states are all known', () => {
  assert.ok(STATES.length >= 13, STATES.join());
  for (const s of ['idle', 'alert', 'windup', 'attack', 'recover', 'stagger', 'dying']) assert.ok(STATES.includes(s), s);
});

test('every state and attack of the poacher, the trapper and Garrick Vane maps to a pose', async () => {
  const { poseKey, POSE_KEYS, heldFor } = await load('/src/world/personpose.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  let n = 0;
  for (const id of PEOPLE) {
    const d = ENEMIES[id];
    assert.equal(d.archetype, 'human', id);
    const atks = [...d.attacks.map((a) => [a.kind, a.id]), ['', '']];
    for (const state of STATES) for (const [atk, atkId] of atks) for (const aggro of [false, true]) {
      const k = poseKey({ state, atk, atkId, aggro, boss: d.behavior === 'boss', dying: 0 });
      assert.ok(POSE_KEYS.includes(k), `${id} ${state} ${atkId}: ${k}`);
      assert.ok(['main', 'side', 'pot', 'knife', 'keg', 'none'].includes(heldFor(k)));
      n++;
    }
    // an attack under way always has a pose of its own, never the plain ready stance
    for (const a of d.attacks) for (const state of ['windup', 'attack', 'recover']) {
      const k = poseKey({ state, atk: a.kind, atkId: a.id, aggro: true, boss: d.behavior === 'boss', dying: 0 });
      assert.notEqual(k, 'ready', `${id} ${a.id} ${state}`);
    }
  }
  assert.ok(n > 200, `${n} combinations`);
  // the gunner's shot: aim (the tell), fire, work the lever
  const g = (state) => poseKey({ state, atk: 'shot', atkId: 'rifle', aggro: true, boss: false, dying: 0 });
  assert.deepEqual(['windup', 'attack', 'recover'].map(g), ['aim', 'fire', 'work']);
  // dying, at any moment, is the fall
  assert.equal(poseKey({ state: 'attack', atk: 'shot', atkId: 'rifle', aggro: true, boss: false, dying: 0.3 }), 'fall');
  assert.equal(poseKey({ state: 'dead', atk: '', atkId: '', aggro: false, boss: false, dying: 0 }), 'fall');
});

test("Garrick Vane's phase attacks each wind up in their own way", async () => {
  const { poseKey } = await load('/src/world/personpose.ts');
  const { ENEMIES, BOSSES } = await load('/src/game/data/index.ts');
  const d = ENEMIES.b_chief, used = new Set(BOSSES.bs_chief.phases.flatMap((p) => p.attacks));
  const winds = d.attacks.filter((a) => used.has(a.id)).map((a) => poseKey({ state: 'windup', atk: a.kind, atkId: a.id, aggro: true, boss: true, dying: 0 }));
  assert.equal(winds.length, used.size);
  assert.equal(new Set(winds).size, winds.length, winds.join());
});

test('the rig poses every state and attack: finite bones, never frozen, standing until it falls and lying after', async () => {
  // the avatar draws its contact shadow on a canvas: a stand-in is enough here
  globalThis.document ??= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
  const THREE = await load('three');
  const { buildPersonRig } = await load('/src/world/personrig.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  for (const id of PEOPLE) {
    const d = ENEMIES[id], rig = buildPersonRig(d.tint, d.behavior === 'boss', { def: id, seed: 5 });
    const body = { id: 1, pos: { x: 0, y: 0, z: 0 }, yaw: 0.3, vel: { x: 0, y: 0, z: 0 }, scale: 1, attackTarget: { x: 3, y: 1.4, z: 12 }, lastHitDir: { x: 0, y: 0, z: -1 }, groundNormal: { x: 0, y: 1, z: 0 } };
    const pose = { gait: 0, pace: 0, state: 'idle', t: 0, dur: 1, atk: '', atkId: '', time: 0, hit: 0, phase: 0, aggro: true, dying: 0, body, dt: 1 / 60, camD: 5, focus: { x: 3, y: 0, z: 12 } };
    const bones = () => { const out = []; rig.mesh.traverse((o) => { if (o.isBone && o.parent && o.visible !== false) out.push(o); }); return out; };
    const snap = () => { rig.mesh.updateMatrixWorld(true); return bones().map((b) => b.matrixWorld.elements.slice(12, 15)).flat(); };
    const step = (s) => { for (let t = 0; t < s; t += 1 / 60) { pose.t += 1 / 60; pose.time += 1 / 60; if (pose.state === 'dying') pose.dying = Math.min(1, pose.t / pose.dur); rig.pose(pose); } };
    const head = () => { const v = new THREE.Vector3(); rig.head.getWorldPosition(v); return v.y; };
    const atks = [...d.attacks.map((a) => [a.kind, a.id]), ['', '']];
    for (const state of STATES.filter((s) => s !== 'dying' && s !== 'dead')) for (const [atk, atkId] of atks) {
      Object.assign(pose, { state, atk, atkId, t: 0, dur: 0.8 });
      step(0.25); const a = snap(); step(0.3); const b = snap();
      assert.ok(a.length > 40 && a.every(Number.isFinite) && b.every(Number.isFinite), `${id} ${state} ${atkId}: finite`);
      assert.ok(a.some((x, i) => Math.abs(x - b[i]) > 1e-5), `${id} ${state} ${atkId}: moves`);
      assert.ok(head() > 0.9, `${id} ${state} ${atkId}: stands (crouched at the least) (head at ${head().toFixed(2)})`);
    }
    // it falls away from the shot (lane K's note: it always fell forward): shot from behind, onto its
    // face by way of its knees; shot from in front, over backwards
    for (const [from, dir] of [['behind', 1], ['in front', -1]]) {
      body.id++; body.lastHitDir = { x: Math.sin(0.3) * dir, y: 0, z: Math.cos(0.3) * dir };
      Object.assign(pose, { state: 'stagger', t: 0, dur: 0.2, dying: 0 }); step(0.05);
      Object.assign(pose, { state: 'dying', atk: '', atkId: '', t: 0, dur: 1.5, dying: 0 });
      step(0.3); const mid = head(); step(0.6); const down = head();
      const hv = new THREE.Vector3(); rig.head.getWorldPosition(hv);
      const away = hv.x * body.lastHitDir.x + hv.z * body.lastHitDir.z;
      if (dir > 0) assert.ok(mid < 1.45 && mid > 0.6, `${id} shot from ${from}: on its knees, head at ${mid.toFixed(2)}`);
      assert.ok(down < 0.5, `${id} shot from ${from}: lying down, head at ${down.toFixed(2)}`);
      assert.ok(away > 0.6, `${id} shot from ${from}: its head lies ${away.toFixed(2)} m away from the shot`);
    }
    rig.dispose();
  }
});
