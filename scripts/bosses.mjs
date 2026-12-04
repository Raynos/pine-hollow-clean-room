// PH_PORT=<server> node scripts/bosses.mjs [boss IDs]
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { load, unload } from '../tests/load.mjs';

const port = process.env.PH_PORT;
if (!port) throw Error('Supply PH_PORT');
const { BOSSES, MAIN_QUEST_ORDER, QUESTS } = await load('/src/game/data/index.ts');
await unload();
const code = readFileSync(new URL('./bossplay.js', import.meta.url), 'utf8');
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(BOSSES)) {
  const def = BOSSES[id], session = (process.env.PH_SESSION ?? 'boss') + '-' + port + '-' + id;
  const browser = (...args) => execFileSync('agent-browser', args, {
    env: { ...process.env, AGENT_BROWSER_SESSION: session }, encoding: 'utf8', timeout: 90000,
  }).trim();
  const prior = [];
  for (const q of MAIN_QUEST_ORDER) {
    if (QUESTS[q].steps.some(s => s.objectives.some(o => o.boss === id))) break;
    prior.push(q);
  }
  try {
    browser('open', 'http://localhost:' + port + '/?new&ui=desktop&lvl=' + def.level + '&skip=' + prior.join(','));
    browser('wait', '--fn', '!!window.__ph');
    browser('eval', `window.addEventListener('error', e => {
      window.__trialError = String(e.error?.stack ?? e.message);
    })`);
    browser('eval', 'import("/scripts/bot-clock.js")');
    browser('eval', 'window.__boss=' + JSON.stringify(id));
    if (process.env.PH_ROUSE) browser('eval', 'window.__rouse=1');   // rouse the camps round the arena (bossplay.js)
    browser('eval', 'window.__ph.gfx.render = () => window.__ph.gfx.camera.updateMatrixWorld()');
    browser('eval', code);
    let finished = false;
    for (let i = 0; i < 240; i++) {
      await delay(3000);
      const lines = JSON.parse(browser('eval', 'JSON.stringify(window.__trialError ? [window.__trialError] : window.__bot.log)'));
      const log = typeof lines === 'string' ? JSON.parse(lines) : lines;
      if (!log.length) continue;
      console.log(log.join(' '));
      finished = log.includes('THE_END');
      break;
    }
    if (!finished) process.exitCode = 1;
  } finally { browser('close'); }
}
