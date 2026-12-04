// PH_PORT=<dev server> node scripts/realm-audio.mjs results.json
import { writeFileSync } from 'node:fs';
import { browserSession } from './browser-session.mjs';

const port = process.env.PH_PORT, output = process.argv[2];
const browser = await browserSession(port,'realm-audio');
try {
  await browser.call('Page.navigate',{url:'http://localhost:'+port+'/src/audio/measure.html'});
  await browser.wait('!!window.__measureRun');
  const rows = [];
  for (const realm of ['forest','mines','canopy','heartwood']) for (const fight of [false,true]) {
    const buses = await browser.evaluate(`import('/src/audio/realmmeasure.ts').then(m=>m.realmMix('${realm}',${fight}))`);
    rows.push({realm, mode:fight?'fight':'walk', seconds:30, sampleRate:48000, buses});
    writeFileSync(output,JSON.stringify(rows,null,2));
    console.log(realm, rows.at(-1).mode, buses.master);
  }
} finally { browser.close(); }
