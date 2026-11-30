#!/usr/bin/env node
// Renders the trailer soundtracks offline from the game's own audio code
// (trailer/audio.ts): starts a Vite dev server for trailer/audio.html,
// renders each edit of trailer/cuts.json in an agent-browser session, and the
// page posts a WAV to serve.mjs, which must be running (its --out folder is
// where trailer-<edit>.wav lands, beside the frames).
//
//   node tools/media/trailer/render.mjs [30 15]
//   env: MEDIA_URL (serve.mjs, default http://127.0.0.1:5211),
//        AUDIO_PORT (default 5232), MEDIA_SESSION (default "media")
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const PORT = process.env.AUDIO_PORT ?? '5232';
const POST = (process.env.MEDIA_URL ?? 'http://127.0.0.1:5211') + '/__media/file?name=';
const env = { ...process.env, AGENT_BROWSER_SESSION: process.env.MEDIA_SESSION || 'media' };
delete env.AGENT_BROWSER_INIT_SCRIPTS;
const cuts = JSON.parse(readFileSync(join(HERE, 'cuts.json'), 'utf8'));
const edits = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(cuts.edits);
const ab = (...a) => execFileSync('agent-browser', a, { encoding: 'utf8', env }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--config', join(HERE, 'vite.audio.config.ts'), '--port', PORT, '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
let failed = 0;
try {
  await sleep(2500);
  for (let i = 0; ; i++) {
    try { ab('open', `http://127.0.0.1:${PORT}/tools/media/trailer/audio.html`); break; } catch (e) { if (i > 10) throw e; await sleep(1500); }
  }
  for (let i = 0; i < 60; i++) { if (ab('eval', 'typeof renderEdit').includes('function')) break; await sleep(500); }
  for (const id of edits) {
    ab('eval', `window.__r = null; renderEdit(${JSON.stringify(id)}, ${JSON.stringify(POST + 'trailer-' + id + '.wav')}).then((r) => { window.__r = r; }, (e) => { window.__r = 'error: ' + (e && e.stack || e); }); 1`);
    let r = 'null';
    for (let i = 0; i < 240 && (r === 'null' || r === ''); i++) { await sleep(1000); r = ab('eval', 'window.__r'); }
    if (/error/.test(r)) failed++;
    console.log(`trailer-${id}.wav: ${r}`);
  }
} finally {
  try { ab('close'); } catch { /* already closed */ }
  vite.kill();
}
process.exit(failed ? 1 : 0);
