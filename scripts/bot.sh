#!/usr/bin/env bash
# Runs the play-test bot (scripts/bot.js) and takes a screenshot every <delay-ms>; prints the bot's quest log.
# Usage: scripts/bot.sh <out.jpg> <url-query> <w> <h> <scale> <shots> <delay-ms> [pre-js]
set -euo pipefail
OUT="$1"; QUERY="$2"; W="$3"; H="$4"; SCALE="$5"; N="$6"; DELAY="$7"; PRE="${8:-1}"
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg
export AGENT_BROWSER_SCREENSHOT_QUALITY=84
DIR="$(cd "$(dirname "$0")" && pwd)"
TMP="$(dirname "$OUT")/.bot-$$"; mkdir -p "$TMP"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport "$W" "$H" "$SCALE" >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait 9000 >/dev/null
agent-browser eval "$PRE" >/dev/null 2>&1 || true
agent-browser eval "$(cat "$DIR/bot.js")" 2>&1 | tail -1
FILES=()
for n in $(seq 1 "$N"); do
  agent-browser wait "$DELAY" >/dev/null
  agent-browser screenshot "$TMP/$n.jpg" >/dev/null
  FILES+=("$TMP/$n.jpg")
done
agent-browser eval "(() => { const p = window.__ph, b = window.__bot; if (!p || !b) return 'page reloaded: bot lost'; const P = p.game.player; return JSON.stringify({ log: b.log, level: P.level, hp: Math.round(P.hp), coins: P.coins, deaths: P.deaths, pos: [p.player.body.position.x, p.player.body.position.y, p.player.body.position.z].map(Math.round), ms: p.gfx['frameMs'] }); })()" 2>/dev/null || true
agent-browser errors 2>/dev/null | head -8 || true
agent-browser close >/dev/null
node "$DIR/montage.mjs" "$OUT" "${FILES[@]}"
rm -rf "$TMP"
