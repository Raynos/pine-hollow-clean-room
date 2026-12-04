// The people of Pine Hollow: hunters and woodsfolk below, dwarves under the ground, elves in the crowns.
// Dialogue `who` fields across the data use the short display name given in NPC_SHORT (or 'You').
import type { NpcDef } from '../types';

export const NPCS: Record<string, NpcDef> = {
  // ---------------------------------------------------------------- Humans
  warden: {
    id: 'warden', name: 'Maren Holt', title: 'Warden of Hollow Lodge', people: 'human', loc: 'lodge', look: 'ranger',
    barks: [
      'Thirty years I\'ve walked these woods. Never once seen a wolf glow.',
      'Keep your bowstring dry and your eyes on the treeline.',
      'The Heartpine was humming last night. You could feel it in the floorboards.',
      'Check the board before you go out. Aldo always has something that needs doing.',
    ],
  },
  huntmaster: {
    id: 'huntmaster', name: 'Aldo Fenn', title: 'Huntmaster', people: 'human', loc: 'lodge', look: 'hunter',
    barks: [
      'Board\'s fresh. Pick a notice, bring me proof.',
      'A clean shot is a kindness. Even to a hollowed thing.',
      'My nephew Jory thinks he\'s a tracker. He thinks a lot of things.',
      'Pelts are worth less with the bark in them, but they\'re worth something.',
    ],
  },
  quartermaster: {
    id: 'quartermaster', name: 'Bess Carrow', title: 'Lodge Quartermaster', people: 'human', loc: 'lodge', look: 'trader',
    vendor: ['tonic', 'tonic_resin', 'w_revolver', 'w_pistol', 'ch_bristle_knot', 'ch_wolf_fang'],
    barks: [
      'Tonics, rounds, a bit of luck on a string. Take your pick.',
      'Coin\'s coin, ranger. I don\'t ask where the pelts came from.',
      'Mind the stew. Aldo burned it again.',
    ],
  },
  ranger: {
    id: 'ranger', name: 'Ivo Lark', title: 'Ranger of the South Cabin', people: 'human', loc: 'cabin', look: 'ranger',
    barks: [
      'Roots are coming up through my floor. Amber in the cracks, like old honey.',
      'If you hear the Listening Stones hum, walk the other way.',
      'Kettle\'s on. It\'s always on.',
    ],
  },
  tanner: {
    id: 'tanner', name: 'Willem Tarr', title: 'Tanner', people: 'human', loc: 'camp1', look: 'hunter',
    barks: [
      'Leg\'s mending. Pride\'s taking longer.',
      'Hides used to smell of smoke and salt. Now they smell of sap.',
      'I owe you a drink, ranger. Maybe two.',
    ],
  },
  miller: {
    id: 'miller', name: 'Agnes Pell', title: 'Miller of Alder Watermill', people: 'human', loc: 'mill', look: 'miller',
    barks: [
      'When the wheel turns, the whole valley sounds right.',
      'The river\'s running gold at dawn. Pretty. I hate it.',
      'Flour\'s for the lodge, the sawmill and anyone who asks nicely.',
    ],
  },
  sawyer: {
    id: 'sawyer', name: 'Hamish Barrow', title: 'Sawyer of Barrow Sawmill', people: 'human', loc: 'sawmill', look: 'sawyer',
    vendor: ['tonic', 'tonic_resin', 'w_lever', 'ch_ash_fletch', 'ch_antler_tine'],
    barks: [
      'Four generations of Barrows have cut timber here. I won\'t be the last.',
      'Mind the blade. It doesn\'t care whose arm it is.',
      'The Ashcloaks pay double for amber logs. That\'s why they burn the ones we won\'t sell.',
      'Smell that? Fresh pine. Best smell in the world.',
    ],
  },
  jory: {
    id: 'jory', name: 'Jory Fenn', title: 'Young Tracker', people: 'human', loc: 'old_bridge', look: 'hunter',
    barks: [
      'I wasn\'t lost. I was tracking. Very carefully. For three days.',
      'River\'s fast under the old bridge. Good canoeing, if you don\'t mind getting wet.',
      'Don\'t tell my uncle about the boots.',
    ],
  },

  // ---------------------------------------------------------------- Dwarves
  thane: {
    id: 'thane', name: 'Halvra Stonecask', title: 'Thane of Brakkenhold', people: 'dwarf', loc: 'market', look: 'dwarf_thane',
    barks: [
      'Stone remembers. So do I.',
      'The hold has stood nine hundred years. It\'ll stand nine hundred more if I have a say.',
      'A cold forge is a dead hold. Remember that, surface-walker.',
      'Mind the carts. They don\'t stop for thanes either.',
    ],
  },
  smith: {
    id: 'smith', name: 'Dorrik Emberhand', title: 'Forgemaster', people: 'dwarf', loc: 'forge', look: 'dwarf_smith',
    vendor: ['tonic_stonebrew', 'ch_thane_cog', 'ch_glimmerstone', 'ch_ember_coin', 'w_thunderbore'],
    barks: [
      'Hand me that tongs. No, the other tongs.',
      'Every gun I make has a name before it has a barrel.',
      'Amber in the coal makes a pretty flame and a brittle blade.',
      'Hammer, breathe, hammer. That\'s the whole secret.',
    ],
  },
  cartmaster: {
    id: 'cartmaster', name: 'Nim Cobbleworth', title: 'Cart-Master', people: 'dwarf', loc: 'cartstation', look: 'dwarf_miner',
    barks: [
      'Keep your arms in the cart and your hat on your head.',
      'Glimmerdeep line is open. Mostly.',
      'I\'ve ridden every rail in this hold. Some of them twice on purpose.',
    ],
  },
  delver: {
    id: 'delver', name: 'Old Torvi', title: 'Deep-Delver', people: 'dwarf', loc: 'deeplift', look: 'dwarf_miner',
    barks: [
      'I went down with forty. I came up with three.',
      'The deep lift still runs. I oil it every week. Habit.',
      'Listen. Hear that thumping? That\'s not your heart.',
    ],
  },

  // ---------------------------------------------------------------- Elves
  lifttender: {
    id: 'lifttender', name: 'Lisse', title: 'Tender of the Whisper Lift', people: 'elf', loc: 'liftbase', look: 'elf_keeper',
    barks: [
      'The lift rises on a song. Hold still and it will hold you.',
      'Few from the ground come asking. Fewer still with a token.',
      'Look up. Then look up again.',
    ],
  },
  speaker: {
    id: 'speaker', name: 'Ilenne', title: 'Speaker of the Boughs', people: 'elf', loc: 'plaza', look: 'elf_speaker',
    barks: [
      'The Heartpine speaks in rings, not words. Lately it only speaks of pain.',
      'Silverbough was grown, not built. Walk gently.',
      'We should have come down sooner. We were afraid of what we\'d find.',
      'The King has not walked the crown in a season.',
    ],
  },
  archivist: {
    id: 'archivist', name: 'Caelith', title: 'Keeper of the Archive', people: 'elf', loc: 'archive', look: 'elf_keeper',
    vendor: ['tonic_moonwell', 'ch_moonleaf', 'ch_heart_ring', 'w_starstring'],
    barks: [
      'Every leaf here holds a song. Please do not sit on them.',
      'The oldest songs are the shortest. They had less to say, and meant all of it.',
      'Moonwell water, if you\'re wounded. It is better than it tastes.',
    ],
  },
  sorrel: {
    id: 'sorrel', name: 'Sorrel', title: 'Captain of the Wardpost', people: 'elf', loc: 'wardpost', look: 'elf_archer',
    barks: [
      'Hold the line, watch the wind, loose on the breath out.',
      'The sentinels were our friends. Shoot the knot. It is quicker for them.',
      'You shoot well for someone who lives on the ground.',
    ],
  },
  // ---------------------------------------------------------------- The Market Hall's own
  brewer: {
    id: 'brewer', name: 'Hilde Stoutcask', title: 'Brewer of the Deep Kettle', people: 'dwarf', loc: 'market', look: 'dwarf_keeper',
    barks: [
      'Black loaf, hard cheese, small beer. A delver wants nothing else, and I sell nothing else.',
      'The amber got into a cask last spring. We poured it down the Long Drop and did not look.',
      'Eat before the Deep Lift, not after. Trust me on that.',
    ],
  },
  orefactor: {
    id: 'orefactor', name: 'Garn Ironvein', title: 'Ore Factor', people: 'dwarf', loc: 'market', look: 'dwarf_trader',
    barks: [
      'Copper from the Gallery, tin from under the Tarn. Silver when the crawlers let us at it.',
      'Weigh it yourself if you doubt me. The scales were my grandmother\'s.',
      'With the forge cold I am selling stones to people who cannot melt them.',
    ],
  },
  lampwright: {
    id: 'lampwright', name: 'Tova Wickbright', title: 'Lampwright', people: 'dwarf', loc: 'market', look: 'dwarf_keeper',
    barks: [
      'A lamp is the only friend you take below. Buy a good one.',
      'The crystals in Glimmerdeep give light for nothing. Bad for trade, that cavern.',
      'If your flame leans with no wind, walk back the way you came.',
    ],
  },
  fishwife: {
    id: 'fishwife', name: 'Odda Tarnhand', title: 'Blindfish Seller', people: 'dwarf', loc: 'market', look: 'dwarf_trader',
    barks: [
      'Blindfish, smoked this morning. They never saw it coming.',
      'Nobody nets the Undertarn since the Mother woke. These are from the shallows.',
      'You surface folk salt everything. Taste it first.',
    ],
  },
  porter: {
    id: 'porter', name: 'Bram Cobbleback', title: 'Market Porter', people: 'dwarf', loc: 'market', look: 'dwarf_miner',
    barks: [
      'Forty years carrying other folk\'s goods up the Thanes\' Stair. My knees have opinions.',
      'The carts run to Glimmerdeep again. Thank whoever cleared the line.',
      'Warm yourself. The fire bowl has not gone out since my father was a boy.',
    ],
  },
  oldminer: {
    id: 'oldminer', name: 'Old Durn Halfpick', title: 'Delver, Retired', people: 'dwarf', loc: 'market', look: 'dwarf_miner',
    barks: [
      'I broke my pick on the seal door the day they shut the deep mine. Kept the half.',
      'You hear the pumps? No? That is the trouble. They used to sing.',
      'The engine down there was built to dig. Nobody told it to stop.',
    ],
  },
};

/** Short names used as `who` in dialogue lines. */
export const NPC_SHORT: Record<string, string> = Object.fromEntries(
  Object.values(NPCS).map((n) => [n.id, n.name.split(' ')[0] === 'Old' ? n.name : n.name.split(' ')[0]]),
);
