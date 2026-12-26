// Deeds (lane Y): about thirty one-time achievements, written in the notebook with their progress.
// Each is a name, a line and a measure (have, need) read from the saved state; Home checks them and
// pays each once. Pure: no three.js, no DOM.
import type { Game } from '../game';
import { BOSSES, COLLECTIBLES, ELITES } from '../data';
import { CACHES, PUZZLES, RECIPES } from '../hobby/data';
import type { Realm } from '../types';
import { LEVEL_GOALS, LOOKOUT_LOCS, RIDE_BASES, RIDE_GOALS, TROPHIES, WALK_GOALS } from './data';

export interface DeedDef {
  id: string; name: string; text: string;
  /** where it stands: [have, need]; done when have >= need */
  progress(g: Game): [number, number];
  /** a distance (shown in km) */
  km?: boolean;
}

const REALM_NAME: Record<Realm, string> = { forest: 'the Forest Floor', mines: 'the Brakkenhold Mines', canopy: 'the Silverbough Canopy', heartwood: 'the Heartwood' };
const count = <T>(xs: Iterable<T>, f: (x: T) => boolean): number => { let n = 0; for (const x of xs) if (f(x)) n++; return n; };

export const DEEDS: DeedDef[] = [
  { id: 'three_trails', name: 'Three Knots', text: 'Finish all three lodge expeditions.', progress: g => [Object.values(g.expeditions.history).filter(h => h.runs > 0).length, 3] },
  { id: 'lookout', name: 'Up the Cinder Lookout', text: 'Climb every landing of the old fire lookout.', progress: (g) => [count(LOOKOUT_LOCS, (l) => g.player.discovered.has(l)), LOOKOUT_LOCS.length] },
  { id: 'rides', name: 'Every Line and Lift', text: 'Ride every cart, lift, canoe and zipline in the zone.', progress: (g) => [count(RIDE_BASES, (r) => g.home.ridden.has(r)), RIDE_BASES.length] },
  ...(['forest', 'mines', 'canopy', 'heartwood'] as Realm[]).map((realm): DeedDef => {
    const all = CACHES.filter((c) => c.realm === realm);
    return { id: 'caches_' + realm, name: `Every Cache of ${REALM_NAME[realm]}`, text: `Open every hidden cache of ${REALM_NAME[realm]}.`, progress: (g) => [count(all, (c) => g.hobby.caches.has(c.id)), all.length] };
  }),
  { id: 'rares', name: 'A Keen Eye', text: 'See every kind of rare beast at least once.', progress: (g) => { const r = TROPHIES.filter((t) => t.kind === 'rare'); return [count(r, (t) => g.home.seen.has(t.id)), r.length]; } },
  { id: 'puzzles', name: 'Riddle-Breaker', text: 'Solve every puzzle of the four realms.', progress: (g) => [count(PUZZLES, (p) => g.hobby.puzzles.get(p.id)?.done === true), PUZZLES.length] },
  { id: 'recipes', name: 'Master of the Bench', text: 'Make every recipe at least once.', progress: (g) => [count(RECIPES, (r) => g.hobby.made.has(r.id)), RECIPES.length] },
  ...Object.values(BOSSES).map((b): DeedDef => ({ id: 'boss_' + b.id, name: `${b.name} Brought Down`, text: `Defeat ${b.name}, ${b.title}.`, progress: (g) => [g.beaten.has(b.id) ? 1 : 0, 1] })),
  { id: 'legends', name: 'Legend-Hunter', text: 'Bring down all ten named legends of the woods and halls.', progress: (g) => { const e = Object.keys(ELITES); return [count(e, (id) => g.beaten.has(id)), e.length]; } },
  ...LEVEL_GOALS.map((L): DeedDef => ({ id: 'level_' + L, name: `Level ${L}`, text: `Reach level ${L}.`, progress: (g) => [Math.min(L, g.player.level), L] })),
  ...WALK_GOALS.map((m): DeedDef => ({ id: 'walk_' + m, name: `${m / 1000} Kilometres on Foot`, text: `Walk ${m / 1000} km.`, km: true, progress: (g) => [Math.min(m, Math.floor(g.home.walked)), m] })),
  ...RIDE_GOALS.map((m): DeedDef => ({ id: 'ride_' + m, name: `${m / 1000} Kilometres in the Saddle`, text: `Ride ${m / 1000} km on horseback.`, km: true, progress: (g) => [Math.min(m, Math.floor(g.home.rode)), m] })),
  { id: 'trophy_1', name: 'The First Trophy', text: 'Hang a trophy on the lodge wall.', progress: (g) => [Math.min(1, g.home.trophies.size), 1] },
  { id: 'trophy_all', name: 'A Full Wall', text: 'Hang every trophy on the lodge wall.', progress: (g) => [g.home.trophies.size, TROPHIES.length] },
  { id: 'contract_1', name: 'On the Board', text: 'Claim a contract from the daily board.', progress: (g) => [Math.min(1, g.home.board.claims), 1] },
  { id: 'contract_20', name: 'The Huntmaster\'s Right Hand', text: 'Claim twenty contracts from the daily board.', progress: (g) => [Math.min(20, g.home.board.claims), 20] },
  { id: 'streak_5', name: 'Five Days Running', text: 'Claim a contract five in-game days in a row.', progress: (g) => [Math.min(5, g.home.board.best), 5] },
  { id: 'rest_1', name: 'A Bed of One\'s Own', text: 'Sleep in the lodge bed.', progress: (g) => [Math.min(1, g.home.rests), 1] },
  { id: 'lore', name: 'Keeper of Stories', text: 'Recover every page of lore.', progress: (g) => [g.collected.size, COLLECTIBLES.length] },
  { id: 'harvest_100', name: 'Forager', text: 'Gather from the wilds a hundred times.', progress: (g) => { let n = 0; for (const v of Object.values(g.hobby.picked)) n += v ?? 0; return [Math.min(100, n), 100]; } },
];
export const DEED_BY_ID: Record<string, DeedDef> = Object.fromEntries(DEEDS.map((d) => [d.id, d]));
