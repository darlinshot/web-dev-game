/**
 * A small typed event emitter used by nodes and the scene tree.
 *
 * Kept dependency-free and framework-agnostic so gameplay code can
 * communicate without tight coupling.
 */
export class Signal<Args extends unknown[] = []> {
  private listeners: Array<(...args: Args) => void> = [];

  /** Register a listener. Returns a function that disconnects it. */
  connect(fn: (...args: Args) => void): () => void {
    this.listeners.push(fn);
    return () => this.disconnect(fn);
  }

  /** Remove a previously registered listener. No-op if not connected. */
  disconnect(fn: (...args: Args) => void): void {
    const idx = this.listeners.indexOf(fn);
    if (idx !== -1) this.listeners.splice(idx, 1);
  }

  /**
   * Emit to all current listeners.
   * Iterates over a snapshot so connect/disconnect during emission is safe.
   */
  emit(...args: Args): void {
    const snapshot = this.listeners.slice();
    for (const fn of snapshot) {
      fn(...args);
    }
  }

  /** Remove all listeners (used during disposal). */
  clear(): void {
    this.listeners.length = 0;
  }
}
