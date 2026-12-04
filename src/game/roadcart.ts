import { PATHS } from '../world/layout';
const trail=PATHS.find(p=>p.id==='lodge')!.pts.slice().reverse();
export const cartRoadLength=trail.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-trail[i][0],b[1]-trail[i][1]),0);
export function cartPoint(metres:number,out:{x:number;z:number}):void{
  for(let i=1;i<trail.length;i++){
    const a=trail[i-1],b=trail[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    if(metres<=len||i===trail.length-1){
      const f=Math.min(1,Math.max(0,metres/len));out.x=a[0]+dx*f;out.z=a[1]+dz*f;return;
    }
    metres-=len;
  }
}
