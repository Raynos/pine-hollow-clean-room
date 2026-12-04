#!/usr/bin/env bash
# The frame budget meter (docs/PERF.md). Loads each fixed camera in both tiers in one browser session of
# its own, waits for the world to settle, then measures with scripts/perf.js:
#   calls, tris   one whole frame: main pass + both sun shadow cascades + viewmodel + post (renderer.info)
#   cpu med/p95   performance.now() around the game's own requestAnimationFrame callback (src/main.ts
#                 frame: simulation, world streaming, three's scene walk and GL command submission; not
#                 GPU time) over ~5 s. Headless numbers on a busy machine are rough.
# Prints one table, writes the raw rows as JSON, and exits 1 when a camera is over its tier's ceiling (perf-report.mjs).
# Usage: PH_PORT=<port> [PERF_Q=&more=query] scripts/perf.sh [-b] [-o rows.json] [-t desktop|phone] [camera ...]
#   -b  also print the per-object breakdown (main and shadow pass) of each camera
#   -n  do not fail over budget
set -uo pipefail
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
DIR="$(cd "$(dirname "$0")" && pwd)"
BREAK=0; OUTJ=""; TIERS="desktop phone"; CHECK=1
while getopts "bo:t:n" o; do case $o in b) BREAK=1;; o) OUTJ="$OPTARG";; t) TIERS="$OPTARG";; n) CHECK=0;; *) exit 2;; esac; done
shift $((OPTIND - 1))
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-perf-$PH_PORT}"
TMP="$(mktemp -d)"; ROWS="$TMP/rows.jsonl"; : > "$ROWS"
PERFJS="$(cat "$DIR/perf.js")"
SECS="${PERF_MS:-5000}"

source "$DIR/perf-cams.sh"
GOD="setInterval(()=>{const P=__ph.game.player;P.hp=P.maxHp},100);"
want() { [ $# -eq 0 ] && return 0; for w in "${WANT[@]}"; do [ "$w" = "$1" ] && return 0; done; return 1; }
WANT=("$@")
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
for tier in $TIERS; do
  VP="$(tier_vp "$tier")"; TQ="$(tier_q "$tier")"
  agent-browser set viewport $VP >/dev/null
  for c in "${CAMS[@]}"; do
    IFS='|' read -r name forest god query setup <<< "$c"
    [ "$god" = 1 ] && setup="$GOD$setup"
    if [ ${#WANT[@]} -gt 0 ] && ! want "$name" "${WANT[@]}"; then continue; fi
    agent-browser open "about:blank" >/dev/null 2>&1
    agent-browser open "http://localhost:${PH_PORT}/?${query}${TQ}${PERF_Q:-}" >/dev/null
    agent-browser wait 9000 >/dev/null
    [ -n "$setup" ] && agent-browser eval "$setup" >/dev/null 2>&1
    agent-browser wait 2500 >/dev/null
    agent-browser eval "$PERFJS" >/dev/null
    row="$(agent-browser eval "__perf.run($SECS)")"
    node -e 'const [n,t,f,r]=process.argv.slice(1);let o;try{o=JSON.parse(JSON.parse(r))}catch{o={error:r}};console.log(JSON.stringify({name:n,tier:t,forest:f==="1",...o}))' "$name" "$tier" "$forest" "$row" >> "$ROWS"
    if [ "$BREAK" = 1 ]; then
      br="$(agent-browser eval "__perf.breakdown(${PERF_TOP:-30})")"
      node "$DIR/perf-report.mjs" breakdown "$name" "$tier" "$br"
    fi
  done
done
agent-browser close >/dev/null 2>&1
[ -n "$OUTJ" ] && cp "$ROWS" "$OUTJ"
node "$DIR/perf-report.mjs" table "$ROWS" "$CHECK"
st=$?
rm -rf "$TMP"
exit $st
