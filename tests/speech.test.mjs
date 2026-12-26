import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { load, unload } from './load.mjs';

after(unload);
const { Speech, recording } = await load('/src/audio/speech.ts');
const { QUESTS } = await load('/src/game/data/quests.ts');
const { OFFERS, REPLIES, repliesFor } = await load('/src/game/data/replies.ts');
const { NPCS } = await load('/src/game/data/npcs.ts');
const { CREWS, report } = await load('/src/game/life/parties.ts');

function take(who,text) {
  const id = recording({who,text});
  assert.ok(id, who+' '+text);
  assert.ok(statSync(new URL('../public/voice/'+id+'.mp3',import.meta.url)).size>5000,id);
  return id;
}

test('scripted offers, questions, responses and greetings have matching recordings', () => {
  // These two speakers still have text-only optional lines. Their quest steps are voiced.
  const partial = new Set(['tanner','sorrel']);
  function check(scene,npc) {
    for (const [question,answer] of repliesFor(scene,npc)) {
      take('You',question);
      if (!partial.has(npc)) take(NPCS[npc].name,answer);
    }
  }
  for (const q of Object.values(QUESTS)) {
    if (q.kind === 'side') {
      assert.ok(OFFERS[q.id],q.id);
      if (!partial.has(q.giver)) take(NPCS[q.giver].name,OFFERS[q.id]);
      check(q.id+'/offer/'+q.giver,q.giver);
    }
    for (const step of q.steps) for (const o of step.objectives) {
      if (o.kind === 'talk') check([q.id,step.id,o.npc].join('/'),o.npc);
    }
  }
  for (const npc of Object.keys(REPLIES)) {
    check('',npc);
    if (!partial.has(npc)) for (const text of NPCS[npc].barks) {
      if (!text.includes('{')) take(NPCS[npc].name,text);
    }
  }
});

test('both members of every work party speak their reports, even after a setback', () => {
  const ids = new Set();
  for (const crew of CREWS) for (const [i,person] of crew.people.entries()) {
    for (const stage of ['meet','out','work','back','home']) for (const round of [0,1]) {
      for (const scars of [[],['hp_road_cart'],['hp_mill_shutters']]) {
        ids.add(take(person.name,report(crew,{stage,round},i,new Set(scars))));
      }
    }
  }
  assert.equal(ids.size,24);
});

test('Stillwater and homecoming have matching voice for either question and answer', () => {
  for (const scene of ['mq1_tracks/warden/warden','mq1_tracks/report/warden','mq9_king/home/warden']) {
    for (const [question,answer] of repliesFor(scene,'warden')) {
      assert.ok(recording({who:'You',text:question}),question);
      assert.ok(recording({who:'Maren Holt',text:answer}),answer);
    }
  }
});

test('the spoken campaign has a real file per line, including all weapon substitutions', () => {
  for (const q of Object.values(QUESTS)) for (const s of q.steps) {
    const lines = [...s.onStart??[], ...s.objectives.flatMap(o=>o.lines??[]), ...s.onDone??[]];
    for (const l of lines) for (const word of l.text.includes('{shots}') ? ['arrows','shots','bolts'] : ['']) {
      const text = l.text.replace('{shots}', word);
      const id = recording({who:l.who,text});
      assert.ok(id, q.id+' '+text);
      assert.ok(statSync(new URL('../public/voice/'+id+'.mp3',import.meta.url)).size > 5000, id);
      assert.equal(recording({who:l.who,text:text+'!'}), undefined);
      assert.equal(recording({who:'Different speaker',text}), undefined);
    }
  }
});

test('a late download cannot interrupt a newer line, an old end event cannot advance it', async (t) => {
  const line = QUESTS.mq1_tracks.steps[1].objectives[0].lines;
  const arrivals = new Map(), playing = [];
  t.mock.method(globalThis,'fetch',url=>new Promise(resolve=>arrivals.set(url,()=>resolve({ok:true,arrayBuffer:()=>url}))));
  const gain = {value:1,setTargetAtTime(){},setValueAtTime(){},linearRampToValueAtTime(){}};
  const ctx = {
    currentTime: 1,
    createBufferSource: () => ({ context:ctx, connect(){}, disconnect(){}, start(){playing.push(this)}, stop(){this.stopped=true} }),
    decodeAudioData: buf => buf,
    createGain: () => ({gain,connect(){},disconnect(){}}),
  };
  const mixer = new Speech();
  mixer.connect({context:ctx, gain},{gain});
  mixer.play(line[0],line[1]);
  mixer.play(line[1]);
  arrivals.get('voice/wolves.mp3')();
  arrivals.get('voice/warden.mp3')();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(playing.length,1);
  assert.equal(playing[0].buffer,'voice/wolves.mp3');
  mixer.play(line[0]);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(playing[0].stopped,true);
  playing[0].onended();
  assert.equal(mixer.finished,false);
  assert.equal(mixer.busy,true);
  playing[1].onended();
  assert.equal(mixer.finished,true);
  mixer.stop();
  assert.equal(mixer.cue,undefined);
  assert.equal(mixer.busy,false);

  // An unrecorded subtitle still owns the HUD until dismissed.
  assert.equal(mixer.play({who:'You',text:''}),false);
  assert.equal(mixer.nearby(line[0]),false);
  mixer.stop();
  assert.equal(mixer.nearby(line[0]),true);
  assert.equal(mixer.nearby(line[1]),false);
  await new Promise(resolve=>setImmediate(resolve));
  playing[2].onended();
  assert.equal(mixer.finished,false);
  assert.equal(mixer.busy,false);
  assert.equal(mixer.play(line[0]),true);
  mixer.setMuted(true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(playing.length,3);
  assert.equal(mixer.busy,false);
  assert.equal(mixer.cue,'warden');
  assert.equal(mixer.play(line[1]),false);
  assert.equal(mixer.cue,'wolves');
  mixer.setMuted(false);
  assert.equal(mixer.play(line[1]),true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(playing.length,4);
  mixer.stop();
});
