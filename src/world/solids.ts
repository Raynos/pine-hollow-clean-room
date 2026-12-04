// Colliders that match what is drawn, for the scattered rocks, stumps and logs: the points of the
// drawn mesh at its instance matrix, cut into convex pieces (one for a rock or a stump, a slab every
// metre and a half along a log), dropping every piece that stands lower than knee height, which is
// walked over with no collider at all.
import * as THREE from 'three';
import type { Solid } from './scatter';
import { Terrain } from './terrain';

/** Pieces whose top stands lower than this above the ground get no collider (walked over). */
export const KNEE = 0.45;
/** Length of one convex slab of a log (m). */
const SLAB = 1.5;
/** At most this many points go into one hull (the mesh is strided down to it). */
const MAX_POINTS = 360;

const _v = new THREE.Vector3();

/** World-space point clouds, one per convex piece that stands above knee height. */
export function solidHulls(s: Solid): Float32Array[] {
  const pos = s.part.geometry.getAttribute('position') as THREE.BufferAttribute;
  const sx = s.part.size.x, scale = _v.setFromMatrixScale(s.m).x;
  const n = s.kind === 'log' ? Math.max(1, Math.round((sx * scale) / SLAB)) : 1;
  const slab = sx / n, over = Math.min(slab * 0.2, 0.15 / Math.max(scale, 1e-3));
  const buckets: number[][] = Array.from({ length: n }, () => []);
  const top = new Float32Array(n).fill(-Infinity);
  const stride = Math.max(1, Math.floor(pos.count / (MAX_POINTS * Math.min(n, 3))));
  for (let i = 0; i < pos.count; i += stride) {
    _v.fromBufferAttribute(pos, i);
    const lx = _v.x + sx / 2;
    _v.applyMatrix4(s.m);
    const above = _v.y - Terrain.heightAt(_v.x, _v.z);
    for (let k = 0; k < n; k++) {
      if (lx < k * slab - over || lx > (k + 1) * slab + over) continue;
      buckets[k].push(_v.x, _v.y, _v.z);
      if (above > top[k]) top[k] = above;
    }
  }
  const out: Float32Array[] = [];
  for (let k = 0; k < n; k++) if (top[k] >= KNEE && buckets[k].length >= 12) out.push(new Float32Array(buckets[k]));
  return out;
}
