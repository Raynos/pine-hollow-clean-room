#!/usr/bin/env bash
# Plays the main story with the quest bot (scripts/bot.js) and reports as it goes: polls the bot's log every
# <poll-s> seconds until the story is over (the bot goes idle), it is stuck, or <max-min> minutes pass.
# Story runs walk by default. Set window.__walk=0 in pre-js for a teleport diagnostic.
# Usage: scripts/story.sh <out.jpg> <url-query> <max-min> [poll-s] [pre-js]
#   PH_PORT=5600 scripts/story.sh /tmp/story.jpg "new&ui=desktop" 60
#   PH_PORT=5600 scripts/story.sh /tmp/mq4.jpg "ui=desktop&lvl=5&skip=mq1_tracks,mq2_tanner,mq3_barrow" 15 20 "window.__walk=1"
# Optional PH_FAST=1 runs the normal game and bot on a shared 30 Hz simulation clock.
# Prints one line per poll: minutes, the last log entry, level, hp, deaths; then the whole log as JSON.
set -euo pipefail
OUT="$1"; QUERY="$2"; MAX="$3"; POLL="${4:-30}"; PRE="${5:-1}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg
export AGENT_BROWSER_SCREENSHOT_QUALITY=84
DIR="$(cd "$(dirname "$0")" && pwd)"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
trap 'agent-browser close >/dev/null 2>&1 || true' EXIT
agent-browser set viewport 1440 900 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait 9000 >/dev/null
if [ "${PH_FAST:-0}" = 1 ]; then
  agent-browser eval "import('/scripts/bot-clock.js')" >/dev/null
fi
agent-browser eval "window.__walk=1; $PRE" >/dev/null
agent-browser eval "$(cat "$DIR/bot.js")" 2>&1 | tail -1
STATE="(() => { const p = window.__ph, b = window.__bot; if (!p || !b) return 'LOST'; const P = p.game.player, f = p.player.body.position; return [Math.round(b.clock() / 6) / 10 + 'm', b.log[b.log.length - 1], 'L' + P.level, 'hp' + Math.round(P.hp), 'deaths' + b.deaths(), (b.walk ? 'walked' + Math.round(b.walk.metres) + ' tps' + b.walk.tps : ''), 'at ' + [f.x, f.y, f.z].map(Math.round)].join(' '); })()"
END=$(( $(date +%s) + MAX * 60 ))
while [ "$(date +%s)" -lt "$END" ]; do
  agent-browser wait "$(( POLL * 1000 ))" >/dev/null
  S=$(agent-browser eval "$STATE" 2>/dev/null || echo LOST)
  echo "$S"
  case "$S" in *LOST*|*STUCK*|*"idle L"*|*THE_END*) break ;; esac
done
agent-browser screenshot "$OUT" >/dev/null || true
agent-browser eval "(() => { const p = window.__ph, b = window.__bot; if (!p || !b) return 'page reloaded: bot lost'; const P = p.game.player; return JSON.stringify({ log: b.log, level: P.level, hp: Math.round(P.hp), coins: P.coins, deaths: b.deaths(), walk: b.walk && { metres: Math.round(b.walk.metres), tps: b.walk.tps }, min: Math.round(b.clock() / 6) / 10, pos: [p.player.body.position.x, p.player.body.position.y, p.player.body.position.z].map(Math.round) }); })()" 2>/dev/null || true
agent-browser errors 2>/dev/null | head -8 || true
