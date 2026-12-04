// What the lodge's hunters say on the horn-talk (./chat.ts). Plain words, in their own voices; they
// are people of the forest, never players online. {what} {where} {dir} {name} are filled in.

/** a sighting of a camp: {what} the animals, {where} the place, {dir} which way from the player */
export const SIGHT = [
  '{what} at {where}, {dir} of you.',
  'Saw {what} round {where}. {dir} of you, if you want them.',
  '{what} out by {where}. Mind yourself if you go {dir}.',
  'Tracks and {what} at {where}, off to the {dir}.',
];
/** asking for help at a happening: {where} */
export const HELP = [
  'Horn at {where}! I am going. Bring your gun.',
  'They are on {where}. We could use you there.',
  'Heading for {where}. Come if you can.',
];
/** a hunter answers the player's "On my way" */
export const GLAD = ['Good. We will hold till you are there.', 'Glad to hear it. Hurry, though.', 'Right. Look for the smoke.'];
/** a hunter answers "Can't now" */
export const BUSY = ['Understood. We will manage.', 'Fair enough. We will do what we can.'];
/** a hunter answers "Mark it" */
export const MARKED = ['Marked it on your map.', 'There, on your map.', 'Put a mark where I saw them.'];
/** a hunter answers "Need a hand here" */
export const COMING = ['On my way to you.', 'Coming. Hold on.', 'I will be there soon. Keep your head down.'];
/** nobody is free to come */
export const NOBODY = ['Nobody near enough, sorry. You are on your own for now.'];
/** a hunter answers "Seen anything?" with nothing to tell */
export const QUIET = ['Quiet out here. Nothing moving.', 'Nothing to tell. Birds and wind.'];
/** after being helped up */
export const THANKS = ['Thank you for the hand back there.', 'I owe you one. Remember that.', 'Kind of you. I will not forget it.'];
/** a happening won, and lost */
export const WON = ['That is the lot. Good shooting.', 'All down. Thanks for coming.', 'Well done. That was close.'];
export const LOST = ['They broke through. We will win it back.', 'Lost that one. We will try again.'];

/** The player's quick replies. */
export const REPLY = {
  mark: 'Mark it',
  thanks: 'Thanks',
  coming: 'On my way',
  busy: "Can't now",
  hand: 'Need a hand here',
  seen: 'Seen anything?',
} as const;
export type ReplyId = keyof typeof REPLY;

/** Plural names for what a camp holds, by archetype. */
export const PLURAL: Record<string, string> = {
  wolf: 'Wolves', boar: 'Boars', stag: 'Stags', bear: 'Bears', spider: 'Spiders', bat: 'Bats', hound: 'Hounds',
  bandit: 'Ashcloaks', construct: 'Constructs', automaton: 'Automatons', wisp: 'Wisps', treant: 'Walking trees', stalker: 'Stalkers',
};

/** Fill {keys} in a line. */
export function fill(t: string, v: Record<string, string>): string {
  return t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
}
/** Capitalise the first letter (a direction at the start of a line). */
export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
