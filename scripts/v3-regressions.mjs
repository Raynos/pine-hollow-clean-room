// PH_PORT=<dev server> node scripts/v3-regressions.mjs
// Recreate two awkward approaches from the story walker. Seed only the
// starting positions and quest states. Use the live prompt and character.
import assert from 'node:assert/strict';
import { browserSession } from './browser-session.mjs';
const port = process.env.PH_PORT;
const chapters = ['mq1_tracks','mq2_tanner','mq3_barrow','mq4_lookout','mq5_seal','mq6_forge','mq7_silverbough','mq8_seed','mq9_king'];

async function fixture(chapter, lvl, step, run) {
  const id = chapters[chapter-1], skip = chapters.slice(0,chapter-1).join(',');
  const b = await browserSession(port,'ph-regression-'+chapter);
  try {
    await b.call('Page.navigate',{url:'http://localhost:'+port+'/?new&ui=desktop&lvl='+lvl+'&skip='+skip});
    await b.wait('!!window.__ph');
    const check = await b.evaluate(`(async () => {
      const p=__ph, q=p.game.quests, id='${id}', {QUESTS}=await import('/src/game/data/index.ts');
      if(q.stepIndex(id)<0) q.start(id,true);
      for(let i=0;i<30;i++){
        const s=QUESTS[id].steps[q.stepIndex(id)];
        if(s.id==='${step}')break;
        q.completeObjective(id,s.objectives.findIndex((o,j)=>q.objectiveOpen(id,j)));
      }
      while(p.hud.talking)p.hud.advance();
      return QUESTS[id].steps[q.stepIndex(id)].id;
    })()`);
    assert.equal(check,step);
    await run(b);
  } finally { b.close(); }
}

await fixture(6,8,'forged',async b=>{
  // Pin Dorrik at the point on his work route that overlaps the anvil.
  await b.evaluate(`(async()=>{
    const p=__ph;
    await p.world.ensureRealm('mines');
    p.player.teleport(-23.98990,-83.94,46.03398);
    const smith=p.director.interactables.find(i=>i.id==='npc:smith');
    const update=p.life.update.bind(p.life);
    p.life.update=(...args)=>{
      update(...args);
      Object.assign(smith.pos,{x:-25.13339,y:-83.9999,z:43.79454});
    };
    p.rig.yaw=.472;p.rig.pitch=-.05;p.rig.snap(p.player.body.position);
  })()`);
  await b.wait('__ph.director.focus?.id==="npc:smith" && !!__ph.hobby.prompt',15000);
  const prompts=await b.evaluate('[__ph.hud.prompt,__ph.hobby.prompt]');
  assert.deepEqual(prompts,['Talk to Dorrik','Work at the anvil']);
  await b.evaluate('__ph.hud.onUse()');
  await b.wait('__ph.hud.talking && __ph.game.quests.stepIndex("mq6_forge")===7',3000);
  assert.equal(await b.evaluate('__ph.panels.open'),null);
  console.log('Forge turn-in passed with both prompts in range.');
});

await fixture(9,14,'roothall',async b=>{
  // Follow the actual compass from the wrong side of a buttress.
  const result=await b.evaluate(`(async()=>{
    const p=__ph, frame=()=>new Promise(ok=>requestAnimationFrame(ok));
    p.player.teleport(21.3013,10.35,29.2784);
    p.rig.snap(p.player.body.position);
    for(let i=0;i<24;i++)await frame();
    const path=[];
    for(let i=0;i<550 && p.hud.prompt!=='Enter the Heartwood';i++){
      const f=p.player.body.position,t=p.hud.d.resolve('roothall');
      if(i%30===0)path.push([f.x,f.z,t.x,t.z].map(Math.round));
      p.rig.yaw=Math.atan2(f.x-t.x,f.z-t.z);p.dbg.my=1;
      await frame();
    }
    p.dbg.my=0;
    return {prompt:p.hud.prompt,path};
  })()`);
  console.log('Root Hall approach',JSON.stringify(result));
  assert.equal(result.prompt,'Enter the Heartwood');
  await b.evaluate('__ph.hud.onUse()');
  await b.wait('__ph.director.area.realm==="heartwood"',25000);
  console.log('Root Hall door passed on foot.');
});
