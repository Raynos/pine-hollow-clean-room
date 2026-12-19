#!/usr/bin/env node
// Gives a polished trailer its quiet and loud passages. polish.mjs ends in a
// loudness pass that evens the sound out; this rides the level over the
// finished file (video copied, sound re-encoded), then sets the loudness with
// one fixed gain, so the shape stays.
//
//   node tools/media/trailer/levels.mjs <in.mp4> --design <design.json> --out <out.mp4>
//
// design.json holds `levels`: [[seconds, dB], ...], straight lines between.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf('--' + n); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const design = opt('design'), out = opt('out'), [file] = args;
if (!file || !design || !out) { console.error('usage: levels.mjs <in.mp4> --design <design.json> --out <out.mp4>'); process.exit(2); }
const pts = JSON.parse(readFileSync(design, 'utf8')).levels;
// nested ifs: before each point's time, the line from the point before it
let db = String(pts.at(-1)[1]);
for (let i = pts.length - 1; i > 0; i--) {
  const [a, x] = pts[i - 1], [b, y] = pts[i];
  db = `if(lt(t,${b}),${x}+(${y - x})*(t-${a})/${b - a},${db})`;
}
const ride = `volume='pow(10,(${db})/20)':eval=frame`;
const loudness = (af) => {
  const e = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', `${af},ebur128`, '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  return { i: Number(e.match(/I:\s+(-?[\d.]+) LUFS\s+Threshold/)[1]), lra: Number(e.match(/LRA:\s+([\d.]+) LU\s+Threshold/)[1]) };
};
const limit = 'alimiter=limit=0.75:attack=2:release=80:level=false';
let gain = 0, at = loudness(ride);
for (let k = 0; k < 3; k++) { gain += -14 - at.i; at = loudness(`${ride},volume=${gain}dB,${limit}`); }
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-c:v', 'copy', '-af', `${ride},volume=${gain}dB,${limit}`, '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]);
console.log(`${out}: ${at.i} LUFS, range ${at.lra} LU, gain ${gain.toFixed(1)} dB`);
