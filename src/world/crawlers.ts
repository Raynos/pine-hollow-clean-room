// The bark crawler: a spider the size of a hound, grown over with bark, amber showing in the seams of its
// abdomen. Eight legs of three joints each, fangs on hinged jaws, feelers, eight lit eyes.
// Built on the rig builder in rigs.ts (its exports are only used inside functions: the two files import each other).
import * as THREE from 'three';
import { RigBuilder, V, skinMaterial, type Pose, type RGB, type RigInst, type Ring } from './rigs';

const S = Math.sin, C = Math.cos, PI = Math.PI;
const c01 = (x: number): number => Math.max(0, Math.min(1, x));
const ease = (x: number): number => { x = c01(x); return x * x * (3 - 2 * x); };
const mul = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

/** where each leg stands at rest, front to back: how far out, how far forward, how high its knee rides */
const LEGS: { z: number; fx: number; fz: number; knee: number }[] = [
  { z: 0.2, fx: 0.6, fz: 0.74, knee: 0.4 },
  { z: 0.09, fx: 0.86, fz: 0.3, knee: 0.34 },
  { z: -0.03, fx: 0.88, fz: -0.24, knee: 0.34 },
  { z: -0.14, fx: 0.64, fz: -0.74, knee: 0.42 },
];

export function buildCrawler(base: RGB, size = 1): RigInst {
  const R = new RigBuilder(); R.color = base;
  const k = size, h = 0.3 * k;
  const P = (x: number, y: number, z: number): THREE.Vector3 => V(x * k, h + y * k, z * k);
  const bi = (n: string): number => R.bones.indexOf(R.by[n]);
  let seed = 7; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const shell = mul(base, 0.5), leg = mul(base, 0.34), joint = mul(base, 0.95), amber: RGB = [0.12, 0.06, 0.015], bone: RGB = [0.7, 0.62, 0.42];

  R.bone('root', null, 0, h, 0);
  R.bone('abd', 'root', 0, h + 0.03 * k, -0.14 * k);
  R.bone('head', 'root', 0, h, 0.26 * k);
  for (const sx of [-1, 1]) {
    const s = sx < 0 ? 'l' : 'r';
    R.bone('fang' + s, 'head', sx * 0.05 * k, h - 0.01 * k, 0.37 * k);
    R.bone('palp' + s, 'head', sx * 0.1 * k, h - 0.01 * k, 0.33 * k);
  }

  // ---- the fore-body: a low shield, darker on top, with a furrow down the middle
  const fore: [number, number, number, number][] = [[-0.16, 0, 0.09, 0.06], [-0.07, 0.02, 0.17, 0.1], [0.06, 0.03, 0.205, 0.118], [0.19, 0.022, 0.185, 0.112], [0.3, 0.004, 0.135, 0.09], [0.37, -0.008, 0.08, 0.062]];
  R.rings(fore.map(([z, y, hw, hh], i): Ring => ({ p: P(0, y, z), r: k, sx: hw, sy: hh, b0: bi(i > 3 ? 'head' : 'root'), b1: bi('root'), w1: 0 })), 14,
    { shade: (up) => up > 0.92 ? mul(base, 0.3) : up > 0.2 ? shell : mul(base, 0.8) });

  // ---- the abdomen: plates of bark with amber in the seams between them
  { const plates = 7, rs: Ring[] = [], cols: RGB[] = [];
    const prof = (t: number): number => Math.pow(S(Math.min(1, t * 1.25) * PI * 0.5), 0.7) * (t > 0.6 ? Math.pow(C(((t - 0.6) / 0.4) * PI * 0.5), 0.55) : 1);
    const put = (t: number, seam: boolean, tone: number): void => {
      const r = (0.05 + 0.27 * prof(t)) * (seam ? 0.93 : 1);
      rs.push({ p: P(0, 0.04 + 0.1 * S(t * PI * 0.6), -0.1 - 0.86 * t), r: k, sx: r, sy: r * 0.84, b0: bi('abd'), b1: bi('root'), w1: t === 0 ? 0.5 : 0, g: seam ? 0.5 : 0 });
      cols.push(seam ? amber : mul(base, tone));
    };
    // each plate is three rings with a thin seam ring after it, so the amber stays in the seam
    for (let j = 0; j < plates; j++) {
      const t0 = j / plates, t1 = (j + 1) / plates, tone = 0.42 + 0.2 * S(j * 1.7);
      put(t0 + (j ? 0.012 : 0), false, tone * 0.85); put((t0 + t1) / 2, false, tone * 1.15); put(t1 - 0.012, false, tone * 0.8);
      if (j < plates - 1) put(t1, true, 0);
    }
    R.rings(rs, 14, { shade: (up, i) => up < -0.5 ? mul(cols[i], 0.75) : cols[i] });
    // the sac of amber under it, and two spinnerets behind
    R.blob('abd', P(0, -0.12, -0.3), P(0, -0.1, -0.74), [[0, 0.04 * k], [0.4, 0.13 * k], [0.8, 0.11 * k], [1, 0.03 * k]], { seg: 9, sy: 0.55, g: 0.55, c: amber });
    for (const sx of [-1, 1]) R.blob('abd', P(sx * 0.035, 0.08, -0.93), P(sx * 0.05, 0.03, -1.03), [[0, 0.026 * k], [1, 0.006 * k]], { seg: 5, c: leg });
    // bristles lying back along the plates
    for (let i = 0; i < 90; i++) {
      const t = 0.12 + 0.8 * rnd(), a = (0.08 + 0.84 * rnd()) * PI, r = (0.05 + 0.27 * prof(t)) * k;
      const p = P(0, 0.04 + 0.1 * S(t * PI * 0.6), -0.1 - 0.86 * t).add(V(C(a) * r, S(a) * r * 0.84, 0));
      const L = (0.05 + 0.05 * rnd()) * k, w = 0.012 * k;
      R.panel([[p.clone().add(V(0, 0, w)), 'abd'], [p.clone().add(V(0, 0, -w)), 'abd'], [p.clone().add(V(C(a) * L * 0.6, S(a) * L * 0.6, -L * 0.8)), 'abd']], mul(base, 0.25 + 0.3 * rnd()));
    }
  }

  // ---- the face: jaws that hinge, fangs, feelers, eight eyes
  for (const sx of [-1, 1]) {
    const s = sx < 0 ? 'l' : 'r';
    R.blob('fang' + s, P(sx * 0.05, -0.01, 0.35), P(sx * 0.048, -0.15, 0.43), [[0, 0.034 * k], [0.5, 0.042 * k], [1, 0.028 * k]], { seg: 7, c: mul(base, 0.42) });
    R.blob('fang' + s, P(sx * 0.048, -0.14, 0.43), P(sx * 0.03, -0.215, 0.445), [[0, 0.02 * k], [1, 0.012 * k]], { seg: 6, c: bone });
    R.blob('fang' + s, P(sx * 0.03, -0.21, 0.445), P(sx * 0.008, -0.26, 0.415), [[0, 0.012 * k], [1, 0.002 * k]], { seg: 5, c: bone, g: 0.25 });
    R.bone('palp' + s + '1', 'palp' + s, sx * 0.14 * k, h - 0.02 * k, 0.5 * k);
    R.limb(['palp' + s, 'palp' + s + '1'], P(sx * 0.1, -0.15, 0.59), [0.026 * k, 0.022 * k, 0.012 * k], { seg: 6, c: leg });
    const eyes: [number, number, number, number][] = [[0.04, 0.076, 0.335, 0.024], [0.088, 0.068, 0.3, 0.017], [0.05, 0.108, 0.25, 0.012], [0.105, 0.094, 0.2, 0.012]];
    for (const [x, y, z, r] of eyes) R.blob('head', P(sx * x, y, z - r * 0.7), P(sx * x * 1.04, y + r * 0.2, z + r * 0.75), [[0, r * 0.6 * k], [0.5, r * k], [1, r * 0.45 * k]], { seg: 7, g: 1, c: [0.1, 0.05, 0.015] });
  }

  // ---- eight legs: a thigh up to a high knee, a shin down to the ankle, a foot to the ground
  const names: string[] = [];
  for (const sx of [-1, 1]) LEGS.forEach((L, i) => {
    const n = (sx < 0 ? 'l' : 'r') + i; names.push(n);
    const a = V(sx * 0.13 * k, h + 0.012 * k, L.z * k), foot = V(sx * L.fx * k, 0, L.fz * k);
    const knee = a.clone().lerp(foot, 0.42); knee.y = h + L.knee * k;
    const ankle = a.clone().lerp(foot, 0.8); ankle.y = 0.2 * k;
    R.bone(n + 'a', 'root', a.x, a.y, a.z); R.bone(n + 'b', n + 'a', knee.x, knee.y, knee.z); R.bone(n + 'c', n + 'b', ankle.x, ankle.y, ankle.z);
    R.limb([n + 'a', n + 'b', n + 'c'], foot, [0.046 * k, 0.036 * k, 0.024 * k, 0.006 * k], { seg: 7, c: leg, sub: 4 });
    // paler knuckles, and a hip plate where the leg leaves the body
    R.blob(n + 'b', knee.clone().add(V(0, 0.028 * k, 0)), knee.clone().add(V(0, -0.028 * k, 0)), [[0, 0.02 * k], [0.5, 0.044 * k], [1, 0.02 * k]], { seg: 6, c: joint });
    R.blob(n + 'c', ankle.clone().add(V(0, 0.02 * k, 0)), ankle.clone().add(V(0, -0.02 * k, 0)), [[0, 0.014 * k], [0.5, 0.03 * k], [1, 0.014 * k]], { seg: 6, c: joint });
    R.blob('root', a.clone().add(V(-sx * 0.03 * k, 0, 0)), a.clone().add(V(sx * 0.05 * k, 0.02 * k, 0)), [[0, 0.03 * k], [0.5, 0.055 * k], [1, 0.04 * k]], { seg: 6, c: shell });
    // bristles standing off the thigh and the shin
    const hair = (p0: THREE.Vector3, p1: THREE.Vector3, bn: string, r: number, count: number): void => {
      for (let j = 0; j < count; j++) {
        const t = 0.15 + 0.75 * rnd(), p = p0.clone().lerp(p1, t), ax = p1.clone().sub(p0).normalize(), side = V(0, 1, 0).cross(ax).normalize(), up = ax.clone().cross(side);
        const ang = rnd() * PI * 2, out = side.clone().multiplyScalar(C(ang)).addScaledVector(up, S(ang));
        const root = p.clone().addScaledVector(out, r * 0.8), L = (0.035 + 0.04 * rnd()) * k;
        R.panel([[root.clone().addScaledVector(ax, 0.008 * k), bn], [root.clone().addScaledVector(ax, -0.008 * k), bn], [root.clone().addScaledVector(out, L).addScaledVector(ax, L * 0.7), bn]], mul(base, 0.2 + 0.25 * rnd()));
      }
    };
    hair(a, knee, n + 'a', 0.04 * k, 7); hair(knee, ankle, n + 'b', 0.03 * k, 8); hair(ankle, foot, n + 'c', 0.015 * k, 4);
  });

  const { mat, u } = skinMaterial('bark'); const mesh = R.build(mat); const B = R.by;
  return {
    mesh, u, height: 0.72 * k, radius: 0.62 * k, head: B.head, kind: 'crawler',
    pose(p: Pose) {
      const g = p.gait * 1.6, amp = Math.min(1, p.pace * 2 + (p.pace > 0.02 ? 0.3 : 0));
      const q = p.dur > 0 ? c01(p.t / p.dur) : 0, still = 1 - c01(amp * 3);
      let pitch = 0, y = 0, z = 0, threat = 0, slam = 0, jaws = 0.12 + 0.06 * S(p.time * 2.1), shake = 0, splay = 0;
      if (p.state === 'windup') { threat = ease(q * 1.6); pitch = -0.42 * threat; y = -0.03 * k; z = -0.12 * k * threat; jaws = 0.2 + 0.55 * threat; shake = threat; }
      else if (p.state === 'attack') { const a = S(Math.min(1, q * 2.2) * PI); z = 0.38 * k * a; pitch = 0.24 * a - 0.2 * (1 - a) * (1 - q); slam = a; threat = (1 - c01(q * 4)) * 0.8; jaws = 0.7 * (1 - a); }
      else if (p.state === 'recover') { pitch = 0.1 * (1 - q); jaws = 0.3 * (1 - q); }
      else if (p.state === 'stagger') { const a = S(q * PI); pitch = -0.5 * a; splay = a; y = -0.08 * k * a; }
      else if (p.state === 'alert') { threat = 0.3 * ease(q * 3); pitch = -0.14 * threat; }
      const d = ease(p.dying * 1.6);
      B.root.position.set(S(p.time * 47) * 0.006 * k * shake, h + y + S(g * 2) * 0.014 * k * amp + S(p.time * 1.7) * 0.008 * k * still - d * h * 0.55, z);
      B.root.rotation.set(pitch, S(g) * 0.04 * amp, d * 2.9 + S(g) * 0.03 * amp);
      B.abd.rotation.set(S(p.time * 2.3) * 0.05 + threat * 0.45 - slam * 0.2, S(g) * 0.1 * amp, 0);
      B.head.rotation.x = -0.3 * slam + S(p.time * 3) * 0.03;
      B.fangl.rotation.set(-jaws * 0.5 + slam * 0.6, 0, -jaws * 0.55); B.fangr.rotation.set(-jaws * 0.5 + slam * 0.6, 0, jaws * 0.55);
      B.palpl.rotation.set(S(p.time * 5.3) * 0.22 - threat * 0.6, -0.1 * threat, 0); B.palpr.rotation.set(S(p.time * 4.7 + 1) * 0.22 - threat * 0.6, 0.1 * threat, 0);
      B.palpl1.rotation.x = 0.2 + S(p.time * 6.1) * 0.2; B.palpr1.rotation.x = 0.2 + S(p.time * 5.6 + 2) * 0.2;
      names.forEach((n, j) => {
        const sx = j < 4 ? -1 : 1, i = j % 4;
        const ph = g + ((i + (sx < 0 ? 0 : 1)) % 2) * PI + i * 0.25, sw = S(ph), lift = Math.max(0, C(ph));
        const a = B[n + 'a'], b = B[n + 'b'], c = B[n + 'c'];
        // a front leg feels the ground ahead now and then when the crawler stands still
        const feel = i === 0 ? Math.max(0, S(p.time * 0.8 + sx * 1.3) - 0.72) * 3.2 * still * (1 - threat) : 0;
        const raise = i < 2 ? threat * (i === 0 ? 1.05 : 0.55) : 0, down = i < 2 ? slam * 0.5 : 0;
        a.rotation.set(0, sw * 0.38 * amp * sx - sx * raise * 0.35, -sx * (lift * 0.36 * amp + feel * 0.3 + raise - down - splay * 0.25) + sx * d * 0.95);
        b.rotation.z = sx * (lift * 0.32 * amp + feel * 0.4 + raise * 0.5 - splay * 0.3 - d * 1.5);
        c.rotation.z = sx * (-lift * 0.2 * amp - feel * 0.5 - raise * 0.4 - d * 0.6);
      });
    },
  };
}
