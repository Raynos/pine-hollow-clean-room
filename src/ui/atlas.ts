// The atlas: what the minimap and the full map share. The four realm layers and their painted
// sheets, the doors and rides that join them, the fog of discovery per layer, and the route to the
// tracked quest (src/ui/route.ts over the forest roads). No drawing here; see mapview.ts.
import type { Realm, Vec3 } from '../game/types';
import { PATHS, crossings, groundHeight, resample, riverDistance, WORLD_HALF } from '../world/layout';
import { buildGraph, findRoute, pointAlong, polyLength, type P2, type Route } from './route';
import { FogGrid } from './fog';
import { realmAt } from '../game/director';

// ------------------------------------------------------------------------------------------------
// Layers
export interface MapBounds { minX: number; minZ: number; maxX: number; maxZ: number }
/** `project` turns a world point into the layer's own x/z (for a map that is not a plan view, e.g. a cut-away elevation). */
export interface MapLayer { canvas: () => HTMLCanvasElement; bounds: MapBounds; project?: (x: number, y: number, z: number) => [number, number] }
export const LAYERS = new Map<Realm, MapLayer>();
let version = 0;
export const layerVersion = (): number => version;
/** Add (or replace) the painted map for a realm. `bounds` are world x/z covered by the canvas (north = -z up). */
export function registerMapLayer(realm: Realm, canvas: () => HTMLCanvasElement, bounds: MapBounds, project?: MapLayer['project']): void {
  // The painted chart stays the same until this realm is registered again.
  let painted: HTMLCanvasElement | undefined;
  LAYERS.set(realm, { canvas: () => painted ??= canvas(), bounds, project }); version++;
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
let bankExit: Vec3 | null = null;
let navKey = '', navT = 0, lastX = NaN, lastY = NaN, lastZ = NaN;

/** Recompute the route (cheap; call a few times a second). `target` is already the threshold when the goal is on another layer. */
export function navUpdate(pos: Vec3, target: Vec3 | null, now: number): void {
  if (!target) { bankExit = null; NAV.route = null; NAV.next = null; NAV.realm = null; navKey = ''; return; }
  const realm = realmOf(pos);
  if (realmOf(target) !== realm) { NAV.route = null; NAV.next = target; NAV.realm = null; NAV.left = Math.hypot(target.x - pos.x, target.z - pos.z); return; }
  const key = `${realm}|${Math.round(target.x)},${Math.round(target.z)}`;
  // the route is redone when the goal moves, or every 0.6 s as the hunter walks
  if (key !== navKey || realm !== 'forest') bankExit = null;
  if (bankExit && (Math.hypot(pos.x-bankExit.x,pos.z-bankExit.z)<2 ||
      Math.hypot(pos.x-bankExit.x,pos.z-bankExit.z)>48)) bankExit = null;
  if (key === navKey && NAV.route && pos.x === lastX && pos.y === lastY && pos.z === lastZ &&
      NAV.realm === realm) return;
  if (realm === 'forest') {
    bankExit ??= bridgeBankExit(pos,target);
    if (bankExit) {
      const pts: P2[] = [[pos.x,pos.z],[bankExit.x,bankExit.z],[target.x,target.z]];
      NAV.route = {pts,length:polyLength(pts),road:0};
      NAV.left = NAV.route.length; NAV.next = bankExit; NAV.realm = realm;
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

/** The tracks the world bridges (src/world/sites.ts 'south', sites2.ts 'east'): their straight decks. */
const BRIDGED = ['south', 'east'];
let decks: { a: [number, number]; b: [number, number] }[] | null = null;
/** Below a bridge the road overhead cannot be boarded from its side. Follow
 * the river to walkable ground, then pick up the ordinary road route again. */
function bridgeBankExit(pos: Vec3, target: Vec3): Vec3 | null {
  for (const {a,b} of decks ??= BRIDGED.flatMap(id => crossings(id))) {
    const dx = b[0]-a[0], dz = b[1]-a[1], length = Math.hypot(dx,dz);
    const along = ((pos.x-a[0])*dx+(pos.z-a[1])*dz)/(length*length);
    if (along <= 0 || along >= 1 ||
        Math.hypot(pos.x-a[0]-along*dx,pos.z-a[1]-along*dz)>4) continue;
    const deckY = groundHeight(...a)*(1-along)+groundHeight(...b)*along+0.5*Math.sin(along*Math.PI);
    if (pos.y >= deckY-1.7 || Math.hypot(pos.x-target.x,pos.z-target.z)<6) continue;
    let best: Vec3 | null = null, cost = Infinity;
    for (let i=0; i<48; i++) {
      const ux=Math.cos(i*Math.PI/24), uz=Math.sin(i*Math.PI/24);
      if (Math.abs((ux*dx+uz*dz)/length)>0.85) continue;
      let prev=groundHeight(pos.x,pos.z);
      for (let r=1; r<=40; r++) {
        const x=pos.x+ux*r, z=pos.z+uz*r, y=groundHeight(x,z);
        if (y-prev>0.62) break;
        prev=y;
        if (r<6 || y<deckY || riverDistance(x,z)<5) continue;
        const distance=r+Math.hypot(x-target.x,z-target.z);
        if (distance<cost) {cost=distance;best={x,y,z};}
        break;
      }
    }
    return best;
  }
  return null;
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
