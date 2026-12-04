// A fair first minute (lane R4-B, docs/REVIEW-R4-INTERIM.md W1: wolves killed an idle new hunter
// in about 15 s, before the warden's talk was over and before a gun was out). Pure: the rule that
// src/main.ts feeds to EnemySim.calm, where its effect is (nothing notices, the roused hold off at
// their ring, no wind-up goes on, nothing lands).
//
// No creature attacks a new hunter until the warden's first talk is over and a gun is in hand; from
// then on (`opened`, latched for the session) only a talk or an open panel calms them. A save loaded
// past that point opens as soon as a gun is in hand.

export interface CalmIn {
  /** the first main quest is under way (not done) */
  firstQuest: boolean;
  /** the warden's first talk is over (its step is behind the hunter, or the quest is done) */
  wardenDone: boolean;
  /** a gun is in hand */
  armed: boolean;
  /** in a talk, or a panel is open */
  talking: boolean;
  /** latched from the last call */
  opened: boolean;
}

export function calmRule(s: CalmIn): { calm: boolean; opened: boolean } {
  const opened = s.opened || !s.firstQuest || (s.wardenDone && s.armed);
  return { calm: s.talking || !opened, opened };
}
