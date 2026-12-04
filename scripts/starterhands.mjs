// Browser playtest. Use window.__starter=1 with the walking story bot.
export function starterHands(p, clock, bot) {
  const player = p.game.player, rifle = p.arsenal.defs.rifle;
  const fights = new Map(), damage = {}, deaths = {}, quests = [];
  const start = clock.now();
  let aimed = null, shots = 0, hits = 0, trigger = false, next = 0, error = 0;
  let windowStart = 0, lastThreat = -Infinity, dodges = 0, misses = 0;
  const now = () => (clock.now() - start) / 1000;
  const record = e => {
    if (!fights.has(e.id)) fights.set(e.id, { kind: e.def.id, level: player.level,
      first: now(), shots: 0, hits: 0, kill: null });
    return fights.get(e.id);
  };
  const previousShot = p.arsenal.onShot;
  p.arsenal.onShot = shot => {
    previousShot?.(shot);
    if (shot.id === 'rifle' && aimed) { shots++; record(aimed).shots++; }
  };
  p.bus.on('enemyHit', ({enemyId, info}) => {
    if (info.by || info.weapon !== 'rifle' || !info.damage) return;
    const e = p.sim.enemies.find(e => e.id === enemyId);
    if (e) { hits++; record(e).hits++; }
  });
  p.bus.on('enemyKilled', e => {
    if (!e.by && fights.has(e.enemyId)) fights.get(e.enemyId).kill = now();
  });
  p.bus.on('playerHurt', e => { damage[e.source] = (damage[e.source] ?? 0) + e.amount; });
  p.bus.on('playerDied', e => { deaths[e.source] = (deaths[e.source] ?? 0) + 1; });
  p.bus.on('dodge', () => dodges++);
  p.bus.on('questDone', ({quest}) => {
    quests.push({quest, seconds: now(), deaths: bot.deaths(), rounds: p.arsenal.ammo.rifle,
      coins: player.coins, level: player.level});
    if (quest === 'mq2_tanner') bot.log.push('STARTER ' + JSON.stringify({
      fights: [...fights.values()], damage, deaths, quests, shots, hits, dodges,
    }));
  });
  // A target must be visible. With no prey in view, circle the quest marker.
  let search = 0, reached = '';
  return {
    search(home, go) {
      const key = home.x + ',' + home.z;
      if (reached !== key) {
        if (go(home.x,home.y,home.z,6)) { reached = key; search = 0; }
        return;
      }
      const a = search * Math.PI / 4;
      const r = 16 + (Math.floor(search/8)%3)*14;
      const x = home.x + Math.sin(a)*r, z = home.z + Math.cos(a)*r;
      const y = p.groundHeight(x,z);
      if (p.world.waterY(x,z) > y || go(x,y,z,4)) search++;
    },
    aim(e) {
      const t = now();
      if (!e) { aimed = null; trigger = p.dbg.fire = false; return; }
      if (t - lastThreat > 3) { windowStart = t; next = t + 0.28; }
      lastThreat = t; aimed = e;
      const cam = p.gfx.camera.position, dx = e.pos.x-cam.x, dz = e.pos.z-cam.z;
      const distance = Math.hypot(dx,dz);
      const resting = (t-windowStart)%5 >= 2.5;
      if (trigger) { p.dbg.fire = trigger = false; }
      else if (!resting && t >= next && !p.arsenal.reloading && p.arsenal.ammoNow > 0) {
        const miss = hits >= (shots+1)*0.6;
        error = (shots%2 ? -1 : 1)*Math.atan2(miss ? e.def.radius+2.5 : 0.04,distance);
        p.dbg.fire = trigger = true;
        next = t + 60/rifle.rpm + 0.07;
      }
      p.rig.yaw = Math.atan2(-dx,-dz) + error;
      p.rig.pitch = Math.atan2(e.pos.y + e.def.height*0.55 - cam.y,distance) + 0.01;
      if (resting && p.arsenal.ammoNow < rifle.mag) p.dbg.reload = true;
      if (e.state === 'windup' && e.stateDur-e.stateTime < 0.23 &&
          !p.fight.dodge.cd && ++misses%3 === 1) p.fight.wantDodge = true;
    },
  };
}
