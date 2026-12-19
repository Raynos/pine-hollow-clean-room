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
//      least its floor of shots, clips or trailers (per view too, where the
//      floor names views), unless docs/media/README.md lowers that floor under
//      "## Below the floor" with a reason (format below). In a still section
//      the floor counts shots (a shot is one still in up to three takes),
//      and a view's floor counts that view's takes;
//   1b. takes: every still has all three takes, <name>-p.jpg, <name>-l.jpg
//      and <name>-d.jpg, each at its view's size (floors.stills.sizes, or
//      .detail for a `detail` still). A still may have fewer only when its
//      item in tools/media/shots.js carries `single: '<reason>'` and
//      docs/media/README.md lists it under "## Single-view shots" with the
//      same reason (format below). A file no shot claims, such as an old
//      one-view <name>.jpg left behind by a re-shoot, fails too;
//   2. the root README has the headings floors.readme.headings names, and
//      names the commit it was shot from;
//   3. every image and video link in every Markdown file under docs/media
//      resolves to a file;
//   4. every still is a real JPEG at one of the expected sizes;
//   5. with ffprobe: every clip is H.264 at 30 fps, at most 10 s, with a
//      poster. The trailer folder holds exactly the files
//      floors.trailers.files names, the master, its web copy and its loop,
//      each H.264 High, yuv420p, 30 fps and +faststart, with its own size,
//      length, sound and cap, and a poster where the file says so; any other
//      video or poster there is an old one and fails;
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
// "Single-view shots": a bullet per still shot in fewer than three views, its
// id in backticks, then the same reason as its `single` field in shots.js:
//   - `hud/touch-stick`: The stick exists only on touch; desktop has keys.
//
// Exit 0 when everything passes; 1 with a list of what is missing or wrong.
import { readFileSync, readdirSync, statSync, existsSync, openSync, readSync, closeSync } from 'node:fs';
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
  const out = execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'stream=codec_type,codec_name,profile,pix_fmt,width,height,avg_frame_rate,r_frame_rate:format=duration,size', '-of', 'json', file], { encoding: 'utf8' });
  const j = JSON.parse(out);
  const v = j.streams.find((s) => s.codec_type === 'video') || {};
  const fps = (r) => { const [a, b] = String(r || '0/1').split('/').map(Number); return b ? a / b : 0; };
  return (probes[file] = { codec: v.codec_name, profile: v.profile, pix: v.pix_fmt, w: v.width, h: v.height, fps: fps(v.r_frame_rate) || fps(v.avg_frame_rate), secs: Number(j.format.duration), bytes: Number(j.format.size), audio: j.streams.some((s) => s.codec_type === 'audio') });
}
/** an MP4 whose index comes before its pictures (+faststart), so it plays while it loads */
function fastStart(file) {
  const fd = openSync(file, 'r'), b = Buffer.alloc(16), end = statSync(file).size;
  try {
    for (let at = 0; at + 8 <= end;) {
      readSync(fd, b, 0, 16, at);
      const kind = b.toString('latin1', 4, 8), n = b.readUInt32BE(0);
      if (kind === 'moov' || kind === 'mdat') return kind === 'moov';
      at += n === 1 ? Number(b.readBigUInt64BE(8)) : n || end;
    }
  } finally { closeSync(fd); }
  return false;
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
const singleList = {};
{
  const m = readmeText.match(/^##\s+Single-view shots\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im);
  if (m) {
    for (const line of m[1].split('\n')) {
      const b = line.match(/^\s*[-*]\s+(?:`|\*\*)([\w-]+\/[\w./-]+)(?:`|\*\*)\s*:?\s*(.*)$/);
      if (b) singleList[b[1]] = b[2].trim();
    }
  }
}
for (const h of F.readme?.headings || []) {
  if (readmeText && !new RegExp('^#{2,3}\\s+' + h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'im').test(readmeText)) fail('readme', `${rel(rootReadme)} has no "## ${h}" section`);
}
if (readmeText && F.readme?.commit && !/`[0-9a-f]{7,40}`/.test(readmeText)) fail('readme', `${rel(rootReadme)} does not name the commit it was shot from (a hash in backticks)`);

// ---------------------------------------------------------------- floors
const S = F.stills || {};
/** the views every still is shot in, and the sizes a take may have in each */
const TAKES = S.takes || ['p', 'l', 'd'];
const sizesOf = (v) => [S.sizes?.[v], S.detail?.[v]].filter(Boolean);
const viewOf = {};
for (const v of Object.keys(S.sizes || {})) for (const sz of sizesOf(v)) viewOf[sz] ??= v;
const counts = {}, takeCounts = {};

// the shot list, for which stills carry `single` (node reads it with a stand-in window, as shoot.mjs does)
let SHOTS = null;
{
  const f = join(TOOLS, 'shots.js');
  if (existsSync(f)) {
    try { SHOTS = new Function('window', readFileSync(f, 'utf8') + "\n;return typeof MEDIA_SHOTS === 'undefined' ? null : MEDIA_SHOTS;")({}); }
    catch (e) { fail('takes', `${rel(f)} did not load (${String(e.message).split('\n')[0]}), so no still can be single`); }
  }
}
const norm = (t) => String(t || '').trim().replace(/\s+/g, ' ').replace(/[.\s]+$/, '').toLowerCase();
const suffix = new RegExp('^(.+)-(' + TAKES.join('|') + ')$');
/**
 * The takes check for one still section: every shot has its three takes at
 * the right sizes, or is single with a listed reason. Returns how many shots
 * have at least one file.
 */
function checkTakes(sec, dir, stills) {
  const here = new Set(stills);
  const claimed = new Set();
  const sizeNote = (f, v) => {
    const sz = jpegSize(f);
    if (!sz || !sizesOf(v).includes(sz.join('x'))) fail('takes', `${rel(f)}: ${sz ? sz.join('x') : 'not a JPEG'}, but a ${v} take is ${sizesOf(v).join(' or ')}`);
  };
  let shots = 0;
  for (const s of (SHOTS || []).filter((x) => x && typeof x.id === 'string' && x.id.startsWith(sec + '/'))) {
    const name = s.id.slice(sec.length + 1);
    const single = typeof s.single === 'string' && s.single.trim() ? s.single : null;
    const want = single ? s.views || TAKES : TAKES;
    const fileOf = (v) => join(dir, (want.length > 1 ? `${name}-${v}` : name) + '.jpg');
    const missing = [];
    for (const v of want) {
      const f = fileOf(v);
      if (!here.has(f)) { missing.push(v); continue; }
      claimed.add(f);
      sizeNote(f, v);
    }
    const old = [];
    for (const v of [...TAKES, null]) {
      const f = join(dir, (v ? `${name}-${v}` : name) + '.jpg');
      if (here.has(f) && !claimed.has(f)) { claimed.add(f); old.push(basename(f)); }
    }
    if (missing.length < want.length || old.length) shots++;
    if (missing.length) {
      const hints = [];
      if (s.views && !single) hints.push(`shots.js names views ${s.views.join(',')} without \`single\``);
      if (old.length) hints.push(`only the old ${old.join(', ')}`);
      const why = hints.length ? ` (${hints.join('; ')})` : '';
      fail('takes', `${sec}/${name}: missing ${missing.map((v) => '-' + v).join(', ')}${why}`);
    }
    else if (s.views && !single && !TAKES.every((v) => s.views.includes(v))) fail('takes', `${s.id}: shots.js names views ${s.views.join(',')} without \`single\`; drop its views, or give the reason`);
    if (old.length && !missing.length) fail('takes', `${sec}/${name}: ${old.join(', ')} ${old.length > 1 ? 'are' : 'is'} not one of its takes now; delete ${old.length > 1 ? 'them' : 'it'}`);
    if (single) {
      const listed = singleList[s.id];
      if (listed === undefined) fail('takes', `${s.id}: single ("${single}") but not under "## Single-view shots" in ${rel(rootReadme)}`);
      else if (norm(listed) !== norm(single)) fail('takes', `${s.id}: its "Single-view shots" reason ("${listed}") is not its single reason in shots.js ("${single}")`);
    }
  }
  // files no shot claims (shot by other tooling, or left over): grouped by
  // name, each group needs its three takes too, unless the README lists it
  // as single (a one-view file named in the list keeps its whole name)
  const groups = {};
  for (const f of stills) {
    if (claimed.has(f)) continue;
    const n = relative(dir, f).replace(/\.jpe?g$/i, '');
    const m = !(sec + '/' + n in singleList) && n.match(suffix);
    (groups[m ? m[1] : n] ||= []).push([f, m ? m[2] : null]);
  }
  for (const [base, takes] of Object.entries(groups)) {
    shots++;
    const id = sec + '/' + base;
    const tagged = takes.filter(([, v]) => v);
    for (const [f, v] of tagged) sizeNote(f, v);
    // a shot that is not in shots.js is single when the README lists it
    if (id in singleList) continue;
    const missing = TAKES.filter((v) => !tagged.some(([, t]) => t === v));
    const bare = takes.some(([, v]) => !v);
    const where = SHOTS ? ', and no shot in shots.js' : '';
    if (missing.length) fail('takes', `${id}: missing ${missing.map((v) => '-' + v).join(', ')}${bare ? ` (only one take, ${base}.jpg)` : ''}${where}`);
    else if (bare) fail('takes', `${id}: ${base}.jpg is not one of its takes; delete it`);
  }
  for (const id of Object.keys(singleList).filter((x) => x.startsWith(sec + '/'))) {
    const shot = (SHOTS || []).find((s) => s && s.id === id);
    if (shot && !(typeof shot.single === 'string' && shot.single.trim())) fail('takes', `${rel(rootReadme)}: "Single-view shots" lists ${id}, which has no \`single\` in shots.js`);
    else if (!shot && !(id.slice(sec.length + 1) in groups)) fail('takes', `${rel(rootReadme)}: "Single-view shots" lists ${id}, which has no shot and no file`);
    else if (!singleList[id]) fail('takes', `${rel(rootReadme)}: "Single-view shots" lists ${id} without a reason`);
  }
  return shots;
}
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
    n = checkTakes(sec, dir, stills.filter((f) => /\.jpe?g$/i.test(f)));
    takeCounts[sec] = stills.length;
    for (const [v, want] of Object.entries(spec.views || {})) {
      const got = stills.filter((f) => { const s = /\.jpe?g$/i.test(f) && jpegSize(f); return s && viewOf[s.join('x')] === v; }).length;
      const fl = floorOf(sec + '.' + v, want);
      if (got < fl) fail('floors', `${sec}/ view ${v} (${S.sizes?.[v]}): ${got} of ${fl} takes`);
    }
  } else if (spec.kind === 'clips') n = files.filter((f) => isVid(f)).length;
  else if (spec.kind === 'trailers') n = Object.keys(F.trailers?.files || {}).filter((f) => existsSync(join(dir, f))).length;
  counts[sec] = n;
  const unit = spec.kind === 'stills' ? 'shots' : spec.kind;
  // (a missing trailer file is named below, by itself)
  if (n < floor && spec.kind !== 'trailers') fail('floors', `${sec}/: ${n} of ${floor} ${unit}${sec in below ? ' (lowered under "Below the floor")' : ''}`);
}

// ---------------------------------------------------------------- links
for (const md of mediaFiles.filter((f) => f.endsWith('.md'))) {
  const text = readFileSync(md, 'utf8');
  const refs = new Set();
  for (const m of text.matchAll(/!\[[^\]]*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) refs.add(m[1]);
  for (const m of text.matchAll(/\]\(\s*<?([^)\s>]+\.(?:jpe?g|png|webp|gif|mp4|webm|mov))>?(?:\s+"[^"]*")?\s*\)/gi)) refs.add(m[1]);
  for (const m of text.matchAll(/<(?:img|video|source)\b[^>]*\b(?:src|poster)=["']([^"']+)["']/gi)) refs.add(m[1]);
  for (const m of text.matchAll(/<a\b[^>]*\bhref=["']([^"']+\.(?:jpe?g|png|webp|gif|mp4|webm|mov))["']/gi)) refs.add(m[1]);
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
const stillSizes = new Set([...Object.values(S.sizes || {}), ...Object.values(S.detail || {}), ...(S.also || [])]);
for (const f of mediaFiles.filter(isImg)) {
  if (!/\.jpe?g$/i.test(f)) { fail('stills', `${rel(f)}: not a .jpg (stills are JPEG)`); continue; }
  const s = jpegSize(f);
  if (!s) { fail('stills', `${rel(f)}: not a JPEG inside`); continue; }
  if (inTrailer(f)) continue; // a poster is checked against its trailer
  if (stillSizes.size && !stillSizes.has(s.join('x'))) fail('stills', `${rel(f)}: ${s.join('x')} is not an expected size (${[...stillSizes].join(', ')})`);
}

// ---------------------------------------------------------------- the trailer's files
const tsec = Object.keys(F.sections || {}).find((s) => F.sections[s].kind === 'trailers');
if (tsec) {
  const posterOf = (f) => f.replace(/\.[^.]+$/, '') + (TR.poster ?? '-poster') + '.jpg';
  const wanted = TR.files || {}, posters = Object.keys(wanted).filter((n) => wanted[n].poster).map(posterOf);
  if (!Object.keys(wanted).length) fail('trailers', `${rel(FLOORS)}: trailers.files names no file (the master, its -web copy and its -loop)`);
  for (const f of mediaFiles.filter(inTrailer)) {
    const n = relative(trailerDir, f);
    if (isVid(f) ? !(n in wanted) : isImg(f) && n.includes(TR.poster ?? '-poster') && !posters.includes(n)) fail('trailers', `${rel(f)}: not one of the trailer's files (${rel(FLOORS)}, trailers.files); delete it`);
  }
  for (const [n, w] of Object.entries(wanted)) {
    const f = join(trailerDir, n);
    if (!existsSync(f)) { if (!(tsec in below)) fail('trailers', `${rel(f)} is missing`); continue; }
    const mb = statSync(f).size / 1e6;
    if (w.maxMB && mb > w.maxMB) fail('trailers', `${rel(f)}: ${mb.toFixed(1)} MB, over ${w.maxMB} MB`);
    if (w.poster) {
      const p = join(trailerDir, posterOf(n));
      if (!existsSync(p)) fail('trailers', `${rel(f)}: no poster ${basename(p)}`);
      else { const s = jpegSize(p); if (s && s.join('x') !== w.size) fail('trailers', `${rel(p)}: ${s.join('x')}, want the trailer's ${w.size}`); }
    }
    if (!fastStart(f)) fail('trailers', `${rel(f)}: its index is at the end (encode with -movflags +faststart)`);
    if (!probeOk) continue;
    let p;
    try { p = probe(f); } catch (e) { fail('trailers', `${rel(f)}: ffprobe failed (${String(e.message).split('\n')[0]})`); continue; }
    for (const [what, got, want] of [['codec', p.codec, TR.codec || 'h264'], ['profile', p.profile, TR.profile || 'High'], ['pixel format', p.pix, TR.pixFmt || 'yuv420p'], ['size', p.w + 'x' + p.h, w.size]]) {
      if (want && got !== want) fail('trailers', `${rel(f)}: ${what} ${got}, want ${want}`);
    }
    if (Math.abs(p.fps - (TR.fps || 30)) > 0.01) fail('trailers', `${rel(f)}: ${p.fps.toFixed(2)} fps, want ${TR.fps || 30}`);
    if (w.secs && Math.abs(p.secs - w.secs) > (TR.tolerance ?? 0.25)) fail('trailers', `${rel(f)}: ${p.secs.toFixed(2)} s, want ${w.secs} s`);
    if (w.audio !== undefined && w.audio !== p.audio) fail('trailers', `${rel(f)}: ${p.audio ? 'has an audio track, and should be silent' : 'no audio track'}`);
  }
}

// ---------------------------------------------------------------- clips
const C = F.clips || {};
if (probeOk) {
  for (const f of mediaFiles.filter((x) => isVid(x) && !inTrailer(x))) {
    let p;
    try { p = probe(f); } catch (e) { fail('video', `${rel(f)}: ffprobe failed (${String(e.message).split('\n')[0]})`); continue; }
    const mb = p.bytes / 1e6;
    if (p.codec !== (C.codec || 'h264')) fail('clips', `${rel(f)}: codec ${p.codec}, want ${C.codec || 'h264'}`);
    if (Math.abs(p.fps - (C.fps || 30)) > 0.01) fail('clips', `${rel(f)}: ${p.fps.toFixed(2)} fps, want ${C.fps || 30}`);
    if (p.secs > (C.maxSecs || 10) + 0.05) fail('clips', `${rel(f)}: ${p.secs.toFixed(2)} s, over ${C.maxSecs || 10} s`);
    if (C.audio === false && p.audio) fail('clips', `${rel(f)}: has an audio track (clips are silent)`);
    if (C.sizes && !C.sizes.includes(p.w + 'x' + p.h)) fail('clips', `${rel(f)}: ${p.w}x${p.h}, want one of ${C.sizes.join(', ')}`);
    if (C.maxMB && mb > C.maxMB) fail('clips', `${rel(f)}: ${mb.toFixed(1)} MB, over ${C.maxMB} MB`);
    if (!existsSync(f.replace(/\.[^.]+$/, '.jpg'))) fail('clips', `${rel(f)}: no poster ${basename(f).replace(/\.[^.]+$/, '.jpg')}`);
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
    console.log('media check passed: ' + Object.entries(counts).map(([k, v]) => `${k} ${v}${k in takeCounts ? ` (${takeCounts[k]} takes)` : ''}`).join(', '));
    const one = Object.keys(singleList);
    if (one.length) console.log('single-view shots: ' + one.join(', '));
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
