// The lodge as a home in the world (lane Y): the stash chest and the bed in Hollow Lodge (used with E,
// F or a tap), the trophy wall's stand-ins (a won trophy, or an empty plaque), name plates on
// approach, sightings of rare beasts, legends and bosses for the journal, and the distance walked
// and ridden. Stand-ins are plain kit boxes for the lead to draw: every group is named
// 'home:<what>'. main.ts makes one HomeView, calls update() each frame, reads `prompt`, `dist` and
// `markers`, and calls use() on the interact key.
import * as THREE from 'three';
import type { Game } from '../game';
import type { EventBus } from '../events';
import type { Realm, Vec3 } from '../types';
import type { Marker } from '../../ui/hud';
import type { Enemy } from '../ai/types';
import { ZONES } from '../data';
import { ANCHORS, bakeLampLight, kitHold } from '../../world/kit';
import { batchStatic } from '../../world/batch';
import { HOME_BED, fieldSpots, HOME_STASH, TROPHY_YAW, trophySpots } from '../../world/homeplan';
import { footprints, toLocal } from '../../world/plan';
import { TROPHY_BY_ID, trophyOf, type TrophyDef } from './data';
import { ExpeditionView } from './expeditionview';
import { fieldPrize } from './fieldcraft';
import type { GroundProbe } from '../avatar';
import { trophyShape } from './trophies';

const STASH_REACH = 1.9, BED_REACH = 2.0, PLATE_RANGE = 2.6, SHOW = 30, SEE = 40;
/** The back room and the loft lie past the partition (building frame v > this): the chest and the bed are named only from there. */
const BACK_V = 3.3;
const KIND_NAME: Record<TrophyDef['kind'], string> = { boss: 'Boss', elite: 'Legend', rare: 'Rare beast' };

export interface HomeDeps {
  game: Game; bus: EventBus; scene: THREE.Object3D;
  camera: THREE.PerspectiveCamera;
  sinceShot: () => number;
  los: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean;
  ground?: GroundProbe;
  /** the live enemies (rare, legend and boss sightings) */
  enemies: () => readonly Enemy[];
  /** the world's lamps, for the trophy wall's light */
  lamps: () => { x: number; y: number; z: number; color: number; intensity: number; dist: number }[];
  /** open the stash panel */
  stash: () => void;
}

interface Spot { kind: 'stash' | 'bed'; x: number; y: number; z: number; reach: number }
interface Wall { id: string; x: number; y: number; z: number; won: boolean | null; plate: Marker }

export class HomeView {
  readonly group = new THREE.Group();
  /** HUD name plates, rebuilt by update() */
  readonly markers: Marker[] = [];
  prompt: string | null = null;
  dist = Infinity;
  private readonly field: ExpeditionView;
  private medals = 0;
  private readonly spots: Spot[] = [];
  private readonly wall: Wall[] = [];
  private near: Spot | null = null;
  private readonly last = new THREE.Vector3();
  private hasLast = false;
  private seeT = 0;
  private sightT = 0;
  private throughDoor = false;
  private readonly plates: Record<'stash' | 'bed', Marker>;

  constructor(private readonly d: HomeDeps) {
    this.group.name = 'home';
    this.field = new ExpeditionView(d);
    const st = ANCHORS[HOME_STASH.id], bed = ANCHORS[HOME_BED.id];
    if (st) this.spots.push({ kind: 'stash', x: st.x, y: st.y, z: st.z, reach: STASH_REACH });
    if (bed) this.spots.push({ kind: 'bed', x: bed.x, y: bed.y, z: bed.z, reach: BED_REACH });
    this.plates = {
      stash: { id: 'home:stash', pos: st ? { x: st.x, y: st.y + 0.6, z: st.z } : { x: 0, y: 0, z: 0 }, name: 'Lodge Stash', title: 'Your chest', kind: 'thing', range: 6 },
      bed: { id: 'home:bed', pos: bed ? { x: bed.x, y: bed.y + 0.6, z: bed.z } : { x: 0, y: 0, z: 0 }, name: 'Your Bed', title: 'Rest here', kind: 'thing', range: 6 },
    };
    for (const s of trophySpots()) {
      const a = ANCHORS[s.id]; if (!a) continue;
      const id = s.id.slice('home:trophy:'.length), t = TROPHY_BY_ID[id];
      this.wall.push({ id, x: a.x, y: a.y, z: a.z, won: null, plate: { id: s.id, pos: { x: a.x + Math.sin(TROPHY_YAW) * 0.4, y: a.y - 0.55, z: a.z + Math.cos(TROPHY_YAW) * 0.4 }, name: t.name, title: KIND_NAME[t.kind], kind: 'thing', range: 8 } });
    }
    d.scene.add(this.group);
  }

  /** All plaques share the same wall and no part moves. Build the current wall once and
   *  batch by material. Rebuild only when a trophy changes, including on a save switch. */
  private hangWall(trophies: ReadonlySet<string>): void {
    this.group.traverse(o => {
      const m = o as THREE.BatchedMesh;
      if (m.isBatchedMesh) m.dispose();
      else if (m.isMesh) m.geometry.dispose();
    });
    this.group.clear();
    this.medals = this.d.game.expeditions.wall;
    kitHold(() => {
      if (this.medals) fieldSpots().forEach((s,i) => {
        const a = ANCHORS[s.id];
        if (a && this.medals & (9 << i)) this.group.add(fieldPrize(i, this.medals, a.x, a.y, a.z, TROPHY_YAW));
      });
      for (const w of this.wall) {
        w.won = trophies.has(w.id);
        this.group.add(trophyShape(TROPHY_BY_ID[w.id], w.won, w.x, w.y, w.z, TROPHY_YAW));
      }
    });
    // Bake at world positions before batching. Transparent ornaments stay on their original mounts.
    bakeLampLight(this.group, this.d.lamps());
    this.group.add(batchStatic([this.group], 'home:batch'));
  }

  /** Per frame. `mounted`: astride the horse; `carried`: on a ride or through a door (no distance counts). */
  update(dt: number, feet: Vec3, realm: Realm, mounted: boolean, carried: boolean): void {
    const g = this.d.game, h = g.home;
    // distance: ground covered between frames (a jump of metres is a teleport, not a walk)
    if (this.hasLast && !carried && !g.player.dead) {
      const m = Math.hypot(feet.x - this.last.x, feet.z - this.last.z);
      if (m < 3) h.travel(m, mounted);
    }
    this.last.set(feet.x, feet.y, feet.z); this.hasLast = true;
    // sightings, twice a second
    if ((this.seeT -= dt) <= 0) {
      this.seeT = 0.5;
      for (const e of this.d.enemies()) {
        if (!(e.rare || e.elite || e.boss) || e.state === 'dead' || e.state === 'dying') continue;
        if (Math.hypot(e.pos.x - feet.x, e.pos.z - feet.z) > SEE || Math.abs(e.pos.y - feet.y) > 15) continue;
        const t = trophyOf({ def: e.def.id, rare: e.rare, elite: e.elite?.id, boss: e.boss?.id }); if (t) h.see(t);
      }
    }
    // the wall: a won trophy or an empty plaque, drawn near the lodge only
    this.markers.length = 0;
    let plate: Wall | null = null, pd = PLATE_RANGE, wallDistance = Infinity, changed = false;
    for (const w of this.wall) {
      const d = Math.hypot(w.x - feet.x, w.z - feet.z), won = h.trophies.has(w.id);
      if (realm === 'forest') wallDistance=Math.min(wallDistance,d);
      if (w.won !== won) changed = true;
      if (won && d < pd && Math.abs(w.y - feet.y) < 2.5) { pd = d; plate = w; }
    }
    // The partition and its plaques are inside the lodge. Outside the
    // porch, sample across the wall to retain glimpses through an open door.
    if (wallDistance>=SHOW) { this.sightT=0; this.throughDoor=false; }
    else if (wallDistance<14) { this.sightT=0; this.throughDoor=true; }
    else if ((this.sightT-=dt)<=0) {
      const p=this.d.camera.position;
      this.throughDoor=this.wall.some((w,i)=>{
        if (i%3 && i!==this.wall.length-1) return false;
        const t=w.plate.pos;
        return this.d.los(p.x,p.y,p.z,t.x,t.y+0.55,t.z);
      });
      this.sightT=0.18;
    }
    const nearWall=this.throughDoor;
    this.group.visible = nearWall;
    if (nearWall && (changed || g.expeditions.wall !== this.medals)) this.hangWall(h.trophies);
    if (plate) { const t = TROPHY_BY_ID[plate.id]; plate.plate.title = `${KIND_NAME[t.kind]} · ${ZONES[t.zone].name}`; this.markers.push(plate.plate); }
    // the chest and the bed: named and used from their own side of the partition
    this.near = null; this.dist = Infinity;
    const lodge = footprints().find((f) => f.b.id === 'lodge'), back = !!lodge && toLocal(lodge, feet.x, feet.z).v > BACK_V;
    for (const s of this.spots) {
      const d = Math.hypot(s.x - feet.x, s.z - feet.z), dy = Math.abs(s.y - feet.y);
      if (realm !== 'forest' || dy > 1.6 || !back) continue;
      if (d < 8) this.markers.push(this.plates[s.kind]);
      if (d <= s.reach && d < this.dist) { this.dist = d; this.near = s; }
    }
    this.field.update(dt, feet, realm, mounted, carried, this.markers);
    if (this.field.prompt && this.field.dist < this.dist) {
      this.near = null; this.dist = this.field.dist; this.prompt = this.field.prompt;
      return;
    }
    this.prompt = this.near ? (this.near.kind === 'stash' ? 'Open the stash' : h.restWait(g.playTime) > 0 ? 'Rest in the bed' : 'Sleep in the bed') : null;
  }

  /** The interact key: true if this view used it. */
  use(): boolean {
    const s = this.near; if (!s) return this.field.use();
    if (s.kind === 'stash') { this.d.stash(); return true; }
    const g = this.d.game, r = g.home.sleep();
    const text = r.rested
      ? 'You sleep a while in your own bed. Rested: your next kills pay extra experience. Hollow Lodge is your safe place.'
      : `You rest and are mended. Hollow Lodge is your safe place. (Rested again in ${Math.ceil(r.wait / 60)} min)`;
    this.d.bus.emit('toast', { text, kind: 'good' });
    return true;
  }
}
