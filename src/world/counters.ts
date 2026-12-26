// Breakable field props. The last displayed pose supplies the next shot's hit volume.
import * as THREE from 'three';
import { canCounter, counters, type Feature } from '../game/ai/counters';
import type { Enemy, EnemySim } from '../game/ai/sim';
import type { RigInst } from './rigs';
import { loc } from './locs';

export class FieldProps {
  private pool = new Map<Feature, THREE.Group>();
  private metal = new THREE.MeshStandardMaterial({color:0x916036,metalness:0.33,roughness:0.41});
  private iron = new THREE.MeshStandardMaterial({color:0x332d26,metalness:0.32,roughness:0.58});
  private light = new THREE.MeshBasicMaterial({color:0xffcb67});
  private rim = new THREE.MeshBasicMaterial({color:0xa1faff,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  private v = new THREE.Vector3();

  constructor(private group: THREE.Group) {}
  private build(kind: Feature) {
    const g = new THREE.Group();
    const add = (shape:THREE.BufferGeometry, material:THREE.Material, y=0) => {
      const m = new THREE.Mesh(shape,material);
      m.position.y=y; g.add(m); return m;
    };
    const band = (r:number,t:number,y:number) =>
      add(new THREE.TorusGeometry(r,t,6,20).rotateX(Math.PI/2),this.light,y);
    const cylinder = (r:number, end:number,h:number,y:number) =>
      add(new THREE.CylinderGeometry(end,r,h,16),this.iron,y);
    switch (kind) {
      case 'bell': {
        const profile = [[0,0.31],[0.21,0.28],[0.27,0.21],[0.29,0.02],[0.36,-0.19],[0.44,-0.23],
          [0.44,-0.29],[0.38,-0.29],[0.29,-0.18],[0.23,0.03],[0.18,0.19],[0,0.22]];
        add(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),24),this.metal);
        cylinder(0.036,0.038,0.84,0.55);
        add(new THREE.SphereGeometry(0.09,10,8),this.iron,-0.32);
        band(0.433,0.023,-0.245); band(0.283,0.019,0.11);
        break;
      }
      case 'piston':
        cylinder(0.29,0.29,2.7,-1.35);
        add(new THREE.CylinderGeometry(0.49,0.48,0.66,18),this.metal);
        for (const y of [-0.26,0,0.26]) band(0.49,0.055,y);
        cylinder(0.37,0.24,0.23,0.43); break;
      case 'plate':
        add(new THREE.CylinderGeometry(1.76,1.86,0.12,7),new THREE.MeshStandardMaterial({color:0x35495b}));
        add(new THREE.RingGeometry(1.42,1.68,7).rotateX(-Math.PI/2),this.rim,0.073);
        for(let i=0;i<5;i++){
          const a=i*2.27;
          const m=add(new THREE.BoxGeometry(0.052,0.04,1.4),this.rim,0.066);
          m.rotation.y=a; m.position.x=Math.sin(a)*0.68; m.position.z=Math.cos(a)*0.68;
        }
        break;
      case 'lantern':
        add(new THREE.SphereGeometry(0.376,10,8),this.light).scale.y=1.4;
        cylinder(0.47,0.14,0.26,0.46); cylinder(0.24,0.44,0.18,-0.44);
        cylinder(0.016,0.016,9,5);
        for(let i=0;i<4;i++){
          const post=cylinder(0.034,0.034,0.79,0);
          post.position.x=0.38*Math.cos(i*1.57); post.position.z=0.38*Math.sin(i*1.57);
        }
        break;
      case 'pinion':
        add(new THREE.OctahedronGeometry(0.45,1),this.light).scale.set(1.2,0.55,1.86);
        break;
    }
    this.pool.set(kind,g);
    this.group.add(g);
    return g;
  }
  hide() { for(const g of this.pool.values()) g.visible=false; }

  update(sim:EnemySim,e:Enemy,rig:RigInst) {
    const c = sim.counters.get(e);
    if (!c || !e.boss) return;
    c.open = false;
    if (!e.aggro || e.hp<=0) return;
    const kind = counters[e.boss.id].feature;
    const g = this.pool.get(kind) ?? this.build(kind);
    const home = loc(e.boss.arena)!.pos;
    const t = sim.time, elapsed = t-c.struck;
    const side = c.hits%2 ? -1 : 1;
    c.open = t>=c.next && canCounter(kind,e);
    g.visible = true;
    this.light.color.setRGB(c.open ? 4 : 0.62, c.open ? 2.3 : 0.31, c.open ? 0.66 : 0.095);
    switch(kind) {
      case 'bell':
        g.rotation.z=Math.sin(9*elapsed)*Math.exp(-elapsed*1.7)*0.62;
        g.position.set(home.x+1.16+0.92*Math.sin(g.rotation.z),home.y+3.03-0.92*Math.cos(g.rotation.z),home.z+3.28);
        c.radius=0.47;
        break;
      case 'piston': {
        const up = c.open ? Math.min(1,e.stateTime*3.5) : 0;
        const x = 3.55*side;
        g.position.set(e.pos.x+x*Math.cos(e.yaw),home.y+0.62+1.97*up,e.pos.z-x*Math.sin(e.yaw));
        c.radius=0.68;
        break;
      }
      case 'plate':
        // Cool the stone on the approach to the ring first. The opposite
        // slab lights after the break, asking the hunter to cross the arena.
        g.position.set(home.x+side*1.55,home.y+0.034,home.z+side*4.55);
        this.rim.opacity=t<c.next ? 0.15 : 0.8+0.18*Math.sin(t*5);
        c.radius=1.83;
        break;
      case 'lantern':
        g.visible=t>=c.next;
        g.position.set(home.x+side*4.8+Math.sin(t)*0.36,home.y+2.86+0.1*Math.sin(t*1.5),home.z+1.8);
        c.radius=0.57;
        break;
      case 'pinion': {
        const wrist = rig.mesh.getObjectByName(side===1?'wr1':'wl1');
        if (!wrist) { g.visible=c.open=false; return; }
        wrist.getWorldPosition(this.v); g.position.copy(this.v);
        g.visible=c.open;
        this.light.color.setRGB(2.2,3.6,4.5);
        c.radius=0.81;
        break;
      }
    }
    Object.assign(c.centre,g.position);
  }
}
