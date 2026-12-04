// The walk grid's view of the world (./walkgrid.ts): floors and solid things read from the physics
// world the player collides with (Layer.World: buildings, props, trunks, rocks, decks, doors as they
// stand when baked), the terrain's height and the water. Used by the game and by the node tests.
import * as THREE from 'three';
import { Layer, type Physics } from '../../core/physics';
import { groundHeight, waterLevel } from '../../world/layout';
import type { WalkProbe } from './walkgrid';

const DOWN = new THREE.Vector3(0, -1, 0);

export function walkProbe(ph: Physics): WalkProbe {
  const o = new THREE.Vector3();
  let hit = false;
  const g = (): number => ph.ground?.handle ?? -1;
  const cb = (_t: unknown, h: number): void => { if (h !== g()) hit = true; };
  return {
    ground: groundHeight,
    water: waterLevel,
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
