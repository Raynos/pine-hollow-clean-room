// Small allocation-free geometry helpers for the enemy sim (scalar arguments, no vector objects).

export const TAU = Math.PI * 2;

/** Math.hypot is variadic and allocates in V8; this one does not */
export function hypot(a: number, b: number, c = 0): number { return Math.sqrt(a * a + b * b + c * c); }

export function clamp(v: number, a: number, b: number): number { return v < a ? a : v > b ? b : v; }

/** wrap to (-PI, PI] */
export function wrapAngle(a: number): number {
  a = a % TAU;
  if (a > Math.PI) a -= TAU; else if (a <= -Math.PI) a += TAU;
  return a;
}

/** turn `cur` toward `target` by at most `step` radians */
export function approachAngle(cur: number, target: number, step: number): number {
  const d = wrapAngle(target - cur);
  if (d > step) return wrapAngle(cur + step);
  if (d < -step) return wrapAngle(cur - step);
  return target;
}

/** yaw for a planar direction (forward = (sin yaw, 0, cos yaw)) */
export function yawOf(dx: number, dz: number): number { return Math.atan2(dx, dz); }

/** ray (unit dir) vs sphere; returns entry distance (0 if origin inside) or -1 */
export function raySphere(
  ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
  cx: number, cy: number, cz: number, r: number,
): number {
  const lx = ox - cx, ly = oy - cy, lz = oz - cz;
  const b = lx * dx + ly * dy + lz * dz;
  const c = lx * lx + ly * ly + lz * lz - r * r;
  if (c > 0 && b > 0) return -1;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t < 0 ? 0 : t;
}

/** ray (unit dir) vs vertical capsule with axis (cx,y0,cz)-(cx,y1,cz), y0 <= y1; entry distance or -1 */
export function rayVCapsule(
  ox: number, oy: number, oz: number, dx: number, dy: number, dz: number,
  cx: number, y0: number, y1: number, cz: number, r: number,
): number {
  let best = Infinity;
  const px = ox - cx, pz = oz - cz;
  const a = dx * dx + dz * dz;
  const c = px * px + pz * pz - r * r;
  if (c <= 0 && oy >= y0 && oy <= y1) return 0;
  if (a > 1e-9) {
    const b = px * dx + pz * dz;
    const disc = b * b - a * c;
    if (disc >= 0) {
      const t = (-b - Math.sqrt(disc)) / a;
      if (t >= 0) {
        const y = oy + t * dy;
        if (y >= y0 && y <= y1) best = t;
      }
    }
  }
  const t0 = raySphere(ox, oy, oz, dx, dy, dz, cx, y0, cz, r);
  if (t0 >= 0 && t0 < best) best = t0;
  const t1 = raySphere(ox, oy, oz, dx, dy, dz, cx, y1, cz, r);
  if (t1 >= 0 && t1 < best) best = t1;
  return best === Infinity ? -1 : best;
}

/** squared distance from point P to segment AB */
export function pointSegDist2(
  px: number, py: number, pz: number,
  ax: number, ay: number, az: number, bx: number, by: number, bz: number,
): number {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 1e-12 ? ((px - ax) * abx + (py - ay) * aby + (pz - az) * abz) / l2 : 0;
  t = clamp(t, 0, 1);
  const qx = ax + abx * t - px, qy = ay + aby * t - py, qz = az + abz * t - pz;
  return qx * qx + qy * qy + qz * qz;
}

/** squared distance between segments P1Q1 and P2Q2 (Ericson, RTCD 5.1.9) */
export function segSegDist2(
  p1x: number, p1y: number, p1z: number, q1x: number, q1y: number, q1z: number,
  p2x: number, p2y: number, p2z: number, q2x: number, q2y: number, q2z: number,
): number {
  const d1x = q1x - p1x, d1y = q1y - p1y, d1z = q1z - p1z;
  const d2x = q2x - p2x, d2y = q2y - p2y, d2z = q2z - p2z;
  const rx = p1x - p2x, ry = p1y - p2y, rz = p1z - p2z;
  const a = d1x * d1x + d1y * d1y + d1z * d1z;
  const e = d2x * d2x + d2y * d2y + d2z * d2z;
  const f = d2x * rx + d2y * ry + d2z * rz;
  let s = 0, t = 0;
  const EPS = 1e-9;
  if (a <= EPS && e <= EPS) {
    s = 0; t = 0;
  } else if (a <= EPS) {
    s = 0; t = clamp(f / e, 0, 1);
  } else {
    const c = d1x * rx + d1y * ry + d1z * rz;
    if (e <= EPS) {
      t = 0; s = clamp(-c / a, 0, 1);
    } else {
      const b = d1x * d2x + d1y * d2y + d1z * d2z;
      const denom = a * e - b * b;
      s = denom > EPS ? clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); } else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  const cx = p1x + d1x * s - (p2x + d2x * t);
  const cy = p1y + d1y * s - (p2y + d2y * t);
  const cz = p1z + d1z * s - (p2z + d2z * t);
  return cx * cx + cy * cy + cz * cz;
}
