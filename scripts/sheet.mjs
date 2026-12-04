// A labelled contact sheet: node scripts/sheet.mjs out.jpg <cols> <tileWidth> "label=file.jpg" ...
// Each tile is scaled to the tile width and gets its label in the top left corner.
import sharp from 'sharp';
const [out, colsArg, widthArg, ...items] = process.argv.slice(2);
const cols = Number(colsArg), tileW = Number(widthArg);
const parts = items.map((s) => { const i = s.indexOf('='); return { label: s.slice(0, i), file: s.slice(i + 1) }; });
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const tiles = await Promise.all(parts.map(async ({ label, file }) => {
  const img = await sharp(file).resize({ width: tileW }).toBuffer({ resolveWithObject: true });
  const tag = Buffer.from(`<svg width="${tileW}" height="34"><rect x="0" y="0" width="${Math.min(tileW, 14 + label.length * 11)}" height="30" fill="#000" fill-opacity="0.55"/><text x="8" y="22" font-family="Helvetica, Arial" font-size="19" fill="#f2ead8">${esc(label)}</text></svg>`);
  return { data: await sharp(img.data).composite([{ input: tag, left: 0, top: 0 }]).toBuffer(), h: img.info.height };
}));
const tileH = Math.max(...tiles.map((t) => t.h)), rows = Math.ceil(tiles.length / cols);
await sharp({ create: { width: cols * tileW + (cols - 1) * 6, height: rows * tileH + (rows - 1) * 6, channels: 3, background: '#111' } })
  .composite(tiles.map((t, i) => ({ input: t.data, left: (i % cols) * (tileW + 6), top: Math.floor(i / cols) * (tileH + 6) })))
  .jpeg({ quality: 86 }).toFile(out);
