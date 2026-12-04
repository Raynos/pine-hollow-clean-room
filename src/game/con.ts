// Con colours: how dangerous a creature is next to the hunter, read from the level gap. Pure.
// The plate's level and name take the colour (hud.ts adds the class, hud.css colours it).
//
// Gaps (d = creature level - hunter level), chosen against levelScale 1.13^d in combat.ts:
//   grey   d <= -5   no threat and no reward worth the time (1.13^-5 = 0.54x)
//   green  -4..-2    easy
//   white  -1..0     an even fight
//   yellow +1        harder: it hits 13% harder and takes 13% longer to kill
//   orange +2        dangerous (28% each way)
//   red    d >= +3   deadly for a lone hunter (44%+ each way)

export type Con = 'grey' | 'green' | 'white' | 'yellow' | 'orange' | 'red';

/** Every number that sets the con gaps: the highest d that still gets each colour (red is anything above orange). */
export const CON = { grey: -5, green: -2, white: 0, yellow: 1, orange: 2 };

export function conOf(enemyLevel: number, hunterLevel: number): Con {
  const d = enemyLevel - hunterLevel;
  if (d <= CON.grey) return 'grey';
  if (d <= CON.green) return 'green';
  if (d <= CON.white) return 'white';
  if (d <= CON.yellow) return 'yellow';
  if (d <= CON.orange) return 'orange';
  return 'red';
}
