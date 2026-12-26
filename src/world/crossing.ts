import * as THREE from 'three';
import { audio } from '../audio/audio';
import { TRAIL, Family, type Deer, type Approach } from '../game/crossing';
import { STAG, buildBeast } from './beasts';
import { V, type SkinRig, type RigBuilder, type RGB } from './rigs';
import { Terrain } from './terrain';

const {sin,cos,PI}=Math;
const {clamp,smoothstep,lerp}=THREE.MathUtils;
const ground=Terrain.heightAt;

// The calving coat has rows of broken spots down the flank. They sit in
// skin coordinates so the shapes turn with the hips, even in the flight phase.
function coat(mesh:THREE.SkinnedMesh,young:boolean){
  const mat=mesh.material as THREE.MeshStandardMaterial;
  const base=mat.onBeforeCompile.bind(mat), key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-deer-'+Number(young);
  mat.onBeforeCompile=(sh,renderer)=>{
    base(sh,renderer);
    sh.fragmentShader=sh.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */ `
    {
      float dapple=phN(vRest*vec3(24.,32.,9.));
      float rump=smoothstep(.53,.65,-vRest.z + .048*dapple)*smoothstep(.76,.94,vRest.y)*(1.-smoothstep(1.1,1.19,vRest.y));
      float bib=smoothstep(.6,.75,vRest.z)*smoothstep(1.06,1.44,vRest.y)*(1.-smoothstep(1.35,1.51,vRest.y));
      float ivory=clamp(rump+.45*bib,0.,1.);
      ${young ? `
      float flank=smoothstep(.08,.17,abs(vRest.x))*(1.-smoothstep(.33,.52,vRest.z));
      vec2 cell=vec2(vRest.z*9.2,(vRest.y+.065*vRest.z-.038*sin(11.*vRest.z))*10.15);
      cell.x+=.5*floor(cell.y);
      float seed=phH(vec3(floor(cell),.75));
      float h=length((fract(cell)-vec2(.3+.39*seed,.51+.24*sin(seed*34.)))*vec2(.81,1.));
      float spot=1.-smoothstep(.08+.12*seed,.21+.13*seed,h+.17*(.5-dapple));
      ivory+=flank*spot*smoothstep(.87,1.,vRest.y)*smoothstep(.13,.39,seed)*.94;
      `:''}
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.83,.58)*(.58+.48*dapple),min(1.,ivory));
    }
    #include <roughnessmap_fragment>`);
  };
}

// A cup can catch the light edge on. A thin pale rim curves
// round the dark lining and breaks the outline at the base of each ear.
function mask(r:RigBuilder,s:number,ear:string){
  const shell:RGB=[.22,.083,.036],rim:RGB=[.84,.68,.47],lining:RGB=[.15,.066,.038];
  const growth=[-.09,.15,.44,.72,.91,1], widths=[.024,.045,.055,.042,.022,.002];
  const pinna=(i:number,u:number,v:number)=>{
    const t=growth[i],w=widths[i];
    return V(s*(.07+.123*t+u*w*.8),1.652+.173*t-w*u*.56,.85-.03*t+w*(v-.12*u));
  };
  for(let i=0;i<5;i++)for(const side of [-1,1]){
    const p=(k:number,u:number,v:number):[THREE.Vector3,string]=>[pinna(i+k,u*side,v),ear];
    r.panel([p(0,0,-.31),p(0,1,.34),p(1,0,-.31),p(1,1,.34)],shell);
    r.panel([p(0,.79,.35),p(0,1,.34),p(1,.79,.35),p(1,1,.34)],rim);
    r.panel([p(0,.79,.35),p(0,0,-.09),p(1,.79,.35),p(1,0,-.09)],lining);
  }
  // Narrow lid, pale orbital ring, dark tear duct, and a catchlight.
  const spot=(x:number,y:number,z:number,w:number,c:RGB)=>{
    r.blob('head',V(s*(x-.003),y,z-.002),V(s*x,y,z),[[0,w],[1,w*.89]],{seg:6,c});
  };
  const lid='brow'+ear;
  r.bone(lid,'head',s*.076,1.64,.955);
  r.blob(lid,V(.078*s,1.634,.921),V(.057*s,1.625,.986),
    [[0,.002],[.4,.0085],[1,.002]],{seg:7,c:[.15,.058,.018]});
  r.blob('head',V(.079*s,1.597,.921),V(.065*s,1.594,1.004),
    [[0,.005],[.45,.012],[1,.002]],{seg:6,c:rim});
  spot(.101,1.624,.962,.0036,[2.4,2.3,2.24]);
  spot(.073,1.606,.989,.008,[.04,.019,.007]);
  spot(.028,1.507,1.237,.005,[.007,.003,.002]);
}

function stag(young:boolean){
  const r=buildBeast({
    ...STAG,antlers:undefined,healthy:true,earDetail:mask,
    eyeR:young ? .021 : .018, ears:{...STAG.ears,h:.17,w:.113,out:.65},
    front:{...STAG.front,x:.098,r:[.065,.05,.031,.025]},
    rear:{...STAG.rear,x:.091,r:[.117,.068,.033,.024]},
    fur:{body:0,ruff:0,ridge:0,tail:0},
    coat:{...STAG.coat,back:.56,under:.73,pale:[.85,.73,.58],legs:-.38},
  }, young?[.64,.253,.065]:[.46,.198,.071]);
  r.mesh.name=young?'South Track · calf':'South Track · doe';
  r.u.uSleek.value=.62;
  r.mesh.receiveShadow=true;
  r.u.uGlowAmt.value=0;
  // A short bridge on a young face and a cream muzzle. The dark nose
  // stays on the end of the bridge, together with the jaw and nostrils.
  const a=r.mesh.geometry.attributes;
  for(let i=0;i<a.position.count;i++){
    const z=a.position.getZ(i), y=a.position.getY(i);
    if(z>.99){
      const bridge=.99+(z-.99)*(young ? .47 : .74);
      a.position.setZ(i,bridge);a.aRest.setZ(i,bridge);
      if(a.color.getX(i)>.16 && z>1.07 && y<1.54){
        const v=smoothstep(z,1.07,1.22);
        a.color.setXYZ(i,lerp(a.color.getX(i),.76,v),lerp(a.color.getY(i),.57,v),lerp(a.color.getZ(i),.37,v));
      }
    }
    if(z<.52 && y>.63 && y<1.19){
      const bone=r.mesh.skeleton.bones[a.skinIndex.getX(i)].name;
      if(!/^[rf][lr][01]$/.test(bone))continue;
      const cream=1-smoothstep(y,.7,1),rise=smoothstep(y,.63,.87);
      a.color.setXYZ(i,lerp(a.color.getX(i),.46+.27*cream,rise),
        lerp(a.color.getY(i),.20+.35*cream,rise),lerp(a.color.getZ(i),.071+.31*cream,rise));
    }
  }
  coat(r.mesh,young);
  return r;
}

function hooves(r:SkinRig){
  return ['fl','fr','rl','rr'].map((name,i)=>{
    const leg=i<2?STAG.front:STAG.rear;
    const low=r.mesh.skeleton.getBoneByName(name+'2')!;
    const knee=low.parent!, hip=knee.parent!;
    const tip=new THREE.Vector3(0,-leg.low[0],leg.foot[1]-leg.low[1]+.014);
    const angle=(v:THREE.Vector3)=>Math.atan2(v.z,-v.y);
    return {hip,knee,low,tip, fore:i<2,
      a:knee.position.length(),b:low.position.length(),c:tip.length(),
      a0:angle(knee.position),b0:angle(low.position),c0:angle(tip),
      sole:new THREE.Vector3(),stroke:0, planted:false, anchor:0, correction:0,
      restZ:leg.foot[1]+.014};
  });
}

// A short range pool of contact shade. The ground varies enough here to put
// a simple horizontal decal several centimetres clear of the downhill hooves.
function shade(){
  const g=new THREE.BufferGeometry(),indices:number[]=[];
  for(let k=0;k<5;k++)for(let j=0;j<8;j++) indices.push(k*9,k*9+j+1,k*9+(j+1)%8+1);
  g.setIndex(indices);
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(45*3),3));
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(45*4),4));
  const s=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  s.frustumCulled=false;
  return s;
}

class Roe {
  readonly rig:SkinRig;
  readonly feet:ReturnType<typeof hooves>;
  readonly shadow=shade();
  private readonly inverse=new THREE.Matrix4();
  private readonly target=new THREE.Vector3();
  private readonly loc=new THREE.Vector3();
  private readonly bone:Record<string,THREE.Bone>;
  constructor(group:THREE.Group,young:boolean) {
    this.rig=stag(young);
    this.bone=Object.fromEntries(this.rig.mesh.skeleton.bones.map(b=>[b.name,b]));
    this.feet=hooves(this.rig);
    group.add(this.rig.mesh,this.shadow);
  }
  reset() {
    for(const f of this.feet){f.stroke=0; f.planted=false;}
    this.rig.mesh.visible=this.shadow.visible=false;
  }
  private patch(k:number,centre:THREE.Vector3,size:number,opacity:number){
    const {position,color}=this.shadow.geometry.attributes;
    for(let j=0;j<=8;j++){
      const a=j*PI/4;
      const x=centre.x+(j?size*cos(a):0),z=centre.z+(j?size*sin(a)*.68:0);
      position.setXYZ(k*9+j,x,ground(x,z)+.009,z);
      color.setXYZW(k*9+j,.014,.009,.004,j?0:opacity);
    }
  }
  pose(d:Deer,age:number,alarm:boolean,fade:number){
    const {x,z,flight,turn,phase,head,size,ears,calf}=d;
    const {mesh,u}=this.rig;
    const alpha=(1-fade)*smoothstep(x,-25,-18);
    mesh.visible=this.shadow.visible=alpha>0;
    if(!mesh.visible)return;
    u.uDissolve.value=1-alpha;
    mesh.castShadow=alpha>.5;
    const run=smoothstep(d.speed,0,1.16);
    const y=ground(x,z), tilt=Math.atan((ground(x+.5,z+.036)-ground(x-.5,z-.036)));
    mesh.position.set(x,y,z);
    mesh.rotation.y=d.direction;
    mesh.scale.setScalar(size);
    const b=this.bone, g=phase*2*PI, t=age+(calf ? .67 : 0);
    // Spine compresses under the forefeet, then the back uncoils on take-off.
    // The leading forefoot lands just before phase .43. Return the torso
    // to support height before that contact, including at calf stride rates.
    const lift=flight*.115*smoothstep(-sin(g*2+.60),.49,1);
    b.root.position.y=STAG.bones.spine[0]-.113+.013*run*sin(2*g)+lift;
    b.root.rotation.x=tilt+.068*flight*cos(g);
    b.spine.scale.x=1+.016*sin(t*2.3);
    b.chest.rotation.x=-.032*flight*cos(g);
    b.hips.rotation.x=.048*flight*cos(g+.52);
    const still=(1-run)*(1-head);
    b.neck.rotation.set(.23-.235*head+.24*still+.16*flight+.032*sin(t*1.6)+.035*sin(2*g)*run,turn*.52,0);
    b.head.rotation.set(.065-.085*head+.15*still+.056*cos(2.4*t)-.06*flight+(calf?-.24:.065)*d.nuzzle,turn*.48,.071*head*sin(t*1.7));
    const shut=.023*Math.pow(Math.max(0,sin(1.61*t-.43)),194);
    b.browearr.position.y=b.browearl.position.y=.08-shut;
    b.jaw.rotation.x=still*.045*(1+sin(t*7));
    // One ear follows the hunter while the other picks up the calf behind.
    const flick=(off:number)=>Math.max(0,sin(t*2.4+off)-.905)*5.2;
    for(const s of [-1,1]){
      const ear=s===1?b.earr:b.earl;
      ear.rotation.set(-.36+.48*ears-.72*flight-flick(s*1.34),s*(.48-.42*ears)+turn*.16,s*(ears*.35-.15-.24*flick(s*.94)));
      if(s===1 && !calf)ear.rotation.x-=.42*d.nuzzle;
    }
    b.tail.rotation.set(-.18+flight*1.45+(alarm ? .18 : 0)+.09*sin(t*4.4),sin(t*2.72)*.3,0);
    mesh.updateMatrixWorld(true);

    for(const [i,f] of this.feet.entries()){
      // In stance, swing the hoof backwards at precisely the forward speed.
      // The return stroke clears the ground. Four beats turn into two pairs.
      const stopStride=calf ? 3 : 2;
      const rest=d.restored && !alarm ? smoothstep(Math.abs(phase-stopStride),.01,.37) : 1;
      const stagger=lerp([.51,.04,.27,.52+.23*smoothstep(phase,.03,.34)*rest][i],[.57,.49,.09,1][i],flight);
      const beat=phase+stagger, k=beat-Math.floor(beat);
      const duty=.616*size/d.stride;
      const swing=clamp((k-duty)/(1-duty),0,1);
      const rise=sin(swing*PI)**2;
      const stride=d.stride/size;
      const heel0=(duty*.5-k+swing*swing*(3-2*swing))*stride;
      // A stride may lengthen considerably when a rifle goes off. Save each
      // contact in world metres, and release the offset during the next lift.
      const planted=k<duty;
      if(planted && !f.planted) f.anchor=d.dist+size*heel0;
      if(planted) f.correction=(f.anchor-d.dist)/size-heel0;
      const heel=heel0+f.correction*(1-swing*swing*(3-2*swing));
      const liftFoot=rise*(.152+flight*.29);
      const toe=this.loc.set(f.hip.position.x,0,f.restZ+heel).applyMatrix4(mesh.matrixWorld);
      toe.y=ground(toe.x,toe.z)+liftFoot*size-.005;
      const local=this.target.copy(toe).applyMatrix4(this.inverse.copy(f.hip.parent!.matrixWorld).invert()).sub(f.hip.position);
      // A three-link solve in the sagittal plane. A lifting front carpus
      // bends back and the hock on the hind leg bends in the other direction.
      const roll=.57*Math.atan2(local.z,-local.y)+f.c0*.67+(f.fore?-1:1)*liftFoot*1.78;
      const forward=local.z-f.c*sin(roll),down=-local.y-f.c*cos(roll);
      const bend=Math.acos(clamp((down*down+forward*forward-f.a*f.a-f.b*f.b)/(2*f.a*f.b),-1,1))*(f.fore?1:-1);
      const top=Math.atan2(forward,down)-Math.atan2(f.b*sin(bend),f.a+f.b*cos(bend));
      f.hip.rotation.x=f.a0-top;
      f.knee.rotation.x=f.b0-top-bend-f.hip.rotation.x;
      f.low.rotation.x=f.c0-roll-f.hip.rotation.x-f.knee.rotation.x;
      f.low.updateWorldMatrix(true,false);
      f.sole.copy(f.tip).applyMatrix4(f.low.matrixWorld);
      f.planted=planted;
      const contact=Math.floor(beat);
      if(contact>f.stroke && d.speed>.42 && alpha>.8){
        audio.play(flight>.4?'hoof_gallop_ground':'hoof_walk_ground',{pos:f.sole,volume:calf ? .13 : .22,pitch:(calf ? 1.56 : 1.31)+(i%2)*.09});
      }
      f.stroke=contact;
      this.patch(i,f.sole,.136*size,alpha*.97*(1-smoothstep(liftFoot,0,.16)));
    }
    this.patch(4,mesh.position,size*.76,alpha*(.38-lift*.82));
    this.shadow.geometry.attributes.position.needsUpdate=this.shadow.geometry.attributes.color.needsUpdate=true;
  }
}

export class Crossing {
  readonly group=new THREE.Group();
  private doe?:Roe;
  private calf?:Roe;
  family?:Family;
  constructor(scene:THREE.Scene) {
    this.group.name='South Track · family crossing';
    this.group.visible=false;
    scene.add(this.group);
  }
  update(dt:number,input:Approach & {camera:THREE.Camera}){
    const distance=Math.hypot(input.feet.x-TRAIL.x,input.feet.z-TRAIL.z);
    if(!input.forest || distance>60){
      this.group.visible=false;
      this.family=undefined;
      return;
    }
    if(input.paused)return;
    if(!this.family || this.family.restored!==input.restored){
      if(distance>=53)return;
      this.family=new Family(input.restored);
      this.doe??=new Roe(this.group,false);
      this.calf??=new Roe(this.group,true);
      this.doe.reset();this.calf.reset();
    }
    const f=this.family,was=f.beat;
    f.update(dt,input);
    this.group.visible=f.beat!=='gone' && distance<53;
    if(!this.group.visible)return;
    const fade=smoothstep(distance,35,53);
    this.doe!.pose(f.doe,f.age,f.beat==='bolt',fade);
    this.calf!.pose(f.calf,f.age,f.beat==='bolt',fade);
    if(f.beat==='bolt' && was!=='bolt'){
      audio.play('horse_breath',{pos:this.doe!.rig.mesh.position,volume:.28,pitch:1.56});
    }
  }
}
