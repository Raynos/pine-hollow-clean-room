// Everything the director knows about that needs a body: NPC figures, quest props, collectibles and
// ride vehicles. Positions are read live from the director's interactables.
import * as THREE from 'three';
import type { Director, Interactable } from '../game/director';
import { BIPEDS, buildBiped, type BipedSpec, type Pose, type RigInst, type Skin } from './rigs';
import { Kit } from './kit';
import { canoe } from './sites';
import type { Fx } from '../fx/fx';

type RGB = [number, number, number];
const rgb = (h: number): RGB => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const DWARF: BipedSpec = { h: 1.34, shoulder: 0.3, limb: 0.078, torso: 0.25, head: 0.135, style: 'human', beard: true, hair: [0.16, 0.07, 0.025], skin: [0.27, 0.16, 0.11] };
const ELF: BipedSpec = { h: 1.98, shoulder: 0.2, limb: 0.046, torso: 0.14, head: 0.1, style: 'human', ears: true, cloak: true, hair: [0.3, 0.28, 0.2], skin: [0.3, 0.24, 0.2], accent: [0.2, 0.22, 0.16] };
const HUMAN: BipedSpec = { h: 1.78, shoulder: 0.22, limb: 0.055, torso: 0.17, head: 0.11, style: 'human' };
const dim = (h: number, l: number): RGB => { const c = rgb(h), k = l / Math.max(0.01, (c[0] + c[1] + c[2]) / 3); return [c[0] * k, c[1] * k, c[2] * k]; };
const LOOKS: Record<string, [BipedSpec, number, Skin]> = {
  hunter: [{ ...HUMAN, hat: true, pack: true, accent: [0.16, 0.05, 0.02] }, 0x5a4a36, 'cloth'], ranger: [{ ...HUMAN, hood: true, cloak: true, pack: true }, 0x34482c, 'cloth'], trader: [{ ...HUMAN, accent: [0.2, 0.13, 0.04], hair: [0.1, 0.05, 0.02] }, 0x70503a, 'cloth'], miller: [{ ...HUMAN, hat: true, hair: [0.2, 0.19, 0.17] }, 0x8a8070, 'cloth'], sawyer: [{ ...HUMAN, beard: true, hair: [0.09, 0.04, 0.02] }, 0x6e3c2c, 'cloth'],
  dwarf_miner: [DWARF, 0x5c4a3a, 'cloth'], dwarf_smith: [DWARF, 0x6a3e28, 'cloth'], dwarf_thane: [DWARF, 0x8a6a34, 'bronze'],
  elf_archer: [ELF, 0x6f8a78, 'cloth'], elf_keeper: [ELF, 0x9aa6b0, 'cloth'], elf_speaker: [ELF, 0xc8ccb8, 'pale'],
};

/** Quest props, built around the origin (y = 0 is the floor). */
function prop(name: string): THREE.Group {
  const k = new Kit(0, 0, 0, 0);
  switch (name) {
    case 'root': for (let i = 0; i < 6; i++) { const a = i * 1.05; k.log('bark', 0, 0.25, 0, Math.sin(a) * 1.5, -0.1, Math.cos(a) * 1.5, 0.2, { r2: 0.05, seg: 6 }); } k.log('bark', 0, 0, 0, 0.1, 0.8, 0, 0.3, { r2: 0.16, seg: 7 }); k.box('ember', 0.12, 0.62, 0.2, 0.2, 0.26, 0.16, { yaw: 0.5 }); k.box('ember', -0.2, 0.3, -0.16, 0.14, 0.2, 0.14, { yaw: 1.1 }); break;
    case 'tracks': for (let i = 0; i < 4; i++) { const x = (i % 2 ? 0.2 : -0.2), z = i * 0.5 - 0.8; k.box('ember', x, 0.03, z, 0.13, 0.02, 0.16, { yaw: 0.2 }); k.box('ember', x - 0.07, 0.03, z - 0.13, 0.05, 0.02, 0.06); k.box('ember', x + 0.07, 0.03, z - 0.13, 0.05, 0.02, 0.06); } break;
    case 'ledger': k.box('old', 0, 0.35, 0, 0.8, 0.7, 0.6); k.box('pale', 0, 0.74, 0, 0.42, 0.07, 0.3, { yaw: 0.3 }); k.box('hide', 0, 0.78, 0, 0.44, 0.02, 0.32, { yaw: 0.3 }); break;
    case 'strongbox': case 'cache': case 'vault': { const s = name === 'vault' ? 1.5 : 1; k.box('rust', 0, 0.3 * s, 0, 0.9 * s, 0.6 * s, 0.6 * s); k.box('bronze', 0, 0.63 * s, 0, 0.95 * s, 0.08 * s, 0.65 * s); k.box('bronze', 0, 0.3 * s, 0.31 * s, 0.16 * s, 0.22 * s, 0.03); k.box(name === 'vault' ? 'moon' : 'glow', 0, 0.3 * s, 0.33 * s, 0.05 * s, 0.09 * s, 0.02); break; }
    case 'lock': case 'seal': k.log('stone', 0, 1.4, -0.15, 0, 1.4, 0.15, 1.3, { seg: 16 }); k.log('bronze', 0, 1.4, 0.12, 0, 1.4, 0.2, 0.9, { seg: 16 }); k.log('stone', 0, 1.4, 0.14, 0, 1.4, 0.23, 0.7, { seg: 12 }); k.box(name === 'seal' ? 'moon' : 'ember', 0, 1.4, 0.24, 0.08, 0.7, 0.02); k.box(name === 'seal' ? 'moon' : 'ember', 0, 1.4, 0.24, 0.5, 0.08, 0.02); break;
    case 'valve': k.log('rust', 0, 0, 0, 0, 1.1, 0, 0.09, { seg: 7 }); k.log('rust', 0, 1.1, -0.05, 0, 1.1, 0.05, 0.36, { seg: 12 }); k.log('bronze', 0, 1.1, -0.08, 0, 1.1, 0.1, 0.08, { seg: 7 }); k.box('ember', 0, 0.5, 0.1, 0.1, 0.1, 0.03); break;
    case 'switch': case 'wheel': k.box('rust', 0, 0.12, 0, 0.5, 0.24, 0.7); k.log('rust', 0, 0.2, 0, 0.12, 1.25, -0.35, 0.04, { seg: 6 }); k.log('bronze', 0.12, 1.25, -0.35, 0.14, 1.42, -0.4, 0.07, { seg: 7 }); k.box('ember', 0, 0.26, 0.2, 0.12, 0.03, 0.12); break;
    case 'bellows': k.box('planks', 0, 0.5, 0, 1.3, 0.1, 1.8); k.box('hide', 0, 0.85, 0, 1.2, 0.6, 1.6, { pitch: 0.12 }); k.box('planks', 0, 1.2, 0.1, 1.3, 0.1, 1.8, { pitch: 0.24 }); k.log('rust', 0, 0.6, -0.9, 0, 0.6, -1.7, 0.12, { r2: 0.05, seg: 7 }); k.log('dark', -0.5, 0, 0.6, -0.5, 0.5, 0.6, 0.06); k.log('dark', 0.5, 0, 0.6, 0.5, 0.5, 0.6, 0.06); break;
    case 'well': k.log('stone', 0, 0, 0, 0, 0.7, 0, 1.5, { seg: 14, r2: 1.4 }); k.log('moon', 0, 0.62, 0, 0, 0.72, 0, 1.2, { seg: 14 }); break;
    case 'stone': k.box('rock', 0, 0.9, 0, 0.7, 1.8, 0.45, { pitch: 0.06, roll: -0.04 }); for (let j = 0; j < 3; j++) k.box('moon', 0, 0.7 + j * 0.4, 0.24, 0.06 + (j % 2) * 0.16, 0.22, 0.02, { pitch: 0.06 }); break;
    case 'cradle': for (let i = 0; i < 5; i++) { const a = i * 1.257; k.log('bark', Math.sin(a) * 1.1, 0, Math.cos(a) * 1.1, Math.sin(a + 0.5) * 0.5, 1.5, Math.cos(a + 0.5) * 0.5, 0.11, { r2: 0.04, seg: 6 }); } k.log('ember', 0, 0.9, 0, 0, 1.25, 0, 0.2, { seg: 8, r2: 0.12 }); break;
    case 'sluice': for (const s of [-0.7, 0.7]) k.log('old', s, 0, 0, s, 2.0, 0, 0.08, { seg: 6 }); k.box('old', 0, 2.0, 0, 1.7, 0.12, 0.14); k.box('dark', 0, 0.7, 0, 1.3, 1.1, 0.07); k.log('rust', 0, 1.3, 0, 0, 2.3, 0, 0.03, { seg: 5 }); k.log('rust', 0, 2.3, -0.04, 0, 2.3, 0.04, 0.26, { seg: 10 }); break;
    case 'log': k.log('pale', -0.9, 0.2, 0, 0.9, 0.24, 0.2, 0.2, { seg: 8 }); k.box('ember', 0.2, 0.42, 0.06, 0.22, 0.16, 0.18, { yaw: 0.6 }); break;
    case 'anchor': k.log('logs', 0, 0, 0, 0, 2.6, 0, 0.14, { seg: 7 }); k.box('rust', 0, 2.4, 0.18, 0.12, 0.3, 0.2); k.log('rope', 0, 1.0, 0, 0, 1.3, 0, 0.24, { seg: 9 }); k.box('ember', 0, 2.4, 0.3, 0.05, 0.1, 0.02); break;
    case 'lantern': k.log('rust', 0, 0, 0, 0, 1.3, 0, 0.05, { seg: 6 }); k.box('rust', 0, 1.42, 0, 0.26, 0.04, 0.26); k.box('moon', 0, 1.56, 0, 0.16, 0.24, 0.16); k.box('rust', 0, 1.7, 0, 0.26, 0.04, 0.26); break;
    case 'loom': for (const s of [-0.9, 0.9]) k.log('pale', s, 0, 0, s, 2.2, 0, 0.06, { seg: 6 }); k.box('pale', 0, 2.2, 0, 2.0, 0.1, 0.1); k.box('pale', 0, 0.5, 0, 2.0, 0.1, 0.1); for (let i = 0; i < 9; i++) k.box('moon', -0.7 + i * 0.175, 1.35, 0, 0.012, 1.6, 0.012); break;
    case 'nest': for (let i = 0; i < 16; i++) { const a = i * 0.4; k.log('bark', Math.sin(a) * 0.7, 0.1 + (i % 3) * 0.08, Math.cos(a) * 0.7, Math.sin(a + 0.9) * 0.75, 0.16 + (i % 2) * 0.1, Math.cos(a + 0.9) * 0.75, 0.035, { seg: 5 }); } k.log('pale', -0.1, 0.12, 0, -0.1, 0.34, 0, 0.11, { seg: 7, r2: 0.07 }); k.log('moon', 0.16, 0.12, 0.1, 0.16, 0.3, 0.1, 0.09, { seg: 7, r2: 0.05 }); break;
    case 'tag': k.log('dark', 0, 0, 0, 0, 0.9, 0, 0.04, { seg: 5 }); k.box('bronze', 0, 0.95, 0.03, 0.2, 0.28, 0.02); k.box('ember', 0, 0.95, 0.045, 0.1, 0.03, 0.01); break;
    case 'scroll': k.log('pale', -0.16, 1.0, 0, 0.16, 1.0, 0, 0.05, { seg: 7 }); k.box('glow', 0, 1.0, 0, 0.2, 0.02, 0.12); break;
    case 'rune': k.box('stone', 0, 1.0, 0, 0.26, 0.34, 0.06); k.box('ember', 0, 1.0, 0.035, 0.05, 0.22, 0.01); k.box('ember', 0, 1.04, 0.035, 0.16, 0.04, 0.01); break;
    case 'leaf': k.box('moon', 0, 1.0, 0, 0.2, 0.012, 0.34, { yaw: 0.4, roll: 0.3 }); k.box('pale', 0, 1.0, 0, 0.012, 0.014, 0.4, { yaw: 0.4, roll: 0.3 }); break;
    default: break;
  }
  return k.finish(null, 'prop:' + name);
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
export class Actors {
  readonly group = new THREE.Group();
  private readonly npcs: { it: Interactable; rig: RigInst; pose: Pose; yaw: number }[] = [];
  private readonly things: { it: Interactable; obj: THREE.Group; float: boolean }[] = [];
  private readonly rides: { it: Interactable; obj: THREE.Group }[] = [];
  private t = 0; private moteT = 0;
  /** lane F hook: an NPC on its rounds (src/game/life/town.ts) gives its facing and pace here */
  walk: ((ref: string) => { yaw: number; speed: number } | null) | null = null;

  constructor(private readonly director: Director, private readonly fx: Fx) {
    const cache = new Map<string, THREE.Group>();
    let i = 0;
    for (const it of director.interactables) {
      i++;
      if (it.kind === 'npc' || it.kind === 'vendor') {
        const [spec, tint, skin] = LOOKS[it.prop] ?? LOOKS.hunter;
        const rig = buildBiped(spec, skin === 'cloth' ? dim(tint, 0.06) : rgb(tint), skin); rig.u.uH.value = rig.height; rig.mesh.frustumCulled = false; rig.mesh.visible = false;
        this.group.add(rig.mesh);
        this.npcs.push({ it, rig, yaw: i * 2.4, pose: { gait: 0, pace: 0, state: 'idle', t: 0, dur: 1, atk: 'melee', time: i * 3.7, hit: 0, phase: i, aggro: false, dying: 0 } });
      } else if (it.kind === 'ride') {
        const obj = vehicle(it.prop, it.id.includes('deep')); obj.visible = false; this.group.add(obj); this.rides.push({ it, obj });
      } else if (it.kind !== 'board') {
        let src = cache.get(it.prop); if (!src) { src = prop(it.prop); cache.set(it.prop, src); }
        const obj = src.clone(); obj.visible = false; obj.rotation.y = i * 1.9; this.group.add(obj);
        this.things.push({ it, obj, float: it.kind === 'collectible' });
      }
    }
  }

  update(dt: number, cam: THREE.Vector3, player: { x: number; y: number; z: number }): void {
    this.t += dt; this.moteT -= dt; const mote = this.moteT <= 0; if (mote) this.moteT = 0.22;
    const realm = this.director.area.realm;
    for (const n of this.npcs) {
      const p = n.it.pos; const d2 = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      const vis = n.it.realm === realm && d2 < 90 * 90; n.rig.mesh.visible = vis; if (!vis) continue;
      const dx = player.x - p.x, dz = player.z - p.z;
      const w = this.walk ? this.walk(n.it.ref) : null; // lane F hook: rounds set facing and gait
      if (w) { let dy = w.yaw - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.yaw += dy * Math.min(1, dt * 5); n.pose.state = w.speed > 0.1 ? 'wander' : 'idle'; n.pose.pace = Math.min(1, w.speed / 2.5); n.pose.gait += w.speed * dt * 3.2; }
      else if (dx * dx + dz * dz < 64) { const want = Math.atan2(dx, dz); let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.yaw += dy * Math.min(1, dt * 4); }
      n.rig.mesh.position.set(p.x, p.y, p.z); n.rig.mesh.rotation.y = n.yaw;
      n.pose.time += dt; n.rig.pose(n.pose);
    }
    for (const th of this.things) {
      const it = th.it, p = it.pos; const d2 = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      const vis = it.realm === realm && d2 < 80 * 80 && !(th.float && it.spent); th.obj.visible = vis; if (!vis) continue;
      th.obj.position.set(p.x, p.y + (th.float ? Math.sin(this.t * 1.8 + p.x) * 0.12 : 0), p.z);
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
