// Shard Gallery's breathing copper resonators and the four bindings across
// Sorrel's span. Only the live core can intercept a projectile. The same
// supports remain in place when the player returns after the fight.
import * as THREE from 'three';
import { audio } from '../audio/audio';
import type { Fx } from '../fx/fx';
import type { EnemySim } from '../game/ai/sim';
import type { Game } from '../game/game';
import { GLIMMER, WARD, prismLift, withPassageTargets, type Station } from '../game/passages';
import type { Targets } from '../game/arsenal';
import type { Vec3 } from '../game/types';
import type { Marker } from '../ui/hud';
import { loc } from './locs';

type Ground = (x:number, y:number, z:number)=>number|null;

function piece(parent: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x:number, y:number, z:number) {
  const mesh = new THREE.Mesh(geo,mat);
  mesh.position.set(x,y,z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export class PassageView {
  private bases = new Map<Station,THREE.Group>();
  private frame = new THREE.Group();
  private pivot = new THREE.Group();
  private core = new THREE.Group();
  private collar = new THREE.Group();
  private copper = new THREE.MeshStandardMaterial({color:0xcc9046,emissive:0x58260c,metalness:0.5,roughness:0.4});
  private iron = new THREE.MeshStandardMaterial({color:0x3f4749,metalness:0.52,roughness:0.53});
  private ash = new THREE.MeshStandardMaterial({color:0x73533c,roughness:0.81});
  private thread = new THREE.MeshStandardMaterial({color:0xe5d0a2,roughness:0.8});
  private sap = new THREE.MeshBasicMaterial();
  private glass = new THREE.MeshStandardMaterial({color:0xd9ffff,roughness:0.2,metalness:0.18,flatShading:true});
  private lamp = new THREE.MeshBasicMaterial({color:0xc9ffff});
  private active?: Station;
  private open = false;
  private lastMiss = -10;
  private nextPulse = 0;
  private time = 0;
  private centre = new THREE.Vector3();
  private target = {centre:this.centre, radius:0.5, hit:()=>this.strike()};
  private marker: Marker = {id:'', pos:this.centre, name:'', kind:'thing', range:26, aimable:true};

  constructor(private scene:THREE.Scene, private game:Game, private sim:EnemySim, private fx:Fx,
              private ground:Ground, private clear:(x:number,y:number,z:number)=>boolean) {
    this.frame.visible=false;
    this.frame.add(this.pivot,this.collar);
    this.pivot.add(this.core);
    this.scene.add(this.frame);
  }

  withTargets(base: Targets): Targets {
    return withPassageTargets(base, () => this.active && this.frame.visible && !this.game.player.dead ? this.target : null);
  }

  private base(station:Station): THREE.Group | undefined {
    const cached=this.bases.get(station);
    if (cached) return cached;
    const base=new THREE.Group(), o=loc(station.site)!.pos;
    const side=station.side;
    if (station.what==='prism') {
      // Set the socket beside the travel lane, even on a sloped mine road.
      // Never cache a provisional floor while the mine is streaming.
      for (let k=0;k<16;k++) {
        const angle = (station===GLIMMER[0]?0:Math.PI/2) + (k%2 ? -1 : 1) * Math.ceil(k/2)*0.39;
        const x=o.x+Math.sin(angle)*2.3, z=o.z+Math.cos(angle)*2.3;
        const y=this.ground(x,o.y+0.8,z);
        if (y===null || Math.abs(y-o.y)>1.8 || !this.clear(x,y,z)) continue;
        base.position.set(x,y,z);
        base.rotation.y=Math.atan2(o.x-x,o.z-z);
        break;
      }
      if (!base.position.y) return;
      piece(base,new THREE.CylinderGeometry(0.32,0.55,0.72,8),this.iron,0,0.16,0);
      piece(base,new THREE.CylinderGeometry(0.22,0.29,0.9,10),this.copper,0,0.8,0);
      piece(base,new THREE.CylinderGeometry(0.54,0.29,0.32,8),this.iron,0,1.15,0);
    } else {
      // The sweep follows the actual rail from the east arch toward Sorrel.
      base.position.set(o.x+0.182*side,o.y,o.z+1.164*side);
      base.rotation.y=0.155;
      piece(base,new THREE.CylinderGeometry(0.042,0.092,3.44,9),this.ash,0,1.62,0);
      piece(base,new THREE.CylinderGeometry(0.115,0.094,0.28,8),this.copper,0,1.07,0);
      piece(base,new THREE.CylinderGeometry(0.037,0.064,0.88,8).rotateX(1.57),this.ash,0,3.22,-0.31*side);
    }
    const anchor=new THREE.Group();
    anchor.position.set(0,station.what==='prism'?1.32:3.22,station.what==='prism'?0:-0.64*side);
    base.add(anchor);
    const light=piece(anchor,new THREE.SphereGeometry(0.1,8,6),this.lamp,0,0,0);
    light.name='lit';
    this.scene.add(base);
    this.bases.set(station,base);
    return base;
  }

  private install(station:Station, base:THREE.Group) {
    const prism=station.what==='prism';
    this.active=station;
    // Each installation gets its own identity. A delayed hit on a retired
    // target must never resolve against the new knot that reuses the mesh.
    this.target={centre:this.centre,radius:prism?0.52:0.45,hit:()=>this.strike()};
    this.frame.traverse(o=>{if (o instanceof THREE.Mesh) o.geometry.dispose();});
    this.core.clear(); this.collar.clear(); this.pivot.clear(); this.pivot.add(this.core);
    this.frame.position.copy(base.position);
    this.frame.rotation.copy(base.rotation);
    this.pivot.rotation.set(0,0,0);
    this.core.rotation.set(0,0,0);
    this.collar.visible=prism;
    if (prism) {
      this.pivot.position.set(0,1.32,0);
      this.core.position.set(0,0.56,0);
      piece(this.core,new THREE.OctahedronGeometry(0.52,1),this.glass,0,0,0).scale.set(0.88,1.37,0.88);
      for (let i=0;i<3;i++) {
        const a=i*Math.PI/3;
        piece(this.core,new THREE.TorusGeometry(0.47,0.018,5,18),this.sap,0,0,0).scale.y=1.49;
        this.core.children[i+1].rotation.y=a;
      }
      piece(this.collar,new THREE.CylinderGeometry(0.55,0.56,0.94,12),this.iron,0,0,0);
      for (const y of [-0.44,0,0.44]) {
        piece(this.collar,new THREE.CylinderGeometry(0.605,0.605,0.065,12),y===0?this.sap:this.copper,0,y,0);
      }
      for(let i=0;i<6;i++) {
        const a=i*Math.PI/3;
        piece(this.collar,new THREE.BoxGeometry(0.068,0.86,0.055),this.copper,0.55*Math.sin(a),0,0.55*Math.cos(a)).rotation.y=a;
      }
    } else {
      this.pivot.position.set(0,3.22,-0.64*station.side);
      this.core.position.set(0,-1.06,0);
      piece(this.pivot,new THREE.CylinderGeometry(0.022,0.043,0.98,7),this.thread,0,-0.49,0);
      piece(this.core,new THREE.OctahedronGeometry(0.39,2),this.glass,0,0,0);
      for (let i=0;i<5;i++) {
        const loop=piece(this.core,new THREE.TorusGeometry(0.36,0.046,6,23),i%2?this.sap:this.ash,0,0,0);
        loop.rotation.set(0.3*Math.sin(i*2),i*1.25,i*0.51);
        loop.scale.y=1.37;
      }
      for (let i=-1; i<=1; i++) {
        piece(this.core,new THREE.CylinderGeometry(0.048,0.009,0.44-0.09*Math.abs(i),5),
          i===0?this.sap:this.thread,i*0.09,-0.55,0).rotation.z=i*0.24;
      }
    }
  }

  update(dt:number, feet:Vec3, markers:Marker[]) {
    this.time+=dt;
    const q=this.game.quests;
    const station=q.station();
    this.frame.visible=false;
    // Lit sockets on the cleared route are inferred from the same count
    // on Continue, even if the hunter completed the whole step by fighting.
    for (const route of [GLIMMER,WARD]) {
      const head=route[0];
      const passed=q.isStepReached(head.what==='prism'?'mq5_seal:nest':'mq7_silverbough:sorrel');
      if (!passed && station?.quest!==head.quest) {
        for (const s of route) { const base=this.bases.get(s); if (base) base.visible=false; }
        continue;
      }
      for (const s of route) {
        const o=loc(s.site)!.pos;
        const near=Math.hypot(feet.x-o.x,feet.y-o.y,feet.z-o.z)<42;
        const base=near?this.base(s):this.bases.get(s);
        if (!base) continue;
        base.visible=near;
        if (!near) continue;
        base.getObjectByName('lit')!.visible=passed || (!!station && station.end>s.end);
        if (s!==station) continue;
        if (s!==this.active) this.install(s,base);
        this.frame.visible=true;
        const mineral=s.what==='prism';
        if (mineral) {
          const lift=prismLift(this.time);
          this.collar.position.y=1.88-1.13*lift;
          this.core.rotation.y=this.time*0.9;
          if (!this.open && lift>0.83) audio.play('lever_pull',{pos:base.position,volume:0.55});
          this.open=lift>0.83;
          this.glass.emissive.setRGB(0.04,0.28+0.65*lift,0.38+lift);
          if (this.open) this.sap.color.setRGB(0.7,1.85,2.65);
          else this.sap.color.setRGB(1.65,0.4,0.05);
        } else {
          this.pivot.rotation.x=0.27*Math.sin(this.time*2.35)*s.side;
          this.pivot.rotation.z=0.43*Math.sin(this.time*2.1);
          this.core.rotation.y=0.27*Math.sin(this.time*2.3);
          this.open=true;
          this.glass.emissive.setRGB(1.7,0.46,0.025);
          this.sap.color.setRGB(2.15,1.12,0.15);
        }
        this.core.getWorldPosition(this.centre);
        // A soft pulse wraps the crystal when the sightline is clear. Keep
        // the copper warm until the shot can actually reach the blue core.
        if (this.open && this.time>=this.nextPulse) {
          this.nextPulse=this.time+0.27;
          this.fx.glow(this.centre,1.3,2.6,0.56,mineral?[0.04,0.37,0.51]:[0.35,0.15,0.018]);
        }
        this.marker.id='field:'+s.site+(this.open?':open':':closed');
        this.marker.name=s.name;
        this.marker.title=mineral?(this.open?'Shoot the crystal':'Wait for copper to drop'):'Shoot the amber knot';
        markers.push(this.marker);
      }
    }
    if (!this.frame.visible) this.active=undefined;
  }

  private strike() {
    const s=this.active;
    if (!s || this.game.quests.station()!==s) return;
    const pos=this.centre;
    if (!this.open) {
      audio.play('bullet_hit_metal',{pos});
      this.fx.burst(pos,9,3,0.45,0.032,[2.3,1.2,0.2],1.1,6);
      if (this.time-this.lastMiss>3) {
        this.lastMiss=this.time;
        this.game.bus.emit('toast',{text:'The copper stops the shot. Wait for it to drop.',kind:'warn'});
      }
      return;
    }
    if (!this.game.quests.fieldCredit(s.quest,s.step,s)) return;
    this.frame.visible=false;
    this.active=undefined;
    if (s.what==='prism' || s.end%4===0) this.sim.scatterCamps([s.camp]);
    const mineral=s.what==='prism';
    const color:[number,number,number]=mineral?[0.5,2,3.5]:[3.5,1.45,0.15];
    this.fx.burst(pos,42,6,1.3,0.08,color,1.4,6);
    this.fx.glow(pos,0.68,4.3,0.45,color);
    audio.play(mineral?'bell_dwarven':'wisp_burst',{pos});
    this.game.bus.emit('toast',{text:s.result,kind:'good'});
  }
}
