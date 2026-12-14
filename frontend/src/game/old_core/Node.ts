import { Signal } from "./Signal";
import type { SceneTree } from "./SceneTree";

/** Constructor type used for `getChild`/`find` queries. */
export type NodeConstructor<T extends Node> = new (...args: never[]) => T;

/**
 * Base class for everything in the game world.
 *
 * Nodes form a tree. They have lifecycle hooks, can be grouped, and are
 * owned/destroyed through the tree rather than ad-hoc globals. Spatial
 * behavior lives in Node3D; this class stays non-spatial so things like
 * Skybox or behavior nodes can participate in the same lifecycle.
 */
export class Node {
  name: string;
  parent: Node | null = null;
  tree: SceneTree | null = null;

  /** Fired after the node enters the active tree. */
  readonly entered = new Signal<[]>();
  /** Fired once after the node and its children have completed onReady. */
  readonly ready = new Signal<[]>();
  /** Fired when the node leaves the active tree. */
  readonly exited = new Signal<[]>();
  /** Fired after destruction completes. */
  readonly destroyed = new Signal<[Node]>();

  private _children: Node[] = [];
  private _readyCalled = false;
  private _destroyed = false;
  private _queuedForFree = false;
  private _groups = new Set<string>();

  constructor(name: string = this.constructor.name) {
    this.name = name;
  }

  /** Live child list (read-only view). */
  get children(): readonly Node[] {
    return this._children;
  }

  get isDestroyed(): boolean {
    return this._destroyed;
  }

  /** @internal Whether this node is currently queued for deferred destruction. */
  get _isQueuedForFree(): boolean {
    return this._queuedForFree;
  }

  /** @internal Clear the queue marker when the tree flushes it. */
  _clearQueuedForFree(): void {
    this._queuedForFree = false;
  }

  /**
   * Add a child to this node.
   * Reparents if needed, enforces unique sibling names, and enters the
   * tree immediately when this node is already active.
   */
  addChild(child: Node): this {
    if (child === this) {
      throw new Error(`Cannot add node "${this.name}" as a child of itself.`);
    }
    if (child.contains(this)) {
      throw new Error(
        `Cannot add "${child.name}" as a child of "${this.name}": it would create a cycle.`,
      );
    }
    if (child.parent) {
      child.parent.removeChild(child);
    }

    child.name = this._ensureUniqueName(child.name, child);
    this._children.push(child);
    child.parent = this;

    if (this.tree) {
      child._enterTree(this.tree);
    }
    return this;
  }

  /**
   * Remove a child from this node. The child leaves the tree but is not destroyed.
   */
  removeChild(child: Node): void {
    const idx = this._children.indexOf(child);
    if (idx === -1) return;
    if (child.tree) {
      child._exitTree();
    }
    this._children.splice(idx, 1);
    child.parent = null;
  }

  /** Find a direct child by name, optionally narrowed to a constructor. */
  getChild<T extends Node = Node>(
    name: string,
    ctor?: NodeConstructor<T>,
  ): T | null {
    for (const child of this._children) {
      if (child.name !== name) continue;
      if (ctor && !(child instanceof ctor)) continue;
      return child as T;
    }
    return null;
  }

  /** Return direct children, optionally filtered by constructor. */
  getChildren<T extends Node = Node>(ctor?: NodeConstructor<T>): T[] {
    if (!ctor) return this._children.slice() as T[];
    return this._children.filter((c): c is T => c instanceof ctor);
  }

  /** Depth-first search for the first matching descendant. */
  find<T extends Node>(ctor: NodeConstructor<T>): T | null {
    for (const child of this._children) {
      if (child instanceof ctor) return child;
      const found = child.find(ctor);
      if (found) return found;
    }
    return null;
  }

  /** Depth-first search returning all matching descendants. */
  findAll<T extends Node>(ctor: NodeConstructor<T>): T[] {
    const out: T[] = [];
    this._collectAll(ctor, out);
    return out;
  }

  private _collectAll<T extends Node>(ctor: NodeConstructor<T>, out: T[]): void {
    for (const child of this._children) {
      if (child instanceof ctor) out.push(child);
      child._collectAll(ctor, out);
    }
  }

  /** Get the parent, optionally narrowed to a constructor. */
  getParent<T extends Node = Node>(ctor?: NodeConstructor<T>): T | null {
    if (!this.parent) return null;
    if (!ctor || this.parent instanceof ctor) return this.parent as T;
    return null;
  }

  /**
   * Resolve a simple relative path like "A/B/C".
   * No wildcards; intended for small, stable hierarchies.
   */
  getNode<T extends Node = Node>(path: string): T | null {
    const parts = path.split("/").filter((p) => p.length > 0);
    let current: Node | null = this;
    for (const part of parts) {
      if (!current) return null;
      current = current.getChild(part);
    }
    return current as T | null;
  }

  /** Whether this node is an ancestor of (or the same as) the given node. */
  contains(node: Node): boolean {
    let cur: Node | null = node;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parent;
    }
    return false;
  }

  // --- Groups ---

  /** Add this node to a named group. Registers with the tree if active. */
  addToGroup(group: string): this {
    if (this._groups.has(group)) return this;
    this._groups.add(group);
    this.tree?._registerGroup(group, this);
    return this;
  }

  /** Remove this node from a named group. */
  removeFromGroup(group: string): this {
    if (!this._groups.has(group)) return this;
    this._groups.delete(group);
    this.tree?._unregisterGroup(group, this);
    return this;
  }

  isInGroup(group: string): boolean {
    return this._groups.has(group);
  }

  /** @internal Groups this node belongs to (used by SceneTree registration). */
  _getGroups(): ReadonlySet<string> {
    return this._groups;
  }

  // --- Lifecycle hooks (override in subclasses) ---

  /** Called when the node enters the active tree. Parent before children. */
  protected onEnter(): void {}
  /** Called once after the node and all its children have entered. Children before parent. */
  protected onReady(): void {}
  /** Called every frame while the tree is not paused. Parent before children. */
  protected onUpdate(_dt: number): void {}
  /** Called at a fixed timestep while the tree is not paused. Parent before children. */
  protected onFixedUpdate(_dt: number): void {}
  /** Called when the node leaves the active tree. Children before parent. */
  protected onExit(): void {}
  /** Called exactly once by destroy() to free owned resources. */
  protected onDispose(): void {}

  // --- Engine-internal lifecycle ---

  /**
   * @internal Enter this node (and its subtree) into a tree.
   * Parent enters before children; ready runs after children are ready.
   */
  _enterTree(tree: SceneTree): void {
    this.tree = tree;
    // Register groups before onEnter so handlers can query them.
    for (const group of this._groups) {
      tree._registerGroup(group, this);
    }
    this.onEnter();
    this.entered.fire();

    // Snapshot in case onEnter mutates children.
    const children = this._children.slice();
    for (const child of children) {
      if (child.parent === this && !child.tree) {
        child._enterTree(tree);
      }
    }

    this._runReadyIfNeeded();
  }

  private _runReadyIfNeeded(): void {
    if (this._readyCalled || !this.tree) return;
    // Children must be ready before parent.
    for (const child of this._children) {
      child._runReadyIfNeeded();
    }
    if (this._readyCalled || !this.tree) return;
    this._readyCalled = true;
    this.onReady();
    this.ready.fire();
  }

  /**
   * @internal Per-frame update. Iterates a snapshot so child mutation is safe.
   */
  _update(dt: number): void {
    if (this._destroyed || !this.tree) return;
    this.onUpdate(dt);
    const children = this._children.slice();
    for (const child of children) {
      if (!child._destroyed && child.tree === this.tree && child.parent === this) {
        child._update(dt);
      }
    }
  }

  /** @internal Fixed-timestep update. Iterates a snapshot so child mutation is safe. */
  _fixedUpdate(dt: number): void {
    if (this._destroyed || !this.tree) return;
    this.onFixedUpdate(dt);
    const children = this._children.slice();
    for (const child of children) {
      if (!child._destroyed && child.tree === this.tree && child.parent === this) {
        child._fixedUpdate(dt);
      }
    }
  }

  /**
   * @internal Exit this node (and its subtree) from the active tree.
   * Children exit first, then the parent.
   */
  _exitTree(): void {
    const tree = this.tree;
    if (!tree) return;

    // Snapshot for safe iteration if onExit mutates children.
    const children = this._children.slice();
    for (const child of children) {
      if (child.tree) {
        child._exitTree();
      }
    }

    for (const group of this._groups) {
      tree._unregisterGroup(group, this);
    }

    this.onExit();
    this.tree = null;
    this._readyCalled = false;
    this.exited.fire();
  }

  // --- Destruction ---

  /**
   * Queue destruction to happen at the end of the current frame.
   * Safe to call during updates; preferred for gameplay code.
   */
  queueFree(): void {
    if (this._destroyed || this._queuedForFree) return;
    this._queuedForFree = true;
    if (this.tree) {
      this.tree._enqueueFree(this);
    } else {
      // Not in a tree: destroy immediately since there's no frame to flush.
      this.destroy();
    }
  }

  /**
   * Destroy this node immediately. Detaches from parent, destroys children
   * first, exits the tree if needed, disposes resources, and marks destroyed.
   * Calling twice is a no-op.
   */
  destroy(): void {
    if (this._destroyed) return;
    this._destroyed = true;
    this._queuedForFree = false;

    // Detach from parent without triggering a standalone exit (we handle it).
    if (this.parent) {
      const parent = this.parent;
      const idx = parent._children.indexOf(this);
      if (idx !== -1) parent._children.splice(idx, 1);
      this.parent = null;
    }

    // Destroy children first (snapshot; child.destroy() will detach itself).
    const children = this._children.slice();
    for (const child of children) {
      child.destroy();
    }
    this._children.length = 0;

    // If still in a tree (e.g. destroyed directly while active), exit cleanly.
    if (this.tree) {
      for (const group of this._groups) {
        this.tree._unregisterGroup(group, this);
      }
      this.onExit();
      this.tree = null;
      this._readyCalled = false;
      this.exited.fire();
    }

    this.onDispose();
    this.destroyed.fire(this);

    // Release listeners to avoid retaining closures after teardown.
    this.entered.disconnectAll();
    this.ready.disconnectAll();
    this.exited.disconnectAll();
    this.destroyed.disconnectAll();
  }

  private _ensureUniqueName(name: string, child: Node): string {
    let candidate = name;
    let n = 2;
    while (this._children.some((c) => c !== child && c.name === candidate)) {
      candidate = `${name}${n}`;
      n += 1;
    }
    return candidate;
  }
}
