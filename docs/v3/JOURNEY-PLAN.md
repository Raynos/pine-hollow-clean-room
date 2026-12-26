# The Hollowing · playable journey plan

[Production plan](../V3-MASTER-PLAN.md) · [Candidate report](BUILD.md) · [Review trials](SCORECARD.md) · [Zone brief](../../ZONE-DESCRIPTION.md)

**Start with Glimmerdeep and the Ward Bridge.** A hunter who follows the compass into either place can run out of enemies before the objective ends. Fix that route, teach the player to change the fight with the environment, then apply the lesson to the other chapters. The ending should reward someone who has learned when to lower the rifle.

This is a design and implementation sequence for the current checkout. The observations below come from source, recorded automated runs and a model comparison. All subsequent actions, tuning numbers and acceptance criteria are proposals unless identified as existing behaviour. No new playtest score is claimed.

## Where play loses momentum

The [R2 review](../REVIEW-R2.md) found wolves escaping, hunts turning into cleanup, a cart without a decision and overlapping legends. [R4 interim](../REVIEW-R4-INTERIM.md) called out Vane’s crowd, repeated clear counts and unsafe opening moments. Later work capped Vane’s reinforcements and protected the opening. Retest the historical faults on the current build. The [V2 player notes](../V2-PLAN.md#what-jake-said-after-playing) make the trackpad, friendly starter rifle, safe settlements and smooth terrain especially important.

| Measured leg | [A](checks/walk-a.json) | [B](checks/walk-b.json) | [F](checks/walk-f.json) | First investigation |
|---|---:|---:|---:|---|
| Wolves → root | 294 s | 23 s | 137 s | Record wolf exits, reset, line of sight and the bank marker change after two. |
| Glimmerdeep swarm → nest step | 354 s | 255 s | 162 s | Eight required. Five at `glimmer_drift`, 120 s respawn, five more at `shard_gallery`. |
| Wardpost fight → Sorrel step | 245 s | 305 s | 282 s | Eight required. Five at `ward_bridge`, 160 s respawn. Route the next action along the bridge. |
| Seed to Speaker → root door step | 150 s | 146 s | 147 s | Separate travel from wrong turns. Test the reverse lift, landing, route to Ilenne and a missed turn. |
| Level at King → completion | 14 → 15 | 14 → 15 | 14 → 15 | Measure progress **before** entering the crown on every path. |

Times are differences of simulated step timestamps in accelerated, speech-skipping runs. A zone-wide kill still counts elsewhere. The camp counts explain a risk of waiting. The logs leave the precise causes unresolved. Log voluntary exploration separately from blocked time.

* [Quest definitions](../../src/game/data/quests.ts) contain 78 main steps. Eighteen kill steps total 87 targets. Two defences add 24 base attackers before scaling. Eight [field actions](../../src/game/fieldwork.ts) can bypass 36 targets, yet the [world interaction](../../src/world/fieldwork.ts) usually checks a clock or crouch, sends a camp fleeing for 18 seconds and completes the objective. Even the pump and the chimes give essentially the same result.
* Four shooting counters use the same stagger plus 4.8% of maximum health in [EnemySim](../../src/game/ai/sim.ts). The plate uses a charge overlap. The renderer supplies their location and availability. [Encounter logs](checks/encounters.txt) show Ashmantle beaten twice in 260 and 242 seconds with zero counters. [One targeted hit](checks/basalt.json) proves the plate can work. It leaves discovery open. The King’s two sequential moving bonds already demand precise shots and deserve their own measure.
* The [pace model](../../tests/pacemodel.mjs) counts kills, bosses and rewards, skips defence waves and assumes six discoveries and three pages per chapter. At K=2 its main route starts chapters 5, 7 and 8 at levels 7, 10 and 12. An in-memory sensitivity check with the eight alternative steps’ kill counts set to zero gave 6, 9 and 11, with 11,249 versus 13,553 projected silver at the end. K also scales incidental combat, so verify actual earnings from play before adjusting rewards.
* [Happenings](../../src/game/happenings.ts) can enrol the player on an unrelated nearby hit. Ignored invitations can expire as losses. [Place changes](../../src/game/life/scars.ts) define four of eleven events, with additional reports for shutters and the carter. Random scheduling stops four levels beyond a band. A player can outgrow a loss. The [three crews](../../src/game/life/parties.ts) follow schedules and remember some reports. A clock alone cannot tell whether they completed a delivery.

## What the other games demonstrate

| Source inspected in sibling checkout | Pine acceptance scene |
|---|---|
| Driftwood, `src/game/shots/supper.ts` stages familiar people around a fire and reframes for portrait. | Come home on two different saves. Identify who worked, who returned and what they brought by looking across the porch. |
| Brasscap, `src/story/roll.ts` gives each absent answer time and waits for the player’s turn. | Give Torvi the last tag, let the hammer die away and choose when to hang it. Walking away leaves it in his hand for the return. |
| Nine Dragon Both Hands, `tests/one/m20-end.test.ts` checks letting go before and after the lever catches. | Release the forge chain before the catch, at the catch and after the pour starts. Verify hand, sound, fire, valve and quest state together. |
| Mossgate, `src/game/combat/hush.ts` makes the hearth a combat objective and shelters retries at a separate fire. | A piston hit changes the lane the player stands in. Retry at the dry landing and observe the surviving damage. |

The [peer notes](research/leaders.md) and [Both Hands comparison](research/dragon-mossgate.md) give the broader context. Verify direct preference in matched play.

## Rules for all nine chapters

Keep existing quest IDs, step order, numerical save indices, rewards and alternate combat solutions. Attach new actions to the current step. Derive finished work from quest progress, completed rides and event outcomes. Only save extra facts when two legitimate outcomes differ. A first completion wins once even if a final shot and an interaction arrive together. A rescued or diverted animal gives no kill credit, drops or bounty. Pay any missing objective XP once, scaled to unfinished work.

Use the same motion at each scale. A ripple or tightening fibre moves first, light follows, then the surface opens. The Stillwater feeder already uses [distance and time](../../src/game/stillwater.ts). Extend that principle to authored pipes and feeds. Sample position, direction and time from one simulation for animation, hit volumes, audio and muted cues. Carry the phase through culled geometry. Expose broad silhouettes and readable direction in greyscale. Repeat a missed cue with the next physical cycle.

### 1 · Amber in the Tracks · level 1

Follow smoke from the south road to Maren. Let a hesitant player read or stand at the lodge for eight minutes safely. On the west bank the first wolf walks past fire. Reeds bend toward its shoulder as bark opens. A seam shot makes the foreleg fold and interrupts the rush. Body shots remain viable. Keep the first pair between reeds and dry bank, drive the second pair toward the north root with tracks between them. A lost wolf leaves tracks to its actual retreat. The player cuts the lifting bark, then receives Maren’s revolver. Preserve the existing grip transfer and skippable pond visits. Test the first deliberate shot by minute five and the hand-in by minute eight on a direct route.

### 2 · The Tanner’s Trail · levels 2–3

At the hides, make boar tusk marks point to the fallen rack. Read the uneven stride at three distinct surfaces. Follow scent downwind to the blind. Choose the covered side, crouch, wait for the stag’s head to turn and place the lure. Let the stag follow a real scent path while Willem climbs down, limps under the rail and walks to camp. Firing early redirects the stag and the hunter can lure again after it settles. Willem remains reachable on either route. At the paddock he tests the strap on the horse. Its quieter creak carries into a later stalk. Maren gives lever rifle and bow. Repeat the trail sign beside Willem’s final sketch.

### 3 · Smoke over Barrow · levels 4–5

At the log deck, read smoke and cut across the upwind stack. Defend a moving sawyer as he bars the blade house, or take the raised timber rack and interrupt the riflemen. Each completed task retires the corresponding attackers. Keep the existing clear path. A missed interception costs the load of cover boards. A second dry stair remains open at Cinder. At camp, learn the retreat call from a sentry, repeat the short and long blast from the sheltered horn and slip into the tent. A wrong call brings a scout and another chance. Hamish opens the ledger to Vane’s signed page and hands over the pistol. On failure restart at the last secured work position.

### 4 · Cinder Lookout · levels 5–6

First landing teaches crossing a sightline during reload. Second lets a shot or a lever drop the powder lift behind the screen of boards. The hoist physically descends and the sentries run to its base. Third teaches the bell by ringing it for a distraction from the stair. Leave room to back down every flight. Face Vane above the burned rail. Open his strongbox, match the seal to a merchant’s rubbing and look back at the lodge from the perch. Return the seal and crossbow. Keep the fire-line available later through Hamish or Guide training.

### 5 · The Brakkenhold Seal · levels 7–8

Steam frosting the gate traces the release pipe. Seat the disc and follow the pressure toward the grate. Bleed it when the second gauge rises, or clear the crawlers. Too early vents a harmless cloud and reveals the return pipe. The gate admits the first carriers. Follow the same marked load from the mill to the dry bronze line, with sacks carried separately through the door. Meet Halvra and Nim, take the cart and sweep four threats from the Shard Gallery spur by the cart stop. When the copper collar drops, one aimed shot through the crystal can disperse the remaining creatures there. The empty socket stays lit. Move north to Glimmer Drift for the second prism and brood. A shot against closed copper throws sparks and leaves the mechanism cycling. Scrapes lead to the surveyor’s pack. The notes, carbine and return cart point back to Halvra. Verify a return on foot and a second descent.

### 6 · The Cold Forge · levels 8–9

At the foundry, follow each of three hammer vibrations to its valve. Bleeding the return main physically slows the haulers. Closing the wrong valve shunts the pulse into a side pipe, resets that valve and leaves solved ones seated. Pull until the chain catches. Escort Dorrik’s moving ladle from furnace to mould. Protect the next shield, vent a slag spill or clear attackers. He sets the ladle down behind cover when threatened. A lost pour restarts at the hot crucible. True heat changes crafting rates, and the beat from below continues after every hammer stops. Collect Thunderbore and the Whisper Token. On the next visit see the brake shoe leave the cooling rack.

### 7 · Above the Boughs · levels 10–12

Release the lift under Lisse’s hand. Allow free look as the branches part around a working market. The new brake shortens later trips. Ilenne directs the ranger to the aerie. Two moving chimes lean in the wind, sounding low then high with corresponding long and short clapper swings. Crouch and echo them with two presses. A miss repeats the demonstration. The flock banks toward the moonwell, where ripples align with the pump. After Caelith’s explanation, follow Sorrel’s light along the bridge. Across the bridge four amber knots swing on alternating rails. Sever each to claim two points of progress or clear the eight guards. Every other broken tie scatters the patrol on its stretch. Sorrel can cross to meet the player on a cleared deck. Ilenne gives Starstring. The restored post exposes the route to the Listening Stones.

### 8 · The Heart-Seed · levels 12–14

Trace three answering vibrations from stone to stone. Through Greywood, turn the route from the edge to the north trail when local stalkers run out. Torvi lowers the cage. Pass the first gallery by protected catwalk or moving ore tub. At the pumps, follow the disturbance against the flow to reverse the regulator. A wrong stroke closes one aisle for a cycle, with the opposite rail dry. Defeat the Engine and watch the waterline fall past old shift marks. Take the seed in the first quiet interval. A newly drained gallery connects back toward the forge. Keep Torvi’s return lift operative for players who miss it.

### 9 · The Hollow King · levels 14–15

Show Ilenne the seed, circle the buttress and open the root seal. Make the Root Hall safe to re-enter. Follow rising bark on the Sapway to divert the wisps and **plant the seed in the Heartchamber before climbing**, preserving the current quest sequence. Light follows it up the rings. Pay 2,000 of the chapter’s 5,000 XP at the cradle, then 3,000 at the upper rings, with enough additional XP to finish the final rank on the shortest legitimate route. Keep Maren’s silver, tonics and ring for the homecoming. Aim at the two moving bonds, let the freed stag walk away and watch the returning pulse move down. The gate, forge and pond answer in order, including when streamed in later. Keep the walk or ride home voluntary. A grey wolf recoils from the flame. Maren’s desk, Willem’s sketch, the supply rack and arriving guests reflect this save before “Welcome home.” Return control at the lodge.

## Six arenas and six different decisions

Retain the existing phase thresholds in [boss data](../../src/game/data/enemies.ts). Keep accepted damage and phase on a failed attempt as in [one life](../../src/game/ai/bosses.ts). Finish each arena with its approach and exit. Make the first cycle a clear demonstration. After two missed opportunities offer a short contextual cue. Longer timing assistance changes the usable interval and matching pose together.

| Fight and approach | Read and act | What changes on a hit or a miss | Safe retry and exit |
|---|---|---|---|
| Vane, top stair | The bell’s polished rim catches his moving glint. Ring it during aimed shot or fan. | His shot snaps the railing on his own perch. He must cross exposed to a second firing position. A missed shot chips the player’s cover and leaves another crossing during reload. | Start behind stair posts facing the bell. Recover the box key with the win and keep descent clear. |
| Taproot Engine, dry service rail | Watch clamps knock in sequence and shoot the rising piston on the incoming side. | Reverse the spray onto tenders and drain the adjacent lane. A missed cycle fills the low lane and opens the high bypass. Keep a refuge across every cutter sweep. | Start on dry grating facing the first live pipe. Exit into the planting vault. |
| King, outer ring | Guide a charge past a forked root so the rack catches briefly. At 25% and 12.5% corruption, hit the exposed bond, then the other. | The first line recoils into the bark. A miss frees the rack for the next run. Allow direct moving shots. At zero retire hostile targeting, damage, adds and lethal language together. | Face the live side from a sheltered branch. Preserve a broken bond. Exit beside the kneeling guardian to the descent. |
| Ashmantle, Listening Stones | Divert water down either runnel and draw a committed rush through cooled basalt. Sidestep after lock. | The bear loses footing and exposes a joint. A cracked lip becomes cover. On a miss steam traces the next safe line. | Retry behind the outer stone, never across an active lane. Retain pedestrian access for Ivo’s quest. |
| Tarnmother, Undertarn quay | Read the wake under reflected light. Shoot the hanging lantern over the next breach. | Light drops onto the water and forces a breach by the nearest jetty. A miss destroys the reflection briefly. The stronger next wake points to another light. | Start beside a mooring post. Supply a reusable encounter lamp independent of the side job. Retain the boat route. |
| Stormcrest, Highbough | Feathers rise before a gust. Step behind a bending fork, then clip the broad white flight feather as the wing loads. | She lands on the player’s deck and folds the wing. A missed dodge deposits the hunter on a lower catch branch with a ramp back. | Start under the fork with both decks visible. Keep the marked return bridge clear. |

Spend one threat slot in the first band, at most two thereafter, including incoming adds and nearby legends when aimed at the player. The existing common cap excludes bosses and elites. Reserve a slot for the principal danger, space other impacts past the dodge recovery, and count overlapping hurt intervals in replay. Keep existing big tell timings of 0.8 s for common attacks and 1.4–2.2 s for legends and bosses. Teach the tell before an effect covers it.

On death cancel queued projectiles, hazards and summons, offer the same equipped weapon loaded, and return the player to legal footing outside active reach. Preserve earned items. Supply a temporary encounter heal when the bag is empty, with no sale, stacking or export. Rebuild each arena from the saved phase and any irreversible break. Validate the current save behaviour across a browser restart separately from an in-memory retreat. Prevent duplicate XP, drops and end events on simultaneous lethal hits.

## Eleven side jobs worth revisiting

Implement each row with the existing `sq_` quest suffix and giver. Check the initial state, interruption, successful completion and a return after Continue. Keep physical changes accomplished mid-job, such as opening the crossing after pulling the logs, independent of the final conversation.

| Job | Playable work and recovery | Persistent evidence and later use |
|---|---|---|
| `wheel` · The Wheel Stands Still | Follow backed-up chips, remove three obstructions and release the brake. A missed stroke leaves that gate jammed. | Agnes bags flour beside the running wheel. Jory’s delivery becomes available once found. |
| `dam` · Amber in the Dam | Identify the three resin-bearing timbers by the direction of the ripple. A clean log resists and stays put. Protect the beavers. | Clear water reaches Ivo’s kettle. With the wheel running, cross the planks and pay the existing 75% lodge labour rate. |
| `jory` · The Empty Blind | Separate bare heel prints from hounds, lose them on rock and recover them at the landing. Drive the hounds off. | Jory keeps the bridge fire, hangs the recovered boots and receives flour. Aldo acknowledges the rescue. |
| `canoe` · Down the Alder | After wheel and Jory, lean into bends to keep the cargo dry. A scrape wets the outer sack. Finish either way. | Open the downstream ride and show drying flour or stacked loaves at Jory’s camp. Keep the footpath back. |
| `zipline` · The Long Way Down | After Cinder, tension the anchor to the sag marks. A loose line stays at the platform for another pull. Test the ride. | A sawyer sends a wrapped tool down the repaired line. Keep Guide access and the test objective distinct. |
| `switches` · Runaway Rails | Follow the diverging rail lamps. Set three points and test the Glimmerdeep line. A wrong throw routes an empty test cart into a stop. | See loaded ore wagons pass the dry siding and take a shorter freight return. |
| `lanterns` · Lanterns of the Undertarn | Carry coals between four lamps, shelter from bats and relight from the last lit wick. | A boat follows the reflected chain. The extra reflections reveal Tarnmother’s wake sooner. |
| `songleaf` · The Unsung Leaves | Fit five embers to raised ribs in the loom. An incorrect sequence releases the last ember for reuse. | The archive leaf unfolds the planting pattern, repeated in relief and sound in the Heartchamber. |
| `aerie` · Fledglings | Escort three chicks to clean nests. On damage return the carried chick to its last perch. | Birds call at Dawnward. Keep the existing 18 s passage and one expiry for late guards. A missed crossing can be retried. |
| `stones` · What the Stones Hear | Follow the strongest vibrations to three names, distinct from the campaign’s pump clues. Lose the stalkers or clear them. | Ivo adds the names to a cabin rubbing. The stone sequence points to a dry approach at Ashmantle. |
| `lastshift` · The Last Shift | Recover five distinct tags for Torvi. Turn them to read each stamp. Preserve found tags on death. | Five of 37 empty hooks receive named tags at the forge. Leave the others empty. Let the player revisit the quiet roll call. |

## Between objectives

**Hunting.** Sell hides, compare a charm, change tack, follow a rumour and claim at Aldo’s board. Keep all ten postings. Thin the Pack and Bristle Season teach tracks and movement. Ashcloak Bounty and Down the Hole teach flank cover and choke points. Whitemuzzle calls from beyond the den, Cartbreaker cuts a fence, Sootpaw smothers a fire, Duskmantle steals a lantern, Greybark roots a path and the Amber Hart doubles back across its own prints. Give the four unposted elites their own field signs. Rook relocates on a whistle, Margit follows noise, Unit Seven jams a switch and the Thornwarden tenses a span. Today the ten [legend tricks](../../src/game/ai/bosses.ts) reduce to summon or frenzy. Give each rare a changed decision visible without its nameplate. After restoration direct wolf work to the den, preserve the grey shore and distinguish Hart, Snowtip and King.

**Ordinary fights.** Wolves crouch before lunging, boars rake a line, humans run for hard cover during reload, crawlers grip before leaping, machines lock before sweeps, birds cup wings before diving and wisps draw a line through the host. Record a first-person shot, a blocked muzzle, an interrupted reload and a weapon swap for each family of weapons. Starter rifle rewards a settled first shot, revolver rescues at short range, pistol fires quickly on the move, lever rifle rewards a steady cadence, bow keeps neighbours quiet, crossbow pierces plating, carbine suppresses a lane, Thunderbore vents pressure and Starstring redirects a feed. Keep a basic rifle solution. Confirm a weak hit changes the next movement.

**Quiet travel.** Walk the four road mouths and back. Stop by a log pile, look under a bridge, trail a named pair and watch the same load change hands. Ride a horse along the river, guide an elk over a swaying deck and test the ram on broken stone. Dismount facing a free patch. Trace canoe and zipline exits back on foot, carts and lifts in both directions. Keep all destinations inside the cube. Record every forced wait, residual marker and route reversal. Preserve voluntary pauses to watch water or wildlife.

**Happenings.** Keep one invitation. Require an explicit answer before charging the player with a defence. Ignore, arrive late, accept and lose, win, then revisit on a later save. Ignored work can resolve through a crew without personal credit. Only a joined loss creates a repair job. Keep repaired states available past the random level window and clear obsolete shore states when the King is free.

| Jobs | Loss seen on return | Short repair and witness |
|---|---|---|
| Reed Turn and dock howls | Logs at the turn or a barred slip | Shift a log with Nessa or unbar the slip with a dockhand. Keep the shore accessible. |
| Tanner’s Camp and Barrow raids | Empty rack or soot on the log deck | Rehang the hide with Willem or reset a saw guard with Hamish. Always expose the active story speaker. |
| Bears on the Ridge and Wounded Carter | Cracked chock or wagon at shelter | Fit a new chock with Dell or accompany the carter past the fork. Let the player choose the dry detour. |
| Mill shutters | Wet stock and relief crew carrying oats | Close the remaining sluice, dry the sacks and see flour return at the gate. |
| Glimmer Swarm and Cart Station Siege | Shuttered ore chute or stalled wagon | Clear a vent or push the cart to Nim’s siding. Leave the public line open. |
| Wisp Bloom and Greywood Stirs | Dark basin or blocked game trail | Tune the leaf with Sorrel or pull the fallen limb with the Hart trackers. |

**Level 15.** Keep the board available at level 15 and the world bosses after completing the main chain. Test entitlement separately, including an early-trained Guide. Keep existing mastery, immediate replay, 180 silver, 90 bonus, supply conversion and per-route history.

* **White as a Birch** follows quiet Birch Run or a windy West bank. Reveal Snowtip through moving cover and keep a clear view for 2.5 s. A shot or crowding costs mastery. Trackers display the shed tine at home.
* **Two Lamps Short** chooses the safe Station way or a North Drift haulage crossing. Lead Nell and Penn on foot within 15 m and gather within 5 m at stops. Let Penn rest when separated. On Continue restore both to a reachable landing without a false mastery loss. Light the gate lamps.
* **The Roots Drink First** follows Glimmer’s pressure or Undertarn’s reflected surge. Opening each bud changes the water feeding the next. A missed pulse allows a retry for base pay. The shoots persist on the chosen route. Test all six variants without position resets or outside healing.

## Hands, evidence and production order

Keep holstered exploration third person and ranged combat first person. On trackpad test right-click toggle, firing after a panel, click-to-start and click-to-release draw, C crouch, E or F use, X dodge, Q holster and H mount. On phone test left stick plus right drag, fire-drag, release, dodge and context action without requiring a third finger. Repeat both ways through rotation with subtitles, sound off, reduced camera motion and enlarged text. Show the binding for the active device. Cancel a held shot on dialogue, death, lost focus or ride. One input advances one action.

Capture **five continuous ten-second portrait sequences** from the normal game with HUD. In the first three seconds establish the cause, in the middle show the player’s action, and end with a changed space. Use the wolf and fire, Vane’s glint and broken rail, Dorrik’s chain and pour, the lift cutting through clouded branches, and the final antler release. Watch the ten seconds on either side at normal speed, then inspect contact and targeting at quarter speed.

### Package 1 · Remove the two repeat stalls and account for the field routes

1. Use the existing eight-point progress counter for the two Glimmerdeep prisms and the four ties along the Ward Bridge. Direct the player from Shard Gallery to Glimmer Drift, then from the east arch of Ward Bridge toward Sorrel. Count each takedown as one point and each shot on an exposed target as the remaining points for its section. Show a lit socket at each finished station. Give hunters enough enemies for a full combat route in one visit.
2. In [the quest log](../../src/game/quests.ts), [the targets](../../src/world/passages.ts) and [the approach tests](../../tests/passages.test.mjs), verify depleted camps, interrupted actions and a partial old save at every count. Keep the next clue reachable if allies clear the camp first. Check every sightline against physical terrain. Rebalance alternate objectives and pay the last rank before the crown.
3. Follow changing compass directions and aim at the visible swinging or exposed centres in [the walking script](../../scripts/bot.js). Time both steps in a full game. Compare all-combat and mixed solutions. Confirm that Continue pays each reward once. Extend to Sorrel’s return walk after validating actor staging.

### Package 2 · Let the hunter decline and repair an event

1. In `src/game/happenings.ts` remove enrolment by unrelated damage. Preserve explicit horn and nearby interaction. Separate invitation expiry from a joined loss, including after Continue. Keep old active quests and remaining time. Exercise the scripted first howl before extending to every event.
2. Use the existing saved scars and `life/parties.ts` reports. Give the shutter loss a recovery at the mill that restores the correct cargo and line at the gate. Verify recovery at level 15, with a cold wheel, before and after the gate opens, and during a pending defence. Extend `tests/eventswait.test.mjs`, `life-herald.test.mjs` and `life-parties.test.mjs`. Replicate only after seeing the crew’s cargo agree with the outcome.

### Exit tests

Run `pnpm test`, `pnpm typecheck`, `pnpm build` and the [documented route, prompt and performance checks](BUILD.md#reproduce-the-checks). Preserve failures with revision, save, inputs and timestamps. The following tests add evidence beyond completion.

| Scope | Required evidence |
|---|---|
| W1–W3, W8–W12 | Uncoached main-only, quiet and explorer journeys. Compare arrivals and departures for all nine chapters. Revisit all eleven jobs, reverse every dungeon and check settlement safety while idle. |
| W4–W7, M7, A3–A5 | Six encounters × three input layouts. Each includes a missed counter, death, retry, successful counter and win with ordinary equipment. Log what the player thought turned the fight. Count each King bond separately. |
| M1–M6, M8–M12 | Follow each crew for a full shift and after reload. Compare levels 3, 8 and 15, including full inventory, protected items, repeated deaths and crafting discounts. Leave the board optional after credits and record voluntary returns. |
| U3–U11, P4–P7 | Save before, during and after action commits. Compare skipped and watched runs. Test old saves, interrupted voice, changed world stamp, door and ride exits and a missed lift. Inspect an uncut packaged run on trackpad and real Safari in both orientations. |

Recheck the [full comparison rules](../V3-MASTER-PLAN.md#how-to-decide-whether-it-won) after each integrated pass. The model, bot, real-time captures and first-player reports answer different questions.
