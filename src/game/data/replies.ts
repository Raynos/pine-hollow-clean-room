/** Quest summaries belong in the journal. These are the words that start a conversation. */
export const OFFERS: Record<string, string> = {
  sq_wheel: 'I can hear the clock in my kitchen from here. That’s how quiet the mill is.',
  sq_dam: 'Take a look at my kettle. I drew that water from the creek this morning.',
  sq_jory: 'Can you spare me a minute? It’s my nephew.',
  sq_canoe: 'How steady are you in a canoe? I’ve a sack of flour for the bridge camp.',
  sq_zipline: 'Ever wonder why there’s an iron ring in that pine above the mill?',
  sq_switches: 'If you see a cart go by with a trout in it, send it back.',
  sq_lanterns: 'The boatmen are feeling their way home with poles. Every lamp on the lake is out.',
  sq_songleaf: 'This leaf used to sing when I turned it over. Here, try it.',
  sq_aerie: 'Keep your voice down. There are healthy chicks up there, and I want them out.',
  sq_stones: 'I shut my windows last night. I could still hear the stones.',
  sq_lastshift: 'See these empty hooks? I used to hang the tags here at the end of a shift.',
};

/** What the hunter asks at a giver's pause, and that person's answer. */
export const REPLIES: Record<string, readonly (readonly [string, string])[]> = {
  warden: [['Who came back?', 'The miller. She kept count of the ones who didn’t.'], ['I’ll take the road.', 'Leave the porch light to me.']],
  tanner: [['Show me the tracks.', 'By the stretched hide. See where the bristles caught?'], ['What can you save?', 'The hides on the high rack. I can start again with those.']],
  miller: [['Is the wheel safe?', 'Left it pegged. My hands know better than to trust still water.'], ['Which bank?', 'East. You can see the snag from the mill door.']],
  sawyer: [['Where did they cut?', 'See that pale stump? A fresh cut shows up even in the rain.'], ['I’ll go quietly.', 'Then keep off the loose boards by the saw.']],
  huntmaster: [['What sign do I want?', 'A fresh print over an old one. Tells you which way it went.'], ['Leave the mark to me.', 'I’ll keep its nail empty till you come back.']],
  ranger: [['Which trail is older?', 'The moss grows in the boot prints on the old one.'], ['I can read the sign.', 'Good. My eyes don’t reach as far as they did.']],
  jory: [['Show me what you saw.', 'There. I put a stone beside the print so I could find it again.'], ['Stay off the bridge.', 'I will. I can watch both ends from here.']],
  thane: [['How many are below?', 'I count lamps as they go out. I want every one of them back.'], ['I’ll go down.', 'Then take the stairs with the worn middles. Those come home.']],
  smith: [['What does the metal tell you?', 'A clear ring holds. A dull one goes back in the fire.'], ['Give me the weight.', 'Both hands, ranger. It takes a while to feel where it balances.']],
  cartmaster: [['Which rail runs true?', 'The bright one. Even a bad wheel polishes its way home.'], ['Hold the points.', 'Already wedged. I’ll hear your wheels before I see you.']],
  delver: [['How deep?', 'Past the last chalk mark. We used to turn there for supper.'], ['I’ll listen first.', 'Give the echo time to get back to you.']],
  lifttender: [['Will the rope hold?', 'Put your palm there. A sound strand takes the strain evenly.'], ['I’ll wait for your hand.', 'Watch my fingers. The wind takes voices first.']],
  speaker: [['Can the tree feel it?', 'Lay a hand on the grain. The tremor comes before the words.'], ['I’ll carry it gently.', 'It has waited a long time for a living hand.']],
  archivist: [['Is there a record?', 'In the margin. The keeper who wrote it had very little ink left.'], ['Tell me what was lost.', 'One voice from each verse. The leaves remember their places.']],
  sorrel: [['Which bough holds?', 'The grey fork. Stand close to the trunk till you feel it settle.'], ['I’ll watch above.', 'Then I can keep the path below you clear.']],
};

type ReplyPairs = readonly (readonly [string, string])[];
const SCENES: Record<string, ReplyPairs> = {
  'mq1_tracks/warden/warden': [
    ['When did they stop running?', 'My torch went out before that wolf so much as blinked.'],
    ['What should I bring back?', 'A piece of whatever has taken hold. Wrap it before you pocket it.'],
  ],
  'mq1_tracks/report/warden': [
    ['Does the Lodge keep a sample?', 'In the cold box under the stairs. I want to see if it grows in the dark.'],
    ['Who else should know?', 'I’ll tell the families on the pond. They can shut their own gates tonight.'],
  ],
  'mq2_tanner/board/huntmaster': [
    ['Does Willem hunt alone?', 'Usually. Leaves a fresh tally on my board so I know he’s back.'],
    ['Where would he wait it out?', 'His blind. Built it to last longer than he does.'],
  ],
  'mq2_tanner/willem/tanner': [
    ['Did the stag see you?', 'Looked straight through the hide screen. I could hear the drops hit the boards.'],
    ['Can you walk to the Lodge?', 'Boots are stiff, legs are mine. Tell them to put the kettle on.'],
  ],
  'mq2_tanner/report/warden': [
    ['Did Willem make it home?', 'At my table, eating enough stew for three. He left something for you.'],
    ['How far has the sickness spread?', 'I’ve sent riders to every camp. Still waiting on the west road.'],
  ],
  'mq3_barrow/smoke/warden': [
    ['How can you tell it’s the mill?', 'That chimney stands below the ridge. This smoke rises from the yard.'],
    ['Who takes the Lodge watch?', 'I do. Bring Hamish back and he can argue about it.'],
  ],
  'mq3_barrow/sawyer/sawyer': [
    ['Which timber did they take?', 'Heartwood. Left my straightest boards lying because the grain was clean.'],
    ['Did they leave tracks?', 'Deep wheel ruts past the west gate. That cart went up laden.'],
  ],
  'mq3_barrow/back/sawyer': [
    ['Is that his handwriting?', 'That hooked V was on every bill he tried to make me sign.'],
    ['Can you rebuild the mill?', 'Saved the saw and most of the shaft. I know where to get timber.'],
  ],
  'mq4_lookout/warden/warden': [
    ['Which landing is sound?', 'The bottom one. Above that, trust the stone before you trust a plank.'],
    ['What does the seal look like?', 'Brass, about as wide as my palm. Dwarves sign a gate like a letter.'],
  ],
  'mq4_lookout/report/warden': [
    ['Who receives the seal?', 'Their thane, if you can find him. Put it in his hand yourself.'],
    ['Will you hold the lookout?', 'I’ve got two wardens up there already. The fire tower is ours again.'],
  ],
  'mq5_seal/thane/thane': [
    ['How did the seal get out?', 'Our last runner carried it. You’ve brought back the part of him we can bury.'],
    ['Which lamps still burn?', 'Market and gate. Look down the well and you’ll see how many don’t.'],
  ],
  'mq5_seal/carts/cartmaster': [
    ['Which lever is the brake?', 'Long iron one. The short one rings a bell and makes you feel better.'],
    ['Can you hear trouble ahead?', 'Put a knuckle to the sideboard. A loose joint knocks twice.'],
  ],
  'mq5_seal/thane2/thane': [
    ['Who remembers the pump?', 'The smith knows the fittings. The song about them is older than his forge.'],
    ['Where should her things go?', 'Keep what you need. I’ll see her name struck on the gate.'],
  ],
  'mq6_forge/smith/smith': [
    ['How will I know a valve is shut?', 'Wheel goes hard against its stop. Then the pipe quits humming.'],
    ['Can you save the furnace?', 'Give me clean air and one decent shovelful of coal. Watch me.'],
  ],
  'mq6_forge/forged/smith': [
    ['How do I feel the charge?', 'Through the stock. A full chamber sings against your shoulder.'],
    ['Who stamped the barrel?', 'Me. Right under the sight where only the owner sees it.'],
  ],
  'mq6_forge/thane/thane': [
    ['Why did you keep the leaf?', 'I gave my word. Forty years barely puts a scratch on that.'],
    ['What shall I tell the lift tender?', 'Say the forge burns clean. She’ll know whose hand sent you.'],
  ],
  'mq7_silverbough/call/lifttender': [
    ['Where should I stand?', 'On the broad vein. It takes the weight before the leaf rises.'],
    ['Who last used this token?', 'A dwarf with a burnt thumb. His mark is still in the rim.'],
  ],
  'mq7_silverbough/speaker/speaker': [
    ['When did the King fall silent?', 'At the last seedfall. We waited for his answering step until morning.'],
    ['Why wait a season?', 'I mistook stillness for rest. My people trusted my hearing.'],
  ],
  'mq7_silverbough/archive/archivist': [
    ['Where do the songs agree?', 'On a single long note. The dwarves call it pressure. We call it thirst.'],
    ['Who wrote about the seed?', 'A gardener, on the back of a tally of lost saplings. I kept both sides.'],
  ],
  'mq7_silverbough/sorrel/sorrel': [
    ['Did any sentinels turn back?', 'One lowered its head. I still know which fork it sleeps in.'],
    ['Who guards the crown path?', 'I take the lower fork. Above the gate you’ll be walking alone.'],
  ],
  'mq7_silverbough/speaker2/speaker': [
    ['Will a seed keep in the dark?', 'It began there. Your hand will be its first warmth in an age.'],
    ['How will he know Starstring?', 'I strung it under his bough. He heard its first note.'],
  ],
  'mq8_seed/torvi/delver': [
    ['Do you count the journey down?', 'Count the seams in the wall. At the white one, bend your knees.'],
    ['Who were the other three?', 'Three came up, ranger. That count includes me.'],
  ],
  'mq8_seed/torvi2/delver': [
    ['What can you hear now?', 'Water dripping two galleries over. Had forgotten that sound.'],
    ['Will you ride up with me?', 'Somebody has to work the brake. Give me a wave from the top.'],
  ],
  'mq9_king/speaker/speaker': [
    ['Where does the seed belong?', 'In the hollow that is still warm. The grain curls inward there.'],
    ['How will I know he is back?', 'Listen. The boughs answer his step before the crown moves.'],
  ],
  'mq9_king/home/warden': [
    ['Who took the dawn watch?', 'Willem. Brought me a sketch of ordinary tracks. Put it over my desk.'],
    ['Is there a bed for me?', 'Up the stairs. Kept your blanket dry and your boots by the door.'],
  ],
};

export function repliesFor(scene: string, npc: string): ReplyPairs {
  return SCENES[scene] ?? REPLIES[npc] ?? [];
}
