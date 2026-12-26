# V3.1 · Family Crossing

[First visit](frames/crossing-calf.jpg) · [Return sequence](frames/crossing-return.jpg) · [Desktop play](frames/crossing-hud.jpg) · [Portrait play](frames/crossing-portrait.jpg)

![The doe looks back while her calf lifts its muzzle on the restored South Track](frames/crossing-pause.jpg)

## Finding the family

From a fresh start on South Track, tap **C**, walk forward about 3.5 m with **W**, release and wait. Look just right of the road. The doe listens, steps out and checks behind her. The spotted calf comes through the ferns a moment later. Step a little left for a clearer view. Moving straight ahead in third person briefly puts the ranger between the camera and the calf.

Try **Shift + W** from the same start. Both flee, with a short delay before the calf follows. Even during a calm crossing, getting too close or firing nearby can scare them. Leaving the forest or moving more than 60 m from the crossing resets the encounter for a later visit.

After restoration, the family stands closer to the open road. The [first study](frames/crossing-study.jpg) showed the calf catching up until the two outlines merged. After review, the doe takes two strides and the calf three. They stop about 2.3 m apart for 1.52 seconds. The doe looks back and the calf raises its muzzle. The doe moves first so the calf stays visible as they leave.

## Movement and cost

The [encounter](../../src/game/crossing.ts) tracks the nearer animal. On the first visit a crouching player within 8.6 m can see the crossing after 0.78 seconds. Standing still takes 1.45 seconds. After restoration the distance increases to 10 m and the wait falls to 0.62 seconds. The animals have no combat targets, collision, rewards or saved state.

The [rendering code](../../src/world/crossing.ts) adapts the game's skinned stag, with antlers removed, independently moving ears and a spotted coat for the calf. Each grounded hoof keeps a position on the terrain while the joints adjust to the moving body. The meshes are reused across visits.

[Profile comparison](frames/crossing-profile.jpg) places the earlier rig on the left and the revised version on the right at matching points in the stride. A close review of the film showed a hard circular seam where the forelegs met the body. The shoulder skin now runs down over the elbow, with the weight shifting from chest to forearm at each section. A crease remains visible when a foreleg folds tightly on the return stroke. Both animals have a rounder muzzle, a fuller lower jaw and a small glossy horizontal pupil. The wider, darker shadow beneath the belly lightens when the animal leaves the ground.

The [hind leg comparison](frames/crossing-hindleg.jpg) shows two sets of consecutive frames. The original is above the revision in each pair. At frames 44–46 the lifted leg folded to a sharp point. At 175–177 the thigh disappeared into the flank. The new skin curves from the haunch over the stifle (the forward-facing joint above the hock). That fold now passes outside the belly. The pale rump marking stays near the tail. I checked frames 44–46, 105–107 and 175–183 using the earlier film camera offset of 2.1 m. The comparison crops a 3840-pixel-wide original and a 2880-pixel-wide preview to the same composition.

The first rig used 4,940 triangles per animal. The face and shoulder pass brought that to 5,948 and the hind leg pass added 944. Two 6,892-triangle skins, two contact patches and a shadow pass for both skins total 27,648 triangles. Draw count and stride timing stay the same.

## Verification

* [Keyboard run](checks/crossing-walk.txt) records the behavior, elapsed seconds, seconds since departure, player position, crouch state and each animal's x position. The fresh-start desktop and phone-tier portrait runs both produced a calm crossing near z 222.5. Sprinting produced flight by z 224.82. The portrait check used an emulated 402 × 874 viewport and keyboard input. Physical touch controls and the mix of breath and footfalls remain unverified.
* [Three adjacent frames](frames/crossing-hooves.jpg) show the restored pause at 30 Hz. The close views used a camera at (0.3, 17.91, 222) looking at (0.1, 16.95, 216) with a 36° vertical field of view. For these studies the ranger was hidden, the encounter was stepped separately and restoration was set directly. The desktop and portrait input captures predate the later anatomy passes.
* Run `node --test tests/crossing.test.mjs` for the [six tests](../../tests/crossing.test.mjs). The [recorded run](checks/crossing-tests.txt) compares 8,566 consecutive pairs of planted hoof positions at 30 and 60 Hz. Maximum movement was 0.106 mm between samples. Maximum vertical deviation from terrain was 5.25 mm including the intended 5 mm sole depth. These measurements use the model's bone transforms over the visible road, up to nine seconds or x −7 per animal. The restored sequence also checks both stifles on both animals over 240 frames. Across 960 samples the outer skin of the middle of the fold cleared the widest part of the trunk by at least 8.64 mm. The Node harness emitted a duplicate Three.js import warning.
