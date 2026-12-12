import { Signal } from "./Signal"

export class Node {
    // Properties
    name: string
    parent: Node | null = null

    private _children: Node[] = []
    private _destroyed: boolean = false

    constructor(name: string) {
        this.name = name
    }

    // Events
    readonly childAdded = new Signal<[child: Node]>()

    // Functions
    addChild(child: Node): void {
        this.assertNotDestroyed()

        if (child === this ) {
            throw new Error(`Cannot assign node "${child.name} as a child of self "${this.name}.`)
        }

        if (child.isDescendantOf(this)) {
            throw new Error(`Cannot assign descendant "${child.name} as a child of "${this.name}.`)
        }

        if (child.parent) {
            child.parent.removeChild(child)
        }

        this._children.push(child)
        child.parent = this

        this.childAdded.fire(child)
    }

    removeChild(child: Node): void {
        this.assertNotDestroyed()

        const index = this._children.indexOf(child)
        if (index === -1) return

        this._children.splice(index, 1)
        child.parent = null
    }

    getChildren(): Node[] {
        this.assertNotDestroyed()

        // Return a snapshot to prevent children list being changed while reading
        return [...this._children]
    }

    findFirstChild(name: string): Node | null {
        this.assertNotDestroyed()

        const children = this.getChildren()
        for (const child of children) {
            if (child.name === name) return child
        }
        return null
    }

    destroy(): void {
        this.assertNotDestroyed()

        const children = [...this._children]
        for (const child of children) {
            child.destroy()
        }
        this._children = []

        if (this.parent) {
            const parent = this.parent
            const index = parent._children.indexOf(this)
            if (index !== -1) {
                parent._children.splice(index, 1)
            }
            this.parent = null
        }

        for (const [, value] of Object.entries(this)) {
            if (value instanceof Signal) {
                value.destroy()
            }
        }

        this._destroyed = true
    }

    protected assertNotDestroyed(): void {
        if (this.isDestroyed() === true) {
            throw new Error(`Node "${this.name}" is destroyed. Cannot complete operation.`)
        }
    }

    // Loop until either a parent exists and is target or null
    isDescendantOf(target: Node): boolean {
        this.assertNotDestroyed()

        let current: Node | null = this
        while (current) {
            if (current === target) return true

            current = current.parent
        }

        return false
    }

    isDestroyed(): boolean {
        return this._destroyed
    }
}
