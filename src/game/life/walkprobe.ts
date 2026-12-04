// The walk grid's view of the world (./walkgrid.ts): floors and solid things read from the physics
// world the player collides with (Layer.World: buildings, props, trunks, rocks, decks, doors as they
// stand when baked), the terrain's height and the water. Used by the game and by the node tests.
// `base` (lane R4-C): a floor level to search from instead of the terrain, for a settlement under the
// ground or up in the crowns (the Market Hall's floor, Silverbough's plaza deck): the floor is found
// within 1.2 m of it, and there is no water.
import * as THREE from 'three';
import { Layer, type Physics } from '../../core/physics';
import { groundHeight, waterLevel } from '../../world/layout';
import type { WalkProbe } from './walkgrid';

const DOWN = new THREE.Vector3(0, -1, 0);

export function walkProbe(ph: Physics, base?: number): WalkProbe {
  const o = new THREE.Vector3();
  let hit = false;
  const g = (): number => ph.ground?.handle ?? -1;
  const cb = (_t: unknown, h: number): void => { if (h !== g()) hit = true; };
  return {
    ground: base === undefined ? groundHeight : () => base,
    water: base === undefined ? waterLevel : () => -Infinity,
    floor(x, yTop, z, depth) {
      const r = ph.raycast(o.set(x, yTop, z), DOWN, depth, Layer.World);
      return r ? r.point.y : null;
    },
    solid(x, y, z, r) {
      hit = false;
      ph.overlapSphere(o.set(x, y, z), r, Layer.World, cb);
      return hit;
    },
  };
}
