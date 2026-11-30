// Automatic mesh checks for the SDF cave mesher (used by cavetest.ts; three.js-free).
import type { SdfField, SdfScene } from './sdf';
import type { CaveChunk } from './cavemesh.worker';

export interface CheckResult {
  triangles: number;
  vertices: number;
  weldedVertices: number;
  edges: number;
  /** edges not shared by exactly two triangles (after welding identical positions) */
  badEdges: number;
  /** of those: boundary / odd-count edges, i.e. actual holes or cracks */
  openEdges: number;
  nan: number;
  degenerate: number;
  /** triangles whose face normal opposes the sum of their SDF vertex normals */
  windingMismatch: number;
  /** vertices whose normal does not point down the SDF (d(p + 0.05n) >= d(p - 0.05n)) */
  normalProbeFail: number;
  floorChecked: number;
  floorMaxDev: number;
  floorMaxDevByKind: Record<string, number>;
  ms: number;
}

export function runChecks(scene: SdfScene, field: SdfField, chunks: CaveChunk[]): CheckResult {
  const t0 = performance.now();
  let tris = 0, verts = 0;
  for (const c of chunks) { tris += c.indices.length / 3; verts += c.positions.length / 3; }

  // ---- weld identical positions (open addressing on the float bits) ----
  let cap = 1;
  while (cap < verts * 2) cap <<= 1;
  const table = new Int32Array(cap).fill(-1);
  const wp = new Float32Array(verts * 3);
  const wpU = new Uint32Array(wp.buffer);
  let nw = 0;
  const f1 = new Float32Array(3), u1 = new Uint32Array(f1.buffer);
  const weld = (x: number, y: number, z: number): number => {
    f1[0] = x; f1[1] = y; f1[2] = z;
    let h = (Math.imul(u1[0], 0x9e3779b1) ^ Math.imul(u1[1], 0x85ebca77) ^ Math.imul(u1[2], 0xc2b2ae3d)) >>> 0;
    h = (h ^ (h >>> 15)) & (cap - 1);
    for (;;) {
      const id = table[h];
      if (id < 0) {
        table[h] = nw;
        wp[nw * 3] = f1[0]; wp[nw * 3 + 1] = f1[1]; wp[nw * 3 + 2] = f1[2];
        return nw++;
      }
      if (wpU[id * 3] === u1[0] && wpU[id * 3 + 1] === u1[1] && wpU[id * 3 + 2] === u1[2]) return id;
      h = (h + 1) & (cap - 1);
    }
  };

  const edges = new Map<number, number>();
  const addEdge = (a: number, b: number): void => {
    const k = a < b ? a * 2097152 + b : b * 2097152 + a;
    edges.set(k, (edges.get(k) ?? 0) + 1);
  };
  let nan = 0, degenerate = 0, windingMismatch = 0, normalProbeFail = 0;
  for (const c of chunks) {
    const P = c.positions, N = c.normals, I = c.indices;
    const ids = new Int32Array(P.length / 3);
    for (let i = 0; i < P.length / 3; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      if (!Number.isFinite(x + y + z + N[i * 3] + N[i * 3 + 1] + N[i * 3 + 2]) || !Number.isFinite(c.attrs[i * 2 + 1])) nan++;
      ids[i] = weld(x, y, z);
      const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
      if (field.eval(x + nx * 0.05, y + ny * 0.05, z + nz * 0.05) >= field.eval(x - nx * 0.05, y - ny * 0.05, z - nz * 0.05)) normalProbeFail++;
    }
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], d = I[t + 2];
      const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
      const vx = P[d * 3] - P[a * 3], vy = P[d * 3 + 1] - P[a * 3 + 1], vz = P[d * 3 + 2] - P[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (!(Math.sqrt(nx * nx + ny * ny + nz * nz) * 0.5 > 1e-8)) degenerate++;
      const s = (N[a * 3] + N[b * 3] + N[d * 3]) * nx + (N[a * 3 + 1] + N[b * 3 + 1] + N[d * 3 + 1]) * ny + (N[a * 3 + 2] + N[b * 3 + 2] + N[d * 3 + 2]) * nz;
      if (s < 0) windingMismatch++;
      const ia = ids[a], ib = ids[b], id = ids[d];
      addEdge(ia, ib); addEdge(ib, id); addEdge(id, ia);
    }
  }
  let badEdges = 0, openEdges = 0;
  for (const n of edges.values()) if (n !== 2) { badEdges++; if (n & 1) openEdges++; }

  // ---- floor flatness ----
  // Every up-facing vertex well inside a declared flat floor (room / cavern floor / tunnel floor /
  // shaft bottom), away from solids and from other carvings that would legitimately cut it,
  // must sit on the floor plane.
  const probes = scene.floorProbes();
  const solids = scene.solidBoxes();
  const carves = scene.carveBoxes();
  const pad = scene.smooth + scene.displacement.amp + 1;
  const byKind: Record<string, number> = {};
  let floorChecked = 0, floorMaxDev = 0;
  for (const c of chunks) {
    const P = c.positions, N = c.normals;
    for (let i = 0; i < P.length / 3; i++) {
      if (N[i * 3 + 1] < 0.5) continue;
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      let ef: number | null = null, kind = '', grp = -1;
      for (const p of probes) {
        const f = p.at(x, z, 1.5);
        if (f !== null && Math.abs(y - f) < 1 && (ef === null || f < ef)) { ef = f; kind = p.kind; grp = p.group; }
      }
      if (ef === null) continue;
      let skip = false;
      for (const b of solids) if (x > b[0] - 2.5 && x < b[3] + 2.5 && z > b[2] - 2.5 && z < b[5] + 2.5 && y > b[1] - 2.5 && y < b[4] + 2.5) { skip = true; break; }
      if (skip) continue;
      for (const cb of carves) {
        if (cb.g === grp) continue;
        const b = cb.bb;
        if (!(x > b[0] - pad && x < b[3] + pad && z > b[2] - pad && z < b[5] + pad && y > b[1] - pad && y < b[4] + pad)) continue;
        // another carving overlaps: fine only if it declares the same floor here
        let same = false;
        for (const p of probes) if (p.group === cb.g) { const f = p.at(x, z, 0); if (f !== null && Math.abs(f - ef) < 0.005) { same = true; break; } }
        if (!same) { skip = true; break; }
      }
      if (skip) continue;
      const dv = Math.abs(y - ef);
      floorChecked++;
      byKind[kind] = Math.max(byKind[kind] ?? 0, dv);
      if (dv > floorMaxDev) floorMaxDev = dv;
    }
  }
  return {
    triangles: tris, vertices: verts, weldedVertices: nw, edges: edges.size, badEdges, openEdges, nan, degenerate,
    windingMismatch, normalProbeFail, floorChecked, floorMaxDev, floorMaxDevByKind: byKind, ms: performance.now() - t0,
  };
}
