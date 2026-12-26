// The hunters' horn-talk (lane F step 5): the lodge's hunters call sightings, ask for help at a
// happening and thank the player; the player answers with two or three quick replies and a hunter
// answers within ten seconds and acts on it (comes to help, marks a place on the map).
// Logic only: the panel is ./chatui.ts. Lines are data (./lines.ts).
import { CAMPS, ENEMIES, PLACE_NAMES } from '../data';
import type { EventBus } from '../events';
import type { Vec3 } from '../types';
import { locPos } from '../../world/locs';
import { bearing } from './herald';
import type { Hunter, HunterSim } from './hunters';
import { BUSY, COMING, GLAD, HELP, MARKED, NOBODY, PLURAL, QUIET, REPLY, SIGHT, THANKS, cap, fill, type ReplyId } from './lines';

export interface ChatMsg {
  n: number;
  /** a hunter's id, or '' for the player */
  from: string; name: string; text: string;
  /** quick replies the player may give to this one */
  replies: ReplyId[];
  /** where it is about, if anywhere (a sighting, a happening) */
  at?: Vec3; atName?: string;
  answered?: boolean;
  event?: string;
  until?: number;
}

/** A place a hunter marked for the player: shown on both maps for a while. */
export interface ChatMark { pos: Vec3; name: string; until: number }

const SIGHT_GAP: [number, number] = [70, 130];

export class Chat {
  readonly msgs: ChatMsg[] = [];
  readonly marks: ChatMark[] = [];
  /** bumps on every change, for the panel */
  version = 0;
  time = 0;
  private n = 0;
  private heraldId = '';
  private sightT = 25;
  private readonly told = new Map<string, number>();   // camp id -> when last called
  private readonly due: { at: number; run: () => void }[] = [];
  private readonly offs: (() => void)[] = [];
  private px = 0; private pz = 0;

  constructor(private readonly hs: HunterSim, private readonly bus: EventBus, private readonly rng: () => number = Math.random) {
    this.offs.push(
      bus.on('campAssist',({helpers})=>{
        const h=this.hunter(helpers[0].id);
        if(h)this.say(h,"We’re coming up on your flank. Keep your mark.",['thanks']);
      }),
      bus.on('happeningHerald', e => {
        this.heraldId = e.id;
        this.later(1 + this.rng() * 3, () => { if (this.heraldId === e.id) this.callHelp(e.id, e.pos); });
      }),
      bus.on('hunterHelped', (e) => this.later(2 + this.rng() * 2, () => { const h = this.hunter(e.id); if (h) this.say(h, this.pick(THANKS), []); })),
      bus.on('happeningEnd', e => {
        if (this.heraldId === e.id) this.heraldId = '';
        this.closeCalls(m => m.event === e.id);
      }),
      bus.on('realmChanged', () => { this.heraldId = ''; this.closeCalls(() => true); }),
    );
  }

  dispose(): void { for (const o of this.offs) o(); this.offs.length = 0; }

  get calls(): ChatMsg[] { return this.msgs.filter(m => m.from && !m.answered); }

  /** A working hunter can report their own route, without claiming a kill or
   * accepting a request for combat help on behalf of the roaming hunters. */
  witness(from: string, name: string, text: string, pin?: Vec3 & { name: string }): void {
    if (pin) this.mark(pin, pin.name);
    this.post({ from, name, text, replies: ['thanks'] });
  }

  private closeCalls(matches: (m: ChatMsg) => boolean): void {
    for (const m of this.msgs) if (m.from && !m.answered && matches(m)) {
      m.answered = true;
      this.version++;
    }
  }

  /** Replies always belong to the call displayed at the head of the queue. */
  get replies(): ReplyId[] {
    const first = this.msgs.find(m => m.from && !m.answered);
    if (first?.replies.length) return first.replies;
    return ['hand', 'seen'];
  }

  /** Per frame. `quiet`: the hunter is away from the forest floor (below, indoors, riding, at a boss); sightings wait. */
  update(dt: number, pos: Vec3, quiet = false): void {
    this.time += dt; this.px = pos.x; this.pz = pos.z;
    for (let i = this.due.length - 1; i >= 0; i--) if (this.due[i].at <= this.time) { const d = this.due[i]; this.due.splice(i, 1); d.run(); }
    for (let i = this.marks.length - 1; i >= 0; i--) if (this.marks[i].until <= this.time) { this.marks.splice(i, 1); this.version++; }
    this.closeCalls(m => quiet || this.time >= (m.until ?? Infinity) ||
      !!m.at && Math.hypot(pos.x - m.at.x, pos.z - m.at.z) > (m.event ? 220 : 320));
    if (quiet) return;
    if ((this.sightT -= dt) <= 0) { this.sightT = SIGHT_GAP[0] + this.rng() * (SIGHT_GAP[1] - SIGHT_GAP[0]); this.callSighting(); }
  }

  /** The player taps a quick reply. A hunter answers within ten seconds and acts on it. */
  reply(id: ReplyId): void {
    const first = this.msgs.find(m => m.from && !m.answered);
    if (first?.replies.length && !first.replies.includes(id)) return;
    const to = first;
    if (to) to.answered = true;
    this.post({ from: '', name: 'You', text: REPLY[id], replies: [] });
    const h = to ? this.hunter(to.from) : null;
    const wait = 2 + this.rng() * 6;
    switch (id) {
      case 'mark': this.later(wait, () => { if (h && to?.at) { this.mark(to.at, to.atName ?? ''); this.say(h, this.pick(MARKED), []); } }); break;
      case 'thanks': break;
      case 'coming': if (to?.event) this.bus.emit('hornAnswer', { id: to.event }); this.later(wait, () => { if (h) this.say(h, this.pick(GLAD), []); if (to?.at) this.mark(to.at, to.atName ?? ''); }); break;
      case 'busy': this.later(wait, () => { if (h) this.say(h, this.pick(BUSY), []); }); break;
      case 'hand': this.later(wait, () => this.comeHelp()); break;
      case 'seen': this.later(wait, () => { if (!this.callSighting(true)) { const q = this.nearest(); if (q) this.say(q, this.pick(QUIET), []); } }); break;
    }
  }

  // ---------------------------------------------------------------------------------------------
  private comeHelp(): void {
    // the nearest hunter on their feet and not at a happening comes to the player
    let best: Hunter | null = null, bd = 320;
    for (const h of this.hs.hunters) {
      if (h.leg.kind === 'down' || h.answering) continue;
      const d = Math.hypot(h.x - this.px, h.z - this.pz); if (d < bd) { bd = d; best = h; }
    }
    if (!best) { const q = this.nearest(); if (q) this.say(q, this.pick(NOBODY), []); return; }
    this.hs.sendTo(best, this.px, this.pz, 'hunt', true);
    this.say(best, this.pick(COMING), []);
  }

  private callHelp(id: string, pos: Vec3): void {
    const h = this.hs.hunters.find((q) => q.answering === id) ?? this.nearest();
    if (!h) return;
    const name = this.placeNear(pos);
    this.say(h, fill(this.pick(HELP), { where: name }), ['coming', 'busy'], pos, name, id);
  }

  /** A hunter out at a camp calls what is there. False if nobody has anything to tell. */
  private callSighting(asked = false): boolean {
    let best: { h: Hunter; camp: string; d: number } | null = null;
    for (const h of this.hs.hunters) {
      if (h.leg.kind !== 'hunt' || !h.leg.to.startsWith('camp:')) continue;
      const camp = h.leg.to.slice(5), d = Math.hypot(h.x - this.px, h.z - this.pz);
      if (d < 40 || d > 320) continue;   // not one the player is standing in, nor one across the forest
      if (!asked && (this.told.get(camp) ?? -1e9) > this.time - 300) continue;
      if (!best || d < best.d) best = { h, camp, d };
    }
    if (!best) return false;
    const c = CAMPS.find((q) => q.id === best!.camp), p = c && locPos(c.loc);
    if (!c || !p) return false;
    this.told.set(best.camp, this.time);
    const e = ENEMIES[c.enemies[0]?.def];
    const what = e ? PLURAL[e.archetype] ?? e.name + 's' : 'Something';
    const where = PLACE_NAMES[c.loc] ?? 'the woods';
    this.say(best.h, fill(this.pick(SIGHT), { what, where, dir: bearing(this.px, this.pz, p.x, p.z) }), ['mark', 'thanks'], p, where);
    return true;
  }

  private mark(at: Vec3, name: string): void {
    const m = this.marks.find((q) => q.pos.x === at.x && q.pos.z === at.z);
    if (m) m.until = this.time + 180; else this.marks.push({ pos: { x: at.x, y: at.y, z: at.z }, name, until: this.time + 180 });
    this.version++;
  }

  private say(h: Hunter, text: string, replies: ReplyId[], at?: Vec3, atName?: string, event?: string): void {
    // every sentence begins with a capital (a direction may lead one)
    const t = text.replace(/(^|[.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
    this.post({ from: h.def.id, name: h.def.name, text: cap(t), replies, at, atName, event });
    this.bus.emit('hunterCall', { id: h.def.id, text: t, pos: { x: h.x, y: 0, z: h.z } });
  }

  private post(m: Omit<ChatMsg, 'n'>): void {
    this.msgs.push({ ...m, n: ++this.n, until: this.time + (m.replies.length ? 45 : 10) });
    if (this.msgs.length > 30) this.msgs.splice(0, this.msgs.length - 30);
    this.version++;
  }

  private later(s: number, run: () => void): void { this.due.push({ at: this.time + s, run }); }
  private pick<T>(a: readonly T[]): T { return a[(this.rng() * a.length) | 0]; }
  private hunter(id: string): Hunter | undefined { return this.hs.hunters.find((q) => q.def.id === id); }
  private nearest(): Hunter | null {
    let best: Hunter | null = null, bd = Infinity;
    for (const h of this.hs.hunters) { if (h.leg.kind === 'down') continue; const d = Math.hypot(h.x - this.px, h.z - this.pz); if (d < bd) { bd = d; best = h; } }
    return best;
  }
  private placeNear(p: Vec3): string {
    let best = 'the woods', bd = 60;
    for (const id in PLACE_NAMES) { const q = locPos(id); if (!q) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = PLACE_NAMES[id]; } }
    return best;
  }
}
