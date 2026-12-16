import { Node } from "./Node"
import { SceneTree } from "./SceneTree"
import * as Three from "three"

export class Node3D<Object3D extends Three.Object3D> extends Node {
  protected readonly object: Object3D

  constructor(name: string, object: Object3D) {
    super(name)

    this.object = object
    this.object.name = this.name

    this.object.userData.node = this
  }

  get position(): Three.Vector3 {
    return this.object.position
  }

  get rotation(): Three.Euler {
    return this.object.rotation
  }

  get quaternion(): Three.Quaternion {
    return this.object.quaternion
  }

  get scale(): Three.Vector3 {
    return this.object.scale
  }

  lookAt(target: Three.Vector3 = new Three.Vector3()): void {
    this.object.lookAt(target)
  }

  worldPosition(worldPos: Three.Vector3 = new Three.Vector3()): Three.Vector3 {
    return this.object.getWorldPosition(worldPos)
  }

  protected override onParentChanged(): void {
    // Loop through to find first valid parent
    // Cover situation:
    // Parent hierarchy:
    // World (Node) -> Environment (Node3D) -> Node3D
    // World (Node) -> Node3D, Environment (Node3D)
    // => Error: Class Node doesn't have object: THREE.Object3D

    let parent = this.parent
    while (parent && !(parent instanceof Node3D || parent instanceof SceneTree)) {
      parent = parent.parent
    }
  
    if (parent instanceof Node3D) {
      parent.object.add(this.object)
      return
    }

    if (parent instanceof SceneTree) {
      parent.scene.add(this.object)
      return
    }

    if (!parent) {
      this.object.removeFromParent()
      return 
    }

  }

  // destroy() already calls .removeFromParent(); no need to implement.
}