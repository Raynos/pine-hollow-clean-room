#!/usr/bin/env node
// Shoots the media library (docs/media): stills from tools/media/shots.js,
// frame-stepped clips from tools/media/clips.js, staged through the room's
// tools/media/adapter.js, and the trailer's shots (trailer/shots.js).
// See docs/media/README.md, "Re-shooting it".
//
//   node tools/media/shoot.mjs [--url http://127.0.0.1:5211] [--out docs/media] [--q k=v&..]
//     [--view p,l,d] [--workers N] [--recycle K] [--bench <file.json>]
//     [--same-stage | --no-same-stage] [--fast-pump | --no-fast-pump]
//     [--frames <dir>] <sel>...
//
//   <sel>      an id ("zone/market"), a prefix ("zone/", "clips/"), "stills",
//              "clips", "trailer" (every shot and card the trailer's edit
//              uses, then trailer/make.mjs: score, cut, sound, review, web
//              copy and loop, into <out>/trailer), "trailer/<name>" (record
//              that one shot or card, and make nothing), "all" (stills, clips
//              and the trailer), or "list" to print the ids and views
//   --view     shoot only these views of the picked items (e.g. "--view d")
//   --workers  N browsers at once (default MEDIA_WORKERS, else 3), sharing one
//              queue of (item, view) jobs and one server: agent-browser
//              sessions <MEDIA_SESSION>-1..N. 1 is the old single browser,
//              session MEDIA_SESSION itself
//   --recycle  close and reopen a worker's browser every K jobs (default 40;
//              0 never), so a long run never stalls in one browser
//   --bench    write each take's phase timings and the run's wall clock to
//              this JSON file and print the table (bench.mjs compares runs)
//   --same-stage, --no-same-stage, --fast-pump, --no-fast-pump
//              turn the adapter's sameStage or fastPump on or off for this
//              run (to compare takes with and without, before a room turns
//              one on; see the kit README, "Faster takes")
//   --frames   where the trailer's frames land: serve.mjs's --out (default:
//              asked of the server). They stay there: trailer/make.mjs --from
//              makes the trailer again from them, with no recording
//
// Each take loads the page fresh with ?media plus the adapter's query, on the
// fixed 60 Hz clock with a seeded RNG and a fresh save (init.js), so a
// re-shoot frames the same moment, whichever worker takes it.
// Two opt-ins per room (adapter.js) make takes faster:
//   sameStage: true (or { frames: n })  a still is staged once, in its first
//     view; each other view resizes the page, lays the HUD out, re-resolves
//     the camera hold and runs n real frames (default 4) before its shot. A
//     shot whose setup reads the view, or that sets `restage: true`, is
//     staged afresh per view as before (runner.js, MEDIA.reframe).
//   fastPump: true (or { real: n })  staging frames are pumped back to back
//     instead of at 60 Hz, with n real frames (default 3) after every layout
//     change and before the freeze (init.js, H.fast).
// Views (adapter.views): p portrait 402x874 @2, l landscape 874x402 @2 (both
// touch), d desktop 1440x900 @1. Every still is shot in all three, as
// <id>-p.jpg, <id>-l.jpg and <id>-d.jpg. A still may name fewer `views` only
// with `single: '<reason>'` (and the same reason under "Single-view shots" in
// docs/media/README.md); a still with one view is <id>.jpg. A clip is shot in
// its own `views`, portrait when it names none.
// Stills are JPEG q80 at CSS size (402 wide in portrait; 804 for `detail`),
// and a still's lens may differ per view (runner.js, M.lens). A clip is
// 30 fps from a screenshot every
// two simulation frames, H.264 by ffmpeg (540 wide portrait, 540 high
// landscape, 960 wide desktop), plus a poster JPEG at still size. The encode
// runs in a child process while the worker takes its next job.
// The browsers are agent-browser sessions (MEDIA_SESSION, default "media"),
// closed at the end unless MEDIA_KEEP is set.
import { readFileSync, writeFileSync, mkdirSync, rmSync, mkdtempSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile, spawn } from 'node:child_process';
import { tmpdir, availableParallelism } from 'node:os';
import { runPool } from './pool.mjs';
import { frameDir, trailerKit } from './trailer/jobs.mjs';
import { loadEdit } from './trailer/edit.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const URL0 = opt('url', 'http://127.0.0.1:5211').replace(/\/$/, '');
const OUT = resolve(opt('out', join(ROOT, 'docs/media')));
const EXTRA = opt('q', '');
const ONLY = opt('view', '').split(',').filter(Boolean);
const WORKERS = Math.max(1, Number(opt('workers', process.env.MEDIA_WORKERS || 3)) | 0);
const RECYCLE = Math.max(0, Number(opt('recycle', 40)) | 0);
const BENCH = opt('bench', '');
const FRAMES0 = opt('frames', '');
// the old waits (100 ms load polls, 250 ms status polls), for the bench only
const POLL = flag('poll');
// the opt-ins: the adapter's, unless the command line says otherwise
const ON_SAME = flag('same-stage'), OFF_SAME = flag('no-same-stage');
const ON_FAST = flag('fast-pump'), OFF_FAST = flag('no-fast-pump');
const SESSION = process.env.MEDIA_SESSION || 'media';
const FFMPEG = process.env.FFMPEG || 'ffmpeg';

const src = (f) => readFileSync(join(HERE, f), 'utf8');
/** read a page file in node with a stand-in window (top levels must not touch the page) */
const load = (code, name) => new Function('window', code + '\n;return ' + name + ';')({});
const has = (f) => existsSync(join(HERE, f));
const ADAPTER = load(src('adapter.js'), 'window.MEDIA_ADAPTER');
const SHOTS = has('shots.js') ? load(src('shots.js'), 'MEDIA_SHOTS') : [];
const CLIPS = has('clips.js') ? load((has('shots.js') ? src('shots.js') : '') + '\n' + src('clips.js'), 'MEDIA_CLIPS') : [];
const ALL = [...SHOTS.map((s) => ({ ...s, clip: false })), ...CLIPS.map((s) => ({ ...s, clip: true }))];
/** a still is shot in every view unless it names fewer; a clip in its own views, portrait by default */
const TAKES = ['p', 'l', 'd'];
const viewsOf = (s) => s.views || (s.clip ? ['p'] : TAKES);
/** a still that names fewer than the three views without saying why */
const unexplained = (s) => !s.clip && !TAKES.every((v) => viewsOf(s).includes(v)) && !(typeof s.single === 'string' && s.single.trim());
const TRAILER_NAMES = has('trailer/shots.js') ? [...src('trailer/shots.js').matchAll(/\bname:\s*'([\w-]+)'/g)].map((m) => m[1]) : [];
/** the trailer's edit (trailer/cuts.json), and what it is made of: landscape takes of its shots and cards */
const EDIT = TRAILER_NAMES.length && has('trailer/cuts.json') ? loadEdit(join(HERE, 'trailer')) : null;
const TAKEN = EDIT ? EDIT.takes : [];
if (args[0] === 'list' || !args.length) {
  for (const s of ALL) console.log(s.id.padEnd(40), viewsOf(s).join(','), s.clip ? s.secs + ' s' : s.single ? 'single: ' + s.single : unexplained(s) ? 'NEEDS single (names fewer views)' : '');
  for (const n of new Set([...TAKEN, ...TRAILER_NAMES])) console.log(('trailer/' + n).padEnd(40), 'l', TAKEN.includes(n) ? '' : 'not in the edit');
  process.exit(0);
}
const pick = ALL.filter((s) => args.some((a) => a === 'all' || a === s.id || (a === 'stills' && !s.clip) || (a === 'clips' && s.clip) || (a.endsWith('/') && s.id.startsWith(a))));
/** the whole trailer: record every take of the edit, then make it. `--view` without l leaves it out */
const MAKE = !!EDIT && (!ONLY.length || ONLY.includes('l')) && args.some((a) => a === 'all' || a === 'trailer' || a === 'trailer/');
const tpick = [...new Set([...TAKEN, ...TRAILER_NAMES])].filter((n) => (MAKE && TAKEN.includes(n)) || args.includes('trailer/' + n));
const unknown = EDIT ? EDIT.shots.filter((n) => !TRAILER_NAMES.includes(n)) : [];
if (tpick.length && unknown.length) { console.error(`trailer/cuts.json uses shots that trailer/shots.js does not name (as a plain name: '...'): ${unknown.join(', ')}`); process.exit(1); }
if (!pick.length && !tpick.length) { console.error('nothing matches', args.join(' ')); process.exit(1); }
const bad = pick.filter(unexplained);
if (bad.length) {
  console.error('these stills name fewer than three views without `single: \'<reason>\'`; drop their `views`, or give the reason:');
  for (const s of bad) console.error('  ' + s.id + '  views ' + viewsOf(s).join(','));
  process.exit(1);
}

const VIEW = { p: [402, 874, 2], l: [874, 402, 2], d: [1440, 900, 1], ...(ADAPTER.views || {}) };
const optIn = (on, off, v, key, d) => (off ? 0 : on || v ? Math.max(1, Number((v && v[key]) ?? d) | 0) : 0);
/** real frames a reframed view runs (0: sameStage off), and real frames after a layout change under fastPump (0: off) */
const SAME = optIn(ON_SAME, OFF_SAME, ADAPTER.sameStage, 'frames', 4);
const FAST = optIn(ON_FAST, OFF_FAST, ADAPTER.fastPump, 'real', 3);
const OPTS = JSON.stringify({ same: !!SAME, fast: !!FAST, real: FAST || 3 });
const wrap = (code, after = '') => '(() => {' + code + '\n' + after + '})();';
// under sameStage the shot lists run as a script named media-shots.js, so the
// runner can tell their reads of the window's size from the game's
const named = (code) => (SAME ? '(0, eval)(' + JSON.stringify(code + '\n//# sourceURL=media-shots.js') + ');' : code);
const INJECT = [
  wrap(src('runner.js')),
  src('adapter.js'),
  ...(ADAPTER.inject || []).map((x) => named(wrap(readFileSync(join(ROOT, x.file), 'utf8'), x.after || ''))),
  // one scope, so clips.js can use the helpers shots.js defines
  named(wrap((SHOTS.length ? src('shots.js') : 'const MEDIA_SHOTS = [];') + '\n' + (CLIPS.length ? src('clips.js') : 'const MEDIA_CLIPS = [];'),
    'MEDIA.shots = MEDIA_SHOTS; MEDIA.clips = MEDIA_CLIPS;')),
].join('\n');
const INIT = 'window.__MEDIA_OPTS = ' + JSON.stringify(ADAPTER.init || {}) + ';\n' + src('init.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now();
const secs = (ms) => +(ms / 1000).toFixed(2);
const bench = [];
let failed = 0;

// ---- clip encodes: child processes, a few at a time, off the workers' path
const encodes = [];
const ENC_MAX = Math.max(2, Math.min(6, Math.floor(availableParallelism() / 4)));
let encRunning = 0;
const encWait = [];
const ff = (a) => new Promise((ok, bad) => execFile(FFMPEG, ['-y', '-loglevel', 'error', ...a], (e) => (e ? bad(e) : ok())));
function encode(steps, tmp, done) {
  const p = (async () => {
    if (encRunning >= ENC_MAX) await new Promise((r) => encWait.push(r));
    encRunning++;
    try { for (const a of steps) await ff(a); done(); } catch (e) { console.error('FAILED encode', String(e).slice(0, 200)); failed++; } finally {
      encRunning--; const next = encWait.shift(); if (next) next();
      rmSync(tmp, { recursive: true, force: true });
    }
  })();
  encodes.push(p);
}

async function stage(P, item, v, B) {
  const [w, h, dpr] = VIEW[v];
  for (let attempt = 1; attempt <= 2; attempt++) {
    let t = Date.now();
    await P.viewport(w, h, dpr);
    const q = ['media', ADAPTER.query ? ADAPTER.query(item, v) : '', item.q || '', EXTRA].filter(Boolean).join('&');
    await P.open(URL0 + '/?' + q, { poll: POLL });
    B.load = secs(Date.now() - t); t = Date.now();
    await P.eval(INJECT);
    B.inject = secs(Date.now() - t); t = Date.now();
    let st = '';
    if (POLL) {
      await P.eval(`MEDIA.start(${JSON.stringify(item.id)}, ${JSON.stringify(v)}, ${OPTS})`);
      for (let i = 0; i < 1200; i++) {
        const [s, ph] = await P.eval('[MEDIA.status, MEDIA.phase]').catch(() => ['noload', '']);
        st = s;
        if (B.ready === undefined && ph !== 'boot') { B.ready = secs(Date.now() - t); t = Date.now(); }
        if (st === 'done' || st === 'error') break;
        await sleep(250);
      }
    } else {
      try {
        // the page's promises, awaited over CDP: no polling
        await P.eval(`MEDIA.start(${JSON.stringify(item.id)}, ${JSON.stringify(v)}, ${OPTS}), MEDIA.ready`, 300000);
        B.ready = secs(Date.now() - t); t = Date.now();
        st = await P.eval('MEDIA.done', 300000);
      } catch (e) {
        // the browser went away: up to the pool; anything else ends this attempt as the old polls did
        if (/connection closed|target crashed|Target closed/i.test(String(e))) throw e;
        st = String(e).slice(0, 120);
      }
    }
    B.stage = secs(Date.now() - t);
    if (st === 'done') return true;
    B.ready = undefined;
    console.error(`  ${item.id} ${v}: attempt ${attempt} ended '${st}' ${await P.eval('MEDIA.error').catch(() => '')}`);
    await sleep(5000);
  }
  return false;
}

const GONE = /connection closed|target crashed|Target closed/i;
/** a job: one take, or under sameStage a still's views (job.vs), staged once and reframed */
async function one(P, job, wk) {
  if (!job.vs) return take(P, job, job.v, wk, false);
  for (let i = 0; i < job.vs.length; i++) {
    if (await take(P, job, job.vs[i], wk, i > 0 && !job.restage)) continue;
    // the views after a failed one were never shot
    for (const v of job.vs.slice(i + 1)) { console.error('FAILED', job.item.id, v, '(not shot: an earlier view failed)'); failed++; }
    return;
  }
}

/** one take of job.item in view v; reframe: from the still staged by the take before (sameStage) */
async function take(P, job, v, wk, reframe) {
  const { item, views } = job;
  const [w, h, dpr] = VIEW[v];
  const name = item.id + (views.length > 1 ? '-' + v : '');
  const t0 = Date.now();
  const B = { id: item.id, v, w: wk.i, start: secs(t0 - T0) };
  const tag = WORKERS > 1 ? ` w${wk.i}` : '';
  mkdirSync(dirname(join(OUT, name)), { recursive: true });
  if (item.loading) {
    // the loading screen on a first visit: no service worker, no cache and a
    // slow line, so its stages show. item.loading: { selector, at (ms) }
    const L = item.loading;
    await P.viewport(w, h, dpr);
    await P.send('Network.enable');
    await P.send('Network.setBypassServiceWorker', { bypass: true });
    await P.send('Network.setCacheDisabled', { cacheDisabled: true });
    await P.send('Network.emulateNetworkConditions', { offline: false, latency: 60, downloadThroughput: 1.2e6, uploadThroughput: 1e5 });
    await P.send('Page.navigate', { url: URL0 + '/?' + (ADAPTER.query ? ADAPTER.query(item, v) : '') });
    for (let i = 0; i < 400; i++) { await sleep(100); if (await P.eval(`!!document.querySelector(${JSON.stringify(L.selector)}) && performance.now() > ${L.at ?? 9000}`).catch(() => false)) break; }
    writeFileSync(join(OUT, name + '.jpg'), await P.shot(w, h, 1 / dpr, 80));
    await P.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await P.send('Network.setCacheDisabled', { cacheDisabled: false });
    await P.send('Network.setBypassServiceWorker', { bypass: false });
    console.log(`${name}.jpg (loading) ${((Date.now() - t0) / 1000).toFixed(0)}s${tag}`);
    bench.push({ ...B, total: secs(Date.now() - t0) });
    return true;
  }
  let staged = false;
  if (reframe) {
    const t = Date.now();
    await P.eval('MEDIA.armResize()');
    await P.viewport(w, h, dpr);
    const r = await P.eval(`MEDIA.reframe(${JSON.stringify(v)}, ${w}, ${h}, ${SAME})`, 60000).catch((e) => {
      if (GONE.test(String(e))) throw e;
      return 'restage: ' + String(e).slice(0, 120);
    });
    if (r === 'done') { staged = true; B.same = true; B.reframe = secs(Date.now() - t); } else {
      // its setup depends on the view: this view and the rest are staged afresh
      job.restage = r;
      console.log(`  ${item.id}: staged per view (${String(r).replace(/^restage: /, '')})`);
    }
  }
  if (!staged && !(await stage(P, item, v, B))) { console.error('FAILED', name); failed++; return false; }
  const [notes, frames0] = await P.eval("[MEDIA.notes.join('; '), window.__media.frame]");
  B.frames = frames0;
  if (!item.clip) {
    const t = Date.now();
    const scale = item.detail ? 1 : 1 / dpr;
    writeFileSync(join(OUT, name + '.jpg'), await P.shot(w, h, scale, 80));
    B.shot = secs(Date.now() - t);
    B.total = secs(Date.now() - t0);
    bench.push(B);
    console.log(`${name}.jpg ${((Date.now() - t0) / 1000).toFixed(0)}s${tag}${B.same ? ' (same stage)' : ''}${notes ? '  [' + notes + ']' : ''}`);
    return true;
  }
  // a clip: step two simulation frames per video frame (30 fps of 60 Hz game time)
  const t = Date.now();
  const tmp = mkdtempSync(join(tmpdir(), 'media-clip-'));
  const len = Math.min(10, item.secs || 8);
  const frames = Math.round(len * 30);
  await P.eval('MEDIA.act()');
  for (let f = 0; f < frames; f++) {
    await P.eval('MEDIA.step(2)');
    writeFileSync(join(tmp, String(f).padStart(4, '0') + '.jpg'), await P.shot(w, h, dpr === 1 ? 1 : 0.75, 90));
  }
  B.record = secs(Date.now() - t);
  B.total = secs(Date.now() - t0);
  bench.push(B);
  const vf = v === 'd' ? 'scale=960:-2' : w > h ? 'scale=-2:540' : 'scale=540:-2';
  const pf = Math.min(frames - 1, Math.round(frames * (item.poster ?? 0.5)));
  const pv = v === 'd' ? 'scale=960:-2' : `scale=${w}:-2`;
  const rec = ((Date.now() - t0) / 1000).toFixed(0);
  encode([
    ['-framerate', '30', '-i', join(tmp, '%04d.jpg'), '-vf', vf + ',format=yuv420p',
      '-c:v', 'libx264', '-preset', 'veryslow', '-crf', String(item.crf || 35), '-r', '30', '-movflags', '+faststart', '-an', join(OUT, name + '.mp4')],
    ['-i', join(tmp, String(pf).padStart(4, '0') + '.jpg'), '-vf', pv, '-q:v', '5', join(OUT, name + '.jpg')],
  ], tmp, () => console.log(`${name}.mp4 ${frames} frames ${rec}s${tag}${notes ? '  [' + notes + ']' : ''}`));
  return true;
}

// ---- the jobs: every (item, view), then the trailer's takes, landscape
const jobs = [];
for (const item of pick) {
  const views = viewsOf(item);
  const vs = views.filter((v) => !ONLY.length || ONLY.includes(v));
  // sameStage: a still's views are one job, staged once (a shot with `restage: true` keeps one job a view)
  if (SAME && !item.clip && !item.loading && !item.restage && vs.length > 1) jobs.push({ item, v: vs[0], vs, views });
  else for (const v of vs) jobs.push({ item, v, views });
}
let trailer = null, FRAMES = '';
const recorded = new Set();
if (tpick.length) {
  FRAMES = FRAMES0 ? resolve(FRAMES0) : await frameDir(URL0);
  trailer = trailerKit({ kit: HERE, root: ROOT, url: URL0, frames: FRAMES, adapter: ADAPTER, cardFrames: Number(process.env.CARD_FRAMES) || EDIT?.cardFrames || 150 });
  // the card first: a screenshot per frame, the longest job of all
  const isCard = (n) => !!EDIT && EDIT.cards.includes(n);
  for (const name of [...tpick].sort((x, y) => isCard(y) - isCard(x))) jobs.push({ trailer: true, name, asp: 'l' });
}
// with a pool, the long jobs (trailer shots, then clips) go first, so the run never ends waiting on one
if (WORKERS > 1) jobs.sort((a, b) => (b.trailer ? 2 : b.item.clip ? 1 : 0) - (a.trailer ? 2 : a.item.clip ? 1 : 0));

failed += await runPool({
  jobs, n: WORKERS, session: SESSION, init: INIT, recycle: RECYCLE,
  label: (j) => (j.trailer ? `trailer/${j.name}-${j.asp}` : `${j.item.id} ${(j.vs || [j.v]).join(',')}`),
  async work(P, job, wk) {
    if (!job.trailer) return one(P, job, wk);
    const t0 = Date.now();
    const line = await trailer.work(P, job);
    recorded.add(job.name);
    bench.push({ id: 'trailer/' + job.name, v: job.asp, w: wk.i, start: secs(t0 - T0), record: secs(Date.now() - t0), total: secs(Date.now() - t0) });
    console.log(line + ` ${((Date.now() - t0) / 1000).toFixed(0)}s` + (WORKERS > 1 ? ` w${wk.i}` : ''));
  },
});
const shotWall = Date.now() - T0;
await Promise.all(encodes);
const missed = tpick.filter((n) => !recorded.has(n));
const again = `node tools/media/trailer/make.mjs --from ${FRAMES}`;
if (MAKE && missed.length) console.error(`trailer not made: ${missed.join(', ')} failed. Shoot ${missed.map((n) => 'trailer/' + n).join(' ')}, then ${again}`);
else if (MAKE) {
  // the pool's browsers are closed by now; make.mjs opens one of its own for the score. It leaves the
  // trailer in <out>/trailer alone unless its review passes
  try { await new Promise((ok, no) => spawn(process.execPath, [join(HERE, 'trailer/make.mjs'), '--from', FRAMES, '--out', join(OUT, 'trailer')], { cwd: ROOT, stdio: 'inherit' }).on('close', (code) => (code ? no(code) : ok()))); } catch (code) { console.error('FAILED trailer/make.mjs, exit', code); failed++; }
} else if (tpick.length) console.log(`recorded to ${FRAMES}; to make the trailer: ${again}`);
const wall = Date.now() - T0;
if (BENCH) {
  const { table } = await import('./bench.mjs');
  const run = { name: BENCH, workers: WORKERS, poll: POLL, sameStage: SAME, fastPump: FAST, url: URL0, takes: bench, shootWall: secs(shotWall), wall: secs(wall), failed, at: new Date().toISOString() };
  mkdirSync(dirname(resolve(BENCH)), { recursive: true });
  writeFileSync(resolve(BENCH), JSON.stringify(run, null, 1));
  console.log(table([run]));
}
const opts = [SAME && 'same stage', FAST && 'fast pump'].filter(Boolean).join(', ');
console.log(`${jobs.length} jobs, ${WORKERS} worker${WORKERS > 1 ? 's' : ''}${opts ? ', ' + opts : ''}, ${(wall / 1000).toFixed(1)} s${failed ? `, ${failed} failed` : ''}`);
process.exit(failed ? 1 : 0);
