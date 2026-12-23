import { Node } from "./Node"
import { World } from "./World"
import * as Three from "three"

export class Node3D<Object3D extends Three.Object3D> extends Node {
  protected readonly object: Object3D

  constructor(name: string, object: Object3D) {
    super(name)

    this.object = object
    this.object.name = this.name

    this.object.userData.node = this
  }

  // getters/setters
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

  // Public
  public lookAt(target: Three.Vector3 = new Three.Vector3()): void {
    this.object.lookAt(target)
  }

  public worldPosition(worldPos: Three.Vector3 = new Three.Vector3()): Three.Vector3 {
    return this.object.getWorldPosition(worldPos)
  }

  public worldQuaternion(worldQuat: Three.Quaternion = new Three.Quaternion): Three.Quaternion {
    return this.object.getWorldQuaternion(worldQuat)
  }

  // Protected
  protected onEnter() {} // called upon entering a tree (parent-level only)

  protected firstValidParent(
    returnIf: typeof Node3D | typeof World | null | undefined,
  ): Node3D<Three.Object3D> | World | null {
    let parent = this.parent

    while (parent) {
      if (returnIf === undefined) {
        if (parent instanceof Node3D || parent instanceof World) {
          return parent
        }
      } else if (returnIf === null) {
        // Only a null ancestor satisfies this selection.
      } else if (parent instanceof returnIf) {
        return parent
      }

      parent = parent.parent
    }

    return null
  }

  protected override onParentChanged(): void {
    // Loop through to find first valid parent
    // Cover situation:
    // Parent hierarchy:
    // World (Node) -> Environment (Node3D) -> Node3D
    // World (Node) -> Node3D, Environment (Node3D)
    // => Error: Class Node doesn't have object: THREE.Object3D

    const parent = this.firstValidParent(undefined)

    if (parent instanceof Node3D) {
      parent.object.add(this.object)
      return
    }

    if (parent instanceof World) {
      parent.scene.add(this.object)
      this.onEnter()
      return
    }

    if (!parent) {
      this.object.removeFromParent()
      return
    }
  }

  // destroy() already calls .removeFromParent(); no need to implement.
}