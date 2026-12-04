#!/usr/bin/env bash
# Camera bot (lane R): walks every road, rides the forest roads on the horse and walks every route of
# the mines, the canopy and the Heartwood with the real controller and camera rig, turning the view a
# full circle every few metres; counts frames with the lens in or by a trunk, root, rock, crown or
# building, and frames where foliage covers the hunter (scripts/cambot.js).
# Usage: scripts/cam.sh <out.json> [init-opts-json]
#   e.g. PH_PORT=5600 scripts/cam.sh out/cam-before.json
#        PH_PORT=5600 scripts/cam.sh out/cam.json '{"realms":[],"maxRoads":6}'   (a quick run)
set -euo pipefail
OUT="$1"
OPTS="${2-}"
if [ -z "$OPTS" ]; then OPTS='{}'; fi
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
# a long route runs in one call: give it time
export AGENT_BROWSER_DEFAULT_TIMEOUT="${AGENT_BROWSER_DEFAULT_TIMEOUT:-180000}"
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$(dirname "$OUT")"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 1280 800 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?new&nohud&ui=desktop" >/dev/null
for i in $(seq 1 60); do
  r=$(agent-browser eval "!!(window.__ph && window.__ph.director)" 2>/dev/null || true)
  [ "$r" = "true" ] && break; sleep 2
done
sleep 3
agent-browser eval "$(cat "$DIR/cambot.js")" >/dev/null
echo "routes: $(agent-browser eval "window.__cam.init($OPTS)")"
T0=$(date +%s)
while :; do
  r=$(agent-browser eval "window.__cam.next(8000)")
  echo "  $r"
  case "$r" in *done*) ;; *) echo "bot lost: $r"; break ;; esac
  d=$(echo "$r" | sed -E 's/.*\\?"done\\?":([0-9]+).*/\1/'); o=$(echo "$r" | sed -E 's/.*\\?"of\\?":([0-9]+).*/\1/')
  [ "$d" -ge "$o" ] && break
done
echo "wall: $(( $(date +%s) - T0 )) s"
agent-browser eval "window.__cam.report()" > "$OUT.raw"
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node -e "const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8').trim();if(s.startsWith('\"'))s=JSON.parse(s);const j=JSON.parse(s);fs.writeFileSync(process.argv[2],JSON.stringify(j));console.log(JSON.stringify(j.all));console.log('pop causes',JSON.stringify(j.causes||{}));for(const k in j.by){const b=j.by[k];console.log(k.padEnd(10),JSON.stringify({m:b.metres,frames:b.frames,inside:b.inside,near:b.near,crown:b.crown,ground:b.ground,pop:b.pop,lookPop:b.lookPop,sampled:b.sampled,foliage:b.foliage,stuck:b.stuck,err:b.errors}),JSON.stringify(b.labels),JSON.stringify(b.causes||{}))}" "$OUT.raw" "$OUT"
rm -f "$OUT.raw"
