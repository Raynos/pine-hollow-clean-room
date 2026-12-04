import { execFileSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

export async function browserSession(port, label) {
  const session = label + '-' + port;
  const browser = (...args) => execFileSync('agent-browser', ['--session', session, ...args],
    { encoding: 'utf8', timeout: 120000 }).trim();
  browser('open','about:blank');
  const address = new URL(browser('get','cdp-url'));
  const targets = await (await fetch('http://' + address.host + '/json/list')).json();
  const sock = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((ok,fail) => { sock.onopen=ok; sock.onerror=fail; });
  let serial = 0;
  const pending = new Map(), listeners = new Map();
  sock.onmessage = ({data}) => {
    const m = JSON.parse(data);
    if (!m.id) { listeners.get(m.method)?.(m.params); return; }
    const handler = pending.get(m.id); if (!handler) return;
    pending.delete(m.id);
    if (m.error) handler.fail(Error(m.error.message)); else handler.ok(m.result);
  };
  const heartbeat = setInterval(() => { try { browser('get','url'); } catch { /* CDP will report a disconnect */ } },30000);
  sock.onclose = () => {
    clearInterval(heartbeat);
    for (const {fail} of pending.values()) fail(Error('Browser closed: '+session));
    pending.clear();
  };
  const call = (method,params={}) => new Promise((ok,fail) => {
    if (sock.readyState !== WebSocket.OPEN) { fail(Error('Browser connection closed')); return; }
    pending.set(++serial,{ok,fail}); sock.send(JSON.stringify({id:serial,method,params}));
  });
  const evaluate = async expression => {
    const r = await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const wait = async (expression, timeout=120000) => {
    const end = Date.now()+timeout;
    while (Date.now()<end) { if (await evaluate(expression)) return; await delay(180); }
    throw Error('Timed out waiting for ' + expression);
  };
  return {call,evaluate,wait,on:(k,v)=>listeners.set(k,v),close(){clearInterval(heartbeat);sock.close();browser('close');}};
}

