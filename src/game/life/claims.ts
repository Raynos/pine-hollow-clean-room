// Who may shoot what, and whose kill it is. Pure: no three.js, no DOM.
//
// The rules, so a hunter never steals the player's kill:
//  - A hunter finishes only what they started: they may shoot an animal nobody has hurt yet, or one
//    they hurt first. One the player (or another hunter) hurt first is not theirs.
//  - On a quest target (an animal one of the player's quests wants killed) a hunter stops shooting as
//    soon as the player has hurt it, even if the hunter started it.
//  - When a hunter's shot kills, the kill is the player's if the player did at least as much harm as
//    any hunter; otherwise it is the hunter's and counts for nobody's quest, xp or loot.
//  - An animal turns on whoever hurt it most (the player, or a hunter).

export const PLAYER = 'player';

interface Tally { first: string; by: Map<string, number> }

export class Claims {
  private readonly t = new Map<number, Tally>();

  /** Note harm done to an enemy (by: a hunter's id, or PLAYER). */
  hit(enemy: number, by: string, amount: number): void {
    let e = this.t.get(enemy);
    if (!e) { e = { first: by, by: new Map() }; this.t.set(enemy, e); }
    e.by.set(by, (e.by.get(by) ?? 0) + Math.max(0, amount));
  }

  /** Harm `by` has done to this enemy. */
  harm(enemy: number, by: string): number { return this.t.get(enemy)?.by.get(by) ?? 0; }

  /** Who hurt it first, if anyone. */
  first(enemy: number): string | null { return this.t.get(enemy)?.first ?? null; }

  /** May this hunter shoot this enemy? `quest`: the enemy is a target of one of the player's quests. */
  mayShoot(hunter: string, enemy: number, quest: boolean): boolean {
    const e = this.t.get(enemy);
    if (!e) return !quest;                        // nobody has started it: the hunter may, unless a quest of the player's wants it
    if (e.first !== hunter) return false;         // somebody else started it
    if (quest && this.harm(enemy, PLAYER) > 0) return false;   // the player has a part in a quest kill
    return true;
  }

  /** Whose kill is it, if `hunter`'s shot of `amount` kills it? A hunter's id, or null for the player. */
  credit(enemy: number, hunter: string, amount: number): string | null {
    const mine = this.harm(enemy, hunter) + amount, player = this.harm(enemy, PLAYER);
    let most = mine;
    const e = this.t.get(enemy);
    if (e) for (const [k, v] of e.by) if (k !== PLAYER && k !== hunter && v > most) most = v;
    return player > 0 && player >= most ? null : hunter;
  }

  /** Who hurt it most: PLAYER, a hunter's id, or null if nobody has. Ties go to the player. */
  top(enemy: number): string | null {
    const e = this.t.get(enemy);
    if (!e) return null;
    let best: string | null = null, bv = -1;
    for (const [k, v] of e.by) if (v > bv || (v === bv && k === PLAYER)) { bv = v; best = k; }
    return best;
  }

  /** Every enemy on the tally. */
  ids(): number[] { return [...this.t.keys()]; }

  forget(enemy: number): void { this.t.delete(enemy); }
  clear(): void { this.t.clear(); }
}
