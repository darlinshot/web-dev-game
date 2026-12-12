export class Connection<T extends unknown[] = []> {
    private connected: boolean = true
    private signal: Signal<T> | undefined
    private fn: ((...args: T) => void) | undefined
    public next: Connection<T> | undefined

    constructor({ signal, fn }: { signal: Signal<T>, fn: (...args: T) => void }) {
        this.signal = signal
        this.fn = fn
    }

    // A connection is killed and unrevivable
    // If a connection is assigned to a variable somewhere, it must be set to nothing or go out of scope
    disconnect(): void {
        if (!this.connected) return

        this.connected = false

        this.signal?.remove(this)

        this.signal = undefined
        this.fn = undefined
        this.next = undefined
    }

    fire(...args: T): void {
        if (!this.fn) return

        this.fn(...args)
    }
}

export class Signal<T extends unknown[] = []> {
    // Only 1 connection is stored in this class at a time
    private head: Connection<T> | undefined
    private destroyed: boolean = false

    // Return a Connection to be manually set out of scope 
    connect(fn: (...args: T) => void): Connection<T> | void {
        if (this.destroyed === true) return

        const conn = new Connection<T>({ signal: this, fn: fn })

        if (this.head) {
            conn.next = this.head
            this.head = conn
        } else {
            this.head = conn
        }

        return conn
    }

    remove(conn: Connection<T>): void {
        if (this.destroyed === true) return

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
        if (this.destroyed === true) return

        let conn = this.head
        while (conn) {
            const next = conn.next
            conn.disconnect()

            conn = next
        }
        this.head = undefined
    }

    fire(...args: T): void {
        if (this.destroyed === true) return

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
        if (this.destroyed === true) {
            throw new Error("Cannot destroy a destroyed Signal.")
        }
        this.disconnectAll()
        this.destroyed = true
    }
}
