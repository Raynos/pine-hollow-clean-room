// Fixed shifts on authored roads. Only the saved play clock and the Thane's
// quest step are needed to find the same people again after Continue.
import { PATHS, resample } from '../../world/layout';
import { pointAlong, polyLength, type P2 } from '../../ui/route';

interface Member { name: string; level: number; look: string }
type CrewId = 'trail' | 'hart' | 'relief';
type Stage = 'meet' | 'out' | 'work' | 'back' | 'home';
export interface Crew {
  id: CrewId; name: string; color: number; people: [Member, Member];
  start: string; task: string; road: P2[]; hall?: P2[];
  offset: number; meet: number; job: number; rest: number;
  talk: Record<'out' | 'work' | 'home', [string, string]>;
}
export interface Shift {
  stage: Stage; age: number; round: number;
  x: number; z: number; yaw: number; speed: number; mines: boolean;
}
const trail = (id: string): P2[] => resample(PATHS.find(p => p.id === id)!.pts, 1.6).map(p => [p[0], p[1]]);
// Leave the lodge's stablemaster and her talk radius clear.
const lodge = trail('lodge').filter(p => p[0] >= -39).reverse();
const north = trail('north').filter(p => p[1] > -193 && p[1] < -153);

export const CREWS: Crew[] = [
  {
    id: 'trail', name: 'Trail crew', color: 0x985722,
    people: [{ name: 'Nessa Crow', level: 2, look: 'wren' }, { name: 'Dell Firth', level: 4, look: 'hesk' }],
    start: 'Hollow Lodge', task: 'South Track bend',
    road: [...lodge.slice(0,-2), [-3,136], [-2,137], [-1.5,138.5], [1.1,146]],
    offset: 0, meet: 62, job: 28, rest: 158,
    talk: {
      out: ['Pine down at the South Track bend. I say we take the whole limb.', 'Just the fork. Leave the rest for a cart stop.'],
      work: ['Mind the chips. Dell takes the thick end.', 'Hear that hollow knock? Two cuts should do it.'],
      home: ['The bend is clear. We left a length for a wheel chock.', 'Ask Nessa how much of that pine she meant to carry home.'],
    },
  },
  {
    id: 'hart', name: 'Hart trackers', color: 0x56314a,
    people: [{ name: 'Iona Penn', level: 12, look: 'edda' }, { name: 'Tobin Vale', level: 15, look: 'mattias' }],
    start: 'Greywood fork', task: 'Amber Hart trail', road: north,
    offset: 18, meet: 43, job: 48, rest: 87,
    talk: {
      out: ['Look for a split hoof on the north road, just shy of Elk Meadow.', 'I’d wait at the fork. A hart doubles back on its own trail.'],
      work: ['See where the hoof opens? He put his weight on the left.', 'Could be any stag. Let me see the stride.'],
      home: ['Cloven prints at the meadow turn. We left them for you.', 'The marks are there. I want a look at the antlers before I call him.'],
    },
  },
  {
    id: 'relief', name: 'Pine Carriers', color: 0x325361,
    people: [{ name: 'Leta Vale', level: 7, look: 'ysolde' }, { name: 'Berin Moss', level: 9, look: 'corin' }],
    start: 'Alder Watermill', task: 'Gate Hall stores',
    road: [[129,15], [130,12], [128,7], [125,4], [115,1], [101,-2], [99,-3], [98.7,-5],
      ...trail('gate').filter(p => p[1] < -7), [120,-108], [121.4,-110.8]],
    hall: [[112,-124.5], [112,-118], [112,-87], [114,-84], [116,-83]],
    offset: 0, meet: 49, job: 34, rest: 89,
    talk: {
      out: ['Meal for the Gate Hall. Berin wants to wait for a cart.', 'Those steps are no place for a cart. I said we needed a mule.'],
      work: ['Set the sacks inside the bronze line. The floor is dry there.', 'Off the ground, Leta. We can spare a board.'],
      home: ['We put the meal under cover in the Gate Hall.', 'All that way and the mouse in my pack rode for free.'],
    },
  },
];

const pace = 1.64;
function timetable(c: Crew) {
  const surface = polyLength(c.road), total = surface + (c.hall ? polyLength(c.hall) : 0);
  const work = c.meet + total / pace, back = work + c.job, home = back + total / pace;
  return { surface, total, work, back, home, duration: home + c.rest };
}
const shifts = new Map(CREWS.map(c => [c.id, timetable(c)]));
export function shiftDuration(crew: Crew): number { return shifts.get(crew.id)!.duration; }

/** One route for the pair, with a lane on each side of its centreline.
 *  The only discontinuity is crossing the two sides of Brakkenhold's door. */
export function shiftAt(crew: Crew, time: number): Shift {
  const { surface, total, work, back, home, duration } = shifts.get(crew.id)!;
  // A browser's first animation timestamp can precede the startup clock.
  time = Math.max(0,time);
  const round = Math.floor((time + crew.offset) / duration);
  let age = time + crew.offset - round * duration;
  let stage: Stage = 'meet', distance = 0, speed = 0;
  if (age >= home) { stage = 'home'; age -= home; }
  else if (age >= back) { stage = 'back'; age -= back; distance = total - age * pace; speed = pace; }
  else if (age >= work) { stage = 'work'; age -= work; distance = total; }
  else if (age >= crew.meet) { stage = 'out'; age -= crew.meet; distance = age * pace; speed = pace; }
  const mines = distance > surface, pts = mines ? crew.hall! : crew.road;
  if (mines) distance -= surface;
  const [x,z] = pointAlong(pts, distance);
  const [ax,az] = pointAlong(pts, distance - 1.4), [bx,bz] = pointAlong(pts, distance + 1.4);
  return { stage, age, round, x, z, yaw: Math.atan2(bx-ax,bz-az), speed, mines };
}

export function memberAt(s: Shift, i: number): P2 {
  const side = i ? 0.56 : -0.56;
  return [s.x + side * Math.cos(s.yaw), s.z - side * Math.sin(s.yaw)];
}

export function report(crew: Crew, shift: Shift, i: number, losses: ReadonlySet<string>): string {
  if (crew.id === 'trail' && losses.has('hp_road_cart')) {
    return i ? 'The carter turned back. I’m keeping the bend clear for the next run.' : 'No cart came through. Check back at the lodge.';
  }
  if (crew.id === 'relief' && losses.has('hp_mill_shutters')) {
    return i ? 'There’s no flour left. We’re carrying the last of the oats.' : 'The race got into the flour. Oats will have to do.';
  }
  if (crew.id === 'trail' && shift.round > 0) {
    return i ? 'We split the pine on the South Track. Keeping an eye on the cut ends.' : 'The bend is open. Dell wants to take the rest for kindling.';
  }
  return crew.talk[shift.stage === 'work' ? 'work' : shift.stage === 'home' || shift.stage === 'back' ? 'home' : 'out'][i];
}
