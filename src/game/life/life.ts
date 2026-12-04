// A living zone (docs/V2-PLAN.md lane F): everything that joins the lodge's hunters, the herald of
// happenings, the hunters' chat, the townsfolk's rounds and the finds on the walk to the game.
// main.ts makes one Life and calls update() once a frame; the HUD reads `markers`.
import * as THREE from 'three';
import { groundHeight } from '../../world/layout';
import type { GroundProbe } from '../avatar';
import { groundNormal } from '../../world/layout';
import type { Marker } from '../../ui/hud';
import { HunterSim } from './hunters';
import { settleFires } from './places';
import { Fight, type FightDeps } from './fight';
import { Herald } from './herald';
import { locPos } from '../../world/locs';
import { audio } from '../../audio/audio';
import { Crowd, type CrowdWorld } from './crowd';

export interface LifeDeps {
  scene: THREE.Object3D;
  world: CrowdWorld & { floorY(x: number, yHint: number, z: number): number | null };
  phone: boolean;
  start: { x: number; z: number };
  seed?: number;
  /** the real campfires (world.lamps.fires): the hunters rest round them */
  fires?: readonly { x: number; y: number; z: number; size: number }[];
  /** the enemy sim, bus, game and fx: the hunters fight (without them they only walk) */
  fight?: Omit<FightDeps, 'los'>;
}

export class Life {
  readonly sim: HunterSim;
  readonly crowd: Crowd;
  readonly fight: Fight | null;
  readonly herald: Herald | null;
  /** name plates for the hunters with a body, in the style of the NPC plates */
  readonly markers: Marker[] = [];
  private readonly cam = new THREE.Vector3();
  private readonly last = new THREE.Vector3(NaN, 0, 0);
  private readonly plates = new Map<string, Marker>();
  private readonly hMark: Marker = { id: '', pos: { x: 0, y: 0, z: 0 }, name: '', title: '', kind: 'npc', mark: '!' };
  private colT = 0; private colT2 = 0; private readonly colP = new THREE.Vector3(); private colMesh: THREE.Mesh | null = null;
  /** The smoke column over a heralded or running happening: plain fx smoke, for the lead to restyle. */
  private column(dt: number): void {
    const m = this.herald?.mark, fx = this.d.fight?.fx;
    // the plain column: a tall open cone of grey that sways a little, seen over the canopy (one draw)
    if (m && !this.colMesh) {
      const g = new THREE.CylinderGeometry(2.2, 3.6, 46, 14, 6, true); g.translate(0, 23, 0);
      // (fog off: the scene's Fog object carries the game's own fog numbers, not three's)
      const mat = new THREE.MeshBasicMaterial({ color: 0xa49c92, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
      this.colMesh = new THREE.Mesh(g, mat); this.colMesh.name = 'life:happening-column'; this.colMesh.frustumCulled = false;
      this.d.scene.add(this.colMesh);
    }
    if (this.colMesh) {
      const mat = this.colMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, Math.min(0.62, mat.opacity + (m ? dt * 0.2 : -dt * 0.3)));
      this.colMesh.visible = mat.opacity > 0.005;
      if (m) { this.colMesh.position.set(m.pos.x, groundHeight(m.pos.x, m.pos.z), m.pos.z); this.colT2 += dt; this.colMesh.rotation.z = Math.sin(this.colT2 * 0.4) * 0.05; this.colMesh.rotation.x = Math.cos(this.colT2 * 0.33) * 0.04; }
    }
    if (!m || !fx || (this.colT -= dt) > 0) return;
    this.colT = 0.1;
    const y = groundHeight(m.pos.x, m.pos.z);
    this.colP.set(m.pos.x + (Math.random() - 0.5) * 1.5, y + 1 + Math.random() * 2, m.pos.z + (Math.random() - 0.5) * 1.5);
    fx.smoke(this.colP, 4.5, 10, [0.3, 0.28, 0.26], 0.55, 3.4);
  }

  constructor(private readonly d: LifeDeps) {
    const w = d.world;
    if (d.fires) settleFires(d.fires);
    this.sim = new HunterSim({
      seed: d.seed ?? 1, start: d.start,
      // the player sees a hunter's point unless the ground or a wall is in the way
      sees: (x, z) => w.los(this.cam.x, this.cam.y, this.cam.z, x, groundHeight(x, z) + 1.5, z),
    });
    // feet on the terrain with its slope, or on whatever deck or step is there (as the player's avatar)
    const ground: GroundProbe = (x, z, yHint, n) => {
      const g = groundHeight(x, z), f = w.floorY(x, yHint - 0.9, z) ?? g;
      if (n) { if (Math.abs(f - g) < 0.08) groundNormal(x, z, n); else n.set(0, 1, 0); }
      return f;
    };
    this.crowd = new Crowd(this.sim, w, ground, d.phone);
    d.scene.add(this.crowd.group);
    this.fight = d.fight ? new Fight(this.sim, this.crowd, { ...d.fight, los: (a, b, c, e, f, g) => w.los(a, b, c, e, f, g) }) : null;
    const bus = d.fight?.bus;
    this.herald = d.fight ? new Herald({
      game: d.fight.game, look: locPos, hunters: this.sim,
      line: (text, kind) => bus!.emit('toast', { text, kind }),
      // the horn: the elven horn played low until a hunting horn exists (wished-for id: horn_hunt)
      horn: (pos) => audio.play('horn_elven', { pos, volume: 1, pitch: 0.62 }),
    }) : null;
  }

  /** Hunters answering a happening who are within 40 m of its place (they make its waves bigger). */
  private came(loc: string): number {
    const p = locPos(loc), h = this.herald;
    if (!p || !h) return 0;
    return this.sim.hunters.filter((q) => h.answering.includes(q.def.id) && Math.hypot(q.x - p.x, q.z - p.z) < 40).length;
  }

  /** The interact prompt Life wants, if any (helping a wounded hunter up). */
  get prompt(): string | null { return this.fight?.prompt ?? null; }
  /** The interact key: true if Life used it. */
  use(): boolean { return this.fight?.use() ?? false; }

  /** Debug and shots: gather n hunters round a point (5 to 9 m out), hunting there. */
  gather(x: number, z: number, n = 4, kind: 'hunt' | 'rest' = 'hunt'): string[] {
    const out: string[] = [];
    this.sim.hunters.slice(0, n).forEach((h, i) => { const a = (i / n) * Math.PI * 2 + 0.4, r = 5 + (i % 2) * 4; this.sim.placeAt(h, x + Math.sin(a) * r, z + Math.cos(a) * r, kind); out.push(h.def.id); });
    return out;
  }

  /** Per frame. `floor`: the player is on the forest floor (the hunters live there). */
  update(dt: number, feet: THREE.Vector3, cam: THREE.Vector3, floor: boolean): void {
    this.cam.copy(cam);
    // a jump of the player (a respawn, a door, a ride's end) is a cut: nobody saw anything
    if (!Number.isNaN(this.last.x) && this.last.distanceTo(feet) > 12) this.sim.cut();
    this.last.copy(feet);
    this.sim.tick(dt, { x: feet.x, z: feet.z });
    this.crowd.update(dt, feet, cam, floor);
    this.fight?.update(dt, feet);
    if (this.herald) {
      this.herald.scale((loc) => this.came(loc));
      this.herald.update(dt, feet);
      this.column(dt);
    }
    // plates for the bodies that show
    this.markers.length = 0;
    if (!floor) return;
    for (const h of this.sim.hunters) {
      const b = this.crowd.body(h.def.id);
      if (!h.body || !b?.shown) continue;
      let m = this.plates.get(h.def.id);
      if (!m) { m = { id: 'hunter:' + h.def.id, pos: b.pos, name: h.def.name, title: h.def.title, kind: 'npc', mark: '' }; this.plates.set(h.def.id, m); }
      m.pos = b.seated ? b.seatPos : b.pos;
      this.markers.push(m);
    }
    // the happening's mark on both maps (and its plate up close)
    const hm = this.herald?.mark;
    if (hm) {
      this.hMark.id = 'happening:' + hm.id; this.hMark.name = hm.name; this.hMark.title = hm.inS > 1 ? `Starts in ${Math.ceil(hm.inS)} s` : 'Happening now';
      this.hMark.pos = hm.pos; this.markers.push(this.hMark);
    }
  }
}
