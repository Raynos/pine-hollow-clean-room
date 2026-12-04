#!/usr/bin/env bash
# Live sound check: plays a scripted minute in the real game (scripts/audio-live.js) and prints, per
# sound id, how often it was asked for and how often a voice really started, the page errors, the
# most voices alive at once, and which footstep and space each place gave.
# Usage: PH_PORT=<port> scripts/audio-live.sh [out.json]
set -euo pipefail
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock --port <free port>)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-ph-audio-live-$PH_PORT}"
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="${1:-/dev/stdout}"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 640 400 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?new&all&w=rifle" >/dev/null
for i in $(seq 1 90); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director && window.__ph.mount)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
agent-browser click canvas >/dev/null 2>&1 || true     # a gesture: lets the AudioContext start
agent-browser eval "$(cat "$DIR/audio-live.js")" >/dev/null
agent-browser eval "window.__audioLive.run().then((r) => { window.__audioLiveOut = r; }, (e) => { window.__audioLiveOut = JSON.stringify({ error: String(e) }); }); 'started'" >/dev/null
for i in $(seq 1 120); do
  sleep 2
  r=$(agent-browser eval "window.__audioLiveOut ? 'done' : 'wait'" 2>/dev/null || true)
  case "$r" in *done*) break ;; esac
done
agent-browser eval "window.__audioLiveOut || '{}'" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let v=JSON.parse(s);if(typeof v==="string")v=JSON.parse(v);console.log(JSON.stringify(v,null,1))})' > "$OUT"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
