// Joins screenshots side by side into one contact sheet: node scripts/montage.mjs out.jpg a.jpg b.jpg ...
import sharp from 'sharp';
const [out, ...files] = process.argv.slice(2);
const metas = await Promise.all(files.map((f) => sharp(f).metadata()));
const maxW = Math.max(...metas.map((m) => m.width));
// keep the sheet readable: scale tiles so the whole sheet is at most ~2000 px wide
const cols = Math.min(files.length, maxW > 900 ? 2 : 4);
const tileW = Math.min(maxW, Math.floor(2000 / cols));
const tiles = await Promise.all(files.map((f) => sharp(f).resize({ width: tileW }).toBuffer({ resolveWithObject: true })));
const tileH = Math.max(...tiles.map((t) => t.info.height));
const rows = Math.ceil(files.length / cols);
await sharp({ create: { width: cols * tileW + (cols - 1) * 6, height: rows * tileH + (rows - 1) * 6, channels: 3, background: '#111' } })
  .composite(tiles.map((t, i) => ({ input: t.data, left: (i % cols) * (tileW + 6), top: Math.floor(i / cols) * (tileH + 6) })))
  .jpeg({ quality: 86 }).toFile(out);
