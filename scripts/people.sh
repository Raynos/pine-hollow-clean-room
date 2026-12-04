#!/usr/bin/env bash
# People bot: runs the townsfolk's rounds and the hunters' bodies at Hollow Lodge for some game
# minutes (scripts/peoplebot.js) and counts frames where a person overlaps a collider or another
# person. Writes <out>.json.
# Usage: PH_PORT=<port> scripts/people.sh <out-base> [init-opts-json]
#   e.g. PH_PORT=5831 scripts/people.sh docs/media/v2/stage3/people '{"minutes":5}'
set -euo pipefail
OUT="$1"; OPTS="${2:-{\}}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$(dirname "$OUT")"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 320 240 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?new&nohud&at=-50,128,0" >/dev/null
for i in $(seq 1 90); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.life && window.__ph.life.town)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
agent-browser eval "$(cat "$DIR/peoplebot.js")" >/dev/null
echo "init: $(agent-browser eval "window.__people.init($OPTS)")"
T0=$(date +%s)
while :; do
  r=$(agent-browser eval "window.__people.run(20000)")
  echo "  $r"
  case "$r" in *frames*) ;; *) echo "bot lost: $r"; break ;; esac
  t=$(echo "$r" | sed -E 's/.*\\?"t\\?":([0-9.]+).*/\1/'); o=$(echo "$r" | sed -E 's/.*\\?"of\\?":([0-9.]+).*/\1/')
  awk "BEGIN{exit !($t >= $o)}" && break
done
echo "wall: $(( $(date +%s) - T0 )) s"
agent-browser eval "window.__people.report()" > "$OUT.raw"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node -e "let r=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')); if (typeof r==='string') r=JSON.parse(r); require('fs').writeFileSync(process.argv[2], JSON.stringify(r,null,1)); console.log(JSON.stringify({ seconds: r.gameSeconds, frames: r.frames, badFrames: r.badFrames, counts: r.counts, watched: r.watched, asides: r.asides, steps: r.steps }))" "$OUT.raw" "$OUT.json"
rm -f "$OUT.raw"
