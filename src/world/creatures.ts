import { FieldProps } from './counters';
// Presents the enemy simulation: one skinned rig per live enemy, attack telegraphs, enemy shots,
// and the combat feedback (sparks, dissolve, sounds) driven by bus events.
import { AntlerKnot } from './antlers';
import * as THREE from 'three';
import { shared } from '../core/gfx';
import type { EnemySim } from '../game/ai/sim';
import type { Enemy } from '../game/ai/types';
import { bus } from '../game/events';
import type { Fx } from '../fx/fx';
import type { Vec3, EnemyDef } from '../game/types';
import { CAMPS, ENEMIES } from '../game/data/enemies';
import { SIM } from '../game/ai/tuning';
import { locPos } from './locs';
import {Terrain} from './terrain';
import { personBuild } from './personrig';
import { buildRig, type Pose, type RigInst } from './rigs';

interface View { rig: RigInst; pose: Pose; key: string; enemy: Enemy | null; seen: number; footOffset:number; glow: THREE.Color; tint: [number, number, number] }

const ZONE_GLOW: Record<string, number> = { stillwater: 0xff9a2a, ashridge: 0xff7a22, brakkenhold: 0xff5a18, silverbough: 0x58e8d0, hush: 0xc8ff5a };
const _v = new THREE.Vector3(), _c = new THREE.Color();
/** seconds over which a shot drawn from the muzzle eases onto its flight */
export const SHOT_EASE = 0.15;
/**
 * Where an enemy's shot is drawn: its sim position `pos` plus `off` (the drawn muzzle less the sim's
 * start), the offset fading out over SHOT_EASE seconds of its `age`. At 0 it leaves the barrel.
 */
export function shotDrawn(out: THREE.Vector3, pos: { x: number; y: number; z: number }, off: THREE.Vector3 | undefined, age: number): THREE.Vector3 {
  out.set(pos.x, pos.y, pos.z);
  if (off) { const k = Math.max(0, 1 - age / SHOT_EASE); out.addScaledVector(off, k * k); }
  return out;
}
/** pooled views kept per kind: a person is a group of meshes, so fewer of those */
const POOL = { rig: 6, world: 2 };
function castShadow(r: RigInst, on: boolean): void { if (r.shadow) r.shadow(on); else r.mesh.castShadow = on; }

export class Creatures {
  private knot?: AntlerKnot;
  private rain = 0;
  private wave = { at:new THREE.Vector3(), left:0, count:0, next:0 };
  readonly group = new THREE.Group();
  private props = new FieldProps(this.group);
  private readonly views = new Map<number, View>();
  private readonly pool = new Map<string, View[]>();
  private frame = 0;
  private readonly tele: THREE.Mesh[] = [];
  private readonly teleMat: THREE.ShaderMaterial;
  private readonly shotMeshes: THREE.Mesh[] = [];
  /**
   * A shot from a gun in someone's hands is drawn from the drawn muzzle, then eased onto its flight:
   * the sim starts it at the body's own aim point, 0.7 m behind the barrel's end (lane K's note).
   * Shot id: the offset from the sim's start to the muzzle.
   */
  private readonly shotOff = new Map<number, THREE.Vector3>();
  private readonly shotGeo = new THREE.SphereGeometry(1, 10, 8);
  private readonly discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
  private readonly lineGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
  /** the camera, for the people's detail (main sets it) */
  cam: THREE.Vector3 | null = null;
  terrainVisible=true;
  /** where the hunter stands (feet), for the people's aim between shots (main sets it) */
  focus: Vec3 | null = null;
  private shotSeen = -1;

  constructor(private readonly sim: EnemySim, private readonly fx: Fx) {
    this.teleMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: shared.uTime, uT: { value: 0 }, uLine: { value: 0 }, uAspect: { value: 1 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: /* glsl */ `uniform float uT; uniform float uLine; uniform float uAspect; uniform float uTime; varying vec2 vP;
        void main() {
          float a;
          if ( uLine > 0.5 ) {
            float e = 1.0 - abs( vP.x ) * 2.0; float edge = smoothstep( 0.0, 0.12, e ) * ( 1.0 - smoothstep( 0.12, 0.3, e ) );
            float fill = step( vP.y, uT ) * 0.32 * smoothstep( 0.0, 0.1, e );
            float chev = smoothstep( 0.4, 0.5, fract( vP.y * uAspect * 0.8 - uTime * 2.0 + abs( vP.x ) * 1.5 ) ) * 0.14 * smoothstep( 0.0, 0.2, e );
            a = edge * 0.7 + fill + chev;
          } else {
            float r = length( vP );
            float ring = smoothstep( 0.9, 0.96, r ) * ( 1.0 - smoothstep( 0.97, 1.0, r ) );
            float fill = ( 1.0 - smoothstep( uT - 0.03, uT, r ) ) * 0.34;
            float front = smoothstep( uT - 0.08, uT, r ) * ( 1.0 - smoothstep( uT, uT + 0.01, r ) ) * 0.5;
            a = ring * 0.8 + fill + front;
          }
          a *= 0.75 + 0.25 * sin( uTime * 14.0 );
          gl_FragColor = vec4( vec3( 1.0, 0.17, 0.04 ) * a * ( 0.5 + 0.4 * uT ), 1.0 );   // additive blending scales by alpha: 0 here drew nothing
        }`,
    });
    bus.on('bossWave', e=>{
      const w=this.wave;
      w.at.copy(e.pos); w.left=e.in; w.count=e.count; w.next=0;
    });
    bus.on('bossEnd',()=>{ this.wave.left=0; });
    bus.on('enemyHit', ({ enemyId, info }) => {
      const v = this.views.get(enemyId);
      _v.set(info.pos.x, info.pos.y, info.pos.z);
      if(v?.enemy && this.sim.split.has(v.enemy) && this.sim.seams.delete(v.enemy)) {
        this.fx.burst(_v,21,2.1,0.9,0.036,[3.8,1.12,0.1],0.24,4.3);
      }
      this.fx.hit(_v, _v.clone().set(info.dir.x, info.dir.y, info.dir.z), info.crit, v ? [v.glow.r, v.glow.g, v.glow.b] : undefined);
      // impacts, hit feedback and creature voices: src/audio/combat.ts (audio.watch)
    });
    bus.on('enemyKilled', ({ enemyId, pos, boss }) => {
      if (boss==='bs_king') {
        const v = this.views.get(enemyId);
        if(v) v.rig.head.getWorldPosition(_v);
        else _v.set(pos.x,pos.y+3,pos.z);
        this.rain=0;
        this.fx.burst(_v, 75, 3.2, 1.9, 0.074, [3.5,1.65,0.26], 0.6, 4.6);
        this.fx.glow(_v, 1.25, 6, 0.7, [1.1,0.68,0.21]);
        return;
      }
      const v = this.views.get(enemyId);
      const r = v ? v.rig.radius * (v.enemy?.scale ?? 1) : 0.6, h = v ? v.rig.height * (v.enemy?.scale ?? 1) : 1;
      this.fx.dissolve(_v.set(pos.x, pos.y, pos.z), r, h, v ? [v.glow.r, v.glow.g, v.glow.b] : undefined);
    });
    bus.on('bossCounter', ({pos,feature}) => {
      const cool = feature==='lantern'||feature==='plate'||feature==='pinion';
      _v.set(pos.x,pos.y,pos.z);
      this.fx.burst(_v, 48, 5, 0.82, 0.058, cool?[0.66,2.9,3.8]:[3.7,1.58,0.26], 1.3, 6);
      this.fx.glow(_v, 0.84, 4.5, 0.33, cool?[0.3,1.35,1.9]:[1.8,0.84,0.22]);
    });
    bus.on('enemyAttack', ({ enemyId, attack, pos }) => {
      const e = this.views.get(enemyId)?.enemy; if (!e) return;
      const a = e.def.attacks.find((x) => x.id === attack);
      if (a && (a.kind === 'slam' || a.kind === 'nova')) {
        _v.set(e.attackTarget.x, e.attackTarget.y, e.attackTarget.z);
        this.fx.dust(_v, 4 + (a.radius ?? 3)); this.fx.burst(_v, 22, 7, 0.5, 0.1, [3, 1.2, 0.4], 2.5, 9); this.fx.glow(_v, 1, (a.radius ?? 3) * 2.2, 0.25, [1.6, 0.6, 0.2]);
        this.onSlam?.(_v, a.radius ?? 3);
      }
    });
  }
  /** camera shake hook for nearby slams */
  onSlam?: (pos: THREE.Vector3, radius: number) => void;

  private makeView(rig: RigInst, key: string): View {
    return { rig, key, enemy: null, seen: 0, footOffset:0, glow: new THREE.Color(), tint: [1, 1, 1],
      pose: { gait: 0, pace: 0, state: 'idle', t: 0, dur: 0, atk: '', time: Math.random() * 10,
        hit: 0, phase: 0, aggro: false, dying: 0 } };
  }

  /** Prime ordinary local packs without spawning enemies or advancing the simulation. */
  warm(feet: Vec3, shaders: THREE.Group): void {
    const needed = new Map<string, {def: EnemyDef; count: number}>();
    for (const camp of CAMPS) {
      const p = locPos(camp.loc);
      if (!p || Math.hypot(p.x-feet.x, p.y-feet.y, p.z-feet.z) >= SIM.populateDist) continue;
      for (const entry of camp.enemies) {
        const def = ENEMIES[entry.def];
        if (def.archetype === 'human') continue; // appearances are seeded by the live enemy id
        const key = def.archetype + ':' + (def.tint ?? 0x6b6052) + ':0';
        const count = Math.min(POOL.rig, (needed.get(key)?.count ?? 0) + entry.count);
        needed.set(key, {def, count});
      }
    }
    for (const [key, {def, count}] of needed) {
      let free = this.pool.get(key);
      if (!free) this.pool.set(key, free = []);
      let live = 0;
      for (const v of this.views.values()) if (v.key === key) live++;
      while (live + free.length < count) {
        const v = this.makeView(buildRig(def.archetype, def.tint ?? 0x6b6052, false), key);
        free.push(v); shaders.add(v.rig.mesh);
      }
    }
  }

  private acquire(e: Enemy): View {
    const tint = e.rare ? (e.def.rareTint ?? e.def.tint ?? 0x64666a) : (e.def.tint ?? 0x64666a);
    const person = e.def.archetype === 'human';
    const key = person ? `human:${e.def.id}:${e.rare ? 1 : 0}:${e.boss ? 1 : 0}:${e.elite ? 1 : 0}` : `${e.def.archetype}:${tint}:${e.boss ? 1 : 0}`;
    const free = this.pool.get(key);
    let v = free && free.length ? free.pop()! : null;
    if (!v) {
      const rig = person ? buildRig('human', e.def.tint ?? tint, !!e.boss, { def: e.def.id, rare: e.rare, elite: !!e.elite, seed: e.id }) : buildRig(e.def.archetype, e.rare ? (e.def.tint ?? tint) : tint, !!e.boss);
      v = this.makeView(rig, key);
    }
    v.enemy = e;
    v.glow.setHex(e.rare && e.def.rareTint ? e.def.rareTint : ZONE_GLOW[e.def.zone] ?? 0xff9a2a);
    if (e.def.archetype === 'wisp') v.glow.setHex(tint);
    if(e.boss?.id==='bs_king') v.glow.setHex(0xff8a21);
    v.rig.u.uGlow.value.copy(v.glow); v.rig.u.uGlowAmt.value = e.boss ? 1.7 : e.elite ? 1.5 : e.rare ? 1.35 : 1;
    v.rig.u.uDissolve.value = 0; v.rig.u.uFlash.value = 0;
    castShadow(v.rig, e.def.archetype !== 'wisp');
    v.pose.gait = Math.random() * 6; v.pose.dying = 0;
    this.group.add(v.rig.mesh);
    return v;
  }
  private release(id: number, v: View): void {
    if(v.enemy?.boss?.id==='bs_king') this.knot?.clear();
    this.group.remove(v.rig.mesh); v.enemy = null;
    let list = this.pool.get(v.key); if (!list) { list = []; this.pool.set(v.key, list); }
    if (list.length < (v.rig.world ? POOL.world : POOL.rig)) list.push(v); else v.rig.dispose();
    this.views.delete(id);
  }

  /** world position above an enemy's head (for name plates) */
  headPos(e: Enemy, out: THREE.Vector3): THREE.Vector3 {
    const v = this.views.get(e.id);
    return out.set(e.pos.x, e.pos.y + (v ? v.rig.height * e.scale + v.footOffset : e.def.height) + 0.25, e.pos.z);
  }

  update(dt: number): void {
    this.frame++;
    this.props.hide();
    // One column per reinforcement. Their origin is the exact spot chosen
    // by the spawn test. The circle contracts as the first arrival nears.
    const w=this.wave;
    if (w.left>0 && (w.left-=dt)>0 && (w.next-=dt)<=0) {
      w.next+=0.06;
      for(let i=0;i<w.count;i++) {
        const a=i*6.283/w.count, r=0.35+0.63*w.left;
        _v.set(w.at.x+r*Math.sin(a),w.at.y+0.18,w.at.z+r*Math.cos(a));
        this.fx.glow(_v,0.28,0.014,0.64,[1.6,0.51,0.085],2.1);
      }
    }
    personBuild.budget = 1;   // at most one person's body built a frame (src/world/personrig.ts)
    for (const e of this.sim.enemies) {
      let v = this.views.get(e.id);
      if (!v) { v = this.acquire(e); this.views.set(e.id, v); }
      v.seen = this.frame;
      const m = v.rig.mesh, p = v.pose;
      if (!v.rig.world) { m.position.set(e.pos.x, e.pos.y, e.pos.z); m.rotation.y = e.yaw; m.scale.setScalar(e.scale); }
      const offset=this.terrainVisible&&e.grounded&&this.cam ? Terrain.footOffset(e.pos.x,e.pos.y,e.pos.z,this.cam.x,this.cam.z) : 0;
      v.footOffset=offset;
      m.position.y=v.rig.world?0:e.pos.y+offset;
      const stride = v.rig.kind === 'quad' ? v.rig.height * e.scale * 1.15 : v.rig.kind === 'biped' ? v.rig.height * e.scale * 0.5 : 0.5 * e.scale;
      p.gait += (e.moveSpeed * dt * Math.PI) / Math.max(0.2, stride);
      p.pace = e.moveSpeed / Math.max(1, e.def.runSpeed);
      p.state = e.state; p.t = e.stateTime; p.dur = e.stateDur; p.atk = e.attack?.kind ?? ''; p.time += dt; p.hit = e.hitFlash; p.phase = e.phase; p.aggro = e.aggro;
      p.dying = e.state === 'dying' ? (e.stateDur > 0 ? e.stateTime / e.stateDur : 1) : 0;
      const free = e.boss?.id==='bs_king' && e.state==='dying';
      if (free) { p.dying=0; p.aggro=false; p.hit=0; }
      if (v.rig.world) { p.body = e; p.atkId = e.attack?.id ?? ''; p.dt = dt; p.camD = this.cam ? Math.hypot(e.pos.x - this.cam.x, e.pos.y - this.cam.y, e.pos.z - this.cam.z) : 0; p.focus = this.focus; }
      v.rig.pose(p);
      if (!v.rig.world && e.flinch>0 && !p.dying && !free) {
        const side = e.lastHitDir.x * Math.cos(e.yaw) - e.lastHitDir.z * Math.sin(e.yaw);
        const strength = e.flinch * (e.boss ? 0.055 : 0.17);
        m.rotation.z = -side*strength;
        m.rotation.x = strength * (e.lastHitDir.z*Math.cos(e.yaw)+e.lastHitDir.x*Math.sin(e.yaw));
      } else if (!v.rig.world) m.rotation.x=m.rotation.z=0;
      if(e.boss) this.props.update(this.sim,e,v.rig);
      if(e.def.id==='sw_wolf' && !this.sim.split.has(e) && !p.dying) {
        // In the rest pose the two forks sit 7 cm above the chest joint.
        const rib=m.getObjectByName('chest');
        if (rib) {
          let points=this.sim.seams.get(e);
          if(!points) {
            points=[new THREE.Vector3(),new THREE.Vector3()];
            this.sim.seams.set(e,points);
          }
          rib.updateWorldMatrix(true,false);
          for (let i=0;i<2;i++) Object.assign(points[i],_v.set(i ? -0.174 : 0.174,0.07,0.015).applyMatrix4(rib.matrixWorld));
        }
      }
      if(e.boss?.id==='bs_king') (this.knot ??= new AntlerKnot()).update(this.sim,e,v.rig,p.time);
      if(v.rig.world)m.position.y=offset;
      v.rig.u.uFlash.value = e.hitFlash;
      // the body falls and settles in full view (the first 45% of its dying time), then goes
      const settle = v.rig.settle ?? 0.45;
      v.rig.u.uDissolve.value = p.dying > settle ? Math.min(1, (p.dying - settle) / (1 - settle) * 1.05) : 0;
      if (free) v.rig.u.uDissolve.value = Math.max(0,(e.stateTime - 10.6)/1.4);
      if (p.dying > settle + 0.1) castShadow(v.rig, false);
      // a fire pot in the hand burns
      if (v.rig.hot?.(_v)) this.fx.flame(_v, 0.07, dt);
      // windup glow: creatures brighten as they commit to an attack
      const base = e.boss ? 1.7 : e.elite ? 1.5 : e.rare ? 1.35 : 1;
      v.rig.u.uGlowAmt.value = base * (e.state === 'windup' ? 1 + 1.6 * Math.min(1, e.stateTime / Math.max(0.1, e.stateDur)) : e.aggro ? 1.15 : 0.8);
      if (e.def.id==='sw_wolf') v.rig.u.uGlowAmt.value *= this.sim.split.has(e) ? 0.08 : 1.35+0.35*Math.sin(p.time*4.1);
      if (free) {
        v.rig.u.uGlowAmt.value = Math.max(0,1.18-0.56*e.stateTime);
        // Last drops drain from the rack during the bow, spreading farther
        // from the centre as the light travels out towards the tines.
        if(e.stateTime<3.45) {
          this.rain+=dt*(112-24*e.stateTime);
          while(this.rain>=1) {
            this.rain--;
            const arm=(0.12+Math.random()*0.82)*(Math.random()<0.5?-1:1);
            v.rig.head.localToWorld(_v.set(arm,0.4+Math.abs(arm)*0.83,-0.16));
            this.fx.burst(_v,1,0.74,1.35,0.064,[3.9,1.62,0.14],-0.4,3.9);
            this.fx.glow(_v,0.12,0.012,1.2,[2.3,1.03,0.2],-1.9);
          }
        }
      } else if (e.boss?.id==='bs_king') {
        // Retire the competing glow as soon as the moving knot is exposed.
        v.rig.u.uGlowAmt.value *= this.sim.knots.has(e) ? 0.105 : 0.45;
      }
    }
    for (const [id, v] of this.views) if (v.seen !== this.frame) this.release(id, v);

    // ---- telegraphs
    const T = this.sim.telegraphs;
    for (let i = 0; i < T.length; i++) {
      let mesh = this.tele[i];
      if (!mesh) { mesh = new THREE.Mesh(this.discGeo, this.teleMat.clone()); mesh.renderOrder = 3; mesh.frustumCulled = false; this.tele[i] = mesh; this.group.add(mesh); }
      const t = T[i]; const mat = mesh.material as THREE.ShaderMaterial;
      mesh.visible = true;
      mat.uniforms.uTime = shared.uTime; mat.uniforms.uT.value = Math.min(1, t.t / Math.max(0.05, t.dur));
      if (t.shape === 'line') {
        mesh.geometry = this.lineGeo; mat.uniforms.uLine.value = 1; mat.uniforms.uAspect.value = t.length / Math.max(0.2, t.radius * 2);
        mesh.position.set(t.pos.x, t.pos.y + 0.14, t.pos.z); mesh.rotation.set(0, Math.atan2(t.dir.x, t.dir.z), 0); mesh.scale.set(t.radius * 2, 1, t.length);
      } else {
        mesh.geometry = this.discGeo; mat.uniforms.uLine.value = 0;
        mesh.position.set(t.pos.x, t.pos.y + 0.14, t.pos.z); mesh.rotation.set(0, 0, 0); mesh.scale.set(t.radius, 1, t.radius);
      }
    }
    for (let i = T.length; i < this.tele.length; i++) this.tele[i].visible = false;

    // ---- enemy shots
    const S = this.sim.shots, seen = this.shotSeen;
    for (let i = 0; i < S.length; i++) {
      let mesh = this.shotMeshes[i];
      if (!mesh) { mesh = new THREE.Mesh(this.shotGeo, new THREE.MeshBasicMaterial({ color: 0xffffff })); mesh.frustumCulled = false; this.shotMeshes[i] = mesh; this.group.add(mesh); }
      const s = S[i]; const owner = this.views.get(s.owner);
      // a new shot from a gun in someone's hands: a flash at its muzzle
      if (s.id > seen) {
        this.shotSeen = Math.max(this.shotSeen, s.id);
        if (owner?.rig.muzzle?.(_v) && s.kind !== 'lob') {
          this.fx.glow(_v, 0.35, 0.05, 0.07, [7, 4.2, 1.8]); this.fx.burst(_v, 5, 3, 0.1, 0.025, [4, 2.4, 1]);
          const off = new THREE.Vector3(_v.x - (s.pos.x - s.vel.x * s.age), _v.y - (s.pos.y - s.vel.y * s.age), _v.z - (s.pos.z - s.vel.z * s.age));
          if (off.length() < 2) this.shotOff.set(s.id, off);
        }
      }
      _c.copy(owner ? owner.glow : _c.setHex(0xff8a30));
      const lob = s.kind === 'lob' || s.splash > 0;
      (mesh.material as THREE.MeshBasicMaterial).color.setRGB(2 + _c.r * 5, 2 + _c.g * 5, 2 + _c.b * 5);
      const off = this.shotOff.get(s.id);
      shotDrawn(_v, s.pos, off, s.age);
      if (off && (!s.alive || s.age >= SHOT_EASE)) this.shotOff.delete(s.id);
      mesh.visible = s.alive; mesh.position.copy(_v); mesh.scale.setScalar(Math.max(0.06, s.radius * (lob ? 0.9 : 0.55)));
      if (s.alive) this.fx.glow(_v, s.radius * (lob ? 3.2 : 2.2), 0.02, lob ? 0.3 : 0.16, [_c.r * 2.2, _c.g * 2.2, _c.b * 2.2]);
      else { this.fx.burst(_v, lob ? 18 : 6, lob ? 6 : 3, 0.35, 0.08, [_c.r * 3, _c.g * 3, _c.b * 3]); if (lob) this.fx.glow(_v, 0.6, s.splash * 2.4, 0.22, [_c.r * 2, _c.g * 2, _c.b * 2]); }
    }
    for (let i = S.length; i < this.shotMeshes.length; i++) this.shotMeshes[i].visible = false;
  }
}
