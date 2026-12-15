import * as THREE from "three";
import { Node } from "../core/Node";
import { InteractableNode } from "./Interactable";
import type { CollisionWorld } from "../collision/CollisionWorld";

export interface InteractionSystemOptions {
  /** Maximum interaction distance in world units. Default: 3. */
  maxRange?: number;
  /** Collision layer mask for interaction raycasting. Default: all layers. */
  layerMask?: number;
}

export interface InteractionProgress {
  /** The interactable currently being interacted with, or null. */
  target: InteractableNode | null;
  /** Progress value [0, 1] for multi-step interactions. */
  progress: number;
  /** Whether an interaction is currently in progress. */
  isInteracting: boolean;
}

export class InteractionSystem extends Node {
  currentTarget: InteractableNode | null = null;
  private readonly _onTargetChange: (description: string | null) => void;
  private _lastTarget: InteractableNode | null = null;
  private _lastDescription: string | null = null;

  private readonly _maxRange: number;
  private readonly _layerMask: number;
  private readonly _collisionWorld: CollisionWorld | null = null;
  private readonly _interactionProgress: InteractionProgress = {
    target: null,
    progress: 0,
    isInteracting: false,
  };

  private readonly _tmpDirection = new THREE.Vector3();
  private readonly _tmpOrigin = new THREE.Vector3();

  constructor(
    onTargetChange: (description: string | null) => void,
    options: InteractionSystemOptions = {},
  ) {
    super("InteractionSystem");
    this._onTargetChange = onTargetChange;
    this._maxRange = options.maxRange ?? 3;
    this._layerMask = options.layerMask ?? 0xFFFFFFFF;
  }

  /**
   * Set the CollisionWorld for raycasting-based interaction detection.
   * Must be called before the system is used for reliable interaction detection.
   */
  setCollisionWorld(collisionWorld: CollisionWorld): void {
    (this as unknown as { _collisionWorld: CollisionWorld | null })._collisionWorld = collisionWorld;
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

  /**
   * Get the current interaction progress state.
   */
  getInteractionProgress(): Readonly<InteractionProgress> {
    return this._interactionProgress;
  }

  /**
   * Check if an interaction is currently in progress.
   */
  isInteracting(): boolean {
    return this._interactionProgress.isInteracting;
  }

  /**
   * Start a multi-step interaction with the current target.
   * Returns true if an interaction was started.
   */
  startInteraction(): boolean {
    if (!this.currentTarget || this._interactionProgress.isInteracting) {
      return false;
    }
    this._interactionProgress.target = this.currentTarget;
    this._interactionProgress.progress = 0;
    this._interactionProgress.isInteracting = true;
    return true;
  }

  /**
   * Advance the current interaction by the given amount.
   * Returns true if the interaction completed.
   */
  advanceInteraction(delta: number): boolean {
    if (!this._interactionProgress.isInteracting || !this._interactionProgress.target) {
      return false;
    }
    this._interactionProgress.progress = Math.min(1, this._interactionProgress.progress + delta);
    if (this._interactionProgress.progress >= 1) {
      this._interactionProgress.isInteracting = false;
      this._interactionProgress.progress = 1;
      return true;
    }
    return false;
  }

  /**
   * Cancel the current interaction.
   */
  cancelInteraction(): void {
    this._interactionProgress.target = null;
    this._interactionProgress.progress = 0;
    this._interactionProgress.isInteracting = false;
  }

  /**
   * Complete the current interaction by calling the target's interact() method.
   */
  completeInteraction(): void {
    if (this._interactionProgress.target) {
      this._interactionProgress.target.interact();
    }
    this._interactionProgress.target = null;
    this._interactionProgress.progress = 0;
    this._interactionProgress.isInteracting = false;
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

    // Update camera world position and direction
    camera.getWorldPosition(this._tmpOrigin);
    camera.getWorldDirection(this._tmpDirection);

    // Use CollisionWorld raycast if available, otherwise fall back to Three.js scene
    let newTarget: InteractableNode | null = null;
    let newDescription: string | null = null;

    if (this._collisionWorld) {
      // Use CollisionWorld raycast for reliable interaction detection
      const raycastResult = this._collisionWorld.raycast(
        { x: this._tmpOrigin.x, z: this._tmpOrigin.z },
        { x: this._tmpDirection.x, z: this._tmpDirection.z },
        this._maxRange,
        this._layerMask,
      );

      if (raycastResult.hit && raycastResult.handle !== null) {
        // Find the InteractableNode that owns the hit collision handle
        const interactables = this.tree?.getGroup("interactables") || [];
        for (const node of interactables) {
          if (node instanceof InteractableNode && node.canInteract()) {
            // Check if this interactable owns the hit collision handle
            if (node.ownsCollisionHandle(raycastResult.handle)) {
              newTarget = node;
              newDescription = node.getDescription();
              break;
            }
          }
        }
      }
    } else {
      // Fallback to Three.js scene graph raycasting
      const cameraNode = this.tree?.activeCamera;
      if (!cameraNode) {
        this._resetTarget();
        return;
      }

      const camera = cameraNode.camera;
      const direction = new THREE.Vector3();
      camera.getWorldDirection(direction);

      const raycaster = new THREE.Raycaster(
        camera.position,
        direction,
        0,
        this._maxRange,
      );

      const intersects = raycaster.intersectObjects(this.tree?.scene.children || [], true);
      intersects.sort((a, b) => a.distance - b.distance);

      for (const intersect of intersects) {
        const hitNode = intersect.object.userData.node;
        const ancestor = this._findInteractableAncestor(hitNode);
        if (!ancestor) continue;
        if (!ancestor.canInteract()) continue;

        let obstructed = false;
        for (const other of intersects) {
          if (other.distance >= intersect.distance) break;
          const otherHitNode = other.object.userData.node;
          const otherAncestor = this._findInteractableAncestor(otherHitNode);
          if (!otherAncestor) {
            obstructed = true;
            break;
          }
        }

        if (!obstructed) {
          newTarget = ancestor;
          newDescription = ancestor.getDescription();
          break;
        }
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