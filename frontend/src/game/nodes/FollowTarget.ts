import * as THREE from "three"
import { Node } from "../core/Node.ts"
import { Node3D } from "../core/Node3D.ts"

type SpatialNode = Node3D<THREE.Object3D>

export interface FollowTargetOptions {
  offset?: THREE.Vector3
  sharpness?: number
  snap?: boolean
  lookAtTarget?: SpatialNode | null
}

/** Behavior node that makes its Node3D parent follow a target Node3D. */
export class FollowTarget extends Node {
  target: SpatialNode | null
  offset: THREE.Vector3
  sharpness: number
  snap: boolean
  lookAtTarget: SpatialNode | null
  private warned = false
  private readonly tmpTargetPos = new THREE.Vector3()
  private readonly tmpDesired = new THREE.Vector3()

  constructor(name: string = "FollowTarget", target: SpatialNode | null = null, options: FollowTargetOptions = {}) {
    super(name)
    this.target = target
    this.offset = options.offset?.clone() ?? new THREE.Vector3(0, 5, 8)
    this.sharpness = options.sharpness ?? 5
    this.snap = options.snap ?? false
    this.lookAtTarget = options.lookAtTarget === undefined ? target : options.lookAtTarget
  }

  protected override onUpdate(dt: number): void {
    const parent = this.parent
    if (!(parent instanceof Node3D)) {
      if (!this.warned) {
        console.warn(`FollowTarget "${this.name}" expects a Node3D parent, got ${parent?.name ?? "none"}.`)
        this.warned = true
      }
      return
    }
    if (!this.target || this.target.isDestroyed) return
    this.target.worldPosition(this.tmpTargetPos)
    this.tmpDesired.copy(this.tmpTargetPos).add(this.offset)
    if (this.snap) parent.position.copy(this.tmpDesired)
    else parent.position.lerp(this.tmpDesired, 1 - Math.exp(-this.sharpness * dt))

    if (this.lookAtTarget && !this.lookAtTarget.isDestroyed) {
      this.lookAtTarget.worldPosition(this.tmpTargetPos)
      parent.lookAt(this.tmpTargetPos)
    }
  }
}
