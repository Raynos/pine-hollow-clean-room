#!/usr/bin/env node
// Checks a finished trailer against the machine half of the trailer bar
// (TRAILER-BAR.md) and draws what a reviewer needs to judge the other half.
//
//   node tools/media/trailer/review.mjs <trailer.mp4> --out <dir> [--card <s>]
//     [--len 30] [--min-mbps 7]
//
// --card is where the title card starts (seconds); the card may hold still,
// nothing before it may. Writes into <dir>:
//   report.json         every measure, and `fails` (empty means it passes)
//   sheet.jpg           a frame every quarter second, 8 across
//   shot-NN-<t>s.jpg    one strip per detected shot: first, middle, last frame
// Exits 1 when anything fails. It never judges taste: a pass here is the
// floor, the reviewer's read of the strips against the bar is the rest.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf('--' + n);
  if (i < 0) return d;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const OUT = resolve(opt('out', 'tmp/trailer-review'));
// read --card once: opt() removes the flag, so a second call would return the default (0) and
// mark every shot as the card, switching off the long-shot and freeze checks
const CARD_ARG = opt('card');
const CARD = CARD_ARG !== undefined ? Number(CARD_ARG) : null;
const WANT = Number(opt('len', 30));
const MIN_MBPS = Number(opt('min-mbps', 7));
// --cuts 2,4,6.0,...: the edit's own cut times (cut.mjs prints them). Scene detection misses cuts
// between shots of one palette (an arena, a yard) and so merges them into one long shot; given the
// list, the shots are its cuts plus any detected cut more than 0.1 s from one (a flash, a glitch).
const KNOWN = (opt('cuts') || '').split(',').filter(Boolean).map(Number).filter((t) => t > 0.05);
const FILE = args[0];
if (!FILE) {
  console.error('usage: review.mjs <trailer.mp4> --out <dir> [--card <s>] [--cuts <t,t,...>] [--len 30] [--min-mbps 7]');
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const ff = (a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
const log = (a) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 }).stderr;
const fails = [];
const r = { file: resolve(FILE) };

// --- format ----------------------------------------------------------------
const pj = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', FILE], { encoding: 'utf8' }));
const v = pj.streams.find((s) => s.codec_type === 'video');
const a = pj.streams.find((s) => s.codec_type === 'audio');
const [fn, fd] = v.r_frame_rate.split('/').map(Number);
r.format = {
  size: `${v.width}x${v.height}`, fps: fn / fd, pix: v.pix_fmt, profile: v.profile,
  secs: Number(pj.format.duration), mb: statSync(FILE).size / 1e6, videoMbps: Number(v.bit_rate) / 1e6,
  audio: a ? `${a.codec_name} ${a.sample_rate} Hz ${a.channels} ch` : 'none',
};
const F = r.format;
if (F.size !== '1920x1080') fails.push(`size ${F.size}, want 1920x1080`);
if (F.fps !== 30) fails.push(`fps ${F.fps}, want 30`);
if (F.pix !== 'yuv420p') fails.push(`pixel format ${F.pix}, want yuv420p`);
if (Math.abs(F.secs - WANT) > 0.1) fails.push(`length ${F.secs.toFixed(2)} s, want ${WANT}`);
if (F.videoMbps < MIN_MBPS) fails.push(`video ${F.videoMbps.toFixed(1)} Mbps, want >= ${MIN_MBPS} (blocking on busy shots)`);
if (!a) fails.push('no sound');

// --- picture: black, flat, frozen, cuts ------------------------------------
const dur = F.secs;
const stats = log(['-i', FILE, '-an', '-vf', 'signalstats,metadata=print', '-f', 'null', '-']);
const byT = new Map();
let cur = null;
for (const line of stats.split('\n')) {
  let m = line.match(/pts_time:([\d.]+)/);
  if (m) {
    const t = Number(m[1]);
    if (!byT.has(t)) byT.set(t, { t });
    cur = byT.get(t);
    continue;
  }
  m = line.match(/signalstats\.(YAVG|YLOW|YHIGH|YDIF)=([\d.]+)/);
  if (m && cur) cur[m[1]] = Number(m[2]);
}
// YLOW/YHIGH are the 10th and 90th percentiles: a frame's spread without its outliers
const frames = [...byT.values()].sort((x, y) => x.t - y.t).map((x) => ({ t: x.t, YAVG: x.YAVG, YMIN: x.YLOW, YMAX: x.YHIGH, YDIF: x.YDIF }));
const f0 = frames[0] || {};
r.firstFrame = { yavg: f0.YAVG, range: f0.YMAX - f0.YMIN };
if (!(f0.YAVG > 45 && f0.YMAX - f0.YMIN > 50)) fails.push(`frame 0 is dark or flat (YAVG ${f0.YAVG}, range ${f0.YMAX - f0.YMIN}): it is the cover`);
const flat = frames.filter((x) => x.YMAX - x.YMIN < 18 || x.YAVG < 22 || x.YAVG > 225);
r.flatFrames = flat.map((x) => +x.t.toFixed(2));
if (flat.length) fails.push(`${flat.length} black, white or flat frames, first at ${flat[0].t.toFixed(2)} s`);

// A repeated frame barely differs from the one before it, while both its neighbours move. A few are
// chance; one in six is an encode that dropped frames (cut.mjs, the concat list's framerate).
const moving = frames.filter((x) => CARD === null || x.t < CARD);
const repeats = moving.filter((x, i) => i > 1 && i < moving.length - 1 && x.YDIF < 0.35 * Math.min(moving[i - 1].YDIF, moving[i + 1].YDIF));
r.repeatedFrames = repeats.length;
if (repeats.length > 0.05 * moving.length) fails.push(`${repeats.length} of ${moving.length} frames repeat the one before (the picture hitches)`);

const fz = log(['-i', FILE, '-an', '-vf', 'freezedetect=n=0.002:d=0.5', '-f', 'null', '-']);
const starts = [...fz.matchAll(/freeze_start: ([\d.]+)/g)].map((m) => Number(m[1]));
const ends = [...fz.matchAll(/freeze_end: ([\d.]+)/g)].map((m) => Number(m[1]));
r.freezes = starts.map((s, i) => [+s.toFixed(2), +(ends[i] ?? dur).toFixed(2)]);
for (const [s, e] of r.freezes) if (CARD === null || s < CARD - 0.05) fails.push(`picture holds still ${s}-${e} s (dead air)`);

const sc = log(['-i', FILE, '-an', '-vf', "select='gt(scene,0.28)',showinfo", '-f', 'null', '-']);
const cuts = [...sc.matchAll(/pts_time:([\d.]+)/g)].map((m) => Number(m[1])).filter((t) => t > 0.05);
// the card's start is a known cut too, even when its backdrop looks like the shot before it
const known = [...KNOWN, ...(CARD !== null && CARD < dur && KNOWN.every((k) => Math.abs(k - CARD) > 0.1) ? [CARD] : [])];
const extra = cuts.filter((t) => known.every((k) => Math.abs(k - t) > 0.1));
const edges = [0, ...[...known, ...extra].sort((x, y) => x - y), dur];
r.shots = edges.slice(0, -1).map((s, i) => ({ at: +s.toFixed(2), secs: +(edges[i + 1] - s).toFixed(2) }));
for (const s of r.shots) {
  const isCard = CARD !== null && s.at >= CARD - 0.1;
  if (s.secs < 0.4) fails.push(`shot at ${s.at} s lasts ${s.secs} s (a flash cut, a white flash, or a glitch: look at its strip)`);
  if (!isCard && s.secs > 4.2) fails.push(`shot at ${s.at} s lasts ${s.secs} s (over 4.2 s drags in a 30 s cut)`);
}

// --- sound -------------------------------------------------------------------
if (a) {
  const eb = log(['-i', FILE, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const I = Number([...eb.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()?.[1]);
  const TP = Number([...eb.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].pop()?.[1]);
  r.sound = { lufs: I, truePeak: TP };
  if (!(I > -15.5 && I < -12.5)) fails.push(`loudness ${I} LUFS, want -14 +/- 1.5`);
  if (!(TP <= -1)) fails.push(`true peak ${TP} dBTP, want <= -1`);
  const sil = log(['-i', FILE, '-vn', '-af', 'silencedetect=n=-45dB:d=0.4', '-f', 'null', '-']);
  r.silences = [...sil.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +Number(m[1]).toFixed(2)).filter((t) => t < dur - 0.6);
  for (const t of r.silences) fails.push(`sound drops out at ${t} s`);
}

// --- what the reviewer looks at --------------------------------------------
const tmp = join(OUT, '_f');
mkdirSync(tmp);
ff(['-i', FILE, '-vf', 'fps=4,scale=320:-1,tile=8x' + Math.ceil((dur * 4) / 8), '-frames:v', '1', '-q:v', '3', join(OUT, 'sheet.jpg')]);
r.shots.forEach((s, i) => {
  const ts = [s.at + 0.04, s.at + s.secs / 2, s.at + Math.max(0.04, s.secs - 0.08)];
  ts.forEach((t, k) => ff(['-ss', t.toFixed(3), '-i', FILE, '-frames:v', '1', '-vf', 'scale=640:-1', '-q:v', '3', join(tmp, `${i}-${k}.jpg`)]));
  const name = `shot-${String(i).padStart(2, '0')}-${s.at.toFixed(1)}s.jpg`;
  ff(['-i', join(tmp, `${i}-0.jpg`), '-i', join(tmp, `${i}-1.jpg`), '-i', join(tmp, `${i}-2.jpg`), '-filter_complex', 'hstack=inputs=3', '-q:v', '3', join(OUT, name)]);
});
rmSync(tmp, { recursive: true, force: true });

r.fails = fails;
writeFileSync(join(OUT, 'report.json'), JSON.stringify(r, null, 2));
console.log(`${FILE}: ${F.size} ${F.fps} fps ${F.secs.toFixed(2)} s ${F.mb.toFixed(1)} MB ${F.videoMbps.toFixed(1)} Mbps; ${r.shots.length} shots; ${r.sound ? r.sound.lufs + ' LUFS' : 'silent'}`);
console.log(`strips: ${readdirSync(OUT).filter((f) => f.startsWith('shot-')).length} in ${OUT}`);
if (fails.length) {
  console.log('FAIL:\n  ' + fails.join('\n  '));
  process.exit(1);
}
console.log('machine checks pass; now read the strips against TRAILER-BAR.md');
