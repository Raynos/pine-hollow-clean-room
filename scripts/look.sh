#!/usr/bin/env bash
# Opens the game at phone size in one reusable agent-browser session, screenshots it, and closes the browser.
# Usage: scripts/look.sh <out.jpg> [url-query] [wait-ms] [w] [h] [scale] [js-to-eval-before-shot]
set -euo pipefail
OUT="$1"; QUERY="${2:-}"; WAIT="${3:-6000}"; W="${4:-402}"; H="${5:-874}"; SCALE="${6:-2}"; JS="${7:-}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg
export AGENT_BROWSER_SCREENSHOT_QUALITY=88
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport "$W" "$H" "$SCALE" >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait "$WAIT" >/dev/null
if [ -n "$JS" ]; then agent-browser eval "$JS" || true; agent-browser wait 1200 >/dev/null; fi
agent-browser screenshot "$OUT" >/dev/null
agent-browser errors 2>/dev/null | head -20 || true
agent-browser console 2>/dev/null | grep -i -E "error|warn|THREE" | head -20 || true
agent-browser eval "(() => { const p = window.__ph; if (!p) return 'no __ph'; const i = p.gfx.renderer.info; return JSON.stringify({ calls: i.render.calls, tris: i.render.triangles, res: p.gfx.pixelRatio, ms: p.gfx['frameMs'] }); })()" 2>/dev/null || true
agent-browser close >/dev/null
