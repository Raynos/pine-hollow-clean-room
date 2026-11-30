import * as THREE from 'three';
import { Gfx, pending, shared, setMaxAnisotropy } from './core/gfx';
import { Terrain } from './world/terrain';
import { Forest } from './world/forest';
import { Sky } from './world/sky';
import { Scatter } from './world/scatter';
import { Heartpine } from './world/heartpine';
import { Atmos } from './world/atmos';
import { groundHeight } from './world/layout';

async function boot(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const gfx = new Gfx(canvas);
  setMaxAnisotropy(Math.min(8, gfx.renderer.capabilities.getMaxAnisotropy()));
  const terrain = new Terrain();
  gfx.scene.add(terrain.group);
  const forest = new Forest(gfx.quality.phone);
  gfx.scene.add(forest.group);
  const heart = new Heartpine();
  gfx.scene.add(heart.group);
  const sky = new Sky(gfx.fog);
  gfx.scene.add(sky.mesh);
  const scatter = new Scatter();
  gfx.scene.add(scatter.group);
  const atmos = new Atmos(gfx.quality.phone);
  gfx.scene.add(atmos.group);
  await scatter.build(gfx.quality.phone);
  await Promise.all(pending);
  forest.finish(gfx.renderer);

  const q = new URLSearchParams(location.search);
  const cam = (q.get('cam') ?? '2,1.7,236,0,0.12').split(',').map(Number);
  const state = { x: cam[0], y: cam[1], z: cam[2], yaw: cam[3], pitch: cam[4], abs: q.has('abs') };
  (window as unknown as Record<string, unknown>).__ph = { gfx, forest, state, THREE };

  let last = performance.now();
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    shared.uTime.value += dt;
    const c = gfx.camera;
    c.fov = q.has('fov') ? Number(q.get('fov')) : gfx.portrait ? 78 : 58; c.updateProjectionMatrix();
    c.position.set(state.x, state.abs ? state.y : groundHeight(state.x, state.z) + state.y, state.z);
    c.rotation.set(state.pitch, state.yaw, 0, 'YXZ');
    sky.mesh.position.copy(c.position);
    sky.update(gfx.fog);
    forest.update(c.position);
    scatter.update(c.position);
    atmos.update(gfx.height * gfx.pixelRatio, 1);
    gfx.render(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
boot().catch((e) => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;inset:0;color:#f88;padding:16px;white-space:pre-wrap">${String(e?.stack ?? e)}</pre>`); });
