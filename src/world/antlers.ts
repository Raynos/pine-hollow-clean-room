import * as THREE from 'three';
import { antler } from '../game/ai/crown';
import type { Enemy, EnemySim } from '../game/ai/sim';
import type { RigInst } from './rigs';

// The amber sits just above the first fork. Use the actual posed joint for ballistics,
// including sway, a lowered head in a charge and any hit reaction.
export class AntlerKnot {
  readonly centre = new THREE.Vector3();
  private shell = new THREE.Group();
  private light = new THREE.MeshBasicMaterial({color:new THREE.Color(3.3,1.25,0.15),fog:false});
  constructor(){
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.166,1),this.light);
    core.scale.set(0.91,1.26,0.93);
    this.shell.add(core);
    const rim = new THREE.Mesh(core.geometry,new THREE.MeshBasicMaterial({color:0x28150d,side:THREE.BackSide,fog:false}));
    rim.scale.copy(core.scale).multiplyScalar(1.25);
    this.shell.add(rim);
    const husk = new THREE.MeshStandardMaterial({color:0x39200f,roughness:0.86});
    const piece = new THREE.SphereGeometry(1,7,5);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      const bud=new THREE.Mesh(piece,husk);
      bud.position.set(0.142*Math.cos(a),-0.034,0.142*Math.sin(a));
      bud.scale.set(0.036,0.14+Math.sin(i*3)*0.045,0.043);
      bud.rotation.z=0.22*Math.cos(a);
      this.shell.add(bud);
    }
  }
  update(sim:EnemySim,e:Enemy,rig:RigInst,time:number) {
    const side = antler(e.hp,e.maxHp);
    if(!side){ this.shell.removeFromParent(); sim.knots.delete(e); return; }
    if(this.shell.parent!==rig.head)rig.head.add(this.shell);
    this.shell.position.set(side*0.347,0.518,-0.19);
    this.shell.rotation.z=-side*0.59;
    const pulse=Math.sin(time*6);
    this.light.color.setRGB(4+0.7*pulse,2.6+0.7*pulse,0.62+0.4*pulse);
    this.shell.getWorldPosition(this.centre);
    sim.knots.set(e,{centre:this.centre,radius:0.24*e.scale,side});
  }
  clear(){this.shell.removeFromParent();}
}
