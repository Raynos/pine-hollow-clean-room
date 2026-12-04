// Read the actual index, position and morph attributes presented to WebGL.
import {pathToFileURL} from 'node:url';
import {load,unload} from '../tests/load.mjs';
import {stubDom} from './canvas-stub.mjs';

export async function survey(){
  stubDom();
  const {Terrain,LOD_CH,LOD_NEAR,LOD_FAR}=await load('/src/world/terrain.ts');
  const {GRID_HALF:half}=await load('/src/world/layout.ts');
  const {CHARACTER}=await load('/src/core/physics.ts');
  const mesh=new Terrain().group.getObjectByName('terrain'),g=mesh.geometry;
  const pos=g.getAttribute('position'),morph=g.getAttribute('aMorphY'),indices=g.index;
  const step=Terrain.STEP,span=LOD_CH*step,width=2*half/span;
  const distances=[100,140,200,300],rows=distances.map(distance=>({distance,count:0,before:[0,0],after:[0,0],seamBefore:[0,0],seamAfter:[0,0]}));
  function drawn(x,z,cx,cz){
    const i=Math.floor((x+half)/span),j=Math.floor((z+half)/span);
    const left=i*span-half,top=j*span-half;
    const gap=Math.hypot(Math.max(left-cx,0,cx-left-span),Math.max(top-cz,0,cz-top-span));
    const far=gap>=LOD_FAR,size=far?2*step:step,n=span/size;
    const range=mesh.getGeometryRangeAt(j*width+i+(far?width*width:0));
    const ix=Math.floor((x-left)/size),iz=Math.floor((z-top)/size);
    const u=(x-left)/size-ix,v=(z-top)/size-iz;
    const first=u+v<=1,group=range.indexStart+(iz*n+ix)*6+(first?0:3);
    const weights=first?[1-u-v,v,u]:[1-v,1-u,u+v-1];
    return weights.reduce((sum,w,k)=>{
      const id=indices.getX(group+k);
      const t=Math.min(1,Math.max(0,(Math.hypot(pos.getX(id)-cx,pos.getZ(id)-cz)-LOD_NEAR)/(LOD_FAR-LOD_NEAR)));
      return sum+w*(pos.getY(id)+(morph.getX(id)-pos.getY(id))*t);
    },0);
  }
  const h=Terrain.heightAt,slope=Math.tan(CHARACTER.maxSlope);
  for(let z=-250;z<=250;z+=step)for(let x=-250;x<=250;x+=step){
    if((x+half)%span && (z+half)%span)continue;
    const y=h(x,z);
    if(![-step,step].every(a=>[-step,step].every(b=>Math.hypot((h(x+a,z)-y)/step,(h(x,z+b)-y)/step)<=slope)))continue;
    for(const row of rows)for(const offset of [0,.37,1.33]){
      const px=x+offset,pz=z+offset*.87;
      const angle=(x*.39+z*.17),cx=px+Math.cos(angle)*row.distance,cz=pz+Math.sin(angle)*row.distance;
      const fy=h(px,pz),dy=fy-drawn(px,pz,cx,cz);
      const corrected=dy+Terrain.footOffset(px,fy,pz,cx,cz);
      row.count++;
      const readings=[[row.before,dy],[row.after,corrected]];
      if(offset===0)readings.push([row.seamBefore,dy],[row.seamAfter,corrected]);
      for(const [pair,value] of readings){
        pair[0]=Math.min(pair[0],value);pair[1]=Math.max(pair[1],value);
      }
    }
  }
  return rows;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{console.log(JSON.stringify(await survey(),null,2));}finally{await unload();}
}
