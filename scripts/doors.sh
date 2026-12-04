#!/usr/bin/env bash
# Door bot: walks the hunter in and out through every hinged door on the forest floor with the real
# controller (scripts/doorbot.js) and prints one JSON line per door.
# Usage: PH_PORT=<port> scripts/doors.sh [opts-json]    e.g. '{"dt":0.0333}' for 30 Hz
set -euo pipefail
OPTS="${1:-{\}}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-doors-$PH_PORT}"
DIR="$(cd "$(dirname "$0")" && pwd)"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 320 240 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?new&nohud" >/dev/null
for i in $(seq 1 60); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
agent-browser eval "$(cat "$DIR/doorbot.js")" >/dev/null
agent-browser eval "window.__doors.run($OPTS)" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let v=JSON.parse(s);if(typeof v==="string")v=JSON.parse(v);for(const r of v)console.log(JSON.stringify(r))})'
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
