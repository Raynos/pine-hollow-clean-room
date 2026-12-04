// PH_PORT=<server> node scripts/sidequests.mjs <output-directory> [quest IDs]
// Seed only prior adventures. Accept the measured quest by talking to its giver.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { load, unload } from '../tests/load.mjs';

const [out, ...selected] = process.argv.slice(2);
if (!out || !process.env.PH_PORT) throw Error('Supply PH_PORT and an output directory');
mkdirSync(out, { recursive: true });
const { QUESTS, MAIN_QUEST_ORDER } = await load('/src/game/data/index.ts');
await unload();
const sides = Object.values(QUESTS).filter(q => q.kind === 'side');
for (const def of sides.filter(q => !selected.length || selected.includes(q.id))) {
  const prior = new Set(MAIN_QUEST_ORDER.filter(id => QUESTS[id].level < def.level));
  const include = id => {
    for (const need of QUESTS[id].requires ?? []) include(need);
    prior.add(id);
  };
  for (const id of def.requires ?? []) include(id);
  for (const q of sides.slice(0, sides.indexOf(def))) if (q.giver === def.giver) include(q.id);
  const query = 'new&ui=desktop&lvl=' + def.level + '&skip=' + [...prior].join(',');
  const pre = `(() => {
    window.__slot = 'best'; window.__walk = 1; window.__side = '${def.id}';
    const p = window.__ph, it = p.director.interactables.find(i => i.id === 'npc:${def.giver}');
    if (!it) throw Error('Missing giver for ${def.id}');
    p.player.teleport(it.pos.x, it.pos.y + 0.2, it.pos.z + 1.5);
  })()`;
  const base = resolve(out, def.id);
  const run = spawnSync('bash', ['scripts/story.sh', base + '.jpg', query, '18', '4', pre], {
    encoding: 'utf8', env: { ...process.env, PH_FAST: '1' },
  });
  writeFileSync(base + '.log', (run.stdout ?? '') + (run.stderr ?? ''));
  const done = run.stdout?.match(new RegExp('DONE ' + def.id + ' L[0-9]+ t[0-9]+ deaths[0-9]+ walked[0-9]+m tps[0-9]+'));
  console.log(def.id, done?.[0] ?? 'FAILED; see ' + base + '.log');
  if (!done) process.exitCode = 1;
}
