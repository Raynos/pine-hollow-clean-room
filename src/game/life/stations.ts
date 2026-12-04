import type { Interactable } from '../director';
import type { Vec3 } from '../types';
import { DOORS } from '../../world/doors';

export type Activity = 'bench' | 'fire' | 'sweep' | 'carry' | 'sit' | 'lean' | 'talk';
export interface WorkPose { serving?:boolean; activity: Activity; phase: number; yaw: number; speed: number; pose: string }
const duties: Record<string,Activity[]> = {
  warden:['lean','bench','fire'],huntmaster:['bench','carry','lean'],quartermaster:['bench','carry','sweep'],
  miller:['bench','carry','lean'],sawyer:['bench','carry','fire'],ranger:['bench','lean','fire'],
  tanner:['bench','carry','sit'],jory:['lean','sit','sweep'],
  thane:['bench','lean','sit'],smith:['bench','fire','carry'],cartmaster:['bench','carry','lean'],
  delver:['sit','lean','bench'],brewer:['bench','fire','sweep'],orefactor:['bench','carry','lean'],
  lampwright:['bench','fire','sweep'],fishwife:['bench','carry','sit'],porter:['carry','lean','sit'],
  oldminer:['sit','lean','fire'],striker:['bench','fire','carry'],bellowshand:['fire','bench','sit'],
  prentice:['sweep','carry','fire'],lifttender:['bench','lean','sweep'],speaker:['lean','sit','bench'],
  archivist:['bench','sit','carry'],sorrel:['lean','bench','carry'],weaver:['bench','carry','sit'],
  herbalist:['bench','carry','sweep'],songkeeper:['sit','lean','bench'],sentinel:['lean','sweep','bench'],
};
export function duty(id:string,post:number):Activity { const list=duties[id];return list?.[post%list.length]??'bench'; }
interface Worker extends WorkPose { it:Interactable; home:Vec3; station:Vec3; clock:number; shift:number; pair:number; rest:number }
interface Ground { floorY(x:number,y:number,z:number):number|null; los(x:number,y:number,z:number,u:number,v:number,w:number):boolean }

/** Secondary workshops use short, floor-checked trips from their authored counter.
 * Keep every segment wide enough for a body and away from other counters and doors. */
export class Stations {
  private workers=new Map<string,Worker>();
  state(id:string):WorkPose|null{return this.workers.get(id)??null;}
  private station(it:Interactable,all:readonly Interactable[],world:Ground):Vec3 {
    const h=it.pos;
    for(let k=0;k<12;k++){
      const a=(k+it.ref.length)*Math.PI/6,dx=Math.cos(a),dz=Math.sin(a);
      let end:Vec3|null=null;
      for(let i=1;i<=6;i++){
        const x=h.x+dx*i*.55,z=h.z+dz*i*.55,y=world.floorY(x,h.y+.65,z);
        if(y===null||Math.abs(y-h.y)>.36||
          DOORS.some(d=>Math.abs(d.y-h.y)<2&&Math.hypot(x-d.x,z-d.z)<1.6)||
          all.some(o=>o!==it&&o.kind==='npc'&&Math.abs(o.pos.y-h.y)<2&&Math.hypot(o.pos.x-x,o.pos.z-z)<1.25)||
          ![-.36,.36].every(w=>world.los(h.x-dz*w,h.y+.7,h.z+dx*w,x-dz*w,y+.7,z+dx*w))) {end=null;break;}
        end={x,y,z};
      }
      if(end)return end;
    }
    return {...h};
  }
  update(dt:number,feet:Vec3,all:readonly Interactable[],world:Ground,skip:(id:string)=>boolean,talk:string|null):void{
    for(const it of all){
      if(it.kind!=='npc'||!duties[it.ref]||skip(it.ref))continue;
      const p=it.pos,dist=Math.hypot(feet.x-p.x,feet.y-p.y,feet.z-p.z);
      if(dist>65)continue;
      let w=this.workers.get(it.ref);
      if(!w){
        const phase=Array.from(it.ref).reduce((n,c)=>n+c.charCodeAt(0),0);
        w={it,home:{...p},station:this.station(it,all,world),clock:phase%29,shift:0,phase:phase%6,
          yaw:0,speed:0,pose:'work',activity:duty(it.ref,0),pair:0,rest:phase%34+9};
        this.workers.set(it.ref,w);
      }
      w.clock+=dt;w.phase+=dt;w.rest-=dt;w.pair-=dt;
      if(w.clock>=29){w.clock-=29;w.shift++;}
      const serving=dist<8&&(it.mark!==''||it.active);
      const home=serving||w.shift%2===0,goal=home?w.home:w.station;
      const dx=goal.x-p.x,dz=goal.z-p.z,d=Math.hypot(dx,dz);
      w.speed=0;w.activity=duty(it.ref,w.shift);w.pose='work';
      if(talk===it.ref){w.pose='talk';continue;}
      if(w.pair>0&&!serving){w.activity='talk';w.pose='talk';continue;}
      if(d>.07){
        if(dist<1.25)continue;
        const s=Math.min(d,dt*1.15);p.x+=dx*s/d;p.z+=dz*s/d;p.y=world.floorY(p.x,p.y+.6,p.z)??p.y;
        w.yaw=Math.atan2(dx,dz);w.speed=1.15;w.pose='walk';
        if(w.activity==='carry'||!home)w.activity='carry';
      }else if(serving){w.yaw=Math.atan2(feet.x-p.x,feet.z-p.z);}
      else if(w.rest<=0){
        for(const other of this.workers.values()){
          const q=other.it.pos;
          if(other===w||other.speed||other.rest>0||Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>4.5)continue;
          w.yaw=Math.atan2(q.x-p.x,q.z-p.z);other.yaw=w.yaw+Math.PI;
          w.pair=other.pair=4;w.rest=other.rest=52;break;
        }
      }
    }
  }
}
