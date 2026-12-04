# The fixed cameras of the frame budget (docs/PERF.md), sourced by scripts/perf.sh and scripts/perf-shots.sh.
# One per line: name | forest view (counts toward the budget) | god mode | query | setup js (run once, early)
# The tier part of the query (&tier=..&ui=..) is added by the caller. Absolute cameras use
# ?cam=x,y,z,yaw,pitch&abs; their setup puts the hunter in that realm, so its light and streaming follow.
PUT() { echo "(()=>{const p=__ph;p.player.teleport($1,$2,$3);p.rig.snap(p.player.body.position);return 'put'})()"; }
CAMS=(
  "first|1|0|all&lvl=1&nohud|"
  "lodge|1|0|all&lvl=2&nohud&at=-40,128,0.6|"
  "heartpine|1|0|all&lvl=4&nohud&at=-57,38,0&look=0,0,64.9,-0.983,1.6,40|"
  "fight|1|1|all&lvl=5&nohud&at=-119.9,-66.4,-2.08|"
  "mines|0|0|all&lvl=8&nohud&cam=74,-55,-25,1.849,-0.136&abs|$(PUT 77 -57.8 -26)"
  "canopy|0|0|all&lvl=12&nohud&cam=-3.5,134.5,33.9,-0.083,-0.244&abs|$(PUT -2.5 130.8 24.9)"
  "heartwood|0|0|all&lvl=14&nohud&cam=0.8,106.4,8.9,0,-0.2&abs|$(PUT 0.8 103.6 4)"
)
# Optional approach replays advance the hunter along the authored centreline.
# The fixed clock holds the final sample still for 90 frames before capture.
if [ "${PH_APPROACH:-0}" = 1 ]; then
  for route in lift climb; do
    for part in 25 60 95; do
      setup="(()=>{const p=__ph, a='$route'==='lift'?__canopy.lift:__canopy.routes().find(r=>r.id==='climb').pts;window.__perfWalk=f=>{const t=Math.min(1,f/510)*$part/100*(a.length-1),i=Math.floor(t),j=Math.min(i+1,a.length-1),v=a[i].map((x,k)=>x+(a[j][k]-x)*(t-i));p.player.teleport(v[0],v[1]+0.1,v[2]);p.rig.yaw=Math.atan2(a[i][0]-a[j][0],a[i][2]-a[j][2]);p.rig.snap(p.player.body.position)}})()"
      CAMS+=("$route-$part|0|1|all&lvl=15&nohud|$setup")
    done
  done
fi
# viewport and tier query per tier
tier_vp() { if [ "$1" = phone ]; then echo "402 874 2"; else echo "1536 1024 1"; fi; }
tier_q() { if [ "$1" = phone ]; then echo "&tier=phone&ui=portrait"; else echo "&tier=desktop&ui=desktop"; fi; }
