#!/usr/bin/env node
// Records trailer shots (tools/media/trailer/shots.js) and the title card
// from a production build served by tools/media/serve.mjs, which stores the
// frames. Each shot gets a fresh page (fresh save, fixed clock) and lands in
// <frames>/<shot>-l (landscape, 1920x1080 canvas) or <shot>-p (portrait,
// 1080x1920) as numbered JPEGs. The card lands in <frames>/card-l or card-p
// as numbered PNG screenshots, since its logo is page markup.
//
//   node tools/media/trailer/shoot.mjs l|p|lp [--url http://127.0.0.1:5211] [--frames <dir>]
//     [--workers N] <shot>... | all | card
//
// `lp` records both aspects. `all` is every shot without the card; name
// `card` beside it for the card. --frames defaults to serve.mjs's --out
// (asked of the server). --workers N records N jobs at once, each in its own
// agent-browser session (<MEDIA_SESSION>-1..N; default 1, the session
// MEDIA_SESSION itself), all closed at the end unless MEDIA_KEEP is set.
// `shoot.mjs trailer` (the stills' shooter) records the whole trailer in its
// pool, renders the soundtrack and cuts it.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runPool } from '../pool.mjs';
import { frameDir, trailerKit } from './jobs.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT = resolve(HERE, '..'), ROOT = resolve(KIT, '../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const URL0 = opt('url', 'http://127.0.0.1:5211').replace(/\/$/, '');
const FRAMES0 = opt('frames', '');
const WORKERS = Math.max(1, Number(opt('workers', 1)) | 0);
const SESSION = process.env.MEDIA_SESSION || 'media';
const asp = args.shift();
const ASPECTS = asp === 'lp' || asp === 'l,p' ? ['l', 'p'] : [asp];
if (!['l', 'p'].includes(ASPECTS[0])) { console.error('usage: shoot.mjs l|p|lp [--workers N] <shot>... | all | card'); process.exit(1); }

const src = (f) => readFileSync(f, 'utf8');
const ADAPTER = new Function('window', src(join(KIT, 'adapter.js')) + '\n;return window.MEDIA_ADAPTER;')({});
const FRAMES = FRAMES0 ? resolve(FRAMES0) : await frameDir(URL0);
const T = trailerKit({ kit: KIT, root: ROOT, url: URL0, frames: FRAMES, adapter: ADAPTER });
const names = args.flatMap((a) => (a === 'all' ? T.names : [a]));
const INIT = 'window.__MEDIA_OPTS = ' + JSON.stringify(ADAPTER.init || {}) + ';\n' + src(join(KIT, 'init.js'));
const jobs = ASPECTS.flatMap((a) => names.map((name) => ({ name, asp: a })));

const failed = await runPool({
  jobs, n: WORKERS, session: SESSION, init: INIT,
  label: (j) => `${j.name}-${j.asp}`,
  async work(P, job) { console.log(await T.work(P, job)); },
});
process.exit(failed ? 1 : 0);
