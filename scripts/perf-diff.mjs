// Before / after proof for a frame-budget cut: for every <name>.png in both dirs, writes
// <out>/<name>-before.jpg, <name>-after.jpg and <name>-diff.png (|after - before| x 8, black = identical),
// and prints how much changed: mean abs difference (0..255), share of pixels off by more than 16 and 48.
//   node scripts/perf-diff.mjs <before-dir> <after-dir> <out-dir>
import sharp from 'sharp';
import { readdirSync, mkdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';

const [A, B, OUT] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
console.log('shot                  mean   >16    >48');
for (const f of readdirSync(A).filter((f) => f.endsWith('.png')).sort()) {
  if (!existsSync(join(B, f))) continue;
  const n = basename(f, '.png');
  const a = await sharp(join(A, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(join(B, f)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) { console.log(`${n}: size differs`); continue; }
  const d = Buffer.alloc(a.data.length);
  let sum = 0, over16 = 0, over48 = 0;
  const px = a.data.length / 3;
  for (let i = 0; i < px; i++) {
    let m = 0;
    for (let c = 0; c < 3; c++) { const v = Math.abs(a.data[i * 3 + c] - b.data[i * 3 + c]); d[i * 3 + c] = Math.min(255, v * 8); sum += v; m = Math.max(m, v); }
    if (m > 16) over16++; if (m > 48) over48++;
  }
  const raw = { raw: { width: a.info.width, height: a.info.height, channels: 3 } };
  await sharp(d, raw).png().toFile(join(OUT, `${n}-diff.png`));
  await sharp(join(A, f)).jpeg({ quality: 86 }).toFile(join(OUT, `${n}-before.jpg`));
  await sharp(join(B, f)).jpeg({ quality: 86 }).toFile(join(OUT, `${n}-after.jpg`));
  console.log(`${n.padEnd(20)} ${(sum / a.data.length).toFixed(2).padStart(5)} ${((over16 / px) * 100).toFixed(2).padStart(5)}% ${((over48 / px) * 100).toFixed(2).padStart(5)}%`);
}
