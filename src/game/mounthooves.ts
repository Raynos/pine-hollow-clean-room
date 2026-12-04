import * as THREE from 'three';
import { Layer, type Physics } from '../core/physics';
import { hoofFall } from '../audio/riding';

const down = new THREE.Vector3(0,-1,0);
const right = new THREE.Vector3(1,0,0);
const angle = (v: THREE.Vector3) => Math.atan2(v.z, -v.y);

/** A late contact pass over the rig's authored gait. While a hoof bears
 * weight its target stays on the ground as the body moves over it. */
export class MountHooves {
  touchdown: unknown = null;
  private readonly feet;
  private readonly target = new THREE.Vector3();
  private readonly lower = new THREE.Vector3();
  private readonly origin = new THREE.Vector3();
  private readonly inverse = new THREE.Matrix4();
  constructor(private readonly mesh: THREE.SkinnedMesh, private readonly physics: Physics) {
    const pos = mesh.geometry.getAttribute('position');
    const skin = mesh.geometry.getAttribute('skinIndex');
    this.feet = ['fl', 'fr', 'rl', 'rr'].map((name) => {
      const top = mesh.skeleton.getBoneByName(name+'0')!;
      const knee = mesh.skeleton.getBoneByName(name+'1')!;
      const ankle = mesh.skeleton.getBoneByName(name+'2')!;
      const index = mesh.skeleton.bones.indexOf(ankle);
      // Centre of the lowest ring of hoof vertices, relative to its pastern.
      let min = Infinity, count = 0;
      const sole = new THREE.Vector3(), v = new THREE.Vector3();
      for (let i=0; i<pos.count; i++) if (skin.getX(i) === index) min = Math.min(min,pos.getY(i));
      for (let i=0; i<pos.count; i++) {
        if (skin.getX(i) !== index || pos.getY(i) > min+0.012) continue;
        sole.add(v.fromBufferAttribute(pos,i)); count++;
      }
      ankle.worldToLocal(sole.divideScalar(count));
      return { top, knee, ankle, sole, rear: name[0] === 'r', point: new THREE.Vector3(),
        anchor: new THREE.Vector3(), floor: 0, surface: undefined as unknown, valid: false, planted: false, lifted: false, struck: false, lastZ: NaN };
    });
  }

  update(speed: number, phaseStep: number) {
    const mesh = this.mesh;
    this.touchdown = null;
    for (const f of this.feet) f.top.rotation.z = 0;
    mesh.updateWorldMatrix(true, true);
    this.inverse.copy(mesh.matrixWorld).invert();
    let gap = Infinity;
    for (const f of this.feet) {
      f.point.copy(f.sole).applyMatrix4(f.ankle.matrixWorld);
      const ray = this.physics.raycast(this.origin.set(f.point.x, mesh.position.y+0.85, f.point.z),
        down, 2.2, Layer.World | Layer.Prop);
      f.valid = !!ray && ray.normal.y > 0.45;
      if (!f.valid || !ray) { f.planted = f.struck = false; continue; }
      f.floor = ray.point.y; f.surface = ray.tag;
      gap = Math.min(gap, f.point.y - f.floor);
    }
    // Keep a short suspension at gallop. In a walk at least one hoof bears weight.
    const suspension = Math.min(0.11, Math.max(0, gap - 0.13)) * THREE.MathUtils.smoothstep(speed, 5.6, 10.8);
    const shift = Number.isFinite(gap) ? THREE.MathUtils.clamp(suspension-gap - 0.035 * Math.min(1,speed/2.2), -0.7, 0.2) : 0;
    mesh.position.y += shift;
    mesh.updateWorldMatrix(false, true);
    for (const f of this.feet) {
      if (!f.valid) continue;
      const localZ = this.target.copy(f.point).applyMatrix4(this.inverse).z;
      const backswing = phaseStep > 0 && localZ < f.lastZ;
      f.lastZ = localZ;
      f.point.y += shift;
      if (!backswing) f.lifted = false;
      let contact = speed < 0.12 || (!f.lifted && backswing && f.point.y - f.floor < (f.planted ? 0.14 : 0.065));
      this.target.copy(f.point);
      if (contact) {
        if (!f.planted || speed < 0.12) {
          f.anchor.copy(f.point); f.anchor.y = f.floor;
        }
        this.target.copy(f.anchor);
      } else this.target.y = Math.max(f.floor, f.point.y);
      if (this.target.distanceToSquared(f.point) >= 0.000001) {
        // Two-link IK in the leg's sagittal plane. Keep the animated ankle
        // angle and the direction the fore knee or rear hock naturally folds.
        f.top.parent!.worldToLocal(this.target).sub(f.top.position);
        this.lower.copy(f.sole).applyAxisAngle(right, f.ankle.rotation.x).add(f.ankle.position);
        const a = Math.hypot(f.knee.position.y, f.knee.position.z);
        const b = Math.hypot(this.lower.y, this.lower.z);
        if (contact && speed > 0.12 && this.target.length() > a+b+0.01) {
          f.lifted = true; contact = false;
          this.target.copy(f.point); this.target.y = Math.max(f.floor+0.025, f.point.y);
          f.top.parent!.worldToLocal(this.target).sub(f.top.position);
        }
        f.top.rotation.order = 'ZXY';
        f.top.rotation.z = Math.atan2(this.target.x-this.lower.x, -this.target.y);
        this.target.y = -Math.hypot(this.target.x-this.lower.x, this.target.y);
        const d = THREE.MathUtils.clamp(Math.hypot(this.target.y,this.target.z), Math.abs(a-b)+0.001, a+b-0.001);
        const bend = (f.rear ? 1 : -1) * Math.acos(THREE.MathUtils.clamp((d*d-a*a-b*b)/(2*a*b),-1,1));
        const upper = angle(this.target)-Math.atan2(b*Math.sin(bend),a+b*Math.cos(bend));
        f.top.rotation.x = angle(f.knee.position)-upper;
        f.knee.rotation.x = angle(this.lower)-upper-bend-f.top.rotation.x;
      }
      f.planted = contact;
      // A hoof can meet the floor even if its earlier plant target was out of reach.
      // Count the first contact of the backswing, including a sole already on target.
      const landed = contact || (backswing && f.point.y <= f.floor);
      if (landed && !f.struck && speed > 0.45) {
        this.touchdown = f.surface ?? 'ground';
        const pos = contact ? f.anchor : this.target.set(f.point.x, f.floor, f.point.z);
        hoofFall(f.surface, speed, pos, f.rear);
      }
      f.struck = landed || (backswing && f.struck);
    }
  }
}
