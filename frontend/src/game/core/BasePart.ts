import * as Three from "three"
import RAPIER from "@dimforge/rapier3d-compat"
import { Node3D } from "./Node3D.ts"
import { World } from "./World.ts"
import type { Physics } from "./Physics.ts"

export abstract class BasePart extends Node3D<Three.Object3D> {
  private _canCollide: boolean = true
  private _anchored: boolean = true
  private _size: Three.Vector3 = new Three.Vector3(4, 1, 2)

  private rebuild: boolean = false
  private physics: Physics | null = null
  private body: RAPIER.RigidBody | null = null
  private collider: RAPIER.Collider | null = null

  private readonly tmpPos = new Three.Vector3()
  private readonly tmpQuat = new Three.Quaternion()

  constructor(name: string, object: Three.Object3D) {
    super(name, object)
    this.object.scale.copy(this._size)
  }

  get canCollide(): boolean { return this._canCollide }
  set canCollide(toggle: boolean) {
    this._canCollide = toggle
    this.collider?.setSensor(!toggle)
  }

  get anchored(): boolean { return this._anchored }
  set anchored(toggle: boolean) {
    if (this._anchored === toggle) return
    this._anchored = toggle
    this.rebuild = true
  }

  get size(): Three.Vector3 { return this._size }
  set size(value: Three.Vector3) {
    this._size = value
    this.rebuild = true
    this.object.scale.copy(value)
  }

  get colliderHandle(): number | null { return this.collider?.handle ?? null }
  get bodyHandle(): number | null { return this.body?.handle ?? null }
  get rapierCollider(): RAPIER.Collider | null { return this.collider }

  public syncTransformToBody(): void {
    if (this.rebuild) this.rebuildBody()
    if (!this.body || !this._anchored) return

    this.worldPosition(this.tmpPos)
    this.object.getWorldQuaternion(this.tmpQuat)
    this.body.setNextKinematicTranslation(this.tmpPos)
    this.body.setNextKinematicRotation(this.tmpQuat)
  }

  public syncBodyToTransform(): void {
    if (!this.body || this._anchored) return
    const t = this.body.translation()
    const r = this.body.rotation()
    this.object.position.set(t.x, t.y, t.z)
    this.object.quaternion.set(r.x, r.y, r.z, r.w)
  }

  protected abstract createColliderDesc(): RAPIER.ColliderDesc

  protected override onParentChanged(): void {
    super.onParentChanged()
    if (!this.physics) this.register()
  }

  protected override onEnter(): void {
    super.onEnter()
    if (!this.physics) this.register()
  }

  protected override onFixedUpdate(dt: number): void {
    if (this.physics === null) this.register()
    super.onFixedUpdate(dt)
  }

  protected override onDestroy(): void {
    this.destroyBody()
    this.physics?.remove(this)
    this.physics = null
    super.onDestroy()
  }

  private register(): void {
    const world = this.firstValidParent(World)
    if (!world || !(world instanceof World)) return
    this.physics = world.physics
    this.physics.add(this)
    this.rebuild = true
    this.rebuildBody()
  }

  private rebuildBody(): void {
    if (!this.physics) return
    if (this.body) this.destroyBody()
    this.rebuild = false

    this.worldPosition(this.tmpPos)
    this.worldQuaternion(this.tmpQuat)

    const bodyDesc = this._anchored
      ? RAPIER.RigidBodyDesc.kinematicPositionBased()
      : RAPIER.RigidBodyDesc.dynamic()

    bodyDesc
      .setTranslation(this.tmpPos.x, this.tmpPos.y, this.tmpPos.z)
      .setRotation(this.tmpQuat)

    const world = this.physics.world
    this.body = world.createRigidBody(bodyDesc)
    this.collider = world.createCollider(
      this.createColliderDesc().setSensor(!this._canCollide),
      this.body,
    )
  }

  private destroyBody(): void {
    this.collider = null
    if (!this.physics || !this.body) return
    this.physics.world.removeRigidBody(this.body)
    this.body = null
  }
}
