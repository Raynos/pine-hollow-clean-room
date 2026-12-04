#!/usr/bin/env bash
# The enemy people's contact sheet (src/world/personrig.ts): the poacher, the trapper and Garrick Vane side by
# side in the zoo, through their poses, then Garrick's own wind-ups. One browser session, time held still and
# stepped from the console (__zoo in src/main.ts).
# Usage: PH_PORT=<port> scripts/poachers-sheet.sh <out.jpg> [workdir]
set -euo pipefail
OUT="$1"; DIR="${2:-$(mktemp -d)}"; mkdir -p "$DIR"
: "${PH_PORT:?set PH_PORT to the port your own test server printed}"
export AGENT_BROWSER_SESSION="${PH_SESSION:-pine-hollow-$PH_PORT}"
export AGENT_BROWSER_SCREENSHOT_FORMAT=jpeg AGENT_BROWSER_SCREENSHOT_QUALITY=90
W="${SHEET_W:-900}"; H="${SHEET_H:-620}"
# three people 1.6 m apart on the South Track, facing 34 degrees off the lens; the camera 6 m off
TRIO="zoo=idle&zi=14&zn=3&zg=1.6&zh&nohud&at=2,232&look=0.6,227,4.3,0,1.2,0.9"
SOLO="zoo=idle&zi=16&zn=1&zh&nohud&at=2,232&look=-1,227,3.6,0.35,1.25,0.95"
AIM="{ar_gunner:'rifle',ar_skirm:'pistols',b_chief:'vane_shot'}"
THR="{ar_gunner:'butt',ar_skirm:'firepot',b_chief:'vane_firepot'}"
P="const Z=window.__zoo;"
FRAMES=(
  "trio|idle|$P Z.pose({state:'idle',aggro:false}); Z.adv(2.5)"
  "trio|patrol|$P Z.pose({state:'wander',aggro:false}); Z.adv(0.9)"
  "trio|notice|$P Z.pose({state:'idle',aggro:false}); Z.adv(1); Z.pose({state:'alert',dur:0.6}); Z.adv(0.16)"
  "trio|run|$P Z.pose({state:'chase'}); Z.adv(0.75)"
  "trio|aim (the tell)|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:$AIM,dur:0.8}); Z.adv(0.72)"
  "trio|fire|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:$AIM,dur:0.8}); Z.adv(0.8); Z.pose({state:'attack',atk:$AIM,dur:0.4}); Z.adv(0.035)"
  "trio|reload / work|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:$AIM,dur:0.8}); Z.adv(0.8); Z.pose({state:'attack',atk:$AIM,dur:0.1}); Z.adv(0.1); Z.pose({state:'recover',atk:$AIM,dur:0.6}); Z.adv(0.22)"
  "trio|throw wind-up (butt)|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:$THR,dur:0.7}); Z.adv(0.66)"
  "trio|throw release|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:$THR,dur:0.7}); Z.adv(0.7); Z.pose({state:'attack',atk:$THR,dur:0.2}); Z.adv(0.1)"
  "trio|hit|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'stagger',dur:0.4,hit:0.8}); Z.adv(0.07)"
  "trio|death: knees|$P Z.pose({state:'strafe'}); Z.adv(0.5); Z.pose({state:'dying',dur:1.5}); Z.adv(0.27)"
  "trio|death: falling|$P Z.pose({state:'strafe'}); Z.adv(0.5); Z.pose({state:'dying',dur:1.5}); Z.adv(0.5)"
  "trio|death: down|$P Z.pose({state:'strafe'}); Z.adv(0.5); Z.pose({state:'dying',dur:1.5}); Z.adv(0.8)"
  "trio|death: dissolve|$P Z.pose({state:'strafe'}); Z.adv(0.5); Z.pose({state:'dying',dur:1.5}); Z.adv(1.12)"
  "solo|Garrick: fan wind-up|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:'vane_fan',dur:1.4}); Z.adv(1.2)"
  "solo|Garrick: kick wind-up|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:'vane_kick',dur:1.4}); Z.adv(1.3)"
  "solo|Garrick: kick|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:'vane_kick',dur:1.4}); Z.adv(1.4); Z.pose({state:'attack',atk:'vane_kick',dur:0.2}); Z.adv(0.1)"
  "solo|Garrick: keg wind-up|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:'vane_barrel',dur:1.8}); Z.adv(1.6)"
  "solo|Garrick: keg slam|$P Z.pose({state:'strafe'}); Z.adv(0.6); Z.pose({state:'windup',atk:'vane_barrel',dur:1.8}); Z.adv(1.8); Z.pose({state:'attack',atk:'vane_barrel',dur:0.3}); Z.adv(0.18)"
  "solo|Garrick: taunt|$P Z.pose({state:'alert',dur:1.4}); Z.adv(0.8)"
)
open_at() { agent-browser open "http://localhost:${PH_PORT}/?$1" >/dev/null; agent-browser wait 7000 >/dev/null; }
for i in 1 2 3; do agent-browser open "about:blank" >/dev/null 2>&1 && break; sleep 2; done
agent-browser set viewport "$W" "$H" 1 >/dev/null
ARGS=(); cur=""; n=0
for f in "${FRAMES[@]}"; do
  IFS='|' read -r where label js <<< "$f"
  url=$([ "$where" = trio ] && echo "$TRIO" || echo "$SOLO")
  # a fresh page for every frame: the springs and the cloth start from rest each time
  open_at "$url"; cur="$url"
  agent-browser eval "$js" >/dev/null || echo "eval failed: $label"
  agent-browser wait 700 >/dev/null
  n=$((n + 1)); file="$DIR/$(printf '%02d' $n).jpg"
  agent-browser screenshot "$file" >/dev/null
  ARGS+=("$label=$file")
done
agent-browser errors 2>/dev/null | head -10 || true
agent-browser close >/dev/null
node "$(dirname "$0")/sheet.mjs" "$OUT" 4 480 "${ARGS[@]}"
echo "$OUT"
