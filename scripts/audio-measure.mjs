#!/usr/bin/env node
// Measure every procedural sound without listening to it.
//
//   node scripts/audio-measure.mjs <label> [only]
//
// Starts its own Vite server (first free port from 5620 up), opens src/audio/measure.html in a
// headless Chrome (the one agent-browser installs, driven directly over DevTools), renders each SFX id, music state, ambience
// bed and mix scenario offline through the real engine, and writes to docs/media/v2/audio/<label>/:
//   measure.json   every figure
//   table.md       the table (80 columns)
//   sheet-*.png    spectrogram sheets, one per group
// With a label other than "before", and docs/media/v2/audio/before/measure.json present, it also
// writes compare.md (before -> after for every sound).
// `only` limits the run to one group or to names containing it (for quick checks).
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import os from 'node:os';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
// --tables: rewrite the tables from an existing measure.json, without rendering
const tablesOnly = process.argv.includes('--tables');
const args = process.argv.slice(2).filter((a) => a !== '--tables');
const label = args[0] ?? 'scratch';
const only = args[1] ?? '';
const outDir = path.join(root, 'docs/media/v2/audio', label);
mkdirSync(outDir, { recursive: true });

const bindable = (port, host) => new Promise((done) => {
  const s = net.createServer();
  s.once('error', () => done(false));
  s.listen(port, host, () => s.close(() => done(true)));
});
const free = async (port) => (await bindable(port, '127.0.0.1')) && (await bindable(port, '::1'));

// ───────────────────────── a headless Chrome over the DevTools protocol ─────────────────────────
// The Chrome that agent-browser installs, started directly: one long evaluate per run, no daemon
// to time out while the page is busy rendering.
function findChrome() {
  if (process.env.PH_CHROME) return process.env.PH_CHROME;
  const base = path.join(os.homedir(), '.agent-browser/browsers');
  for (const d of existsSync(base) ? readdirSync(base).sort().reverse() : []) {
    const mac = path.join(base, d, 'Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (existsSync(mac)) return mac;
    const lin = path.join(base, d, 'chrome');
    if (existsSync(lin)) return lin;
  }
  throw new Error('no Chrome found: set PH_CHROME, or run agent-browser once to install one');
}

async function chrome() {
  const prof = mkdtempSync(path.join(os.tmpdir(), 'ph-audio-measure-'));
  const args = [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${prof}`, '--no-first-run',
    '--use-mock-keychain', '--password-store=basic', '--mute-audio',
    // the page must not be throttled as a background tab while it renders for minutes
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    'about:blank',
  ];
  const proc = spawn(findChrome(), args, { stdio: ['ignore', 'ignore', 'pipe'] });
  const wsUrl = await new Promise((done, fail) => {
    let buf = '';
    const t = setTimeout(() => fail(new Error('Chrome did not start')), 20e3);
    proc.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) { clearTimeout(t); done(m[1]); } });
  });
  const ws = new WebSocket(wsUrl);
  await new Promise((done) => ws.addEventListener('open', done, { once: true }));
  let id = 0;
  const wait = new Map();
  const listeners = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)) { const w = wait.get(m.id); wait.delete(m.id); if (m.error) w.fail(new Error(m.error.message)); else w.done(m.result); }
    else for (const l of listeners) l(m);
  });
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => { const i = ++id; wait.set(i, { done, fail }); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  await send('Runtime.enable', {}, sessionId);
  await send('Page.enable', {}, sessionId);
  await send('Inspector.enable', {}, sessionId);
  listeners.push((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.consoleAPICalled') {
      const text = m.params.args.map((x) => x.value ?? x.description ?? '').join(' ');
      if (text.startsWith('[measure]')) process.stdout.write(`\r  ${text.slice(10)}                    `);
      else if (m.params.type === 'error' || m.params.type === 'warning') console.log(`\n  page ${m.params.type}: ${text}`);
    }
    if (m.method === 'Inspector.targetCrashed' || m.method === 'Target.detachedFromTarget') {
      for (const w of wait.values()) w.fail(new Error('the page crashed (renderer gone)'));
      wait.clear();
    }
    if (m.method === 'Runtime.exceptionThrown') console.log('\n  page exception:', m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text);
  });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const goto = async (url) => {
    const loaded = new Promise((done) => listeners.push((m) => { if (m.method === 'Page.loadEventFired' && m.sessionId === sessionId) done(); }));
    await send('Page.navigate', { url }, sessionId);
    await loaded;
  };
  const close = () => { try { ws.close(); } catch { /* gone */ } proc.kill(); try { rmSync(prof, { recursive: true, force: true }); } catch { /* busy */ } };
  return { evaluate, goto, close };
}

async function renderAll() {
  let port = 5620;
  while (!(await free(port))) port++;
  const server = await createServer({
    root, configFile: false, logLevel: 'error', cacheDir: `node_modules/.vite-measure-${port}`,
    server: { port, strictPort: true, hmr: false, host: 'localhost' },
  });
  await server.listen();
  let results = [];
  const br = await chrome();
  try {
    const q = only ? `?only=${encodeURIComponent(only)}` : '';
    await br.goto(`http://localhost:${port}/src/audio/measure.html${q}`);
    for (let i = 0; !(await br.evaluate('typeof window.__measureRun === "function"')); i++) {
      if (i > 60) throw new Error('the measuring page never loaded');
      await new Promise((r) => setTimeout(r, 500));
    }
    const t0 = Date.now();
    const err = await br.evaluate('window.__measureRun()');
    process.stdout.write('\n');
    if (err) throw new Error(err);
    console.log(`  rendered in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    results = await br.evaluate('window.__measure.results');
    const sheets = await br.evaluate('window.__measure.sheets');
    for (const [g, url] of Object.entries(sheets)) writeFileSync(path.join(outDir, `sheet-${g}.png`), Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
  } finally {
    br.close();
    await server.close();
  }
  return results;
}

const results = tablesOnly ? JSON.parse(readFileSync(path.join(outDir, 'measure.json'), 'utf8')) : await renderAll();

// ───────────────────────── tables ─────────────────────────
const f1 = (x, w) => (x <= -199 ? '-inf' : x.toFixed(1)).padStart(w);
const pct = (x) => String(Math.round(x * 100)).padStart(2);
const name = (s, w) => (s.length > w ? s.slice(0, w - 1) + '~' : s).padEnd(w);

function table(rows) {
  const out = [
    '| sound              | peak |  pre | LUFS-M | LUFS-I | len s | cent | lo mi hi |',
    '|--------------------|-----:|-----:|-------:|-------:|------:|-----:|---------:|',
  ];
  for (const r of rows) {
    const flag = r.nan ? ' NaN' : r.clip ? ' CLIP' : '';
    out.push(`| ${name(r.name + flag, 18)} |${f1(r.peak, 5)} |${f1(r.prePeak, 5)} |${f1(r.lufsM, 7)} |${f1(r.lufsI, 7)} |${r.len.toFixed(2).padStart(6)} |${(r.centroid / 1000).toFixed(1).padStart(5)}k|${pct(r.low)} ${pct(r.mid)} ${pct(r.high)} |`);
  }
  return out.join('\n');
}

// Does each wind-up cue cut through the fight? Over the cue's window, compare the fight with the
// cue to the fight alone: the loudness it adds, and the octave band where it stands out most.
const CENTRES = ['63', '125', '250', '500', '1k', '2k', '4k', '8k', '16k'];
function unmask(withCue, bed) {
  let best = -1, gain = -999;
  for (let i = 0; i < CENTRES.length; i++) {
    const d = withCue.winBands[i] - bed.winBands[i];
    if (bed.winBands[i] > -200 && d > gain) { gain = d; best = i; }
  }
  return { band: CENTRES[best], gain, added: withCue.winM - bed.winM };
}
function cueTable(rows) {
  const bed = rows.find((r) => r.name === 'cue:bed');
  if (!bed?.winBands) return [];
  const out = [
    'Over the cue (2.0 to 2.9 s): the loudness the cue adds to the fight',
    '(combat music, rifle fire), and the octave band where it rises most.',
    '',
    '| cue        | adds dB | band | rises dB there |',
    '|------------|--------:|-----:|---------------:|',
  ];
  for (const r of rows) {
    const m = r.name.match(/^cue:(\w+)\+bed$/);
    if (!m || !r.winBands) continue;
    const u = unmask(r, bed);
    out.push(`| ${m[1].padEnd(10)} | ${u.added.toFixed(1).padStart(7)} | ${u.band.padStart(4)} | ${u.gain.toFixed(1).padStart(14)} |`);
  }
  return out;
}

const head = [
  `# Audio measurements: ${label}`,
  '',
  'Rendered offline through the real engine (master compressor and limiter',
  'included) at 48 kHz by `node scripts/audio-measure.mjs`. Every SFX is',
  'played once, not positioned, in the forest space, at default volumes.',
  '',
  '- peak: sample peak at the master output, dBFS.',
  '- pre: peak of the summed mix before the master compressor and limiter.',
  '- LUFS-M: loudest 400 ms block (momentary), K-weighted.',
  '- LUFS-I: integrated, gated (BS.1770).',
  '- len: time until the sound falls 50 dB under its peak.',
  '- cent: spectral centroid. lo mi hi: % energy under 250 Hz,',
  '  250 Hz to 4 kHz, over 4 kHz.',
  '- CLIP: samples at full scale at the master. NaN: non-finite samples.',
  '',
];
const byGroup = new Map();
for (const r of results) { if (!byGroup.has(r.group)) byGroup.set(r.group, []); byGroup.get(r.group).push(r); }
const parts = [...head];
for (const [g, rows] of byGroup) {
  parts.push(`## ${g}`, '', table(rows), '');
  if (g === 'cues') parts.push(...cueTable(rows), '');
  parts.push(`![${g}](sheet-${g}.png)`, '');
}
writeFileSync(path.join(outDir, 'table.md'), parts.join('\n'));
writeFileSync(path.join(outDir, 'measure.json'), JSON.stringify(results, null, 1));

const beforeFile = path.join(root, 'docs/media/v2/audio/before/measure.json');
if (label !== 'before' && existsSync(beforeFile) && !only) {
  const before = new Map(JSON.parse(readFileSync(beforeFile, 'utf8')).map((r) => [r.name, r]));
  const lines = [
    `# Before and ${label}`,
    '',
    'Peak dBFS at the master and loudest-400-ms loudness (LUFS-M), before and',
    `${label}. A dash: the sound did not exist before.`,
    '',
    '| sound                | pk was |  pk now | M was |  M now | cent was/now |',
    '|----------------------|-------:|--------:|------:|-------:|-------------:|',
  ];
  for (const r of results) {
    const b = before.get(r.name);
    const was = (x) => (b ? f1(x, 6) : '     -');
    lines.push(`| ${name(r.name, 20)} | ${was(b?.peak)} | ${f1(r.peak, 7)} |${b ? f1(b.lufsM, 6) : '     -'} | ${f1(r.lufsM, 6)} | ${(b ? (b.centroid / 1000).toFixed(1) : '-').padStart(5)}/${(r.centroid / 1000).toFixed(1).padStart(5)}k |`);
  }
  writeFileSync(path.join(outDir, 'compare.md'), lines.join('\n') + '\n');
}

const worst = results.filter((r) => r.peak > -1 || r.nan || r.lufsM < -60);
console.log(`${results.length} measured -> ${path.relative(root, outDir)}`);
for (const r of worst) console.log(`  check ${r.name}: peak ${r.peak.toFixed(1)} M ${r.lufsM.toFixed(1)}${r.nan ? ' NaN' : ''}`);
