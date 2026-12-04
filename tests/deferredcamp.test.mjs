import {after, test} from 'node:test';
import assert from 'node:assert/strict';
import {load, unload} from './load.mjs';

after(unload);

test('a streamed camp first resolves its floor after its room is built', async () => {
  const {EnemySim} = await load('/src/game/ai/sim.ts');
  const {EventBus} = await load('/src/game/events.ts');
  let ready = false, queries = 0;
  const world = {
    spawnFloorReady: () => ready,
    loc: () => { queries++; return {x:0, y:ready ? 14 : 11, z:0}; },
    floorY: () => ready ? 14 : 11, waterY: () => -Infinity, los: () => true,
  };
  const camp = {id:'hall', loc:'hall', zone:'hush', radius:4, level:[14,14],
    enemies:[{def:'hu_rootcrawler',count:2}], respawn:180, rareChance:0};
  const sim = new EnemySim(world, {bus:new EventBus(), camps:[camp], safe:[],
    bosses:{}, elites:{}, rng:()=>0.5});
  const player = {pos:{x:40,y:14,z:0}, vel:{x:0,y:0,z:0}, alive:true,
    radius:0.35,height:1.8,level:14,crouching:false,sinceShot:99};
  const tick = () => { for (let i=0; i<40; i++) sim.update(1/30, player); };
  tick();
  assert.equal(queries,0);
  assert.equal(sim.enemies.length,0);
  ready = true;
  tick();
  assert.equal(sim.enemies.length,2);
  for (const enemy of sim.enemies) assert.equal(enemy.home.y,14);
});
