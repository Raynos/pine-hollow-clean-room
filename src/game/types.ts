// Shared game contracts. Data tables, simulation and presentation all meet here.
// Keep this file free of three.js / DOM imports.

export interface Vec3 { x: number; y: number; z: number }

// ------------------------------------------------------------------------------------------------
// World locations. Game data refers to places by id; the world layer registers coordinates.
export type LocId = string;
export interface Loc { id: LocId; pos: Vec3; realm: Realm; yaw?: number }
export type Realm = 'forest' | 'mines' | 'canopy' | 'heartwood';
/** Level bands, one per part of the zone. */
export type ZoneId = 'stillwater' | 'ashridge' | 'brakkenhold' | 'silverbough' | 'hush';
export interface ZoneDef { id: ZoneId; name: string; levels: [number, number]; blurb: string }

// ------------------------------------------------------------------------------------------------
// Weapons
export type WeaponId = 'rifle' | 'bow' | 'revolver' | 'lever' | 'crossbow' | 'pistol' | 'ar15' | 'thunderbore' | 'starstring';
export type WeaponClass = 'bow' | 'crossbow' | 'rifle' | 'auto' | 'pistol' | 'revolver' | 'dwarven' | 'elven';
export type FireMode = 'draw' /* hold to draw, release to loose */ | 'semi' | 'auto' | 'charge';
export type Rarity = 'common' | 'fine' | 'rare' | 'epic' | 'legendary';
export interface WeaponDef {
  id: WeaponId; name: string; cls: WeaponClass; mode: FireMode; desc: string;
  /** player level at which the base weapon is balanced */
  level: number;
  damage: number;            // per projectile at `level`, before crit
  pellets?: number;
  rpm: number;               // rounds per minute (semi = max tap rate)
  mag: number;               // rounds per reload; bows = 1
  reload: number;            // seconds for a full reload
  reloadPerRound?: boolean;  // lever rifle / revolver style
  drawTime?: number;         // bows / charge weapons: seconds to full power
  velocity: number;          // m/s; >= 600 is treated as hitscan
  gravity: number;           // projectile drop multiplier (bows ~1, bullets ~0.15)
  spreadHip: number; spreadAds: number;   // degrees
  recoil: { kick: number; rise: number; side: number; recover: number }; // camera kick in degrees
  adsZoom: number;           // fov multiplier when aiming (0.5 = 2x)
  adsTime: number;           // seconds to aim
  critMult: number;          // weak-point multiplier
  stagger: number;           // 0..1 chance-like weight to stagger normal enemies
  pierce?: number;           // enemies a projectile can pass through
  splash?: { radius: number; mult: number };
  falloff: [number, number]; // metres: full damage until [0], minimum (50%) from [1]
  sfx: { fire: string; reload?: string; cycle?: string; draw?: string };
  rarity: Rarity;
}

// ------------------------------------------------------------------------------------------------
// Enemies
export type Archetype = 'wolf' | 'boar' | 'bear' | 'stag' | 'human' | 'crawler' | 'bat' | 'owl' | 'automaton' | 'sentinel' | 'wisp' | 'treant' | 'engine' | 'king';
export type Behavior = 'pack' | 'charger' | 'brute' | 'gunner' | 'skirmisher' | 'swarm' | 'diver' | 'turret' | 'caster' | 'boss';
export interface AttackDef {
  id: string; kind: 'melee' | 'lunge' | 'charge' | 'shot' | 'burst' | 'lob' | 'dive' | 'slam' | 'beam' | 'summon' | 'nova';
  damage: number;            // at the enemy's base level; scaled per level by combat.ts
  range: [number, number];   // usable distance band
  windup: number; active: number; recover: number; cooldown: number;
  projectileSpeed?: number; radius?: number; count?: number; spread?: number;
  telegraph?: 'ground' | 'line' | 'glow' | 'none';
  sfx?: string;
}
export interface EnemyDef {
  id: string; name: string; rareName: string; archetype: Archetype; behavior: Behavior;
  zone: ZoneId; levels: [number, number];
  hp: number;                // at levels[0]
  speed: number; runSpeed: number;
  aggro: number; leash: number;
  radius: number; height: number;       // hit capsule
  weakPoint: { name: string; mult: number; height: number; radius: number }; // e.g. head
  attacks: AttackDef[];
  xp: number;                // at levels[0]
  flies?: boolean; hover?: number;
  scale?: number; tint?: number; rareTint?: number;
  loot: string;              // loot table id
  sfx: { alert?: string; attack?: string; hurt?: string; death?: string };
  lore: string;
}
export interface EliteDef {
  id: string; base: string; name: string; title: string; level: number; hpMult: number; dmgMult: number; scale: number; loc: LocId; loot: string; respawn: number; lore: string;
  /** a quest that must be done before this legend walks (none: always); for one whose ground an earlier main quest sends a lower hunter to */
  after?: string;
}
export interface BossPhase { at: number /* hp fraction */; attacks: string[]; speedMult?: number; summon?: { enemy: string; count: number }; say?: string }
export interface BossDef {
  id: string; base: string; name: string; title: string; level: number; hp: number; arena: LocId; arenaRadius: number; phases: BossPhase[]; loot: string; music: 'boss'; lore: string;
  /** lane R4-B: the most adds over the whole fight, its waves and any creature that joins it (ai/sim.ts); unset: no cap but SIM.maxBossAdds alive */
  addBudget?: number;
}
export interface CampDef {
  id: string; loc: LocId; radius: number; zone: ZoneId;
  enemies: { def: string; count: number }[];
  level: [number, number]; respawn: number; rareChance: number;
  /** only present while this quest step is active / after it */
  requires?: string;
}

// ------------------------------------------------------------------------------------------------
// Items & loot
export type ItemKind = 'weapon' | 'charm' | 'consumable' | 'material' | 'key' | 'collectible' | 'currency';
export interface RidingBonuses { gallop: number; turn: number; accel: number }
export interface ItemDef {
  id: string; name: string; kind: ItemKind; rarity: Rarity; desc: string; icon: string; stack?: number;
  weapon?: WeaponId;
  /** charms: passive bonuses */
  tack?: { stat: keyof RidingBonuses; amount: number };
  bonus?: Partial<{ damage: number; crit: number; reload: number; hp: number; speed: number; xp: number; armor: number }>;
  heal?: number; value?: number;
}
export interface LootEntry { item: string; chance: number; min?: number; max?: number }
export interface LootTable { id: string; coins: [number, number]; rolls: LootEntry[] }

// ------------------------------------------------------------------------------------------------
// NPCs, dialogue, quests
export interface NpcDef { id: string; name: string; title: string; people: 'human' | 'dwarf' | 'elf'; loc: LocId; look: string; vendor?: string[]; barks: string[] }
export interface DialogueLine { who: string; text: string; reply?: { scene: string; npc: string } }
export type Objective =
  | { kind: 'talk'; npc: string; text: string; lines: DialogueLine[] }
  | { kind: 'kill'; enemy: string | string[]; count: number; text: string; zone?: ZoneId; camp?: string }
  | { kind: 'reach'; loc: LocId; radius: number; text: string }
  | { kind: 'interact'; target: string; count?: number; text: string }
  | { kind: 'collect'; item: string; count: number; text: string }
  | { kind: 'boss'; boss: string; text: string }
  | { kind: 'defend'; loc: LocId; waves: { enemy: string; count: number; level: number }[]; text: string }
  | { kind: 'ride'; ride: string; text: string };
export interface QuestStep { id: string; title: string; objectives: Objective[]; onStart?: DialogueLine[]; onDone?: DialogueLine[]; marker?: LocId; huntMarkers?: LocId[] }
export interface QuestReward { xp: number; coins: number; items?: string[]; unlock?: string[] }
export interface QuestDef {
  id: string; name: string; kind: 'main' | 'side' | 'hunt' | 'happening';
  giver?: string; level: number; zone: ZoneId; summary: string;
  requires?: string[];       // quest ids that must be complete
  steps: QuestStep[]; reward: QuestReward; repeatable?: boolean;
}
export interface HappeningDef { id: string; name: string; zone: ZoneId; loc: LocId; radius: number; minLevel: number; duration: number; cooldown: number; quest: string; announce: string; /** lane F: never scheduled by chance, only by its own rule (src/game/life/herald.ts) */ scripted?: boolean }
export interface CollectibleDef { id: string; name: string; set: string; loc: LocId; text: string }

// ------------------------------------------------------------------------------------------------
// Runtime events (typed bus lives in game/events.ts)
export interface HitInfo { weapon: WeaponId; damage: number; crit: boolean; killed: boolean; pos: Vec3; dir: Vec3; part: 'body' | 'weak'; /** lane F: a lodge hunter's hit (their id); unset = the player's */ by?: string }
/** A shot that landed (or nearly): where, on what part, for how much. `missNear` with counted: true is the near-miss allowance turning a miss into a body hit; counted: false is a clean miss that passed close by (a whiz). */
export interface ShotEvent { enemyId: number; pos: Vec3; part: 'body' | 'weak'; damage: number; weapon: WeaponId | null; dir: Vec3 }
export interface GameEvents {
  puzzleSolved: { id: string; piece: number; pos: Vec3 };
  treasureOpened: { id: string; kind: 'cache' | 'chest'; pos: Vec3 };
  enemyKilled: { enemyId: number; def: string; level: number; rare: boolean; elite?: string; boss?: string; pos: Vec3; zone: ZoneId; camp?: string; /** lane F: killed by a lodge hunter (their id): counts for no quest, xp or loot */ by?: string };
  enemyHit: { enemyId: number; info: HitInfo };
  campAssist: { camp: string; helpers: {id:string;eta:number}[] };
  enemyAlert: { enemyId: number; def: string; pos: Vec3 };
  enemyAttack: { enemyId: number; def: string; attack: string; pos: Vec3 };
  /** lane R4-B: a hit cut a creature's attack short (ai/tuning.ts STAGGER); `cut` names the attack it lost, if any */
  enemyStagger: { enemyId: number; def: string; pos: Vec3; dir: Vec3; dur: number; cut?: string; boss?: string };
  bossStart: { boss: string }; bossPhase: { boss: string; phase: number; say?: string }; bossEnd: { boss: string; win: boolean };
  /** lane R4-B: a boss's wave of adds will come in at `pos` in `in` seconds (a marker for the hunter to see it coming) */
  bossCounter: { feature: string; pos: Vec3 };
  bossWave: { boss: string; enemy: string; count: number; pos: Vec3; in: number };
  playerHurt: { amount: number; from?: Vec3; source: string }; playerHealed: { amount: number }; playerDied: { source: string }; playerRespawn: { loc: LocId };
  xp: { amount: number; source: string; pos?: Vec3 }; levelUp: { level: number };
  loot: { item: string; count: number; rarity: Rarity; pos?: Vec3 }; coins: { amount: number };
  questOffered: { quest: string }; questStarted: { quest: string }; questStep: { quest: string; step: number }; questProgress: { quest: string; objective: number; have: number; need: number }; questDone: { quest: string };
  dialogue: { lines: DialogueLine[]; npc?: string }; toast: { text: string; kind?: 'info' | 'good' | 'warn' | 'area' };
  discover: { loc: LocId; name: string }; zoneEntered: { zone: ZoneId }; realmChanged: { realm: Realm };
  interact: { target: string }; collectible: { id: string }; happeningStart: { id: string }; happeningEnd: { id: string; success: boolean };
  weaponEquipped: { weapon: WeaponId | null }; weaponUnlocked: { weapon: WeaponId }; rideStart: { ride: string }; rideEnd: { ride: string };
  saved: Record<string, never>;
  /** the hunter stepped onto (inside: true) or off a settlement's safe ground (src/game/ai/safe.ts); `loc` is the settlement */
  safeGround: { loc: LocId; inside: boolean };
  /** lane D stage 2 (src/game/fight.ts): every landed shot is hitBody or hitWeak; a kill also sends hitKill */
  hitBody: ShotEvent; hitWeak: ShotEvent; hitKill: ShotEvent; missNear: ShotEvent & { counted: boolean };
  /** the hunter dodged (unit direction on the ground) */
  dodge: { x: number; z: number };
  /** a legend (elite) first sees the hunter (ai/bosses.ts) */
  legendEntrance: { enemyId: number; name: string; title: string };
  /** a legend sets off its one trick */
  legendTrick: { enemyId: number; kind: 'howl' | 'frenzy'; say: string };
  // lane F, the living zone (src/game/life): the lodge's hunters and the herald of happenings
  /** a lodge hunter fired (weapon: their WeaponId, for the shot's sound) */
  hunterShot: { id: string; weapon: WeaponId; pos: Vec3 };
  /** a lodge hunter fell wounded, or was helped up by the player */
  hunterDown: { id: string; pos: Vec3 }; hunterHelped: { id: string; pos: Vec3 };
  /** a hunter calls out (src/game/life/chat.ts): who, the words, where they are */
  hunterCall: { id: string; text: string; pos: Vec3 };
  /** a happening's warning, before it starts: where, how long until it starts */
  hornAnswer: { id: string };
  happeningHerald: { id: string; pos: Vec3; inS: number };
}
