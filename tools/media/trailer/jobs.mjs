// Trailer shots as jobs for the browser pool (pool.mjs): used by
// trailer/shoot.mjs and by shoot.mjs (`trailer`, `trailer/<name>`, `all`).
//
// A job is { name, asp }: shot `name` of trailer/shots.js recorded in
// landscape (`l`, 1920x1080 canvas) or portrait (`p`, 1080x1920), or the
// title card (`card`, or `card-<variant>`, one of the adapter's
// trailer.cards). Each gets a fresh page (fresh save, fixed clock). A
// shot's frames go through serve.mjs to <frames>/<name>-<asp> as numbered
// JPEGs; the card's PNG screenshots are written here, to the same folder,
// so `frames` must be serve.mjs's --out (frameDir asks the server for it).
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const src = (f) => readFileSync(f, 'utf8');
const wrap = (code, after = '') => '(() => {' + code + '\n' + after + '})();';

/** serve.mjs's --out, where the frames land; `fallback` for an older server */
export async function frameDir(url, fallback = 'tmp/media-frames') {
  try {
    const r = await fetch(url + '/__media/out');
    if (r.ok) return resolve((await r.text()).trim());
  } catch { /* no server, or an old one */ }
  return resolve(fallback);
}

/** the trailer of the kit at `kit` (tools/media), or null when the room has no trailer/shots.js */
export function trailerKit({ kit, root, url, frames, adapter, cardFrames = Number(process.env.CARD_FRAMES || 150) }) {
  const here = join(kit, 'trailer');
  if (!existsSync(join(here, 'shots.js'))) return null;
  const SHOTS = src(join(here, 'shots.js'));
  const names = [...SHOTS.matchAll(/\bname:\s*'([\w-]+)'/g)].map((m) => m[1]);
  const BASE = [wrap(src(join(kit, 'runner.js'))), src(join(kit, 'adapter.js')),
    ...(adapter.inject || []).map((x) => wrap(src(join(root, x.file)), x.after || '')), src(join(here, 'capture.js'))].join('\n');
  const CARD = src(join(here, 'card.js'));
  const size = (asp) => (asp === 'p' ? [540, 960] : [960, 540]);
  const open = async (P, item, asp) => {
    const [w, h] = size(asp);
    await P.viewport(w, h, 2);
    const q = ['media', adapter.query ? adapter.query(item, asp) : ''].filter(Boolean).join('&');
    await P.open(url + '/?' + q);
  };

  /** record one job; resolves to its log line, throws when it fails */
  async function work(P, { name, asp }) {
    const cv = /^card-?(\w*)$/.exec(name);
    if (cv) {
      const out = join(frames, name + '-' + asp);
      rmSync(out, { recursive: true, force: true });
      mkdirSync(out, { recursive: true });
      await open(P, { card: true, trailer: true }, asp);
      await P.eval(BASE + '\n' + CARD + '\n1');
      const s = await P.eval(`CARD.setup(${JSON.stringify(cv[1])}).then(() => CARD.status)`, 300000);
      if (s !== 'ready') throw new Error(name + '-' + asp + ': ' + s + ' ' + (await P.eval('CARD.error').catch(() => '')));
      for (let i = 0; i < cardFrames; i++) {
        await P.eval(`CARD.step(${i})`, 30000);
        // lossless all the same; the fast encoder halves a 1920x1080 frame (95 s to 40 s a card)
        const r = await P.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false, optimizeForSpeed: true });
        writeFileSync(join(out, String(i).padStart(5, '0') + '.png'), Buffer.from(r.data, 'base64'));
      }
      return `${name}-${asp}: ${cardFrames} frames`;
    }
    await open(P, { trailer: true, name }, asp);
    await P.eval(BASE + '\n' + SHOTS + `\nTRAILER.start(${JSON.stringify(name)}); 1`);
    const s = await P.eval('TRAILER.done', 600000);
    const info = await P.eval("TRAILER.error + ' ' + TRAILER.notes.join(' ; ')").catch(() => '');
    if (s !== 'done') throw new Error(`${name}-${asp}: ${s} ${info}`);
    return `${name}-${asp}: ${s} ${info}`;
  }
  return { names, work };
}
