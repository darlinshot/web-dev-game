import * as THREE from "three"
import { Node } from "./Node.ts"
import type { World } from "./World.ts"

/**
 * A Node that owns a THREE.Object3D and mirrors the node hierarchy into
 * Three's scene graph. Spatial transform is delegated to Three.js so
 * inherited transforms work without reimplementing matrix math.
 */
export class Node3D<Object3D extends THREE.Object3D = THREE.Object3D> extends Node {
  protected readonly object: Object3D

  /** The underlying Three object represented by this node. */
  readonly object3d: Object3D

  constructor(name?: string, object3d: Object3D = new THREE.Group() as unknown as Object3D) {
    super(name)
    this.object = object3d
    this.object3d = object3d
    this.object3d.name = this.name
    this.object3d.userData.node = this
  }

  get object3D(): Object3D { return this.object }

  get position(): THREE.Vector3 { return this.object3d.position }
  get rotation(): THREE.Euler { return this.object3d.rotation }
  get quaternion(): THREE.Quaternion { return this.object3d.quaternion }
  get scale(): THREE.Vector3 { return this.object3d.scale }

  lookAt(target: THREE.Vector3 = new THREE.Vector3()): void {
    this.object3d.lookAt(target)
  }

  getWorldPosition(out: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    this.object3d.updateWorldMatrix(true, false)
    return this.object3d.getWorldPosition(out)
  }

  worldPosition(out: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    return this.getWorldPosition(out)
  }

  worldQuaternion(out: THREE.Quaternion = new THREE.Quaternion()): THREE.Quaternion {
    this.object3d.updateWorldMatrix(true, false)
    return this.object3d.getWorldQuaternion(out)
  }

  protected override onDestroy(): void {
    // Node.destroy() clears the node parent before lifecycle hooks run, so
    // detach the Three object explicitly here. Without this, a destroyed
    // Node3D can remain visible in the scene until the whole World is freed.
    this.object3d.removeFromParent()
    super.onDestroy()
  }

  protected override onParentChanged(): void {
    this.object3d.name = this.name
    this.object3d.userData.node = this
    const parentObject = this.findParentObject3D()
    if (parentObject) {
      parentObject.add(this.object3d)
      return
    }
    const world = this.findWorld()
    if (world) world.scene.add(this.object3d)
    else this.object3d.removeFromParent()
  }

  private findParentObject3D(): THREE.Object3D | null {
    let current = this.parent
    while (current) {
      if (current instanceof Node3D) return current.object3d
      current = current.parent
    }
    return null
  }

  private findWorld(): World | null {
    let current: Node | null = this.parent
    while (current) {
      if ((current as { isWorld?: boolean }).isWorld === true) return current as unknown as World
      current = current.parent
    }
    return null
  }
}
