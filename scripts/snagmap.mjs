// Top-down map of the forest floor with every snag the snag bot found (scripts/snag.sh).
// Usage: node scripts/snagmap.mjs <report.raw|report.json> <out-base>
// Reads the bot's report (agent-browser prints it as a quoted JSON string), writes <out-base>.json
// (pretty) and <out-base>.png (2 px per metre, north up).
import fs from 'node:fs';
import sharp from 'sharp';
import { load, unload } from '../tests/load.mjs';

const [, , src, outBase] = process.argv;
let rep = JSON.parse(fs.readFileSync(src, 'utf8'));
if (typeof rep === 'string') rep = JSON.parse(rep);
fs.writeFileSync(outBase + '.json', JSON.stringify(rep, null, 1));

const L = await load('/src/world/layout.ts');
const hf = L.heightfield();
const W = 250, PX = 2, N = W * 2 * PX;
const H = (x, z) => L.groundHeight(x, z);
const img = Buffer.alloc(N * N * 3);
for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
  const x = -W + (px + 0.5) / PX, z = -W + (py + 0.5) / PX;
  const h = H(x, z), dx = H(x + 1, z) - H(x - 1, z), dz = H(x, z + 1) - H(x, z - 1);
  const l = Math.hypot(dx, 2, dz), nx = -dx / l, ny = 2 / l, nz = -dz / l;
  const shade = Math.max(0, nx * -0.5 + ny * 0.7 + nz * -0.5) * 0.9 + 0.25;
  const t = Math.min(1, Math.max(0, (h + 5) / 90));
  let r = 70 + 90 * t, g = 92 + 60 * t, b = 60 + 70 * t;
  if (ny < 0.72) { r = 120; g = 115; b = 108; }
  const rd = L.riverDistance(x, z), pd = L.pathDistance(x, z);
  if (pd <= 0) { r = 196; g = 172; b = 128; }
  let k = shade;
  if (rd <= 0) { r = 52; g = 96; b = 128; k = 1; }
  const o = (py * N + px) * 3;
  img[o] = Math.min(255, r * k); img[o + 1] = Math.min(255, g * k); img[o + 2] = Math.min(255, b * k);
}
void hf;
const P = (x) => ((x + W) * PX).toFixed(1);
const svg = [];
const HDR = rep.water ? 130 : 112;
svg.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N + HDR}"><g transform="translate(0,${HDR})">`);
for (const r of rep.routes) {
  if (r.kind === 'line') svg.push(`<line x1="${P(r.a[0])}" y1="${P(r.a[1])}" x2="${P(r.b[0])}" y2="${P(r.b[1])}" stroke="#fff" stroke-opacity="0.35" stroke-width="1"/>`);
  if (r.kind === 'water') svg.push(`<line x1="${P(r.a[0])}" y1="${P(r.a[1])}" x2="${P(r.b[0])}" y2="${P(r.b[1])}" stroke="#7fe0ff" stroke-opacity="0.7" stroke-width="1.2"/>`);
  if (r.kind === 'visit') svg.push(`<line x1="${P(r.a[0])}" y1="${P(r.a[1])}" x2="${P(r.b[0])}" y2="${P(r.b[1])}" stroke="#ffe680" stroke-opacity="0.6" stroke-width="1" stroke-dasharray="3 2"/>`);
}
const COL = { slow: '#ff9a1f', stuck: '#ff2a2a', slide: '#c45cff', pop: '#21e0ff', steep: '#9a9a9a', fall: '#2f5bff', bob: '#ffffff' };
const RAD = { slow: 5, stuck: 7, slide: 5, pop: 5, steep: 3, fall: 4, bob: 6 };
const order = ['steep', 'fall', 'slow', 'slide', 'pop', 'bob', 'stuck'];
for (const k of order) for (const e of rep.events) {
  if (e.kind !== k) continue;
  svg.push(`<circle cx="${P(e.x)}" cy="${P(e.z)}" r="${RAD[k]}" fill="${COL[k]}" fill-opacity="${k === 'steep' ? 0.6 : 0.9}" stroke="#000" stroke-width="1"/>`);
}
// line ends that stopped
for (const s of rep.stats) if ((s.kind === 'line' || s.kind === 'visit' || s.kind === 'water') && s.end === 'stuck' && s.at) svg.push(`<rect x="${(+P(s.at[0]) - 4).toFixed(1)}" y="${(+P(s.at[1]) - 4).toFixed(1)}" width="8" height="8" fill="none" stroke="#fff" stroke-width="1.5"/>`);
const count = (k, rk) => rep.events.filter((e) => e.kind === k && (!rk || e.rk === rk)).length;
const legend = [
  `${outBase.split('/').pop()}  ${rep.when ?? ''}`,
  `roads: ${rep.roads.routes} runs, ${rep.roads.events} events (slow ${count('slow', 'road')}, stuck ${count('stuck', 'road')}, slide ${count('slide', 'road')}, pop ${count('pop', 'road')}, steep ${count('steep', 'road')})`,
  `lines: ${rep.lines.routes}, clean ${rep.lines.clean}, stopped ${rep.lines.stopped}; visits ${rep.visits.reached}/${rep.visits.routes} reached`,
  `all: slow ${count('slow')}  stuck ${count('stuck')}  slide ${count('slide')}  pop ${count('pop')}  steep ${count('steep')}  fall ${count('fall')}`,
  ...(rep.water ? [`water: ${rep.water.routes} crossings, ${rep.water.crossed} crossed, ${rep.water.stopped.length} stopped, ${rep.water.bobs} bobs; climbs over logs and low walls ${rep.summary.climbs ?? 0}`] : []),
];
svg.push('</g>');
legend.forEach((t, i) => svg.push(`<text x="8" y="${18 + i * 18}" font-family="Helvetica, Arial" font-size="14" fill="#fff">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`));
let lx = 8;
for (const k of order.slice().reverse()) { svg.push(`<circle cx="${lx + 6}" cy="${18 * legend.length + 14}" r="5" fill="${COL[k]}" stroke="#000"/><text x="${lx + 16}" y="${18 * legend.length + 19}" font-family="Helvetica, Arial" font-size="13" fill="#fff">${k}</text>`); lx += 70; }
svg.push(`<rect x="${lx}" y="${18 * legend.length + 9}" width="9" height="9" fill="none" stroke="#fff" stroke-width="1.5"/><text x="${lx + 16}" y="${18 * legend.length + 19}" font-family="Helvetica, Arial" font-size="13" fill="#fff">line/visit stopped</text>`);
svg.push('</svg>');
await sharp({ create: { width: N, height: N + HDR, channels: 3, background: '#151515' } })
  .composite([{ input: img, raw: { width: N, height: N, channels: 3 }, top: HDR, left: 0 }, { input: Buffer.from(svg.join('\n')), top: 0, left: 0 }])
  .png({ compressionLevel: 9 }).toFile(outBase + '.png');
// the other realms (lane N): their routes top-down, coloured by height, with the snags on them
for (const [realm, sum] of Object.entries(rep.realms ?? {})) {
  const routes = rep.routes.filter((r) => r.kind === realm && r.pts), ev = rep.events.filter((e) => e.rk === realm);
  if (!routes.length) continue;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const r of routes) for (const [x, z] of r.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const pad = 8, span = Math.max(x1 - x0, z1 - z0) + pad * 2, K = 1000 / span, M = (v, o) => ((v - o + pad) * K).toFixed(1);
  const Wd = Math.ceil((x1 - x0 + pad * 2) * K), Ht = Math.ceil((z1 - z0 + pad * 2) * K), TOP = 76;
  const sv = [`<svg xmlns="http://www.w3.org/2000/svg" width="${Wd}" height="${Ht + TOP}"><g transform="translate(0,${TOP})">`];
  const all = rep.routes.filter((r) => r.kind === realm);
  for (const r of routes) sv.push(`<polyline points="${r.pts.map(([x, z]) => M(x, x0) + ',' + M(z, z0)).join(' ')}" fill="none" stroke="#d8c8a0" stroke-opacity="0.75" stroke-width="2.2"/>`);
  for (const k of order) for (const e of ev) if (e.kind === k) sv.push(`<circle cx="${M(e.x, x0)}" cy="${M(e.z, z0)}" r="${RAD[k]}" fill="${COL[k]}" stroke="#000"/>`);
  for (const e of ev) if (e.kind === 'off') sv.push(`<circle cx="${M(e.x, x0)}" cy="${M(e.z, z0)}" r="7" fill="#ff00aa" stroke="#000"/>`);
  const arr = (rep.arrivals ?? []).filter((a) => a.realm === realm);
  for (const a of arr) sv.push(`<rect x="${(+M(a.at[0], x0) - 5).toFixed(1)}" y="${(+M(a.at[2], z0) - 5).toFixed(1)}" width="10" height="10" fill="${a.ok ? '#3ddc84' : '#ff2a2a'}" stroke="#000"/>`);
  sv.push('</g>');
  const kinds = Object.entries(sum.kinds).map(([k, n]) => k + ' ' + n).join(', ') || 'none';
  const lg = [`${outBase.split('/').pop()} ${realm}: ${all.length} runs, ${sum.metres} m walked, ${sum.events} events (${kinds})`,
    `arrivals here (squares): ${arr.filter((a) => a.ok).length} of ${arr.length} stand on ground facing open way (green ok, red not)`,
    'dots: slow orange, stuck red, slide purple, pop cyan, fall blue, off route (fell under it) pink'];
  lg.forEach((t, i) => sv.push(`<text x="8" y="${20 + i * 20}" font-family="Helvetica, Arial" font-size="14" fill="#fff">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`));
  sv.push('</svg>');
  await sharp({ create: { width: Wd, height: Ht + TOP, channels: 3, background: '#1b1d22' } }).composite([{ input: Buffer.from(sv.join('\n')), top: 0, left: 0 }]).png().toFile(`${outBase}-${realm}.png`);
  console.log(lg[0]); console.log(lg[1]);
}
await unload();
console.log(legend.join('\n'));
