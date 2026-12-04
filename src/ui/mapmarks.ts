// Map markers that make room for each other. Pure screen-space layout, no DOM, tested in node.
//  - cluster(): markers that would overlap at the current zoom gather into one with a count; the
//    weightiest stays on top and carries the group (after showcase's map panel `gather`).
//  - placeLabels(): each name tries under, over, right and left of its marker and takes the first
//    spot clear of other names, markers and the map's own buttons (then the corners, then a line further
//    out); a name with no room is dropped.

export interface Mark { id: string; x: number; y: number; r: number; pri: number; label?: string; /** never joins a group nor takes one in */ solo?: boolean }
export interface Cluster { x: number; y: number; r: number; n: number; lead: Mark; members: Mark[] }
/** A box by its centre and full size. */
export interface Box { x: number; y: number; w: number; h: number }

/** Gather overlapping markers. `gap` > 1 asks for a little air between neighbours. */
export function cluster(marks: readonly Mark[], gap = 1.1): Cluster[] {
  const order = [...marks].sort((a, b) => b.pri - a.pri);
  const out: Cluster[] = [];
  for (const m of order) {
    let host: Cluster | null = null;
    if (!m.solo) for (const c of out) {
      if (c.lead.solo) continue;
      const reach = (c.r + m.r) * gap;
      if ((c.x - m.x) ** 2 + (c.y - m.y) ** 2 < reach * reach) { host = c; break; }
    }
    if (host) { host.n++; host.members.push(m); }
    else out.push({ x: m.x, y: m.y, r: m.r, n: 1, lead: m, members: [m] });
  }
  return out;
}

export const overlaps = (a: Box, b: Box): boolean => Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.y - b.y) * 2 < a.h + b.h;

export interface LabelIn { id: string; x: number; y: number; /** marker radius */ r: number; w: number; h: number; pri: number }
/** Positions for the names that fit, by id. `blocked` already holds markers and buttons; `bounds` is the view. */
export function placeLabels(items: readonly LabelIn[], blocked: readonly Box[], bounds: { w: number; h: number; pad?: number }): Map<string, Box> {
  const pad = bounds.pad ?? 4;
  const taken: Box[] = [...blocked];
  const out = new Map<string, Box>();
  for (const it of [...items].sort((a, b) => b.pri - a.pri)) {
    const gap = 3;
    const dx = it.r + gap + it.w / 2, dy = it.r + gap + it.h / 2, ex = it.r * 0.7 + gap + it.w / 2, ey = it.r * 0.7 + gap + it.h / 2;
    const spots: [number, number][] = [
      [it.x, it.y + dy], [it.x, it.y - dy], [it.x + dx, it.y], [it.x - dx, it.y],
      [it.x + ex, it.y + ey], [it.x - ex, it.y + ey], [it.x + ex, it.y - ey], [it.x - ex, it.y - ey],
      [it.x, it.y + dy + it.h], [it.x, it.y - dy - it.h],
    ];
    for (const [x, y] of spots) {
      const b: Box = { x, y, w: it.w, h: it.h };
      if (x - it.w / 2 < pad || x + it.w / 2 > bounds.w - pad || y - it.h / 2 < pad || y + it.h / 2 > bounds.h - pad) continue;
      // a marker's own disc never blocks its name
      if (taken.some((t) => overlaps(t, b) && !(Math.abs(t.x - it.x) < 0.5 && Math.abs(t.y - it.y) < 0.5 && t.w <= it.r * 2 + 1))) continue;
      taken.push(b); out.set(it.id, b); break;
    }
  }
  return out;
}
