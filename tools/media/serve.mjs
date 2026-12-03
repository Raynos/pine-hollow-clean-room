#!/usr/bin/env node
// Serves a built site (a production `dist/`) for the media shoot, and takes
// the frames the page sends while a trailer shot is recorded
// (trailer/capture.js), so a frame never travels through the browser tool.
// Same origin as the game, so no CORS.
//
//   node tools/media/serve.mjs --dir <built site> [--out <frames dir>] [--port 5211] [--no-cache]
//
// Hashed build files under assets/ (Vite's name-<hash>.ext) are sent as
// immutable, so a reload takes them from the browser's cache (and V8's code
// cache) instead of fetching and compiling them again; the HTML and anything
// unhashed are no-store, so a new build is always picked up. --no-cache sends
// everything no-store (the old behaviour, for the bench).
//
//   GET  /__media/out                      the frames dir, as text (shoot.mjs reads it)
//   POST /__media/frame?shot=<name>&i=<n>  body: a JPEG, to <out>/<name>/<n, 5 digits>.jpg
//   POST /__media/clear?shot=<name>        empties <out>/<name>
//   POST /__media/file?name=<x.wav>        body: any file (the soundtrack), to <out>/<x.wav>
//   POST /__media/log                      body: text, appended to <out>/log.txt
import { createServer } from 'node:http';
import { appendFileSync, createReadStream, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const dir = resolve(opt('dir', 'dist'));
const out = resolve(opt('out', 'tmp/media-frames'));
const port = Number(opt('port', '5211'));
const noCache = args.includes('--no-cache');
/** a Vite-hashed file under assets/: name-<8+ chars of hash>.ext */
const hashed = (p) => !noCache && /^\/assets\/(.+\/)?[^/]+-[\w-]{8,}\.\w+$/.test(p);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary', '.ktx2': 'image/ktx2', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
};
const safe = (s) => String(s ?? '').replace(/[^a-z0-9_-]/gi, '_').slice(0, 64) || 'x';
const body = (req) => new Promise((ok, no) => { const c = []; req.on('data', (d) => c.push(d)); req.on('end', () => ok(Buffer.concat(c))); req.on('error', no); });

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/__media/out' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    return res.end(out);
  }
  if (url.pathname.startsWith('/__media/')) {
    const what = url.pathname.slice(9), shot = safe(url.searchParams.get('shot'));
    try {
      const b = await body(req);
      mkdirSync(out, { recursive: true });
      if (what === 'frame') {
        const d = join(out, shot); mkdirSync(d, { recursive: true });
        writeFileSync(join(d, String(Number(url.searchParams.get('i')) | 0).padStart(5, '0') + '.jpg'), b);
      } else if (what === 'clear') {
        rmSync(join(out, shot), { recursive: true, force: true }); mkdirSync(join(out, shot), { recursive: true });
      } else if (what === 'file') writeFileSync(join(out, safe(url.searchParams.get('name')).replace(/_(wav|json|png|jpg)$/, '.$1')), b);
      else if (what === 'log') appendFileSync(join(out, 'log.txt'), b.toString('utf8') + '\n');
      // the soundtrack page (trailer/audio.html) is served by a dev server on another port
      res.writeHead(204, { 'Access-Control-Allow-Origin': '*' }); return res.end();
    } catch (e) { res.writeHead(500); return res.end(String(e)); }
  }
  const p = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = join(dir, p);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': statSync(file).size,
    'Cache-Control': hashed(url.pathname) ? 'public, max-age=31536000, immutable' : 'no-store' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`serving ${dir} at http://127.0.0.1:${port}/, frames to ${out}${noCache ? ', no cache' : ''}`));
