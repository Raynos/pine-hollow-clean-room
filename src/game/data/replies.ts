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
