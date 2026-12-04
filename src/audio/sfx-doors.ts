// Doors and the hunter's own body. A door's creak is stretched to the swing (src/audio/doors.ts
// passes the swing time as `len`), the latch clicks as it shuts, and a door the hunter runs through
// bangs against its stop. Heavier doors (the mill, the mines) are the same sounds played lower.
import { click, creak, noise, osc, rand, type Ctx, type SfxDef } from './dsp';
import { cloth, metalTink, thud, woodKnock } from './sfx-combat';

const lenOf = (c: Ctx, fallback: number): number => (c.len && c.len > 0.1 ? Math.min(c.len, 3) : fallback);

export const DOOR_SFX = {
  /** the leaf turning on its hinges: a squeal that speeds up and slows with the swing, and the
   *  wood's groan under it */
  door_creak: { v: 0.8, rev: 0.3, cd: 0.15, jit: 0.06, ref: 5, f: (c) => {
    const L = lenOf(c, 0.9);
    creak(c, { dur: L, rate: [5, 11, 18, 14, 8, 4], f: rand(720, 880), q: 13, g: 0.22 });
    creak(c, { t: L * 0.1, dur: L * 0.7, rate: [9, 16, 12], f: rand(1500, 1800), q: 16, g: 0.05 });
    creak(c, { dur: L, rate: [4, 7, 9, 6, 3], f: rand(190, 240), q: 5, g: 0.1 });     // the leaf's own groan
    noise(c, { dur: L * 0.6, a: L * 0.4, g: 0.025, color: 'pink', type: 'bandpass', f: 500, q: 0.8 }); // air moved
    return L + 0.3;
  } },
  /** the latch bolt snapping into its keeper as the door shuts, and the leaf meeting the frame */
  door_latch: { v: 0.8, rev: 0.25, cd: 0.2, jit: 0.03, ref: 5, f: (c) => {
    woodKnock(c, 0, rand(140, 170), 0.35, 0.12);           // leaf on frame
    thud(c, 0, 0.25, 85, 0.1);
    click(c, 0.012, 0.35, rand(2600, 3000), 2, 0.008);       // the bolt rides the strike...
    click(c, 0.03, 0.45, rand(3200, 3600), 2.2, 0.006);      // ...and drops in
    metalTink(c, 0.03, rand(3800, 4300), 0.08, 0.06);
    return 0.4;
  } },
  /** flung open by someone running: the leaf hits its stop and the latch rattles */
  door_slam_soft: { v: 0.9, rev: 0.35, cd: 0.4, jit: 0.04, ref: 6, duck: 0.15, f: (c) => {
    woodKnock(c, 0, rand(110, 135), 0.7, 0.2);
    thud(c, 0, 0.6, 70, 0.16);
    noise(c, { dur: 0.08, a: 0.002, g: 0.25, color: 'brown', type: 'lowpass', f: 900 });
    for (let i = 0; i < 3; i++) click(c, 0.03 + i * rand(0.025, 0.04), 0.18 / (i + 1), rand(2400, 3200), 2, 0.006); // the latch rattles
    creak(c, { t: 0.02, dur: 0.25, rate: [14, 8, 4], f: 800, q: 12, g: 0.05 });  // the hinge kicks back
    return 0.7;
  } },
} satisfies Record<string, SfxDef>;

export const BODY_SFX = {
  /** breaking into a run: coat and gear swing, the rifle sling slaps, a quick breath in */
  sprint_start: { v: 0.7, rev: 0.06, cd: 0.6, jit: 0.04, f: (c) => {
    cloth(c, 0, 0.32, 0.22);
    cloth(c, 0.08, 0.22, 0.14);
    click(c, 0.06, 0.08, 1900, 1.2, 0.01);                   // sling swivel
    metalTink(c, rand(0.08, 0.14), rand(3000, 3600), 0.035, 0.06); // a buckle
    noise(c, { t: 0.02, dur: 0.18, a: 0.08, g: 0.05, color: 'pink', type: 'bandpass', f: 1300, q: 1.2 }); // breath in
    return 0.5;
  } },
  /** pulling up: the gear settles, a breath out */
  sprint_stop: { v: 0.7, rev: 0.06, cd: 0.6, jit: 0.04, f: (c) => {
    cloth(c, 0, 0.26, 0.16);
    osc(c, { f: 120, f2: 80, dur: 0.06, a: 0.003, g: 0.05 });  // the pack settles against the back
    metalTink(c, rand(0.05, 0.1), rand(2600, 3100), 0.03, 0.05);
    noise(c, { t: 0.1, dur: 0.3, a: 0.04, g: 0.06, color: 'pink', type: 'bandpass', f: 900, f2: 600, sweep: 0.35, q: 1.1 }); // breath out
    return 0.55;
  } },
} satisfies Record<string, SfxDef>;
