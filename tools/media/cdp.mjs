// A small Chrome DevTools Protocol client for the media shoot (shoot.mjs,
// trailer/shoot.mjs and pool.mjs).
//
// The browser is an agent-browser session (MEDIA_SESSION, default "media");
// this only attaches to its page over the CDP socket, so screenshots and evals
// skip the CLI's per-call cost. Node 22+ (global WebSocket).
import { execFile, execFileSync } from 'node:child_process';

const abEnv = (session) => {
  const env = { ...process.env, AGENT_BROWSER_SESSION: session };
  delete env.AGENT_BROWSER_INIT_SCRIPTS;
  return env;
};

/** the CDP socket of session's browser, opening one on about:blank if it has none */
export function browserUrl(session) {
  const env = abEnv(session);
  const ab = (...a) => execFileSync('agent-browser', a, { env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try { ab('get', 'cdp-url'); } catch { ab('open', 'about:blank'); }
  return ab('get', 'cdp-url').split('\n').pop().trim();
}

/** agent-browser without blocking node, so many sessions can start at once */
export function ab(session, ...a) {
  return new Promise((ok, bad) => execFile('agent-browser', a, { env: abEnv(session), encoding: 'utf8', timeout: 60000 },
    (e, out) => (e ? bad(e) : ok(String(out).trim()))));
}

/** browserUrl without blocking node */
export async function browserUrlAsync(session) {
  try { await ab(session, 'get', 'cdp-url'); } catch { await ab(session, 'open', 'about:blank'); }
  return (await ab(session, 'get', 'cdp-url')).split('\n').pop().trim();
}

/** close session's browser; quiet if it is gone */
export async function closeSession(session) {
  try { await ab(session, 'close'); } catch { /* closed */ }
}

export async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = () => bad(new Error('cannot open ' + wsUrl)); });
  let id = 0;
  const wait = new Map();
  const handlers = [];
  // the browser went away (closed or crashed): fail every call still waiting instead of hanging
  const failAll = (why) => { for (const w of wait.values()) w.bad(new Error(why)); wait.clear(); };
  ws.onclose = () => failAll('browser connection closed');
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && wait.has(m.id)) {
      const w = wait.get(m.id); wait.delete(m.id);
      if (m.error) w.bad(new Error(w.method + ': ' + m.error.message)); else w.ok(m.result);
    } else if (m.method) for (const h of [...handlers]) h(m);
  };
  const send = (method, params = {}, sessionId) => new Promise((ok, bad) => {
    if (ws.readyState !== 1) { bad(new Error('browser connection closed')); return; }
    const i = ++id;
    wait.set(i, { ok, bad, method });
    ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const { targetInfos } = await send('Target.getTargets');
  let page = targetInfos.find((t) => t.type === 'page' && !t.url.startsWith('chrome')) || targetInfos.find((t) => t.type === 'page');
  if (!page) page = { targetId: (await send('Target.createTarget', { url: 'about:blank' })).targetId };
  const { sessionId } = await send('Target.attachToTarget', { targetId: page.targetId, flatten: true });
  const s = (method, params) => send(method, params, sessionId);
  // a crashed tab answers nothing: fail what waits on it, so the caller can restart the browser
  handlers.push((m) => { if (m.method === 'Inspector.targetCrashed' && m.sessionId === sessionId) { failAll('target crashed'); try { ws.close(); } catch { /* gone */ } } });
  await s('Page.enable'); await s('Runtime.enable');
  // a hidden tab gets no requestAnimationFrame, and the game would never step
  await s('Page.bringToFront');
  await s('Emulation.setFocusEmulationEnabled', { enabled: true });
  /** resolve on this page's next `method` event (params), reject after ms */
  const once = (method, ms) => {
    let h, t;
    const p = new Promise((ok, bad) => {
      h = (m) => { if (m.method === method && m.sessionId === sessionId) ok(m.params); };
      handlers.push(h);
      t = setTimeout(() => bad(new Error('no ' + method + ' in ' + ms + ' ms')), ms);
    });
    return { promise: p.finally(() => { clearTimeout(t); handlers.splice(handlers.indexOf(h), 1); }), cancel() { clearTimeout(t); const i = handlers.indexOf(h); if (i >= 0) handlers.splice(i, 1); } };
  };
  const P = {
    send: s,
    on(fn) { handlers.push(fn); },
    once,
    close() { try { ws.close(); } catch { /* gone */ } },
    /** evaluate an expression in the page; promises are awaited; the value comes back by JSON */
    async eval(expr, timeoutMs = 600000) {
      let t;
      try {
        const r = await Promise.race([
          s('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }),
          new Promise((_, bad) => { t = setTimeout(() => bad(new Error('eval timed out: ' + expr.slice(0, 80))), timeoutMs); }),
        ]);
        if (r.exceptionDetails) throw new Error('page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
        return r.result.value;
      } finally { clearTimeout(t); }
    },
    async viewport(w, h, dpr) {
      await s('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: false });
    },
    async initScript(src) { await s('Page.addScriptToEvaluateOnNewDocument', { source: src }); },
    /** navigate and resolve on the load event (poll: the old 100 ms readyState polling, for the bench) */
    async open(url, { poll = false } = {}) {
      if (poll) {
        await s('Page.navigate', { url });
        for (let i = 0; i < 600; i++) {
          await new Promise((r) => setTimeout(r, 100));
          try { if ((await P.eval('document.readyState', 5000)) === 'complete') return; } catch { /* navigating */ }
        }
        throw new Error('page did not load: ' + url);
      }
      const loaded = once('Page.loadEventFired', 60000);
      try {
        const r = await s('Page.navigate', { url });
        if (r.errorText) throw new Error('cannot open ' + url + ': ' + r.errorText);
        await loaded.promise;
      } catch (e) {
        loaded.cancel();
        throw /no Page.loadEventFired/.test(String(e)) ? new Error('page did not load: ' + url) : e;
      }
    },
    /** a JPEG of the viewport, scaled by `scale` from CSS pixels times the device ratio */
    async shot(w, h, scale = 1, quality = 80) {
      const r = await s('Page.captureScreenshot', { format: 'jpeg', quality, clip: { x: 0, y: 0, width: w, height: h, scale }, captureBeyondViewport: false });
      return Buffer.from(r.data, 'base64');
    },
  };
  return P;
}
