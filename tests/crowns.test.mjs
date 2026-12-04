// The camera and the boughs (lane N step 4): the trees' crowns have no colliders, so the third-person
// lens is kept out of them by volumes (src/world/crowns.ts) the rig asks (src/game/rig.ts).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

const SPRUCE = 1, PINE = 0;
const tree = (sp, x, z, s) => ({ x, y: 0, z, s, rot: 0, sp, r: 0.1, variant: 0 });

test('crown volumes: a spruce from its drooping lowest boughs to its tip, a pine high up', async () => {
  const { crownOf, inCrown, CrownField } = await load('/src/world/crowns.ts');
  const sp = crownOf(tree(SPRUCE, 0, 0, 10));
  assert.ok(Math.abs(sp.y0 - 1.3) < 1e-9 && Math.abs(sp.r - 1.55) < 1e-9);
  assert.ok(inCrown(sp, 1, 2, 0), 'among the lower boughs');
  assert.ok(!inCrown(sp, 1, 9.5, 0), 'beside the narrow top');
  assert.ok(!inCrown(sp, 0.5, 1, 0), 'under the lowest boughs');
  const pn = crownOf(tree(PINE, 0, 0, 20));
  assert.ok(!inCrown(pn, 1, 2.5, 0), 'a pine\'s crown is far over the camera');
  assert.ok(inCrown(pn, 1, 16, 0));
  assert.equal(crownOf({ ...tree(3, 0, 0, 160) }), null, 'the giants are left to their colliders');
  // the field answers along a ray
  const f = new CrownField([tree(SPRUCE, 0, 4, 8), tree(SPRUCE, 30, 30, 8)]);
  assert.equal(f.count, 2);
  const o = { x: 0, y: 1.8, z: 0 }, d = { x: 0, y: 0, z: 1 };
  const e = f.enter(o, d, 5);
  assert.ok(e > 2 && e < 3.3, `meets the spruce's boughs ${e.toFixed(2)} m along`);
  assert.equal(f.enter(o, { x: 0, y: 0, z: -1 }, 5), 5, 'nothing the other way');
});

// lane R: the volumes fit the leaves treegen.ts builds now, for every species and variant forest.ts draws
test('crown volumes hold the models\' leaves, and not much air', async () => {
  const T = await load('/src/world/treegen.ts');
  const { crownOf, inCrown } = await load('/src/world/crowns.ts');
  const builders = [T.buildPine, T.buildSpruce, T.buildBirch];
  for (let sp = 0; sp < 3; sp++) for (let v = 0; v < 2; v++) {
    const m = builders[sp](sp * 31 + v * 7 + 3, 0), H = m.height, p = m.leaf.attributes.position.array;
    for (const rot of [0, 1.9]) {
      const c = crownOf({ x: 0, y: 0, z: 0, s: H, rot, sp, r: 0.3, variant: v }), cs = Math.cos(rot), sn = Math.sin(rot);
      let inside = 0, n = 0;
      const pts = [];
      for (let i = 0; i < p.length; i += 3) {
        const x = p[i] * cs + p[i + 2] * sn, y = p[i + 1], z = -p[i] * sn + p[i + 2] * cs;
        n++; pts.push([x, y, z]); if (inCrown(c, x, y, z, 0.25)) inside++;
      }
      assert.ok(inside / n >= 0.85, `species ${sp} variant ${v}: ${(100 * inside / n).toFixed(0)} % of the leaves inside`);
      // air: points of the volume farther than 1.5 m from any leaf
      let vol = 0, air = 0;
      for (let y = c.y0; y <= c.y1; y += H / 24) for (let x = c.x - c.r; x <= c.x + c.r; x += c.r / 5) for (let z = c.z - c.r; z <= c.z + c.r; z += c.r / 5) {
        if (!inCrown(c, x, y, z)) continue;
        vol++; if (!pts.some((q) => Math.hypot(q[0] - x, q[1] - y, q[2] - z) < 1.5)) air++;
      }
      assert.ok(air / vol <= 0.25, `species ${sp} variant ${v}: ${(100 * air / vol).toFixed(0)} % of the volume is air`);
    }
  }
});

async function rig(crowns) {
  const THREE = await load('three');
  const { CameraRig } = await load('/src/game/rig.ts');
  const { CrownField } = await load('/src/world/crowns.ts');
  // open air: nothing solid, nothing thin
  const physics = { sphereCastWhere: (_o, _d, _r, max) => max, isThin: () => false, overlapSphere() {}, labels: new Map() };
  const cam = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 1000);
  const r = new CameraRig(cam, physics);
  if (crowns) r.crowns = new CrownField(crowns);
  r.yaw = 0; r.pitch = 0;   // looking north (-z): the arm runs back south (+z)
  const feet = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 180; i++) r.update(1 / 60, { feet, crouch: false, speed: 0, grounded: true, swimming: false, portrait: false, exclude: -1 });
  return { cam, feet, f: r.crowns };
}

test('the lens stops at a young spruce\'s boughs behind the hunter, not among them', async () => {
  const open = await rig(null);
  const back = open.cam.position.z;
  assert.ok(back > 3, `in the open the arm is long (${back.toFixed(2)} m)`);
  const sp = [tree(SPRUCE, 0, 3.5, 8)];
  const by = await rig(sp);
  const z = by.cam.position.z;
  assert.ok(z < back - 0.8 && z >= 1.25, `pulled in short of the boughs (${z.toFixed(2)} m)`);
  assert.ok(!by.f.at(by.cam.position.x, by.cam.position.y, by.cam.position.z), 'the lens is out of the crown');
  // a tall pine behind: its crown is high over the arm, the arm stays long
  const tall = await rig([tree(PINE, 0, 3.5, 22)]);
  assert.ok(Math.abs(tall.cam.position.z - back) < 0.05, 'a pine\'s crown does not shorten it');
});
