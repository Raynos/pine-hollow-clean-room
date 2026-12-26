import { realmAt } from './director';
import { loc } from '../world/locs';
import type { Vec3 } from './types';

/** Follow the east edge of the long southern buttress and cross the
 * open shelf beyond its tip. Its spine runs diagonally from (19,30)
 * to (12,64), cutting right across the door's radial bearing. */
export function rootApproach(f: Vec3, door: Vec3, ground: (x: number, z: number) => number): Vec3 | null {
  if (f.z < 26 || f.z > 72 || f.x < 0 || f.x > 35 || Math.abs(f.y - door.y) > 8) return null;
  if (f.x <= 19 - (f.z - 30) * 0.21) return null;
  const [x, z] = f.z < 61.5 ? [25, 62.5] : [9, 68];
  return { x, y: ground(x, z), z };
}

/** A solid band of heartwood separates the chamber and the Upper Rings.
 * Only the waking sap and the outside crown gate join those floors. */
export function walkCost(a: Vec3, b: Vec3): number {
  const realm = realmAt(a.x, a.y + 1, a.z);
  if (realm !== realmAt(b.x, b.y + 1, b.z)) return Infinity;
  if (realm === 'heartwood') {
    const divide = (loc('heartchamber')!.pos.y + loc('upper_rings')!.pos.y) / 2;
    if ((a.y > divide) !== (b.y > divide)) return Infinity;
  }
  return Math.hypot(a.x - b.x, a.z - b.z) + Math.abs(a.y - b.y) * 4;
}

export function firstThreshold(f: Vec3, t: Vec3, links: { from: Vec3; to: Vec3 }[]): Vec3 | null {
  const n = links.length, cost = new Float64Array(n).fill(Infinity), first = new Int16Array(n).fill(-1), done = new Uint8Array(n);
  let best = walkCost(f, t), hop = -1;
  for (let k = 0; k < n; k++) { cost[k] = walkCost(f, links[k].from) + 12; first[k] = k; }
  for (;;) {
    let u = -1; for (let k = 0; k < n; k++) if (!done[k] && (u < 0 || cost[k] < cost[u])) u = k;
    if (u < 0 || cost[u] >= best) break;
    done[u] = 1;
    const end = cost[u] + walkCost(links[u].to, t); if (end < best) { best = end; hop = first[u]; }
    for (let k = 0; k < n; k++) { if (done[k]) continue; const c = cost[u] + walkCost(links[u].to, links[k].from) + 12; if (c < cost[k]) { cost[k] = c; first[k] = first[u]; } }
  }
  return hop < 0 ? null : links[hop].from;
}
