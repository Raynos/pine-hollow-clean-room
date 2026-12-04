// scripts/thin.sh's report: each value came back from the page as a JSON string; unwrap, save, print.
import fs from 'node:fs';
const [, , raw, out] = process.argv;
const j = JSON.parse(fs.readFileSync(raw, 'utf8'));
for (const k in j) if (typeof j[k] === 'string') j[k] = JSON.parse(j[k]);
fs.writeFileSync(out, JSON.stringify(j, null, 1));
for (const k of ['porch', 'firstwalk', 'arena', 'woods']) {
  const r = j[k]; if (!r) continue;
  console.log(k.padEnd(10), `frames ${r.frames} seen ${r.seen} thin>1/3 ${r.thin} wall>1/3 ${r.wall} thinMean ${r.thinMean} pops ${r.pop} arm ${r.arm} short ${r.short} hood ${r.hood} inside ${r.inside} stuck ${r.stuck}`);
}
const t = j.talks;
if (t) {
  console.log('talks', `speakers ${t.speakers} scenes ${t.scenes} hidden>1/3 ${t.hidden} face off-screen ${t.offscreen} bad ${t.bad}`, JSON.stringify(t.byRealm));
  for (const b of t.list) console.log('  ', JSON.stringify(b));
}
