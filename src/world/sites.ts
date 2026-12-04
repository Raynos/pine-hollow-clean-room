// The built places of the forest floor, authored with the construction kit.
import * as THREE from 'three';
import type { Physics } from '../core/physics';
import { Kit, type MatId } from './kit';
import { crossings, groundHeight, poi, POND } from './layout';
import type { Lamps } from './lamps';

let seed = 99; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export interface CabinOpts {
  /** wall height */ h?: number; rise?: number; r?: number; foundation?: number;
  /** door on the +x wall at this z offset (null = no door) */ door?: number | null;
  /** windows per wall: z offsets on the east/west walls, x offsets on the north/south walls */
  east?: number[]; west?: number[]; north?: number[]; south?: number[];
  chimney?: 'n' | 's' | null; lit?: boolean; roof?: MatId; wall?: MatId; over?: number;
}
/** Log cabin centred at local (cx, cz), w along x, d along z, ridge along z. Floor top at y + foundation. */
export function cabin(k: Kit, cx: number, y: number, cz: number, w: number, d: number, o: CabinOpts = {}): number {
  const h = o.h ?? 2.7, r = o.r ?? 0.16, f = o.foundation ?? 0.5, rise = o.rise ?? w * 0.36, lit = o.lit ?? true, wall = o.wall ?? 'logs';
  const hx = w / 2, hz = d / 2, fy = y + f;
  k.box('stone', cx, y + f / 2 - 0.4, cz, w + 0.5, f + 0.8, d + 0.5);
  k.box('planks', cx, fy + 0.02, cz, w - 0.2, 0.06, d - 0.2, { solid: false });
  const win = (list: number[] | undefined): [number, number, number, number][] => (list ?? []).map((p) => [p - 0.6, p + 0.6, 1.05, 2.05]);
  const eo: [number, number, number, number][] = win(o.east?.map((z) => z + hz));
  if (o.door !== null && o.door !== undefined) eo.push([o.door + hz - 0.62, o.door + hz + 0.62, 0, 2.1]);
  k.logWall(cx + hx, cz - hz, cx + hx, cz + hz, fy, h, r, eo, wall);
  k.logWall(cx - hx, cz - hz, cx - hx, cz + hz, fy, h, r, win(o.west?.map((z) => z + hz)), wall);
  k.logWall(cx - hx, cz - hz, cx + hx, cz - hz, fy + r * 0.9, h - r * 0.9, r, win(o.north?.map((x) => x + hx)), wall);
  k.logWall(cx - hx, cz + hz, cx + hx, cz + hz, fy + r * 0.9, h - r * 0.9, r, win(o.south?.map((x) => x + hx)), wall);
  for (const z of o.east ?? []) k.window(cx + hx, fy + 1.55, cz + z, 1.2, 1.0, Math.PI / 2, lit);
  for (const z of o.west ?? []) k.window(cx - hx, fy + 1.55, cz + z, 1.2, 1.0, Math.PI / 2, lit);
  for (const x of o.north ?? []) k.window(cx + x, fy + 1.55, cz - hz, 1.2, 1.0, 0, lit);
  for (const x of o.south ?? []) k.window(cx + x, fy + 1.55, cz + hz, 1.2, 1.0, 0, lit);
  if (o.door !== null && o.door !== undefined) {
    k.box('dark', cx + hx - 0.02, fy + 1.05, cz + o.door, 0.1, 2.1, 1.24); // door
    k.box('old', cx + hx + 0.02, fy + 2.2, cz + o.door, 0.2, 0.16, 1.6, { solid: false });
    for (const s of [-1, 1]) k.box('old', cx + hx + 0.02, fy + 1.05, cz + o.door + s * 0.7, 0.2, 2.2, 0.14, { solid: false });
    k.box('bronze', cx + hx + 0.06, fy + 1.05, cz + o.door + 0.42, 0.05, 0.16, 0.05, { solid: false });
  }
  // roof, gables, ceiling
  k.gable(cx, fy + h, cz, w, d, rise, { mat: o.roof ?? 'roof', gableMat: 'planks', over: o.over ?? 0.7 });
  for (const s of [-1, 1]) { k.beam('dark', cx - hx - 0.5, fy + h - 0.05, cz + s * (hz + 0.55), cx, fy + h + rise * 1.12, cz + s * (hz + 0.55), 0.12, 0.2); k.beam('dark', cx + hx + 0.5, fy + h - 0.05, cz + s * (hz + 0.55), cx, fy + h + rise * 1.12, cz + s * (hz + 0.55), 0.12, 0.2); }
  k.box('black', cx, fy + h - 0.1, cz, w - 0.3, 0.05, d - 0.3, { solid: false });
  if (o.chimney) {
    const s = o.chimney === 'n' ? -1 : 1; const top = fy + h + rise + 1.1;
    k.box('stone', cx, (y + top) / 2 - 0.3, cz + s * (hz + 0.35), 1.5, top - y + 0.6, 1.0);
    k.box('stone', cx, top + 0.1, cz + s * (hz + 0.35), 1.75, 0.22, 1.25, { solid: false });
    k.smoke(cx, top + 0.5, cz + s * (hz + 0.35), 1);
  }
  return fy;
}

export function crate(k: Kit, x: number, y: number, z: number, s: number, yaw = 0): void {
  k.box('old', x, y + s / 2, z, s, s, s, { yaw });
  for (const e of [-1, 1]) { k.box('dark', x, y + s / 2 + e * (s / 2 - 0.04), z, s + 0.04, 0.07, s + 0.04, { yaw, solid: false }); }
}
export function barrel(k: Kit, x: number, y: number, z: number, s = 1): void {
  k.log('planks', x, y, z, x, y + 0.9 * s, z, 0.33 * s, { seg: 10, solid: true });
  for (const h of [0.14, 0.45, 0.76]) k.log('rust', x, y + h * s, z, x, y + (h + 0.05) * s, z, 0.345 * s, { seg: 10 });
}
export function woodpile(k: Kit, x: number, y: number, z: number, len: number, yaw: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (let row = 0; row < 4; row++) for (let i = 0; i < Math.floor(len / 0.3) - row; i++) {
    const o = -len / 2 + 0.15 + i * 0.3 + row * 0.15; const r = 0.13 + rnd() * 0.03;
    k.log('bark', x + c * o - s * 0.4, y + 0.14 + row * 0.25, z - s * o - c * 0.4, x + c * o + s * 0.4, y + 0.14 + row * 0.25, z - s * o + c * 0.4, r, { seg: 6 });
  }
  k.collider(x, y + 0.5, z, len, 1, 0.9, 'wood', yaw);
}
export function bench(k: Kit, x: number, y: number, z: number, yaw: number, len = 1.8): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  k.log('bark', x - c * len / 2, y + 0.32, z + s * len / 2, x + c * len / 2, y + 0.32, z - s * len / 2, 0.2, { seg: 8, solid: true });
  for (const e of [-0.6, 0.6]) k.log('bark', x + c * e * len / 2 - s * 0.25, y + 0.1, z - s * e * len / 2 - c * 0.25, x + c * e * len / 2 + s * 0.25, y + 0.1, z - s * e * len / 2 + c * 0.25, 0.12, { seg: 6 });
}
export function stall(k: Kit, x: number, y: number, z: number, yaw: number, cloth: MatId = 'canvas'): void {
  const c = Math.cos(yaw), s = Math.sin(yaw); const P = (lx: number, ly: number, lz: number): [number, number, number] => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  for (const [px, pz, ph] of [[-1.4, -0.9, 2.5], [1.4, -0.9, 2.5], [-1.4, 0.9, 2.1], [1.4, 0.9, 2.1]]) { const a = P(px, 0, pz), b = P(px, ph, pz); k.log('old', a[0], a[1], a[2], b[0], b[1], b[2], 0.06, { seg: 6, solid: true }); }
  k.quad(cloth, [P(-1.7, 2.02, 1.3), P(1.7, 2.02, 1.3), P(1.7, 2.62, -1.2), P(-1.7, 2.62, -1.2)], true);
  const ct = P(0, 0.5, 0.75); k.box('planks', ct[0], ct[1], ct[2], 2.9, 1.0, 0.6, { yaw });
  const top = P(0, 1.03, 0.75); k.box('old', top[0], top[1], top[2], 3.1, 0.07, 0.8, { yaw, solid: false });
  const sh = P(0, 1.3, -0.85); k.box('old', sh[0], sh[1], sh[2], 2.7, 0.06, 0.4, { yaw, solid: false });
  for (let i = 0; i < 5; i++) { const q = P(-1.1 + i * 0.55, 1.14 + (i % 2) * 0.04, 0.72 + (i % 3) * 0.06); k.box(i % 2 ? 'hide' : 'old', q[0], q[1], q[2], 0.3, 0.16, 0.3, { yaw: yaw + i, solid: false }); }
  const l = P(-1.3, 2.0, 1.1); k.lantern(l[0], l[1], l[2], { intensity: 6, dist: 9 });
}
export function lampPost(k: Kit, x: number, y: number, z: number, yaw = 0, h = 2.6): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  k.log('old', x, y - 0.2, z, x, y + h, z, 0.075, { seg: 6, solid: true });
  k.beam('old', x, y + h - 0.12, z, x + s * 0.55, y + h - 0.02, z + c * 0.55, 0.06);
  k.log('black', x + s * 0.5, y + h - 0.05, z + c * 0.5, x + s * 0.5, y + h - 0.3, z + c * 0.5, 0.012, { seg: 4 });
  k.lantern(x + s * 0.5, y + h - 0.42, z + c * 0.5);
}
export function signpost(k: Kit, x: number, y: number, z: number, arms: number[]): void {
  k.log('old', x, y - 0.2, z, x, y + 2.4, z, 0.07, { seg: 6, solid: true });
  arms.forEach((a, i) => { const hh = y + 2.15 - i * 0.3; k.box('planks', x + Math.sin(a) * 0.45, hh, z + Math.cos(a) * 0.45, 0.04, 0.2, 0.95, { yaw: a, solid: false }); });
}
/** Open canoe: lofted hull from quads. Local origin at the keel centre. */
export function canoe(k: Kit, x: number, y: number, z: number, yaw: number, len = 4.6): void {
  const c = Math.cos(yaw), s = Math.sin(yaw); const P = (lx: number, ly: number, lz: number): number[] => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  const N = 8; const sec = (t: number): number[][] => { const u = t * 2 - 1; const w = 0.46 * Math.pow(1 - u * u, 0.6) + 0.02, lift = Math.pow(Math.abs(u), 3) * 0.3; const zz = u * len / 2; return [[-w, 0.42 + lift, zz], [-w * 0.85, 0.14 + lift, zz], [0, lift, zz], [w * 0.85, 0.14 + lift, zz], [w, 0.42 + lift, zz]]; };
  for (let i = 0; i < N; i++) { const a = sec(i / N), b = sec((i + 1) / N); for (let j = 0; j < 4; j++) k.quad('old', [P(a[j][0], a[j][1], a[j][2]), P(a[j + 1][0], a[j + 1][1], a[j + 1][2]), P(b[j + 1][0], b[j + 1][1], b[j + 1][2]), P(b[j][0], b[j][1], b[j][2])], true); }
  for (const t of [0.3, 0.52, 0.74]) { const a = sec(t); const p = P(0, a[0][1] - 0.06, a[0][2]); k.box('dark', p[0], p[1], p[2], a[4][0] * 2, 0.04, 0.2, { yaw, solid: false }); }
}

// ---------------------------------------------------------------------------------------------
function lodge(physics: Physics, lamps: Lamps): THREE.Group {
  const p = poi('lodge'); const y = groundHeight(p.x, p.z);
  // local +x faces the trail and the pond
  const k = new Kit(p.x, y, p.z, -0.9);
  // main hall: ridge along z, 9.5 wide, 15 long, porch on +x
  const fy = cabin(k, -3, 0, 0, 9.5, 15, { h: 3.3, r: 0.18, foundation: 0.7, door: 0, east: [-4.6, 4.6], west: [-5, 0, 5], north: [-2.2, 2.2], south: [-2.2, 2.2], chimney: 'n', rise: 3.6, over: 0.9 });
  // porch deck, posts, shed roof, steps
  k.box('planks', 3.3, fy - 0.08, 0, 3.2, 0.16, 15.4); k.box('stone', 3.3, fy / 2 - 0.3, 0, 3.0, fy + 0.3, 15.0, { solid: false });
  for (let i = 0; i < 6; i++) { const z = -7.4 + i * 2.96; k.log('logs', 4.7, fy, z, 4.7, fy + 2.75, z, 0.13, { seg: 8, solid: true }); if (i < 5 && i !== 2) k.fence('old', [[4.7, fy, z], [4.7, fy, z + 2.96]], 0.95, { solid: true }); }
  k.beam('logs', 4.7, fy + 2.8, -7.8, 4.7, fy + 2.8, 7.8, 0.2, 0.22);
  k.box('roof', 3.45, fy + 3.12, 0, 3.9, 0.12, 16.6, { roll: -0.24 });
  for (let i = 0; i < 6; i++) { const z = -7.4 + i * 2.96; k.beam('dark', 1.75, fy + 3.5, z, 5.2, fy + 2.68, z, 0.1, 0.16); }
  k.stairs('planks', 6.6, 0, 0, 4.9, fy, 0, 2.6);
  for (const z of [-4.44, 4.44]) k.lantern(4.55, fy + 2.35, z, { intensity: 11, dist: 15 });
  k.lantern(4.55, fy + 2.35, 0, { intensity: 11, dist: 15 });
  // antlers over the door
  for (const s of [-1, 1]) { k.log('pale', 1.9, fy + 2.75, s * 0.12, 2.05, fy + 3.0, s * 0.55, 0.035, { seg: 5, r2: 0.02 }); k.log('pale', 2.05, fy + 3.0, s * 0.55, 2.0, fy + 3.3, s * 0.72, 0.022, { seg: 5, r2: 0.01 }); k.log('pale', 2.0, fy + 2.9, s * 0.36, 2.1, fy + 3.18, s * 0.34, 0.02, { seg: 5, r2: 0.008 }); }
  // porch furniture
  bench(k, 2.3, fy, -4.6, Math.PI / 2, 1.9); barrel(k, 2.2, fy, 6.6); barrel(k, 2.9, fy, 6.9, 0.85); crate(k, 2.3, fy, -6.7, 0.7, 0.2); crate(k, 2.25, fy + 0.7, -6.7, 0.5, 0.5);
  // yard: fire circle with log benches, hunt board, stalls, woodpile, lamp posts
  k.campfire(11.5, 0, 1.5, 1.2);
  bench(k, 11.5, 0, 4.3, 0, 2.2); bench(k, 14.2, 0, 1.2, Math.PI / 2, 2.2); bench(k, 11.2, 0, -1.4, 0.2, 2.2);
  // hunting board
  for (const s of [-1, 1]) k.log('old', 8.2, -0.2, 7.2 + s * 1.3, 8.2, 2.7, 7.2 + s * 1.3, 0.09, { seg: 6, solid: true });
  k.box('planks', 8.2, 1.6, 7.2, 0.1, 1.5, 2.5); k.box('roof', 8.2, 2.75, 7.2, 0.9, 0.08, 3.1, { solid: false });
  for (let i = 0; i < 7; i++) k.box('pale', 8.27, 1.2 + (i % 3) * 0.42 + rnd() * 0.1, 6.25 + (i % 4) * 0.62 + rnd() * 0.08, 0.02, 0.32, 0.26, { roll: 0, pitch: (rnd() - 0.5) * 0.2, solid: false });
  k.lantern(8.45, 2.5, 7.2, { intensity: 6, dist: 8 });
  stall(k, 9.5, 0, -7.5, -0.5); stall(k, 17.6, 0, 1.5, -1.57, 'hide'); // (the hide stall stood on the trail in)
  woodpile(k, -9.2, 0, 4, 4, Math.PI / 2); woodpile(k, -9.2, 0, -2, 3, Math.PI / 2);
  k.log('bark', -9, 0.25, 8, -9, 0.6, 8, 0.38, { seg: 10, solid: true }); k.box('rust', -9, 0.75, 8, 0.05, 0.4, 0.3, { roll: 0.4, solid: false });
  lampPost(k, 7.5, 0, 3.4, 1.2); lampPost(k, 16.5, 0, 6, -2.2); lampPost(k, 17.5, 0, -3, -1.2);
  crate(k, 12.6, 0, -8.6, 0.8, 0.3); crate(k, 13.5, 0, -8.9, 0.6, 1.1); barrel(k, 7.4, 0, -9.2); barrel(k, 8.2, 0, -9.5, 0.9);
  // paddock rails behind
  k.fence('old', [[-9, 0, -9], [-13, 0, -6], [-14, 0, 0], [-13, 0, 7], [-9.5, 0, 10.5]], 1.05);
  signpost(k, 18.5, 0, 9, [0.4, 2.2, -1.6]);
  k.anchor('npc:warden', 3.5, 2.1, fy).anchor('npc:huntmaster', 9.8, 5.2).anchor('board:hunt', 9.3, 7.2).anchor('npc:quartermaster', 10.9, -5.6);
  lamps.add(k.lamps, k.fires, k.smokes);
  return k.finish(physics, 'lodge');
}

function dock(physics: Physics, lamps: Lamps): THREE.Group {
  const p = poi('dock'); const dx = POND.x - p.x, dz = POND.z - p.z; const yaw = Math.atan2(dx, dz);
  const k = new Kit(p.x, 0.55, p.z, yaw); // deck height above the pond; local +z runs out over the water
  const L = 15;
  { const s = k.world(0, 0, -1); DOCKS.push({ x: s.x, z: s.z, yaw, len: L, w: 2.3 }); }
  for (let i = 0; i < Math.round(L / 0.32); i++) k.box('old', (rnd() - 0.5) * 0.06, 0, -1 + i * 0.32, 2.2 + (rnd() - 0.5) * 0.12, 0.07, 0.29, { yaw: (rnd() - 0.5) * 0.03, solid: false });
  k.collider(0, -0.1, L / 2 - 1, 2.3, 0.3, L + 0.4, 'wood');
  for (let z = 0; z <= L - 1; z += 3.4) for (const s of [-1, 1]) { k.log('bark', s * 1.05, -3.2, z, s * 1.05, 0.5 + (z > L - 3 ? 0.5 : 0), z, 0.12, { seg: 7, solid: true }); k.beam('old', -1.05, -0.12, z, 1.05, -0.12, z, 0.12, 0.14); }
  k.beam('old', -1.0, -0.1, -1, -1.0, -0.1, L - 1, 0.1, 0.14); k.beam('old', 1.0, -0.1, -1, 1.0, -0.1, L - 1, 0.1, 0.14);
  // end platform
  k.box('old', 1.9, 0, L - 2.2, 1.9, 0.08, 3.4); crate(k, 2.2, 0.04, L - 3.2, 0.6, 0.3); barrel(k, 2.3, 0.04, L - 1.4, 0.8);
  k.log('old', -1.05, 0.5, L - 1.2, -1.05, 2.3, L - 1.2, 0.06, { seg: 6 }); k.lantern(-1.05, 2.42, L - 1.2, { intensity: 10, dist: 14 });
  k.rope(-1.05, 1.0, L - 1.2, -1.05, 0.9, L - 4.6, 0.25); k.rope(1.05, 1.0, 6.8, 1.05, 0.9, 3.4, 0.25);
  canoe(k, -2.0, -0.62, L - 4.5, 0.12); canoe(k, 2.9, -0.62, 6.5, -0.2);
  k.rope(-1.05, 0.2, L - 4.6, -1.7, -0.2, L - 4.6, 0.1);
  lamps.add(k.lamps, k.fires, k.smokes);
  return k.finish(physics, 'dock');
}

export function hideRack(k: Kit, x: number, y: number, z: number, yaw: number): void {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const e of [-1, 1]) k.log('old', x + c * e * 1.1, y - 0.1, z - s * e * 1.1, x + c * e * 1.1, y + 1.9, z - s * e * 1.1, 0.05, { seg: 5, solid: true });
  k.log('old', x - c * 1.2, y + 1.8, z + s * 1.2, x + c * 1.2, y + 1.8, z - s * 1.2, 0.04, { seg: 5 });
  k.quad('hide', [[x - c * 0.8, y + 0.5, z + s * 0.8], [x + c * 0.8, y + 0.4, z - s * 0.8], [x + c * 0.9, y + 1.75, z - s * 0.9], [x - c * 0.9, y + 1.75, z + s * 0.9]], true);
}
function tannerCamp(physics: Physics, lamps: Lamps): THREE.Group {
  const p = poi('camp1'); const k = new Kit(p.x, groundHeight(p.x, p.z), p.z, 0.4);
  k.campfire(0, 0, 0, 1); bench(k, 0.2, 0, 2.4, 0, 2); bench(k, -0.3, 0, -2.4, 0, 1.8); // (the second bench stood across the trail in)
  k.tent(4.2, 0, 2.5, 3, 3.6, 2.1, 0.5); k.tent(3.2, 0, -4.2, 2.8, 3.4, 1.9, -0.5); k.tent(-4.6, 0, -3.4, 2.6, 3.2, 1.9, 2.3, 'hide');
  hideRack(k, -3.6, 0, 4.2, 0.6); hideRack(k, -5.6, 0, 1.4, 1.3); hideRack(k, 0.6, 0, -6.2, 0.1);
  // a rack knocked flat (the boars came through)
  k.log('old', 5.6, 0.08, -0.2, 7.6, 0.14, 1.1, 0.05, { seg: 5 }); k.log('old', 6.1, 0.06, 1.4, 7.9, 0.12, -0.4, 0.05, { seg: 5 }); k.quad('hide', [[5.6, 0.16, 0], [7.2, 0.18, -0.2], [7.4, 0.2, 1.2], [5.9, 0.17, 1.3]], true);
  barrel(k, 1.6, 0, 4.4, 0.9); crate(k, 2.4, 0, -1.6, 0.7, 0.4); woodpile(k, -1.2, 0, -4, 2.4, 0.3);
  // tripod with a pot over the fire
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.3; k.log('old', Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95, 0, 1.9, 0, 0.035, { seg: 5 }); }
  k.log('black', 0, 1.85, 0, 0, 0.95, 0, 0.01, { seg: 4 }); k.log('rust', 0, 0.62, 0, 0, 0.95, 0, 0.2, { seg: 9, r2: 0.24 });
  lampPost(k, 6.6, 0, 5.2, -2.4, 2.3);
  k.anchor('npc:tanner', -1.9, 1.7);
  lamps.add(k.lamps, k.fires, k.smokes);
  return k.finish(physics, 'camp1');
}
function rangerCabin(physics: Physics, lamps: Lamps): THREE.Group {
  const p = poi('cabin'); const k = new Kit(p.x, groundHeight(p.x, p.z), p.z, 2.6);
  const fy = cabin(k, 0, 0, 0, 5.2, 6.4, { door: -0.6, east: [1.9], west: [0], south: [0], chimney: 's', foundation: 0.45, rise: 2.0 });
  k.box('planks', 3.5, fy - 0.07, 0, 1.9, 0.14, 5.4); k.stairs('planks', 5.6, 0, -0.6, 4.45, fy, -0.6, 1.5);
  for (const z of [-2.6, 2.6]) k.log('logs', 4.3, fy, z, 4.3, fy + 2.3, z, 0.1, { seg: 7, solid: true });
  k.box('roof', 3.55, fy + 2.5, 0, 2.5, 0.1, 6.2, { roll: -0.22 }); k.lantern(4.2, fy + 1.95, -1.9, { intensity: 9, dist: 12 });
  bench(k, 3.3, fy, 1.6, Math.PI / 2, 1.5); woodpile(k, -3.4, 0, 1, 3, Math.PI / 2); barrel(k, 3.2, 0, 4.2);
  k.campfire(8, 0, 1.5, 0.9); bench(k, 8, 0, 3.8, 0, 1.8); k.anchor('npc:ranger', 6.4, 0.2);
  // watch platform on stilts beside the cabin
  for (const [x, z] of [[-1.3, -8.2], [1.3, -8.2], [-1.3, -5.8], [1.3, -5.8]]) k.log('bark', x, -0.2, z, x, 5.2, z, 0.12, { seg: 7, solid: true });
  k.box('planks', 0, 4.0, -7, 3.2, 0.12, 3.0); k.fence('old', [[-1.5, 4.06, -8.4], [1.5, 4.06, -8.4], [1.5, 4.06, -5.6]], 0.95); k.fence('old', [[-1.5, 4.06, -5.6], [-1.5, 4.06, -8.4]], 0.95);
  k.box('roof', 0, 5.35, -7, 3.8, 0.1, 3.6, { roll: 0.12, solid: false });
  k.stairs('old', 0.6, 0, -2.4, 0.6, 4.0, -5.5, 0.9, { rail: true });
  lamps.add(k.lamps, k.fires, k.smokes);
  return k.finish(physics, 'cabin');
}

/** Read-only records for the maps (src/ui/mapview.ts): every bridge (ends and width) and dock (start, yaw, length, width). */
export const BRIDGES: { ax: number; az: number; bx: number; bz: number; w: number }[] = [];
export const DOCKS: { x: number; z: number; yaw: number; len: number; w: number }[] = [];

/** Plank bridge on log piles from world (ax, az) to (bx, bz); deck sits just above both banks. */
export function bridge(physics: Physics, lamps: Lamps, ax: number, az: number, bx: number, bz: number, width = 3.2, lantern = true): THREE.Group {
  BRIDGES.push({ ax, az, bx, bz, w: width });
  const ya = groundHeight(ax, az), yb = groundHeight(bx, bz); const len = Math.hypot(bx - ax, bz - az); const yaw = Math.atan2(bx - ax, bz - az);
  const k = new Kit(ax, ya + 0.12, az, yaw); const rise = yb - ya; const arch = 0.5;
  const H = (z: number) => rise * (z / len) + Math.sin((z / len) * Math.PI) * arch;
  const n = Math.round(len / 0.34);
  for (let i = 0; i < n; i++) { const z = (i + 0.5) * (len / n); k.box('old', (rnd() - 0.5) * 0.05, H(z), z, width + (rnd() - 0.5) * 0.14, 0.09, len / n - 0.03, { pitch: -Math.atan2(H(z + 0.2) - H(z - 0.2), 0.4), yaw: (rnd() - 0.5) * 0.02, solid: false }); }
  const segs = 6; for (let i = 0; i < segs; i++) { const z0 = (i / segs) * len, z1 = ((i + 1) / segs) * len; k.collider(0, (H(z0) + H(z1)) / 2 - 0.12, (z0 + z1) / 2, width, 0.3, len / segs + 0.1, 'wood', 0, -Math.atan2(H(z1) - H(z0), z1 - z0)); }
  for (const s of [-1, 1]) {
    const pts: number[][] = []; for (let i = 0; i <= 5; i++) { const z = (i / 5) * len; pts.push([s * (width / 2 - 0.08), H(z), z]); }
    k.fence('old', pts, 1.0, { rails: 2 });
    for (let i = 0; i < 5; i++) { const z0 = (i / 5) * len, z1 = ((i + 1) / 5) * len; k.beam('old', s * (width / 2 - 0.2), H(z0) - 0.16, z0, s * (width / 2 - 0.2), H(z1) - 0.16, z1, 0.18, 0.24); }
  }
  for (let i = 1; i < 5; i++) { const z = (i / 5) * len; for (const s of [-1, 1]) k.log('bark', s * (width / 2 - 0.3), -5, z, s * (width / 2 - 0.3), H(z) - 0.1, z, 0.15, { seg: 7 }); k.beam('old', -width / 2, H(z) - 0.3, z, width / 2, H(z) - 0.3, z, 0.16, 0.2); }
  if (lantern) { k.log('old', width / 2 - 0.08, H(0), 0, width / 2 - 0.08, H(0) + 2.4, 0, 0.06, { seg: 6 }); k.lantern(width / 2 - 0.08, H(0) + 2.5, 0); k.log('old', -width / 2 + 0.08, H(len), len, -width / 2 + 0.08, H(len) + 2.4, len, 0.06, { seg: 6 }); k.lantern(-width / 2 + 0.08, H(len) + 2.5, len); }
  lamps.add(k.lamps, k.fires, k.smokes);
  return k.finish(physics, 'bridge');
}

function startCamp(physics: Physics, lamps: Lamps): THREE.Group {
  // where the ranger walks in: a wayside shrine-post, a cold fire, a lantern to pull the eye up the track
  const k = new Kit(2, groundHeight(2, 226), 226, 0);
  signpost(k, 3.4, groundHeight(5.4, 220) - k.y, -6, [0, 1.7]);
  lampPost(k, -2.6, groundHeight(-0.6, 212) - k.y, -14, 1.57);
  lampPost(k, 3.9, groundHeight(5.9, 196) - k.y, -30, -1.57);
  lamps.add(k.lamps, k.fires, k.smokes);
  return k.finish(physics, 'start');
}

export function buildSites(physics: Physics, lamps: Lamps): THREE.Group {
  const g = new THREE.Group(); g.name = 'sites';
  g.add(lodge(physics, lamps), dock(physics, lamps), tannerCamp(physics, lamps), rangerCabin(physics, lamps), startCamp(physics, lamps));
  // the south track crosses the river below the lodge turn
  for (const c of crossings('south')) g.add(bridge(physics, lamps, c.a[0], c.a[1], c.b[0], c.b[1]));
  return g;
}
