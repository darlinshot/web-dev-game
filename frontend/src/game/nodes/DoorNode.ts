import * as THREE from "three";
import type { InteractableNodeOptions } from "./Interactable";
import { InteractableNode } from "./Interactable";
import { MeshNode } from "./MeshNode";
import type { CollisionWorld } from "../collision/CollisionWorld";
import { CollisionLayer } from "../collision/CollisionLayers";

/** Options for DoorNode. */
export interface DoorNodeOptions extends InteractableNodeOptions {
  /** Collision world used to register/unregister the door's collision box. */
  collision?: CollisionWorld;
  /** Half width of the door in the X direction. Default: 1. */
  halfWidth?: number;
  /** Half depth of the door in the Z direction. Default: 0.5. */
  halfDepth?: number;
  /** Door color. Default: 0x8b4513 (brown). */
  color?: number;
}

/** Time (seconds) the door swing animation takes. */
const DOOR_ROTATE_TIME = 0.5;
/** Door rotation (radians) when open: 90 degrees. */
const DOOR_OPEN_ANGLE = -Math.PI / 2;
/** Door rotation (radians) when closed: 0. */
const DOOR_CLOSED_ANGLE = 0;

/** A greybox door node that can be interacted with.
 *
 * State machine: closed <-> open.
 * - While closed, the door blocks movement through a CollisionWorld box
 *   on the Interaction layer (included in player's collision mask).
 * - While open, the collision box remains but is moved to the Trigger layer
 *   so it no longer blocks movement but still registers for interaction raycasts.
 * - The door mesh swings open with a smooth rotation interpolation driven in onUpdate.
 */
export class DoorNode extends InteractableNode {
  private _isOpen = false;
  private _collisionHandle: number | null = null;
  private readonly collision: CollisionWorld | null;
  private readonly halfWidth: number;
  private readonly halfDepth: number;
  private readonly _collisionDepth: number;
  private readonly doorMesh: MeshNode;
  /** Current visual rotation angle (radians). */
  private doorAngle = DOOR_CLOSED_ANGLE;
  /** Target visual rotation angle (radians). */
  private doorTargetAngle = DOOR_CLOSED_ANGLE;

  constructor(name: string, options: DoorNodeOptions) {
    super(name, { description: options.description ?? "Door" });
    this.collision = options.collision ?? null;
    this.halfWidth = options.halfWidth ?? 1;
    this.halfDepth = options.halfDepth ?? 0.5;

    // Door visual: simple box mesh (greybox primitive).
    this.doorMesh = new MeshNode(
      "DoorMesh",
      new THREE.BoxGeometry(this.halfWidth * 2, 2.2, this.halfDepth * 2),
      new THREE.MeshStandardMaterial({ color: options.color ?? 0x8b4513 }),
      { castShadow: true, receiveShadow: true, ownsResources: true },
    );
    this.doorMesh.position.y = 1.1;
    this.addChild(this.doorMesh);

    // Collision depth is slightly larger than visual for more reliable raycasting
    this._collisionDepth = this.halfDepth * 2 + 0.5; // visual depth + 0.5m padding
  }

  override onReady(): void {
    super.onReady();
    // The door starts closed: register its collision box now that the node
    // is in the tree and its position is valid.
    this._addCollision();
  }

  /** Whether the door is currently open. */
  get isOpen(): boolean {
    return this._isOpen;
  }

  /** Interactable interface: interaction is always possible. */
  override canInteract(): boolean {
    return true;
  }

  /** Interactable interface: toggle the door state. */
  override interact(): void {
    this.toggle();
  }

  /** Interactable interface: description for UI hints. */
  override getDescription(): string | null {
    return this._isOpen ? "Close door" : "Open door";
  }

  /** Legacy alias for {@link interact}. */
  onInteract(): void {
    this.toggle();
  }

  /** Toggle the door open/closed. */
  toggle(): void {
    if (this._isOpen) {
      this.close();
    } else {
      this.open();
    }
  }

  /** Open the door: change collision to Trigger layer (non-blocking) and target the open angle. */
  open(): void {
    if (this._isOpen) return;
    this._isOpen = true;
    // Change collision layer to Trigger so it doesn't block movement but still registers for raycasts
    if (this._collisionHandle !== null && this.collision) {
      this.collision.updateBox(this._collisionHandle, undefined, undefined, undefined, undefined, CollisionLayer.Trigger);
    }
    this.doorTargetAngle = DOOR_OPEN_ANGLE;
  }

  /** Close the door: change collision back to Interaction layer (blocking) and target the closed angle. */
  close(): void {
    if (!this._isOpen) return;
    this._isOpen = false;
    // Change collision layer back to Interaction so it blocks movement and registers for raycasts
    if (this._collisionHandle !== null && this.collision) {
      this.collision.updateBox(this._collisionHandle, undefined, undefined, undefined, undefined, CollisionLayer.Interaction);
    }
    this.doorTargetAngle = DOOR_CLOSED_ANGLE;
  }

  protected override onUpdate(dt: number): void {
    super.onUpdate(dt);
    // Smoothly interpolate the door swing toward the target angle
    // (duration ~0.5s). The door mesh rotates around Y by ±90 degrees.
    if (this.doorAngle !== this.doorTargetAngle) {
      const step = Math.min(1, dt / DOOR_ROTATE_TIME);
      this.doorAngle += (this.doorTargetAngle - this.doorAngle) * step;
    }
    this.doorMesh.rotation.y = this.doorAngle;

    // Update collision bounds during swing animation to match visual
    this.updateCollision();
  }

  /** Register the door's collision box. Uses the handle. */
  private _addCollision(): void {
    if (this._collisionHandle !== null || !this.collision) return;
    const sizeX = this.halfWidth * 2;
    const sizeZ = this._collisionDepth;
    this._collisionHandle = this.collision.addBox(
      this.position.x,
      this.position.z,
      sizeX,
      sizeZ,
      CollisionLayer.Interaction, // Doors are interactable objects (blocking when closed)
    );
    if (this._collisionHandle !== null) {
      this.registerCollisionHandle(this._collisionHandle);
    }
  }

  /** Remove the door's collision box (cleanup on dispose). */
  private _removeCollision(): void {
    if (this._collisionHandle === null || !this.collision) return;
    this.collision.removeBox(this._collisionHandle);
    this.unregisterCollisionHandle(this._collisionHandle);
    this._collisionHandle = null;
  }

  /** Clean up collision on dispose. */
  override onDispose(): void {
    this._removeCollision();
    super.onDispose();
  }

  /**
   * Update the door's collision box when the door moves (e.g., during animation).
   * Called during door swing animation to keep collision in sync with visual.
   * Preserves the current layer (Interaction when closed, Trigger when open).
   */
  updateCollision(): void {
    if (this._collisionHandle === null || !this.collision) return;
    // Preserve current layer - don't overwrite the Interaction/Trigger state
    this.collision.updateBox(this._collisionHandle, this.position.x, this.position.z, undefined, undefined, undefined);
  }
}
