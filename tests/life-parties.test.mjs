import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';
after(unload);

const shifts = () => load('/src/game/life/parties.ts');

test('each working pair can be followed through ten minutes and found on its return', async () => {
  const { CREWS, memberAt, shiftAt, shiftDuration } = await shifts();
  assert.equal(new Set(CREWS.flatMap(c => c.people.map(p => p.name))).size, 6);
  for (const c of CREWS) {
    let previous = shiftAt(c, 0), crossings = 0;
    assert.deepEqual(shiftAt(c,-0.016), previous, 'a late first frame cannot start on a negative shift');
    const stages = new Set();
    for (let n = 1; n <= 6000; n++) {
      const s = shiftAt(c, n/10);
      stages.add(s.stage);
      const [ax,az] = memberAt(s,0), [bx,bz] = memberAt(s,1);
      assert.ok(Math.hypot(ax-bx,az-bz) > 1, 'keep separate lanes');
      if (previous.mines !== s.mines) {
        assert.equal(c.id, 'relief');
        crossings++;
      } else {
        assert.ok(Math.hypot(s.x-previous.x, s.z-previous.z) < 0.17, 'walk at a steady pace');
        for (const i of [0,1]) {
          const [x,z] = memberAt(previous,i), [xx,zz] = memberAt(s,i);
          assert.ok(Math.hypot(x-xx,z-zz) < 0.33, 'no cuts on corners');
        }
      }
      previous = s;
    }
    assert.deepEqual([...stages], ['meet','out','work','back','home']);
    if (c.id === 'relief') assert.ok(crossings >= 2, 'into the hall and back');
    const next = shiftAt(c, shiftDuration(c));
    assert.equal(next.round, 1);
    assert.equal(next.stage, 'meet');
    assert.deepEqual([next.x,next.z], c.road[0]);
  }
});

test('shift, route, equipment and cast derive from saved play time independently of frame rate', async () => {
  const { CREWS, shiftAt } = await shifts();
  for (const t of [5, 50, 76, 104, 150, 180, 217, 523, 672, 1934]) {
    const saved = JSON.stringify({playTime:t});
    for (const c of CREWS) {
      const before = shiftAt(c,t);
      shiftAt(c,t+300);
      assert.deepEqual(shiftAt(c, JSON.parse(saved).playTime), before);
    }
  }
});

test('crew reports give distinct accounts and reflect both event losses and recoveries', async () => {
  const { CREWS, shiftAt, report } = await shifts();
  for (const c of CREWS) {
    const s = shiftAt(c, 0), scars = new Set();
    const before = report(c,s,0,scars);
    assert.notEqual(report(c,s,1,scars), before);
    if (c.id === 'hart') continue;
    scars.add(c.id === 'trail' ? 'hp_road_cart' : 'hp_mill_shutters');
    assert.match(report(c,s,0,scars), /No cart|flour/);
    scars.clear();
    assert.equal(report(c,s,0,scars), before);
  }
});

test('asking a working hunter adds a route pin without overriding combat help or awarding credit', async () => {
  const { Chat } = await load('/src/game/life/chat.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const chat = new Chat({ hunters: [] }, new EventBus());
  const point = { x:1.1, y:2, z:146, name:'South Track bend' };
  chat.witness('trail0', 'Nessa Crow', 'Mind the chips.', point);
  assert.equal(chat.marks[0].name,point.name);
  assert.deepEqual(chat.replies,['thanks']);
  chat.reply('thanks');
  assert.deepEqual(chat.replies,['hand','seen']);
  chat.dispose();
});

test('one worker kneels under a standing lookout, and the axe meets the downhill side of the pine', async () => {
  globalThis.Image ??= class {};
  globalThis.document ??= {
    createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }),
    createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }),
  };
  const THREE = await load('three');
  const { Parties } = await load('/src/game/life/partyview.ts');
  const { groundHeight } = await load('/src/world/layout.ts');
  const { CREWS, shiftAt } = await shifts();
  const game = { playTime: 0, quests: { isStepReached: () => false } };
  const parties = new Parties(game,(x,z,y,n) => { n?.set(0,1,0); return groundHeight(x,z); }, {}, () => true);
  for (const [i,t] of [[0,101.24],[1,66]]) {
    const s = shiftAt(CREWS[i],t);
    const pos = new THREE.Vector3(s.x,groundHeight(s.x,s.z),s.z);
    for (let j = 45; j >= 0; j--) {
      game.playTime = t-j/30;
      parties.update(1/30,pos,true,[],true);
    }
    const { walkers, props } = parties.pairs[i];
    const [worker,lookout] = walkers;
    const knees = walkers.map(w => w.avatar.person.bone.shinR.getWorldPosition(new THREE.Vector3()).y-w.pos.y);
    assert.ok(knees[0] < 0.19 && knees[1] > 0.4, 'one planted knee and one standing partner');
    assert.equal(lookout.action,'On watch');
    if (i === 0) {
      const edge = worker.avatar.person.bone.handR.localToWorld(new THREE.Vector3(0.024,-0.55,-0.135));
      props[1].worldToLocal(edge);
      assert.ok(Math.abs(edge.x) < 0.57 && Math.hypot(edge.y,edge.z) < 0.17 && edge.y > 0.065, 'blade touches the top of the middle round');
    }
  }
});
