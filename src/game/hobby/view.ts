// The hobbies in the world (lane V): gathering nodes, the benches, hidden caches and the realms'
// puzzles. Stand-in shapes from the kit's own pieces and the quest props (src/world/actors.ts
// `prop`), for the lead to dress: every group is named 'hobby:<what>:<kind>'. One prompt at a time,
// used with E or F or a tap (no held key, no drag): a harvest takes HARVEST_TIME and stops if the
// hunter moves or is hit. main.ts makes one HobbyView, calls update() each frame, reads `prompt`,
// `markers` and `dist`, and calls use() on the interact key.
import * as THREE from 'three';
import type { Game } from '../game';
import type { EventBus } from '../events';
import type { DialogueLine, Realm } from '../types';
import type { Marker } from '../../ui/hud';
import type { Physics } from '../../core/physics';
import { ITEMS } from '../data';
import { Kit, ANCHORS } from '../../world/kit';
import { prop } from '../../world/actors';
import { audio } from '../../audio/audio';
import {
  BENCHES, BENCH_REACH, CACHE_REACH, CACHE_SENSE, HARVEST_DRIFT, HARVEST_REACH, HARVEST_TIME, NODE_KINDS, NODE_SEE, PUZZLE_REACH,
  RECIPE_BY_ID, type BenchId, type NodeKind,
} from './data';
import { layRealm, type CacheSite, type NodeSite, type PuzzleSite, type RealmRoutes, type SiteProbe } from './lay';
import { physicsProbe } from './probe';
import { pieceLabel } from './puzzles';
import type { Gift } from './hobby';
import { HOBBY_MARKS } from '../../ui/hobbymarks';

const SHOW = 60;
/** "the Smuggler's Crate" reads wrong: a name with an owner takes no article. */
const the = (name: string): string => (/'s /.test(name) ? name : 'the ' + name);
const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const REALMS: Realm[] = ['forest', 'mines', 'canopy', 'heartwood'];

export interface HobbyDeps {
  game: Game; bus: EventBus; scene: THREE.Object3D; physics: Physics;
  routes: RealmRoutes;
  /** show lines in the talk box (a puzzle's note) */
  say: (lines: DialogueLine[]) => void;
  /** open the crafting panel at a bench */
  bench: (id: BenchId) => void;
}

/** A node's stand-in: a few kit pieces in the materials the world already has. */
function nodeShape(kind: NodeKind): THREE.Group {
  const k = new Kit(0, 0, 0, 0);
  switch (kind) {
    case 'herb':   // a clump of grey-green stems with pale heads
      for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.12 + (i % 3) * 0.08; k.log('mosswood', 0, 0, 0, Math.sin(a) * r * 2.4, 0.38 + (i % 2) * 0.12, Math.cos(a) * r * 2.4, 0.025, { seg: 4, r2: 0.012, solid: false }); k.box('pale', Math.sin(a) * r * 2.4, 0.42 + (i % 2) * 0.12, Math.cos(a) * r * 2.4, 0.08, 0.05, 0.08, { yaw: a, solid: false }); }
      break;
    case 'resin':  // amber weeping from a cut in the bark, at chest height (the node stands at the trunk's face)
      k.box('bark', 0, 1.15, -0.05, 0.28, 0.5, 0.06, { solid: false });
      for (let i = 0; i < 4; i++) k.log('ember', -0.08 + i * 0.05, 1.3 - i * 0.04, 0, -0.07 + i * 0.05, 0.85 - i * 0.1, 0.02, 0.025, { seg: 5, r2: 0.04, solid: false });
      k.box('ember', 0, 0.82, 0.02, 0.16, 0.08, 0.08, { solid: false });
      break;
    case 'ore':    // a seam of red-black ore in a knee-high rock
      k.stone('rock', 0, 0.35, 0, 0.9, 0.7, 0.7, 0.4);
      for (let i = 0; i < 4; i++) k.box('rust', -0.25 + i * 0.17, 0.3 + (i % 2) * 0.22, 0.33, 0.16, 0.12, 0.08, { yaw: i * 0.7, roll: i * 0.5, solid: false });
      break;
    case 'crystal': // a crust of glowing crystal points
      k.stone('rock', 0, 0.18, 0, 0.7, 0.36, 0.6, 1.1);
      for (let i = 0; i < 6; i++) { const a = i * 1.05; k.box('moon', Math.sin(a) * 0.18, 0.45 + (i % 3) * 0.08, Math.cos(a) * 0.18, 0.08, 0.5 + (i % 2) * 0.25, 0.08, { yaw: a, pitch: Math.sin(a) * 0.35, roll: Math.cos(a) * 0.35, solid: false }); }
      break;
    case 'silverleaf': // a sprig of silver leaves on a twig, set in the deck's moss
      k.log('mosswood', 0, 0, 0, 0.05, 0.7, 0.02, 0.03, { seg: 5, solid: false });
      for (let i = 0; i < 6; i++) { const a = i * 1.1, y = 0.3 + i * 0.07; k.box('silver', Math.sin(a) * 0.12, y, Math.cos(a) * 0.12, 0.16, 0.012, 0.07, { yaw: a, roll: 0.4, solid: false }); }
      break;
    case 'sap':    // a weep of sap down a bark plate where a deck is pinned to the trunk
      k.box('bark', 0, 0.6, 0, 0.5, 1.2, 0.1, { solid: false });
      for (let i = 0; i < 3; i++) k.log('ember', -0.12 + i * 0.12, 1.0 - i * 0.1, 0.06, -0.1 + i * 0.12, 0.25, 0.08, 0.03, { seg: 5, r2: 0.05, solid: false });
      break;
    case 'amber':  // beads of amber in a knot of the inner wood, one glowing
      k.stone('bark', 0, 0.3, 0, 0.6, 0.6, 0.45, 0.7);
      for (let i = 0; i < 5; i++) k.box(i === 2 ? 'glow' : 'ember', -0.2 + i * 0.1, 0.35 + (i % 2) * 0.15, 0.22, 0.1, 0.1, 0.08, { yaw: i, solid: false });
      break;
  }
  return k.finish(null, 'hobby:node:' + kind);
}

/** A small lit mark for a set piece (a lit lantern, an open valve). */
function litMark(): THREE.Group { const k = new Kit(0, 0, 0, 0); k.box('glow', 0, 0, 0, 0.18, 0.18, 0.18, { solid: false }); return k.finish(null, 'hobby:lit'); }

interface Spot {
  kind: 'node' | 'bench' | 'cache' | 'piece' | 'note' | 'chest';
  id: string; realm: Realm; x: number; y: number; z: number; reach: number;
  obj: THREE.Object3D | null;
  node?: NodeSite; bench?: BenchId; cache?: CacheSite; puzzle?: PuzzleSite; piece?: number;
}

export class HobbyView {
  readonly group = new THREE.Group();
  readonly spots: Spot[] = [];
  readonly nodes: NodeSite[] = [];
  readonly caches: CacheSite[] = [];
  readonly puzzles: PuzzleSite[] = [];
  /** HUD markers (name plates and the minimap), rebuilt by update() */
  readonly markers: Marker[] = [];
  /** the interact prompt this view wants, if any */
  prompt: string | null = null;
  /** how far the hunter stands from what the prompt is for (main.ts weighs it against the director's focus) */
  dist = Infinity;
  /** caches sensed this session (within CACHE_SENSE m): marked on the maps until opened */
  readonly sensed = new Set<string>();
  private near: Spot | null = null;
  private harvesting: { spot: Spot; t: number; x: number; z: number } | null = null;
  private readonly lit = new Map<string, THREE.Object3D>();
  private readonly plates = new Map<string, Marker>();
  private realm: Realm = 'forest';
  private readonly probe: SiteProbe;
  private readonly laid = new Set<Realm>();

  constructor(private readonly d: HobbyDeps) {
    this.group.name = 'hobby';
    this.probe = physicsProbe(d.physics);
    for (const b of Object.values(BENCHES)) {
      const a = ANCHORS[b.anchor]; if (!a) continue;
      this.add({ kind: 'bench', id: 'bench:' + b.id, realm: b.realm, x: a.x, y: a.y, z: a.z, reach: BENCH_REACH, obj: null, bench: b.id });
    }
    d.scene.add(this.group);
    d.bus.on('playerHurt', () => this.stop('You flinch and drop what you were gathering.'));
    this.marks();
  }

  /** Lay a realm's hobbies the first time the hunter is in it (the forest about 80 ms, a realm a few):
   *  the cost falls in the realm's entry, not in the game's start. */
  private layOut(realm: Realm): void {
    if (this.laid.has(realm)) return;
    this.laid.add(realm);
    const r = layRealm(realm, this.d.routes, this.probe);
    this.nodes.push(...r.nodes); this.caches.push(...r.caches); if (r.puzzle) this.puzzles.push(r.puzzle);
    for (const n of r.nodes) this.add({ kind: 'node', id: n.id, realm: n.realm, x: n.x, y: n.y, z: n.z, reach: HARVEST_REACH, obj: this.place(nodeShape(n.kind), n.x, n.y, n.z, n.yaw), node: n });
    for (const c of r.caches) this.add({ kind: 'cache', id: c.id, realm: c.realm, x: c.x, y: c.y, z: c.z, reach: CACHE_REACH, obj: this.place(this.named(prop('cache'), 'hobby:cache:' + c.id), c.x, c.y, c.z, c.yaw), cache: c });
    for (const p of r.puzzle ? [r.puzzle] : []) {
      p.pieces.forEach((s, i) => {
        const o = this.place(this.named(prop(p.def.prop), `hobby:piece:${p.def.prop}`), s.x, s.y, s.z, s.yaw);
        this.add({ kind: 'piece', id: s.id, realm: p.realm, x: s.x, y: s.y, z: s.z, reach: PUZZLE_REACH, obj: o, puzzle: p, piece: i });
        if (p.def.kind === 'order') { const m = litMark(); m.position.set(s.x, s.y + (p.def.prop === 'lantern' ? 1.56 : 1.3), s.z); m.visible = false; this.group.add(m); this.lit.set(s.id, m); }
      });
      this.add({ kind: 'note', id: p.note.id, realm: p.realm, x: p.note.x, y: p.note.y, z: p.note.z, reach: PUZZLE_REACH, obj: this.place(this.named(prop('scroll'), 'hobby:note'), p.note.x, p.note.y, p.note.z, p.note.yaw), puzzle: p });
      this.add({ kind: 'chest', id: p.chest.id, realm: p.realm, x: p.chest.x, y: p.chest.y, z: p.chest.z, reach: CACHE_REACH + 0.4, obj: this.place(this.named(prop('vault'), 'hobby:chest'), p.chest.x, p.chest.y, p.chest.z, p.chest.yaw), puzzle: p });
    }
    this.refresh();
  }
  /** Every realm laid at once (tests and debugging: `__ph.hobby.layAll()`). */
  layAll(): void { for (const realm of REALMS) this.layOut(realm); }

  private named(g: THREE.Group, name: string): THREE.Group { g.name = name; return g; }
  private place(g: THREE.Group, x: number, y: number, z: number, yaw: number): THREE.Group {
    g.position.set(x, y, z); g.rotation.y = yaw; g.visible = false; this.group.add(g); return g;
  }
  private add(s: Spot): void { if (s.obj) s.obj.userData = { hobby: s.id, kind: s.kind }; this.spots.push(s); }

  /** Bring the world in line with the saved state (after a load): open chests, turned stones, lit lamps. */
  refresh(): void {
    const h = this.d.game.hobby;
    for (const p of this.puzzles) {
      const st = h.puzzle(p.def.id);
      p.pieces.forEach((s, i) => {
        const sp = this.spots.find((q) => q.id === s.id);
        if (p.def.kind === 'turn' && sp?.obj) sp.obj.rotation.y = this.faceYaw(p, i, st.s[i]);
        const m = this.lit.get(s.id); if (m) m.visible = p.def.kind === 'order' && st.s[1 + i] === 1;
      });
    }
    this.marks();
  }
  /** The yaw that turns piece i to its face f: toward the landmark it names, or a quarter turn a face. */
  private faceYaw(p: PuzzleSite, i: number, f: number): number {
    const s = p.pieces[i], at = p.def.faceAt?.[f];
    return at ? Math.atan2(at[0] - s.x, at[1] - s.z) : s.yaw + f * Math.PI / 2;
  }

  // ---------------------------------------------------------------------------------------------
  /** Per frame. `realm`: where the hunter is (the director's area). */
  update(dt: number, feet: THREE.Vector3, realm: Realm): void {
    const g = this.d.game, h = g.hobby, now = g.playTime;
    this.realm = realm;
    this.layOut(realm);
    if (!this.harvesting) { this.feetX = feet.x; this.feetZ = feet.z; }
    if (this.harvesting) {
      const hv = this.harvesting;
      if (Math.hypot(feet.x - hv.x, feet.z - hv.z) > HARVEST_DRIFT) this.stop('You moved: gathering stopped.');
      else if ((hv.t += dt) >= HARVEST_TIME) this.finish(hv.spot);
    }
    this.near = null; this.dist = Infinity;
    for (const s of this.spots) {
      const dx = s.x - feet.x, dz = s.z - feet.z, dy = s.y - feet.y, d = Math.hypot(dx, dz);
      const here = s.realm === realm && Math.abs(dy) < 6;
      if (s.obj) {
        let show = here && d < SHOW;
        if (s.kind === 'node') show &&= h.ready(s.id, now);
        if (s.kind === 'chest') show &&= h.puzzle(s.puzzle!.def.id).done;
        s.obj.visible = show;
      }
      if (!here) continue;
      if (s.kind === 'cache' && d < CACHE_SENSE && !h.caches.has(s.id) && !this.sensed.has(s.id)) {
        this.sensed.add(s.id); this.marks();
        this.d.bus.emit('toast', { text: h.heard.has(s.id) ? `${cap(the(s.cache!.def.name))} should be close: it is marked on your map.` : 'Something is hidden near here: marked on your map.', kind: 'info' });
      }
      if (d > s.reach || Math.abs(dy) > 2.2 || !this.usable(s)) continue;
      if (d < this.dist) { this.dist = d; this.near = s; }
    }
    this.prompt = this.harvesting ? `Gathering ${NODE_KINDS[this.harvesting.spot.node!.kind].name}…` : this.near ? this.verb(this.near) : null;
    if (this.harvesting) this.dist = 0;
    this.plateList(feet, realm);
  }

  private usable(s: Spot): boolean {
    const h = this.d.game.hobby;
    switch (s.kind) {
      case 'node': return h.ready(s.id, this.d.game.playTime);
      case 'cache': return !h.caches.has(s.id);
      case 'chest': { const st = h.puzzle(s.puzzle!.def.id); return st.done && !st.opened; }
      case 'piece': return !h.puzzle(s.puzzle!.def.id).done;
      default: return true;
    }
  }

  private verb(s: Spot): string {
    const h = this.d.game.hobby;
    switch (s.kind) {
      case 'node': return NODE_KINDS[s.node!.kind].verb;
      case 'bench': return BENCHES[s.bench!].verb;
      case 'cache': return `Open ${the(s.cache!.def.name)}`;
      case 'note': return `Read ${s.puzzle!.def.note.title.replace(/^A /, 'the ')}`;
      case 'chest': return 'Open the chest';
      case 'piece': { const p = s.puzzle!.def, st = h.puzzle(p.id); return p.kind === 'turn' ? `Turn ${p.pieces[s.piece!].replace(/^The /, 'the ')} (it faces ${p.faces?.[st.s[s.piece!]]})` : `${p.prop === 'lantern' ? 'Light' : 'Open'} the ${p.pieces[s.piece!].toLowerCase()}`; }
    }
  }

  /** The interact key: true if this view used it. */
  use(): boolean {
    if (this.harvesting) return true;   // already at it: the key does nothing more
    const s = this.near; if (!s) return false;
    const g = this.d.game, h = g.hobby, p = g.player;
    switch (s.kind) {
      case 'node': this.harvesting = { spot: s, t: 0, x: this.feetX, z: this.feetZ }; this.prompt = `Gathering ${NODE_KINDS[s.node!.kind].name}…`; sfx('rope_creak', 0.4); return true;
      case 'bench': this.d.bench(s.bench!); return true;
      case 'cache': { const got = h.openCache(s.cache!.def, p); this.tell(`You open ${the(s.cache!.def.name)}.`, got); sfx('chest_open'); this.marks(); return true; }
      case 'note': { h.readNote(s.puzzle!.def.id); this.d.say(s.puzzle!.def.note.lines); return true; }
      case 'chest': { const got = h.openPuzzle(s.puzzle!.def.id, p); this.tell(`The ${s.puzzle!.def.name} give up their store.`, got); sfx('chest_open'); this.marks(); return true; }
      case 'piece': {
        const pz = s.puzzle!, def = pz.def, r = h.pressPiece(def.id, s.piece!, p), st = h.puzzle(def.id);
        this.refresh();
        if (r === 'reset') { sfx('ui_error'); this.line(def.prop === 'lantern' ? 'A gust puts every lantern out.' : 'The pipes hiss, and every valve spins shut.', 'warn'); }
        else if (r === 'solved') { sfx('gate_rumble'); this.line(`${def.name}: solved. Something opens nearby.`, 'good'); }
        else if (r === 'turned') { sfx('door_stone', 0.6); this.line(pieceLabel(def, st, s.piece!), ''); }
        else if (r === 'set') sfx(def.prop === 'lantern' ? 'ui_tap' : 'lever_pull', 0.7);
        return true;
      }
    }
    return false;
  }
  /** where the feet were at the last update (a harvest's drift is measured from there) */
  private feetX = 0; private feetZ = 0;

  private finish(s: Spot): void {
    this.harvesting = null;
    const g = this.d.game, got = g.hobby.harvest(s.node!, g.playTime, g.player);
    if (got.length) { sfx('loot_common', 0.7); this.tell('', got); }
  }
  private stop(why: string): void { if (!this.harvesting) return; this.harvesting = null; this.line(why, 'warn'); }

  private tell(head: string, got: Gift[]): void {
    const parts = got.map((x) => x.item === 'coin' ? `${x.n} silver` : x.item.startsWith('recipe:') ? `the recipe for ${RECIPE_BY_ID[x.item.slice(7)]?.name ?? x.item}` : `${ITEMS[x.item]?.name ?? x.item}${x.n > 1 ? ' ×' + x.n : ''}`);
    this.line(head + (parts.length ? (head ? ' ' : '') + parts.join(', ') : ''), 'good');
  }
  private line(text: string, kind: '' | 'good' | 'warn'): void { if (text) this.d.bus.emit('toast', { text, kind: kind === '' ? 'info' : kind }); }

  // ---------------------------------------------------------------------------------------------
  /** Name plates within NODE_SEE (nodes), benches and puzzles nearby; sensed caches on the minimap. */
  private plateList(feet: THREE.Vector3, realm: Realm): void {
    const h = this.d.game.hobby, now = this.d.game.playTime;
    this.markers.length = 0;
    for (const s of this.spots) {
      if (s.realm !== realm) continue;
      const d = Math.hypot(s.x - feet.x, s.z - feet.z); if (d > CACHE_SENSE + 5 || Math.abs(s.y - feet.y) > 8) continue;
      let name = '', range = NODE_SEE;
      if (s.kind === 'node') { if (!h.ready(s.id, now)) continue; name = NODE_KINDS[s.node!.kind].name; }
      else if (s.kind === 'bench') { name = BENCHES[s.bench!].name; range = 12; }
      else if (s.kind === 'cache') { if (h.caches.has(s.id) || !this.sensed.has(s.id)) continue; name = 'Hidden cache'; range = 6; }
      else if (s.kind === 'piece') { const st = h.puzzle(s.puzzle!.def.id); if (st.done) continue; name = pieceLabel(s.puzzle!.def, st, s.piece!); range = 9; }
      else if (s.kind === 'note') { name = s.puzzle!.def.name; range = 10; }
      else if (s.kind === 'chest') { if (!this.usable(s)) continue; name = 'A chest, unlocked'; range = 12; }
      let m = this.plates.get(s.id);
      if (!m) { m = { id: 'hobby:' + s.id, pos: { x: s.x, y: s.y, z: s.z }, name, title: '', kind: 'thing', range }; this.plates.set(s.id, m); }
      m.name = name; m.range = range; this.markers.push(m);
    }
  }

  /** The maps' marks (src/ui/hobbymarks.ts): benches and puzzles always, caches once found or sensed. */
  private marks(): void {
    const h = this.d.game.hobby;
    HOBBY_MARKS.length = 0;
    for (const s of this.spots) {
      if (s.kind === 'bench') HOBBY_MARKS.push({ id: s.id, kind: 'bench', name: BENCHES[s.bench!].name, x: s.x, y: s.y, z: s.z });
      else if (s.kind === 'note') HOBBY_MARKS.push({ id: s.id, kind: 'puzzle', name: s.puzzle!.def.name + (h.puzzle(s.puzzle!.def.id).done ? ' (solved)' : ''), x: s.x, y: s.y, z: s.z });
      else if (s.kind === 'cache' && (h.caches.has(s.id) || this.sensed.has(s.id))) HOBBY_MARKS.push({ id: s.id, kind: h.caches.has(s.id) ? 'cache-found' : 'cache', name: h.caches.has(s.id) ? s.cache!.def.name : 'Hidden cache', x: s.x, y: s.y, z: s.z });
    }
  }

  /** Debug and tests: the spot of an id. */
  spot(id: string): Spot | undefined { return this.spots.find((s) => s.id === id); }
  get realmNow(): Realm { return this.realm; }
}

function sfx(id: Parameters<typeof audio.play>[0], volume = 0.8): void { try { audio.play(id, { volume }); } catch { /* audio not unlocked yet */ } }
