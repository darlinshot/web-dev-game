import * as THREE from "three";
import { Node } from "./Node";

/**
 * A Node that owns a THREE.Object3D and mirrors the node hierarchy into
 * Three's scene graph.
 *
 * Transform is delegated to Three.js (position/rotation/quaternion/scale)
 * so inherited transforms work without reimplementing matrix math.
 */
export class Node3D extends Node {
  /** The underlying Three object represented by this node. */
  readonly object3d: THREE.Object3D;

  constructor(name?: string, object3d: THREE.Object3D = new THREE.Group()) {
    super(name);
    this.object3d = object3d;
    this.object3d.name = this.name;
    // Back-reference lets raycasts / debug tools find the owning node.
    this.object3d.userData.node = this;
  }

  /** Local position (Three-managed). */
  get position(): THREE.Vector3 {
    return this.object3d.position;
  }

  /** Local Euler rotation (Three-managed). */
  get rotation(): THREE.Euler {
    return this.object3d.rotation;
  }

  /** Local quaternion (Three-managed). */
  get quaternion(): THREE.Quaternion {
    return this.object3d.quaternion;
  }

  /** Local scale (Three-managed). */
  get scale(): THREE.Vector3 {
    return this.object3d.scale;
  }

  /** Point this object at a world-space target. */
  lookAt(target: THREE.Vector3): void {
    this.object3d.lookAt(target);
  }

  /**
   * Copy the world position into `out` (or a new Vector3) and return it.
   */
  getWorldPosition(out: THREE.Vector3 = new THREE.Vector3()): THREE.Vector3 {
    return this.object3d.getWorldPosition(out);
  }

  /**
   * When entering the tree, attach our Object3D to the nearest ancestor
   * Node3D's Object3D. If there is no spatial ancestor, attach to the scene.
   */
  protected override onEnter(): void {
    // Keep the Three-side name in sync with the node name (auto-rename may happen before enter).
    this.object3d.name = this.name;
    this.object3d.userData.node = this;

    const parentObject = this._findParentObject3D();
    if (parentObject) {
      parentObject.add(this.object3d);
    } else if (this.tree) {
      this.tree.scene.add(this.object3d);
    }
  }

  /**
   * On exit, detach from whatever Three parent we currently have so the
   * Three graph stays consistent during reparenting/removal.
   */
  protected override onExit(): void {
    this.object3d.removeFromParent();
  }

  /**
   * Walk up the node ancestors past non-spatial nodes until a Node3D is found.
   */
  private _findParentObject3D(): THREE.Object3D | null {
    let current = this.parent;
    while (current) {
      if (current instanceof Node3D) {
        return current.object3d;
      }
      current = current.parent;
    }
    return null;
  }
}
