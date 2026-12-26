// Unified input: keyboard + mouse (pointer lock), gamepad (standard mapping) and touch.
//
// Touch: this module owns the two non-button gestures on the game canvas — the floating move
// stick (touch that starts in the move zone) and look-drag (any other canvas touch). On-screen
// buttons belong to the HUD, which reports them through `setButton()` and forwards
// drag-to-aim deltas through `addLook()`. Pointers whose target isn't the canvas are ignored.
//
// Frame contract: read state any time during the frame (the first read polls the gamepad and
// advances timers), call `consumeLook()` once, and `endFrame()` at the very end.
//
// Look output (`consumeLook`) is in radians, ready to add: `yaw += x; pitch += y` where yaw uses
// the three.js convention (forward = (-sin yaw, 0, -cos yaw), positive = turn left) and
// positive pitch looks up. Moving the mouse/finger right therefore gives a negative x.
import { clamp } from './noise';

export type Button = 'fire' | 'aim' | 'jump' | 'sprint' | 'crouch' | 'interact' | 'reload' | 'holster'
  | 'weaponNext' | 'weaponPrev' | 'slot1' | 'slot2' | 'slot3' | 'slot4' | 'dodge' | 'map' | 'inventory'
  | 'mount' | 'gait' | 'quests' | 'menu' | 'skill1' | 'skill2';

const BUTTONS: readonly Button[] = ['fire', 'aim', 'jump', 'sprint', 'crouch', 'interact', 'reload', 'holster',
  'weaponNext', 'weaponPrev', 'slot1', 'slot2', 'slot3', 'slot4', 'dodge', 'map', 'inventory', 'quests', 'menu',
  'skill1', 'skill2', 'mount', 'gait'];
const IDX = {} as Record<Button, number>;
BUTTONS.forEach((b, i) => { IDX[b] = i; });
/** Buttons that still work while `uiMode` is on (so menus can be closed). */
const UI_PASS = new Set<Button>(['menu', 'map', 'inventory', 'quests']);

// Sources that can hold a button down (bitmask per button).
const SRC_KEY = 1, SRC_MOUSE = 2, SRC_HUD = 4, SRC_PAD = 8;

/** Keyboard map (KeyboardEvent.code). Z/V for skills are additions (spec gave no keys). */
export const KEY_MAP: Record<string, Button> = {
  Space: 'jump', ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyC: 'crouch', ControlLeft: 'crouch',
  ControlRight: 'crouch', KeyE: 'interact', KeyF: 'interact', KeyR: 'reload', KeyQ: 'holster', KeyX: 'dodge',
  Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3', Digit4: 'slot4', KeyM: 'map', KeyI: 'inventory',
  KeyB: 'inventory', KeyJ: 'quests', KeyL: 'quests', Escape: 'menu', AltLeft: 'dodge', AltRight: 'dodge',
  KeyH: 'mount', KeyG: 'gait', KeyZ: 'skill1', KeyV: 'skill2',
};
const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0],
  ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
};

/**
 * Gamepad (standard mapping) button index → Button. Triggers (6, 7) are analog with
 * hysteresis; L3 (10) latches sprint until the left stick is released. Editable at runtime.
 */
export const PAD_MAP: (Button | null)[] = [
  'jump',       // 0 A / Cross
  'dodge',      // 1 B / Circle
  'reload',     // 2 X / Square
  'interact',   // 3 Y / Triangle
  'skill1',     // 4 LB
  'skill2',     // 5 RB
  'aim',        // 6 LT (analog)
  'fire',       // 7 RT (analog)
  'map',        // 8 Back / Share
  'menu',       // 9 Start / Options
  'sprint',     // 10 L3 (latching)
  'crouch',     // 11 R3
  'inventory',  // 12 D-pad up
  'holster',    // 13 D-pad down
  'weaponPrev', // 14 D-pad left
  'weaponNext', // 15 D-pad right
  'quests',     // 16 Home / PS (often swallowed by the OS)
];

/** Base response constants (multiplied by the persisted per-device sensitivity). */
export const LOOK = {
  /** Mouse: radians per CSS px of movementX/Y at sensitivity 1. */
  mouseRadPerPx: 0.0022,
  /** Mouse events with a delta larger than this are dropped (Chrome pointer-lock spikes). */
  mouseSpikePx: 600,
  /** Gamepad right stick. */
  padDeadzone: 0.12,
  padExponent: 1.8,
  padYawRate: 3.4,    // rad/s at full deflection, sensitivity 1
  padPitchRate: 2.2,
  padAdsScale: 0.55,
  /** Holding the stick at the rim ramps turn speed up (AAA "outer zone" turn boost). */
  padRimThreshold: 0.96,
  padRimDelay: 0.18,
  padRimRamp: 0.35,
  padRimBoost: 1.7,
  moveDeadzone: 0.15,
};

/** Touch look response: out = delta * basePerPx * sens * (1 + accel * clamp(speed / refSpeed, 0, 1)). */
export interface TouchLookTuning {
  /** Radians per CSS px at sens 1, before acceleration. */
  basePerPx: number;
  /** Multiplier while `aim` is held vs. not. (lookScale from the game applies on top.) */
  hipSens: number;
  adsSens: number;
  /** Extra gain at/above refSpeed (0 = linear). */
  accel: number;
  /** Finger speed (px/ms) at which full acceleration applies. */
  refSpeed: number;
  /** Optional tiny 1-euro filter on finger positions (off by default: zero added lag). */
  filter: boolean;
  filterMinCutoff: number;
  filterBeta: number;
}

export interface Sensitivity { mouse: number; touch: number; gamepad: number; invertY: boolean }
/**
 * Desktop mouse / trackpad: 'toggle' (default) makes right click a switch for the sights and lets the
 * game treat held actions (a draw, a charge, automatic fire) as click-to-start, click-to-stop;
 * 'hold' is the classic hold-the-button. Touch and gamepads always hold.
 */
export type HoldMode = 'toggle' | 'hold';
const HOLD_KEY = 'ph.hold';

export const STICK = {
  radius: 56,
  deadzone: 8,
  sprintThreshold: 0.92,
  sprintArcDeg: 40,   // full width of the forward arc
  sprintHold: 0.35,
  sprintRelease: 0.6,
};

const STORAGE_KEY = 'ph.input';

/** Tiny 1-euro filter (Casiez et al.) for one scalar. */
class OneEuro {
  private x = 0; private dx = 0; private t = -1;
  constructor(public minCutoff: number, public beta: number, public dCutoff = 1) {}
  reset(): void { this.t = -1; }
  filter(v: number, tMs: number): number {
    if (this.t < 0) { this.t = tMs; this.x = v; this.dx = 0; return v; }
    const dt = Math.max((tMs - this.t) / 1000, 1e-4);
    this.t = tMs;
    const ad = alpha(dt, this.dCutoff);
    const d = (v - this.x) / dt;
    this.dx += ad * (d - this.dx);
    const a = alpha(dt, this.minCutoff + this.beta * Math.abs(this.dx));
    this.x += a * (v - this.x);
    return this.x;
  }
}
function alpha(dt: number, cutoff: number): number {
  const tau = 1 / (2 * Math.PI * cutoff);
  return 1 / (1 + tau / dt);
}

export interface Rect { x: number; y: number; w: number; h: number }

export class Input {
  /** Sticks: `x`/`y` are the knob offset in screen space (y down), normalized to the radius. */
  readonly stick = { active: false, originX: 0, originY: 0, x: 0, y: 0 };
  /** Sprint auto-latched by pushing the touch stick hard forward. Also reported by down('sprint'). */
  sprintLatched = false;
  /** Multiplier the game sets each frame (ADS zoom etc.); applied in consumeLook. */
  lookScale = 1;
  readonly sensitivity: Sensitivity;
  readonly touchLook: TouchLookTuning = {
    basePerPx: 0.0062, hipSens: 1, adsSens: 0.6, accel: 0.9, refSpeed: 1.6,
    filter: false, filterMinCutoff: 6, filterBeta: 0.02,
  };
  /** Fired once on the first user gesture that can unlock audio (key, click, touch end). */
  onAnyInput?: () => void;

  private readonly canvas: HTMLCanvasElement;
  private readonly abort = new AbortController();
  private _isTouch: boolean;
  /** Device that most recently activated a control, independent of viewport. */
  promptTouch = false;
  private _uiMode = false;
  private _locked = false;
  private lockWanted = false;   // re-grab pointer lock when uiMode ends (desktop)
  private expectUnlock = false; // we released the lock ourselves
  private anyFired = false;

  private readonly src = new Uint8Array(BUTTONS.length);
  private readonly pressedE = new Uint8Array(BUTTONS.length);
  private readonly releasedE = new Uint8Array(BUTTONS.length);
  private readonly keys = new Set<string>();
  private lastMenuPulse = -1e9;
  private _holdMode: HoldMode = 'toggle';
  // the sights' switch (toggle mode) and which mouse button is acting as the secondary one
  private aimLatched = false; private secButton = -1;
  // Control is crouch when tapped alone, and turns a click into a right click when held
  private ctrlDown = false; private ctrlUsed = false;

  private readonly moveOut = { x: 0, y: 0 };
  private readonly lookOut = { x: 0, y: 0 };
  private lookX = 0; private lookY = 0;

  // move stick
  private moveZone: Rect | null = null;
  private stickId = -1;
  private stickMx = 0; private stickMy = 0; // deadzone-remapped, y = forward
  private sprintTimer = 0;
  // look drag
  private lookId = -1;
  private lookLX = 0; private lookLY = 0; private lookLT = 0;
  private touchSpeed = 0;
  private lookFresh = false;
  private readonly fx: OneEuro; private readonly fy: OneEuro;
  private lastAddLookT = -1;
  // mouse wheel
  private wheelAcc = 0; private wheelT = 0; private wheelPulseT = 0;
  // gamepad
  private padCount = 0;
  private padMx = 0; private padMy = 0;
  private padRimT = 0;
  private padSprint = false;
  private readonly padTrig = [false, false];
  // frame
  private polled = false;
  private lastPoll = -1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this._isTouch = (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) ||
      (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    this.promptTouch = this._isTouch;
    if (typeof window !== 'undefined') {
      window.addEventListener('pointerdown', e => { this._isTouch ||= e.pointerType === 'touch'; this.promptTouch = this._isTouch; }, {capture:true,signal:this.abort.signal});
    }
    this.sensitivity = this.makeSensitivity();
    try { if (localStorage.getItem(HOLD_KEY) === 'hold') this._holdMode = 'hold'; } catch { /* storage unavailable */ }
    this.fx = new OneEuro(this.touchLook.filterMinCutoff, this.touchLook.filterBeta);
    this.fy = new OneEuro(this.touchLook.filterMinCutoff, this.touchLook.filterBeta);
    canvas.style.touchAction = 'none';
    this.listen();
  }

  // ------------------------------------------------------------------ public API

  /** True once any touch was seen (or a coarse primary pointer on load). */
  get isTouch(): boolean { return this._isTouch; }
  get pointerLocked(): boolean { return this._locked; }
  /** A gamepad is connected (its triggers always hold). */
  get padActive(): boolean { return this.padCount > 0; }
  /** Mouse / trackpad: toggle (default) or hold for the sights and held actions. Persisted. */
  get holdMode(): HoldMode { return this._holdMode; }
  set holdMode(m: HoldMode) {
    if (m === this._holdMode) return;
    this._holdMode = m; this.clearAim();
    try { localStorage.setItem(HOLD_KEY, m); } catch { /* private mode */ }
  }
  /** True when a click should start and the next click stop a held action (desktop mouse / trackpad). */
  get toggles(): boolean { return this._holdMode === 'toggle' && !this._isTouch && this.padCount === 0; }
  /** Lower the sights the mouse raised (holstering, death, a menu). */
  clearAim(): void { this.aimLatched = false; this.setSrc(IDX.aim, SRC_MOUSE, false); }

  /** Movement intent, -1..1 each, y = forward. Neutral in uiMode. (Shared object.) */
  get move(): { x: number; y: number } {
    this.ensurePolled();
    return this.moveOut;
  }

  /** lane R: a conversation: the hunter stands still and no action runs, but the view still turns (look and
   *  pointer lock stay). Buttons and movement read neutral; UI_PASS buttons still work. */
  still = false;
  // Spoken lines still allow free look. The first interactive response
  // needs a visible cursor, including a late lock from a closing panel.
  private replyOpen = false;
  private heldBeforeReply = false;
  set choosingReply(open: boolean) {
    if (this.replyOpen === open) return;
    this.replyOpen = open;
    if (open) {
      this.heldBeforeReply = this._locked;
      this.exitPointerLock();
    } else if (this.heldBeforeReply && !this._isTouch) {
      this.heldBeforeReply = false;
      this.requestPointerLock();
    }
  }
  /** A panel opened from the title returns to a cursor, not gameplay. */
  cancelMenuRelock(): void { this.lockWanted = false; }
  get uiMode(): boolean { return this._uiMode; }
  set uiMode(v: boolean) {
    if (v === this._uiMode) return;
    this._uiMode = v;
    if (v) {
      // Desktop: return to pointer lock when gameplay resumes (Esc may already have dropped it).
      this.lockWanted = !this._isTouch && 'requestPointerLock' in this.canvas;
      if (this._locked) this.exitPointerLock();
      this.endStick(); this.endLook();
      for (let i = 0; i < BUTTONS.length; i++) this.setSrc(i, SRC_MOUSE, false);
      this.aimLatched = false; this.secButton = -1;
      this.lookX = this.lookY = 0;
    } else if (this.lockWanted && !this._isTouch) {
      this.requestPointerLock(); // succeeds when called from a user gesture (e.g. "Resume")
    }
  }

  down(b: Button): boolean {
    this.ensurePolled();
    if ((this._uiMode || this.still) && !UI_PASS.has(b)) return false;
    const i = IDX[b];
    if (this.src[i] !== 0 || this.pressedE[i] !== 0) return true;
    return b === 'sprint' && (this.sprintLatched || this.padSprint);
  }
  pressed(b: Button): boolean {
    this.ensurePolled();
    if ((this._uiMode || this.still) && !UI_PASS.has(b)) return false;
    return this.pressedE[IDX[b]] !== 0;
  }
  get padInteractPressed(): boolean {
    return this.pressed('interact') && (this.src[IDX.interact] & SRC_PAD) !== 0;
  }
  released(b: Button): boolean {
    this.ensurePolled();
    if ((this._uiMode || this.still) && !UI_PASS.has(b)) return false;
    return this.releasedE[IDX[b]] !== 0;
  }

  /** HUD on-screen buttons. */
  setButton(b: Button, down: boolean): void {
    this.setSrc(IDX[b], SRC_HUD, down);
  }

  /** Look delta in CSS px from a HUD control (e.g. drag-to-aim fire button); touch curve applies. */
  addLook(dxPx: number, dyPx: number, dtMs?: number): void {
    if (this._uiMode) return;
    const now = performance.now();
    const gap = this.lastAddLookT < 0 ? Infinity : now - this.lastAddLookT;
    this.lastAddLookT = now;
    // A gap > 100 ms means a new drag: restart the speed estimate.
    this.touchLookDelta(dxPx, dyPx, clamp(dtMs ?? (gap > 100 ? 16 : gap), 1, 50), gap > 100);
  }

  /** Accumulated look in radians since the last call (already scaled). Shared object. */
  consumeLook(): { x: number; y: number } {
    this.ensurePolled();
    const o = this.lookOut;
    if (this._uiMode) { o.x = o.y = 0; }
    else { o.x = this.lookX * this.lookScale; o.y = this.lookY * this.lookScale; }
    this.lookX = this.lookY = 0;
    return o;
  }

  /** Rect in CSS px (viewport coords) where a touch starts the move stick; null = default. */
  setMoveZone(r: Rect | null): void { this.moveZone = r; }

  requestPointerLock(): void {
    if (this._uiMode || this.replyOpen || this._locked || !('requestPointerLock' in this.canvas)) return;
    try {
      const r: unknown = this.canvas.requestPointerLock();
      if (r instanceof Promise) r.catch(() => { /* needs a gesture / too soon after exit */ });
    } catch { /* unsupported */ }
  }
  exitPointerLock(): void {
    if (document.pointerLockElement === this.canvas) {
      this.expectUnlock = true;
      document.exitPointerLock();
    }
  }

  /** Optional explicit start-of-frame poll (otherwise the first read does it). */
  update(): void { this.ensurePolled(); }

  /** Clears edge states; call at the end of each frame. */
  endFrame(): void {
    this.pressedE.fill(0);
    this.releasedE.fill(0);
    this.polled = false;
  }

  /** Persist `sensitivity` now (it also auto-saves shortly after any change). */
  saveSettings(): void {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.sensitivity)); } catch { /* private mode */ }
  }

  /** Remove all listeners (HMR / teardown). */
  dispose(): void {
    this.abort.abort();
    this.releaseAll();
  }

  // ------------------------------------------------------------------ state helpers

  private setSrc(i: number, bit: number, on: boolean): void {
    const prev = this.src[i];
    const next = on ? prev | bit : prev & ~bit;
    if (prev === next) return;
    this.src[i] = next;
    if (prev === 0 && next !== 0) this.pressedE[i] = 1;
    else if (prev !== 0 && next === 0) this.releasedE[i] = 1;
  }

  /** One-frame press+release (wheel steps, synthesized Esc). */
  private pulse(b: Button): void {
    const i = IDX[b];
    this.pressedE[i] = 1;
    if (this.src[i] === 0) this.releasedE[i] = 1;
    if (b === 'menu') this.lastMenuPulse = performance.now();
  }

  private releaseAll(): void {
    this.keys.clear();
    for (let i = 0; i < BUTTONS.length; i++) {
      if (this.src[i] !== 0) { this.src[i] = 0; this.releasedE[i] = 1; }
    }
    this.aimLatched = false; this.secButton = -1; this.ctrlDown = false;
    this.endStick();
    this.endLook();
    this.padSprint = false;
    this.padTrig[0] = this.padTrig[1] = false;
    this.wheelAcc = 0;
  }

  private fireAny(): void {
    if (this.anyFired || !this.onAnyInput) return;
    this.anyFired = true;
    try { this.onAnyInput(); } catch (e) { console.error(e); }
  }

  private makeSensitivity(): Sensitivity {
    const store: Sensitivity = { mouse: 1, touch: 1, gamepad: 1, invertY: false };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const o = JSON.parse(raw) as Partial<Record<keyof Sensitivity, unknown>>;
        if (typeof o.mouse === 'number' && isFinite(o.mouse)) store.mouse = o.mouse;
        if (typeof o.touch === 'number' && isFinite(o.touch)) store.touch = o.touch;
        if (typeof o.gamepad === 'number' && isFinite(o.gamepad)) store.gamepad = o.gamepad;
        if (typeof o.invertY === 'boolean') store.invertY = o.invertY;
      }
    } catch { /* ignore corrupt / unavailable storage */ }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const save = () => {
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => { timer = undefined; this.saveSettings(); }, 250);
    };
    // Accessors so plain assignments (`input.sensitivity.touch = 1.2`) persist automatically.
    const s = {} as Sensitivity;
    const def = <K extends keyof Sensitivity>(k: K) => Object.defineProperty(s, k, {
      enumerable: true,
      get: () => store[k],
      set: (v: Sensitivity[K]) => { if (store[k] !== v) { store[k] = v; save(); } },
    });
    def('mouse'); def('touch'); def('gamepad'); def('invertY');
    return s;
  }

  // ------------------------------------------------------------------ per-frame poll

  private ensurePolled(): void {
    if (this.polled) return;
    this.polled = true;
    const now = performance.now();
    const dt = this.lastPoll < 0 ? 0 : clamp((now - this.lastPoll) / 1000, 0, 0.1);
    this.lastPoll = now;

    if (this.padCount > 0) this.pollGamepad(dt);

    // Touch sprint latch: stick held hard inside the forward arc.
    if (this.stick.active) {
      const m = Math.hypot(this.stickMx, this.stickMy);
      if (this.sprintLatched) {
        if (m < STICK.sprintRelease) { this.sprintLatched = false; this.sprintTimer = 0; }
      } else if (m > STICK.sprintThreshold && this.stickMy > 0
        && Math.abs(Math.atan2(this.stickMx, this.stickMy)) <= (STICK.sprintArcDeg * 0.5 * Math.PI) / 180) {
        this.sprintTimer += dt;
        if (this.sprintTimer > STICK.sprintHold) this.sprintLatched = true;
      } else {
        this.sprintTimer = 0;
      }
    }

    // Combine move sources.
    let x = 0, y = 0;
    if (!this._uiMode && !this.still) {
      let kx = 0, ky = 0;
      for (const code of this.keys) {
        const mv = MOVE_KEYS[code];
        if (mv) { kx += mv[0]; ky += mv[1]; }
      }
      const kl = Math.hypot(kx, ky);
      if (kl > 0) { kx /= kl; ky /= kl; }
      x = kx + this.stickMx + this.padMx;
      y = ky + this.stickMy + this.padMy;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
    }
    this.moveOut.x = x;
    this.moveOut.y = y;
  }

  private pollGamepad(dt: number): void {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : null;
    let gp: Gamepad | null = null;
    if (pads) for (const p of pads) { if (p && p.connected) { gp = p; break; } }
    if (!gp) { this.clearPad(); return; }
    const b = gp.buttons, ax = gp.axes;

    // Buttons
    for (let i = 0; i < PAD_MAP.length && i < b.length; i++) {
      const name = PAD_MAP[i];
      if (!name) continue;
      let on: boolean;
      if (i === 6 || i === 7) {
        const t = i - 6, v = b[i].value;
        on = this.padTrig[t] ? v > 0.25 : v > 0.35;
        this.padTrig[t] = on;
      } else {
        on = b[i].pressed;
      }
      if (i === 10) { // L3 latches sprint
        if (on && (this.src[IDX.sprint] & SRC_PAD) === 0) this.padSprint = !this.padSprint;
      }
      this.setSrc(IDX[name], SRC_PAD, on);
    }

    // Left stick → move (radial deadzone, rescaled)
    const lx = ax[0] ?? 0, ly = ax[1] ?? 0;
    const lm = Math.hypot(lx, ly);
    if (lm > LOOK.moveDeadzone) {
      const s = Math.min(1, (lm - LOOK.moveDeadzone) / (1 - LOOK.moveDeadzone)) / lm;
      this.padMx = lx * s; this.padMy = -ly * s;
    } else {
      this.padMx = this.padMy = 0;
    }
    if (this.padSprint && lm < 0.3) this.padSprint = false;

    // Right stick → look (radial deadzone + power curve + rim boost)
    if (this._uiMode) return;
    const rx = ax[2] ?? 0, ry = ax[3] ?? 0;
    const rm = Math.hypot(rx, ry);
    if (rm > LOOK.padDeadzone) {
      const n = Math.min(1, (rm - LOOK.padDeadzone) / (1 - LOOK.padDeadzone));
      const curved = Math.pow(n, LOOK.padExponent);
      if (rm >= LOOK.padRimThreshold) this.padRimT += dt; else this.padRimT = 0;
      const rimK = clamp((this.padRimT - LOOK.padRimDelay) / LOOK.padRimRamp, 0, 1);
      const boost = 1 + (LOOK.padRimBoost - 1) * rimK * Math.abs(rx / rm); // boost mostly yaw
      const k = curved / rm * this.sensitivity.gamepad * (this.src[IDX.aim] !== 0 ? LOOK.padAdsScale : 1);
      const inv = this.sensitivity.invertY ? -1 : 1;
      this.lookX -= rx * k * LOOK.padYawRate * boost * dt;
      this.lookY -= ry * k * LOOK.padPitchRate * inv * dt;
    } else {
      this.padRimT = 0;
    }
  }

  private clearPad(): void {
    for (let i = 0; i < BUTTONS.length; i++) this.setSrc(i, SRC_PAD, false);
    this.padMx = this.padMy = 0;
    this.padSprint = false;
    this.padTrig[0] = this.padTrig[1] = false;
  }

  // ------------------------------------------------------------------ touch gestures

  private inMoveZone(x: number, y: number): boolean {
    const r = this.moveZone;
    if (r) return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    const w = window.innerWidth, h = window.innerHeight;
    return x <= w * 0.45 && y >= h * 0.45;
  }

  private startStick(id: number, x: number, y: number): void {
    this.stickId = id;
    const s = this.stick;
    s.active = true; s.originX = x; s.originY = y; s.x = 0; s.y = 0;
    this.stickMx = this.stickMy = 0;
    this.sprintTimer = 0;
  }

  private updateStick(x: number, y: number): void {
    const s = this.stick;
    const dx = x - s.originX, dy = y - s.originY;
    const d = Math.hypot(dx, dy);
    const R = STICK.radius, dz = STICK.deadzone;
    const k = d > R ? R / d : 1;
    s.x = (dx * k) / R; s.y = (dy * k) / R;
    if (d <= dz) { this.stickMx = this.stickMy = 0; return; }
    const m = Math.min(1, (d - dz) / (R - dz));
    this.stickMx = (dx / d) * m;
    this.stickMy = (-dy / d) * m;
  }

  private endStick(): void {
    this.stickId = -1;
    const s = this.stick;
    s.active = false; s.x = 0; s.y = 0;
    this.stickMx = this.stickMy = 0;
    this.sprintLatched = false;
    this.sprintTimer = 0;
  }

  private startLook(id: number, x: number, y: number, t: number): void {
    this.lookId = id;
    this.fx.minCutoff = this.fy.minCutoff = this.touchLook.filterMinCutoff;
    this.fx.beta = this.fy.beta = this.touchLook.filterBeta;
    this.fx.reset(); this.fy.reset();
    if (this.touchLook.filter) { x = this.fx.filter(x, t); y = this.fy.filter(y, t); }
    this.lookLX = x; this.lookLY = y; this.lookLT = t;
    this.lookFresh = true;
  }

  private moveLook(x: number, y: number, t: number): void {
    if (this.touchLook.filter) { x = this.fx.filter(x, t); y = this.fy.filter(y, t); }
    const dx = x - this.lookLX, dy = y - this.lookLY;
    const dt = clamp(t - this.lookLT, 1, 50);
    this.lookLX = x; this.lookLY = y; this.lookLT = t;
    if (dx === 0 && dy === 0) return;
    this.touchLookDelta(dx, dy, dt, this.lookFresh);
    this.lookFresh = false;
  }

  private endLook(): void { this.lookId = -1; }

  /** Applies the touch response curve and accumulates radians. */
  private touchLookDelta(dx: number, dy: number, dtMs: number, fresh: boolean): void {
    if (dx === 0 && dy === 0) return;
    const tl = this.touchLook;
    const v = Math.hypot(dx, dy) / dtMs;
    // Light smoothing of the *gain's* speed estimate only (the delta itself is unfiltered).
    this.touchSpeed = fresh ? v : this.touchSpeed + (v - this.touchSpeed) * (1 - Math.exp(-dtMs / 24));
    const ads = this.src[IDX.aim] !== 0;
    const gain = tl.basePerPx * this.sensitivity.touch * (ads ? tl.adsSens : tl.hipSens)
      * (1 + tl.accel * clamp(this.touchSpeed / tl.refSpeed, 0, 1));
    this.lookX -= dx * gain;
    this.lookY -= dy * gain * (this.sensitivity.invertY ? -1 : 1);
  }

  private endTouchPointer(id: number): void {
    if (id === this.stickId) this.endStick();
    if (id === this.lookId) this.endLook();
  }

  // ------------------------------------------------------------------ DOM wiring

  private listen(): void {
    const c = this.canvas;
    const opt = { signal: this.abort.signal };
    const optNP = { signal: this.abort.signal, passive: false };
    const optCap = { signal: this.abort.signal, capture: true };

    // --- pointer events (touch / pen) on the canvas
    c.addEventListener('pointerdown', (e) => {
      if (e.target !== c || e.pointerType === 'mouse') return;
      if (e.pointerType === 'touch') this._isTouch = true;
      e.preventDefault();
      if (this._uiMode) return;
      try { c.setPointerCapture(e.pointerId); } catch { /* already gone */ }
      if (this.stickId < 0 && this.inMoveZone(e.clientX, e.clientY)) {
        this.startStick(e.pointerId, e.clientX, e.clientY);
      } else {
        // Latest look finger wins; an older one goes inert until lifted.
        this.startLook(e.pointerId, e.clientX, e.clientY, e.timeStamp);
      }
    }, optNP);
    c.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') return;
      if (e.pointerId === this.stickId) this.updateStick(e.clientX, e.clientY);
      else if (e.pointerId === this.lookId) this.moveLook(e.clientX, e.clientY, e.timeStamp);
    }, opt);
    const end = (e: PointerEvent) => { if (e.pointerType !== 'mouse') this.endTouchPointer(e.pointerId); };
    c.addEventListener('pointerup', end, opt);
    c.addEventListener('pointercancel', end, opt);
    c.addEventListener('lostpointercapture', end, opt);
    window.addEventListener('pointerup', end, opt);
    window.addEventListener('pointercancel', end, opt);
    // Belt and braces for iOS: when no finger is left on the screen, nothing may stay held.
    const touchEnd = (e: TouchEvent) => {
      if (e.touches.length === 0) {
        if (this.stickId >= 0) this.endStick();
        if (this.lookId >= 0) this.endLook();
        // HUD buttons are momentary: with no finger down none can legitimately be held.
        for (let i = 0; i < BUTTONS.length; i++) this.setSrc(i, SRC_HUD, false);
      }
    };
    window.addEventListener('touchend', touchEnd, opt);
    window.addEventListener('touchcancel', touchEnd, opt);
    // Stop iOS from turning canvas touches into scroll/zoom/selection/callouts.
    c.addEventListener('touchstart', (e) => { if (e.target === c) e.preventDefault(); }, optNP);
    c.addEventListener('gesturestart', (e) => e.preventDefault(), optNP);
    c.addEventListener('contextmenu', (e) => e.preventDefault(), opt);
    // a right click (two-finger click, ctrl+click) while playing never opens a menu, wherever it lands
    document.addEventListener('contextmenu', (e) => { if (this._locked || (this.ctrlDown && !this._uiMode)) e.preventDefault(); }, optCap);

    // --- audio-unlock gesture (pointerup/touchend/keydown/mousedown are activation events)
    const any = () => this.fireAny();
    window.addEventListener('pointerup', any, optCap);
    window.addEventListener('touchend', any, optCap);
    window.addEventListener('mousedown', any, optCap);
    window.addEventListener('keydown', any, optCap);

    // --- mouse
    c.addEventListener('mousedown', (e) => {
      if (e.defaultPrevented || this._uiMode || this.isSyntheticFromTouch(e)) return;
      if (!this._locked && 'requestPointerLock' in c) {
        // First click only grabs the pointer (no accidental shot).
        e.preventDefault();
        this.requestPointerLock();
        return;
      }
      // the secondary click: the right button, a two-finger trackpad click, or ctrl + click (macOS)
      if (e.ctrlKey) this.ctrlUsed = true;
      if (e.button === 2 || (e.button === 0 && e.ctrlKey)) {
        e.preventDefault();
        this.secButton = e.button;
        if (this._holdMode === 'toggle') { this.aimLatched = !this.aimLatched; this.setSrc(IDX.aim, SRC_MOUSE, this.aimLatched); }
        else this.setSrc(IDX.aim, SRC_MOUSE, true);
      } else if (e.button === 0) this.setSrc(IDX.fire, SRC_MOUSE, true);
    }, opt);
    window.addEventListener('mouseup', (e) => {
      if (e.button === this.secButton) {
        this.secButton = -1;
        if (this._holdMode !== 'toggle') this.setSrc(IDX.aim, SRC_MOUSE, false);
      } else if (e.button === 0) this.setSrc(IDX.fire, SRC_MOUSE, false);
    }, opt);
    document.addEventListener('mousemove', (e) => {
      if (!this._locked || this._uiMode) return;
      const dx = e.movementX, dy = e.movementY;
      if (Math.abs(dx) > LOOK.mouseSpikePx || Math.abs(dy) > LOOK.mouseSpikePx) return;
      const k = LOOK.mouseRadPerPx * this.sensitivity.mouse;
      this.lookX -= dx * k;
      this.lookY -= dy * k * (this.sensitivity.invertY ? -1 : 1);
    }, opt);
    // macOS trackpad pinch is ctrl+wheel, including over panels and the title.
    document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { ...optNP, capture: true });
    c.addEventListener('wheel', (e) => {
      if (this._uiMode) return;
      e.preventDefault();
      if (e.ctrlKey) return;
      const now = performance.now();
      if (now - this.wheelT > 250) this.wheelAcc = 0;
      this.wheelT = now;
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      this.wheelAcc += e.deltaY * scale;
      if (Math.abs(this.wheelAcc) >= 40 && now - this.wheelPulseT > 90) {
        this.pulse(this.wheelAcc > 0 ? 'weaponNext' : 'weaponPrev');
        this.wheelAcc = 0;
        this.wheelPulseT = now;
      }
    }, optNP);
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === this.canvas;
      if (locked === this._locked) return;
      this._locked = locked;
      if (locked && (this.replyOpen || this._uiMode)) {
        this.heldBeforeReply = this.replyOpen;
        this.exitPointerLock();
        return;
      }
      if (!locked) {
        this.setSrc(IDX.fire, SRC_MOUSE, false);
        this.clearAim(); this.secButton = -1;
        // Browser-initiated unlock (Esc, tab switch) while playing → open the menu.
        if (!this.expectUnlock && !this._uiMode && performance.now() - this.lastMenuPulse > 250) this.pulse('menu');
        this.expectUnlock = false;
      }
    }, opt);

    // --- keyboard
    window.addEventListener('keydown', (e) => {
      if (isTextTarget(e.target) || e.metaKey) return;
      const code = e.code;
      const b = KEY_MAP[code];
      if (!b && !MOVE_KEYS[code]) return;
      e.preventDefault();
      if (e.repeat) return;
      // Control crouches when tapped alone (on release); held for a ctrl+click it is a right click instead
      if (code === 'ControlLeft' || code === 'ControlRight') { this.ctrlDown = true; this.ctrlUsed = false; return; }
      this.keys.add(code);
      if (b === 'menu') {
        const now = performance.now();
        if (now - this.lastMenuPulse < 250) return; // already pulsed by the Esc-unlock
        this.lastMenuPulse = now; // and suppress the unlock pulse that may follow
      }
      if (b) this.setSrc(IDX[b], SRC_KEY, true);
    }, opt);
    window.addEventListener('keyup', (e) => {
      const code = e.code;
      const b = KEY_MAP[code];
      if (!b && !MOVE_KEYS[code]) return;
      if (!isTextTarget(e.target)) e.preventDefault(); // Alt-up would focus the menu bar on Windows
      if (code === 'ControlLeft' || code === 'ControlRight') {
        if (this.ctrlDown && !this.ctrlUsed && !this._uiMode) this.pulse('crouch');
        this.ctrlDown = false; return;
      }
      this.keys.delete(code);
      if (b) {
        let held = false;
        for (const k of this.keys) if (KEY_MAP[k] === b) { held = true; break; }
        this.setSrc(IDX[b], SRC_KEY, held);
      }
    }, opt);

    // --- focus loss: release everything
    window.addEventListener('blur', () => this.releaseAll(), opt);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); }, opt);

    // --- gamepads
    window.addEventListener('gamepadconnected', () => { this.padCount++; }, opt);
    window.addEventListener('gamepaddisconnected', () => {
      this.padCount = Math.max(0, this.padCount - 1);
      if (this.padCount === 0) this.clearPad();
    }, opt);
  }

  /** Compatibility mouse events synthesized from touches (we preventDefault, but be safe). */
  private isSyntheticFromTouch(e: MouseEvent): boolean {
    const caps = (e as MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } }).sourceCapabilities;
    return !!caps?.firesTouchEvents || (this._isTouch && this.lookId >= 0);
  }
}

function isTextTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  return t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT';
}
