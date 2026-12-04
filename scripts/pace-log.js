// Observe the awarded amount, including bonuses and the level cap.
(async () => {
  const p = window.__ph, quests = p.game.quests;
  const { QUESTS, ENEMIES, BOSSES, ELITES } = await import('/src/game/data/index.ts');
  const { PUZZLES } = await import('/src/game/hobby/data.ts');
  const time = () => Math.round(p.game.playTime * 10) / 10;
  const tally = window.__journey = {
    levels: [[p.game.player.level, time()]], starts: [], done: [], sources: {},
    xp: {main:0, side:0, kills:0, hobbies:0, exploration:0},
  };
  const start = quest => tally.starts.push([quest,p.game.player.level,time()]);
  quests.active().forEach(start);
  p.bus.on('questStarted', ({quest}) => start(quest));
  p.bus.on('questDone', ({quest}) => tally.done.push([quest,p.game.player.level,time()]));
  p.bus.on('levelUp', ({level}) => tally.levels.push([level,time()]));

  const groups = new Map();
  const rewards = new Map(Object.values(QUESTS).map(d=>[d.name,{def:d,count:quests.timesDone(d.id)}]));
  for (const d of [...Object.values(ENEMIES),...Object.values(BOSSES),...Object.values(ELITES)])
    groups.set(d.name,'kills');
  for (const name of ['gathering','crafting','a hidden cache',...PUZZLES.map(p=>p.name)])
    groups.set(name,'hobbies');
  p.bus.on('xp', ({amount,source}) => {
    const reward = rewards.get(source);
    let group = groups.get(source) ?? 'exploration';
    if (reward && quests.timesDone(reward.def.id) > reward.count) {
      reward.count = quests.timesDone(reward.def.id);
      group = reward.def.kind === 'main' ? 'main' : 'side';
    }
    tally.xp[group] += amount;
    tally.sources[source] = (tally.sources[source] ?? 0) + amount;
  });
})()
