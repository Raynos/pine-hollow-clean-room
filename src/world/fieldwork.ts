import * as THREE from 'three';
import { audio } from '../audio/audio';
import type { Marker } from '../ui/hud';
import type { Game } from '../game/game';
import type { EnemySim } from '../game/ai/sim';
import type { Fx } from '../fx/fx';
import { currentTactic, readyFor, type Tactic } from '../game/fieldwork';
import type { Vec3 } from '../game/types';
import { loc } from './locs';
import { PassageView } from './passages';
import type { Targets } from '../game/arsenal';

type Ground = (x:number,y:number,z:number)=>number|null;

// One working station is needed at a time. The wheel's hand crosses the
// polished upper half at the exact beat the ratchet can catch.
export class Fieldwork {
  private passages:PassageView;
  readonly markers: Marker[]=[];
  prompt: string|null=null;
  private active?: Tactic;
  private group=new THREE.Group();
  private tool=new THREE.Group();
  private brass=new THREE.MeshStandardMaterial({color:0xb88138,metalness:0.22,roughness:0.44});
  private wood=new THREE.MeshStandardMaterial({color:0x593728,roughness:0.83});
  private fire=new THREE.MeshBasicMaterial({color:0xffad43});
  private clock=0;
  private engaged=false;
  private fade=0;
  private soundAt=-1;
  constructor(scene:THREE.Scene, private game:Game, private sim:EnemySim, private fx:Fx,
              private ground:Ground, private clear:(x:number,y:number,z:number)=>boolean) {
    scene.add(this.group);
    this.passages=new PassageView(scene,game,sim,fx,ground,clear);
  }
  withTargets(base:Targets) { return this.passages.withTargets(base); }
  private install(a:Tactic) {
    this.active=a;
    this.group.traverse(o=>{if(o instanceof THREE.Mesh) o.geometry.dispose();});
    this.tool.clear(); this.group.clear();
    this.group.add(this.tool);
    this.tool.rotation.set(0,0,0);
    const mesh=(parent:THREE.Group,geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number)=>{
      const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); parent.add(m);
      m.castShadow=true; m.receiveShadow=true; return m;
    };
    const post=(x:number,h:number,r:number)=>mesh(this.group,
      new THREE.CylinderGeometry(r*0.8,r,h+0.13,7),this.wood,x,(h-0.13)*0.5,0);
    this.tool.position.set(0,1.09,0.18);
    const g=this.tool;
    if(a.tool==='wheel'){
      post(0,1.35,0.134);
      mesh(g,new THREE.TorusGeometry(0.401,0.043,6,22),this.brass,0,0,0);
      for(let k=0;k<3;k++) mesh(g,new THREE.BoxGeometry(0.05,0.76,0.046),this.wood,0,0,0).rotation.z=k*Math.PI/3;
      mesh(g,new THREE.CylinderGeometry(0.101,0.108,0.32,8).rotateX(1.57),this.brass,0,0,-0.06);
      mesh(g,new THREE.CylinderGeometry(0.055,0.056,0.27,9).rotateX(1.57),this.fire,0,0.397,0.1);
      mesh(this.group,new THREE.TorusGeometry(0.493,0.013,5,24,Math.PI),this.brass,0,1.09,0.16);
    } else if(a.tool==='hide'||a.tool==='chime') {
      for(const s of [-1,1]) post(s*0.51,1.68,0.047);
      mesh(this.group,new THREE.BoxGeometry(1.26,0.07,0.08),this.wood,0,1.58,0);
      for(let i=0;i<7;i++){
        const h=0.44+0.3*Math.sin(i*0.42), hide=a.tool==='hide';
        mesh(g,new THREE.CylinderGeometry(hide?0.086:0.021,hide?0.045:0.031,h,7),
          hide?this.wood:this.brass,(i-3)*0.118,0.46-h/2,-0.17);
        mesh(g,new THREE.SphereGeometry(0.027,6,5),this.fire,(i-3)*0.118,0.424-h,-0.17);
      }
    } else if(a.tool==='horn') {
      post(0,1.25,0.095);
      for(let i=0;i<8;i++){
        const t=i/8, r=0.038+0.167*t*t;
        mesh(g,new THREE.CylinderGeometry(r+0.02,r,0.16,12).rotateZ(1.48-t*0.88),
          i%3===1?this.fire:this.brass,0.39-t*0.84,-0.08+t*t*0.39,0);
      }
    } else {
      post(0,1.25,0.142);
      for(let i=0;i<6;i++){
        const p=i*Math.PI/3;
        mesh(g,new THREE.OctahedronGeometry(0.137),this.fire,0.24*Math.cos(p),0.24*Math.sin(p),0).scale.y=1.45;
      }
    }
    const origin=loc(a.site)!.pos;
    for(let i=0;i<30;i++){
      const x=origin.x+a.offset[0]+Math.cos(2.4*i)*Math.sqrt(i)*0.78;
      const z=origin.z+a.offset[1]+Math.sin(2.4*i)*Math.sqrt(i)*0.78;
      const y=this.ground(x,origin.y+0.55,z);
      if(y===null || Math.abs(y-origin.y)>1.56 || !this.clear(x,y,z)) continue;
      this.group.position.set(x,y,z);
      this.group.rotation.y=Math.atan2(origin.x-x,origin.z-z);
      return;
    }
    this.group.position.copy(origin); this.group.rotation.y=0;
  }
  update(dt:number,feet:Vec3,crouch:boolean,silence:number) {
    this.prompt=null; this.markers.length=0;
    this.passages.update(dt,feet,this.markers);
    this.clock+=dt;
    if(this.fade>0) {
      this.fade-=dt; this.tool.rotation.z-=dt*4*this.fade;
      this.group.position.y-=dt*Math.max(0,1-this.fade)*3.5;
      if(this.fade<=0) this.group.visible=false;
      return;
    }
    const a=currentTactic(this.game.quests);
    this.group.visible=false;
    if(!a) { this.active=undefined; return; }
    const o=loc(a.site)!.pos;
    if(Math.hypot(feet.x-o.x,feet.y-o.y,feet.z-o.z)>52) return;
    if(this.active!==a) this.install(a);
    this.group.visible=true;
    const p=this.group.position;
    const d=Math.hypot(feet.x-p.x,feet.z-p.z,feet.y-p.y);
    this.engaged=readyFor(a,crouch,silence,this.clock);
    this.fire.color.setRGB(...(this.engaged ? [1.65,2.4,1.15] : [1.3,0.4,0.05]) as [number,number,number]);
    const timed=a.tool==='wheel'||a.tool==='sap';
    if(timed) this.tool.rotation.z=-this.clock*2.35;
    else this.tool.rotation.x=0.1*Math.sin(this.clock*2.2);
    this.markers.push({id:'ruse:'+a.quest,pos:p,name:a.name,title:a.quiet?'Crouch and stay quiet':timed?'Catch the upper stroke':'Alternative route',kind:'thing',range:22});
    if(d>2.7 || Math.abs(feet.y-p.y)>1.6) return;
    this.prompt=this.engaged?a.verb:a.quiet?'Crouch · Stay quiet':'Wait for the upswing';
    if(timed && this.engaged && this.clock-this.soundAt>2.38) {
      audio.play('lever_pull',{pos:p,volume:0.36}); this.soundAt=this.clock;
    }
  }
  use(feet:Vec3, crouched:boolean, silence:number) {
    const a=this.active;
    if(!a || !this.prompt || a!==currentTactic(this.game.quests)) return false;
    const p=this.group.position;
    if(Math.hypot(feet.x-p.x,feet.z-p.z,feet.y-p.y)>2.7) return false;
    if(!readyFor(a,crouched,silence,this.clock)){ audio.play('ui_error'); return true; }
    if (!this.game.quests.fieldCredit(a.quest,a.step)) return false;
    this.sim.scatterCamps(a.camps);
    this.game.bus.emit('toast',{text:a.outcome,kind:'good'});
    const at=p.clone(); at.y+=1.06;
    this.fx.burst(at,38,4,0.9,0.05,[0.7,1.8,1.3],1.2,3.5);
    if(a.sound==='dwarven_vent') this.fx.dust(at,7,[0.72,0.8,0.81]);
    audio.play(a.sound,{pos:at});
    this.fade=1.24; this.prompt=null; this.active=undefined;
    return true;
  }
}
