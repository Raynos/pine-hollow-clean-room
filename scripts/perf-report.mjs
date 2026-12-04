// Prints scripts/perf.sh's rows as one table, marks the forest cameras over the budget, and fails any camera over the ceiling.
//   node scripts/perf-report.mjs table <rows.jsonl> [check=1]
//   node scripts/perf-report.mjs breakdown <camera> <tier> <json from __perf.breakdown()>
//   node scripts/perf-report.mjs compare <before.jsonl> <after.jsonl>
import { readFileSync } from 'node:fs';

/** The frame budget for a forest view, whole frame (main + shadow + post): the target. docs/PERF.md says why. */
export const BUDGET = { desktop: { tris: 1_800_000, calls: 450 }, phone: { tris: 1_000_000, calls: 300 } };
/** The guard: no camera may cost more than this, about 10% over the worst after lane T's cuts (first: 1.90 M / 339
 * desktop, 1.25 M / 300 phone). Over it, exit 1. */
export const CEILING = { desktop: { tris: 2_100_000, calls: 375 }, phone: { tris: 1_400_000, calls: 330 } };

const [mode, ...args] = process.argv.slice(2);
const k = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + ' M' : (n / 1e3).toFixed(0) + ' k');
const pad = (s, n) => String(s).padStart(n);
const rows = (f) => readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));

if (mode === 'table') {
  const list = rows(args[0]), check = args[1] !== '0';
  let over = 0;
  console.log('camera     tier     calls  (shad)      tris   (shadow)  cpu med  p95  fps*');
  for (const r of list) {
    if (r.error) { console.log(`${r.name.padEnd(10)} ${r.tier.padEnd(7)} error: ${r.error}`); over++; continue; }
    const b = BUDGET[r.tier], c = CEILING[r.tier];
    const high = r.forest && (r.tris > b.tris || r.calls > b.calls), bad = r.tris > c.tris || r.calls > c.calls;
    if (bad) over++;
    const fps = r.gapMed ? Math.round(1000 / r.gapMed) : 0;
    console.log(`${r.name.padEnd(10)} ${r.tier.padEnd(7)} ${pad(r.calls, 5)} ${pad('(' + r.shadowCalls + ')', 7)} ${pad(k(r.tris), 9)} ${pad('(' + k(r.shadowTris) + ')', 10)} ${pad(r.cpuMed.toFixed(1), 7)} ${pad(r.cpuP95.toFixed(1), 5)} ${pad(fps, 4)}${bad ? '  OVER CEILING' : high ? '  over budget' : ''}`);
  }
  console.log('cpu: ms of the frame callback (median, 95th pct); fps*: from rAF gaps, headless');
  console.log(`budget (forest cameras): desktop ${k(BUDGET.desktop.tris)} / ${BUDGET.desktop.calls} calls, phone ${k(BUDGET.phone.tris)} / ${BUDGET.phone.calls} calls`);
  console.log(`ceiling (every camera, fails): desktop ${k(CEILING.desktop.tris)} / ${CEILING.desktop.calls} calls, phone ${k(CEILING.phone.tris)} / ${CEILING.phone.calls} calls`);
  if (check && over) { console.log(`${over} camera(s) over the ceiling or failed`); process.exit(1); }
} else if (mode === 'breakdown') {
  const [name, tier, raw] = args;
  let o; try { o = JSON.parse(JSON.parse(raw)); } catch { console.log('breakdown failed: ' + raw); process.exit(0); }
  for (const ps of ['main', 'shadow']) {
    const p = o[ps];
    console.log(`\n== ${name} ${tier} ${ps}: ${k(p.tris)} in ${p.calls} calls, ${p.groups} groups`);
    for (const [c, t] of Object.entries(p.cats).sort((a, b) => b[1].tris - a[1].tris)) console.log(`  ${pad(k(t.tris), 8)} ${pad(t.calls, 5)}  ${c}`);
    console.log('\n    tris  calls  objs  drawn  tris/one cast  object|kind|material');
    for (const e of p.top) console.log(`${pad(k(e.tris), 8)} ${pad(e.calls, 6)} ${pad(e.n, 5)} ${pad(e.inst, 6)} ${pad(Math.round(e.idx), 9)} ${e.cast ? ' yes' : '  no'}  ${e.k}`);
  }
} else if (mode === 'compare') {
  const a = rows(args[0]), b = rows(args[1]);
  console.log('camera     tier    calls before>after      tris before>after   cpu med  before>after');
  for (const x of a) {
    const y = b.find((r) => r.name === x.name && r.tier === x.tier); if (!y || x.error || y.error) continue;
    console.log(`${x.name.padEnd(10)} ${x.tier.padEnd(7)} ${pad(x.calls, 5)} > ${pad(y.calls, 4)}   ${pad(k(x.tris), 9)} > ${pad(k(y.tris), 8)}   ${pad(x.cpuMed.toFixed(1), 5)} > ${pad(y.cpuMed.toFixed(1), 5)}`);
  }
}
