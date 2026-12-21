import RAPIER from "@dimforge/rapier3d-compat"
import * as Three from "three"
import { BasePart } from "../core/BasePart.ts"

export interface StaticColliderOptions {
  /** Height of the invisible cuboid. The XZ span comes from size. */
  height?: number
  /** Sensor colliders still register for raycasts but do not block movement. */
  sensor?: boolean
}

/** Invisible anchored cuboid used for station walls, islands, jambs and props. */
export class StaticBoxCollider extends BasePart {
  constructor(name: string, size: [number, number, number], options: StaticColliderOptions = {}) {
    super(name, new Three.Object3D())
    this.size.set(size[0], size[1], size[2])
    this.scale.copy(this.size)
    this.anchored = true
    this.canCollide = options.sensor !== true
  }

  protected override createColliderDesc(): RAPIER.ColliderDesc {
    const size = this.size
    return RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
      .setFriction(0.9)
      .setDensity(1.2)
  }
}

/** Invisible anchored capsule used for static driver props. */
export class StaticCapsuleCollider extends BasePart {
  constructor(name: string, diameter: number, height: number) {
    super(name, new Three.Object3D())
    this.size.set(diameter, height, diameter)
    this.scale.copy(this.size)
    this.anchored = true
  }

  protected override createColliderDesc(): RAPIER.ColliderDesc {
    const radius = this.size.x / 2
    const halfHeight = Math.max(0.01, this.size.y / 2 - radius)
    return RAPIER.ColliderDesc.capsule(halfHeight, radius)
      .setFriction(0.8)
      .setDensity(1.2)
  }
}

/** Kinematic box used by DoorNode; toggling `canCollide` opens the doorway. */
export class DoorCollider extends BasePart {
  constructor(name: string, width: number, height: number, depth: number) {
    super(name, new Three.Object3D())
    this.size.set(width, height, depth)
    this.scale.copy(this.size)
    this.anchored = true
  }

  protected override createColliderDesc(): RAPIER.ColliderDesc {
    const size = this.size
    return RAPIER.ColliderDesc.cuboid(size.x / 2, size.y / 2, size.z / 2)
      .setFriction(0.9)
      .setDensity(1.2)
  }

  protected override onUpdate(): void {
    // DoorNode writes this object's transform during fixedUpdate; push it to
    // the kinematic body before the next physics step.
    this.syncTransformToBody()
  }
}
