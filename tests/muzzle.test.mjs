// Shots drawn from the drawn muzzle (lane K's note: the tracer started at the sim's origin, behind
// the barrel). Over the shoulder the player's tracer and flash leave the hunter's gun as the gear
// mesh draws it (src/game/avatar.ts muzzle, src/game/arsenal.ts); was the hands point, 0.24 to 0.33 m
// off it. An enemy's shot is drawn from its rig's muzzle and eased onto its flight (src/world/creatures.ts
// shotDrawn); it appeared 0.3 m beside the barrel, from a start 0.75 m behind it.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the hunter\'s drawn muzzle is the end of the barrel in her hand', async () => {
  globalThis.document ??= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
  const THREE = await load('three');
  const { Avatar } = await load('/src/game/avatar.ts');
  const av = new Avatar({ phone: true });
  const all = ['lever', 'pistol', 'revolver', 'ar15', 'crossbow', 'thunderbore', 'bow'];
  // the barrel's end in the right hand's frame, as the enemy people's rig has it by hand (src/world/personrig.ts MUZZLE)
  const want = { lever: [0.022, -0.845, 0.04], pistol: [0.022, -0.26, 0.08], revolver: [0.022, -0.33, 0.086] };
  const o = new THREE.Vector3();
  for (const w of all) {
    av.setCarry(all, w, []); av.person.root.updateMatrixWorld(true);
    const ok = av.muzzle(o);
    if (w === 'bow') { assert.equal(ok, false, 'a bow has no muzzle'); continue; }
    assert.ok(ok, w);
    const local = o.clone().applyMatrix4(av.person.bone.handR.matrixWorld.clone().invert());
    if (want[w]) assert.ok(local.distanceTo(new THREE.Vector3(...want[w])) < 0.005, `${w}: ${local.toArray().map((x) => x.toFixed(3))}`);
    // a long gun's muzzle lies well down the fingers, a handgun's short of that
    assert.ok(-local.y > (w === 'pistol' || w === 'revolver' ? 0.2 : 0.45), `${w} reaches ${(-local.y).toFixed(3)} m from the hand`);
  }
  // nothing drawn: no muzzle
  av.setCarry(all, null, []);
  assert.equal(av.muzzle(o), false);
});

test('an enemy shot is drawn leaving the muzzle and eases onto its flight', async () => {
  const THREE = await load('three');
  const { shotDrawn, SHOT_EASE } = await load('/src/world/creatures.ts');
  // the sim starts the shot 0.75 m behind the barrel and 0.3 m to the side; it flies at 45 m/s along +x
  const start = new THREE.Vector3(0, 1.2, 0), muzzle = new THREE.Vector3(0.75, 1.2, 0.3), off = muzzle.clone().sub(start);
  const at = (age) => shotDrawn(new THREE.Vector3(), { x: start.x + 45 * age, y: start.y, z: start.z }, off, age);
  assert.ok(at(0).distanceTo(muzzle) < 1e-9, 'it leaves the drawn muzzle');
  // never drawn behind the barrel
  for (let t = 0; t <= SHOT_EASE + 0.05; t += 1 / 60) assert.ok(at(t).x >= muzzle.x - 1e-9, `at ${t.toFixed(3)} s it is ahead of the muzzle`);
  // after the ease it is exactly where the sim has it
  const late = at(SHOT_EASE + 0.01);
  assert.ok(Math.abs(late.x - (start.x + 45 * (SHOT_EASE + 0.01))) < 1e-9 && late.z === start.z);
  // no offset (a beast's shot, a lob): the sim's own position
  assert.ok(shotDrawn(new THREE.Vector3(), { x: 1, y: 2, z: 3 }, undefined, 0).equals(new THREE.Vector3(1, 2, 3)));
});
