#!/usr/bin/env node
// The media shoot's bench: how long each take spends in each phase, and the
// whole run's wall clock, so a change to the kit is measured, not guessed.
//
//   node tools/media/bench.mjs [--workers 1,4,8] [--name <prefix>] <shoot.mjs args>...
//       runs shoot.mjs once per worker count over the same selection, each
//       into <out>-w<N> with --bench <name>-w<N>.json, then prints the table
//   node tools/media/bench.mjs [--takes] <run.json>...
//       prints the table of runs already measured (--takes: every take too)
//   node tools/media/bench.mjs --diff <ref dir> <dir>... [--top 8] [--over 8]
//       the take-match: every still JPEG in <dir> against the same take in
//       <ref dir>, by mean absolute pixel difference (0-255 over RGB): p50,
//       p90 and max, the takes over --over, and the --top worst. The game's
//       wall-clock motion (grass, water, a fight) moves between any two
//       runs, so judge against two runs of the same kit: a <dir> shot with
//       the change should sit within the spread of one shot without it.
//
// Phases of a take (seconds): load (viewport, navigate, the load event),
// inject (runner, adapter, shot lists), ready (MEDIA.start until the game
// reports ready: its boot), stage (ready until staged and frozen), reframe
// (sameStage: a view taken from the still staged before it, in place of load
// to stage), shot (the screenshot) or record (a clip's or trailer shot's
// frames). A run's name shows its opt-ins: [same N] (sameStage, N real
// frames a reframe) and [fast N] (fastPump, N real frames a layout). The table gives
// each phase's median and 90th percentile over the run's stills, the
// run's wall clock and takes a minute.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';

const PHASES = ['load', 'inject', 'ready', 'stage', 'reframe', 'shot', 'record', 'total'];
const q = (xs, p) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const f = (x) => (x === null || x === undefined ? '-' : x.toFixed(2));

/** the table of runs: one row per run, phase medians (p90) over its stills */
export function table(runs, { takes = false } = {}) {
  const rows = [];
  const head = ['run', 'N', 'takes', 'wall s', 'takes/min', ...PHASES.map((p) => p + ' p50/p90')];
  rows.push(head);
  for (const r of runs) {
    const stills = r.takes.filter((t) => t.shot !== undefined);
    const cells = PHASES.map((p) => {
      const xs = (p === 'record' ? r.takes : stills).map((t) => t[p]).filter((x) => typeof x === 'number');
      return xs.length ? `${f(q(xs, 0.5))}/${f(q(xs, 0.9))}` : '-';
    });
    const name = String(r.name).replace(/^.*\//, '').replace(/\.json$/, '');
    const opts = (r.poll ? ' (poll)' : '') + (r.sameStage ? ` [same ${r.sameStage}]` : '') + (r.fastPump ? ` [fast ${r.fastPump}]` : '');
    rows.push([name + opts, String(r.workers), String(r.takes.length), r.wall.toFixed(1), (r.takes.length / (r.wall / 60)).toFixed(1), ...cells]);
  }
  const w = head.map((_, i) => Math.max(...rows.map((x) => x[i].length)));
  const line = (x) => x.map((c, i) => c.padEnd(w[i])).join('  ');
  let s = rows.map(line).join('\n');
  if (takes) {
    for (const r of runs) {
      s += `\n\n${r.name}\n` + ['take', 'w', 'start', ...PHASES].join('\t');
      for (const t of r.takes) s += '\n' + [`${t.id} ${t.v}${t.same ? ' (same)' : ''}`, t.w, f(t.start), ...PHASES.map((p) => f(t[p]))].join('\t');
    }
  }
  return s;
}

/** every .jpg under dir, relative paths */
function jpegs(dir, sub = '') {
  const out = [];
  for (const e of readdirSync(join(dir, sub), { withFileTypes: true })) {
    const r = join(sub, e.name);
    if (e.isDirectory()) out.push(...jpegs(dir, r));
    else if (e.name.endsWith('.jpg')) out.push(r);
  }
  return out;
}
/** a JPEG's pixels as raw RGB through ffmpeg, and its size */
function rgb(file) {
  return new Promise((ok, bad) => execFile(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-i', file, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
    { encoding: 'buffer', maxBuffer: 1 << 28 }, (e, px) => {
      if (e) return bad(e);
      const p = spawnSync(process.env.FFPROBE || 'ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file], { encoding: 'utf8' });
      const [w, h] = p.stdout.trim().split(',').map(Number);
      ok({ w, h, px });
    }));
}
/** the take-match of dir against ref: per take, the mean absolute difference (0-255) and the share of pixels off by more than 24 */
export async function diff(ref, dir, { jobs = Math.min(16, availableParallelism()) } = {}) {
  const files = jpegs(ref);
  const rows = [];
  let next = 0;
  async function worker() {
    for (let i = next++; i < files.length; i = next++) {
      const f = files[i], b = join(dir, f);
      if (!existsSync(b)) { rows.push({ take: f, why: 'missing' }); continue; }
      const [x, y] = await Promise.all([rgb(join(ref, f)), rgb(b)]);
      if (x.w !== y.w || x.h !== y.h) { rows.push({ take: f, why: `size ${x.w}x${x.h} vs ${y.w}x${y.h}` }); continue; }
      let sum = 0, off = 0;
      const a = x.px, c = y.px;
      for (let k = 0; k < a.length; k += 3) {
        const d0 = Math.abs(a[k] - c[k]), d1 = Math.abs(a[k + 1] - c[k + 1]), d2 = Math.abs(a[k + 2] - c[k + 2]);
        sum += d0 + d1 + d2;
        if (d0 > 24 || d1 > 24 || d2 > 24) off++;
      }
      rows.push({ take: f, mad: sum / a.length, off: off / (a.length / 3) });
    }
  }
  await Promise.all(Array.from({ length: jobs }, worker));
  return rows.sort((p, r) => (r.mad ?? 1e9) - (p.mad ?? 1e9));
}
export function diffReport(ref, dir, rows, { top = 8, over = 8 } = {}) {
  const m = rows.filter((r) => r.mad !== undefined).map((r) => r.mad);
  const bad = rows.filter((r) => r.mad === undefined || r.mad > over);
  let s = `${relative(process.cwd(), dir) || dir} vs ${relative(process.cwd(), ref) || ref}: ${rows.length} takes, mad p50 ${f(q(m, 0.5))} p90 ${f(q(m, 0.9))} max ${f(q(m, 1))}; ${bad.length} over ${over}`;
  for (const r of bad) s += `\n  OVER ${r.take}: ${r.why || `mad ${r.mad.toFixed(2)}, ${(100 * r.off).toFixed(1)}% px off`}`;
  for (const r of rows.filter((x) => x.mad !== undefined && x.mad <= over).slice(0, top)) s += `\n  worst ${r.take}: mad ${r.mad.toFixed(2)}, ${(100 * r.off).toFixed(1)}% px off`;
  return s;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
  const di = args.indexOf('--diff');
  if (di >= 0) {
    args.splice(di, 1);
    const top = Number(opt('top', 8)), over = Number(opt('over', 8));
    const [ref, ...dirs] = args;
    if (!ref || !dirs.length) { console.error('bench.mjs --diff <ref dir> <dir>...'); process.exit(2); }
    let any = 0;
    for (const d of dirs) {
      const rows = await diff(resolve(ref), resolve(d));
      any += rows.filter((r) => r.mad === undefined || r.mad > over).length;
      console.log(diffReport(resolve(ref), resolve(d), rows, { top, over }));
    }
    process.exit(any ? 1 : 0);
  }
  const ti = args.indexOf('--takes');
  const takes = ti >= 0 && !!args.splice(ti, 1);
  if (args.length && args.every((a) => a.endsWith('.json'))) {
    console.log(table(args.map((a) => JSON.parse(readFileSync(a, 'utf8'))), { takes }));
    process.exit(0);
  }
  const counts = opt('workers', '1').split(',').map(Number);
  const name = opt('name', 'tmp/media-bench/run');
  const out = opt('out', 'tmp/media-bench/out');
  const runs = [];
  for (const n of counts) {
    const file = resolve(`${name}-w${n}.json`);
    const shoot = join(dirname(fileURLToPath(import.meta.url)), 'shoot.mjs');
    const r = spawnSync(process.execPath, [shoot, '--workers', String(n), '--bench', file, '--out', `${out}-w${n}`, ...args], { stdio: 'inherit' });
    if (r.status) console.error(`shoot.mjs with ${n} workers exited ${r.status}`);
    runs.push(JSON.parse(readFileSync(file, 'utf8')));
  }
  console.log('\n' + table(runs, { takes }));
}
