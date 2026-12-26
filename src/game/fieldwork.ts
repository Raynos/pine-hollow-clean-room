// Alternate solutions to the same story step. Completion is the existing quest
// transition, so a save can never award both solutions or require replaying one.
import { QUESTS } from './data/quests';
import type { QuestLog } from './quests';
import type { SfxId } from '../audio/types';

export interface Tactic {
  quest: string; step: string; site: string; camps: string[];
  tool: 'hide'|'horn'|'wheel'|'chime'|'sap';
  name: string; verb: string; outcome: string; sound: SfxId;
  quiet?: boolean;
  offset: [number,number];
}
export const tactics: Tactic[] = [
  {quest:'mq2_tanner',step:'stag',site:'blind',offset:[-6,7],camps:['c_sw_blind'],tool:'hide',
    name:'Willem’s scent lure',verb:'Lay a false trail',outcome:'The stag follows the scent. Willem slips out.',sound:'lever_pull',quiet:true},
  {quest:'mq3_barrow',step:'clear',site:'poachers',offset:[0,6],camps:['c_ar_poachers','c_ar_poachers_pens'],tool:'horn',
    name:'Ashcloak field horn',verb:'Sound the retreat',outcome:'The Ashcloaks break for the ridge.',sound:'horn_elven'},
  {quest:'mq4_lookout',step:'l2',site:'lookout_l2',offset:[-2.4,2.1],camps:['c_ar_look2'],tool:'wheel',
    name:'Powder hoist',verb:'Drop the powder lift',outcome:'The sentries leave their posts to save the powder.',sound:'gate_rumble'},
  {quest:'mq5_seal',step:'gatehall',site:'gatehall',offset:[1,4],camps:['c_bk_gatehall'],tool:'wheel',
    name:'Steam sluice',verb:'Scald the grate',outcome:'Steam drives the crawlers into the drains.',sound:'dwarven_vent'},
  {quest:'mq6_forge',step:'automata',site:'foundry',offset:[0,4],camps:['c_bk_foundry','c_bk_foundry_guns'],tool:'wheel',
    name:'Return main',verb:'Bleed the automatons',outcome:'The drive winds down. The amber valves are exposed.',sound:'dwarven_vent'},
  {quest:'mq7_silverbough',step:'aerie',site:'aerie',offset:[0,1],camps:['c_sb_aerie','c_sb_aerie_ledge'],tool:'chime',
    name:'Hush chimes',verb:'Call the flock away',outcome:'The gloomwings scatter above the boughs.',sound:'bell_dwarven',quiet:true},
  {quest:'mq8_seed',step:'l2',site:'deep_l2',offset:[-4,4],camps:['c_hu_deep2'],tool:'wheel',
    name:'Overflow regulator',verb:'Reverse the pump',outcome:'The pressure runs back toward the Engine.',sound:'dwarven_vent'},
  {quest:'mq9_king',step:'sapway',site:'sapway',offset:[0,0],camps:['c_hu_sapway'],tool:'sap',
    name:'Living root',verb:'Tune the heart-seed',outcome:'The root draws the wisps away from the ascent.',sound:'wisp_burst'},
];
const indices = tactics.map(a=>QUESTS[a.quest].steps.findIndex(s=>s.id===a.step));
export function currentTactic(log:Pick<QuestLog,'stepIndex'|'objectiveOpen'>) {
  return tactics.find((a,i)=>indices[i]>=0 && log.stepIndex(a.quest)===indices[i] && log.objectiveOpen(a.quest,0));
}
export function readyFor(t:Tactic, crouched:boolean, quiet:number, clock:number) {
  if(t.quiet) return crouched && quiet>2;
  if(t.tool==='wheel' || t.tool==='sap') return Math.cos(clock*2.35)>0;
  return true;
}
