#!/usr/bin/env node
// Records trailer shots (tools/media/trailer/shots.js) and the title card
// from a production build served by tools/media/serve.mjs, which stores the
// frames. Each shot gets a fresh page (fresh save, fixed clock) and lands in
// <frames>/<shot>-l (landscape, 1920x1080 canvas) or <shot>-p (portrait,
// 1080x1920) as numbered JPEGs. The card lands in <frames>/card-l or card-p
// as numbered PNG screenshots, since its logo is page markup.
//
//   node tools/media/trailer/shoot.mjs l|p [--url http://127.0.0.1:5211] [--frames <dir>] <shot>... | all | card
//
// --frames is needed for the card only (the shots go through serve.mjs, whose
// --out must be the same folder). One agent-browser session (MEDIA_SESSION,
// default "media"), closed at the end.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { browserUrl, connect } from '../cdp.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = resolve(HERE, '..'), ROOT = resolve(KIT, '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const URL0 = opt('url', 'http://127.0.0.1:5211').replace(/\/$/, '');
const FRAMES = resolve(opt('frames', 'tmp/media-frames'));
const SESSION = process.env.MEDIA_SESSION || 'media';
const asp = args.shift();
if (asp !== 'l' && asp !== 'p') { console.error('usage: shoot.mjs l|p <shot>... | all | card'); process.exit(1); }
const [W, Hh] = asp === 'p' ? [540, 960] : [960, 540];

const src = (f) => readFileSync(f, 'utf8');
const ADAPTER = new Function('window', src(join(KIT, 'adapter.js')) + '\n;return window.MEDIA_ADAPTER;')({});
const SHOTS = src(join(HERE, 'shots.js'));
const names = args.includes('all') ? [...SHOTS.matchAll(/\bname:\s*'([\w-]+)'/g)].map((m) => m[1]) : args;
const wrap = (code, after = '') => '(() => {' + code + '\n' + after + '})();';
const BASE = [wrap(src(join(KIT, 'runner.js'))), src(join(KIT, 'adapter.js')),
  ...(ADAPTER.inject || []).map((x) => wrap(src(join(ROOT, x.file)), x.after || '')), src(join(HERE, 'capture.js'))].join('\n');
const INIT = 'window.__MEDIA_OPTS = ' + JSON.stringify(ADAPTER.init || {}) + ';\n' + src(join(KIT, 'init.js'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const P = await connect(browserUrl(SESSION));
await P.initScript(INIT);
await P.viewport(W, Hh, 2);
const open = async (item) => {
  const q = ['media', ADAPTER.query ? ADAPTER.query(item, asp) : ''].filter(Boolean).join('&');
  await P.open(URL0 + '/?' + q);
};
const poll = async (expr, done, max = 2400, every = 250) => {
  let s = '';
  for (let i = 0; i < max; i++) { s = await P.eval(expr).catch(() => 'noload'); if (done.includes(s)) break; await sleep(every); }
  return s;
};
let failed = 0;
for (const name of names) {
  if (name === 'card') {
    const out = join(FRAMES, 'card-' + asp), n = Number(process.env.CARD_FRAMES || 150);
    mkdirSync(out, { recursive: true });
    await open({ card: true, trailer: true });
    await P.eval(BASE + '\n' + src(join(HERE, 'card.js')) + '\nCARD.setup(); 1');
    const s = await poll('CARD.status', ['ready', 'error']);
    if (s !== 'ready') { console.error('card:', s, await P.eval('CARD.error').catch(() => '')); failed++; continue; }
    for (let i = 0; i < n; i++) {
      await P.eval(`CARD.step(${i}); 1`);
      await poll('CARD.status', ['ready'], 200, 20);
      const r = await P.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      writeFileSync(join(out, String(i).padStart(5, '0') + '.png'), Buffer.from(r.data, 'base64'));
    }
    console.log(`card-${asp}: ${n} frames`);
    continue;
  }
  await open({ trailer: true, name });
  await P.eval(BASE + '\n' + SHOTS + `\nTRAILER.start(${JSON.stringify(name)})`);
  const s = await poll('TRAILER.status', ['done', 'error']);
  const info = await P.eval("TRAILER.error + ' ' + TRAILER.notes.join(' ; ')").catch(() => '');
  console.log(`${name}-${asp}: ${s} ${info}`);
  if (s !== 'done') failed++;
}
P.close();
if (!process.env.MEDIA_KEEP) {
  try { execFileSync('agent-browser', ['close'], { env: { ...process.env, AGENT_BROWSER_SESSION: SESSION }, stdio: 'ignore' }); } catch { /* closed */ }
}
process.exit(failed ? 1 : 0);
