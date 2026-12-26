// A shot and a takedown advance the same saved objective. The next station
// is the first unfinished segment. No consumed-prop ledger or respawn timer.
import { raySphere } from './ai/geom';
import type { Targets } from './arsenal';
import type { Vec3 } from './types';

export interface Station {
  quest: string;
  step: string;
  site: string;
  end: number;
  camp: string;
  what: 'prism' | 'knot';
  name: string;
  hint: string;
  result: string;
  side: number;
}

// The gallery is the spur beside the cart stop. The drift is on the way
// north to the nest. Doing them in this order avoids a second round trip.
export const GLIMMER: Station[] = [
  { quest:'mq5_seal', step:'glimmer', site:'shard_gallery', end:4, camp:'c_bk_glimmer_high',
    what:'prism', name:'Gallery prism', side:1,
    hint:'Shard Gallery · Shoot the open prism or hunt the swarm',
    result:'The gallery falls quiet. Follow the drift north.' },
  { quest:'mq5_seal', step:'glimmer', site:'glimmer_drift', end:8, camp:'c_bk_glimmer',
    what:'prism', name:'Drift prism', side:-1,
    hint:'Glimmer Drift · Shoot the open prism or hunt the swarm',
    result:'The last echo fades. Scrape marks lead uphill.' },
];
export const WARD: Station[] = ['ward_east','ward_bridge','ward_west','ward_end'].map((site,i) => ({
  quest:'mq7_silverbough', step:'wardpost', site, end:2*(i+1),
  camp:i < 2 ? 'c_sb_watch' : 'c_sb_wardpost', what:'knot', side:i%2 ? -1 : 1,
  name:['East tie','Near tie','Far tie','West tie'][i],
  hint:'Ward Bridge · Shoot the swinging knot or clear the guards',
  result:['One line snaps. Watch the opposite rail.', 'Halfway. Two knots on the far span.',
    'Last tie, by the west end.', 'The ward holds. Sorrel is beyond the bridge.'][i],
}));

export function stationAt(quest:string, step:string, have:number): Station | undefined {
  const sites = quest === 'mq5_seal' ? GLIMMER : quest === 'mq7_silverbough' ? WARD : undefined;
  if (sites && sites[0].step === step) for (const s of sites) if (s.end > have) return s;
}

// An opening broad enough for two thumb corrections or a full bow draw.
// The visible jaws, the moving centre and the shot all use this sample.
export function prismLift(seconds:number): number {
  return Math.min(1, Math.max(0, 0.65 - Math.cos(seconds * Math.PI / 2) * 1.45));
}

export interface PassageTarget {
  centre: Vec3;
  radius: number;
  hit(): void;
}

// Restrict the shot to the interval already cleared by walls and enemies.
// This adapter only sits on the hunter's arsenal. AI fire, splash, grazes
// and a look through the sights cannot spend an objective.
export function withPassageTargets(base:Targets, active:()=>PassageTarget|null): Targets {
  const aim = {x:0, y:0, z:0, r:0};
  const seen = new WeakSet<PassageTarget>();
  return {
    ...base,
    raycast(ox,oy,oz,dx,dy,dz,max,r=0) {
      const hit = base.raycast(ox,oy,oz,dx,dy,dz,max,r);
      const target = active();
      if (!target) return hit;
      const c = target.centre;
      const t = raySphere(ox,oy,oz,dx,dy,dz,c.x,c.y,c.z,target.radius+r);
      if (t<0 || t>max || (hit && hit.dist<=t)) return hit;
      seen.add(target);
      return {enemy:target, part:'weak', dist:t, point:{x:ox+dx*t, y:oy+dy*t, z:oz+dz*t}};
    },
    damage(enemy,...args) {
      if (seen.has(enemy as PassageTarget)) {
        const target=active();
        if (target && target===enemy) target.hit();
        return false;
      }
      return base.damage(enemy,...args);
    },
    aimTargets() {
      const list=base.aimTargets?.() ?? [];
      const target=active();
      if (!target) return list;
      Object.assign(aim,target.centre);
      aim.r=target.radius;
      return [...list, aim];
    },
  };
}
