// PH_PORT=... node scripts/review-props.mjs
import assert from 'node:assert/strict';
import { browserSession } from './browser-session.mjs';

const port = process.env.PH_PORT;
if (!port) throw Error('Supply PH_PORT');
const browser = await browserSession(port, 'prop-review');
try {
  await browser.call('Page.enable');
  await browser.call('Page.navigate', {
    url: 'http://localhost:' + port + '/?new&tier=phone&props=ledger,strongbox,vault,scroll',
  });
  await browser.wait('window.__ph?.gfx.renderer.info.programs.length');
  const inspect = () => {
    const p = window.__ph, renderer = p.gfx.renderer, gl = renderer.getContext();
    const programs = renderer.info.programs.map(entry => entry.program);
    const dapple = programs.filter(program => gl.getAttachedShaders(program)
      .some(shader => gl.getShaderSource(shader).includes('float phDapple()'))).length;
    const blocked = v => {
      const hit = p.world.physics.raycast(
        new p.THREE.Vector3(v.x, v.y + 0.45, v.z - 0.65),
        new p.THREE.Vector3(0, 0, 1), 1.3, 16);
      return hit?.tag === 'wood';
    };
    const ring = p.gfx.scene.children.find(group =>
      group.children.some(o => o.name === 'prop:ledger') &&
      group.children.some(o => o.name === 'prop:scroll') && group.children.length === 4);
    const samples = {};
    for (const item of ring.children) samples[item.name] = blocked(item.getWorldPosition(new p.THREE.Vector3()));
    for (const id of ['ashcloak_ledger','vane_strongbox','surveyor_cache','heart_seed']) {
      samples[id] = blocked(p.director.resolve(id));
    }
    return { phone: p.gfx.quality.phone, programs: programs.length, dapple, samples,
      unlinked: programs.filter(program => !gl.getProgramParameter(program,gl.LINK_STATUS)).length };
  };
  const result = await browser.evaluate('(' + inspect.toString() + ')()');
  console.log(JSON.stringify(result));
  assert.ok(result.phone && result.programs && result.dapple);
  assert.equal(result.unlinked, 0);
  for (const [name, hit] of Object.entries(result.samples)) assert.equal(hit, name !== 'prop:scroll', name);
} finally {
  browser.close();
}
