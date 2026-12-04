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
import { Kit, ANCHORS } from '../../world/kit';
import { HOME_BED, HOME_STASH, TROPHY_YAW, trophySpots } from '../../world/homeplan';
import { footprints, toLocal } from '../../world/plan';
import { TROPHY_BY_ID, trophyOf, type TrophyDef } from './data';

const STASH_REACH = 1.9, BED_REACH = 2.0, PLATE_RANGE = 2.6, SHOW = 30, SEE = 40;
/** The back room and the loft lie past the partition (building frame v > this): the chest and the bed are named only from there. */
const BACK_V = 3.3;
const KIND_NAME: Record<TrophyDef['kind'], string> = { boss: 'Boss', elite: 'Legend', rare: 'Rare beast' };

export interface HomeDeps {
  game: Game; bus: EventBus; scene: THREE.Object3D;
  /** the live enemies (rare, legend and boss sightings) */
  enemies: () => readonly Enemy[];
  /** open the stash panel */
  stash: () => void;
}

interface Spot { kind: 'stash' | 'bed'; x: number; y: number; z: number; reach: number }
interface Wall { id: string; x: number; y: number; z: number; won: THREE.Group | null; plaque: THREE.Group | null; plate: Marker }

/** A trophy's stand-in: a plaque board with the beast's head block on it (bigger for a boss). */
function trophyShape(t: TrophyDef, won: boolean): THREE.Group {
  const k = new Kit(0, 0, 0, 0), big = t.kind === 'boss' ? 1.2 : 1;
  k.box('planks', 0, 0, 0.03, 0.42 * big, 0.36 * big, 0.05, { solid: false });
  if (won) {
    k.box(t.kind === 'boss' ? 'bronze' : 'hide', 0, 0.02, 0.17, 0.2 * big, 0.2 * big, 0.24 * big, { solid: false });
    k.box('bronze', 0, -0.14 * big, 0.065, 0.24, 0.04, 0.02, { solid: false });
  }
  return k.finish(null, (won ? 'home:trophy:' : 'home:plaque:') + t.id);
}

export class HomeView {
  readonly group = new THREE.Group();
  /** HUD name plates, rebuilt by update() */
  readonly markers: Marker[] = [];
  prompt: string | null = null;
  dist = Infinity;
  private readonly spots: Spot[] = [];
  private readonly wall: Wall[] = [];
  private near: Spot | null = null;
  private readonly last = new THREE.Vector3();
  private hasLast = false;
  private seeT = 0;
  private readonly plates: Record<'stash' | 'bed', Marker>;

  constructor(private readonly d: HomeDeps) {
    this.group.name = 'home';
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
      this.wall.push({ id, x: a.x, y: a.y, z: a.z, won: null, plaque: null, plate: { id: s.id, pos: { x: a.x + Math.sin(TROPHY_YAW) * 0.4, y: a.y - 0.55, z: a.z + Math.cos(TROPHY_YAW) * 0.4 }, name: t.name, title: KIND_NAME[t.kind], kind: 'thing', range: 8 } });
    }
    d.scene.add(this.group);
  }

  private shape(w: Wall, won: boolean): THREE.Group {
    const g = trophyShape(TROPHY_BY_ID[w.id], won);
    g.position.set(w.x, w.y, w.z); g.rotation.y = TROPHY_YAW; g.visible = false; g.userData = { home: w.id };
    this.group.add(g);
    return g;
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
    let plate: Wall | null = null, pd = PLATE_RANGE;
    for (const w of this.wall) {
      const d = Math.hypot(w.x - feet.x, w.z - feet.z), show = realm === 'forest' && d < SHOW, won = h.trophies.has(w.id);
      if (show && won && !w.won) w.won = this.shape(w, true);
      if (show && !won && !w.plaque) w.plaque = this.shape(w, false);
      if (w.won) w.won.visible = show && won;
      if (w.plaque) w.plaque.visible = show && !won;
      if (won && d < pd && Math.abs(w.y - feet.y) < 2.5) { pd = d; plate = w; }
    }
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
    this.prompt = this.near ? (this.near.kind === 'stash' ? 'Open the stash' : h.restWait(g.playTime) > 0 ? 'Rest in the bed' : 'Sleep in the bed') : null;
  }

  /** The interact key: true if this view used it. */
  use(): boolean {
    const s = this.near; if (!s) return false;
    if (s.kind === 'stash') { this.d.stash(); return true; }
    const g = this.d.game, r = g.home.sleep();
    const text = r.rested
      ? 'You sleep a while in your own bed. Rested: your next kills pay extra experience. Hollow Lodge is your safe place.'
      : `You rest and are mended. Hollow Lodge is your safe place. (Rested again in ${Math.ceil(r.wait / 60)} min)`;
    this.d.bus.emit('toast', { text, kind: 'good' });
    return true;
  }
}
