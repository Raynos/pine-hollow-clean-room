// The cloak hand-over (lane K's note): an enemy person's simulated cloak became the far body's still
// cape at 16 to 19 m with a pop (the cloth trailing a run, the cape hanging; 18 cm apart on average,
// 54 cm at the most, for a running trapper). Now the still cape is the cloth's own sheet in its still
// hang (chars/cloth.ts Cloak.hangSheet), skinned to the chest and hips as the cloth settles to them,
// and the near body's cloth eases into that hang across the detail band (src/world/personrig.ts).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

async function setup() {
  // the avatar draws its contact shadow on a canvas: a stand-in is enough here
  globalThis.document ??= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
  const THREE = await load('three');
  const { buildPersonRig, DETAIL } = await load('/src/world/personrig.ts');
  const { Cloak, cloakHips } = await load('/src/chars/cloth.ts');
  const { ENEMIES } = await load('/src/game/data/index.ts');
  return { THREE, buildPersonRig, DETAIL, Cloak, cloakHips, ENEMIES };
}

/** mean and largest distance from each point of a to the nearest of b, and back */
function chamfer(a, b) {
  const one = (A, B) => { let s = 0, mx = 0; for (const p of A) { let m = Infinity; for (const q of B) m = Math.min(m, p.distanceToSquared(q)); m = Math.sqrt(m); s += m; mx = Math.max(mx, m); } return [s / A.length, mx]; };
  const [ma, xa] = one(a, b), [mb, xb] = one(b, a);
  return { mean: (ma + mb) / 2, max: Math.max(xa, xb) };
}

test('at the edge of the detail band a running trapper\'s cloth lies in the still hang the cape is skinned to', async () => {
  const { THREE, buildPersonRig, DETAIL, Cloak, cloakHips, ENEMIES } = await setup();
  for (const [id, state, speed] of [['ar_gunner', 'idle', 0], ['ar_skirm', 'chase', 4.5]]) {
    const d = ENEMIES[id], rig = buildPersonRig(d.tint, false, { def: id, seed: 5 });
    const body = { id: 1, pos: { x: 0, y: 0, z: 0 }, yaw: 0.3, vel: { x: Math.sin(0.3) * speed, y: 0, z: Math.cos(0.3) * speed }, scale: 1, attackTarget: { x: 3, y: 1.4, z: 12 }, lastHitDir: { x: 0, y: 0, z: -1 }, groundNormal: { x: 0, y: 1, z: 0 } };
    const pose = { gait: 0, pace: speed / 5, state, t: 0, dur: 1, atk: '', atkId: '', time: 0, hit: 0, phase: 0, aggro: state !== 'idle', dying: 0, body, dt: 1 / 60, camD: 8, focus: null };
    const run = (n, d0, d1) => { for (let i = 0; i < n; i++) { pose.t += 1 / 60; pose.time += 1 / 60; pose.camD = d0 + (d1 - d0) * i / (n - 1); body.pos.x += body.vel.x / 60; body.pos.z += body.vel.z / 60; rig.pose(pose); } };
    const cloth = () => { const g = rig.cur.av.cloak.mesh.geometry.getAttribute('position'), out = []; for (let i = 0; i < g.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(g, i)); return out; };
    // up close it swings free: the running cloth trails well off its hang
    run(120, 8, 8);
    const P = rig.cur.av.person, S = Cloak.hangSheet(P.skel.at('chest'), P.skel.at('hips')), cr = P.skel.at('chest'), hr = P.skel.at('hips');
    const hang = () => {
      const cm = P.bone.chest.matrixWorld, hm = P.bone.hips.matrixWorld, out = [];
      for (let j = 0; j < S.rows; j++) for (let i = 0; i < S.cols; i++) {
        const o = (j * S.cols + i) * 3, w = cloakHips(j / (S.rows - 1));
        const a = new THREE.Vector3(S.pos[o] - cr.x, S.pos[o + 1] - cr.y, S.pos[o + 2] - cr.z).applyMatrix4(cm);
        out.push(a.lerp(new THREE.Vector3(S.pos[o] - hr.x, S.pos[o + 1] - hr.y, S.pos[o + 2] - hr.z).applyMatrix4(hm), w));
      }
      return out;
    };
    const free = chamfer(cloth(), hang());
    if (speed > 0) assert.ok(free.max > 0.1, `${id} ${state}: the cloth swings free up close (${free.max.toFixed(3)} m off its hang)`);
    // backing off to the far edge of the band, it settles into the hang
    run(180, 8, DETAIL.near + DETAIL.band - 0.01);
    assert.equal(rig.cur.near, true);
    const at = chamfer(cloth(), hang());
    assert.ok(at.mean < 0.01 && at.max < 0.02, `${id} ${state}: at the hand-over the cloth is ${at.mean.toFixed(3)} m (at most ${at.max.toFixed(3)}) off the still hang`);
    rig.dispose();
  }
});

test('the still cape is the cloth\'s own sheet in its hang, row for row', async () => {
  const { buildPersonRig, Cloak, ENEMIES } = await setup();
  const d = ENEMIES.ar_gunner, rig = buildPersonRig(d.tint, false, { def: 'ar_gunner', seed: 5 });
  const body = { id: 1, pos: { x: 0, y: 0, z: 0 }, yaw: 0, vel: { x: 0, y: 0, z: 0 }, scale: 1, attackTarget: { x: 0, y: 1.4, z: 12 }, lastHitDir: { x: 0, y: 0, z: -1 }, groundNormal: { x: 0, y: 1, z: 0 } };
  rig.pose({ gait: 0, pace: 0, state: 'idle', t: 0, dur: 1, atk: '', atkId: '', time: 0, hit: 0, phase: 0, aggro: false, dying: 0, body, dt: 1 / 60, camD: 40, focus: null });
  const far = rig.cur, P = far.av.person, cape = far.cape;
  assert.equal(far.near, false);
  const S = Cloak.hangSheet(P.skel.at('chest'), P.skel.at('hips')), pos = cape.geometry.getAttribute('position');
  // the hem row of the outer face, in the bind pose, against the sheet's last row
  const hem = []; for (let i = 0; i < pos.count; i++) hem.push([pos.getX(i), pos.getY(i), pos.getZ(i)]);
  let worst = 0;
  for (let i = 0; i < S.cols; i++) {
    const o = ((S.rows - 1) * S.cols + i) * 3;
    let m = Infinity; for (const p of hem) m = Math.min(m, Math.hypot(p[0] - S.pos[o], p[1] - S.pos[o + 1], p[2] - S.pos[o + 2]));
    worst = Math.max(worst, m);
  }
  assert.ok(worst < 1e-4, `the cape's hem lies on the cloth's hang (${worst})`);
  rig.dispose();
});
