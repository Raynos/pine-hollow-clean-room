#!/usr/bin/env bash
# Opens the game, runs JS expressions in the page one after another and prints what each returns.
# Usage: PH_PORT=<port> scripts/probe.sh <url-query> <wait-ms> <js-1> [js-2 ...]
set -euo pipefail
QUERY="$1"; WAIT="$2"; shift 2
: "${PH_PORT:?set PH_PORT to the port your own test server printed}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-probe-$PH_PORT}"
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport 640 400 1 >/dev/null
agent-browser open "http://localhost:${PH_PORT}/?${QUERY}" >/dev/null
agent-browser wait "$WAIT" >/dev/null
for JS in "$@"; do agent-browser eval "$JS" || true; done
agent-browser errors 2>/dev/null | head -12 || true
agent-browser close >/dev/null
