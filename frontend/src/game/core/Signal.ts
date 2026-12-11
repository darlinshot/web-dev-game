/** A callback registered on a {@link Signal}. */
export type SignalCallback<T extends unknown[] = []> = (...args: T) => void;

/**
 * A single listener registration.
 *
 * Connections are one-shot handles: once disconnected they can never be
 * reused, and calling {@link disconnect} again is a harmless no-op. The list
 * node deliberately keeps its forward link while disconnected so an in-flight
 * {@link Signal.fire} can still walk past it safely.
 */
export class Connection<T extends unknown[] = []> {
  private _connected = true;
  private _signal: Signal<T> | null;
  private _fn: SignalCallback<T> | null;

  /**
   * @internal Forward link in the signal's intrusive list.
   *
   * This is intentionally not cleared by {@link disconnect}. During dispatch,
   * a listener may remove itself (or a later listener) while `fire()` still
   * needs the original chain to keep iterating. `fire()` checks `connected`
   * before invoking each entry, so removed entries are skipped.
   */
  _next: Connection<T> | null = null;

  constructor(signal: Signal<T>, fn: SignalCallback<T>) {
    this._signal = signal;
    this._fn = fn;
  }

  /** Whether this connection will still receive future `fire()` calls. */
  get connected(): boolean {
    return this._connected;
  }

  /**
   * Remove this listener from its signal.
   *
   * Idempotent: disconnecting twice, or disconnecting a connection that was
   * already removed by `disconnectAll()`, is safe. The operation is identity
   * based, so two connections sharing the same callback are independent.
   */
  disconnect(): void {
    if (!this._connected) return;

    const signal = this._signal;
    this._deactivate();
    signal?._remove(this);
  }

  /** @internal Invoke the callback if the connection is still live. */
  _invoke(...args: T): void {
    if (!this._connected || !this._fn) return;
    this._fn(...args);
  }

  /**
   * @internal Mark this connection permanently dead without touching list
   * links. Used by both `disconnect()` (which then unlinks it) and
   * `disconnectAll()` (which walks the chain while clearing the head).
   */
  _deactivate(): void {
    if (!this._connected) return;
    this._connected = false;
    this._signal = null;
    this._fn = null;
  }
}

/**
 * Typed, dependency-free event emitter.
 *
 * Design follows the useful parts of GoodSignal:
 * - listeners live in an intrusive singly linked list;
 * - `connect()` prepends a connection and returns it;
 * - `disconnect()` unlinks a connection while leaving its forward link intact
 *   so an in-flight dispatch cannot be corrupted;
 * - `fire()` walks a local pointer and checks each connection's live state;
 * - `disconnectAll()` clears the head and permanently deactivates every
 *   current listener.
 *
 * Dispatch semantics are explicit:
 * - listeners already connected when `fire()` starts are visited in reverse
 *   registration order (newest first);
 * - a listener removed before its turn is skipped;
 * - listeners added during dispatch are not called by that dispatch, but are
 *   visible to a nested `fire()` (which starts from the current head);
 * - a listener removed and re-added during dispatch acts as a new listener;
 * - a listener that throws does not prevent the remaining listeners from
 *   running.
 *
 * Unlike GoodSignal, no coroutine/thread scheduling is involved: dispatch is
 * synchronous, matching the browser game's existing lifecycle hooks.
 */
export class Signal<T extends unknown[] = []> {
  private _head: Connection<T> | null = null;

  /**
   * Register a listener. Returns a connection that can be disconnected later.
   *
   * New connections are prepended, so they fire before older listeners on the
   * next dispatch, matching the existing project's signal behavior.
   */
  connect(fn: SignalCallback<T>): Connection<T> {
    if (typeof fn !== "function") {
      throw new TypeError("Signal.connect expects a function.");
    }

    const connection = new Connection(this, fn);
    connection._next = this._head;
    this._head = connection;
    return connection;
  }

  /**
   * Register a listener that disconnects itself before its first invocation.
   *
   * Disconnecting before calling the callback makes `once()` safe under nested
   * dispatch: a re-entrant `fire()` cannot invoke the same callback twice. If
   * the callback throws, the connection is still already gone.
   */
  once(fn: SignalCallback<T>): Connection<T> {
    if (typeof fn !== "function") {
      throw new TypeError("Signal.once expects a function.");
    }

    let connection: Connection<T>;
    const wrapper: SignalCallback<T> = (...args) => {
      connection.disconnect();
      fn(...args);
    };
    connection = this.connect(wrapper);
    return connection;
  }

  /**
   * Synchronously invoke all currently connected listeners.
   *
   * Errors from individual listeners are logged and isolated, preserving the
   * existing project behavior where one faulty listener cannot stop the rest.
   */
  fire(...args: T): void {
    let connection = this._head;

    while (connection) {
      // Capture the forward link before invoking: the callback may mutate the
      // list, including disconnecting itself or a later connection.
      const next = connection._next;

      if (connection.connected) {
        try {
          connection._invoke(...args);
        } catch (err) {
          console.error("Error firing signal listener:", err);
        }
      }

      connection = next;
    }
  }

  /**
   * Permanently deactivate and remove every current listener.
   *
   * Safe to call during dispatch: remaining entries are deactivated, so the
   * in-flight `fire()` skips them while still having a valid forward chain to
   * traverse. Connections added after this call belong to a new list.
   */
  disconnectAll(): void {
    let connection = this._head;
    this._head = null;

    while (connection) {
      const next = connection._next;
      connection._deactivate();
      connection = next;
    }
  }

  /**
   * Compatibility alias for {@link disconnectAll}.
   *
   * Signals remain reusable afterwards; this is not a terminal "destroyed"
   * state. Idempotent, unlike the old implementation which threw on a second
   * call.
   */
  destroy(): void {
    this.disconnectAll();
  }

  /** @internal Unlink a connection by identity. */
  _remove(connection: Connection<T>): void {
    let previous: Connection<T> | null = null;
    let current = this._head;

    while (current) {
      if (current === connection) {
        if (previous) {
          previous._next = current._next;
        } else {
          this._head = current._next;
        }
        return;
      }

      previous = current;
      current = current._next;
    }
  }
}
