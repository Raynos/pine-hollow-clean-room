#!/usr/bin/env bash
# Placement audit (scripts/auditbot.js): floating, buried and clashing solids, solids in roads and doorways.
# Writes the JSON report to <out.json> and prints the counts.
# Usage: PH_PORT=<port> scripts/audit.sh <out.json>
set -euo pipefail
OUT="$1"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-audit-$PH_PORT}"
DIR="$(cd "$(dirname "$0")" && pwd)"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 320 240 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?new&nohud" >/dev/null
for i in $(seq 1 60); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
agent-browser eval "$(cat "$DIR/auditbot.js")" >/dev/null
agent-browser eval "window.__audit.run()" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let v=JSON.parse(s);if(typeof v==="string")v=JSON.parse(v);require("fs").writeFileSync(process.argv[1],JSON.stringify(v,null,1));console.log("solids",v.solids,JSON.stringify(v.counts))})' "$OUT"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
