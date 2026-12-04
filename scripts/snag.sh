#!/usr/bin/env bash
# Snag finder: walks the hunter along every road (both ways), ~200 random 60 m lines and up to every
# prompt on the forest floor, then every route of the mines, the canopy and the Heartwood (both ways),
# and checks every ride end, door and respawn point with the real controller (scripts/snagbot.js), then writes a JSON report
# and a top-down PNG with every snag marked (scripts/snagmap.mjs).
# Usage: scripts/snag.sh <out-base> [init-opts-json]
#   e.g. PH_PORT=5600 scripts/snag.sh docs/media/v2/stage1/snag-after '{"lines":200}'
#   PH_PORT=5600 scripts/snag.sh docs/media/v2/stage3/snag-realms '{"forest":false}'   (realms only)
# writes <out-base>.json and <out-base>.png (+ <out-base>-<realm>.png per realm)
set -euo pipefail
OUT="$1"; OPTS="${2:-{\}}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$(dirname "$OUT")"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 320 240 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?new&nohud" >/dev/null
for i in $(seq 1 60); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
agent-browser eval "$(cat "$DIR/snagbot.js")" >/dev/null
echo "routes: $(agent-browser eval "window.__snag.init($OPTS)")"
T0=$(date +%s)
while :; do
  r=$(agent-browser eval "window.__snag.next(20000)")
  echo "  $r"
  case "$r" in *done*) ;; *) echo "bot lost: $r"; break ;; esac
  d=$(echo "$r" | sed -E 's/.*\\?"done\\?":([0-9]+).*/\1/'); o=$(echo "$r" | sed -E 's/.*\\?"of\\?":([0-9]+).*/\1/')
  [ "$d" -ge "$o" ] && break
done
echo "wall: $(( $(date +%s) - T0 )) s"
# every ride end, door far side and respawn point: standing on ground, facing open way (lane N)
echo "arrivals: $(agent-browser eval "window.__snag.arrivals()")"
agent-browser eval "window.__snag.report()" > "$OUT.raw"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node "$DIR/snagmap.mjs" "$OUT.raw" "$OUT"
rm -f "$OUT.raw"
