import { Signal } from "./Signal.ts"
import type { World } from "./World.ts"

/** Constructor type used for `getChild`/`find` queries. */
export type NodeConstructor<T extends Node> = new (...args: never[]) => T

/**
 * Base class for everything in the game world.
 *
 * This is the source engine's parent-owned node (one tree, `Maid`-style
 * teardown) extended with the legacy lifecycle/group API that the game's
 * nodes and level compose against. There is a single runtime owner
 * ({@link World}); `tree` resolves to that World through the parent chain.
 */
export class Node {
  name: string

  private _parent: Node | null = null
  private _children: Node[] = []
  private _destroyed = false
  private _queuedForFree = false
  private _groups = new Set<string>()
  private _readyCalled = false
  private _tree: World | null = null

  readonly childAdded = new Signal<[child: Node]>()
  readonly entered = new Signal<[]>()
  readonly ready = new Signal<[]>()
  readonly exited = new Signal<[]>()
  readonly destroyed = new Signal<[node: Node]>()

  constructor(name: string = this.constructor.name) {
    this.name = name
  }

  get isDestroyed(): boolean { return this._destroyed }
  get _isQueuedForFree(): boolean { return this._queuedForFree }
  _clearQueuedForFree(): void { this._queuedForFree = false }

  /** The node's live child list (copy). */
  get children(): readonly Node[] { return [...this._children] }

  /** The owning World once this node is attached, otherwise null. */
  get tree(): World | null { return this._tree }

  get parent(): Node | null { return this._parent }
  set parent(node: Node | null) {
    this.assertNotDestroyed()
    if (node) node.assertNotDestroyed()
    if (node === this._parent) return
    if (node) node.addChild(this)
    else this._parent?.removeChild(this)
  }

  // --- Tree composition -------------------------------------------------

  addChild(child: Node): this {
    this.assertNotDestroyed()
    child.assertNotDestroyed()
    if (child === this) {
      throw new Error(`Cannot add node "${child.name}" as a child of itself.`)
    }
    if (child.isDescendantOf(this)) {
      throw new Error(`Cannot add "${child.name}" as a descendant of itself.`)
    }

    const oldParent = child._parent
    if (oldParent) oldParent.removeChild(child)

    child.name = this.ensureUniqueName(child.name, child)
    this._children.push(child)
    child._parent = this
    child.onParentChanged(oldParent, this)
    this.childAdded.fire(child)

    if (this._tree) child.enterTree(this._tree)
    return this
  }

  removeChild(child: Node): void {
    this.assertNotDestroyed()
    const index = this._children.indexOf(child)
    if (index === -1) return
    this._children.splice(index, 1)
    child._parent = null
    if (child._tree) child.exitTree()
    child.onParentChanged(this, null)
  }

  getChildren<T extends Node = Node>(ctor?: NodeConstructor<T>): T[] {
    this.assertNotDestroyed()
    const children = [...this._children]
    if (!ctor) return children as T[]
    return children.filter((child): child is T => child instanceof ctor)
  }

  getChild<T extends Node = Node>(name: string, ctor?: NodeConstructor<T>): T | null {
    this.assertNotDestroyed()
    for (const child of this._children) {
      if (child.name !== name) continue
      if (ctor && !(child instanceof ctor)) continue
      return child as T
    }
    return null
  }

  findFirstChild(name: string): Node | null {
    return this.getChild(name)
  }

  find<T extends Node>(ctor: NodeConstructor<T>): T | null {
    this.assertNotDestroyed()
    for (const child of this._children) {
      if (child instanceof ctor) return child
      const nested = child.find(ctor)
      if (nested) return nested
    }
    return null
  }

  findAll<T extends Node>(ctor: NodeConstructor<T>): T[] {
    this.assertNotDestroyed()
    const result: T[] = []
    for (const child of this._children) {
      if (child instanceof ctor) result.push(child)
      result.push(...child.findAll(ctor))
    }
    return result
  }

  getParent<T extends Node = Node>(ctor?: NodeConstructor<T>): T | null {
    if (!this._parent) return null
    if (!ctor || this._parent instanceof ctor) return this._parent as T
    return null
  }

  getNode<T extends Node = Node>(path: string): T | null {
    const parts = path.split("/").filter((part) => part.length > 0)
    let current: Node | null = this
    for (const part of parts) {
      if (!current) return null
      current = current.getChild(part)
    }
    return current as T | null
  }

  contains(node: Node): boolean {
    let current: Node | null = node
    while (current) {
      if (current === this) return true
      current = current.parent
    }
    return false
  }

  isDescendantOf(target: Node): boolean {
    return target.contains(this)
  }

  /** Walk ancestors and return the first matching type (or any Node3D/World). */
  firstValidParent(
    returnIf?: abstract new (...args: never[]) => unknown | null,
  ): Node | null {
    let current = this._parent
    while (current) {
      if (returnIf === undefined) return current
      if (returnIf === null) { /* only null satisfies */ }
      else if (current instanceof returnIf) return current
      current = current.parent
    }
    return null
  }

  clearAllChildren(): void {
    for (const child of this.getChildren()) {
      if (child.parent === this) child.destroy()
    }
    this._children = []
  }

  // --- Groups -----------------------------------------------------------

  addToGroup(group: string): this {
    if (this._groups.has(group)) return this
    this._groups.add(group)
    this._tree?.registerGroup(group, this)
    return this
  }

  removeFromGroup(group: string): this {
    if (!this._groups.has(group)) return this
    this._groups.delete(group)
    this._tree?.unregisterGroup(group, this)
    return this
  }

  isInGroup(group: string): boolean {
    return this._groups.has(group)
  }

  _getGroups(): ReadonlySet<string> {
    return this._groups
  }

  // --- Lifecycle --------------------------------------------------------

  protected onParentChanged(_oldParent: Node | null, _newParent: Node | null): void {}
  protected onEnter(): void {}
  protected onReady(): void {}
  protected onUpdate(_dt: number): void {}
  protected onFixedUpdate(_dt: number): void {}
  protected onExit(): void {}
  protected onDestroy(): void {}
  protected onDispose(): void {}

  /** Called on World itself so descendants inherit the tree. Internal. */
  protected setAsTreeRoot(): void {
    this._tree = this as unknown as World
    this._readyCalled = true
  }

  private enterTree(tree: World): void {
    if (this._tree === tree) return
    this._tree = tree
    for (const group of this._groups) tree.registerGroup(group, this)
    this.onEnter()
    this.entered.fire()

    for (const child of [...this._children]) {
      if (child.parent === this && !child._tree) child.enterTree(tree)
    }
    this.runReadyIfNeeded()
  }

  private runReadyIfNeeded(): void {
    if (this._readyCalled || !this._tree) return
    for (const child of [...this._children]) child.runReadyIfNeeded()
    if (this._readyCalled || !this._tree) return
    this._readyCalled = true
    this.onReady()
    this.ready.fire()
  }

  private exitTree(): void {
    const tree = this._tree
    if (!tree) return
    for (const child of [...this._children]) {
      if (child._tree) child.exitTree()
    }
    for (const group of this._groups) tree.unregisterGroup(group, this)
    this.onExit()
    this._tree = null
    this._readyCalled = false
    this.exited.fire()
  }

  update(dt: number): void {
    if (this._destroyed) return
    this.onUpdate(dt)
    for (const child of [...this._children]) {
      if (!child._destroyed && child.parent === this) child.update(dt)
    }
  }

  /** Legacy internal alias. */
  _update(dt: number): void { this.update(dt) }

  fixedUpdate(dt: number): void {
    if (this._destroyed) return
    this.onFixedUpdate(dt)
    for (const child of [...this._children]) {
      if (!child._destroyed && child.parent === this) child.fixedUpdate(dt)
    }
  }

  /** Legacy internal alias. */
  _fixedUpdate(dt: number): void { this.fixedUpdate(dt) }

  queueFree(): void {
    if (this._destroyed || this._queuedForFree) return
    this._queuedForFree = true
    if (this._tree) this._tree.enqueueFree(this)
    else this.destroy()
  }

  destroy(): void {
    if (this._destroyed) return
    this._destroyed = true
    this._queuedForFree = false

    if (this._parent) {
      const index = this._parent._children.indexOf(this)
      if (index !== -1) this._parent._children.splice(index, 1)
      this._parent = null
    }

    if (this._tree) this.exitTree()

    const children = [...this._children]
    for (const child of children) child.destroy()
    this._children = []

    this.onDestroy()
    this.onDispose()
    this.destroyed.fire(this)

    this.childAdded.disconnectAll()
    this.entered.disconnectAll()
    this.ready.disconnectAll()
    this.exited.disconnectAll()
    this.destroyed.disconnectAll()
  }

  protected assertNotDestroyed(): void {
    if (this._destroyed) {
      throw new Error(`Node "${this.name}" is destroyed. Cannot complete operation.`)
    }
  }

  private ensureUniqueName(name: string, child: Node): string {
    let candidate = name
    let index = 2
    while (this._children.some((existing) => existing !== child && existing.name === candidate)) {
      candidate = `${name}${index}`
      index += 1
    }
    return candidate
  }
}
