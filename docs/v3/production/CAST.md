# Cast and motion review

These are raw canvas frames from the running game during the production pass. Chrome rendered at 1216 × 760 or 402 × 874 with a render scale of one. The DOM interface is outside the canvas. The portrait captures use Chrome's phone emulation. Physical phone performance remains unverified.

| Sequence | Moments to compare |
| --- | --- |
| Walk from the opening spawn | [Before](frames/ranger-before.jpg) · [Walk](frames/ranger-walk.jpg) · [67 ms later](frames/ranger-stride.jpg) · [Portrait](frames/ranger-phone.jpg) |
| At the lodge | [Study](frames/maren-amber.jpg) · [Shared grip](frames/maren-handoff.jpg) · [67 ms later](frames/maren-release.jpg) · [Portrait](frames/maren-phone.jpg) |
| At the blind | [Decline help](frames/willem-refuse.jpg) · [Descend](frames/willem-stairs.jpg) · [Reach ground](frames/willem-ground.jpg) |

The ranger's copper collar, diagonal strap, moving rifle and two ochre bands give the eye landmarks while the cloth folds. The body, cloak and equipment total 19,688 triangles on desktop and 12,084 on the phone setting at spawn. Maren's close body mesh uses 23,890 triangles including the swept locks, fingers and face. Her hands release a single revolver as it changes parents. A shoulder edge can still overlap the sleeve on full extension. The face uses recorded amplitude with authored expressions, gaze and selected rounded vowels. Most dialogue shares a few poses. There is no phoneme track.

For repeatable pose checks the frame loop advanced in 1/30 s increments. At the lodge the fixture placed the ranger 1.26 m east and 1 m north of Maren, invoked the real report lines with speech muted and left framing to the game. A separate run used the playback clock. The close transfer succeeded in both. The test in `tests/warden.test.mjs` measures the weapon's world position through the change of hands.

For the rescue the fixture advanced the quest to the stag, placed the ranger at (118, 159) with camera yaw −0.67 and pitch 0.34, then completed the objective directly. This exercises the result shared by the hunt and lure. At 4.57 s Willem waves off help, at 8.83 s he is on the steps and at 10.47 s he reaches the ground. At 12.63 s he has seven waypoints. His route gains an eighth as he sidesteps the stationary player. This scene runs under player camera control. Pine branches can obscure his face and the rail grip is approximate. Moving out of range, reaching camp, reloading on the return objective or a failed route restores the existing camp speaker. No escort timer blocks the next objective.

The focused test run passed 21 cases across `rescue`, `tanner`, `warden`, `speech`, `placement` and `cape`. The [character plan](../PERFORMANCE-PLAN.md) describes the wider art, casting and choreography work that remains.
