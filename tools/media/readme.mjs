#!/usr/bin/env node
// Writes the section READMEs of docs/media from the shot and clip lists, so
// the captions live next to the code that stages each picture.
//
//   node tools/media/readme.mjs [--out docs/media]
//
// A section gets a README here when shots.js or clips.js has items for it.
// Sections with no items (the root README, the trailer) keep their
// hand-written README. Titles and intros come from MEDIA_SECTIONS in shots.js.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');
const i = process.argv.indexOf('--out');
const OUT = resolve(i > 0 ? process.argv[i + 1] : join(ROOT, 'docs/media'));
const src = (f) => (existsSync(join(HERE, f)) ? readFileSync(join(HERE, f), 'utf8') : '');
const run = (code, name) => new Function('window', code + `\n;return typeof ${name} === 'undefined' ? null : ${name};`)({});
const shots = src('shots.js'), clips = src('clips.js');
const ITEMS = [...(run(shots, 'MEDIA_SHOTS') || []), ...((clips && run(shots + '\n' + clips, 'MEDIA_CLIPS')) || []).map((c) => ({ ...c, clip: true }))];
const SECTIONS = run(shots, 'MEDIA_SECTIONS') || {};
const ADAPTER = run(src('adapter.js'), 'window.MEDIA_ADAPTER') || {};
const VIEWS = { p: [402, 874], l: [874, 402], d: [1440, 900], ...(ADAPTER.views || {}) };
const NAME = { p: 'portrait', l: 'landscape', d: 'desktop' };
const viewName = (v) => `${NAME[v] || v} ${VIEWS[v][0]}x${VIEWS[v][1]}`;
const kb = (f) => (existsSync(f) ? Math.round(statSync(f).size / 1024) : 0);
const anchor = (t) => t.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-');

const secs = [...new Set(ITEMS.map((s) => s.id.split('/')[0]))];
for (const sec of secs) {
  const items = ITEMS.filter((s) => s.id.startsWith(sec + '/'));
  const [title, intro] = SECTIONS[sec] || [sec[0].toUpperCase() + sec.slice(1), ''];
  const lines = [`# ${title}`, ''];
  if (intro) lines.push(intro, '');
  lines.push(`Re-shoot: \`node tools/media/shoot.mjs ${sec}/\` (see \`../README.md\`). Captions live in \`tools/media/${items.every((s) => s.clip) ? 'clips' : 'shots'}.js\`; regenerate this file with \`node tools/media/readme.mjs\`.`, '');
  lines.push('## Contents', '');
  for (const s of items) lines.push(`- [${s.title}](#${anchor(s.title)})`);
  lines.push('');
  for (const s of items) {
    const name = s.id.slice(sec.length + 1), views = s.views || ['p'];
    lines.push(`## ${s.title}`, '');
    if (s.clip) {
      const f = name + (views.length > 1 ? '-' + views[0] : '');
      lines.push(`[![${s.title}](${f}.jpg)](${f}.mp4)`, '', `Video: [${f}.mp4](${f}.mp4), ${Math.min(10, s.secs || 8)} s, ${viewName(views[0])}, ${kb(join(OUT, sec, f + '.mp4'))} KB.`, '');
    } else if (views.length === 1) {
      lines.push(`![${s.title}](${name}.jpg)`, '');
      if (views[0] !== 'p') lines.push(`(${viewName(views[0])})`, '');
    } else {
      const small = views.filter((v) => v !== 'd'), big = views.filter((v) => v === 'd');
      lines.push(small.map((v) => `![${s.title}, ${viewName(v)}](${name}-${v}.jpg)`).join(' '), '');
      for (const v of big) lines.push(`![${s.title}, ${viewName(v)}](${name}-${v}.jpg)`, '');
      lines.push(`(${views.map(viewName).join('; ')})`, '');
    }
    if (s.what) lines.push(`- **What:** ${s.what}`);
    if (s.where) lines.push(`- **Where:** ${s.where}`);
    if (s.why) lines.push(`- **Why:** ${s.why}`);
    if (s.use) lines.push(`- **Staged by:** \`${s.use}\`${s.setup ? ' plus its own setup' : ''}.`);
    lines.push('');
  }
  mkdirSync(join(OUT, sec), { recursive: true });
  writeFileSync(join(OUT, sec, 'README.md'), lines.join('\n'));
  console.log(join(OUT, sec, 'README.md'), items.length, 'items');
}
