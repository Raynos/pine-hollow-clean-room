#!/usr/bin/env node
// Looks at every take in docs/media so the agent does not have to: flags the
// takes a person would reject by eye and draws one contact sheet per section,
// flagged takes boxed in red with the reason. Run it from the repo root after
// a shoot, then read the sheets and open only the flagged takes:
//
//   node tools/media/qa.mjs [<sel>...] [--since <git ref>] [--reshot <sel>]...
//     [--out <dir>] [--root .] [--media docs/media] [--tools tools/media]
//     [--ref <jpg>]... [--bg <#rrggbb>]... [--jobs N] [--no-sheets]
//     [--json <file>] [--quiet]
//
//   <sel>      a section ("zone/" or "zone"), a prefix or an id ("zone/market");
//              default every still and clip section (never the trailer)
//   --since    the git ref each take is compared with (default HEAD): the
//              committed file against the one in the working tree
//   --reshot   say a section (or "zone/p", one view of it) was re-shot, so an
//              unchanged take in it is stale; without it a section counts as
//              re-shot when most of its takes in a view changed
//   --out      where the sheets and report.json go (default tmp/media-qa when
//              git ignores tmp/, else the OS temp folder); never docs/media
//   --ref      another frame a take must not look like (a loading screen)
//   --bg       the page's background colour (#rrggbb); default the html/body
//              background in index.html
//   --jobs     ffmpeg processes at once (default the cores, at most 16)
//   --json     also write report.json here; --quiet lists no flagged takes
//
// Flags. Hard ones fail the run (exit 1); soft ones are only listed.
//   hard  black       near-black frame (luma mean and 99th percentile low)
//   hard  flat        one colour, or nearly (luma spread tiny)
//   hard  loading     the page before the game draws: 30% of the frame flat
//                     at the page's background colour, or 60% in any one
//                     flat colour; or the take looks like a loading or title
//                     take (a shot named loading, title, splash or boot, one
//                     with `loading` or `titleCard` in shots.js, or --ref)
//   hard  broken      ffmpeg cannot read the take or the clip
//   hard  clip black  a black stretch of 0.5 s or more in a clip, or a clip
//                     that opens on a black, flat or loading frame
//   hard  hero out    the hero sidecar puts the hero wholly outside the frame
//   soft  blown       most of the frame is near white
//   soft  views       one view is black, flat or loading while the others are
//                     fine, or its colours are far from the other two views'
//   soft  duplicate   the same picture as another shot's take in that view
//   soft  changed     differs a lot from the --since version (SSIM below 0.75):
//                     re-read its caption
//   soft  stale       byte for byte the --since version, older than the
//                     re-shot takes beside it, in a section that was re-shot
//   soft  frozen      a clip holds one frame for 3 s or more
//   soft  poster      a clip's first frame is far from its poster, or the
//                     poster matches no frame of the clip
//   soft  hero clip   the hero sidecar box crosses the frame's edge
//
// Hero sidecar (optional): the shooter may write <take>.json beside a take,
// e.g. zone/market-p.json beside zone/market-p.jpg, holding the adapter's
// heroBox() for that frame in normalised coordinates (0,0 top left, 1,1
// bottom right): {"hero": [x0, y0, x1, y1]}, or {"hero": null} when the
// adapter knows the hero is off screen. No sidecar, no hero check.
//
// Sheets: <out>/sheets/<section>.jpg when a section has 40 takes or fewer,
// else <section>-<view>-<n>.jpg, each at most 40 thumbnails, 1600 px wide,
// every thumbnail labelled with its file name. A clip shows its poster and
// four frames (first, a third, two thirds, last). <out>/report.json holds
// every number. Needs Node 22+ and ffmpeg on PATH, and git for --since.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { join, resolve, relative, dirname, basename } from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { tmpdir, availableParallelism } from 'node:os';

const T0 = Date.now();
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const many = (n) => { const out = []; for (let v; (v = opt(n, null)) !== null;) out.push(v); return out; };
const ROOT = resolve(opt('root', '.'));
const pathOpt = (n, d) => { const v = opt(n, null); return v === null ? join(ROOT, d) : resolve(v); };
const MEDIA = pathOpt('media', 'docs/media');
const TOOLS = pathOpt('tools', 'tools/media');
const SINCE_SET = args.includes('--since');
const SINCE = opt('since', 'HEAD');
const RESHOT = many('reshot').flatMap((s) => s.split(',')).filter(Boolean).map((s) => s.replace(/\/$/, ''));
const REFS = many('ref').map((f) => resolve(f));
const JOBS = Math.max(1, Number(opt('jobs', 0)) || Math.min(16, availableParallelism()));
const JSON_OUT = opt('json', null);
const OUT_OPT = opt('out', null);
const BG_OPT = many('bg');
const NO_SHEETS = flag('no-sheets'), QUIET = flag('quiet');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const bad = args.filter((a) => a.startsWith('--'));
if (bad.length) { console.error('unknown option: ' + bad.join(' ')); process.exit(2); }
const SEL = args.map((a) => a.replace(/\/$/, ''));
if (!existsSync(MEDIA)) { console.error('no media folder: ' + MEDIA); process.exit(2); }
let OUT = OUT_OPT ? resolve(OUT_OPT) : null;
if (!OUT) {
  let ignored = false;
  try { execFileSync('git', ['check-ignore', '-q', 'tmp/media-qa/x'], { cwd: ROOT, stdio: 'ignore' }); ignored = true; } catch { ignored = false; }
  OUT = ignored ? join(ROOT, 'tmp/media-qa') : join(tmpdir(), 'media-qa-' + basename(ROOT));
}
if (OUT === MEDIA || OUT.startsWith(MEDIA + '/')) { console.error('--out must not be inside ' + relative(ROOT, MEDIA)); process.exit(2); }

// The thresholds, measured on two finished libraries (about 800 takes and
// 36 clips, both clean) and on planted faults; see the kit README, "QA".
const T = {
  blackMean: 18, blackP99: 60,   // luma 0..255
  flatStd: 5,                     // luma standard deviation
  loadingFlat: 0.6,               // share of the frame in one flat colour
  loadingBg: 0.3,                 // share of the frame flat at the page background
  refSsim: 0.8,                   // looks like the loading or title take
  blownBright: 0.6,               // share of pixels above luma 245
  viewOutlier: 0.5, viewClose: 0.3, // colour distance (Bhattacharyya)
  dupSsim: 0.97, dupHist: 0.08,
  changedSsim: 0.75,              // vs the --since version (re-shoots of one shot: 0.83 and up)
  clipBlack: 0.5, clipFrozen: 3,  // seconds
  posterHist: 0.7, posterSsim: 0.3, posterIn: 0.85, // real posters: 0.988 and up
};
const A = 128; // analysis size: every frame is read as A x A RGB
/** the page's background colour (html/body in index.html, or --bg): what shows before the game draws */
const hex = (h) => { h = h.replace('#', ''); if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const BG_COLOURS = [];
for (const b of BG_OPT) BG_COLOURS.push(hex(b));
if (!BG_OPT.length) {
  try {
    const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
    for (const m of html.matchAll(/(?:^|[\s,}])(?:html|body)\b[^{]*\{[^}]*?background(?:-color)?\s*:\s*(#[0-9a-f]{6}|#[0-9a-f]{3})\b/gi)) BG_COLOURS.push(hex(m[1]));
  } catch { /* no index.html */ }
}

// ---------------------------------------------------------------- helpers
/** run a program, feed it stdin, collect stdout (Buffer) and stderr (string) */
function run(cmd, argv, input, opts = {}) {
  return new Promise((ok, no) => {
    const p = spawn(cmd, argv, { cwd: opts.cwd || ROOT, stdio: ['pipe', 'pipe', 'pipe'] });
    const out = [], err = [];
    p.stdout.on('data', (d) => out.push(d));
    p.stderr.on('data', (d) => err.push(d));
    p.on('error', no);
    p.stdin.on('error', () => {});
    p.on('close', (code) => {
      const r = { out: Buffer.concat(out), err: Buffer.concat(err).toString('utf8'), code };
      if (code && !opts.allowFail) no(new Error(`${cmd} exited ${code}: ${r.err.trim().split('\n').slice(-2).join(' ')}`));
      else ok(r);
    });
    if (input) p.stdin.end(input); else p.stdin.end();
  });
}
/** run fn over items with at most n at once */
async function pool(items, n, fn) {
  const res = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (next < items.length) { const i = next++; res[i] = await fn(items[i], i); }
  }));
  return res;
}
const ff = (argv, input, o) => run(FFMPEG, ['-hide_banner', '-nostdin', '-threads', '1', ...argv], input, o);
/** decode an image (a path, or a Buffer through stdin) to w x h RGB */
async function decode(src, w, h) {
  const r = await ff(['-loglevel', 'error', '-i', Buffer.isBuffer(src) ? 'pipe:0' : src, '-frames:v', '1',
    '-vf', `scale=${w}:${h}:flags=area,format=rgb24`, '-f', 'rawvideo', 'pipe:1'], Buffer.isBuffer(src) ? src : null);
  if (r.out.length !== w * h * 3) throw new Error('decoded ' + r.out.length + ' bytes');
  return r.out;
}
/** width and height of a JPEG from its frame header, or null */
function jpegSize(b) {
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
const walk = (d) => {
  const out = [];
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const p = join(d, e.name);
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
};
const fix = (x, n = 2) => Number(x).toFixed(n);

// ---------------------------------------------------------------- frame measures
/** luma, flat-colour share, colour histogram and a gray copy, from A x A RGB */
function measure(rgb) {
  const n = A * A;
  const gray = new Uint8Array(n);
  const hist = new Float64Array(64);
  const lh = new Uint32Array(256);
  let sum = 0, sum2 = 0, bright = 0;
  for (let i = 0, j = 0; i < n; i++, j += 3) {
    const r = rgb[j], g = rgb[j + 1], b = rgb[j + 2];
    const y = (77 * r + 150 * g + 29 * b) >> 8;
    gray[i] = y; lh[y]++; sum += y; sum2 += y * y;
    if (y > 245) bright++;
    hist[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)]++;
  }
  for (let k = 0; k < 64; k++) hist[k] /= n;
  const mean = sum / n, std = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
  const pct = (q) => { let c = 0; for (let y = 0; y < 256; y++) { c += lh[y]; if (c >= q * n) return y; } return 255; };
  // flat blocks (8 x 8, all three channels nearly still), grouped by colour
  const B = 8, nb = A / B, flats = [];
  for (let by = 0; by < nb; by++) for (let bx = 0; bx < nb; bx++) {
    const s = [0, 0, 0], s2 = [0, 0, 0];
    for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
      const j = ((by * B + y) * A + bx * B + x) * 3;
      for (let c = 0; c < 3; c++) { const v = rgb[j + c]; s[c] += v; s2[c] += v * v; }
    }
    const m = s.map((v) => v / 64), sd = s2.map((v, c) => Math.sqrt(Math.max(0, v / 64 - m[c] * m[c])));
    if (sd[0] < 2 && sd[1] < 2 && sd[2] < 2) flats.push(m);
  }
  let flat = 0;
  for (const a of flats) {
    let c = 0;
    for (const b of flats) if (Math.abs(a[0] - b[0]) < 5 && Math.abs(a[1] - b[1]) < 5 && Math.abs(a[2] - b[2]) < 5) c++;
    if (c > flat) flat = c;
  }
  // the share of the frame flat at the page's own background colour (nothing drawn yet)
  let bg = 0;
  for (const c of BG_COLOURS) bg = Math.max(bg, flats.filter((m) => Math.abs(m[0] - c[0]) < 8 && Math.abs(m[1] - c[1]) < 8 && Math.abs(m[2] - c[2]) < 8).length);
  return { mean, std, p1: pct(0.01), p99: pct(0.99), bright: bright / n, flat: flat / (nb * nb), bg: bg / (nb * nb), hist, gray };
}
/** mean SSIM over 8 x 8 blocks of two A x A gray frames */
function ssim(a, b) {
  const C1 = 6.5025, C2 = 58.5225, B = 8, nb = A / B;
  let tot = 0;
  for (let by = 0; by < nb; by++) for (let bx = 0; bx < nb; bx++) {
    let sa = 0, sb = 0, saa = 0, sbb = 0, sab = 0;
    for (let y = 0; y < B; y++) {
      const o = (by * B + y) * A + bx * B;
      for (let x = 0; x < B; x++) { const p = a[o + x], q = b[o + x]; sa += p; sb += q; saa += p * p; sbb += q * q; sab += p * q; }
    }
    const ma = sa / 64, mb = sb / 64;
    const va = saa / 64 - ma * ma, vb = sbb / 64 - mb * mb, cv = sab / 64 - ma * mb;
    tot += ((2 * ma * mb + C1) * (2 * cv + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2));
  }
  return tot / (nb * nb);
}
/** Bhattacharyya distance of two colour histograms, 0 same .. 1 disjoint */
const hdist = (p, q) => { let bc = 0; for (let k = 0; k < p.length; k++) bc += Math.sqrt(p[k] * q[k]); return Math.sqrt(Math.max(0, 1 - bc)); };
/** the frame-level flags of one measured frame */
function frameFlags(m) {
  const f = [];
  if (m.mean < T.blackMean && m.p99 < T.blackP99) f.push({ hard: true, why: 'black' });
  else if (m.std < T.flatStd) f.push({ hard: true, why: 'flat' });
  else if (m.bg >= T.loadingBg) f.push({ hard: true, why: `loading (${Math.round(m.bg * 100)}% page background)` });
  else if (m.flat >= T.loadingFlat) f.push({ hard: true, why: `loading (${Math.round(m.flat * 100)}% one flat colour)` });
  if (m.bright >= T.blownBright) f.push({ hard: false, why: `blown (${Math.round(m.bright * 100)}% white)` });
  return f;
}

// ---------------------------------------------------------------- the library
let SHOTS = [];
try {
  const f = join(TOOLS, 'shots.js');
  if (existsSync(f)) SHOTS = new Function('window', readFileSync(f, 'utf8') + "\n;return typeof MEDIA_SHOTS === 'undefined' ? [] : MEDIA_SHOTS;")({}) || [];
} catch { SHOTS = []; }
let FLOORS = {};
try { FLOORS = JSON.parse(readFileSync(join(TOOLS, 'floors.json'), 'utf8')); } catch { FLOORS = {}; }
const trailerSecs = new Set(Object.entries(FLOORS.sections || {}).filter(([, s]) => s.kind === 'trailers').map(([k]) => k));
if (!trailerSecs.size) trailerSecs.add('trailer');
const order = new Map(SHOTS.filter((s) => s && typeof s.id === 'string').map((s, i) => [s.id, i]));
const shotOf = new Map(SHOTS.filter((s) => s && typeof s.id === 'string').map((s) => [s.id, s]));

const files = walk(MEDIA).filter((f) => /\.(jpe?g|mp4|webm|mov)$/i.test(f));
const rel = (f) => relative(ROOT, f);
const VIEWS = ['p', 'l', 'd'];
const takes = [], clips = [];
for (const f of files) {
  const r = relative(MEDIA, f), sec = r.split('/')[0];
  if (r === sec || trailerSecs.has(sec)) continue;
  const base = r.replace(/\.[^.]+$/, '');
  if (/\.(mp4|webm|mov)$/i.test(f)) {
    const poster = files.find((g) => g !== f && g.replace(/\.[^.]+$/, '') === f.replace(/\.[^.]+$/, '') && /\.jpe?g$/i.test(g));
    clips.push({ id: base, sec, name: base.slice(sec.length + 1), file: f, poster });
    continue;
  }
  if (files.some((g) => /\.(mp4|webm|mov)$/i.test(g) && g.replace(/\.[^.]+$/, '') === f.replace(/\.[^.]+$/, ''))) continue; // a poster
  const m = base.match(/^(.+)-([pld])$/);
  const shot = m && !shotOf.has(base) ? m[1] : base;
  takes.push({ id: base, shot, sec, view: m && !shotOf.has(base) ? m[2] : null, file: f, flags: [] });
}
const picked = (id) => !SEL.length || SEL.some((s) => id === s || id.startsWith(s + '/'));
const TK = takes.filter((t) => picked(t.id) || picked(t.shot));
const CL = clips.filter((c) => picked(c.id));
for (const c of CL) c.flags = [];
const flag2 = (o, hard, why) => o.flags.push({ hard, why });

// ---------------------------------------------------------------- 1. stills
await pool(TK, JOBS, async (t) => {
  try {
    const buf = readFileSync(t.file);
    t.size = jpegSize(buf) || null;
    t.m = measure(await decode(t.file, A, A));
    for (const f of frameFlags(t.m)) t.flags.push(f);
  } catch (e) { flag2(t, true, 'broken (' + String(e.message).slice(0, 60) + ')'); }
});
const ok = (t) => t.m && !t.flags.some((f) => f.hard);

// loading and title takes, and --ref frames: a take that looks like one of them
const isRef = (t) => /(^|\/)(loading|title|splash|boot)$/.test(t.shot) || !!(shotOf.get(t.shot)?.loading || shotOf.get(t.shot)?.titleCard);
const refs = takes.filter(isRef).map((t) => ({ name: t.id, view: t.view, file: t.file }));
for (const f of REFS) refs.push({ name: basename(f), view: null, file: f });
await pool(refs, JOBS, async (r) => { try { const b = readFileSync(r.file); r.size = jpegSize(b); r.m = measure(await decode(r.file, A, A)); } catch { r.m = null; } });
const aspect = (s) => (s ? (s[0] > s[1] * 1.15 ? 'wide' : s[1] > s[0] * 1.15 ? 'tall' : 'square') : null);
for (const t of TK) {
  if (!t.m || isRef(t)) continue;
  for (const r of refs) {
    if (!r.m || (r.view && t.view && r.view !== t.view) || (!r.view && aspect(r.size) !== aspect(t.size))) continue;
    const s = ssim(t.m.gray, r.m.gray);
    t.refSsim = Math.max(t.refSsim || 0, s);
    if (s >= T.refSsim) { flag2(t, true, `loading (looks like ${r.name}, SSIM ${fix(s)})`); break; }
  }
}

// views of one shot that disagree
const shots = new Map();
for (const t of TK) { if (!shots.has(t.shot)) shots.set(t.shot, []); shots.get(t.shot).push(t); }
for (const [, vs] of shots) {
  if (vs.length < 3) continue;
  const fine = vs.filter(ok), broken = vs.filter((t) => !ok(t));
  if (broken.length && fine.length >= 2) {
    for (const t of broken) flag2(t, false, `views: ${t.view} is ${t.flags.find((f) => f.hard)?.why.split(' ')[0]}, ${fine.map((x) => x.view).join(' ')} fine`);
    continue;
  }
  if (fine.length < 3) continue;
  for (const t of fine) {
    const others = fine.filter((x) => x !== t);
    const d = Math.min(...others.map((x) => hdist(t.m.hist, x.m.hist)));
    const between = hdist(others[0].m.hist, others[1].m.hist);
    t.viewDist = d;
    if (d >= T.viewOutlier && between <= T.viewClose) flag2(t, false, `views: colours far from ${others.map((x) => x.view).join(' ')} (${fix(d)})`);
  }
}

// the same picture as another shot's take (any section, so takes outside <sel> are read too)
await pool(takes.filter((t) => !t.m), JOBS, async (t) => { try { t.size = jpegSize(readFileSync(t.file)); t.m = measure(await decode(t.file, A, A)); } catch { /* unread */ } });
for (const t of TK) {
  if (!ok(t)) continue;
  for (const o of takes) {
    if (o === t || o.shot === t.shot || !o.m || (o.view || aspect(o.size)) !== (t.view || aspect(t.size))) continue;
    if (!ok(o) || hdist(t.m.hist, o.m.hist) > T.dupHist) continue;
    const s = ssim(t.m.gray, o.m.gray);
    if (s >= T.dupSsim) { flag2(t, false, `duplicate of ${o.id} (SSIM ${fix(s)})`); break; }
  }
}

// hero sidecars
for (const t of TK) {
  const side = t.file.replace(/\.[^.]+$/, '.json');
  if (!existsSync(side)) continue;
  let h;
  try { h = JSON.parse(readFileSync(side, 'utf8')).hero; } catch { flag2(t, false, 'hero sidecar unreadable'); continue; }
  if (h === undefined) continue;
  if (h === null) { flag2(t, true, 'hero out of frame'); continue; }
  if (!Array.isArray(h) || h.length !== 4 || !h.every(Number.isFinite)) { flag2(t, false, 'hero sidecar malformed'); continue; }
  const [x0, y0, x1, y1] = [Math.min(h[0], h[2]), Math.min(h[1], h[3]), Math.max(h[0], h[2]), Math.max(h[1], h[3])];
  t.hero = [x0, y0, x1, y1];
  if (x1 <= 0 || y1 <= 0 || x0 >= 1 || y0 >= 1) flag2(t, true, 'hero out of frame');
  else if (x0 < 0 || y0 < 0 || x1 > 1 || y1 > 1) {
    const edges = [x0 < 0 && 'left', x1 > 1 && 'right', y0 < 0 && 'top', y1 > 1 && 'bottom'].filter(Boolean);
    flag2(t, false, 'hero clipped at ' + edges.join('+'));
  }
}

// ---------------------------------------------------------------- 2. against git
let gitNote = '';
const changes = { changed: 0, big: 0, stale: 0, fresh: 0, same: 0 };
{
  let ref = null;
  try { ref = execFileSync('git', ['rev-parse', '--verify', '--quiet', SINCE + '^{commit}'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { ref = null; }
  if (!ref && SINCE_SET) { console.error(`--since ${SINCE}: not a commit in ${ROOT}`); process.exit(2); }
  if (!ref) gitNote = `no git ref ${SINCE}: no change checks`;
  else {
    const old = new Map();
    const ls = execFileSync('git', ['ls-tree', '-r', '-z', ref, '--', relative(ROOT, MEDIA) || '.'], { cwd: ROOT, maxBuffer: 256e6 }).toString('utf8');
    for (const e of ls.split('\0')) { const m = e.match(/^\d+ blob ([0-9a-f]+)\t(.+)$/); if (m) old.set(m[2], m[1]); }
    const items = [...TK, ...CL.filter((c) => c.poster).map((c) => ({ clip: c, file: c.poster, id: c.id, sec: c.sec, view: 'poster', flags: c.flags }))];
    const paths = items.map((t) => rel(t.file));
    const now = paths.length ? (await run('git', ['hash-object', '--stdin-paths'], paths.join('\n') + '\n')).out.toString('utf8').trim().split('\n') : [];
    items.forEach((t, i) => { t.oldBlob = old.get(paths[i]) || null; t.blob = now[i]; t.mtime = statSync(t.file).mtimeMs; });
    // a take that changed: how much (ffmpeg SSIM, both at 256 x 256 gray)
    const changed = items.filter((t) => t.oldBlob && t.oldBlob !== t.blob);
    await pool(changed, JOBS, async (t) => {
      try {
        const prev = (await run('git', ['cat-file', 'blob', t.oldBlob])).out;
        const r = await ff(['-loglevel', 'info', '-i', 'pipe:0', '-i', t.file, '-lavfi',
          '[0:v]scale=256:256:flags=area,format=gray[a];[1:v]scale=256:256:flags=area,format=gray[b];[a][b]ssim', '-f', 'null', '-'], prev);
        const m = r.err.match(/All:([0-9.]+)/);
        t.ssim = m ? Number(m[1]) : null;
      } catch (e) { t.ssim = null; t.ssimErr = String(e.message).slice(0, 60); }
      changes.changed++;
      const label = t.clip ? `poster changed a lot (SSIM ${fix(t.ssim)} vs ${SINCE}): re-read the caption` : `changed a lot (SSIM ${fix(t.ssim)} vs ${SINCE}): re-read the caption`;
      if (t.ssim !== null && t.ssim < T.changedSsim) { changes.big++; (t.clip ? t.clip : t).flags.push({ hard: false, why: label }); }
    });
    // stale: unchanged, older than the re-shot takes beside it, in a re-shot section
    const groups = new Map();
    for (const t of items) { const k = t.sec + '/' + (t.view || '-'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(t); }
    for (const [k, g] of groups) {
      const known = g.filter((t) => t.oldBlob);
      const ch = known.filter((t) => t.oldBlob !== t.blob);
      const [sec, view] = k.split('/');
      const said = RESHOT.some((r) => r === sec || r === sec + '/' + view);
      const inferred = ch.length >= Math.max(2, Math.ceil(known.length / 2));
      if (!said && !inferred) continue;
      const start = ch.length ? Math.min(...ch.map((t) => t.mtime)) : Infinity;
      for (const t of known) {
        if (t.oldBlob !== t.blob) continue;
        if (t.mtime >= start - 2000) { changes.fresh++; t.fresh = true; continue; } // shot again, came out the same
        changes.stale++; t.stale = true;
        const why = `stale: unchanged since ${SINCE} while ${ch.length} of ${known.length} ${sec}${view === '-' ? '' : ' ' + view} takes were re-shot${said ? ' (--reshot)' : ''}`;
        (t.clip ? t.clip : t).flags.push({ hard: false, why: t.clip ? 'poster ' + why : why });
      }
    }
    changes.same = items.filter((t) => t.oldBlob && t.oldBlob === t.blob).length;
    changes.new = items.filter((t) => !t.oldBlob).length;
    gitNote = `vs ${SINCE} (${ref.slice(0, 7)}): ${changes.changed} changed (${changes.big} a lot), ${changes.same} the same, ${changes.new} new, ${changes.stale} stale`;
  }
}

// ---------------------------------------------------------------- 3. clips
await pool(CL, JOBS, async (c) => {
  try {
    const r = await ff(['-loglevel', 'info', '-i', c.file, '-filter_complex',
      `[0:v]split[a][b];[a]blackdetect=d=${T.clipBlack}:pix_th=0.10,freezedetect=n=-60dB:d=${T.clipFrozen},nullsink;[b]scale=${A}:${A}:flags=area,format=rgb24[o]`,
      '-map', '[o]', '-f', 'rawvideo', 'pipe:1']);
    const d = r.err.match(/Duration: (\d+):(\d+):([\d.]+)/);
    c.secs = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : 0;
    c.black = [...r.err.matchAll(/black_start:([\d.]+) black_end:([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    const fs = [...r.err.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => Number(m[1]));
    const fe = [...r.err.matchAll(/freeze_end: ([\d.]+)/g)].map((m) => Number(m[1]));
    c.frozen = fs.map((s, i) => [s, fe[i] ?? c.secs]);
    for (const [s, e] of c.black) flag2(c, true, `clip black ${fix(s, 1)}-${fix(e, 1)} s`);
    for (const [s, e] of c.frozen) flag2(c, false, `frozen ${fix(s, 1)}-${fix(e, 1)} s`);
    const n = Math.floor(r.out.length / (A * A * 3));
    if (!n) throw new Error('no frames');
    c.first = measure(r.out.subarray(0, A * A * 3));
    const ff0 = frameFlags(c.first).filter((f) => f.hard);
    if (ff0.length && !c.black.some(([s]) => s < 0.1)) flag2(c, true, 'clip opens on a ' + ff0[0].why.split(' ')[0] + ' frame');
    if (c.poster) {
      c.pm = measure(await decode(c.poster, A, A));
      for (const f of frameFlags(c.pm)) flag2(c, f.hard, 'poster ' + f.why);
      c.posterFirstSsim = ssim(c.pm.gray, c.first.gray);
      c.posterFirstHist = hdist(c.pm.hist, c.first.hist);
      if (c.posterFirstHist >= T.posterHist && c.posterFirstSsim < T.posterSsim) flag2(c, false, `first frame far from the poster (colour ${fix(c.posterFirstHist)}, SSIM ${fix(c.posterFirstSsim)})`);
      c.posterBest = 0;
      for (let k = 0; k < n; k++) c.posterBest = Math.max(c.posterBest, ssim(c.pm.gray, measure(r.out.subarray(k * A * A * 3, (k + 1) * A * A * 3)).gray));
      if (c.posterBest < T.posterIn) flag2(c, false, `poster is not a frame of this clip (best SSIM ${fix(c.posterBest)})`);
    } else flag2(c, false, 'no poster');
  } catch (e) { flag2(c, true, 'broken (' + String(e.message).slice(0, 60) + ')'); }
});

// ---------------------------------------------------------------- 4. sheets
const SHEETS = join(OUT, 'sheets');
const sheets = [];

// a 5 x 7 font (descenders on an eighth row), one glyph per printable ASCII character, five column bytes each
const FONT = ('0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649552250 0005030000 001c224100 0041221c00 '
  + '082a1c2a08 08083e0808 0050300000 0808080808 0060600000 2010080402 3e5149453e 00427f4000 4261514946 2141454b31 '
  + '1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0056360000 0008142241 1414141414 '
  + '4122140800 0201510906 324979413e 7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090101 3e41415132 '
  + '7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f0204027f 7f0408107f 3e4141413e 7f09090906 3e4151215e '
  + '7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 7f2018207f 6314081463 0304780403 6151494543 00007f4141 '
  + '0204081020 41417f0000 0402010204 4040404040 0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 '
  + '087e090102 18a4a4a47c 7f08040478 00447d4000 4080847d00 007f102844 00417f4000 7c04180478 7c08040478 3844444438 '
  + 'fc14141408 08141414fc 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844 1ca0a0a07c '
  + '4464544c44 0008364100 00007f0000 0041360800 0804081008').split(' ');
const S = 2, CW = 6 * S, LH = 8 * S + 2; // glyph scale, advance and line height
function text(img, W, H, x, y, s, col) {
  for (const ch of s) {
    const g = FONT[ch.charCodeAt(0) - 32] || FONT[31];
    for (let cx = 0; cx < 5; cx++) {
      const bits = parseInt(g.slice(cx * 2, cx * 2 + 2), 16);
      for (let cy = 0; cy < 8; cy++) if (bits & (1 << cy)) {
        for (let dy = 0; dy < S; dy++) for (let dx = 0; dx < S; dx++) {
          const px = x + cx * S + dx, py = y + cy * S + dy;
          if (px >= 0 && py >= 0 && px < W && py < H) { const o = (py * W + px) * 3; img[o] = col[0]; img[o + 1] = col[1]; img[o + 2] = col[2]; }
        }
      }
    }
    x += CW;
  }
}
function rect(img, W, H, x, y, w, h, col) {
  for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) {
    const o = (yy * W + xx) * 3; img[o] = col[0]; img[o + 1] = col[1]; img[o + 2] = col[2];
  }
}
const wrap = (s, n) => { const out = []; let line = ''; for (const w of s.split(/(?<=[\s/-])/)) { if ((line + w).length > n && line) { out.push(line.trimEnd()); line = ''; } while (w.length > n && !line) { out.push(w.slice(0, n)); return out.concat(wrap(w.slice(n), n)); } line += w; } if (line) out.push(line.trimEnd()); return out; };
const RED = [235, 40, 40], AMBER = [245, 160, 20], WHITE = [230, 230, 230], GREY = [150, 150, 150], BG = [28, 28, 30];
const SW = 1600, MAXH = 1700, GAP = 8, GROUP = 20, PAD = 16, HEAD = 40, LABEL = 4; // label lines under a thumb

/** cells: [{w, h (source px), label, flags, src: path | {clip, t}}], grouped into rows */
async function sheet(file, title, groups) {
  // the biggest thumb height that fits every group on the sheet
  const place = (th) => {
    let x = PAD, y = HEAD, rowH = th + 6 + LABEL * LH, out = [];
    for (const g of groups) {
      const ws = g.map((c) => Math.max(40, Math.round((c.w / c.h) * th)));
      const gw = ws.reduce((a, b) => a + b, 0) + GAP * (g.length - 1);
      if (x > PAD && x + gw > SW - PAD) { x = PAD; y += rowH + GROUP; }
      g.forEach((c, i) => { out.push({ c, x, y, w: ws[i], h: th }); x += ws[i] + GAP; });
      x += GROUP - GAP;
    }
    return { cells: out, H: y + rowH + PAD };
  };
  let th = 420, L = place(th);
  while ((L.H > MAXH || L.cells.some((p) => p.x + p.w > SW - PAD + 1)) && th > 80) L = place((th -= 10));
  const W = SW, H = L.H, img = Buffer.alloc(W * H * 3);
  for (let i = 0; i < img.length; i += 3) { img[i] = BG[0]; img[i + 1] = BG[1]; img[i + 2] = BG[2]; }
  const nflag = L.cells.filter((p) => p.c.flags.length).length;
  text(img, W, H, PAD, 12, title + `   ${L.cells.length} thumbs, ${nflag} flagged`, WHITE);
  const pix = await pool(L.cells, JOBS, async (p) => {
    try {
      if (typeof p.c.src === 'string') return await decode(p.c.src, p.w, p.h);
      const r = await ff(['-loglevel', 'error', '-ss', String(p.c.src.t), '-i', p.c.src.clip, '-frames:v', '1', '-vf', `scale=${p.w}:${p.h}:flags=area,format=rgb24`, '-f', 'rawvideo', 'pipe:1']);
      return r.out.length === p.w * p.h * 3 ? r.out : null;
    } catch { return null; }
  });
  L.cells.forEach((p, i) => {
    const hard = p.c.flags.some((f) => f.hard), col = hard ? RED : AMBER;
    if (p.c.flags.length) rect(img, W, H, p.x - 4, p.y - 4, p.w + 8, p.h + 8, col);
    const px = pix[i];
    if (px) for (let y = 0; y < p.h; y++) px.copy(img, ((p.y + y) * W + p.x) * 3, y * p.w * 3, (y + 1) * p.w * 3);
    else rect(img, W, H, p.x, p.y, p.w, p.h, [90, 0, 0]);
    const n = Math.max(3, Math.floor((p.w + GAP) / CW));
    const lines = wrap(p.c.label, n).map((s) => [s, GREY]);
    for (const f of p.c.flags) for (const s of wrap(f.why, n)) lines.push([s, f.hard ? RED : AMBER]);
    lines.slice(0, LABEL).forEach(([s, c], k) => text(img, W, H, p.x, p.y + p.h + 6 + k * LH, s, c));
  });
  mkdirSync(dirname(file), { recursive: true });
  await ff(['-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-i', 'pipe:0', '-q:v', '3', file], img);
  sheets.push({ file, title, thumbs: L.cells.length, flagged: nflag });
  return file;
}

const sheetOf = new Map();
if (!NO_SHEETS) {
  rmSync(SHEETS, { recursive: true, force: true });
  const secs = [...new Set([...TK.map((t) => t.sec), ...CL.map((c) => c.sec)])];
  const rank = (t) => [order.has(t.shot) ? order.get(t.shot) : 1e6, t.shot, VIEWS.indexOf(t.view)];
  const cmp = (a, b) => { const x = rank(a), y = rank(b); return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0) || x[2] - y[2]; };
  const VN = { p: 'portrait', l: 'landscape', d: 'desktop' };
  const cellOf = (t) => ({ w: t.size?.[0] || 400, h: t.size?.[1] || 400, label: basename(t.file).replace(/\.[^.]+$/, ''), flags: t.flags, src: t.file });
  for (const sec of secs) {
    const ts = TK.filter((t) => t.sec === sec).sort(cmp);
    if (ts.length && ts.length <= 40) {
      const groups = [];
      for (const t of ts) { const g = groups.find((x) => x.shot === t.shot); if (g) g.cells.push(cellOf(t)); else groups.push({ shot: t.shot, cells: [cellOf(t)] }); }
      const f = await sheet(join(SHEETS, sec + '.jpg'), sec, groups.map((g) => g.cells));
      for (const t of ts) sheetOf.set(t, f);
    } else if (ts.length) {
      for (const v of [...VIEWS, null]) {
        const vt = ts.filter((t) => t.view === v);
        for (let p = 0, pages = Math.ceil(vt.length / 40); p < pages; p++) {
          const part = vt.slice(Math.floor((p * vt.length) / pages), Math.floor(((p + 1) * vt.length) / pages));
          const name = `${sec}-${v || 'one'}${pages > 1 ? '-' + (p + 1) : ''}.jpg`;
          const f = await sheet(join(SHEETS, name), `${sec}  ${VN[v] || 'one view'}${pages > 1 ? `  ${p + 1}/${pages}` : ''}`, part.map((t) => [cellOf(t)]));
          for (const t of part) sheetOf.set(t, f);
        }
      }
    }
    const cs = CL.filter((c) => c.sec === sec).sort((a, b) => (a.id < b.id ? -1 : 1));
    for (let p = 0, pages = Math.ceil(cs.length / 8); p < pages; p++) {
      const part = cs.slice(p * 8, (p + 1) * 8);
      const groups = [];
      for (const c of part) {
        const sz = c.poster ? jpegSize(readFileSync(c.poster)) : null;
        const [w, h] = sz || [540, 960];
        const s = c.secs || 8, name = basename(c.file).replace(/\.[^.]+$/, '');
        const g = [];
        if (c.poster) g.push({ w, h, label: name + ' poster', flags: c.flags, src: c.poster });
        for (const t of [0, s / 3, (2 * s) / 3, Math.max(0, s - 0.1)]) g.push({ w, h, label: fix(t, 1) + ' s', flags: [], src: { clip: c.file, t } });
        groups.push(g);
      }
      const f = await sheet(join(SHEETS, `${sec}${pages > 1 ? '-' + (p + 1) : ''}.jpg`), `${sec}  clips${pages > 1 ? `  ${p + 1}/${pages}` : ''}`, groups);
      for (const c of part) sheetOf.set(c, f);
    }
  }
}

// ---------------------------------------------------------------- 5. report
const flagged = [...TK, ...CL].filter((x) => x.flags.length);
const hard = flagged.filter((x) => x.flags.some((f) => f.hard));
const report = {
  root: ROOT, since: SINCE, git: gitNote, secs: (Date.now() - T0) / 1000, thresholds: T, out: OUT, sheets,
  takes: TK.map((t) => ({ id: t.id, file: rel(t.file), view: t.view, size: t.size, mean: t.m && +fix(t.m.mean), bg: t.m && +fix(t.m.bg), std: t.m && +fix(t.m.std), p99: t.m?.p99, flat: t.m && +fix(t.m.flat), bright: t.m && +fix(t.m.bright, 3), viewDist: t.viewDist !== undefined ? +fix(t.viewDist, 3) : undefined, refSsim: t.refSsim && +fix(t.refSsim, 3), ssim: t.ssim, stale: t.stale, hero: t.hero, flags: t.flags, sheet: sheetOf.get(t) })),
  clips: CL.map((c) => ({ id: c.id, file: rel(c.file), secs: c.secs, black: c.black, frozen: c.frozen, posterFirstSsim: c.posterFirstSsim && +fix(c.posterFirstSsim, 3), posterFirstHist: c.posterFirstHist && +fix(c.posterFirstHist, 3), posterBest: c.posterBest && +fix(c.posterBest, 3), flags: c.flags, sheet: sheetOf.get(c) })),
};
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1));
if (JSON_OUT) writeFileSync(resolve(JSON_OUT), JSON.stringify(report, null, 1));

const secNames = [...new Set([...TK.map((t) => t.sec), ...CL.map((c) => c.sec)])];
console.log(`media qa: ${TK.length} takes, ${CL.length} clips in ${fix(report.secs, 1)} s; ${gitNote}`);
for (const s of secNames) {
  const n = TK.filter((t) => t.sec === s).length + CL.filter((c) => c.sec === s).length;
  const f = flagged.filter((x) => x.sec === s);
  console.log(`  ${s.padEnd(10)} ${String(n).padStart(4)} checked, ${f.length} flagged${f.length ? ` (${f.filter((x) => x.flags.some((y) => y.hard)).length} hard)` : ''}`);
}
if (flagged.length && !QUIET) {
  console.log('\nflagged (open these):');
  for (const x of flagged) {
    const h = x.flags.some((f) => f.hard) ? 'HARD' : 'soft';
    console.log(`  ${h} ${rel(x.file)}: ${x.flags.map((f) => f.why).join('; ')}${sheetOf.has(x) ? `  [${relative(ROOT, sheetOf.get(x)).startsWith('..') ? sheetOf.get(x) : relative(ROOT, sheetOf.get(x))}]` : ''}`);
  }
}
if (sheets.length) console.log(`\nsheets (${sheets.length}): ${SHEETS}`);
console.log(`report: ${join(OUT, 'report.json')}`);
process.exit(hard.length ? 1 : 0);
