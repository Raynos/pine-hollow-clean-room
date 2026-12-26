import type { Enemy } from './types';
import type { Vec3 } from '../types';

export type Feature = 'bell' | 'piston' | 'plate' | 'lantern' | 'pinion';
export const counters: Record<string, {feature:Feature; hint:string; result:string; time:number; recovery:number}> = {
  bs_chief: {feature:'bell', hint:'Ring the bell as Vane takes aim', result:'The bell spoils his aim', time:1.75, recovery:7},
  bs_engine: {feature:'piston', hint:'Shoot the rising brass piston', result:'Backpressure stalls the drive', time:2.3, recovery:8},
  bs_ashmantle: {feature:'plate', hint:'Bait the rush onto the blue stone, then dodge', result:'The basalt cracks under Ashmantle', time:3.1, recovery:7},
  bs_tarnmother: {feature:'lantern', hint:'Break the lantern over her reflection', result:'Light drives her out of the dark', time:2.6, recovery:11},
  bs_stormcrest: {feature:'pinion', hint:'Clip the white feather before the dive', result:'A broken flight feather grounds her', time:2.1, recovery:7},
};

export interface Counter {
  centre: Vec3;
  radius: number;
  open: boolean;
  next: number;
  hits: number;
  struck: number;
}
export function freshCounter(): Counter {
  return {centre:{x:0,y:0,z:0}, radius:0, open:false, next:0, hits:0, struck:-99};
}

export function canCounter(feature:Feature, e:Pick<Enemy,'state'|'attack'>) {
  const wind = e.state==='windup', strike = e.state==='attack';
  switch(feature) {
    case 'bell': return wind && (e.attack?.id==='vane_shot' || e.attack?.id==='vane_fan');
    case 'piston': return wind || strike && e.attack?.id==='eng_cutter';
    case 'lantern': return (wind || strike) && e.attack?.kind!=='melee';
    case 'pinion': return wind && e.attack?.kind==='dive';
    case 'plate': return strike && e.attack?.kind==='charge';
  }
}
