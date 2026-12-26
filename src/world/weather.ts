// A shower arrives under cloud. It stops raining in the open long before the
// pines finish shedding water. The soil below holds on to it longest.
const follow = (x: number, goal: number, t: number, seconds: number) =>
  x + (goal - x) * -Math.expm1(-t / seconds);

export class Weather {
  rain: number;
  cloud: number;
  needles: number;
  soil: number;
  private play = 0;
  private raining = false;
  private remaining: number;
  constructor(readonly steady = false, private readonly rng = Math.random) {
    this.remaining = 200 + rng()*140;
    this.rain = steady ? 1 : 0;
    this.cloud = steady ? 1 : .18;
    this.needles = steady ? 1 : .68;
    this.soil = steady ? 1 : .55;
  }
  get mist() {
    const dawn = Math.max(0, 1 - this.play/150)*.85;
    return Math.max(dawn, this.needles*.51)*(1 - this.rain);
  }
  get dripping() { return this.needles*(1 - this.rain); }
  advance(dt: number) {
    if (dt <= 0 || this.steady) return;
    this.play += dt;
    this.remaining -= dt;
    if (this.remaining <= 0) {
      this.raining = !this.raining;
      this.remaining += this.raining ? 80 + this.rng()*50 : 280 + this.rng()*260;
    }
    const pulse = .92 + .08*Math.cos(this.play*.22);
    this.cloud = follow(this.cloud, this.raining || this.remaining < 14 ? 1 : 0, dt, this.raining ? 6 : 17);
    this.rain = follow(this.rain, this.raining ? pulse : 0, dt, this.raining ? 8 : 4);
    this.needles = follow(this.needles, this.rain, dt, this.raining ? 5 : 41);
    this.soil = follow(this.soil, Math.min(1, this.rain*1.28), dt, this.raining ? 18 : 157);
  }
}
