// Demo / benchmark scene for the SDF cave mesher test page (cavetest.html). Not used by the game.
import { SdfScene, type V3 } from './sdf';

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/** Material ids used by the demo: 0 rock, 1 masonry, 2 wet rock, 3 heartwood, 4 crystal */
export function demoScene(opts: { network?: boolean } = {}): SdfScene {
  const s = new SdfScene();
  const R = rng(7);

  // --- dwarven halls (flat floors at y = 0) ---
  s.room(0, 3.5, 0, 26, 7, 14, { mat: 1, round: 0.5 });
  s.room(44, 4.5, 8, 18, 9, 18, { mat: 1, yaw: 0.35, round: 0.8 });
  s.room(-46, 3.5, -6, 42, 7, 10, { mat: 1, yaw: 0.12, round: 0.4 });
  for (let i = 0; i < 6; i++) {
    const t = -15 + i * 6;
    const c = Math.cos(0.12), sn = Math.sin(0.12);
    // pillar rows along the gallery (local x = t, z = +-3)
    for (const lz of [-3, 3]) s.box(-46 + c * t - sn * lz, 3.5, -6 + sn * t + c * lz, 1.7, 7.2, 1.7, { mat: 1, yaw: 0.12, round: 0.15 });
  }
  // flat-floored tunnels between halls (centre 1.4 m above the floor, cut flat at y = 0)
  s.tunnel([[12, 1.4, 0], [22, 1.4, 1], [34, 1.4, 5]], 2.6, { floor: 1.4, noise: 0.8 });
  s.tunnel([[-12, 1.4, 0], [-20, 1.4, -2], [-26, 1.4, -4]], 2.4, { floor: 1.4, noise: 0.8 });
  // stairs down from the east hall into a lower passage
  s.tunnel([[50, 1.4, 16], [56, 1.4, 26], [58, -1.6, 34], [62, -4.6, 40]], 2.8, { floor: 1.4, noise: 1 });

  // --- big cavern with pillars, boulders and a bridge (floor at y = -6) ---
  const cav: V3 = [10, 12, 90];
  s.cavern(cav[0], cav[1], cav[2], 56, 26, 42, { floor: 18, mat: 2 });
  s.tunnel([[0, 1.4, 7], [2, 1.4, 20], [6, 0.4, 34], [8, -1.6, 48], [9, -4.6, 56]], [2.8, 2.6, 3, 3.2, 4], { floor: 1.4 });
  s.tunnel([[62, -4.6, 40], [52, -4.6, 60], [44, -4.6, 72]], 3, { floor: 1.4 });
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3, rr = 18 + R() * 16;
    const x = cav[0] + Math.cos(a) * rr * 1.3, z = cav[2] + Math.sin(a) * rr;
    s.pillar(x, z, -8, 40, 2.6 + R() * 2, 1.6 + R() * 1.5, { noise: 1, mat: 0 });
  }
  for (let i = 0; i < 6; i++) s.blob(cav[0] - 30 + R() * 60, -6, cav[2] - 20 + R() * 40, 2 + R() * 3, 1.2 + R() * 1.5, 2 + R() * 3, { noise: 1 });
  // stalactites
  for (let i = 0; i < 14; i++) {
    const x = cav[0] - 35 + R() * 70, z = cav[2] - 25 + R() * 50;
    s.pillar(x, z, 22 + R() * 6, 42, 0.2, 1.6 + R() * 1.4, { noise: 0.5 });
  }
  // bridge across the cavern (level ramp) + a sloped ramp up to it
  s.ramp([-34, 8, 96], [44, 8, 96], 4, { thick: 1.2, mat: 1 });
  s.ramp([-12, -6, 70], [-30, 8, 92], 4, { thick: 1.2, mat: 1 });
  s.slab(-38, 8, 96, 10, 10, 1.2, { mat: 1 });

  // --- vertical shaft with a spiral ramp, down to a lower cavern ---
  const sh: V3 = [100, 0, -40];
  s.tunnel([[44, 1.4, 8], [70, 1.4, -14], [92, 1.4, -34]], 2.6, { floor: 1.4 });
  s.shaft(sh[0], sh[2], -70, 14, 9);
  s.spiral(sh[0], sh[2], -66, 0, 4.2, 10, 6, { thick: 1.8, mat: 1 });
  s.cavern(sh[0] + 6, -66, sh[2] + 4, 30, 14, 26, { floor: 8, mat: 2 });
  s.slab(sh[0] + 8, 0, sh[2], 4, 18, 1, { mat: 1 }); // landing at the top
  for (let i = 0; i < 5; i++) s.pillar(sh[0] - 18 + R() * 40, sh[2] - 16 + R() * 36, -76, -46, 1.8 + R(), 1.2 + R(), { noise: 1 });

  // --- hollow colossal tree: tapered trunk interior, 42 m wide at the base, ~200 m tall ---
  const tr: V3 = [-130, -40, 70];
  const r0 = 21, r1 = 13, y0 = -40, y1 = 160;
  s.cone(tr[0], tr[2], y0, y1, r0, r1, { mat: 3, noise: 0.8 });
  for (let y = y0 + 20; y < y1 - 10; y += 22) {
    const r = r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
    s.ring(tr[0], y, tr[2], r - 4.5, r + 3, 1.4, { mat: 3, noise: 0.15 });
  }
  s.tunnel([[-58, 1.4, -2], [-80, 1.4, 10], [-100, -6, 40], [-112, -38.6, 62]], [2.6, 2.8, 3, 3.6], { floor: 1.4 });

  // --- winding natural tunnels (no flat floor) ---
  const wind = (p: V3, n: number, step: number, r: number): void => {
    const pts: V3[] = [p];
    let a = R() * Math.PI * 2, e = 0;
    for (let i = 0; i < n; i++) {
      a += (R() - 0.5) * 1.1; e = Math.max(-0.35, Math.min(0.35, e + (R() - 0.5) * 0.4));
      const q = pts[pts.length - 1];
      pts.push([q[0] + Math.cos(a) * step, q[1] + Math.sin(e) * step, q[2] + Math.sin(a) * step]);
    }
    s.tunnel(pts, pts.map(() => r * (0.7 + R() * 0.6)), { noise: 1 });
  };
  wind([60, -4, 100], 10, 9, 3);
  wind([-30, -2, 120], 10, 9, 2.6);
  wind([100, -60, -10], 9, 9, 3.2);

  if (opts.network) {
    // benchmark load: a deep network of natural caverns joined by winding tunnels spanning
    // roughly 500 x 240 x 500 m (brings the scene to ~250 primitives / ~1M+ triangles)
    const nodes: V3[] = [];
    for (let i = 0; i < 34; i++) {
      const p: V3 = [-230 + R() * 460, -110 + R() * 100, -230 + R() * 460];
      if (Math.hypot(p[0] - cav[0], p[2] - cav[2]) < 70 || Math.hypot(p[0] - tr[0], p[2] - tr[2]) < 40) continue;
      nodes.push(p);
      s.cavern(p[0], p[1], p[2], 16 + R() * 18, 8 + R() * 8, 14 + R() * 16, { floor: R() < 0.5 ? 5 : undefined, mat: R() < 0.3 ? 4 : 2 });
      for (let k = 0; k < 2; k++) s.pillar(p[0] - 8 + R() * 16, p[2] - 8 + R() * 16, p[1] - 14, p[1] + 14, 1.5 + R() * 1.5, 1 + R(), { noise: 1 });
    }
    for (let i = 0; i + 1 < nodes.length; i++) {
      const a = nodes[i], b = nodes[i + 1];
      const pts: V3[] = [];
      const n = 5;
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const j = k === 0 || k === n ? 0 : 1;
        pts.push([a[0] + (b[0] - a[0]) * t + j * (R() - 0.5) * 24, a[1] + (b[1] - a[1]) * t + j * (R() - 0.5) * 6, a[2] + (b[2] - a[2]) * t + j * (R() - 0.5) * 24]);
      }
      s.tunnel(pts, 3 + R() * 1.5, { noise: 1 });
    }
  }
  return s;
}
