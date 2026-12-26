// The recorded words are also a guard against stale audio after script edits.
// Match both speaker and text, including questions chosen by the player.
import type { DialogueLine } from '../game/types';

const takes: readonly [string, string, string][] = [
  ["Maren", "You're the ranger the Wardens sent? Good. You've come to a forest that's going wrong.", 'warden'],
  ["Maren", "Wolves down at Stillwater with bark on their backs and light in their eyes.", 'wolves'],
  ["Maren", "They don't run from fire anymore. They don't run from anything.", 'fire'],
  ["Maren", "Go down past the dock to the west reeds. Look, then shoot. In that order, if you can.", 'reeds'],
  ["Maren", "Amber. Running through the root like sap through a cut.", 'amber'],
  ["Maren", "It's coming from the Heartpine. It has to be. Nothing else in this forest is that old.", 'heartpine'],
  ["Maren", "Take this revolver. The Lodge rifle's a fine thing until there are six of them.", 'revolver'],
  ["Maren", "The wolves at the pond are just wolves again. Grey and scared of fire. I nearly cried.", 'grey'],
  ["Maren", "Dwarves at the market, elves on the lift. My lodge has never been so crowded.", 'market'],
  ["Maren", "There are still old hollowed things out there. Big ones. The forest will need its ranger.", 'ranger'],
  ["Maren", "My torch went out before that wolf so much as blinked.", 'torch'],
  ["Maren", "Welcome home.", 'welcome'],
  ["Maren", "A piece of whatever has taken hold. Wrap it before you pocket it.", 'piece'],
  ["Maren", "In the cold box under the stairs. I want to see if it grows in the dark.", 'box'],
  ["Maren", "I’ll tell the families on the pond. They can shut their own gates tonight.", 'families'],
  ["Maren", "Willem. Brought me a sketch of ordinary tracks. Put it over my desk.", 'willem'],
  ["Maren", "Up the stairs. Kept your blanket dry and your boots by the door.", 'blanket'],
  ["You", "Smoke over the trees. That'll be the lodge.", 'smoke'],
  ["You", "Hollowed, then. I'd heard the word on the road and hoped it was a story.", 'hollowed'],
  ["You", "They came apart into light. Not blood. Light.", 'light'],
  ["You", "Root as thick as my arm, running north. Toward the Heartpine.", 'root'],
  ["You", "When did they stop running?", 'when'],
  ["You", "What should I bring back?", 'bring'],
  ["You", "Does the Lodge keep a sample?", 'sample'],
  ["You", "Who else should know?", 'who'],
  ["You", "Who took the dawn watch?", 'watch'],
  ["You", "Is there a bed for me?", 'bed'],
  ["Aldo", "Maren says you shoot straight. Good, because I need a favour, not a notice.", 'aldo1-1'],
  ["Aldo", "Willem Tarr hasn't brought hides in for four days. Willem's never late. Never.", 'aldo1-2'],
  ["Aldo", "His camp's south-east. Take the trail past the birches.", 'aldo1-3'],
  ["Aldo", "Jory went tracking. Three days ago. Willem found his boots at the blind. Just his boots.", 'aldo2-1'],
  ["Aldo", "He's a fool, but he's my sister's fool. Find him.", 'aldo2-2'],
  ["Aldo", "Clean work. Here's your bounty. Board will have more tomorrow.", 'aldo2-3'],
  ["Willem", "Is it gone? Truly? I'll walk back on my own. Pride, you understand.", 'willem1-1'],
  ["Willem", "Three days in that blind with a stag pacing round it like a sentry.", 'willem1-2'],
  ["Willem", "Its antlers were dripping amber. Dripping. I've skinned a thousand deer and never seen that.", 'willem1-3'],
  ["Willem", "Tell Maren the hides aren't the problem. The whole forest is turning.", 'willem1-4'],
  ["Hamish", "Ranger! They're at the log deck! Keep them off the blade house!", 'hamish1-1'],
  ["Hamish", "They didn't want the mill. They wanted the logs. The ones with amber in the grain.", 'hamish1-2'],
  ["Hamish", "I wouldn't sell. So they tried to take them and burn the rest.", 'hamish1-3'],
  ["Hamish", "Their camp's up the ridge. If you go, go quiet. They keep hounds.", 'hamish1-4'],
  ["Hamish", "Vane. Signs every page like he's proud of it.", 'hamish2-1'],
  ["Hamish", "Says here he's holed up in Cinder Lookout. The old fire tower on the crag.", 'hamish2-2'],
  ["Hamish", "And this: \"Brakken seal, traded for amber.\" He's been dealing with the dwarves, or robbing them.", 'hamish2-3'],
  ["Hamish", "Take my service pistol. My grandfather carried it on the night shift. Bring it back dirty.", 'hamish3-1'],
  ["Hamish", "The fire wardens strung a line off the crag, back when. Down to the sawmill road in a minute.", 'hamish3-2'],
  ["Hamish", "Re-rig the anchor and test it. If you survive, I'll use it.", 'hamish3-3'],
  ["Hamish", "You're alive! Excellent. I'll send the apprentice first anyway.", 'hamish3-4'],
  ["Dorrik", "Look at it. Burning gold and giving no heat. Like a painting of a fire.", 'dorrik1-1'],
  ["Dorrik", "The foundry feeds it coal and air. The haulers down there have turned. Amber in their boilers.", 'dorrik1-2'],
  ["Dorrik", "Shut the three amber valves, clear the haulers, and I'll pull the bellows.", 'dorrik1-3'],
  ["Dorrik", "There! Red fire! Real fire! Now hold the door, everything down here felt that.", 'dorrik2-1'],
  ["Dorrik", "First thing forged in true fire in a month. I made it for you while you were busy.", 'dorrik2-2'],
  ["Dorrik", "Thunderbore. Hold the trigger, let the pressure build, let go. Mind your shoulder.", 'dorrik2-3'],
  ["Dorrik", "And don't name it anything silly. It already has a name.", 'dorrik2-4'],
  ["Dorrik", "Forge is hot, so I can make lantern-coals again. Somebody has to carry them out to the lake.", 'dorrik3-1'],
  ["Dorrik", "Bats knocked the old ones out. Mind them. They're grumpy when it's bright.", 'dorrik3-2'],
  ["Dorrik", "Saw the glow from the forge door. The boatmen will drink to you tonight.", 'dorrik3-3'],
  ["Old Torvi", "The deep mine? Ha. I went down with forty. I came up with three.", 'oldtorvi1-1'],
  ["Old Torvi", "Something down there thumps like a heart. The walls sweat amber.", 'oldtorvi1-2'],
  ["Old Torvi", "Lift still runs. I oil it every week. Habit. Get in, I'll work the brake.", 'oldtorvi1-3'],
  ["Old Torvi", "It stopped. The thumping. First time in forty years I can hear myself think.", 'oldtorvi1-4'],
  ["Old Torvi", "Whatever you're carrying, carry it careful. And go finish this.", 'oldtorvi2-1'],
  ["Old Torvi", "Thirty-seven. Each wore a brass tag with a name. Their families want something to bury.", 'oldtorvi2-2'],
  ["Old Torvi", "Tags will be in the galleries and the pump halls. Bring back what you can.", 'oldtorvi2-3'],
  ["Old Torvi", "Brannoc. Hild. Little Edda. I'll read them all at the forge tonight. Thank you.", 'oldtorvi2-4'],
  ["Nim", "Glimmerdeep line? It's open. Mostly. The brakes are a matter of opinion.", 'nim1-1'],
  ["Nim", "Hop in. Keep your hat on. Shoot anything with more than four legs.", 'nim1-2'],
  ["Nim", "Third cart this week in the Undertarn. The haulers keep throwing my switches.", 'nim1-3'],
  ["Nim", "Clear them off, set the switches right. Ride the line after, so I know it's true.", 'nim2-1'],
  ["Nim", "Didn't hear a splash. Best news all month.", 'nim2-2'],
  ["Halvra", "Our seal. In a surface-walker's hand. I don't know whether to thank you or search you.", 'halvra1-1'],
  ["Halvra", "Thank you, then. We've been cut off for a month. The crawlers came up from Glimmerdeep.", 'halvra1-2'],
  ["Halvra", "And the forge has gone cold. Its fire burns amber now. Pretty, useless, wrong.", 'halvra1-3'],
  ["Halvra", "A Warden surveyor came down before the gate shut. She went to Glimmerdeep and didn't come back.", 'halvra1-4'],
  ["Halvra", "\"The engine.\" She found the old songs, then. The undermasters' pump under the deep mine.", 'halvra2-1'],
  ["Halvra", "Sealed before my grandmother's grandmother was born. Nobody goes down there.", 'halvra2-2'],
  ["Halvra", "Keep her rifle. She'd want it used. Then go and see Dorrik about my forge.", 'halvra2-3'],
  ["Halvra", "The forge is singing. I'd forgotten what that sounds like.", 'halvra3-1'],
  ["Halvra", "Your surveyor was right. The engine wakes. But the leak is in the tree, and the tree is the elves'.", 'halvra3-2'],
  ["Halvra", "Forty years ago an elf gave me this leaf. \"If you ever need us, show it to the lift.\" Take it.", 'halvra3-3'],
  ["Halvra", "The Whisper Lift stands at the foot of the tallest firs. Go up. Ask them what they've been hiding.", 'halvra3-4'],
  ["Lisse", "A token. From the ground. From a dwarf, by the scratches on it.", 'lisse1-1'],
  ["Lisse", "Then the old promise holds. Stand on the leaf and do not lean over the edge.", 'lisse1-2'],
  ["Lisse", "The ride is long. Look out, not down.", 'lisse1-3'],
  ["Ilenne", "A ranger, in Silverbough. The last one who climbed this high was a story my mother told.", 'ilenne1-1'],
  ["Ilenne", "You come about the amber. Yes. We know. We have known for a season and done nothing.", 'ilenne1-2'],
  ["Ilenne", "The Heartpine has a guardian. We call him the King of the crown. He has not walked in months.", 'ilenne1-3'],
  ["Ilenne", "Our gloomwings are sick and our sentinels turn on us. Help us, and we will tell you everything.", 'ilenne2-1'],
  ["Ilenne", "The heart-seeds were kept with the first engine-song, below the deepest dwarven halls.", 'ilenne2-2'],
  ["Ilenne", "You will go down, past the engine, and bring one back up. Then into the tree, to the crown.", 'ilenne2-3'],
  ["Ilenne", "Take Starstring. Its light is moonwell light. It will remind the King what he is.", 'ilenne2-4'],
  ["Ilenne", "You carried it up from the dark. I can feel it from here, like sun on a shut eyelid.", 'ilenne3-1'],
  ["Ilenne", "There is a door in the roots that opens for a heart-seed. Go in. Plant it in the heartchamber.", 'ilenne3-2'],
  ["Ilenne", "Then climb. The King waits at the crown. Do not kill him. Bring him back.", 'ilenne3-3'],
  ["Caelith", "Something pumping at the root. Then the dwarven songs and ours tell the same story.", 'caelith1-1'],
  ["Caelith", "Long ago, undermasters sank an engine onto the taproot to drink its mana. We sang it to sleep.", 'caelith1-2'],
  ["Caelith", "The leak woke it. Now it drinks, the tree bleeds amber, and the King sickens.", 'caelith1-3'],
  ["Caelith", "The old planting song says one thing heals a hollowed heart: a heart-seed, carried home.", 'caelith1-4'],
  ["Caelith", "The archive's oldest leaves are fading. A wisp's ember holds the old songs a while longer.", 'caelith2-1'],
  ["Caelith", "Bring me five. I know what it costs them. They were lost long before you found them.", 'caelith2-2'],
  ["Caelith", "Hear that? A planting song. Nobody has heard it in four hundred years.", 'caelith2-3'],
  ["Sorrel", "Ground-walker! Good timing. Shoot the knots, not the bark!", 'sorrel1-1'],
  ["Sorrel", "You fight like a hunter. No wasted shots. I like that.", 'sorrel1-2'],
  ["Sorrel", "You fight like a hunter. No wasted arrows. I like that.", 'sorrel1-3'],
  ["Sorrel", "You fight like a hunter. No wasted bolts. I like that.", 'sorrel1-4'],
  ["Sorrel", "The crown gate has been shut since the King went quiet. Only the Speaker can open the way.", 'sorrel2-1'],
  ["Sorrel", "Some of the aerie's young haven't turned. Yet. Their parents won't let anyone near.", 'sorrel2-2'],
  ["Sorrel", "Clear the sick ones and move the fledglings to the clean nests on the high ledge.", 'sorrel2-3'],
  ["Sorrel", "They'll fly by midsummer. And they'll remember who carried them. Owls do.", 'sorrel2-4'],
  ["Maren", "Wolves, boars, now the deer. It's climbing up the food chain.", 'maren1-1'],
  ["Maren", "This was my rifle when I was your age. Lever it smooth and it won't let you down.", 'maren1-2'],
  ["Maren", "And Willem sent this: his father's ash bow. Silent, and it hits hardest where the amber shows.", 'maren1-3'],
  ["Maren", "Get some rest. I have a feeling tomorrow will be loud.", 'maren2-1'],
  ["Maren", "See that smoke? That's Barrow Sawmill. Hamish wouldn't burn his own slash on a dry day.", 'maren2-2'],
  ["Maren", "Grey cloaks were seen on the west road last week. Ashcloaks. Poachers with ledgers.", 'maren2-3'],
  ["Maren", "Go. I'll send whoever can hold a rifle after you.", 'maren2-4'],
  ["Maren", "Cinder Lookout. Burned in '41. We never rebuilt the top landings.", 'maren3-1'],
  ["Maren", "He'll have men on every one. Take it slow. Use the stairs as cover.", 'maren3-2'],
  ["Maren", "And ranger, if he has a dwarven seal, I want it. Somebody under us is missing it.", 'maren3-3'],
  ["Maren", "That's the gate seal of Brakkenhold. The dwarves have been locked out of their own front door.", 'maren4-1'],
  ["Maren", "Or locked in. Either way, the gate is by Mossfall, north-east.", 'maren4-2'],
  ["Maren", "Whatever is hollowing the forest, the dwarves are closer to the roots than we are. Ask them.", 'maren4-3'],
  ["You", "Racks knocked flat. Tusk marks in the mud. And no Willem.", 'you1-1'],
  ["You", "The trail ends at the hunters' blind. Something big has been circling it.", 'you1-2'],
  ["You", "Amber by the pound. Buyers down the west road. And a name: Garrick Vane.", 'you1-3'],
  ["You", "Hundred-foot drop on one side, poachers on the other. Lovely.", 'you1-4'],
  ["You", "One more stair. I can hear him pacing up there.", 'you2-1'],
  ["You", "A black iron disc, carved with dwarf runes. And his crossbow. He won't need it.", 'you2-2'],
  ["You", "The whole cliff shudders. Somewhere far below, a bell answers.", 'you2-3'],
  ["You", "Crystal everywhere, lit from inside. It would be beautiful if it weren't crawling.", 'you3-1'],
  ["You", "Her pack, her notes, her carbine. No sign of her. Her last page says: \"the engine\".", 'you3-2'],
  ["You", "The water shows the tree from inside: rings of light, and at the root, something pumping.", 'you3-3'],
  ["You", "Through the stone: a deep, slow thump. North, then down. Very far down.", 'you3-4'],
  ["You", "The thumping is so loud now my teeth ache with it.", 'you4-1'],
  ["You", "Warm as a sleeping animal. The amber in the walls dims as I lift it.", 'you4-2'],
  ["You", "The roots unknot themselves like slow fingers. Inside, everything glows.", 'you4-3'],
  ["You", "Light runs up the walls like water running the wrong way. Up. Toward him.", 'you5-1'],
  ["You", "The whole forest below, all three of it. And him, waiting.", 'you5-2'],
  ["You", "The amber pours out of him in a slow gold rain. He kneels. The antlers are bone again.", 'you5-3'],
  ["You", "He looks at me a long moment. Then he turns, and walks the crown like he always did.", 'you5-4'],
  ["Jory", "Ranger! I wasn't lost. I was tracking. Very carefully. Up a tree. For three days.", 'jory1-1'],
  ["Jory", "The hounds took my boots, if you must know. Don't tell my uncle about the boots.", 'jory1-2'],
  ["Jory", "Flour! And it's only a little wet. Tell Agnes she's my favourite.", 'jory1-3'],
  ["Agnes", "Hear that? Nothing. That's my wheel not turning.", 'agnes1-1'],
  ["Agnes", "Roots came up through the sluice overnight. Glowing ones. And the boars love to eat them.", 'agnes1-2'],
  ["Agnes", "Listen to that. The whole valley sounds right again.", 'agnes1-3'],
  ["Agnes", "Wheel's turning, so there's flour. Jory's at the old bridge, starving, I'd bet.", 'agnes2-1'],
  ["Agnes", "Take the canoe. The river does the work. You just keep it pointed and dry.", 'agnes2-2'],
  ["Ivo", "The beavers have been dragging hollowed wood into their dam. The whole creek is glowing.", 'ivo1-1'],
  ["Ivo", "Pull the amber logs out. Leave the rest. The beavers were here first.", 'ivo1-2'],
  ["Ivo", "Good. Running clear by morning, I'd guess. The beavers will sulk, but they'll rebuild.", 'ivo1-3'],
  ["Ivo", "The Stones are talking. Not humming. Talking. Names. Old ones.", 'ivo1-4'],
  ["Ivo", "Three of them are louder than the rest. Find out what they're saying.", 'ivo2-1'],
  ["Ivo", "Rangers. The names of rangers. Every one who ever walked this forest.", 'ivo2-2'],
  ["Ivo", "Did it say yours? No. Good. That means you're not done.", 'ivo2-3'],
  // Player choices, optional exchanges, offers and local reports.
  ["You", "What sign do I want?", 'you-r1-1'],
  ["You", "Leave the mark to me.", 'you-r1-2'],
  ["You", "Does Willem hunt alone?", 'you-r1-3'],
  ["You", "Where would he wait it out?", 'you-r1-4'],
  ["You", "Did the stag see you?", 'you-r1-5'],
  ["You", "Can you walk to the Lodge?", 'you-r1-6'],
  ["You", "Did Willem make it home?", 'you-r1-7'],
  ["You", "How far has the sickness spread?", 'you-r1-8'],
  ["You", "How can you tell it’s the mill?", 'you-r2-1'],
  ["You", "Who takes the Lodge watch?", 'you-r2-2'],
  ["You", "Which timber did they take?", 'you-r2-3'],
  ["You", "Did they leave tracks?", 'you-r2-4'],
  ["You", "Is that his handwriting?", 'you-r2-5'],
  ["You", "Can you rebuild the mill?", 'you-r2-6'],
  ["You", "Which landing is sound?", 'you-r2-7'],
  ["You", "What does the seal look like?", 'you-r2-8'],
  ["You", "Who receives the seal?", 'you-r3-1'],
  ["You", "Will you hold the lookout?", 'you-r3-2'],
  ["You", "How did the seal get out?", 'you-r3-3'],
  ["You", "Which lamps still burn?", 'you-r3-4'],
  ["You", "Which lever is the brake?", 'you-r3-5'],
  ["You", "Can you hear trouble ahead?", 'you-r3-6'],
  ["You", "Who remembers the pump?", 'you-r3-7'],
  ["You", "Where should her things go?", 'you-r3-8'],
  ["You", "How will I know a valve is shut?", 'you-r4-1'],
  ["You", "Can you save the furnace?", 'you-r4-2'],
  ["You", "How do I feel the charge?", 'you-r4-3'],
  ["You", "Who stamped the barrel?", 'you-r4-4'],
  ["You", "Why did you keep the leaf?", 'you-r4-5'],
  ["You", "What shall I tell the lift tender?", 'you-r4-6'],
  ["You", "Where should I stand?", 'you-r4-7'],
  ["You", "Who last used this token?", 'you-r4-8'],
  ["You", "When did the King fall silent?", 'you-r5-1'],
  ["You", "Why wait a season?", 'you-r5-2'],
  ["You", "Where do the songs agree?", 'you-r5-3'],
  ["You", "Who wrote about the seed?", 'you-r5-4'],
  ["You", "Did any sentinels turn back?", 'you-r5-5'],
  ["You", "Who guards the crown path?", 'you-r5-6'],
  ["You", "Will a seed keep in the dark?", 'you-r5-7'],
  ["You", "How will he know Starstring?", 'you-r5-8'],
  ["You", "Do you count the journey down?", 'you-r6-1'],
  ["You", "Who were the other three?", 'you-r6-2'],
  ["You", "What can you hear now?", 'you-r6-3'],
  ["You", "Will you ride up with me?", 'you-r6-4'],
  ["You", "Where does the seed belong?", 'you-r6-5'],
  ["You", "How will I know he is back?", 'you-r6-6'],
  ["You", "Is the wheel safe?", 'you-r6-7'],
  ["You", "Which bank?", 'you-r6-8'],
  ["You", "Which trail is older?", 'you-r7-1'],
  ["You", "I can read the sign.", 'you-r7-2'],
  ["You", "Show me what you saw.", 'you-r7-3'],
  ["You", "Stay off the bridge.", 'you-r7-4'],
  ["You", "Where did they cut?", 'you-r7-5'],
  ["You", "I’ll go quietly.", 'you-r7-6'],
  ["You", "Which rail runs true?", 'you-r7-7'],
  ["You", "Hold the points.", 'you-r7-8'],
  ["You", "What does the metal tell you?", 'you-r8-1'],
  ["You", "Give me the weight.", 'you-r8-2'],
  ["You", "Is there a record?", 'you-r8-3'],
  ["You", "Tell me what was lost.", 'you-r8-4'],
  ["You", "Which bough holds?", 'you-r8-5'],
  ["You", "I’ll watch above.", 'you-r8-6'],
  ["You", "How deep?", 'you-r8-7'],
  ["You", "I’ll listen first.", 'you-r8-8'],
  ["You", "Who came back?", 'you-r9-1'],
  ["You", "I’ll take the road.", 'you-r9-2'],
  ["You", "Show me the tracks.", 'you-r9-3'],
  ["You", "What can you save?", 'you-r9-4'],
  ["You", "How many are below?", 'you-r9-5'],
  ["You", "I’ll go down.", 'you-r9-6'],
  ["You", "Will the rope hold?", 'you-r9-7'],
  ["You", "I’ll wait for your hand.", 'you-r9-8'],
  ["You", "Can the tree feel it?", 'you-r9-9'],
  ["You", "I’ll carry it gently.", 'you-r9-10'],
  ["Agnes", "I can hear the clock in my kitchen from here. That’s how quiet the mill is.", 'agnes-r1-1'],
  ["Agnes", "How steady are you in a canoe? I’ve a sack of flour for the bridge camp.", 'agnes-r1-2'],
  ["Agnes", "Left it pegged. My hands know better than to trust still water.", 'agnes-r1-3'],
  ["Agnes", "East. You can see the snag from the mill door.", 'agnes-r1-4'],
  ["Agnes", "When the wheel turns, the whole valley sounds right.", 'agnes-r1-5'],
  ["Agnes", "The river's running gold at dawn. Pretty. I hate it.", 'agnes-r1-6'],
  ["Agnes", "Flour's for the lodge, the sawmill and anyone who asks nicely.", 'agnes-r1-7'],
  ["Ivo", "Take a look at my kettle. I drew that water from the creek this morning.", 'ivo-r1-1'],
  ["Ivo", "I shut my windows last night. I could still hear the stones.", 'ivo-r1-2'],
  ["Ivo", "The moss grows in the boot prints on the old one.", 'ivo-r1-3'],
  ["Ivo", "Good. My eyes don’t reach as far as they did.", 'ivo-r1-4'],
  ["Ivo", "Roots are coming up through my floor. Amber in the cracks, like old honey.", 'ivo-r1-5'],
  ["Ivo", "If you hear the Listening Stones hum, walk the other way.", 'ivo-r1-6'],
  ["Ivo", "Kettle's on. It's always on.", 'ivo-r1-7'],
  ["Aldo", "Can you spare me a minute? It’s my nephew.", 'aldo-r1-1'],
  ["Aldo", "A fresh print over an old one. Tells you which way it went.", 'aldo-r1-2'],
  ["Aldo", "I’ll keep its nail empty till you come back.", 'aldo-r1-3'],
  ["Aldo", "Usually. Leaves a fresh tally on my board so I know he’s back.", 'aldo-r1-4'],
  ["Aldo", "His blind. Built it to last longer than he does.", 'aldo-r1-5'],
  ["Aldo", "Board's fresh. Pick a notice, bring me proof.", 'aldo-r1-6'],
  ["Aldo", "A clean shot is a kindness. Even to a hollowed thing.", 'aldo-r1-7'],
  ["Aldo", "My nephew Jory thinks he's a tracker. He thinks a lot of things.", 'aldo-r1-8'],
  ["Aldo", "Pelts are worth less with the bark in them, but they're worth something.", 'aldo-r1-9'],
  ["Hamish", "Ever wonder why there’s an iron ring in that pine above the mill?", 'hamish-r1-1'],
  ["Hamish", "Heartwood. Left my straightest boards lying because the grain was clean.", 'hamish-r1-2'],
  ["Hamish", "Deep wheel ruts past the west gate. That cart went up laden.", 'hamish-r1-3'],
  ["Hamish", "That hooked V was on every bill he tried to make me sign.", 'hamish-r1-4'],
  ["Hamish", "Saved the saw and most of the shaft. I know where to get timber.", 'hamish-r1-5'],
  ["Hamish", "See that pale stump? A fresh cut shows up even in the rain.", 'hamish-r1-6'],
  ["Hamish", "Then keep off the loose boards by the saw.", 'hamish-r1-7'],
  ["Hamish", "Four generations of Barrows have cut timber here. I won't be the last.", 'hamish-r1-8'],
  ["Hamish", "Mind the blade. It doesn't care whose arm it is.", 'hamish-r1-9'],
  ["Hamish", "The Ashcloaks pay double for amber logs. That's why they burn the ones we won't sell.", 'hamish-r1-10'],
  ["Hamish", "Smell that? Fresh pine. Best smell in the world.", 'hamish-r1-11'],
  ["Nim", "If you see a cart go by with a trout in it, send it back.", 'nim-r1-1'],
  ["Nim", "Long iron one. The short one rings a bell and makes you feel better.", 'nim-r1-2'],
  ["Nim", "Put a knuckle to the sideboard. A loose joint knocks twice.", 'nim-r1-3'],
  ["Nim", "The bright one. Even a bad wheel polishes its way home.", 'nim-r1-4'],
  ["Nim", "Already wedged. I’ll hear your wheels before I see you.", 'nim-r1-5'],
  ["Nim", "Keep your arms in the cart and your hat on your head.", 'nim-r1-6'],
  ["Nim", "Glimmerdeep line is open. Mostly.", 'nim-r1-7'],
  ["Nim", "I've ridden every rail in this hold. Some of them twice on purpose.", 'nim-r1-8'],
  ["Dorrik", "The boatmen are feeling their way home with poles. Every lamp on the lake is out.", 'dorrik-r1-1'],
  ["Dorrik", "Wheel goes hard against its stop. Then the pipe quits humming.", 'dorrik-r1-2'],
  ["Dorrik", "Give me clean air and one decent shovelful of coal. Watch me.", 'dorrik-r1-3'],
  ["Dorrik", "Through the stock. A full chamber sings against your shoulder.", 'dorrik-r1-4'],
  ["Dorrik", "Me. Right under the sight where only the owner sees it.", 'dorrik-r1-5'],
  ["Dorrik", "A clear ring holds. A dull one goes back in the fire.", 'dorrik-r1-6'],
  ["Dorrik", "Both hands, ranger. It takes a while to feel where it balances.", 'dorrik-r1-7'],
  ["Dorrik", "Hand me that tongs. No, the other tongs.", 'dorrik-r1-8'],
  ["Dorrik", "Every gun I make has a name before it has a barrel.", 'dorrik-r1-9'],
  ["Dorrik", "Amber in the coal makes a pretty flame and a brittle blade.", 'dorrik-r1-10'],
  ["Dorrik", "Hammer, breathe, hammer. That's the whole secret.", 'dorrik-r1-11'],
  ["Caelith", "This leaf used to sing when I turned it over. Here, try it.", 'caelith-r1-1'],
  ["Caelith", "On a single long note. The dwarves call it pressure. We call it thirst.", 'caelith-r1-2'],
  ["Caelith", "A gardener, on the back of a tally of lost saplings. I kept both sides.", 'caelith-r1-3'],
  ["Caelith", "In the margin. The keeper who wrote it had very little ink left.", 'caelith-r1-4'],
  ["Caelith", "One voice from each verse. The leaves remember their places.", 'caelith-r1-5'],
  ["Caelith", "Every leaf here holds a song. Please do not sit on them.", 'caelith-r1-6'],
  ["Caelith", "The oldest songs are the shortest. They had less to say, and meant all of it.", 'caelith-r1-7'],
  ["Caelith", "Moonwell water, if you're wounded. It is better than it tastes.", 'caelith-r1-8'],
  ["Old Torvi", "See these empty hooks? I used to hang the tags here at the end of a shift.", 'oldtorvi-r1-1'],
  ["Old Torvi", "Count the seams in the wall. At the white one, bend your knees.", 'oldtorvi-r1-2'],
  ["Old Torvi", "Three came up, ranger. That count includes me.", 'oldtorvi-r1-3'],
  ["Old Torvi", "Water dripping two galleries over. Had forgotten that sound.", 'oldtorvi-r1-4'],
  ["Old Torvi", "Somebody has to work the brake. Give me a wave from the top.", 'oldtorvi-r1-5'],
  ["Old Torvi", "Past the last chalk mark. We used to turn there for supper.", 'oldtorvi-r1-6'],
  ["Old Torvi", "Give the echo time to get back to you.", 'oldtorvi-r1-7'],
  ["Old Torvi", "I went down with forty. I came up with three.", 'oldtorvi-r1-8'],
  ["Old Torvi", "The deep lift still runs. I oil it every week. Habit.", 'oldtorvi-r1-9'],
  ["Old Torvi", "Listen. Hear that thumping? That's not your heart.", 'oldtorvi-r1-10'],
  ["Maren", "At my table, eating enough stew for three. He left something for you.", 'maren-r1-1'],
  ["Maren", "I’ve sent riders to every camp. Still waiting on the west road.", 'maren-r1-2'],
  ["Maren", "That chimney stands below the ridge. This smoke rises from the yard.", 'maren-r1-3'],
  ["Maren", "I do. Bring Hamish back and he can argue about it.", 'maren-r1-4'],
  ["Maren", "The bottom one. Above that, trust the stone before you trust a plank.", 'maren-r1-5'],
  ["Maren", "Brass, about as wide as my palm. Dwarves sign a gate like a letter.", 'maren-r1-6'],
  ["Maren", "Their thane, if you can find him. Put it in his hand yourself.", 'maren-r1-7'],
  ["Maren", "I’ve got two wardens up there already. The fire tower is ours again.", 'maren-r1-8'],
  ["Maren", "The miller. She kept count of the ones who didn’t.", 'maren-r2-1'],
  ["Maren", "Leave the porch light to me.", 'maren-r2-2'],
  ["Maren", "Thirty years I've walked these woods. Never once seen a wolf glow.", 'maren-r2-3'],
  ["Maren", "The Heartpine was humming last night. You could feel it in the floorboards.", 'maren-r2-4'],
  ["Maren", "Check the board before you go out. Aldo always has something that needs doing.", 'maren-r2-5'],
  ["Halvra", "Our last runner carried it. You’ve brought back the part of him we can bury.", 'halvra-r1-1'],
  ["Halvra", "Market and gate. Look down the well and you’ll see how many don’t.", 'halvra-r1-2'],
  ["Halvra", "The smith knows the fittings. The song about them is older than his forge.", 'halvra-r1-3'],
  ["Halvra", "Keep what you need. I’ll see her name struck on the gate.", 'halvra-r1-4'],
  ["Halvra", "I gave my word. Forty years barely puts a scratch on that.", 'halvra-r1-5'],
  ["Halvra", "Say the forge burns clean. She’ll know whose hand sent you.", 'halvra-r1-6'],
  ["Halvra", "I count lamps as they go out. I want every one of them back.", 'halvra-r1-7'],
  ["Halvra", "Then take the stairs with the worn middles. Those come home.", 'halvra-r1-8'],
  ["Halvra", "Stone remembers. So do I.", 'halvra-r2-1'],
  ["Halvra", "The hold has stood nine hundred years. It'll stand nine hundred more if I have a say.", 'halvra-r2-2'],
  ["Halvra", "A cold forge is a dead hold. Remember that, surface-walker.", 'halvra-r2-3'],
  ["Halvra", "Mind the carts. They don't stop for thanes either.", 'halvra-r2-4'],
  ["Lisse", "On the broad vein. It takes the weight before the leaf rises.", 'lisse-r1-1'],
  ["Lisse", "A dwarf with a burnt thumb. His mark is still in the rim.", 'lisse-r1-2'],
  ["Lisse", "Put your palm there. A sound strand takes the strain evenly.", 'lisse-r1-3'],
  ["Lisse", "Watch my fingers. The wind takes voices first.", 'lisse-r1-4'],
  ["Lisse", "The lift rises on a song. Hold still and it will hold you.", 'lisse-r1-5'],
  ["Lisse", "Few from the ground come asking. Fewer still with a token.", 'lisse-r1-6'],
  ["Lisse", "Look up. Then look up again.", 'lisse-r1-7'],
  ["Ilenne", "At the last seedfall. We waited for his answering step until morning.", 'ilenne-r1-1'],
  ["Ilenne", "I mistook stillness for rest. My people trusted my hearing.", 'ilenne-r1-2'],
  ["Ilenne", "It began there. Your hand will be its first warmth in an age.", 'ilenne-r1-3'],
  ["Ilenne", "I strung it under his bough. He heard its first note.", 'ilenne-r1-4'],
  ["Ilenne", "In the hollow that is still warm. The grain curls inward there.", 'ilenne-r1-5'],
  ["Ilenne", "Listen. The boughs answer his step before the crown moves.", 'ilenne-r1-6'],
  ["Ilenne", "Lay a hand on the grain. The tremor comes before the words.", 'ilenne-r1-7'],
  ["Ilenne", "It has waited a long time for a living hand.", 'ilenne-r1-8'],
  ["Ilenne", "The Heartpine speaks in rings, not words. Lately it only speaks of pain.", 'ilenne-r2-1'],
  ["Ilenne", "Silverbough was grown, not built. Walk gently.", 'ilenne-r2-2'],
  ["Ilenne", "We should have come down sooner. We were afraid of what we'd find.", 'ilenne-r2-3'],
  ["Ilenne", "The King has not walked the crown in a season.", 'ilenne-r2-4'],
  ["Jory", "There. I put a stone beside the print so I could find it again.", 'jory-r1-1'],
  ["Jory", "I will. I can watch both ends from here.", 'jory-r1-2'],
  ["Jory", "I wasn't lost. I was tracking. Very carefully. For three days.", 'jory-r1-3'],
  ["Jory", "River's fast under the old bridge. Good canoeing, if you don't mind getting wet.", 'jory-r1-4'],
  ["Jory", "Don't tell my uncle about the boots.", 'jory-r1-5'],
  ["Nessa Crow", "Pine down at the South Track bend. I say we take the whole limb.", 'nessa-crow-1'],
  ["Nessa Crow", "Mind the chips. Dell takes the thick end.", 'nessa-crow-2'],
  ["Nessa Crow", "The bend is clear. We left a length for a wheel chock.", 'nessa-crow-3'],
  ["Nessa Crow", "The bend is open. Dell wants to take the rest for kindling.", 'nessa-crow-4'],
  ["Nessa Crow", "No cart came through. Check back at the lodge.", 'nessa-crow-5'],
  ["Dell Firth", "Just the fork. Leave the rest for a cart stop.", 'dell-firth-1'],
  ["Dell Firth", "Hear that hollow knock? Two cuts should do it.", 'dell-firth-2'],
  ["Dell Firth", "Ask Nessa how much of that pine she meant to carry home.", 'dell-firth-3'],
  ["Dell Firth", "We split the pine on the South Track. Keeping an eye on the cut ends.", 'dell-firth-4'],
  ["Dell Firth", "The carter turned back. I’m keeping the bend clear for the next run.", 'dell-firth-5'],
  ["Iona Penn", "Look for a split hoof on the north road, just shy of Elk Meadow.", 'iona-penn-1'],
  ["Iona Penn", "See where the hoof opens? He put his weight on the left.", 'iona-penn-2'],
  ["Iona Penn", "Cloven prints at the meadow turn. We left them for you.", 'iona-penn-3'],
  ["Tobin Vale", "I’d wait at the fork. A hart doubles back on its own trail.", 'tobin-vale-1'],
  ["Tobin Vale", "Could be any stag. Let me see the stride.", 'tobin-vale-2'],
  ["Tobin Vale", "The marks are there. I want a look at the antlers before I call him.", 'tobin-vale-3'],
  ["Leta Vale", "Meal for the Gate Hall. Berin wants to wait for a cart.", 'leta-vale-1'],
  ["Leta Vale", "Set the sacks inside the bronze line. The floor is dry there.", 'leta-vale-2'],
  ["Leta Vale", "We put the meal under cover in the Gate Hall.", 'leta-vale-3'],
  ["Leta Vale", "The race got into the flour. Oats will have to do.", 'leta-vale-4'],
  ["Berin Moss", "Those steps are no place for a cart. I said we needed a mule.", 'berin-moss-1'],
  ["Berin Moss", "Off the ground, Leta. We can spare a board.", 'berin-moss-2'],
  ["Berin Moss", "All that way and the mouse in my pack rode for free.", 'berin-moss-3'],
  ["Berin Moss", "There’s no flour left. We’re carrying the last of the oats.", 'berin-moss-4'],
];

function speaker(name: string): string {
  // Quest steps use a short name, offers and chosen replies use the full name.
  return aliases.get(name) ?? name;
}

const aliases = new Map(['Maren Holt', 'Aldo Fenn', 'Ivo Lark', 'Willem Tarr',
  'Agnes Pell', 'Hamish Barrow', 'Jory Fenn', 'Halvra Stonecask', 'Dorrik Emberhand',
  'Nim Cobbleworth'].map(name => [name, name.split(' ')[0]]));

export function recording(line?: DialogueLine): string | undefined {
  return line && takes.find(([who, words]) => who === speaker(line.who) && words === line.text)?.[2];
}

interface Clip {
  ready: Promise<AudioBuffer | null>;
  request: AbortController;
}

interface Performance {
  source: AudioBufferSourceNode;
  gain: GainNode;
  speaker: string;
  start: number;
}

/** One foreground line. A newer subtitle always supersedes a late download. */
export class Speech {
  private readonly clips = new Map<string, Clip>();
  private current?: Performance;
  private serial = 0;
  private bus?: GainNode;
  private bed?: GainNode;
  private pending = false;
  private foreground = false;
  private muted = false;
  private lineSpeaker = '';
  finished = false;
  cue?: string;

  connect(bus: GainNode, bed: GainNode): void {
    this.stop();
    this.bus = bus;
    this.bed = bed;
  }

  get busy(): boolean { return this.pending || !!this.current; }
  get enabled(): boolean { return !!this.bus && !this.muted; }
  /** Pose clocks follow playback, pause at the start during a fetch and use
   * the caller's subtitle time when the line has no audio. */
  get elapsed(): number | undefined {
    const a=this.current;
    return a ? Math.max(0,a.source.context.currentTime-a.start) : this.pending ? 0 : undefined;
  }
  get takeNumber(): number { return this.serial; }
  speaking(who:string): boolean { return this.lineSpeaker === speaker(who); }

  setMuted(value: boolean): void {
    this.muted = value;
    if (value && this.busy) {
      // Keep the line, its handoff pose and ownership of the HUD.
      const { cue, foreground, lineSpeaker } = this;
      this.stop();
      this.cue = cue;
      this.foreground = foreground;
      this.lineSpeaker = lineSpeaker;
    }
  }

  // Keep at most the previous, current and next line, including in-flight requests.
  private load(id: string): Promise<AudioBuffer | null> {
    let clip = this.clips.get(id);
    if (clip) this.clips.delete(id);
    else {
      const ctx = this.bus!.context;
      const request = new AbortController();
      const limit = setTimeout(() => request.abort(), 5000);
      const ready = fetch(`voice/${id}.mp3`, { signal: request.signal })
        .then(r => r.ok ? r.arrayBuffer() : Promise.reject())
        .then(bytes => ctx.decodeAudioData(bytes))
        .catch(() => {
          if (this.clips.get(id)?.request === request) this.clips.delete(id);
          return null;
        }).finally(() => clearTimeout(limit));
      clip = { ready, request };
    }
    this.clips.set(id, clip);
    if (this.clips.size > 3) {
      const oldest = this.clips.keys().next().value!;
      this.clips.get(oldest)!.request.abort();
      this.clips.delete(oldest);
    }
    return clip.ready;
  }

  /** A nearby hunter speaks over their chat entry only if the HUD has no line. */
  nearby(line: DialogueLine): boolean {
    if (this.foreground || this.busy) return false;
    return this.start(line, undefined, false);
  }

  play(line: DialogueLine, next?: DialogueLine): boolean {
    return this.start(line, next, true);
  }

  private start(line: DialogueLine, next: DialogueLine | undefined, foreground: boolean): boolean {
    this.stop();
    this.foreground = foreground;
    this.lineSpeaker = speaker(line.who);
    const id = recording(line), bus = this.bus;
    this.cue = id;
    if (!bus || !id || this.muted) return false;
    const token = this.serial;
    this.pending = true;
    void this.load(id).then(buffer => {
      if (token !== this.serial) return;
      this.pending = false;
      if (!buffer) return;
      const ctx = bus.context, start = ctx.currentTime;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.connect(gain); gain.connect(bus);
      source.onended = () => {
        source.disconnect(); gain.disconnect();
        if (token !== this.serial) return;
        this.current = undefined;
        this.finished = foreground;
        this.bed?.gain.setTargetAtTime(1, ctx.currentTime, 0.24);
      };
      source.start(start);
      this.current = { source, gain, speaker: speaker(line.who), start };
      this.bed?.gain.setTargetAtTime(0.52, start, 0.065);
    }).catch(() => { if (token === this.serial) this.stop(); });
    const ahead = recording(next);
    if (ahead) void this.load(ahead);
    return true;
  }

  stop(): void {
    this.serial++;
    this.lineSpeaker = '';
    this.cue = undefined;
    this.foreground = false;
    this.pending = this.finished = false;
    const active = this.current;
    this.current = undefined;
    if (!active) return;
    const now = active.source.context.currentTime;
    active.gain.gain.setValueAtTime(1, now);
    active.gain.gain.linearRampToValueAtTime(0, now + 0.035);
    active.source.stop(now + 0.04);
    this.bed?.gain.setTargetAtTime(1, now, 0.24);
  }

  /** RMS near the current syllable, slightly ahead for jaw anticipation. */
  mouth(who: string): number {
    const a = this.current;
    if (!a || a.speaker !== speaker(who) || !a.source.buffer) return 0;
    const b = a.source.buffer, pcm = b.getChannelData(0);
    const t = a.source.context.currentTime - a.start;
    const start = Math.max(0, Math.floor((t - 0.025) * b.sampleRate));
    const end = Math.min(pcm.length, Math.floor((t + 0.055) * b.sampleRate));
    let energy = 0;
    for (let i = start; i < end; i += 4) energy += pcm[i] * pcm[i];
    const rms = Math.sqrt(energy / Math.max(1, (end - start) / 4));
    return Math.max(0, Math.min(1, Math.log10(1 + 40 * rms) - 0.05));
  }
}

export const speech = new Speech();
