# Desktop input: how the toggle was checked

Headless has no trackpad, so two checks stand in for one.

1. `tests/input.test.mjs` (`pnpm test`) runs the real `Input` class
   against a small fake DOM with synthetic mouse and key events:
   right click raises the sights and the next lowers them; ctrl +
   click does the same and does not fire; a lone ctrl tap still
   crouches; the context menu is cancelled on the canvas and the
   document; pointer lock is never released; hold mode follows the
   button; a menu lowers toggled sights. It also runs the
   `TriggerLatch` through a toggled draw, automatic fire, a cancel and
   single shots.
2. `toggle-check.js` in this folder, run in the live game at 1440x900
   (`scripts/look.sh ... "$(cat toggle-check.js)"`), dispatches real
   `MouseEvent`s on the canvas with the pointer marked locked. Output
   at commit time:

```
weapon bow, toggles true, holdMode toggle
drawAt300ms 0.54, drawAt1500ms 1      (click starts; a full draw holds)
sinceShot 106.68 -> 0.13, draw 0      (the next click looses)
drawBeforeEsc 0.79 -> drawAfterEsc 0  (a menu cancels the draw)
noShotOnEsc true                      (and nothing is loosed)
aim after right click true, ads 1
aim after a second right click false, ads 0
```
