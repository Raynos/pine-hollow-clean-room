#!/usr/bin/env bash
# Enemy soak (lane D proof): opens the game, installs scripts/soak.js, drives the hunter round each
# given point for <seconds> of real time, prints the report as JSON and saves a shot per leg.
# Usage: scripts/soak.sh <out.json> <url-query> <seconds-per-leg> <x,z,radius> [<x,z,radius> ...]
set -euo pipefail
OUT="$1"; QUERY="$2"; SECS="$3"; shift 3
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg
export AGENT_BROWSER_SCREENSHOT_QUALITY=84
DIR="$(cd "$(dirname "$0")" && pwd)"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 960 540 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait 9000 >/dev/null
agent-browser eval "$(cat "$DIR/soak.js")" | tail -1
n=0
for leg in "$@"; do
  n=$((n + 1))
  IFS=, read -r X Z R <<< "$leg"
  agent-browser eval "window.__soak.drive($X, $Z, $R)" >/dev/null
  agent-browser wait $((SECS * 1000)) >/dev/null
  agent-browser screenshot "${OUT%.json}-leg$n.jpg" >/dev/null || true
  agent-browser eval "window.__soak.stop()" >/dev/null
done
agent-browser eval "window.__soak.report()" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let v=JSON.parse(s);if(typeof v==="string")v=JSON.parse(v);process.stdout.write(JSON.stringify(v,null,1));})' > "$OUT"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node -e 'const r=require(process.argv[1]);console.log(JSON.stringify({simSeconds:r.simSeconds,counts:r.counts,maxDyPerTick:r.maxDyPerTick,teleportsHome:r.teleportsHome,slots:r.slots,legs:r.legs,campSeconds:r.campSeconds}))' "$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"
