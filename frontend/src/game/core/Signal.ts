export type SignalCallback<T extends unknown[] = []> = (...args: T) => void

export class Connection<T extends unknown[] = []> {
    private _connected: boolean = true
    private signal: Signal<T> | undefined
    private fn: SignalCallback<T> | undefined
    public next: Connection<T> | undefined
    public uses: number = -1

    constructor({ signal, fn, uses = -1 }: { signal: Signal<T>, fn: SignalCallback<T>, uses?: number }) {
        if (uses === 0 || uses < -1) {
            throw new Error(`Invalid uses value "${uses}". Uses must be -1 or a positive integer.`)
        }

        this.signal = signal
        this.fn = fn
        this.uses = uses
    }

    get connected(): boolean {
        return this._connected
    }

    // A connection is killed and unrevivable
    // If a connection is assigned to a variable somewhere, it must be set to nothing or go out of scope
    disconnect(): void {
        if (!this._connected) return

        this._connected = false

        this.signal?.remove(this)

        this.signal = undefined
        this.fn = undefined
        this.next = undefined
    }

    fire(...args: T): void {
        if (!this._connected || !this.fn) return

        if (this.uses > 0) {
            this.uses -= 1
            if (this.uses === 0) {
                const fn = this.fn
                this.disconnect()
                fn(...args)
                return
            }
        }

        this.fn(...args)
    }
}

export class Signal<T extends unknown[] = []> {
    // Only 1 connection is stored in this class at a time
    private head: Connection<T> | undefined
    private _destroyed: boolean = false

    // Return a Connection to be manually set out of scope 
    connect(fn: SignalCallback<T>, uses: number = -1): Connection<T> {
        if (this._destroyed === true) {
            const dead = new Connection<T>({ signal: this, fn: fn, uses: uses })
            dead.disconnect()
            return dead
        }

        const conn = new Connection<T>({ signal: this, fn: fn, uses: uses })

        if (this.head) {
            conn.next = this.head
            this.head = conn
        } else {
            this.head = conn
        }

        return conn
    }

    once(fn: SignalCallback<T>): Connection<T> {
        return this.connect(fn, 1)
    }

    remove(conn: Connection<T>): void {
        if (this._destroyed === true) return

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
        if (this._destroyed === true) return

        let conn = this.head
        while (conn) {
            const next = conn.next
            conn.disconnect()

            conn = next
        }
        this.head = undefined
    }

    fire(...args: T): void {
        if (this._destroyed === true) return

        // Connections snapshot to prevent fire() breaking Connection linked list chain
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

    destroy(): void {
        if (this._destroyed === true) {
            throw new Error("Cannot destroy a destroyed Signal.")
        }
        this.disconnectAll()
        this._destroyed = true
    }
}
