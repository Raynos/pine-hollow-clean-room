import * as THREE from 'three';
import { canopyAt, shared } from '../core/gfx';
import { mulberry32 } from '../core/noise';
import { Terrain } from './terrain';
import { waterLevel } from './layout';
import { noGrowth } from './plan';

// A five-by-five neighbourhood of persistent four-metre squares. Regenerate
// only when the eye crosses a square. The random stream is local to the
// square, so turning, walking and backing up never reset a falling droplet.
export class Throughfall {
  readonly points: THREE.Points<THREE.BufferGeometry,THREE.ShaderMaterial>;
  private ix = Infinity; private iz = Infinity;
  private count: number;
  constructor(phone: boolean) {
    this.count = phone ? 7 : 13;
    const n = 25*this.count*4;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(n*3),3));
    geo.setAttribute('drop',new THREE.BufferAttribute(new Float32Array(n*4),4));
    const mat = new THREE.ShaderMaterial({
      transparent:true, depthWrite:false,
      uniforms:{ time:shared.uTime, amt:{value:0}, pixels:{value:1} },
      vertexShader:`
        uniform float time, amt, pixels;
        attribute vec4 drop;
        varying float strength, elongation;
        void main(){
          float period = 2.7 + 3.5*drop.x;
          float cycle = (time + drop.y*6.5)/period;
          float t = (fract(cycle)-.81)*period;
          vec3 w = position;
          float reach = distance(cameraPosition,position);
          float a = 1.-smoothstep(5.,7.95,reach);
          a *= 1.-smoothstep(amt*.95, amt*.95+.14, fract(drop.z + floor(cycle)*.618));
          float size;
          if(drop.w < .5){
            float fall = .78 + drop.x*.19;
            float age = max(0.,t+fall);
            w.y += 4.905*(fall*fall-age*age);
            w.xz += vec2(.06,.026)*t;
            a *= smoothstep(0.,.25,age)*step(t,0.);
            size = .016;
            elongation = mix(1.,3.5,age);
          }else{
            float angle = drop.z*6.28 + 2.094*drop.w;
            float v = .57 + .49*fract(drop.x*7.+drop.w*.36);
            w.y += .009 + t*(v - 4.905*t);
            w.xz += .52*vec2(cos(angle),sin(angle))*t;
            a *= step(0.,t)*(1.-smoothstep(.045, v*.202, t));
            size = .005;
            elongation = 1.;
          }
          vec4 eye = viewMatrix*vec4(w,1.);
          float d = -eye.z;
          strength = a*smoothstep(.65,1.8,d)*min(1.,amt*4.);
          gl_PointSize = clamp(size*pixels/max(d,.6),1.25,10.);
          gl_Position = projectionMatrix*eye;
        }`,
      fragmentShader:`
        varying float strength, elongation;
        void main(){
          vec2 p = (gl_PointCoord-.5)*vec2(elongation,1.);
          float a = (1.-smoothstep(.07,.5,length(p)))*strength;
          gl_FragColor = vec4(.99,1.09,1.16,a*.66);
        }`
    });
    this.points = new THREE.Points(geo,mat);
    this.points.name = 'Needle drip';
    this.points.frustumCulled=false;
    this.points.renderOrder=6;
    this.points.visible=false;
  }
  update(eye: THREE.Vector3, pixels:number, amount:number) {
    const p = this.points;
    p.visible=amount>.022;
    if(!p.visible) return;
    p.material.uniforms.amt.value=amount;
    p.material.uniforms.pixels.value=pixels;
    const x0=Math.floor(eye.x/4), z0=Math.floor(eye.z/4);
    if(x0===this.ix && z0===this.iz) return;
    this.ix=x0; this.iz=z0;
    const {position,drop}=p.geometry.attributes;
    let n=0;
    for(let j=z0-2;j<=z0+2;j++) for(let i=x0-2;i<=x0+2;i++){
      const rng=mulberry32(Math.imul(i,73856093)^Math.imul(j,19349663)^194735);
      for(let k=0;k<this.count;k++){
        const x=(i+rng())*4,z=(j+rng())*4;
        const a=rng(),b=rng(),c=rng(),shade=rng();
        if(shade<canopyAt(x,z)||noGrowth(x,z,.25))continue;
        const y=Terrain.heightAt(x,z);
        if(y<waterLevel(x,z))continue;
        for(let s=0;s<4;s++){
          position.setXYZ(n,x,y,z);
          drop.setXYZW(n++,a,b,c,s);
        }
      }
    }
    position.needsUpdate=drop.needsUpdate=true;
    p.geometry.setDrawRange(0,n);
  }
}

// The tread is conformed to the rendered triangles. Dark mud settles from
// toe to heel, then absorbs the edges of the print. No projected decal on
// a wall, a floor above the terrain, or the surface of a pond.
export class BootTrail {
  private static readonly limit=24;
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>;
  private next=0;
  private last=-100;
  constructor() {
    const n=BootTrail.limit*15;
    const pos=new THREE.BufferAttribute(new Float32Array(n*3),3);
    const mark=new THREE.BufferAttribute(new Float32Array(n*4),4);
    const g=new THREE.BufferGeometry(), index:number[]=[];
    for(let k=0;k<n;k+=15) for(let y=0;y<4;y++)for(let x=0;x<2;x++){
      const i=k+y*3+x;index.push(i,i+3,i+1,i+3,i+4,i+1);
    }
    g.setAttribute('position',pos); g.setAttribute('mark',mark);g.setIndex(index);
    const m=new THREE.ShaderMaterial({
      uniforms:{ time:shared.uTime },transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      side:THREE.DoubleSide,forceSinglePass:true,
      vertexShader:`
        attribute vec4 mark; varying vec4 stamp; uniform float time;
        void main(){
          stamp=vec4(mark.xy,time-mark.z,mark.w);
          gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec4 stamp;
        void main(){
          vec2 p=stamp.xy;
          float toe=length((p-vec2(-.04,.36))*vec2(1.27,1.77))-.98;
          float heel=length((p-vec2(.1,-.56))*vec2(1.55,2.95))-.96;
          float edge=min(toe,heel)+.045*sin(23.*p.y+7.*p.x);
          float damp=1.-smoothstep(6.,23.,stamp.z);
          float tread=1.-.24*smoothstep(.1,.8,cos(29.*p.y+2.8*abs(p.x)));
          float ink=(1.-smoothstep(-.27,.06,edge))*stamp.w*damp*tread;
          gl_FragColor=vec4(.034,.020,.009,ink);
        }`
    });
    this.mesh=new THREE.Mesh(g,m);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1;this.mesh.visible=false;
    this.mesh.name='Boot tread';
  }
  stamp(x:number,y:number,z:number,yaw:number) {
    const s=Math.sin(yaw), c=Math.cos(yaw);
    const hand=this.next%2?-1:1;
    x+=hand*.114*c; z-=hand*.114*s;
    const ground=Terrain.heightAt(x,z);
    if(Math.abs(y-ground)>.2 || ground<=waterLevel(x,z)||noGrowth(x,z,.1))return;
    const g=this.mesh.geometry, {position,mark}=g.attributes;
    this.last=shared.uTime.value;
    for(let j=0;j<5;j++)for(let i=0;i<3;i++){
      const u=i-1,v=(j-2)*.5, side=hand*u*.084, along=v*.173;
      const a=x+c*side-s*along, b=z-s*side-c*along, k=this.next*15+j*3+i;
      position.setXYZ(k,a,Terrain.heightAt(a,b)+.008,b);
      mark.setXYZW(k,u,v,this.last,.14+.52*shared.uSoil.value);
    }
    position.needsUpdate=mark.needsUpdate=true;
    this.next=(this.next+1)%BootTrail.limit;
  }
  update(active:boolean){this.mesh.visible=active && shared.uTime.value-this.last<23;}
}
