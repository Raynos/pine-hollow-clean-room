---
name: remaster-room
description: Remaster this room's graphics to a top-tier look by building from docs/HOW-TO-GRAPHICS-BIBLE.md, the one graphics document - proven three.js techniques with code, values, costs and traps, and the process. Use for "remaster", "remaster this room", "max the graphics", "make it look AAA", "PS5 graphics" or any graphics or look work in this room. Not for a gameplay fix.
---

# Remaster this room

Everything is in one file:
[docs/HOW-TO-GRAPHICS-BIBLE.md](../../../docs/HOW-TO-GRAPHICS-BIBLE.md).
This skill only says how to read it.

## When it runs

A remaster runs when Jake says to remaster this room, in plain words.
Until then the bible is documentation: answer from it and build
nothing.

## Read, in this order

1. [docs/REMASTER.md](../../../docs/REMASTER.md): this room's starting
   note: its look to keep, its weakest areas, its first five
   techniques, its traps, one night in order.
2. The bible's top screen: the ten laws, how to read it, the index.
   The bible is longer than one `Read`: find sections with
   `grep -n '^## \|^### '` and read by offset; cite § numbers.
3. The bible's §11, running a remaster: the staffing, the spikes, the
   critic, the target loop (§11.9) and the Codex worker (§11.10).
4. Before an area's first commit: that area's section, whole. Then add
   one line per technique to the read receipt at the top of
   `docs/LOOK.md` (`§2.8 | API | starting values`). No receipt, no
   build. Every look commit names its entry: `look(§6.11): …`, or
   `look(no entry): …`.
5. A note in `docs/reference/` when an entry's *Source* line
   sends you there.

A lane brief names its entries by § and heading and pastes only the
laws and those entries' *Values* and *Trap* lines, never a whole
section. Engine lanes that change what is drawn, culled or seen
through the lens get their entries too (§11.3).

## Done

*Handed over*, per the bible's §11.1: the night's slice built, the
critic passed or at its cap, the board and proof frames published,
`NEXT.md` listing what is owed and what the bible got wrong or
missed (its "Bible: what was wrong or missing" section), every file
committed, everything pushed. Jake's sign-off is
his, not the session's.

## When the bible is wrong

The bible, the notes and this skill are copies; never edit them here.
Say under `NEXT.md`'s "Bible: what was wrong or missing" what failed
and what you did instead, with the commit, and keep going.
