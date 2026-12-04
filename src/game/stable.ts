import type { Scene } from 'three';
import { Mount } from './mount';
import { MOUNTS, type MountDef } from './data/mounts';
import { realmAt } from './director';
import type { Game } from './game';
import type { Journey } from './save';
import type { PlayerController } from './controller';
import type { World } from '../world/world';
import { groundHeight, poi } from '../world/layout';

export class Stable {
  current: Mount;
  private readonly animals = new Map<string, Mount>();
  private readonly lodge = poi('lodge');
  constructor(private readonly world: World, private readonly player: PlayerController,
    private readonly scene: Scene, private readonly game: Game, all: boolean) {
    if (all) for (const d of MOUNTS) game.mounts.add(d.id);
    this.current = this.get(MOUNTS[0]);
    if (game.mounts.has('horse')) this.hitch();
  }

  private get(def: MountDef) {
    let animal = this.animals.get(def.id);
    if (!animal) {
      animal = new Mount(this.world, this.player, def);
      animal.tack = this.game.player.tack;
      this.scene.add(animal.animal.mesh);
      this.animals.set(def.id, animal);
    }
    return animal;
  }

  // Inside the existing paddock behind the hall, beside its western rail.
  private hitch() {
    const horse = this.get(MOUNTS[0]), yaw = -0.9;
    const x = this.lodge.x - 11.6*Math.cos(yaw), z = this.lodge.z + 11.6*Math.sin(yaw);
    horse.position.set(x, groundHeight(x, z), z);
    horse.yaw = yaw; horse.state = 'waiting';
  }

  update(active: boolean) {
    const p = this.player.body.position, realm = realmAt(p.x, p.y+1, p.z);
    const owned = this.game.mounts;
    if (active && realm === 'forest' && this.game.player.level >= 3 && !owned.has('horse')
      && Math.hypot(p.x-this.lodge.x, p.z-this.lodge.z) <= this.lodge.r) {
      owned.add('horse'); this.hitch(); this.game.saveNow();
      this.game.bus.emit('toast', { text: 'Your lodge horse is waiting by the paddock rail', kind: 'good' });
    }
    const def = MOUNTS.find(d => d.realm === realm && owned.has(d.id));
    if (def && this.current.def !== def) {
      this.current.park();
      this.current = this.get(def);
    }
    if (this.current.inRealm && this.current.def.realm !== realm) this.current.park();
    this.current.inRealm = this.current.def.realm === realm;
    return this.current;
  }

  resume(saved: NonNullable<Journey['mount']>): void {
    const def = MOUNTS.find(d => d.id === saved.id && this.game.mounts.has(d.id));
    if (!def) return;
    const animal = this.get(def), feet = this.player.body.position;
    const riding = saved.aboard && realmAt(feet.x, feet.y+1, feet.z) === def.realm;
    const p = riding ? feet : saved;
    const y = animal.ground(p.x, p.y, p.z, 1.5);
    if (y === null) return;
    animal.position.set(p.x,y,p.z);
    animal.yaw = saved.yaw;
    animal.state = riding ? 'ridden' : 'waiting';
    animal.inRealm = realmAt(feet.x,feet.y+1,feet.z) === def.realm;
    if (animal.inRealm) this.current = animal;
  }

  action(yaw: number) {
    if (!this.game.mounts.size) return null;
    const p = this.player.body.position, realm = realmAt(p.x, p.y+1, p.z);
    if (this.current.def.realm !== realm || !this.game.mounts.has(this.current.def.id)) {
      return 'No mount answers in this realm';
    }
    return this.current.action(yaw);
  }
}
