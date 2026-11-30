#!/usr/bin/env node
// Checks docs/media against tools/media/floors.json. Run it from the repo
// root before every media commit:
//
//   node tools/media/check.mjs [--root .] [--media docs/media]
//     [--tools tools/media] [--floors tools/media/floors.json]
//     [--allow-name <word>]...
//     [--no-git] [--no-probe] [--quiet]
//
// It checks:
//   1. floors: every section in floors.json has its folder, its README and at
//      least its floor of stills, clips or trailers (per view too, where the
//      floor names views), unless docs/media/README.md lowers that floor under
//      "## Below the floor" with a reason (format below);
//   2. the root README has the headings floors.readme.headings names, and
//      names the commit it was shot from;
//   3. every image and video link in every Markdown file under docs/media
//      resolves to a file;
//   4. every still is a real JPEG at one of the expected sizes;
//   5. with ffprobe: every clip is H.264 at 30 fps, at most 10 s, with a
//      poster; every trailer has an expected length and size, an audio track
//      and a poster; together they cover every length in every size;
//   6. foreign names: no file or file name under docs/media or tools/media,
//      and no commit message touching them, names an outside project or
//      carries a planning id (one or two capital letters and digits). The
//      words are stored encoded so this file never names them itself.
//      --allow-name <word> allows one word or id (for a game whose own name
//      is on the list); repeat it for more.
//
// "Below the floor": a bullet per lowered floor, the key in backticks, the new
// floor, then the reason:
//   - `hud.l`: 0. The game has no landscape layout.
//   - `zone`: 18. One small valley; every part of it is shot.
// Keys are a section ("zone") or a section and view ("hud.l").
//
// Exit 0 when everything passes; 1 with a list of what is missing or wrong.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, resolve, relative, dirname, extname, basename } from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const allowed = [];
for (let v; (v = opt('allow-name', null)) !== null;) allowed.push(v.toLowerCase());
const ROOT = resolve(opt('root', '.'));
// paths given on the command line are from the working directory; the defaults are under --root
const path = (n, d) => { const v = opt(n, null); return v === null ? join(ROOT, d) : resolve(v); };
const MEDIA = path('media', 'docs/media');
const TOOLS = path('tools', 'tools/media');
const FLOORS = path('floors', join(relative(ROOT, TOOLS), 'floors.json'));
const NO_GIT = flag('no-git'), NO_PROBE = flag('no-probe'), QUIET = flag('quiet');
const FFPROBE = process.env.FFPROBE || 'ffprobe';
if (args.length) { console.error('unknown arguments: ' + args.join(' ')); process.exit(2); }

const problems = {};
const fail = (group, msg) => { (problems[group] ||= []).push(msg); };
const rel = (p) => relative(ROOT, p) || '.';

if (!existsSync(FLOORS)) { console.error('no floors file: ' + rel(FLOORS) + ' (copy floors.template.json)'); process.exit(2); }
const F = JSON.parse(readFileSync(FLOORS, 'utf8'));

// ---------------------------------------------------------------- files
const walk = (d) => {
  if (!existsSync(d)) return [];
  const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
};
const mediaFiles = walk(MEDIA);
const isImg = (f) => /\.(jpe?g|png|webp|gif)$/i.test(f);
const isVid = (f) => /\.(mp4|webm|mov)$/i.test(f);

/** width and height of a JPEG from its frame header, or null when it is not one */
function jpegSize(file) {
  const b = readFileSync(file);
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
    const len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return null;
}
const probes = {};
function probe(file) {
  if (probes[file]) return probes[file];
  const out = execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,width,height,avg_frame_rate,r_frame_rate:format=duration,size', '-of', 'json', file], { encoding: 'utf8' });
  const j = JSON.parse(out);
  const v = j.streams.find((s) => s.codec_type === 'video') || {};
  const fps = (r) => { const [a, b] = String(r || '0/1').split('/').map(Number); return b ? a / b : 0; };
  return (probes[file] = { codec: v.codec_name, w: v.width, h: v.height, fps: fps(v.r_frame_rate) || fps(v.avg_frame_rate), secs: Number(j.format.duration), bytes: Number(j.format.size), audio: j.streams.some((s) => s.codec_type === 'audio') });
}
let probeOk = !NO_PROBE;
if (probeOk) { try { execFileSync(FFPROBE, ['-version'], { stdio: 'ignore' }); } catch { fail('setup', `ffprobe not found (set FFPROBE, or pass --no-probe to skip video checks)`); probeOk = false; } }

// ---------------------------------------------------------------- readme + below the floor
const rootReadme = join(MEDIA, 'README.md');
const readmeText = existsSync(rootReadme) ? readFileSync(rootReadme, 'utf8') : '';
if (!readmeText) fail('readme', `${rel(rootReadme)} is missing`);
const below = {};
{
  const m = readmeText.match(/^##\s+Below the floor\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im);
  if (m) {
    for (const line of m[1].split('\n')) {
      const b = line.match(/^\s*[-*]\s+(?:`|\*\*)?([a-z][\w-]*(?:\.[\w-]+)?)(?:`|\*\*)?\s*:?\s*(\d+)\b[\s.,;:–—-]*(.*)$/i);
      if (!b) continue;
      const reason = b[3].trim();
      if (reason.split(/\s+/).filter(Boolean).length < 3) fail('readme', `"Below the floor" entry \`${b[1]}\` needs a reason (a sentence after the number)`);
      else below[b[1]] = Number(b[2]);
    }
  }
}
for (const h of F.readme?.headings || []) {
  if (readmeText && !new RegExp('^#{2,3}\\s+' + h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'im').test(readmeText)) fail('readme', `${rel(rootReadme)} has no "## ${h}" section`);
}
if (readmeText && F.readme?.commit && !/`[0-9a-f]{7,40}`/.test(readmeText)) fail('readme', `${rel(rootReadme)} does not name the commit it was shot from (a hash in backticks)`);

// ---------------------------------------------------------------- floors
const S = F.stills || {};
const viewOf = Object.fromEntries(Object.entries(S.sizes || {}).map(([v, s]) => [s, v]));
const counts = {};
const floorOf = (key, d) => (key in below ? below[key] : d);
for (const [sec, spec] of Object.entries(F.sections || {})) {
  const dir = join(MEDIA, sec);
  const files = mediaFiles.filter((f) => f.startsWith(dir + '/'));
  const floor = floorOf(sec, spec.min ?? 0);
  if (!existsSync(dir)) {
    if (floor > 0) fail('floors', `${sec}/: folder missing (0 of ${floor} ${spec.kind})`);
    counts[sec] = 0;
    continue;
  }
  if (!existsSync(join(dir, 'README.md'))) fail('floors', `${sec}/README.md is missing`);
  let n = 0;
  if (spec.kind === 'stills') {
    const stills = files.filter((f) => isImg(f) && !files.includes(f.replace(/\.[^.]+$/, '.mp4')));
    n = stills.length;
    for (const [v, want] of Object.entries(spec.views || {})) {
      const got = stills.filter((f) => { const s = /\.jpe?g$/i.test(f) && jpegSize(f); return s && viewOf[s.join('x')] === v; }).length;
      const fl = floorOf(sec + '.' + v, want);
      if (got < fl) fail('floors', `${sec}/ view ${v} (${S.sizes?.[v]}): ${got} of ${fl} stills`);
    }
  } else if (spec.kind === 'clips') n = files.filter((f) => isVid(f)).length;
  else if (spec.kind === 'trailers') n = files.filter((f) => isVid(f)).length;
  counts[sec] = n;
  if (n < floor) fail('floors', `${sec}/: ${n} of ${floor} ${spec.kind}${sec in below ? ' (lowered under "Below the floor")' : ''}`);
}

// ---------------------------------------------------------------- links
for (const md of mediaFiles.filter((f) => f.endsWith('.md'))) {
  const text = readFileSync(md, 'utf8');
  const refs = new Set();
  for (const m of text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) refs.add(m[1]);
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+\.(?:jpe?g|png|webp|gif|mp4|webm|mov))>?(?:\s+"[^"]*")?\s*\)/gi)) refs.add(m[1]);
  for (const m of text.matchAll(/<(?:img|video|source)\b[^>]*\b(?:src|poster)=["']([^"']+)["']/gi)) refs.add(m[1]);
  for (const r of refs) {
    if (/^(https?:|data:|mailto:|#)/i.test(r)) continue;
    const p = resolve(dirname(md), decodeURIComponent(r.split(/[?#]/)[0]));
    if (!existsSync(p)) fail('links', `${rel(md)}: ${r} does not resolve`);
  }
}

// ---------------------------------------------------------------- stills
const TR = F.trailers || {};
const trailerDir = join(MEDIA, Object.keys(F.sections || {}).find((s) => F.sections[s].kind === 'trailers') || 'trailer');
const inTrailer = (f) => f.startsWith(trailerDir + '/');
const stillSizes = new Set([...Object.values(S.sizes || {}), ...(S.also || [])]);
for (const f of mediaFiles.filter(isImg)) {
  if (!/\.jpe?g$/i.test(f)) { fail('stills', `${rel(f)}: not a .jpg (stills are JPEG)`); continue; }
  const s = jpegSize(f);
  if (!s) { fail('stills', `${rel(f)}: not a JPEG inside`); continue; }
  if (inTrailer(f)) continue; // a poster is checked against its trailer
  if (stillSizes.size && !stillSizes.has(s.join('x'))) fail('stills', `${rel(f)}: ${s.join('x')} is not an expected size (${[...stillSizes].join(', ')})`);
}

// ---------------------------------------------------------------- clips and trailers
const C = F.clips || {};
if (probeOk) {
  const covered = new Set();
  for (const f of mediaFiles.filter(isVid)) {
    let p;
    try { p = probe(f); } catch (e) { fail('video', `${rel(f)}: ffprobe failed (${String(e.message).split('\n')[0]})`); continue; }
    const mb = p.bytes / 1e6;
    if (inTrailer(f)) {
      if (p.codec !== (TR.codec || 'h264')) fail('trailers', `${rel(f)}: codec ${p.codec}, want ${TR.codec || 'h264'}`);
      if (Math.abs(p.fps - (TR.fps || 30)) > 0.01) fail('trailers', `${rel(f)}: ${p.fps.toFixed(2)} fps, want ${TR.fps || 30}`);
      if ((TR.audio ?? true) && !p.audio) fail('trailers', `${rel(f)}: no audio track`);
      const len = (TR.lengths || []).find((l) => Math.abs(p.secs - l) <= (TR.tolerance ?? 0.25));
      if (len === undefined) fail('trailers', `${rel(f)}: ${p.secs.toFixed(2)} s, want one of ${(TR.lengths || []).join(', ')} s`);
      const size = p.w + 'x' + p.h;
      if (TR.sizes && !TR.sizes.includes(size)) fail('trailers', `${rel(f)}: ${size}, want one of ${TR.sizes.join(', ')}`);
      if (TR.maxMB && mb > TR.maxMB) fail('trailers', `${rel(f)}: ${mb.toFixed(1)} MB, over ${TR.maxMB} MB`);
      const poster = f.replace(/\.[^.]+$/, '') + (TR.poster ?? '-poster') + '.jpg';
      if (!existsSync(poster)) fail('trailers', `${rel(f)}: no poster ${basename(poster)}`);
      else { const s = jpegSize(poster); if (s && s.join('x') !== size) fail('trailers', `${rel(poster)}: ${s.join('x')}, want the trailer's ${size}`); }
      if (len !== undefined) covered.add(len + '@' + size);
    } else {
      if (p.codec !== (C.codec || 'h264')) fail('clips', `${rel(f)}: codec ${p.codec}, want ${C.codec || 'h264'}`);
      if (Math.abs(p.fps - (C.fps || 30)) > 0.01) fail('clips', `${rel(f)}: ${p.fps.toFixed(2)} fps, want ${C.fps || 30}`);
      if (p.secs > (C.maxSecs || 10) + 0.05) fail('clips', `${rel(f)}: ${p.secs.toFixed(2)} s, over ${C.maxSecs || 10} s`);
      if (C.audio === false && p.audio) fail('clips', `${rel(f)}: has an audio track (clips are silent)`);
      if (C.sizes && !C.sizes.includes(p.w + 'x' + p.h)) fail('clips', `${rel(f)}: ${p.w}x${p.h}, want one of ${C.sizes.join(', ')}`);
      if (C.maxMB && mb > C.maxMB) fail('clips', `${rel(f)}: ${mb.toFixed(1)} MB, over ${C.maxMB} MB`);
      if (!existsSync(f.replace(/\.[^.]+$/, '.jpg'))) fail('clips', `${rel(f)}: no poster ${basename(f).replace(/\.[^.]+$/, '.jpg')}`);
    }
  }
  const tsec = Object.keys(F.sections || {}).find((s) => F.sections[s].kind === 'trailers');
  if (tsec && existsSync(trailerDir)) {
    const want = [];
    for (const l of TR.lengths || []) for (const s of TR.sizes || []) want.push(l + '@' + s);
    const floor = floorOf(tsec, F.sections[tsec].min ?? want.length);
    if (covered.size < floor) for (const w of want.filter((x) => !covered.has(x))) { const [l, s] = w.split('@'); fail('trailers', `${tsec}/: no ${l} s trailer at ${s}`); }
  }
}

// ---------------------------------------------------------------- foreign names
const WORDS = ['d2lsZHNoYXJk', 'c2hhcmQgc2hvd2Nhc2U=', 'a2l0Y2hlbiBzaW5r', 'Y3JhdGVmYWxs']
  .map((b) => Buffer.from(b, 'base64').toString('utf8'))
  .filter((w) => !allowed.includes(w) && !allowed.includes(w.replace(/ /g, '-')));
const NAMES = WORDS.length ? new RegExp(WORDS.map((w) => w.split(' ').join('[\\s_-]?')).join('|'), 'gi') : null;
const IDS = /\b(?:[A-Z]{2}\d{1,3}|[ADJ]\d{1,3})\b/g;
const ID_OK = /^(?:MP\d|H\d{3}|L\d|[A-Z]{2}0)$/;
function scan(text, where) {
  const hits = new Set();
  if (NAMES) for (const m of text.matchAll(NAMES)) hits.add(m[0]);
  for (const m of text.matchAll(IDS)) if (!ID_OK.test(m[0]) && !allowed.includes(m[0].toLowerCase())) hits.add(m[0]);
  if (hits.size) fail('foreign names', `${where}: ${[...hits].slice(0, 6).join(', ')}`);
}
const BINARY = /\.(jpe?g|png|webp|gif|mp4|webm|mov|wav|mp3|ogg|glb|gltf|bin|ktx2|woff2?|ttf|zip)$/i;
for (const f of [...mediaFiles, ...walk(TOOLS)]) {
  scan(rel(f), 'file name ' + rel(f));
  if (!BINARY.test(f) && statSync(f).size < 4e6) scan(readFileSync(f, 'utf8'), rel(f));
}
if (!NO_GIT) {
  try {
    const log = execFileSync('git', ['-C', ROOT, 'log', '--format=%h%x1f%B%x1e', '--', relative(ROOT, MEDIA) || '.', relative(ROOT, TOOLS) || '.'], { encoding: 'utf8', maxBuffer: 64e6 });
    for (const rec of log.split('\x1e')) {
      const [h, body] = rec.trim().split('\x1f');
      if (h) scan(body || '', 'commit ' + h);
    }
  } catch (e) { fail('setup', `git log failed in ${rel(ROOT)} (pass --no-git outside a repo): ${String(e.message).split('\n')[0]}`); }
}

// ---------------------------------------------------------------- report
const groups = Object.keys(problems);
if (!groups.length) {
  if (!QUIET) {
    console.log('media check passed: ' + Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(', '));
    const low = Object.entries(below).map(([k, v]) => `${k} ${v}`);
    if (low.length) console.log('below the floor: ' + low.join(', '));
  }
  process.exit(0);
}
let total = 0;
for (const g of groups) {
  console.log(`\n${g} (${problems[g].length}):`);
  for (const m of problems[g]) console.log('  - ' + m);
  total += problems[g].length;
}
console.log(`\nmedia check failed: ${total} problem${total === 1 ? '' : 's'}`);
process.exit(1);
