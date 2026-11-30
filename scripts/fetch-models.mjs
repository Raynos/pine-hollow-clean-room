// Downloads CC0 photo-scanned models from Poly Haven, simplifies them for mobile and writes
// public/assets/models/<name>.glb (webp textures). Usage: node scripts/fetch-models.mjs [--force] [name...]
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, weld, simplify, textureCompress, prune, flatten } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const CACHE = '.asset-cache/models';
const OUT = 'public/assets/models';
fs.mkdirSync(CACHE, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

// [slug, target triangles (0 = keep), texture size, simplify error]
const MODELS = [
  ['fern_02', 2000, 512, 0.06],
  ['rock_moss_set_01', 2400, 1024, 0.02],
  ['rock_moss_set_02', 2400, 1024, 0.02],
  ['rock_face_02', 1600, 1024, 0.02],
  ['mountainside', 2600, 1024, 0.02],
  ['namaqualand_cliff_01', 2400, 1024, 0.02],
  ['tree_stump_01', 1400, 512, 0.02],
  ['tree_stump_02', 1400, 512, 0.02],
  ['dead_tree_trunk', 1200, 512, 0.02],
  ['dead_tree_trunk_02', 1600, 512, 0.02],
  ['dry_branches_medium_01', 1500, 512, 0.03],
  ['pine_roots', 2000, 512, 0.02],
  ['stone_fire_pit', 1600, 512, 0.02],
  ['wooden_picnic_table', 1500, 512, 0.01],
  ['barrel_stove', 1200, 512, 0.01],
  ['wicker_basket_01', 1000, 512, 0.01],
];

async function get(url, file) {
  if (fs.existsSync(file)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const r = await fetch(url, { headers: { 'User-Agent': 'asset-fetcher/1.0' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const force = process.argv.includes('--force');

for (const [slug, target, texSize, err] of MODELS) {
  if (only.length && !only.includes(slug)) continue;
  const out = path.join(OUT, `${slug}.glb`);
  if (fs.existsSync(out) && !force) continue;
  try {
    const dir = path.join(CACHE, slug);
    const manifestFile = path.join(dir, 'files.json');
    if (!fs.existsSync(manifestFile)) await get(`https://api.polyhaven.com/files/${slug}`, manifestFile);
    const files = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
    const g = files.gltf['1k'].gltf;
    const gltfPath = path.join(dir, `${slug}.gltf`);
    await get(g.url, gltfPath);
    for (const [rel, inc] of Object.entries(g.include ?? {})) await get(inc.url, path.join(dir, rel));
    const doc = await io.read(gltfPath);
    const tris = () => {
      let n = 0;
      for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
      return Math.round(n);
    };
    const before = tris();
    const steps = [dedup(), flatten()];
    if (target && before > target) steps.push(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: target / before, error: err, lockBorder: false }));
    steps.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [texSize, texSize], quality: 82 }), prune());
    await doc.transform(...steps);
    // drop tangents / secondary uv sets we never use
    for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
      for (const s of p.listSemantics()) if (s === 'TANGENT' || s === 'TEXCOORD_1' || s.startsWith('COLOR')) p.setAttribute(s, null);
    }
    await doc.transform(prune());
    await io.write(out, doc);
    const names = doc.getRoot().listNodes().filter((n) => n.getMesh()).map((n) => n.getName());
    console.log(slug.padEnd(26), `${before} -> ${tris()} tris`, `${(fs.statSync(out).size / 1e6).toFixed(2)} MB`, names.length > 1 ? `[${names.length} meshes]` : '');
  } catch (e) {
    console.error('FAILED', slug, e.message);
  }
}
let total = 0;
for (const f of fs.readdirSync(OUT)) total += fs.statSync(path.join(OUT, f)).size;
console.log('models total MB', (total / 1e6).toFixed(1));
