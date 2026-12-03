#!/usr/bin/env node
// The media shoot's bench: how long each take spends in each phase, and the
// whole run's wall clock, so a change to the kit is measured, not guessed.
//
//   node tools/media/bench.mjs [--workers 1,4,8] [--name <prefix>] <shoot.mjs args>...
//       runs shoot.mjs once per worker count over the same selection, each
//       into <out>-w<N> with --bench <name>-w<N>.json, then prints the table
//   node tools/media/bench.mjs [--takes] <run.json>...
//       prints the table of runs already measured (--takes: every take too)
//
// Phases of a take (seconds): load (viewport, navigate, the load event),
// inject (runner, adapter, shot lists), ready (MEDIA.start until the game
// reports ready: its boot), stage (ready until staged and frozen), shot (the
// screenshot) or record (a clip's or trailer shot's frames). The table gives
// each phase's median and 90th percentile over the run's stills, the
// run's wall clock and takes a minute.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const PHASES = ['load', 'inject', 'ready', 'stage', 'shot', 'record', 'total'];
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
    rows.push([name + (r.poll ? ' (poll)' : ''), String(r.workers), String(r.takes.length), r.wall.toFixed(1), (r.takes.length / (r.wall / 60)).toFixed(1), ...cells]);
  }
  const w = head.map((_, i) => Math.max(...rows.map((x) => x[i].length)));
  const line = (x) => x.map((c, i) => c.padEnd(w[i])).join('  ');
  let s = rows.map(line).join('\n');
  if (takes) {
    for (const r of runs) {
      s += `\n\n${r.name}\n` + ['take', 'w', 'start', ...PHASES].join('\t');
      for (const t of r.takes) s += '\n' + [`${t.id} ${t.v}`, t.w, f(t.start), ...PHASES.map((p) => f(t[p]))].join('\t');
    }
  }
  return s;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (n, d) => { const i = args.indexOf('--' + n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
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
