import { Signal } from "./Signal"
import { SceneTree } from "./SceneTree"
import { Node3D } from "./Node3D"

export class Node {
    // Properties
    name: string

    private _parent: Node | null = null
    private _children: Node[] = []
    private _destroyed: boolean = false

    constructor(name: string) {
        this.name = name
    }

    // Events
    readonly childAdded = new Signal<[child: Node]>()

    // Functions
    get parent(): Node | null {
        return this._parent
    }

    set parent(node: Node | null) {
        /*

        If setting new parent to same parent, ignore
        If new parent exists, remove node from its old parent, add new node as child to new parent
        If new parent doesn't exist, remove node from its old parent 

        */
        
        if (node === this._parent) return

        if (node) {
            let oldParent = this._parent
            let newParent = node

            this.onParentChanged(oldParent, newParent)
            node.addChild(this)
        } else {
            this._parent?.removeChild(this)
        }
    }

    private addChild(child: Node): void {
        this.assertNotDestroyed()
        child.assertNotDestroyed()

        if (child === this ) {
            throw new Error(`Cannot assign node "${child.name} as a child of self "${this.name}.`)
        }

        if (this.isDescendantOf(child)) {
            throw new Error(`Cannot assign ancestor Node "${child.name}" as a child of its descendant Node "${this.name}.`)
        }

        if (child.parent) {
            child.parent.removeChild(child)
        }

        this._children.push(child)
        child.parent = this

        this.childAdded.fire(child)
    }

    private removeChild(child: Node): void {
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

    update(dt: number): void {
        // We don't call assertNotDestroyed to avoid
        // collapsing an entire update stack

        if (this._destroyed) return
        this.onUpdate(dt)

        const children = this.getChildren()
        for (const child of children) {
            if (child._destroyed && child.parent !== this) continue

            child.onUpdate(dt)
        }
    }

    fixedUpdate(dt: number): void {
        if (this._destroyed) return
        this.onFixedUpdate(dt)

        const children = this.getChildren()
        for (const child of children) {
            if (child._destroyed && child.parent !== this) continue

            child.onFixedUpdate(dt)
        }
    }

    destroy(): void {
        if (this._destroyed) return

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

    // Helper functions
    protected assertNotDestroyed(): void {
        if (this.isDestroyed() === true) {
            throw new Error(`Node "${this.name}" is destroyed. Cannot complete operation.`)
        }
    }

    // Lifecycle hooks

    protected onParentChanged(_oldParent: Node | null, _newParent: Node | null): void {} // Parent changed
    protected onReady() {}

    protected onUpdate(_dt: number) {}
    protected onFixedUpdate(_dt: number) {}
}
