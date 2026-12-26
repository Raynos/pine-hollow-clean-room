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
import { Parties } from './partyview';
import { ChatUI } from './chatui';
import { FindsView } from './findsview';
import { locPos } from '../../world/locs';
import { audio } from '../../audio/audio';
import { Crowd, type CrowdWorld } from './crowd';
import { Stations, duty, type WorkPose } from './stations';
import { Town, roundsFor, pathLen, type TownCtx, type TownDef, type Person, type Post } from './town';
import { WalkGrid, NEED } from './walkgrid';
import { HUBS, lodgeHunterSpots, TACK_STAND, type HubDef } from './hubs';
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
  readonly parties: Parties | null;
  chatUI: ChatUI | null = null;
  /** the finds on the walk: caches, hidden paths, sights */
  readonly finds: FindsView | null;
  /** the forest floor's townsfolk on their rounds (the lodge's, the mill's, the sawmill's and the rest),
   *  made once their homes are placed (lane R4-C: one of the groups below) */
  town: Town | null = null;
  townIts: Interactable[] = [];
  /** lane R4-C: everyone's rounds, one group per walking floor: the forest floor (all its settlements), and
   *  each settlement in the mines and the crowns on a walk grid of its own */
  readonly groups: TownGroup[] = [];
  private readonly byRef = new Map<string, { g: TownGroup; i: number }>();
  private readonly stations = new Stations();
  private workTime = 0;
  private camp?: TownDef;
  private readonly townCtx: TownCtx = { player: { x: 0, z: 0 }, threats: [], business: new Set(), people: [] };
  /** where people walk (lane N): baked round the settlements and wherever a hunter's body walks */
  readonly nav: WalkGrid | null;
  /** lane R: the townsperson the player is talking with (an NPC ref): they stop and face the player */
  talkWith: string | null = null;
  /** the townsfolk as people the hunters keep clear of */
  private readonly folkPeople: Person[] = [];
  private readonly player: Person = { x: 0, z: 0, r: 0.35 };
  private readonly threats: { x: number; y: number; z: number; t: number }[] = [];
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
    this.sim.spotsFor('lodge', lodgeHunterSpots());   // lane R4-C: the lodge's hunters at home sit on its benches and stand at its board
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
    this.parties = d.fight && this.chat ? new Parties(d.fight.game, ground, this.chat, w.los.bind(w)) : null;
    if (this.parties) d.scene.add(this.parties.group);
    this.finds = d.fight ? new FindsView(d.fight.game, d.fight.bus, groundHeight, d.seed ?? 1) : null;
    if (this.finds) d.scene.add(this.finds.group);
    // the noise of a fight: shots that hit, and the hunters' shots (the townsfolk flinch from them)
    d.fight?.bus.on('enemyHit', (e) => this.threats.push({ x: e.info.pos.x, y: e.info.pos.y, z: e.info.pos.z, t: 3 }));
    d.fight?.bus.on('hunterShot', (e) => this.threats.push({ x: e.pos.x, y: e.pos.y, z: e.pos.z, t: 3 }));
  }

  /** For src/world/actors.ts: a townsperson's facing (sim yaw) and pace, or null if not on rounds. */
  walkOf(ref: string): WorkPose | null {
    const r = this.byRef.get(ref), f = r?.g.town?.folk[r.i];
    if (!f) return this.stations.state(ref);
    if (ref === 'tanner' && this.camp) {
      const { x,z,yaw } = TACK_STAND;
      if (!f.speed && Math.hypot(f.x-x, f.z-z) < 0.14 && f.calm > 4)
        return { speed: 0, pose: 'tack', activity: 'bench', yaw, phase: this.workTime };
    }
    // lane R4-C: what their day says they do (an idle, a stop's task, carrying, sweeping), else the duty list
    f.activity = f.pose === 'talk' ? 'talk' : f.act && f.act !== 'stand' ? f.act : duty(f.id, f.post);
    f.serving = f.pose === 'look' && f.post === 0 && !!NPCS[ref]?.vendor?.length;
    f.phase = this.workTime + f.id.length;
    return f;
  }

  /** lane R4-C: is this townsperson out on their task loop (null: not on rounds)? */
  loopOf(ref: string): boolean | null { const r = this.byRef.get(ref); return r?.g.town ? r.g.town.looping(ref) : null; }

  /** lane R4-C: sort every NPC into the floor they walk on (once, when the director has them all). */
  private group(): void {
    const its = this.d.npcs; if (!its || this.groups.length) return;
    for (const it of its) {
      if (it.kind !== 'npc' || !NPCS[it.ref]) continue;
      const key = it.realm === 'forest' ? 'forest' : NPCS[it.ref].loc;
      let g = this.groups.find((q) => q.key === key);
      if (!g) { g = { key, realm: it.realm, its: [], defs: [], town: null, nav: null, y: 0, cx: 0, cz: 0, hub: undefined }; this.groups.push(g); }
      this.byRef.set(it.ref, { g, i: g.its.length }); g.its.push(it);
      g.hub ??= Object.values(HUBS).find((h) => h.loc === NPCS[it.ref].loc && h.realm === it.realm);
    }
  }

  /** One group's rounds: once its realm stands and its people are placed, bake its walk grid round their
   *  homes and its hub's spots, plan one person a frame, then make its Town. True once it has one. */
  private build(g: TownGroup): boolean {
    if (g.town) return true;
    if (this.d.world.ready?.(g.realm as 'forest') === false) return false;
    if (g.its.some((it) => it.pos.x === 0 && it.pos.z === 0)) return false;   // wait until the sites have placed them all
    if (!g.nav) {
      const ys = g.its.map((it) => it.pos.y).sort((a, b) => a - b);
      g.y = ys[ys.length >> 1];
      g.cx = g.its.reduce((a, it) => a + it.pos.x, 0) / g.its.length; g.cz = g.its.reduce((a, it) => a + it.pos.z, 0) / g.its.length;
      if (g.realm === 'forest') g.nav = this.nav;
      else if (this.d.world.physics) g.nav = new WalkGrid(walkProbe(this.d.world.physics, g.y));
      if (!g.nav) return false;
    }
    const nav = g.nav, spots = g.hub ? Object.values(g.hub.spots) : [];
    for (const it of g.its) nav.want(it.pos.x, it.pos.z, 16);
    for (const q of spots) nav.want(q.x, q.z, 4);
    if (g.its.some((it) => !nav.known(it.pos.x - 14, it.pos.z - 14) || !nav.known(it.pos.x + 14, it.pos.z + 14) || !nav.known(it.pos.x - 14, it.pos.z + 14) || !nav.known(it.pos.x + 14, it.pos.z - 14))) return false;
    if (spots.some((q) => !nav.known(q.x, q.z))) return false;
    // a post must be in plain sight from home at waist height (no stall, fence or wall between)
    const w = this.d.world, clear = (it: Interactable) => (x: number, z: number): boolean => {
      const y = w.floorY(x, it.pos.y + 1.2, z) ?? groundHeight(x, z);
      return Math.abs(y - it.pos.y) < 1.2 && w.los(it.pos.x, it.pos.y + 0.8, it.pos.z, x, y + 0.8, z);
    };
    // plan one person's rounds per frame; later people avoid all earlier posts, in the original order
    const it = g.its[g.defs.length], plan = g.hub?.plans.find((p) => p.id === it.ref);
    const def = plan && g.hub ? planned(g.hub, plan, it, nav) : null;
    if (def) g.defs.push(def);
    else {
      const taken: { x: number; z: number }[] = g.its.map((q) => ({ x: q.pos.x, z: q.pos.z }));
      for (const d of g.defs) taken.push(...d.posts.slice(1));
      const avoid = taken.filter((q) => q.x !== it.pos.x || q.z !== it.pos.z);
      const r = roundsFor(it.ref, { x: it.pos.x, z: it.pos.z }, this.d.seed ?? 1, clear(it), avoid, nav, g.realm !== 'forest');
      const ds = [0, 1, 2].map((k) => duty(it.ref, k)).filter((a) => a !== 'carry');   // two idles at home (carrying is for the way between)
      r.idles = [ds[0], ds[1] ?? 'stand'];
      g.defs.push(r);
    }
    if (g.defs.length < g.its.length) return false;
    g.town = new Town(g.defs, this.d.seed ?? 1, nav, (g.hub ?? HUBS.lodge).chatter, g.realm !== 'forest');
    if (g.key === 'forest') { this.town = g.town; this.townIts = g.its; }
    return true;
  }

  /** The townsfolk's rounds: positions move the director's NPCs (so their markers and talk follow). */
  private rounds(dt: number, feet: THREE.Vector3, floor: boolean): void {
    if (!this.d.npcs) return;
    this.group();
    for (let i = this.threats.length - 1; i >= 0; i--) if ((this.threats[i].t -= dt) <= 0) this.threats.splice(i, 1);
    // the walk grids of the floors off the forest bake a slice a frame (one grid a frame, harder near the player)
    let pumped = false;
    for (const g of this.groups) {
      if (this.build(g) || pumped || !g.nav || g.nav === this.nav || !g.nav.busy) continue;
      g.nav.pump(Math.hypot(feet.x - g.cx, feet.y - g.y, feet.z - g.cz) < 140 ? 3 : 1); pumped = true;
    }
    const tanner = this.byRef.get('tanner'), lodge = !!this.d.fight?.game.tannerAtLodge;
    if (tanner && this.town && lodge !== !!this.camp && this.talkWith !== 'tanner') {
      const i = tanner.i;
      if (lodge) {
        const {x,z} = TACK_STAND;
        this.camp = this.town.defs[i];
        this.town.repost(i,{id:'tanner',home:{x,z},posts:[{x,z,task:'fit quiet tack',dur:[8,12]}],idles:['bench','bench']});
      } else {
        this.town.repost(i,this.camp!);
        this.camp = undefined;
      }
      const {x,z} = this.town.defs[i].home;
      this.townIts[i].pos.y = groundHeight(x,z);
    }
    const c = this.townCtx, th = c.threats as { x: number; z: number }[], biz = c.business as Set<string>;
    const sim = this.d.fight?.sim;
    const q = this.d.fight?.game.quests, tq = q?.tracked, tm = tq ? q!.currentMarker(tq) : undefined;
    c.tracked = tm && NPCS[tm] ? tm : undefined; c.talkWith = this.talkWith;
    for (const g of this.groups) {
      const town = g.town; if (!town) continue;
      // the player on this group's floor: the forest floor, or within 20 m of the settlement's level and 140 m of it
      const here = g.realm === 'forest' ? floor : Math.abs(feet.y - g.y) < 20 && Math.hypot(feet.x - g.cx, feet.z - g.cz) < 140;
      if (!here && g.realm !== 'forest') continue;   // nobody sees them: they keep where they are
      c.player.x = here ? feet.x : 1e5; c.player.z = here ? feet.z : 1e5;
      th.length = 0; biz.clear();
      const level = (y: number, x: number, z: number): boolean => g.realm === 'forest' ? floor && Math.abs(y - groundHeight(x, z)) < 12 : Math.abs(y - g.y) < 12;
      for (const t of this.threats) if (level(t.y, t.x, t.z)) th.push(t);
      if (sim) for (const e of sim.enemies) if (e.hp > 0 && (e.state === 'chase' || e.state === 'strafe' || e.state === 'windup' || e.state === 'attack') && level(e.pos.y, e.pos.x, e.pos.z)) th.push(e.pos);
      for (const it of g.its) if (it.mark !== '' || NPCS[it.ref]?.vendor?.length) biz.add(it.ref);   // a quest, or a shop
      // people to keep out of: the player and the hunters' bodies
      const ppl = c.people as Person[]; ppl.length = 0;
      this.player.x = c.player.x; this.player.z = c.player.z; ppl.push(this.player);
      if (g.realm === 'forest') for (const b of this.crowd.bodies.values()) if (b.shown) ppl.push({ x: b.pos.x, z: b.pos.z, r: 0.34 });
      town.tick(dt, c);
      for (let i = 0; i < g.its.length; i++) {
        const it = g.its[i], f = town.folk[i];
        if (it.pos.x === f.x && it.pos.z === f.z) continue;
        const y = this.d.world.floorY(f.x, it.pos.y + 1.2, f.z) ?? (g.realm === 'forest' ? groundHeight(f.x, f.z) : it.pos.y);
        it.pos.x = f.x; it.pos.z = f.z; it.pos.y = y;
      }
    }
    this.folkPeople.length = 0;
    if (this.town) for (const f of this.town.folk) this.folkPeople.push({ x: f.x, z: f.z, r: 0.3 });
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
    this.chatUI?.update(!floor || !!this.talkWith);
    this.workTime += dt;
    this.rounds(dt, feet, floor);
    if (this.d.npcs) this.stations.update(dt,feet,this.d.npcs,this.d.world,id=>this.byRef.has(id),this.talkWith);
    this.finds?.update(feet, floor);
    // plates for the bodies that show
    this.markers.length = 0;
    // a townsperson's word to a neighbour, over their head (on whichever floor the player is)
    for (const g of this.groups) {
      const town = g.town; if (!town) continue;
      if (g.realm === 'forest' ? !floor : Math.abs(feet.y - g.y) > 20) continue;
      for (let i = 0; i < town.folk.length; i++) {
        const f = town.folk[i], it = g.its[i];
        if (!f.say) continue;
        this.markers.push({ id: 'say:' + f.id + ':' + f.say, pos: { x: f.x, y: it.pos.y + 2.0, z: f.z }, name: '\u201c' + f.say + '\u201d', title: '', kind: 'thing', range: 18 });
      }
    }
    this.parties?.update(dt, feet, floor, this.markers, !!this.talkWith || eventsWait(this.d.fight?.game.happenings.where ?? null, 'forest'));
    if (!floor) return;
    for (const h of this.sim.hunters) {
      const b = this.crowd.body(h.def.id);
      if (!h.body || !b?.shown) continue;
      let m = this.plates.get(h.def.id);
      if (!m) { m = { id: 'hunter:' + h.def.id, pos: b.pos, name: h.def.name, title: h.def.title, kind: 'npc', mark: '' }; this.plates.set(h.def.id, m); }
      m.pos = b.seated ? b.seatPos : b.pos;
      this.markers.push(m);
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

/** lane R4-C: one walking floor's people and their rounds. */
export interface TownGroup {
  key: string; realm: Interactable['realm']; its: Interactable[]; defs: TownDef[]; town: Town | null; nav: WalkGrid | null;
  /** the floor's level and the middle of its people's homes */
  y: number; cx: number; cz: number;
  hub: HubDef | undefined;
}

/** A hub person's rounds from their plan: home where they stand (where a person fits), then each stop at
 *  its spot (snapped likewise) that a path reaches from the stop before; a stop with no way there is left
 *  out. Null when no stop is left (the game then plans rounds of its own). */
export function planned(hub: HubDef, plan: HubDef['plans'][number], it: { ref: string; pos: { x: number; z: number } }, nav: Pick<WalkGrid, 'nearest' | 'path'>): TownDef | null {
  // home where they stand, or a step off it; a home with no room to walk from (a porch, a dais's crowd) keeps the game's own rounds
  const h = nav.nearest(it.pos.x, it.pos.z, NEED, 1.0); if (!h) return null;
  const posts: Post[] = [{ x: h[0], z: h[1], task: 'home', dur: [10, 22] }];
  for (const s of plan.loop) {
    const q = hub.spots[s.spot]; if (!q) continue;
    const p = nav.nearest(q.x, q.z, NEED, 2.5); if (!p) continue;
    const prev = posts[posts.length - 1];
    if (Math.hypot(p[0] - prev.x, p[1] - prev.z) < 0.4) continue;
    const way = nav.path(prev.x, prev.z, p[0], p[1], NEED * 0.86, 1);
    if (!way || pathLen(way) > 70) continue;
    posts.push({ x: p[0], z: p[1], task: s.spot, dur: s.dur, act: s.act ?? q.act, fx: q.fx, fz: q.fz, seat: q.seat, carry: s.carry, sweep: s.sweep });
  }
  // and back home from the last stop
  while (posts.length > 1) { const last = posts[posts.length - 1]; if (nav.path(last.x, last.z, h[0], h[1], NEED * 0.86, 1)) break; posts.pop(); }
  if (posts.length < 2) return null;
  return { id: it.ref, home: { x: h[0], z: h[1] }, posts, idles: plan.idles, group: hub.id, want: hub.want };
}
