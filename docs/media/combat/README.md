# Combat

Every weapon, every enemy family, rare variants, the legends (elites) and the bosses. Ranged only: there is no melee in the game. Staged: the hunter cannot die and the camera is held.

Re-shoot: `node tools/media/shoot.mjs combat/` (see `../README.md`). Captions live in `tools/media/shots.js`; regenerate this file with `node tools/media/readme.mjs`.

## Contents

- [The Ashwood Hunting Bow](#the-ashwood-hunting-bow)
- [The Marshal's Six against a boar](#the-marshals-six-against-a-boar)
- [Holt's Lever Rifle against a stag](#holts-lever-rifle-against-a-stag)
- [The Barrow Service Pistol against hounds](#the-barrow-service-pistol-against-hounds)
- [Vane's Windlass Crossbow against a poacher](#vanes-windlass-crossbow-against-a-poacher)
- [The Surveyor's Carbine against crawlers](#the-surveyors-carbine-against-crawlers)
- [The Thunderbore against an automaton](#the-thunderbore-against-an-automaton)
- [The Starstring against a gloomwing](#the-starstring-against-a-gloomwing)
- [An Ashridge Bear](#an-ashridge-bear)
- [Ashcloak poachers shooting back](#ashcloak-poachers-shooting-back)
- [Deepwing bats](#deepwing-bats)
- [A Bastion Automaton](#a-bastion-automaton)
- [A Bough Sentinel](#a-bough-sentinel)
- [Hollow wisps](#hollow-wisps)
- [Greywood stalkers](#greywood-stalkers)
- [A Greywood Treant](#a-greywood-treant)
- [A rare: the Amber-Eyed Wolf](#a-rare-the-amber-eyed-wolf)
- [Legend: Sootpaw](#legend-sootpaw)
- [Legend: Unit Seven](#legend-unit-seven)
- [Legend: the Thornwarden](#legend-the-thornwarden)
- [Legend: Old Greybark](#legend-old-greybark)
- [Boss: Garrick Vane](#boss-garrick-vane)
- [Boss: the Taproot Engine](#boss-the-taproot-engine)
- [Boss: Ashmantle](#boss-ashmantle)
- [Boss: the Tarnmother](#boss-the-tarnmother)
- [Boss: Stormcrest](#boss-stormcrest)
- [Boss: the Hollow King](#boss-the-hollow-king)

## The Ashwood Hunting Bow

![The Ashwood Hunting Bow](ashwood-bow.jpg)

- **What:** The Ashwood Hunting Bow drawn in first person, the arrow at the cheek, a Hollowed Wolf loping in from the left and a second behind it.
- **Where:** Elk Meadow (-60, 40), at level 2. Staged: the wolves spawned and set on the hunter.
- **Why:** The starting weapon: silent, drawn and loosed, harder the longer the draw (WEAPONS.bow in src/game/data/weapons.ts).

## The Marshal's Six against a boar

![The Marshal's Six against a boar](marshals-six.jpg)

- **What:** The Marshal's Six revolver fired at a Bristle Boar charging across the meadow: a 48 over the boar, the cylinder down to four.
- **Where:** Elk Meadow (-60, 40), at level 3. Staged.
- **Why:** The sidearm: six quick shots, a slow reload (WEAPONS.revolver).

## Holt's Lever Rifle against a stag

![Holt's Lever Rifle against a stag](lever-rifle.jpg)

- **What:** Holt's Lever Rifle raised on a Hollowed Stag across the meadow, aimed at its antler crown. Weak: in portrait the rifle's body covers the stag; only its name plate shows above the sights.
- **Where:** Elk Meadow (-60, 40), at level 4. Staged.
- **Why:** Every creature has a weak point for extra damage; the stag's is its antler crown (weakPoint in src/game/data/enemies.ts).

## The Barrow Service Pistol against hounds

![The Barrow Service Pistol against hounds](service-pistol.jpg)

- **What:** The Barrow Service Pistol fired twice at two Ashcloak Hounds running in through the poachers' camp: 74 and 37 over them.
- **Where:** Ashcloak Camp (-112, -62), at level 5. Staged.
- **Why:** Quick, light and accurate; hounds hunt in a pack (WEAPONS.pistol; behavior pack in src/game/data/enemies.ts).

## Vane's Windlass Crossbow against a poacher

![Vane's Windlass Crossbow against a poacher](windlass-crossbow.jpg)

- **What:** Vane's Windlass Crossbow through its scope: a bolt into an Ashcloak Poacher for 242 and +38 experience, a one-shot kill.
- **Where:** Ashcloak Camp (-112, -62), at level 6. Staged.
- **Why:** Garrick Vane's own crossbow, the reward for beating him: heavy, slow single bolts (WEAPONS.crossbow).

## The Surveyor's Carbine against crawlers

![The Surveyor's Carbine against crawlers](surveyors-carbine.jpg)

- **What:** The Surveyor's Carbine on full auto into Cave Crawlers among the Glimmerdeep crystals, a red hit arc and damage over the swarm.
- **Where:** Glimmerdeep, under Brakkenhold, at level 8. Staged.
- **Why:** The only automatic weapon, from the surveyor's cache: made for swarms (WEAPONS.ar15; behavior swarm).

## The Thunderbore against an automaton

![The Thunderbore against an automaton](thunderbore.jpg)

- **What:** The dwarven Thunderbore charged and fired into a Rogue Automaton in the Foundry: 441 damage and +54 experience.
- **Where:** The Foundry, Brakkenhold, at level 8. Staged.
- **Why:** The forge's reward: hold to charge, release for one huge shot (WEAPONS.thunderbore, mode charge).

## The Starstring against a gloomwing

![The Starstring against a gloomwing](starstring.jpg)

- **What:** The elven Starstring drawn on a Gloomwing over Silverbough Plaza. Weak: the owl is a small dark shape by the crosshair; only its name plate reads.
- **Where:** Silverbough Plaza (y 130), at level 12. Staged.
- **Why:** The elves' bow, the last weapon: drawn like the hunting bow but far stronger (WEAPONS.starstring).

## An Ashridge Bear

![An Ashridge Bear](the-bear.jpg)

- **What:** An Ashridge Bear coming down the path at the foot of the crag, the revolver up.
- **Where:** Foot of the Crag (-104, -98), at level 5. Staged.
- **Why:** The bear is the brute: slow, a lot of health, a heavy swipe (ar_bear, behavior brute).

## Ashcloak poachers shooting back

![Ashcloak poachers shooting back](poachers-firing.jpg)

- **What:** An Ashcloak Trapper closing on the hunter by the camp fence, an Ashcloak Poacher holding back behind him, third person.
- **Where:** Ashcloak Camp (-112, -62), at level 5. Staged.
- **Why:** People fight differently from beasts: gunners hold range, trappers close in (behavior gunner and skirmisher).

## Deepwing bats

![Deepwing bats](deepwing-bats.jpg)

- **What:** Two Deepwing Bats swooping down the platform at Cobbleworth Station, the carbine up.
- **Where:** Cobbleworth Station, Brakkenhold, at level 8. Staged.
- **Why:** Divers drop in from above and pull away (bk_bat, behavior diver).

## A Bastion Automaton

![A Bastion Automaton](bastion.jpg)

- **What:** A Bastion Automaton, the hold's fixed gun, squat in the Foundry by the valve wheel.
- **Where:** The Foundry, Brakkenhold, at level 8. Staged.
- **Why:** A turret that never moves: break its line of sight (bk_turret, behavior turret).

## A Bough Sentinel

![A Bough Sentinel](bough-sentinel.jpg)

- **What:** A Bough Sentinel, a living wooden guard with glowing blue seams and a blade arm, right in front of the hunter on Dawnward Bridge.
- **Where:** Dawnward Bridge, Silverbough (y 131), at level 12. Staged.
- **Why:** Its weak point is the amber knot in its chest (sb_sentinel).

## Hollow wisps

![Hollow wisps](hollow-wisps.jpg)

- **What:** Two Hollow Wisps, white lights with name plates, over the Aerie's deck.
- **Where:** The Aerie, Silverbough (y 149), at level 12. Staged.
- **Why:** Casters keep their distance and throw light (sb_wisp, behavior caster).

## Greywood stalkers

![Greywood stalkers](greywood-stalkers.jpg)

- **What:** Three Greywood Stalkers on the slope above the hunter, closing in.
- **Where:** Greywood Edge (-112, -208), the Hush, at level 14. Staged.
- **Why:** The Hush is the last band, levels 13 to 15; its wolves are the stalkers (hu_stalker).

## A Greywood Treant

![A Greywood Treant](greywood-treant.jpg)

- **What:** A Greywood Treant, five metres of walking tree, coming down the Hushward Track.
- **Where:** The Hushward Track (-3, -231), at level 14. Staged.
- **Why:** The forest itself turned on the hunter (hu_treant, behavior brute).

## A rare: the Amber-Eyed Wolf

![A rare: the Amber-Eyed Wolf](amber-eyed-wolf.jpg)

- **What:** An Amber-Eyed Wolf, the rare form of the Hollowed Wolf, its name plate in blue, coming across the meadow.
- **Where:** Elk Meadow (-60, 40), at level 3. Staged: spawned rare.
- **Why:** Every creature has a rare form with better loot (rareName in src/game/data/enemies.ts).

## Legend: Sootpaw

![Legend: Sootpaw](sootpaw.jpg)

- **What:** Sootpaw, Legend of the Forest, a black bear on the path at the foot of the crag, the legend bar across the top.
- **Where:** Staged at the foot of the crag; she keeps Cinderden, the bear cave.
- **Why:** A legend is a named, stronger form of a creature (el_sootpaw).

## Legend: Unit Seven

![Legend: Unit Seven](unit-seven.jpg)

- **What:** Unit Seven, the Rust Warden, a legend automaton on the platform of Cobbleworth Station, the legend bar across the top.
- **Where:** Cobbleworth Station, Brakkenhold. Staged.
- **Why:** el_unit_seven in src/game/data/enemies.ts.

## Legend: the Thornwarden

![Legend: the Thornwarden](the-thornwarden.jpg)

- **What:** The Thornwarden, a legend Bough Sentinel, on the landing of Dawnward Bridge under the legend bar.
- **Where:** Staged on Dawnward Bridge; he guards Duskward Bridge.
- **Why:** el_thornwarden in src/game/data/enemies.ts.

## Legend: Old Greybark

![Legend: Old Greybark](old-greybark.jpg)

- **What:** Old Greybark, a treant legend, striding down the Hushward Track under the legend bar.
- **Where:** The Hushward Track (-3, -231), at level 14. Staged; he walks the Greywood.
- **Why:** el_greybark in src/game/data/enemies.ts.

## Boss: Garrick Vane

![Boss: Garrick Vane](garrick-vane.jpg)

- **What:** Garrick Vane, Chief of the Ashcloaks, on the top landing of Cinder Lookout, the boss bar across the top and his taunt "A Warden. Up all those stairs, just to die at the top."
- **Where:** Cinder Lookout's top landing, at level 6. Staged: spawned and set on the hunter.
- **Why:** The first boss, ending the Ashridge chapter (bs_chief in src/game/data/enemies.ts).

## Boss: the Taproot Engine

![Boss: the Taproot Engine](the-taproot-engine.jpg)

- **What:** The Taproot Engine, Drinker of the Deep, a machine with a glowing core at the bottom of the lost mine: "The engine shudders awake. Amber light floods its pipes."
- **Where:** The deep arena (0, -222, 0), at level 13. Staged.
- **Why:** The second boss (bs_engine).

## Boss: Ashmantle

![Boss: Ashmantle](ashmantle.jpg)

- **What:** Ashmantle, The Mountain That Walks, at the Listening Stones, the Starstring drawn on him. Weak: he is a small dark shape between the stones.
- **Where:** The Listening Stones (106, -196), the Hush, at level 14. Staged.
- **Why:** One of the Hush's world bosses (bs_ashmantle).

## Boss: the Tarnmother

![Boss: the Tarnmother](the-tarnmother.jpg)

- **What:** The Tarnmother, Brood of the Black Water, a giant spider-crawler with a glowing back on the Undertarn's shore, the Starstring drawn.
- **Where:** The Undertarn, Brakkenhold, at level 14. Staged.
- **Why:** A world boss under the hold (bs_tarnmother).

## Boss: Stormcrest

![Boss: Stormcrest](stormcrest.jpg)

- **What:** Stormcrest, Mother of the Highbough, a great owl wheeling over the highest deck in the low sun, the Starstring drawn.
- **Where:** Highbough, Silverbough (y 146), at level 14. Staged.
- **Why:** A world boss in the crowns (bs_stormcrest).

## Boss: the Hollow King

![Boss: the Hollow King](the-hollow-king.jpg)

- **What:** The Hollow King, Antlered Warden of the Heartpine, his glowing antlers over the crown, the boss bar and his line "The crown is mine to keep. Go down, little hunter."
- **Where:** Crown of the Heartpine (0, 222, 0), at level 14. Staged.
- **Why:** The last boss; his fall ends the story (bs_king).
