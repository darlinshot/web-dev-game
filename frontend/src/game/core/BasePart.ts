import * as Three from "three"
import RAPIER from "@dimforge/rapier3d-compat"
import { Node3D } from "./Node3D"
import { World } from "./World"
import type { Physics } from "./Physics"

export abstract class BasePart extends Node3D<Three.Object3D> {
  private _canCollide: boolean = true
  private _anchored: boolean = true
  private _size: Three.Vector3 = new Three.Vector3(4, 1, 2)

  private rebuild: boolean = false // a property change requires rebuild

  private physics: Physics | null = null
  private body: RAPIER.RigidBody | null = null
  private collider: RAPIER.Collider | null = null

  // Scratch objects so we don't allocate every physics step
  private readonly tmpPos = new Three.Vector3()
  private readonly tmpQuat = new Three.Quaternion()

  constructor(name: string, object: Three.Object3D) {
    super(name, object)
    this.object.scale.copy(this._size)   // assumes the object is 1x1x1 at scale 1
  }

  // getters/setters
  get canCollide(): boolean {
    return this._canCollide
  }

  set canCollide(toggle: boolean) {
    this._canCollide = toggle
    this.collider?.setSensor(!toggle)   // sensor = detects overlaps, no collision response
  }

  get anchored(): boolean {
    return this._anchored
  }

  set anchored(toggle: boolean) {
    if (this._anchored === toggle) return

    this._anchored = toggle
    this.rebuild = true
  }

  get size(): Three.Vector3 {
    return this._size
  }

  set size(value: Three.Vector3) {
    this._size = value
  }

  // Publics
  public setShadows(value: boolean): void {
    this.object.castShadow = value
    this.object.receiveShadow = value
  }

  // Called by PhysicsWorld BEFORE world.step()
  public syncTransformToBody(): void {
    if (this.rebuild) this.rebuildBody()
    if (!this.body || !this._anchored) return

    // Anchored (kinematic): scripts decide the position, Rapier follows
    this.worldPosition(this.tmpPos)
    this.worldQuaternion(this.tmpQuat)
    this.body.setNextKinematicTranslation(this.tmpPos)
    this.body.setNextKinematicRotation(this.tmpQuat)
  }

  // Called by PhysicsWorld AFTER world.step()
  public syncBodyToTransform(): void {
    if (!this.body || this._anchored) return

    // Unanchored (dynamic): physics decides the position, we copy it to Three
    const t = this.body.translation()
    const r = this.body.rotation()
    this.object.position.set(t.x, t.y, t.z)
    this.object.quaternion.set(r.x, r.y, r.z, r.w)
  }

  // Protected
  protected abstract createColliderDesc(): RAPIER.ColliderDesc

  // Lazy registration: only runs when the tree walk reaches this node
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

  // Privates
  private register() {
    const world = this.firstValidParent(World)
    if (!world || !(world instanceof World)) return

    this.physics = world.physics
    this.physics.add(this)
  }

  private rebuildBody() {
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
      this.body
    )
  }

  private destroyBody() {
    this.collider = null

    if (!this.physics || !this.body) return

    this.physics.world.removeRigidBody(this.body)
    this.body = null
  }
}
