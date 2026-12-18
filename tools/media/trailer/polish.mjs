#!/usr/bin/env node
// The trailer's last step: lays a sound-design layer (booms, risers,
// whooshes, hits, a closing sting) under the game's own score and masters
// the two together, keeping the cut's picture as it is (stream copy).
//
//   node tools/media/trailer/polish.mjs --video <cut.mp4> --score <trailer-<edit>.wav>
//     --design <design.json> --out <final.mp4> [--lufs -14]
//
// <cut.mp4> is cut.mjs's output (its sound is ignored). <score> is
// render.mjs's WAV for the same edit, the game's score and effect cues.
// design.json, all times in seconds on the trailer's clock:
//   {
//     "booms":    [[t, gain], ...],  sub drop and a noise crack, on big cuts
//     "risers":   [[t, secs], ...],  a rising tone and noise that ends at t
//     "whooshes": [t, ...],          short air, ending at t (a fast cut or move)
//     "hits":     [[t, gain], ...],  a short tight punch (an impact on a beat)
//     "sting":    t,                 the closing hit under the title card
//     "duck":     [[t0, t1, dB], ...] score lowered between t0 and t1
//   }
// The score never stops for the design: the layer sits under it. The
// master glues both with a compressor and a limiter, then sets loudness to
// --lufs (default -14, the web's norm) at -1.5 dBTP (the AAC encode overshoots
// loudnorm's target by about 0.4 dB: -1 measured -0.6; a cut full of sharp hits
// overshot -1.5 to -0.6, so a last limiter holds sample peaks at -2.5 dBFS), with a 0.25 s tail fade.
// Writes <out> (AAC 256k, 48 kHz, +faststart); the design layer's WAV goes to
// the OS temp folder, never beside <out>.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (n, d) => {
  const i = args.indexOf('--' + n);
  return i < 0 ? d : args[i + 1];
};
const VIDEO = opt('video'), SCORE = opt('score'), DESIGN = opt('design'), OUT = opt('out');
const LUFS = Number(opt('lufs', -14));
if (!VIDEO || !SCORE || !DESIGN || !OUT) {
  console.error('usage: polish.mjs --video <cut.mp4> --score <wav> --design <design.json> --out <final.mp4> [--lufs -14]');
  process.exit(1);
}
const ff = (a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', VIDEO], { encoding: 'utf8' });
const LEN = Number(probe.stdout.trim());
if (!(LEN > 0)) throw new Error('no duration for ' + VIDEO);
const d = JSON.parse(readFileSync(DESIGN, 'utf8'));

// --- the design layer ------------------------------------------------------
const src = [];
const at = (expr, start) => `${expr},adelay=${Math.max(0, Math.round(start * 1000))}:all=1`;
const boom = (t, g) => {
  const e = `${g}*(0.75*sin(2*PI*(36*t+110*(1-exp(-11*t))/11))*exp(-2.2*t)+0.4*(random(0)*2-1)*exp(-35*t))`;
  src.push(at(`aevalsrc=exprs='${e}|${e}':s=48000:d=2.2,lowpass=f=5000`, t));
};
for (const [t, g = 1] of d.booms || []) boom(t, g);
for (const [t, secs = 2] of d.risers || []) {
  const e = `0.2*pow(t/${secs},2.2)*sin(2*PI*(160*t+${(330 * 2) / secs}*t*t/2))`;
  src.push(at(`aevalsrc=exprs='${e}|${e}':s=48000:d=${secs}`, t - secs));
  src.push(at(`anoisesrc=d=${secs}:c=pink:a=0.45:r=48000,highpass=f=700,afade=t=in:d=${secs - 0.05}:curve=exp,afade=t=out:st=${secs - 0.05}:d=0.05,aformat=channel_layouts=stereo`, t - secs));
}
(d.whooshes || []).forEach((t, i) => {
  src.push(at(`anoisesrc=d=0.45:c=pink:a=0.32:r=48000:seed=${i + 7},highpass=f=350,lowpass=f=7000,afade=t=in:d=0.38:curve=exp,afade=t=out:st=0.38:d=0.07,aformat=channel_layouts=stereo`, t - 0.45));
});
for (const [t, g = 0.8] of d.hits || []) {
  const e = `${g}*(0.8*sin(2*PI*(60*t+90*(1-exp(-30*t))/30))*exp(-9*t)+0.5*(random(0)*2-1)*exp(-60*t))`;
  src.push(at(`aevalsrc=exprs='${e}|${e}':s=48000:d=0.6,lowpass=f=6000`, t));
}
if (d.sting !== undefined) {
  boom(d.sting, 1.1);
  const e = `0.12*(sin(2*PI*220*t)+0.6*sin(2*PI*330*t)+0.4*sin(2*PI*440*t))*exp(-1.1*t)`;
  src.push(at(`aevalsrc=exprs='${e}|${e}':s=48000:d=3.5`, d.sting));
}
const SCRATCH = mkdtempSync(join(tmpdir(), 'polish-'));
const design = join(SCRATCH, 'design.wav');
if (src.length) {
  const graph = src.map((s, i) => `${s}[s${i}]`).join(';');
  const mix = `${src.map((_, i) => `[s${i}]`).join('')}amix=inputs=${src.length}:normalize=0:duration=longest,apad=whole_dur=${LEN},atrim=end=${LEN}[f]`;
  ff(['-filter_complex', `${graph};${mix}`, '-map', '[f]', '-c:a', 'pcm_s24le', design]);
} else {
  ff(['-f', 'lavfi', '-i', `anullsrc=r=48000:cl=stereo`, '-t', String(LEN), '-c:a', 'pcm_s24le', design]);
}

// --- the master ------------------------------------------------------------
const duck = (d.duck || []).map(([a, b, db]) => `volume=enable='between(t,${a},${b})':volume=${db}dB`).join(',');
const score = `[0:a]aresample=48000,aformat=channel_layouts=stereo${duck ? ',' + duck : ''},apad=whole_dur=${LEN},atrim=end=${LEN}[sc]`;
const master = `[sc][1:a]amix=inputs=2:normalize=0:duration=first,acompressor=threshold=0.125:ratio=3:attack=8:release=160:makeup=1.4,alimiter=limit=0.8:level=false,loudnorm=I=${LUFS}:TP=-1.5:LRA=9,aresample=48000,alimiter=limit=0.75:attack=1:release=60:level=false,afade=t=out:st=${(LEN - 0.25).toFixed(3)}:d=0.25[a]`;
const audio = join(SCRATCH, 'audio.m4a');
ff(['-i', SCORE, '-i', design, '-filter_complex', `${score};${master}`, '-map', '[a]', '-t', String(LEN), '-c:a', 'aac', '-b:a', '256k', audio]);
ff(['-i', VIDEO, '-i', audio, '-map', '0:v', '-map', '1:a', '-c', 'copy', '-movflags', '+faststart', '-t', String(LEN), OUT]);
execFileSync('rm', ['-rf', SCRATCH]);
console.log(`${OUT}: ${LEN.toFixed(2)} s, design ${src.length} layers, master ${LUFS} LUFS`);
