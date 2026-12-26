import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

test('the six middle-distance pine limbs meet the same needle clusters at both levels', async () => {
  const { buildPine } = await load('/src/world/treegen.ts');
  const { Vector3 } = await load('three');
  for (const seed of [3, 10]) {
    const near = buildPine(seed, 0), mid = buildPine(seed, 1);
    // The simplified end ring of each main limb is triangular. Average the
    // three corners, ignoring the UV seam which repeats the first one.
    const p = mid.bark.attributes.position;
    const v = new Vector3();
    for (let j=0; j<6; j++) {
      const start = p.count - j*8 - 4, tip = new Vector3();
      for (let k=0;k<3;k++) tip.add(v.fromBufferAttribute(p,start+k));
      tip.multiplyScalar(1/3);
      assert.ok(Math.hypot(tip.x,tip.z)>1.5 && tip.y>14 && tip.y<29);
      // The full mesh has a 3 cm tip radius. It must terminate at this
      // same point, regardless of how many twigs the variant carries.
      let nearest = Infinity;
      for (let i=0;i<near.bark.attributes.position.count;i++){
        v.fromBufferAttribute(near.bark.attributes.position,i);
        nearest = Math.min(nearest,v.distanceTo(tip));
      }
      assert.ok(nearest<.031,`pine ${seed}, branch ${j}, gap ${nearest}`);
    }
    assert.ok((mid.bark.index.count+mid.leaf.index.count)/3<=161);
    for(const m of [near,mid])for(const geo of [m.bark,m.leaf]){
      for(const a of Object.values(geo.attributes)) assert.ok(a.array.every(Number.isFinite));
      assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
      geo.dispose();
    }
  }
});
