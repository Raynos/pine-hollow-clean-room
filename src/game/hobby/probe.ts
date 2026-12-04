// The placement's view of the collision world (./lay.ts SiteProbe): floors and lines of sight from
// the physics the hunter walks in (Layer.World). Used by the game (./view.ts) and the node tests.
import * as THREE from 'three';
import { Layer, type Physics } from '../../core/physics';
import type { SiteProbe } from './lay';

const DOWN = new THREE.Vector3(0, -1, 0);

export function physicsProbe(ph: Physics): SiteProbe {
  const o = new THREE.Vector3(), d = new THREE.Vector3();
  return {
    floor(x, yTop, z, depth) {
      const r = ph.raycast(o.set(x, yTop, z), DOWN, depth, Layer.World);
      return r ? r.point.y : null;
    },
    clear(ax, ay, az, bx, by, bz) {
      d.set(bx - ax, by - ay, bz - az);
      const len = d.length(); if (len < 0.01) return true;
      d.multiplyScalar(1 / len);
      return !ph.raycast(o.set(ax, ay, az), d, len, Layer.World);
    },
  };
}
