// A pool of browsers for the media shoot (shoot.mjs, trailer/shoot.mjs).
//
// Each worker is its own agent-browser session, one page brought to the
// front (a hidden tab gets no requestAnimationFrame, so two pages can never
// share a browser). The workers take jobs off one shared queue in order. A
// job whose browser dies (closed, crashed, hung) is retried once on a fresh
// browser. Every `recycle` jobs a worker's browser is closed and opened
// again, so a long run never piles up in one browser.
//
// The stall: agent-browser's daemon shuts its browser down after a spell
// with no CLI command (idleTimeout, 5 min in ~/.agent-browser/config.json),
// and a shooter that only talks CDP never sends one. So each worker pings
// its daemon every 60 s, and a closed connection fails the job at once (the
// old kit polled the dead page for 5 min per attempt).
//
// Sessions: one worker uses `session` itself (the old single-browser path);
// N workers use `<session>-1` .. `<session>-N`. All are closed at the end
// unless MEDIA_KEEP is set.
import { ab, browserUrlAsync, closeSession, connect } from './cdp.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** errors that mean the browser, not the job, went wrong */
export const BROWSER_GONE = /connection closed|Target closed|target crashed|cannot open ws|No target|Session with given id not found|eval timed out|page did not load|Inspector\.detached|Execution context was destroyed|Command failed: agent-browser/i;

export function sessionsFor(session, n) {
  return n <= 1 ? [session] : Array.from({ length: n }, (_, i) => `${session}-${i + 1}`);
}

/**
 * Run `jobs` across `n` browsers. work(P, job, w) does one job on page P and
 * throws on failure. Returns the number of jobs that failed.
 *   init     the page init script, registered on every (re)attach
 *   recycle  jobs per browser before it is closed and opened again (0: never)
 *   label    (job) => a short name for logs
 */
export async function runPool({ jobs, n, session, init, recycle = 0, work, label = String }) {
  const queue = [...jobs];
  let failed = 0;
  const workers = sessionsFor(session, n).map((name, i) => ({ i: i + 1, session: name, P: null, done: 0 }));

  async function attach(w, fresh) {
    if (w.P) { w.P.close(); w.P = null; }
    if (fresh) await closeSession(w.session);
    for (let t = 1; ; t++) {
      try {
        w.P = await connect(await browserUrlAsync(w.session));
        await w.P.initScript(init);
        w.done = 0;
        return;
      } catch (e) {
        if (t >= 3) throw e;
        await closeSession(w.session);
        await sleep(1000 * t);
      }
    }
  }

  async function loop(w) {
    // stagger the launches a little, so N browsers do not all start in the same instant
    await sleep((w.i - 1) * 150);
    await attach(w, false);
    for (let job = queue.shift(); job; job = queue.shift()) {
      if (recycle && w.done >= recycle) await attach(w, true);
      for (let tries = 1; ; tries++) {
        try { await work(w.P, job, w); w.done++; break; } catch (e) {
          const gone = BROWSER_GONE.test(String(e));
          if (tries >= 2 || !gone) { console.error('FAILED', label(job), String(e).slice(0, 300)); failed++; break; }
          console.error(`  ${label(job)}: ${String(e).slice(0, 100)}; restarting ${w.session}`);
          try { await attach(w, true); } catch (e2) { console.error('FAILED', label(job), 'cannot restart the browser:', String(e2).slice(0, 200)); failed++; return; }
        }
      }
    }
  }

  // keep every daemon awake (see the stall, above)
  const ping = setInterval(() => { for (const w of workers) if (w.P) ab(w.session, 'get', 'url').catch(() => {}); }, 60000);
  try {
    await Promise.all(workers.map((w) => loop(w).catch((e) => { console.error(`worker ${w.session}:`, String(e).slice(0, 300)); })));
  } finally {
    clearInterval(ping);
    for (const w of workers) if (w.P) w.P.close();
    if (!process.env.MEDIA_KEEP) await Promise.all(workers.map((w) => closeSession(w.session)));
  }
  // jobs a dead worker left in the queue
  if (queue.length) { for (const job of queue) console.error('FAILED', label(job), 'no worker left'); failed += queue.length; }
  return failed;
}
