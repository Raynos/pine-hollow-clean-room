# Alder Mill · Receiving timber at Brakkenhold

Once the dam and wheel jobs open the crossing, look for Agnes’s three cuts at the mill, then follow the gate trail. On the right of the rails a receiver [lifts a lantern to the tally](frames/gate-tally.jpg), [sounds the upper board twice](frames/gate-sounding.jpg) and [checks a board lower in the stack](frames/gate-phone.jpg). Both objects sit on the worker’s hand bones. A light from the existing pool follows the lantern, and the tap comes from the struck end of the plank. Listen for the lower pitch on the third tap.

The [delivery](../../../src/world/millwork.ts) uses the [crossing state](../../../src/world/works.ts) that also controls the refit discount. The inspection repeats every 11 seconds on the saved journey clock. Continue restores that clock rounded to the nearest second. Approaching after time away resumes the work without replaying missed sounds. Leaving puts out the light and hides the worker. The wagon remains parked, and the trip from the mill still happens off camera. The worker has no dialogue or collision.

## Contact check

![Tally, approach to first contact, strike, rebound, lower strike and rest](frames/gate-strike.jpg)

The first preview showed the hand crossing the edge of a longer board and the second swing falling 5 cm short. I moved the marked boards proud of their neighbours and shortened the second windup. The three upper strike samples above use 2.417, 2.450 and 2.483 seconds. The [rig test](../../../tests/delivery.test.mjs) now requires the centre of the striking face to come within 2 mm of the cue at all three contacts on both character rigs. It checks windup distance, cue count, re-entry and light cleanup. [Six focused tests passed](checks/delivery-tests.txt) and TypeScript passed.

For the browser check I completed both jobs through a quest fixture and sampled the journey clock with the HUD hidden. Desktop used a 1440 × 900 viewport and `?at=116,-96,0&look=118.94,-99.2,2.11,.59,1.56,1.26&fov=45`. Portrait used a 402 × 874 viewport at 2× with `look=118.94,-99.2,3.24,1.01,1.50,1.02` on the phone tier. The highest sampled counts were 235 draws and 1,078,447 triangles on desktop, 180 draws and 420,839 triangles on portrait. Both captures had a live light assigned to the lantern. These are staged browser views. I have not measured thermal performance or judged the mix through a phone speaker. The lantern handle meets the fingers loosely in profile and a trouser seam shows through the side of the tunic.
