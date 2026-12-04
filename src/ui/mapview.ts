// The atlas in ink: the forest floor painted as a cartographer's sheet (2 px per metre), the same
// paper and grade laid over the other realms' sheets, and the marks both maps share (roads in
// casing, roofs, bridges and docks, link icons, the route, the fog, enemy dots). The minimap is
// drawn here too; the full map (panels.ts, MapPane) uses the same pieces.
import { heightfield, PATHS, resample, MANA, GIANTS, WORLD_HALF, trees, Species, POIS, WATERFALL } from '../world/layout';
import { FOOTPRINTS } from '../world/kit';
import { BRIDGES, DOCKS } from '../world/sites';
import { realmAt } from '../game/director';
import type { Realm, Vec3 } from '../game/types';
import type { Enemy } from '../game/ai/types';
import { LAYERS, LINKS, NAV, fog, layerMetres, layerXY, seenAt, type LinkKind, type MapLayer } from './atlas';
import type { FogGrid } from './fog';
import { cluster, type Mark } from './mapmarks';

export const PX = 2;                        // sheet pixels per metre
/** The sheet runs past the playable square into the border hills, so no map shows a void at the edge. */
export const SHEET_HALF = 290;
const SIZE = SHEET_HALF * 2 * PX;           // 1160
export const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
export const SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", Roboto, sans-serif';
export const INK = { gold: '#e3c27a', goldDim: '#a88d55', cream: '#f3e6c4', dark: '#16130d', road: '#ecd9a8', trail: '#d6bf8c', casing: 'rgba(38,27,16,0.92)' };

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const hash = (x: number, y: number): number => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ------------------------------------------------------------------------------------------------
// The forest sheet
let base: HTMLCanvasElement | null = null, inner: HTMLCanvasElement | null = null;

/** The playable square of the forest sheet (±WORLD_HALF; the canopy paints its floor from this). */
export function baseMap(): HTMLCanvasElement {
  if (inner) return inner;
  const c = inner = document.createElement('canvas'); c.width = c.height = WORLD_HALF * 2 * PX;
  const o = (SHEET_HALF - WORLD_HALF) * PX; c.getContext('2d')!.drawImage(forestSheet(), o, o, c.width, c.height, 0, 0, c.width, c.height);
  return c;
}

/** The forest floor, painted once (±SHEET_HALF): relief, contours, water, woods, roads, bridges, docks, roofs. */
export function forestSheet(): HTMLCanvasElement {
  if (base) return base;
  const t0 = performance.now();
  const c = base = document.createElement('canvas'); c.width = c.height = SIZE;
  const ctx = c.getContext('2d')!;
  paintRelief(ctx);
  paintMarks(ctx);
  finishSheet(ctx, SIZE, SIZE, false);
  (globalThis as unknown as { __mapMs?: number }).__mapMs = Math.round(performance.now() - t0);
  return c;
}

/** Height ramp of the forest: moss in the hollows, olive and tan up the slopes, pale granite on the crag. */
const RAMP: [number, number, number, number][] = [[-2, 84, 88, 58], [4, 96, 98, 62], [12, 114, 110, 70], [22, 136, 124, 80], [34, 158, 140, 94], [55, 178, 160, 116], [85, 206, 190, 152]];
function ramp(h: number, o: number[]): void {
  let i = 0; while (i < RAMP.length - 2 && h > RAMP[i + 1][0]) i++;
  const a = RAMP[i], b = RAMP[i + 1], t = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  o[0] = a[1] + (b[1] - a[1]) * t; o[1] = a[2] + (b[2] - a[2]) * t; o[2] = a[3] + (b[3] - a[3]) * t;
}

function paintRelief(ctx: CanvasRenderingContext2D): void {
  const hf = heightfield(), n = hf.n, half = hf.half;
  // heights on the 1 m lattice of the playable square, and a softened copy for shade and contours
  const N = SHEET_HALF * 2 + 1, off = half - SHEET_HALF;
  const H = new Float32Array(N * N), HS = new Float32Array(N * N), T = new Float32Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = hf.h[(j + off) * n + i + off];
  HS.set(H);
  for (let pass = 0; pass < 3; pass++) {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; T[k] = (HS[i > 0 ? k - 1 : k] + 2 * HS[k] + HS[i < N - 1 ? k + 1 : k]) / 4; }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; HS[k] = (T[j > 0 ? k - N : k] + 2 * T[k] + T[j < N - 1 ? k + N : k]) / 4; }
  }
  // hill-shade from the north-west, 40 degrees up, on the lattice
  const SH = new Float32Array(N * N), GR = new Float32Array(N * N);
  const Lx = -0.5417, Lz = -0.5417, Ly = 0.6428;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i;
    const dx = (HS[i < N - 1 ? k + 1 : k] - HS[i > 0 ? k - 1 : k]) / 2, dz = (HS[j < N - 1 ? k + N : k] - HS[j > 0 ? k - N : k]) / 2;
    const l = Math.sqrt(dx * dx + 1 + dz * dz);
    const s = (-dx * Lx + Ly - dz * Lz) / l;
    SH[k] = clamp(1 + 1.15 * (s - Ly), 0.5, 1.3);
    GR[k] = Math.sqrt(dx * dx + dz * dz);
  }
  const RD = hf.riverDist, CL = hf.clear;
  const sampleN = (a: Float32Array, gx: number, gz: number): number => {
    const x = clamp(gx, 0, N - 1.001), z = clamp(gz, 0, N - 1.001), i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * N + i;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + N] * (1 - u) + a[k + N + 1] * u) * v;
  };
  const sampleH = (a: Float32Array, gx: number, gz: number): number => {
    const x = clamp(gx + off, 0, n - 1.001), z = clamp(gz + off, 0, n - 1.001), i = x | 0, j = z | 0, u = x - i, v = z - j, k = j * n + i;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + n] * (1 - u) + a[k + n + 1] * u) * v;
  };
  const img = ctx.createImageData(SIZE, SIZE), d = img.data, col = [0, 0, 0];
  const CI = 4;   // contour interval (m); every fifth an index line
  for (let py = 0; py < SIZE; py++) {
    const gz = (py + 0.5) / PX;
    for (let px = 0; px < SIZE; px++) {
      const gx = (px + 0.5) / PX, o = (py * SIZE + px) * 4;
      const h = sampleN(H, gx, gz), hs = sampleN(HS, gx, gz), sh = sampleN(SH, gx, gz), gr = sampleN(GR, gx, gz);
      ramp(h, col); let r = col[0], g = col[1], b = col[2];
      // meadows and clearings: lighter, yellower grass
      const cl = sampleH(CL, gx, gz); r += (148 - r) * cl * 0.42; g += (146 - g) * cl * 0.42; b += (92 - b) * cl * 0.42;
      r *= sh; g *= sh; b *= sh;
      // contours on the softened field, constant width whatever the slope
      const t = hs / CI, fr = t - Math.floor(t), dl = Math.min(fr, 1 - fr) * CI;
      const dpx = (dl / Math.max(gr, 0.02)) * PX; const level = Math.round(t), index = level % 5 === 0;
      const lw = index ? 1.25 : 0.7; let ca = clamp(lw - dpx + 0.5, 0, 1) * (index ? 0.5 : 0.26) * clamp(gr * 6, 0, 1);
      if (ca > 0) { r += (44 - r) * ca; g += (30 - g) * ca; b += (18 - b) * ca; }
      // water: inked, darker with depth, a pale shore inside a dark bank line
      const rd = sampleH(RD, gx, gz);
      if (rd < 1.2) {
        const wa = clamp((0.4 - rd) * PX / 1.4 + 0.5, 0, 1);
        const deep = clamp(-rd / 9, 0, 1);
        let wr = 70 - 34 * deep, wg = 108 - 44 * deep, wb = 106 - 34 * deep;
        if (rd < -1.2 && rd > -2.6) { const k = 1 - Math.abs(rd + 1.9) / 0.7; wr += (150 - wr) * k * 0.3; wg += (184 - wg) * k * 0.3; wb += (170 - wb) * k * 0.3; }
        if (rd < -3.5 && (py % 6 === 0) && hash(px >> 3, py) > 0.35) { wr += 14; wg += 18; wb += 18; }   // engraved ripple lines
        r += (wr - r) * wa; g += (wg - g) * wa; b += (wb - b) * wa;
        const bank = clamp(1.15 - Math.abs(rd - 0.15) * PX, 0, 1) * 0.85;
        if (bank > 0) { r += (24 - r) * bank; g += (36 - g) * bank; b += (34 - b) * bank; }
        ca = 0;
      }
      // past the playable square the border hills fade under a wash and a hatch
      const ex = Math.max(Math.abs(gx - SHEET_HALF), Math.abs(gz - SHEET_HALF)) - WORLD_HALF;
      if (ex > -6) { const k = clamp((ex + 6) / 22, 0, 1) * 0.5 + (ex > 0 && ((px + py) % 7) < 1 ? 0.12 : 0); r += (52 - r) * k; g += (44 - g) * k; b += (30 - b) * k; }
      // paper: a little parchment, mottle and grain
      r = r * 0.84 + 222 * 0.16; g = g * 0.84 + 202 * 0.16; b = b * 0.84 + 156 * 0.16;
      const m = (hash(px >> 4, py >> 4) - 0.5) * 7 + (hash(px, py) - 0.5) * 8;
      d[o] = r + m; d[o + 1] = g + m * 0.92; d[o + 2] = b + m * 0.75; d[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const W = (x: number): number => (x + SHEET_HALF) * PX;

function paintMarks(ctx: CanvasRenderingContext2D): void {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // woods: an engraver's stipple, a small crown per tree, darker on the shaded side (clearings stay open)
  for (const t of trees()) {
    if (t.sp === Species.Giant || t.s < 9 || Math.abs(t.x) > SHEET_HALF || Math.abs(t.z) > SHEET_HALF) continue;   // s is the tree's height (m); the understory is left out
    const r = Math.min(3, t.s * 0.075) * PX, x = W(t.x), y = W(t.z);
    ctx.fillStyle = 'rgba(30,34,16,0.22)'; ctx.beginPath(); ctx.arc(x + r * 0.35, y + r * 0.35, r, 0, 6.283); ctx.fill();
    ctx.fillStyle = t.sp === Species.Birch ? 'rgba(120,126,70,0.5)' : 'rgba(58,70,34,0.5)'; ctx.beginPath(); ctx.arc(x, y, r * 0.8, 0, 6.283); ctx.fill();
  }
  // the falls: a pale hatched drop
  { const [tx, tz] = WATERFALL.top, [bx, bz] = WATERFALL.bottom; ctx.strokeStyle = 'rgba(214,232,224,0.75)'; ctx.lineWidth = WATERFALL.width * PX * 0.7; ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.moveTo(W(tx), W(tz)); ctx.lineTo(W(bx), W(bz)); ctx.stroke(); ctx.setLineDash([]); }
  // roads: casing for all, then the fills; tracks over trails
  const lines = PATHS.map((p) => ({ p, pts: resample(p.pts, 1.2, p.closed) }));
  const width = (kind: string, w: number): number => (kind === 'track' ? 2 * w * PX * 0.62 : Math.max(2.4, 2 * w * PX * 0.72));
  const stroke = (pts: number[][], closed?: boolean): void => { ctx.beginPath(); pts.forEach((q, i) => (i ? ctx.lineTo(W(q[0]), W(q[1])) : ctx.moveTo(W(q[0]), W(q[1])))); if (closed) ctx.closePath(); ctx.stroke(); };
  for (const kind of ['trail', 'track']) {
    for (const { p, pts } of lines) if (p.kind === kind) { ctx.strokeStyle = INK.casing; ctx.lineWidth = width(p.kind, p.w) + (kind === 'track' ? 2.8 : 2); stroke(pts, p.closed); }
    for (const { p, pts } of lines) if (p.kind === kind) { ctx.strokeStyle = kind === 'track' ? INK.road : INK.trail; ctx.lineWidth = width(p.kind, p.w); stroke(pts, p.closed); }
  }
  // a centre line of wheel ruts on the tracks
  ctx.strokeStyle = 'rgba(150,118,72,0.45)'; ctx.lineWidth = 0.8; ctx.setLineDash([3, 4]);
  for (const { p, pts } of lines) if (p.kind === 'track') stroke(pts, p.closed);
  ctx.setLineDash([]);
  // bridges and docks: planked decks with rails
  const deck = (ax: number, az: number, bx: number, bz: number, w: number): void => {
    const x0 = W(ax), y0 = W(az), x1 = W(bx), y1 = W(bz), len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0), hw = (w * PX) / 2;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(1, -hw + 1.5, len, hw * 2);
    ctx.fillStyle = '#a3774a'; ctx.fillRect(0, -hw, len, hw * 2);
    ctx.strokeStyle = 'rgba(70,44,24,0.7)'; ctx.lineWidth = 0.6; ctx.beginPath(); for (let s = 1.6; s < len; s += 1.6) { ctx.moveTo(s, -hw); ctx.lineTo(s, hw); } ctx.stroke();
    ctx.strokeStyle = '#2b1a0e'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(0, -hw); ctx.lineTo(len, -hw); ctx.moveTo(0, hw); ctx.lineTo(len, hw); ctx.stroke();
    ctx.restore();
  };
  for (const b of BRIDGES) deck(b.ax, b.az, b.bx, b.bz, b.w);
  for (const k of DOCKS) deck(k.x, k.z, k.x + Math.sin(k.yaw) * k.len, k.z + Math.cos(k.yaw) * k.len, k.w);
  // roofs from the real footprints: a cast shadow, a lit and a shaded pitch either side of the ridge
  for (const f of FOOTPRINTS) {
    if (f.y < -12 || f.y > 95 || Math.abs(f.x) > SHEET_HALF || Math.abs(f.z) > SHEET_HALF) continue;
    roof(ctx, W(f.x), W(f.z), f.yaw, f.hw * PX, f.hd * PX, f.kind, f.tilt ?? 0);
  }
  // the giants and the Heartpine: trunks seen from above, cut like a log end
  for (const gt of GIANTS) {
    if (Math.abs(gt.x) > SHEET_HALF || Math.abs(gt.z) > SHEET_HALF) continue;
    const x = W(gt.x), y = W(gt.z), r = gt.r * PX;
    ctx.fillStyle = 'rgba(16,24,14,0.3)'; ctx.beginPath(); ctx.arc(x + 2, y + 2, r * 2.2, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#4a3622'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.strokeStyle = 'rgba(227,194,122,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.strokeStyle = 'rgba(227,194,122,0.22)'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 6.283); ctx.stroke();
  }
  { const x = W(MANA.x), y = W(MANA.z), R = MANA.trunkR * PX;
    const sh = ctx.createRadialGradient(x, y, R * 0.9, x, y, MANA.rootR * PX); sh.addColorStop(0, 'rgba(20,16,10,0.55)'); sh.addColorStop(1, 'rgba(20,16,10,0)'); ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(x, y, MANA.rootR * PX, 0, 6.283); ctx.fill();
    // buttress roots
    ctx.strokeStyle = '#4b3521'; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const a = i * 0.449 + 0.2, l = R * (1.35 + 0.25 * Math.sin(i * 2.3)); ctx.lineWidth = R * 0.16; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * R * 0.8, y + Math.sin(a) * R * 0.8); ctx.lineTo(x + Math.cos(a + 0.08) * l, y + Math.sin(a + 0.08) * l); ctx.stroke(); }
    const bark = ctx.createRadialGradient(x - R * 0.3, y - R * 0.3, R * 0.1, x, y, R); bark.addColorStop(0, '#8a6440'); bark.addColorStop(1, '#4e361f');
    ctx.fillStyle = bark; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill();
    for (let k = 1; k < 7; k++) { ctx.strokeStyle = `rgba(40,26,12,${0.18 + 0.05 * (k % 2)})`; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, R * (k / 7), 0, 6.283); ctx.stroke(); }
    ctx.strokeStyle = INK.gold; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.stroke();
    ctx.strokeStyle = 'rgba(227,194,122,0.35)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.arc(x, y, R + 3, 0, 6.283); ctx.stroke(); }
  // clearings of named places: a faint dashed ring of the trodden ground
  ctx.strokeStyle = 'rgba(236,217,168,0.22)'; ctx.lineWidth = 0.8; ctx.setLineDash([2, 3]);
  for (const p of POIS) if (p.flatten && p.id !== 'mana') { ctx.beginPath(); ctx.arc(W(p.x), W(p.z), p.r * PX, 0, 6.283); ctx.stroke(); }
  ctx.setLineDash([]);
}

/** One roof: shadow, then two pitches split along the ridge (local z) lit from the north-west, or one pitch for a lean-to. */
function roof(ctx: CanvasRenderingContext2D, x: number, y: number, yaw: number, hw: number, hd: number, kind: 'roof' | 'tent' | 'lean', tilt: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-yaw);     // three.js yaw about +y is clockwise-negative on the sheet (z points down)
  ctx.fillStyle = 'rgba(14,9,4,0.5)'; ctx.fillRect(-hw + 1.8, -hd + 1.8, hw * 2, hd * 2);
  const tent = kind === 'tent', lit = tent ? '#d8c9a0' : '#b8704a', dark = tent ? '#9c8d68' : '#73402a';
  if (kind === 'lean') { ctx.fillStyle = tilt < 0 ? lit : dark; ctx.fillRect(-hw, -hd, hw * 2, hd * 2); }
  else { ctx.fillStyle = lit; ctx.fillRect(-hw, -hd, hw, hd * 2); ctx.fillStyle = dark; ctx.fillRect(0, -hd, hw, hd * 2); }
  if (!tent) { ctx.strokeStyle = 'rgba(60,28,14,0.4)'; ctx.lineWidth = 0.5; ctx.beginPath(); for (let s = -hd + 1.3; s < hd; s += 1.3) { ctx.moveTo(-hw, s); ctx.lineTo(hw, s); } ctx.stroke(); }
  ctx.strokeStyle = '#24140a'; ctx.lineWidth = 1; ctx.strokeRect(-hw, -hd, hw * 2, hd * 2);
  if (kind !== 'lean') { ctx.strokeStyle = tent ? '#f0e4c0' : '#e8a878'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -hd); ctx.lineTo(0, hd); ctx.stroke(); }
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------
// The same hand over every sheet: paper grain, a sepia grade for sheets painted in other inks, a vignette
let grain: HTMLCanvasElement | null = null;
function grainTile(): HTMLCanvasElement {
  if (grain) return grain;
  const c = grain = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; const im = g.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const v = 200 + (hash(i & 127, i >> 7) - 0.5) * 70 + (hash((i & 127) >> 3, i >> 10) - 0.5) * 30; im.data[i * 4] = v; im.data[i * 4 + 1] = v * 0.96; im.data[i * 4 + 2] = v * 0.86; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
function finishSheet(ctx: CanvasRenderingContext2D, w: number, h: number, tone: boolean): void {
  ctx.save();
  if (tone) { ctx.globalCompositeOperation = 'color'; ctx.fillStyle = 'rgba(128,98,58,0.3)'; ctx.fillRect(0, 0, w, h); }
  ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.5; ctx.fillStyle = ctx.createPattern(grainTile(), 'repeat')!; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.72); vg.addColorStop(0, 'rgba(20,14,6,0)'); vg.addColorStop(1, 'rgba(20,14,6,0.42)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
const finished = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
/** A layer's sheet with the atlas's paper and grade on it (the forest is painted in it already). */
export function sheet(L: MapLayer): HTMLCanvasElement {
  const src = L.canvas(); if (src === base) return src;
  let f = finished.get(src);
  if (!f) { f = document.createElement('canvas'); f.width = src.width; f.height = src.height; const g = f.getContext('2d')!; g.drawImage(src, 0, 0); finishSheet(g, f.width, f.height, true); finished.set(src, f); }
  return f;
}

/** Draw a layer's sheet so world box [bx0..bx1] x [bz0..bz1] lands on the screen rect; the source rectangle is clamped to the canvas (Safari draws nothing otherwise). */
export function drawSheet(ctx: CanvasRenderingContext2D, L: MapLayer, sx: (x: number) => number, sy: (z: number) => number): void {
  const img = sheet(L), b = L.bounds, kx = img.width / (b.maxX - b.minX), kz = img.height / (b.maxZ - b.minZ);
  const cw = ctx.canvas.width, ch = ctx.canvas.height, m = ctx.getTransform(), inv = m.inverse();
  // the visible part of the screen in this context's units, then in layer units
  const vx0 = inv.a * 0 + inv.c * 0 + inv.e, vy0 = inv.b * 0 + inv.d * 0 + inv.f, vx1 = inv.a * cw + inv.c * ch + inv.e, vy1 = inv.b * cw + inv.d * ch + inv.f;
  const lx = (X: number): number => { const a = sx(b.minX), c = sx(b.maxX); return b.minX + ((X - a) / (c - a)) * (b.maxX - b.minX); };
  const lz = (Y: number): number => { const a = sy(b.minZ), c = sy(b.maxZ); return b.minZ + ((Y - a) / (c - a)) * (b.maxZ - b.minZ); };
  const ax = clamp(Math.min(lx(vx0), lx(vx1)), b.minX, b.maxX), bx = clamp(Math.max(lx(vx0), lx(vx1)), b.minX, b.maxX);
  const az = clamp(Math.min(lz(vy0), lz(vy1)), b.minZ, b.maxZ), bz = clamp(Math.max(lz(vy0), lz(vy1)), b.minZ, b.maxZ);
  if (bx - ax < 1e-3 || bz - az < 1e-3) return;
  const srcX = (ax - b.minX) * kx, srcY = (az - b.minZ) * kz, srcW = Math.min(img.width - srcX, (bx - ax) * kx), srcH = Math.min(img.height - srcY, (bz - az) * kz);
  if (srcW <= 0 || srcH <= 0) return;
  ctx.drawImage(img, srcX, srcY, srcW, srcH, sx(ax), sy(az), sx(ax + srcW / kx) - sx(ax), sy(az + srcH / kz) - sy(az));
}

// ------------------------------------------------------------------------------------------------
// Fog: a soft shroud over ground not yet walked
const shrouds = new Map<FogGrid, { c: HTMLCanvasElement; v: number }>();
function shroudOf(f: FogGrid): HTMLCanvasElement {
  let s = shrouds.get(f);
  if (!s) { const c = document.createElement('canvas'); c.width = f.nx * 2; c.height = f.nz * 2; s = { c, v: -1 }; shrouds.set(f, s); }
  if (s.v !== f.version) {
    const g = s.c.getContext('2d')!, dirty = f.changed;
    const partial = dirty.version === f.version && s.v === f.version - 1;
    // soft() samples one neighbouring cell on each side.
    const x0 = partial ? Math.max(0, dirty.x0 - 1) * 2 : 0;
    const z0 = partial ? Math.max(0, dirty.z0 - 1) * 2 : 0;
    const x1 = partial ? Math.min(f.nx, dirty.x1 + 2) * 2 : s.c.width;
    const z1 = partial ? Math.min(f.nz, dirty.z1 + 2) * 2 : s.c.height;
    const w = x1 - x0, im = g.createImageData(w, z1-z0), d = im.data;
    for (let j = z0; j < z1; j++) for (let i = x0; i < x1; i++) {
      const ci = i >> 1, cj = j >> 1, seen = f.soft(ci, cj);
      const n = (hash(i, j) - 0.5) * 0.18 + (hash(i >> 2, j >> 2) - 0.5) * 0.25;
      const a = clamp((1 - seen) * 1.15 + n * (seen > 0 && seen < 1 ? 1 : 0.4), 0, 1);
      const o = ((j-z0) * w + i-x0) * 4; d[o] = 26 + n * 30; d[o + 1] = 23 + n * 26; d[o + 2] = 17 + n * 18; d[o + 3] = a * 222;
    }
    g.putImageData(im, x0, z0); s.v = f.version;
  }
  return s.c;
}
/** Lay the shroud of a realm's fog over the map. */
export function drawFog(ctx: CanvasRenderingContext2D, realm: Realm, sx: (x: number) => number, sy: (z: number) => number, alpha = 1): void {
  const f = fog(realm); if (!f) return;
  const b = f.b, c = shroudOf(f); ctx.save(); ctx.imageSmoothingEnabled = true; ctx.globalAlpha = alpha;
  ctx.drawImage(c, sx(b.minX), sy(b.minZ), sx(b.minX + f.nx * f.cell) - sx(b.minX), sy(b.minZ + f.nz * f.cell) - sy(b.minZ)); ctx.restore();
}

// ------------------------------------------------------------------------------------------------
// Marks shared by both maps
/** Con colour of an enemy by its level against the hunter's. */
export function conColor(gap: number): string { return gap <= -5 ? '#9a9a92' : gap <= -2 ? '#7fd36a' : gap <= 1 ? '#f2d651' : gap <= 3 ? '#ff9a3c' : '#ff4a3a'; }

/** A door or ride icon: a dark disc with a gold rim and the glyph of the way. */
export function drawLinkIcon(ctx: CanvasRenderingContext2D, kind: LinkKind, x: number, y: number, r: number, dim = false): void {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fillStyle = 'rgba(20,17,11,0.94)'; ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.16); ctx.strokeStyle = dim ? 'rgba(227,194,122,0.5)' : INK.gold; ctx.stroke();
  const k = r / 7; ctx.scale(k, k); ctx.strokeStyle = '#f3dfae'; ctx.fillStyle = '#f3dfae'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  switch (kind) {
    case 'door': ctx.moveTo(-3, 4); ctx.lineTo(-3, -1); ctx.arc(0, -1, 3, Math.PI, 0); ctx.lineTo(3, 4); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(1.2, 1.4, 0.6, 0, 6.283); ctx.fill(); break;
    case 'lift': ctx.moveTo(0, -4.2); ctx.lineTo(0, 4.2); ctx.moveTo(-2.4, -1.8); ctx.lineTo(0, -4.2); ctx.lineTo(2.4, -1.8); ctx.moveTo(-2.4, 1.8); ctx.lineTo(0, 4.2); ctx.lineTo(2.4, 1.8); ctx.stroke(); break;
    case 'cart': ctx.moveTo(-4, -2); ctx.lineTo(4, -2); ctx.lineTo(3, 1.5); ctx.lineTo(-3, 1.5); ctx.closePath(); ctx.stroke(); ctx.beginPath(); ctx.arc(-2, 3.2, 1.1, 0, 6.283); ctx.arc(2, 3.2, 1.1, 0, 6.283); ctx.fill(); break;
    case 'zip': ctx.moveTo(-4.5, -3.5); ctx.lineTo(4.5, 3.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 3); ctx.moveTo(-1.5, 3); ctx.lineTo(1.5, 3); ctx.stroke(); break;
    case 'canoe': ctx.moveTo(-4.5, -0.5); ctx.quadraticCurveTo(0, 4.5, 4.5, -0.5); ctx.quadraticCurveTo(0, 1.6, -4.5, -0.5); ctx.fill(); ctx.beginPath(); ctx.moveTo(1, -4); ctx.lineTo(-1.2, 2.4); ctx.stroke(); break;
    case 'sap': ctx.moveTo(0, -4.4); ctx.bezierCurveTo(3.6, 0, 3, 3.8, 0, 3.8); ctx.bezierCurveTo(-3, 3.8, -3.6, 0, 0, -4.4); ctx.fill(); break;
  }
  ctx.restore();
}

/** The route: a dark casing and a gold dashed line along the roads. */
export function drawRoute(ctx: CanvasRenderingContext2D, pts: [number, number][], sx: (x: number) => number, sy: (z: number) => number, w: number, t: number): void {
  if (pts.length < 2) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = (): void => { ctx.beginPath(); pts.forEach(([x, z], i) => (i ? ctx.lineTo(sx(x), sy(z)) : ctx.moveTo(sx(x), sy(z)))); };
  path(); ctx.strokeStyle = 'rgba(20,14,6,0.8)'; ctx.lineWidth = w + 2.6; ctx.stroke();
  path(); ctx.strokeStyle = '#ffd36e'; ctx.lineWidth = w; ctx.setLineDash([w * 2.2, w * 1.6]); ctx.lineDashOffset = -t * w * 6; ctx.stroke();
  ctx.restore();
}

/** The hunter: a cream arrowhead with a gold edge and a soft view cone. `rot` is the screen angle of forward. */
export function drawPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, rot: number, s: number, cone: boolean): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  if (cone) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 42 * s); g.addColorStop(0, 'rgba(255,240,200,0.42)'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 42 * s, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); ctx.closePath(); ctx.fill(); }
  ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 5 * s;
  ctx.beginPath(); ctx.moveTo(0, -9 * s); ctx.lineTo(6.5 * s, 7 * s); ctx.lineTo(0, 3.6 * s); ctx.lineTo(-6.5 * s, 7 * s); ctx.closePath();
  ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 1.5 * s; ctx.strokeStyle = '#a8843c'; ctx.stroke();
  ctx.restore();
}

/** A quest diamond. */
export function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha = 1): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgba(227,194,122,0.85)'; ctx.shadowBlur = r * 1.4; ctx.fillStyle = INK.gold; ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.shadowBlur = 0; ctx.strokeStyle = '#1a1710'; ctx.lineWidth = Math.max(1, r * 0.22); ctx.strokeRect(-r, -r, r * 2, r * 2); ctx.fillStyle = '#1a1710'; ctx.fillRect(-r * 0.32, -r * 0.32, r * 0.64, r * 0.64);
  ctx.restore();
}

// ------------------------------------------------------------------------------------------------
// The minimap
export interface MiniOpts {
  cssWidth?: number;
  pos: Vec3; yaw: number; level: number; realm: Realm; rotate: boolean;
  /** css px per metre */ scale: number;
  enemies: readonly Enemy[]; markers: readonly { pos: Vec3; kind: string; mark?: string }[];
  quest: Vec3 | null; t: number;
}

export function drawMinimap(cv: HTMLCanvasElement, o: MiniOpts): number {
  const ctx = cv.getContext('2d'); if (!ctx) return 0;
  const S = cv.width, R = S / 2, css = o.cssWidth ?? (cv.clientWidth || 104), dp = S / css;   // device px per css px
  const realm = o.realm, L = LAYERS.get(realm);
  const per = layerMetres(realm);                     // metres per layer unit
  const k = o.scale * 2 * dp * per;                   // device px per layer unit (scale: css px per half metre, as before)
  const [px, pz] = layerXY(realm, o.pos.x, o.pos.y, o.pos.z);
  const plan = !L?.project;
  const rot = o.rotate && plan ? o.yaw : 0;           // turn-with-view: forward is up
  const cs = Math.cos(rot), sn = Math.sin(rot);
  // layer point -> minimap px (rotated about the hunter)
  const P = (x: number, z: number): [number, number] => { const dx = (x - px) * k, dz = (z - pz) * k; return [R + dx * cs - dz * sn, R + dx * sn + dz * cs]; };
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, S, S);
  ctx.beginPath(); ctx.arc(R, R, R, 0, 6.283); ctx.clip();
  ctx.fillStyle = '#29231a'; ctx.fillRect(0, 0, S, S);   // beyond the sheet: the dark of the border hills
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  if (L) {
    ctx.save(); ctx.translate(R, R); ctx.rotate(rot); ctx.translate(-R, -R);
    const sx = (x: number): number => R + (x - px) * k, sy = (z: number): number => R + (z - pz) * k;
    drawSheet(ctx, L.plain ? { ...L, canvas: L.plain } : L, sx, sy);   // without names where they pile up (the mines)
    drawFog(ctx, realm, sx, sy, 0.55);   // lighter here: the ground about you stays readable
    if (NAV.route && NAV.realm === realm) drawRoute(ctx, NAV.route.pts, sx, sy, 2.2 * dp, o.t);
    ctx.restore();
  }
  // vignette at the rim
  const vg = ctx.createRadialGradient(R, R, R * 0.62, R, R, R); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, S, S);
  const u = dp;   // one css px
  const inside = (x: number, y: number, m: number): boolean => (x - R) ** 2 + (y - R) ** 2 < (R - m) ** 2;
  // doors and rides
  for (const l of LINKS) {
    if (l.realm !== realm || !seenAt(realm, l.x, l.y, l.z)) continue;
    const [lx, lz] = layerXY(realm, l.x, l.y, l.z); const [x, y] = P(lx, lz); if (!inside(x, y, 6 * u)) continue;
    drawLinkIcon(ctx, l.kind, x, y, 5.2 * u, !!l.arrive);
  }
  // people and things, gathered when they sit on top of each other
  const marks: (Mark & { m: { kind: string; mark?: string } })[] = [];
  o.markers.forEach((m, i) => {
    if (realmAt(m.pos.x, m.pos.y + 1, m.pos.z) !== realm) return;
    const [lx, lz] = layerXY(realm, m.pos.x, m.pos.y, m.pos.z); const [x, y] = P(lx, lz); if (!inside(x, y, 5 * u)) return;
    marks.push({ id: String(i), x, y, r: 2.6 * u, pri: m.mark ? 2 : 1, m });
  });
  for (const c of cluster(marks, 1)) {
    const m = (c.lead as typeof marks[number]).m;
    if (m.mark) { ctx.font = `700 ${12 * u}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(10,8,4,0.85)'; ctx.strokeText(m.mark, c.x, c.y); ctx.fillStyle = '#ffb648'; ctx.fillText(m.mark, c.x, c.y); }
    else if (m.kind === 'npc') { ctx.beginPath(); ctx.arc(c.x, c.y, (c.n > 1 ? 3 : 2.4) * u, 0, 6.283); ctx.fillStyle = '#bfe59a'; ctx.fill(); ctx.lineWidth = 1 * u; ctx.strokeStyle = 'rgba(10,8,4,0.8)'; ctx.stroke(); }
    else { const r = (c.n > 1 ? 2.8 : 2.3) * u; ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(Math.PI / 4); ctx.fillStyle = 'rgba(16,12,6,0.85)'; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.lineWidth = 1.1 * u; ctx.strokeStyle = '#f3e6c4'; ctx.strokeRect(-r, -r, r * 2, r * 2); ctx.restore(); }   // things to use: a hollow cream diamond, never mistaken for a foe
  }
  // enemies: con colour by level, an arrow when well above or below, a crown mark for elites and bosses
  const myY = o.pos.y;
  for (const e of o.enemies) {
    if (e.state === 'dying' || e.state === 'dead') continue;
    if (realmAt(e.pos.x, e.pos.y + 1, e.pos.z) !== realm) continue;
    const [lx, lz] = layerXY(realm, e.pos.x, e.pos.y, e.pos.z); const [x, y] = P(lx, lz); if (!inside(x, y, 4 * u)) continue;
    const col = conColor(e.level - o.level), big = !!(e.elite || e.boss), r = (big ? 3.6 : 2.4) * u;
    if (e.aggro) { ctx.beginPath(); ctx.arc(x, y, r + 2.2 * u, 0, 6.283); ctx.strokeStyle = 'rgba(255,70,50,0.85)'; ctx.lineWidth = 1.2 * u; ctx.stroke(); }
    if (big) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = col; ctx.fillRect(-r, -r, r * 2, r * 2); ctx.lineWidth = 1.2 * u; ctx.strokeStyle = '#1a0f08'; ctx.strokeRect(-r, -r, r * 2, r * 2); ctx.restore(); ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, 6.283); ctx.fillStyle = '#1a0f08'; ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.9 * u; ctx.strokeStyle = 'rgba(16,10,6,0.85)'; ctx.stroke(); }
    const dy = e.pos.y - myY;
    if (Math.abs(dy) > 4) { const s = dy > 0 ? -1 : 1, ax = x + r + 2.6 * u, ay = y; ctx.beginPath(); ctx.moveTo(ax - 2.2 * u, ay - s * 1.2 * u); ctx.lineTo(ax + 2.2 * u, ay - s * 1.2 * u); ctx.lineTo(ax, ay + s * 2.4 * u); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 0.7 * u; ctx.strokeStyle = '#1a0f08'; ctx.stroke(); }
  }
  // the quest: a diamond, or a pin on the rim with the distance when it lies off the map
  let pin = 0;
  if (o.quest && realmAt(o.quest.x, o.quest.y + 1, o.quest.z) === realm) {
    const [qx, qz] = layerXY(realm, o.quest.x, o.quest.y, o.quest.z); let [x, y] = P(qx, qz);
    const dl = Math.hypot(x - R, y - R), max = R - 9 * u;
    if (dl > max) {
      const ux = (x - R) / dl, uy = (y - R) / dl; x = R + ux * max; y = R + uy * max;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(uy, ux) + Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, -7.5 * u); ctx.lineTo(4.6 * u, -1.5 * u); ctx.lineTo(-4.6 * u, -1.5 * u); ctx.closePath(); ctx.fillStyle = INK.gold; ctx.fill(); ctx.restore();
      drawDiamond(ctx, x, y, 3.6 * u);
      const flat = Math.hypot(o.quest.x - o.pos.x, o.quest.z - o.pos.z);
      const dist = Math.round(NAV.route && NAV.realm === realm ? Math.max(NAV.left, flat) : flat);   // the walk, as the waypoint says
      ctx.font = `600 ${9.5 * u}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tx = R + ux * (max - 15 * u), ty = R + uy * (max - 15 * u), label = dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${dist} m`;
      ctx.lineWidth = 3 * u; ctx.strokeStyle = 'rgba(10,8,4,0.9)'; ctx.strokeText(label, tx, ty); ctx.fillStyle = '#f6dc9c'; ctx.fillText(label, tx, ty);
      pin = dist;
    } else drawDiamond(ctx, x, y, 4 * u);
  }
  // the hunter at the centre
  drawPlayer(ctx, R, R, plan ? -o.yaw + rot : 0, 0.86 * u, plan);
  ctx.restore();
  return pin;
}
