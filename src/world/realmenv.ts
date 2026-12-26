// Atmosphere per realm: the forest's low sun and blue haze, the canopy's gold air, lamp-lit dark in
// the mines, amber gloom inside the Heartpine. Values ease across in about a second on a change.
import * as THREE from 'three';
import type { Gfx } from '../core/gfx';
import { shared } from '../core/gfx';
import { audio } from '../audio/audio';

export type EnvId = 'forest' | 'canopy' | 'mines' | 'heartwood' | 'crown';
interface Env { sun: number; fill: number; hemi: number; sky: [number, number, number]; ground: [number, number, number]; fog: [number, number, number]; scatter: number; density: number; exposure: number; rays: number; bloom: number; sat?: number; surface: boolean; /** how much sun the boughs overhead take, in streaks */ dapple?: number }
const ENVS: Record<EnvId, Env> = {
  forest: { sun: 5.6, fill: 1.3, hemi: 1.6, sky: [0.57, 0.66, 0.72], ground: [0.24, 0.2, 0.1], fog: [0.55, 0.61, 0.6], scatter: 1.15, density: 0.00435, exposure: 1.36, rays: 1.3, bloom: 1, sat: 0.96, surface: true },   // (cooler, thicker mist and stronger shafts, toward target-first-frame)
  canopy: { sun: 4.7, fill: 1.2, hemi: 1.6, sky: [0.6, 0.7, 0.86], ground: [0.26, 0.24, 0.13], fog: [0.38, 0.5, 0.66], scatter: 1.35, density: 0.0026, exposure: 1.3, rays: 1.15, bloom: 1.1, surface: true, dapple: 0.8 },
  crown: { sun: 5.0, fill: 0.9, hemi: 1.1, sky: [0.56, 0.62, 0.8], ground: [0.34, 0.22, 0.1], fog: [0.58, 0.66, 0.78], scatter: 1.1, density: 0.0016, exposure: 1.1, rays: 0.8, bloom: 1.0, sat: 1.06, surface: true },
  mines: { sun: 0, fill: 0, hemi: 0.26, sky: [0.36, 0.44, 0.58], ground: [0.26, 0.19, 0.12], fog: [0.026, 0.036, 0.052], scatter: 0, density: 0.0095, exposure: 1.45, rays: 0, bloom: 1.15, sat: 0.94, surface: false },   // (sat was 0.7 while the stone ran orange; it is grey now)
  heartwood: { sun: 0, fill: 0, hemi: 0.4, sky: [0.4, 0.3, 0.2], ground: [0.3, 0.18, 0.09], fog: [0.05, 0.03, 0.015], scatter: 0, density: 0.006, exposure: 1.4, rays: 0, bloom: 1.05, sat: 0.92, surface: false },   // (the fill was teal: inside the tree all light is sap)
};
const NUM: (keyof Env)[] = ['sun', 'fill', 'hemi', 'scatter', 'density', 'exposure', 'rays', 'bloom'];

export class RealmEnv {
  id: EnvId = 'forest';
  private readonly cur: Env = JSON.parse(JSON.stringify(ENVS.forest));
  private readonly fill: THREE.DirectionalLight | null;
  private readonly fill0: number;
  /** shown only under open sky (terrain, trees, sky dome...) */
  surface: THREE.Object3D[] = [];
  /** shown only in their realm */
  only: Partial<Record<'mines' | 'heartwood', THREE.Object3D[]>> = {};
  private first = true;
  /** weather under open sky: 0..1 soft rain, 0..1 dawn mist */
  rain = 0; mist = 0;
  /** the hunter is indoors (src/world/plan.ts roomAt): no rain, mist or sun shafts, thin haze, the
   *  interior's sound. Set each frame; eased here. */
  indoors = false;
  private ind = 0; private soundIn = false;
  /** colour saturation the realm wants (lamp-lit stone runs red without it) */
  sat = 1;
  /** the hunter's belt lantern: a soft warm light carried underground, so the hunter and whatever is close never read as black cut-outs */
  readonly lantern = new THREE.PointLight(0xffcf9a, 0, 10, 1.4);
  private lanternK = 0;

  constructor(private readonly gfx: Gfx) {
    this.fill = (gfx.scene.children.find((c) => (c as THREE.DirectionalLight).isDirectionalLight && c !== (gfx.sun as unknown as THREE.Object3D)) as THREE.DirectionalLight) ?? null;
    this.fill0 = this.fill?.intensity ?? 0;
    this.lantern.castShadow = false; gfx.scene.add(this.lantern);
  }

  static pick(realm: string, y: number): EnvId { return realm === 'heartwood' ? (y > 204 ? 'crown' : 'heartwood') : (realm as EnvId); }

  update(dt: number, id: EnvId): void {
    const changed = id !== this.id || this.first; this.id = id; const t = ENVS[id], c = this.cur; const k = this.first ? 1 : Math.min(1, dt * 2.6); this.first = false;
    for (const key of NUM) (c[key] as number) += ((t[key] as number) - (c[key] as number)) * k;
    // Finish the eased sun fade under cover. The exponential tail alone never reaches
    // zero, so both shadow cascades kept rendering for the entire underground visit.
    if (!t.surface) c.sun = Math.max(0, c.sun - 0.15 * dt);
    for (let i = 0; i < 3; i++) { c.sky[i] += (t.sky[i] - c.sky[i]) * k; c.ground[i] += (t.ground[i] - c.ground[i]) * k; c.fog[i] += (t.fog[i] - c.fog[i]) * k; }
    this.sat += ((t.sat ?? 1) - this.sat) * k;
    this.lanternK += ((t.surface ? 0 : id === 'mines' ? 1 : 0.5) - this.lanternK) * k; this.lantern.intensity = 7.5 * this.lanternK; this.gfx.viewLamp.intensity = 0.55 * this.lanternK;
    const g = this.gfx;
    { const z = shared.uCanopyScale.value; z.z += ((t.dapple ?? 0) - z.z) * k; if (z.z < 0.004) z.z = 0; }
    this.ind += ((this.indoors ? 1 : 0) - this.ind) * Math.min(1, dt * 3);
    const out = 1 - this.ind, wr = t.surface ? this.rain * out : 0, wm = t.surface ? this.mist * out : 0;
    const shade = t.surface ? Math.max(wr, shared.uCloud.value * out * 0.81) : 0;
    (g.sun as unknown as THREE.Light).intensity = c.sun * (1 - 0.62 * shade) * (1 - 0.09 * wm); if (this.fill) this.fill.intensity = this.fill0 * c.fill;
    // under a roof the sky does not light the room: what is left is what the walls throw back, warm and low,
    // and the lamps and the hearth carry the rest (the eye opens a little: exposure, below)
    const iw = t.surface ? this.ind : 0;
    g.hemi.intensity = c.hemi * (1 - 0.12 * wr) * (1 - 0.74 * iw);
    g.hemi.color.setRGB(c.sky[0] + (0.62 - c.sky[0]) * iw, c.sky[1] + (0.5 - c.sky[1]) * iw, c.sky[2] + (0.36 - c.sky[2]) * iw); g.hemi.groundColor.setRGB(c.ground[0], c.ground[1], c.ground[2]);
    if (this.fill) this.fill.intensity *= 1 - 0.8 * iw;
    const fk = wr * 0.75;
    g.fog.color.setRGB(c.fog[0] + (0.4 - c.fog[0]) * fk, c.fog[1] + (0.45 - c.fog[1]) * fk, c.fog[2] + (0.49 - c.fog[2]) * fk);
    g.fog.near = c.scatter * (1 - 0.55 * wr + 0.3 * wm); g.fog.far = c.density * (1 + 1.2 * wr + 0.5 * wm) * (1 - 0.75 * this.ind);
    shared.uIndoors.value = this.ind;
    shared.uWet.value += (wr - shared.uWet.value) * k;
    g.exposure = c.exposure * (1 + 0.3 * iw + 0.08 * shade);
    g.fx.rays = c.rays * (1 - 0.84 * shade + 0.6 * wm) * out; g.fx.bloom = c.bloom;
    const soundIn = this.indoors && t.surface;
    if (soundIn !== this.soundIn) { this.soundIn = soundIn; if (!changed) audio.setEnvironment(soundIn ? 'interior' : id === 'forest' ? 'forest' : 'canopy'); }
    if (changed) {
      const surf = t.surface;
      for (const o of this.surface) o.visible = surf;
      for (const r of ['mines', 'heartwood'] as const) for (const o of this.only[r] ?? []) o.visible = id === r || (r === 'heartwood' && id === 'crown');
      audio.setEnvironment(id === 'mines' ? 'cave' : id === 'heartwood' || this.soundIn ? 'interior' : id === 'forest' ? 'forest' : 'canopy');
    }
  }
}
