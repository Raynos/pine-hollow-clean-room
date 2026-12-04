import {browserSession} from './browser-session.mjs';
import assert from 'node:assert/strict';
const port=process.env.PH_PORT,b=await browserSession(port,'astra-title');
try{
  await b.call('Page.navigate',{url:'http://localhost:'+port+'/'});
  await b.wait('!!document.querySelector("#title.ready")');
  const choices=()=>b.evaluate("Array.from(document.querySelectorAll('#title button.show'),b=>b.dataset.go)");
  const click=k=>b.evaluate("document.querySelector('[data-go="+k+"]').click()");
  assert.deepEqual(await choices(),['new','settings']);
  await click('settings');assert.equal(await b.evaluate('__ph.panels.open'),'gear');
  await b.evaluate('__ph.panels.close()');await click('new');await b.wait('!document.querySelector("#title")');
  await b.call('Page.reload');await b.wait('!!document.querySelector("#title.ready")');
  assert.deepEqual(await choices(),['continue','new','settings']);
  const before=await b.evaluate("localStorage.getItem('ph.save.v1')");
  await click('new');assert.deepEqual(await choices(),['cancel','overwrite']);
  await click('cancel');assert.equal(await b.evaluate("localStorage.getItem('ph.save.v1')"),before);
  await click('continue');await b.wait('!document.querySelector("#title")');
  console.log('Fresh title, Settings and return, saved choices, cancel preserves slot, Continue passed.');
}finally{b.close();}
