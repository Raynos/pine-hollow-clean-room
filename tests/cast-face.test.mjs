import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
import { stubDom } from '../scripts/canvas-stub.mjs';
after(unload);

// The closed eyelid must actually hide the cornea, not just move a bone.
// Cast against the deformed geometry at the centre of both pupils.
test('a blink covers each eye and then reveals it again on both detail levels', async () => {
  stubDom();
  const THREE = await load('three');
  const { Avatar } = await load('/src/game/avatar.ts');
  const { MAREN, NPC_LOOKS } = await load('/src/chars/person.ts');
  const { MAT } = await load('/src/chars/build.ts');
  for (const look of [MAREN, NPC_LOOKS.elf_archer.look, NPC_LOOKS.dwarf_smith.look, NPC_LOOKS.miller.look, { ...MAREN, face:{...MAREN.face,eye:1.25} }]) for (const phone of [false,true]) {
    const a = new Avatar({look, phone, cloak:false});
    const { mesh, bone } = a.person;
    const pos = new THREE.Vector3();
    const pose = {speed:0,moveYaw:0,face:0,grounded:true,crouch:false,swimming:false,vy:0,stride:0};
    const seen = [];
    a.anim.blinkT = .27;
    for(let n=0; n<12; n++){
      a.update(1/30,pos,0,pose,false);
      if(![0,3,4,10].includes(n)) continue;
      const dir = new THREE.Vector3(0,0,1).transformDirection(bone.head.matrixWorld);
      const frame = [];
      for (const eye of [bone.eyeL,bone.eyeR]) {
        const origin = eye.getWorldPosition(new THREE.Vector3()).addScaledVector(dir,.12);
        const ray = new THREE.Raycaster(origin, dir.clone().negate(),0,.13);
        const first = ray.intersectObjects([mesh],false)[0];
        frame.push(first && mesh.geometry.attributes.aMat.getX(first.face.a));
      }
      seen.push(frame);
    }
    const open = [MAT.eye,MAT.eye], closed = [MAT.skin,MAT.skin];
    assert.deepEqual(seen,[open,closed,closed,open],String(look.hairStyle)+(phone?' distant':' close'));
    assert.equal(a.person.u.uSpeech.value,0);
  }
});
