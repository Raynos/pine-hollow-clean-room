// First-use hints show once (src/ui/hints.ts): "X to dodge" came back after a fight in the review
// (docs/REVIEW-R3-INTERIM.md, U11) because a blow taken in its first seconds put it back in the queue.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { load, unload } from './load.mjs';

after(unload);

// just enough of a page for the hint line: an element whose 'on' class is the hint on screen
const fakeEl = () => {
  const cls = new Set();
  return { className: '', innerHTML: '', style: {}, classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), has: (c) => cls.has(c) } };
};
globalThis.document ??= { createElement: fakeEl };
const root = { appendChild() {} };

/** Runs `secs` of 60 fps frames; `state(t)` gives [blocked, busy]; returns how often the hint came up. */
function play(h, secs, state) {
  let shows = 0, was = null;
  for (let f = 0; f < secs * 60; f++) {
    const [blocked, busy] = state(f / 60);
    h.update(1 / 60, blocked, busy);
    if (h.showing && h.showing !== was) shows++;
    was = h.showing;
  }
  return shows;
}

test('a hint hit by a blow while it shows stays up and never comes back', async () => {
  const { Hints } = await load('/src/ui/hints.ts');
  const h = new Hints(root, (id) => id);
  h.want('dodge');
  // a fight: blows land now and then for a minute; the enemy keeps winding up (want again each second)
  const shows = play(h, 60, (t) => { if (Math.abs(t % 1) < 1e-6) h.want('dodge'); return [false, t > 0.5 && t % 4 < 1.2]; });
  assert.equal(shows, 1, 'shown once');
  assert.ok(h.has('dodge'), 'and remembered');
});

test('a hint taken down by talk in its first seconds comes back once, and only once', async () => {
  const { Hints } = await load('/src/ui/hints.ts');
  const h = new Hints(root, (id) => id);
  h.want('reload');
  // talk opens a second after each showing begins, three times over
  let start = -1;
  const shows = play(h, 60, (t) => {
    if (h.showing && start < 0) start = t;
    if (!h.showing) start = -1;
    if (!h.has('reload')) h.want('reload');
    return [start >= 0 && t - start > 1 && t - start < 3, false];
  });
  assert.equal(shows, 2, 'twice at most');
  assert.ok(h.has('reload'));
});

test('no new hint starts over a prompt or a blow, but starts once they pass', async () => {
  const { Hints } = await load('/src/ui/hints.ts');
  const h = new Hints(root, (id) => id);
  h.want('map');
  play(h, 2, () => [false, true]);
  assert.equal(h.showing, null, 'held while busy');
  play(h, 1, () => [false, false]);
  assert.equal(h.showing, 'map', 'then shown');
});
test('only a live windup reaching the hunter offers dodge and a modal cannot replay it', async () => {
  const { Hints, aimedTell } = await load('/src/ui/hints.ts');
  const h = new Hints(root, id => id);
  const pos = {x:0,y:0,z:3};
  const foe = {id:1, state:'windup',pos:{x:0,y:0,z:0},def:{height:1},scale:1};
  const line = {owner:1,shape:'line',pos:foe.pos,dir:{x:0,y:0,z:1},radius:.2,length:6,t:0,dur:1};
  const sim = {enemies:[foe],telegraphs:[line],cones:[]};
  assert.equal(aimedTell(sim,pos,()=>false),false,'wall between attacker and hunter');
  assert.equal(aimedTell(sim,{...pos,x:2},()=>true),false,'outside line');
  assert.equal(aimedTell(sim,pos,()=>true),true);
  h.update(.1,true,false,true);
  h.update(.1,false,false,false);
  assert.equal(h.showing,null,'past windup cannot queue a hint');
  h.update(.1,false,false,true);
  assert.equal(h.showing,'dodge');
  h.update(.1,true,false,true);
  for(let i=0;i<120;i++) h.update(.1,false,false,true);
  assert.equal(h.showing,null);
  assert.ok(h.has('dodge'));
  sim.telegraphs=[];sim.cones=[{owner:1,pos:foe.pos,dx:0,dz:1,reach:4,half:45,t:0,dur:1}];
  assert.equal(aimedTell(sim,pos,()=>true),true);
  assert.equal(aimedTell(sim,{...pos,z:-1},()=>true),false);
  sim.cones=[];sim.telegraphs=[{...line,shape:'ground',pos,radius:2}];
  assert.equal(aimedTell(sim,pos,()=>true),true);
  foe.state='recover';
  assert.equal(aimedTell(sim,pos,()=>true),false);
});
