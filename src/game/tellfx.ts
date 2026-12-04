// Draws the cone tells of legends' and bosses' big swings (sim.cones; tells.ts). Circles and lines
// are drawn by src/world/creatures.ts from sim.telegraphs; cones are new, so they are drawn here.
// A plain working version for the lead to restyle: a flat sector on the ground that fills from the
// attacker outwards as the wind-up runs, red-orange, additive, no depth write.
import * as THREE from 'three';
import type { ConeTell } from './ai/sim';

const POOL = 6;

export class TellFx {
  private readonly meshes: THREE.Mesh[] = [];
  private readonly fills: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene, private readonly cones: readonly ConeTell[]) {
    const edge = new THREE.MeshBasicMaterial({ color: 0xff6a3a, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const fill = new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (let i = 0; i < POOL; i++) {
      const a = new THREE.Mesh(new THREE.BufferGeometry(), edge.clone()); a.visible = false; a.renderOrder = 5; a.frustumCulled = false; scene.add(a); this.meshes.push(a);
      const b = new THREE.Mesh(new THREE.BufferGeometry(), fill.clone()); b.visible = false; b.renderOrder = 6; b.frustumCulled = false; scene.add(b); this.fills.push(b);
    }
  }

  private static sector(g: THREE.BufferGeometry, half: number, r: number): void {
    // a fan in the XZ plane facing +Z, half-angle `half` radians, radius r
    const n = 18, pos: number[] = [];
    for (let i = 0; i < n; i++) {
      const a0 = -half + (2 * half * i) / n, a1 = -half + (2 * half * (i + 1)) / n;
      pos.push(0, 0, 0, Math.sin(a0) * r, 0, Math.cos(a0) * r, Math.sin(a1) * r, 0, Math.cos(a1) * r);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeBoundingSphere();
  }

  update(): void {
    for (let i = 0; i < POOL; i++) {
      const c = this.cones[i], a = this.meshes[i], b = this.fills[i];
      if (!c) { a.visible = b.visible = false; continue; }
      const key = `${c.half}|${c.reach.toFixed(2)}`;
      if (a.userData.key !== key) { a.userData.key = key; TellFx.sector(a.geometry, c.half * Math.PI / 180, c.reach); TellFx.sector(b.geometry, c.half * Math.PI / 180, 1); }
      const yaw = Math.atan2(c.dx, c.dz), k = Math.min(1, c.t / Math.max(1e-3, c.dur));
      a.position.set(c.pos.x, c.pos.y + 0.06, c.pos.z); a.rotation.set(0, yaw, 0);
      b.position.set(c.pos.x, c.pos.y + 0.07, c.pos.z); b.rotation.set(0, yaw, 0);
      b.scale.setScalar(Math.max(0.01, k * c.reach));
      const fade = c.t > c.dur ? Math.max(0, 1 - (c.t - c.dur) / 0.25) : 1;
      (a.material as THREE.MeshBasicMaterial).opacity = 0.28 * fade;
      (b.material as THREE.MeshBasicMaterial).opacity = (0.3 + 0.35 * k) * fade;
      a.visible = b.visible = true;
    }
  }
}
