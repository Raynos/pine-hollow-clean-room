// Measure the rig at the ground end of each pastern. At a planted hoof,
// metres per radian of backswing times 2π gives metres per full cycle.
import { Vector3 } from 'three';
import { load, unload } from '../tests/load.mjs';
const { buildMount, HORSE } = await load('/src/world/beasts.ts');
const rig = buildMount('horse');
const toes = ['fl2','fr2','rl2','rr2'].map((name, i) => {
  const leg = i < 2 ? HORSE.front : HORSE.rear;
  const bone = rig.mesh.skeleton.getBoneByName(name);
  const tip = new Vector3(0, -leg.low[0], leg.foot[1] - leg.low[1]);
  return () => bone.localToWorld(tip.clone());
});
for (const pace of [0.26, 0.55, 1]) {
  const samples = [], n = 360;
  for (let i = 0; i <= n; i++) {
    rig.pose({ gait: i * Math.PI * 2 / n, pace, state: 'wander', time: 0, dying: 0 });
    samples.push(toes.map(toe => toe()));
  }
  let sum = 0, count = 0;
  for (let i = 1; i <= n; i++) {
    const feet = samples[i], floor = Math.min(...feet.map(p => p.y));
    for (let j = 0; j < 4; j++) {
      const back = samples[i - 1][j].z - feet[j].z;
      if (feet[j].y < floor + 0.045 && back > 0) { sum += back * n; count++; }
    }
  }
  console.log(pace, (sum / count).toFixed(3), 'm per cycle');
}
await unload();
