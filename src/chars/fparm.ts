// The outfit as the first-person camera needs it: the colours of the sleeve, bracer, straps and
// buckles the third-person body wears (person.ts), so the arms in front of the camera are the same
// clothes. Keys follow the first-person hands' material slots (src/game/hands.ts HandMats).
import * as THREE from 'three';
import { HUNTER, type Look } from './person';

export interface FpOutfit {
  /** the tunic's sleeve */ sleeve: number;
  /** the bracer's leather (the jerkin's) */ leather: number;
  /** worn, lighter leather: glove palms, bracer edges */ hide: number;
  /** belt and strap leather */ dark: number;
  /** buckles and studs */ brass: number;
  /** bare skin, where a hand or wrist shows */ skin: number;
}
const lift = (hex: number, k: number): number => new THREE.Color(hex).multiplyScalar(k).getHex();
/** The first-person colours of any person's outfit. */
export function fpOutfit(look: Look): FpOutfit {
  return { sleeve: look.tunic, leather: look.jerkin, hide: lift(look.jerkin, 1.3), dark: look.belt, brass: look.metal, skin: look.skin };
}
/** The hunter's. */
export const HUNTER_FP: FpOutfit = fpOutfit(HUNTER);
/** Roughness and metalness that go with each slot on a plain standard material (the body's own material sets the same). */
export const FP_SURFACE: Record<keyof FpOutfit, { roughness: number; metalness: number }> = {
  sleeve: { roughness: 0.95, metalness: 0 }, leather: { roughness: 0.66, metalness: 0 }, hide: { roughness: 0.6, metalness: 0 },
  dark: { roughness: 0.66, metalness: 0 }, brass: { roughness: 0.42, metalness: 0.92 }, skin: { roughness: 0.6, metalness: 0 },
};
/** Standard materials for those slots, ready to hand to the first-person arm builder. */
export function fpMaterials(o: FpOutfit = HUNTER_FP): Record<keyof FpOutfit, THREE.MeshStandardMaterial> {
  const out = {} as Record<keyof FpOutfit, THREE.MeshStandardMaterial>;
  for (const k of Object.keys(o) as (keyof FpOutfit)[]) out[k] = new THREE.MeshStandardMaterial({ color: o[k], ...FP_SURFACE[k] });
  return out;
}
