// Top-down plot of the walk grid (src/game/life/walkgrid.ts) round a settlement, baked from the forest
// floor's colliders in node, with the townsfolk's rounds and the paths between their posts.
// Usage: node scripts/walkmap.mjs <out.png> [rounds.json from scripts/people.sh] [cx cz half]
//   (no rounds file: the rounds are made here, as the test does)
import fs from 'node:fs';
import sharp from 'sharp';
import { load, unload } from '../tests/load.mjs';
import { forestWorld } from '../tests/forestworld.mjs';

const [, , out, roundsFile, cxs, czs, hs] = process.argv;
const { ph, anchors } = await forestWorld();
const { WalkGrid, CELL, NEED } = await load('/src/game/life/walkgrid.ts');
const { walkProbe } = await load('/src/game/life/walkprobe.ts');
const { roundsFor, TASKS } = await load('/src/game/life/town.ts');
const g = new WalkGrid(walkProbe(ph));
const w = anchors['npc:warden'];
const cx = cxs ? +cxs : w.x + 4, cz = czs ? +czs : w.z + 4, half = hs ? +hs : 26;
g.bakeNow(cx, cz, half + 2);
let rounds;
if (roundsFile) { let r = JSON.parse(fs.readFileSync(roundsFile, 'utf8')); if (typeof r === 'string') r = JSON.parse(r); rounds = r.rounds.map((d) => ({ id: d.id, posts: d.posts.map(([x, z]) => ({ x, z })) })); }
else { const taken = []; rounds = Object.keys(TASKS).map((id) => { for (const k of Object.keys(TASKS)) g.want(anchors['npc:' + k].x, anchors['npc:' + k].z, 16); g.pump(Infinity); const r = roundsFor(id, anchors['npc:' + id], 1, undefined, taken, g); taken.push(...r.posts); return r; }); }

const PX = 16, N = Math.round((half * 2) / CELL), S = N * (PX * CELL) | 0, img = Buffer.alloc(S * S * 3);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = cx - half + (i + 0.5) * CELL, z = cz - half + (j + 0.5) * CELL;
  const k = g.kindCell(Math.floor(x / CELL), Math.floor(z / CELL)), c = g.clearance(x, z);
  let col;
  if (k === 1) col = [70, 44, 40];            // solid
  else if (k === 2) col = [120, 100, 60];     // ledge / steep
  else if (k === 3) col = [40, 70, 110];      // water
  else if (c < NEED) col = [150, 140, 120];   // open but too tight to walk
  else { const t = Math.min(1, c / 1.5); col = [60 + 40 * t, 110 + 70 * t, 60 + 30 * t]; }
  const s = PX * CELL;
  for (let y = 0; y < s; y++) for (let xx = 0; xx < s; xx++) {
    const o = (((j * s + y) * S) + i * s + xx) * 3, edge = y === 0 || xx === 0;
    img[o] = edge ? col[0] * 0.85 : col[0]; img[o + 1] = edge ? col[1] * 0.85 : col[1]; img[o + 2] = edge ? col[2] * 0.85 : col[2];
  }
}
const P = (x, z) => [((x - (cx - half)) / CELL) * PX * CELL, ((z - (cz - half)) / CELL) * PX * CELL].map((v) => v.toFixed(1));
const COLS = ['#ffd23f', '#ff6b6b', '#4ecdc4', '#c77dff', '#ff9f1c'];
const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S + 84}"><g transform="translate(0,84)">`];
let pairs = 0;
rounds.forEach((r, ri) => {
  const col = COLS[ri % COLS.length];
  for (let a = 0; a < r.posts.length; a++) {
    const p = r.posts[a], q = r.posts[(a + 1) % r.posts.length];
    if (r.posts.length < 2) break;
    const path = g.path(p.x, p.z, q.x, q.z);
    if (!path) continue;
    pairs++;
    svg.push(`<polyline points="${path.map(([x, z]) => P(x, z).join(',')).join(' ')}" fill="none" stroke="${col}" stroke-width="3" stroke-opacity="0.9"/>`);
  }
  r.posts.forEach((p, i) => { const [x, y] = P(p.x, p.z); svg.push(`<circle cx="${x}" cy="${y}" r="${i ? 6 : 9}" fill="${col}" stroke="#000" stroke-width="2"/>`); if (!i) svg.push(`<text x="${+x + 11}" y="${+y + 5}" font-family="Helvetica" font-size="15" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke">${r.id}</text>`); });
});
svg.push('</g>');
const legend = [`Walk grid at Hollow Lodge: ${(half * 2).toFixed(0)} m square, ${CELL} m cells, north up.`, 'Rounds: home (big dot), posts, and the paths walked between them.',
  'green: walkable (brighter = more room)   grey: too tight (< 0.35 m)   brown: solid   tan: ledge / steep   blue: water'];
legend.forEach((t, i) => svg.push(`<text x="10" y="${24 + i * 24}" font-family="Helvetica" font-size="16" fill="#fff">${t.replace(/</g, "&lt;")}</text>`));
svg.push('</svg>');
await sharp({ create: { width: S, height: S + 84, channels: 3, background: '#151515' } })
  .composite([{ input: img, raw: { width: S, height: S, channels: 3 }, top: 84, left: 0 }, { input: Buffer.from(svg.join('\n')), top: 0, left: 0 }])
  .png({ compressionLevel: 9 }).toFile(out);
console.log(`${out}: ${rounds.length} rounds, ${pairs} legs drawn, ${g.baked} tiles`);
await unload();
