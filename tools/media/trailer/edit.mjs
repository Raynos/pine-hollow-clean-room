// The trailer's edit, read from trailer/cuts.json, with everything the tools
// work out from it: which shots and cards to record, the second each cut
// falls on, where the title card starts, and the file names. shoot.mjs and
// trailer/make.mjs use it, so no cut time is ever written down twice.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * The edit `id` of cuts.json in `here` (tools/media/trailer), or its only
 * edit when no id is given.
 *   takes       what to record, in order, once each: shot names, then cards
 *   shots, cards  the two halves of takes
 *   cuts        seconds of every cut, the card's included, as cut.mjs lands them
 *   card, cardFrame  where the title card starts, in seconds and in frames
 *   cardFrames  how many frames of the card the edit shows
 *   secs        the length
 *   file        the name of its files: <file>.mp4, -poster.jpg, -web.mp4, -loop.mp4
 *   design      its sound-design file, in `here`
 */
export function loadEdit(here, id) {
  const cuts = JSON.parse(readFileSync(join(here, 'cuts.json'), 'utf8'));
  const ids = Object.keys(cuts.edits || {});
  if (id === undefined) {
    if (ids.length !== 1) throw new Error(`cuts.json holds ${ids.length} edits (${ids.join(', ')}): name one, or delete the others`);
    id = ids[0];
  }
  const e = cuts.edits[id];
  if (!e) throw new Error(`no edit ${id} in cuts.json (${ids.join(', ')})`);
  const fps = cuts.fps || 30, perBeat = (fps * 60) / (e.bpm || cuts.bpm), total = Math.round(e.beats * perBeat);
  // a card's frames folder: card, or card-<variant> (cuts.cardPrefix when a room spells it another way)
  const cardName = (c) => (c === true ? 'card' : (cuts.cardPrefix ?? 'card-') + c);
  const shots = [], cards = [], starts = [];
  // the same rounding as cut.mjs: on the beat grid with `grid`, else shot by shot
  let frame = 0, at = 0, cardFrame = -1, cardFrames = 0;
  for (const s of e.shots) {
    const n = s.beats === 'rest' ? total - frame
      : e.grid ? Math.round((at + s.beats) * perBeat) - Math.round(at * perBeat) : Math.round(s.beats * perBeat);
    starts.push(frame);
    if (s.card) { cards.push(cardName(s.card)); cardFrame = frame; cardFrames = Math.max(cardFrames, n + (s.in || 0)); } else if (s.shot) shots.push(s.shot);
    frame += n;
    if (s.beats !== 'rest') at += s.beats;
  }
  if (frame !== total) throw new Error(`${id}: its shots fill ${frame} frames, want ${total}`);
  if (!e.shots.at(-1).card) throw new Error(`${id}: the last shot must be the title card`);
  const uniq = (a) => [...new Set(a)], sec = (f) => +(f / fps).toFixed(3);
  return {
    id, edit: e, fps, total, secs: total / fps,
    shots: uniq(shots), cards: uniq(cards), takes: uniq([...shots, ...cards]),
    cuts: starts.slice(1).map(sec), card: sec(cardFrame), cardFrame, cardFrames,
    file: e.file || `${cuts.name || 'trailer'}-${id}s`, design: join(here, e.design || 'design-30.json'),
  };
}
