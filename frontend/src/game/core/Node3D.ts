import { Node } from "./Node"
import { SceneTree } from "./SceneTree"
import * as Three from "three"

export class Node3D extends Node {
  private readonly _object: Three.Object3D

  constructor(name: string) {
    super(name)

    this._object = new Three.Group()
    this._object.name = this.name

    this._object.userData.node = this
  }

  get position(): Three.Vector3 {
    return this._object.position
  }

  get rotation(): Three.Euler {
    return this._object.rotation
  }

  get quaternion(): Three.Quaternion {
    return this._object.quaternion
  }

  get scale(): Three.Vector3 {
    return this._object.scale
  }

  lookAt(target: Three.Vector3 = new Three.Vector3()): void {
    this._object.lookAt(target)
  }

  worldPosition(worldPos: Three.Vector3 = new Three.Vector3()): Three.Vector3 {
    return this._object.getWorldPosition(worldPos)
  }

  protected override onParentChanged(): void {
    // Loop through to find first valid parent
    // Cover situation:
    // Parent hierarchy:
    // World (Node) -> Environment (Node3D) -> Node3D
    // World (Node) -> Node3D, Environment (Node3D)
    // => Error: Class Node doesn't have _object: THREE.Object3D

    let parent = this.parent
    while (parent && !(parent instanceof Node3D || parent instanceof SceneTree)) {
      parent = parent.parent
    }
  
    if (parent instanceof Node3D) {
      parent._object.add(this._object)
      return
    }

    if (parent instanceof SceneTree) {
      parent.scene.add(this._object)
      return
    }

    if (!parent) {
      this._object.removeFromParent()
      return 
    }

  }
}