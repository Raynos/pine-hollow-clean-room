// What an enemy person is doing, by name: the sim's state and attack mapped to one pose, which
// src/world/personrig.ts draws. Pure (no three.js), so tests/personpose.test.mjs can walk every state
// and attack the human behaviours (gunner, skirmisher, Garrick Vane's boss phases) emit through it.

export type PoseKey =
  // at rest and moving
  | 'watch' | 'patrol' | 'notice' | 'taunt' | 'run' | 'ready'
  // the long gun: shoulder and aim (the gunner's tell), the shot, working the lever after it
  | 'aim' | 'fire' | 'work'
  // pistols: up in both hands, the burst, back down
  | 'pistolAim' | 'pistolFire' | 'pistolDown'
  // Garrick's revolver fanned from the hip
  | 'fanWind' | 'fan'
  // a fire pot: wound back behind the head, then thrown over the top
  | 'throwWind' | 'throw'
  // close in: the rifle butt, the trapper's knife, Garrick's kick
  | 'buttWind' | 'butt' | 'knifeWind' | 'knife' | 'kickWind' | 'kick'
  // Garrick's powder keg: lifted overhead, slammed down
  | 'kegWind' | 'kegSlam'
  // hit, and killed
  | 'flinch' | 'fall';

export const POSE_KEYS: readonly PoseKey[] = ['watch', 'patrol', 'notice', 'taunt', 'run', 'ready', 'aim', 'fire', 'work', 'pistolAim', 'pistolFire', 'pistolDown', 'fanWind', 'fan', 'throwWind', 'throw', 'buttWind', 'butt', 'knifeWind', 'knife', 'kickWind', 'kick', 'kegWind', 'kegSlam', 'flinch', 'fall'];

/** What is in the hands for a pose: the kit's main gun, its sidearm, a thrown or swung thing, or nothing. */
export type Held = 'main' | 'side' | 'pot' | 'knife' | 'keg' | 'none';

export interface PoseIn {
  /** EnemyState */ state: string;
  /** AttackDef kind of the attack under way ('' for none) */ atk: string;
  /** AttackDef id */ atkId: string;
  aggro: boolean; boss: boolean;
  /** 0..1 through the dying time, 0 alive */ dying: number;
}

/** wind-up, strike and recovery poses by attack: the id first (it names a weapon), then the kind */
function attackPose(atk: string, id: string, phase: 0 | 1 | 2): PoseKey {
  const P = (w: PoseKey, s: PoseKey, r: PoseKey): PoseKey => (phase === 0 ? w : phase === 1 ? s : r);
  if (id === 'knife') return P('knifeWind', 'knife', 'knife');
  if (id === 'vane_kick') return P('kickWind', 'kick', 'kick');
  if (id === 'vane_fan') return P('fanWind', 'fan', 'pistolDown');
  switch (atk) {
    case 'shot': case 'beam': return P('aim', 'fire', 'work');
    case 'burst': return P('pistolAim', 'pistolFire', 'pistolDown');
    case 'lob': return P('throwWind', 'throw', 'throw');
    case 'slam': case 'nova': return P('kegWind', 'kegSlam', 'kegSlam');
    case 'melee': case 'lunge': case 'charge': case 'dive': return P('buttWind', 'butt', 'butt');
    case 'summon': return P('taunt', 'taunt', 'ready');
    default: return 'ready';
  }
}

/** The pose for a moment of the sim. Never undefined: an unknown state stands ready. */
export function poseKey(i: PoseIn): PoseKey {
  if (i.dying > 0 || i.state === 'dying' || i.state === 'dead') return 'fall';
  switch (i.state) {
    case 'stagger': return 'flinch';
    case 'windup': return i.atk ? attackPose(i.atk, i.atkId, 0) : 'ready';
    case 'attack': return i.atk ? attackPose(i.atk, i.atkId, 1) : 'ready';
    case 'recover': return i.atk ? attackPose(i.atk, i.atkId, 2) : 'ready';
    case 'alert': return i.boss ? 'taunt' : 'notice';
    case 'chase': return 'run';
    case 'strafe': case 'flee': return 'ready';
    case 'wander': case 'return': return 'patrol';
    case 'idle': return i.aggro ? 'ready' : 'watch';
    default: return 'ready';
  }
}

/** What the hands hold in a pose. `side` is the sidearm (Garrick's revolver); `main` the kit's first weapon. */
export function heldFor(k: PoseKey): Held {
  switch (k) {
    case 'fanWind': case 'fan': return 'side';
    case 'throwWind': return 'pot';
    case 'throw': return 'none';
    case 'knifeWind': case 'knife': return 'knife';
    case 'kegWind': return 'keg';
    case 'kegSlam': return 'keg';   // gone once it has hit (personrig.ts)
    case 'fall': return 'main';
    default: return 'main';
  }
}
