// Downloads CC0 assets from Poly Haven (polyhaven.com) and packs them for the game.
// Output: public/assets/tex/<name>_a.jpg (albedo) / <name>_a.webp (albedo+alpha)
//         public/assets/tex/<name>_n.webp (RG = normal xy (GL), B = roughness, A = ambient occlusion)
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const CACHE = '.asset-cache';
const OUT = 'public/assets/tex';
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

async function dl(url) {
  const f = path.join(CACHE, url.replace(/[^a-z0-9._-]/gi, '_').slice(-160));
  if (fs.existsSync(f)) return f;
  const r = await fetch(url, { headers: { 'User-Agent': 'asset-fetcher/1.0' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  return f;
}
const texUrl = (kind, slug, map, res = '1k') =>
  `https://dl.polyhaven.org/file/ph-assets/${kind}/jpg/${res}/${slug}/${slug}_${map}_${res}.jpg`;
const pngUrl = (kind, slug, map, res = '1k') =>
  `https://dl.polyhaven.org/file/ph-assets/${kind}/png/${res}/${slug}/${slug}_${map}_${res}.png`;

// name, kind, slug, prefix (for model sub-materials), size, alpha map name
const TEX = [
  ['ground_needles', 'Textures', 'forest_leaves_03', '', 1024],
  ['ground_moss', 'Textures', 'forrest_ground_01', '', 1024],
  ['ground_dirt', 'Textures', 'forest_ground_04', '', 1024],
  ['ground_leaves', 'Textures', 'brown_mud_leaves_01', '', 1024],
  ['ground_trail', 'Textures', 'rocky_trail', '', 1024],
  ['rock_mossy', 'Textures', 'mossy_rock', '', 1024],
  ['rock_cave', 'Textures', 'rock_face_04', '', 1024],
  ['bark_pine', 'Textures', 'pine_bark', '', 1024],
  ['bark_fir', 'Textures', 'bark_brown_02', '', 1024],
  ['bark_old', 'Textures', 'tree_bark_03', '', 1024],
  ['wood_logs', 'Textures', 'wood_trunk_wall', '', 1024],
  ['wood_planks', 'Textures', 'brown_planks_03', '', 1024],
  ['wood_old', 'Textures', 'old_planks_02', '', 1024],
  ['twig_fir', 'Models', 'fir_tree_01', 'twig_', 1024, 'twig_alpha'],
  ['twig_pine', 'Models', 'pine_tree_01', 'twig_', 1024, 'twig_alpha'],
  ...JSON.parse(fs.existsSync('scripts/extra-tex.json') ? fs.readFileSync('scripts/extra-tex.json', 'utf8') : '[]'),
];

async function tryDl(urls) {
  for (const u of urls) { try { return await dl(u); } catch (e) { /* next */ } }
  return null;
}

async function packTex([name, kind, slug, prefix, size, alphaMap]) {
  const outA = path.join(OUT, `${name}_a.${alphaMap ? 'webp' : 'jpg'}`);
  const outN = path.join(OUT, `${name}_n.webp`);
  if (fs.existsSync(outA) && fs.existsSync(outN) && !process.argv.includes('--force')) return;
  const diff = await tryDl([texUrl(kind, slug, prefix + 'diff'), texUrl(kind, slug, prefix + 'col')]);
  const nor = await tryDl([texUrl(kind, slug, prefix + 'nor_gl')]);
  const arm = await tryDl([texUrl(kind, slug, prefix + 'arm')]);
  const rough = arm ? null : await tryDl([texUrl(kind, slug, prefix + 'rough')]);
  if (!diff || !nor) throw new Error('missing maps for ' + name);
  const rs = { fit: 'fill', kernel: 'lanczos3' };
  if (alphaMap) {
    const alphaF = await tryDl([pngUrl(kind, slug, alphaMap), texUrl(kind, slug, alphaMap)]);
    const rgb = await sharp(diff).resize(size, size, rs).removeAlpha().raw().toBuffer();
    const a = await sharp(alphaF).resize(size, size, rs).greyscale().raw().toBuffer();
    const buf = Buffer.alloc(size * size * 4);
    for (let i = 0; i < size * size; i++) { buf[i * 4] = rgb[i * 3]; buf[i * 4 + 1] = rgb[i * 3 + 1]; buf[i * 4 + 2] = rgb[i * 3 + 2]; buf[i * 4 + 3] = a[i]; }
    await sharp(buf, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 88, alphaQuality: 90 }).toFile(outA);
  } else {
    await sharp(diff).resize(size, size, rs).jpeg({ quality: 84, mozjpeg: true }).toFile(outA);
  }
  const n = await sharp(nor).resize(size, size, rs).removeAlpha().raw().toBuffer();
  let r = null, ao = null;
  if (arm) {
    const armB = await sharp(arm).resize(size, size, rs).removeAlpha().raw().toBuffer();
    ao = Buffer.alloc(size * size); r = Buffer.alloc(size * size);
    for (let i = 0; i < size * size; i++) { ao[i] = armB[i * 3]; r[i] = armB[i * 3 + 1]; }
  } else if (rough) {
    r = await sharp(rough).resize(size, size, rs).greyscale().raw().toBuffer();
  }
  const buf = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    buf[i * 4] = n[i * 3]; buf[i * 4 + 1] = n[i * 3 + 1];
    buf[i * 4 + 2] = r ? r[i] : 200; buf[i * 4 + 3] = ao ? ao[i] : 255;
  }
  await sharp(buf, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 90, alphaQuality: 85, smartSubsample: true }).toFile(outN);
  console.log('packed', name);
}

for (const t of TEX) await packTex(t).catch((e) => console.error('FAILED', t[0], e.message));
let total = 0;
for (const f of fs.readdirSync(OUT)) total += fs.statSync(path.join(OUT, f)).size;
console.log('tex total MB', (total / 1e6).toFixed(1));
