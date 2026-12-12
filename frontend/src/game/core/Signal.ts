/** A callback registered on a {@link Signal}. */
export type SignalCallback<T extends unknown[] = []> = (...args: T) => void

export class Connection<T extends unknown[] = []> {
    private _connected: boolean = true
    private signal: Signal<T> | undefined
    private fn: SignalCallback<T> | undefined
    public next: Connection<T> | undefined

    constructor({ signal, fn }: { signal: Signal<T>, fn: SignalCallback<T> }) {
        this.signal = signal
        this.fn = fn
    }

    /** Whether this connection will still receive future `fire()` calls. */
    get connected(): boolean {
        return this._connected
    }

    // A connection is killed and unrevivable.
    // If a connection is assigned to a variable somewhere, it must be set to nothing or go out of scope.
    disconnect(): void {
        if (!this._connected) return

        this._connected = false

        this.signal?.remove(this)

        this.signal = undefined
        this.fn = undefined
        this.next = undefined
    }

    // Invoke only while live; a connection removed during dispatch is skipped.
    fire(...args: T): void {
        if (!this._connected || !this.fn) return

        this.fn(...args)
    }
}

export class Signal<T extends unknown[] = []> {
    // Connections are stored newest-first in a linked list.
    private head: Connection<T> | undefined

    // New connections are prepended, so they fire before older listeners.
    connect(fn: SignalCallback<T>): Connection<T> {
        const conn = new Connection<T>({ signal: this, fn: fn })

        conn.next = this.head
        this.head = conn

        return conn
    }

    // Register a listener that disconnects itself before its first invocation.
    // Disconnecting first keeps `once()` safe under nested dispatch.
    once(fn: SignalCallback<T>): Connection<T> {
        let connection: Connection<T>
        const wrapper: SignalCallback<T> = (...args) => {
            connection.disconnect()
            fn(...args)
        }
        connection = this.connect(wrapper)
        return connection
    }

    // @internal Used by `Connection.disconnect()`; unlink by identity.
    remove(conn: Connection<T>): void {
        let current = this.head
        let previous: Connection<T> | undefined = undefined

        while (current) {
            if (current !== conn) {
                previous = current

                current = current.next

                continue
            }

            if (previous) {
                previous.next = current.next
            } else {
                this.head = current.next
            }

            break
        }
    }

    disconnectAll(): void {
        let conn = this.head
        while (conn) {
            const next = conn.next
            conn.disconnect()

            conn = next
        }
        this.head = undefined
    }

    fire(...args: T): void {
        // Snapshot the list so a listener can disconnect itself or another
        // listener without breaking dispatch. Removed entries are skipped by
        // `Connection.fire()`.
        let connections: Connection<T>[] = []

        let current = this.head
        while (current) {
            const next = current.next
            connections.push(current)
            current = next
        }

        for (const conn of connections) {
            try {
                conn.fire(...args)
            } catch (err) {
                console.error("Error firing event: ", err)
            }
        }
    }

    // Compatibility alias for `disconnectAll()`. Signals remain reusable.
    destroy(): void {
        this.disconnectAll()
    }
}
