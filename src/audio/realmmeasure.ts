import { render } from './measure';
import type { Env, MusicState, SfxId } from './types';
import { footstepOf } from './body';
import { cueOf, surfaceOf } from './combat';
import { WEAPONS } from '../game/data/weapons';

const realms = {
  forest: { env: 'forest', music: 'explore', ground: 'ground', foe: 'wolf', attack: 'lunge', gun: 'rifle' },
  mines: { env: 'cave', music: 'dwarven', ground: 'stone', foe: 'automaton', attack: 'shot', gun: 'lever' },
  canopy: { env: 'canopy', music: 'elven', ground: 'wood', foe: 'owl', attack: 'dive', gun: 'bow' },
  heartwood: { env: 'interior', music: 'tension', ground: 'wood', foe: 'sentinel', attack: 'slam', gun: 'rifle' },
} as const;

export async function realmMix(realm: keyof typeof realms, fight: boolean) {
  const r = realms[realm], name = realm + (fight ? ' fight' : ' walk');
  const channels = await render({name, group:'realm', dur:30, setup(engine, at) {
    engine.setEnvironment(r.env as Env);
    engine.setAmbienceParams({ wind:0.5, danger:fight ? 1 : 0, height:realm === 'canopy' ? 1 : 0 });
    engine.music(fight ? 'combat' : r.music as MusicState);
    for (let t = 0.5; t < 30; t += fight ? 0.65 : 0.5)
      at(t, () => engine.play(footstepOf(r.ground), {volume:0.5}));
    if (!fight) return;
    const gun = WEAPONS[r.gun], pos = {x:4, y:1, z:-12};
    for (let i = 0; i < 16; i++) {
      const t = 1 + i * 1.75;
      if (gun.sfx.draw) at(t - 0.4, () => engine.play(gun.sfx.draw as SfxId));
      at(t, () => engine.play(gun.sfx.fire as SfxId));
      if (gun.sfx.cycle) at(t+0.24, () => engine.play(gun.sfx.cycle as SfxId, {volume:0.65}));
      at(t+0.1, () => {
        engine.play(surfaceOf(r.foe), {pos, volume:0.75});
        engine.play(i % 4 === 3 ? 'hit_kill' : 'hit_confirm');
      });
      if (i % 4 === 3) at(t+0.12, () => engine.play(`${r.foe}_death`, {pos}));
    }
    for (let t = 2; t < 28; t += 4) {
      at(t, () => engine.play(cueOf(r.attack), {pos, len:0.7}));
      at(t+0.7, () => engine.play(`${r.foe}_attack`, {pos}));
    }
  }}, true);
  return Object.fromEntries(['master','pre','sfx','ambience','music','reverb','echo','menu'].map((bus, i) => {
    let peak = 0, energy = 0, clipped = 0;
    for (const ch of channels.slice(2*i, 2*i+2)) for (const x of ch) {
      peak = Math.max(peak, Math.abs(x)); energy += x*x;
      if (Math.abs(x) >= 1) clipped++;
    }
    const db = (v: number) => v ? Number((20*Math.log10(v)).toFixed(2)) : null;
    return [bus, {peak:db(peak), rms:db(Math.sqrt(energy/(2*channels[0].length))), clipped}];
  }));
}
