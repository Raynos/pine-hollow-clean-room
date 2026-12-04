// The finds on the walk in the world (lane F step 7): plain stand-in shapes for each kind, for the
// lead to dress (every group is named 'life:find:<kind>' and carries userData { find, kind, seed }),
// the "Open the cache" prompt, what a cache pays, and a line when the walker comes on a sight or a
// hidden path. Opened caches are kept in game.finds, and the sights and paths come upon in game.sights
// (saved with the game; lane N: they were among the collectibles, and the sights were not kept).
import * as THREE from 'three';
import type { Game } from '../game';
import type { EventBus } from '../events';
import { ITEMS } from '../data';
import { audio } from '../../audio/audio';
import { CACHE_PAY, SIGHT_TEXT, TRAIL_PAY, layFinds, type Find, type SightKind } from './finds';

const SHOW = 70, OPEN_R = 2.2, SEE_R = 10, TRAIL_SEE = 5;

const mat = (c: number, r = 0.9): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color: c, roughness: r });
const M = { wood: mat(0x6b4a2e), dark: mat(0x3d2b1c), iron: mat(0x55524c, 0.6), stone: mat(0x7d7a72), bone: mat(0xd8cfb8, 0.7), cloth: mat(0x9a3a2a), moss: mat(0x55663a) };
const G = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), rock: new THREE.DodecahedronGeometry(1, 0), wheel: new THREE.TorusGeometry(0.5, 0.07, 5, 12) };

function part(g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = false; o.receiveShadow = true; return o;
}

/** The stand-in shape for a kind. Few parts: at most five draws a find. */
function shape(kind: Find['kind'] | 'stone'): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case 'cache':   // a small iron-bound chest under a stone
      g.add(part(G.box, M.wood, 0, 0.22, 0, 0.8, 0.44, 0.5), part(G.box, M.dark, 0, 0.5, 0, 0.82, 0.12, 0.52), part(G.box, M.iron, 0, 0.3, 0.26, 0.12, 0.2, 0.03), part(G.rock, M.stone, 0.75, 0.25, -0.2, 0.4, 0.3, 0.35));
      g.children[1].name = 'lid'; break;
    case 'path':    // a cairn at the road's side: where the hidden path starts
      g.add(part(G.rock, M.stone, 0, 0.25, 0, 0.45, 0.3, 0.45), part(G.rock, M.stone, 0.05, 0.62, 0, 0.32, 0.22, 0.32, 0, 0.6), part(G.rock, M.stone, 0, 0.9, 0.02, 0.2, 0.15, 0.2, 0, 1.2), part(G.box, M.cloth, 0, 1.05, 0, 0.04, 0.3, 0.04)); break;
    case 'view':    // a lookout post with a worn sign
      g.add(part(G.cyl, M.wood, 0, 0.8, 0, 0.08, 1.6, 0.08), part(G.box, M.wood, 0.18, 1.35, 0, 0.5, 0.22, 0.05), part(G.rock, M.stone, -0.6, 0.2, 0.3, 0.6, 0.35, 0.5)); break;
    case 'wreck':   // a cart on its side
      g.add(part(G.box, M.wood, 0, 0.45, 0, 1.8, 0.1, 1.1, 0, 0, Math.PI / 2.3), part(G.box, M.wood, 0.3, 0.2, 0, 1.4, 0.35, 0.9, 0, 0, 0.3), part(G.wheel, M.dark, -0.4, 0.5, 0.65, 1, 1, 1), part(G.wheel, M.dark, 0.7, 0.07, -0.4, 1, 1, 1, Math.PI / 2), part(G.box, M.wood, 1.3, 0.1, 0.2, 1.4, 0.08, 0.08, 0, 0.5)); break;
    case 'carcass': // a ribcage and a skull in the grass
      for (let i = 0; i < 4; i++) g.add(part(G.wheel, M.bone, i * 0.22 - 0.3, 0.15, 0, 0.5, 0.6, 0.6, 0, Math.PI / 2));
      g.add(part(G.box, M.bone, 0.65, 0.12, 0, 0.32, 0.18, 0.2)); break;
    case 'shrine':  // a carved post on a stone, a ribbon
      g.add(part(G.rock, M.stone, 0, 0.2, 0, 0.6, 0.3, 0.6), part(G.box, M.wood, 0, 0.95, 0, 0.22, 1.2, 0.22), part(G.box, M.cloth, 0.13, 1.25, 0, 0.02, 0.4, 0.12), part(G.rock, M.moss, 0.5, 0.1, 0.4, 0.2, 0.14, 0.2)); break;
    case 'stone':   // a marker stone along a hidden path
      g.add(part(G.rock, M.stone, 0, 0.12, 0, 0.22, 0.16, 0.2)); break;
  }
  return g;
}

interface Placed { f: Find; obj: THREE.Group; seen: boolean; stones?: THREE.Group; end?: THREE.Group }

export class FindsView {
  readonly finds: Find[];
  readonly group = new THREE.Group();
  private readonly list: Placed[] = [];
  private near: { id: string; x: number; z: number; obj: THREE.Group; trail: boolean } | null = null;
  private nearD = Infinity; private opened = false;

  constructor(private readonly game: Game, private readonly bus: EventBus, private readonly ground: (x: number, z: number) => number, seed = 1) {
    this.finds = layFinds(seed);
    this.group.name = 'life:finds';
    for (const f of this.finds) {
      const obj = shape(f.kind); this.dress(obj, f, f.x, f.z);
      const p: Placed = { f, obj, seen: false };
      if (f.trail) {
        // stones every other point along the trail (hidden till the walker finds the cairn), and the cache at its end
        p.stones = new THREE.Group(); p.stones.visible = false; p.stones.name = 'life:find:path-stones';
        f.trail.forEach(([x, z], i) => { if (i && i % 2 === 0 && i < f.trail!.length - 1) { const s = shape('stone'); s.position.set(x, this.ground(x, z), z); p.stones!.add(s); } });
        const [ex, ez] = f.trail.at(-1)!;
        p.end = shape('cache'); this.dress(p.end, { ...f, id: f.id + ':end', kind: 'cache' }, ex, ez);
        this.group.add(p.stones, p.end);
      }
      this.group.add(obj); this.list.push(p);
    }
    this.open();
  }

  private dress(obj: THREE.Group, f: Find, x: number, z: number): void {
    obj.name = 'life:find:' + f.kind; obj.userData = { find: f.id, kind: f.kind, seed: f.seed };
    obj.position.set(x, this.ground(x, z), z); obj.rotation.y = f.yaw; obj.visible = false;
  }

  /** Show opened caches open, and the sights and paths already come upon as seen (after a load). */
  open(): void {
    for (const p of this.list) {
      for (const o of [p.obj, p.end]) if (o && o.userData.kind === 'cache') this.lid(o, this.game.finds.has(o.userData.find as string));
      p.seen = p.f.kind !== 'cache' && this.game.sights.has(p.f.id);
      if (p.stones) p.stones.visible = p.seen;
    }
  }
  private lid(o: THREE.Group, opened: boolean): void { const l = o.getObjectByName('lid'); if (l) { l.rotation.x = opened ? -1.2 : 0; l.position.set(0, opened ? 0.62 : 0.5, opened ? -0.22 : 0); } }

  get prompt(): string | null { return this.near ? (this.near.trail ? 'Open the hidden cache' : 'Open the cache') : null; }

  use(): boolean {
    const n = this.near; if (!n || this.game.finds.has(n.id)) return false;
    this.game.finds.add(n.id); this.game.touch();
    const pay = n.trail ? TRAIL_PAY : CACHE_PAY, f = this.list.find((p) => p.f.id === n.id || p.f.id + ':end' === n.id)!.f;
    const r = (k: number): number => ((f.seed * (k + 7) * 2654435761) >>> 0) / 4294967296;
    const pos = { x: n.x, y: this.ground(n.x, n.z) + 0.5, z: n.z };
    this.game.player.give('coin', Math.round(pay.coins[0] + r(1) * (pay.coins[1] - pay.coins[0])), pos);
    const it = pay.items[Math.floor(r(2) * pay.items.length)];
    if (ITEMS[it]) this.game.player.give(it, 1, pos);
    if (n.trail && r(3) < 0.5) this.game.player.give('tonic', 1, pos);
    audio.play('chest_open', { pos, volume: 0.8 });
    this.lid(n.obj, true); this.near = null;
    return true;
  }

  update(feet: THREE.Vector3, floor: boolean): void {
    if (!this.opened) { this.opened = true; this.open(); }   // (the save is loaded after Life is made)
    this.near = null; this.nearD = Infinity; this.group.visible = floor;
    if (!floor) return;
    for (const p of this.list) {
      const f = p.f, d = Math.hypot(f.x - feet.x, f.z - feet.z);
      p.obj.visible = d < SHOW;
      if (p.end) { const [ex, ez] = f.trail!.at(-1)!, de = Math.hypot(ex - feet.x, ez - feet.z); p.end.visible = de < SHOW && (p.seen || de < 20); this.reach(f.id + ':end', ex, ez, de, p.end, true); }
      if (d > SEE_R + 30) continue;
      if (f.kind === 'cache') this.reach(f.id, f.x, f.z, d, p.obj, false);
      else if (!p.seen && d < (f.kind === 'path' ? TRAIL_SEE : SEE_R)) {
        p.seen = true; this.game.sights.add(f.id); this.game.touch();
        if (f.kind === 'path') { if (p.stones) p.stones.visible = true; audio.play('discover', { volume: 0.5 }); this.bus.emit('toast', { text: 'A hidden path leads off into the trees from this cairn.', kind: 'area' }); }
        else { const t = SIGHT_TEXT[f.kind as SightKind]; this.bus.emit('toast', { text: t[f.seed % t.length], kind: 'info' }); this.game.player.addXp(8, 'a find'); }
      }
    }
  }

  private reach(id: string, x: number, z: number, d: number, obj: THREE.Group, trail: boolean): void {
    if (d < OPEN_R && d < this.nearD && !this.game.finds.has(id)) { this.nearD = d; this.near = { id, x, z, obj, trail }; }
  }
}
