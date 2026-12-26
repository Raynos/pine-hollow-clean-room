import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);

test('the gate mallet meets the mill tally on each strike in both rigs, and leaving puts out the lamp', async () => {
  globalThis.document ??= {
    createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }),
    createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  };
  const THREE = await load('three');
  const { AlderTrade } = await load('/src/world/millwork.ts');
  for (const phone of [false,true]) {
    const group = new THREE.Group(), lamps = [], hits = [];
    let handle = 0;
    const world = {gfx:{quality:{phone}},lamps:{add:v=>lamps.push(...v)},
      physics:{addBox:()=>handle++,moving:new Set(),setEnabled(){}}};
    const trade = new AlderTrade(world,group), at = {x:119,y:11,z:-99}, away = {x:0,y:8,z:0};
    const audio = {play:(id,opts)=>{assert.equal(id,'arrow_hit_wood'); hits.push(opts.pos);}};
    trade.inspect(0,.03,at,audio);
    assert.equal(lamps.length,0);
    trade.open(true);
    trade.inspect(1,.03,away,audio);
    assert.equal(lamps.length,0);
    trade.inspect(1.3,.03,at,audio);
    const mallet = group.getObjectByName('alder:mallet');
    const head = () => mallet.localToWorld(new THREE.Vector3(0,.112,.079));
    assert.equal(lamps.length,1);
    assert.ok(lamps[0].intensity>0);
    const high = lamps[0].y;
    for (const tap of [2.45,3.06,5.27]) {
      const prior = hits.length;
      trade.inspect(tap-.14,.03,at,audio);
      const windup = head();
      trade.inspect(tap,.03,at,audio);
      assert.equal(hits.length,prior+1);
      assert.ok(head().distanceTo(hits.at(-1))<.002,'the impact sound and mallet face coincide');
      assert.ok(windup.distanceTo(head())>.125,'the wrist brings the mallet back');
      trade.inspect(tap,.03,at,audio);
      trade.inspect(tap+.03,.03,at,audio);
      assert.equal(hits.length,prior+1);
    }
    assert.ok(high>lamps[0].y+.08);
    assert.ok(Math.abs(hits[0].y-hits[2].y-.26)<.001);
    trade.inspect(6,.03,away,audio);
    assert.equal(lamps[0].intensity,0);
    assert.equal(group.getObjectByName('alder:receiver').visible,false);
    trade.inspect(13.45,.03,at,audio);
    assert.equal(hits.length,3,'no catch-up impact on re-entry');
    assert.ok(head().distanceTo(hits[0])<.002,'the receiver resumes on the saved journey clock');
    trade.open(false);
    assert.equal(lamps[0].intensity,0);
    assert.equal(handle,2,'only the bench and wagon occupy space');
  }
});
