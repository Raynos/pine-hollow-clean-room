#!/usr/bin/env node
// Shoots the media library (docs/media): stills from tools/media/shots.js,
// frame-stepped clips from tools/media/clips.js, staged through the room's
// tools/media/adapter.js. See docs/media/README.md, "Re-shooting it".
//
//   node tools/media/shoot.mjs [--url http://127.0.0.1:5211] [--out docs/media] [--q k=v&..]
//     [--view p,l,d] <sel>...
//
//   <sel>    an id ("zone/market"), a prefix ("zone/", "clips/"), "stills",
//            "clips", "all", or "list" to print the ids and their views
//   --view   shoot only these views of the picked items (e.g. "--view d"),
//            so a long section can go in runs by view
//
// Each item loads the page fresh with ?media plus the adapter's query, on the
// fixed 60 Hz clock with a seeded RNG and a fresh save (init.js), so a
// re-shoot frames the same moment.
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
// landscape, 960 wide desktop), plus a poster JPEG at still size.
// The browser is the agent-browser session MEDIA_SESSION (default "media"),
// closed at the end unless MEDIA_KEEP is set.
import { readFileSync, writeFileSync, mkdirSync, rmSync, mkdtempSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { browserUrl, connect } from './cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const URL0 = opt('url', 'http://127.0.0.1:5211').replace(/\/$/, '');
const OUT = resolve(opt('out', join(ROOT, 'docs/media')));
const EXTRA = opt('q', '');
const ONLY = opt('view', '').split(',').filter(Boolean);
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
if (args[0] === 'list' || !args.length) {
  for (const s of ALL) console.log(s.id.padEnd(40), viewsOf(s).join(','), s.clip ? s.secs + ' s' : s.single ? 'single: ' + s.single : unexplained(s) ? 'NEEDS single (names fewer views)' : '');
  process.exit(0);
}
const pick = ALL.filter((s) => args.some((a) => a === 'all' || a === s.id || (a === 'stills' && !s.clip) || (a === 'clips' && s.clip) || (a.endsWith('/') && s.id.startsWith(a))));
if (!pick.length) { console.error('nothing matches', args.join(' ')); process.exit(1); }
const bad = pick.filter(unexplained);
if (bad.length) {
  console.error('these stills name fewer than three views without `single: \'<reason>\'`; drop their `views`, or give the reason:');
  for (const s of bad) console.error('  ' + s.id + '  views ' + viewsOf(s).join(','));
  process.exit(1);
}

const VIEW = { p: [402, 874, 2], l: [874, 402, 2], d: [1440, 900, 1], ...(ADAPTER.views || {}) };
const wrap = (code, after = '') => '(() => {' + code + '\n' + after + '})();';
const INJECT = [
  wrap(src('runner.js')),
  src('adapter.js'),
  ...(ADAPTER.inject || []).map((x) => wrap(readFileSync(join(ROOT, x.file), 'utf8'), x.after || '')),
  // one scope, so clips.js can use the helpers shots.js defines
  wrap((SHOTS.length ? src('shots.js') : 'const MEDIA_SHOTS = [];') + '\n' + (CLIPS.length ? src('clips.js') : 'const MEDIA_CLIPS = [];'),
    'MEDIA.shots = MEDIA_SHOTS; MEDIA.clips = MEDIA_CLIPS;'),
].join('\n');
const INIT = 'window.__MEDIA_OPTS = ' + JSON.stringify(ADAPTER.init || {}) + ';\n' + src('init.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let P = null;
async function attach() {
  if (P) P.close();
  P = await connect(browserUrl(SESSION));
  await P.initScript(INIT);
}
await attach();
let failed = 0;

async function stage(item, v) {
  const [w, h, dpr] = VIEW[v];
  for (let attempt = 1; attempt <= 2; attempt++) {
    await P.viewport(w, h, dpr);
    const q = ['media', ADAPTER.query ? ADAPTER.query(item, v) : '', item.q || '', EXTRA].filter(Boolean).join('&');
    await P.open(URL0 + '/?' + q);
    await P.eval(INJECT);
    await P.eval(`MEDIA.start(${JSON.stringify(item.id)}, ${JSON.stringify(v)})`);
    let st = '';
    for (let i = 0; i < 1200; i++) {
      st = await P.eval('MEDIA.status').catch(() => 'noload');
      if (st === 'done' || st === 'error') break;
      await sleep(250);
    }
    if (st === 'done') return true;
    console.error(`  ${item.id} ${v}: attempt ${attempt} ended '${st}' ${await P.eval('MEDIA.error').catch(() => '')}`);
    await sleep(5000);
  }
  return false;
}

for (const item of pick) {
  const views = viewsOf(item);
  for (const v of views) {
    if (ONLY.length && !ONLY.includes(v)) continue;
    // the browser can vanish under us (closed or crashed): attach again and retry the item once
    for (let tries = 1; ; tries++) {
      try { await one(item, v, views); break; } catch (e) {
        if (tries >= 2 || !/connection closed|Target closed|cannot open|No target|Session with given id not found/i.test(String(e))) { console.error('FAILED', item.id, v, String(e).slice(0, 200)); failed++; break; }
        console.error(`  ${item.id} ${v}: ${String(e).slice(0, 80)}; attaching again`);
        await sleep(3000); await attach();
      }
    }
  }
}

async function one(item, v, views) {
  const [w, h, dpr] = VIEW[v];
  const name = item.id + (views.length > 1 ? '-' + v : '');
  const t0 = Date.now();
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
    console.log(`${name}.jpg (loading) ${((Date.now() - t0) / 1000).toFixed(0)}s`);
    return;
  }
  if (!(await stage(item, v))) { console.error('FAILED', name); failed++; return; }
  const notes = await P.eval("MEDIA.notes.join('; ')");
  if (!item.clip) {
    const scale = item.detail ? 1 : 1 / dpr;
    writeFileSync(join(OUT, name + '.jpg'), await P.shot(w, h, scale, 80));
    console.log(`${name}.jpg ${((Date.now() - t0) / 1000).toFixed(0)}s${notes ? '  [' + notes + ']' : ''}`);
    return;
  }
  // a clip: step two simulation frames per video frame (30 fps of 60 Hz game time)
  const tmp = mkdtempSync(join(tmpdir(), 'media-clip-'));
  const secs = Math.min(10, item.secs || 8);
  const frames = Math.round(secs * 30);
  await P.eval('MEDIA.act()');
  for (let f = 0; f < frames; f++) {
    await P.eval('MEDIA.step(2)');
    writeFileSync(join(tmp, String(f).padStart(4, '0') + '.jpg'), await P.shot(w, h, dpr === 1 ? 1 : 0.75, 90));
  }
  const vf = v === 'd' ? 'scale=960:-2' : w > h ? 'scale=-2:540' : 'scale=540:-2';
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(tmp, '%04d.jpg'), '-vf', vf + ',format=yuv420p',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(item.crf || 28), '-r', '30', '-movflags', '+faststart', '-an', join(OUT, name + '.mp4')]);
  const pf = Math.min(frames - 1, Math.round(frames * (item.poster ?? 0.5)));
  const pv = v === 'd' ? 'scale=960:-2' : `scale=${w}:-2`;
  execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-i', join(tmp, String(pf).padStart(4, '0') + '.jpg'), '-vf', pv, '-q:v', '5', join(OUT, name + '.jpg')]);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`${name}.mp4 ${frames} frames ${((Date.now() - t0) / 1000).toFixed(0)}s${notes ? '  [' + notes + ']' : ''}`);
}
P.close();
if (!process.env.MEDIA_KEEP) {
  try { execFileSync('agent-browser', ['close'], { env: { ...process.env, AGENT_BROWSER_SESSION: SESSION }, stdio: 'ignore' }); } catch { /* closed */ }
}
process.exit(failed ? 1 : 0);
