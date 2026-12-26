// Public types + id catalogues for the procedural audio engine.

export type Env = 'forest' | 'cave' | 'hall' | 'canopy' | 'interior';
export const ENVS: readonly Env[] = ['forest', 'cave', 'hall', 'canopy', 'interior'];

export interface Vec3 { x: number; y: number; z: number }

export interface PlayOpts {
  pos?: Vec3;
  volume?: number;
  pitch?: number;
  delay?: number;
  /** wanted length (s) for stretchable cues (wind-ups): the cue peaks as this time runs out */
  len?: number;
}

export interface AmbienceParams {
  rain?: number;
  wind?: number;
  /** 0..1 river proximity */
  water?: number;
  fire?: number;
  /** 0 ground .. 1 canopy */
  height?: number;
  danger?: number;
}

export interface Volumes { master: number; sfx: number; music: number; ambience: number; speech: number }

export type MusicState =
  | 'none' | 'explore' | 'tension' | 'combat' | 'boss' | 'victory' | 'elven' | 'dwarven';
export const MUSIC_STATES: readonly MusicState[] = [
  'none', 'explore', 'tension', 'combat', 'boss', 'victory', 'elven', 'dwarven',
];

/** Enemy archetypes with a voice (mirrors Archetype in src/game/types.ts; a test keeps them equal). */
export const CREATURES = [
  'wolf', 'boar', 'bear', 'stag', 'human', 'crawler', 'bat', 'owl', 'automaton', 'sentinel',
  'wisp', 'treant', 'engine', 'king',
] as const;
export type Creature = (typeof CREATURES)[number];
export const VOICE_ROLES = ['idle', 'alert', 'attack', 'hurt', 'death'] as const;
export type VoiceRole = (typeof VOICE_ROLES)[number];
export type CreatureVoiceId = `${Creature}_${VoiceRole}`;
const CREATURE_VOICES: readonly CreatureVoiceId[] =
  CREATURES.flatMap((a) => VOICE_ROLES.map((r) => `${a}_${r}` as const));

/** Sound ids by group (the groups only organise the audition and measuring pages). */
export const SFX_GROUPS = {
  weapons: [
    'rifle_fire', 'rifle_bolt', 'rifle_reload_open', 'rifle_reload_close',
    'shotgun_fire', 'shotgun_pump',
    'bow_draw', 'bow_release', 'crossbow_fire', 'crossbow_crank', 'lever_fire', 'lever_cycle',
    'ar_fire', 'pistol_fire', 'revolver_fire', 'revolver_cock', 'elven_fire', 'elven_charge',
    'dwarven_fire', 'dwarven_vent', 'reload_mag_out', 'reload_mag_in', 'reload_shell',
    'reload_bolt', 'dry_fire', 'holster', 'unholster', 'weapon_swap',
  ],
  impacts: [
    'arrow_fly', 'arrow_hit_wood', 'arrow_hit_flesh', 'bullet_hit_flesh', 'bullet_hit_wood',
    'bullet_hit_stone', 'bullet_hit_metal', 'bullet_hit_dirt', 'bullet_hit_water', 'ricochet',
    'bullet_hit_bark', 'impact_crit',
    'bullet_whiz',
  ],
  feedback: [
    'hit_confirm', 'hit_crit', 'hit_kill', 'hit_armor', 'hurt_heavy', 'heartbeat',
  ],
  player: [
    'footstep_ground', 'footstep_wood', 'footstep_stone', 'footstep_water', 'jump', 'land_soft',
    'land_hard', 'dodge', 'hurt', 'heal', 'swim_stroke', 'splash', 'death',
    'respawn', 'sprint_start', 'sprint_stop',
  ],
  creatures: [
    'wolf_growl', 'wolf_howl', 'wolf_bite', 'boar_grunt', 'boar_charge', 'bear_roar',
    'spider_skitter', 'spider_hiss', 'bat_screech', 'construct_clank', 'construct_charge',
    'wisp_hum', 'wisp_burst', 'owl_screech', 'treant_groan', 'human_shout', 'enemy_alert',
    'enemy_death_dissolve', 'boss_roar', 'boss_slam', 'boss_phase',
    'windup_melee', 'windup_charge', 'windup_ranged', 'windup_slam',
    'claw_swipe', 'charge_rush', 'slam_impact', 'wolf_pack_howl', 'bullet_hit_spirit',
  ],
  voices: CREATURE_VOICES,
  world: [
    'lift_start', 'lift_stop', 'cart_brake', 'zipline_attach', 'canoe_paddle', 'door_wood',
    'door_stone', 'chest_open', 'gate_rumble', 'lever_pull', 'horn_elven', 'bell_dwarven',
    'waterfall_whoomph', 'rope_creak', 'anvil',
  ],
  riding: [
    'hoof_walk_ground', 'hoof_walk_wood', 'hoof_walk_stone', 'hoof_walk_water',
    'hoof_trot_ground', 'hoof_trot_wood', 'hoof_trot_stone', 'hoof_trot_water',
    'hoof_gallop_ground', 'hoof_gallop_wood', 'hoof_gallop_stone', 'hoof_gallop_water',
    'horse_whinny', 'horse_snort', 'horse_breath', 'mount_whistle', 'tack_creak',
  ],
  doors: ['door_creak', 'door_latch', 'door_slam_soft'],
  ui: [
    'ui_tap', 'ui_open', 'ui_close', 'ui_error', 'quest_accept', 'quest_step', 'quest_complete',
    'level_up', 'loot_common', 'loot_rare', 'loot_legendary', 'xp_tick', 'discover',
    'collectible', 'coin',
  ],
} as const;
export type SfxGroup = keyof typeof SFX_GROUPS;
export type SfxId = (typeof SFX_GROUPS)[SfxGroup][number];
export const SFX_IDS: readonly SfxId[] = Object.values(SFX_GROUPS).flat();

export const LOOP_IDS = [
  'river', 'waterfall', 'campfire', 'forge', 'lava', 'lift_run', 'cart_run', 'zipline_run',
  'rain', 'wind_high', 'mill_wheel', 'saw_blade', 'crystal_hum', 'mana_hum', 'boss_aura',
] as const;
export type LoopId = (typeof LOOP_IDS)[number];

export interface Audio3D {
  unlock(): void;
  setListener(pos: Vec3, forward: Vec3, up: Vec3): void;
  setEnvironment(env: Env, wetness?: number): void;
  setAmbienceParams(p: AmbienceParams): void;
  play(id: SfxId, opts?: PlayOpts): void;
  loop(id: LoopId, key: string, opts?: PlayOpts): void;
  stopLoop(key: string, fade?: number): void;
  updateLoop(key: string, opts: PlayOpts): void;
  music(state: MusicState): void;
  setVolumes(v: Partial<Volumes>): void;
  update(dt: number): void;
}
