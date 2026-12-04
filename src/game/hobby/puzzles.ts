// The puzzle state machines (lane V). Pure: no three.js, no game. A state is a small array of numbers
// that the save keeps as it is; `press` is the only move, made with E (or a tap on the prompt).
//   turn:  s[i] is the face piece i shows; a press turns it one face on.
//   order: s[0] is how many pieces are already set in the right order; s[1 + i] is 1 when piece i
//          is set. A right press sets it; a wrong one clears them all.
import type { PuzzleDef } from './data';

export interface PuzzleState { s: number[]; done: boolean; opened: boolean }
export type PressResult = 'turned' | 'set' | 'reset' | 'solved' | 'locked';

export function freshPuzzle(def: PuzzleDef): PuzzleState {
  // the stones and runes start a face or two off their answer, never on it
  if (def.kind === 'turn') return { s: def.pieces.map((_, i) => (def.target[i] + 1 + (i % 2)) % (def.faces?.length ?? 4)), done: false, opened: false };
  return { s: [0, ...def.pieces.map(() => 0)], done: false, opened: false };
}

export function solved(def: PuzzleDef, st: PuzzleState): boolean {
  if (def.kind === 'turn') return def.target.every((t, i) => st.s[i] === t);
  return st.s[0] >= def.target.length;
}

/** Use piece `i`. A solved puzzle stays as it is. */
export function press(def: PuzzleDef, st: PuzzleState, i: number): PressResult {
  if (st.done) return 'locked';
  if (i < 0 || i >= def.pieces.length) return 'locked';
  if (def.kind === 'turn') {
    st.s[i] = (st.s[i] + 1) % (def.faces?.length ?? 4);
  } else {
    if (st.s[1 + i]) return 'set';          // already set: nothing happens
    if (def.target[st.s[0]] === i) { st.s[0]++; st.s[1 + i] = 1; } else { st.s.fill(0); return 'reset'; }
  }
  if (solved(def, st)) { st.done = true; return 'solved'; }
  return def.kind === 'turn' ? 'turned' : 'set';
}

/** A saved state, checked against the def (a changed def or junk starts the puzzle afresh). */
export function parsePuzzle(def: PuzzleDef, raw: unknown): PuzzleState {
  const f = freshPuzzle(def);
  if (!raw || typeof raw !== 'object') return f;
  const r = raw as { s?: unknown; done?: unknown; opened?: unknown };
  const s = Array.isArray(r.s) && r.s.length === f.s.length && r.s.every((v) => Number.isInteger(v) && v >= 0) ? (r.s as number[]).slice() : f.s;
  const st: PuzzleState = { s, done: r.done === true, opened: r.opened === true && r.done === true };
  if (def.kind === 'turn') { const n = def.faces?.length ?? 4; st.s = st.s.map((v) => v % n); }
  if (def.kind === 'order') {
    // The counter identifies the completed prefix. Reconstruct the lights so
    // an inconsistent old row cannot leave the next piece permanently lit.
    const count = st.done ? def.target.length : Math.min(st.s[0],def.target.length-1);
    st.s = [count,...def.pieces.map(() => 0)];
    for (const piece of def.target.slice(0,count)) st.s[1+piece] = 1;
  } else if (st.done) st.s = def.target.slice();
  return st;
}

/** What the hunter sees on a piece: its name, and for a turning piece the way it faces. */
export function pieceLabel(def: PuzzleDef, st: PuzzleState, i: number): string {
  if (def.kind === 'turn') return `${def.pieces[i]}: faces ${def.faces?.[st.s[i]] ?? '?'}`;
  return `${def.pieces[i]}${st.s[1 + i] ? (def.prop === 'lantern' ? ' (lit)' : ' (open)') : ''}`;
}
