import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { TriggerLatch } from '../src/game/trigger.ts';

// Run the actual boot-local handlers without starting the renderer or a Vite server.
const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
function section(start, end = '\n') {
  const i = main.indexOf(start), j = main.indexOf(end, i + start.length);
  assert.ok(i >= 0 && j > i, 'Missing main.ts section at ' + start);
  return main.slice(i, j) + '\n';
}
function run(code, bindings) {
  const js = stripTypeScriptTypes('function handler() {\n' + code + '\n}');
  return Function(...Object.keys(bindings), '"use strict";\n' + js + '\nreturn handler();')(...Object.values(bindings));
}

test('Continue keeps a waiting horse across repeated mid-ride saves, even before its realm loads', () => {
  const horse = { id:'horse', aboard:false, x:1, y:2, z:3, yaw:0.5, world:'bank' };
  const ride = { id:'canoe', seconds:4 };
  const game = { journey:{ ride, mount:horse }, player:{}, mounts:new Set(['horse']),
    mountPlaceOk: m => m.world === horse.world };
  const director = {
    resumeRide(id,t) { this.ride = { id,t,pos:{ x:7,y:8,z:9 } }; return true; }
  };
  const player = { teleport(...xyz) { assert.deepEqual(xyz,[7,8,9]); } };
  const stable = { resume(m) { this.current = { def:{id:m.id}, state:'waiting', position:m, yaw:m.yaw, aboard:false }; } };
  for (const ready of [false,true]) {
    game.grounds = { ready: () => ready };
    run(section('let mountLater:', 'if (attract) game.quiet'), {
      game, director, player, stable, mount:{state:'stabled'}, attract:false,
      arsenal:{current:null}, ground:{}, stampAt: () => horse.world
    });
    game.journey = JSON.parse(JSON.stringify(game.liveJourney()));
    assert.deepEqual(game.journey.mount, horse);
    assert.deepEqual(game.journey.ride, ride);
  }
});

test('title suppresses weapon, tonic, look, crouch and reload inputs until play', () => {
  const code = section('const controlsEnabled =', 'if (canOpenPanel())')
    + section("if (controlsEnabled && input.pressed('crouch'))")
    + section('fi.aim = trigger.aim;') + 'return [crouch, fi.reload];';
  for (const attract of [true,false]) {
    const calls = [];
    const mark = name => () => calls.push(name);
    const result = run(code, {
      attract, mount:{changingSeat:false}, input:{pressed:()=>true}, game:{player:{loadout:['bow']}},
      arsenal:{toggleHolster:mark('holster'), cycleWeapon:mark('cycle'), equip:mark('slot')},
      hud:{useTonic:mark('tonic')}, rig:{look:mark('look')}, lkx:1, lky:2, lastWeapon:null,
      crouch:false, fi:{}, trigger:{}, dbg:{}
    });
    assert.deepEqual(calls, attract ? [] : ['look','holster','cycle','cycle','slot','tonic']);
    assert.deepEqual(result, [!attract,!attract]);
  }
});

test('opening a panel cancels both physical and toggled draws', () => {
  for (const toggle of [false,true]) {
    const latch = new TriggerLatch();
    latch.step(true,true,toggle,'draw');
    const arsenal = {current:'bow', draw:0.8, cancelDraw(){ this.draw=0; }};
    run(section('if (arsenal.current !== latchW', 'if (wdef?.mode'), {
      latch, arsenal, latchW:'bow', input:{uiMode:true}, wdef:{mode:'draw'}, game:{player:{}}
    });
    assert.equal(arsenal.draw,0);
    assert.equal(latch.on,false);
  }
});

test('each blocked click stops automatic fire even while the warning is throttled', () => {
  const latch = new TriggerLatch(), arsenal = {}, sim = {time:5};
  let warnings = 0;
  run(section('let blockedAt =', 'arsenal.targets ='), {latch, arsenal, sim, bus:{emit(){warnings++;}}});
  for (let i=0; i<2; i++) {
    assert.equal(latch.step(true,true,true,'auto'),true);
    arsenal.onBlocked();
    assert.equal(latch.step(false,false,true,'auto'),false);
    sim.time += 0.3;
  }
  assert.equal(warnings,1);
});

test('fieldwork gets zero elapsed time in a panel and resumes with the simulation', () => {
  const ticks = [];
  for (const open of ['map',null]) {
    run(section('const hold = !!panels.open') + section('fieldwork.update('), {
      panels:{open}, attract:false, ending:false, dt:0.03, feet:{}, player:{}, arsenal:{},
      fieldwork:{update(dt){ticks.push(dt);}}
    });
  }
  assert.deepEqual(ticks,[0,0.03]);
});
