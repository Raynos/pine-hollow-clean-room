// Everything the director knows about that needs a body: NPC figures, quest props, collectibles and
// ride vehicles. Positions are read live from the director's interactables.
import * as THREE from 'three';
import type { Director, Interactable } from '../game/director';
import { Avatar, type AvatarPose } from '../game/avatar';
import { NPC_LOOKS, varyLook, type Look, type NpcLook } from '../chars/person';
import { speakerTurn } from '../game/talkpick';
import { wrapAngle } from '../core/noise';
import { Kit, bakePlaced, ANCHORS } from './kit';
import { folkAnchors } from '../game/life/hubs';
import { canoe } from './sites';
import type { Fx } from '../fx/fx';
import { Layer, type Physics } from '../core/physics';

// lane R4-C: the hubs' townsfolk stand at their homes from the first frame, as the site builders' NPCs do
// (src/game/life/townsfolk.ts); main.ts places every anchor, and each realm's again when it is built
Object.assign(ANCHORS, folkAnchors());

/** an NPC nearer the camera than this is drawn as the full person; farther, at the phone level */
const NPC_NEAR = 14;

/** Quest props, built around the origin (y = 0 is the floor). Exported for the hobbies (src/game/hobby/view.ts). */
export function prop(name: string): THREE.Group {
  const k = new Kit(0, 0, 0, 0);
  let lid: THREE.Group | null = null;
  switch (name) {
    case 'root': {
      // The glowing root: a knee of the Heartpine's root heaved out of the bank, as thick as a thigh, its bark
      // burst along the crown where the sap has swollen it. The sap is the light: it shows through the split and
      // has run down both flanks and set. (It was six twigs, a stub and one lit box.) Its ends go deep: the bank
      // is steep, and a root that stops at the turf hangs in the air on the low side.
      const arch = [[-2.1, -1.3, 0.5, 0.2], [-1.5, -0.1, 0.28, 0.27], [-0.9, 0.62, 0.05, 0.33], [-0.1, 0.92, -0.1, 0.36], [0.7, 0.7, 0.0, 0.33], [1.35, 0.1, 0.22, 0.28], [2.0, -1.3, 0.55, 0.2]];
      k.limb('bark', arch, { seg: 11, steps: 36, gnarl: 0.16 });
      // lesser roots that leave the knee, run along the ground and dive
      k.limb('bark', [[-0.9, 0.5, 0.1, 0.2], [-1.25, 0.05, 0.8, 0.17], [-1.7, -0.6, 1.4, 0.13], [-2.2, -1.9, 1.9, 0.08]], { seg: 8, gnarl: 0.14 });
      k.limb('bark', [[-0.3, 0.75, -0.2, 0.2], [-0.5, 0.2, -1.0, 0.18], [-0.3, -0.4, -1.7, 0.13], [0.1, -1.9, -2.3, 0.08]], { seg: 8, gnarl: 0.14 });
      k.limb('bark', [[0.8, 0.55, -0.1, 0.18], [1.25, 0.1, -0.8, 0.15], [1.8, -0.5, -1.2, 0.11], [2.3, -1.9, -1.5, 0.07]], { seg: 8, gnarl: 0.14 });
      k.limb('bark', [[1.0, 0.4, 0.2, 0.16], [1.35, -0.1, 0.9, 0.13], [1.5, -1.8, 1.5, 0.07]], { seg: 7, gnarl: 0.14 });
      // the split along the crown, on both shoulders: the sap inside shows through
      k.limb('molten', [[-1.0, 0.86, 0.06, 0.05], [-0.5, 1.12, -0.06, 0.09], [0.0, 1.22, -0.1, 0.1], [0.5, 1.1, -0.05, 0.08], [0.95, 0.83, 0.02, 0.04]], { seg: 5, steps: 14 });
      for (const sd of [-1, 1]) k.limb('ember', [[-0.7, 0.72, sd * 0.3, 0.02], [-0.2, 0.98, sd * 0.3 - 0.1, 0.035], [0.35, 0.95, sd * 0.31 - 0.08, 0.03], [0.8, 0.66, sd * 0.3, 0.02]], { seg: 4, steps: 10 });
      // beads of set sap down both flanks
      for (const [x, y, z, r] of [[-0.25, 0.62, 0.36, 0.06], [0.2, 0.58, 0.36, 0.05], [0.5, 0.42, 0.34, 0.04], [-0.55, 0.4, 0.36, 0.045], [0.0, 0.36, 0.4, 0.035], [-0.1, 0.6, -0.42, 0.055], [0.35, 0.5, -0.4, 0.045], [-0.5, 0.42, -0.36, 0.04]] as const) k.log('molten', x, y + r * 1.1, z, x, y - r * 0.5, z, r * 0.3, { r2: r * 0.7, seg: 7 });
      // the bark it shed
      for (const [x, z, a] of [[-0.7, 0.85, 0.4], [0.75, 0.9, 1.9], [0.3, -0.8, 2.8]] as const) k.box('bark', x, 0.03, z, 0.32, 0.04, 0.16, { yaw: a, roll: 0.2, solid: false });
      break; }
    case 'tracks': for (let i = 0; i < 4; i++) { const x = (i % 2 ? 0.2 : -0.2), z = i * 0.5 - 0.8; k.box('ember', x, 0.03, z, 0.13, 0.02, 0.16, { yaw: 0.2 }); k.box('ember', x - 0.07, 0.03, z - 0.13, 0.05, 0.02, 0.06); k.box('ember', x + 0.07, 0.03, z - 0.13, 0.05, 0.02, 0.06); } break;
    case 'ledger': {
      // a standing desk, the ledger open on its slope, an inkpot with its quill, a candle burnt low
      for (const [x, z] of [[-0.34, -0.2], [0.34, -0.2], [-0.34, 0.2], [0.34, 0.2]]) k.log('old', x, 0, z, x * 0.94, 0.9, z * 0.9, 0.035, { seg: 6 });
      k.box('old', 0, 0.3, 0, 0.7, 0.04, 0.42, { solid: false }); k.box('old', 0, 0.86, 0, 0.78, 0.06, 0.5); k.box('old', 0, 0.96, 0.02, 0.84, 0.04, 0.58, { pitch: 0.26 }); k.box('old', 0, 0.9, 0.3, 0.84, 0.05, 0.03, { solid: false });
      k.box('hide', 0, 0.99, 0.02, 0.52, 0.016, 0.37, { pitch: 0.26, solid: false });
      for (const s of [-1, 1]) { k.box('pale', s * 0.127, 1.008, 0.02, 0.24, 0.026, 0.33, { pitch: 0.26, roll: -s * 0.05, solid: false }); for (let i = 0; i < 6; i++) k.box('black', s * 0.127 + (i % 2) * 0.012, 1.026 - (i - 2.5) * 0.0105, 0.02 + (i - 2.5) * 0.041, 0.17 - (i % 3) * 0.03, 0.003, 0.006, { pitch: 0.26, solid: false }); }
      k.log('black', 0.33, 0.89, -0.13, 0.33, 0.95, -0.13, 0.035, { seg: 8, r2: 0.025 }); k.log('pale', 0.33, 0.94, -0.13, 0.4, 1.24, -0.2, 0.004, { seg: 4, r2: 0.012 });
      k.log('pale', -0.32, 0.89, -0.13, -0.32, 0.99, -0.13, 0.022, { seg: 7 }); k.log('bronze', -0.32, 0.885, -0.13, -0.32, 0.9, -0.13, 0.05, { seg: 8 }); k.box('glow', -0.32, 1.015, -0.13, 0.014, 0.04, 0.014, { solid: false });
      break; }
    case 'strongbox': case 'cache': case 'vault': {
      // an oak chest with a barrel lid, bound in iron: three straps, a lock plate with its hasp, a ring at each end
      const s = name === 'vault' ? 1.5 : 1;
      k.box('old', 0, 0.25 * s, 0, 0.9 * s, 0.5 * s, 0.56 * s);
      for (const x of [-0.33, 0, 0.33]) k.box('rust', x * s, 0.25 * s, 0, 0.07 * s, 0.5 * s, 0.585 * s, { solid: false });
      // The lid is its own piece on a hinge along the back edge (the hobby view swings it open: `lid` by name).
      // A half barrel, hollow underneath; its coordinates are from the hinge. Under it: the dark of the box and
      // what it holds, which nobody sees until it opens.
      { const L = new Kit(0, 0, 0, 0), R = 0.28 * s, NS = 9;
        const q = (x: number, t: number, r: number): number[] => [x * s, Math.sin(t) * r, R + Math.cos(t) * r];
        for (let i = 0; i < NS; i++) {
          const t0 = (i / NS) * Math.PI, t1 = ((i + 1) / NS) * Math.PI;
          L.quad('old', [q(-0.45, t0, R), q(0.45, t0, R), q(0.45, t1, R), q(-0.45, t1, R)], true);
          for (const e of [-1, 1]) L.tri('old', [[e * 0.45 * s, 0, R], q(e * 0.45, t0, R), q(e * 0.45, t1, R)]);
          for (const [x, w] of [[-0.447, 0.016], [-0.33, 0.035], [0, 0.035], [0.33, 0.035], [0.447, 0.016]]) L.quad('rust', [q(x - w, t0, R * 1.04), q(x + w, t0, R * 1.04), q(x + w, t1, R * 1.04), q(x - w, t1, R * 1.04)], true);
        }
        L.box('rust', 0, -0.02 * s, 2 * R + 0.02 * s, 0.05 * s, 0.12 * s, 0.014 * s, { solid: false });   // the hasp hangs from the lid
        lid = L.finish(null, 'lid'); lid.position.set(0, 0.5 * s, -R); }
      k.box('black', 0, 0.5 * s, 0, 0.82 * s, 0.012, 0.48 * s, { solid: false });
      k.stone('bronze', 0, 0.5 * s, 0, 0.66 * s, 0.2 * s, 0.36 * s, 0.7); k.stone('bronze', 0.16 * s, 0.53 * s, 0.03 * s, 0.3 * s, 0.16 * s, 0.24 * s, 2.1);
      for (const [x, y, z] of [[-0.14, 0.6, 0.05], [0.2, 0.61, -0.04], [0.02, 0.6, -0.1], [-0.24, 0.575, -0.06], [0.1, 0.61, 0.08], [0.27, 0.585, 0.07], [-0.05, 0.605, 0.0]]) k.box('glow', x * s, y * s, z * s, 0.022, 0.012, 0.022, { solid: false, yaw: x * 9 });
      for (const e of [-1, 1]) { k.box('rust', e * 0.46 * s, 0.25 * s, 0, 0.02 * s, 0.5 * s, 0.57 * s, { solid: false }); k.log('rust', e * 0.47 * s, 0.36 * s, -0.07 * s, e * 0.5 * s, 0.26 * s, 0, 0.012 * s, { seg: 4 }); k.log('rust', e * 0.47 * s, 0.36 * s, 0.07 * s, e * 0.5 * s, 0.26 * s, 0, 0.012 * s, { seg: 4 }); }
      for (const [x, y] of [[-0.42, 0.04], [0.42, 0.04], [-0.42, 0.46], [0.42, 0.46], [-0.17, 0.04], [0.17, 0.04]]) k.log('rust', x * s, y * s, 0.28 * s, x * s, y * s, 0.298 * s, 0.022 * s, { seg: 6 });
      k.box('rust', 0, 0.4 * s, 0.288 * s, 0.15 * s, 0.17 * s, 0.018 * s, { solid: false }); k.box('ember', 0, 0.39 * s, 0.299 * s, 0.022 * s, 0.045 * s, 0.006, { solid: false });
      break; }
    case 'lock': case 'seal': k.log('stone', 0, 1.4, -0.15, 0, 1.4, 0.15, 1.3, { seg: 16 }); k.log('bronze', 0, 1.4, 0.12, 0, 1.4, 0.2, 0.9, { seg: 16 }); k.log('stone', 0, 1.4, 0.14, 0, 1.4, 0.23, 0.7, { seg: 12 }); k.box(name === 'seal' ? 'moon' : 'ember', 0, 1.4, 0.24, 0.08, 0.7, 0.02); k.box(name === 'seal' ? 'moon' : 'ember', 0, 1.4, 0.24, 0.5, 0.08, 0.02); break;
    case 'valve': k.log('rust', 0, 0, 0, 0, 1.1, 0, 0.09, { seg: 7 }); k.log('rust', 0, 1.1, -0.05, 0, 1.1, 0.05, 0.36, { seg: 12 }); k.log('bronze', 0, 1.1, -0.08, 0, 1.1, 0.1, 0.08, { seg: 7 }); k.box('ember', 0, 0.5, 0.1, 0.1, 0.1, 0.03); break;
    case 'switch': case 'wheel': k.box('rust', 0, 0.12, 0, 0.5, 0.24, 0.7); k.log('rust', 0, 0.2, 0, 0.12, 1.25, -0.35, 0.04, { seg: 6 }); k.log('bronze', 0.12, 1.25, -0.35, 0.14, 1.42, -0.4, 0.07, { seg: 7 }); k.box('ember', 0, 0.26, 0.2, 0.12, 0.03, 0.12); break;
    case 'bellows': k.box('planks', 0, 0.5, 0, 1.3, 0.1, 1.8); k.box('old', 0, 0.85, 0, 1.2, 0.6, 1.6, { pitch: 0.12 }); k.box('planks', 0, 1.2, 0.1, 1.3, 0.1, 1.8, { pitch: 0.24 }); k.log('rust', 0, 0.6, -0.9, 0, 0.6, -1.7, 0.12, { r2: 0.05, seg: 7 }); k.log('dark', -0.5, 0, 0.6, -0.5, 0.5, 0.6, 0.06); k.log('dark', 0.5, 0, 0.6, 0.5, 0.5, 0.6, 0.06); break;
    // a scrying bowl of the well's water on a silver stem (it was a stone tub with a flat white lid, beside the well itself)
    case 'well': k.log('silver', 0, 0, 0, 0, 0.06, 0, 0.42, { seg: 14, r2: 0.34 }); k.log('silver', 0, 0.06, 0, 0, 0.84, 0, 0.13, { seg: 10, r2: 0.07 }); k.log('silver', 0, 0.84, 0, 0, 0.9, 0, 0.07, { seg: 10, r2: 0.16 });
      k.log('bronze', 0, 0.9, 0, 0, 1.02, 0, 0.2, { seg: 20, r2: 0.56 }); k.log('bronze', 0, 1.02, 0, 0, 1.05, 0, 0.56, { seg: 20, r2: 0.58 }); k.log('moonpool', 0, 1.03, 0, 0, 1.056, 0, 0.52, { seg: 20 });
      for (let i = 0; i < 3; i++) { const a = i * 2.094; k.box('moon', Math.sin(a) * 0.57, 1.0, Math.cos(a) * 0.57, 0.05, 0.07, 0.02, { yaw: a, solid: false }); } break;
    case 'stone': {
      // a listening stone: a leaning menhir footed with smaller stones, three moon-lit marks down its face
      k.stone('rock', 0, 0.95, 0, 0.82, 2.1, 0.5, 0.2); k.stone('rock', 0.42, 0.14, 0.16, 0.5, 0.34, 0.4, 1.1); k.stone('rock', -0.4, 0.1, -0.12, 0.42, 0.26, 0.36, 2.3); k.stone('rock', -0.1, 0.08, 0.3, 0.34, 0.2, 0.3, 0.6);
      for (let j = 0; j < 3; j++) {
        // three cut marks: a stem with two rising arms, a chevron, a stem with two falling arms
        const y = 0.72 + j * 0.4, z = 0.258 - j * 0.014, m = (x: number, dy: number, w: number, h: number, roll: number): void => { k.box('moon', x, y + dy, z, w, h, 0.012, { roll, solid: false }); };
        if (j !== 1) { m(0, 0, 0.026, 0.22, 0); for (const d of [-1, 1]) m(d * 0.04, (j ? -1 : 1) * 0.045, 0.024, 0.12, d * (j ? 0.75 : -0.75)); }
        else for (const d of [-1, 1]) m(0, d * 0.045, 0.024, 0.14, d * 0.85);
      }
      break; }
    case 'cradle': for (let i = 0; i < 5; i++) { const a = i * 1.257; k.log('bark', Math.sin(a) * 1.1, 0, Math.cos(a) * 1.1, Math.sin(a + 0.5) * 0.5, 1.5, Math.cos(a + 0.5) * 0.5, 0.11, { r2: 0.04, seg: 6 }); } k.log('ember', 0, 0.9, 0, 0, 1.25, 0, 0.2, { seg: 8, r2: 0.12 }); break;
    case 'sluice': for (const s of [-0.7, 0.7]) k.log('old', s, 0, 0, s, 2.0, 0, 0.08, { seg: 6 }); k.box('old', 0, 2.0, 0, 1.7, 0.12, 0.14); k.box('dark', 0, 0.7, 0, 1.3, 1.1, 0.07); k.log('rust', 0, 1.3, 0, 0, 2.3, 0, 0.03, { seg: 5 }); k.log('rust', 0, 2.3, -0.04, 0, 2.3, 0.04, 0.26, { seg: 10 }); break;
    case 'log': k.log('pale', -0.9, 0.2, 0, 0.9, 0.24, 0.2, 0.2, { seg: 8 }); k.box('ember', 0.2, 0.42, 0.06, 0.22, 0.16, 0.18, { yaw: 0.6 }); break;
    case 'anchor': k.log('logs', 0, 0, 0, 0, 2.6, 0, 0.14, { seg: 7 }); k.box('rust', 0, 2.4, 0.18, 0.12, 0.3, 0.2); k.log('rope', 0, 1.0, 0, 0, 1.3, 0, 0.24, { seg: 9 }); k.box('ember', 0, 2.4, 0.3, 0.05, 0.1, 0.02); break;
    case 'lantern': k.log('rust', 0, 0, 0, 0, 1.3, 0, 0.05, { seg: 6 }); k.box('rust', 0, 1.42, 0, 0.26, 0.04, 0.26); k.box('moon', 0, 1.56, 0, 0.16, 0.24, 0.16); k.box('rust', 0, 1.7, 0, 0.26, 0.04, 0.26); break;
    case 'loom': for (const s of [-0.9, 0.9]) k.log('pale', s, 0, 0, s, 2.2, 0, 0.06, { seg: 6 }); k.box('pale', 0, 2.2, 0, 2.0, 0.1, 0.1); k.box('pale', 0, 0.5, 0, 2.0, 0.1, 0.1); for (let i = 0; i < 9; i++) k.box('moon', -0.7 + i * 0.175, 1.35, 0, 0.012, 1.6, 0.012); break;
    case 'nest': for (let i = 0; i < 16; i++) { const a = i * 0.4; k.log('bark', Math.sin(a) * 0.7, 0.1 + (i % 3) * 0.08, Math.cos(a) * 0.7, Math.sin(a + 0.9) * 0.75, 0.16 + (i % 2) * 0.1, Math.cos(a + 0.9) * 0.75, 0.035, { seg: 5 }); } k.log('pale', -0.1, 0.12, 0, -0.1, 0.34, 0, 0.11, { seg: 7, r2: 0.07 }); k.log('moon', 0.16, 0.12, 0.1, 0.16, 0.3, 0.1, 0.09, { seg: 7, r2: 0.05 }); break;
    case 'tag': k.log('dark', 0, 0, 0, 0, 0.9, 0, 0.04, { seg: 5 }); k.box('bronze', 0, 0.95, 0.03, 0.2, 0.28, 0.02); k.box('ember', 0, 0.95, 0.045, 0.1, 0.03, 0.01); break;
    case 'scroll':
      // a rolled scroll on its rod, tied with a red band, a wax seal on the band
      k.log('pale', -0.17, 1.0, 0, 0.17, 1.0, 0, 0.048, { seg: 10 }); k.log('pale', -0.16, 0.99, 0.03, 0.16, 0.975, 0.075, 0.012, { seg: 5 });
      for (const e of [-1, 1]) { k.log('bronze', e * 0.17, 1.0, 0, e * 0.21, 1.0, 0, 0.018, { seg: 7 }); k.log('bronze', e * 0.21, 1.0, 0, e * 0.235, 1.0, 0, 0.03, { seg: 8, r2: 0.012 }); }
      k.log('dyeR', -0.025, 1.0, 0, 0.025, 1.0, 0, 0.051, { seg: 10 }); k.log('ember', 0, 1.0, 0.048, 0, 1.0, 0.058, 0.02, { seg: 8 }); break;
    case 'rune':
      // a hand-sized stone tablet, worn round, its rune cut deep and still warm
      k.stone('rock', 0, 1.0, 0, 0.3, 0.42, 0.11, 0); k.box('ember', 0, 1.0, 0.052, 0.022, 0.22, 0.012, { solid: false }); k.box('ember', 0.04, 1.055, 0.052, 0.1, 0.02, 0.012, { roll: 0.6, solid: false }); k.box('ember', -0.04, 0.955, 0.052, 0.1, 0.02, 0.012, { roll: 0.6, solid: false }); break;
    case 'leaf':
      // a songleaf: a long silver leaf, cupped along its midrib, a stalk at its base
      for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const z0 = -0.2 + i * 0.08, z1 = z0 + 0.08, w = (t: number): number => 0.105 * Math.sin(Math.PI * Math.min(1, (t + 0.2) / 0.42)) ** 0.8; k.quad('silk', [[0, 1.0, z0], [0, 1.0, z1], [s * w(z1), 1.0 + 0.035 * w(z1) / 0.105, z1], [s * w(z0), 1.0 + 0.035 * w(z0) / 0.105, z0]], true); }
      k.log('pale', 0, 1.002, -0.27, 0, 1.002, -0.2, 0.006, { seg: 4 }); k.log('moon', 0, 1.003, -0.2, 0, 1.003, 0.2, 0.006, { seg: 4, r2: 0.002 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.log('moon', 0, 1.004, -0.13 + i * 0.08, s * 0.06, 1.022, -0.08 + i * 0.08, 0.0025, { seg: 3 }); break;
    default: break;
  }
  const g = k.finish(null, 'prop:' + name);
  if (lid) g.add(lid);
  return g;
}

function vehicle(kind: string, deep = false): THREE.Group {
  const k = new Kit(0, 0, 0, 0);
  if (kind === 'cart') {
    k.box('rust', 0, -0.06, 0, 1.3, 0.1, 2.3);
    for (const s of [-1, 1]) { k.box('rust', s * 0.68, 0.36, 0, 0.07, 0.8, 2.3, { roll: -s * 0.1 }); k.box('bronze', s * 0.72, 0.76, 0, 0.1, 0.08, 2.4); for (const z of [-0.75, 0.75]) k.log('plate', s * 0.56, -0.34, z, s * 0.66, -0.34, z, 0.26, { seg: 12 }); }
    k.box('rust', 0, 0.36, 1.15, 1.3, 0.8, 0.07); k.box('rust', 0, 0.3, -1.15, 1.3, 0.7, 0.07); k.box('dark', 0, -0.2, 0, 0.9, 0.16, 2.0);
    k.log('rust', 0, 0.3, -1.2, 0, 1.2, -1.45, 0.035, { seg: 5 }); k.box('rust', 0, 1.22, -1.5, 0.2, 0.05, 0.2); k.box('glow', 0, 1.34, -1.5, 0.13, 0.18, 0.13);
  } else if (kind === 'lift') {
    k.box('planks', 0, -0.08, 0, 3.4, 0.14, 3.4); k.box('dark', 0, -0.22, 0, 3.6, 0.14, 0.3); k.box('dark', 0, -0.22, 1.4, 3.6, 0.14, 0.24); k.box('dark', 0, -0.22, -1.4, 3.6, 0.14, 0.24);
    for (const [x, z] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) { k.log('pale', x, 0, z, x, 2.7, z, 0.07, { seg: 6 }); k.rope(x, 2.7, z, 0, 4.4, 0, 0.05, 0.03);
      // a cut crystal in a bronze collar on each post (amber glass on the dwarven lift), not a bare block of light
      const lm = deep ? 'glow' : 'moon'; k.log('bronze', x, 2.12, z, x, 2.18, z, 0.11, { seg: 6 }); k.log(lm, x, 2.18, z, x, 2.3, z, 0.085, { seg: 6, r2: 0.13 }); k.log(lm, x, 2.3, z, x, 2.46, z, 0.13, { seg: 6, r2: 0.08 }); k.log('bronze', x, 2.46, z, x, 2.5, z, 0.1, { seg: 6 }); }
    k.fence('pale', [[-1.6, 0, 1.6], [-1.6, 0, -1.6], [1.6, 0, -1.6], [1.6, 0, 1.6]], 1.05); k.box('pale', 0, 2.7, -1.6, 3.3, 0.08, 0.1); k.box('pale', 0, 2.7, 1.6, 3.3, 0.08, 0.1); k.box('pale', -1.6, 2.7, 0, 0.1, 0.08, 3.3); k.box('pale', 1.6, 2.7, 0, 0.1, 0.08, 3.3);
    k.rope(0, 4.4, 0, 0, 60, 0, 0, 0.05);
  } else if (kind === 'canoe') {
    canoe(k, 0, -0.3, 0, 0, 4.8);
  } else if (kind === 'zip') {
    k.log('rust', -0.3, 2.05, 0, 0.3, 2.05, 0, 0.025, { seg: 6 }); k.log('rust', 0, 2.05, 0, 0, 2.5, 0, 0.02, { seg: 5 }); k.log('plate', -0.03, 2.56, 0, 0.03, 2.56, 0, 0.09, { seg: 10 });
  }
  return k.finish(null, 'ride:' + kind);
}

const _p = new THREE.Vector3();
interface Npc {
  it: Interactable; kind: NpcLook; look: Look;
  near: Avatar | null; far: Avatar | null; cur: Avatar | null;
  yaw: number; speed: number; stride: number; feet: THREE.Vector3; seen: boolean; stagger: number;
}
/** Fixed footprints at the prop's placed floor and yaw. Collectibles float freely. */
function placeFootprint(physics: Physics, name: string, x: number, y: number, z: number, yaw: number): void {
  const desk = name === 'ledger', stone = name === 'stone';
  if (!desk && !stone && !['strongbox', 'cache', 'vault'].includes(name)) return;
  const scale = name === 'vault' ? 1.5 : 1;
  const hx = (desk ? 0.42 : stone ? 0.36 : 0.45) * scale;
  const hy = (desk ? 0.49 : stone ? 0.98 : 0.38) * scale;
  const hz = (desk ? 0.29 : stone ? 0.23 : 0.28) * scale;
  physics.addBox(x, y + hy, z, hx, hy, hz,
    { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) },
    stone ? 'stone' : 'wood', Layer.Prop);
}

/** Props set in a ring, for looking at them alone (`?props=ledger,strongbox` on the hunter turntable). */
export function propRing(names: string[], r = 1.7, physics?: Physics, origin = new THREE.Vector3()): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(origin);
  names.forEach((name, i) => {
    const o = prop(name), yaw = (i / names.length) * Math.PI * 2;
    o.position.set(Math.sin(yaw) * r, 0, Math.cos(yaw) * r);
    o.rotation.y = yaw;
    g.add(o);
    if (physics) placeFootprint(physics, name, origin.x + o.position.x, origin.y, origin.z + o.position.z, yaw);
  });
  return g;
}

export class Actors {
  readonly group = new THREE.Group();
  private readonly npcs: Npc[] = [];
  private frame = 0;
  private readonly things: { it: Interactable; obj: THREE.Group; float: boolean }[] = [];
  private readonly rides: { it: Interactable; obj: THREE.Group }[] = [];
  private t = 0; private moteT = 0;
  /** lane F hook: an NPC on its rounds (src/game/life/town.ts) gives its facing and pace here */
  walk: ((ref: string) => import('../game/life/stations').WorkPose | null) | null = null;
  /** lane R: the NPC the player is talking with (ref): faces the player and talks with a hand */
  talking: string | null = null;
  private talkK = 0;
  private glance: Npc | null = null;
  private nextGlance = 0;
  private glanceEnd = 0;
  /** lane R: a speaker's hand gesture, laid over the bones (AvatarPose.post): the right forearm lifts and turns
   *  with the words, the chest leans in a little, the head nods now and then */
  private readonly gesture = (b: Record<string, THREE.Bone>): void => {
    const k = this.talkK, t = this.t; if (k < 0.01) return;
    const beat = 0.5 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 0.9 + 1);
    b.upperR.rotateX(-0.32 * k * (0.7 + 0.3 * beat)); b.upperR.rotateZ(0.12 * k);
    b.foreR.rotateX(-(0.9 + 0.35 * beat) * k); b.foreR.rotateY(0.25 * k * Math.sin(t * 1.7));
    b.chest.rotation.x += 0.05 * k; b.chest.rotation.y += 0.06 * k * Math.sin(t * 0.8);
    b.head.rotation.x += 0.07 * k * Math.max(0, Math.sin(t * 3.1)) * Math.max(0, Math.sin(t * 0.7));
  };

  constructor(private readonly director: Director, private readonly fx: Fx, private readonly physics: Physics,
    ready: (realm: Interactable['realm']) => boolean = () => true) {
    const cache = new Map<string, THREE.Group>();
    let i = 0;
    for (const it of director.interactables) {
      i++;
      if (it.kind === 'npc' || it.kind === 'vendor') {
        // a person of their trade, built when first seen (src/chars/person.ts NPC_LOOKS)
        const kind = NPC_LOOKS[it.prop] ?? NPC_LOOKS.hunter;
        this.npcs.push({ it, kind, look: varyLook(kind.look, i * 7 + it.ref.length * 131 + it.ref.charCodeAt(0), it.prop === 'miller' || it.prop.startsWith('elf') || it.prop === 'dwarf_thane'), near: null, far: null, cur: null, yaw: i * 2.4, speed: 0, stride: 0, feet: new THREE.Vector3(), seen: false, stagger: i });
      } else if (it.kind === 'ride') {
        const obj = vehicle(it.prop, it.id.includes('deep')); obj.visible = false; this.group.add(obj); this.rides.push({ it, obj });
      } else if (it.kind !== 'board') {
        let src = cache.get(it.prop); if (!src) { src = it.prop==='roadcart'?vehicle('cart'):prop(it.prop); cache.set(it.prop, src); }
        const obj = src.clone(); obj.visible = false; obj.rotation.y = i * 1.9; this.group.add(obj);
        if (it.kind !== 'collectible' && ready(it.realm)) placeFootprint(physics, it.prop, it.pos.x, it.pos.y, it.pos.z, obj.rotation.y);
        this.things.push({ it, obj, float: it.kind === 'collectible' });
      }
    }
  }

  /** The light of the props that glow (the amber root of the first quest): lamps for the world's pool, so the
   *  root lights the bank it lies on and is seen from the road. */
  glows(): { x: number; y: number; z: number; color: number; intensity: number; dist: number; flicker: number }[] {
    return this.things.filter((t) => t.it.prop === 'root').map((t) => ({ x: t.it.pos.x, y: t.it.pos.y + 2.0, z: t.it.pos.z, color: 0xffa040, intensity: 22, dist: 12, flicker: 0.4 }));
  }

  placeRealm(realm: string): void {
    for (const {it,obj} of this.things) {
      if (it.realm === realm && it.kind !== 'collectible')
        placeFootprint(this.physics,it.prop,it.pos.x,it.pos.y,it.pos.z,obj.rotation.y);
    }
  }

  /** The lamps of a realm baked into its props where they stand: a prop is built at the origin and moved,
   *  so it had no lamp light and drew black in the mines and indoors. (Collectibles bob, and glow.) */
  bakeRealm(realm: string, lamps: Parameters<typeof bakePlaced>[1]): void {
    for (const { it, obj, float } of this.things) {
      if (it.realm !== realm || float) continue;
      obj.position.set(it.pos.x, it.pos.y, it.pos.z); bakePlaced(obj, lamps);
    }
  }

  private body(n: Npc, near: boolean): Avatar {
    let a = near ? n.near : n.far;
      if (!a) {
        a = new Avatar({ phone: !near, look: n.look, cloak: n.kind.cloak, scale: n.kind.scale });
        a.group.name = 'npc:' + n.it.ref + (near ? ':near' : ':far');
        if (!near) a.group.traverse((o) => { o.castShadow = false; });
        a.group.visible = false; this.group.add(a.group); if (near) n.near = a; else n.far = a;
      }
    return a;
  }

  warm(feet: THREE.Vector3, realm: string): void {
    for (const n of this.npcs) {
      if (n.it.realm !== realm) continue;
      const p = n.it.pos, d = Math.hypot(p.x-feet.x,p.y-feet.y,p.z-feet.z);
      if (d < 100) this.body(n,false);
      if (d < NPC_NEAR + 8) this.body(n,true);
    }
  }

  update(dt: number, cam: THREE.Vector3, player: { x: number; y: number; z: number }): void {
    this.t += dt; this.moteT -= dt;
    this.talkK += ((this.talking ? 1 : 0) - this.talkK) * Math.min(1, dt * 3); const mote = this.moteT <= 0; if (mote) this.moteT = 0.22;
    const realm = this.director.area.realm;
    this.frame++;
    if (this.t >= this.nextGlance) {
      let nearest: Npc | null = null, best = 9;
      for (const n of this.npcs) {
        if (n.it.realm !== realm || n.speed > 0.25 || this.talking === n.it.ref) continue;
        const p = n.it.pos, d = (p.x-player.x)**2+(p.y-player.y)**2+(p.z-player.z)**2;
        if (d < best) { best = d; nearest = n; }
      }
      this.glance = nearest;
      this.glanceEnd = this.t + 1.1;
      this.nextGlance = this.t + (nearest ? 2.2 + (nearest.stagger%5)*0.18 : 0.24);
    }
    for (const n of this.npcs) {
      const p = n.it.pos; const d2 = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      const vis = n.it.realm === realm && d2 < 90 * 90;
      if (!vis) { if (n.cur) { n.cur.group.visible = false; n.cur = null; } n.seen = false; continue; }
      // the full person close by, the phone level beyond (with a band between, so it does not flicker)
      const near = d2 < (n.cur && n.cur === n.near ? (NPC_NEAR + 3) ** 2 : NPC_NEAR ** 2);
      const a = this.body(n,near);
      if (n.cur !== a) { if (n.cur) n.cur.group.visible = false; a.group.visible = true; n.cur = a; n.seen = false; }
      // far ones move at a quarter of the frames
      const slow = d2 > 45 * 45, step = slow ? 4 : 1;
      if (slow && n.seen && (this.frame + n.stagger) % 4 !== 0) continue;
      const dx = player.x - p.x, dz = player.z - p.z, pd2 = dx * dx + dz * dz;
      const w = this.walk ? this.walk(n.it.ref) : null; // lane F hook: rounds set facing and gait
      n.speed = w ? w.speed : 0;
      const talk = this.talking === n.it.ref;
      if (talk) { const want = Math.atan2(dx, dz); n.yaw = speakerTurn(n.yaw,want,dt); n.speed = 0; }
      else if (w) { const dy = wrapAngle(w.yaw - n.yaw); n.yaw += dy * Math.min(1, dt * step * 5); n.stride += w.speed * dt * step * 1.7; }
      n.feet.set(p.x, p.y, p.z);
      const moving = n.speed > 0.25, look = talk || (n === this.glance && this.t < this.glanceEnd && pd2 < 9) ? Math.atan2(dx, dz) : n.yaw;
      const P: AvatarPose = { speed: n.speed, moveYaw: n.yaw + Math.PI, grounded: true, crouch: false, swimming: false, vy: 0, stride: n.stride };
      if (!moving) P.face = n.yaw + Math.PI;
      if (talk) P.post = this.gesture;
      else if (w && (w.serving || w.pose==='work' || w.pose==='talk' || w.activity==='carry' && moving)) {
        P.post = b => {
          const beat=Math.sin(w.phase*2.5);
          switch(w.activity) {
            case 'carry': b.upperL.rotateX(-.55);b.upperR.rotateX(-.55);b.foreL.rotateX(-1);b.foreR.rotateX(-1);break;
            case 'bench': b.chest.rotateX(.17);b.upperR.rotateX(-.65);b.foreR.rotateX(-.75+.32*beat);break;
            case 'fire': b.chest.rotateX(.22);b.upperL.rotateX(-.64);b.upperR.rotateX(-.68+.14*beat);break;
            case 'sweep': b.chest.rotateY(.24*beat);b.upperR.rotateX(-.63);b.foreL.rotateX(-.8);break;
            case 'sit': b.hips.position.y-=.23;b.thighL.rotateX(-.85);b.thighR.rotateX(-.85);b.shinL.rotateX(1.12);b.shinR.rotateX(1.12);break;
            case 'lean': b.chest.rotateZ(.14);b.foreL.rotateX(-.8);break;
            case 'talk': b.foreR.rotateX(-.61+.2*beat);b.head.rotateX(.07*beat);break;
          }
        };
      }
      a.update(n.seen ? dt * step : 0.016, n.feet, look + Math.PI, P, false);
      n.seen = true;
    }
    for (const th of this.things) {
      const it = th.it, p = it.pos; const d2 = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      const event = it.ref==='road_cart'?'hp_road_cart':it.ref==='mill_shutters'?'hp_mill_shutters':null;
      const vis = (!event || this.director.happeningId===event) && it.realm === realm && d2 < 80 * 80 && !(th.float && it.spent); th.obj.visible = vis; if (!vis) continue;
      th.obj.position.set(p.x, p.y - (it.ref==='mill_shutters' && it.spent ? .65 : 0) + (th.float ? Math.sin(this.t * 1.8 + p.x) * 0.12 : 0), p.z);
      if (th.float) th.obj.rotation.y += dt * 1.2;
      if (mote && it.active && !it.spent && d2 < 45 * 45) this.fx.glow(_p.set(p.x + (Math.random() - 0.5) * 0.7, p.y + 0.3 + Math.random() * 0.8, p.z + (Math.random() - 0.5) * 0.7), 0.16, 0.02, 1.5, th.float ? [0.7, 1.6, 2.2] : [2.4, 1.5, 0.45], 0.7);
    }
    const ride = this.director.ride;
    for (const r of this.rides) {
      const it = r.it, p = it.pos;
      if (ride && ride.id === it.ref) { r.obj.visible = true; r.obj.position.set(ride.pos.x, ride.pos.y, ride.pos.z); r.obj.rotation.set(ride.kind === 'lift' ? 0 : ride.pitch, ride.kind === 'lift' ? 0 : ride.yaw, 0, 'YXZ'); continue; }
      const d2 = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      let vis = it.realm === realm && d2 < 120 * 120 && it.prop !== 'zip';
      if (vis && ride && (ride.pos.x - p.x) ** 2 + (ride.pos.y - p.y) ** 2 + (ride.pos.z - p.z) ** 2 < 100) vis = false;
      r.obj.visible = vis; if (vis) { r.obj.position.set(p.x, p.y, p.z); if (mote && it.active && d2 < 45 * 45) this.fx.glow(_p.set(p.x + (Math.random() - 0.5), p.y + 0.4 + Math.random(), p.z + (Math.random() - 0.5)), 0.16, 0.02, 1.5, [2.4, 1.5, 0.45], 0.7); }
    }
  }
}
