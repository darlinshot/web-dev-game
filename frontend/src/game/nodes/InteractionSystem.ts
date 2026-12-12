import * as THREE from "three";
import { Node } from "../core/Node";
import { InteractableNode } from "./Interactable";

const MAX_RANGE = 3; // units

export class InteractionSystem extends Node {
  currentTarget: InteractableNode | null = null;
  private readonly _onTargetChange: (description: string | null) => void;
  private _lastTarget: InteractableNode | null = null;
  private _lastDescription: string | null = null;

  constructor(onTargetChange: (description: string | null) => void) {
    super("InteractionSystem");
    this._onTargetChange = onTargetChange;
  }

  /**
   * Walk up the Node parent chain from the given hit node to find the nearest
   * InteractableNode ancestor. Returns null if none is found.
   */
  private _findInteractableAncestor(node: Node): InteractableNode | null {
    let current: Node | null = node;
    while (current) {
      if (current instanceof InteractableNode) return current;
      current = current.parent;
    }
    return null;
  }

  protected override onFixedUpdate(dt: number): void {
    super.onFixedUpdate(dt);

    // Get the active camera
    const cameraNode = this.tree?.activeCamera;
    if (!cameraNode) {
      this._resetTarget();
      return;
    }

    const camera = cameraNode.camera;
    const direction = new THREE.Vector3();
    camera.getWorldDirection(direction);

    // Create raycaster from camera position along direction, maxRange
    const raycaster = new THREE.Raycaster(
      camera.position,
      direction,
      0, // near
      MAX_RANGE as number
    );

    // Get all intersections with the scene
    const intersects = raycaster.intersectObjects(this.tree?.scene.children || [], true);

    // Sort by distance (closest first)
    intersects.sort((a, b) => a.distance - b.distance);

    // Find the first non-obstructed InteractableNode
    let newTarget: InteractableNode | null = null;
    let newDescription: string | null = null;

    for (const intersect of intersects) {
      // Walk up the parent chain to find the nearest InteractableNode ancestor.
      // Hit geometry is often a child MeshNode; userData.node points to the MeshNode,
      // not the parent InteractableNode (DoorNode, LightSwitchNode, etc.).
      const hitNode = intersect.object.userData.node;
      const ancestor = this._findInteractableAncestor(hitNode);
      if (!ancestor) continue;
      if (!ancestor.canInteract()) continue;

      // Check obstruction: are there any non-interactable objects between camera and this target?
      // Since intersects is sorted by distance, any intersection with distance < intersect.distance
      // is in front of this target.
      let obstructed = false;
      for (const other of intersects) {
        if (other.distance >= intersect.distance) break; // No more closer intersections
        // other is strictly closer than the candidate
        const otherHitNode = other.object.userData.node;
        const otherAncestor = this._findInteractableAncestor(otherHitNode);
        // Treat as obstruction only if there is NO InteractableNode ancestor.
        // If the closer object has an InteractableNode ancestor, it is not an obstruction
        // (the ray is hitting through an interactable hierarchy).
        if (!otherAncestor) {
          obstructed = true;
          break;
        }
        // If otherAncestor exists, it is not an obstruction;
        // continue checking earlier intersections.
      }

      if (!obstructed) {
        newTarget = ancestor;
        newDescription = ancestor.getDescription();
        break;
      }
    }

    // Check if target or description changed
    const targetChanged = this._lastTarget !== newTarget;
    const descriptionChanged = this._lastDescription !== newDescription;

    if (targetChanged || descriptionChanged) {
      this._onTargetChange(newDescription ?? null);
      this._lastTarget = newTarget;
      this._lastDescription = newDescription;
    }

    this.currentTarget = newTarget;
  }

  /** Call currentTarget's interact() method. */
  tryInteract(): void {
    this.currentTarget?.interact();
  }

  private _resetTarget(): void {
    if (this._lastTarget !== null || this._lastDescription !== null) {
      this._onTargetChange(null);
    }
    this._lastTarget = null;
    this._lastDescription = null;
    this.currentTarget = null;
  }
}