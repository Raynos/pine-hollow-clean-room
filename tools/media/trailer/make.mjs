#!/usr/bin/env node
// Makes the finished trailer from its recorded frames: the score, the titles,
// the cut, the sound design, the levels, the machine review, the web copy and
// the loop. `shoot.mjs trailer` records the frames, then runs this; run it by
// hand to make the trailer again from frames already recorded.
//
//   node tools/media/trailer/make.mjs --from <frames dir> [--out docs/media/trailer]
//     [--edit trailer-30] [--score <wav>] [--work tmp/trailer-make] [--keep]
//   node tools/media/trailer/make.mjs --copies <master.mp4> [--out ...] [--edit ...]
//
//   --from   the frames: <shot>-l and <card>-l folders, one per take of the
//            edit. Only read: everything made goes to --work
//   --copies make only the web copy and the loop, from a master that is already
//            finished; the master and its poster are not touched
//   --out    where the finished files go, once the review is green
//   --edit   which edit of cuts.json (default: its only one)
//   --score  a WAV already rendered for this edit (default: render it now, in
//            a browser of its own; AUDIO_PORT is render.mjs's port)
//   --keep   leave all of --work behind; without it a green run leaves only
//            the review's strips, <work>/review
//
// It writes four files, <file> being the edit's name in cuts.json:
//   <file>.mp4         the master: 1080p, sound
//   <file>-poster.jpg  the master's poster (the edit's `poster` beat)
//   <file>-web.mp4     1080p, sound, small enough for a website
//   <file>-loop.mp4    720p, silent, the shots before the title card only
// The size caps are floors.json's (trailers.files, `maxMB`).
//
// Nothing in --out changes until the review passes and every file is under
// its cap. A red run exits 1 and leaves --work to look at.
//
// The sound design is the edit's `design` file (default design-30.json):
// polish.mjs and levels.mjs say what it holds. Read here: `lufs` (polish.mjs
// --lufs), `scoreTrim` (seconds cut off the front of the score, when its
// beats sound late) and `levels` (levels.mjs runs only when it is there).
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, symlinkSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { loadEdit } from './edit.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../../..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = (n) => { const i = args.indexOf('--' + n); if (i < 0) return false; args.splice(i, 1); return true; };
const KEEP = flag('keep');
const FROM = opt('from'), COPIES = opt('copies'), OUT = resolve(opt('out', join(ROOT, 'docs/media/trailer')));
const WORK = resolve(opt('work', join(ROOT, 'tmp/trailer-make')));
const SCORE = opt('score'), EDIT = opt('edit');
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const SESSION = process.env.MEDIA_SESSION || 'media';
const die = (msg) => { console.error(msg); process.exit(1); };
if (!FROM === !COPIES || args.length) die('usage: make.mjs --from <frames dir> | --copies <master.mp4> [--out <dir>] [--edit <id>] [--score <wav>] [--work <dir>] [--keep]');

const E = loadEdit(HERE, EDIT);
if (FROM && !existsSync(E.design)) die(`no sound design ${relative(ROOT, E.design)} (start from design.template.json)`);
const design = FROM ? JSON.parse(readFileSync(E.design, 'utf8')) : {};
const FILES = JSON.parse(readFileSync(join(HERE, '../floors.json'), 'utf8')).trailers?.files || {};
const cap = (name) => FILES[name]?.maxMB ?? die(`floors.json has no trailers.files entry with a maxMB for ${name}`);
const MASTER = E.file + '.mp4', POSTER = E.file + '-poster.jpg', WEB = E.file + '-web.mp4', LOOP = E.file + '-loop.mp4';
const CAPS = { [MASTER]: cap(MASTER), [WEB]: cap(WEB), [LOOP]: cap(LOOP) };
const from = FROM && resolve(FROM);
const gone = FROM ? E.takes.filter((t) => !existsSync(join(from, t + '-l'))) : [];
if (gone.length) die(`${from} has no frames for ${gone.join(', ')}: record them (shoot.mjs ${gone.map((t) => 'trailer/' + t).join(' ')})`);

// the work folder: the takes linked in, so nothing is ever written beside the recorded frames
const frames = join(WORK, 'frames'), done = join(WORK, 'done'), review = join(WORK, 'review');
for (const d of ['frames', 'cut', 'done', 'review']) rmSync(join(WORK, d), { recursive: true, force: true });
for (const d of [frames, done]) mkdirSync(d, { recursive: true });
if (FROM) for (const t of E.takes) symlinkSync(join(from, t + '-l'), join(frames, t + '-l'));

const times = [], T0 = Date.now();
const timed = (name, fn) => { const t = Date.now(); const r = fn(); times.push(`${name} ${((Date.now() - t) / 1000).toFixed(0)} s`); return r; };
/** run one of the trailer tools; a failure ends the run with nothing published */
const tool = (file, a, env = {}) => timed(file.replace('.mjs', ''), () => {
  console.log(`\n== ${file}`);
  try { execFileSync(process.execPath, [join(HERE, file), ...a], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } }); } catch {
    die(`\nFAILED ${file}. Nothing in ${relative(ROOT, OUT) || OUT} was changed; the work is in ${WORK}`);
  }
});
const ff = (a) => execFileSync(FFMPEG, ['-v', 'error', '-y', ...a], { stdio: 'inherit', cwd: WORK });
const mb = (f) => statSync(f).size / 1e6;

/** the two small copies of `master`, two-pass H.264 aimed just under their caps */
const copies = (master) => {
  const copy = (name, secs, frameCount, vf, au, auBits) => timed(name.match(/-(\w+)\.mp4$/)[1], () => {
    const out = join(done, name);
    for (let aim = 0.96; aim > 0.7; aim -= 0.06) {
      const rate = Math.floor((CAPS[name] * 1e6 * 8 * aim) / secs - auBits);
      const enc = ['-i', master, '-map', '0:v:0', ...(vf ? ['-vf', vf] : []), '-frames:v', String(frameCount), '-c:v', 'libx264', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
        '-b:v', String(rate), '-maxrate', String(Math.round(rate * 1.6)), '-bufsize', String(rate * 3), '-g', String(E.fps * 2), '-passlogfile', join(WORK, 'pass')];
      ff([...enc, '-pass', '1', '-an', '-f', 'null', '-']);
      ff([...enc, '-pass', '2', ...au, '-movflags', '+faststart', out]);
      if (mb(out) <= CAPS[name]) return;
    }
    die(`${name} will not fit in ${CAPS[name]} MB`);
  });
  console.log('\n== the web copy and the loop');
  copy(WEB, E.secs, E.total, '', ['-map', '0:a:0', '-c:a', 'copy'], 260e3);
  copy(LOOP, E.card, E.cardFrame, 'scale=1280:720:flags=lanczos', ['-an'], 0);
};
/** move the finished files into --out: all of them, or none */
const publish = (names) => {
  for (const n of names) if (CAPS[n] && mb(join(done, n)) > CAPS[n]) die(`${n}: ${mb(join(done, n)).toFixed(1)} MB, over ${CAPS[n]} MB (floors.json). Nothing was published; the work is in ${WORK}`);
  mkdirSync(OUT, { recursive: true });
  for (const n of names) copyFileSync(join(done, n), join(OUT, n + '.new'));
  for (const n of names) { renameSync(join(OUT, n + '.new'), join(OUT, n)); console.log(`${join(OUT, n)}  ${mb(join(OUT, n)).toFixed(1)} MB`); }
  if (!KEEP) for (const d of ['frames', 'cut', 'done', 'polished.mp4', 'score.wav', 'pass-0.log', 'pass-0.log.mbtree']) rmSync(join(WORK, d), { recursive: true, force: true });
};
if (COPIES) {
  copies(resolve(COPIES));
  publish([WEB, LOOP]);
  if (!KEEP) rmSync(WORK, { recursive: true, force: true });
  process.exit(0);
}

// 1. the score, rendered from the game's own audio. The page posts its WAV to a serve.mjs of its own
let wav = join(frames, `trailer-${E.id}.wav`);
if (SCORE) copyFileSync(resolve(SCORE), wav);
else {
  const port = await new Promise((ok) => { const s = createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); }); });
  const server = spawn(process.execPath, [join(HERE, '../serve.mjs'), '--dir', WORK, '--out', frames, '--port', String(port)], { stdio: 'ignore' });
  process.on('exit', () => server.kill());
  const url = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 50; i++) { if (await fetch(url + '/__media/out').then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 100)); }
  tool('render.mjs', [E.id], { MEDIA_URL: url, MEDIA_SESSION: SESSION + '-audio' });
  server.kill();
  if (!existsSync(wav)) die(`render.mjs left no ${wav}`);
}

// 2. the picture: titles, when the edit has them, then the cut and its poster
if (E.edit.titles?.length) tool('titles.mjs', [frames, E.id], { MEDIA_SESSION: SESSION + '-titles' });
tool('cut.mjs', [frames, join(WORK, 'cut'), E.id, '--aspect', 'l']);

// 3. the sound: the design layer and the master, then the quiet and loud passages
if (design.scoreTrim) {
  const t = join(WORK, 'score.wav');
  ff(['-ss', String(design.scoreTrim), '-i', wav, t]);
  wav = t;
}
const master = join(done, MASTER), polished = design.levels ? join(WORK, 'polished.mp4') : master;
tool('polish.mjs', ['--video', join(WORK, 'cut', MASTER), '--score', wav, '--design', E.design, '--out', polished, ...(design.lufs !== undefined ? ['--lufs', String(design.lufs)] : [])]);
if (design.levels) tool('levels.mjs', [polished, '--design', E.design, '--out', master]);
copyFileSync(join(WORK, 'cut', POSTER), join(done, POSTER));

// 4. the machine review, against the edit's own cuts
tool('review.mjs', [master, '--out', review, '--card', String(E.card), '--cuts', E.cuts.join(','), '--len', String(E.secs)]);

// 5. the two small copies, then publish
copies(master);
publish([MASTER, POSTER, WEB, LOOP]);
console.log(`trailer made in ${((Date.now() - T0) / 1000).toFixed(0)} s (${times.join(', ')}); read the strips in ${review} before you commit it`);
