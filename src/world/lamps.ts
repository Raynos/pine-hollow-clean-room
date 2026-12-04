// Many lanterns, few real lights: a fixed pool of point lights follows the lamps nearest the camera,
// fading as they hand over so nothing pops. The glowing lantern geometry + bloom does the rest.
import * as THREE from 'three';
import type { Lamp, Fire } from './kit';
import type { Fx } from '../fx/fx';

const _v = new THREE.Vector3();
export class Lamps {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  readonly fires: Fire[] = [];
  readonly smokes: Fire[] = [];
  private readonly lights: { light: THREE.PointLight; lamp: number; k: number }[] = [];
  private t = 0; private scan = 0; private want: number[] = [];
  /** the hunter is under a roof: the room's own lamps take the lights, the yard's lanterns wait */
  indoors = false;

  constructor(count: number) {
    for (let i = 0; i < count; i++) { const light = new THREE.PointLight(0xffa040, 0, 12, 1.6); light.castShadow = false; this.group.add(light); this.lights.push({ light, lamp: -1, k: 0 }); }
  }
  add(l: Lamp[], f: Fire[] = [], s: Fire[] = []): void { this.lamps.push(...l); this.fires.push(...f); this.smokes.push(...s); }

  update(dt: number, cam: THREE.Vector3, fx: Fx): void {
    this.t += dt; this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = 0.3;
      // nearest N lamps (insertion into a tiny sorted list)
      const n = this.lights.length; const best: number[] = [], bd: number[] = [];
      for (let i = 0; i < this.lamps.length; i++) {
        const l = this.lamps[i]; let d = (l.x - cam.x) ** 2 + (l.y - cam.y) ** 2 + (l.z - cam.z) ** 2 - l.dist * l.dist * 2;
        if (!!l.room !== this.indoors) d += this.indoors ? 900 : 400;
        if (d > 110 * 110) continue;
        let j = bd.length; while (j > 0 && bd[j - 1] > d) j--;
        if (j < n) { bd.splice(j, 0, d); best.splice(j, 0, i); if (bd.length > n) { bd.pop(); best.pop(); } }
      }
      this.want = best;
    }
    for (const s of this.lights) {
      const keep = s.lamp >= 0 && this.want.includes(s.lamp);
      if (keep) s.k = Math.min(1, s.k + dt * 2.5);
      else {
        s.k = Math.max(0, s.k - dt * 3);
        if (s.k === 0) { const free = this.want.find((w) => !this.lights.some((o) => o.lamp === w)); s.lamp = free ?? -1; }
      }
      if (s.lamp < 0) { s.light.intensity = 0; continue; }
      const l = this.lamps[s.lamp];
      const fl = l.flicker > 0 ? 1 + l.flicker * (Math.sin(this.t * 11.3 + s.lamp * 1.7) * 0.5 + Math.sin(this.t * 23.1 + s.lamp) * 0.3 + Math.sin(this.t * 4.3 + s.lamp * 0.3) * 0.4) : 1;
      s.light.position.set(l.x, l.y, l.z); s.light.color.setHex(l.color); { const c = s.light.color, m = Math.max(c.r, c.g, c.b); c.r += (m - c.r) * 0.3; c.g += (m * 0.86 - c.g) * 0.42; c.b += (m * 0.62 - c.b) * 0.42; }   // firelight read as gold, never as red paint s.light.distance = l.dist; s.light.intensity = l.intensity * s.k * fl;
    }
    // flames and chimney smoke near the camera
    for (const f of this.fires) { const d2 = (f.x - cam.x) ** 2 + (f.z - cam.z) ** 2; if (d2 < 70 * 70) fx.flame(_v.set(f.x, f.y, f.z), f.size, dt); }
    for (const f of this.smokes) { const d2 = (f.x - cam.x) ** 2 + (f.z - cam.z) ** 2; if (d2 < 160 * 160 && Math.random() < dt * 7) fx.smoke(_v.set(f.x, f.y, f.z), 1.5 * f.size, 6, [0.42, 0.41, 0.4], 0.07, 1.3); }
  }
}
