// Draws the cone tells of legends' and bosses' big swings (sim.cones; tells.ts). Circles and lines
// are drawn by src/world/creatures.ts from sim.telegraphs; a cone is drawn here in the same hand:
// a thin bright outline (the arc and both sides), a faint fill that grows from the attacker as the
// wind-up runs, a brighter front on the fill's edge, one pulse. Additive, never written to depth.
import * as THREE from 'three';
import { shared } from '../core/gfx';
import type { ConeTell } from './ai/sim';

const POOL = 6;

export class TellFx {
  private readonly meshes: THREE.Mesh[] = [];

  constructor(scene: THREE.Scene, private readonly cones: readonly ConeTell[]) {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uTime: shared.uTime, uT: { value: 0 }, uFade: { value: 1 }, uArc: { value: 1 } },
      // aPolar: x the distance from the attacker 0..1, y across the cone -1..1
      vertexShader: 'attribute vec2 aPolar; varying vec2 vQ; void main() { vQ = aPolar; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: /* glsl */ `uniform float uT; uniform float uFade; uniform float uArc; uniform float uTime; varying vec2 vQ;
        void main() {
          float r = vQ.x, s = abs( vQ.y );
          float arc = smoothstep( 0.9, 0.955, r ) * ( 1.0 - smoothstep( 0.965, 1.0, r ) );
          // the sides: a line of even width, whatever the cone's angle (uArc: half the arc's length at the rim)
          float side = ( 1.0 - smoothstep( 0.04, 0.16, ( 1.0 - s ) * uArc * max( r, 0.05 ) ) ) * smoothstep( 0.04, 0.2, r );
          float fill = ( 1.0 - smoothstep( uT - 0.03, uT, r ) ) * 0.3;
          float front = smoothstep( uT - 0.08, uT, r ) * ( 1.0 - smoothstep( uT, uT + 0.01, r ) ) * 0.5;
          float a = ( max( arc, side ) * 0.8 + fill + front ) * ( 0.75 + 0.25 * sin( uTime * 14.0 ) ) * uFade;
          gl_FragColor = vec4( vec3( 1.0, 0.17, 0.04 ) * a * ( 0.5 + 0.4 * uT ), 1.0 );
        }`,
    });
    for (let i = 0; i < POOL; i++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), mat.clone()); m.visible = false; m.renderOrder = 5; m.frustumCulled = false; scene.add(m); this.meshes.push(m);
    }
  }

  /** a fan in the XZ plane facing +Z, half-angle `half` radians, radius r */
  private static sector(g: THREE.BufferGeometry, half: number, r: number): void {
    const n = 24, pos: number[] = [], pol: number[] = [];
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * 2 - 1, u1 = ((i + 1) / n) * 2 - 1, a0 = u0 * half, a1 = u1 * half;
      pos.push(0, 0, 0, Math.sin(a0) * r, 0, Math.cos(a0) * r, Math.sin(a1) * r, 0, Math.cos(a1) * r);
      pol.push(0, (u0 + u1) / 2, 1, u0, 1, u1);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aPolar', new THREE.Float32BufferAttribute(pol, 2));
    g.computeBoundingSphere();
  }

  update(): void {
    for (let i = 0; i < POOL; i++) {
      const c = this.cones[i], m = this.meshes[i];
      if (!c) { m.visible = false; continue; }
      const half = c.half * Math.PI / 180, key = `${c.half}|${c.reach.toFixed(2)}`;
      if (m.userData.key !== key) { m.userData.key = key; TellFx.sector(m.geometry, half, c.reach); }
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      u.uTime = shared.uTime; u.uT.value = Math.min(1, c.t / Math.max(1e-3, c.dur));
      u.uFade.value = c.t > c.dur ? Math.max(0, 1 - (c.t - c.dur) / 0.25) : 1; u.uArc.value = half * c.reach;
      m.position.set(c.pos.x, c.pos.y + 0.14, c.pos.z); m.rotation.set(0, Math.atan2(c.dx, c.dz), 0);
      m.visible = true;
    }
  }
}
