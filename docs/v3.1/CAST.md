# After the Rain · Faces and motion

[V3.1 design](PLAN.md) · [Previous cast review](../v3/production/CAST.md) · [Focused tests](checks/cast.txt)

![Maren in front, three-quarter and profile views. V3 is above, V3.1 below.](frames/cast-study.jpg)

## The eye line

V3's upper lid rotated into the eye. The [old closed pose](frames/cast-old-blink.jpg) still shows both pupils. The rim now travels down and out over the cornea, with the two corners pinned. Each face starts its blink cycle at a different phase. While listening, the character briefly looks aside and back at the other speaker. The original recorded amplitude still drives the jaw. [Maren on the porch](frames/cast-maren.jpg) shows the neutral expression. The [speech detail](frames/cast-speech.jpg) uses a posed jaw and rounded vowel to inspect the lining.

![Twelve consecutive frames of Maren blinking in the running game, 30 frames per second](frames/cast-blink.jpg)

The first repair worked for Maren. A ray through the centre of each eye found exposed corneas on the elf during closure. Increasing forward clearance and shortening the descent fixed that second case. The [regression test](../../tests/cast-face.test.mjs) checks two open and two closed frames against actual skinned triangles for Maren, an elf, a dwarf, the miller and an enlarged eye shape at both detail levels. It also checks a silent jaw.

## Silhouettes

The revised socket rolls continuously into the cheek. Brows taper toward the temples. The ear has a raised rim, a recessed bowl and a lobe at the earring pin. The corneal reflection widens and dims at distance. Hair follows the same part across detail levels, with shorter locks visible up close. The close body mesh changed from 23,890 to 24,746 triangles for Maren, from 13,798 to 15,428 for Tobin and from 13,744 to 14,926 for Sorrel. No extra material or draw pass is required.

An independent review flagged the ledge under Tobin's chin. The [two cheek and profile checks](frames/cast-beard.jpg) show the first attempt above and the revised version below. The cheek and chin now share one surface. Root positions are staggered, and the sideburn turns under the jaw before reaching the throat.

## How the frames were checked

The dialogue fixture uses [the lens test](../../scripts/lensbot.js) with its normal 1.8 m separation. It settles each view for four seconds at 30 Hz. Maren uses approach 3, Tobin 1 and Sorrel 2. Captures use the gameplay renderer with the HUD hidden. The comparison sheet moves the lens in to 1.01 m at three angles for inspection. The portrait checks use [Maren](frames/cast-maren-phone.jpg), [Tobin](frames/cast-tobin-phone.jpg) and [Sorrel](frames/cast-sorrel-phone.jpg) at 402 × 874 on the phone tier.

TypeScript and 26 focused tests passed. One desktop preview lost the pine foliage during a network change. A clean reload restored the trees. The [test log](checks/cast.txt) includes a warning about multiple Three.js instances in the test harness. These are emulated phone checks. The speech animation still lacks per-phoneme tracks. Tight profile crops can reveal the segmented temple lock and a sharp edge on the moustache.
