// The tracker's "next" line: what to do when no main step is open, or when the tracked quest is not
// the main one (docs/REVIEW-R3-INTERIM.md, U9). Without it, a finished story or a hunt in the tracker
// left nothing pointing on. Pure: it runs in the tests.
import { NPCS, QUESTS } from '../game/data';

/** What the tracker needs of the quest log. */
export interface NextLog {
  active(): string[];
  available(): { id: string; name: string; level: number; giver?: string; kind: string }[];
  objectiveText(id: string): { text: string; done: boolean }[];
}

/** The line, or '' when the tracked quest is the main one and it is open. */
export function nextLine(log: NextLog, tracked: string | null, level: number): string {
  const main = log.active().find((id) => QUESTS[id]?.kind === 'main');
  if (main && main === tracked) return '';
  if (main) {
    const step = log.objectiveText(main).find((o) => !o.done);
    return step ? `Next in the story: ${step.text}` : `Next in the story: ${QUESTS[main].name}`;
  }
  // no main step open: the nearest quest in reach, from whoever gives it
  const open = log.available().filter((q) => q.level <= level + 2 && q.id !== tracked).sort((a, b) => b.level - a.level);
  const q = open[0];
  if (q) { const who = q.giver ? NPCS[q.giver]?.name : undefined; return `Next: ${q.name}${who ? `, from ${who}` : ', at the hunting board'}`; }
  return tracked ? '' : 'Next: the hunting board at Hollow Lodge';
}
