// Capture a static reflection probe of the real treeline from the middle of Stillwater.
// Run with PH_PORT=<Vite port> node scripts/bake-stillwater.mjs after moving the shore or trees.
import { writeFileSync } from 'node:fs';
import { browserSession } from './browser-session.mjs';

function capture() {
  const { gfx, world, THREE: T } = window.__ph;
  const { scene, renderer } = gfx;
  // Keep the horizon and ground. The dock and lamp are projected separately, near their real positions.
  for (const child of scene.children) {
    if (child.name === 'water' || child.name.startsWith('sites') || child.isSkinnedMesh) child.visible = false;
  }
  const size = 1024;
  const target = new T.WebGLRenderTarget(size, size, { samples: 4, colorSpace: T.SRGBColorSpace });
  const cam = new T.PerspectiveCamera(90, 1, 0.1, 600);
  cam.position.set(-88, 0.15, 168);
  world.update(cam, 0);
  renderer.setRenderTarget(target);
  const sides = [];
  for (const [x, z] of [[1,0],[0,1],[-1,0],[0,-1]]) {
    cam.lookAt(cam.position.x + x, cam.position.y, cam.position.z + z);
    renderer.clear();
    renderer.render(scene, cam);
    const data = new Uint8Array(size * size * 4);
    renderer.readRenderTargetPixels(target, 0, 0, size, size, data);
    sides.push(data);
  }
  renderer.setRenderTarget(null);
  target.dispose();

  // Pack the first 34 degrees over the horizon (tan = 0.67). WebGL readback starts at the bottom.
  const canvas = document.createElement('canvas'), w = canvas.width = 2048, h = canvas.height = 256;
  const ctx = canvas.getContext('2d'), out = ctx.createImageData(w,h);
  const coord = x => Math.max(0, Math.min(size-1, Math.floor((1 + x) * size/2)));
  for (let i = 0; i < w; i++) {
    const a = (i + 0.5) * 2 * Math.PI / w;
    const x = Math.cos(a), z = Math.sin(a);
    const m = Math.max(Math.abs(x), Math.abs(z));
    const side = Math.round(a * 2 / Math.PI) % 4;
    const s = [z, -x, -z, x][side] / m;
    for (let j = 0; j < h; j++) {
      const y = (h-j-0.5) * 0.67 / h;
      const data = sides[side];
      const ix = coord(s), iy = coord(y/m);
      const k = 4 * (iy * size + ix);
      out.data.set(data.subarray(k,k+4), 4 * (j*w+i));
    }
  }
  ctx.putImageData(out,0,0);
  return canvas.toDataURL('image/webp', 0.86).split(',')[1];
}

const port = process.env.PH_PORT;
if (!port) throw new Error('Set PH_PORT to the Vite port.');
const browser = await browserSession(port, 'ph-stillwater-probe');
try {
  await browser.call('Page.navigate', {url:'http://localhost:'+port+'/?new&nohud&cam=-88,0.15,168,0,0&abs&at=-90,134,0&tier=desktop'});
  await browser.wait('!!window.__ph?.world');
  await browser.evaluate('new Promise(resolve=>setTimeout(resolve,6000))');
  const image = await browser.evaluate('('+capture+')()');
  const data = Buffer.from(image, 'base64');
  if (data.toString('ascii', 8, 12) !== 'WEBP' || data.length < 8192) throw Error('Empty reflection probe');
  writeFileSync('public/assets/tex/stillwater.webp', data);
} finally { browser.close(); }
