# V3.1 · Family Crossing

[First visit](frames/crossing-calf.jpg) · [Return sequence](frames/crossing-return.jpg) · [Desktop play](frames/crossing-hud.jpg) · [Portrait play](frames/crossing-portrait.jpg)

![The doe looks back while her calf lifts its muzzle on the restored South Track](frames/crossing-pause.jpg)

## Finding the family

From a fresh start on South Track, tap **C**, walk forward about 3.5 m with **W**, release and wait. Look just right of the road. The doe listens, steps out and checks behind her. The spotted calf comes through the ferns a moment later. Step a little left for a clearer view. Moving straight ahead in third person briefly puts the ranger between the camera and the calf.

Try **Shift + W** from the same start. Both flee, with a short delay before the calf follows. Even during a calm crossing, getting too close or firing nearby can scare them. Leaving the forest or moving more than 60 m from the crossing resets the encounter for a later visit.

After restoration, the family stands closer to the open road. The [first study](frames/crossing-study.jpg) showed the calf catching up until the two outlines merged. After review, the doe takes two strides and the calf three. They stop about 2.3 m apart for 1.52 seconds. The doe looks back and the calf raises its muzzle. The doe moves first so the calf stays visible as they leave.

## Movement and cost

The [encounter](../../src/game/crossing.ts) tracks the nearer animal. On the first visit a crouching player within 8.6 m can see the crossing after 0.78 seconds. Standing still takes 1.45 seconds. After restoration the distance increases to 10 m and the wait falls to 0.62 seconds. The animals have no combat targets, collision, rewards or saved state.

The [rendering code](../../src/world/crossing.ts) adapts the game's skinned stag, with antlers removed, independently moving ears and a spotted coat for the calf. Each grounded hoof keeps a position on the terrain while the joints adjust to the moving body. Two skins, two contact patches and one shadow pass for both skins total 19,840 triangles. The meshes are reused across visits.

## Verification

* [Keyboard run](checks/crossing-walk.txt) records the behavior, elapsed seconds, seconds since departure, player position, crouch state and each animal's x position. The fresh-start desktop and phone-tier portrait runs both produced a calm crossing near z 222.5. Sprinting produced flight by z 224.82. The portrait check used an emulated 402 × 874 viewport and keyboard input. Physical touch controls and the mix of breath and footfalls remain unverified.
* [Three adjacent frames](frames/crossing-hooves.jpg) show the restored pause at 30 Hz. The close views used a camera at (0.3, 17.91, 222) looking at (0.1, 16.95, 216) with a 36° vertical field of view. For these studies the ranger was hidden, the encounter was stepped separately and restoration was set directly. The stills predate a small correction to the torso lift during flight.
* Run `node --test tests/crossing.test.mjs` for the [five tests](../../tests/crossing.test.mjs). The [recorded run](checks/crossing-tests.txt) compares 8,566 consecutive pairs of planted hoof positions at 30 and 60 Hz. Maximum movement was 0.106 mm between samples. Maximum vertical deviation from terrain was 5.25 mm including the intended 5 mm sole depth. These measurements use the model's bone transforms over the visible road, up to nine seconds or x −7 per animal. The Node harness emitted a duplicate Three.js import warning.
