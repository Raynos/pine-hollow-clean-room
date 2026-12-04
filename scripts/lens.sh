#!/usr/bin/env bash
# Lens bot (lane R4-A): the camera faults the R4 blind review named, measured (scripts/lensbot.js).
#   porch  broken item 1: the lodge porch, the view turning slowly (the lens in the porch lantern)
#   trees  broken item 2: Stag Run, sprinting sideways into the pines (point-blank, swung round)
#   talks  broken item 16 and G4: every speaker, the hunter's back or a roof over the speaker
#   walk   item 6: the lodge yard, porch, hall, bunk room, Market Hall and Silverbough Plaza
# Usage: scripts/lens.sh <out.json> [ui] [runs]
#   ui: desktop (1280 x 800, default), portrait (402 x 874, phone) or landscape (874 x 402, phone)
#   runs: which measures, default "porch trees talks walk"
#   e.g. PH_PORT=5847 scripts/lens.sh out/lens.json
#        PH_PORT=5847 scripts/lens.sh out/lens-p.json portrait talks
set -euo pipefail
OUT="$1"; UI="${2:-desktop}"; RUNS="${3:-porch trees talks walk}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-lens-$PH_PORT}"
export AGENT_BROWSER_DEFAULT_TIMEOUT="${AGENT_BROWSER_DEFAULT_TIMEOUT:-120000}"
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$(dirname "$OUT")"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
case "$UI" in
  portrait) agent-browser set viewport 402 874 1 >/dev/null; Q="tier=phone&ui=portrait" ;;
  landscape) agent-browser set viewport 874 402 1 >/dev/null; Q="tier=phone&ui=landscape" ;;
  *) agent-browser set viewport 1280 800 1 >/dev/null; Q="ui=desktop" ;;
esac
agent-browser open "http://localhost:${PH_PORT}/?new&nohud&all&lvl=6&${Q}" >/dev/null
for i in $(seq 1 60); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
sleep 4
agent-browser eval "$(cat "$DIR/lensbot.js")" >/dev/null
agent-browser eval "window.__lens.freeze()" >/dev/null
agent-browser eval "window.__lens.init()" >/dev/null
for r in $RUNS; do
  agent-browser eval "window.__lens.start('$r')" >/dev/null
  for i in $(seq 1 300); do
    d=$(agent-browser eval "window.__lens.out['$r'] !== null" 2>/dev/null || true)
    [ "$d" = "true" ] && break; sleep 2
  done
  agent-browser eval "window.__lens.out['$r']" > "$OUT.$r.raw"
done
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node "$DIR/lens-report.mjs" "$OUT" "$UI" $RUNS
