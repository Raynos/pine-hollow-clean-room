// The same stretch of real shoreline, seen twice. All marks are in world metres.
import * as THREE from 'three';
import { shared } from '../core/gfx';
import { buildBeast, WOLF } from './beasts';
import type { SkinRig } from './rigs';
import { bank } from './bank';
import { Terrain } from './terrain';
import type { Lamps } from './lamps';
import { SHORE_TORCH, wolfMark, traceAt, type Visit } from '../game/stillwater';
import { audio } from '../audio/audio';

const {x:X,z:Z} = SHORE_TORCH;
const floor = Terrain.heightAt;

// Smoothly advected tongues of fire. The hotter interior narrows near the tip.
function torch() {
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.415,0.51), new THREE.ShaderMaterial({
    transparent:true, depthWrite:false, blending:THREE.AdditiveBlending,
    uniforms:{clock:shared.uTime,wind:shared.uWind},
    vertexShader:`varying vec2 st;
      void main(){st=uv; vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}`,
    fragmentShader:`varying vec2 st;uniform float clock; uniform vec4 wind;
    void main(){
      float y=st.y,t=clock*5.3-y*7.,x=st.x-.5-y*(.065*sin(t)+.067*sin(1.61*t)+.14*wind.z);
      float h=.74+.11*sin(t*1.2)+.056*sin(t*2.33);
      float a=1.-smoothstep(.22,1.,length(vec2(x*4.3,y/h)));
      float v=1.-smoothstep(.02,.18,abs(x+.029*sin(t*3.4))+.15*y);
      float fringe=0.055*sin(12.*t+52.*x)*sin(24.*y-3.*t)+.063*sin(41.*x+5.*t);
      float base=smoothstep(.0,.17,y)*(1.-smoothstep(.55,.99,y));
      float flame=(a*a*1.7+v+.36*smoothstep(.23,.3,a+fringe))*base;
      float tongue=abs(x+.134-.044*sin(t*1.35+y*7.)-.077*y);
      flame+=base*(1.-smoothstep(.015,.081,tongue+y*.109));
      float spark=0.;
      for(int i=0;i<4;i++){
        float seed=float(i)*4.13;
        float age=fract(clock*(.86+.051*seed)+seed);
        vec2 q=vec2(x-.143*sin(seed*3.3+age*2.4),y-.19-.77*age);
        spark+=(1.-smoothstep(.004,.017,length(q*vec2(1.,.51))))*sin(3.14*age);
      }
      gl_FragColor=vec4(vec3(1.,.085+.32*a,.012+.098*v)*flame+spark*vec3(1.8,.47,.074),1.);
    }`
  }));
  fire.position.set(X,floor(X,Z)+0.735,Z);
  return fire;
}

// Contact patches follow the actual triangles beneath the four paws. Sample the posed
// ankle after the gait has bent its parent chain, so the high bank and water-side paw can
// take different heights even during a turn.
class Footing {
  private inverse = new THREE.Matrix4();
  private parent = new THREE.Matrix4();
  private p = new THREE.Vector3();
  private q = new THREE.Vector3();
  private init() { return ['fl','fr','rl','rr'].map(name => {
    const leg = name[0]==='f' ? WOLF.front : WOLF.rear;
    const bone = this.rig.mesh.skeleton.getBoneByName(name+'2')!;
    const knee=bone.parent!, hip=knee.parent!;
    const angle = (v:THREE.Vector3)=>Math.atan2(v.z,-v.y);
    const pad=new THREE.Vector3(0,-leg.low[0],leg.foot[1]-leg.low[1]);
    return {bone,knee,hip,pad,leg,
      lengthA:knee.position.length(),lengthB:bone.position.length(),
      restA:angle(knee.position),restB:angle(bone.position),restC:angle(pad)};
  }); }
  private soles: ReturnType<Footing["init"]>;
  readonly shadow: THREE.Mesh;
  constructor(private rig:SkinRig) {
    this.soles=this.init();
    const g = new THREE.BufferGeometry(), indices:number[] = [];
    for(let j=0;j<5;j++) for(let i=0;i<10;i++) indices.push(j*11,j*11+1+(i+1)%10,j*11+1+i);
    g.setIndex(indices);
    g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(55*3),3));
    g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(55*4),4));
    this.shadow=new THREE.Mesh(g,new THREE.MeshBasicMaterial({transparent:true,vertexColors:true,depthWrite:false,side:THREE.DoubleSide,fog:false}));
    this.shadow.frustumCulled=false;
    this.rig.mesh.add(this.shadow);
  }
  pose(gait:number, pace:number, air:number, turn:number, recoil:number) {
    const g=this.shadow.geometry, pos=g.getAttribute('position'), col=g.getAttribute('color');
    const inv = this.inverse.copy(this.rig.mesh.matrixWorld).invert();
    for(let i=0;i<4;i++) {
      const {bone,knee,hip,pad,leg,lengthA:a,lengthB:b,restA,restB,restC}=this.soles[i];
      // Four beats at a walk. On the return the forefeet lead in a bound, a
      // little apart. The stance half runs backwards at ground speed.
      const gallop = THREE.MathUtils.smoothstep(pace,0.5,0.89);
      const phase = gait + THREE.MathUtils.lerp([Math.PI/2,Math.PI*1.5,0,Math.PI][i],
        [Math.PI,Math.PI+0.68,0,0.68][i],gallop);
      const depth=Math.min(1,pace/0.34);
      const cycle=(phase/(Math.PI*2)+0.25)%1;
      const stance=0.52-0.24*gallop;
      const liftPhase=Math.min(1,cycle/(1-stance));
      // Unweight the inside forepaw before the outside foot leaves the
      // ground. The hind pair drive the turn a fraction of a beat later.
      const lead = i===0 ? recoil*(1-air)*(1-turn) : 0;
      const flight = air * (turn < 0.5 ? THREE.MathUtils.smoothstep(air, 0, [0.01,0.55,0.83,0.71][i]) : 1);
      const lift=Math.sin(Math.PI*liftPhase)*depth*(0.083+0.15*gallop)
        + flight*((i<2?0.163:0.103)+(i%2?0.01:0.046)) + 0.148*lead;
      const reach=depth*(0.246+0.093*gallop);
      const travel=cycle<1-stance ? -Math.cos(liftPhase*Math.PI) : 1-2*(cycle-1+stance)/stance;
      const leap=flight*((i<2 ? 0.4*turn-0.143 : 0.37*turn-0.28)+(i%2 ? 0.06 : -0.047))-0.113*lead;
      const p=this.p.set(i%2?-leg.x:leg.x,0,leg.foot[1]+reach*travel+leap).applyMatrix4(this.rig.mesh.matrixWorld);
      p.y=THREE.MathUtils.lerp(floor(p.x,p.z),p.y,flight)+lift-0.004;
      // Solve in the parent plane. Keep a fixed length from the pastern to
      // the pad, bend the front elbows back and rear knees forward.
      const target=this.q.copy(p).applyMatrix4(this.parent.copy(hip.parent!.matrixWorld).invert()).sub(hip.position);
      const direction=Math.atan2(target.z,-target.y);
      const curl=(i<2?-1:1)*lift*1.68;
      const desired=0.58*direction+restC*0.68+curl;
      const radius=pad.length();
      const dz=target.z-radius*Math.sin(desired), down=-target.y-radius*Math.cos(desired);
      const distance=Math.max(0.01,Math.hypot(dz,down));
      const bend=Math.acos(THREE.MathUtils.clamp((distance*distance-a*a-b*b)/(2*a*b),-1,1))*(i<2?1:-1);
      const upper=Math.atan2(dz,down)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend));
      hip.rotation.x=restA-upper;
      knee.rotation.x=restB-upper-bend-hip.rotation.x;
      bone.rotation.x=restC-desired-hip.rotation.x-knee.rotation.x;
      bone.updateWorldMatrix(true,false);
      p.copy(pad).applyMatrix4(bone.matrixWorld);
      const gap = Math.max(0,p.y-floor(p.x,p.z));
      for(let k=0;k<11;k++){
        const a=k*Math.PI/5;
        const x=p.x+(k?0.172*Math.cos(a):0), z=p.z+(k?0.146*Math.sin(a):0);
        const v=this.q.set(x,floor(x,z)+0.009,z).applyMatrix4(inv);
        pos.setXYZ(i*11+k,v.x,v.y,v.z);
        col.setXYZW(i*11+k,0.008,0.004,0.002,k?0:Math.max(0,1-gap*6.8));
      }
    }
    // Soft occlusion beneath the ribcage remains when the pads are clear.
    for(let k=0;k<11;k++) {
      const a=k*Math.PI/5;
      const p=this.p.set(k?0.43*Math.cos(a):0,0,k?0.82*Math.sin(a):0).applyMatrix4(this.rig.mesh.matrixWorld);
      p.y=floor(p.x,p.z)+0.008;
      p.applyMatrix4(inv);
      pos.setXYZ(44+k,p.x,p.y,p.z);
      col.setXYZW(44+k,0.012,0.009,0.006,k?0:0.44-0.14*air);
    }
    pos.needsUpdate=true; col.needsUpdate=true;
  }
}

// A thin, mostly buried run of split bark. The two leaves of each scale
// open before their core lights. Both cues travel to the actual sample.
class RootTrace {
  private geometry=new THREE.BufferGeometry();
  private position=new THREE.BufferAttribute(new Float32Array(54*9*3),3);
  private colour=new THREE.BufferAttribute(new Float32Array(54*9*3),3);
  private time=0;
  private sound=new THREE.Vector3();
  private stations=Array.from({length:54},(_,i)=>{
    const t=i/53, x=-111.5+20.9*t;
    const z=138.1-7.3*t-0.83*Math.sin(t*4.8)+0.24*Math.sin(t*22)+0.07*Math.sin(i*1.72);
    const size=0.66+0.21*Math.sin(i*8.51)+0.13*Math.cos(i*2.5);
    const buried=0.027+0.036*Math.sin(i*3.72)+0.013*Math.cos(i*5);
    return {x,z,size,y:floor(x,z),dist:22*t,buried};
  });
  readonly mesh=new THREE.Mesh(this.geometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}));
  constructor() {
    this.geometry.setAttribute('position',this.position);
    this.geometry.setAttribute('color',this.colour);
    const index:number[]=[];
    for(let i=0;i<this.stations.length;i++) {
      const k=i*9;
      index.push(k,k+1,k+2,k,k+2,k+3,k+4,k+5,k+6,k+4,k+6,k+7,k+1,k+5,k+8);
    }
    this.geometry.setIndex(index);
    this.mesh.visible=false;
  }
  update(dt:number) {
    this.mesh.visible=true;
    const before=this.time;
    this.time=(this.time+dt)%5.6;
    for (let i=0;i<this.stations.length;i++) {
      const {x,y,z,dist,size,buried}=this.stations[i];
      const {lift,flash}=traceAt(this.time,dist);
      if (i%17===0 && before*5.4<dist+1.6 && this.time*5.4>=dist+1.6) {
        audio.play(i===51?'wisp_hum':'rope_creak',{pos:this.sound.set(x,y+0.12,z),volume:i===51?0.29:0.14});
      }
      for(let j=0;j<9;j++){
        const side=j<4 ? -1 : 1, row=j%4, edge=row===1||row===2;
        const u=j===8 ? -0.22 : (row<2 ? 0.215 : -0.21)*(0.74+size*0.31)+side*0.04;
        const v=j===8 ? 0 : side*size*(edge ? 0.014+lift*0.048 : 0.123);
        const a=x+u+v*0.29, b=z-u*0.29+v;
        const h=j===8 ? 0.023+flash*0.05 : edge ? (0.054+0.135*lift)*(row===2?0.37:1) : -0.032;
        this.position.setXYZ(i*9+j,a,floor(a,b)+h*size-buried,b);
        const heat=j===8 || row===1 ? flash : 0;
        const shade=size*(edge ? side===1 ? 0.84 : 0.46 : 0.19);
        this.colour.setXYZ(i*9+j,0.056*shade+3.4*heat,0.031*shade+0.96*heat,0.014*shade+0.084*heat);
      }
    }
    this.position.needsUpdate=true; this.colour.needsUpdate=true;
  }
}

export class Stillwater {
  private trace=new RootTrace();
  private footing = new Map<SkinRig,Footing>();
  readonly shore = new THREE.Group();
  private readonly impressions = {value: new THREE.Vector2(-1,0)};
  private animals: Partial<Record<Visit,SkinRig>> = {};
  constructor(scene: THREE.Scene, lamps: Lamps) {
    this.shore.name = 'stillwater:torch';
    this.shore.add(bank(this.impressions),torch(),this.trace.mesh);
    scene.add(this.shore);
    lamps.add([{x:X,y:floor(X,Z)+0.674,z:Z,color:0xff8033,intensity:4.9,dist:4,flicker:0.16,bare:true}]);
  }
  private animal(visit:Visit) {
    if (this.animals[visit]) return this.animals[visit];
    const wolf = buildBeast({...WOLF, closeCoat:true, healthy:visit==='home'},[0.18,0.158,0.13]);
    wolf.mesh.castShadow = wolf.mesh.receiveShadow = true;
    wolf.mesh.frustumCulled = false;
    this.shore.add(wolf.mesh);
    this.footing.set(wolf,new Footing(wolf));
    this.animals[visit]=wolf;
    return wolf;
  }
  private wide=new THREE.Vector3(-109,1.18,139.1);
  private passing=0;
  rest(x:number,z:number,dt=0,healed=false,tracking=false) {
    this.impressions.value.set(-1,healed ? 1 : 0);
    const distance=Math.hypot(x-X,z-Z);
    this.shore.visible = distance<58;
    if (tracking && distance<40 && !healed) this.trace.update(dt);
    else this.trace.mesh.visible=false;
    if (this.animals.tracks) this.animals.tracks.mesh.visible=false;
    if (this.animals.home) this.animals.home.mesh.visible=false;
    if (healed && distance < (this.passing>0 ? 42 : 20)) {
      // On a later walk a healthy animal still avoids this torch. Trigger
      // once on approach and let it get into the trees before retiring it.
      if(this.passing<7.8) this.pose(this.passing,'home');
      this.passing+=dt;
    } else if (dt>0) this.passing=0;
  }
  private pose(t:number,visit:Visit) {
    const wolf = this.animal(visit), b = wolf.mesh;
    const mark = wolfMark(t,visit);
    this.impressions.value.set(t,visit==='home' ? 1 : 0);
    const {x,z,yaw,look,recoil,pace,gait,air,turn} = mark;
    b.visible = true;
    // Roll with the bank. This lets a bending knee reach the downhill
    // foothold without pulling the ankle out of its sleeve of skin.
    const u=Math.sin(yaw), v=Math.cos(yaw);
    const slope = (dx:number,dz:number)=>
      Math.atan((floor(x+dx*0.38,z+dz*0.38)-floor(x-dx*0.38,z-dz*0.38))/0.76);
    const brace=visit==='home' ? recoil*(0.075+0.062*(1-air)) : 0;
    b.position.set(x, floor(x,z)-0.043-brace+pace*0.009+0.184*air,z);
    // Only the paws in contact take their angle from the shelf. Once
    // airborne, carry the weight forward through a shallow landing pitch.
    b.rotation.set(-slope(u,v)*(1-air)+air*(turn-0.43)*0.28,yaw,
      slope(v,-u)*0.32*(1-air)-air*0.09,'YXZ');
    wolf.u.uGlowAmt.value = visit==='home' ? 0 : 0.73+look*1.32;
    wolf.pose({gait,pace,time:t,state:'watch',t,dur:0,atk:'',aggro:false,hit:0,phase:0,dying:0});
    // The eye line changes while the forefeet stay planted in the mud.
    b.skeleton.getBoneByName('neck')!.rotation.y += mark.glance * .44;
    wolf.head.rotation.y += 0.43*look+air*0.38+mark.glance*.56;
    b.skeleton.getBoneByName('tail')!.rotation.y-=0.69*air;
    b.skeleton.getBoneByName('chest')!.rotation.y+=0.19*air;
    b.skeleton.getBoneByName('hips')!.rotation.y-=0.15*air;
    wolf.head.rotation.x += 0.18-0.065*look-0.30*recoil;
    const ears=b.skeleton;
    // A sniff, then either a low growl or a flinch. Keep the eyes fixed
    // for a beat after the snap of the ears, before the neck follows.
    const bell=(centre:number,width:number)=>Math.exp(-(((t-centre)/width)**2));
    const growl=visit==='tracks' ? bell(2.61,.41) : 0;
    const blink=bell(1.59,.057) + (visit==='home'?bell(2.67,.076):bell(3.36,.068));
    for (const name of ['lidl','lidr']) ears.getBoneByName(name)!.position.y = .04-.014*blink;
    wolf.head.rotation.z += .066*look-.054*recoil;
    wolf.head.rotation.x += .045*bell(1.75,.18) + .066*growl + .012*growl*Math.sin(t*29);
    ears.getBoneByName('jaw')!.rotation.x += .115*growl + .016*growl*Math.sin(17*t) + .046*air;
    ears.getBoneByName('neck')!.rotation.x -= .058*bell(2.13,.27);
    const breath = .024*bell(2.43,.4) - .02*bell(3.04,.34);
    ears.getBoneByName('chest')!.scale.set(1.+breath,1.+.6*breath,1.);
    ears.getBoneByName('tail2')!.rotation.y += .18*Math.sin(2.3*t)*look;
    const twitch=Math.sin(Math.min(1,Math.max(0,(t-1.86)/0.38))*Math.PI);
    ears.getBoneByName('earl')!.rotation.x-=0.54*twitch+recoil*0.68;
    ears.getBoneByName('earr')!.rotation.x-=0.17*twitch+recoil*0.8;
    b.updateMatrixWorld(true);
    this.footing.get(wolf)!.pose(gait,pace,air,turn,recoil);
    return x;
  }
  frame(camera:THREE.PerspectiveCamera,t:number,visit:Visit) {
    this.rest(X,Z);
    const x=this.pose(t,visit);
    const narrow = Math.min(1, camera.aspect/1.4);
    const follow = 1.8*Math.tanh((x+103)/1.8);
    const focus = -103 + 0.58*follow - 0.08;
    const push = (1-Math.cos(Math.PI*Math.min(1,t/2.96)))*0.5;
    const leave = visit==='home' ? 0 : (1-Math.cos(Math.PI*Math.min(1,Math.max(0,(t-3.1)/2))))*0.5;
    const distance = (5.41 - 1.81*push + leave*1.24)/Math.max(0.84,narrow);
    camera.position.set(focus-distance*(0.30+0.36*push-0.48*leave),1.66-0.31*push,136.5+distance*(0.93-0.17*push+0.26*leave));
    // Begin almost parallel to the wash line with a clear view across the
    // water. Settle at eye height just before the animal changes its mind.
    const wide=1-push;
    camera.position.lerp(this.wide,wide);
    const pan=visit==='home' ? THREE.MathUtils.smoothstep(t,3.04,5.6) : 0;
    camera.position.y+=0.28*pan;
    camera.lookAt(focus+2.8*pan,0.75+push*0.11+0.79*pan,136.7-follow*0.46+1.14*wide-0.86*pan);
    camera.fov = Math.max(27,Math.min(58,26/narrow));
    camera.updateProjectionMatrix();
  }
}
