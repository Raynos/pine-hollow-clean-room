// Every change reads saved objectives and ride history. There is no second ledger to migrate.
import type { Game } from './game';

export function millOpen(g: Game): boolean { return g.quests.isDone('sq_wheel'); }
export function bridgeOpen(g: Game): boolean { return millOpen(g) && g.quests.isStepReached('sq_dam:wolves'); }
export function forgeLit(g: Game): boolean { return g.quests.isStepReached('mq6_forge:hold'); }
export function brakeFitted(g: Game): boolean { return g.quests.isDone('mq6_forge') && g.home.ridden.has('whisper_lift'); }
export function fledged(g: Game): boolean { return g.quests.isStepReached('sq_aerie:back'); }

/** The crew pays in labour at the lodge. Dorrik offers the same terms at the hot forge. */
export function labourShare(g: Game, bench: string): number {
  return (bench === 'lodge' && bridgeOpen(g)) || (bench === 'forge' && forgeLit(g)) ? .75 : 1;
}

/** The Dawnward lookout calls once the hunter reaches either approach.
 * The 18 seconds match scatterCamps. The birds need a rest between calls. */
export class OwlPassage {
  private wait = 0;
  private approach = 0;
  open = 0;
  get ready(): boolean { return this.approach > 0; }

  tick(dt: number, here: boolean): boolean {
    this.open = Math.max(0,this.open-dt);
    this.wait = Math.max(0,this.wait-dt);
    this.approach = here && !this.wait ? this.approach + dt : 0;
    if (this.approach < 1.8) return false;
    this.approach = 0;
    this.open = 18;
    this.wait = 52;
    return true;
  }
}
