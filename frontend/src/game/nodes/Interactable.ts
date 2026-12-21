import * as THREE from "three"
import { Node3D } from "../core/Node3D.ts"
import { World } from "../core/World.ts"

export interface Interactable {
  canInteract(): boolean
  interact(): void
  getDescription(): string | null
  getCollisionHandles(): readonly number[]
}

export interface InteractableNodeOptions {
  description: string
}

/** A Node3D that registers itself and its Rapier collider handles with the World. */
export class InteractableNode extends Node3D<THREE.Group> implements Interactable {
  readonly description: string
  private _canInteract: boolean
  private readonly _collisionHandles: number[] = []
  /** World that owns this node's registrations, cached before destroy clears the parent. */
  private registeredWorld: World | null = null

  constructor(name: string, options: InteractableNodeOptions) {
    super(name, new THREE.Group())
    this.description = options.description
    this._canInteract = true
  }

  registerCollisionHandle(handle: number): void {
    if (handle < 0 || this._collisionHandles.includes(handle)) return
    this._collisionHandles.push(handle)
    const world = this.resolveWorld()
    if (world instanceof World) world.registerColliderOwner(handle, this)
  }

  unregisterCollisionHandle(handle: number): void {
    const index = this._collisionHandles.indexOf(handle)
    if (index >= 0) this._collisionHandles.splice(index, 1)
    const world = this.resolveWorld()
    if (world instanceof World) world.unregisterColliderOwner(handle)
  }

  getCollisionHandles(): readonly number[] { return this._collisionHandles }
  ownsCollisionHandle(handle: number): boolean { return this._collisionHandles.includes(handle) }
  interact(): void {}
  canInteract(): boolean { return this._canInteract }
  setCanInteract(value: boolean): void { this._canInteract = value }
  getDescription(): string | null { return this.description ? this.description : null }

  protected override onParentChanged(): void {
    super.onParentChanged()
    const world = this.resolveWorld()
    if (!(world instanceof World)) return
    world.registerGroup("interactables", this)
    for (const handle of this._collisionHandles) world.registerColliderOwner(handle, this)
  }

  protected override onDestroy(): void {
    // Node.destroy() clears _parent before onDestroy(), so use the cached world.
    const world = this.registeredWorld
    if (world instanceof World) {
      world.unregisterGroup("interactables", this)
      for (const handle of this._collisionHandles) world.unregisterColliderOwner(handle)
    }
    this.registeredWorld = null
    super.onDestroy()
  }

  private resolveWorld(): World | null {
    const world = this.firstValidParent(World)
    if (world instanceof World) this.registeredWorld = world
    return this.registeredWorld
  }
}
