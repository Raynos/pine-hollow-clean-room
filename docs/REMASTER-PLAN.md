# Pine Hollow: the remaster plan and resume state

> Lane A of `docs/V2-PLAN.md`. Run by the graphics bible's §11
> (`docs/HOW-TO-GRAPHICS-BIBLE.md`); the look is `docs/LOOK.md`; the
> room's starting note is `docs/REMASTER.md`. Jake said start on
> 2026-12-03.

## Rows

| #  | Row                                         | State     |
|----|---------------------------------------------|-----------|
| 1  | Baseline: golden frames, first-play, costs  | started   |
| 2  | Declare the look (`docs/LOOK.md`)           | done      |
| 3  | Renderer spike, two hours (§11.4)           | done      |
| 4  | Name every patch (§1.8); the port waits     | not begun |
| 4b | Draw work: sun cascades, far blocks (§1.4)  | not begun |
| 5  | Lamps baked into a map (§2.8)               | not begun |
| 6  | Wrap light and a grey fill (§2.10)          | not begun |
| 7  | Tree crowns as geometry (§6.3, §6.10)       | not begun |
| 8  | Camera boom (§9, brasscap and showcase)     | done      |
| 9  | Surfaces (§4)                               | not begun |
| 10 | Form and far distance (§5)                  | not begun |
| 11 | Vegetation and water (§6)                   | not begun |
| 12 | Effects (§9) and the image (§10)            | not begun |

## The spike's answer

Run 2026-12-03, 45 minutes of the two-hour box. Branch
`worktree-agent-a90df57496bfd86e0` at `d891042` (kept, not merged).

**Pass.** The room runs on WebGPURenderer, on WebGPU and on its WebGL2
backend, with the same draws and triangles as WebGLRenderer in all five
views. Headless Chrome on an M5 Pro; no phone.

- Worst view, start track, desktop tier 1440x900: 911 draws, 2.90M
  triangles. Render call: WebGL 2.7 ms, WebGPU 6.4 ms, WebGPURenderer
  on WebGL2 6.9 to 7.9 ms. Phone tier at 402x874 (desktop viewport):
  750 draws, 2.4 against 6.4 ms.
- Across the five views the WebGPU render call costs 2.1 to 3.0 times
  WebGL. Both hold 16.7 ms a frame. GPU time not measured.
- The sun cascades are 447 of the 911 draws. Matching WebGL's CPU on
  WebGPU needs about 390 draws in the worst view.
- Ported in the spike behind `?gpu`: fog, sky, env map,
  patchMaterial's options, terrain, forest wind and leaf light, the
  canopy shade (a SunShadowNode subclass), motes as sprites, the grade
  and shafts.
- Left: 18 of 59 material keys (about 340 lines of GLSL; mines cave
  and heartwood are half), 7 ShaderMaterials, the second Points cloud,
  the view-model pass. Combat effects do not draw yet.
- Size: one session for the swap, one to finish, one for draw work.
  No data trap applies.
- GTAO and TRAA run (914 draws, 9.6 ms) but outline every bough card
  and lose the MSAA edges: wait for row 7.

### The decision (main session, 2026-12-03; Jake can overrule)

**Stay on WebGLRenderer for now (§1.8); keep the branch; decide the
swap again at stage 6.** The spike passed, and §11.4 says a pass
makes the swap the next row. It is not taken yet, for four reasons:

1. The render call costs 2.1 to 3.0 times the CPU at equal draws and
   no phone has measured either path (law 10).
2. Finishing is sized at two to three sessions of graphics work, and
   by Jake's staffing rule all graphics work is the main session's.
   Those sessions change nothing a player sees; the hunter, the
   creatures, the people and the rooms do.
3. Five lanes are adding shaders against WebGL right now (creature
   skin, the hunter, the weapon layer, effects, telegraphs). A swap
   in the middle makes every one of them carry two forms.
4. What the port buys (TRAA, node GTAO) needs tree crowns as
   geometry first (row 7), and both spoil the bough cards until then.

What is done instead: row 4 turns the 24 chunk replaces into named
GLSL functions in one module (the port's checklist, §1.8 step 2), and
row 4b does the draw work on WebGL, where it pays on either renderer:
sun cascades redrawn only when they must be (447 of 911 draws today),
then far blocks. Target about 400 draws in the worst view. With that
done and the content stable, the swap is one session against a named
list.

## Departures from the bible

- **Lane briefs link, not paste.** The bible says a lane brief
  carries its section pasted in. Here each lane works in its own
  checkout that holds the bible, is told the exact sections to read
  whole, and proves the read with its receipt in `docs/LOOK.md`.
  Reason: the sections run to hundreds of lines each and the receipt
  is the check that matters.
- **Subagents.** The bible caps a night at 20; Jake's cap is 3 Opus
  at once, with all Fable work done by the main session.
- **No single night.** V2 is staged over many sessions
  (`docs/V2-PLAN.md`, Stages); §11.3's three-hour limit per area
  before a critic round still holds.

## Open faults

- **The review's worst view was not reproduced.** The spike found at
  most 911 draws and 3.71M triangles; R1 quotes 942 and 4.37M.
- **Headless never picks the phone tier** (no coarse pointer), so
  every "phone" frame shot at 402x874 so far ran the desktop tier.
  The spike branch adds `?tier=phone`; lift that one line first.
- **Pine boughs have no collision**, so a branch can still cover
  the camera lens on the first walk (seen in the merged build).
