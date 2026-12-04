// Compare the collider's 2 m triangles with the fully morphed far level.
import {load, unload} from '../tests/load.mjs';

try {
  const {Terrain, LOD_CH} = await load('/src/world/terrain.ts');
  const {GRID_HALF:half} = await load('/src/world/layout.ts');
  const {CHARACTER} = await load('/src/core/physics.ts');
  const limit = Math.tan(CHARACTER.maxSlope);
  const step = Terrain.STEP, coarse = 2*step, span = LOD_CH*step;
  const groups = Object.fromEntries(['all','chunkEdges','playableEdges','walkableEdges'].map(k =>
    [k,{vertices:0, above3cm:0, maxMetres:0, worst:null}]));
  const h = Terrain.heightAt;
  for (let z=-half; z<=half; z+=step) for (let x=-half; x<=half; x+=step) {
    const x0 = Math.min(half-coarse, x-(x+half)%coarse);
    const z0 = Math.min(half-coarse, z-(z+half)%coarse);
    const u = (x-x0)/coarse, v = (z-z0)/coarse;
    const a=h(x0,z0), b=h(x0+coarse,z0), c=h(x0,z0+coarse), d=h(x0+coarse,z0+coarse);
    const y = u+v<=1 ? a+(b-a)*u+(c-a)*v : d+(c-d)*(1-u)+(b-d)*(1-v);
    const delta = y-h(x,z), edge = (x+half)%span===0 || (z+half)%span===0;
    // Test only edges where all surrounding triangle gradients are climbable.
    const playable = edge && Math.abs(x)<=250 && Math.abs(z)<=250;
    const y0=h(x,z), walkable=playable && [-step,step].every(dx =>
      [-step,step].every(dz => Math.hypot((h(x+dx,z)-y0)/step,(h(x,z+dz)-y0)/step) <= limit));
    for (const k of ['all', ...(edge?['chunkEdges']:[]), ...(playable?['playableEdges']:[]), ...(walkable?['walkableEdges']:[])]) {
      const g=groups[k]; g.vertices++; if(Math.abs(delta)>0.03) g.above3cm++;
      if(Math.abs(delta)>g.maxMetres){g.maxMetres=Math.abs(delta); g.worst={x,z,delta};}
    }
  }
  console.log(JSON.stringify(groups,null,2));
} finally { await unload(); }
