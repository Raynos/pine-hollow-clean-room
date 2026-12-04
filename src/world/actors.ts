// Everything the director knows about that needs a body: NPC figures, quest props, collectibles and
// ride vehicles. Positions are read live from the director's interactables.
import * as THREE from 'three';
import type { Director, Interactable } from '../game/director';
import { Avatar, type AvatarPose } from '../game/avatar';
import { NPC_LOOKS, varyLook, type Look, type NpcLook } from '../chars/person';
import { Kit } from './kit';
import { canoe } from './sites';
import type { Fx } from '../fx/fx';

type RGB = [number, number, number];
const rgb = (h: number): RGB => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
/** an NPC nearer the camera than this is drawn as the full person; farther, at the phone level */
const NPC_NEAR = 14;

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
    // a scrying bowl of the well's water on a silver stem (it was a stone tub with a flat white lid, beside the well itself)
    case 'well': k.log('silver', 0, 0, 0, 0, 0.06, 0, 0.42, { seg: 14, r2: 0.34 }); k.log('silver', 0, 0.06, 0, 0, 0.84, 0, 0.13, { seg: 10, r2: 0.07 }); k.log('silver', 0, 0.84, 0, 0, 0.9, 0, 0.07, { seg: 10, r2: 0.16 });
      k.log('bronze', 0, 0.9, 0, 0, 1.02, 0, 0.2, { seg: 20, r2: 0.56 }); k.log('bronze', 0, 1.02, 0, 0, 1.05, 0, 0.56, { seg: 20, r2: 0.58 }); k.log('moonpool', 0, 1.03, 0, 0, 1.056, 0, 0.52, { seg: 20 });
      for (let i = 0; i < 3; i++) { const a = i * 2.094; k.box('moon', Math.sin(a) * 0.57, 1.0, Math.cos(a) * 0.57, 0.05, 0.07, 0.02, { yaw: a, solid: false }); } break;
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
interface Npc {
  it: Interactable; kind: NpcLook; look: Look;
  near: Avatar | null; far: Avatar | null; cur: Avatar | null;
  yaw: number; speed: number; stride: number; feet: THREE.Vector3; seen: boolean; stagger: number;
}
export class Actors {
  readonly group = new THREE.Group();
  private readonly npcs: Npc[] = [];
  private frame = 0;
  private readonly things: { it: Interactable; obj: THREE.Group; float: boolean }[] = [];
  private readonly rides: { it: Interactable; obj: THREE.Group }[] = [];
  private t = 0; private moteT = 0;
  /** lane F hook: an NPC on its rounds (src/game/life/town.ts) gives its facing and pace here */
  walk: ((ref: string) => { yaw: number; speed: number } | null) | null = null;
  /** lane R: the NPC the player is talking with (ref): faces the player and talks with a hand */
  talking: string | null = null;
  private talkK = 0;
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

  constructor(private readonly director: Director, private readonly fx: Fx) {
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
        let src = cache.get(it.prop); if (!src) { src = prop(it.prop); cache.set(it.prop, src); }
        const obj = src.clone(); obj.visible = false; obj.rotation.y = i * 1.9; this.group.add(obj);
        this.things.push({ it, obj, float: it.kind === 'collectible' });
      }
    }
  }

  update(dt: number, cam: THREE.Vector3, player: { x: number; y: number; z: number }): void {
    this.t += dt; this.moteT -= dt;
    this.talkK += ((this.talking ? 1 : 0) - this.talkK) * Math.min(1, dt * 3); const mote = this.moteT <= 0; if (mote) this.moteT = 0.22;
    const realm = this.director.area.realm;
    this.frame++;
    for (const n of this.npcs) {
      const p = n.it.pos; const d2 = (p.x - cam.x) ** 2 + (p.y - cam.y) ** 2 + (p.z - cam.z) ** 2;
      const vis = n.it.realm === realm && d2 < 90 * 90;
      if (!vis) { if (n.cur) { n.cur.group.visible = false; n.cur = null; } n.seen = false; continue; }
      // the full person close by, the phone level beyond (with a band between, so it does not flicker)
      const near = d2 < (n.cur && n.cur === n.near ? (NPC_NEAR + 3) ** 2 : NPC_NEAR ** 2);
      let a = near ? n.near : n.far;
      if (!a) {
        a = new Avatar({ phone: !near, look: n.look, cloak: n.kind.cloak, scale: n.kind.scale });
        a.group.name = 'npc:' + n.it.ref + (near ? ':near' : ':far');
        if (!near) a.group.traverse((o) => { o.castShadow = false; });
        this.group.add(a.group); if (near) n.near = a; else n.far = a;
      }
      if (n.cur !== a) { if (n.cur) n.cur.group.visible = false; a.group.visible = true; n.cur = a; n.seen = false; }
      // far ones move at a quarter of the frames
      const slow = d2 > 45 * 45, step = slow ? 4 : 1;
      if (slow && n.seen && (this.frame + n.stagger) % 4 !== 0) continue;
      const dx = player.x - p.x, dz = player.z - p.z, pd2 = dx * dx + dz * dz;
      const w = this.walk ? this.walk(n.it.ref) : null; // lane F hook: rounds set facing and gait
      n.speed = w ? w.speed : 0;
      const talk = this.talking === n.it.ref;
      if (talk) { const want = Math.atan2(dx, dz); let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.yaw += dy * Math.min(1, dt * 5); n.speed = 0; }
      else if (w) { let dy = w.yaw - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.yaw += dy * Math.min(1, dt * step * 5); n.stride += w.speed * dt * step * 1.7; }
      else if (pd2 < 64) { const want = Math.atan2(dx, dz); let dy = want - n.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); n.yaw += dy * Math.min(1, dt * step * 4); }
      n.feet.set(p.x, p.y, p.z);
      const moving = n.speed > 0.25, look = pd2 < 81 ? Math.atan2(dx, dz) : n.yaw;
      const P: AvatarPose = { speed: n.speed, moveYaw: n.yaw + Math.PI, grounded: true, crouch: false, swimming: false, vy: 0, stride: n.stride };
      if (!moving) P.face = n.yaw + Math.PI;
      if (talk) P.post = this.gesture;
      a.update(n.seen ? dt * step : 0.016, n.feet, look + Math.PI, P, false);
      n.seen = true;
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
