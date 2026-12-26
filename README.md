# Pine Hollow

**V3.1 · After the Rain** &nbsp; [Play and test](docs/v3.1/RESULTS.md) · [Watch the crossing](docs/v3.1/after-the-rain.mp4) · [Compare the forest](docs/v3.1/index.html) · [Design plan](docs/v3.1/PLAN.md)

[Play and test V3](docs/v3/production/RESULTS.md) · [Compare six views](docs/v3/production/index.html) · [Watch Stillwater](docs/v3/production/stillwater.mp4) · [Production plan](docs/v3/MEGA-PLAN.md) · [Nine-room comparison](docs/v3/SCORECARD.md)

Make an absolutely amazing single-player game that feels like an MMO
zone and plays like a AAA PS5 MMORPG. `ZONE-DESCRIPTION.md` describes
the zone; read all of it before you start.

## The bar

- **Look:** polished like a shipped PS5 game, with a big wow from the
  very first frame, never like AI concept art. The art direction is
  yours to set, inside the vibe the description's Look section gives.
- **World:** alive and dense, with something worth finding around
  every corner. Never empty, grey or placeholder.
- **Feel:** every swing, shot, jump, ride and kill is juicy, with real
  weight, impact and feedback.
- **Camera:** third-person action. With a ranged weapon in hand the
  game goes first person, like PUBG Mobile. Holstering returns to
  third person, and melee is always third person. Every switch is
  smooth and deliberate, and first-person aiming with a thumb on a
  portrait phone feels as good as a mouse.

## Platforms

- **Phone first:** it plays great and looks stunning on a phone held
  in portrait, with touch controls. The test phone is an iPhone 17
  Pro.
- **Phone HUD:** a portrait layout and a landscape layout, each
  fine-tuned for iOS Safari. Landscape takes its lead from Genshin
  Impact, with Where Winds Meet on iOS and Honkai Impact 3rd as the
  other references.
- **Desktop:** a full HUD and UI built for desktop, like modern MMOs
  such as Guild Wars 2, Black Desert Online and Crimson Desert.

## How to build

- TypeScript, three.js and Rapier. Single-player; no server.
- Build it slice by slice. After each slice, play it yourself on a
  phone-sized screen, judge it harshly against a shipped PS5 game, and
  fix what falls short before you start the next slice.
- Delegate non-visual work to Opus subagents to save cost.
- Commit early and often.
- Close every browser after each look, and reuse one browser session.

Done when you can play it on a phone from level 1 to beating the main
quest's final boss, and it looks and feels like a AAA game the whole
way.
