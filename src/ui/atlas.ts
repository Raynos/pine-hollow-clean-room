// The atlas: what the minimap and the full map share. The four realm layers and their painted
// sheets, the doors and rides that join them, the fog of discovery per layer, and the route to the
// tracked quest (src/ui/route.ts over the forest roads). No drawing here; see mapview.ts.
import type { Realm, Vec3 } from '../game/types';
import { PATHS, crossings, groundHeight, poi, resample, riverDistance, waterLevel, WORLD_HALF } from '../world/layout';
import { buildGraph, findRoute, pointAlong, polyLength, type P2, type Route } from './route';
import { doorOf, footprints, roomAt, toLocal, toWorld, type Footprint } from '../world/plan';
import { FogGrid } from './fog';
import { realmAt } from '../game/director';

// ------------------------------------------------------------------------------------------------
// Layers
export interface MapBounds { minX: number; minZ: number; maxX: number; maxZ: number }
/** `project` turns a world point into the layer's own x/z (for a map that is not a plan view, e.g. a cut-away elevation). */
/** `plain`: the sheet without its place names, which the minimap draws instead (its names pile up there). */
export interface MapLayer { canvas: () => HTMLCanvasElement; bounds: MapBounds; project?: (x: number, y: number, z: number) => [number, number]; plain?: () => HTMLCanvasElement }
export const LAYERS = new Map<Realm, MapLayer>();
let version = 0;
export const layerVersion = (): number => version;
/** Add (or replace) the painted map for a realm. `bounds` are world x/z covered by the canvas (north = -z up). */
export function registerMapLayer(realm: Realm, canvas: () => HTMLCanvasElement, bounds: MapBounds, project?: MapLayer['project'], plain?: MapLayer['plain']): void {
  // The painted chart stays the same until this realm is registered again.
  let painted: HTMLCanvasElement | undefined, bare: HTMLCanvasElement | undefined;
  LAYERS.set(realm, { canvas: () => painted ??= canvas(), bounds, project, plain: plain && (() => bare ??= plain()) }); version++;
}
/** A world point in a layer's own coordinates. */
export function layerXY(realm: Realm, x: number, y: number, z: number): [number, number] {
  const p = LAYERS.get(realm)?.project; return p ? p(x, y, z) : [x, z];
}
/** Metres of the world per unit of a layer (1 for plan views; an elevation drawn smaller is more). */
export function layerMetres(realm: Realm): number {
  const p = LAYERS.get(realm)?.project; if (!p) return 1;
  const a = p(0, 60, 0), b = p(20, 60, 0); const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return d > 1e-6 ? 20 / d : 1;
}

/** Which realm (map layer) a world position (feet) belongs to: the director's rule, so the maps, the
 *  minimap and the waypoints agree with the zones (a deck beside the trunk is canopy, not heartwood). */
export function realmOf(p: Vec3): Realm { return realmAt(p.x, p.y + 1, p.z); }

// ------------------------------------------------------------------------------------------------
// Links: doors, lifts, carts, ziplines, canoe landings; drawn at both ends with where they go.
export type LinkKind = 'door' | 'lift' | 'cart' | 'zip' | 'canoe' | 'sap';
export interface MapLink { id: string; kind: LinkKind; x: number; y: number; z: number; realm: Realm; /** where it leads */ to: string; toRealm: Realm; /** a one-way ride's far end */ arrive?: boolean }
export const LINKS: MapLink[] = [];
export function setLinks(list: MapLink[]): void { LINKS.length = 0; LINKS.push(...list); }

// ------------------------------------------------------------------------------------------------
// Fog of discovery: a 5 m grid per plan layer (1 unit on the heartwood's elevation), saved with the game.
const FOG = new Map<Realm, FogGrid>();
const REVEAL: Record<Realm, number> = { forest: 52, mines: 26, canopy: 40, heartwood: 16 };   // metres seen about the hunter
export function fog(realm: Realm): FogGrid | null {
  let f = FOG.get(realm);
  if (!f) { const L = LAYERS.get(realm); if (!L) return null; f = new FogGrid(L.bounds, L.project ? 1 : 5); FOG.set(realm, f); const s = saved[realm]; if (s) f.load(s); }
  return f;
}
let saved: Record<string, string> = {};
/** Apply the fog from a save (layers not yet registered read it when they are). */
export function fogLoad(s: Record<string, string>): void { saved = { ...s }; for (const [r, f] of FOG) { const v = saved[r]; if (v) f.load(v); else { f.bits.fill(0); f.version++; } } }
export function fogSave(): Record<string, string> { const o: Record<string, string> = { ...saved }; for (const [r, f] of FOG) o[r] = f.toString(); return o; }
/** Lift the fog around the hunter. True when the map changed. */
export function fogStep(p: Vec3, realm: Realm): boolean {
  const f = fog(realm); if (!f) return false;
  const [x, z] = layerXY(realm, p.x, p.y, p.z);
  return f.reveal(x, z, REVEAL[realm] / layerMetres(realm));
}
/** Seen on its own layer? (things in unseen ground stay off the map) */
export function seenAt(realm: Realm, x: number, y: number, z: number): boolean {
  const f = fog(realm); if (!f) return true; const [lx, lz] = layerXY(realm, x, y, z); return f.seen(lx, lz);
}

// ------------------------------------------------------------------------------------------------
// The route to the tracked quest's target (or to the door or ride that leads to it).
type G = ReturnType<typeof buildGraph>;
let roads: G | null = null;
/** Walking a to b: open water costs dear (the roads cross it on bridges). */
const wetCost = (ax: number, az: number, bx: number, bz: number): number => {
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, bz - az) / 3));
  for (let i = 1; i < n; i++) { const t = i / n; if (riverDistance(ax + (bx - ax) * t, az + (bz - az) * t) < -0.8) return 25; }
  return 1;
};
export function forestRoads(): G {
  return roads ??= buildGraph(PATHS.map((p) => ({ pts: resample(p.pts, 4, p.closed).map((q) => [q[0], q[1]] as P2).filter(([x, z]) => Math.abs(x) <= WORLD_HALF + 40 && Math.abs(z) <= WORLD_HALF + 40), closed: p.closed })), { snap: 2.5, join: 9 });
}

export interface Nav {
  /** the route in its layer's coordinates, or null */ route: Route | null; realm: Realm | null;
  /** where the in-world waypoint points: a road node ahead, never across water */ next: Vec3 | null;
  /** metres left along the route */ left: number;
}
export const NAV: Nav = { route: null, realm: null, next: null, left: 0 };
let bankPath: Vec3[] = [];
let lastBankAttempt: Vec3 | null = null;
type BankSolid = (x: number, y: number, z: number, radius: number) => boolean;
let bankSolid: BankSolid = () => false;
export function setBankSolid(probe: BankSolid): void { bankSolid = probe; }
let navKey = '', navT = 0, lastX = NaN, lastY = NaN, lastZ = NaN;

/** Recompute the route (cheap; call a few times a second). `target` is already the threshold when the goal is on another layer. */
export function navUpdate(pos: Vec3, target: Vec3 | null, now: number): void {
  // The Ashcloak camp road ends at its centre. Inside compass range the
  // palisade has exactly one opening (the local +Z gate in sites2.ts).
  if (target && realmOf(pos) === 'forest' && realmOf(target) === 'forest' && campApproach(pos,target)) return;
  roadUpdate(pos,target,now);
  if (NAV.realm === 'forest' && NAV.next && !bankPath.length) {
    const waypoint = buildingWaypoint(pos,NAV.next);
    if (waypoint) NAV.next = waypoint;
  }
}

const ashCamp = poi('poachers');
function campApproach(pos: Vec3, target: Vec3): boolean {
  if (Math.hypot(target.x-ashCamp.x,target.z-ashCamp.z)>13) return false;
  const dx=pos.x-ashCamp.x, dz=pos.z-ashCamp.z, radius=Math.hypot(dx,dz);
  if (radius<13 || radius>45) return false;
  const gateYaw=1.9, bearing=Math.atan2(dx,dz);
  const turn=Math.atan2(Math.sin(gateYaw-bearing),Math.cos(gateYaw-bearing));
  const point=(angle: number,r: number): P2 => [ashCamp.x+r*Math.sin(angle),ashCamp.z+r*Math.cos(angle)];
  const pts: P2[]=[[pos.x,pos.z]];
  if (Math.abs(turn)>.18) {
    const steps=Math.ceil(Math.abs(turn)/.42);
    for (let i=1;i<=steps;i++) pts.push(point(bearing+turn*i/steps,18));
  }
  pts.push(point(gateYaw,11.5),[target.x,target.z]);
  const [x,z]=pts[1],length=polyLength(pts);
  NAV.route={pts,length,road:0}; NAV.next={x,y:groundHeight(x,z),z}; NAV.left=length; NAV.realm='forest';
  navKey=''; bankPath=[]; lastBankAttempt=null;
  return true;
}

function roadUpdate(pos: Vec3, target: Vec3 | null, now: number): void {
  if (!target) { bankPath = []; NAV.route = null; NAV.next = null; NAV.realm = null; navKey = ''; return; }
  const realm = realmOf(pos);
  if (realmOf(target) !== realm) { NAV.route = null; NAV.next = target; NAV.realm = null; NAV.left = Math.hypot(target.x - pos.x, target.z - pos.z); return; }
  const key = `${realm}|${Math.round(target.x)},${Math.round(target.z)}`;
  // the route is redone when the goal moves, or every 0.6 s as the hunter walks
  if (key !== navKey || realm !== 'forest') { bankPath = []; lastBankAttempt = null; }
  while (bankPath.length && Math.hypot(pos.x-bankPath[0].x,pos.z-bankPath[0].z)<1.4) bankPath.shift();
  if (bankPath.length && Math.hypot(pos.x-bankPath[0].x,pos.z-bankPath[0].z)>48) bankPath = [];
  if (key === navKey && NAV.route && pos.x === lastX && pos.y === lastY && pos.z === lastZ &&
      NAV.realm === realm) return;
  if (realm === 'forest') {
    if (!bankPath.length) bankPath = bridgeBankExit(pos,target);
    if (bankPath.length) {
      const pts: P2[] = [[pos.x,pos.z],...bankPath.map((p): P2 => [p.x,p.z]),[target.x,target.z]];
      NAV.route = {pts,length:polyLength(pts),road:0};
      NAV.left = NAV.route.length; NAV.next = bankPath[0]; NAV.realm = realm;
      navKey = key; lastX = pos.x; lastY = pos.y; lastZ = pos.z;
      return;
    }
  }
  if (key === navKey && now - navT < 600 && NAV.route) { trimAhead(pos, target); return; }
  lastX = pos.x; lastY = pos.y; lastZ = pos.z; navKey = key; navT = now; NAV.realm = realm;
  if (realm === 'forest') NAV.route = findRoute(forestRoads(), pos.x, pos.z, target.x, target.z, { offroad: 2.4, k: 6, reach: 150, cost: wetCost });
  else { const a = layerXY(realm, pos.x, pos.y, pos.z), b = layerXY(realm, target.x, target.y, target.z); NAV.route = { pts: [a, b], length: Math.hypot(target.x - pos.x, target.z - pos.z), road: 0 }; }
  trimAhead(pos, target);
}

/** The waypoint: a point some way along the route (it bends round water and follows the road). */
function trimAhead(pos: Vec3, target: Vec3): void {
  const r = NAV.route; if (!r) return;
  if (NAV.realm !== 'forest' || r.pts.length < 3) { NAV.next = target; NAV.left = r.length; return; }
  // skip route points the hunter has already passed
  const pts = r.pts; let bi = 0, bd = Infinity;
  for (let i = 0; i < Math.min(pts.length, 40); i++) { const d = Math.hypot(pts[i][0] - pos.x, pts[i][1] - pos.z); if (d < bd) { bd = d; bi = i; } }
  const rest: P2[] = [[pos.x, pos.z], ...pts.slice(bi + 1)];
  let left = 0; for (let i = 1; i < rest.length; i++) left += Math.hypot(rest[i][0] - rest[i - 1][0], rest[i][1] - rest[i - 1][1]);
  NAV.left = left;
  // lane W: the marker is walked at in a straight line, so it sits no further along the route than the
  // straight way to it stays out of the river (or on a bridge's deck). 28 m ahead on the far bank, the
  // straight way from the approach clipped the bank beside the deck: the review went off the abutment
  // and under the bridge following it.
  const far = left < 40 ? left : 28;
  let at = -1;
  for (const k of [1, 0.7, 0.5, 0.32, 0.18]) { const q = pointAlong(rest, far * k); if (dryWay(pos.x, pos.z, q[0], q[1])) { at = far * k; break; } }
  if (at < 0) at = Math.min(far, 3);
  const ahead = at >= left - 0.01 ? null : pointAlong(rest, at);
  NAV.next = ahead ? { x: ahead[0], y: groundHeight(ahead[0], ahead[1]), z: ahead[1] } : target;
}

/** Clip a segment to the inside of the walls, in building coordinates. */
function crossesRoom(f: Footprint, a: Vec3, b: Vec3): boolean {
  const p=toLocal(f,a.x,a.z), q=toLocal(f,b.x,b.z);
  let lo=0,hi=1;
  for (const [start,end,half] of [[p.u,q.u,f.hw],[p.v,q.v,f.hd]]) {
    const delta=end-start;
    if (Math.abs(delta)<1e-7) { if (Math.abs(start)>=half) return false; continue; }
    const t0=(-half-start)/delta, t1=(half-start)/delta;
    lo=Math.max(lo,Math.min(t0,t1)); hi=Math.min(hi,Math.max(t0,t1));
  }
  return hi-lo>0.001;
}

/** A road in the atlas can start across a lodge wall. Leave by the door if
 * inside; from the porch choose the shorter clear way around its corners. */
function buildingWaypoint(pos: Vec3, goal: Vec3): Vec3 | null {
  const room=roomAt(pos.x,pos.y+0.9,pos.z), destination=roomAt(goal.x,goal.y+0.9,goal.z);
  for (const f of footprints()) {
    if (Math.hypot(pos.x-f.x,pos.z-f.z)>Math.hypot(f.hw,f.hd)+16 ||
        !crossesRoom(f,pos,goal)) continue;
    const d=doorOf(f), threshold={x:d.x+2*d.nx,y:d.y,z:d.z+2*d.nz};
    if (room?.f===f) return destination?.f===f ? null : threshold;
    const end=destination?.f===f ? threshold : goal;
    if (!crossesRoom(f,pos,end)) return Math.hypot(pos.x-end.x,pos.z-end.z)>1.5 ? end : null;
    const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>{
      const p=toWorld(f,u*(f.hw+2),v*(f.hd+2));
      return {...p,y:groundHeight(p.x,p.z)};
    });
    let best=Infinity, next: Vec3 | null=null;
    for (let i=0;i<4;i++) {
      if (crossesRoom(f,pos,corners[i])) continue;
      for (const sign of [-1,1]) {
        let dist=Math.hypot(pos.x-corners[i].x,pos.z-corners[i].z);
        for (let k=0;k<4;k++) {
          const j=(i+sign*k+4)%4,c=corners[j];
          if (!crossesRoom(f,c,end)) {
            dist+=Math.hypot(c.x-end.x,c.z-end.z);
            if (dist<best) {best=dist;next=dist>0 && k && Math.hypot(pos.x-corners[i].x,pos.z-corners[i].z)<1.5 ? corners[(i+sign+4)%4] : corners[i];}
            break;
          }
          const n=corners[(j+sign+4)%4]; dist+=Math.hypot(c.x-n.x,c.z-n.z);
        }
      }
    }
    return next;
  }
  return null;
}

/** The tracks the world bridges (src/world/sites.ts 'south', sites2.ts 'east'): their straight decks. */
const BRIDGED = ['south', 'east'];
let decks: { a: [number, number]; b: [number, number] }[] | null = null;
/** Below a bridge the road overhead cannot be boarded from its side. Follow
 * the river to walkable ground, then pick up the ordinary road route again. */
function bridgeBankExit(pos: Vec3, target: Vec3): Vec3[] {
  for (const {a,b} of decks ??= BRIDGED.flatMap(id => crossings(id))) {
    const dx = b[0]-a[0], dz = b[1]-a[1], length = Math.hypot(dx,dz);
    const along = ((pos.x-a[0])*dx+(pos.z-a[1])*dz)/(length*length);
    if (along <= 0 || along >= 1 ||
        Math.hypot(pos.x-a[0]-along*dx,pos.z-a[1]-along*dz)>4) continue;
    const deckY = groundHeight(...a)*(1-along)+groundHeight(...b)*along+0.5*Math.sin(along*Math.PI);
    if (pos.y >= deckY-1.7 || Math.hypot(pos.x-target.x,pos.z-target.z)<6) continue;
    if (lastBankAttempt && Math.hypot(pos.x-lastBankAttempt.x,pos.y-lastBankAttempt.y,
        pos.z-lastBankAttempt.z)<1) return [];
    lastBankAttempt = {x:pos.x,y:pos.y,z:pos.z};
    return bankApproach(pos,deckY,target);
  }
  return [];
}

function bankApproach(start: Vec3, deckY: number, target: Vec3): Vec3[] {
  const height = (x: number,z: number) => Math.max(groundHeight(x,z),waterLevel(x,z)-1);
  const clear = (a: Vec3,b: Vec3) => {
    const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*2);
    const rise=Math.hypot(b.x-a.x,b.z-a.z)*0.65/n;
    let previous=height(a.x,a.z);
    for (let k=1;k<=n;k++) {
      const t=k/n, x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t, y=height(x,z);
      if (y-previous>rise ||
          bankSolid(x,y+0.65,z,0.32) || bankSolid(x,y+1.35,z,0.32)) return false;
      previous=y;
    }
    return true;
  };
  // Only search after a fall beneath a deck. Two-metre steps can turn around
  // individual piers and roots before reaching an open stretch of riverbank.
  const nodes=[start], parents=[-1], visited=new Set(['0,0']);
  const directions = Array.from({length:8},(_,i) =>
    [Math.round(Math.cos(i*Math.PI/4)),Math.round(Math.sin(i*Math.PI/4))]);
  directions.sort((a,b)=>(b[0]-a[0])*(target.x-start.x)+(b[1]-a[1])*(target.z-start.z));
  for (let i=0;i<nodes.length;i++) {
    const p=nodes[i];
    if (i && p.y>=deckY && riverDistance(p.x,p.z)>=5) {
      const path: Vec3[]=[];
      for (let j=i;j>0;j=parents[j]) path.unshift(nodes[j]);
      const turns: Vec3[]=[];
      let from=start;
      for (let j=0;j<path.length;) {
        let end=j;
        while (end+1<path.length && clear(from,path[end+1])) end++;
        turns.push(from=path[end]); j=end+1;
      }
      return turns;
    }
    for (const [dx,dz] of directions) {
      const x=p.x+2*dx,z=p.z+2*dz;
      const ix=Math.round((x-start.x)/2),iz=Math.round((z-start.z)/2),key=ix+','+iz;
      if (Math.max(Math.abs(ix),Math.abs(iz))>20 || visited.has(key)) continue;
      const next={x,y:height(x,z),z};
      if (!clear(p,next)) continue;
      visited.add(key);nodes.push(next);parents.push(i);
    }
  }
  return [];
}
function onDeck(x: number, z: number): boolean {
  for (const d of decks ??= BRIDGED.flatMap((id) => crossings(id))) {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], t = Math.max(0, Math.min(1, ((x - d.a[0]) * dx + (z - d.a[1]) * dz) / (dx * dx + dz * dz)));
    if (Math.hypot(x - d.a[0] - dx * t, z - d.a[1] - dz * t) < 1.2) return true;   // the deck is 3.2 m wide
  }
  return false;
}
/** The straight way from a to b keeps off the river's banks, or is on a bridge deck where it crosses them. */
function dryWay(ax: number, az: number, bx: number, bz: number): boolean {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az));
  for (let i = 1; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (riverDistance(x, z) < 1.5 && !onDeck(x, z)) return false; }
  return true;
}
