// Where the hunter is set down at the end of a ride (lane N). A ride's last point is where the car,
// cage, line or canoe stops; the hunter steps off onto the floor there. When there is no floor
// within a step, or the floor there is under water (the canoe stops in the river), the ride's
// destination is used instead, and if that is wet too the nearest dry floor round it.

export interface Landing { x: number; y: number; z: number }

/** floor height under (x, yHint, z) or null; water surface height at (x, z) (-Infinity if none) */
export interface LandProbe { floorY(x: number, yHint: number, z: number): number | null; waterY(x: number, z: number): number }

/** dry floor at (x, z) near height y (from 1.5 m under it to 1.5 + up over it), not under water */
function dry(pr: LandProbe, x: number, y: number, z: number, up = 0): number | null {
  const f = pr.floorY(x, y + 0.6 + up, z);
  if (f === null || f < y - 1.5 || f > y + 1.5 + up || pr.waterY(x, z) > f - 0.05) return null;
  return f;
}

/** the nearest dry, level floor to (x, z) within maxR metres, searched ring by ring */
export function dryNear(pr: LandProbe, x: number, y: number, z: number, maxR = 16): Landing | null {
  const here = dry(pr, x, y, z);
  if (here !== null) return { x, y: here, z };
  for (let r = 1; r <= maxR; r += 1) {
    const n = Math.max(8, Math.round(r * 6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      // the floor rises out of the river: look from a little higher as the ring widens
      const f = dry(pr, px, y, pz, Math.min(r * 0.3, 3));
      if (f === null) continue;
      // level enough to stand on: the floor half a metre round is within a step
      let flat = true;
      for (const [dx, dz] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { const g = pr.floorY(px + dx, f + 0.6, pz + dz); if (g === null || Math.abs(g - f) > 0.35) { flat = false; break; } }
      if (flat) return { x: px, y: f, z: pz };
    }
  }
  return null;
}

/** the point to set the hunter down at the end of a ride: end (x, y, z) of its path, dest its
 *  destination (if any). Returns a point on the floor (feet height). */
export function stepOff(pr: LandProbe, x: number, y: number, z: number, dest?: Landing): Landing {
  const f = pr.floorY(x, y + 0.6, z);
  if (f !== null && Math.abs(y - f) <= 1.2 && pr.waterY(x, z) <= f + 0.4) return { x, y: f, z };
  const d = dest ?? { x, y, z };
  const df = dry(pr, d.x, d.y, d.z);
  if (df !== null) return { x: d.x, y: df, z: d.z };
  return dryNear(pr, d.x, d.y, d.z) ?? (dest ? { x: dest.x, y: dest.y, z: dest.z } : { x, y, z });
}
