// The hobbies' marks for the full map (lane V): the benches, each realm's puzzle, and the hidden
// caches once sensed (within 40 m) or found. Filled by src/game/hobby/view.ts, drawn by the map
// pane in ./panels.ts. Plain stand-in glyphs for the lead to restyle.
export interface HobbyMark { id: string; kind: 'bench' | 'puzzle' | 'cache' | 'cache-found'; name: string; x: number; y: number; z: number }
export const HOBBY_MARKS: HobbyMark[] = [];

/** Draw one mark at canvas (x, y): a bench is an anvil-dark disc with a gold ring, a puzzle a
 *  hollow gold diamond, a sensed cache a gold '?', a found cache a small filled gold square. */
export function drawHobbyMark(ctx: CanvasRenderingContext2D, m: Pick<HobbyMark, 'kind'>, x: number, y: number, gold: string): void {
  ctx.save(); ctx.translate(x, y);
  ctx.lineWidth = 1.5; ctx.strokeStyle = gold; ctx.fillStyle = 'rgba(22,18,10,0.92)';
  if (m.kind === 'bench') { ctx.beginPath(); ctx.arc(0, 0, 4.6, 0, 6.283); ctx.fill(); ctx.stroke(); ctx.fillStyle = gold; ctx.fillRect(-2, -1, 4, 2); }
  else if (m.kind === 'puzzle') { ctx.rotate(Math.PI / 4); ctx.fillRect(-4.2, -4.2, 8.4, 8.4); ctx.strokeRect(-4.2, -4.2, 8.4, 8.4); ctx.rotate(-Math.PI / 4); ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(0, 0, 1.4, 0, 6.283); ctx.fill(); }
  else if (m.kind === 'cache') { ctx.font = '700 14px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(8,10,8,0.85)'; ctx.strokeText('?', 0, 0); ctx.fillStyle = gold; ctx.fillText('?', 0, 0); }
  else { ctx.fillStyle = gold; ctx.fillRect(-3, -3, 6, 6); ctx.strokeStyle = 'rgba(16,12,6,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(-3, -3, 6, 6); }
  ctx.restore();
}
