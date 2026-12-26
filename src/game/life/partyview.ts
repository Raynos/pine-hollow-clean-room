// The lodge's three working pairs. Only dress a crew near the player. Their
// shifts, the state of each work site and what they say share one clock.
import * as THREE from 'three';
import { LIFE_LOOKS, varyLook } from '../../chars/person';
import { speech } from '../../audio/speech';
import { smoothstep } from '../../core/noise';
import { Kit, kitHold } from '../../world/kit';
import { groundHeight } from '../../world/layout';
import type { Marker } from '../../ui/hud';
import { Avatar, type AvatarPose, type GroundProbe } from '../avatar';
import type { Game } from '../game';
import type { Chat } from './chat';
import { CREWS, memberAt, report, shiftAt, type Crew, type Shift } from './parties';

function item(name: string, build: (k: Kit) => void): THREE.Group {
  const k = new Kit(0, 0, 0);
  kitHold(() => build(k));
  return k.finish(null, name);
}

function axe(): THREE.Group {
  return item('Trail axe', k => {
    k.log('pale', 0.024,0.02,0, 0.024,-0.61,0.025, 0.017);
    k.box('steel', 0.024,-0.55,0.006, 0.048,0.08,0.114);
    k.box('steel', 0.024,-0.55,-0.085, 0.026,0.12,0.087);
    k.box('silver', 0.024,-0.55,-0.135, 0.01,0.13,0.015);
  });
}
function sack(): THREE.Group {
  return item('Mill sack', k => {
    k.limb('canvas', [[0,0,0,0.11], [0,0.05,0,0.145], [0,0.17,0,0.155], [-0.012,0.28,0,0.128], [0,0.38,0,0.048], [0,0.445,0,0.079]], { seg: 10, gnarl: 0.11, steps: 12 });
    k.log('hide', 0,0.348,0, 0,0.393,0, 0.072, { r2: 0.055 });
    k.limb('rope', [[-0.06,0.375,0,0.013],[-0.048,0.51,0,0.013],[0.045,0.51,0,0.013],[0.06,0.375,0,0.013]]);
    k.log('rope', 0,0.13,0, 0,0.145,0, 0.159, { seg: 10 });
  });
}
function sign(): THREE.Group {
  return item('Cloven trail', k => {
    for (const s of [-1,1]) {
      k.stone('dark', s*0.054,0,0, 0.096,0.03,0.185, s*0.2);
      k.stone('black', s*0.05,0.01,0, 0.085,0.025,0.15, s*0.22);
      k.stone('dark', s*0.07,0,-0.12, 0.044,0.019,0.042, s*0.16);
    }
  });
}
function windfall(i: number): THREE.Group {
  return item('Fallen pine', k => {
    const r = 0.18 - i*0.018;
    k.log('bark', -0.56,0,0, 0.56,0,0, r, { r2: r-0.018, seg: 10 });
    for (const sign of [-1,1]) k.log('pale', sign*0.55,0,0, sign*0.564,0,0, r-0.035, { seg: 10 });
    if (i !== 1) k.limb('bark', [[0,0,0,0.07],[0.09,0.07,0.34,0.052],[0.4,0.16,0.52,0.02]]);
  });
}

class Walker {
  readonly avatar: Avatar;
  readonly pos = new THREE.Vector3();
  action = '';
  readonly bag?: THREE.Group;
  private readonly hand = { p: new THREE.Vector3(), pole: new THREE.Vector3(-0.75,-0.8,0), q: new THREE.Quaternion(), k: 1, curl: 1.03 };
  private readonly angle = new THREE.Euler();
  private readonly rotation = new THREE.Quaternion();
  private kneel = 0;
  /** Right knee and toe down, left boot planted ahead. A squat leaves a
   * tracker hanging between her heels when one hand is reaching down. */
  private readonly plantKnee = (b: Record<string,THREE.Bone>): void => {
    const k = this.kneel, pitch = b.hips.rotation.x;
    b.hips.position.y += (0.575 - b.hips.position.y) * k;
    const bend = (bone: THREE.Bone, x: number, z = 0): void => {
      bone.quaternion.slerp(this.rotation.setFromEuler(this.angle.set(x,0,z)), k);
    };
    bend(b.thighR,-0.15-pitch,-0.1); bend(b.shinR,1.87); bend(b.kneeR,0.935); bend(b.footR,-0.63);
    bend(b.thighL,-1.49-pitch,0.19); bend(b.shinL,1.54); bend(b.kneeL,0.77); bend(b.footL,-0.05);
    bend(b.upperL,-0.72); bend(b.foreL,-0.94);
    if (this.crew.id === 'hart') {
      bend(b.upperR,-0.9,-0.1); bend(b.foreR,-0.23); bend(b.handR,0.45);
    }
  };
  constructor(readonly crew: Crew, readonly index: number, ground: GroundProbe, scene: THREE.Group) {
    const member = crew.people[index], look = varyLook(LIFE_LOOKS[member.look], 911 + member.level * 73, true);
    // Working on one knee or turning with an axe needs a hem clear of the belt.
    const hood = crew.id !== 'trail' && !index;
    const a = this.avatar = new Avatar({ phone: true, ground, cloak: false,
      look: { ...look, cloak: crew.color, tunic: index ? look.tunic : crew.color, hood, mantle: !hood } });
    a.anim.time = member.level * 0.43;
    a.anim.cadence = index ? 0.97 : 1.036;
    a.setCarry([crew.id === 'hart' ? 'bow' : 'revolver'], null, [], crew.id === 'trail' && index === 1);
    if (crew.id === 'trail') a.person.bone.handR.add(axe());
    if (crew.id === 'relief') { this.bag = sack(); scene.add(this.bag); }
    a.group.name = 'crew:' + member.name;
    scene.add(a.group);
  }
  hide(): void { this.avatar.group.visible = false; if (this.bag) this.bag.visible = false; }
  step(dt: number, s: Shift, feet: THREE.Vector3, ground: GroundProbe): void {
    let [x,z] = memberAt(s, this.index);
    // Step out around a hunter standing on the trail, then regain formation.
    const clearance = s.speed ? 0.76 * (1 - smoothstep(0,1.35,Math.hypot(feet.x-x,feet.z-z))) : 0;
    const side = this.index ? clearance : -clearance;
    x += Math.cos(s.yaw) * side;
    z -= Math.sin(s.yaw) * side;
    const y = s.mines ? -34 : groundHeight(x,z);
    const a = this.avatar, working = s.stage === 'work', waiting = s.stage === 'meet' || s.stage === 'home';
    const yaw = s.yaw + (s.stage === 'back' ? Math.PI : waiting ? (this.index ? -1 : 1) * Math.PI/2 : 0);
    this.pos.set(x, ground(x,z,y), z);
    const near = this.pos.distanceToSquared(feet) < 8;
    const watch = working && this.index === 1 && this.crew.id !== 'relief';
    const gaze = near && !working ? Math.atan2(feet.x-x,feet.z-z) : watch ? yaw + 0.85 * Math.sin(0.54*s.age) : yaw;
    const pose: AvatarPose = { moveYaw: yaw + Math.PI, face: yaw + Math.PI, speed: s.speed, vy: 0, stride: s.age * s.speed, grounded: true, crouch: false, swimming: false };
    const job = this.crew;
    let action = s.stage === 'back' ? 'Returning' : waiting ? job.start : job.task;
    if (working && !this.index && job.id !== 'relief') {
      this.kneel = smoothstep(0,0.65,s.age) * smoothstep(0.2,1.1,job.job-s.age);
      pose.crouch = this.kneel > 0.2;
      pose.post = this.plantKnee;
    } else this.kneel = 0;
    if (job.id === 'trail') {
      const cutting = !s.round ? this.kneel * smoothstep(0,0.68,22-s.age) : 0;
      // The cut is downhill of her planted knee, at the join between two rounds.
      const swing = Math.sin(s.age * 2.18) ** 2;
      this.hand.p.set(-0.19, 0.93 + cutting * (swing * 0.49 - 0.2), waiting ? 0.06 : 0.24 + cutting * (1-swing) * 0.095);
      this.hand.q.setFromEuler(this.angle.set(-0.64 - cutting * (0.12 + 1.28 * swing),0,0));
      if (!this.index) a.pitch = -0.54 * this.kneel;
      pose.hands = [null, this.hand];
      if (working) action = cutting ? 'Clearing pine' : watch ? 'On watch' : 'Checking the bend';
    } else if (job.id === 'hart' && working) {
      a.pitch = this.index === 0 ? -0.76 : 0;
      action = this.index === 0 ? 'Reading tracks' : 'On watch';
    } else if (this.bag) {
      const drop = working ? smoothstep(this.index, this.index + 1.6, s.age) : 0;
      const carry = s.stage === 'meet' || s.stage === 'out' || working && drop < 1;
      this.bag.visible = carry;
      if (carry) {
        pose.crouch = drop > 0.2;
        this.hand.p.set(-0.34,0.98 - drop * 0.4,0.23 + drop * 0.24);
        this.hand.q.setFromEuler(this.angle.set(-0.68,0,0));
        pose.hands = [null, this.hand];
      }
      if (working) action = 'Unloading';
    }
    if (!working) a.pitch = 0;
    a.group.visible = true;
    a.update(dt, this.pos, gaze + Math.PI, pose, false);
    if (this.bag?.visible) {
      this.bag.position.set(0.027,-0.08,0).applyMatrix4(a.person.bone.handR.matrixWorld);
      this.bag.position.y -= 0.51;
      this.bag.rotation.y = yaw;
    }
    this.action = action;
  }
}

interface Pair { crew: Crew; plate: Marker; walkers?: Walker[]; props?: THREE.Group[]; seen?: string; shift?: Shift }
export class Parties {
  readonly group = new THREE.Group();
  // Side by side, two individual nameplates intersect on the approach.
  readonly pairs: Pair[] = CREWS.map(crew => ({
    crew,
    plate: { id: '', name: crew.people.map(p => p.name.split(' ')[0]).join(' & '), pos: new THREE.Vector3(), kind: 'npc', range: 18 },
  }));
  private close?: { w: Walker; shift: Shift };
  private asked = -Infinity;
  constructor(private game: Game, private ground: GroundProbe, private chat: Chat,
    private los: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean) {
    this.group.name = 'Lodge work parties';
  }

  get prompt(): string | null {
    return this.close ? 'Ask ' + this.close.w.crew.people[this.close.w.index].name.split(' ')[0] + ' about the route' : null;
  }
  ask(): boolean {
    if (!this.close) return false;
    const { w, shift } = this.close, c = w.crew;
    this.asked = this.game.playTime;
    if (shift.mines) {
      // The hunters' horn goes quiet underground. Hear it in person.
      this.game.bus.emit('dialogue', { lines: [{ who: c.people[w.index].name, text: report(c,shift,w.index,this.game.happenings.scars) }] });
      return true;
    }
    const point = shift.stage === 'back' || shift.stage === 'home' ? c.road[0] : c.road[c.road.length-1];
    const place = shift.stage === 'back' || shift.stage === 'home' ? c.start : c.hall ? 'Brakkenhold Gate' : c.task;
    this.word(c, shift, w.index, { x: point[0], y: groundHeight(...point), z: point[1], name: place });
    return true;
  }
  private word(c: Crew, s: Shift, i: number, pin?: { x: number; y: number; z: number; name: string }): void {
    const who = c.people[i], text = report(c,s,i,this.game.happenings.scars);
    this.chat.witness(c.id + i, who.name, text, pin);
    speech.nearby({ who: who.name, text });
  }
  update(dt: number, feet: THREE.Vector3, floor: boolean, markers: Marker[], quiet: boolean): void {
    const time = this.game.playTime;
    const mines = !floor && this.game.happenings.where?.realm === 'mines';
    this.close = undefined;
    let nearest = time - this.asked < 1.5 ? 0 : 2.25;
    for (const pair of this.pairs) {
      const c = pair.crew;
      // The Carriers only start deliveries after the Thane reopens the route.
      const active = (floor || mines) && (c.id !== 'relief' || this.game.quests.isStepReached('mq5_seal:carts'));
      const s = pair.shift = shiftAt(c,time);
      const close = active && s.mines === mines && Math.hypot(s.x-feet.x,s.z-feet.z) < 80;
      if (!close) { pair.walkers?.forEach(w => w.hide()); }
      else {
        pair.walkers ??= [0,1].map(i => new Walker(c,i,this.ground,this.group));
        let heard = false;
        for (const w of pair.walkers) {
          w.step(dt,s,feet,this.ground);
          const d = feet.distanceTo(w.pos);
          if (d >= 8 || !this.los(feet.x,feet.y+1.45,feet.z,w.pos.x,w.pos.y+1.35,w.pos.z)) continue;
          heard = true;
          if (d < nearest) { this.close = { w, shift: s }; nearest = d; }
        }
        const [a,b] = pair.walkers, plate = pair.plate;
        plate.pos.x = s.x; plate.pos.y = Math.max(a.pos.y,b.pos.y); plate.pos.z = s.z;
        if (a.pos.distanceTo(feet) < 26) {
          const levels = c.people[0].level + '–' + c.people[1].level;
          const activity = s.stage === 'meet' || s.stage === 'home' ? 'Lv ' + levels : a.action;
          plate.title = c.name + ' · ' + activity;
          plate.id = 'crew:' + c.id + ':' + activity;
          markers.push(plate);
        }
        const key = s.round + s.stage;
        if (!quiet && !mines && (s.stage === 'home' || s.stage === 'work') &&
            pair.seen !== key && heard && !this.chat.calls.length) {
          this.word(c,s,s.round % 2);
          pair.seen = key;
        }
      }
      const pts = c.hall ?? c.road, [x,z] = pts[pts.length-1];
      const here = active && mines === !!c.hall && Math.hypot(feet.x-x,feet.z-z) < 65;
      if (!here) { pair.props?.forEach(o => { o.visible = false; }); continue; }
      const [px,pz] = pts[pts.length-2], yaw = Math.atan2(x-px,z-pz);
      pair.props ??= c.id === 'trail' ? [0,1,2].map(windfall) : c.id === 'hart' ? [sign(), sign(), sign(), sign()] : [sack(), sack()];
      pair.props.forEach((o,i) => {
        if (!o.parent) this.group.add(o);
        let offset = i ? 0.22 : -0.9, ahead = 0.63, turn = 0, height = 0;
        if (c.id === 'hart') {
          offset = (i % 2 ? 0.14 : -0.14) - 0.18;
          ahead += i * 0.42; height = 0.012;
        }
        if (c.id === 'trail') {
          // The first shift cuts it once. The rounds stay on the verge on
          // subsequent patrols, including after a save and reload.
          const clear = s.round || s.stage === 'back' || s.stage === 'home' ? 1 :
            s.stage === 'work' ? smoothstep(24-i,27-i,s.age) : 0;
          offset = -0.19 + (i-1)*1.12 + clear*(2.53-i*0.68);
          ahead += clear * (0.33 + i*0.07); turn = clear * 1.53;
          height = 0.144 - i*0.018;
        }
        const dx = x + Math.sin(yaw)*ahead + Math.cos(yaw)*offset;
        const dz = z + Math.cos(yaw)*ahead - Math.sin(yaw)*offset;
        o.position.set(dx, mines ? -33.99 : groundHeight(dx,dz) + height, dz);
        o.rotation.y = yaw + turn;
        o.visible = !c.hall || s.stage === 'work' && s.age >= i+1.6 || s.stage === 'back' || s.stage === 'home';
      });
    }
  }
}
