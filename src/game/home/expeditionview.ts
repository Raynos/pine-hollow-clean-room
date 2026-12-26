import * as THREE from 'three';
import { LIFE_LOOKS } from '../../chars/person';
import { kitHold } from '../../world/kit';
import { loc } from '../../world/locs';
import { spot } from '../../world/placement';
import { GIANTS } from '../../world/layout';
import { buildBeast, STAG } from '../../world/beasts';
import { viewRig, type RigInst } from '../../world/rigs';
import { Avatar } from '../avatar';
import { POSTINGS } from '../expeditions';
import type { Realm, Vec3 } from '../types';
import type { Marker } from '../../ui/hud';
import { stand, trailSign } from './fieldcraft';
import type { HomeDeps } from './view';

const distance = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The rescuers follow the ranger's real turns instead of cutting through solid walls.
 *  A door crossing or a reload regroups them. No old world coordinates enter the save. */
class Walker {
  readonly actor: Avatar;
  readonly position = new THREE.Vector3();
  private route: THREE.Vector3[] = [];
  private stride = 0;
  private yaw = 0;
  private started = false;
  constructor(private d: HomeDeps, private i: number) {
    const look = i ? { ...LIFE_LOOKS.pell, jerkin: 0x42372b, tunic: 0x877242, beard: .65 }
      : { ...LIFE_LOOKS.edda, jerkin: 0x64422e, tunic: 0x488a75, hair: 0x362213 };
    this.actor = new Avatar({ phone: true, ground: d.ground, look, cloak: false, scale: [1.09, .89] });
    this.actor.gaze = false;
    this.actor.group.name = i ? 'expedition:Penn' : 'expedition:Nell';
    d.scene.add(this.actor.group);
  }
  reset(): void { this.started = this.actor.group.visible = false; this.route.length = 0; }
  walk(feet: Vec3, waiting: Vec3 | null, dt: number, markers: Marker[]): number {
    const p = this.position, tail = this.route.at(-1) ?? p;
    let speed = 0;
    if (waiting || !this.started || distance(tail, feet) > 6) {
      const origin = waiting ?? feet;
      p.set(origin.x + (this.i ? -.68 : .68), origin.y, origin.z + .25);
      this.route.length = 0;
      this.started = true;
    } else {
      if (distance(tail, feet) > .36) this.route.push(new THREE.Vector3(feet.x, feet.y, feet.z));
      // Bound the trail to about 60 m. A running hunter opens a real gap and can wait for the pair.
      if (this.route.length > 160) p.copy(this.route.shift()!);
      const max = (this.d.game.expeditions.trained('guide') ? 4.4 : 3.75) + (distance(p, feet) > 12 ? 1.2 : 0);
      let budget = max * dt;
      while (this.route.length && budget > 0 && distance(p, feet) > 1.45 + this.i * 1.35) {
        // The floor probe can put a foot on a step below the sample. Charge only
        // horizontal travel or the same stair consumes the entire next frame too.
        const next = this.route[0], d = Math.hypot(next.x - p.x,next.z - p.z);
        this.yaw = Math.atan2(p.x - next.x, p.z - next.z);
        if (d <= budget) { p.copy(next); this.route.shift(); budget -= d; }
        else { p.lerp(next, budget / d); budget = 0; }
      }
      speed = max - budget / Math.max(.001, dt);
    }
    if (this.d.ground) {
      const y = this.d.ground(p.x, p.z, p.y);
      if (Math.abs(y - p.y) < 1.6) p.y = y;
    }
    const gap = distance(p, feet);
    this.actor.group.visible = gap < 45;
    if (this.actor.group.visible) {
      this.stride += speed * dt;
      if (speed < .2) this.yaw = Math.atan2(p.x - feet.x, p.z - feet.z);
      this.actor.update(dt, p, this.yaw, { speed, moveYaw: this.yaw, face: this.yaw, grounded: true, swimming: false,
        crouch: false, vy: 0, stride: this.stride }, false);
      markers.push({ id: 'expedition:' + this.i, pos: p, kind: 'npc', name: this.i ? 'Penn' : 'Nell', title: 'Gate crew', range: 12 });
    }
    return gap;
  }
}

export class ExpeditionView {
  prompt: string | null = null;
  dist = Infinity;
  private useAt = '';
  private sign?: THREE.Group;
  private lamps?: THREE.Group;
  private sprouts = new Map<string, THREE.Group>();
  private opening?: THREE.Group;
  private bud?: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>;
  private stag?: RigInst;
  private walkers: Walker[] = [];
  private last = new THREE.Vector3();
  private aim = new THREE.Vector3();
  private sites = new Map<string, Vec3>();
  private fade = 0;
  constructor(private readonly d: HomeDeps) {}

  /** Prefer the floor, not railings or the air over the edge of a gallery. */
  private site(id: string): Vec3 {
    let p = this.sites.get(id);
    if (p) return p;
    const l = loc(id)!;
    p = l.pos;
    if (l.realm === 'forest') {
      const stag = id === 'track_e' || id === 'track_w';
      // The bridge anchor is in the water. The Birch Run anchor sits inside a trunk flare.
      const radius = id === 'old_bridge' ? 7 : id === 'track_s' ? 6 : stag ? 5 : 2;
      p = spot(p.x,p.z,{r:stag ? 1.1 : .5, max:radius, clearing:true, pad:0,
        avoid: GIANTS.map(g => ({x:g.x,z:g.z,r:g.r+2})) }) ?? p;
      if (id === 'gate' && this.d.ground) {
        const x = p.x - 2.3, z = p.z + 1.85;
        p = { x, z, y: this.d.ground(x,z,p.y+.8) };
      }
    } else if (this.d.ground) {
      for (let i = 0; i < 18; i++) {
        const x = p.x + Math.sin(i*2.4)*i*.23, z = p.z + Math.cos(i*2.4)*i*.23;
        const y = this.d.ground(x,z,p.y+.8);
        if (Math.abs(y-p.y) < 1.4 && this.d.los(x,y+.2,z,x,y+2.2,z)) { p = {x,y,z}; break; }
      }
    }
    this.sites.set(id,p);
    return p;
  }

  /** Cleared sites remain in bloom across realm changes, replays and reloads. */
  private springs(dt: number, feet: Vec3, realm: Realm): void {
    const e = this.d.game.expeditions, r = e.run;
    for (const plant of this.sprouts.values()) plant.visible = false;
    if (realm !== 'mines') return;
    const done = e.history.keeper.trails;
    for (let i=0;i<2;i++) {
      const stops = POSTINGS.keeper.trails[i].stops;
      const n = done & (1 << i) ? stops.length : r?.id === 'keeper' && r.variant === i ? r.step : 0;
      for(let j=0;j<n;j++) {
        const id = stops[j];
        if (e.marker === id) continue;
        if (distance(loc(id)!.pos, feet) > 36) continue;
        let plant = this.sprouts.get(id);
        if (!plant) {
          plant = this.sprouts.values().next().value?.clone() ?? this.template(stand);
          plant.position.copy(this.site(id));
          plant.scale.setScalar(.2); plant.rotation.y = j * 2.4;
          this.d.scene.add(plant);
          this.sprouts.set(id, plant);
        }
        plant.visible = true;
        plant.scale.setScalar(Math.min(1,plant.scale.x + dt*.85));
      }
    }
  }

  update(dt: number, feet: Vec3, realm: Realm, mounted: boolean, carried: boolean, markers: Marker[]): void {
    const e = this.d.game.expeditions, r = e.run;
    this.prompt = null; this.dist = Infinity; this.useAt = '';
    e.siteDistance = undefined;
    if (this.sign) this.sign.visible = false;
    if (this.bud) this.bud.visible = false;
    if (this.opening) this.opening.visible = false;
    if (this.lamps) this.lamps.visible = false;
    if (this.stag) this.stag.mesh.visible = false;
    if (this.fade > 0 && this.stag) {
      this.fade = Math.max(0, this.fade - dt * .68);
      this.stag.mesh.visible = realm === 'forest' && this.fade > 0;
      this.stag.u.uDissolve.value = 1 - this.fade;
    }
    this.springs(dt, feet, realm);
    if (r?.id !== 'guide' || carried || this.d.game.player.dead) for (const w of this.walkers) w.reset();
    if (e.history.guide.runs && realm === 'forest' && distance(loc('gate')!.pos, feet) < 44) this.signal(this.site('gate'));
    if (!r || carried || this.d.game.player.dead) { e.nearSite = undefined; return; }
    const id = e.marker!, target = loc(id)!;
    const nearby = target.realm === realm && distance(target.pos, feet) < 45;
    const p = nearby ? this.site(id) : target.pos;
    e.nearSite = nearby ? p : undefined;
    const d = distance(feet, p);
    if (nearby) e.siteDistance = d;
    const moving = distance(this.last,feet) > .3 * dt;
    this.last.copy(feet);
    let label = '', action = '';
    if (r.id === 'tracker') {
      const shot = this.d.sinceShot() < .18;
      if (e.stalking) {
        const see = nearby && d >= 6 && d <= 24 && !moving && !mounted && this.framed(p);
        e.watch(dt, shot, nearby && d < 6, see);
        if (nearby) this.snowtip(p, markers);
        if (!e.run) this.fade = 1;
        return;
      }
      e.watch(dt, shot, false, false);
      if (!nearby) return;
      if (!this.sign) this.d.scene.add(this.sign = this.template(trailSign));
      this.sign.visible = true; this.sign.position.copy(p);
      label = 'Antler rub'; action = 'Read Snowtip’s sign';
    } else if (r.id === 'guide') {
      if (!r.step && !nearby) return;
      if (!this.walkers.length) this.walkers = [new Walker(this.d,0),new Walker(this.d,1)];
      let gap = 0;
      for (const w of this.walkers) gap = Math.max(gap,w.walk(feet, r.step ? null : p, dt, markers));
      e.follow(gap,mounted);
      if (!nearby) return;
      if (r.step) this.signal(p);
      label = r.step ? 'Crew signal' : 'Missing gate crew';
      action = !e.partyReady ? 'Wait for the crew' : ['Gather the crew', 'Count both lamps', 'Signal the gate', 'Ring the all-clear'][r.step];
    } else {
      if (!nearby) return;
      if (!this.bud) {
        this.bud = new THREE.Mesh(new THREE.IcosahedronGeometry(.17),new THREE.MeshBasicMaterial());
        this.opening = this.template(stand);
        this.d.scene.add(this.opening);
        this.d.scene.add(this.bud);
      }
      this.opening!.visible = true;
      this.opening!.position.copy(p);
      const bloom = Math.sin(e.pulse * Math.PI * 2) * -.5 + .5;
      this.opening!.scale.set(.8 + .3 * bloom,.55 + .2 * bloom,.8 + .3 * bloom);
      this.bud.position.set(p.x,p.y+.58+.2*bloom,p.z);
      this.bud.rotation.y += dt;
      this.bud.scale.set(.68 + .4*bloom,1.35,.68 + .4*bloom);
      this.bud.material.color.setHex(e.green ? 0x65ecad : 0xffae4d);
      this.bud.visible = true;
      label = 'Root spring'; action = e.springAction;
    }
    if (d < (r.id === 'guide' ? 5 : 3.8) && Math.abs(p.y - feet.y) < 2.5 && this.d.los(feet.x,feet.y+1.35,feet.z,p.x,p.y+1.1,p.z)) {
      this.dist = d;
      this.prompt = action; this.useAt = id;
    } else markers.push({ id:'expedition:site:' + id, pos:p, name:label, kind:'thing', range:20, mark:'?' });
  }

  use(): boolean {
    if (!this.useAt) return false;
    this.d.game.expeditions.use(this.useAt);
    return true;
  }

  private signal(p: Vec3): void {
    if (!this.lamps) this.d.scene.add(this.lamps = this.template(() => trailSign(true)));
    this.lamps.position.copy(p); this.lamps.visible = true;
  }

  /** Field visits must not change the seed for a later world chunk. */
  private template(make: () => THREE.Group): THREE.Group {
    let group!: THREE.Group;
    kitHold(() => { group = make(); });
    return group;
  }

  private framed(p: Vec3): boolean {
    const c = this.d.camera.position;
    this.aim.set(p.x,p.y+1.52,p.z).project(this.d.camera);
    return this.aim.z < 1 && this.aim.z > -1 && Math.abs(this.aim.x)<.33 && Math.abs(this.aim.y)<.42
      && this.d.los(c.x,c.y,c.z,p.x,p.y+1.52,p.z);
  }

  /** A living legend without a combat hitbox. Both trails work even while other elites respawn. */
  private snowtip(p: Vec3, markers: Marker[]): void {
    if (!this.stag) {
      this.stag = viewRig(buildBeast({ ...STAG, healthy: true, antlers: 1.12, amberAntlers: .16 }, [.9,.8,.62]));
      this.stag.mesh.name = 'expedition:Snowtip'; this.stag.mesh.scale.setScalar(1.45);
      this.stag.u.uGlow.value.setHex(0xffdc88);
      this.stag.u.uGlowAmt.value = 1.4;
      this.d.scene.add(this.stag.mesh);
    }
    const t = this.d.game.playTime, s = this.stag;
    s.mesh.position.copy(p);
    // watch() commits the reward on the last frame and resets the timer. Hold
    // the final turn through the fade instead of snapping back to the first pose.
    const e = this.d.game.expeditions;
    const turn = e.stalking ? 1 - Math.pow(1 - e.watching, 2) : 1;
    s.mesh.rotation.y = 1.8 - .48 * turn;
    s.mesh.visible = true; s.u.uDissolve.value = 0;
    s.pose({gait:0,pace:0,state:'idle',t,dur:1,atk:'',time:t,hit:0,phase:0,aggro:false,dying:0});
    markers.push({ id:'expedition:stag', pos:{...p,y:p.y+1.8}, name:'Old Snowtip', kind:'thing', range:26 });
  }
}
