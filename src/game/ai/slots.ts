// Who may attack the hunter right now. However many are roused, only two hold an attack slot at a
// time (one in the level 1-3 Stillwater woods); the rest hold a ring 10 to 15 m out and circle, and
// step in when a slot frees (a holder falls, gives up the chase or drifts too far off). Pure, so the
// rule is tested without a world (tests/slots.test.mjs). After brasscap's slots-logic.ts, where it
// lifted the hunter's lowest health in a fight from 113 to 234 of 305.
//
// Bosses and legends never wait. One near the hunter (within BOSS_ENGAGE) takes one of the slots for
// itself, so its adds come one at a time beside it.

/** Attackers on the hunter at once. */
export const ATTACKERS = 2;
/** Attackers at once when every roused enemy is from the starter woods. */
export const ATTACKERS_START = 1;
/** Where those without a slot hold, metres from the hunter. */
export const HOLD_NEAR = 10;
export const HOLD_FAR = 15;
/** A boss or legend this near takes one of the slots. */
export const BOSS_ENGAGE = 30;
/** A holder this far off gives its slot up to someone nearer. */
export const SLOT_DROP = 30;
/** A holder that has not begun an attack for this long gives its slot up when someone waits. */
export const SLOT_IDLE = 6;
/** A waiting one the hunter hit this recently is first in line for a free slot. */
export const HIT_FIRST = 3;

export interface SlotCandidate {
  id: number;
  /** horizontal metres to the hunter */
  dist: number;
  /** bosses and legends: always may attack */
  boss: boolean;
  /** held a slot last time */
  held: boolean;
  /** mid-attack (wind-up or strike): keeps its slot whatever else changes */
  busy?: boolean;
  /** seconds since it last began an attack, or took its slot, whichever is later (holders) */
  idle?: number;
  /** seconds since the hunter last hit it */
  hitAgo?: number;
}

/** The cap for a fight: one while every roused enemy is from the starter woods, else two. */
export function capFor(zones: Iterable<string>): number {
  let any = false;
  for (const z of zones) { any = true; if (z !== 'stillwater') return ATTACKERS; }
  return any ? ATTACKERS_START : ATTACKERS;
}

/**
 * The ids that may attack. Bosses always may (and use up a slot when near); then any holder that is
 * mid-attack; then whoever held one already, is still close and still at work (an idle holder keeps
 * it only while nobody waits); then whoever the hunter has just hit (most recent first); then the
 * nearest.
 */
export function assignSlots(cands: readonly SlotCandidate[], cap = ATTACKERS, out = new Set<number>()): Set<number> {
  out.clear();
  let used = 0;
  for (const c of cands) {
    if (!c.boss) continue;
    out.add(c.id);
    if (c.dist < BOSS_ENGAGE) used++;
  }
  const rest = cands.filter((c) => !c.boss).sort((a, b) => a.dist - b.dist);
  // an attack under way is never cut off: it keeps its slot even past the cap (the cap fell mid-swing)
  for (const c of rest) if (c.held && c.busy) { out.add(c.id); used++; }
  const waiting = rest.some((c) => !c.held);
  for (const c of rest) {
    if (used >= cap) break;
    if (out.has(c.id)) continue;
    if (c.held && c.dist < SLOT_DROP && (!waiting || (c.idle ?? 0) < SLOT_IDLE)) { out.add(c.id); used++; }
  }
  const hit = rest.filter((c) => !c.held && (c.hitAgo ?? Infinity) <= HIT_FIRST).sort((a, b) => (a.hitAgo ?? 0) - (b.hitAgo ?? 0));
  for (const c of hit) {
    if (used >= cap) break;
    if (out.has(c.id)) continue;
    out.add(c.id); used++;
  }
  // an idle holder steps back behind the others who wait, not in front of them
  for (const pass of [false, true]) {
    for (const c of rest) {
      if (used >= cap) break;
      if (c.held !== pass || out.has(c.id)) continue;
      if (c.held && c.dist >= SLOT_DROP) continue;
      out.add(c.id); used++;
    }
  }
  return out;
}

/** Hold-ring radius for a waiting enemy, from its per-mob seed in [0, 1). */
export function holdRadius(seed: number): number { return HOLD_NEAR + 1 + seed * (HOLD_FAR - HOLD_NEAR - 2); }
