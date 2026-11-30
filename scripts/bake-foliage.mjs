// Composes dense bough cards from the photo-scanned Poly Haven twig atlases.
// Output: public/assets/tex/boughs.webp — 2x2 cells of 512px:
//   [0] spruce bough   [1] pine bough
//   [2] birch spray    [3] two 512x256 spruce drapes (branch along the top edge, twigs hanging)
// Usage: node scripts/bake-foliage.mjs [preview.jpg]
import sharp from 'sharp';
import fs from 'node:fs';

const CACHE = '.asset-cache';
const find = (frag) => CACHE + '/' + fs.readdirSync(CACHE).find((f) => f.includes(frag));
const CLEAR = { r: 0, g: 0, b: 0, alpha: 0 };
async function rgba(diffFrag, alphaFrag) {
  const size = 1024;
  const rgb = await sharp(find(diffFrag)).resize(size, size).removeAlpha().raw().toBuffer();
  const a = await sharp(find(alphaFrag)).resize(size, size).greyscale().raw().toBuffer();
  const buf = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) { buf[i * 4] = rgb[i * 3]; buf[i * 4 + 1] = rgb[i * 3 + 1]; buf[i * 4 + 2] = rgb[i * 3 + 2]; buf[i * 4 + 3] = a[i]; }
  return sharp(buf, { raw: { width: size, height: size, channels: 4 } }).png().toBuffer();
}
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const fir = await rgba('fir_tree_01_twig_diff', 'fir_tree_01_twig_alpha');
const pine = await rgba('pine_tree_01_twig_diff', 'pine_tree_01_twig_alpha');
const crop = async (src, x, y, w, h, erase = []) => {
  let img = await sharp(src).extract({ left: x, top: y, width: w, height: h }).png().toBuffer();
  if (erase.length) {
    const polys = erase.map((pts) => `<polygon points="${pts.map(([px, py]) => `${px - x},${py - y}`).join(' ')}" fill="#fff"/>`).join('');
    const svg = `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${polys}</svg>`;
    img = await sharp(img).composite([{ input: Buffer.from(svg), blend: 'dest-out' }]).png().toBuffer();
  }
  return img;
};
const firTwigs = [
  await crop(fir, 315, 408, 340, 390),
  await crop(fir, 650, 465, 325, 385, [[[880, 745], [975, 700], [975, 850], [860, 850]]]),
  await crop(fir, 195, 45, 240, 275),
  await crop(fir, 672, 40, 290, 340),
  await crop(fir, 505, 265, 140, 145),
];
const pineA = await crop(pine, 40, 45, 184, 408, [[[40, 290], [112, 453], [40, 453]], [[224, 340], [224, 453], [164, 453]]]);
const pineB = await sharp(await crop(pine, 668, 345, 290, 188, [[[668, 345], [790, 345], [668, 440]], [[668, 500], [720, 533], [668, 533]]])).rotate(-90, { background: CLEAR }).png().toBuffer();
const pineTufts = [pineA, pineB];

// Places a sprite so that its bottom-centre (the twig base) sits at (bx, by), rotated by `deg` clockwise (0 = pointing up).
async function place(sprite, bx, by, deg, scale, bright, tint) {
  const meta = await sharp(sprite).metadata();
  const w = Math.max(4, Math.round(meta.width * scale)), h = Math.max(4, Math.round(meta.height * scale));
  const pad = await sharp(sprite).resize(w, h).extend({ top: 0, bottom: h, left: 0, right: 0, background: CLEAR }).png().toBuffer();
  let buf = await sharp(pad).rotate(deg, { background: CLEAR }).png().toBuffer();
  buf = await sharp(buf).modulate({ brightness: bright, saturation: tint?.sat ?? 1, hue: tint?.hue ?? 0 }).png().toBuffer();
  const m2 = await sharp(buf).metadata();
  return { input: buf, left: Math.round(bx - m2.width / 2), top: Math.round(by - m2.height / 2) };
}
async function cell(layers) {
  const S = 512, M = 420;
  const base = sharp({ create: { width: S + M * 2, height: S + M * 2, channels: 4, background: CLEAR } });
  const comps = layers.map((l) => ({ ...l, left: l.left + M, top: l.top + M }));
  const out = await base.composite(comps).png().toBuffer();
  return sharp(out).extract({ left: M, top: M, width: S, height: S }).png().toBuffer();
}
const stem = (x0, y0, x1, y1, w, col) => ({
  input: Buffer.from(`<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><path d="M${x0} ${y0} L${x1} ${y1}" stroke="${col}" stroke-width="${w}" stroke-linecap="round" fill="none"/></svg>`),
  left: 0, top: 0,
});

async function spruceBough(fan) {
  // Two layers: a sparse dark under-layer for depth, then brighter twigs on top with sky showing between them.
  const L = [stem(256, 512, 256, 40, fan ? 6 : 8, '#33271b')];
  for (const layer of [0, 1]) {
    const n = fan ? 9 : 11;
    for (let i = 0; i < n; i++) {
      const t = (i + (layer ? 0.5 : 0)) / n;
      const y = 508 - t * 440;
      for (const side of [-1, 1]) {
        if (layer === 0 && rnd() < 0.3) continue;
        const ang = side * ((fan ? 72 : 60) - t * 24 + (rnd() - 0.5) * 16);
        const sc = (fan ? 0.8 : 0.74) * (1 - t * 0.66) * (0.8 + rnd() * 0.35);
        const tw = firTwigs[(rnd() * 4) | 0];
        const br = layer === 0 ? 0.36 + rnd() * 0.12 : 0.78 + t * 0.4 + rnd() * 0.2;
        L.push(await place(tw, 256 + side * 3, y, ang, sc, br, { sat: layer ? 1.0 : 0.8, hue: Math.round((rnd() - 0.5) * 10) }));
      }
    }
  }
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    L.push(await place(firTwigs[(rnd() * 5) | 0], 256, 440 - t * 330, (rnd() - 0.5) * 24, 0.42 - t * 0.16, 0.95 + t * 0.25));
  }
  return cell(L);
}
async function pineBough() {
  const col = '#5c4630';
  const L = [stem(256, 512, 252, 300, 10, col), stem(254, 400, 110, 250, 6, col), stem(254, 380, 410, 240, 6, col), stem(252, 300, 256, 130, 6, col), stem(253, 330, 170, 150, 5, col), stem(253, 320, 350, 140, 5, col)];
  const tips = [[256, 130, 0, 1.0], [110, 250, -52, 1.0], [410, 240, 54, 1.0], [170, 150, -26, 0.95], [350, 140, 28, 0.95], [200, 330, -80, 0.8], [318, 322, 82, 0.8], [256, 240, 0, 0.8]];
  for (const layer of [0, 1]) for (const [x, y, a, s] of tips) {
    const n = layer ? 6 : 4;
    for (let k = 0; k < n; k++) {
      const ang = a + (k - (n - 1) / 2) * (layer ? 30 : 44) + (rnd() - 0.5) * 18;
      const br = layer ? 0.8 + rnd() * 0.45 : 0.34 + rnd() * 0.12;
      L.push(await place(pineTufts[(rnd() * 2) | 0], x + (rnd() - 0.5) * 14, y + 18 + (rnd() - 0.5) * 14, ang, 0.36 * s * (0.8 + rnd() * 0.35), br, { sat: layer ? 1.05 : 0.8 }));
    }
  }
  return cell(L);
}
function birchSpray() {
  let s = '<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg">';
  const twigs = [];
  const branch = (x, y, ang, len, w, depth) => {
    const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
    s += `<path d="M${x.toFixed(1)} ${y.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="#3d2d20" stroke-width="${w.toFixed(1)}" stroke-linecap="round"/>`;
    const steps = Math.max(2, Math.round(len / 7));
    for (let i = 1; i <= steps; i++) twigs.push([x + (x2 - x) * (i / steps), y + (y2 - y) * (i / steps), ang]);
    if (depth > 0) {
      const kids = 4 + ((rnd() * 2) | 0);
      for (let k = 0; k < kids; k++) {
        const t = 0.2 + rnd() * 0.75;
        branch(x + (x2 - x) * t, y + (y2 - y) * t, ang + (k % 2 ? -1 : 1) * (0.45 + rnd() * 0.6), len * (0.55 + rnd() * 0.25), w * 0.6, depth - 1);
      }
      branch(x2, y2, ang + (rnd() - 0.5) * 0.5, len * 0.62, w * 0.7, depth - 1);
    }
  };
  branch(256, 512, 0, 190, 5, 4);
  let leaves = '';
  for (const [x, y, a] of twigs) {
    if (x < 14 || x > 498 || y < 14) continue;
    for (let k = 0; k < 2; k++) {
      if (rnd() < 0.5) continue;
      const la = a + (rnd() - 0.5) * 2.8 + Math.PI * (rnd() < 0.25 ? 1 : 0);
      const sz = 7 + rnd() * 5;
      const cx = x + Math.sin(la) * sz * 0.8 + (rnd() - 0.5) * 5, cy = y - Math.cos(la) * sz * 0.8 + (rnd() - 0.5) * 5;
      const g = 92 + rnd() * 58, r = g * (0.5 + rnd() * 0.32), b = 26 + rnd() * 22;
      const deg = (la * 180) / Math.PI;
      leaves += `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${deg.toFixed(0)}) scale(${(sz / 10).toFixed(2)})"><path d="M0 7 C-5 6 -7 0 -3 -4 L0 -9 L3 -4 C7 0 5 6 0 7Z" fill="rgb(${r | 0},${g | 0},${b | 0})"/><path d="M0 7 L0 -8" stroke="rgba(20,36,8,0.55)" stroke-width="0.7"/><path d="M0 2 L-3 -1 M0 2 L3 -1 M0 -2 L-2 -4 M0 -2 L2 -4" stroke="rgba(20,36,8,0.3)" stroke-width="0.4"/></g>`;
    }
  }
  return sharp(Buffer.from(s + leaves + '</svg>')).png().toBuffer();
}

async function drape() {
  // 512x256: woody branch along the top edge (base left, tip right), twigs hanging with gaps
  const L = [{ input: Buffer.from('<svg width="512" height="512" xmlns="http://www.w3.org/2000/svg"><path d="M0 12 L506 16" stroke="#33271b" stroke-width="9" stroke-linecap="round"/></svg>'), left: 0, top: 0 }];
  for (const layer of [0, 1]) {
    for (let x = 6 + (layer ? 14 : 0); x < 500; x += 24 + rnd() * 16) {
      const t = x / 500;
      if (rnd() < (layer ? 0.12 : 0.3)) continue;
      const ang = 152 + (rnd() - 0.5) * 30 - t * 14;
      const sc = (0.6 - t * 0.33) * (0.7 + rnd() * 0.5);
      const br = layer ? 0.8 + rnd() * 0.4 : 0.36 + rnd() * 0.12;
      L.push(await place(firTwigs[(rnd() * 5) | 0], x, 14, ang, sc, br, { sat: layer ? 1 : 0.8, hue: Math.round((rnd() - 0.5) * 10) }));
    }
  }
  const c = await cell(L);
  return sharp(c).extract({ left: 0, top: 0, width: 512, height: 256 }).png().toBuffer();
}
const drapes = await sharp({ create: { width: 512, height: 512, channels: 4, background: CLEAR } })
  .composite([{ input: await drape(), left: 0, top: 0 }, { input: await drape(), left: 0, top: 256 }]).png().toBuffer();
const cells = [await spruceBough(false), await pineBough(), await birchSpray(), drapes];
const atlas = await sharp({ create: { width: 1024, height: 1024, channels: 4, background: CLEAR } })
  .composite(cells.map((c, i) => ({ input: c, left: (i % 2) * 512, top: (i >> 1) * 512 }))).png().toBuffer();
// Bleed colour into transparent texels so mips do not fringe dark.
const { data, info } = await sharp(atlas).raw().toBuffer({ resolveWithObject: true });
const W = info.width, Hh = info.height;
let cur = Buffer.from(data);
const solid = new Uint8Array(W * Hh);
for (let i = 0; i < W * Hh; i++) solid[i] = cur[i * 4 + 3] > 8 ? 1 : 0;
for (let pass = 0; pass < 16; pass++) {
  const next = Buffer.from(cur);
  const filled = [];
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x;
    if (solid[p]) continue;
    let r = 0, g = 0, b = 0, c = 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= Hh) continue;
      const q = yy * W + xx;
      if (solid[q]) { r += cur[q * 4]; g += cur[q * 4 + 1]; b += cur[q * 4 + 2]; c++; }
    }
    if (c) { next[p * 4] = r / c; next[p * 4 + 1] = g / c; next[p * 4 + 2] = b / c; filled.push(p); }
  }
  for (const p of filled) solid[p] = 1;
  cur = next;
}
await sharp(cur, { raw: { width: W, height: Hh, channels: 4 } }).webp({ quality: 90, alphaQuality: 92, exact: true }).toFile('public/assets/tex/boughs.webp');
if (process.argv[2]) await sharp(cur, { raw: { width: W, height: Hh, channels: 4 } }).flatten({ background: '#804060' }).jpeg().toFile(process.argv[2]);
console.log('boughs baked');

// Grass tufts keyed out of the Poly Haven grass atlas (black background): 2x2 cells of 256x128.
{
  const src = '.asset-cache/models/grass_medium_01/textures/grass_medium_01_diff_1k.jpg';
  if (fs.existsSync(src)) {
    const crops = [[205, 770, 290, 136], [600, 776, 205, 104], [30, 890, 165, 108], [255, 905, 250, 100]];
    const comps = [];
    for (let i = 0; i < 4; i++) {
      const [x, y, w, h] = crops[i];
      const rgb = await sharp(src).extract({ left: x, top: y, width: w, height: h }).removeAlpha().raw().toBuffer();
      const buf = Buffer.alloc(w * h * 4);
      for (let p = 0; p < w * h; p++) {
        const r = rgb[p * 3], g = rgb[p * 3 + 1], b = rgb[p * 3 + 2];
        buf[p * 4] = r; buf[p * 4 + 1] = g; buf[p * 4 + 2] = b; buf[p * 4 + 3] = Math.max(0, Math.min(255, (Math.max(r, g, b) - 26) * 9));
      }
      const img = await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).resize(256, 128, { fit: 'contain', position: 'bottom', background: CLEAR }).png().toBuffer();
      comps.push({ input: img, left: (i % 2) * 256, top: (i >> 1) * 128 });
    }
    await sharp({ create: { width: 512, height: 256, channels: 4, background: { r: 70, g: 84, b: 40, alpha: 0 } } }).composite(comps).webp({ quality: 90, alphaQuality: 92, exact: true }).toFile('public/assets/tex/grass.webp');
    console.log('grass baked');
  }
}
