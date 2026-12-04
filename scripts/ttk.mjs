// Time to kill, headless: every creature the main story sends the hunter against, at the level it
// is met, with the newest weapon the story has handed over by then (lane R4-B, "measure first").
//   node scripts/ttk.mjs            one markdown table
//   node scripts/ttk.mjs --json     the rows as JSON (tests and before/after diffs)
// Columns: shots to kill on the body and on the weak point (at 12 m, no falloff), seconds to kill
// at a believable aim (HIT of shots land, WEAK of those on the weak point, the gun's real cycle and
// reload), the share of the creature's attacks that a hit cut off before they struck, and the
// hunter's health lost per minute to a creature that is never dodged (the price of a missed dodge).
// The last two come from a duel in the real sim (src/game/ai/sim.ts) on flat open ground: the
// hunter stands, fires at the gun's own pace, and the creature comes back each time it falls.
import { load, unload } from '../tests/load.mjs';

export const HIT = 0.7, WEAK = 0.2, RANGE = 12, DUEL_S = 120;

function flat() {
  return {
    floorY: () => 0, los: () => true, waterY: () => -Infinity, loc: () => ({ x: 0, y: 0, z: 0 }),
    ground: (x, yTop, z, depth, r, out) => { if (yTop - depth > 0) return false; out.y = 0; out.nx = 0; out.ny = 1; out.nz = 0; out.walkable = true; return true; },
    sweep: (x, y, z, r, y0, y1, dx, dz, dist) => dist,
  };
}

/**
 * The main story's kill steps: enemy, the quest's level, and the newest weapon the story has
 * handed over by then that fires one shot to a pull (the carbine's single rounds are not "shots"
 * in the sense of the brief; it is measured in seconds by `carbine` below).
 */
export async function storyFoes() {
  const D = await load('/src/game/data/index.ts');
  const { STARTER_WEAPON } = await load('/src/game/game.ts');
  const rows = [], seen = new Set();
  let weapon = STARTER_WEAPON;
  const owned = [STARTER_WEAPON];
  for (const id of D.MAIN_QUEST_ORDER) {
    const q = D.QUESTS[id];
    for (const s of q.steps) for (const o of s.objectives) {
      if (o.kind !== 'kill') continue;
      for (const e of [o.enemy].flat()) {
        const def = D.ENEMIES[e];
        if (!def || seen.has(e)) continue;
        seen.add(e);
        const level = Math.min(def.levels[1], Math.max(def.levels[0], q.level));
        rows.push({ enemy: e, level, player: q.level, weapon, quest: id, owned: owned.slice() });
      }
    }
    for (const w of q.reward.unlock ?? []) { owned.push(w); if (D.WEAPONS[w].mode !== 'auto') weapon = w; }
  }
  return rows;
}

/** Damage of one landed shot (the thunderbore's burst adds about 45 % on the one it struck). */
function shotDamage(C, W, def, level, part) {
  const d = C.hitDamage(W, level, RANGE, part, def);
  return W.splash ? d + C.weaponDamage(W, level, 0, false) * W.splash.mult * 0.9 : d;
}

/** Seconds between shots, and the reload when the magazine runs dry. */
const cycleOf = (W) => 60 / W.rpm + (W.mode === 'draw' || W.mode === 'charge' ? W.drawTime ?? 0.6 : 0);

export async function measure(row, { seed = 7, secs = DUEL_S, opts = {} } = {}) {
  const D = await load('/src/game/data/index.ts');
  const C = await load('/src/game/combat.ts');
  const { EnemySim } = await load('/src/game/ai/sim.ts');
  const { EventBus } = await load('/src/game/events.ts');
  const def = D.ENEMIES[row.enemy], W = D.WEAPONS[row.weapon];
  const hp = C.enemyHp(def, row.level, opts);
  const body = Math.ceil(hp / shotDamage(C, W, def, row.player, 'body'));
  const weak = Math.ceil(hp / shotDamage(C, W, def, row.player, 'weak'));
  // the most body shots it takes with any one-shot gun the hunter holds by then
  let most = body, mostW = W.id;
  for (const w of row.owned ?? []) {
    const X = D.WEAPONS[w];
    if (X.mode === 'auto') continue;
    const n = Math.ceil(hp / shotDamage(C, X, def, row.player, 'body'));
    if (n > most) { most = n; mostW = w; }
  }

  let s = seed; const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let a = seed * 31 + 5; const aim = () => ((a = (a * 48271) % 2147483647) / 2147483647);
  const bus = new EventBus();
  const sim = new EnemySim(flat(), { rng, bus, camps: [], safe: [], elites: {}, bosses: {} });
  const player = { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, alive: true, radius: 0.35, height: 1.8, level: row.player, crouching: false, sinceShot: 99 };
  let lost = 0, landed = 0, struck = 0, started = 0, kills = 0, killT = 0, bornT = 0;
  sim.onPlayerHit = (amount) => { lost += amount; landed++; };
  bus.on('enemyAttack', () => { struck++; });
  const spawn = (t) => { bornT = t; const e = sim.spawn(row.enemy, { x: 0, y: 0, z: RANGE }, row.level, { aggro: true, ...(opts.rare ? { rare: true } : {}) }); return e; };
  let e = spawn(0), lastAt = -1, wait = 0;
  const dt = 1 / 60, cyc = cycleOf(W);
  let next = 0.6, mag = W.mag, reload = 0;
  for (let i = 0; i < secs * 60; i++) {
    const t = i * dt;
    if (!e || e.state === 'dying' || e.state === 'dead') {
      if (e && e.state === 'dying' && wait === 0) { kills++; killT += t - bornT; wait = 1; }
      wait -= dt;
      if (wait <= 0 && (!e || e.state === 'dead' || !sim.enemies.includes(e))) { e = spawn(t); wait = 0; next = t + 0.6; lastAt = -1; }
    } else {
      if (e.state === 'windup' && e.attackAt !== lastAt) { lastAt = e.attackAt; started++; }
      if (reload > 0) { reload -= dt; if (reload <= 0) mag = W.mag; }
      while (reload <= 0 && t >= next && e.state !== 'dying') {
        next += cyc; mag--; player.sinceShot = 0;
        if (aim() < HIT) {
          const part = aim() < WEAK ? 'weak' : 'body';
          const dx = e.pos.x - player.pos.x, dz = e.pos.z - player.pos.z, l = Math.hypot(dx, dz) || 1;
          const amount = shotDamage(C, W, def, row.player, part);
          sim.damage(e, amount, { weapon: W.id, crit: part === 'weak', part, point: { x: e.pos.x, y: e.pos.y + 0.5, z: e.pos.z }, dir: { x: dx / l, y: 0, z: dz / l }, stagger: W.stagger });
        }
        if (mag <= 0 && W.mode !== 'draw') { reload = W.reload; next = t + W.reload; }
      }
    }
    player.sinceShot += dt;
    sim.update(dt, player);
    sim.hold(player.pos.x, player.pos.y, player.pos.z);
  }
  const ttk = kills ? killT / kills : Infinity;
  const intr = started ? Math.max(0, started - struck) / started : 0;
  const maxHp = C.playerMaxHp(row.player);
  // the dearest single blow among its attacks, as a share of the hunter's health (a missed dodge)
  let worst = 0;
  const T = await load('/src/game/ai/tells.ts');
  for (const at of def.attacks) worst = Math.max(worst, C.enemyDamage(at, def, row.level, opts) * (T.missCost ? T.missCost(at, 'common') : 1));
  return { ...row, hp, body, weak, most, mostW, ttk, kills, started, struck, intr, perHit: landed ? lost / landed / maxHp : 0, worst: worst / maxHp };
}

export async function table(rows) {
  const out = [
    '| enemy        | L  | weapon     | body | weak | most | ttk s | cut | blow | top |',
    '|--------------|----|------------|------|------|------|-------|-----|------|-----|',
  ];
  const pc = (v) => String(Math.round(v * 100)).padStart(3) + '%';
  for (const r of rows) {
    const ttk = Number.isFinite(r.ttk) ? r.ttk.toFixed(1) : '-';
    out.push(`| ${r.enemy.slice(0, 12).padEnd(12)} | ${String(r.level).padStart(2)} | ${r.weapon.slice(0, 10).padEnd(10)} | ${String(r.body).padStart(4)} | ${String(r.weak).padStart(4)} | ${String(r.most).padStart(4)} | ${ttk.padStart(5)} | ${pc(r.intr)}| ${pc(r.perHit)} | ${pc(r.worst)}|`);
  }
  return out.join('\n');
}

/** Bosses: shots to kill with the weapon tests/fightread.test.mjs expects (no duel: bots time them). */
export async function bossRows() {
  const D = await load('/src/game/data/index.ts');
  const C = await load('/src/game/combat.ts');
  const out = [];
  for (const [id, w] of [['bs_chief', 'pistol'], ['bs_engine', 'starstring'], ['bs_king', 'starstring'], ['bs_ashmantle', 'starstring'], ['bs_tarnmother', 'starstring'], ['bs_stormcrest', 'starstring']]) {
    const b = D.BOSSES[id], def = D.ENEMIES[b.base], W = D.WEAPONS[w];
    const hp = C.enemyHp(def, b.level, { boss: b });
    out.push({ enemy: id, level: b.level, weapon: w, hp, body: Math.ceil(hp / shotDamage(C, W, def, b.level, 'body')), weak: Math.ceil(hp / shotDamage(C, W, def, b.level, 'weak')) });
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const rows = [];
  for (const r of await storyFoes()) rows.push(await measure(r));
  const bosses = await bossRows();
  if (process.argv.includes('--json')) console.log(JSON.stringify({ rows, bosses }));
  else {
    console.log(await table(rows));
    console.log('\n| boss           | L  | weapon      | hp     | body | weak |\n|----------------|----|-------------|--------|------|------|');
    for (const b of bosses) console.log(`| ${b.enemy.padEnd(14)} | ${String(b.level).padStart(2)} | ${b.weapon.padEnd(11)} | ${String(b.hp).padStart(6)} | ${String(b.body).padStart(4)} | ${String(b.weak).padStart(4)} |`);
  }
  await unload();
}
