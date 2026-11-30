#!/usr/bin/env bash
# Several screenshots from one browser session, joined into one contact sheet. Closes the browser when done.
# Usage: scripts/shots.sh <out.jpg> <url-query> <w> <h> <scale> <wait-ms> <js-1> [js-2 ...]
# Each js runs, then the page gets 1.2 s before its screenshot.
set -euo pipefail
OUT="$1"; QUERY="$2"; W="$3"; H="$4"; SCALE="$5"; WAIT="$6"; shift 6
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg
export AGENT_BROWSER_SCREENSHOT_QUALITY=86
TMP="$(dirname "$OUT")/.shots-$$"; mkdir -p "$TMP"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport "$W" "$H" "$SCALE" >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait "$WAIT" >/dev/null
n=0; FILES=()
for JS in "$@"; do
  n=$((n+1))
  agent-browser eval "$JS" >/dev/null 2>&1 || true
  agent-browser wait "${SHOT_DELAY:-1200}" >/dev/null
  agent-browser screenshot "$TMP/$n.jpg" >/dev/null
  FILES+=("$TMP/$n.jpg")
done
agent-browser errors 2>/dev/null | head -12 || true
agent-browser console 2>/dev/null | grep -i -E "error|warn" | head -12 || true
agent-browser eval "(() => { const p = window.__ph; if (!p) return 'no __ph'; const i = p.gfx.renderer.info; return JSON.stringify({ calls: i.render.calls, tris: i.render.triangles, res: p.gfx.pixelRatio, ms: p.gfx['frameMs'] }); })()" 2>/dev/null || true
agent-browser close >/dev/null
node "$(dirname "$0")/montage.mjs" "$OUT" "${FILES[@]}"
rm -rf "$TMP"
