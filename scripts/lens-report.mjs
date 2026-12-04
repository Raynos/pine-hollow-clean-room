// scripts/lens.sh's report: each run came back from the page as a JSON string; gather, save, print.
// Usage: node scripts/lens-report.mjs <out.json> <ui> <run...>   (reads <out.json>.<run>.raw)
import fs from 'node:fs';
const [, , out, ui, ...runs] = process.argv;
const j = { ui };
for (const r of runs) {
  const f = `${out}.${r}.raw`;
  let s = fs.readFileSync(f, 'utf8').trim();
  while (typeof s === 'string' && s.startsWith('"')) s = JSON.parse(s);
  j[r] = typeof s === 'string' ? JSON.parse(s) : s;
  fs.rmSync(f);
}
fs.writeFileSync(out, JSON.stringify(j, null, 1));
const keys = ['frames', 'maxJump', 'jumps', 'maxArmStep', 'pops', 'close', 'short', 'minArm', 'minBody', 'front', 'turn', 'solid', 'by', 'in25', 'in60', 'maxNear60'];
for (const r of ['porch', 'trees', 'walk']) {
  const x = j[r]; if (!x) continue;
  if (x.error) { console.log(r, 'ERROR', x.error); continue; }
  console.log(r.padEnd(6), keys.map((k) => `${k} ${x[k]}`).join('  '), JSON.stringify(x.what));
  if (x.by_place) for (const [k, v] of Object.entries(x.by_place)) console.log('   ', k.padEnd(7), JSON.stringify(v));
}
const t = j.talks;
if (t) {
  if (t.error) console.log('talks ERROR', t.error);
  else {
    console.log(`talks  ${t.layout}: speakers ${t.speakers} scenes ${t.scenes} bad ${t.bad}  face off ${t.noFace}  face hid ${t.faceHid}  hidden ${t.hidden}  her back ${t.self}  cover>1/5 ${t.cover}  middle ${t.middle}  coverMean ${t.coverMean} maxCover ${t.maxCover}`);
    for (const b of t.list) console.log('   ', JSON.stringify(b));
  }
}
