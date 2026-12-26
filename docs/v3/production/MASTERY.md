# The next outing

The first gold star in a career teaches a skill on both trails. The [hunting board](frames/mastery-board.jpg) describes it before departure and the journal remembers it. Existing stars work on Continue. Neither the career pin nor a base clear awards this skill. There is no new save field.

| Career | What changes on a return trip | What still takes practice |
|---|---|---|
| [Tracker](frames/mastery-tracker.jpg) | Read the range to Snowtip’s actual resting place. The tracker calls for a closer approach or a retreat at the edges of his sighting window. | Stay on foot and hold him in view from 6–24 m for 2.5 seconds. Crowding him or firing costs the star. |
| [Guide](frames/mastery-guide.jpg) | See the farther crew member’s distance and a warning past 12 m. | Stay within 15 m. Regroup within 5 m before each signal. Boarding a ride with the crew costs the star. Passing through the gate on foot is safe. |
| [Keeper](frames/mastery-keeper.jpg) | Read the length of the opening on approach. At the bud, the hand prompt counts down to green and then to closing. | Wait for green at each spring. A premature touch costs the star. The bud opens again for a base clear. |

## Checks

* Run `node --test tests/mastery.test.mjs tests/expeditions.test.mjs`. [Nine checks passed](checks/mastery-tests.txt). The [new cases](../../../tests/mastery.test.mjs) exercise the simulation, inventory, merchant and save code directly.
* Each of the six trails paid once per completion across a clean run, two deaths followed by a base clear, and a clean replay. With bags full, all 18 completions preserved the inventory. Each paid 180 silver, another 90 for mastery, and the missing supply’s sale price. Tracker supplies paid 12, Guide supplies 50 and Keeper supplies 9. The receipt gives the actual total. A repeated interaction after Continue paid nothing.
* Starting at zero silver with room in the bag, seven clean Tracker trips fell short of the Courier Saddle. After eight, the quartermaster took 2,000 of the 2,160 silver. The equipped saddle retained its 15% gallop bonus on reload.
* [Portrait checks](checks/mastery-portrait.txt) used a 402 × 874 touch viewport in Chromium with level, earned stars, position and objective seeded. All six board buttons were reachable at their centre after scrolling and had zero horizontal overflow. An early capture showed the slow tracker counting down after the bud opened. Moving the countdown into the action prompt fixed that discrepancy. In 145 consecutive frames at each of North Drift and the Foundry, the visible action matched the live bud on all 122 green and 168 closed frames.

These checks measure game logic and specific camera positions. Full unassisted walks of every trail on physical touch hardware remain open. Approaching the market signal from behind the south stall can put its awning between the camera and the hunter. Snowtip’s waypoint can overlap his flank during the hold.
