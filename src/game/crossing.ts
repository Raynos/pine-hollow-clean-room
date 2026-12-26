// One roadside performance. The two animals never enter CombatSim, own a quest
// object, or change the saved world. Re-entering this clearing starts a new visit.
export interface Approach {
  feet: { x:number; y:number; z:number };
  speed: number; crouched:boolean; sinceShot:number;
  forest:boolean; restored:boolean; paused:boolean;
}
export type Beat = 'listen'|'cross'|'bolt'|'gone';
export const TRAIL = { x: 0, z: 216, grade: 0.072 };
export const heading = -Math.PI/2 - Math.atan(TRAIL.grade);
const west = Math.cos(Math.atan(TRAIL.grade));
const clamp = (x:number,a:number,b:number)=>Math.max(a,Math.min(b,x));
const ease = (x:number)=>{ const t=clamp(x,0,1);return t*t*(3-2*t); };

export class Deer {
  dist=0;
  speed=0;
  phase=0;    // strides, not seconds
  head=0;
  ears=0;
  flight=0;
  turn=0;
  readonly size:number;
  readonly start:number;

  constructor(readonly calf:boolean,readonly restored:boolean) {
    this.size=calf ? .57 : .88;
    this.start=calf ? (restored ? 3.6 : 7.4) : (restored ? 1.38 : 2.46);
  }
  get x(){return this.start-this.dist*west;}
  get z(){return TRAIL.z+TRAIL.grade*this.x+(this.calf?.62:0);}
  get clear(){return this.x < -25;}
  get stride(){return this.size*(1.12+this.flight*1.93);}
  get direction(){return heading;}

  update(dt:number,input:Approach, age:number, beat:Beat,leaving:number) {
    const loud=beat==='bolt', young=this.calf;
    const delay=young ? loud ? .29 : this.restored ? .6 : .93 : loud ? .07 : .22;
    const moving=beat!=='listen' && leaving>delay;
    const t=leaving-delay;
    // The calf catches up in a short trot. Once across the rut the mother
    // slows and glances back until the two can leave side by side.
    const stroll=young
      ? (this.restored ? 1.49 : 2.4) - (this.restored ? .29 : 1.2)*ease((t-4.4)/1.28)
      : (this.restored ? 1.14 : 1.50) - .86*ease((t-1.64)/.8)*(1-ease((t-3.7)/.84));
    const want=moving ? (loud ? young ? 5.45 : 6.75 : stroll+ease((t-7)/2.5)*1.6) : 0;
    const old=this.speed;
    this.speed+=clamp(want-old,-dt*2.6,dt*(loud ? 14 : 4.25));
    this.flight+=(ease((this.speed/this.size-2)/4)-this.flight)*(1-Math.exp(-dt*14));
    const advance=(old+this.speed)*dt*.5;
    this.dist+=advance;
    this.phase+=advance/this.stride;

    const dx=input.feet.x-this.x,dz=input.feet.z-this.z;
    const watch=ease((13-Math.hypot(dx,dz))/4.5);
    const lookBack=!young && !loud ? ease((t-1.53)/.66)*(1-ease((t-3.46)/1.08)) : 0;
    const listen=watch*(1-ease((t+.2)/.98));
    const look=Math.atan2(dx*Math.cos(heading)-dz*Math.sin(heading),dx*Math.sin(heading)+dz*Math.cos(heading));
    const yaw=clamp(look,-1.36,1.36)*listen+lookBack*1.63-.06*Math.sin(age*.75);
    const alert=Math.max(listen,lookBack, loud ? 1 : 0);
    this.ears+=(alert-this.ears)*(1-Math.exp(-dt*14));
    this.head+=(alert-this.head)*(1-Math.exp(-dt*(loud?10:4)));
    this.turn+=(yaw-this.turn)*(1-Math.exp(-dt*4.8));
  }
}

export class Family {
  readonly doe:Deer;
  readonly calf:Deer;
  beat:Beat='listen';
  age=0;
  quiet=0;
  leaving=0;
  constructor(readonly restored:boolean) {
    this.doe=new Deer(false,restored);
    this.calf=new Deer(true,restored);
  }

  update(dt:number,input:Approach) {
    if(input.paused || !input.forest || this.beat==='gone' || dt<=0)return;
    this.age+=dt;
    const {feet,crouched,speed,sinceShot}=input;
    const distance=(d:Deer)=>Math.hypot(feet.x-d.x,feet.z-d.z);
    const near=Math.min(distance(this.doe),distance(this.calf));
    const hurry=speed>6 ? 11.7 : speed>2.8 && !crouched ? 7.75 : crouched ? 2.65 : 3.8;
    if(this.beat!=='bolt' && (near<hurry || (near<27 && sinceShot<.65))){
      this.beat='bolt'; this.leaving=0;
    }
    if(this.beat==='listen') {
      if(near<(this.restored?10:8.6) && (speed<.7 || crouched))this.quiet+=dt;
      else this.quiet=Math.max(0,this.quiet-dt*1.5);
      if(this.quiet>(this.restored?.62:crouched?.78:1.45))this.beat='cross';
    }
    if(this.beat!=='listen') this.leaving+=dt;
    this.doe.update(dt,input,this.age,this.beat,this.leaving);
    this.calf.update(dt,input,this.age,this.beat,this.leaving);
    if(this.doe.clear && this.calf.clear)this.beat='gone';
  }
}
