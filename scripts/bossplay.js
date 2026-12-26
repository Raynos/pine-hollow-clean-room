// Isolated boss playtest. Configure window.__boss before evaluating this file.
(async () => {
  const p = window.__ph, clock = window.__botClock;
  const { BOSSES, ENEMIES, QUESTS, MAIN_QUEST_ORDER, WORLD_BOSSES, WEAPONS } =
    await import('/src/game/data/index.ts');
  const def = BOSSES[window.__boss], P = p.game.player, quests = p.game.quests;
  const weapon = window.__trialWeapon ?? (def.id === 'bs_chief' ? 'pistol' : 'starstring');
  const story = MAIN_QUEST_ORDER.find(q => QUESTS[q].steps.some(
    step => step.objectives.some(o => o.boss === def.id)));
  const advance = (q, until) => {
    if (quests.status(q) !== 'active') quests.start(q, true);
    for (let n = 0; n < 100 && quests.status(q) === 'active'; n++) {
      const run = quests.toJSON().active.find(r => r.id === q);
      if (until?.(QUESTS[q].steps[run.step])) break;
      const i = QUESTS[q].steps[run.step].objectives.findIndex((_, j) => quests.objectiveOpen(q, j));
      quests.completeObjective(q, i);
    }
  };
  if (!window.__fromSave && !WORLD_BOSSES.includes(def.id)) {
    advance(story, step => step.objectives.some(o => o.boss === def.id));
  }
  if (!P.owned.has(weapon)) throw Error('Missing earned weapon ' + weapon);
  const {loc} = await import('/src/world/locs.ts');
  await p.world.ensureRealm(loc(def.arena).realm);
  const home = p.director.resolve(def.arena), spec = WEAPONS[weapon];
  const body = ENEMIES[def.base];
  const field = p.player.body.position;
  const place = () => {
    // A fresh attempt starts on a floor in sight of the boss. Keep the
    // lookout hunter on its outside landing, clear of the cab and stairwell.
    let spot;
    if (def.id === 'bs_chief') spot = { x: home.x + 1.2, y: home.y, z: home.z + 2.2 };
    else for (const r of [12, 9, 6, 3]) {
      for (let i = 0; i < 12 && !spot; i++) {
        const a = i * Math.PI / 6, x = home.x + r * Math.sin(a), z = home.z + r * Math.cos(a);
        const y = p.world.floorY(x, home.y + 0.5, z);
        if (y !== null && Math.abs(y - home.y) < 1.4 &&
            p.world.los(x,y+1.5,z,home.x,home.y+(body.hover ?? 0)+body.height*0.55,home.z)) spot = { x, y, z };
      }
      if (spot) break;
    }
    if (!spot) throw Error('No arena entry for ' + def.id);
    p.player.teleport(spot.x, spot.y + 0.1, spot.z);
    p.arsenal.equip(weapon);
  };
  const log = [], start = clock.now();
  const positions=[], counters=[];
  p.bus.on('bossCounter',({feature})=>counters.push(feature));
  const phases = new Set(), adds = new Set(), attacks = new Set(), joined = new Set(), aliveAt = [];
  let peakAlive = 0;
  p.bus.on('enemyAttack',e=>{if(e.def===def.base)attacks.add(e.attack);});
  let reloads = 0, loading = false;
  let shots = 0, hits = 0, deaths = 0, dodges = 0, first = null, done = false;
  let nextPress = 0, heldSince = null, error = 0, side = 1, wasDead = false;
  let escape=null,planAt=0,lastHit=0;
  const previous = p.arsenal.onShot;
  p.arsenal.onShot = d => { previous?.(d); if (d.id === weapon) shots++; };
  p.bus.on('enemyHit', ({ enemyId, info }) => {
    if (!info.by && info.damage > 0 && info.weapon === weapon &&
        p.sim.enemies.some(e => e.id === enemyId && e.boss?.id === def.id)) {hits++;lastHit=elapsed();}
  });
  p.bus.on('dodge', () => dodges++);
  const killers = [], blows = {};
  p.bus.on('playerDied', ({ source }) => { deaths++; killers.push(source); });
  p.bus.on('playerHurt', ({ amount, source }) => { blows[source] = (blows[source] ?? 0) + Math.round(amount); });
  const elapsed = () => (clock.now() - start) / 1000;
  const bot = window.__bot = { log, deaths: () => deaths, clock: elapsed, stop() {
    clock.clear(timer); p.dbg.fire = p.dbg.aim = false;
    p.dbg.mx = p.dbg.my = 0; p.arsenal.onShot = previous;
  } };
  function finish(won) {
    const seconds = elapsed() - (first ?? 0);
    log.push([won ? 'DONE' : 'STUCK', def.id, weapon, 'L' + P.level, seconds.toFixed(1) + 's',
      deaths + ' deaths' + (killers.length ? ' (' + killers.join(',') + ')' : ''), 'hurt ' + JSON.stringify(blows), hits + '/' + shots + ' hits', dodges + ' dodges', reloads + ' reloads',
      'counters ' + counters.length, 'adds ' + joined.size + ' total, ' + peakAlive + ' peak', 'alive/5s ' + aliveAt.join(',')].join(' '));
    window.__trialMetrics={phases:[...phases],adds:adds.size,joined:joined.size,peakAlive,aliveAt,attacks:[...attacks],positions};
    if (won) log.push('THE_END');
    done = true; bot.stop();
  }
  p.bus.on('enemyKilled', ({ boss }) => {
    if (boss === def.id) queueMicrotask(() => { if (!done) finish(true); });
  });
  place();
  const timer = clock.every(() => {
    if (done) return;
    if (p.arsenal.reloading && !loading) reloads++;
    loading = p.arsenal.reloading;
    const t = elapsed();
    if (deaths >= (window.__fromSave ? 8 : 3) || t > (window.__fromSave ? 1500 : 720)) { finish(false); return; }
    if (P.dead) { wasDead = true; p.dbg.fire = false; heldSince = null; return; }
    if (wasDead) { wasDead = false; place(); }
    if (p.hud.talking) { p.hud.advance(); return; }
    if (p.panels.open) p.panels.close();
    const e = p.sim.enemies.find(e => e.boss?.id === def.id && e.hp > 0);
    if (!e) return;
    phases.add(e.phase);
    for (const a of p.sim.enemies) if (a !== e && a.camp===e.camp) adds.add(a.id);
    // adds alive: every other roused creature in the fight (its summons and any camp that joins),
    // within the arena plus its leash margin; sampled every 5 s for the report (lane R4-B)
    let alive = 0;
    for (const a of p.sim.enemies) {
      if (a === e || a.state === 'dying' || a.state === 'dead' || !a.aggro) continue;
      if (Math.hypot(a.pos.x - home.x, a.pos.z - home.z) > def.arenaRadius + 10 || Math.abs(a.pos.y - home.y) > 30) continue;
      alive++; joined.add(a.id);
    }
    peakAlive = Math.max(peakAlive, alive);
    if (Math.floor(t / 5) >= aliveAt.length) aliveAt.push(alive);
    if (first === null) {
      first = t;
      // window.__rouse: every creature near the arena has heard the fight (a hunter who climbed
      // past the lookout's landings instead of being set down on top, as the R4 review did)
      if (window.__rouse) for (const a of p.sim.enemies.slice()) {
        if (a === e || a.hp <= 0 || Math.hypot(a.pos.x - home.x, a.pos.z - home.z) > 45) continue;
        p.sim.damage(a, 0, { weapon, crit: false, part: 'body', point: a.pos, dir: { x: 0, y: 0, z: 1 }, stagger: 0 });
      }
    }
    if (P.hp < P.maxHp * 0.45) p.hud.useTonic();
    const fieldTarget = p.sim.counters?.get(e);
    const aim = fieldTarget?.open && def.id!=='bs_ashmantle' ? fieldTarget.centre :
      (window.__fromSave || p.sim.knots.has(e)) ? p.sim.weakPoint(e,{x:0,y:0,z:0}) : {x:e.pos.x,y:e.pos.y + e.def.height * 0.55 * e.scale / (e.def.scale ?? 1),z:e.pos.z};
    const cam = p.gfx.camera.position, dx = aim.x - cam.x, dz = aim.z - cam.z;
    const d = Math.hypot(dx, dz), y = aim.y;
    const yaw = Math.atan2(-dx, -dz);
    p.rig.yaw = yaw + error; p.rig.pitch = Math.atan2(y - cam.y, d) + 0.01;
    p.dbg.aim = true;
    // Strafe away from tells and back off to reload or recover. Probe both
    // the floor and the arena boundary before taking a step or dodge.
    const sight = p.world.los(cam.x,cam.y,cam.z,aim.x,y,aim.z);
    const tell = e.state === 'windup' && e.stateDur - e.stateTime < 0.24;
    const resting = (t - first) % 5 >= (window.__fromSave ? 4 : 2.5);
    const step = (sx, sy, length) => {
      const heading = p.rig.yaw, norm = Math.hypot(sx,sy) || 1;
      const dx = (sx*Math.cos(heading) - sy*Math.sin(heading))/norm;
      const dz = (-sx*Math.sin(heading) - sy*Math.cos(heading))/norm;
      for (let t = 0.45; t < length + 0.44; t += 0.45) {
        const x = field.x + t*dx, z = field.z + t*dz;
        const floor = p.world.floorY(x, field.y + 0.1, z);
        if (floor === null || Math.abs(floor-field.y) > 0.65 ||
            (sight && body.flies && !p.world.los(x,floor+1.5,z,e.pos.x,y,e.pos.z)) ||
            Math.hypot(x-home.x, z-home.z) >= def.arenaRadius ||
            !p.world.los(field.x,field.y+0.8,field.z,x,field.y+0.8,z)) return false;
      }
      return true;
    };
    const length = tell ? 4.6 : 1.2;
    if (!step(side,0,length)) side *= -1;
    p.dbg.mx = (window.__fromSave || !sight || resting || tell) && step(side,0,length) ? side : 0;
    p.dbg.my = !p.dbg.mx && (d < 6 || P.hp < P.maxHp * 0.55) && step(0,-1,length) ? -1 : 0;
    // A lateral dodge can put a cave pillar between the muzzle and the
    // quarry. Walk to the nearest reachable firing position in the arena.
    if(window.__fromSave && (!sight||t-lastHit>12) && !tell){
      if(t>=planAt){
        planAt=t+1;escape=null;
        const cell=1.4,queue=[{x:field.x,z:field.z,y:field.y,first:null}],seen=new Set(['0,0']);
        for(let i=0;i<queue.length&&i<1400&&!escape;i++){
          const n=queue[i];
          if(n.first&&Math.hypot(n.x-field.x,n.z-field.z)>2 &&
            p.world.los(n.x,n.y+1.35,n.z,aim.x,y,aim.z) &&
            p.world.los(n.x,n.y+1.8,n.z,aim.x,y,aim.z)){escape=n.first;break;}
          for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
            const x=n.x+cell*u,z=n.z+cell*v,key=Math.round((x-field.x)/cell)+','+Math.round((z-field.z)/cell);
            if(seen.has(key)||Math.hypot(x-home.x,z-home.z)>=def.arenaRadius-.6)continue;
            const fy=p.world.floorY(x,n.y+.35,z);
            if(fy===null||Math.abs(fy-n.y)>.63||!p.world.los(n.x,n.y+.8,n.z,x,fy+.8,z))continue;
            seen.add(key);queue.push({x,z,y:fy,first:n.first??{x,z}});
          }
        }
      }
      if(escape){
        const x=escape.x-field.x,z=escape.z-field.z,n=Math.hypot(x,z);
        if(n>.15){const c=Math.cos(p.rig.yaw),s=Math.sin(p.rig.yaw);
          p.dbg.mx=(x*c-z*s)/n;p.dbg.my=(-x*s-z*c)/n;
        }else planAt=t;
      }
    }else {escape=null;planAt=t;}
    if(Math.floor(t/30)>=positions.length)positions.push({t,shots,hits,hp:e.hp,sight,
      feet:[field.x,field.y,field.z],boss:[e.pos.x,e.pos.y,e.pos.z],state:e.state,phase:e.phase});
    if (tell && !p.fight.dodge.cd && (p.dbg.mx || p.dbg.my)) p.fight.wantDodge = true;
    if (resting && p.arsenal.ammoNow < (window.__fromSave ? 2 : spec.mag) && spec.mode !== 'draw') p.dbg.reload = true;
    if (heldSince !== null) {
      if (t - heldSince >= (spec.drawTime ?? 0.035)) {
        p.dbg.fire = false; heldSince = null; nextPress = t + 60/spec.rpm + 0.04;
      }
    } else if (sight && !resting && t >= nextPress && !p.arsenal.reloading) {
      // Vary between wide and narrow errors around a 60% hit rate. Adjust for
      // target size so an aimed miss clears both its body and aim assistance.
      const miss = shots > 0 && hits >= (shots + 1) * 0.60;
      error = (shots % 2 ? -1 : 1) * Math.atan2(miss ? e.def.radius*e.scale/(e.def.scale ?? 1) + 2.5 : 0.08, Math.max(1,d));
      p.rig.yaw = yaw + error;
      p.dbg.fire = true; heldSince = t;
    }
  }, 33);
  return 'boss playtest ' + def.id;
})()
