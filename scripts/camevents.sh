#!/usr/bin/env bash
# Camera events bot (lane U): the game runs its own frames while the bot walks, mounts the lodge horse,
# gallops, dismounts, talks to a person, rides the Fire-Line zipline and goes through a door; it counts
# jumps of the arm, of the lens and of the look by what was happening (scripts/camevents.js).
# Usage: scripts/camevents.sh <out.json> [shot-after-ride.jpg] [js to eval and print after the run]
#   e.g. PH_PORT=5600 scripts/camevents.sh out/camev.json out/after-zip.jpg
set -euo pipefail
OUT="$1"; SHOT="${2:-}"; POST="${3:-}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-ev-$PH_PORT}"
export AGENT_BROWSER_DEFAULT_TIMEOUT="${AGENT_BROWSER_DEFAULT_TIMEOUT:-240000}"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$(dirname "$OUT")"
if [ -n "$SHOT" ]; then mkdir -p "$(dirname "$SHOT")"; SHOT="$(cd "$(dirname "$SHOT")" && pwd)/$(basename "$SHOT")"; fi
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 1280 800 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?new&nohud&ui=desktop&all&lvl=8&skip=sq_zipline" >/dev/null
for i in $(seq 1 60); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
sleep 4
agent-browser eval "$(cat "$DIR/camevents.js")" >/dev/null
OPT='{}'; [ -n "$SHOT" ] && OPT='{ stopAfterRide: true }'
agent-browser eval "window.__camevOut = null; window.__camev.run($OPT).then((r) => { window.__camevOut = r; }, (e) => { window.__camevOut = JSON.stringify({ error: String(e && e.stack || e) }); }); 'started'" >/dev/null
for i in $(seq 1 150); do
  r=$(agent-browser eval "!!window.__camevOut" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
# a picture a moment after the zipline lands (the bot stops there when given a shot to take)
[ -n "$SHOT" ] && agent-browser screenshot "$SHOT" >/dev/null
agent-browser eval "window.__camevOut" > "$OUT.raw"
[ -n "$POST" ] && agent-browser eval "$POST"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node -e "const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8').trim();if(s.startsWith('\"'))s=JSON.parse(s);const j=JSON.parse(s);fs.writeFileSync(process.argv[2],JSON.stringify(j));for(const k in j.rows)console.log(k.padEnd(11),JSON.stringify(j.rows[k]));console.log('notes',JSON.stringify(j.notes))" "$OUT.raw" "$OUT"
rm -f "$OUT.raw"
