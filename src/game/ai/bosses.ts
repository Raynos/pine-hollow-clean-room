// Bosses and legends (lane D stage 2, step 7). Pure rules and tables; sim.ts applies them.
//
// Bosses: one life. A boss never closes its wounds. If the hunter falls, or is out of the fight
// (beyond the leash, or unseen) for SIM.bossOut seconds (src/game/ai/tuning.ts), the boss dismisses
// its adds and goes home with the health it has left, and the fight resumes at the phase it reached
// (its say line and its adds come again). A shorter step out changes nothing, and from beyond the
// leash a boss can neither be hurt nor notice the hunter, so walking away buys only the hunter's breath. Chosen over a full reset: a 2-5 minute fight lost in its last
// minute to one misread tell should not cost the whole fight again on a trackpad, and the boss
// still fights at full strength in its later phases. Every big attack has a fixed wind-up and a
// ground shape (tells.ts); each phase break plays a short slow motion (hitstop.ts) so it reads.
//
// Legends (elites): an entrance (they hold still and roar for a moment, their name and title
// are shown) and one trick, set off once at a share of their health.
import type { WeaponDef } from '../types';

/** Every number that tunes a boss fight's length (the model the tests check). */
export const BOSSFIGHT = {
  /** share of shots a hunter lands while moving and dodging */
  hitRate: 0.6,
  /** share of landed shots that strike the weak point */
  weakShare: 0.12,
  /** share of the fight spent shooting (the rest is dodging, moving, reloading under fire, adds) */
  uptime: 0.5,
  /**
   * seconds: the length a boss fight should take with the weapon expected at its level: the best
   * (by this model) of the starting rifle and every weapon the main story has handed over before
   * the fight, the hunter at the boss's level (tests/fightread.test.mjs). A story boss is a step of
   * the story, two to three and a half minutes; a world boss is the reason to come back, three and
   * a half to five. Boss health in src/game/data/enemies.ts is tuned to this. The old single band
   * (three to five minutes by the model) measured four to six and a half minutes in play, and the
   * review called the story bosses sponges (docs/REVIEW-R3-INTERIM.md, W5).
   */
  story: [120, 210] as [number, number],
  world: [210, 300] as [number, number],
  /**
   * Each boss's measured fight length over this model's: the boss playtest (scripts/bosses.mjs,
   * which hits about 60 % of its shots and dodges the tells) in its own arena, two runs each. The
   * arena, the boss's moves and its size are what the model leaves out: the story bosses' pillars
   * and adds make a fight a sixth longer, while Ashmantle's and Stormcrest's great drawn bodies are
   * hit more often, and on the weak point. Measure again after changing an arena or a boss's moves.
   */
  pace: { bs_chief: 1.16, bs_engine: 1.17, bs_king: 1.16, bs_ashmantle: 0.8, bs_tarnmother: 1.05, bs_stormcrest: 0.65 } as Record<string, number>,
};

/** Seconds to bring down `hp` with `def` at `dmg` per body hit, by the model in BOSSFIGHT. */
export function fightSeconds(hp: number, def: WeaponDef, dmg: number, weakMult: number): number {
  // a drawn or charged shot (bow, Starstring, Thunderbore) is held for its draw time before it flies,
  // and only then does the cooldown start (src/game/arsenal.ts); a bow has no magazine to reload
  const shotT = 60 / def.rpm + (def.mode === 'draw' || def.mode === 'charge' ? def.drawTime ?? 0.6 : 0);
  const cycle = def.mag * shotT + (def.mode === 'draw' ? 0 : def.reload);
  const perShot = dmg * (1 + BOSSFIGHT.weakShare * (weakMult - 1));
  const dps = (def.mag * perShot * BOSSFIGHT.hitRate) / cycle;
  return hp / (dps * BOSSFIGHT.uptime);
}

export type TrickKind = 'howl' | 'frenzy';
export interface LegendTrick {
  kind: TrickKind;
  /** health share at which it is set off (once a spawn) */
  at: number;
  /** howl: creatures called and how many */
  enemy?: string; count?: number;
  /** what the hunter is told (feed line) */
  say: string;
}

/** Every number that tunes a legend's entrance and frenzy. */
export const LEGEND = {
  /** seconds a legend holds still and roars when it first sees the hunter */
  entrance: 1.6,
  /** frenzy: speed and wind-up multipliers */
  frenzySpeed: 1.3,
  frenzyWind: 0.75,
};

/** One trick per legend. */
export const LEGEND_TRICKS: Record<string, LegendTrick> = {
  el_whitemuzzle: { kind: 'howl', at: 0.5, enemy: 'sw_wolf', count: 2, say: 'Old Whitemuzzle howls. The pack answers.' },
  el_cartbreaker: { kind: 'frenzy', at: 0.4, say: 'Cartbreaker froths and lowers its tusks.' },
  el_sootpaw: { kind: 'frenzy', at: 0.4, say: 'Sootpaw rears up, roaring.' },
  el_longshot: { kind: 'howl', at: 0.5, enemy: 'ar_gunner', count: 2, say: 'Rook whistles: more Ashcloaks come running.' },
  el_margit: { kind: 'howl', at: 0.5, enemy: 'bk_bat', count: 3, say: 'Margit shrieks. The roost wakes.' },
  el_unit_seven: { kind: 'frenzy', at: 0.4, say: 'Unit Seven vents steam and speeds up.' },
  el_duskmantle: { kind: 'frenzy', at: 0.4, say: 'Duskmantle folds its wings and dives faster.' },
  el_thornwarden: { kind: 'frenzy', at: 0.4, say: 'The Thornwarden\'s bark splits; amber glows through.' },
  el_greybark: { kind: 'frenzy', at: 0.4, say: 'Old Greybark groans and quickens.' },
  el_amber_hart: { kind: 'howl', at: 0.5, enemy: 'sw_stag', count: 2, say: 'The Amber Hart bellows; the herd comes.' },
};

/** The trick due after a hit takes a legend from `before` to `after` of its health (null: none). */
export function trickDue(eliteId: string, before: number, after: number): LegendTrick | null {
  const t = LEGEND_TRICKS[eliteId];
  if (!t) return null;
  return before > t.at && after <= t.at ? t : null;
}
