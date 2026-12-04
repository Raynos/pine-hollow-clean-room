/** Seconds over and under budget are counted separately so one delayed
 * callback cannot lower quality, and a good run recovers in under two seconds. */
export class Resolution {
  private good=0;
  private slow=0;
  sample(dt:number,scale:number,phone:boolean):number{
    if(dt<=0)return scale;
    if(dt<=.0195){
      this.slow=0;this.good+=dt;
      if(this.good>=.35){this.good=0;return Math.min(1,Math.max(phone?.55:.75,scale+.13));}
    }else{
      this.good=0;this.slow+=dt;
      if(this.slow>=1.25){this.slow=0;return Math.max(phone?.55:.75,scale-.08);}
    }
    return scale;
  }
}
