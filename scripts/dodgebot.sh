#!/usr/bin/env bash
# Runs the dodge bot (scripts/dodgebot.js) and prints its lunge and dodge counts.
# Usage: scripts/dodgebot.sh <url-query> <w> <h> <scale> [pre-js]
#   PH_PORT=5680 scripts/dodgebot.sh "new&ui=desktop" 1440 900 1
#   PH_PORT=5680 scripts/dodgebot.sh "new&ui=portrait&tier=phone" 402 874 2
set -euo pipefail
QUERY="$1"; W="$2"; H="$3"; SCALE="$4"; PRE="${5:-1}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
DIR="$(cd "$(dirname "$0")" && pwd)"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport "$W" "$H" "$SCALE" >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait 12000 >/dev/null
agent-browser eval "$PRE" >/dev/null 2>&1 || true
agent-browser eval "$(cat "$DIR/dodgebot.js")" | tail -1
for n in $(seq 1 120); do
  agent-browser wait 5000 >/dev/null
  D=$(agent-browser eval "String(!!(window.__dodge && window.__dodge.done))" 2>/dev/null || echo false)
  if [ "$D" = '"true"' ]; then break; fi
done
agent-browser eval "JSON.stringify(window.__dodge)"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
