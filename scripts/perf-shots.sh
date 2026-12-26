#!/usr/bin/env bash
# Repeatable stills of the frame-budget cameras (scripts/perf-cams.sh), for before / after proof of a cut.
# Each page runs on tools/media/init.js's fixed 60 Hz clock with a seeded Math.random and a fresh save; the
# camera's setup runs on frame 2 and the frame is frozen by default at frame 600 (10 s of game time), so two builds
# that draw the same thing give the same picture up to GPU noise. Compare two runs with scripts/perf-diff.mjs.
# Set PH_STILL_FRAME=96 for the early V3 art checks.
# Usage: PH_PORT=<port> [PERF_Q=&nocull=..] scripts/perf-shots.sh <out-dir> [-t desktop|phone|"desktop phone"] [camera ...]
set -uo pipefail
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
DIR="$(cd "$(dirname "$0")" && pwd)"
OUT="$1"; shift; TIERS="desktop phone"
if [ "${1:-}" = "-t" ]; then TIERS="$2"; shift 2; fi
mkdir -p "$OUT"
source "$DIR/perf-cams.sh"
FRAME="${PH_STILL_FRAME:-600}"
[[ "$FRAME" =~ ^[1-9][0-9]*$ ]] || { echo "PH_STILL_FRAME must be a positive integer" >&2; exit 2; }
TMP="$(mktemp -d)"; INIT="$TMP/init.js"
# the media clock, then a hook that reads its orders from the URL hash: { setup, god, freeze }
node -e '
const fs = require("fs"); const [init, out] = process.argv.slice(1);
const hook = `;(() => { const H = window.__media; if (!H) return;
  let c = {}; try { c = JSON.parse(decodeURIComponent(location.hash.slice(1)) || "{}"); } catch (e) {}
  // god: the hunter keeps full health, and the red hurt flash stays off (when a blow lands is not repeatable)
  H.pre = (f) => { const p = window.__ph; if (!p) return; if (c.god) { const P = p.game.player; P.hp = P.maxHp;
      if (!H.noHurt) { H.noHurt = true; Object.defineProperty(p.gfx.fx, "damage", { get: () => 0, set: () => {} }); } }
    if (c.setup && !H.didSetup && f >= 2) { H.didSetup = true; (0, eval)(c.setup); } window.__perfWalk?.(f); };
  H.post = (f) => { if (f >= (c.freeze || 600)) { H.freeze(); window.__shotDone = f; } };
})();`;
fs.writeFileSync(out, "window.__MEDIA_OPTS = { touch: false, virtualNow: true };\n" + fs.readFileSync(init, "utf8") + hook);
' "$DIR/../tools/media/init.js" "$INIT"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-perfshots-$PH_PORT}"
export AGENT_BROWSER_INIT_SCRIPTS="$INIT"
export AGENT_BROWSER_SCREENSHOT_FORMAT=png
agent-browser close >/dev/null 2>&1
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
WANT=("$@")
for tier in $TIERS; do
  agent-browser set viewport $(tier_vp "$tier") >/dev/null
  for c in "${CAMS[@]}"; do
    IFS='|' read -r name forest god query setup <<< "$c"
    if [ ${#WANT[@]} -gt 0 ]; then ok=0; for w in "${WANT[@]}"; do [ "$w" = "$name" ] && ok=1; done; [ $ok = 1 ] || continue; fi
    hash="$(node -e 'console.log(encodeURIComponent(JSON.stringify({ setup: process.argv[1] || undefined, god: process.argv[2] === "1", freeze: Number(process.argv[3]) })))' "$setup" "$god" "$FRAME")"
    agent-browser open "about:blank" >/dev/null 2>&1
    agent-browser open "http://localhost:${PH_PORT}/?media&${query}$(tier_q "$tier")${PERF_Q:-}#${hash}" >/dev/null || exit 1
    agent-browser wait 6000 >/dev/null
    for i in $(seq 1 60); do
      d="$(agent-browser eval "window.__shotDone || 0" 2>/dev/null)"; [ "${d:-0}" != 0 ] && break; sleep 0.5
    done
    [ "${d:-0}" = "$FRAME" ] || { echo "$name-$tier failed to reach frame $FRAME" >&2; exit 1; }
    agent-browser wait 300 >/dev/null
    agent-browser screenshot "$OUT/$name-$tier.png" >/dev/null && echo "$OUT/$name-$tier.png frame ${d:-?}"
    if [ -n "${PH_PAIR_DIR:-}" ]; then
      mkdir -p "$PH_PAIR_DIR"
      agent-browser eval '(()=>{const p=__ph;p.world.canopyOcclusion.enabled=false;p.gfx.render(0);return true})()' >/dev/null || exit 1
      agent-browser screenshot "$PH_PAIR_DIR/$name-$tier.png" >/dev/null || exit 1
    fi
  done
done
agent-browser close >/dev/null 2>&1
rm -rf "$TMP"
