import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);

test('Maren turns the specimen to the light, holds through a reply, then offers the grip and lowers her hand', async () => {
  globalThis.document ??= {
    createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }),
    createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  };
  const THREE = await load('three');
  const { Avatar } = await load('/src/game/avatar.ts');
  const { MAREN } = await load('/src/chars/person.ts');
  const { WardenHandoff } = await load('/src/world/warden.ts');
  const a = new Avatar({ cloak:false, look:MAREN }), h = new WardenHandoff();
  const pos = new THREE.Vector3(10,3,12), b = a.person.bone;
  const advance = (frames, cue, talk = true) => {
    for (let i = 0; i < frames; i++) {
      const pose = { speed:0, moveYaw:Math.PI, face:Math.PI, grounded:true, crouch:false, swimming:false, vy:0, stride:0 };
      h.pose(a,pose,1/30,talk,cue);
      a.update(1/30,pos,Math.PI,pose,false);
      h.lightFace(a);
    }
  };
  advance(19,'amber');
  const specimen = b.handR.getObjectByName('Heartpine cutting');
  assert.ok(specimen.visible);
  const first = specimen.getWorldQuaternion(new THREE.Quaternion()), headDown = b.head.rotation.x;
  advance(41,'amber');
  assert.ok(first.angleTo(specimen.getWorldQuaternion(new THREE.Quaternion())) > 0.4, 'rolls in the wrist');
  advance(120,undefined);
  assert.ok(specimen.visible, 'the optional question can take as long as the player likes');
  assert.ok(b.head.rotation.x < headDown - 0.12, 'looks up at the player');
  assert.ok(a.person.u.uHeldLight.value.w > 0);
  advance(45,'heartpine');
  advance(40,'revolver');
  const gun = b.handL.getObjectByName('Lodge revolver');
  assert.ok(gun.visible && !specimen.visible);
  assert.equal(a.person.u.uHeldLight.value.w,0);
  const butt = gun.localToWorld(new THREE.Vector3(0,-0.06,0));
  const muzzle = gun.localToWorld(new THREE.Vector3(0,0.052,0.19));
  assert.ok(butt.z > muzzle.z, 'present the grip first');
  advance(28,undefined,false);
  assert.ok(!gun.visible && !specimen.visible);
});

test('close handoff shares the same revolver without a jump, a skip releases it and a distant hunter never reaches', async () => {
  globalThis.document ??= {
    createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }),
    createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  };
  const THREE = await load('three');
  const { Avatar } = await load('/src/game/avatar.ts');
  const { MAREN } = await load('/src/chars/person.ts');
  const { WardenHandoff } = await load('/src/world/warden.ts');
  const maren = new Avatar({ cloak:false, look:MAREN }), ranger = new Avatar({ cloak:false });
  const f = new THREE.Vector3(10,3,12), m = new THREE.Vector3();
  const pose = face => ({ speed:0, moveYaw:face, face, grounded:true, crouch:false, swimming:false, vy:0, stride:0 });
  for (const distance of [1.8, 2.6]) {
    const h = new WardenHandoff(), close = distance < 2;
    const hand = ranger.person.bone.handL, giving = maren.person.bone.handL;
    let gun, moved = false;
    for (let i=0; i<112; i++) {
      const talk = i < 96, p = pose(Math.PI);
      ranger.update(1/30, f, 0, { ...pose(0), hands: h.hunterHands }, false);
      h.pose(maren,p,1/30,talk,talk ? 'revolver' : undefined);
      m.copy(f); m.z -= distance;
      h.approach(m,ranger,p,1/30);
      maren.update(1/30,m,Math.PI,p,false);
      gun ??= giving.getObjectByName('Lodge revolver');
      const prev = gun.getWorldPosition(new THREE.Vector3());
      h.receive(ranger);
      if (gun.parent === hand && !moved) {
        assert.ok(prev.distanceTo(gun.getWorldPosition(new THREE.Vector3())) < 0.001);
        moved = true;
      }
      if (!close) assert.equal(h.hunterHands, undefined);
    }
    assert.equal(moved, close);
    assert.equal(hand.getObjectByName('Lodge revolver'), undefined);
    assert.equal(gun.visible, false);
    assert.equal(h.hunterHands, undefined);
  }
});
