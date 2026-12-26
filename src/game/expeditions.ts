// Persistent field work. The board, journal, lodge wall and world view all read the same run.
// No date, random spawn, unused cache or living boss is needed to take either trail again.
import type { Vec3 } from './types';
import type { Game } from './game';
import { ITEMS } from './data/items';

export const CAREERS = ['tracker', 'guide', 'keeper'] as const;
export type Career = typeof CAREERS[number];
type Variant = 0 | 1;
export interface Trail {
  name: string;
  stops: readonly [string, string, string, ...string[]];
}
interface Posting {
  career: string; title: string; pitch: string; mastery: string; prize: string; supply: string;
  reading: string;
  benefit: string; result: string; trails: [Trail, Trail];
  credits: (g: Game) => [string, boolean][];
}
export const POSTINGS: Record<Career, Posting> = {
  tracker: {
    reading: 'Judge Snowtip’s distance',
    career: 'Tracker', title: 'White as a Birch', prize: 'Ivory tine', supply: 'm_raw_amber',
    pitch: 'Old Snowtip sheds a white antler every winter. Read two signs. Watch him from cover until he turns.',
    mastery: 'Never fire or crowd him.', benefit: 'Quiet tack • riding below a sprint draws as little notice as crouching.',
    result: 'Snowtip leaves a tine in the moss. His trail stays off Aldo’s bounty board.',
    trails: [
      { name: 'Birch Run', stops: ['track_s', 'blind', 'track_e'] },
      { name: 'West bank', stops: ['pond_n', 'old_bridge', 'track_w'] },
    ],
    credits: g => [
      ['Find Jory at the Empty Blind', g.quests.isDone('sq_jory')],
      ['Read what the Stones hear', g.quests.isDone('sq_stones')],
      ['Spot three trophy beasts', g.home.seen.size >= 3],
      ['Open three trailside finds', g.finds.size >= 3],
      ['Earn The First Trophy', g.home.deeds.has('trophy_1')],
    ],
  },
  guide: {
    reading: 'Track the last lamp’s distance',
    career: 'Guide', title: 'Two Lamps Short', prize: 'Twin lanterns', supply: 'tonic_moonwell',
    pitch: 'Nell and Penn missed the bell below. Bring both through Market Hall and the stone gate to daylight.',
    mastery: 'Keep both within 15 m on foot.', benefit: 'Repair the Alder Canoe and Fire-Line zipline early. A rescued crew keeps a faster pace.',
    result: 'Nell and Penn ring the all-clear. Two lamps burn again at the gate.',
    trails: [
      { name: 'Station', stops: ['cartstation', 'market', 'gatehall', 'gate'] },
      { name: 'North Drift', stops: ['north_drift', 'market', 'gatehall', 'gate'] },
    ],
    credits: g => [
      ['Mend the mill wheel', g.quests.isDone('sq_wheel')],
      ['Finish Runaway Rails', g.quests.isDone('sq_switches')],
      ['Take the canoe or the zipline', g.quests.isDone('sq_canoe') || g.quests.isDone('sq_zipline')],
      ['Find three sights or hidden paths', g.sights.size >= 3],
      ['Earn 5 Kilometres on Foot', g.home.deeds.has('walk_5000')],
    ],
  },
  keeper: {
    reading: 'Time the next green pulse',
    career: 'Keeper', title: 'The Roots Drink First', prize: 'Amber bloom', supply: 'm_heart_resin',
    pitch: 'Water has reached the roots under Brakkenhold. Wake each bud on its green pulse. A new stand grows behind you.',
    mastery: 'Catch every pulse first try.', benefit: 'Study living amber • harvest one extra resin from pine and amber nodes when it fits.',
    result: 'The last root takes. A stand of gold-leaf shoots marks each restored spring.',
    trails: [
      { name: 'Glimmer', stops: ['north_drift', 'glimmer_drift', 'shard_gallery', 'glimmer'] },
      { name: 'Undertarn', stops: ['foundry', 'forge_west', 'tarn_approach', 'undertarn'] },
    ],
    credits: g => [
      ['Recover Amber in the Dam', g.quests.isDone('sq_dam')],
      ['Light the lanterns of the Undertarn', g.quests.isDone('sq_lanterns')],
      ['Finish Fledglings or The Unsung Leaves', g.quests.isDone('sq_aerie') || g.quests.isDone('sq_songleaf')],
      ['Recover five lore pages', g.collected.size >= 5],
      ['Earn Riddle-Breaker or Forager', g.home.deeds.has('puzzles') || g.home.deeds.has('harvest_100')],
    ],
  },
};
export const TRAINING = 3;
export const PURSE = 180, BONUS = 90;
interface Run { id: Career; variant: Variant; step: number; clean: boolean; }
interface History { runs: number; trails: number; master: number; }
const empty = (): History => ({ runs: 0, trails: 0, master: 0 });
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const valid = (s: unknown): s is Career => CAREERS.some(c => c === s);
const count = (v: unknown) => Number.isSafeInteger(v) && (v as number) > 0 ? v as number : 0;

export class Expeditions {
  /** Correct the last few metres to a dry bank or a clear floor. Not persisted. */
  nearSite?: Vec3;
  siteDistance?: number;
  private active: Run | null = null;
  readonly history: Record<Career, History> = { tracker: empty(), guide: empty(), keeper: empty() };
  badges = 0;
  private nextRead = 0;
  private clock = 0;
  private focus = 0;
  private gap = 0;
  constructor(private readonly game: Game) {}
  get run(): Readonly<Run> | null { return this.active; }
  get posting(): Posting | null { return this.active && POSTINGS[this.active.id]; }
  get trail(): Trail | null { return this.active && this.posting!.trails[this.active.variant]; }
  get marker(): string | null { return this.active && this.trail!.stops[this.active.step]; }
  get minePass(): boolean { return this.active?.id === 'guide' || this.active?.id === 'keeper'; }
  get stalking(): boolean { return this.active?.id === 'tracker' && this.active.step === 2; }
  private get cycle(): number { return 3.6 - (this.active?.step ?? 0) * 0.32; }
  get pulse(): number { return (this.clock / this.cycle) % 1; }
  get green(): boolean { return this.pulse >= 0.5; }
  get greenWindow(): number { return this.cycle / 2; }
  /** The prompt and the bud sample the same frame. The quest tracker refreshes only five times a second. */
  get springAction(): string {
    if (!this.history.keeper.master) return this.green ? 'Wake the root • Green' : 'Wait for green';
    const left = ((this.green ? 1 : .5) - this.pulse) * this.cycle;
    return (this.green ? 'Wake the root • ' : 'Green in ') + (Math.ceil(left * 10) / 10).toFixed(1) + ' s';
  }
  get watching(): number { return this.focus / 2.5; }
  get partyReady(): boolean { return this.gap <= 5; }
  get lastLamp(): number | undefined { return Number.isFinite(this.gap) ? this.gap : undefined; }

  credits(id: Career): [string, boolean][] {
    return [...POSTINGS[id].credits(this.game), ['Complete ' + POSTINGS[id].title, this.history[id].runs > 0]];
  }
  trained(id: Career): boolean { return !!(this.badges & (1 << CAREERS.indexOf(id))); }
  get wall(): number {
    let mask = this.badges;
    CAREERS.forEach((c, i) => { if (this.history[c].runs) mask |= 1 << (i + 3); if (this.history[c].master) mask |= 1 << (i + 6); });
    return mask;
  }
  /** Recompute from existing milestones, including saves written before careers. No retroactive currency. */
  read(silent = false): void {
    const old = this.badges;
    this.badges = 0;
    CAREERS.forEach((c, i) => {
      if (this.credits(c).filter(([, ok]) => ok).length < TRAINING) return;
      this.badges |= 1 << i;
      if (!silent && !(old & (1 << i))) this.toast(POSTINGS[c].career + ' pin earned. See Careers in the journal.');
    });
  }
  tick(dt: number): void {
    if ((this.nextRead -= dt) <= 0) { this.nextRead = 1; this.read(); }
    if (this.active && !this.game.player.dead) this.clock += dt;
  }
  start(id: string, variant: number): boolean {
    if (this.active || !valid(id) || (variant !== 0 && variant !== 1) || this.game.player.level < 15 || this.game.player.dead) return false;
    this.set({ id, variant, step: 0, clean: true });
    this.toast(POSTINGS[id].title + ' • ' + this.trail!.name);
    this.game.touch();
    return true;
  }
  cancel(): void { this.set(null); this.game.touch(); }
  private set(run: Run | null): void {
    this.active = run;
    this.nearSite = undefined;
    this.siteDistance = undefined;
    this.clock = this.focus = 0;
    this.gap = run?.id === 'guide' && run.step > 0 ? Infinity : 0;
  }
  private toast(text: string): void { this.game.bus.emit('toast', { text, kind: 'good' }); }
  private miss(text: string): void {
    if (!this.active?.clean) return;
    this.active.clean = false;
    this.game.bus.emit('toast', { text: text + ' • Continue for the base reward.', kind: 'warn' });
    this.game.touch();
  }
  fell(): void { this.focus = 0; this.miss('Mastery lost on the fall'); }
  /** A ride resets the crew at its destination. Crossing a doorway on foot is still legal. */
  boardedRide(): void {
    if (this.active?.id === 'guide' && this.active.step) this.miss('The crew travels on foot');
  }
  /** Continuous sight, actual line of sight and distance are supplied by the camera. */
  watch(dt: number, fired: boolean, close: boolean, stillInView: boolean): void {
    if (this.active?.id !== 'tracker' || this.game.player.dead) return;
    if (fired || close) this.miss(fired ? 'A shot broke the silence' : 'Snowtip caught your scent');
    if (!this.stalking) return;
    this.focus = !fired && !close && stillInView ? this.focus + dt : 0;
    if (this.focus >= 2.5) this.advance();
  }
  follow(gap: number, mounted: boolean): void {
    if (this.active?.id !== 'guide' || !this.active.step) return;
    this.gap = gap;
    if (mounted || gap > 15) this.miss(mounted ? 'The crew travels on foot' : 'The crew fell behind');
  }
  /** HomeView exposes a prompt only inside the correct site's reach. */
  use(site: string): boolean {
    const r = this.active;
    if (!r || this.game.player.dead || site !== this.marker || this.stalking || !this.partyReady) return false;
    if (r.id === 'keeper' && !this.green) {
      this.miss('The bud was still shut');
      return false;
    }
    this.advance();
    return true;
  }
  private advance(): void {
    const run = this.active!, p = POSTINGS[run.id], s = this.trail!.stops;
    if (run.step + 1 < s.length) {
      const lines = {
        tracker: ['Split hoof, deep heel. He was carrying both antlers here.', 'Fresh velvet on the bark. Look for white against the trunks.'],
        guide: ['Nell • “Show us the way. Penn has a bad knee.”', 'Penn • “One more stair. I can smell the rain.”', 'Nell • “Through the gate. We’re right behind you.”'],
        keeper: ['The first root drinks. Follow the seep.', 'Sap climbs the second stem. The pulse quickens.', 'One last spring. Listen to the roots.'],
      };
      this.toast(lines[run.id][run.step]);
      this.set({ ...run, step: run.step + 1 });
    } else {
      const h = this.history[run.id];
      h.runs++;
      h.trails |= 1 << run.variant;
      if (run.clean) h.master |= 1 << run.variant;
      this.set(null);
      const pay = PURSE + (run.clean ? BONUS : 0);
      const player = this.game.player;
      // A packed bag cannot strand the objective or silently consume its supply.
      const room = player.room(p.supply) > 0;
      const converted = room ? 0 : ITEMS[p.supply].value ?? 0;
      player.addCoins(pay + converted);
      if (room) player.give(p.supply);
      this.toast(p.result);
      this.toast((run.clean ? 'Mastery' : 'Expedition complete') + ' • ' + (pay + converted) + ' silver' + (room ? '' : ' (' + converted + ' for supplies)') + (h.runs === 1 ? ' • ' + p.prize + ' at the lodge' : ''));
      this.read();
    }
    this.game.touch();
  }
  toJSON() {
    return { run: this.active && { ...this.active }, history: Object.fromEntries(CAREERS.map(id => [id, { ...this.history[id] }])) };
  }
  fromJSON(raw: unknown): void {
    this.set(null);
    this.nextRead = 1;
    for (const id of CAREERS) {
      const v = object(raw) && object(raw.history) ? raw.history[id] : undefined;
      this.history[id] = empty();
      if (!object(v)) continue;
      const runs = count(v.runs), trails = count(v.trails) & 3;
      if (runs && trails) this.history[id] = { runs, trails, master: count(v.master) & trails };
    }
    const r = object(raw) ? raw.run : null;
    if (this.game.player.level >= 15 && object(r) && valid(r.id) && (r.variant === 0 || r.variant === 1)
      && typeof r.step === 'number' && Number.isInteger(r.step) && r.step >= 0 && r.step < POSTINGS[r.id].trails[r.variant].stops.length) {
      this.set({ id: r.id, variant: r.variant, step: r.step, clean: r.clean === true });
    }
    this.read(true);
  }
}
