// Tiny typed, synchronous event bus over GameEvents.
// Handler lists are copy-on-write: subscribing/unsubscribing allocates a new array, emitting never
// allocates, and a handler that unsubscribes (or subscribes) during emit does not disturb the loop.
import type { GameEvents } from './types';

export type EventKey = keyof GameEvents;
export type Handler<K extends EventKey> = (payload: GameEvents[K]) => void;
type AnyHandler = (payload: unknown) => void;

const EMPTY: readonly AnyHandler[] = [];

export class EventBus {
  private lists = new Map<EventKey, readonly AnyHandler[]>();

  on<K extends EventKey>(key: K, fn: Handler<K>): () => void {
    const h = fn as AnyHandler;
    this.lists.set(key, [...(this.lists.get(key) ?? EMPTY), h]);
    return () => this.off(key, h);
  }

  once<K extends EventKey>(key: K, fn: Handler<K>): () => void {
    const off = this.on(key, (p) => { off(); fn(p); });
    return off;
  }

  emit<K extends EventKey>(key: K, payload: GameEvents[K]): void {
    const list = this.lists.get(key);
    if (!list) return;
    for (let i = 0; i < list.length; i++) list[i](payload);
  }

  clear(): void { this.lists.clear(); }

  private off(key: EventKey, h: AnyHandler): void {
    const list = this.lists.get(key);
    if (!list) return;
    const i = list.indexOf(h);
    if (i < 0) return;
    const next = list.slice();
    next.splice(i, 1);
    if (next.length) this.lists.set(key, next); else this.lists.delete(key);
  }
}

/** The game-wide bus. Headless tools (selftest) create their own EventBus instead. */
export const bus = new EventBus();
