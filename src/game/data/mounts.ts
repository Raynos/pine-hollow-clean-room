import { HORSE_SPEED, type Speeds } from '../mountlogic';
import type { Realm } from '../types';
import type { buildMount } from '../../world/beasts';

export interface MountDef {
  id: string;
  name: string;
  realm: Realm;
  rig: Parameters<typeof buildMount>[0];
  speeds: Speeds;
  /** Metres per full walk, trot and gallop cycle of the display rig. */
  strides: readonly [number, number, number];
}

const horseStrides = [1.039, 2.506, 6.519] as const;

export const MOUNTS: MountDef[] = [
  { id: 'horse', name: 'Lodge horse', realm: 'forest', rig: 'horse', speeds: HORSE_SPEED, strides: horseStrides },
  { id: 'elk', name: 'Canopy elk', realm: 'canopy', rig: 'elk', strides: [1.094, 2.61, 6.46], speeds: { walk: 2.1, trot: 5.1, gallop: 9.5 } },
  { id: 'ram', name: 'Mine ram', realm: 'mines', rig: 'ram', strides: [0.869, 2.108, 5.647], speeds: { walk: 1.8, trot: 4.5, gallop: 8 } },
];
