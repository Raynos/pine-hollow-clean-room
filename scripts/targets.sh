#!/usr/bin/env bash
# Shoots the game at the fixed cameras the target mockups were made from (docs/media/v2/targets/now-*.jpg,
# target-*.png), so a graphics pass can be judged against its target.
# Usage: PH_PORT=<port> scripts/targets.sh <out-dir> [name ...]     (no names: all of them)
set -euo pipefail
OUT="$1"; shift || true
: "${PH_PORT:?set PH_PORT to the port your own test server printed (start one with: PH_NOHMR=1 npx vite --bypass-lock)}"
DIR="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"
FP="__ph.rig.wantFP=true;__ph.rig.fp=1"
shot() { # name query [js]
  if [ "${#WANT[@]}" -gt 0 ]; then local ok=0; for w in "${WANT[@]}"; do [ "$w" = "$1" ] && ok=1; done; [ "$ok" = 1 ] || return 0; fi
  "$DIR/look.sh" "$OUT/$1.jpg" "$2" 8000 1536 1024 1 "${3:-}" >/dev/null 2>&1 || echo "failed: $1"
}
WANT=("$@")
shot first-frame "all&lvl=1&ui=desktop&nohud"
shot lodge "all&lvl=2&ui=desktop&nohud&at=-40,128,0.6"
shot rifle "all&lvl=2&ui=desktop&nohud&w=rifle&at=-40,128,0.6" "$FP"
shot rifle-aim "all&lvl=2&ui=desktop&nohud&w=rifle&at=-40,128,0.6" "$FP;__ph.dbg.aim=true"
shot hunter "all&lvl=2&ui=desktop&nohud&at=-40,128,0.6&look=-40,128,3.4,1.2,1.5,1.05"
shot wolf "all&lvl=4&ui=desktop&nohud&zoo=idle&zi=0&zn=1&at=-40,128,0&look=-43,123,2.5,-0.97,0.75,0.55"
shot horse "all&lvl=4&ui=desktop&nohud&zoo=idle&zm=1&zn=1&at=-40,128,0&look=-43,123,4,2.2,1.3,1.1"
shot title "attract=0"
# round 2 (the rest of round 2 is shot by: node tools/media/shoot.mjs --view d golden/<name>)
INSIDE="(async()=>{const m=await import('/src/world/plan.ts');const f=m.footprints().find(q=>q.b.id==='lodge');const d=m.doorOf(f),p=window.__ph;const x=d.x-d.nx*1.6,z=d.z-d.nz*1.6;p.player.teleport(x,d.y+0.1,z);p.rig.yaw=Math.atan2(d.nx,d.nz);p.rig.pitch=0.04;p.rig.snap(p.player.body.position);return 'in'})()"
shot lodge-interior "all&lvl=2&ui=desktop&nohud" "$INSIDE"
