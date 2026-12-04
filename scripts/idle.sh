#!/usr/bin/env bash
# A fair first minute (lane R4-B): a new hunter who does nothing for <secs> seconds. Prints the
# health lost, the blows taken and when the first came, deaths, and the nearest roused creature.
# Usage: PH_PORT=<port> scripts/idle.sh [url-query] [secs] [pre-js]
#   PH_PORT=5817 scripts/idle.sh "new&ui=desktop" 60
#   PH_PORT=5817 scripts/idle.sh "new&ui=desktop" 60 "__ph.player.teleport(...)"   # idle somewhere else
set -euo pipefail
QUERY="${1:-new&ui=desktop}"; SECS="${2:-60}"; PRE="${3:-1}"
: "${PH_PORT:?set PH_PORT}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-idle-$PH_PORT}"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
agent-browser set viewport 1280 800 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait --fn '!!window.__ph' >/dev/null
agent-browser wait 2500 >/dev/null
agent-browser eval "$PRE" >/dev/null
agent-browser eval "(() => { const p = window.__ph, t0 = performance.now(); const r = window.__idle = { lost: 0, blows: 0, first: null, deaths: 0, near: 99, roused: 0 };
  p.bus.on('playerHurt', ({ amount }) => { r.lost += amount; r.blows++; if (r.first === null) r.first = Math.round((performance.now() - t0) / 100) / 10; });
  p.bus.on('playerDied', () => r.deaths++);
  r.log = []; let k = 0;
  setInterval(() => { const f = p.player.body.position; for (const e of p.sim.enemies) { if (!e.aggro || e.hp <= 0) continue; r.roused = Math.max(r.roused, 1); r.near = Math.min(r.near, Math.round(Math.hypot(e.pos.x - f.x, e.pos.z - f.z) * 10) / 10); }
    if (++k % 25 === 0) r.log.push(Math.round((performance.now() - t0) / 1000) + 's ' + p.sim.enemies.filter((e) => Math.hypot(e.pos.x - f.x, e.pos.z - f.z) < 30).map((e) => e.def.id + ':' + e.state + ':' + (e.aggro ? 'A' : '-') + (e.slot ? 'S' : '') + ':' + Math.round(Math.hypot(e.pos.x - f.x, e.pos.z - f.z))).join(' ') + ' hp' + Math.round(p.game.player.hp) + ' y' + Math.round(f.y * 10) / 10 + ' ey' + (p.sim.enemies[0] ? Math.round(p.sim.enemies[0].pos.y * 10) / 10 : '') + ' inv' + p.game.player.invuln.toFixed(2) + ' ride' + !!p.director.ride); }, 200);
  return 'idle'; })()" >/dev/null
agent-browser wait "$(( SECS * 1000 ))" >/dev/null
agent-browser eval "(() => { const p = window.__ph, r = window.__idle, P = p.game.player; if (!window.__idleLog) delete r.log; return JSON.stringify({ ...r, hp: Math.round(P.hp) + '/' + P.maxHp, armed: p.arsenal.current, talking: p.hud.talking, step: p.game.quests.stepIndex('mq1_tracks') }); })()"
