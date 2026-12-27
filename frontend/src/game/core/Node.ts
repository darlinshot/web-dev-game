import { Signal } from "./Signal"
import { Maid } from "./Maid"

export class Node {
    // Properties
    name: string

    private _parent: Node | null = null
    private children: Node[] = []
    private destroyed: boolean = false
    private maid: Maid | null = null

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
        
        this.assertNotDestroyed()
        if (node) node.assertNotDestroyed()

        const oldParent = this._parent
        if (node === oldParent) return

        if (node) {
            node.addChild(this)
        } else {
            oldParent?.removeChild(this)
        }

        this.onParentChanged(oldParent, node)
    }

    private addChild(child: Node): void {
        this.assertNotDestroyed()
        child.assertNotDestroyed()

        if (child._parent === this) return

        if (child === this) {
            throw new Error(`Cannot assign node "${child.name}" as a child of self "${this.name}".`)
        }

        if (this.isDescendantOf(child)) {
            throw new Error(`Cannot assign ancestor Node "${child.name}" as a child of its descendant Node "${this.name}".`)
        }

        const oldParent = child._parent

        if (oldParent) {
            oldParent.removeChild(child)
        }

        this.children.push(child)
        child._parent = this

        this.childAdded.fire(child)
    }

    private removeChild(child: Node): void {
        this.assertNotDestroyed()

        const index = this.children.indexOf(child)
        if (index === -1) return

        this.children.splice(index, 1)
        child._parent = null
    }

    public getChildren(): Node[] {
        this.assertNotDestroyed()

        // Return a snapshot to prevent children list being changed while reading
        return [...this.children]
    }

    public findFirstChild(name: string): Node | null {
        this.assertNotDestroyed()

        const children = this.getChildren()
        for (const child of children) {
            if (child.name === name) return child
        }
        return null
    }

    public clearAllChildren(): void {
        const children = this.getChildren()
        for (const child of children) {
            if (child.parent !== this) continue

            child.destroy()
        }

        this.children = []
    }

    public update(dt: number): void {
        // We don't call assertNotDestroyed to avoid
        // collapsing an entire update stack

        if (this.destroyed) return
        this.onUpdate(dt)

        const children = this.getChildren()
        for (const child of children) {
            if (child.destroyed || child.parent !== this) continue

            child.update(dt)
        }
    }

    public fixedUpdate(dt: number): void {
        if (this.destroyed) return
        this.onFixedUpdate(dt)

        const children = this.getChildren()
        for (const child of children) {
            if (child.destroyed || child.parent !== this) continue

            child.fixedUpdate(dt)
        }
    }

    public destroy(): void {
        if (this.destroyed) return
        this.onDestroy()

        this.maid = new Maid(this)
        this.maid.sweep()
        this.maid = null
        
        this.destroyed = true
    }

    // Loop until either a parent exists and is target or null
    public isDescendantOf(target: Node): boolean {
        this.assertNotDestroyed()

        let current: Node | null = this
        while (current) {
            if (current === target) return true

            current = current.parent
        }

        return false
    }

    // Helper functions
    protected assertNotDestroyed(): void {
        if (this.destroyed === true) {
            throw new Error(`Node "${this.name}" is destroyed. Cannot complete operation.`)
        }
    }

    // Lifecycle hooks

    protected onParentChanged(_oldParent: Node | null, _newParent: Node | null): void {} // Parent changed

    protected onUpdate(_dt: number) {}
    protected onFixedUpdate(_dt: number) {}
    protected onDestroy(): void {}
}
