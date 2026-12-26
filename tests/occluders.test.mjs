// Lane W: thin things between the lens and the hunter fade instead of pulling the camera in, and a
// conversation is a two-shot (src/game/occluders.ts, src/game/rig.ts, src/game/stage.ts). The blind
// review (docs/REVIEW-R3-INTERIM.md, G4, M9, broken item 8) saw porch posts and trunks fill the
// third-person picture, the view pulled in onto the hunter by them, and Maren half behind a post.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);
const DT = 1 / 30;

/** A world of upright posts (x, z, r), each a thin collider (handle = index + 1), and maybe one wall. */
function posts(list, wall) {
  // how far a ball of radius R swept from o along d goes before it meets a kept collider
  const sweep = (o, d, R, max, keep) => {
    let best = max;
    list.forEach(([x, z, r], i) => {
      if (keep && !keep(i + 1)) return;
      const fx = o.x - x, fz = o.z - z, a = d.x * d.x + d.z * d.z, b = 2 * (fx * d.x + fz * d.z), c = fx * fx + fz * fz - (r + R) ** 2;
      if (a < 1e-9) return;
      const disc = b * b - 4 * a * c; if (disc < 0) return;
      const t = (-b - Math.sqrt(disc)) / (2 * a); if (t >= 0 && t < best) best = t;
    });
    if (wall && (!keep || keep(99))) { const t = wall(o, d, R); if (t !== null && t < best) best = Math.max(0, t); }
    return best;
  };
  return { sphereCastWhere: (o, d, R, max, _m, _e, keep) => sweep(o, d, R, max, keep), isThin: (h) => h !== 99, overlapSphere() {}, raycast: () => null, labels: new Map() };
}
async function rig(physics) {
  const THREE = await load('three');
  const { CameraRig } = await load('/src/game/rig.ts');
  const cam = new THREE.PerspectiveCamera(60, 16 / 10, 0.1, 1000);
  const r = new CameraRig(cam, physics);
  r.yaw = 0; r.pitch = 0.06;
  return { THREE, r, cam };
}
const input = (feet) => ({ feet, crouch: false, speed: 0, grounded: true, swimming: false, portrait: false, exclude: -1 });

test('a post on the arm, near the lens or near her, never pulls the view in', async () => {
  // yaw 0 looks along -z: the arm runs back along +z, over the right shoulder (+x)
  for (const z of [1.2, 2.2, 3.1]) {
    const { THREE, r, cam } = await rig(posts([[0.45 * z / 3.5, z, 0.13]]));
    const feet = new THREE.Vector3(0, 0, 0);
    for (let i = 0; i < 90; i++) r.update(DT, input(feet));
    const arm = Math.hypot(cam.position.x, cam.position.z);
    assert.ok(arm > 3.3, `a post ${z} m behind her: the arm is ${arm.toFixed(2)} m`);
  }
  // a wall still does
  const { THREE, r, cam } = await rig(posts([], (o, d) => (d.z > 0.1 ? (2.0 - o.z) / d.z : null)));
  const feet = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 90; i++) r.update(DT, input(feet));
  assert.ok(cam.position.z < 2.0, `a wall 2 m behind: the lens at ${cam.position.z.toFixed(2)}`);
});

test('a lens craned high over her, close across the ground, does not hide her', async () => {
  // shut in on every side 1 m out (a giant's root flare at her back, boughs over her): the arm cranes
  // up over her head. On a tall phone screen the review saw her fade out there: the fade read the
  // distance across the ground only, and a lens 0.7 m over her head counted as inside the hood
  const { THREE, r, cam } = await rig(posts([], () => 1.0));
  const feet = new THREE.Vector3(0, 0, 0);
  for (let i = 0; i < 120; i++) r.update(DT, { ...input(feet), portrait: true });
  const across = Math.hypot(cam.position.x, cam.position.z), over = cam.position.y - 1.77;
  assert.ok(across < 0.55 && over > 0.6, `the lens craned over her: ${across.toFixed(2)} m out, ${over.toFixed(2)} m up`);
  assert.ok(r.heroAlpha > 0.5, `lens ${over.toFixed(2)} m over her head: she is drawn at ${r.heroAlpha.toFixed(2)}`);
  // but a lens at her hair (shut in 0.5 m out) still hides her: that is inside her head
  const t = await rig(posts([], () => 0.5));
  for (let i = 0; i < 120; i++) t.r.update(DT, { ...input(feet), portrait: true });
  assert.ok(t.r.heroAlpha < 0.5, `a lens at her hair: she is drawn at ${t.r.heroAlpha.toFixed(2)}`);
});

test('the uprights cut are the thin ones on the line from the lens to her, or at the lens', async () => {
  const { pickOccluders } = await load('/src/game/occluders.ts');
  const u = (x, z, r, label = 'lodge') => ({ x, y: 1.5, z, hh: 1.5, r, handle: 1, label });
  const cam = { x: 0, y: 2, z: 3.5 }, her = { x: 0, y: 0.9, z: 0 };
  const onLine = u(0.1, 1.6, 0.13), aside = u(2.5, 1.6, 0.13), wide = u(0, 1.8, 0.9), atLens = u(0.9, 3.6, 0.2), behind = u(0, -1.5, 0.13);
  const out = pickOccluders([onLine, aside, wide, atLens, behind], cam, her, null, []);
  assert.ok(out.includes(onLine), 'the post between');
  assert.ok(out.includes(atLens), 'the post at the lens');
  assert.ok(!out.includes(aside) && !out.includes(wide) && !out.includes(behind), 'not one beside, a wide pillar, or one behind her');
  // a speaker's line too
  const spk = { x: -1.5, y: 0.9, z: -1.5 }, onSpk = u(-0.8, 0.2, 0.13);
  assert.ok(pickOccluders([onSpk], cam, her, spk, []).includes(onSpk));
  assert.ok(!pickOccluders([onSpk], cam, her, null, []).includes(onSpk));
});

test('the cut: gone across her middle and at the lens, whole behind her and well off the line', async () => {
  const { occCut } = await load('/src/game/occluders.ts');
  const cam = { x: 0, y: 2, z: 3.5 }, h = { s: { x: 0, y: 0.9, z: 0 }, w: 1 };
  assert.equal(occCut({ x: 0, y: 1.45, z: 1.75 }, cam, h, null), 1, 'half way, on the line');
  assert.equal(occCut({ x: 0.3, y: 2.1, z: 3.2 }, cam, h, null), 1, 'beside the lens');
  assert.equal(occCut({ x: 0, y: 0.9, z: -0.6 }, cam, h, null), 0, 'behind her');
  assert.equal(occCut({ x: 1.6, y: 1.4, z: 1.5 }, cam, h, null), 0, 'well to one side');
  assert.equal(occCut({ x: 0, y: 1.45, z: 1.75 }, cam, { s: h.s, w: 0 }, null), 0, 'nothing in first person');
});

test('talking: a two-shot, the speaker clear of the hunter\'s own back, even with the arm cut short', async () => {
  const { Stage } = await load('/src/game/stage.ts');
  // the speaker 2.2 m ahead; a porch roof shortens the arm to 1.75 m, and steeper still to 1 m
  for (const short of [false, true]) {
    const { THREE, r, cam } = await rig(posts([], short ? (_o, d) => (d.y > 0.35 ? 1.0 : 1.75) : null));
    const st = new Stage(r);
    const feet = new THREE.Vector3(0, 0, 0), spk = { x: 0.3, y: 0, z: -2.2 };
    r.yaw = Math.atan2(-(spk.x - feet.x), -(spk.z - feet.z)); r.snap(feet);
    st.talk = { ref: 'x', pos: spk };
    for (let i = 0; i < 150; i++) {
      r.update(DT, input(feet));
      st.update(DT, { ride: null, feet, look: i < 5 ? 0.01 : 0, mounted: false, talking: true, talkYaw: (y, s) => r.talkYaw(feet, s, y, -1, 3.5 * 0.82) });
    }
    const c = cam.position, dx = spk.x - c.x, dz = spk.z - c.z, L = Math.hypot(dx, dz), t = ((feet.x - c.x) * dx + (feet.z - c.z) * dz) / (L * L);
    const off = Math.hypot(feet.x - c.x - dx * t, feet.z - c.z - dz * t);
    assert.ok(off > 0.5, `${short ? 'shut in' : 'open'}: her axis is ${off.toFixed(2)} m off the line to the speaker`);
    // and the speaker is in the picture
    const v = new THREE.Vector3(spk.x, 1.6, spk.z).project(cam);
    assert.ok(Math.abs(v.x) < 0.9 && v.z < 1, `the speaker at ${v.x.toFixed(2)} across the picture`);
  }
});

test('lodge dialogue keeps faces and handoff above the text, and returns aim on a manual look', async () => {
  const { Stage } = await load('/src/game/stage.ts');
  for (const aspect of [1320/820, 874/402, 402/874]) {
    const { THREE, r, cam } = await rig(posts([]));
    cam.aspect = aspect;
    const stage = new Stage(r), feet = new THREE.Vector3(), portrait = aspect < 1;
    const spk = { x: 0, y: 0, z: -1.8 };
    const tick = look => {
      stage.update(DT, { ride: null, feet, look, mounted: false, talking: true,
        talkYaw: (yaw, speaker) => r.talkYaw(feet, speaker, yaw, -1, 2.9, portrait) });
      r.update(DT, { ...input(feet), portrait });
      cam.updateMatrixWorld();
    };
    stage.talk = { ref: 'warden', pos: spk };
    for (let i=0; i<100; i++) tick(0);
    const face = new THREE.Vector3(0, 1.63, -1.8).project(cam);
    const palm = new THREE.Vector3(0.09, 1.39, -1.31).project(cam);
    assert.ok(face.y > 0.25 && face.y < 0.5 && Math.abs(face.x) < 0.35);
    assert.ok(palm.y > -0.34 && Math.abs(palm.x) < 0.75);
    const aim = new THREE.Vector3();
    for (let i=0; i<36; i++) {
      tick(0.02);
      assert.ok(cam.getWorldDirection(aim).dot(r.forward) > 0.9999);
    }
    assert.ok(Math.abs(cam.fov - (portrait ? 84 : 60)) < 0.05);
  }
});

test('talk camera keeps a hanging shield without a collider out of the face line', async () => {
  const { LensProps } = await load('/src/game/lensprops.ts');
  const { THREE, r, cam } = await rig(posts([]));
  r.props = new LensProps();
  const feet = new THREE.Vector3(), speaker = new THREE.Vector3(0, 0, -1.8);
  const face = speaker.clone().setY(1.63);
  const aim = () => {
    r.talkFocus = speaker;
    r.talkYaw(feet, speaker, 0, -1, 2.9);
    for (let i=0; i<90; i++) r.update(DT, input(feet));
  };
  aim();
  const centre = cam.position.clone().lerp(face, 0.86);
  r.props.add(centre.x, centre.y, centre.z, new THREE.Matrix4().elements, 0.085, 0.2, 0.025, 'shield');
  const blocked = () => {
    const dir = face.clone().sub(cam.position), len = dir.length();
    dir.normalize();
    return r.props.ray(...cam.position.toArray(), ...dir.toArray(), len, 0.15) < Infinity;
  };
  assert.ok(blocked());
  aim();
  assert.equal(blocked(), false);
});

test('only posts whose actual surface fades may pass through the arm', async () => {
  const {stubDom} = await import('../scripts/canvas-stub.mjs');
  stubDom();
  const {Physics} = await load('/src/core/physics.ts');
  const {Kit} = await load('/src/world/kit.ts');
  const p=await Physics.create(),k=new Kit(0,0,0);
  k.log('planks',0,0,0,0,2,0,0.22,{solid:true});
  k.log('blocks',3,0,0,3,2,0,0.22,{solid:true});
  k.finish(p,'test');
  assert.equal(p.uprights.length,1);
  const handle=p.uprights[0].handle;
  assert.equal(p.isThin(handle,0.15),false);
  assert.equal(p.isThin(handle,0.6),true);
  p.remove(handle);
  assert.equal(p.isThin(handle,0.6),false);
  assert.equal(p.uprights.length,0);
});

test('field view moves to eye level, keeps the look direction and returns to the previous lens', async () => {
  for(const portrait of [false,true]){
    const {THREE,r,cam}=await rig(posts([])), feet=new THREE.Vector3(2,17,226);
    const frame={...input(feet), portrait};
    r.snap(feet);
    for(let i=0;i<50;i++)r.update(DT,frame);
    const start=cam.position.clone(), lens=cam.fov;
    r.observing=true;
    for(let i=0;i<60;i++)r.update(DT,frame);
    assert.equal(r.fp,1);
    assert.equal(r.wantFP,false);
    assert.ok(Math.abs(cam.fov-(portrait?72:43))<.02);
    assert.ok(Math.hypot(cam.position.x-feet.x,cam.position.z-feet.z)<.01);
    const ray=new THREE.Vector3();
    assert.ok(cam.getWorldDirection(ray).dot(r.forward)>.999);
    r.observing=false;
    for(let i=0;i<90;i++)r.update(DT,frame);
    assert.equal(r.fp,0);
    assert.ok(Math.abs(lens-cam.fov)<.02);
    assert.ok(cam.position.distanceTo(start)<.03);
  }
});
