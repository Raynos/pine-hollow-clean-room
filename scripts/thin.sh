#!/usr/bin/env bash
# Thin-occluder and talk-camera bot (lane W): the porch, the first walk and the lookout arena, counting
# frames where trunks and posts hide over a third of the hunter; then every quest giver and vendor in
# the four realms, counting talk scenes where the speaker is over a third hidden (scripts/thinbot.js).
# Usage: scripts/thin.sh <out.json> [ui]      ui: desktop (default) or portrait (402 x 874, phone tier)
#   e.g. PH_PORT=5600 scripts/thin.sh out/thin.json
#        PH_PORT=5600 THIN_RUNS= scripts/thin.sh out/talks.json        (the talk scenes only)
set -euo pipefail
OUT="$1"; UI="${2:-desktop}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-thin-$PH_PORT}"
export AGENT_BROWSER_DEFAULT_TIMEOUT="${AGENT_BROWSER_DEFAULT_TIMEOUT:-240000}"
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$(dirname "$OUT")"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
if [ "$UI" = portrait ]; then agent-browser set viewport 402 874 1 >/dev/null; Q="tier=phone&ui=portrait"; else agent-browser set viewport 1280 800 1 >/dev/null; Q="ui=desktop"; fi
agent-browser open "http://localhost:${PH_PORT}/?new&nohud&all&lvl=6&${Q}" >/dev/null
for i in $(seq 1 60); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
sleep 4
agent-browser eval "$(cat "$DIR/thinbot.js")" >/dev/null
{
  echo '{'
  for r in ${THIN_RUNS:-porch firstwalk arena woods}; do
    v=$(agent-browser eval "window.__thin.run('$r')")
    printf '"%s": %s,\n' "$r" "$v"
  done
  v=$(agent-browser eval "window.__thin.talks()")
  printf '"talks": %s\n}\n' "$v"
} > "$OUT.raw"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node "$DIR/thin-report.mjs" "$OUT.raw" "$OUT"
rm -f "$OUT.raw"
