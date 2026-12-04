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
import { Chat } from './chat';
import { ChatUI } from './chatui';
import { FindsView } from './findsview';
import { locPos } from '../../world/locs';
import { audio } from '../../audio/audio';
import { Crowd, type CrowdWorld } from './crowd';
import { Stations, duty, type WorkPose } from './stations';
import { Town, TASKS, roundsFor, type TownCtx, type TownDef, type Person } from './town';
import { WalkGrid } from './walkgrid';
import { walkProbe } from './walkprobe';
import type { Physics } from '../../core/physics';
import type { Interactable } from '../director';
import { NPCS } from '../data';
import { eventsWait } from '../happenings';

export interface LifeDeps {
  scene: THREE.Object3D;
  world: CrowdWorld & { ready?(realm:'forest'):boolean; floorY(x: number, yHint: number, z: number): number | null; physics?: Physics };
  phone: boolean;
  start: { x: number; z: number };
  seed?: number;
  /** the real campfires (world.lamps.fires): the hunters rest round them */
  fires?: readonly { x: number; y: number; z: number; size: number }[];
  /** the enemy sim, bus, game and fx: the hunters fight (without them they only walk) */
  fight?: Omit<FightDeps, 'los'>;
  /** the director's interactables: the townsfolk among them go on their rounds (./town.ts) */
  npcs?: readonly Interactable[];
}

export class Life {
  readonly sim: HunterSim;
  readonly crowd: Crowd;
  readonly fight: Fight | null;
  readonly herald: Herald | null;
  readonly chat: Chat | null;
  chatUI: ChatUI | null = null;
  /** the finds on the walk: caches, hidden paths, sights */
  readonly finds: FindsView | null;
  /** the townsfolk's rounds, made once their homes are placed */
  town: Town | null = null;
  private readonly stations = new Stations();
  private workTime = 0;
  private readonly townDefs: TownDef[] = [];
  private townIts: Interactable[] = [];
  private readonly townCtx: TownCtx = { player: { x: 0, z: 0 }, threats: [], business: new Set(), people: [] };
  /** where people walk (lane N): baked round the settlements and wherever a hunter's body walks */
  readonly nav: WalkGrid | null;
  /** lane R: the townsperson the player is talking with (an NPC ref): they stop and face the player */
  talkWith: string | null = null;
  /** the townsfolk as people the hunters keep clear of */
  private readonly folkPeople: Person[] = [];
  private readonly player: Person = { x: 0, z: 0, r: 0.35 };
  private readonly threats: { x: number; z: number; t: number }[] = [];
  /** name plates for the hunters with a body, in the style of the NPC plates */
  readonly markers: Marker[] = [];
  private readonly cam = new THREE.Vector3();
  private readonly last = new THREE.Vector3(NaN, 0, 0);
  private readonly plates = new Map<string, Marker>();
  private readonly cMarks: Marker[] = [];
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
    this.nav = w.physics ? new WalkGrid(walkProbe(w.physics)) : null;
    this.crowd.nav = this.nav; this.crowd.others = () => this.folkPeople;
    d.scene.add(this.crowd.group);
    this.fight = d.fight ? new Fight(this.sim, this.crowd, { ...d.fight, los: (a, b, c, e, f, g) => w.los(a, b, c, e, f, g) }) : null;
    const bus = d.fight?.bus;
    this.herald = d.fight ? new Herald({
      game: d.fight.game, look: locPos, hunters: this.sim,
      line: (text, kind) => bus!.emit('toast', { text, kind }),
      // the horn: the elven horn played low until a hunting horn exists (wished-for id: horn_hunt)
      horn: (pos) => audio.play('horn_elven', { pos, volume: 1, pitch: 0.62 }),
    }) : null;
    this.chat = d.fight ? new Chat(this.sim, d.fight.bus) : null;
    this.finds = d.fight ? new FindsView(d.fight.game, d.fight.bus, groundHeight, d.seed ?? 1) : null;
    if (this.finds) d.scene.add(this.finds.group);
    // the noise of a fight: shots that hit, and the hunters' shots (the townsfolk flinch from them)
    d.fight?.bus.on('enemyHit', (e) => this.threats.push({ x: e.info.pos.x, z: e.info.pos.z, t: 3 }));
    d.fight?.bus.on('hunterShot', (e) => this.threats.push({ x: e.pos.x, z: e.pos.z, t: 3 }));
  }

  /** For src/world/actors.ts: a townsperson's facing (sim yaw) and pace, or null if not on rounds. */
  walkOf(ref: string): WorkPose | null {
    const f=this.town?.state(ref);
    if (!f) return this.stations.state(ref);
    f.activity = f.pose==='talk'?'talk':duty(f.id,f.post);
    f.serving=f.pose==='look' && f.post===0 && (ref==='miller'||ref==='sawyer'||ref==='quartermaster');
    f.phase=this.workTime + f.id.length;
    return f;
  }

  /** The townsfolk's rounds: positions move the director's NPCs (so their markers and talk follow). */
  private rounds(dt: number, feet: THREE.Vector3): void {
    const its = this.d.npcs; if (!its) return;
    if (!this.town) {
      const list = its.filter((it) => it.kind === 'npc' && TASKS[it.ref] && it.realm === 'forest' && (it.pos.x !== 0 || it.pos.z !== 0));
      if (list.length < Object.keys(TASKS).length) return;   // wait until the sites have placed them all
      // and until the walk grid round their homes is baked (a few frames' slices at the start)
      const nav = this.nav;
      if (nav) { for (const it of list) nav.want(it.pos.x, it.pos.z, 16); if (list.some((it) => !nav.known(it.pos.x - 14, it.pos.z - 14) || !nav.known(it.pos.x + 14, it.pos.z + 14) || !nav.known(it.pos.x - 14, it.pos.z + 14) || !nav.known(it.pos.x + 14, it.pos.z - 14))) return; }
      this.townIts = list;
      // a post must be in plain sight from home at waist height (no stall, fence or wall between)
      const w = this.d.world, clear = (it: Interactable) => (x: number, z: number): boolean => {
        const y = w.floorY(x, it.pos.y + 1.2, z) ?? groundHeight(x, z);
        return Math.abs(y - it.pos.y) < 1.2 && w.los(it.pos.x, it.pos.y + 0.8, it.pos.z, x, y + 0.8, z);
      };
      const taken: { x: number; z: number }[] = list.map((it) => ({ x: it.pos.x, z: it.pos.z }));
      // Plan one person's posts per frame. Later people still avoid all
      // earlier posts, in precisely the original order.
      for (const def of this.townDefs) taken.push(...def.posts.slice(1));
      const it = list[this.townDefs.length];
      const avoid = taken.filter((q) => q.x !== it.pos.x || q.z !== it.pos.z);
      this.townDefs.push(roundsFor(it.ref, { x: it.pos.x, z: it.pos.z },
        this.d.seed ?? 1, clear(it), avoid, nav ?? undefined));
      if (this.townDefs.length < list.length) return;
      this.town = new Town(this.townDefs, this.d.seed ?? 1, nav);
    }
    const c = this.townCtx, th = c.threats as { x: number; z: number }[], biz = c.business as Set<string>;
    c.player.x = feet.x; c.player.z = feet.z; th.length = 0; biz.clear(); c.talkWith = this.talkWith;
    for (let i = this.threats.length - 1; i >= 0; i--) if ((this.threats[i].t -= dt) <= 0) this.threats.splice(i, 1); else th.push(this.threats[i]);
    const sim = this.d.fight?.sim;
    if (sim) for (const e of sim.enemies) if (e.hp > 0 && (e.state === 'chase' || e.state === 'strafe' || e.state === 'windup' || e.state === 'attack')) th.push(e.pos);
    for (const it of this.townIts) if (it.mark !== '' || NPCS[it.ref]?.vendor?.length) biz.add(it.ref);   // a quest, or a shop
    // the NPC the player's tracked quest points at: home, waiting (lane N)
    const q = this.d.fight?.game.quests, tq = q?.tracked, tm = tq ? q!.currentMarker(tq) : undefined;
    c.tracked = tm && NPCS[tm] ? tm : undefined;
    // people to keep out of: the player and the hunters' bodies
    const ppl = c.people as Person[]; ppl.length = 0;
    this.player.x = feet.x; this.player.z = feet.z; ppl.push(this.player);
    for (const b of this.crowd.bodies.values()) if (b.shown) ppl.push({ x: b.pos.x, z: b.pos.z, r: 0.34 });
    this.town.tick(dt, c);
    this.folkPeople.length = 0;
    for (const f of this.town.folk) this.folkPeople.push({ x: f.x, z: f.z, r: 0.3 });
    for (let i = 0; i < this.townIts.length; i++) {
      const it = this.townIts[i], f = this.town.folk[i];
      if (it.pos.x === f.x && it.pos.z === f.z) continue;
      const y = this.d.world.floorY(f.x, it.pos.y + 1.2, f.z) ?? groundHeight(f.x, f.z);
      it.pos.x = f.x; it.pos.z = f.z; it.pos.y = y;
    }
  }

  /** The horn-talk panel, once the HUD's root is up. `phone`: start it folded. */
  attachUI(root: HTMLElement, phone: boolean, blocked: () => boolean): void {
    if (this.chat && !this.chatUI) this.chatUI = new ChatUI(root, this.chat, phone, blocked);
  }

  /** Hunters answering a happening who are within 40 m of its place (they make its waves bigger). */
  private came(loc: string): number {
    const p = locPos(loc), h = this.herald;
    if (!p || !h) return 0;
    return this.sim.hunters.filter((q) => h.answering.includes(q.def.id) && Math.hypot(q.x - p.x, q.z - p.z) < 40).length;
  }

  /** The interact prompt Life wants, if any (helping a wounded hunter up, opening a cache). */
  get prompt(): string | null { return this.fight?.prompt ?? this.finds?.prompt ?? null; }
  /** The interact key: true if Life used it. */
  use(): boolean { return (this.fight?.use() ?? false) || (this.finds?.use() ?? false); }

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
    // the walk grid bakes a slice a frame where people are (lane N)
    if (this.nav?.busy) this.nav.pump(this.town ? 1.5 : 4);
    this.crowd.update(dt, feet, cam, floor);
    this.fight?.update(dt, feet);
    if (this.herald) {
      this.herald.scale((loc) => this.came(loc));
      this.herald.update(dt, feet);
      this.column(dt);
    }
    // the hunters' sighting calls are surface news: they wait while the hunter is below, indoors, riding or at a boss
    this.chat?.update(dt, feet, !floor || eventsWait(this.d.fight?.game.happenings.where ?? null, 'forest'));
    this.chatUI?.update(!floor);
    this.workTime += dt;
    if(this.d.world.ready?.('forest')!==false)this.rounds(dt,feet);
    if (this.d.npcs) this.stations.update(dt,feet,this.d.npcs,this.d.world,id=>!!TASKS[id],this.talkWith);
    this.finds?.update(feet, floor);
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
    // a townsperson's word to a neighbour, over their head
    if (this.town) for (let i = 0; i < this.town.folk.length; i++) {
      const f = this.town.folk[i], it = this.townIts[i];
      if (!f.say) continue;
      this.markers.push({ id: 'say:' + f.id + ':' + f.say, pos: { x: f.x, y: it.pos.y + 2.0, z: f.z }, name: '\u201c' + f.say + '\u201d', title: '', kind: 'thing', range: 18 });
    }
    // places a hunter marked on the horn-talk
    if (this.chat) for (let i = 0; i < this.chat.marks.length; i++) {
      const cm = this.chat.marks[i];
      const m = this.cMarks[i] ??= { id: 'sighting:' + i, pos: cm.pos, name: '', title: 'Marked by a hunter', kind: 'npc', mark: '!' };
      m.pos = cm.pos; m.name = cm.name; this.markers.push(m);
    }
    // the happening's mark on both maps (and its plate up close)
    const hm = this.herald?.mark;
    if (hm) {
      this.hMark.id = 'happening:' + hm.id; this.hMark.name = hm.name; this.hMark.title = hm.inS > 1 ? `Starts in ${Math.ceil(hm.inS)} s` : 'Happening now';
      this.hMark.pos = hm.pos; this.markers.push(this.hMark);
    }
  }
}
